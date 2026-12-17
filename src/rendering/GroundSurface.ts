import * as pc from 'playcanvas';
import { makeNoise } from './GroundTex';
import { SURFACE_LIFT } from './PavingSurface';
import { PALETTE } from './Palette';
import type { WarmupSample } from './ShaderWarmup';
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
  /** #923 'rings': the medallion at a patch's middle (a sheet `scale` metres across) and the rows in each look */
  rings?: { readonly centre: string; readonly centreNormal?: string; readonly rows: number };
  /** #923 'strip': the stripe's looks, swapped in down the middle of a wide path, and their normal map */
  strip?: { readonly textures: readonly string[]; readonly normal?: string };
  /** #923: a kerb painted with these looks, a band `width` metres wide along the outline (`colour` its sides) */
  kerb?: { readonly textures: readonly string[]; readonly normal?: string; readonly width: number; readonly colour: string };
}

/** What the renderer asks about the cells around the one it draws. */
export interface SurfaceCells {
  /** the surface laid (or restored) on a cell; undefined: none */
  style(x: number, z: number): SurfaceStyle | undefined;
  /** open ground a surface may round against and fill into (soft, unoccupied, not water or a building) */
  open(x: number, z: number): boolean;
  /** the cell's terrace level (curves only join cells at one height) */
  level(x: number, z: number): number | undefined;
  /**
   * #918: how far a cell's surface stands above its type's usual lift (a raised bed's soil, #920's bedHeight); unset
   * or 0: not raised
   */
  lift?(x: number, z: number): number;
  /**
   * #923: patches found so far (`surfacePatchInfo`), shared by every chunk; the owner clears it whenever laid ground
   * changes. Unset: each build finds its own.
   */
  patches?: SurfacePatchMemo;
}

/** A connected patch of one style at one height: its cells and its middle (world metres). */
export interface SurfacePatchInfo {
  cells: XZ[];
  centre: XZ;
}
/** Patches by `style|x,z` of each of their cells. */
export type SurfacePatchMemo = Map<string, SurfacePatchInfo>;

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
 * joints ignore squares), `uv1` (the array layer of the cell's variant, +128 on a fill; tint 0…1), `col` the array
 * layers of its four neighbours (+x, -x, +z, -z) and `dg` of its four diagonal ones (+x+z, -x+z, +x-z, -x-z), each
 * `SURFACE_NONE` where that cell isn't the same style at the same height. Edges and corners blend into them.
 */
export interface SurfaceGeo {
  pos: number[];
  uv: number[];
  uv1: number[];
  col: number[];
  dg: number[];
  idx: number[];
}
export const surfaceGeo = (): SurfaceGeo => ({ pos: [], uv: [], uv1: [], col: [], dg: [], idx: [] });

/** The texture-array layer a style's variant on a cell shows (`variantAt`, then the type's array). */
export type SurfaceLayerOf = (s: SurfaceStyle, x: number, z: number) => number;
/** No neighbour to blend into (not the same style at the same height). */
export const SURFACE_NONE = 255;
/** On a fill, its own layer is the x arm's look plus this (its z arm's look is in `nb`). */
export const SURFACE_FILL = 128;
/**
 * Layers of a cell, of its four neighbours (+x, -x, +z, -z) and of its four diagonal ones (+x+z, -x+z, +x-z, -x-z);
 * `SURFACE_NONE` for one that isn't the same style at the same height. A fill (`fill`): `own` is its x arm's look and
 * every `nb` its z arm's; it shades from one to the other across its corner.
 */
export type SurfaceLayers = { own: number; nb: [number, number, number, number]; dg: [number, number, number, number]; fill?: boolean; frame?: number };

/**
 * #923: which way a painted kerb's texture lies, for its relief: u along the outline at one of `KERB_TURNS` angles,
 * v square to it, to the left of u or (mirrored) to the right. Sent as a fraction on uv1.x (the layer rounds it off).
 */
export const KERB_TURNS = 512;
/** codes are spaced 1 / KERB_DIV apart on uv1.x: wide enough for its float precision (a layer up to 255), and all 2 · KERB_TURNS under 0.5 */
export const KERB_DIV = 2200;
/** The frame code (0 … 2 · KERB_TURNS - 1) of a kerb whose texture runs u along `u` and v along `v` (world x, z). */
export function kerbFrameCode(u: XZ, v: XZ): number {
  const turn = ((Math.round((Math.atan2(u[1], u[0]) / (Math.PI * 2)) * KERB_TURNS) % KERB_TURNS) + KERB_TURNS) % KERB_TURNS;
  const left = -u[1] * v[0] + u[0] * v[1] >= 0;
  return turn * 2 + (left ? 0 : 1);
}
/** The u and v directions (world x, z) of a frame code: the shader's reading of it (getAlbedo). */
export function kerbFrame(code: number): { u: XZ; v: XZ } {
  const a = (Math.floor(code / 2) * Math.PI * 2) / KERB_TURNS;
  const u: XZ = [Math.cos(a), Math.sin(a)];
  const f = code % 2 ? -1 : 1;
  return { u, v: [-u[1] * f, u[0] * f] };
}
/** A normal map's slope (x along u, y along v) turned onto the ground (world x, z), as the shader does (gsNormal). */
export const turnSlope = (nx: number, ny: number, f: { u: XZ; v: XZ }): XZ => [nx * f.u[0] + ny * f.v[0], nx * f.u[1] + ny * f.v[1]];
const NB: readonly XZ[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DG: readonly XZ[] = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/**
 * The layers a surface cell's top shows: its variant's, and each same-style neighbour's (edge and diagonal). A 'strip'
 * style's stripe and its field don't blend (#923): across that line each side stands as its own, so the brick line
 * stays clean.
 */
export function cellLayers(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, layerOf: SurfaceLayerOf): SurfaceLayers {
  const own = layerOf(s, x, z);
  const lv = c.level(x, z);
  const striped = s.layout === 'strip' && !!s.strip?.textures.length;
  const mine = striped && stripCell(c, s, x, z);
  const of = ([dx, dz]: XZ) =>
    c.style(x + dx, z + dz)?.id === s.id && c.level(x + dx, z + dz) === lv && (!striped || stripCell(c, s, x + dx, z + dz) === mine) ? layerOf(s, x + dx, z + dz) : SURFACE_NONE;
  return { own, nb: NB.map(of) as SurfaceLayers['nb'], dg: DG.map(of) as SurfaceLayers['dg'] };
}

/** Adds a fan to a surface geo, facing up. `k` 0…255 tint (the fog). */
export function pushSurfaceFan(g: SurfaceGeo, s: SurfaceStyle, f: Fan, y: number, k: number, l: SurfaceLayers, uv: SurfaceUv = tileUv(s)) {
  const i = g.pos.length / 3;
  for (const [x, z] of [f.o, ...f.rim]) {
    g.pos.push(x, y, z);
    g.uv.push(...uv(x, z));
    // a turned texture (`uv.turned`, #918) carries its tint negative: the shader reads the tint's size, and the sign
    // to swap the normal map's x and y; a kerb's frame (#923) rides on the layer's fraction
    g.uv1.push((l.fill ? l.own + SURFACE_FILL : l.own) + (l.frame === undefined ? 0 : (l.frame + 1) / KERB_DIV), uv.turned ? -k / 255 : k / 255);
    g.col.push(l.nb[0], l.nb[1], l.nb[2], l.nb[3]);
    g.dg.push(l.dg[0], l.dg[1], l.dg[2], l.dg[3]);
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

/**
 * A texture coordinate for a world point. `turned`: the texture lies turned a quarter (u along world z, v along x,
 * #918's soil rows laid along z), so the shader swaps its normal map's x and y.
 */
export type SurfaceUv = ((x: number, z: number) => [number, number]) & { turned?: boolean };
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

/**
 * #923 'rings': UVs measured from the patch's middle, in sheets (`scale` metres). The shader turns them into rings
 * per pixel (a straight UV can't follow a circle across a square): inside half a sheet the medallion (`rings.centre`),
 * outside it the look's rows laid round, each ring a whole number of sheets long so the joints meet all the way round.
 */
registerSurfaceLayout('rings', (ctx) => {
  const [cx, cz] = ctx.patch().centre;
  const S = ctx.style.scale;
  return (x, z) => [(x - cx) / S, (z - cz) / S];
});
/** #923 'strip': the field tiles as usual; `stripCell` picks the squares that show the stripe instead. */
registerSurfaceLayout('strip', (ctx) => tileUv(ctx.style));

/** Same style, same height, at a neighbouring cell. */
const sameAt = (c: SurfaceCells, s: SurfaceStyle, lv: number | undefined, x: number, z: number) => c.style(x, z)?.id === s.id && c.level(x, z) === lv;

/**
 * #923: does this cell of a 'strip' style carry the stripe? The path runs the way the patch is longer through the cell;
 * across it, the middle square (the lower of two) of a path three or more squares wide shows the stripe. Narrower
 * paths, and a cell as long as it is wide, stay plain.
 */
export function stripCell(c: SurfaceCells, s: SurfaceStyle, x: number, z: number): boolean {
  const lv = c.level(x, z);
  const reach = (dx: number, dz: number) => {
    let n = 0;
    while (n < 64 && sameAt(c, s, lv, x + dx * (n + 1), z + dz * (n + 1))) n++;
    return n;
  };
  const xm = reach(-1, 0);
  const xp = reach(1, 0);
  const zm = reach(0, -1);
  const zp = reach(0, 1);
  const wx = xm + xp + 1;
  const wz = zm + zp + 1;
  if (wx === wz) return false;
  // along x: the stripe is the middle row across z; along z, the middle column across x
  const [across, before] = wx > wz ? [wz, zm] : [wx, xm];
  return across >= 3 && before === Math.floor((across - 1) / 2);
}

/**
 * The layer a cell shows, as the chunk builds it: its look, or for a 'strip' style's middle squares, the stripe's
 * look there (#923). `base` is the plain look's layer (tests pass their own); `strip` the stripe's.
 */
export function surfaceLayerIn(c: SurfaceCells, base: SurfaceLayerOf = surfaceLayer, strip: SurfaceLayerOf = surfaceStripLayer): SurfaceLayerOf {
  return (s, x, z) => (s.layout === 'strip' && s.strip?.textures.length && stripCell(c, s, x, z) ? strip(s, x, z) : base(s, x, z));
}

/** #923: will a change to one cell of this style re-lay others across its patch (a ring's middle, a stripe)? */
export const patchWide = (s: SurfaceStyle | undefined): boolean => s?.layout === 'rings' || s?.layout === 'strip';

/**
 * The cells of a style's connected patch (at one height) from a cell: all of them, however big, so every chunk the
 * patch crosses finds the same patch and the same middle.
 */
export function surfacePatch(c: SurfaceCells, s: SurfaceStyle, x: number, z: number): XZ[] {
  const lv = c.level(x, z);
  // cells as one number each (the world is well inside ±2^20 squares)
  const key = (px: number, pz: number) => (px + 0x100000) * 0x200000 + (pz + 0x100000);
  const seen = new Set<number>([key(x, z)]);
  const out: XZ[] = [];
  const todo: XZ[] = [[x, z]];
  while (todo.length) {
    const [px, pz] = todo.pop()!;
    out.push([px, pz]);
    for (const [dx, dz] of NB) {
      const k = key(px + dx, pz + dz);
      if (seen.has(k) || c.style(px + dx, pz + dz)?.id !== s.id || c.level(px + dx, pz + dz) !== lv) continue;
      seen.add(k);
      todo.push([px + dx, pz + dz]);
    }
  }
  return out;
}

/**
 * A cell's patch and its middle, found once: through the cells' shared memo (`SurfaceCells.patches`), else `memo`,
 * else afresh. Every cell of the patch is filed under it, so the rest of the patch finds it without a search.
 */
export function surfacePatchInfo(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, memo?: SurfacePatchMemo): SurfacePatchInfo {
  const m = c.patches ?? memo;
  const have = m?.get(`${s.id}|${x},${z}`);
  if (have) return have;
  const cells = surfacePatch(c, s, x, z);
  let sx = 0;
  let sz = 0;
  for (const [px, pz] of cells) {
    sx += px + 0.5;
    sz += pz + 0.5;
  }
  const found = { cells, centre: [sx / cells.length, sz / cells.length] as XZ };
  if (m) for (const [px, pz] of cells) m.set(`${s.id}|${px},${pz}`, found);
  return found;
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
export function layoutUv(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, memo?: SurfacePatchMemo): SurfaceUv {
  const layout = s.layout && s.layout !== 'tile' ? LAYOUTS.get(s.layout) : undefined;
  if (!layout) return tileUv(s);
  return layout({
    style: s,
    x,
    z,
    cells: c,
    patch: () => surfacePatchInfo(c, s, x, z, memo),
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
/** The vertex stream of the four diagonal neighbours' layers (`SurfaceGeo.dg`). */
export const SURFACE_DIAG_SEMANTIC = pc.SEMANTIC_ATTR10;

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
  m.setVertexStream(SURFACE_DIAG_SEMANTIC, g.dg, 4);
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
  private patches: SurfacePatchMemo = new Map();
  private edge = { pos: [] as number[], col: [] as number[], idx: [] as number[] };
  /** cells added (tests and the perf notes read it) */
  cells = 0;

  /** the array layers this build drew, by type (the chunk holds them while it shows: `holdSurfaceLayers`) */
  readonly held: SurfaceHeld = new Map();
  /** which array layer a cell shows: its look, or a stripe's (#923); each one held */
  private layerOf: SurfaceLayerOf;
  /** #923: the layer a painted kerb shows (held too) */
  private kerbOf: SurfaceLayerOf;

  constructor(
    private c: SurfaceCells,
    /** which array layer a cell's look is (the game's: its variant in the type's texture array; tests pass their own) */
    base: SurfaceLayerOf = surfaceLayer,
    /** #923: the layers a stripe and a painted kerb show (tests pass their own) */
    sheets: { kerb: SurfaceLayerOf; strip: SurfaceLayerOf } = { kerb: surfaceKerbLayer, strip: surfaceStripLayer },
  ) {
    const hold =
      (f: SurfaceLayerOf): SurfaceLayerOf =>
      (s, x, z) => {
        const l = f(s, x, z);
        let set = this.held.get(s.type);
        if (!set) this.held.set(s.type, (set = new Set()));
        set.add(l);
        return l;
      };
    this.layerOf = hold(surfaceLayerIn(c, base, sheets.strip));
    this.kerbOf = hold(sheets.kerb);
  }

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
    // #918: a raised bed's soil stands higher (its fills and outline go up with it)
    const up = this.c.lift?.(x, z) ?? 0;
    if (cs.top) {
      const s = cs.top.style;
      this.fan(s, cs.top.fan, base + SURFACE_LIFT[s.type] + up, k, cellLayers(this.c, s, x, z, this.layerOf), layoutUv(this.c, s, x, z, this.patches));
    }
    for (const f of cs.fills) {
      // a fill lies as the surface cell it reaches out of across its x side, and shades into its z arm's look
      const ox = f.fan.o[0] > x + 0.5 ? x + 1 : x - 1;
      const oz = f.fan.o[1] > z + 0.5 ? z + 1 : z - 1;
      this.fan(f.style, f.fan, base + SURFACE_LIFT[f.style.type] + (this.c.lift?.(ox, z) ?? 0) - 0.001, k, fillLayers(this.c, f.style, x, z, ox, oz, this.layerOf), layoutUv(this.c, f.style, ox, z, this.patches));
    }
    for (const e of cs.edges) this.edgeOf(e, base, k, solid, dress, dens, x, z, up);
    if (cs.top && dress && dens > 0) this.joints(cs.top.style, x, z, base + SURFACE_LIFT[cs.top.style.type] + up, dress, dens);
    return cs;
  }

  private fan(s: SurfaceStyle, f: Fan, y: number, k: number, l: SurfaceLayers, uv: SurfaceUv) {
    let g = this.tops.get(s.type);
    if (!g) this.tops.set(s.type, (g = surfaceGeo()));
    const before = g.idx.length;
    pushSurfaceFan(g, s, f, y, k, l, uv);
    this.tris.set(s.id, (this.tris.get(s.id) ?? 0) + (g.idx.length - before) / 3);
  }

  private edgeOf(e: EdgeSeg, base: number, k: number, solid: SurfaceSolidSink, dress: SurfaceDress | undefined, dens: number, cx: number, cz: number, up = 0) {
    const s = e.style;
    const top = base + SURFACE_LIFT[s.type] + up;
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
      // a band of kerb stones along the outline, standing a little proud (#923: a painted kerb is wider and textured)
      const w = s.kerb ? s.kerb.width : SURFACE_EDGE.kerb;
      const ky = top + SURFACE_EDGE.kerbLift;
      const kHex = s.kerb ? s.kerb.colour : scaleHex(styleColour(s), 1.08);
      const ia: [number, number, number] = [ax - e.na[0] * w, ky, az - e.na[1] * w];
      const ib: [number, number, number] = [bx - e.nb[0] * w, ky, bz - e.nb[1] * w];
      if (s.kerb) this.paintedKerb(s, [ax, az], [bx, bz], [ia[0], ia[2]], [ib[0], ib[2]], ky, k);
      else {
        solid.tri(kHex, [ax, ky, az], [bx, ky, bz], ib, [0, 1, 0]);
        solid.tri(kHex, [ax, ky, az], ib, ia, [0, 1, 0]);
      }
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
      // restored world paving (dens above 1, RESTORED_DRESS): its edges are planted, a flower among the grass
      if (dens > 1 && hash01(mx, mz, 9168) < 0.45) {
        const o2 = 0.06 + hash01(mx, mz, 9169) * 0.06;
        const along = (hash01(mx, mz, 9170) - 0.5) * len * 0.6;
        const dx = (bx - ax) / Math.max(len, 1e-6), dz = (bz - az) / Math.max(len, 1e-6);
        dress.flower(mx + nx * o2 + dx * along, base, mz + nz * o2 + dz * along, Math.floor(hash01(mx, mz, 9177) * 97));
      }
    } else if (h > 1 - 0.06 * p) {
      const o = 0.04 + hash01(mx, mz, 9165) * 0.04;
      dress.pebble(mx + nx * o, base, mz + nz * o, 0.05 + hash01(mx, mz, 9166) * 0.05, Math.floor(hash01(mx, mz, 9167) * 97));
    }
  }

  /**
   * #923: a painted kerb's top, a textured quad in the style's mesh: one look per stretch (its middle's variant), the
   * texture running along the outline (one sheet every `width` metres, in world terms so a straight run's joints carry
   * on from stretch to stretch) and across the band from the outline in.
   */
  private paintedKerb(s: SurfaceStyle, a: XZ, b: XZ, ia: XZ, ib: XZ, y: number, k: number) {
    const w = s.kerb!.width;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) return;
    const d: XZ = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // inward, square to the stretch
    const m: XZ = [-d[1], d[0]];
    const mid: XZ = [(ia[0] + ib[0]) / 2 - a[0], (ia[1] + ib[1]) / 2 - a[1]];
    const sgn = mid[0] * m[0] + mid[1] * m[1] < 0 ? -1 : 1;
    const own = this.kerbOf(s, Math.floor((a[0] + b[0]) / 2), Math.floor((a[1] + b[1]) / 2));
    const uv: SurfaceUv = (x, z) => [(x * d[0] + z * d[1]) / w, (sgn * ((x - a[0]) * m[0] + (z - a[1]) * m[1])) / w];
    const none: [number, number, number, number] = [SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE];
    // no neighbours: the band never blends into the gravel's looks
    // its relief turns with it (u along d, v inward)
    this.fan(s, { o: a, rim: [b, ib, ia] }, y, k, { own, nb: none, dg: none, frame: kerbFrameCode(d, [m[0] * sgn, m[1] * sgn]) }, uv);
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
      const k = hash01(px, pz, 9174);
      // restored world paving (dens above 1, RESTORED_DRESS): grass comes up in its joints too, short and sparse
      if (dens > 1 && k > 0.78) dress.tuft(px, y + 0.002, pz, 0.32 + hash01(px, pz, 9178) * 0.2, Math.floor(hash01(px, pz, 9179) * 97));
      else if (k < (dens > 1 ? 0.18 : 0.4)) dress.flower(px, y + 0.004, pz, Math.floor(hash01(px, pz, 9175) * 97));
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

/**
 * A fill in open cell (x, z), in the inner corner of its arms (ox, z) and (x, oz): it shows the x arm's look along
 * the x arm and the z arm's along the z arm, shading between them across the corner, so an L-bend has no tone break.
 * An arm of another style of the same type lends its own look.
 */
export function fillLayers(c: SurfaceCells, s: SurfaceStyle, x: number, z: number, ox: number, oz: number, layerOf: SurfaceLayerOf): SurfaceLayers {
  const arm = (ax: number, az: number) => {
    const a = c.style(ax, az);
    return layerOf(a && a.type === s.type ? a : s, ax, az);
  };
  const own = arm(ox, z);
  const zl = arm(x, oz);
  return { own, nb: [zl, zl, zl, zl], dg: [SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE], fill: true };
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
 * chunk draws one mesh per type however many styles it shows. Paving colour is 384², the rest 256² (an array's layers
 * share a size). Styles with relief (`normals`) also get a layer in the type's normal array (paving 256², the rest
 * 128², linear); a table per type maps each colour layer to its normal layer and strength (`bump`), so no vertex data
 * is added, and styles without relief fetch no normals.
 *
 * Memory: only the looks of styles actually on screen are held. A look takes a layer the first time a cell (or the
 * placement preview) asks for it; a built chunk holds the layers it drew (`holdSurfaceLayers`) and lets them go when
 * it is rebuilt or dropped. An array grows `ARRAY_STEP` layers at a time up to its cap (`SURFACE_ARRAY_CAP`; all caps
 * together stay within `SURFACE_MEMORY_BUDGET`), copying the layers it has on the GPU. When it is full, a new look
 * takes the layer of the look least lately used that nothing holds. A style takes layers for all its looks at once; if
 * they don't fit (every other layer held), the style draws flat in its map colour (a layer number from
 * `SURFACE_FLAT` up picks a colour from a small table, not the array), so a look is never shown as another style's.
 * Chunks drawn flat are rebuilt once a layer can be had (`surfaceRoomForFlat`). Each layer is uploaded on its own (texSubImage3D), a
 * flat map colour until its PNG is decoded, and its decoded pixels are let go once they are on the GPU.
 */
/**
 * #922: paving is painted at 512 px but held at 384² (downscaled as it is decoded). The follow camera never shows a
 * paving style at more than about 190 px a metre, even at its near zoom step beside the patch (ground-perf.mjs measures
 * it), and a 2 m sheet at 384² is 192 texels a metre: side by side, 512² and 384² shots of the same paving differ by
 * under 1.5% in sharpness (docs/review/922). At 384² a layer takes 0.75 MiB, not 1.33, so the paving array holds 48
 * looks in the memory 28 took. Every restored style on screen at once (the Old City overview) is 34 looks with its
 * stripes and kerbs, more than 28 could hold; at 48 they and a garden of the two heaviest other styles (13 looks) all
 * keep their own looks instead of drawing flat.
 */
const COLOUR_SIZE: Record<SurfaceType, number> = { paving: 384, sand: 256, soil: 256, grass: 256 };
const NORMAL_SIZE: Record<SurfaceType, number> = { paving: 256, sand: 128, soil: 128, grass: 128 };
/**
 * Most layers each array may hold. Paving: 48 looks, 12 to 16 styles of 3 or 4 looks on screen at once. Sand, soil
 * and grass: 20, 4 styles of 5 looks (each with its own normal map).
 */
export const SURFACE_ARRAY_CAP: { colour: Record<SurfaceType, number>; normal: Record<SurfaceType, number> } = {
  colour: { paving: 48, sand: 20, soil: 20, grass: 20 },
  normal: { paving: 16, sand: 20, soil: 20, grass: 20 },
};
/** What every ground texture array together may take on the GPU, at most (all at their caps: about 66.3 MiB). */
export const SURFACE_MEMORY_BUDGET = 68 * 1024 * 1024;
const ARRAY_STEP = 4;
/** The shader's colour → normal table size (no cap is above it). */
const ARRAY_MAX = 64;
/**
 * Layer numbers from here (16 of them) are not array layers but flat colours: a style's map colour, for a style
 * that found every layer of its type's array held.
 */
export const SURFACE_FLAT = ARRAY_MAX;
/** Flat colours at once per type (each a uniform vec3: kept small, the fragment shader has few uniforms to spare). */
const FLAT_SLOTS = 16;
/** A layer used this lately is never given to another look (a chunk being built may not have held it yet). */
const HOLD_MS = 10_000;
/** a normal map's "straight up" (0, 0, 1), as stored: rgb 128, 128, 255 */
const FLAT_NORMAL: Rgb = [128, 128, 255];

/** GPU bytes of an array of `layers` RGBA8 layers of `size`², with mips. */
const arrayBytes = (size: number, layers: number) => Math.ceil(size * size * 4 * layers * (4 / 3));
/** The most every ground array together can take, with each at its cap. */
export function surfaceMemoryWorstCase(): number {
  let n = 0;
  for (const t of Object.keys(COLOUR_SIZE) as SurfaceType[]) n += arrayBytes(COLOUR_SIZE[t], SURFACE_ARRAY_CAP.colour[t]) + arrayBytes(NORMAL_SIZE[t], SURFACE_ARRAY_CAP.normal[t]);
  return n;
}

/** Square edges: the blend into a neighbour's look is ±EDGE_BAND metres, its line wandering with the stones' brightness. */
const EDGE_BAND = 0.1;
const EDGE_WOBBLE = 0.35;
/** `bump` 0.35 (the usual) leaves the painted slopes as they are; 0.5 a little stronger, 0.3 a little softer. */
const BUMP_SCALE = 1 / 0.35;

let clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** Tests: the clock layers are aged by (ms). */
export function setSurfaceClock(f: () => number) {
  clock = f;
}

/** a colour as `#rrggbb` (from the palette or the catalogue) or as rgb bytes */
type Rgb = string | readonly [number, number, number];
/** A `#rrggbb` colour in linear rgb (what an sRGB texture sample gives). */
function linearRgb(c: string): [number, number, number] {
  const v = parseInt(c.slice(1, 7), 16);
  const lin = (u: number) => {
    const x = u / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return [lin((v >> 16) & 255), lin((v >> 8) & 255), lin(v & 255)];
}

/** A layer of one colour: a look's stand-in until its PNG is decoded (made when uploaded, not kept). */
function flat(c: Rgb, size: number): Uint8Array {
  const v = typeof c === 'string' ? parseInt(c.slice(1, 7), 16) : (c[0] << 16) | (c[1] << 8) | c[2];
  const a = new Uint8Array(size * size * 4);
  for (let i = 0; i < a.length; i += 4) {
    a[i] = (v >> 16) & 255;
    a[i + 1] = (v >> 8) & 255;
    a[i + 2] = v & 255;
    a[i + 3] = 255;
  }
  return a;
}

// Sandstone is pale in direct sun. Bring out its painted joints, iron
// staining and mineral flecks once at upload, before mipmaps filter the grain.
const mineral = makeNoise(277);
export function finishSandstone(px: Uint8Array, size: number) {
  let seed = 71237;
  for (let i = 0; i < px.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = (seed / 4294967296 - 0.5) * 22;
    const u = ((i / 4) % size) / size;
    const v = Math.floor(i / 4 / size) / size;
    // Break up the flat faces without moving the painted mortar lines.
    const wear = (mineral(u, v, 18) - 0.5) * 29 + (mineral(u + v, v - u, 57) - 0.5) * 19;
    const fleck = mineral(u, v, 177);
    const tone = (px[i + 1] - 212) * 1.02 + grain + wear + (fleck > 0.83 ? 25 : fleck < 0.13 ? -26 : -7);
    px[i] = Math.max(0, Math.min(255, px[i] + tone));
    px[i + 1] = Math.max(0, Math.min(255, px[i + 1] + tone - 12));
    px[i + 2] = Math.max(0, Math.min(255, px[i + 2] + tone - 15));
  }
}

/** Bevel the painted joints. Sample across repeat boundaries so light follows the same seam as the colour. */
export function sandstoneNormal(px: Uint8Array, size: number) {
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; ++i) {
    const green = px[i * 4 + 1];
    height[i] = Math.min(1, Math.max(0, (green - 155) / 53)) * 0.56 + green * 0.003;
  }
  for (let y = 0; y < size; ++y) {
    const row = y * size;
    const prev = ((y + size - 1) % size) * size;
    const next = ((y + 1) % size) * size;
    for (let x = 0; x < size; ++x) {
      const dx = height[row + (x + size - 1) % size] - height[row + (x + 1) % size];
      const dy = height[prev + x] - height[next + x];
      const scale = 127 / Math.sqrt(1 + dx * dx + dy * dy);
      const i = (row + x) * 4;
      px[i] = Math.round(128 + dx * scale);
      px[i + 1] = Math.round(128 + dy * scale);
      px[i + 2] = Math.round(128 + scale);
      px[i + 3] = 255;
    }
  }
}

/** A painted file's pixels at the array's size. */
function decodeLayer(url: string, size: number, key: string): Promise<Uint8Array> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size;
      const ctx = cv.getContext('2d', { willReadFrequently: true })!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, size, size);
      const pixels = new Uint8Array(ctx.getImageData(0, 0, size, size).data.buffer);
      if (key.startsWith('sandstone-normal:')) sandstoneNormal(pixels, size);
      else if (key.startsWith('garden-slabs#')) finishSandstone(pixels, size);
      res(pixels);
    };
    img.onerror = rej;
    img.src = url;
  });
}

/** One look in an array: its file, its stand-in colour, its pixels until uploaded, and who holds it. */
interface Slot {
  key: string;
  url?: string;
  hex: Rgb;
  px?: Uint8Array;
  decoding?: boolean;
  /** built chunks (and the preview) drawing it */
  holders: number;
  /** colour layers using it (normal arrays) */
  users: number;
  touched: number;
}

/** The WebGL 2 calls a per-layer upload needs (PlayCanvas's device and texture internals). */
interface GlDevice {
  gl: WebGL2RenderingContext;
  activeFramebuffer: unknown;
  setTexture(t: pc.Texture, unit: number): void;
  activeTexture(unit: number): void;
  bindTexture(t: pc.Texture): void;
  setUnpackFlipY(b: boolean): void;
  setUnpackPremultiplyAlpha(b: boolean): void;
  setUnpackAlignment(n: number): void;
}
const glOf = (device: pc.GraphicsDevice | undefined): GlDevice | undefined => {
  const d = device as unknown as Partial<GlDevice> | undefined;
  return d?.gl && typeof d.gl.texSubImage3D === 'function' && typeof d.setTexture === 'function' ? (d as GlDevice) : undefined;
};
const glTex = (t: pc.Texture) => (t as unknown as { impl: { _glTexture: WebGLTexture } }).impl._glTexture;

/** One texture array: looks by key, each decoded on first use (a flat stand-in until then), held while drawn. */
class TexArray {
  private slots: (Slot | undefined)[] = [];
  private byKey = new Map<string, number>();
  private tex?: pc.Texture;
  private dummy?: pc.Texture;
  private device?: pc.GraphicsDevice;
  private mats = new Set<pc.StandardMaterial>();
  private dirty = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** a look lost its layer to another (its users let go of what it pointed at) */
  onEvict?: (i: number) => void;

  constructor(
    private name: string,
    private size: number,
    private srgb: boolean,
    /** the shader's sampler */
    private param: string,
    /** what unused layers hold */
    private spare: Rgb,
    readonly cap: number,
  ) {}

  /** Looks holding a layer now. */
  get used() {
    return this.slots.filter(Boolean).length;
  }
  /** Layers on the GPU now. */
  get layers() {
    return this.tex ? this.tex.arrayLength : 0;
  }
  /** GPU bytes now. */
  get bytes() {
    return this.tex ? arrayBytes(this.size, this.tex.arrayLength) : 0;
  }
  slot(i: number): Slot | undefined {
    return this.slots[i];
  }
  /** The layer `key` already has (touched), if any; takes none. */
  peek(key: string): number | undefined {
    const i = this.byKey.get(key);
    if (i !== undefined) this.slots[i]!.touched = clock();
    return i;
  }
  /** How many new looks could get a layer now (free, never made yet, or held by nothing and not lately used). */
  available(): number {
    const now = clock();
    let n = this.cap - this.slots.length;
    for (const s of this.slots) if (!s || (s.holders === 0 && s.users === 0 && now - s.touched >= HOLD_MS)) n++;
    return n;
  }
  /** Whether a new look could get a layer now. */
  room(): boolean {
    return this.available() > 0;
  }

  /** The layer for `key` (a file at `url`, `hex` until it decodes): its own, a free one, or one nothing holds; -1 if none. */
  layer(key: string, url: string | undefined, hex: Rgb): number {
    const now = clock();
    const have = this.byKey.get(key);
    if (have !== undefined) {
      this.slots[have]!.touched = now;
      return have;
    }
    let i = this.slots.findIndex((s) => !s);
    if (i < 0 && this.slots.length < this.cap) i = this.slots.length;
    if (i < 0) {
      // full: the look least lately used that nothing holds
      let best = -1;
      for (let j = 0; j < this.slots.length; j++) {
        const s = this.slots[j]!;
        if (s.holders > 0 || s.users > 0 || now - s.touched < HOLD_MS) continue;
        if (best < 0 || s.touched < this.slots[best]!.touched) best = j;
      }
      if (best < 0) return -1;
      i = best;
      this.byKey.delete(this.slots[i]!.key);
      this.onEvict?.(i);
    }
    const slot: Slot = { key, url, hex, holders: 0, users: 0, touched: now };
    this.slots[i] = slot;
    this.byKey.set(key, i);
    this.load(i);
    return i;
  }

  /** Starts decoding a layer's file (once), and sends its stand-in now. */
  private load(i: number) {
    const slot = this.slots[i]!;
    this.dirty.add(i);
    if (slot.url && !slot.px && !slot.decoding && typeof document !== 'undefined') {
      slot.decoding = true;
      decodeLayer(slot.url, this.size, slot.key).then(
        (px) => {
          slot.decoding = false;
          if (this.slots[i] !== slot) return;
          slot.px = px;
          this.dirty.add(i);
          this.refresh();
        },
        () => {
          // the file didn't load: the stand-in stays
          slot.decoding = false;
          slot.url = undefined;
        },
      );
    }
    this.refresh();
  }

  /** A built chunk (or the preview) starts (+1) or stops (-1) drawing layer `i`. */
  hold(i: number, by: 1 | -1) {
    const s = this.slots[i];
    if (s) s.holders = Math.max(0, s.holders + by);
  }
  /** Colour layers (+1 / -1) using normal layer `i`. */
  use(i: number, by: 1 | -1) {
    const s = this.slots[i];
    if (s) s.users = Math.max(0, s.users + by);
  }

  /** A material that samples this array (it gets the texture now and whenever the array is replaced). */
  attach(device: pc.GraphicsDevice, m: pc.StandardMaterial) {
    if (!this.device) {
      this.device = device;
      // a lost context comes back with empty textures: send every layer again
      (device as unknown as { on?: (e: string, f: () => void) => void }).on?.('devicerestored', () => {
        this.tex = undefined;
        this.slots.forEach((s, i) => s && this.load(i));
      });
    }
    this.mats.add(m);
    this.refresh(true);
  }

  /** Uploads soon (files decode one by one; a short wait sends them together). */
  private refresh(now = false) {
    if (!this.device) return;
    if (now) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.flush();
      return;
    }
    if (this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.flush();
    }, 40);
  }

  private bind(t: pc.Texture) {
    for (const m of this.mats) m.setParameter(this.param, t);
  }

  private flush() {
    const device = this.device;
    if (!device) return;
    const need = this.slots.length;
    if (!need) {
      // nothing in use yet: a 1×1 stand-in, so an array is only made when a layer is wanted
      this.dummy ??= new pc.Texture(device, { name: `${this.name}-none`, width: 1, height: 1, arrayLength: 1, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, levels: [[flat(this.spare, 1)]] });
      this.bind(this.dummy);
      return;
    }
    const gl = glOf(device);
    if (!gl) return this.flushWhole(device, need);
    if (!this.tex || this.tex.arrayLength < need) this.grow(device, gl, Math.min(this.cap, Math.ceil(need / ARRAY_STEP) * ARRAY_STEP));
    if (!this.dirty.size) return;
    const g = gl.gl;
    gl.setTexture(this.tex!, 0);
    gl.activeTexture(0);
    gl.bindTexture(this.tex!);
    gl.setUnpackFlipY(false);
    gl.setUnpackPremultiplyAlpha(false);
    gl.setUnpackAlignment(1);
    for (const i of this.dirty) {
      const s = this.slots[i];
      if (!s) continue;
      g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, this.size, this.size, 1, g.RGBA, g.UNSIGNED_BYTE, s.px ?? flat(s.hex, this.size));
      // on the GPU now: the decoded copy goes (a layer sent again is decoded again)
      s.px = undefined;
    }
    this.dirty.clear();
    g.generateMipmap(g.TEXTURE_2D_ARRAY);
  }

  /** A bigger array: the layers already on the GPU are copied across, the rest sent as they come. */
  private grow(device: pc.GraphicsDevice, gl: GlDevice, layers: number) {
    const old = this.tex;
    const tex = new pc.Texture(device, {
      name: this.name,
      width: this.size,
      height: this.size,
      arrayLength: layers,
      format: this.srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
      mipmaps: true,
      anisotropy: 8,
      addressU: pc.ADDRESS_REPEAT,
      addressV: pc.ADDRESS_REPEAT,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
    });
    gl.setTexture(tex, 0); // makes its storage
    if (old) {
      const g = gl.gl;
      gl.activeTexture(0);
      gl.bindTexture(tex);
      const fb = g.createFramebuffer();
      g.bindFramebuffer(g.READ_FRAMEBUFFER, fb);
      for (let i = 0; i < old.arrayLength; i++) {
        if (!this.slots[i] || this.dirty.has(i)) continue;
        g.framebufferTextureLayer(g.READ_FRAMEBUFFER, g.COLOR_ATTACHMENT0, glTex(old), 0, i);
        g.copyTexSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, 0, 0, this.size, this.size);
      }
      g.bindFramebuffer(g.READ_FRAMEBUFFER, (gl.activeFramebuffer as WebGLFramebuffer | null) ?? null);
      g.deleteFramebuffer(fb);
      old.destroy();
    } else this.slots.forEach((s, i) => s && this.dirty.add(i));
    this.tex = tex;
    this.bind(tex);
  }

  /** Without WebGL 2 (never in the game): the whole array from CPU copies, kept. */
  private flushWhole(device: pc.GraphicsDevice, need: number) {
    const cap = Math.min(this.cap, Math.ceil(need / ARRAY_STEP) * ARRAY_STEP);
    const levels = Array.from({ length: cap }, (_, i) => {
      const s = this.slots[i];
      return s ? (s.px ?? flat(s.hex, this.size)) : flat(this.spare, this.size);
    });
    if (!this.tex || this.tex.arrayLength !== cap) {
      this.tex?.destroy();
      this.tex = new pc.Texture(device, { name: this.name, width: this.size, height: this.size, arrayLength: cap, format: this.srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, levels: [levels] });
    } else {
      (this.tex as unknown as { _levels: Uint8Array[][] })._levels = [levels];
      this.tex.upload();
    }
    this.dirty.clear();
    this.bind(this.tex);
  }
}

/** The URL of the normal map a style's look `variant` uses (`normals[variant % n]`), if the style has relief. */
export function styleNormalUrl(s: SurfaceStyle, variant: number): string | undefined {
  const list = s.normals ?? [];
  if (!list.length) return undefined;
  return FILE_BY_TAIL.get(tail(list[variant % list.length]));
}

/**
 * A type's arrays, and two tables by colour layer: its normal layer (+ bump as the fraction; -1: none), and for a
 * 'rings' look (#923) its medallion's layer (+ rows / 128 as the fraction; -1: not rings).
 */
class SurfaceArrays {
  readonly colour: TexArray;
  readonly normal: TexArray;
  readonly table = new Float32Array(ARRAY_MAX).fill(-1);
  readonly rings = new Float32Array(ARRAY_MAX).fill(-1);
  /** flat colours (linear rgb) for styles that found the array full, by style id */
  readonly flat = new Float32Array(FLAT_SLOTS * 3);
  private flatOf = new Map<string, { i: number; touched: number }>();
  /** styles drawn flat that would take a layer when one frees */
  readonly waiting = new Set<string>();
  private mats = new Set<pc.StandardMaterial>();

  constructor(readonly type: SurfaceType) {
    this.colour = new TexArray(`ground-${type}`, COLOUR_SIZE[type], true, 'gs_array', PALETTE.laid.fallback[type], SURFACE_ARRAY_CAP.colour[type]);
    this.normal = new TexArray(`ground-${type}-normal`, NORMAL_SIZE[type], false, 'gs_nrm', FLAT_NORMAL, SURFACE_ARRAY_CAP.normal[type]);
    // a colour layer given to another look lets go of its normal layer (and a ring look of its medallion, #923)
    this.colour.onEvict = (i) => {
      if (this.table[i] >= 0) this.normal.use(Math.floor(this.table[i]), -1);
      if (this.rings[i] >= 0) this.colour.use(Math.floor(this.rings[i]), -1);
      this.table[i] = -1;
      this.rings[i] = -1;
      this.sendTable();
    };
  }

  private sendTable() {
    for (const m of this.mats) {
      m.setParameter('gs_nmap[0]', this.table);
      m.setParameter('gs_ring[0]', this.rings);
    }
  }

  /**
   * The flat-colour layer number of a style (its map colour); a full table gives the least lately used slot. `part`
   * names a flat of its own in another colour (#923: a painted kerb, flat in its brick colour).
   */
  flatLayer(s: SurfaceStyle, part?: { key: string; colour: string }): number {
    const now = clock();
    this.waiting.add(s.id);
    const id = part ? `${s.id}#${part.key}` : s.id;
    const have = this.flatOf.get(id);
    if (have) {
      have.touched = now;
      return SURFACE_FLAT + have.i;
    }
    let i = this.flatOf.size;
    if (i >= FLAT_SLOTS) {
      let old: string | undefined;
      for (const [k, f] of this.flatOf) if (!old || f.touched < this.flatOf.get(old)!.touched) old = k;
      i = this.flatOf.get(old!)!.i;
      this.flatOf.delete(old!);
    }
    this.flatOf.set(id, { i, touched: now });
    const [r, g, b] = linearRgb(part?.colour ?? styleColour(s));
    this.flat.set([r, g, b], i * 3);
    for (const m of this.mats) m.setParameter('gs_flat[0]', this.flat);
    return SURFACE_FLAT + i;
  }

  /**
   * The colour layer of a style's look `variant` of `looks` (with its normal layer, for a style with relief). A style
   * takes layers for all its looks at once or none: if the array can't fit the ones it lacks, every square of it draws
   * flat in its map colour (never one look on every square, never another style's look). A patch style's extra
   * sheets (#923: a medallion, the stripe's or kerb's looks) count with its looks: all of them or the whole style flat.
   */
  layer(s: SurfaceStyle, variant: number, looks: number): number {
    const urls = styleTextureUrls(s);
    const key = (v: number) => `${s.id}#${v}`;
    const extra = surfaceSheets(s);
    let lacking = 0;
    // touch the looks and sheets it has (so none of them is taken for the rest), count the ones it lacks
    for (let v = 0; v < looks; v++) if (this.colour.peek(key(v)) === undefined) lacking++;
    for (const e of extra) if (this.colour.peek(`${s.id}#${e.key}`) === undefined) lacking++;
    if (lacking > this.colour.available()) return this.flatLayer(s);
    for (const e of extra) if (this.sheet(s, e.key, e.file, e.normal) < 0) return this.flatLayer(s);
    for (let v = 0; v < looks; v++) if (v !== variant) this.colour.layer(key(v), urls[v], styleColour(s));
    const i = this.colour.layer(key(variant), urls[variant], styleColour(s));
    if (i < 0) return this.flatLayer(s);
    this.waiting.delete(s.id);
    const sandstone = s.id === 'garden-slabs';
    this.relief(s, i, sandstone ? urls[variant] : styleNormalUrl(s, variant), sandstone);
    if (s.rings && this.rings[i] < 0) {
      // #923: a ring look points the shader at its medallion (and says its rows), and keeps the medallion's layer
      const c = this.colour.peek(`${s.id}#centre`);
      if (c !== undefined && c !== i) {
        this.colour.use(c, 1);
        this.rings[i] = c + ringRows(s.rings.rows) / 128;
        this.sendTable();
      }
    }
    return i;
  }

  /**
   * #923: the colour layer of one of a style's extra sheets (a medallion, a stripe or kerb look), with its relief; -1
   * if the array has no room. `layer` takes them with the style's looks, so a drawn style always has its sheets.
   */
  sheet(s: SurfaceStyle, key: string, file: string, normal?: string): number {
    const i = this.colour.layer(`${s.id}#${key}`, FILE_BY_TAIL.get(tail(file)), styleColour(s));
    if (i < 0) return -1;
    this.relief(s, i, normal ? FILE_BY_TAIL.get(tail(normal)) : undefined);
    return i;
  }

  /** Points a colour layer at its normal layer, the first time (a style with relief). */
  private relief(s: SurfaceStyle, i: number, nUrl: string | undefined, sandstone = false) {
    if (!nUrl || this.table[i] >= 0) return;
    const n = this.normal.layer(sandstone ? `sandstone-normal:${nUrl}` : nUrl, nUrl, FLAT_NORMAL);
    if (n < 0) return;
    this.normal.use(n, 1);
    this.table[i] = n + Math.min(0.99, Math.max(0.01, s.bump ?? DEFAULT_BUMP));
    this.sendTable();
  }

  attach(device: pc.GraphicsDevice, m: pc.StandardMaterial) {
    this.mats.add(m);
    m.setParameter('gs_nmap[0]', this.table);
    m.setParameter('gs_ring[0]', this.rings);
    m.setParameter('gs_flat[0]', this.flat);
    this.colour.attach(device, m);
    this.normal.attach(device, m);
  }
}

/** #923: a 'rings' style's rows, as the shader reads them (1 to 127). */
const ringRows = (rows: number) => Math.min(127, Math.max(1, Math.round(rows)));

/** #923: a style's extra sheets, beside its looks: a medallion, the stripe's looks, the painted kerb's looks. */
export function surfaceSheets(s: SurfaceStyle): { key: string; file: string; normal?: string }[] {
  const out: { key: string; file: string; normal?: string }[] = [];
  if (s.rings) out.push({ key: 'centre', file: s.rings.centre, normal: s.rings.centreNormal });
  s.strip?.textures.forEach((file, v) => out.push({ key: `strip${v}`, file, normal: s.strip!.normal }));
  s.kerb?.textures.forEach((file, v) => out.push({ key: `kerb${v}`, file, normal: s.kerb!.normal }));
  return out;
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
  return arrayOf(s.type).layer(s, variantAt(s as GroundStyle, x, z) % n, n);
}

/**
 * #923: the layer a 'strip' style's stripe shows on a cell (its look there, as the style's own looks are picked).
 * The stripe comes with the style's looks or not at all: a style drawn flat draws its stripe flat too.
 */
export function surfaceStripLayer(s: SurfaceStyle, x: number, z: number): number {
  const t = s.strip?.textures ?? [];
  const own = surfaceLayer(s, x, z);
  if (!t.length || isSurfaceFlat(own)) return own;
  const v = variantAt(s as GroundStyle, x, z) % t.length;
  const i = arrayOf(s.type).sheet(s, `strip${v}`, t[v], s.strip!.normal);
  return i < 0 ? own : i;
}

/**
 * #923: the layer a painted kerb shows along the stretch of outline beside a cell. A style drawn flat draws its kerb
 * flat in the kerb's own colour (never the gravel's look or colour).
 */
export function surfaceKerbLayer(s: SurfaceStyle, x: number, z: number): number {
  const t = s.kerb?.textures ?? [];
  const own = surfaceLayer(s, x, z);
  if (!t.length) return own;
  const a = arrayOf(s.type);
  const flat = () => a.flatLayer(s, { key: 'kerb', colour: s.kerb!.colour });
  if (isSurfaceFlat(own)) return flat();
  const v = variantAt(s as GroundStyle, x, z) % t.length;
  const i = a.sheet(s, `kerb${v}`, t[v], s.kerb!.normal);
  return i < 0 ? flat() : i;
}

/** Layers a mesh draws, by type (what a holder holds). */
export type SurfaceHeld = Map<SurfaceType, Set<number>>;
const HELD = new Map<string, SurfaceHeld>();

/**
 * `holder` (a built chunk, the preview) now draws `layers` (undefined: nothing; it was dropped). Layers nobody holds
 * may go to other looks once they haven't been asked for in a while.
 */
export function holdSurfaceLayers(holder: string, layers: SurfaceHeld | undefined) {
  const before = HELD.get(holder);
  for (const [t, set] of layers ?? []) for (const i of set) arrayOf(t).colour.hold(i, 1);
  for (const [t, set] of before ?? []) for (const i of set) arrayOf(t).colour.hold(i, -1);
  if (layers?.size) HELD.set(holder, layers);
  else HELD.delete(holder);
}

/** Whether a style drawn flat (or with one look) could now get its own layers: chunks drawn so should be rebuilt. */
export function surfaceRoomForFlat(type?: SurfaceType): boolean {
  for (const [t, a] of ARRAYS) if ((!type || t === type) && a.waiting.size && a.colour.room()) return true;
  return false;
}
/** Whether a layer number is a flat colour (no texture). */
export const isSurfaceFlat = (l: number) => l >= SURFACE_FLAT && l < SURFACE_FLAT + FLAT_SLOTS;

/** Layers in use per type, colour and normal, and the GPU bytes now (the perf notes read it). */
export function surfaceLayersUsed(): Record<string, { colour: number; normal: number; bytes: number }> {
  return Object.fromEntries([...ARRAYS].map(([t, a]) => [t, { colour: a.colour.used, normal: a.normal.used, bytes: a.colour.bytes + a.normal.bytes }]));
}

/** #922: styles drawn flat right now (no room in their type's array), by type: what the perf script reports. */
export function surfaceFlatStyles(): Record<string, string[]> {
  return Object.fromEntries([...ARRAYS].map(([t, a]) => [t, [...a.waiting]]));
}

/** Tests (#923): the medallion a colour layer's ring look points at (its layer), or -1. */
export function surfaceRingOf(type: SurfaceType, layer: number): number {
  const r = ARRAYS.get(type)?.rings[layer] ?? -1;
  return r < 0 ? -1 : Math.floor(r);
}

/** Tests: whether a look holds a layer now, and nothing held. */
export function surfaceLookLayer(s: SurfaceStyle, variant: number): number | undefined {
  const a = ARRAYS.get(s.type)?.colour;
  if (!a) return undefined;
  for (let i = 0; i < a.cap; i++) if (a.slot(i)?.key === `${s.id}#${variant}`) return i;
  return undefined;
}

/**
 * The look of a type's surface. Colour: the cell's look from the array. Within ±EDGE_BAND of a square edge it blends
 * into a same-style neighbour's look (so a change of look never cuts a stone along the square line; the blend's line
 * wanders with the stones' brightness), and near a corner it blends the four squares round that corner: first along x
 * in the cell's own row and in the row across the z edge, then between the two rows. Every square round a corner
 * works out the same four values the same way, so a 2×2 patch has no step at its middle corner. An edge neighbour
 * that isn't there (not the same style at the same height) stands in as the cell's own look (so an open side never
 * blends), a missing diagonal one as the mean of the two edge neighbours. Interior pixels fetch one look, edge pixels
 * two, corner pixels up to four. A fill (inner corner or diagonal waist) shades from its x arm's look to its z arm's
 * across the corner. The normal blends with the same weights and is fetched only for looks with relief (the tangent
 * frame is fixed: u along +X, v along +Z). Times the tint (uv1.y; and the vertex rgb on a tinted material).
 *
 * uv0: world UV; uv1: (layer, +128 on a fill; tint); vertex colour: the edge neighbours' layers (+x, -x, +z, -z);
 * vertex_gsDiag: the diagonal ones' (+x+z, -x+z, +x-z, -x-z); 255: none. The engine passes uv0 and uv1 to the shader
 * because of two white 1×1 maps (AO and gloss) that change nothing else.
 */
export const SURFACE_DIFFUSE_PS = /* glsl */ `
uniform highp sampler2DArray gs_array;
uniform vec3 gs_flat[FLAT_SLOTS];
uniform vec4 gs_edge; // band (m), wobble (m per unit of brightness)
uniform vec4 gs_ring[${ARRAY_MAX / 4}]; // #923: a 'rings' look's medallion layer + rows / 128; -1 for any other look (4 a vector)
const vec3 GS_LUM = vec3(0.3, 0.55, 0.15);
const float GS_TAU = 6.28318531;
vec2 gsUv;
// #923: which way the texture's u and v run on the ground (x, z): +X and +Z, or round and out in rings
vec2 gsU;
vec2 gsV;
vec2 gsGx;
vec2 gsGy;
// the four looks round the corner the pixel is nearest: own, x side, z side, diagonal (-1: not there)
vec4 gsL;
// 0 one look, 1 a blend (gsWx0 in the own row, gsWx1 in the z row, gsWz between the rows), 2 a fill (gsWz)
float gsMode;
float gsWx0;
float gsWx1;
float gsWz;
// #919: how much of a tinted surface's painting shows (1; toward 0 where it fades into the turf at an open edge)
float gsFade = 1.0;
vec3 gsTex(float l) {
	// a flat colour (a style that found the array full) or a look in the array
	if (l > FLAT_HALF) return gs_flat[int(l - FLAT_AT)];
	return textureGrad(gs_array, vec3(gsUv, l), gsGx, gsGy).rgb;
}
// the weight toward q, from p's side, d metres from the edge (antisymmetric: a half on the edge from either side)
float gsW(vec3 p, vec3 q, float d) {
	float wob = clamp(gs_edge.y * (dot(q, GS_LUM) - dot(p, GS_LUM)), -gs_edge.x, gs_edge.x);
	return smoothstep(-gs_edge.x, gs_edge.x, wob - d);
}
// the four values round a corner, the missing ones filled in
void gsFill(vec3 a, inout vec3 b, inout vec3 c, inout vec3 d) {
	bool hb = gsL.y >= 0.0;
	bool hc = gsL.z >= 0.0;
	bool hd = gsL.w >= 0.0;
	if (!hd) d = hb && hc ? (b + c) * 0.5 : hb ? b : hc ? c : a;
	if (!hb) b = a;
	if (!hc) c = a;
}
vec3 gsMix(vec3 a, vec3 b, vec3 c, vec3 d) {
	return mix(mix(a, b, gsWx0), mix(c, d, gsWx1), gsWz);
}
void getAlbedo() {
	gsUv = vUv0;
	gsGx = dFdx(gsUv);
	gsGy = dFdy(gsUv);
	float own = floor(vUv1.x + 0.5);
	vec4 nb = floor(vVertexColor * 255.0 + 0.5);
	vec2 f = fract(vPositionW.xz);
	float dx = min(f.x, 1.0 - f.x);
	float dz = min(f.y, 1.0 - f.y);
	gsMode = 0.0;
	gsWx0 = 0.0;
	gsWx1 = 0.0;
	gsWz = 0.0;
	gsU = vec2(1.0, 0.0);
	gsV = vec2(0.0, 1.0);
	// #923: a painted kerb's frame (a fraction on uv1.x): u along the outline, v in from it
	float kc = floor((vUv1.x - own) * KERB_DIV + 0.5) - 1.0;
	if (kc >= 0.0) {
		float ka = floor(kc * 0.5) * GS_TAU / KERB_TURNS;
		gsU = vec2(cos(ka), sin(ka));
		gsV = vec2(-gsU.y, gsU.x) * (mod(kc, 2.0) > 0.5 ? -1.0 : 1.0);
	}
	// only array layers have a ring entry (a flat colour, from FLAT_AT up, never does)
	float rl = own > FILL_HALF ? own - FILL_AT : own;
	int ri = int(min(rl, FLAT_AT - 1.0));
	float ring = rl < FLAT_AT ? gs_ring[ri / 4][ri % 4] : -1.0;
	if (ring >= 0.0) {
		// #923 rings: uv is from the patch's middle, in sheets. Inside half a sheet, the medallion alone; outside it,
		// each row of the look laid round a ring a whole number of sheets long (so its joints meet all the way round).
		// The mip level stays the plain uv's: a ring's sheet is about a sheet long, and its own uv jumps at the seam.
		float r = length(vUv0);
		if (r < 0.5) {
			gsUv = vUv0 + 0.5;
			gsL = vec4(floor(ring), -1.0, -1.0, -1.0);
			dAlbedo = gsTex(gsL.x) * abs(vUv1.y) GS_TINT;
			return;
		}
		float rows = floor(fract(ring) * 128.0 + 0.5);
		float mid = 0.5 + (floor((r - 0.5) * rows) + 0.5) / rows;
		float around = max(1.0, floor(GS_TAU * mid + 0.5));
		float th = atan(vUv0.y, vUv0.x);
		gsUv = vec2(th / GS_TAU * around, r - 0.5);
		gsU = vec2(-sin(th), cos(th));
		gsV = vec2(cos(th), sin(th));
	}
	if (own > FILL_HALF) {
		// a fill: the x arm's look along the x arm, the z arm's along the z arm
		gsL = vec4(own - FILL_AT, nb.z, -1.0, -1.0);
		vec3 ax = gsTex(gsL.x);
		gsMode = 2.0;
		gsWz = gsL.y == gsL.x ? 0.0 : smoothstep(0.0, 1.0, dx / max(dx + dz, 1e-4));
		dAlbedo = (gsWz > 0.0 ? mix(ax, gsTex(gsL.y), gsWz) : ax) * abs(vUv1.y) GS_TINT;
		return;
	}
	gsL = vec4(own, -1.0, -1.0, -1.0);
	vec3 a = gsTex(own);
	float band2 = gs_edge.x * 2.0;
	bool nearX = dx < band2;
	bool nearZ = dz < band2;
	if (!nearX && !nearZ) {
		dAlbedo = a * abs(vUv1.y) GS_TINT;
		return;
	}
	float sx = f.x > 0.5 ? 1.0 : 0.0;
	float sz = f.y > 0.5 ? 1.0 : 0.0;
	vec4 dg = floor(vGsDiag + 0.5);
	float lb = nearX ? mix(nb.y, nb.x, sx) : NONE_AT;
	float lc = nearZ ? mix(nb.w, nb.z, sz) : NONE_AT;
	float ld = nearX && nearZ ? mix(mix(dg.w, dg.z, sx), mix(dg.y, dg.x, sx), sz) : NONE_AT;
	gsL.y = lb > NONE_HALF ? -1.0 : lb;
	gsL.z = lc > NONE_HALF ? -1.0 : lc;
	gsL.w = ld > NONE_HALF ? -1.0 : ld;
	if (gsL.y < 0.0 && gsL.z < 0.0 && gsL.w < 0.0) {
		dAlbedo = a * abs(vUv1.y) GS_TINT;
		return;
	}
	vec3 b = gsL.y < 0.0 || gsL.y == own ? a : gsTex(gsL.y);
	vec3 c = gsL.z < 0.0 || gsL.z == own ? a : gsL.z == gsL.y ? b : gsTex(gsL.z);
	vec3 d = gsL.w < 0.0 || gsL.w == own ? a : gsL.w == gsL.y ? b : gsL.w == gsL.z ? c : gsTex(gsL.w);
	gsFill(a, b, c, d);
	gsMode = 1.0;
	gsWx0 = nearX ? gsW(a, b, dx) : 0.0;
	gsWx1 = nearX ? gsW(c, d, dx) : 0.0;
	gsWz = nearZ ? gsW(mix(a, b, gsWx0), mix(c, d, gsWx1), dz) : 0.0;
	dAlbedo = gsMix(a, b, c, d) * abs(vUv1.y) GS_TINT;
}
`
  .replaceAll('FLAT_SLOTS', String(FLAT_SLOTS))
  .replaceAll('KERB_DIV', KERB_DIV.toFixed(1))
  .replaceAll('KERB_TURNS', KERB_TURNS.toFixed(1))
  .replaceAll('FLAT_HALF', (SURFACE_FLAT - 0.5).toFixed(1))
  .replaceAll('FLAT_AT', SURFACE_FLAT.toFixed(1))
  .replaceAll('FILL_HALF', (SURFACE_FILL - 0.5).toFixed(1))
  .replaceAll('FILL_AT', SURFACE_FILL.toFixed(1))
  .replaceAll('NONE_HALF', (SURFACE_NONE - 0.5).toFixed(1))
  .replaceAll('NONE_AT', SURFACE_NONE.toFixed(1));

/** Every surface's own vertex data (the diagonal layers), and a tinted surface's rgb, passed to the fragment. */
const SURFACE_DECL_VS = /* glsl */ `
attribute vec4 vertex_gsDiag;
varying vec4 vGsDiag;
`;
const SURFACE_MAIN_END_VS = /* glsl */ `
	vGsDiag = vertex_gsDiag;
`;
const SURFACE_DECL_PS = /* glsl */ `
varying vec4 vGsDiag;
`;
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

/**
 * #919: a tinted surface (painted grass over the lawn) fades out into the turf where its painting ends: across ±band of
 * an open side or corner it goes to its own look's average (the top mip) times the tint, which is the turf's colour
 * there, and the line wanders with the blades' brightness, so a laid patch has no square edge round it.
 */
const TINT_FADE_PS = /* glsl */ `
void getAlbedo() {
	gsAlbedo();
	// (a style drawn flat, the array being full, is its own average)
	vec3 avg = (gsL.x > ${(SURFACE_FLAT - 0.5).toFixed(1)} ? gs_flat[int(gsL.x - ${SURFACE_FLAT.toFixed(1)})] : textureLod(gs_array, vec3(0.5, 0.5, gsL.x), 16.0).rgb) * abs(vUv1.y) * vGsTint.rgb; // abs: #918 turns a texture by its sign
	float open = gsOpenDist(floor(vGsTint.w + 0.5), fract(vPositionW.xz));
	float wob = clamp(gs_edge.y * (dot(dAlbedo, GS_LUM) - dot(avg, GS_LUM)), -gs_edge.x, gs_edge.x);
	gsFade = smoothstep(0.0, 2.0 * gs_edge.x, open + wob);
	dAlbedo = mix(avg, dAlbedo, gsFade);
}
`;

export const SURFACE_NORMAL_PS = /* glsl */ `
uniform highp sampler2DArray gs_nrm;
uniform float gs_nmap[${ARRAY_MAX}];
vec3 gsNormal(float layer) {
	if (layer < 0.0 || layer >= ${SURFACE_FLAT.toFixed(1)}) return vec3(0.0, 0.0, 1.0);
	float v = gs_nmap[int(layer)];
	if (v < 0.0) return vec3(0.0, 0.0, 1.0);
	vec3 n = textureGrad(gs_nrm, vec3(gsUv, floor(v)), gsGx, gsGy).xyz * 2.0 - 1.0;
	// #923: the slopes turned the way the texture lies (round a ring and out from its middle)
	vec2 xy = n.x * gsU + n.y * gsV;
	return vec3(xy * fract(v) * ${BUMP_SCALE.toFixed(4)}, n.z);
}
void getNormal() {
	vec3 n = gsNormal(gsL.x);
	if (gsMode > 1.5) {
		if (gsWz > 0.0) n = mix(n, gsNormal(gsL.y), gsWz);
	} else if (gsMode > 0.5) {
		vec3 b = gsL.y < 0.0 ? n : gsNormal(gsL.y);
		vec3 c = gsL.z < 0.0 ? n : gsNormal(gsL.z);
		vec3 d = gsL.w < 0.0 ? n : gsNormal(gsL.w);
		gsFill(n, b, c, d);
		n = gsMix(n, b, c, d);
	}
	// #918: a turned texture (negative tint) has u along world z: its slopes swap
	if (vUv1.y < 0.0) n.xy = n.yx;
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
  // #919: a tinted surface's albedo runs as gsAlbedo, then fades out at its open edges (TINT_FADE_PS)
  chunks.set('diffusePS', opts.tint ? SURFACE_DIFFUSE_PS.replaceAll('GS_TINT', '* vGsTint.rgb').replace('void getAlbedo() {', 'void gsAlbedo() {') + TINT_FADE_PS : SURFACE_DIFFUSE_PS.replaceAll('GS_TINT', ''));
  chunks.set('normalMapPS', SURFACE_NORMAL_PS);
  m.setAttribute('vertex_gsDiag', SURFACE_DIAG_SEMANTIC);
  if (opts.tint) {
    m.name += '-tint';
    m.setAttribute('vertex_gsTint', SURFACE_TINT_SEMANTIC);
  }
  chunks.set('litUserDeclarationVS', SURFACE_DECL_VS + (opts.tint ? TINT_DECL_VS : ''));
  chunks.set('litUserMainEndVS', SURFACE_MAIN_END_VS + (opts.tint ? TINT_MAIN_END_VS : ''));
  chunks.set('litUserDeclarationPS', SURFACE_DECL_PS + (opts.tint ? TINT_DECL_PS : ''));
  m.setParameter('gs_edge', [EDGE_BAND, EDGE_WOBBLE, 0, 0]);
  m.update();
  materials.set(key, m);
  arrayOf(type).attach(device, m);
  return m;
}

/**
 * #922: the ground's materials for the loading screen's shader warm-up (ShaderWarmup): every type's surface, the lawn's
 * tinted one, the see-through placement preview of each and the soft edges, each on a one-triangle sample with the
 * vertex streams the real meshes carry. Unwarmed, the first laid square or the first look at the build tool linked
 * them in play, a stall of most of a second.
 */
export function surfaceWarmupSamples(device: pc.GraphicsDevice): WarmupSample[] {
  const g = surfaceGeo();
  g.pos.push(0, 0, 0, 0.05, 0, 0, 0, 0, 0.05);
  g.uv.push(0, 0, 1, 0, 0, 1);
  g.uv1.push(0, 1, 0, 1, 0, 1);
  for (let i = 0; i < 3; i++) g.col.push(SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE), g.dg.push(SURFACE_NONE, SURFACE_NONE, SURFACE_NONE, SURFACE_NONE);
  g.idx.push(0, 1, 2);
  const plain = surfaceMesh(device, g);
  const tinted = surfaceMesh(device, g, [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0]);
  const types = Object.keys(SURFACE_LIFT) as SurfaceType[];
  return [
    { mesh: plain, material: surfaceEdgeMaterial(), own: true, reflect: true },
    ...types.flatMap((t) => [
      { mesh: plain, material: surfaceMaterial(device, t), reflect: true },
      { mesh: plain, material: surfaceMaterial(device, t, PREVIEW_OPACITY), reflect: true },
    ]),
    { mesh: tinted, material: surfaceMaterial(device, 'grass', 1, { tint: true }), own: true, reflect: true },
  ];
}

/** The placement preview's see-through surface (PathPreview). */
export const PREVIEW_OPACITY = 0.62;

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
