// Pieces the outdoor intro sets share (panels 1, 2 and 4): a painted sky, the sea, a model scaled to a height, soft
// mist cards, and Bloombot asleep. Panel 3 (workshop.ts) predates these and keeps its own.
import * as pc from 'playcanvas';
import { BloombotVisuals } from '../../src/rendering/BloombotVisuals';
import { bounds, canvasTexture, mat, meshInstances, noiseNormal, place, rgb, rng } from './kit';

/** A sky as an equirect gradient: stops from the top of the sky (0) to straight down (1), the horizon at 0.5, with
 * an optional glow round the sun's bearing (u 0..1 round the horizon) and stars. */
export function skyTexture(app: pc.AppBase, stops: [number, string][], o: { glow?: { u: number; v: number; r: number; color: string }; stars?: number; seed?: number } = {}): pc.Texture {
  const r = rng(o.seed ?? 5);
  return canvasTexture(
    app,
    2048,
    1024,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      for (const [k, c] of stops) gr.addColorStop(k, c);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      if (o.glow) {
        const { u, v, r: rad, color } = o.glow;
        for (const dx of [-w, 0, w]) {
          const rg = g.createRadialGradient(u * w + dx, v * h, 0, u * w + dx, v * h, rad * w);
          rg.addColorStop(0, color);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = rg;
          g.fillRect(0, 0, w, h);
        }
      }
      for (let i = 0; i < (o.stars ?? 0); i++) {
        const y = Math.pow(r(), 1.5) * h * 0.4;
        g.fillStyle = `rgba(230,236,255,${(0.2 + r() * 0.6 * (1 - y / (h * 0.45))).toFixed(2)})`;
        g.fillRect(r() * w, y, 1.2, 1.2);
      }
    },
    { equirect: true },
  );
}

/** the app the set is being built in (setSky records it), for boxOf's rigged models */
let APP: pc.AppBase | undefined;

/** Sky, image-based light and fog in one go. */
export function setSky(app: pc.AppBase, camera: pc.Entity, sky: pc.Texture, ambient: string, fog: { color: string; density: number }) {
  APP = app;
  const scene = app.scene;
  scene.skybox = pc.EnvLighting.generateSkyboxCubemap(sky);
  scene.envAtlas = pc.EnvLighting.generateAtlas(pc.EnvLighting.generateLightingSource(sky));
  scene.skyboxIntensity = 1;
  scene.skyboxMip = 0;
  scene.ambientLight = rgb(ambient);
  scene.fog.type = pc.FOG_EXP2;
  scene.fog.color = rgb(fog.color);
  scene.fog.density = fog.density;
  scene.exposure = 1;
  camera.camera!.fog = scene.fog;
}

/** A calm sea: glossy, a fine ripple normal, the sky reflected in it. */
export function seaMaterial(app: pc.AppBase, color: string, o: { ripple?: number; tiling?: number; gloss?: number } = {}): pc.StandardMaterial {
  const m = mat({ color, gloss: o.gloss ?? 0.93, normalMap: noiseNormal(app, 512, 17, 900, 3, 14, 3), bumpiness: o.ripple ?? 0.55, tiling: [o.tiling ?? 260, o.tiling ?? 260] });
  m.useMetalnessSpecularColor = false;
  m.update();
  return m;
}

/**
 * World bounds from each mesh's own box and its node's transform, synced now (a mesh instance's cached box lags until
 * the next frame, and a skinned one's follows its bones, which made rigged models come out huge).
 */
export function boxOf(e: pc.Entity): pc.BoundingBox {
  e.syncHierarchy();
  // a rigged model's vertices only reach their place through its bones: draw a frame, then take the skinned boxes
  const rigged = (e.findComponents('render') as pc.RenderComponent[]).some((r) => r.meshInstances.some((mi) => mi.skinInstance));
  if (rigged && APP) {
    APP.update(0);
    APP.render();
    return bounds(e);
  }
  const out = new pc.BoundingBox();
  let first = true;
  for (const r of e.findComponents('render') as pc.RenderComponent[])
    for (const mi of r.meshInstances) {
      if (!mi.mesh) continue;
      const b = new pc.BoundingBox();
      b.setFromTransformedAabb(mi.mesh.aabb, mi.node.getWorldTransform());
      if (first) out.copy(b);
      else out.add(b);
      first = false;
    }
  return first ? bounds(e) : out;
}

/** A model placed so that it stands `height` units tall (its base at `pos`). */
export function placeH(res: pc.ContainerResource, parent: pc.Entity, pos: number[], height: number, yaw = 0, rot: number[] = [0, 0, 0]): pc.Entity {
  const e = place(res, parent, [0, 0, 0], 1, yaw, rot);
  const b = boxOf(e);
  const k = height / Math.max(1e-4, b.halfExtents.y * 2);
  e.setLocalScale(k, k, k);
  const b2 = boxOf(e);
  e.setLocalPosition(pos[0], pos[1] - b2.getMin().y, pos[2]);
  return e;
}

/** A soft round puff on a transparent card: the texture mist and smoke cards share. */
export function puffTexture(app: pc.AppBase, seed = 3): pc.Texture {
  const r = rng(seed);
  return canvasTexture(app, 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = w / 2 + (r() - 0.5) * w * 0.45;
      const y = h / 2 + (r() - 0.5) * h * 0.3;
      const rad = w * (0.14 + r() * 0.2);
      const rg = g.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(255,255,255,0.22)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
    }
  });
}

/** A card of mist or smoke that faces the camera: its colour, how opaque, how big (lit by nothing, no fog on it). */
export function mistCard(parent: pc.Entity, tex: pc.Texture, camera: pc.Entity, pos: pc.Vec3, size: number[], color: string, opacity: number, emissive = 1): pc.Entity {
  const m = new pc.StandardMaterial();
  m.useLighting = false;
  m.useFog = false;
  m.useSkybox = false;
  m.diffuse = new pc.Color(0, 0, 0);
  m.emissive = rgb(color);
  m.emissiveIntensity = emissive;
  m.opacityMap = tex;
  m.opacityMapChannel = 'a';
  m.opacity = opacity;
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  const e = new pc.Entity('mist');
  e.addComponent('render', { type: 'plane', material: m, castShadows: false, receiveShadows: false });
  parent.addChild(e);
  // standing upright, turned to face the camera (a card tipped towards a camera above cut into the ground in a hard
  // line), and kept clear of the ground below it
  const p = pos.clone();
  p.y = Math.max(p.y, size[1] * 0.42);
  e.setPosition(p);
  const c = camera.getPosition();
  e.lookAt(new pc.Vec3(c.x, p.y, c.z));
  e.rotateLocal(90, 0, 0);
  e.setLocalScale(size[0], 1, size[1]);
  return e;
}

export interface SleepingBot {
  bot: BloombotVisuals;
  model: pc.Entity;
  root: pc.Entity;
}

/**
 * Bloombot asleep, as panel 3 has it: posed on a clip (doze or sit), its visor showing the two closed arcs bowed
 * down (the face sheet's first frame flipped), its trim lights turned low. The pose is frozen once set.
 */
export async function sleepingBot(app: pc.AppBase, parent: pc.Entity, clip = 'doze'): Promise<SleepingBot> {
  const holder = new pc.Entity('bot-holder');
  parent.addChild(holder);
  const bot = new BloombotVisuals(app, holder);
  const bi = bot as unknown as { loaded: boolean; model?: pc.Entity; faceMat?: pc.StandardMaterial; root: pc.Entity };
  while (!bi.loaded) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 900));
  const anim = bi.model!.anim!;
  anim.baseLayer!.transition(clip, 0);
  app.timeScale = 1;
  app.update(1.2);
  app.timeScale = 0;
  const face = bi.faceMat!;
  bot.setFace('happy', 1e9);
  for (let i = 0; i < 100 && !face.emissiveMap; i++) await new Promise((r) => setTimeout(r, 50));
  face.emissiveMapTiling.set(1 / 7, -1);
  face.emissiveMapOffset.set(0, 1);
  face.emissiveIntensity = 1.1;
  face.gloss = 0.92;
  face.update();
  for (const mi of meshInstances(bi.model!)) {
    const m = mi.material as pc.StandardMaterial;
    if (m.name === 'bloombot_glow' || m.name === 'bloombot_glow_green' || m.name === 'bloombot_bulb') {
      const d = m.clone();
      d.name = m.name;
      d.emissiveIntensity = m.name === 'bloombot_glow' ? 0.35 : 0.15;
      d.update();
      mi.material = d;
    }
  }
  anim.enabled = false;
  app.render();
  return { bot, model: bi.model!, root: bi.root };
}

/** Turns a bone so its child points along `want` (world), as panel 3 lowers the sleeper's arm. */
export function aimBone(bone: pc.GraphNode, child: pc.GraphNode, want: pc.Vec3) {
  const now = child.getPosition().clone().sub(bone.getPosition()).normalize();
  const axis = new pc.Vec3().cross(now, want);
  const ang = Math.acos(Math.max(-1, Math.min(1, now.dot(want))));
  if (axis.length() < 1e-6) return;
  const q = new pc.Quat().setFromAxisAngle(axis.normalize(), (ang * 180) / Math.PI);
  bone.setRotation(q.mul(bone.getRotation()));
}

/** A light entity, aimed (spot) or placed (omni), added to `root`. */
export function light(root: pc.Entity, type: 'spot' | 'omni' | 'directional', color: string, intensity: number, at: pc.Vec3, aim?: pc.Vec3, o: Record<string, unknown> = {}): pc.Entity {
  const e = new pc.Entity(`${type}-light`);
  e.addComponent('light', { type, color: rgb(color), intensity, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, castShadows: false, ...o });
  e.setPosition(at);
  if (aim) {
    e.lookAt(aim);
    e.rotateLocal(90, 0, 0);
  }
  root.addChild(e);
  return e;
}

/** The post stack the outdoor panels share: soft bloom, a little depth of field, SSAO, vignette, a grade. */
export function filmPost(frame: pc.CameraFrame, o: { bloom?: number; blur?: number; range?: number; vignette?: number; saturation?: number; contrast?: number } = {}) {
  frame.bloom.intensity = o.bloom ?? 0.02;
  frame.bloom.blurLevel = 14;
  frame.dof.enabled = (o.blur ?? 3) > 0;
  frame.dof.nearBlur = true;
  frame.dof.highQuality = true;
  frame.dof.focusRange = o.range ?? 30;
  frame.dof.blurRadius = o.blur ?? 3;
  frame.ssao.type = pc.SSAOTYPE_COMBINE;
  frame.ssao.intensity = 0.4;
  frame.ssao.radius = 30;
  frame.ssao.samples = 16;
  frame.vignette.intensity = o.vignette ?? 0.4;
  frame.vignette.inner = 0.4;
  frame.vignette.outer = 1.3;
  frame.grading.enabled = true;
  frame.grading.contrast = o.contrast ?? 1.04;
  frame.grading.saturation = o.saturation ?? 1.05;
  frame.volumetricFog.enabled = false;
  frame.updateOptions?.();
  frame.update?.();
}

/**
 * Poses a placed model on one of its own clips (a Keeper's sleep or sit): plays it for `t` seconds, then freezes it.
 * The model's root (the entity place() returns) holds the instantiated scene as its one child.
 */
export function poseClip(app: pc.AppBase, e: pc.Entity, res: pc.ContainerResource, clip: string, t = 1.5): boolean {
  const target = e.children[0] as pc.Entity;
  const anims = (res as unknown as { animations: pc.Asset[] }).animations ?? [];
  const a = anims.find((x) => (x.resource as pc.AnimTrack)?.name === clip) ?? anims.find((x) => x.name.endsWith(clip));
  if (!a) return false;
  target.addComponent('anim', { activate: true });
  target.anim!.assignAnimation(clip, a.resource as pc.AnimTrack);
  const was = app.timeScale;
  app.timeScale = 1;
  app.update(t);
  app.timeScale = was;
  target.anim!.enabled = false;
  app.render();
  return true;
}
