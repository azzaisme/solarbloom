import type * as pc from 'playcanvas';
import { groundStyle, isGroundStyle, type GroundStyle } from '../data/ground';
import type { TileData } from '../core/types';
import { cellLayers, isSurfaceFlat, pushSurfaceFan, styleColour, SURFACE_NONE, SURFACE_OPEN, surfaceGeo, surfaceLayer, surfaceMaterial, surfaceMesh, tileUv, type Fan, type SurfaceCells, type SurfaceGeo } from './GroundSurface';

/**
 * #919: the painted grass of a laid grass style, over the lawn it is laid on, drawn through #916's ground surface
 * renderer (GroundSurface: the grass texture array, a look per square by `variantAt`, blended ±10 cm across square
 * edges, normal maps for the styles with relief).
 *
 * Laid grass stays lawn (gameplay and look): dead until pulsed, the pulse's transition, its bloom stage, the gentle
 * drift across the park, wilting, plants growing in it. So the lawn path draws it as any lawn (turf top, fringe,
 * tufts), and once it is green this lays the style's klad painting over the turf top, multiplied per vertex by the
 * turf's own colour there over the painting's average (mean.json, measured from the looks by
 * assets/tools/klad_grass_mean.py): the lawn gives the tone, the light and the season, the painting the blades,
 * clover, moss and flowers, and a patch of laid grass sits in the lawn round it at the same tone.
 */

const MEANS = import.meta.glob('../../assets/raw/textures/ground/*/mean.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const meanOf = new Map<string, [number, number, number]>();
/** a style's painted looks' average colour (linear rgb); unknown: white (the painting as painted). Read once a style. */
export function grassMean(id: string): [number, number, number] {
  let m = meanOf.get(id);
  if (!m) {
    m = [1, 1, 1];
    for (const [p, raw] of Object.entries(MEANS)) if (p.endsWith(`/${id}/mean.json`)) m = JSON.parse(raw) as [number, number, number];
    meanOf.set(id, m);
  }
  return m;
}

/**
 * Whether a tile drawn in this part of a transition (ChunkHost.role) wears its painting: never the look a transition
 * takes away (two paintings would fight); while its ground is restored it waits for the end (it would cover the
 * wave); a bloom only deepens the lawn's colour, so the painting stays on through it.
 */
export function grassPaintsNow(role: 'to' | 'from' | undefined, tr: TileData['tr']): boolean {
  return role !== 'from' && (role !== 'to' || tr?.k === 'bloom');
}

/**
 * What a square of grass is tinted against: its painting's average, or, where the style draws flat in its map colour
 * (the grass array full, GroundSurface), that colour (linear rgb), so either way the square shows the turf's tone.
 */
export function grassTintBase(s: GroundStyle, own: number): [number, number, number] {
  if (!isSurfaceFlat(own)) return grassMean(s.id);
  const n = parseInt(styleColour(s).slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(1e-3, Math.pow(v / 255, 2.2))) as [number, number, number];
}

/** The painted grass sits this far over the turf top (which is 2 mm over the slab). */
export const GRASS_TOP_LIFT = 0.004;

/** The grass style laid on a tile, when it is green and has its paintings; undefined otherwise. */
export function laidGrassStyle(t: TileData | undefined): GroundStyle | undefined {
  if (!t || t.laid !== 'grass' || t.ground !== 'restored' || t.blocked || t.occupantId) return undefined;
  if (!isGroundStyle(t.laidStyle)) return undefined;
  const s = groundStyle(t.laidStyle);
  return s.type === 'grass' && s.textures.length > 0 ? s : undefined;
}

/**
 * A chunk's painted grass: the surface geo (all grass styles share the grass array) and its tint per vertex: rgb, then
 * the square's side mask (`SURFACE_OPEN`) where its painting fades out into the turf.
 */
export interface GrassTopGeo {
  geo: SurfaceGeo;
  tint: number[];
  /** the grass array's layers it draws (the chunk holds them while it shows them, GroundSurface.holdSurfaceLayers) */
  layers: Set<number>;
}
export const emptyGrassTopGeo = (): GrassTopGeo => ({ geo: surfaceGeo(), tint: [], layers: new Set() });

/** What the surface renderer asks about the squares round one: which carry painted grass, and at what height. */
export function grassCells(peek: (x: number, z: number) => TileData | undefined): SurfaceCells {
  return {
    style: (x, z) => laidGrassStyle(peek(x, z)),
    open: () => false,
    level: (x, z) => peek(x, z)?.level,
  };
}

/** Which sides and corners of a square of painted grass meet ground without the same painting at its height. */
export function grassOpen(cells: SurfaceCells, s: GroundStyle, x: number, z: number): number {
  const lv = cells.level(x, z);
  const same = (dx: number, dz: number) => cells.style(x + dx, z + dz)?.id === s.id && cells.level(x + dx, z + dz) === lv;
  const O = SURFACE_OPEN;
  let m = 0;
  if (!same(1, 0)) m |= O.px;
  if (!same(-1, 0)) m |= O.nx;
  if (!same(0, 1)) m |= O.pz;
  if (!same(0, -1)) m |= O.nz;
  // a corner only where both sides go on (else a side already fades it)
  if (same(1, 0) && same(0, 1) && !same(1, 1)) m |= O.pxpz;
  if (same(1, 0) && same(0, -1) && !same(1, -1)) m |= O.pxnz;
  if (same(-1, 0) && same(0, 1) && !same(-1, 1)) m |= O.nxpz;
  if (same(-1, 0) && same(0, -1) && !same(-1, -1)) m |= O.nxnz;
  return m;
}

/**
 * Adds a tile's painted grass at height y: a fan from the square's middle round its corners, each point tinted by
 * the turf's colour there (`turfAt`, linear) over the style's average, so the lawn's own tone shows. Where the next
 * square isn't the same painting (plain lawn, or another grass style), it fades into that turf across ±10 cm.
 * (Two styles never blend their looks into each other: GroundSurface blends a square only into its own style's
 * looks, so each look is tinted by its own style's average.)
 */
export function addGrassTop(g: GrassTopGeo, s: GroundStyle, t: TileData, y: number, cells: SurfaceCells, turfAt: (x: number, z: number) => readonly number[]) {
  const fan: Fan = {
    o: [t.x + 0.5, t.z + 0.5],
    rim: [
      [t.x, t.z],
      [t.x, t.z + 1],
      [t.x + 1, t.z + 1],
      [t.x + 1, t.z],
      [t.x, t.z],
    ],
  };
  const before = g.geo.pos.length / 3;
  const layers = cellLayers(cells, s, t.x, t.z, surfaceLayer);
  for (const l of [layers.own, ...layers.nb, ...layers.dg]) if (l !== SURFACE_NONE) g.layers.add(l);
  pushSurfaceFan(g.geo, s, fan, y, 255, layers, tileUv(s));
  const mean = grassTintBase(s, layers.own);
  const open = grassOpen(cells, s, t.x, t.z);
  for (let i = before; i < g.geo.pos.length / 3; i++) {
    const c = turfAt(g.geo.pos[i * 3], g.geo.pos[i * 3 + 2]);
    g.tint.push(c[0] / mean[0], c[1] / mean[1], c[2] / mean[2], open);
  }
}

/** The chunk's painted grass as a mesh, with its material (undefined: none in this chunk). */
export function grassTopMesh(device: pc.GraphicsDevice, g: GrassTopGeo): { mesh: pc.Mesh; material: pc.StandardMaterial } | undefined {
  if (!g.geo.idx.length) return undefined;
  return { mesh: surfaceMesh(device, g.geo, g.tint), material: surfaceMaterial(device, 'grass', 1, { tint: true }) };
}
