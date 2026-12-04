import * as pc from 'playcanvas';

/** A mesh and material to draw once; `own` meshes were made for the warm-up and are destroyed after it. */
export interface WarmupSample {
  mesh: pc.Mesh;
  material: pc.Material;
  own?: boolean;
  /** true: drawn on through the reflection's frames too (ShaderWarmup.reflecting) */
  reflect?: boolean;
}

/**
 * #596: warm the shaders behind the loading screen. The first draw of a material variant compiles and links its
 * shader there and then, and on a real GPU that is 40–250 ms each: a hitch on the first pulse, the first pool on
 * screen, or an area waking (its towers, its props turning from neglected to alive, its Keeper). While the loading
 * screen is still up this draws, for a few frames, everything the scene holds but would not draw yet (out of view,
 * or under a disabled entity: a progress ring waiting for its first job) and a sample of each kind made only on
 * demand (a tower, a pool, a growth transition, every model's living look). Each first draw in play then finds its
 * shader already linked.
 */
export class ShaderWarmup {
  private added: { layer: pc.Layer; comp?: pc.RenderComponent; mis: pc.MeshInstance[]; casters: pc.MeshInstance[] }[] = [];
  private own: pc.Mesh[] = [];
  private node?: pc.GraphNode;
  private culling = true;
  private frames = -1;
  /**
   * #960: the shaders the scene's draws asked for behind the loading screen. The engine links a shader on its first
   * draw and waits there for the driver, one shader after another: on a cold first load that was 14-17 s of frozen
   * frames, in frames of up to 7 s, while the models and the ground round Bloombot came in. From `linkInParallel` (the
   * game calls it as it is built) until `endParallel`, a draw whose shader is still linking is skipped instead (the
   * engine's own async compile, which its forward renderer never turns on), so every shader a frame needs is handed
   * to the driver at once and links in parallel (KHR_parallel_shader_compile), and the loading screen keeps moving.
   */
  private seen = new Set<pc.Shader>();
  private unpatch: (() => void)[] = [];
  private ended = false;
  private startedAt = 0;
  /**
   * The warm-up waits at most this long for the driver. Whatever is still linking then goes on linking in the
   * background (its draws skipped until it has, while the parallel mode lasts). On a busy PC the browser's compile
   * threads run starved: one load waited 53 s here for programs the old way linked in 10. The stragglers are
   * mostly the warm-up's own samples, which nothing on screen draws.
   */
  static MAX_WAIT_MS = 8_000;

  constructor(
    private app: pc.AppBase,
    private camera: pc.CameraComponent,
  ) {}

  /** Not started, running, or done. */
  get state(): 'idle' | 'running' | 'done' {
    return this.frames < 0 ? 'idle' : this.frames === Infinity ? 'done' : 'running';
  }

  /** Puts everything in to be drawn, from the next frame on. */
  start(root: pc.Entity, samples: WarmupSample[], sampleLayers: number[]) {
    if (this.frames >= 0) return;
    this.frames = 0;
    // the samples: straight into the layers (no render component: removing one would destroy a shared mesh), never
    // culled, drawn at the origin (behind the loading screen)
    const node = (this.node = new pc.GraphNode('shader-warmup'));
    this.app.root.addChild(node);
    const mis = samples.map((s) => {
      const mi = new pc.MeshInstance(s.mesh, s.material, node);
      mi.cull = false;
      mi.castShadow = true;
      if (s.own) this.own.push(s.mesh);
      return mi;
    });
    mis.forEach((mi, i) => samples[i].reflect && this.reflects.add(mi));
    for (const id of sampleLayers) {
      const layer = this.app.scene.layers.getLayerById(id);
      if (layer && mis.length) this.add(layer, mis);
    }
    // everything that exists but is in no layer now (under a disabled entity)
    for (const c of root.findComponents('render') as pc.RenderComponent[]) {
      const list = c.meshInstances;
      if (!list?.length || ShaderWarmup.active(c)) continue;
      for (const id of c.layers) {
        const layer = this.app.scene.layers.getLayerById(id);
        if (layer) this.add(layer, list, c);
      }
    }
    // and what is out of view
    this.culling = this.camera.frustumCulling;
    this.camera.frustumCulling = false;
    this.startedAt = performance.now();
    this.linkInParallel();
  }

  /**
   * #960: from now until `endParallel`, the scene's draws (the forward passes and the shadow casters) don't wait for
   * a shader to link: the draw is skipped until the driver has it. Anything else the engine draws (a one-off render
   * into a texture, a post effect) still waits as before, so nothing that is drawn only once is ever lost. Once only:
   * after `endParallel` (or a warm-up that ended without it) it changes nothing.
   */
  linkInParallel() {
    if (this.unpatch.length || this.ended || this.state === 'done') return;
    const device = this.app.graphicsDevice as unknown as { setShader?: (s: pc.Shader, async?: boolean) => void };
    const renderer = (this.app as unknown as { renderer?: { renderForwardInternal?: unknown; shadowRenderer?: { submitCasters?: unknown } } }).renderer;
    if (typeof device.setShader !== 'function' || !renderer) return;
    let inScene = 0;
    const patch = (obj: object, name: string, make: (orig: (...a: unknown[]) => unknown) => (...a: unknown[]) => unknown) => {
      const o = obj as Record<string, unknown>;
      const orig = o[name];
      if (typeof orig !== 'function') return;
      const own = Object.prototype.hasOwnProperty.call(o, name);
      o[name] = make(orig as (...a: unknown[]) => unknown);
      this.unpatch.push(() => {
        if (own) o[name] = orig;
        else delete o[name];
      });
    };
    const scene = (orig: (...a: unknown[]) => unknown) =>
      function (this: unknown, ...a: unknown[]) {
        inScene++;
        try {
          return orig.apply(this, a);
        } finally {
          inScene--;
        }
      };
    const seen = this.seen;
    const app = this.app;
    // Asking the driver whether a program has linked is a round trip to the browser's GPU process, which is busy
    // linking: the engine asks on every draw of a waiting shader, many times a frame. One answer per shader per frame.
    const asked = new WeakMap<object, number>();
    const cached = (orig: (...a: unknown[]) => unknown) =>
      function (this: object, ...a: unknown[]) {
        if (asked.get(this) === app.frame) return false; // asked this frame: still linking
        const r = orig.apply(this, a);
        if (r) asked.delete(this);
        else asked.set(this, app.frame);
        return r;
      };
    let implPatched = false;
    patch(device, 'setShader', (orig) =>
      function (this: unknown, ...a: unknown[]) {
        const shader = a[0] as pc.Shader | undefined;
        if (!inScene || !shader) return orig.apply(this, a);
        if (!shader.ready && !shader.failed) {
          seen.add(shader);
          const proto = implPatched ? undefined : ShaderWarmup.implProto(shader);
          if (proto) {
            implPatched = true;
            patch(proto, 'isLinked', cached);
          }
        }
        return orig.call(this, shader, true);
      },
    );
    patch(renderer, 'renderForwardInternal', scene);
    if (renderer.shadowRenderer) patch(renderer.shadowRenderer, 'submitCasters', scene);
  }

  /** The engine's WebGL shader class (its prototype holds `isLinked`), from a shader of it. */
  private static implProto(s: pc.Shader): object | undefined {
    const impl = (s as unknown as { impl?: object }).impl;
    const proto = impl ? Object.getPrototypeOf(impl) : undefined;
    return proto && proto !== Object.prototype && Object.prototype.hasOwnProperty.call(proto, 'isLinked') ? proto : undefined;
  }

  /** Shaders asked for that have linked (dropped from `seen`, so each is asked about only while it links). */
  private linked = 0;

  /**
   * Shaders the scene's draws asked for that the driver hasn't finished linking yet. Asking again in the same frame
   * costs nothing: the driver's answer for a shader still linking is kept for the frame.
   */
  get linking(): number {
    for (const s of this.seen)
      if (!ShaderWarmup.stillLinking(s, this.app.graphicsDevice)) {
        this.seen.delete(s);
        this.linked++;
      }
    return this.seen.size;
  }

  /**
   * Asks the driver itself (KHR_parallel_shader_compile's completion status), not whether the shader has been drawn:
   * a shader whose only user was rebuilt meanwhile (a chunk swapping its meshes) is never drawn again, and waiting
   * for that draw held the warm-up for its whole 90 s. Destroyed and failed shaders are not waited for.
   */
  private static stillLinking(s: pc.Shader, device: pc.GraphicsDevice): boolean {
    if (s.ready || s.failed) return false;
    const impl = (s as unknown as { impl?: { glProgram?: unknown; isLinked?: (d: pc.GraphicsDevice) => boolean } }).impl;
    if (impl?.glProgram === null) return false; // destroyed
    return typeof impl?.isLinked === 'function' ? !impl.isLinked(device) : true;
  }

  /**
   * How far the warm-up is (0..1), for the loading bar: the share of its shaders linked so far, and the drawn
   * frames after that. Moves on every frame the driver finishes a few shaders.
   */
  get progress(): number {
    if (this.state === 'idle') return 0;
    if (this.state === 'done') return 1;
    const waiting = this.linking;
    const all = this.linked + waiting;
    const share = all ? this.linked / all : 0;
    return Math.min(0.95, 0.05 + 0.85 * share + 0.02 * Math.max(0, this.frames - 1));
  }

  private add(layer: pc.Layer, list: readonly pc.MeshInstance[], comp?: pc.RenderComponent) {
    const mis = list.filter((mi) => !layer.meshInstancesSet.has(mi));
    if (!mis.length) return;
    const casters = mis.filter((mi) => mi.castShadow && !layer.shadowCastersSet.has(mi));
    layer.addMeshInstances(mis, true);
    layer.addShadowCasters(casters);
    this.added.push({ layer, comp, mis, casters });
  }

  /** A render component drawing now (its own and every parent entity enabled); a destroyed one is not. */
  private static active(c: pc.RenderComponent): boolean {
    return !!c.entity && c.enabled && c.entity.enabled; // an entity's `enabled` is false under a disabled parent too
  }

  /** How many mesh instances are in for now (for the tests). */
  get warming(): number {
    return this.added.reduce((n, a) => n + a.mis.length, 0);
  }

  /**
   * #922: true for the last `reflectFrames` of the warm-up (`update`), when the water's reflection camera may draw
   * too. It draws the world without the scene's depth map, so a material has a second variant there, and the ground's
   * would be linked at the first lay beside the sea (half a second). Only the samples marked `reflect` stay in for
   * these frames: each variant is more time behind the loading screen, and the water's own sample would read the
   * very texture being drawn.
   */
  get reflecting(): boolean {
    return this.reflectFrom >= 0 && this.frames > this.reflectFrom && this.frames !== Infinity;
  }
  private reflectFrom = -1;
  private reflects = new Set<pc.MeshInstance>();

  /** Called once a frame: after `frames` drawn frames (and `reflectFrames` more with the reflection), takes it all out again. */
  update(frames = 2, reflectFrames = 0) {
    if (this.state !== 'running') return;
    // #960: a frame counts only once every shader asked for so far has linked (its draws were skipped until then)
    if (this.linking > 0 && performance.now() - this.startedAt < ShaderWarmup.MAX_WAIT_MS) return;
    ++this.frames;
    if (this.frames <= frames) return;
    if (reflectFrames > 0 && this.reflectFrom < 0) {
      this.reflectFrom = this.frames - 1;
      for (const a of this.added) {
        if (a.comp && ShaderWarmup.active(a.comp)) continue; // enabled meanwhile: it draws on, as its own
        a.layer.removeMeshInstances(
          a.mis.filter((mi) => !this.reflects.has(mi)),
          true,
        );
        a.layer.removeShadowCasters(a.casters.filter((mi) => !this.reflects.has(mi)));
        a.mis = a.mis.filter((mi) => this.reflects.has(mi));
        a.casters = a.casters.filter((mi) => this.reflects.has(mi));
      }
    }
    if (this.reflectFrom >= 0 && this.frames <= this.reflectFrom + reflectFrames) return;
    this.finish();
  }

  finish() {
    if (this.state !== 'running') return;
    for (const { layer, comp, mis, casters } of this.added) {
      if (comp && ShaderWarmup.active(comp)) continue; // enabled meanwhile: it draws on, as its own
      layer.removeMeshInstances(mis, true);
      layer.removeShadowCasters(casters);
    }
    this.added = [];
    this.node?.destroy();
    this.node = undefined;
    for (const m of this.own) m.destroy();
    this.own = [];
    this.camera.frustumCulling = this.culling;
    this.frames = Infinity;
  }

  /** True while draws skip a shader that is still linking (from `linkInParallel` to `endParallel`). */
  get parallel(): boolean {
    return this.unpatch.length > 0;
  }

  /**
   * #960: back to the engine's own way (a draw waits for its shader). The game calls it some seconds into play
   * (Game.PARALLEL_AFTER_FADE), not when the warm-up ends: the water's reflection starts drawing then, and the far
   * ground is still building, and a shader the warm-up didn't have (a reflected tree or cloud, a restore transition)
   * took 2-6 s to link on the spot, a frozen frame just after the fade. Linked in parallel, that thing shows a moment
   * later instead.
   */
  endParallel() {
    this.ended = true;
    for (const u of this.unpatch.splice(0).reverse()) u();
    this.seen.clear();
  }
}
