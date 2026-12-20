import * as pc from 'playcanvas';
import { PALETTE } from './Palette';

/**
 * #981 (script 30, the owner's pick A1): the one flower in the middle of Clock Plaza that "took all morning to open".
 * Bigger than the plaza's own flowers (those stand 0.1 to 0.35 tall): a golden head on a tall stem, the brass of the
 * clock. It opens slowly through the plaza scene: a nodding green bud, the sepals folding back, the outer petals
 * spreading, then the inner ones, the head lifting to the sky. It stays open after (Tock shows it off in scene 32).
 */
export const PLAZA_FLOWER = {
  /** the stem's height (world units: a tile is 1; Bloombot stands about 0.9) */
  stem: 0.72,
  /** petals round the head: outer ring and inner ring */
  outer: 9,
  inner: 7,
  /** petal length and width (outer ring; the inner ring is 0.75 of it) */
  petalLength: 0.25,
  petalWidth: 0.12,
  /** where the petals start, out from the head's middle */
  petalRoot: 0.04,
  /** seconds it takes to open, through the scene (its lines are read at the player's pace; this is the usual length) */
  openSeconds: 16,
};

/** How the flower stands at `open` (0 a closed bud .. 1 open): angles in degrees, the head's size. */
export interface FlowerPose {
  /** the head nods over (a bud droops; the open flower faces the sky) */
  nod: number;
  /** each ring's petals, tipped out from upright (0: closed up in the bud; 90: flat open) */
  outer: number;
  inner: number;
  /** the green sepals round the bud, folding back down the stem */
  sepals: number;
  /** a twist through the closed bud that unwinds as it opens */
  twist: number;
  /** the head's size (it swells a little as it opens) */
  size: number;
}

const smooth = (a: number, b: number, k: number) => {
  const t = Math.min(1, Math.max(0, (k - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The flower's pose `open` of the way open: the bud first nods up and its sepals part, then the petals spread. */
export function flowerPose(open: number): FlowerPose {
  const k = Math.min(1, Math.max(0, open));
  return {
    nod: lerp(38, 6, smooth(0, 0.55, k)),
    sepals: lerp(16, 112, smooth(0, 0.5, k)),
    outer: lerp(7, 74, smooth(0.12, 0.95, k)),
    inner: lerp(3, 52, smooth(0.3, 1, k)),
    twist: lerp(28, 0, smooth(0.1, 0.9, k)),
    size: lerp(0.78, 1, smooth(0, 1, k)),
  };
}

/** a colour as linear bytes, for vertex colours */
export function lin(hex: string, mixWhite = 0, scale = 1): [number, number, number] {
  const c = new pc.Color().fromString(hex);
  const ch = (v: number) => Math.round(Math.pow(Math.min(1, (v + (1 - v) * mixWhite) * scale), 2.2) * 255);
  return [ch(c.r), ch(c.g), ch(c.b)];
}

export type V3 = [number, number, number];

/** a mesh from triangles, each corner its own colour; normals worked out flat per triangle (lit both sides) */
export function triMesh(device: pc.GraphicsDevice, tris: { p: V3; c: V3 }[][]): pc.Mesh {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  for (const [a, b, c] of tris) {
    const u = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
    const v = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const q of [a, b, c]) {
      pos.push(...q.p);
      nrm.push(n[0] / l, n[1] / l, n[2] / l);
      col.push(...q.c, 255);
    }
  }
  const m = new pc.Mesh(device);
  m.setPositions(pos);
  m.setNormals(nrm);
  m.setColors32(col);
  m.update();
  return m;
}

/**
 * One petal (or leaf, or sepal), built upright along +y from its root at the origin, its face toward +z, the edges
 * cupped up toward +z and a crease down the middle. `base`, `mid`, `tip`: its colours root to tip.
 */
export function petalTris(length: number, width: number, cup: number, base: V3, mid: V3, tip: V3): { p: V3; c: V3 }[][] {
  const w = width / 2;
  const root = { p: [0, 0, 0] as V3, c: base };
  const l1 = { p: [-w * 0.75, length * 0.3, cup] as V3, c: mid };
  const r1 = { p: [w * 0.75, length * 0.3, cup] as V3, c: mid };
  const l2 = { p: [-w, length * 0.62, cup * 0.9] as V3, c: mid };
  const r2 = { p: [w, length * 0.62, cup * 0.9] as V3, c: mid };
  const m1 = { p: [0, length * 0.32, -cup * 0.25] as V3, c: mid };
  const m2 = { p: [0, length * 0.66, -cup * 0.2] as V3, c: tip };
  const end = { p: [0, length, cup * 0.35] as V3, c: tip };
  return [
    [root, m1, l1],
    [root, r1, m1],
    [l1, m1, m2],
    [l1, m2, l2],
    [m1, r1, m2],
    [m2, r1, r2],
    [l2, m2, end],
    [m2, r2, end],
  ];
}

/** A thin tapered stem, six sided, from the ground up to `h`, leaning a little toward +x near the top. */
function stemTris(h: number, r0: number, r1: number, dark: V3, light: V3): { p: V3; c: V3 }[][] {
  const N = 6;
  const rings = 5;
  const at = (j: number, i: number): { p: V3; c: V3 } => {
    const v = j / rings;
    const a = (i / N) * Math.PI * 2;
    const r = lerp(r0, r1, v);
    return { p: [Math.cos(a) * r + 0.025 * v * v, h * v, Math.sin(a) * r], c: i % 2 ? light : dark };
  };
  const out: { p: V3; c: V3 }[][] = [];
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < N; i++) {
      const a = at(j, i);
      const b = at(j, (i + 1) % N);
      const c = at(j + 1, (i + 1) % N);
      const d = at(j + 1, i);
      out.push([a, c, b], [a, d, c]);
    }
  return out;
}

/** The disc in the head's middle: a low brown dome with a gold rim. */
function discTris(r: number, h: number, core: V3, rim: V3): { p: V3; c: V3 }[][] {
  const N = 12;
  const top = { p: [0, h, 0] as V3, c: core };
  const out: { p: V3; c: V3 }[][] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const b = ((i + 1) / N) * Math.PI * 2;
    const p = { p: [Math.cos(a) * r, h * 0.35, Math.sin(a) * r] as V3, c: rim };
    const q = { p: [Math.cos(b) * r, h * 0.35, Math.sin(b) * r] as V3, c: rim };
    const pl = { p: [Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8] as V3, c: rim };
    const ql = { p: [Math.cos(b) * r * 0.8, 0, Math.sin(b) * r * 0.8] as V3, c: rim };
    out.push([top, q, p], [p, q, ql], [p, ql, pl]);
  }
  return out;
}

/**
 * The flower: a stem with two leaves, and a head on top (sepals, two rings of petals, the disc), each petal on a
 * pivot so the head can open. Placed on the ground at a cell's middle; `set` shows it (closed or open) or hides it,
 * `open` plays it opening from where it is.
 */
export class PlazaFlower {
  readonly entity = new pc.Entity('plaza-flower');
  readonly head = new pc.Entity('head');
  private rings: { pivot: pc.Entity; petal: pc.Entity; yaw: number; ring: 'outer' | 'inner' | 'sepals' }[] = [];
  private from = 0;
  private to = 0;
  private t = 1;
  private dur = 0;
  /** 0 a closed bud .. 1 open */
  level = 0;
  shown = false;
  reducedMotion = false;

  constructor(parent: pc.Entity, device: pc.GraphicsDevice, at: { x: number; y: number; z: number }) {
    const F = PLAZA_FLOWER;
    const mat = new pc.StandardMaterial();
    mat.diffuse = new pc.Color(1, 1, 1);
    mat.diffuseVertexColor = true;
    mat.gloss = 0.3;
    mat.useMetalness = true;
    mat.metalness = 0;
    mat.cull = pc.CULLFACE_NONE;
    mat.twoSidedLighting = true;
    mat.update();
    const draw = (name: string, tris: { p: V3; c: V3 }[][], into: pc.Entity) => {
      const e = new pc.Entity(name);
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, tris), mat)], castShadows: true, receiveShadows: true });
      into.addChild(e);
      return e;
    };
    const stemDark = lin(PALETTE.stemDark);
    const stemLight = lin(PALETTE.stem);
    const leafDark = lin(PALETTE.stemLeaf, 0, 0.85);
    const leafLight = lin(PALETTE.stemLeafLight);
    draw('stem', stemTris(F.stem, 0.02, 0.013, stemDark, stemLight), this.entity);
    // two leaves low on the stem, either side, tipped well out
    for (const [y, yaw, len] of [[0.12, 30, 0.26], [0.26, 210, 0.21]] as const) {
      const pivot = new pc.Entity('leaf');
      pivot.setLocalPosition(0, y, 0);
      pivot.setLocalEulerAngles(0, yaw, 0);
      const leaf = draw('blade', petalTris(len, len * 0.4, 0.018, leafDark, leafLight, leafLight), pivot);
      leaf.setLocalEulerAngles(-62, 0, 0);
      this.entity.addChild(pivot);
    }
    // the head, on the stem's top (it leans a little toward +x there, as the stem does)
    this.head.setLocalPosition(0.025, F.stem, 0);
    this.entity.addChild(this.head);
    const petal = PALETTE.flowerSunflower[0];
    const ring = (name: 'outer' | 'inner' | 'sepals', n: number, len: number, wid: number, cols: [V3, V3, V3], off: number, lift: number) => {
      const tris = petalTris(len, wid, wid * 0.22, ...cols);
      for (let i = 0; i < n; i++) {
        const pivot = new pc.Entity(name);
        const yaw = off + (i / n) * 360;
        pivot.setLocalPosition(0, lift, 0);
        const p = draw('petal', tris, pivot);
        p.setLocalPosition(0, 0, -F.petalRoot);
        this.head.addChild(pivot);
        this.rings.push({ pivot, petal: p, yaw, ring: name });
      }
    };
    ring('sepals', 5, 0.13, 0.07, [leafDark, leafLight, leafLight], 0, -0.005);
    ring('outer', F.outer, F.petalLength, F.petalWidth, [lin(petal, 0, 0.7), lin(petal), lin(petal, 0.3)], 0, 0.004);
    ring('inner', F.inner, F.petalLength * 0.75, F.petalWidth * 0.8, [lin(petal, 0, 0.62), lin(petal, 0.05), lin(petal, 0.38)], 180 / F.inner, 0.012);
    draw('disc', discTris(F.petalRoot * 1.15, 0.03, lin(PALETTE.sunflowerDisc), lin(PALETTE.flowerCentre)), this.head);
    this.entity.setLocalPosition(at.x, at.y, at.z);
    parent.addChild(this.entity);
    this.apply();
  }

  /** Hidden (`shown` false), or there `level` of the way open, at once. */
  set(shown: boolean, level = 1) {
    this.shown = shown;
    this.level = this.from = this.to = level;
    this.t = 1;
    this.apply();
  }

  /** Shown, opening from where it is to full over `seconds` (reduced motion: at once). */
  open(seconds = PLAZA_FLOWER.openSeconds) {
    this.shown = true;
    this.from = this.level;
    this.to = 1;
    this.t = 0;
    this.dur = this.reducedMotion ? 0.01 : seconds;
    this.apply();
  }

  /** still opening (it finishes by itself) */
  get opening(): boolean {
    return this.shown && this.t < 1;
  }

  update(dt: number) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / Math.max(0.01, this.dur));
    // slow all through: an easy start and an easy finish
    const k = this.t * this.t * (3 - 2 * this.t);
    this.level = this.from + (this.to - this.from) * k;
    this.apply();
  }

  private apply() {
    this.entity.enabled = this.shown;
    if (!this.shown) return;
    const p = flowerPose(this.level);
    // the head nods over toward +x (the way the stem leans); the petals' pivots turn round it, each tipped out
    this.head.setLocalEulerAngles(0, 0, -p.nod);
    this.head.setLocalScale(p.size, p.size, p.size);
    for (const r of this.rings) {
      r.pivot.setLocalEulerAngles(0, r.yaw + (r.ring === 'sepals' ? 0 : p.twist), 0);
      r.petal.setLocalEulerAngles(-p[r.ring], 0, 0);
    }
  }

  destroy() {
    this.entity.destroy();
  }
}
