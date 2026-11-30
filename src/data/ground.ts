import type { MaterialId } from '../core/types';
import { hashString, tileRandom } from '../core/Hash';
import type { TileFeature } from './city';

/**
 * Epic #914: the ground Bloombot can lay, as data. Four types, each with many styles; a style is one catalogue entry
 * (its name, its textures, how its edge meets the ground around it, its colour on the map, what laying it costs and
 * how it unlocks). Adding a style is painting its textures with klad and adding one entry here: the renderer, the
 * build menu, the save and the map all read this list, so nothing else changes.
 *
 * Within a style, each square picks one of the style's textures from its position (`variantAt`), so a run never
 * repeats and looks the same after a reload.
 */
export type GroundType = 'paving' | 'sand' | 'soil' | 'grass';

/** How a style unlocks: there from the start, or earned through play. */
export type GroundUnlock =
  | { start: true }
  /** restoring an area of this type (data/city AreaType: the market gives market slabs, the beach shell sand) */
  | { restore: string }
  /** the house reaching this level */
  | { house: number }
  /** a Keeper's gift (data/keepers id); with `step`, the gift for that step of the Keeper's story (#917 writes these
   * as the owner's `{ keeper: regionId, step }` with the step's name, e.g. 'request2', ahead of #915's follow-up
   * that wires them up) */
  | { keeper: string; step?: string }
  /** any other gift, by its id */
  | { gift: string };

export interface GroundStyle {
  /** stable id, saved with every laid square: never rename one that has shipped */
  id: string;
  type: GroundType;
  /** plain words for the build menu */
  name: string;
  /** build-menu group within the type, e.g. 'Brick' (styles without one sit under the type itself) */
  group?: string;
  /**
   * klad variant textures, `assets/raw/textures/ground/<id>/<n>.png`, one picked per square by `variantAt`. Empty
   * while a style's textures are still being painted: the renderer then draws the type's plain look.
   */
  textures: string[];
  /** metres per texture repeat (world space, so joints ignore squares) */
  scale: number;
  /** how the style's edge meets other ground: a soft blend, a kerb, or a clean cut */
  edge: 'soft' | 'kerb' | 'none';
  /**
   * normal maps for a style with relief, `assets/raw/textures/ground/<id>/normal.png` (look n uses
   * `normals[n % length]`), made from a klad-painted height map by assets/tools/klad_height_to_normal.py; unset: flat
   */
  normals?: string[];
  /** how strongly the relief shows, 0.3 (soft) to 0.5 (strong); unset: 0.35 */
  bump?: number;
  /** its colour on the map, `#rrggbb` */
  mapColour: string;
  /** 1 `item` per `per` squares laid, refunded on lifting (#925 sets these; unset: free) */
  cost?: { item: MaterialId; per: number };
  unlock: GroundUnlock;
}

/** The build menu's words for each type. */
export const GROUND_TYPE_NAME: Record<GroundType, string> = { paving: 'Paving', sand: 'Sand and gravel', soil: 'Farm soil', grass: 'Grass' };
export const GROUND_TYPES: readonly GroundType[] = ['paving', 'sand', 'soil', 'grass'];

/**
 * What a laid square of each type turns the tile's `feature` into. The renderer, the walker and the map keep reading
 * the feature, so moving and sprinting along paths stay as they were; the style only changes the look.
 */
export const GROUND_FEATURE: Record<GroundType, TileFeature> = { paving: 'paving', sand: 'sand', soil: 'clay', grass: 'lawn' };

/** The style each type starts with (old saves' footpaths and grass become these). */
export const DEFAULT_STYLE: Record<GroundType, string> = { paving: 'garden-slabs', sand: 'park-gravel', soil: 'farm-soil', grass: 'park-lawn' };

/** A style's `n` klad textures at their usual paths, for catalogue entries: `textures: groundTextures('cobbles', 4)`. */
export const groundTextures = (id: string, n: number): string[] => Array.from({ length: n }, (_, i) => `assets/raw/textures/ground/${id}/${i}.png`);
/** A style's normal map at its usual path, shared by all its looks: `normals: groundNormals('cobbles')`. */
export const groundNormals = (id: string): string[] => [`assets/raw/textures/ground/${id}/normal.png`];
/** The usual `bump`, and the range a style's may take. */
export const DEFAULT_BUMP = 0.35;
export const BUMP_RANGE = [0.3, 0.5] as const;
/** The normal map look `n` of a style uses (undefined: no relief). */
export const normalFor = (style: GroundStyle, n: number): string | undefined => (style.normals?.length ? style.normals[n % style.normals.length] : undefined);

/**
 * The catalogue. One basic style per type is there from the start; the rest come in with their tickets (#916, #917,
 * #918, #919, #921, #923), each naming its own textures, cost and unlock.
 */
export const GROUND_STYLES: GroundStyle[] = [
  { id: 'garden-slabs', type: 'paving', name: 'Garden slabs', textures: [], scale: 2, edge: 'soft', mapColour: '#c9b48f', unlock: { start: true } },
  { id: 'park-gravel', type: 'sand', name: 'Park gravel', textures: groundTextures('park-gravel', 5), scale: 2, edge: 'soft', mapColour: '#c8bca4', cost: { item: 'stone', per: 4 }, unlock: { start: true } },
  { id: 'farm-soil', type: 'soil', name: 'Farm soil', textures: [], scale: 2, edge: 'soft', mapColour: '#6b4a32', unlock: { start: true } },
  { id: 'park-lawn', type: 'grass', name: 'Lawn', textures: [], scale: 4, edge: 'soft', mapColour: '#7fa45a', unlock: { start: true } },
  // #917: sand and gravel, painted with klad (assets/tools/klad_sand_textures.py), five looks each so no two squares
  // side by side match. Owner, 30 Nov: soft sands cost Sand, gravels and pebbles Stone, bark chips Timber, all 1 per
  // 4 squares; they unlock by restoring places, by a house level and (conductor's split) by the request2 step of the
  // first seven Keepers' stories.
  { id: 'golden-sand', type: 'sand', name: 'Golden sand', textures: groundTextures('golden-sand', 5), scale: 2, edge: 'soft', mapColour: '#dcbd80', cost: { item: 'sand', per: 4 }, unlock: { house: 1 } },
  { id: 'shell-sand', type: 'sand', name: 'Shell sand', textures: groundTextures('shell-sand', 5), scale: 2, edge: 'soft', mapColour: '#e8d8b2', cost: { item: 'sand', per: 4 }, unlock: { restore: 'beach' } },
  { id: 'pea-gravel', type: 'sand', name: 'Pea gravel', textures: groundTextures('pea-gravel', 5), scale: 2, edge: 'soft', mapColour: '#bfae90', cost: { item: 'stone', per: 4 }, unlock: { keeper: 'mastRow', step: 'request2' } },
  { id: 'crushed-granite', type: 'sand', name: 'Crushed granite', textures: groundTextures('crushed-granite', 5), scale: 2, edge: 'soft', mapColour: '#9f9893', cost: { item: 'stone', per: 4 }, unlock: { keeper: 'clockPlaza', step: 'request2' } },
  { id: 'river-pebbles', type: 'sand', name: 'River pebbles', textures: groundTextures('river-pebbles', 5), scale: 2, edge: 'soft', mapColour: '#999892', cost: { item: 'stone', per: 4 }, unlock: { keeper: 'cistern', step: 'request2' } },
  { id: 'bark-chips', type: 'sand', name: 'Bark chips', textures: groundTextures('bark-chips', 5), scale: 2, edge: 'soft', mapColour: '#7a4f34', cost: { item: 'timber', per: 4 }, unlock: { keeper: 'elderGrove', step: 'request2' } },
  { id: 'shingle', type: 'sand', name: 'Shingle', textures: groundTextures('shingle', 5), scale: 2, edge: 'soft', mapColour: '#a3a4a2', cost: { item: 'stone', per: 4 }, unlock: { keeper: 'saltwind', step: 'request2' } },
  { id: 'decomposed-granite', type: 'sand', name: 'Decomposed granite', textures: groundTextures('decomposed-granite', 5), scale: 2, edge: 'soft', mapColour: '#c4955e', cost: { item: 'sand', per: 4 }, unlock: { keeper: 'oldMarket', step: 'request2' } },
  { id: 'red-scoria', type: 'sand', name: 'Red scoria', textures: groundTextures('red-scoria', 5), scale: 2, edge: 'soft', mapColour: '#9a4432', cost: { item: 'stone', per: 4 }, unlock: { keeper: 'terraces', step: 'request2' } },
  { id: 'white-quartz', type: 'sand', name: 'White quartz gravel', textures: groundTextures('white-quartz', 5), scale: 2, edge: 'soft', mapColour: '#e6e2da', cost: { item: 'stone', per: 4 }, unlock: { restore: 'downtown' } },
];

let byId = new Map<string, GroundStyle>();
let indexedLength = -1;
function index(): Map<string, GroundStyle> {
  // rebuilt if entries were added (tests add styles from data alone)
  if (indexedLength !== GROUND_STYLES.length) {
    byId = new Map(GROUND_STYLES.map((s) => [s.id, s]));
    indexedLength = GROUND_STYLES.length;
  }
  return byId;
}

/** Is this a style in the catalogue? */
export function isGroundStyle(id: string | undefined): id is string {
  return !!id && index().has(id);
}

/** A style by id. An unknown id (a save from a newer build, a style since removed) falls back to the paving default. */
export function groundStyle(id: string): GroundStyle {
  return index().get(id) ?? index().get(DEFAULT_STYLE.paving)!;
}

/** The styles of one type, in catalogue order. */
export function stylesOfType(type: GroundType): GroundStyle[] {
  return GROUND_STYLES.filter((s) => s.type === type);
}

/**
 * Which of the style's textures a square shows: a stable hash of its position, so it never changes after a reload.
 * Squares on one colour of a checkerboard take the hash as it comes; each square on the other colour then skips the
 * looks its four neighbours already show, so with five or more textures no two side-by-side squares match (with
 * fewer it picks the least used). 0 when the style has one texture or none.
 */
export function variantAt(style: GroundStyle, x: number, z: number): number {
  const n = style.textures.length;
  if (n <= 1) return 0;
  const h = hashString(style.id);
  const raw = (px: number, pz: number) => Math.floor(tileRandom(0x6a09e667, h, px, pz, 9) * n) % n;
  if (((x + z) & 1) === 0) return raw(x, z);
  const used = new Array<number>(n).fill(0);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) used[raw(x + dx, z + dz)]++;
  const start = raw(x, z);
  let best = start;
  for (let i = 0; i < n; i++) {
    const v = (start + i) % n;
    if (used[v] === 0) return v;
    if (used[v] < used[best]) best = v;
  }
  return best;
}
