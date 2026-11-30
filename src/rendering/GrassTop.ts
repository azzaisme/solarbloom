import type * as pc from 'playcanvas';
import { groundStyle, isGroundStyle, type GroundStyle } from '../data/ground';
import type { TileData } from '../core/types';
import { cellLayers, pushSurfaceFan, surfaceGeo, surfaceLayer, surfaceMaterial, surfaceMesh, tileUv, type Fan, type SurfaceCells, type SurfaceGeo } from './GroundSurface';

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
/** a style's painted looks' average colour (linear rgb); unknown: white (the painting as painted) */
export function grassMean(id: string): [number, number, number] {
  for (const [p, m] of Object.entries(MEANS)) if (p.endsWith(`/${id}/mean.json`)) return JSON.parse(m) as [number, number, number];
  return [1, 1, 1];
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

/** A chunk's painted grass: the surface geo (all grass styles share the grass array) and its rgb tint per vertex. */
export interface GrassTopGeo {
  geo: SurfaceGeo;
  tint: number[];
}
export const emptyGrassTopGeo = (): GrassTopGeo => ({ geo: surfaceGeo(), tint: [] });

/** What the surface renderer asks about the squares round one: which carry painted grass, and at what height. */
export function grassCells(peek: (x: number, z: number) => TileData | undefined): SurfaceCells {
  return {
    style: (x, z) => laidGrassStyle(peek(x, z)),
    open: () => false,
    level: (x, z) => peek(x, z)?.level,
  };
}

/**
 * Adds a tile's painted grass at height y: a fan from the square's middle round its corners, each point tinted by
 * the turf's colour there (`turfAt`, linear) over the style's average, so the lawn's own tone shows.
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
  pushSurfaceFan(g.geo, s, fan, y, 255, cellLayers(cells, s, t.x, t.z, surfaceLayer), tileUv(s));
  const mean = grassMean(s.id);
  for (let i = before; i < g.geo.pos.length / 3; i++) {
    const c = turfAt(g.geo.pos[i * 3], g.geo.pos[i * 3 + 2]);
    g.tint.push(c[0] / mean[0], c[1] / mean[1], c[2] / mean[2]);
  }
}

/** The chunk's painted grass as a mesh, with its material (undefined: none in this chunk). */
export function grassTopMesh(device: pc.GraphicsDevice, g: GrassTopGeo): { mesh: pc.Mesh; material: pc.StandardMaterial } | undefined {
  if (!g.geo.idx.length) return undefined;
  return { mesh: surfaceMesh(device, g.geo, g.tint), material: surfaceMaterial(device, 'grass', 1, { tint: true }) };
}
