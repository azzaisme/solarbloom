import type { TileData } from '../core/types';
import type { SurfaceStyle } from './GroundSurface';

/**
 * #916: which surface a tile wears, for the ground surface renderer (GroundSurface).
 *
 *  - a laid footpath: its style (`tile.laidStyle`, #915), or sandstone slabs;
 *  - restored city paving (a plaza, a market, the park's walks): the area's restored style, which #921 sets through
 *    `setRestoredPaving`; sandstone slabs until then.
 *
 * Roads keep their own look; laid grass, sand and soil come through here once their tickets give them styles.
 */

/** The first ten paving styles (#916). Their textures are in assets/raw/textures/ground/<id>/. */
export const PAVING_SURFACES: SurfaceStyle[] = [
  { id: 'sandstone-slabs', type: 'paving', textures: tex('sandstone-slabs'), scale: 3, edge: 'soft', mapColour: '#e6d7bb' },
  { id: 'crazy-paving', type: 'paving', textures: tex('crazy-paving'), scale: 3, edge: 'soft', mapColour: '#dccaa9' },
  { id: 'herringbone-brick', type: 'paving', textures: tex('herringbone-brick'), scale: 2, edge: 'kerb', mapColour: '#bd7a5f' },
  { id: 'basketweave-brick', type: 'paving', textures: tex('basketweave-brick'), scale: 2, edge: 'kerb', mapColour: '#c2826a' },
  { id: 'cobbles', type: 'paving', textures: tex('cobbles'), scale: 2, edge: 'soft', mapColour: '#b3a48c' },
  { id: 'granite-setts', type: 'paving', textures: tex('granite-setts'), scale: 2, edge: 'kerb', mapColour: '#b1a99d' },
  { id: 'terracotta-tiles', type: 'paving', textures: tex('terracotta-tiles'), scale: 2, edge: 'kerb', mapColour: '#c97a55' },
  { id: 'slate', type: 'paving', textures: tex('slate'), scale: 3, edge: 'soft', mapColour: '#76736f' },
  { id: 'stepping-stones', type: 'paving', textures: tex('stepping-stones'), scale: 3, edge: 'soft', mapColour: '#d3c3a5' },
  { id: 'timber-decking', type: 'paving', textures: tex('timber-decking'), scale: 2, edge: 'none', mapColour: '#b48a5f' },
];

function tex(id: string): string[] {
  return [0, 1, 2].map((n) => `${id}/${n}.png`);
}

export const DEFAULT_PAVING = 'sandstone-slabs';
const BY_ID = new Map<string, SurfaceStyle>(PAVING_SURFACES.map((s) => [s.id, s]));

/** A surface style by id (undefined for one the renderer doesn't know). */
export function surfaceStyle(id: string | undefined): SurfaceStyle | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** Adds or replaces styles (the catalogue in data/ground.ts registers its own). */
export function registerSurfaces(list: readonly SurfaceStyle[]) {
  for (const s of list) BY_ID.set(s.id, s);
}

let restoredPaving: (t: TileData) => string | undefined = () => undefined;
/** #921: the style an area's paving takes once restored (by tile; undefined: sandstone slabs). */
export function setRestoredPaving(f: (t: TileData) => string | undefined) {
  restoredPaving = f;
}

/** The laid surface on a tile: a laid footpath's style. */
export function laidSurface(t: TileData): SurfaceStyle | undefined {
  if (t.laid !== 'footpath') return undefined;
  const id = (t as TileData & { laidStyle?: string }).laidStyle;
  return surfaceStyle(id) ?? BY_ID.get(DEFAULT_PAVING);
}

/** The surface restored city paving wears. */
export function restoredSurface(t: TileData): SurfaceStyle | undefined {
  return surfaceStyle(restoredPaving(t)) ?? BY_ID.get(DEFAULT_PAVING);
}
