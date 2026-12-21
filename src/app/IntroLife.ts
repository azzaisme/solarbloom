/**
 * Story #980: the life around the intro's shots in the world, so no shot has only one thing moving in it. The owner
 * (21 Dec 2026): "It looks flat when only one thing happens at a time."
 *
 * Out on the bay: gulls wheel over the water and glide past the boat, small fish jump and drop back with a ring of
 * ripples, the boat leaves a wake of rings and pushes mist that drifts low over the swell. In the dead park: dry
 * leaves blow across the paving and down the steps, a little dust devil turns by the fountain, and sparrows hop on
 * the rim beside the one that looks for water. At the jetty: two gulls stand on the planks and lift off when the boat
 * knocks, a pair of ducks paddles past, and Bloombot's push off the boat and its landing on the planks splash and
 * scuff. The camera breathes a little, as if held.
 *
 * Everything here is made once, the first time a shot needs it, and pooled: nothing is allocated per frame. With
 * reduced motion none of it is drawn and the camera holds still.
 */
import * as pc from 'playcanvas';
import { playClip, type Critter, type CritterModels } from '../rendering/CritterModels';

type Vec = { x: number; y: number; z: number };
export type LifeShot = 'none' | 'sea' | 'park' | 'jetty' | 'close' | 'rise' | 'climb' | 'page';

export interface IntroLifeHost {
  parent: pc.Entity;
  critters: CritterModels;
  reducedMotion(): boolean;
  /** the sea's surface (world height) */
  sea(): number;
  /** the ground's top at a world point (the sea's where there is none) */
  groundAt(x: number, z: number): number;
  /** open water at a world point: not the jetty (and a little round it), the beach or any land */
  openWater(x: number, z: number): boolean;
  /** the dry fountain's middle and its rim's height (world) */
  fountain(): Vec;
  /** where Bloombot stands once ashore (world, on the planks) */
  ashore(): Vec;
  /** the camera: where it is and the way it looks (a unit vector), so the life gathers where it can be seen */
  camera(): pc.Vec3;
  cameraForward(): pc.Vec3;
}

/** The numbers: counts, sizes (metres), speeds (metres a second) and times (seconds). */
export const INTRO_LIFE = {
  gulls: { count: 9, length: 0.42, speed: 3.2, radius: [3, 7.5] as const, height: [1.6, 5] as const, ahead: 14, park: 8, near: 4 },
  /** the two that stand on the jetty until the knock */
  standing: { count: 2, lift: 0.5, speed: 2.6 },
  // `clear`: how far (metres) every jump keeps from the jetty's planks
  fish: { clear: 0.6, count: 6, length: 0.26, every: [0.4, 1.1] as const, near: [3, 11] as const, cone: 0.6, up: [0.3, 0.65] as const, seconds: [0.55, 0.85] as const },
  ripples: { count: 48, seconds: 1.8, grow: 1.4, lift: 0.07 },
  wake: { every: 0.16, size: 0.7 },
  mist: { count: 24, size: [2.4, 5] as const, drift: 0.35, opacity: 0.32, near: [4, 26] as const, cone: 0.9 },
  leaves: { count: 60, size: 0.085, wind: [1.3, 0.25, -0.6] as const, spread: 7 },
  dust: { count: 34, radius: 0.6, height: 1.8, turn: 2.4, opacity: 0.6 },
  sparrows: { count: 3, size: 0.26 },
  ducks: { count: 3, length: 0.36, speed: 0.32, clear: 1.5 },
  /** the camera held by hand: metres of sway at the eye and the look, and how fast it breathes (hertz) */
  hand: { eye: 0.035, look: 0.025, hz: [0.21, 0.33, 0.17] as const },
};

const rnd = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** a soft white ring on black-clear, for ripples */
function ringTexture(device: pc.GraphicsDevice): pc.Texture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, a] of [[0, 0], [0.62, 0], [0.8, 0.9], [0.88, 0.5], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  const t = new pc.Texture(device, { width: n, height: n, format: pc.PIXELFORMAT_RGBA8, mipmaps: true });
  t.setSource(c);
  return t;
}

/** a soft round puff, for mist and dust */
function puffTexture(device: pc.GraphicsDevice): pc.Texture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, a] of [[0, 1], [0.35, 0.6], [0.7, 0.15], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  const t = new pc.Texture(device, { width: n, height: n, format: pc.PIXELFORMAT_RGBA8, mipmaps: true });
  t.setSource(c);
  return t;
}

function softMat(tex: pc.Texture, color: [number, number, number], additive = false): pc.StandardMaterial {
  const m = new pc.StandardMaterial();
  m.diffuse = new pc.Color(0, 0, 0);
  m.emissive = new pc.Color(...color);
  m.useLighting = false;
  m.useSkybox = false;
  m.specular = new pc.Color(0, 0, 0);
  m.opacityMap = tex;
  m.opacityMapChannel = 'a';
  m.blendType = additive ? pc.BLEND_ADDITIVE : pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  return m;
}

/** a flat card (a plane, facing +y) with its own opacity */
interface Card {
  e: pc.Entity;
  mi?: pc.MeshInstance;
}
function card(parent: pc.Entity, m: pc.Material, name: string): Card {
  const e = new pc.Entity(name);
  e.addComponent('render', { type: 'plane', material: m, castShadows: false, receiveShadows: false });
  parent.addChild(e);
  e.enabled = false;
  return { e, mi: e.render?.meshInstances[0] };
}
function fade(c: Card, a: number) {
  c.mi?.setParameter('material_opacity', Math.max(0, Math.min(1, a)));
}

interface Ripple extends Card {
  at: Vec;
  age: number;
  size: number;
  strength: number;
}
interface Flyer {
  root: pc.Entity;
  model?: Critter;
  /** its circle: centre, radius, height, phase, way round (+1 / −1) */
  r: number;
  h: number;
  a: number;
  dir: number;
  bank: number;
}
interface Standing {
  root: pc.Entity;
  model?: Critter;
  at: Vec;
  yaw: number;
  /** seconds since it lifted off (under 0: still standing) */
  off: number;
  away: Vec;
}
interface Fish {
  root: pc.Entity;
  model?: Critter;
  t: number;
  len: number;
  up: number;
  from: Vec;
  to: Vec;
  wait: number;
}
interface Mist extends Card {
  at: Vec;
  size: number;
  phase: number;
}
interface Leaf {
  e: pc.Entity;
  at: Vec;
  spin: Vec;
  turn: Vec;
  phase: number;
}
interface Hopper {
  root: pc.Entity;
  model?: Critter;
  angle: number;
  hop: number;
  wait: number;
  from: number;
  to: number;
}
interface Duck {
  root: pc.Entity;
  model?: Critter;
  k: number;
  ring: number;
  /** its way across the picture this shot (world, on the water) */
  from: Vec;
  to: Vec;
}

export class IntroLife {
  private root = new pc.Entity('intro-life');
  private made = false;
  private clock = 0;
  private r = rnd(980);
  private ripples: Ripple[] = [];
  private gulls: Flyer[] = [];
  private standing: Standing[] = [];
  private fish: Fish[] = [];
  private mist: Mist[] = [];
  private leaves: Leaf[] = [];
  private dust: Card[] = [];
  private hoppers: Hopper[] = [];
  private ducks: Duck[] = [];
  /** the ducks wait for the next frame's camera to be placed */
  private ducksDue = false;
  private wakeT = 0;
  private lastBoat?: Vec;
  /** the gulls on the planks have been scared off (the boat knocked) */
  private scared = false;
  private shown: LifeShot = 'none';

  constructor(
    private host: IntroLifeHost,
    private device: pc.GraphicsDevice,
  ) {
    host.parent.addChild(this.root);
    this.root.enabled = false;
  }

  /** the number of moving things it is drawing now (tests and the review shots) */
  get moving(): number {
    let n = 0;
    for (const g of this.gulls) n += g.root.enabled ? 1 : 0;
    for (const s of this.standing) n += s.root.enabled ? 1 : 0;
    for (const f of this.fish) n += f.root.enabled ? 1 : 0;
    for (const p of this.ripples) n += p.e.enabled ? 1 : 0;
    for (const m of this.mist) n += m.e.enabled ? 1 : 0;
    for (const l of this.leaves) n += l.e.enabled ? 1 : 0;
    for (const d of this.dust) n += d.e.enabled ? 1 : 0;
    for (const h of this.hoppers) n += h.root.enabled ? 1 : 0;
    for (const d of this.ducks) n += d.root.enabled ? 1 : 0;
    return n;
  }

  private make() {
    if (this.made) return;
    this.made = true;
    const L = INTRO_LIFE;
    const ring = softMat(ringTexture(this.device), [0.93, 0.96, 1]);
    const puff = puffTexture(this.device);
    const mistMat = softMat(puff, [0.92, 0.9, 0.95]);
    const dustMat = softMat(puff, [0.95, 0.8, 0.64]);
    for (let i = 0; i < L.ripples.count; i++) this.ripples.push({ ...card(this.root, ring, 'ripple'), at: { x: 0, y: 0, z: 0 }, age: 99, size: 1, strength: 1 });
    for (let i = 0; i < L.mist.count; i++) this.mist.push({ ...card(this.root, mistMat, 'mist'), at: { x: 0, y: 0, z: 0 }, size: lerp(L.mist.size[0], L.mist.size[1], this.r()), phase: this.r() * 6.28 });
    for (let i = 0; i < L.dust.count; i++) this.dust.push(card(this.root, dustMat, 'dust'));
    const leafMats = ['#9a5a2c', '#b47a3a', '#7d4a26', '#c49250'].map((hex) => {
      const m = new pc.StandardMaterial();
      m.diffuse = new pc.Color().fromString(hex);
      m.cull = pc.CULLFACE_NONE;
      m.gloss = 0.2;
      m.update();
      return m;
    });
    for (let i = 0; i < L.leaves.count; i++) {
      const e = new pc.Entity('leaf');
      e.addComponent('render', { type: 'plane', material: leafMats[i % leafMats.length], castShadows: false, receiveShadows: false });
      const s = L.leaves.size * (0.7 + this.r() * 0.7);
      e.setLocalScale(s, s, s * 1.5);
      this.root.addChild(e);
      e.enabled = false;
      this.leaves.push({ e, at: { x: 0, y: -99, z: 0 }, spin: { x: this.r() * 360, y: this.r() * 360, z: this.r() * 360 }, turn: { x: 200 + this.r() * 400, y: 100 + this.r() * 200, z: 150 + this.r() * 300 }, phase: this.r() * 6.28 });
    }
    const animal = (kind: Parameters<CritterModels['make']>[0], length: number, start: string, onto: { root: pc.Entity; model?: Critter }) => {
      void this.host.critters.make(kind, { length, start, shadows: false }).then((c) => {
        if (!c) return;
        onto.model = c;
        onto.root.addChild(c.holder);
      });
    };
    for (let i = 0; i < L.gulls.count; i++) {
      const root = new pc.Entity('gull');
      this.root.addChild(root);
      const f: Flyer = { root, r: lerp(L.gulls.radius[0], L.gulls.radius[1], this.r()), h: lerp(L.gulls.height[0], L.gulls.height[1], this.r()), a: this.r() * 6.28, dir: this.r() < 0.5 ? 1 : -1, bank: 0 };
      this.gulls.push(f);
      // the songbird: it has a flying clip (the pigeon has none, only a walk, so it walked on air)
      animal('songbird', L.gulls.length, 'fly', f);
    }
    for (let i = 0; i < L.standing.count; i++) {
      const root = new pc.Entity('gull-standing');
      this.root.addChild(root);
      const s: Standing = { root, at: { x: 0, y: 0, z: 0 }, yaw: 0, off: -1, away: { x: 0, y: 0, z: 0 } };
      this.standing.push(s);
      animal('songbird', L.gulls.length * 0.8, 'idle', s);
    }
    for (let i = 0; i < L.fish.count; i++) {
      const root = new pc.Entity('fish');
      this.root.addChild(root);
      const f: Fish = { root, t: -1, len: 0.7, up: 0.4, from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 }, wait: this.r() * 2 };
      this.fish.push(f);
      animal('rainbow-minnow', L.fish.length, 'move', f);
    }
    for (let i = 0; i < L.sparrows.count; i++) {
      const root = new pc.Entity('sparrow');
      this.root.addChild(root);
      const h: Hopper = { root, angle: 2.2 + i * 1.5, hop: -1, wait: 0.4 + this.r(), from: 0, to: 0 };
      this.hoppers.push(h);
      animal('songbird', L.sparrows.size, 'idle', h);
    }
    for (let i = 0; i < L.ducks.count; i++) {
      const root = new pc.Entity('duck');
      this.root.addChild(root);
      const d: Duck = { root, k: i * 0.08, ring: this.r(), from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: 0 } };
      this.ducks.push(d);
      animal('duck', L.ducks.length * (i ? 0.85 : 1), 'move', d);
    }
  }

  // ───────── ripples ─────────

  /** a ring of ripples on the water at `at`: `size` its last width (metres) */
  splash(at: Vec, size = 0.8, strength = 1) {
    if (this.host.reducedMotion() || !this.made) return;
    let best = this.ripples[0];
    for (const p of this.ripples) if (p.age > best.age) best = p;
    best.at.x = at.x;
    best.at.y = this.host.sea() + INTRO_LIFE.ripples.lift;
    best.at.z = at.z;
    best.age = 0;
    best.size = size;
    best.strength = strength;
    best.e.enabled = true;
  }

  private drawRipples(dt: number) {
    const R = INTRO_LIFE.ripples;
    for (const p of this.ripples) {
      if (!p.e.enabled) continue;
      p.age += dt;
      const k = p.age / R.seconds;
      if (k >= 1) {
        p.e.enabled = false;
        continue;
      }
      const s = p.size * (0.25 + (1 - (1 - k) * (1 - k)) * R.grow);
      p.e.setPosition(p.at.x, p.at.y, p.at.z);
      p.e.setLocalScale(s, s, s);
      // faint right under the lens (a ring there fills half the frame)
      const cam = this.host.camera();
      const near = Math.min(1, Math.max(0.15, (Math.hypot(cam.x - p.at.x, cam.z - p.at.z) - 1) / 4));
      fade(p, (1 - k) * 0.9 * p.strength * near);
    }
  }

  // ───────── per shot ─────────

  /** The boat knocked against the jetty: the standing gulls lift off. */
  knock(boat: Vec) {
    this.scared = true;
    this.splash({ x: boat.x, y: 0, z: boat.z }, 1.6, 0.9);
  }

  /** The intro is over: everything goes. */
  clear() {
    this.root.enabled = false;
    this.shown = 'none';
    this.scared = false;
    this.lastBoat = undefined;
    for (const s of this.standing) s.off = -1;
  }

  /**
   * Per frame while a shot is on: `boat` where the boat is now (world, at the sea) and its heading. Returns the
   * camera's hand-held sway for the shot (metres, at the eye and the look).
   */
  update(dt: number, shot: LifeShot, boat: Vec & { hx: number; hz: number }): { eye: Vec; look: Vec } {
    const still = { eye: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };
    if (this.host.reducedMotion() || shot === 'none') {
      this.root.enabled = false;
      return still;
    }
    this.make();
    this.root.enabled = true;
    this.clock += dt;
    if (shot !== this.shown) {
      this.enter(shot, boat);
      this.shown = shot;
    } else if (this.ducksDue) {
      this.ducksDue = false;
      const { dist, a0, a1 } = this.duckLine(boat);
      this.ducks.forEach((d, i) => {
        d.from = this.ahead(dist + i * 0.4, a0);
        d.to = this.ahead(dist + 0.5 + i * 0.4, a1);
        d.k = -i * 0.07;
      });
    }
    const water = shot !== 'park';
    this.drawRipples(dt);
    this.drawWake(dt, boat, water);
    this.drawGulls(dt, shot, boat);
    this.drawStanding(dt, water);
    this.drawFish(dt, water && shot !== 'page', boat);
    this.drawMist(dt, shot === 'sea' || shot === 'jetty', boat);
    this.drawLeaves(dt, shot === 'park' || shot === 'page');
    this.drawDust(shot === 'park');
    this.drawHoppers(dt, shot === 'park');
    this.drawDucks(dt, shot !== 'sea' && shot !== 'park');
    const H = INTRO_LIFE.hand;
    const c = this.clock;
    const n = (hz: number, ph: number) => Math.sin(c * Math.PI * 2 * hz + ph) * 0.6 + Math.sin(c * Math.PI * 2 * hz * 2.3 + ph * 1.7) * 0.4;
    return {
      eye: { x: n(H.hz[0], 0) * H.eye, y: n(H.hz[1], 1.3) * H.eye * 0.7, z: n(H.hz[2], 2.1) * H.eye },
      look: { x: n(H.hz[1], 0.7) * H.look, y: n(H.hz[2], 2.9) * H.look * 0.6, z: n(H.hz[0], 1.1) * H.look },
    };
  }

  /** a point on the water ahead of the camera: `d` metres out, `a` radians off its line of sight */
  private ahead(d: number, a: number): Vec {
    const c = this.host.camera();
    const f = this.host.cameraForward();
    const l = Math.hypot(f.x, f.z) || 1;
    const fx = f.x / l;
    const fz = f.z / l;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return { x: c.x + (fx * ca - fz * sa) * d, y: this.host.sea(), z: c.z + (fz * ca + fx * sa) * d };
  }
  /** is a point within `cone` radians of the camera's line of sight, and in front of it? */
  private seen(p: Vec, cone: number): boolean {
    const c = this.host.camera();
    const f = this.host.cameraForward();
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const d = Math.hypot(dx, dz) || 1;
    const l = Math.hypot(f.x, f.z) || 1;
    return (dx * f.x + dz * f.z) / (d * l) > Math.cos(cone);
  }

  /**
   * Where the ducks cross the picture: a distance ahead and the angles (radians off the line of sight) they swim
   * from and to. Across the whole picture when nothing is in the way; otherwise along one side, clear of the boat
   * (`boat`, in the world) and on open water, trying the far side first.
   */
  duckLine(boat: Vec): { dist: number; a0: number; a1: number } {
    const c = this.host.camera();
    const hides = (p: Vec) => {
      // does the line from the camera to p pass within the boat's reach (its middle, about 1.5 m round)?
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const t = Math.max(0, Math.min(1, ((boat.x - c.x) * dx + (boat.z - c.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(c.x + dx * t - boat.x, c.z + dz * t - boat.z) < INTRO_LIFE.ducks.clear;
    };
    const clear = (dist: number, a0: number, a1: number) => {
      for (let k = 0; k <= 6; k++) {
        const p = this.ahead(dist + 0.5 * (k / 6), lerp(a0, a1, k / 6));
        if (!this.host.openWater(p.x, p.z) || hides(p)) return false;
      }
      return true;
    };
    const first = this.r() < 0.5 ? 1 : -1;
    for (const dist of [6.5, 5, 8, 4]) {
      if (clear(dist, -0.55 * first, 0.55 * first)) return { dist, a0: -0.55 * first, a1: 0.55 * first };
      // (inside the picture: the close shots see about 0.45 radians either side at 16:10)
      for (const side of [first, -first]) if (clear(dist, 0.42 * side, 0.14 * side)) return { dist, a0: 0.42 * side, a1: 0.14 * side };
    }
    return { dist: 6.5, a0: -0.55 * first, a1: 0.55 * first };
  }

  /** a new shot: put what belongs in it where it starts */
  private enter(shot: LifeShot, boat: Vec) {
    if (shot === 'sea' || shot === 'jetty') {
      // mist about the boat's way, ahead of it and to both sides
      const M = INTRO_LIFE.mist;
      for (const m of this.mist) {
        const p = this.ahead(lerp(M.near[0], M.near[1], this.r()), (this.r() - 0.5) * 2 * M.cone);
        m.at.x = p.x;
        m.at.z = p.z;
        m.at.y = this.host.sea() + m.size * 0.18;
      }
      void boat;
    }
    if (shot === 'park' || shot === 'page') for (const l of this.leaves) l.at.y = -99;
    if (shot === 'jetty' || shot === 'close' || shot === 'rise' || shot === 'climb' || shot === 'page') {
      // two gulls out on the jetty's far end, past where Bloombot will stand (the sea end, away from the beach)
      const a = this.host.ashore();
      this.standing.forEach((s, i) => {
        s.at.x = a.x + 0.35 + i * 0.55;
        s.at.z = a.z + 2.1 + i * 0.35;
        s.at.y = this.host.groundAt(s.at.x, s.at.z);
        s.yaw = 2.4 + i * 1.1;
        s.away = { x: s.at.x - 4 - i * 3, y: s.at.y + 5, z: s.at.z + 7 + i * 2 };
      });
    }
    if (shot !== 'park' && shot !== 'sea') {
      // the ducks paddle across the water in the picture, one a little behind the other, on a line the boat doesn't
      // hide (the close shots look straight at it) and that stays on open water
      // (placed a frame in, once the camera has moved to the new shot)
      this.ducksDue = true;
      for (const d of this.ducks) d.k = -1;
    }
    if (shot === 'park') {
      this.hoppers.forEach((h, i) => {
        h.angle = 2.2 + i * 1.5;
        h.hop = -1;
        h.wait = 0.3 + i * 0.45;
      });
    }
  }

  private drawWake(dt: number, boat: Vec & { hx: number; hz: number }, on: boolean) {
    const last = this.lastBoat;
    this.lastBoat = { x: boat.x, y: boat.y, z: boat.z };
    if (!on || !last) return;
    const speed = Math.hypot(boat.x - last.x, boat.z - last.z) / Math.max(dt, 1e-3);
    this.wakeT += dt;
    const W = INTRO_LIFE.wake;
    if (speed < 0.05 || this.wakeT < W.every) return;
    this.wakeT = 0;
    // rings off the stern, and a smaller one off each side of the bow
    const k = 0.55 + 0.45 * Math.min(1, speed / 0.8);
    this.splash({ x: boat.x - boat.hx * 0.5, y: 0, z: boat.z - boat.hz * 0.5 }, W.size * (1 + k), 0.55 * k);
    const side = this.r() < 0.5 ? 1 : -1;
    this.splash({ x: boat.x + boat.hx * 0.35 - boat.hz * 0.22 * side, y: 0, z: boat.z + boat.hz * 0.35 + boat.hx * 0.22 * side }, W.size * 0.6, 0.45 * k);
  }

  private drawGulls(dt: number, shot: LifeShot, boat: Vec) {
    const G = INTRO_LIFE.gulls;
    // over the bay they wheel round the boat; over the park, round the fountain, higher up
    const c = shot === 'park' ? this.host.fountain() : this.ahead(G.ahead, 0);
    const lift = shot === 'park' ? G.park : 0;
    const cam = this.host.camera();
    void boat;
    for (const g of this.gulls) {
      g.root.enabled = !!g.model;
      if (!g.model) continue;
      g.a += (dt * G.speed * g.dir) / g.r;
      const x = c.x + Math.cos(g.a) * g.r;
      const z = c.z + Math.sin(g.a) * g.r;
      const bob = Math.sin(this.clock * 0.9 + g.r) * 0.35;
      const y = this.host.sea() + g.h + lift + bob;
      g.root.setPosition(x, y, z);
      // never right in front of the lens
      g.root.enabled = Math.hypot(x - cam.x, y - cam.y, z - cam.z) > G.near;
      // along its circle, banked into it
      const yaw = Math.atan2(-Math.sin(g.a) * g.dir, Math.cos(g.a) * g.dir);
      g.bank = lerp(g.bank, 18 * g.dir, Math.min(1, dt * 2));
      g.root.setEulerAngles(0, (yaw * 180) / Math.PI, -g.bank);
      // always on the wing (never a walking clip in the air)
      playClip(g.model, 'fly');
    }
  }

  private drawStanding(dt: number, on: boolean) {
    const S = INTRO_LIFE.standing;
    for (const s of this.standing) {
      s.root.enabled = on && !!s.model && this.shown !== 'sea';
      if (!s.root.enabled || !s.model) continue;
      if (this.scared && s.off < 0) s.off = 0;
      if (s.off < 0) {
        // standing: it turns its head about now and then (the idle clip) and shuffles round
        const look = Math.sin(this.clock * 0.8 + s.yaw * 3) * 0.6;
        s.root.setPosition(s.at.x, s.at.y, s.at.z);
        s.root.setEulerAngles(0, ((s.yaw + look) * 180) / Math.PI, 0);
        playClip(s.model, 'idle');
        continue;
      }
      s.off += dt;
      const k = Math.min(1, (s.off * S.speed) / 9);
      if (k >= 1) {
        s.root.enabled = false;
        continue;
      }
      const e = k * k;
      const x = lerp(s.at.x, s.away.x, e);
      const z = lerp(s.at.z, s.away.z, e);
      const y = lerp(s.at.y, s.away.y, Math.sqrt(k)) + (k < 0.1 ? S.lift * (k / 0.1) * 0.3 : 0);
      s.root.setPosition(x, y, z);
      s.root.setEulerAngles(-12, (Math.atan2(s.away.x - s.at.x, s.away.z - s.at.z) * 180) / Math.PI, 0);
      playClip(s.model, 'fly', 0.08);
    }
  }

  private drawFish(dt: number, on: boolean, boat: Vec) {
    const F = INTRO_LIFE.fish;
    for (const f of this.fish) {
      if (!on || !f.model) {
        f.root.enabled = false;
        continue;
      }
      if (f.t < 0) {
        f.root.enabled = false;
        f.wait -= dt;
        if (f.wait > 0) continue;
        // a jump somewhere round the boat, across the camera's view
        // in the picture, somewhere on the water ahead of the camera, jumping across its view
        // only in open water: never out of the jetty's planks, the boat or the beach (a few tries, else skip this one)
        let ok = false;
        for (let tries = 0; tries < 6 && !ok; tries++) {
          f.from = this.ahead(lerp(F.near[0], F.near[1], this.r()), (this.r() - 0.5) * 2 * F.cone);
          const a = Math.atan2(this.host.cameraForward().z, this.host.cameraForward().x);
          const b = a + Math.PI / 2 + (this.r() < 0.5 ? Math.PI : 0) + (this.r() - 0.5);
          const len = 0.5 + this.r() * 0.6;
          f.to = { x: f.from.x + Math.cos(b) * len, y: this.host.sea(), z: f.from.z + Math.sin(b) * len };
          const mid = { x: (f.from.x + f.to.x) / 2, z: (f.from.z + f.to.z) / 2 };
          ok = [f.from, f.to, mid].every((q) => this.host.openWater(q.x, q.z) && Math.hypot(q.x - boat.x, q.z - boat.z) > 1.4);
        }
        if (!ok) {
          f.wait = 0.3;
          continue;
        }
        f.up = lerp(F.up[0], F.up[1], this.r());
        f.len = lerp(F.seconds[0], F.seconds[1], this.r());
        f.t = 0;
        this.splash(f.from, 0.45, 0.8);
      }
      f.t += dt;
      const k = f.t / f.len;
      if (k >= 1) {
        this.splash(f.to, 0.55, 0.9);
        f.t = -1;
        f.wait = lerp(F.every[0], F.every[1], this.r()) * F.count * 0.5;
        f.root.enabled = false;
        continue;
      }
      f.root.enabled = true;
      const x = lerp(f.from.x, f.to.x, k);
      const z = lerp(f.from.z, f.to.z, k);
      const y = f.from.y + 4 * f.up * k * (1 - k) - 0.03;
      f.root.setPosition(x, y, z);
      // nose along its arc: up out of the water, over, down
      const pitch = Math.atan2(4 * f.up * (1 - 2 * k), Math.hypot(f.to.x - f.from.x, f.to.z - f.from.z));
      f.root.setEulerAngles((-pitch * 180) / Math.PI, (Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z) * 180) / Math.PI, Math.sin(k * 12) * 10);
    }
  }

  private drawMist(dt: number, on: boolean, boat: Vec) {
    const M = INTRO_LIFE.mist;
    const cam = this.host.camera();
    for (const m of this.mist) {
      m.e.enabled = on;
      if (!on) continue;
      // it drifts across the bay on the breeze, and comes round again from the other side
      m.at.x += dt * M.drift;
      m.at.z -= dt * M.drift * 0.4;
      // out of the picture (drifted off, or the boat sailed past it): in again somewhere ahead
      if (!this.seen(m.at, M.cone * 1.3) || Math.hypot(m.at.x - boat.x, m.at.z - boat.z) > M.near[1] + 6) {
        const p = this.ahead(lerp(M.near[0] + 6, M.near[1], this.r()), (this.r() - 0.5) * 2 * M.cone);
        m.at.x = p.x;
        m.at.z = p.z;
      }
      m.at.y = this.host.sea() + m.size * 0.16 + Math.sin(this.clock * 0.4 + m.phase) * 0.06;
      m.e.setPosition(m.at.x, m.at.y, m.at.z);
      // stood up and turned to the camera about its upright only (so it never shows its edge)
      const yaw = Math.atan2(cam.x - m.at.x, cam.z - m.at.z);
      m.e.setEulerAngles(90, (yaw * 180) / Math.PI, 0);
      const s = m.size * (1 + Math.sin(this.clock * 0.3 + m.phase) * 0.08);
      m.e.setLocalScale(s, 1, s * 0.42);
      // softer the nearer it is, so it never fills the frame
      const d = Math.hypot(cam.x - m.at.x, cam.z - m.at.z);
      fade(m, M.opacity * Math.min(1, Math.max(0, (d - 1.5) / 4)));
    }
  }

  private drawLeaves(dt: number, on: boolean) {
    const L = INTRO_LIFE.leaves;
    const c = this.shown === 'park' ? this.host.fountain() : this.host.ashore();
    for (const l of this.leaves) {
      l.e.enabled = on;
      if (!on) continue;
      if (l.at.y < -50 || Math.hypot(l.at.x - c.x, l.at.z - c.z) > L.spread) {
        // in again upwind of the middle
        l.at.x = c.x - L.wind[0] * 3 + (this.r() - 0.5) * L.spread * 1.4;
        l.at.z = c.z - L.wind[2] * 3 + (this.r() - 0.5) * L.spread * 1.4;
        l.at.y = this.host.groundAt(l.at.x, l.at.z) + this.r() * 1.2;
      }
      // blown along in gusts, tumbling, settling and lifting again
      const gust = 0.55 + 0.45 * Math.sin(this.clock * 0.9 + l.phase);
      l.at.x += L.wind[0] * gust * dt;
      l.at.z += L.wind[2] * gust * dt;
      const ground = this.host.groundAt(l.at.x, l.at.z) + 0.02;
      l.at.y += (Math.sin(this.clock * 2.1 + l.phase) * 0.6 + L.wind[1] * gust - 0.25) * dt;
      if (l.at.y < ground) l.at.y = ground;
      l.spin.x += l.turn.x * gust * dt;
      l.spin.y += l.turn.y * dt;
      l.spin.z += l.turn.z * gust * dt;
      l.e.setPosition(l.at.x, l.at.y, l.at.z);
      // none right against the lens (there a leaf is a big flat card)
      const cam = this.host.camera();
      if (Math.hypot(cam.x - l.at.x, cam.y - l.at.y, cam.z - l.at.z) < 2.2) l.e.enabled = false;
      l.e.setEulerAngles(l.at.y <= ground + 0.001 ? 0 : l.spin.x, l.spin.y, l.at.y <= ground + 0.001 ? 0 : l.spin.z);
    }
  }

  private drawDust(on: boolean) {
    const D = INTRO_LIFE.dust;
    const f = this.host.fountain();
    // a little dust devil turning on the dry paving beside the fountain, wandering slowly
    const cx = f.x - 1.9 + Math.sin(this.clock * 0.23) * 0.6;
    const cz = f.z + 1.4 + Math.cos(this.clock * 0.31) * 0.5;
    const base = this.host.groundAt(cx, cz);
    const cam = this.host.camera();
    this.dust.forEach((d, i) => {
      d.e.enabled = on;
      if (!on) return;
      const k = ((i / D.count + this.clock * 0.18) % 1 + 1) % 1;
      const a = this.clock * D.turn + i * 2.399;
      const r = D.radius * (0.25 + k * 0.9);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const y = base + k * D.height;
      d.e.setPosition(x, y, z);
      d.e.setEulerAngles(90, (Math.atan2(cam.x - x, cam.z - z) * 180) / Math.PI, 0);
      const s = 0.22 + k * 0.5;
      d.e.setLocalScale(s, 1, s);
      fade(d, D.opacity * Math.sin(k * Math.PI));
    });
  }

  private drawHoppers(dt: number, on: boolean) {
    const f = this.host.fountain();
    for (const h of this.hoppers) {
      h.root.enabled = on && !!h.model;
      if (!h.root.enabled || !h.model) continue;
      // round the rim in little hops, a peck between them
      if (h.hop < 0) {
        h.wait -= dt;
        playClip(h.model, 'idle');
        if (h.wait <= 0) {
          h.hop = 0;
          h.from = h.angle;
          h.to = h.angle + (this.r() < 0.6 ? 1 : -1) * (0.2 + this.r() * 0.3);
        }
      } else {
        h.hop += dt / 0.28;
        h.angle = lerp(h.from, h.to, Math.min(1, h.hop));
        if (h.hop >= 1) {
          h.hop = -1;
          h.wait = 0.4 + this.r() * 1.1;
        }
      }
      const R = 0.95;
      const x = f.x + Math.cos(h.angle) * R;
      const z = f.z + Math.sin(h.angle) * R;
      const up = h.hop >= 0 ? Math.sin(Math.min(1, h.hop) * Math.PI) * 0.08 : 0;
      h.root.setPosition(x, f.y + up, z);
      const peck = h.hop < 0 ? Math.max(0, Math.sin(this.clock * 5 + h.from * 7)) * 25 : 0;
      const yaw = h.hop >= 0 ? Math.atan2(-Math.sin(h.angle) * Math.sign(h.to - h.from), Math.cos(h.angle) * Math.sign(h.to - h.from)) : h.angle + Math.PI;
      h.root.setEulerAngles(peck, (yaw * 180) / Math.PI, 0);
    }
  }

  private drawDucks(dt: number, on: boolean) {
    const D = INTRO_LIFE.ducks;
    for (const d of this.ducks) {
      d.root.enabled = on && !!d.model && d.k >= 0 && d.k <= 1;
      const len = Math.hypot(d.to.x - d.from.x, d.to.z - d.from.z) || 1;
      d.k += (dt * D.speed) / len;
      if (!d.root.enabled || !d.model) continue;
      const x = lerp(d.from.x, d.to.x, d.k);
      const z = lerp(d.from.z, d.to.z, d.k) + Math.sin(d.k * 9) * 0.08;
      d.root.setPosition(x, this.host.sea() - 0.03, z);
      d.root.setEulerAngles(0, (Math.atan2(d.to.x - d.from.x, d.to.z - d.from.z) * 180) / Math.PI, Math.sin(this.clock * 2 + d.ring * 9) * 3);
      playClip(d.model, 'move');
      d.ring += dt;
      if (d.ring > 0.55) {
        d.ring = 0;
        this.splash({ x, y: 0, z }, 0.45, 0.5);
      }
    }
  }

}
