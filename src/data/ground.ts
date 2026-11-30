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
  /**
   * restoring a place: an Old City region by id (data/oldcity RegionId: `oldMarket` gives market slabs), or any area
   * of a type (data/city AreaType: `beach` gives shell sand)
   */
  | { restore: string }
  /** the house reaching this level */
  | { house: number }
  /** a Keeper's gift (data/keepers id) */
  | { keeper: string }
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

/**
 * #925: what laying costs, by what a style is made of (owner, 30 Nov: 1 per 4 squares, cheap materials Bloombot can
 * always dig or make more of; Scrap stays for machines). Catalogue entries use these: `cost: LAY_COST.stone`. Grass
 * is free (no cost). Stone paving and gravel: Stone; brick and terracotta: Clay; decking, boardwalk, sleepers and
 * bark: Timber; glazed and mosaic tile: Glass; sand: Sand; farm soil: Compost.
 */
export const LAY_COST = {
  stone: { item: 'stone', per: 4 },
  clay: { item: 'clay', per: 4 },
  timber: { item: 'timber', per: 4 },
  glass: { item: 'glass', per: 4 },
  sand: { item: 'sand', per: 4 },
  compost: { item: 'compost', per: 4 },
} as const satisfies Record<string, { item: MaterialId; per: number }>;

/**
 * The catalogue. One basic style per type is there from the start; the rest come in with their tickets (#916, #917,
 * #918, #919, #921, #923), each naming its own textures, cost and unlock.
 */
export const GROUND_STYLES: GroundStyle[] = [
  { id: 'garden-slabs', type: 'paving', name: 'Garden slabs', textures: [], scale: 2, edge: 'soft', mapColour: '#c9b48f', cost: LAY_COST.stone, unlock: { start: true } },
  { id: 'park-gravel', type: 'sand', name: 'Park gravel', textures: [], scale: 2, edge: 'soft', mapColour: '#c8bca4', cost: LAY_COST.stone, unlock: { start: true } },
  { id: 'farm-soil', type: 'soil', name: 'Farm soil', textures: [], scale: 2, edge: 'soft', mapColour: '#6b4a32', cost: LAY_COST.compost, unlock: { start: true } },
  { id: 'park-lawn', type: 'grass', name: 'Lawn', textures: [], scale: 4, edge: 'soft', mapColour: '#7fa45a', unlock: { start: true } },
];

let byId = new Map<string, GroundStyle>();
let indexedLength = -1;
/** A style by id from the index, rebuilt when the list changed length or an id is missed (entries can be added at run time). */
function lookup(id: string): GroundStyle | undefined {
  let s = indexedLength === GROUND_STYLES.length ? byId.get(id) : undefined;
  if (!s || !GROUND_STYLES.includes(s)) {
    byId = new Map(GROUND_STYLES.map((q) => [q.id, q]));
    indexedLength = GROUND_STYLES.length;
    s = byId.get(id);
  }
  return s;
}

/** Is this a style in the catalogue? */
export function isGroundStyle(id: string | undefined): id is string {
  return !!id && !!lookup(id);
}

/** A style by id. An unknown id (a save from a newer build, a style since removed) falls back to the paving default. */
export function groundStyle(id: string): GroundStyle {
  return lookup(id) ?? lookup(DEFAULT_STYLE.paving)!;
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
