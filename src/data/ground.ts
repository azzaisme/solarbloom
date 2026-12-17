import type { KeeperStep, MaterialId } from '../core/types';
import { hashString, tileRandom } from '../core/Hash';
import type { TileFeature } from './city';
import { MORE_PAVING } from './groundPaving';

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

/** The steps of a Keeper's story a style can unlock at (KeeperStep after waking, then becoming a friend). */
export type KeeperUnlockStep = Exclude<KeeperStep, 'asleep'> | 'friend';
export const KEEPER_UNLOCK_STEPS: readonly KeeperUnlockStep[] = ['request1', 'request2', 'landmark', 'settled', 'friend'];

/** How a style unlocks: there from the start, or earned through play. */
export type GroundUnlock =
  | { start: true }
  /**
   * restoring a place, `restore: RegionId | AreaType`: an Old City region by id (data/oldcity RegionId: `oldMarket`
   * gives market slabs), or any area of a type (data/city AreaType: `beach` gives shell sand)
   */
  | { restore: string }
  /** the house reaching this level */
  | { house: number }
  /**
   * a Keeper reaching a step of its story, by its region (data/oldcity RegionId): `request1` woken, `request2` its first
   * wish met, `landmark` its patch green, `settled` its landmark woken, `friend` a friend (enough gifts it liked). Each
   * Keeper has these five rewards.
   */
  | { keeper: string; step: KeeperUnlockStep };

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
  /**
   * how the texture lies, a layout the surface renderer has registered (rendering/GroundSurface
   * `registerSurfaceLayout`); unset: 'tile', world UVs over `scale`. #918's row soils use SOIL_ROWS_LAYOUT.
   * #923: 'rings': round the middle of each patch, `rings` naming the medallion there (the looks are rows of the
   * rings). 'strip': `strip`'s looks swapped in down the middle of a path three or more squares wide.
   */
  layout?: string;
  /** #923 'rings': the medallion at a patch's middle (one sheet, `scale` metres across) and the rows in each look */
  rings?: { centre: string; centreNormal?: string; rows: number };
  /** #923 'strip': the stripe's looks (one picked per square, as `textures`) and its normal map */
  strip?: { textures: readonly string[]; normal?: string };
  /** #923: a kerb painted with these looks, a band `width` metres wide along the outline (`colour` its sides) */
  kerb?: { textures: readonly string[]; normal?: string; width: number; colour: string };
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
 * #925: what laying costs, by what a style is made of (owner, 30 Nov: 1 per 4 squares, cheap materials Bloombot can
 * always dig or make more of; Scrap stays for machines). Catalogue entries use these: `cost: LAY_COST.stone`. Grass
 * is free (no cost). Stone paving (slabs, setts, cobbles, flags, slate, stepping stones), gravels and pebbles: Stone;
 * brick and terracotta: Clay; decking, boardwalk, sleepers and bark chips: Timber; glazed and mosaic tile: Glass;
 * soft sands: Sand. Farm soil is free too (owner, 2 Dec: Compost stays a fertiliser). Each of these has a source
 * that never runs out (tests/ground-cost: every cost material and its never-ending source).
 */
export const LAY_COST = {
  stone: { item: 'stone', per: 4 },
  clay: { item: 'clay', per: 4 },
  timber: { item: 'timber', per: 4 },
  glass: { item: 'glass', per: 4 },
  sand: { item: 'sand', per: 4 },
} as const satisfies Record<string, { item: MaterialId; per: number }>;

/** #918: the layout of the soils with rows: they run the way the square was laid (LaidPaths.dirAt; rendering/SoilRows). */
export const SOIL_ROWS_LAYOUT = 'soil-rows';

/**
 * #925: how Bloombot always gets more of each laying material (owner, 2 Dec): Stone and Sand are dug at the dig spots,
 * Clay turns up while digging them (data/salvage DIG.clay), Glass is made from Sand at the workbench
 * (data/crafting MATERIAL_RECIPES), Timber is found (salvage piles that refill, an orchard's pruning).
 */
export const LAY_GET: Record<(typeof LAY_COST)[keyof typeof LAY_COST]['item'], 'Dig' | 'Make' | 'Find'> = { stone: 'Dig', sand: 'Dig', clay: 'Dig', glass: 'Make', timber: 'Find' };
/** How to get more of a laying material, as a verb ("Dig", "Make", "Find"); "Find" for anything else. */
export const layGet = (item: string): 'Dig' | 'Make' | 'Find' => (LAY_GET as Record<string, 'Dig' | 'Make' | 'Find'>)[item] ?? 'Find';

/**
 * #917: normal maps one per look, `assets/raw/textures/ground/<id>/<n>-normal.png`, for a style whose looks each put
 * their stones somewhere else (so each look's relief is its own): `normals: lookNormals('pea-gravel', 5)`.
 */
export const lookNormals = (id: string, n: number): string[] => Array.from({ length: n }, (_, i) => `assets/raw/textures/ground/${id}/${i}-normal.png`);

/**
 * The catalogue. One basic style per type is there from the start; the rest come in with their tickets (#916, #917,
 * #918, #919, #921, #923), each naming its own textures, cost and unlock.
 */
export const GROUND_STYLES: GroundStyle[] = [
  { id: 'garden-slabs', type: 'paving', name: 'Sandstone slabs', group: 'Stone', textures: groundTextures('garden-slabs', 3), scale: 3, edge: 'soft', mapColour: '#e6d7bb', cost: LAY_COST.stone, unlock: { start: true } },
  { id: 'park-gravel', type: 'sand', name: 'Park gravel', textures: groundTextures('park-gravel', 5), scale: 2, edge: 'soft', mapColour: '#aca08a', cost: LAY_COST.stone, unlock: { start: true } },
  ...soilStyles(),
  { id: 'park-lawn', type: 'grass', name: 'Lawn', textures: groundTextures('park-lawn', 5), scale: 4, edge: 'soft', mapColour: '#7fa45a', unlock: { start: true } },
  // #919: the grass styles. Grass costs nothing. Six open at Keeper steps (each of the last three regions' Keepers:
  // their first wish met, and their landmark woken), the rest by restoring a place or the house growing.
  { id: 'long-lawn', type: 'grass', name: 'Long grass', textures: groundTextures('long-lawn', 5), scale: 4, edge: 'soft', mapColour: '#6f9a4e', unlock: { restore: 'grove' } },
  { id: 'daisy-lawn', type: 'grass', name: 'Daisy lawn', textures: groundTextures('daisy-lawn', 5), scale: 4, edge: 'soft', mapColour: '#8aad66', unlock: { house: 2 } },
  { id: 'woodland-grass', type: 'grass', name: 'Woodland grass', textures: groundTextures('woodland-grass', 5), scale: 4, edge: 'soft', mapColour: '#5e8550', unlock: { restore: 'elderGrove' } },
  { id: 'mossy-lawn', type: 'grass', name: 'Mossy lawn', textures: groundTextures('mossy-lawn', 5), normals: groundNormals('mossy-lawn'), bump: 0.3, scale: 4, edge: 'soft', mapColour: '#6b9450', unlock: { keeper: 'glasshouse', step: 'request2' } },
  { id: 'clover-lawn', type: 'grass', name: 'Clover lawn', textures: groundTextures('clover-lawn', 5), normals: groundNormals('clover-lawn'), bump: 0.3, scale: 4, edge: 'soft', mapColour: '#76a85a', unlock: { keeper: 'glasshouse', step: 'settled' } },
  { id: 'meadow-grass', type: 'grass', name: 'Meadow grass', textures: groundTextures('meadow-grass', 5), scale: 4, edge: 'soft', mapColour: '#7a9e4f', unlock: { keeper: 'observatory', step: 'request2' } },
  { id: 'wildflower-meadow', type: 'grass', name: 'Wildflower meadow', textures: groundTextures('wildflower-meadow', 5), scale: 4, edge: 'soft', mapColour: '#8f9f5c', unlock: { keeper: 'observatory', step: 'settled' } },
  { id: 'striped-lawn', type: 'grass', name: 'Striped lawn', textures: groundTextures('striped-lawn', 5), normals: groundNormals('striped-lawn'), bump: 0.3, scale: 4, edge: 'soft', mapColour: '#7cb05e', unlock: { keeper: 'spireHeights', step: 'request2' } },
  { id: 'thyme-lawn', type: 'grass', name: 'Thyme lawn', textures: groundTextures('thyme-lawn', 5), scale: 4, edge: 'soft', mapColour: '#7d9668', unlock: { keeper: 'spireHeights', step: 'settled' } },
  // restored ground by place (16 Dec): Saltwind's ground along the boardwalk comes back as marram and sea pinks in sand
  { id: 'dune-grass', type: 'grass', name: 'Dune grass', textures: groundTextures('dune-grass', 5), scale: 4, edge: 'soft', mapColour: '#b8b486', unlock: { restore: 'saltwind' } },
  // #916: the first ten paving styles (with garden-slabs above). Each Old City region turns to its own style when
  // restored, and restoring it unlocks that style.
  { id: 'crazy-paving', type: 'paving', name: 'Crazy paving', group: 'Stone', textures: groundTextures('crazy-paving', 3), normals: groundNormals('crazy-paving'), scale: 3, edge: 'soft', mapColour: '#dccaa9', cost: LAY_COST.stone, unlock: { restore: 'glasshouse' } },
  { id: 'slate', type: 'paving', name: 'Slate', group: 'Stone', textures: groundTextures('slate', 3), normals: groundNormals('slate'), scale: 3, edge: 'soft', mapColour: '#76736f', cost: LAY_COST.stone, unlock: { restore: 'spireHeights' } },
  { id: 'stepping-stones', type: 'paving', name: 'Stepping stones in gravel', group: 'Stone', textures: groundTextures('stepping-stones', 3), normals: groundNormals('stepping-stones'), scale: 3, edge: 'soft', mapColour: '#d3c3a5', cost: LAY_COST.stone, unlock: { restore: 'elderGrove' } },
  { id: 'herringbone-brick', type: 'paving', name: 'Herringbone brick', group: 'Brick', textures: groundTextures('herringbone-brick', 3), normals: groundNormals('herringbone-brick'), scale: 2, edge: 'kerb', mapColour: '#bd7a5f', cost: LAY_COST.clay, unlock: { restore: 'mastRow' } },
  { id: 'basketweave-brick', type: 'paving', name: 'Basketweave brick', group: 'Brick', textures: groundTextures('basketweave-brick', 3), normals: groundNormals('basketweave-brick'), scale: 2, edge: 'kerb', mapColour: '#c2826a', cost: LAY_COST.clay, unlock: { keeper: 'cistern', step: 'request1' } },
  { id: 'terracotta-tiles', type: 'paving', name: 'Terracotta pavers', group: 'Brick', textures: groundTextures('terracotta-tiles', 3), scale: 2, edge: 'kerb', mapColour: '#c97a55', cost: LAY_COST.clay, unlock: { keeper: 'terraces', step: 'landmark' } },
  { id: 'cobbles', type: 'paving', name: 'Cobbles', group: 'Cobbles and stone blocks', textures: groundTextures('cobbles', 3), normals: groundNormals('cobbles'), scale: 2, edge: 'soft', mapColour: '#b3a48c', cost: LAY_COST.stone, unlock: { restore: 'cistern' } },
  { id: 'granite-setts', type: 'paving', name: 'Granite blocks', group: 'Cobbles and stone blocks', textures: groundTextures('granite-setts', 3), normals: groundNormals('granite-setts'), scale: 2, edge: 'kerb', mapColour: '#b1a99d', cost: LAY_COST.stone, unlock: { restore: 'clockPlaza' } },
  { id: 'timber-decking', type: 'paving', name: 'Timber decking', group: 'Timber', textures: groundTextures('timber-decking', 3), normals: groundNormals('timber-decking'), scale: 2, edge: 'none', mapColour: '#b48a5f', cost: LAY_COST.timber, unlock: { restore: 'saltwind' } },
  // #917: sand and gravel, painted with klad (assets/tools/klad_sand_textures.py), five looks each so no two squares
  // side by side match. Owner, 30 Nov: soft sands cost Sand, gravels and pebbles Stone, bark chips Timber, all 1 per
  // 4 squares; golden sand is there from the start beside park gravel (owner, 1 Dec: so dug Sand has a use straight away); the
  // rest unlock by restoring the beach, by a house level and (conductor's split) by the request2 step of the
  // first seven Keepers' stories.
  { id: 'golden-sand', type: 'sand', name: 'Golden sand', textures: groundTextures('golden-sand', 5), scale: 2, edge: 'soft', mapColour: '#dcbd81', cost: LAY_COST.sand, unlock: { start: true } },
  { id: 'shell-sand', type: 'sand', name: 'Shell sand', textures: groundTextures('shell-sand', 5), scale: 2, edge: 'soft', mapColour: '#e7d6b0', cost: LAY_COST.sand, unlock: { restore: 'beach' } },
  { id: 'pea-gravel', type: 'sand', name: 'Pea gravel', textures: groundTextures('pea-gravel', 5), normals: lookNormals('pea-gravel', 5), scale: 2, edge: 'soft', mapColour: '#9c8d78', cost: LAY_COST.stone, unlock: { keeper: 'mastRow', step: 'request2' } },
  { id: 'crushed-granite', type: 'sand', name: 'Crushed granite', textures: groundTextures('crushed-granite', 5), normals: lookNormals('crushed-granite', 5), scale: 2, edge: 'soft', mapColour: '#7f7772', cost: LAY_COST.stone, unlock: { keeper: 'clockPlaza', step: 'request2' } },
  { id: 'river-pebbles', type: 'sand', name: 'River pebbles', textures: groundTextures('river-pebbles', 5), normals: lookNormals('river-pebbles', 5), scale: 2, edge: 'soft', mapColour: '#736f68', cost: LAY_COST.stone, unlock: { keeper: 'cistern', step: 'request2' } },
  { id: 'bark-chips', type: 'sand', name: 'Bark chips', textures: groundTextures('bark-chips', 5), normals: lookNormals('bark-chips', 5), scale: 2, edge: 'soft', mapColour: '#7a5237', cost: LAY_COST.timber, unlock: { keeper: 'elderGrove', step: 'request2' } },
  { id: 'shingle', type: 'sand', name: 'Shingle', textures: groundTextures('shingle', 5), normals: lookNormals('shingle', 5), scale: 2, edge: 'soft', mapColour: '#848380', cost: LAY_COST.stone, unlock: { keeper: 'saltwind', step: 'request2' } },
  { id: 'decomposed-granite', type: 'sand', name: 'Decomposed granite', textures: groundTextures('decomposed-granite', 5), scale: 2, edge: 'soft', mapColour: '#c49660', cost: LAY_COST.sand, unlock: { keeper: 'oldMarket', step: 'request2' } },
  { id: 'red-scoria', type: 'sand', name: 'Red scoria', textures: groundTextures('red-scoria', 5), normals: lookNormals('red-scoria', 5), scale: 2, edge: 'soft', mapColour: '#763729', cost: LAY_COST.stone, unlock: { keeper: 'terraces', step: 'request2' } },
  { id: 'white-quartz', type: 'sand', name: 'White quartz gravel', textures: groundTextures('white-quartz', 5), normals: lookNormals('white-quartz', 5), scale: 2, edge: 'soft', mapColour: '#d0ccc5', cost: LAY_COST.stone, unlock: { house: 3 } },
  // #923: 32 more paving styles (data/groundPaving)
  ...MORE_PAVING,
];

/**
 * #918: farm soil. Seeds go into any laid square of it, and it grows food as a Planter does (gameplay/FarmSystem).
 * The textures are painted with klad (assets/tools/klad_soil_textures.py), five looks a style (#922: five keep neighbours from matching); the styles with rows
 * run them along the texture's x, all five looks sharing one row layout so rows meet across squares. 2 m a repeat.
 * Laying farm soil costs nothing (owner, 2 Dec): Compost stays a fertiliser only.
 */
function soilStyles(): GroundStyle[] {
  const soil = (id: string, name: string, mapColour: string, unlock: GroundUnlock, relief = false, rows = false): GroundStyle => ({
    id,
    type: 'soil',
    name,
    textures: groundTextures(id, 5),
    // the styles with clear relief: one normal map per look, from that look's klad height map (same marks)
    ...(relief ? { normals: Array.from({ length: 5 }, (_, i) => `assets/raw/textures/ground/${id}/${i}-normal.png`) } : {}),
    scale: 2,
    edge: 'soft',
    mapColour,
    // rows lie the way the square was laid (rendering/SoilRows)
    ...(rows ? { layout: SOIL_ROWS_LAYOUT } : {}),
    unlock,
  });
  // the first seven regions' Keepers each give a soil style when settled (their landmark woken, #923's split)
  const settled = (keeper: string): GroundUnlock => ({ keeper, step: 'settled' });
  return [
    // the id was #915's placeholder for the start style; its look is tilled rows
    soil('farm-soil', 'Tilled rows', '#664830', { start: true }, true, true),
    soil('raked-soil', 'Raked soil', '#775339', { house: 2 }, false, true),
    soil('straw-mulch', 'Straw mulch', '#664c2f', settled('mastRow'), true),
    soil('red-earth', 'Red earth', '#8b492d', settled('oldMarket')),
    soil('sandy-loam', 'Sandy loam', '#92704f', settled('saltwind')),
    soil('dark-compost', 'Dark compost', '#33261b', settled('elderGrove')),
    soil('wet-loam', 'Wet dark loam', '#36271d', settled('cistern')),
    soil('cracked-earth', 'Dry cracked earth', '#957453', settled('clockPlaza'), true),
    soil('seedling-rows', 'Seedling rows', '#5a412a', settled('terraces'), true, true),
    soil('woodchip-mulch', 'Wood-chip mulch', '#5e452e', { restore: 'grove' }, true),
    soil('leaf-mould', 'Leaf mould', '#3b2b1e', { house: 3 }),
  ];
}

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

/** How many squares a look walk runs before it starts again (so a square's look needs at most this many hashes). */
const WALK_CHUNK = 12;

/**
 * A walk along one axis that steps up or down by one at every square, by a hash, kept mod `n` (n >= 3). It starts at 0
 * at the beginning of each chunk of WALK_CHUNK squares; the last step of a chunk is turned round if it would end on 0,
 * so the step into the next chunk is never 0 either. Next-door squares on the axis are therefore never equal mod n.
 */
function lookWalk(h: number, salt: number, n: number, at: number): number {
  const start = Math.floor(at / WALK_CHUNK) * WALK_CHUNK;
  const step = (i: number) => (tileRandom(0x6a09e667, h, start + i, salt, 9) < 0.5 ? 1 : n - 1);
  const end = at - start;
  let v = 0;
  for (let i = 0; i < end; i++) v = (v + step(i)) % n;
  if (end === WALK_CHUNK - 1 && v === 0) v = (v + n - 2 * step(end - 1) + 2 * n) % n; // that last step taken the other way
  return v;
}

/**
 * Which of the style's textures a square shows: a stable function of its position, so it never changes after a
 * reload. With three or more textures it is the sum of two walks, one along x and one along z (lookWalk), mod the
 * number of textures, plus a turn per style. Squares that share an edge differ by one step of one walk, so they never
 * show the same look, whatever is laid around them; the walks turn at random, so a run has no repeating pattern.
 * With two, a checkerboard of hashed picks that avoids its neighbours where it can. 0 with one texture or none.
 */
export function variantAt(style: GroundStyle, x: number, z: number): number {
  const n = style.textures.length;
  if (n <= 1) return 0;
  const h = hashString(style.id);
  if (n >= 3) {
    // each style's chunks begin at its own offsets, so styles' restarts don't line up
    const ox = Math.floor(tileRandom(0x3c6ef372, h, 0, 0, 1) * WALK_CHUNK);
    const oz = Math.floor(tileRandom(0x3c6ef372, h, 0, 0, 2) * WALK_CHUNK);
    const turn = Math.floor(tileRandom(0x3c6ef372, h, 0, 0, 3) * n);
    return (lookWalk(h, 1, n, x + ox) + lookWalk(h, 2, n, z + oz) + turn) % n;
  }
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
