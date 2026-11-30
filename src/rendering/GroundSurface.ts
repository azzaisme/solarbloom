import * as pc from 'playcanvas';
import { SURFACE_LIFT } from './PavingSurface';
import { PALETTE } from './Palette';
import { DEFAULT_BUMP, variantAt, type GroundStyle } from '../data/ground';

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
 *  2. Add its entry to GROUND_STYLES (data/ground.ts) with `textures: groundTextures('<id>', n)` (files are matched
 *     by their last two path parts), `scale` the metres one texture covers, `edge` and `mapColour` (the far view and
 *     the placeholder until the textures load). The renderer reads only `SurfaceStyle`'s fields.
 *  3. Nothing else: ChunkRenderer asks `styleFor(tile)` for each cell (SurfaceStyles: a laid square's `laidStyle`;
 *     restored city paving through #921's `setRestoredPaving`) and draws it through here. Laid paving always draws as
 *     a surface; laid sand, soil and grass join as soon as their style has textures. The lift per type is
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
  /** how the texture lies (`registerSurfaceLayout`); unset: 'tile', world UVs over `scale` */
  layout?: string;
  /** normal maps for a style with relief (look n uses `normals[n % length]`); unset: flat */
  normals?: readonly string[];
  /** how strong the relief shows, about 0.3 to 0.5 (unset: 0.35) */
  bump?: number;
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

/**
 * A surface top's vertex data (one mesh per type per chunk, #922): `uv` the world position over the style's scale (so
 * joints ignore squares), `uv1` (the array layer of the cell's variant, tint 0…1), `col` the array layers of its four
 * neighbours (+x, -x, +z, -z; the cell's own where a neighbour isn't the same style), which its edges blend into.
 */
export interface SurfaceGeo {
  pos: number[];
  uv: number[];
  uv1: number[];
  col: number[];
  idx: number[];
}
export const surfaceGeo = (): SurfaceGeo => ({ pos: [], uv: [], uv1: [], col: [], idx: [] });

/** The texture-array layer a style's variant on a cell shows (`variantAt`, then the type's array). */
export type SurfaceLayerOf = (s: SurfaceStyle, x: number, z: number) => number;
/** Layers of a cell and of its four neighbours (+x, -x, +z, -z). */
export type SurfaceLayers = { own: number; nb: [number, number, number, number] };
const NB: readonly XZ[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** The layers a surface cell's top shows: its variant's, and each same-style neighbour's (others: its own). */
export function cellLayers(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, layerOf: SurfaceLayerOf): SurfaceLayers {
  const own = layerOf(s, x, z);
  const lv = c.level(x, z);
  const nb = NB.map(([dx, dz]) => (c.style(x + dx, z + dz)?.id === s.id && c.level(x + dx, z + dz) === lv ? layerOf(s, x + dx, z + dz) : own));
  return { own, nb: nb as SurfaceLayers['nb'] };
}

/** Adds a fan to a surface geo, facing up. `k` 0…255 tint (the fog). */
export function pushSurfaceFan(g: SurfaceGeo, s: SurfaceStyle, f: Fan, y: number, k: number, l: SurfaceLayers, uv: SurfaceUv = tileUv(s)) {
  const i = g.pos.length / 3;
  for (const [x, z] of [f.o, ...f.rim]) {
    g.pos.push(x, y, z);
    g.uv.push(...uv(x, z));
    g.uv1.push(l.own, k / 255);
    g.col.push(l.nb[0], l.nb[1], l.nb[2], l.nb[3]);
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

// ───────────── layouts: how a style's texture lies (#923's extension point) ─────────────

/** A texture coordinate for a world point. */
export type SurfaceUv = (x: number, z: number) => [number, number];
/** What a layout knows about the cell it lays: the connected patch of its style, and the run's direction there. */
export interface SurfaceLayoutCtx {
  style: SurfaceStyle;
  x: number;
  z: number;
  cells: SurfaceCells;
  /** the connected patch of this style at this height (its cells, and its centre in world metres) */
  patch(): { cells: readonly XZ[]; centre: XZ };
  /** the run's direction through this cell (unit: along x or z, or a bend's diagonal; [1, 0] for a lone square) */
  run(): XZ;
}
/** A layout: the UVs for one cell's share of the surface. */
export type SurfaceLayout = (ctx: SurfaceLayoutCtx) => SurfaceUv;

/** World UVs over the style's scale: joints ignore the squares. */
export const tileUv =
  (s: SurfaceStyle): SurfaceUv =>
  (x, z) => [x / s.scale, z / s.scale];
const LAYOUTS = new Map<string, SurfaceLayout>([['tile', (c) => tileUv(c.style)]]);

/**
 * Adds a layout a style can name in `layout` (#923: 'rings', a medallion and ring bands round a patch's centre;
 * 'strip', a pattern down a path's middle turned with the run). An unknown name lays as 'tile'.
 */
export function registerSurfaceLayout(name: string, layout: SurfaceLayout) {
  LAYOUTS.set(name, layout);
}

/** The cells of a style's connected patch (at one height) from a cell, up to `max` of them. */
export function surfacePatch(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, max = 1024): XZ[] {
  const lv = c.level(x, z);
  const seen = new Set<string>([`${x},${z}`]);
  const out: XZ[] = [];
  const todo: XZ[] = [[x, z]];
  while (todo.length && out.length < max) {
    const [px, pz] = todo.pop()!;
    out.push([px, pz]);
    for (const [dx, dz] of NB) {
      const k = `${px + dx},${pz + dz}`;
      if (seen.has(k) || c.style(px + dx, pz + dz)?.id !== s.id || c.level(px + dx, pz + dz) !== lv) continue;
      seen.add(k);
      todo.push([px + dx, pz + dz]);
    }
  }
  return out;
}

/** The run's direction through a cell, from its same-style neighbours. */
export function surfaceRun(c: SurfaceCells, s: SurfaceStyle, x: number, z: number): XZ {
  const same = (dx: number, dz: number) => c.style(x + dx, z + dz)?.id === s.id && c.level(x + dx, z + dz) === c.level(x, z);
  const ex = same(1, 0) || same(-1, 0);
  const ez = same(0, 1) || same(0, -1);
  if (ex && !ez) return [1, 0];
  if (ez && !ex) return [0, 1];
  if (ex && ez && same(1, 0) !== same(-1, 0) && same(0, 1) !== same(0, -1)) {
    // a bend: along its diagonal, from one arm to the other
    const dx = same(1, 0) ? 1 : -1;
    const dz = same(0, 1) ? 1 : -1;
    return [dx / Math.SQRT2, -dz / Math.SQRT2];
  }
  return [1, 0];
}

/** The UVs a style's layout gives a cell (patches are found once per build through `memo`). */
export function layoutUv(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, memo?: Map<string, { cells: XZ[]; centre: XZ }>): SurfaceUv {
  const layout = s.layout && s.layout !== 'tile' ? LAYOUTS.get(s.layout) : undefined;
  if (!layout) return tileUv(s);
  return layout({
    style: s,
    x,
    z,
    cells: c,
    patch: () => {
      const have = memo?.get(`${s.id}|${x},${z}`);
      if (have) return have;
      const cells = surfacePatch(c, s, x, z);
      const centre: XZ = [cells.reduce((a, q) => a + q[0] + 0.5, 0) / cells.length, cells.reduce((a, q) => a + q[1] + 0.5, 0) / cells.length];
      const found = { cells, centre };
      if (memo) for (const [px, pz] of cells) memo.set(`${s.id}|${px},${pz}`, found);
      return found;
    },
    run: () => surfaceRun(c, s, x, z),
  });
}

/**
 * #919: the bits of a tinted surface's side mask: the sides (+x, -x, +z, -z) and corners (+x+z, +x-z, -x+z, -x-z)
 * of its square where the painting ends (the ground there isn't the same painting at the same height).
 */
export const SURFACE_OPEN = { px: 1, nx: 2, pz: 4, nz: 8, pxpz: 16, pxnz: 32, nxpz: 64, nxnz: 128 } as const;

/** The vertex stream a tinted surface (`surfaceMaterial(…, { tint: true })`) reads its rgb and side mask from. */
export const SURFACE_TINT_SEMANTIC = pc.SEMANTIC_ATTR11;

/**
 * A surface geo as a mesh (drawn with `surfaceMaterial` of its type). `tint`: four numbers a vertex for a material made
 * with `{ tint: true }` (#919's painted grass): an rgb (0..1) the texture is multiplied by, and a mask of the square's
 * sides and corners (`SURFACE_OPEN`) where the painting ends, so it fades out into the plain turf there.
 */
export function surfaceMesh(device: pc.GraphicsDevice, g: SurfaceGeo, tint?: ArrayLike<number>): pc.Mesh {
  const m = new pc.Mesh(device);
  m.setPositions(g.pos);
  m.setNormals(g.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)));
  m.setUvs(0, g.uv);
  m.setUvs(1, g.uv1);
  m.setColors32(g.col);
  if (tint) m.setVertexStream(SURFACE_TINT_SEMANTIC, Array.from(tint), 4);
  m.setIndices(g.idx);
  m.update(pc.PRIMITIVE_TRIANGLES);
  return m;
}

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
  private tops = new Map<SurfaceType, SurfaceGeo>();
  private tris = new Map<string, number>();
  private patches = new Map<string, { cells: XZ[]; centre: XZ }>();
  private edge = { pos: [] as number[], col: [] as number[], idx: [] as number[] };
  /** cells added (tests and the perf notes read it) */
  cells = 0;

  constructor(
    private c: SurfaceCells,
    /** which array layer a cell shows (the game's: its variant in the type's texture array; tests pass their own) */
    private layerOf: SurfaceLayerOf = surfaceLayer,
  ) {}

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
    if (cs.top) {
      const s = cs.top.style;
      this.fan(s, cs.top.fan, base + SURFACE_LIFT[s.type], k, cellLayers(this.c, s, x, z, this.layerOf), layoutUv(this.c, s, x, z, this.patches));
    }
    for (const f of cs.fills) {
      // a fill lies as the surface cell it reaches out of (across its x side)
      const ox = f.fan.o[0] > x + 0.5 ? x + 1 : x - 1;
      this.fan(f.style, f.fan, base + SURFACE_LIFT[f.style.type] - 0.001, k, fillLayers(f.style, ox, z, this.layerOf), layoutUv(this.c, f.style, ox, z, this.patches));
    }
    for (const e of cs.edges) this.edgeOf(e, base, solid, dress, dens, x, z);
    if (cs.top && dress && dens > 0) this.joints(cs.top.style, x, z, base + SURFACE_LIFT[cs.top.style.type], dress, dens);
    return cs;
  }

  private fan(s: SurfaceStyle, f: Fan, y: number, k: number, l: SurfaceLayers, uv: SurfaceUv) {
    let g = this.tops.get(s.type);
    if (!g) this.tops.set(s.type, (g = surfaceGeo()));
    const before = g.idx.length;
    pushSurfaceFan(g, s, f, y, k, l, uv);
    this.tris.set(s.id, (this.tris.get(s.id) ?? 0) + (g.idx.length - before) / 3);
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

  /** The meshes: a textured one per type (drawn with `surfaceMaterial(type)`) and the soft edges (shadow and rim). */
  meshes(device: pc.GraphicsDevice): { tops: { type: SurfaceType; mesh: pc.Mesh }[]; edge?: pc.Mesh } {
    const tops: { type: SurfaceType; mesh: pc.Mesh }[] = [];
    for (const [type, g] of this.tops) if (g.idx.length) tops.push({ type, mesh: surfaceMesh(device, g) });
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
    return { styles: Object.fromEntries(this.tris), edgeTris: this.edge.idx.length / 3 };
  }

  /** Raw top geometry of one type (the tests check its area, UVs and layers). */
  topGeo(type: SurfaceType): SurfaceGeo | undefined {
    return this.tops.get(type);
  }
}

/** A fill shows the look of the surface cell it reaches out of (ox, oz), with no edge blend of its own. */
export function fillLayers(s: SurfaceStyle, ox: number, oz: number, layerOf: SurfaceLayerOf): SurfaceLayers {
  const own = layerOf(s, ox, oz);
  return { own, nb: [own, own, own, own] };
}

// ───────────── textures and joints ─────────────

// the looks and normal maps the game draws; klad's height maps (`height.png`, `<n>-height.png`) are only the
// normal maps' source and never ship
const FILES = import.meta.glob(['../../assets/raw/textures/ground/*/*.{png,webp,jpg}', '!**/*height.png'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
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

// ───────────── materials: texture arrays per type (#922) ─────────────

/**
 * Laid ground's textures (#922's plan): one colour texture array per type, each layer one look of one style, so a
 * chunk draws one mesh per type however many styles it shows. Paving colour is 512², the rest 256² (an array's layers
 * share a size). Styles with relief (`normals`) also get a layer in the type's normal array (paving 256², the rest
 * 128², linear), made the first time a relief style is used; a table per type maps each colour layer to its normal
 * layer and strength (`bump`), so no vertex data is added, and styles without relief fetch no normals.
 *
 * Layers are given out the first time a cell (or the placement preview) asks for a look; until its PNG is decoded a
 * layer is the style's map colour (a flat normal), so nothing pops in pink or black. An array grows in steps (8, 16,
 * 32, 64 layers) and is rebuilt from the decoded pixels kept on the CPU; a file is never decoded twice. Layers stay
 * reserved once used (no churn while dragging).
 */
const COLOUR_SIZE: Record<SurfaceType, number> = { paving: 512, sand: 256, soil: 256, grass: 256 };
const NORMAL_SIZE: Record<SurfaceType, number> = { paving: 256, sand: 128, soil: 128, grass: 128 };
const ARRAY_STEPS = [8, 16, 32, 64];
const ARRAY_MAX = 64;
/** a normal map's "straight up" (0, 0, 1), as stored: rgb 128, 128, 255 */
const FLAT_NORMAL: Rgb = [128, 128, 255];

/** Square edges: the blend into a neighbour's look is ±EDGE_BAND metres, its line wandering with the stones' brightness. */
const EDGE_BAND = 0.1;
const EDGE_WOBBLE = 0.35;
/** `bump` 0.35 (the usual) leaves the painted slopes as they are; 0.5 a little stronger, 0.3 a little softer. */
const BUMP_SCALE = 1 / 0.35;

/** a colour as `#rrggbb` (from the palette or the catalogue) or as rgb bytes */
type Rgb = string | readonly [number, number, number];
const flats = new Map<string, Uint8Array>();
/** A layer of one colour: a look's stand-in until its PNG is decoded. */
function flat(c: Rgb, size: number): Uint8Array {
  const key = `${c}|${size}`;
  let a = flats.get(key);
  if (!a) {
    const v = typeof c === 'string' ? parseInt(c.slice(1, 7), 16) : (c[0] << 16) | (c[1] << 8) | c[2];
    a = new Uint8Array(size * size * 4);
    for (let i = 0; i < a.length; i += 4) {
      a[i] = (v >> 16) & 255;
      a[i + 1] = (v >> 8) & 255;
      a[i + 2] = v & 255;
      a[i + 3] = 255;
    }
    flats.set(key, a);
  }
  return a;
}

/** A painted file's pixels at the array's size. */
function decodeLayer(url: string, size: number): Promise<Uint8Array> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size;
      const ctx = cv.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, size, size);
      res(new Uint8Array(ctx.getImageData(0, 0, size, size).data.buffer));
    };
    img.onerror = rej;
    img.src = url;
  });
}

/** One texture array: layers by key, each a file decoded on first use (a flat stand-in until then). */
class TexArray {
  private srcs: { hex: Rgb; px?: Uint8Array }[] = [];
  private byKey = new Map<string, number>();
  private levels: Uint8Array[] = [];
  private cap = 0;
  private tex?: pc.Texture;
  private dummy?: pc.Texture;
  private device?: pc.GraphicsDevice;
  private mats = new Set<pc.StandardMaterial>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private name: string,
    private size: number,
    private srgb: boolean,
    /** the shader's sampler */
    private param: string,
    /** what unused layers hold */
    private spare: Rgb,
  ) {}

  get used() {
    return this.srcs.length;
  }

  /** The layer for `key` (a file at `url`, `hex` until it decodes), given out the first time it is asked for. */
  layer(key: string, url: string | undefined, hex: Rgb): number {
    const have = this.byKey.get(key);
    if (have !== undefined) return have;
    if (this.srcs.length >= ARRAY_MAX) return -1;
    const i = this.srcs.length;
    this.byKey.set(key, i);
    const src: { hex: Rgb; px?: Uint8Array } = { hex };
    this.srcs.push(src);
    if (url && typeof document !== 'undefined')
      decodeLayer(url, this.size).then(
        (px) => {
          src.px = px;
          this.refresh();
        },
        () => {
          /* the file didn't load: the stand-in stays */
        },
      );
    this.refresh();
    return i;
  }

  /** A material that samples this array (it gets the texture now and whenever the array is rebuilt). */
  attach(device: pc.GraphicsDevice, m: pc.StandardMaterial) {
    this.device = device;
    this.mats.add(m);
    this.apply();
  }

  /** Uploads soon (files decode one by one; a short wait sends them together). */
  private refresh() {
    if (!this.device || this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.apply();
    }, 40);
  }

  private apply() {
    const device = this.device;
    if (!device) return;
    if (!this.srcs.length) {
      // nothing in use yet: a 1×1 stand-in, so an array is only made when a layer is wanted
      this.dummy ??= new pc.Texture(device, {
        name: `${this.name}-none`,
        width: 1,
        height: 1,
        arrayLength: 1,
        format: pc.PIXELFORMAT_RGBA8,
        mipmaps: false,
        levels: [[flat(this.spare, 1)]],
      });
      for (const m of this.mats) m.setParameter(this.param, this.dummy);
      return;
    }
    const need = this.srcs.length;
    if (!this.tex || need > this.cap) {
      this.cap = ARRAY_STEPS.find((n) => n >= need) ?? ARRAY_MAX;
      this.levels = [];
      this.tex?.destroy();
      this.tex = undefined;
    }
    for (let i = 0; i < this.cap; i++) this.levels[i] = this.srcs[i] ? (this.srcs[i].px ?? flat(this.srcs[i].hex, this.size)) : flat(this.spare, this.size);
    if (!this.tex) {
      this.tex = new pc.Texture(device, {
        name: this.name,
        width: this.size,
        height: this.size,
        arrayLength: this.cap,
        format: this.srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
        mipmaps: true,
        anisotropy: 8,
        addressU: pc.ADDRESS_REPEAT,
        addressV: pc.ADDRESS_REPEAT,
        minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
        magFilter: pc.FILTER_LINEAR,
        levels: [this.levels],
      });
    } else this.tex.upload();
    for (const m of this.mats) m.setParameter(this.param, this.tex);
  }
}


/** The URL of the normal map a style's look `variant` uses (`normals[variant % n]`), if the style has relief. */
export function styleNormalUrl(s: SurfaceStyle, variant: number): string | undefined {
  const list = s.normals ?? [];
  if (!list.length) return undefined;
  return FILE_BY_TAIL.get(tail(list[variant % list.length]));
}

/** A type's arrays, and the table from each colour layer to its normal layer (+ bump as the fraction; -1: none). */
class SurfaceArrays {
  readonly colour: TexArray;
  readonly normal: TexArray;
  readonly table = new Float32Array(ARRAY_MAX).fill(-1);
  private mats = new Set<pc.StandardMaterial>();

  constructor(readonly type: SurfaceType) {
    this.colour = new TexArray(`ground-${type}`, COLOUR_SIZE[type], true, 'gs_array', PALETTE.laid.fallback[type]);
    this.normal = new TexArray(`ground-${type}-normal`, NORMAL_SIZE[type], false, 'gs_nrm', FLAT_NORMAL);
  }

  /** The colour layer of a style's look `variant` (with its normal layer, for a style with relief). */
  layer(s: SurfaceStyle, variant: number): number {
    const i = this.colour.layer(`${s.id}#${variant}`, styleTextureUrls(s)[variant], styleColour(s));
    if (i < 0) {
      // full (64 looks of one type in use at once): the style's first look if it has one, else the first layer
      const first = this.colour.layer(`${s.id}#0`, undefined, styleColour(s));
      return first < 0 ? 0 : first;
    }
    const nUrl = styleNormalUrl(s, variant);
    if (nUrl && this.table[i] < 0) {
      const n = this.normal.layer(nUrl, nUrl, FLAT_NORMAL);
      if (n >= 0) {
        this.table[i] = n + Math.min(0.99, Math.max(0.01, s.bump ?? DEFAULT_BUMP));
        for (const m of this.mats) m.setParameter('gs_nmap[0]', this.table);
      }
    }
    return i;
  }

  attach(device: pc.GraphicsDevice, m: pc.StandardMaterial) {
    this.mats.add(m);
    m.setParameter('gs_nmap[0]', this.table);
    this.colour.attach(device, m);
    this.normal.attach(device, m);
  }
}

const ARRAYS = new Map<SurfaceType, SurfaceArrays>();
const arrayOf = (type: SurfaceType) => {
  let a = ARRAYS.get(type);
  if (!a) ARRAYS.set(type, (a = new SurfaceArrays(type)));
  return a;
};

/** The files the game bundles for ground (tests check no height map ships). */
export const SURFACE_FILES: readonly string[] = Object.keys(FILES).map(tail);

/** The layer a style shows on a cell: its look there (`variantAt`, data/ground) in the type's array. */
export function surfaceLayer(s: SurfaceStyle, x: number, z: number): number {
  const n = Math.max(1, Math.min(s.textures.length, styleTextureUrls(s).length));
  return arrayOf(s.type).layer(s, variantAt(s as GroundStyle, x, z) % n);
}

/** Layers in use per type, colour and normal (the perf notes read it). */
export function surfaceLayersUsed(): Record<string, { colour: number; normal: number }> {
  return Object.fromEntries([...ARRAYS].map(([t, a]) => [t, { colour: a.colour.used, normal: a.normal.used }]));
}

/**
 * The look of a type's surface. Colour: the cell's look from the array, blended over ±EDGE_BAND into a same-style
 * neighbour's look at each square edge (so a change of look never cuts a stone along the square line; the blend's
 * line wanders with the stones' brightness), times the tint. Only pixels in that band fetch a second look (a third
 * near a corner). The weights are kept for the normal, which blends the same way and is fetched only for looks with
 * relief (the tangent frame is fixed: u along +X, v along +Z).
 *
 * uv0: world UV; uv1: (layer, tint); vertex colour: the neighbours' layers (+x, -x, +z, -z). The engine passes uv0 and
 * uv1 to the shader because of two white 1×1 maps (AO and gloss) that change nothing else.
 */
const SURFACE_DIFFUSE_PS = /* glsl */ `
uniform highp sampler2DArray gs_array;
uniform vec4 gs_edge; // band (m), wobble (m per unit of brightness)
const vec3 GS_LUM = vec3(0.3, 0.55, 0.15);
vec2 gsUv;
vec2 gsGx;
vec2 gsGy;
float gsOwn;
float gsOx;
float gsOz;
float gsWx;
float gsWz;
float gsFade = 1.0;
float gsSide(vec3 a, float other, float d, inout vec3 b) {
	if (other == gsOwn || d > gs_edge.x * 2.0) return 0.0;
	b = textureGrad(gs_array, vec3(gsUv, other), gsGx, gsGy).rgb;
	float wob = clamp(gs_edge.y * (dot(b, GS_LUM) - dot(a, GS_LUM)), -gs_edge.x, gs_edge.x);
	return smoothstep(-gs_edge.x, gs_edge.x, wob - d);
}
void getAlbedo() {
	gsUv = vUv0;
	gsGx = dFdx(gsUv);
	gsGy = dFdy(gsUv);
	gsOwn = floor(vUv1.x + 0.5);
	vec3 a = textureGrad(gs_array, vec3(gsUv, gsOwn), gsGx, gsGy).rgb;
	vec4 nb = floor(vVertexColor * 255.0 + 0.5);
	vec2 f = fract(vPositionW.xz);
	gsOx = f.x > 0.5 ? nb.x : nb.y;
	gsOz = f.y > 0.5 ? nb.z : nb.w;
	vec3 bx = a;
	vec3 bz = a;
	gsWx = gsSide(a, gsOx, min(f.x, 1.0 - f.x), bx);
	gsWz = gsSide(a, gsOz, min(f.y, 1.0 - f.y), bz);
	GS_ALBEDO
}
`;
const PLAIN_ALBEDO = /* glsl */ `dAlbedo = mix(mix(a, bx, gsWx), bz, gsWz) * vUv1.y;`;
/**
 * #919: a tinted surface (painted grass over the lawn) fades out into the turf where its painting ends: across ±band of
 * an open side or corner it goes to its own look's average (the top mip), times the tint, which is the turf's colour
 * there, and its line wanders with the blades' brightness, so a laid patch has no square edge.
 */
const TINT_ALBEDO = /* glsl */ `vec3 paint = mix(mix(a, bx, gsWx), bz, gsWz);
	vec3 avg = textureLod(gs_array, vec3(0.5, 0.5, gsOwn), 16.0).rgb;
	float open = gsOpenDist(floor(vGsTint.w + 0.5), fract(vPositionW.xz));
	float wob = clamp(gs_edge.y * (dot(paint, GS_LUM) - dot(avg, GS_LUM)), -gs_edge.x, gs_edge.x);
	gsFade = smoothstep(0.0, 2.0 * gs_edge.x, open + wob);
	dAlbedo = mix(avg, paint, gsFade) * vUv1.y * vGsTint.rgb;`;

/** A tinted surface's own vertex colour (rgb) and side mask (w), passed through to the diffuse chunk. */
const TINT_DECL_VS = /* glsl */ `
attribute vec4 vertex_gsTint;
varying vec4 vGsTint;
`;
const TINT_MAIN_END_VS = /* glsl */ `
	vGsTint = vertex_gsTint;
`;
const TINT_DECL_PS = /* glsl */ `
varying vec4 vGsTint;
float gsBit(float m, float b) { return mod(floor(m / b), 2.0); }
// how far (m) a point of its square (f, 0…1) is from the nearest side or corner where the painting ends (SURFACE_OPEN)
float gsOpenDist(float m, vec2 f) {
	float d = 9.0;
	if (gsBit(m, 1.0) > 0.5) d = min(d, 1.0 - f.x);
	if (gsBit(m, 2.0) > 0.5) d = min(d, f.x);
	if (gsBit(m, 4.0) > 0.5) d = min(d, 1.0 - f.y);
	if (gsBit(m, 8.0) > 0.5) d = min(d, f.y);
	if (gsBit(m, 16.0) > 0.5) d = min(d, length(vec2(1.0 - f.x, 1.0 - f.y)));
	if (gsBit(m, 32.0) > 0.5) d = min(d, length(vec2(1.0 - f.x, f.y)));
	if (gsBit(m, 64.0) > 0.5) d = min(d, length(vec2(f.x, 1.0 - f.y)));
	if (gsBit(m, 128.0) > 0.5) d = min(d, length(vec2(f.x, f.y)));
	return d;
}
`;

const SURFACE_NORMAL_PS = /* glsl */ `
uniform highp sampler2DArray gs_nrm;
uniform float gs_nmap[${ARRAY_MAX}];
vec3 gsNormal(float layer) {
	float v = gs_nmap[int(layer)];
	if (v < 0.0) return vec3(0.0, 0.0, 1.0);
	vec3 n = textureGrad(gs_nrm, vec3(gsUv, floor(v)), gsGx, gsGy).xyz * 2.0 - 1.0;
	return vec3(n.xy * fract(v) * ${BUMP_SCALE.toFixed(4)}, n.z);
}
void getNormal() {
	vec3 n = gsNormal(gsOwn);
	if (gsWx > 0.0) n = mix(n, gsNormal(gsOx), gsWx);
	if (gsWz > 0.0) n = mix(n, gsNormal(gsOz), gsWz);
	n = mix(vec3(0.0, 0.0, 1.0), n, gsFade);
	dNormalW = normalize(vec3(n.x, n.z, n.y));
}
`;

let white: pc.Texture | undefined;
const whiteTex = (device: pc.GraphicsDevice) =>
  (white ??= new pc.Texture(device, { name: 'ground-uv', width: 1, height: 1, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, levels: [new Uint8Array([255, 255, 255, 255])] }));

const materials = new Map<string, pc.StandardMaterial>();

/**
 * A type's surface material (shared by every chunk). `opacity` < 1 makes a see-through copy (the placement preview).
 * `{ tint: true }`: the texture is also multiplied by an rgb per vertex (`surfaceMesh(…, tint)`), for ground whose
 * colour changes from point to point (the lawn's turf colours, #919); the scalar tint in uv1 still applies.
 */
export function surfaceMaterial(device: pc.GraphicsDevice, type: SurfaceType, opacity = 1, opts: { tint?: boolean } = {}): pc.StandardMaterial {
  const key = `${type}|${opacity}|${opts.tint ? 'tint' : ''}`;
  const have = materials.get(key);
  if (have) return have;
  const m = new pc.StandardMaterial();
  m.name = `ground-${type}`;
  m.diffuse = new pc.Color(1, 1, 1);
  m.diffuseVertexColor = true;
  m.useMetalness = true;
  m.metalness = 0;
  m.gloss = 0.14;
  m.cull = pc.CULLFACE_NONE;
  // white 1×1 maps, only so the shader gets uv0 (the world UV) and uv1 (layer, tint)
  m.aoMap = whiteTex(device);
  m.aoMapUv = 0;
  m.glossMap = whiteTex(device);
  m.glossMapUv = 1;
  if (opacity < 1) {
    m.opacity = opacity;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
    m.emissive = new pc.Color(0.1, 0.09, 0.06);
  }
  const chunks = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
  chunks.set('diffusePS', SURFACE_DIFFUSE_PS.replace('GS_ALBEDO', opts.tint ? TINT_ALBEDO : PLAIN_ALBEDO));
  chunks.set('normalMapPS', SURFACE_NORMAL_PS);
  if (opts.tint) {
    m.name += '-tint';
    m.setAttribute('vertex_gsTint', SURFACE_TINT_SEMANTIC);
    chunks.set('litUserDeclarationVS', TINT_DECL_VS);
    chunks.set('litUserMainEndVS', TINT_MAIN_END_VS);
    chunks.set('litUserDeclarationPS', TINT_DECL_PS);
  }
  m.setParameter('gs_edge', [EDGE_BAND, EDGE_WOBBLE, 0, 0]);
  m.update();
  materials.set(key, m);
  arrayOf(type).attach(device, m);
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
