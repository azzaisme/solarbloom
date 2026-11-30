import * as pc from 'playcanvas';
import { SURFACE_LIFT } from './PavingSurface';
import { PALETTE } from './Palette';

/**
 * #916 (epic #914): the shared ground surface renderer. Laid ground (paving, sand and gravel, farm soil, grass) and
 * restored city paving are drawn as ONE continuous surface per style, not square by square:
 *
 *  - the top is a painted texture in world space (its joints ignore the squares), several looks of it blended by
 *    position in the shader, so nothing repeats and no square shows;
 *  - the outline is cut to the laid shape: outer corners round off where the surface turns against open ground,
 *    inner corners fill in where open ground sits in the crook of the surface, and two squares touching only at a
 *    corner (a diagonal drag, a staircase) join with a waist, so a stepped run reads as one winding path;
 *  - along the outline only: a lip down to the ground, a soft contact shadow on the ground outside, a soft darker
 *    rim inside (`edge: 'soft'`) or a stone kerb band (`edge: 'kerb'`), and light dressing: the odd pebble and
 *    sparse grass;
 *  - moss and tiny flowers in the joints, at points the texture painter wrote (joints.json).
 *
 * How a style plugs in (any ticket's ground styles, #917, #918, #919, #921, #923):
 *  1. Paint its looks with klad to `assets/raw/textures/ground/<id>/<n>.png` (n = 0, 1, 2…; up to three are blended).
 *     Every look of one style must have the same joints in the same places, only the tones and wear differing, or
 *     the blend shows doubled joints. Optionally `joints.json` beside them: [[u, v], …] in 0…1 of the tile, points
 *     on the joints, for moss and flowers.
 *  2. Give it a `GroundStyle` (data/ground.ts) whose `textures` name those files (`'<id>/0.png'`, or a full path:
 *     they are matched by their last two parts), `scale` the metres one texture covers, `edge` and `mapColour`
 *     (the far view and the placeholder until the textures load). The renderer reads only `SurfaceStyle`'s fields.
 *  3. Nothing else: ChunkRenderer asks `styleFor(tile)` for each cell and draws it through here. The lift per type is
 *     SURFACE_LIFT (PavingSurface).
 *
 * The geometry (`surfaceCell`) is pure and tested (tests/ground-surface.test.ts); the GPU parts are `SurfaceBuild`'s
 * meshes and `surfaceMaterial`.
 */

export type SurfaceType = keyof typeof SURFACE_LIFT;
/** The part of a GroundStyle (data/ground.ts) the renderer reads. */
export interface SurfaceStyle {
  id: string;
  type: SurfaceType;
  textures: readonly string[];
  /** metres one texture covers */
  scale: number;
  edge: 'soft' | 'kerb' | 'none';
  mapColour?: string;
}

/** What the renderer asks about the cells around the one it draws. */
export interface SurfaceCells {
  /** the surface laid (or restored) on a cell; undefined: none */
  style(x: number, z: number): SurfaceStyle | undefined;
  /** open ground a surface may round against and fill into (soft, unoccupied, not water or a building) */
  open(x: number, z: number): boolean;
  /** the cell's terrace level (curves only join cells at one height) */
  level(x: number, z: number): number | undefined;
}

export type XZ = [number, number];
/** A flat fan: a centre point and a rim around it. */
export interface Fan {
  o: XZ;
  rim: XZ[];
}
/** One stretch of outline (where a surface meets something else), with outward normals at both ends. */
export interface EdgeSeg {
  a: XZ;
  b: XZ;
  na: XZ;
  nb: XZ;
  style: SurfaceStyle;
}
export interface CellSurface {
  /** a surface cell's own top (cut to shape) */
  top?: { style: SurfaceStyle; fan: Fan };
  /** an open cell's inner-corner fills, each in the style it extends */
  fills: { style: SurfaceStyle; fan: Fan }[];
  /** outline stretches drawn from this cell (lip, shadow, rim or kerb, dressing) */
  edges: EdgeSeg[];
}

/** Rounding: radius of the quarter circles (half a cell, so stepped cells join in one curve) and segments per quarter. */
export const SURFACE_CURVE = { radius: 0.5, arc: 6 };
const CORNERS: readonly XZ[] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

const joinedWith = (c: SurfaceCells, s: SurfaceStyle, lv: number | undefined, x: number, z: number) => {
  const o = c.style(x, z);
  return !!o && o.type === s.type && c.level(x, z) === lv;
};

/**
 * One cell's share of the surface. A surface cell: its top, the square with each corner rounded where it turns
 * against open ground on both sides (and not when the diagonal cell is the same surface: then the two join), and
 * its outline. An open cell: a fill in each corner whose two sides are the same surface at its height (an inner
 * corner, or the waist where two cells touch only at a corner).
 */
export function surfaceCell(c: SurfaceCells, x: number, z: number): CellSurface {
  const res: CellSurface = { fills: [], edges: [] };
  const R = SURFACE_CURVE.radius;
  const N = SURFACE_CURVE.arc;
  const cx = x + 0.5;
  const cz = z + 0.5;
  const s = c.style(x, z);
  const lv = c.level(x, z);
  if (s) {
    const joined = (dx: number, dz: number) => joinedWith(c, s, lv, x + dx, z + dz);
    const openAt = (dx: number, dz: number) => !c.style(x + dx, z + dz) && c.open(x + dx, z + dz) && c.level(x + dx, z + dz) === lv;
    /** the open cell across a face fills the corner it shares with us (its other side, our diagonal, is joined) */
    const filled = (fx: number, fz: number, sx: number, sz: number) => openAt(fx, fz) && joined(sx, sz);
    const ring: XZ[] = [];
    /** per ring point: is the segment from it to the next one outline? */
    const out: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const [sx, sz] = CORNERS[i];
      const xFirst = i % 2 === 0;
      const round = openAt(sx, 0) && openAt(0, sz) && !joined(sx, sz);
      if (round) {
        for (let j = 0; j < N; j++) {
          const a = ((xFirst ? j : N - j) / N) * (Math.PI / 2);
          ring.push([cx + sx * R * Math.cos(a), cz + sz * R * Math.sin(a)]);
          out.push(true);
        }
        continue;
      }
      // square: face midpoint, corner; each half face is outline unless joined, or the open cell beyond fills it
      const [fx, fz] = xFirst ? [sx, 0] : [0, sz];
      const [gx, gz] = xFirst ? [0, sz] : [sx, 0];
      ring.push(xFirst ? [cx + sx * 0.5, cz] : [cx, cz + sz * 0.5]);
      out.push(!joined(fx, fz) && !filled(fx, fz, sx, sz));
      ring.push([cx + sx * 0.5, cz + sz * 0.5]);
      out.push(!joined(gx, gz) && !filled(gx, gz, sx, sz));
    }
    res.top = { style: s, fan: { o: [cx, cz], rim: closeRing(ring) } };
    addEdges(res.edges, ring, out, [cx, cz], s, false);
    return res;
  }
  if (!c.open(x, z)) return res;
  for (const [sx, sz] of CORNERS) {
    const a = c.style(x + sx, z);
    const b = c.style(x, z + sz);
    if (!a || !b || a.type !== b.type || c.level(x + sx, z) !== lv || c.level(x, z + sz) !== lv) continue;
    // the corner point, and the quarter circle round this cell's centre from the x face to the z face
    const px = cx + sx * 0.5;
    const pz = cz + sz * 0.5;
    const rim: XZ[] = [];
    for (let j = 0; j <= N; j++) {
      const t = (j / N) * (Math.PI / 2);
      rim.push([cx + sx * R * Math.cos(t), cz + sz * R * Math.sin(t)]);
    }
    res.fills.push({ style: a, fan: { o: [px, pz], rim } });
    // its outline faces into this cell (toward its centre)
    const outA: boolean[] = rim.map(() => true);
    addEdges(res.edges, rim, outA, [cx, cz], a, true, false);
  }
  return res;
}

/** The ring without repeated points, closed (its first point again at the end). */
function closeRing(ring: XZ[]): XZ[] {
  const r: XZ[] = [];
  for (const p of ring) {
    const q = r[r.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) r.push(p);
  }
  if (r.length && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1e-6) r.pop();
  return [...r, r[0]];
}

/**
 * Outline stretches from a ring: segment i (point i to i + 1) where `out[i]`. Normals point away from `o` (a cell's
 * own top), or toward it (`inward`: a fill's rim faces into the open cell). Each end's normal is the average of the
 * segments meeting there, so a curve's bands join without gaps.
 */
function addEdges(edges: EdgeSeg[], ring: XZ[], out: boolean[], o: XZ, style: SurfaceStyle, inward: boolean, closed = true) {
  const n = ring.length;
  const segN = (i: number): XZ | undefined => {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    let nx = q[1] - p[1];
    let nz = -(q[0] - p[0]);
    const len = Math.hypot(nx, nz);
    if (len < 1e-6) return undefined;
    nx /= len;
    nz /= len;
    const side = nx * ((p[0] + q[0]) / 2 - o[0]) + nz * ((p[1] + q[1]) / 2 - o[1]);
    if ((side < 0) !== inward) [nx, nz] = [-nx, -nz];
    return [nx, nz];
  };
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    if (!out[i]) continue;
    const m = segN(i);
    if (!m) continue;
    // the neighbours, skipping zero-length segments, for the averaged end normals (only along the outline)
    const prevI = closed ? (i - 1 + n) % n : i - 1;
    const nextI = closed ? (i + 1) % n : i + 1;
    const pm = prevI >= 0 && out[prevI] ? segN(prevI) : undefined;
    const nm = nextI < count && out[nextI] ? segN(nextI) : undefined;
    const avg = (u: XZ | undefined): XZ => {
      if (!u) return m;
      const ax = u[0] + m[0];
      const az = u[1] + m[1];
      const l = Math.hypot(ax, az) || 1;
      // straight on, or a gentle bend along a curve: average; a sharp turn (a square corner) keeps the segment's own
      return u[0] * m[0] + u[1] * m[1] > 0.7 ? [ax / l, az / l] : m;
    };
    edges.push({ a: ring[i], b: ring[(i + 1) % n], na: avg(pm), nb: avg(nm), style });
  }
}

// ───────────── building a chunk's surfaces ─────────────

/** Where solid edge pieces (the lip, the kerb) go: the chunk's vertex-coloured mesh. */
export interface SurfaceSolidSink {
  grey: number;
  tri(hex: string, a: [number, number, number], b: [number, number, number], c: [number, number, number], n: [number, number, number]): void;
}
/** Small things along the edge and in the joints. */
export interface SurfaceDress {
  pebble(x: number, y: number, z: number, size: number, seed: number): void;
  tuft(x: number, y: number, z: number, scale: number, seed: number): void;
  moss(x: number, y: number, z: number, seed: number): void;
  flower(x: number, y: number, z: number, seed: number): void;
}

/** Edge looks (metres): lip, outer shadow, inner soft rim, kerb band. */
export const SURFACE_EDGE = { shadow: 0.14, shadowAlpha: 0.34, rim: 0.08, rimAlpha: 0.2, kerb: 0.07, kerbLift: 0.01 };

interface TexGeo {
  pos: number[];
  uv: number[];
  col: number[];
  idx: number[];
}
const texGeo = (): TexGeo => ({ pos: [], uv: [], col: [], idx: [] });

const hash01 = (x: number, z: number, salt: number) => {
  let h = Math.imul(Math.floor(x * 97) | 0, 73856093) ^ Math.imul(Math.floor(z * 97) | 0, 19349663) ^ Math.imul(salt, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

/** A colour a little darker (k < 1) or lighter (k > 1), as hex. */
function scaleHex(hex: string, k: number): string {
  const v = parseInt(hex.slice(1, 7), 16);
  const f = (n: number) => Math.max(0, Math.min(255, Math.round(n * k)));
  return `#${[(v >> 16) & 255, (v >> 8) & 255, v & 255].map((n) => f(n).toString(16).padStart(2, '0')).join('')}`;
}

/** The colour standing in for a style where its texture isn't drawn (the far view, the lip, the kerb). */
export const styleColour = (s: SurfaceStyle) => s.mapColour ?? FALLBACK_COLOUR[s.type];
const FALLBACK_COLOUR: Record<SurfaceType, string> = PALETTE.laid.fallback;

/**
 * One chunk's surfaces while it is built: `cell` adds a cell (its top or its fills, and its edges); `meshes` makes a
 * textured mesh per style and one blended mesh of the soft edges.
 */
export class SurfaceBuild {
  private tops = new Map<string, { style: SurfaceStyle; g: TexGeo }>();
  private edge = { pos: [] as number[], col: [] as number[], idx: [] as number[] };
  /** cells added (tests and the perf notes read it) */
  cells = 0;

  constructor(private c: SurfaceCells) {}

  /** Is there anything of a surface on this cell (its own, or a fill from a neighbour)? */
  touches(x: number, z: number): boolean {
    if (this.c.style(x, z)) return true;
    for (const [sx, sz] of CORNERS) if (this.c.style(x + sx, z) && this.c.style(x, z + sz)) return true;
    return false;
  }

  /**
   * Adds a cell: `base` is the tile top (world y) the surface stands on, `k` the vertex tint (255 = full colour, less
   * in the fog), `solid` takes the lip and kerb, `dress` the pebbles, grass, moss and flowers (omit for none), `dens`
   * 0…1 how much small detail.
   */
  cell(x: number, z: number, base: number, k: number, solid: SurfaceSolidSink, dress?: SurfaceDress, dens = 1): CellSurface {
    const cs = surfaceCell(this.c, x, z);
    if (!cs.top && !cs.fills.length) return cs;
    this.cells++;
    if (cs.top) this.fan(cs.top.style, cs.top.fan, base + SURFACE_LIFT[cs.top.style.type], k);
    for (const f of cs.fills) this.fan(f.style, f.fan, base + SURFACE_LIFT[f.style.type] - 0.001, k);
    for (const e of cs.edges) this.edgeOf(e, base, solid, dress, dens, x, z);
    if (cs.top && dress && dens > 0) this.joints(cs.top.style, x, z, base + SURFACE_LIFT[cs.top.style.type], dress, dens);
    return cs;
  }

  private fan(s: SurfaceStyle, f: Fan, y: number, k: number) {
    let t = this.tops.get(s.id);
    if (!t) this.tops.set(s.id, (t = { style: s, g: texGeo() }));
    const g = t.g;
    const i = g.pos.length / 3;
    for (const [x, z] of [f.o, ...f.rim]) {
      g.pos.push(x, y, z);
      g.uv.push(x / s.scale, z / s.scale);
      g.col.push(k, k, k, 255);
    }
    for (let j = 1; j < f.rim.length; j++) {
      const [ax, az] = f.rim[j - 1];
      const [bx, bz] = f.rim[j];
      const cross = (ax - f.o[0]) * (bz - f.o[1]) - (az - f.o[1]) * (bx - f.o[0]);
      if (Math.abs(cross) < 1e-9) continue;
      // facing up whichever way the rim runs
      if (cross < 0) g.idx.push(i, i + j, i + j + 1);
      else g.idx.push(i, i + j + 1, i + j);
    }
  }

  private edgeOf(e: EdgeSeg, base: number, solid: SurfaceSolidSink, dress: SurfaceDress | undefined, dens: number, cx: number, cz: number) {
    const s = e.style;
    const top = base + SURFACE_LIFT[s.type];
    const lipHex = scaleHex(styleColour(s), 0.72);
    const [ax, az] = e.a;
    const [bx, bz] = e.b;
    const nx = (e.na[0] + e.nb[0]) / 2;
    const nz = (e.na[1] + e.nb[1]) / 2;
    // the lip, down to the ground
    solid.tri(lipHex, [ax, top, az], [bx, top, bz], [bx, base, bz], [nx, 0, nz]);
    solid.tri(lipHex, [ax, top, az], [bx, base, bz], [ax, base, az], [nx, 0, nz]);
    // the contact shadow on the ground outside
    const W = SURFACE_EDGE.shadow * (s.type === 'paving' ? 1 : 0.6);
    this.band([ax, az], [bx, bz], e.na, e.nb, 0, W, base + 0.004, SURFACE_EDGE.shadowAlpha * (s.type === 'paving' ? 1 : 0.6), 0);
    if (s.edge === 'soft') {
      // a soft darker rim just inside the outline
      this.band([ax, az], [bx, bz], e.na, e.nb, 0, -SURFACE_EDGE.rim, top + 0.002, SURFACE_EDGE.rimAlpha, 0);
    } else if (s.edge === 'kerb') {
      // a band of kerb stones along the outline, standing a little proud
      const w = SURFACE_EDGE.kerb;
      const ky = top + SURFACE_EDGE.kerbLift;
      const kHex = scaleHex(styleColour(s), 1.08);
      const ia: [number, number, number] = [ax - e.na[0] * w, ky, az - e.na[1] * w];
      const ib: [number, number, number] = [bx - e.nb[0] * w, ky, bz - e.nb[1] * w];
      solid.tri(kHex, [ax, ky, az], [bx, ky, bz], ib, [0, 1, 0]);
      solid.tri(kHex, [ax, ky, az], ib, ia, [0, 1, 0]);
      solid.tri(lipHex, [ax, ky, az], [bx, ky, bz], [bx, top, bz], [nx, 0, nz]);
      solid.tri(lipHex, [ax, ky, az], [bx, top, bz], [ax, top, az], [nx, 0, nz]);
      solid.tri(scaleHex(kHex, 0.85), ia, ib, [ib[0], top, ib[2]], [-nx, 0, -nz]);
      solid.tri(scaleHex(kHex, 0.85), ia, [ib[0], top, ib[2]], [ia[0], top, ia[2]], [-nx, 0, -nz]);
    }
    // light dressing along the edge only: the odd pebble, sparse grass, just outside the outline
    if (!dress || dens <= 0) return;
    const len = Math.hypot(bx - ax, bz - az);
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const h = hash01(mx, mz, 9161);
    const p = len * dens;
    if (h < 0.11 * p) {
      const o = 0.03 + hash01(mx, mz, 9162) * 0.05;
      dress.tuft(mx + nx * o, base, mz + nz * o, 0.45 + hash01(mx, mz, 9163) * 0.35, Math.floor(hash01(mx, mz, 9164) * 97) + cx + cz);
    } else if (h > 1 - 0.06 * p) {
      const o = 0.04 + hash01(mx, mz, 9165) * 0.04;
      dress.pebble(mx + nx * o, base, mz + nz * o, 0.05 + hash01(mx, mz, 9166) * 0.05, Math.floor(hash01(mx, mz, 9167) * 97));
    }
  }

  /** A soft band across an edge: from the outline (alpha `a0`) to `w` along the normals (alpha `a1`); w < 0 goes in. */
  private band(a: XZ, b: XZ, na: XZ, nb: XZ, w0: number, w: number, y: number, a0: number, a1: number) {
    const E = this.edge;
    const i = E.pos.length / 3;
    const pts: [XZ, number][] = [
      [[a[0] + na[0] * w0, a[1] + na[1] * w0], a0],
      [[b[0] + nb[0] * w0, b[1] + nb[1] * w0], a0],
      [[b[0] + nb[0] * w, b[1] + nb[1] * w], a1],
      [[a[0] + na[0] * w, a[1] + na[1] * w], a1],
    ];
    for (const [[x, z], al] of pts) {
      E.pos.push(x, y, z);
      E.col.push(0, 0, 0, Math.round(al * 255));
    }
    // facing up whichever way round
    const [p0, p1, p2] = [pts[0][0], pts[1][0], pts[2][0]];
    const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
    if (cross < 0) E.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    else E.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }

  /** Moss and tiny flowers at joint points inside the cell (sparse, seeded by position). */
  private joints(s: SurfaceStyle, x: number, z: number, y: number, dress: SurfaceDress, dens: number) {
    const pts = jointsIn(s, x, z);
    if (!pts.length) return;
    const want = Math.round((s.type === 'paving' ? 1.4 : 0.8) * dens + hash01(x, z, 9171) - 0.5);
    for (let i = 0; i < want; i++) {
      const [px, pz] = pts[Math.floor(hash01(x, z, 9172 + i) * pts.length)];
      // keep clear of the rounded corners and the edge (dressing there is the edge's)
      if (Math.abs(px - x - 0.5) > 0.36 || Math.abs(pz - z - 0.5) > 0.36) continue;
      if (hash01(px, pz, 9174) < 0.4) dress.flower(px, y + 0.004, pz, Math.floor(hash01(px, pz, 9175) * 97));
      else dress.moss(px, y + 0.003, pz, Math.floor(hash01(px, pz, 9176) * 97));
    }
  }

  /** The meshes: a textured one per style (with its material) and the soft edges (shadow and rim). */
  meshes(device: pc.GraphicsDevice): { tops: { style: SurfaceStyle; mesh: pc.Mesh }[]; edge?: pc.Mesh } {
    const tops: { style: SurfaceStyle; mesh: pc.Mesh }[] = [];
    for (const { style, g } of this.tops.values()) {
      if (!g.idx.length) continue;
      const m = new pc.Mesh(device);
      m.setPositions(g.pos);
      m.setNormals(g.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)));
      m.setUvs(0, g.uv);
      m.setColors32(g.col);
      m.setIndices(g.idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      tops.push({ style, mesh: m });
    }
    let edge: pc.Mesh | undefined;
    if (this.edge.idx.length) {
      edge = new pc.Mesh(device);
      edge.setPositions(this.edge.pos);
      edge.setNormals(this.edge.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)));
      edge.setColors32(this.edge.col);
      edge.setIndices(this.edge.idx);
      edge.update(pc.PRIMITIVE_TRIANGLES);
    }
    return { tops, edge };
  }

  /** Raw geometry, for the tests: triangles per style and the edge band count. */
  stats(): { styles: Record<string, number>; edgeTris: number } {
    const styles: Record<string, number> = {};
    for (const { style, g } of this.tops.values()) styles[style.id] = g.idx.length / 3;
    return { styles, edgeTris: this.edge.idx.length / 3 };
  }

  /** Raw top geometry of one style (tests check its area and that no square edge shows). */
  topGeo(id: string): TexGeo | undefined {
    return this.tops.get(id)?.g;
  }
}

// ───────────── textures and joints ─────────────

const FILES = import.meta.glob('../../assets/raw/textures/ground/*/*.{png,webp,jpg}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const JOINTS = import.meta.glob('../../assets/raw/textures/ground/*/joints.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const tail = (p: string) => p.replace(/\\/g, '/').split('/').slice(-2).join('/');
const FILE_BY_TAIL = new Map(Object.entries(FILES).map(([p, url]) => [tail(p), url]));
const JOINTS_BY_ID = new Map(Object.entries(JOINTS).map(([p, raw]) => [p.replace(/\\/g, '/').split('/').slice(-2)[0], JSON.parse(raw) as XZ[]]));

/** The URLs of a style's looks that are in the build (a style whose files are missing draws in its map colour). */
export function styleTextureUrls(s: SurfaceStyle): string[] {
  const out: string[] = [];
  for (const t of s.textures) {
    const u = FILE_BY_TAIL.get(tail(t)) ?? FILE_BY_TAIL.get(`${s.id}/${t.replace(/\\/g, '/').split('/').pop()}`);
    if (u) out.push(u);
  }
  return out;
}

/** Joint points per style, bucketed by the cell they fall in within one texture repeat (scale whole metres). */
const jointCache = new Map<string, Map<string, XZ[]> | XZ[]>();
function jointsIn(s: SurfaceStyle, x: number, z: number): XZ[] {
  const pts = JOINTS_BY_ID.get(s.id);
  if (!pts?.length) return [];
  const S = s.scale;
  const ox = Math.floor(x / S) * S;
  const oz = Math.floor(z / S) * S;
  if (Number.isInteger(S)) {
    let b = jointCache.get(s.id) as Map<string, XZ[]> | undefined;
    if (!b) {
      b = new Map();
      for (const [u, v] of pts) {
        const k = `${Math.floor(u * S)},${Math.floor(v * S)}`;
        let l = b.get(k);
        if (!l) b.set(k, (l = []));
        l.push([u * S, v * S]);
      }
      jointCache.set(s.id, b);
    }
    const lx = x - ox;
    const lz = z - oz;
    return (b.get(`${lx},${lz}`) ?? []).map(([u, v]) => [ox + u, oz + v] as XZ);
  }
  const res: XZ[] = [];
  for (const [u, v] of pts) {
    const px = ox + u * S;
    const pz = oz + v * S;
    if (px >= x && px < x + 1 && pz >= z && pz < z + 1) res.push([px, pz]);
  }
  return res;
}

// ───────────── materials ─────────────

/**
 * The surface's look: up to three looks of the style blended by soft world-space noise (blobs a few metres across),
 * over the vertex tint. Look 0 goes through the standard diffuse map (so the engine sets up its UVs and decode);
 * looks 1 and 2 are sampled the same way.
 */
const SURFACE_DIFFUSE_PS = /* glsl */ `
uniform vec3 material_diffuse;
uniform sampler2D gs_look1;
uniform sampler2D gs_look2;
uniform vec4 gs_params; // looks, noise scale (1/m), blend half-width, unused
float gsHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gsNoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(gsHash(i), gsHash(i + vec2(1.0, 0.0)), u.x), mix(gsHash(i + vec2(0.0, 1.0)), gsHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void getAlbedo() {
	dAlbedo = material_diffuse.rgb;
	#ifdef STD_DIFFUSE_TEXTURE
		vec2 gsUv = {STD_DIFFUSE_TEXTURE_UV};
		vec3 gsA = {STD_DIFFUSE_TEXTURE_DECODE}(texture2DBias({STD_DIFFUSE_TEXTURE_NAME}, gsUv, {STD_TEXTURE_BIAS})).rgb;
		if (gs_params.x > 1.5) {
			vec2 w = vPositionW.xz * gs_params.y;
			float n = gsNoise(w) * 0.65 + gsNoise(w * 2.3 + 17.0) * 0.35;
			vec3 gsB = {STD_DIFFUSE_TEXTURE_DECODE}(texture2DBias(gs_look1, gsUv, {STD_TEXTURE_BIAS})).rgb;
			gsA = mix(gsA, gsB, smoothstep(0.43 - gs_params.z, 0.43 + gs_params.z, n));
			if (gs_params.x > 2.5) {
				vec3 gsC = {STD_DIFFUSE_TEXTURE_DECODE}(texture2DBias(gs_look2, gsUv, {STD_TEXTURE_BIAS})).rgb;
				gsA = mix(gsA, gsC, smoothstep(0.6 - gs_params.z, 0.6 + gs_params.z, n));
			}
		}
		dAlbedo *= gsA;
	#endif
	#ifdef STD_DIFFUSE_VERTEX
		dAlbedo *= saturate(vVertexColor.rgb);
	#endif
}
`;

/** How the looks blend: noise blobs about 1 / LOOK_NOISE metres across, softened over this much of the noise. */
const LOOK_NOISE = 0.32;
const LOOK_BLEND = 0.07;

const materials = new Map<string, pc.StandardMaterial>();
const textures = new Map<string, Promise<HTMLImageElement>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  let p = textures.get(url);
  if (!p) {
    p = new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
    textures.set(url, p);
  }
  return p;
}

/** A tangent-space normal map from a look's brightness (joints lie lower than stones), tiling like the colour. */
function normalFrom(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.width;
  const h = img.height;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(0, 0, w, h).data;
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) H[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.55 + src[i * 4 + 2] * 0.15) / 255;
  const at = (x: number, y: number) => H[((y + h) % h) * w + ((x + w) % w)];
  const out = ctx.createImageData(w, h);
  const k = 2.4;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k;
      const dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const l = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (dx * l * 0.5 + 0.5) * 255;
      out.data[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      out.data[i + 2] = (l * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  ctx.putImageData(out, 0, 0);
  return cv;
}

function texOf(device: pc.GraphicsDevice, src: HTMLImageElement | HTMLCanvasElement, name: string, srgb: boolean): pc.Texture {
  const t = new pc.Texture(device, {
    name,
    format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    anisotropy: 8,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
  });
  t.setSource(src);
  return t;
}

/**
 * A style's material (shared by every chunk): its map colour until its looks load, then the blended looks with a
 * normal map from look 0. `opacity` < 1 makes a separate see-through copy (the placement preview).
 */
export function surfaceMaterial(device: pc.GraphicsDevice, s: SurfaceStyle, opacity = 1): pc.StandardMaterial {
  const key = `${s.id}|${opacity}`;
  const have = materials.get(key);
  if (have) return have;
  const m = new pc.StandardMaterial();
  m.name = `ground-${s.id}`;
  m.diffuse = new pc.Color().fromString(styleColour(s));
  m.diffuseVertexColor = true;
  m.useMetalness = true;
  m.metalness = 0;
  m.gloss = 0.14;
  m.cull = pc.CULLFACE_NONE;
  if (opacity < 1) {
    m.opacity = opacity;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
    m.emissive = new pc.Color(0.1, 0.09, 0.06);
  }
  try {
    m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('diffusePS', SURFACE_DIFFUSE_PS);
  } catch {
    /* an engine without per-material chunks: look 0 alone */
  }
  m.setParameter('gs_params', [1, LOOK_NOISE, LOOK_BLEND, 0]);
  m.update();
  materials.set(key, m);
  const urls = styleTextureUrls(s).slice(0, 3);
  if (urls.length)
    void Promise.all(urls.map(loadImage)).then(
      (imgs) => {
        const looks = imgs.map((img, i) => texOf(device, img, `ground-${s.id}-${i}`, true));
        m.diffuse = new pc.Color(1, 1, 1);
        m.diffuseMap = looks[0];
        m.setParameter('gs_look1', looks[1] ?? looks[0]);
        m.setParameter('gs_look2', looks[2] ?? looks[0]);
        m.setParameter('gs_params', [looks.length, LOOK_NOISE, LOOK_BLEND, 0]);
        m.normalMap = texOf(device, normalFrom(imgs[0]), `ground-${s.id}-normal`, false);
        m.bumpiness = 0.55;
        m.update();
      },
      () => {
        /* a look didn't load: the map colour stays */
      },
    );
  return m;
}

let edgeMat: pc.StandardMaterial | undefined;
/** The soft edges' material: black, see-through by vertex alpha (contact shadow outside, darker rim inside). */
export function surfaceEdgeMaterial(): pc.StandardMaterial {
  if (edgeMat) return edgeMat;
  const m = new pc.StandardMaterial();
  m.name = 'ground-surface-edge';
  m.diffuse = new pc.Color(0, 0, 0);
  m.useLighting = false;
  m.emissive = new pc.Color(0, 0, 0);
  m.diffuseVertexColor = true;
  m.opacityVertexColor = true;
  m.opacityVertexColorChannel = 'a';
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  edgeMat = m;
  return m;
}
