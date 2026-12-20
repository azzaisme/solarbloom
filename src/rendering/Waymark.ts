import { discoveries, REACH, type Discovery, type Location } from './Discoveries';
import { DiscoveryLights } from './SalvageLight';
import * as pc from 'playcanvas';
import { heightAt, levelY } from '../core/Height';
import type { GoalKind } from '../gameplay/Advisor';
import type { Sim } from '../gameplay/Sim';
import { WAYMARK } from '../data/waymark';
import type { GoalSpot } from '../ui/GoalSpot';
import { doneHere, pulseFlashing, type Spot } from './Emblem';
import { setBloomWave } from './Foliage';
import { PALETTE } from './Materials';
import { SLAB_TOP } from './SceneBuilder';
import { group } from './Shapes';

/** sRGB hex to linear 0 … 255 (vertex colours feed the emissive in linear space). */
function lin(hex: string): [number, number, number] {
  const c = new pc.Color().fromString(hex);
  return [c.r, c.g, c.b].map((v) => Math.round(Math.pow(v, 2.2) * 255)) as [number, number, number];
}

/** A vertex for the light meshes: position, linear colour (0 … 255) and opacity (0 … 1). */
type V = [x: number, y: number, z: number, rgb: [number, number, number], alpha: number];

function lightMesh(device: pc.GraphicsDevice, verts: V[], idx: number[]): pc.Mesh {
  const mesh = new pc.Mesh(device);
  mesh.setPositions(verts.flatMap((v) => [v[0], v[1], v[2]]));
  mesh.setNormals(verts.flatMap(() => [0, 0, 1]));
  mesh.setColors32(verts.flatMap((v) => [...v[3], Math.round(Math.max(0, Math.min(1, v[4])) * 255)]));
  mesh.setIndices(idx);
  mesh.update();
  return mesh;
}

function lightMaterial(intensity: number): pc.StandardMaterial {
  const m = new pc.StandardMaterial();
  m.useLighting = false;
  m.diffuse = new pc.Color(0, 0, 0);
  m.emissive = new pc.Color(1, 1, 1);
  m.emissiveIntensity = intensity;
  m.emissiveVertexColor = true;
  m.emissiveVertexColorChannel = 'rgb';
  m.opacityVertexColor = true;
  m.opacityVertexColorChannel = 'a';
  m.blendType = pc.BLEND_ADDITIVEALPHA;
  m.depthWrite = false;
  m.useFog = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  return m;
}

/**
 * The shaft: two upright sheets that turn to face the camera, a wide soft mint glow and a narrow white core inside it,
 * brightest at the foot and fading out sideways and towards the top, high into the sky.
 */
function beamMesh(device: pc.GraphicsDevice): pc.Mesh {
  const B = WAYMARK.beam;
  const verts: V[] = [];
  const idx: number[] = [];
  const sheet = (foot: number, top: number, hex: string, edge: string, rows: [number, number][], cols: [number, number][]) => {
    const base = verts.length;
    const [c, e] = [lin(hex), lin(edge)];
    for (const [v, va] of rows) {
      const half = foot + (top - foot) * v;
      for (const [u, ua] of cols) verts.push([u * half, v * B.height, 0, Math.abs(u) > 0.7 ? e : c, va * ua]);
    }
    const n = cols.length;
    for (let r = 0; r < rows.length - 1; r++)
      for (let k = 0; k < n - 1; k++) {
        const a = base + r * n + k;
        idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
  };
  const cols: [number, number][] = [
    [-1, 0],
    [-0.5, 0.45],
    [0, 1],
    [0.5, 0.45],
    [1, 0],
  ];
  // A pool of light at the destination stays visible below the objective card.
  sheet(B.footWidth * 1.65, 0, PALETTE.signal.waymarkCore, PALETTE.signal.waymarkGlow, [[0, .36], [.012, .55], [.05, 0]], cols);
  sheet(B.footWidth, B.topWidth, PALETTE.signal.waymarkGlow, PALETTE.signal.waymarkGlow, [[0, 0.5], [0.02, 0.62], [0.15, 0.5], [0.45, 0.32], [0.75, 0.14], [1, 0]], cols);
  sheet(B.coreFoot, B.coreTop, PALETTE.signal.waymarkCore, PALETTE.signal.waymarkGlow, [[0, 0.7], [0.02, 1], [0.2, 0.9], [0.5, 0.6], [0.8, 0.25], [1, 0]], cols);
  return lightMesh(device, verts, idx);
}

/** The ring on the ground: a faint fill and a bright soft edge, flat at y = 0. Radius 1 (scaled). */
function ringMesh(device: pc.GraphicsDevice, hex: string, bands: [number, number][]): pc.Mesh {
  const SEG = 40;
  const c = lin(hex);
  const verts: V[] = [];
  for (const [r, a] of bands)
    for (let k = 0; k < SEG; k++) {
      const t = (k / SEG) * Math.PI * 2;
      verts.push([Math.cos(t) * r, 0, Math.sin(t) * r, c, a]);
    }
  const idx: number[] = [];
  for (let b = 0; b < bands.length - 1; b++)
    for (let k = 0; k < SEG; k++) {
      const a = b * SEG + k;
      const d = b * SEG + ((k + 1) % SEG);
      idx.push(a, d, d + SEG, a, d + SEG, a + SEG);
    }
  return lightMesh(device, verts, idx);
}

/** The gold ribbon: a strip winding up round the shaft from the fireflies, faint at both ends. */
function ribbonMesh(device: pc.GraphicsDevice): pc.Mesh {
  const B = WAYMARK.beam;
  const y0 = .65;
  const N = 120;
  const c = lin(PALETTE.signal.waymarkRibbon);
  const verts: V[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * B.ribbonTurns * Math.PI * 2;
    const r = 0.06 + 0.46 * Math.min(1, t * 5);
    const y = y0 + t * (B.ribbonTop - y0);
    const alpha = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.6) * (t < 0.04 ? t / 0.04 : 1);
    const w = (B.ribbonWidth / 2) * (1 - 0.5 * t);
    verts.push([Math.cos(a) * r, y - w, Math.sin(a) * r, c, alpha]);
    verts.push([Math.cos(a) * r, y + w, Math.sin(a) * r, c, alpha]);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  return lightMesh(device, verts, idx);
}

/** A glowing leaf drifting up the shaft: pointed at both ends, a little curl along its middle. */
function leafMesh(device: pc.GraphicsDevice, hex: string): pc.Mesh {
  const c = lin(hex);
  const verts: V[] = [
    [0, 0, 0, c, 0.9],
    [0, -0.1, 0, c, 0.5],
    [0.045, 0, 0.012, c, 0.7],
    [0, 0.1, 0, c, 0.5],
    [-0.045, 0, 0.012, c, 0.7],
  ];
  return lightMesh(device, verts, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
}

/** Shared meshes (built once per device): every view of the waymark and every glow it leaves draws from these. */
interface Meshes {
  beam: pc.Mesh;
  wave: pc.Mesh;
  ribbon: pc.Mesh;
  leaves: pc.Mesh[];
}

/** A completion wave lives independently of the next objective. */
interface Glow {
  root: pc.Entity;
  wave: pc.Entity;
  waveMat: pc.StandardMaterial;
  age: number;
  released: boolean;
  /** world position of the spot */
  at: pc.Vec3;
  kind: GoalKind;
}

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** A single navigation beam, a local field of discoveries, and overlapping completion pulses. */
export class Waymark {
  private root: pc.Entity;
  private beam: pc.Entity;
  private ribbon: pc.Entity;
  private leaves: pc.Entity[] = [];
  private lights: DiscoveryLights;
  private nearby: Discovery[] = [];
  private scanIn = 0;
  private layer?: string;
  private beamMat: pc.StandardMaterial;
  private ribbonMat: pc.StandardMaterial;
  private meshes: Meshes;
  private glows: Glow[] = [];
  private worldParent: pc.Entity;
  private time = 0;
  /** 0 … 1: how far it has faded in */
  private shown = 0;
  /** where it stands now (the goal it fades towards may be elsewhere) */
  private at?: Spot;
  /** it has shown fully at `at` (only a goal the player could see blooms when done) */
  private seen = false;
  /** after a pulse, the next beam waits this long (s) */
  private wait = 0;
  reducedMotion = false;
  /** true while a vista or cutscene has the camera: a Bloom Pulse waits for it */
  held = false;
  /** the moment a pulse lets go: where, and for what (the game adds sparks and the chime) */
  onPulse?: (at: pc.Vec3, kind: GoalKind) => void;

  constructor(
    private sim: Sim,
    parent: pc.Entity,
  ) {
    const device = pc.AppBase.getApplication()!.graphicsDevice;
    this.worldParent = parent;
    this.meshes = {
      beam: beamMesh(device),
      wave: ringMesh(device, PALETTE.signal.bloomPulse, [[0.55, 0], [0.82, 0.35], [0.94, 1], [1, 0]]),
      ribbon: ribbonMesh(device),
      leaves: [leafMesh(device, PALETTE.signal.waymarkLeaf), leafMesh(device, PALETTE.signal.waymarkLeafGold)],
    };
    for (const mesh of Object.values(this.meshes).flat()) mesh.incRefCount();
    this.root = group(parent, 'waymark');
    const B = WAYMARK.beam;
    this.beamMat = lightMaterial(B.glow);
    this.ribbonMat = lightMaterial(B.glow);
    this.beam = group(this.root, 'beam');
    this.beam.addComponent('render', { meshInstances: [new pc.MeshInstance(this.meshes.beam, this.beamMat)], castShadows: false, receiveShadows: false });
    this.ribbon = group(this.root, 'ribbon');
    this.ribbon.addComponent('render', { meshInstances: [new pc.MeshInstance(this.meshes.ribbon, this.ribbonMat)], castShadows: false, receiveShadows: false });
    for (let i = 0; i < B.leaves; i++) {
      const e = group(this.root, `leaf-${i}`);
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(this.meshes.leaves[i % 2], this.ribbonMat)], castShadows: false, receiveShadows: false });
      this.leaves.push(e);
    }
    this.lights = new DiscoveryLights(parent, device);
    this.root.enabled = false;
  }

  /** Gone at once (photo mode: nothing of the game's pointers in the picture), and any glow left behind with it. */
  hide() {
    this.lights.root.enabled = false;
    this.scanIn = 0;
    this.shown = 0;
    this.root.enabled = false;
    for (const g of this.glows) this.dropGlow(g);
    this.glows = [];
    setBloomWave(0, 0, 0, 0);
  }

  /** Where it is standing, while it shows (tests and screenshots read it). */
  get place(): { roofId: string; x: number; z: number } | undefined {
    return this.root.enabled ? this.at : undefined;
  }

  /** What the review shots and tests read: the beam's share (1 far … 0 arrived), the goal kind, glows left. */
  get state() {
    return { shown: this.shown, beam: this.beamShare, kind: this.at?.kind, glows: this.glows.length, pulsing: this.glows.some((g) => g.age < WAYMARK.pulse.waveTime + WAYMARK.pulse.gather) };
  }

  /** #976: a Bloom Pulse is still flashing (a conversation scene waits for it: the speakers' faces would be behind it). */
  get blooming(): boolean {
    return this.glows.some((g) => pulseFlashing(g.age));
  }

  /**
   * #976: a conversation scene starts. A pulse leaves nothing behind once its wave is done, so there is only something
   * to clear with reduced motion, where the first line comes straight away: then the pulse and the waymark go at once.
   */
  quiet() {
    if (!this.reducedMotion) return;
    for (const g of this.glows) this.dropGlow(g);
    this.glows = [];
    setBloomWave(0, 0, 0, 0);
    this.shown = 0;
    this.root.enabled = false;
  }

  private beamShare = 1;
  private foot = new pc.Vec3();
  private tip = new pc.Vec3();
  private sample = new pc.Vec3();
  private projection = { base: this.foot, above: this.tip };

  /** Sample the lower shaft only. A distant tip crossing the HUD doesn't need a second cue. */
  projectBeam(camera: pc.CameraComponent) {
    if (!this.root.enabled || this.shown * this.beamShare < .35) return;
    const p = this.root.getPosition();
    camera.worldToScreen(p, this.foot);
    this.sample.copy(p);
    this.sample.y += Math.min(6, WAYMARK.beam.height);
    camera.worldToScreen(this.sample, this.tip);
    return this.projection;
  }
  private bot?: { roofId: string; x: number; z: number };

  /**
   * The game did something that finishes goals of `kinds` (a gate opened, a pile dug, a landmark woken…), at `where`
   * when it knows. If that was the goal the waymark stands on, the target releases its Bloom Pulse and the next beam
   * waits for it. True if it bloomed.
   */
  done(kinds: readonly GoalKind[], where?: { roofId?: string; x: number; z: number }): boolean {
    if (!doneHere(this.at, kinds, where, this.bot, WAYMARK.pulse.reach, this.seen)) return false;
    this.bloom();
    this.scanIn = 0;
    this.at = undefined;
    this.seen = false;
    this.shown = 0;
    this.wait = WAYMARK.pulse.wait;
    return true;
  }

  /** The world position of a spot on its layer (the top of its tile). */
  private worldOf(s: { roofId: string; x: number; z: number }): pc.Vec3 | undefined {
    const layer = this.sim.grid.layer(s.roofId);
    if (!layer) return undefined;
    const lv = this.sim.grid.terraced(s.roofId) ? heightAt(s.x, s.z, layer.gen) : undefined;
    return new pc.Vec3(layer.origin[0] + s.x, layer.origin[1] + layer.height + SLAB_TOP + (lv !== undefined ? levelY(lv) : 0), layer.origin[2] + s.z);
  }

  /**
   * Each frame. `goal`: the current goal, or undefined to fade out. `show`: false while something else owns the
   * screen (building, photo mode, a cutscene). `bot`: bloombot's cell position (the beam fades as bloombot arrives).
   * `camera`: the camera's world position (the shaft turns to face it). `night`: 0 by day … 1 at night.
   */
  update(dt: number, goal: GoalSpot | undefined, show: boolean, bot: { roofId: string; x: number; z: number } | undefined, camera: pc.Vec3, night: number) {
    this.time += dt;
    const B = WAYMARK.beam;
    const dark = Math.max(0, Math.min(1, night));
    const glow = B.glow + (B.nightGlow - B.glow) * dark;
    // a pulse waits while a vista or cutscene has the camera, so it plays where the player can see it
    this.updateGlows(this.held ? 0 : dt);
    const next: Spot | undefined = goal ? { roofId: goal.roofId, x: goal.x, z: goal.z, kind: goal.kind } : undefined;
    this.bot = bot;
    // the next beam waits for the pulse, and so for a vista that holds it
    if (!this.held) this.wait = Math.max(0, this.wait - dt);
    const moved = !!next && !!this.at && (this.at.roofId !== next.roofId || Math.hypot(this.at.x - next.x, this.at.z - next.z) > 0.25);
    const want = show && !!next && !moved && this.wait === 0 ? 1 : 0;
    const step = dt / B.fade;
    this.shown = want > this.shown ? Math.min(want, this.shown + step) : Math.max(want, this.shown - step);
    // faded right out: move to the new goal (it fades in there)
    if (this.shown === 0 && next && (!this.at || moved)) {
      this.at = next;
      this.seen = false;
    }
    if (this.at && next && !moved) this.at.kind = next.kind;
    if (this.shown > 0.9) this.seen = true;
    const on = this.shown > 0.001 && !!this.at;
    if (this.root.enabled !== on) this.root.enabled = on;
    this.localLights(dt, bot, show, dark);
    if (!on) return;
    const at = this.at!;
    const w = this.worldOf(at);
    if (!w) return;
    this.root.setPosition(w.x, w.y, w.z);
    const yaw = (Math.atan2(camera.x - w.x, camera.z - w.z) * 180) / Math.PI;
    // Nearby discovery lights take over as the shaft fades.
    const d = bot && bot.roofId === at.roofId ? Math.hypot(bot.x - at.x, bot.z - at.z) : Infinity;
    const share = smooth((d - B.close) / (B.far - B.close));
    this.beamShare += (share - this.beamShare) * Math.min(1, dt * 4);
    this.beam.setLocalEulerAngles(0, yaw, 0);
    const breath = this.reducedMotion ? 1 : 1 - B.breathDepth * (0.5 + 0.5 * Math.sin((this.time * Math.PI * 2) / B.breath));
    const ease = smooth(this.shown);
    // The camera can swing through the shaft while the bot is still several tiles away.
    // Fade its whole silhouette together before it washes out the foreground.
    const clearance = Math.hypot(camera.x - w.x, camera.z - w.z);
    const bs = this.beamShare * smooth((clearance - B.footWidth) / B.far);
    this.beam.enabled = bs > 0.01;
    this.ribbon.enabled = bs > 0.01;
    this.beamMat.opacity = ease * breath * bs;
    this.beamMat.emissiveIntensity = glow;
    this.beamMat.update();
    this.ribbonMat.opacity = ease * bs;
    this.ribbonMat.emissiveIntensity = glow * 1.1;
    this.ribbonMat.update();
    this.ribbon.setLocalEulerAngles(0, this.reducedMotion ? 0 : (this.time * B.ribbonSpin) % 360, 0);
    // leaves rise slowly on wide spirals, tumbling as they go, shrinking away near the top
    const n = this.leaves.length;
    for (let i = 0; i < n; i++) {
      const phase = this.reducedMotion ? (i + 0.5) / n : (this.time / B.leafRise + i / n) % 1;
      const a = i * 2.39996 + (this.reducedMotion ? 0 : this.time * 0.5);
      const r = B.footWidth * (0.3 + 0.6 * ((i * 0.618) % 1));
      const s = 1.6 * ease * bs * Math.sin(Math.PI * phase);
      const e = this.leaves[i];
      e.enabled = s > 0.01;
      e.setLocalPosition(Math.cos(a) * r, 0.5 + phase * B.leafTop, Math.sin(a) * r);
      e.setLocalScale(s, s, s);
      if (!this.reducedMotion) e.setLocalEulerAngles(this.time * (40 + i * 7), this.time * (60 + i * 11), this.time * 30 + i * 40);
    }
  }

  /** Scan at walking cadence. Draw at frame cadence so drifting fireflies and Keepers move smoothly. */
  private localLights(dt: number, bot: Location | undefined, show: boolean, dark: number) {
    if (!show || !bot) {
      this.lights.root.enabled = false;
      this.scanIn = 0;
      return;
    }
    this.scanIn -= dt;
    if (this.scanIn <= 0 || this.layer !== bot.roofId) {
      this.nearby = discoveries(this.sim, bot, this.shown > 0 ? this.at : undefined);
      this.layer = bot.roofId;
      this.scanIn = .22;
    }
    const goal = this.at?.roofId === bot.roofId && this.shown > 0 ? this.at : undefined;
    const draw = (p: Discovery, primary: boolean) => {
      const dx = bot.x - p.x, dz = bot.z - p.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= REACH) return;
      const left = p.pile ? this.sim.salvage.left(p.pile.id) : 1;
      if (left <= 0) return;
      const world = this.worldOf(p);
      if (!world) return;
      const amount = primary ? smooth(this.shown) * (1 - this.beamShare) : .67 * smooth((REACH - distance) / 2);
      if (amount > .01) this.lights.add(p, left, world, dx, dz, this.time, amount * (1 + (p.pile ? .85 : -.22) * dark), this.reducedMotion, primary, dark);
    };
    for (const p of this.nearby) if (p.keeper) {
      const pose = this.sim.keepers.pose(p.keeper);
      p.x = pose.x;
      p.z = pose.z;
    }
    const match = goal && this.nearby.find(p => p.kind === goal.kind &&
      Math.max(Math.abs(p.x - goal.x), Math.abs(p.z - goal.z)) <= (p.size ?? 1) / 2);
    if (goal) {
      if (match) draw(match, true);
      else if (goal.kind === 'pile') {
        const pile = this.sim.salvage.pileAt(Math.floor(goal.x), Math.floor(goal.z));
        if (pile) draw({ ...goal, pile }, true);
      } else draw(goal, true);
    }
    for (const p of this.nearby) if (p !== match) draw(p, false);
    this.lights.commit();
  }

  private bloom() {
    const at = this.at;
    const w = at && this.worldOf(at);
    if (!at || !w) return;
    // keep a few at most (an older glow goes at once)
    while (this.glows.length >= 3) this.dropGlow(this.glows.shift()!);
    const root = group(this.worldParent, 'waymark-glow');
    root.setPosition(w.x, w.y, w.z);
    const waveMat = lightMaterial(WAYMARK.pulse.flash * 0.6);
    const wave = group(root, 'wave');
    wave.setLocalPosition(0, 0.04, 0);
    wave.addComponent('render', { meshInstances: [new pc.MeshInstance(this.meshes.wave, waveMat)], castShadows: false, receiveShadows: false });
    wave.enabled = false;
    this.glows.push({ root, wave, waveMat, age: 0, released: false, at: w, kind: at.kind });
    this.root.enabled = false;
  }

  private dropGlow(g: Glow) {
    g.waveMat.destroy();
    g.root.destroy();
  }

  /** Let each completion fire its chime and outward wave once. */
  private updateGlows(dt: number) {
    const P = WAYMARK.pulse;
    let wave: [number, number, number, number] = [0, 0, 0, 0];
    for (const g of this.glows) {
      g.age += dt;
      const t = g.age;
      const rm = this.reducedMotion;
      if (t >= P.gather) {
        if (!g.released) {
          g.released = true;
          this.onPulse?.(g.at.clone(), g.kind);
        }
        // the ring of light racing out over the ground (the grass and flowers lean as it passes)
        const wt = (t - P.gather) / P.waveTime;
        g.wave.enabled = !rm && wt < 1;
        if (g.wave.enabled) {
          const r = 0.3 + (P.wave - 0.3) * (1 - Math.pow(1 - wt, 2));
          g.wave.setLocalScale(r, 1, r);
          g.waveMat.opacity = Math.pow(1 - wt, 1.3);
          g.waveMat.update();
          wave = [g.at.x, g.at.z, r, P.sway * (1 - wt)];
        }
      }
    }
    for (const g of this.glows.filter((x) => x.age > P.gather + P.waveTime)) this.dropGlow(g);
    this.glows = this.glows.filter((x) => x.age <= P.gather + P.waveTime);
    if (wave[3] > 0 || this.waveOn) setBloomWave(...wave);
    this.waveOn = wave[3] > 0;
  }

  private waveOn = false;
}
