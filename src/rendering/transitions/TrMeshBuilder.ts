import * as pc from 'playcanvas';
import { LOOK } from '../../data/look';
import { exposedSlab, lowGeometry, type VPrim } from '../Shapes';
import { LEAF_CARD_VERTICES, type Shoot, type TreeGeo, type TreeStage } from '../TreeGen';
import { SEM_A, SEM_B, SEM_C, SEM_LEAF } from './TransitionMaterial';

interface Template {
  pos: Float32Array;
  nrm: Float32Array;
  idx: Uint32Array;
}
const TEMPLATES = new Map<VPrim, Template>();
function template(type: VPrim): Template {
  let t = TEMPLATES.get(type);
  if (!t) {
    const g = lowGeometry(type);
    t = { pos: new Float32Array(g.positions!), nrm: new Float32Array(g.normals!), idx: new Uint32Array(g.indices!) };
    TEMPLATES.set(type, t);
  }
  return t;
}

const linCache = new Map<string, [number, number, number]>();
/** sRGB hex → linear 0–1 (matches the vertex-colour material). */
export function linHex(hex: string): [number, number, number] {
  let c = linCache.get(hex);
  if (!c) {
    const col = new pc.Color();
    col.fromString(hex);
    c = [Math.pow(col.r, 2.2), Math.pow(col.g, 2.2), Math.pow(col.b, 2.2)];
    linCache.set(hex, c);
  }
  return c;
}

/** sRGB hex → one float holding 8-bit r, g, b (exact in float32), for the surface's "from" colour. */
const packCache = new Map<string, number>();
export function packHex(hex: string, grey = 0): number {
  const key = grey ? `${hex}|${grey}` : hex;
  const hit = packCache.get(key);
  if (hit !== undefined) return hit;
  const v = packHexRaw(hex, grey);
  packCache.set(key, v);
  return v;
}
function packHexRaw(hex: string, grey: number): number {
  const col = new pc.Color();
  col.fromString(hex);
  let [r, g, b] = [col.r, col.g, col.b];
  if (grey > 0) {
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    r += (l * 0.85 - r) * grey;
    g += (l * 0.88 - g) * grey;
    b += (l * 0.95 - b) * grey;
  }
  return Math.round(r * 255) + Math.round(g * 255) * 256 + Math.round(b * 255) * 65536;
}

class Grow<T extends Float32Array | Uint8Array | Uint32Array> {
  n = 0;
  constructor(public a: T) {}
  reserve(k: number) {
    if (this.n + k <= this.a.length) return;
    let cap = this.a.length * 2;
    while (cap < this.n + k) cap *= 2;
    const b = new (this.a.constructor as new (n: number) => T)(cap);
    b.set(this.a.subarray(0, this.n) as never);
    this.a = b;
  }
  view(): T {
    return this.a.subarray(0, this.n) as T;
  }

  push4(x: number, y: number, z: number, w: number) {
    this.a[this.n++] = x;
    this.a[this.n++] = y;
    this.a[this.n++] = z;
    this.a[this.n++] = w;
  }
}

export interface PulseFront { x: number; z: number; radius: number; seconds: number }

/** Invert the expanding wash to find when it reaches this root. The growth
 * window includes the spring settling, even at the far edge of a mega pulse. */
export function shootWindow(front: PulseFront, x: number, z: number, duration: number, flower: boolean) {
  const { r0, ease } = LOOK.pulseFx.front;
  const dist = Math.hypot(x - front.x, z - front.z);
  const reach = Math.max(0, Math.min(1, (dist - r0) / Math.max(0.001, front.radius - r0)));
  const arrival = (1 - (1 - reach) ** (1 / ease)) * front.seconds / duration;
  const seed = hash2(x, z);
  const delay = 0.05 + 0.21 * Math.min(1, dist / Math.max(0.001, front.radius)) + 0.13 * seed;
  const start = Math.min(0.72, Math.max(arrival, delay) + (flower ? 0.15 : 0));
  return { start, end: Math.min(0.99, start + (flower ? 0.45 : 0.32) + seed * 0.09), seed };
}

/**
 * What the next primitives are: how they move (mode), when (t0, duration and the in/out windows) and around what.
 * See TransitionMaterial for the meaning of each number.
 */
export interface Pen {
  t0: number;
  d: number;
  mode: number;
  inA: number;
  inB: number;
  outA: number;
  outB: number;
  /** ground height under the pieces (they grow up from it) */
  groundY: number;
}

/** Surface data for one slab (see TransitionMaterial: trB / trC). */
export interface SurfaceData {
  t0: number;
  d: number;
  from: number;
  fromPol: number;
  toPol: number;
  code: number;
  dir: number;
  feature: number;
  lushAt: number;
  lushUntil: number;
  /**
   * #919: the tile's own square (x, z). The shader otherwise takes the square under each pixel, but a lawn's ragged
   * fringe lies over the square next door and has to change with its own tile (the same wave centre and timing).
   */
  cell?: [number, number];
}

/** The two cached poses around a tree's current age and the fraction between them. */
export interface TreeMorph {
  from?: TreeGeo;
  stage: TreeStage;
  next: TreeGeo;
  ageMix: number;
  t0: number;
  duration: number;
}

const hash2 = (x: number, z: number) => {
  let h = Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/**
 * Look 6.12: builds transition geometry (living surfaces and transition decoration) into one mesh with the three
 * transition streams. Same primitives and colour handling as the chunk renderer's builder.
 */
export class TrMeshBuilder {
  private pos = new Grow(new Float32Array(1 << 12));
  private nrm = new Grow(new Float32Array(1 << 12));
  private col = new Grow(new Uint8Array(1 << 12));
  private a = new Grow(new Float32Array(1 << 12));
  private b = new Grow(new Float32Array(1 << 12));
  private c = new Grow(new Float32Array(1 << 12));
  private foliage?: Grow<Float32Array>;
  private idx = new Grow(new Uint32Array(1 << 12));
  /** 0 = full colour … 1 = grey (fog), as in the chunk builder */
  grey = 0;
  /** tip colour (the chunk builder shades tuft tips); transition props draw in their base colour for a few seconds */
  tip = '';
  pen: Pen = { t0: -1e6, d: 1, mode: 0, inA: 0, inB: 0, outA: 2, outB: 3, groundY: 0 };
  pulseFront?: PulseFront;
  /** surface data for the next slab(s) (mode 3) */
  surf?: SurfaceData;
  verts = 0;

  private colour(hex: string): [number, number, number] {
    let [r, g, b] = linHex(hex);
    if (this.grey > 0) {
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const k = this.grey;
      r += (l * 0.85 - r) * k;
      g += (l * 0.88 - g) * k;
      b += (l * 0.95 - b) * k;
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  private reserve(nv: number, ni: number) {
    this.pos.reserve(nv * 3);
    this.nrm.reserve(nv * 3);
    this.col.reserve(nv * 4);
    this.a.reserve(nv * 4);
    this.b.reserve(nv * 4);
    this.c.reserve(nv * 4);
    if (this.foliage) {
      this.foliage.n = this.col.n;
      this.foliage.reserve(nv * 4);
    }
    this.idx.reserve(ni);
  }

  private stream(ax: number, ay: number, az: number, seed: number) {
    const A = this.a.a, B = this.b.a, C = this.c.a;
    let k = this.a.n;
    const s = this.surf;
    const p = this.pen;
    if (p.mode === 3 && s) {
      A[k] = s.t0; A[k + 1] = s.d; A[k + 2] = 3; A[k + 3] = 0;
      B[k] = s.from; B[k + 1] = s.fromPol; B[k + 2] = s.toPol; B[k + 3] = s.code;
      C[k] = s.dir; C[k + 1] = s.feature; C[k + 2] = s.lushAt; C[k + 3] = s.lushUntil;
      if (s.cell) {
        // in the leaf stream, unused by surfaces (its w, the wind flex, stays 0): x, z and a flag that it is set
        const f = (this.foliage ??= new Grow(new Float32Array(1 << 12)));
        f.n = k;
        f.reserve(4);
        // (2: an overlay quad, shown only where its tile's change has reached)
        f.a[k] = s.cell[0]; f.a[k + 1] = s.cell[1]; f.a[k + 2] = this.overlay ? 2 : 1; f.a[k + 3] = 0;
      }
    } else {
      A[k] = p.t0; A[k + 1] = p.d; A[k + 2] = p.mode; A[k + 3] = seed;
      B[k] = p.inA; B[k + 1] = p.inB; B[k + 2] = p.outA; B[k + 3] = p.outB;
      C[k] = ax; C[k + 1] = ay; C[k + 2] = az; C[k + 3] = hash2(az, ax);
    }
    k += 4;
    this.a.n = this.b.n = this.c.n = k;
  }

  /** One primitive at `p`, scaled by `s`. Its anchor is the ground point under it (pieces grow up from the ground). */
  /** `_glow` is accepted for the Sink interface but unused: the transition material has its own emission chunk. */
  add(type: VPrim, hex: string, p: [number, number, number], s: [number, number, number] | number, _glow = 0, hiddenSides = 0) {
    const t = template(type);
    const indices = hiddenSides ? exposedSlab(t, hiddenSides) : t.idx;
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    const [R, G, B] = this.colour(hex);
    const nv = t.pos.length / 3;
    this.reserve(nv, indices.length);
    const base = this.pos.n / 3;
    const P = this.pos.a, N = this.nrm.a, C = this.col.a;
    let o = this.pos.n, c = this.col.n;
    const seed = hash2(p[0], p[2]);
    const ay = this.pen.groundY;
    for (let i = 0; i < t.pos.length; i += 3, o += 3, c += 4) {
      P[o] = p[0] + t.pos[i] * sx;
      P[o + 1] = p[1] + t.pos[i + 1] * sy;
      P[o + 2] = p[2] + t.pos[i + 2] * sz;
      const nx = t.nrm[i] / sx, ny = t.nrm[i + 1] / sy, nz = t.nrm[i + 2] / sz;
      const len = Math.hypot(nx, ny, nz) || 1;
      N[o] = nx / len;
      N[o + 1] = ny / len;
      N[o + 2] = nz / len;
      C[c] = R; C[c + 1] = G; C[c + 2] = B; C[c + 3] = 255;
      this.stream(p[0], this.pen.mode === 2 ? p[1] : ay, p[2], seed);
    }
    this.pos.n = o;
    this.nrm.n = o;
    this.col.n = c;
    let k = this.idx.n;
    const I = this.idx.a;
    for (let i = 0; i < indices.length; i++) I[k++] = base + indices[i];
    this.idx.n = k;
    this.verts += nv;
  }

  /**
   * #919: an upward quad with its own colour per corner (linear 0–1; corners as the chunk builder's `quad`), such as
   * a lawn's blended turf top. Drawn into the living surface (pen mode 3 with `surf` set) it changes with its tile's
   * transition, pixel by pixel, so a pulse's wave uncovers the blended turf rather than a flat square. `overlay`: it lies
   * over the square next door (a lawn's fringe), so the shader hides it wherever its tile's change hasn't reached yet.
   */
  quad(p: number[], cols: number[], overlay = false) {
    this.overlay = overlay;
    this.reserve(4, 6);
    const base = this.pos.n / 3;
    const P = this.pos.a, N = this.nrm.a, C = this.col.a;
    let o = this.pos.n, c = this.col.n;
    const k = this.grey;
    for (let i = 0; i < 4; i++, o += 3, c += 4) {
      P[o] = p[i * 3];
      P[o + 1] = p[i * 3 + 1];
      P[o + 2] = p[i * 3 + 2];
      N[o] = 0;
      N[o + 1] = 1;
      N[o + 2] = 0;
      let r = cols[i * 3], g = cols[i * 3 + 1], b = cols[i * 3 + 2];
      if (k > 0) {
        const l = 0.3 * r + 0.59 * g + 0.11 * b;
        r += (l * 0.85 - r) * k;
        g += (l * 0.88 - g) * k;
        b += (l * 0.95 - b) * k;
      }
      C[c] = Math.round(Math.min(1, r) * 255);
      C[c + 1] = Math.round(Math.min(1, g) * 255);
      C[c + 2] = Math.round(Math.min(1, b) * 255);
      C[c + 3] = 255;
      this.stream(P[o], P[o + 1], P[o + 2], 0);
    }
    this.pos.n = o;
    this.nrm.n = o;
    this.col.n = c;
    // corners run (x0,z0) (x0,z1) (x1,z1) (x1,z0): counter-clockwise seen from above
    const I = this.idx.a;
    let q = this.idx.n;
    I[q++] = base; I[q++] = base + 1; I[q++] = base + 2;
    I[q++] = base; I[q++] = base + 2; I[q++] = base + 3;
    this.idx.n = q;
    this.verts += 4;
    this.overlay = false;
  }
  /** #919: the quad being streamed lies over ground beyond its own square (see `quad`) */
  private overlay = false;

  /** Cached tree/shrub geometry (as the foliage builder stamps it), growing from its base. */
  addGeo(g: TreeGeo, x: number, y: number, z: number, rotY: number, scale: number, morph?: TreeMorph) {
    const nv = g.pos.length / 4;
    const leaves = morph ? g.leafStarts : undefined;
    const foliage = this.foliage ??= new Grow(new Float32Array(1 << 12));
    this.reserve(nv, g.idx.length);
    const W = foliage.a;
    const base = this.pos.n / 3;
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    const P = this.pos.a, N = this.nrm.a, C = this.col.a;
    let o = this.pos.n, c = this.col.n;
    const seed = hash2(x, z);
    const grey = this.grey;
    const front = !morph && g.shoots ? this.pulseFront : undefined;
    let shootIndex = 0;
    let ax = x, ay = y, az = z;
    let window: ReturnType<typeof shootWindow> | undefined;
    let bud: Shoot['bud'];
    const attachments = g.attachments ?? [];
    let attachment = 0;
    let pivot = [0, 0, 0];
    let leaf = 0;
    let leafStart = -LEAF_CARD_VERTICES;
    let opensAt = 0, openBy = 0, leafMix = 0;
    const ageMix = morph?.ageMix ?? 0;
    // The saved fractional age is eased. Recover progress to seed a leaf already opening when a pulse interrupts it.
    const interrupted = ageMix > 0 ? 0.5 - Math.sin(Math.asin(1 - 2 * ageMix) / 3) : 0;
    for (let i = 0; i < nv; i++, o += 3, c += 4) {
      const px = g.pos[i * 4], py = g.pos[i * 4 + 1], pz = g.pos[i * 4 + 2];
      P[o] = x + (px * cs - pz * sn) * scale;
      P[o + 1] = y + py * scale;
      P[o + 2] = z + (px * sn + pz * cs) * scale;
      const nx = g.nrm[i * 3], nz = g.nrm[i * 3 + 2];
      N[o] = nx * cs - nz * sn;
      N[o + 1] = g.nrm[i * 3 + 1];
      N[o + 2] = nx * sn + nz * cs;
      let r = g.col[i * 4], gg = g.col[i * 4 + 1], b = g.col[i * 4 + 2];
      if (grey > 0) {
        const l = 0.3 * r + 0.59 * gg + 0.11 * b;
        r += (l * 0.85 - r) * grey;
        gg += (l * 0.88 - gg) * grey;
        b += (l * 0.95 - b) * grey;
      }
      C[c] = r; C[c + 1] = gg; C[c + 2] = b; C[c + 3] = 255;
      const flex = g.pos[i * 4 + 3];
      W[c + 3] = flex; // with its LEAF_FLAG and SEASON_FLAG (the transition shader takes them off)
      if (front && g.shoots?.[shootIndex]?.first === i) {
        const shoot = g.shoots[shootIndex++];
        const [rx, ry, rz] = shoot.root;
        ax = x + (rx * cs - rz * sn) * scale;
        ay = y + ry * scale;
        az = z + (rx * sn + rz * cs) * scale;
        bud = shoot.bud;
        window = shootWindow(front, ax, az, this.pen.d, !!bud);
      }
      if (window) {
        const petal = bud && i >= bud.first;
        if (bud && petal) {
          const dx = px - bud.centre[0], dz = pz - bud.centre[2];
          W[c] = (dx * cs - dz * sn) * scale;
          W[c + 1] = (py - bud.centre[1]) * scale;
          W[c + 2] = (dx * sn + dz * cs) * scale;
        }
        this.a.push4(this.pen.t0, this.pen.d, 6, window.seed);
        this.b.push4(window.start, window.end, bud ? 1 : 0, petal ? 1 : 0);
        this.c.push4(ax, ay, az, 0);
      } else if (morph) {
        if (attachments[attachment]?.first === i) pivot = attachments[attachment++].at;
        const [ax, ay, az] = pivot;
        const j = i * 4;
        const a = morph.from?.pos, b = morph.next.pos, k = morph.ageMix;
        let sx = (a?.[j] ?? ax) * (1 - k) + (b[j] ?? ax) * k;
        let sy = (a?.[j + 1] ?? ay) * (1 - k) + (b[j + 1] ?? ay) * k;
        let sz = (a?.[j + 2] ?? az) * (1 - k) + (b[j + 2] ?? az) * k;
        if (i === leaves?.[leaf]) {
          leafStart = i;
          leaf++;
          const variation = hash2(x + i * 0.0137, z + i * 0.0279);
          opensAt = 0.15 + 0.48 * variation;
          openBy = 0.55 + 0.44 * variation;
          const q = Math.max(0, Math.min(1, (interrupted - opensAt) / (openBy - opensAt)));
          leafMix = q * q * (3 - 2 * q);
        }
        const isLeaf = i < leafStart + LEAF_CARD_VERTICES;
        if (isLeaf) {
          const root = leafStart * 4;
          const fromX = (a?.[j] ?? 0) - (a?.[root] ?? 0), nextX = b[j] - b[root];
          const fromY = (a?.[j + 1] ?? 0) - (a?.[root + 1] ?? 0), nextY = b[j + 1] - b[root + 1];
          const fromZ = (a?.[j + 2] ?? 0) - (a?.[root + 2] ?? 0), nextZ = b[j + 2] - b[root + 2];
          sx += (nextX - fromX) * (leafMix - k);
          sy += (nextY - fromY) * (leafMix - k);
          sz += (nextZ - fromZ) * (leafMix - k);
          // Delay the blade relative to its own attachment. The root moves with the branch at the normal rate.
          const dx = px - g.pos[root] - (fromX * (1 - leafMix) + nextX * leafMix);
          const dy = py - g.pos[root + 1] - (fromY * (1 - leafMix) + nextY * leafMix);
          const dz = pz - g.pos[root + 2] - (fromZ * (1 - leafMix) + nextZ * leafMix);
          W[c] = (dx * cs - dz * sn) * scale;
          W[c + 1] = dy * scale;
          W[c + 2] = (dx * sn + dz * cs) * scale;
        }
        this.a.push4(morph.t0, morph.duration, 5, isLeaf ? opensAt : 0);
        this.b.push4(x + (sx * cs - sz * sn) * scale, y + sy * scale, z + (sx * sn + sz * cs) * scale, isLeaf ? openBy : 0);
        this.c.push4(x, y, z, morph.stage);
      } else {
        this.stream(x, y, z, seed);
      }
    }
    this.pos.n = o;
    this.nrm.n = o;
    this.col.n = c;
    let k = this.idx.n;
    const I = this.idx.a;
    for (let i = 0; i < g.idx.length; i++) I[k++] = base + g.idx[i];
    this.idx.n = k;
    this.verts += nv;
  }

  build(device: pc.GraphicsDevice): pc.Mesh | undefined {
    if (!this.idx.n) return undefined;
    const m = new pc.Mesh(device);
    m.setPositions(this.pos.view());
    m.setNormals(this.nrm.view());
    m.setColors32(this.col.view());
    m.setVertexStream(SEM_A, this.a.view(), 4);
    m.setVertexStream(SEM_B, this.b.view(), 4);
    m.setVertexStream(SEM_C, this.c.view(), 4);
    m.setVertexStream(SEM_LEAF, this.foliage?.a.subarray(0, this.col.n) ?? new Float32Array(this.col.n), 4);
    m.setIndices(this.idx.view());
    m.update(pc.PRIMITIVE_TRIANGLES);
    // Pieces lift a little above their rest pose (heave, overshoot): pad the bounds so they never cull early.
    const P = this.pos.a;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.pos.n; i += 3)
      for (let k = 0; k < 3; k++) {
        const v = P[i + k];
        if (v < lo[k]) lo[k] = v;
        if (v > hi[k]) hi[k] = v;
      }
    const pad = 0.2;
    m.aabb = new pc.BoundingBox(
      new pc.Vec3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2),
      new pc.Vec3((hi[0] - lo[0]) / 2 + pad, (hi[1] - lo[1]) / 2 + pad, (hi[2] - lo[2]) / 2 + pad),
    );
    return m;
  }
}
