import { CHUNK } from '../core/Hash';
import { inOldCity, inRect, onJetty, regionOfCell, setPieceAt } from '../core/OldCityLayout';
import type { TileData } from '../core/types';
import { groundStyle, type GroundStyle } from '../data/ground';
import { REGIONS, type RegionDef, type RegionId } from '../data/oldcity';
import { courtyard } from './Courtyards';

/**
 * What restored world ground turns into, by place (owner, 16 Dec): restoring should read as the place coming back to
 * life, not one brick swapped for another.
 *
 *  - Through-ways (roads, streets, the market floor, plaza walks) stay paved in the region's own stone, with moss,
 *    grass and small flowers in the joints and along the edges (ChunkRenderer.styleFor's dressing density, RESTORED
 *    joints in GroundSurface).
 *  - Green places turn to real grass in the region's own mix: every Keeper patch (its paving and the roads through it
 *    too; owner Q1 (b)), the courtyards (Courtyards.ts), and the verges at the foot of house fronts, ruins and terrace
 *    walls.
 *  - Natural ground (earth, grove litter, cistern clay, beach sand) keeps its zoned planting; the patches on it get
 *    their own dressing (PatchDressing.ts). Four grass styles in all (WORLD_GRASS), to fit the grass texture array.
 *
 * Looks only, worked out from the tile when it is drawn: the tiles stay paving or road for walking, routes, building,
 * the minimap and saves, and old saves get the look on load.
 */

/** How much more moss, grass and flowers restored world paving shows in its joints and along its edges. */
export const RESTORED_DRESS = 2.6;

/**
 * Every grass style the restored world shows (patches, courtyards, verges). The grass texture array holds 20 looks, four
 * styles of five (GroundSurface SURFACE_ARRAY_CAP, inside its memory budget), and a style with no room draws flat in
 * its map colour: so the world keeps to these four, and a region's own character comes from its planting and dressing
 * (PatchDressing) more than from a lawn of its own. Courtyards (Courtyards.ts) use the first two.
 */
export const WORLD_GRASS = ['clover-lawn', 'wildflower-meadow', 'long-lawn', 'dune-grass'] as const;

/**
 * The grass each Keeper's patch on paving, road or sand turns to (a grass style, or a paving style laid through grass).
 * Patches on natural ground (Elder Grove's litter, the Cistern's clay, the Glasshouse's beds) turn to the restored turf
 * and its planting like the land round them, with their own dressing (PatchDressing: the ring of stumps, reeds and
 * lavender by the spillway, nursery rows).
 */
export const PATCH_GREEN: Partial<Record<RegionId, (typeof WORLD_GRASS)[number]>> = {
  mastRow: 'long-lawn', // the tram stop: long grass, wildflowers, the tram's rails showing (PatchDressing.tramRails)
  oldMarket: 'clover-lawn', // the market square: a lawn ringed with flower beds
  saltwind: 'dune-grass', // along the boardwalk: marram in sand, sea pinks
  clockPlaza: 'clover-lawn', // the plaza round the tower
  terraces: 'long-lawn', // the roof garden among its planter rows
  observatory: 'wildflower-meadow', // the hilltop
  spireHeights: 'clover-lawn', // Spire Square, crossed by a stepping-stone path (PATH_GREEN)
};

/** A path of stones laid through a patch's grass, along its middle row. */
export const PATH_GREEN: Partial<Record<RegionId, string>> = { spireHeights: 'stones-in-grass' };

/** The planted strip at the foot of walls and house fronts, by region (the backstreets: clover). */
export const VERGE_GREEN: Record<RegionId, (typeof WORLD_GRASS)[number]> = {
  mastRow: 'wildflower-meadow',
  oldMarket: 'wildflower-meadow',
  saltwind: 'dune-grass',
  elderGrove: 'wildflower-meadow',
  cistern: 'clover-lawn',
  clockPlaza: 'clover-lawn',
  terraces: 'wildflower-meadow',
  glasshouse: 'clover-lawn',
  observatory: 'wildflower-meadow',
  spireHeights: 'clover-lawn',
};
const BACKSTREET_VERGE = 'clover-lawn';

/** Saltwind's patch is the boardwalk itself: the ground beside it, this many rows either side, turns green too. */
const BOARDWALK_REACH = 1;

/** The region whose Keeper patch takes in (x, z) (Saltwind's reaches the sand beside its boardwalk), if any. */
export function patchRegionAt(x: number, z: number): RegionDef | undefined {
  for (const r of REGIONS) {
    const p = r.patch;
    if (inRect(p, x, z)) return r;
    if (r.id === 'saltwind' && x >= p.x && x < p.x + p.w && z >= p.z - BOARDWALK_REACH && z < p.z + p.d + BOARDWALK_REACH) return r;
  }
  return undefined;
}

/** Is (x, z) on the rim of its region's patch (the market square's ring of flower beds)? */
export function onPatchRim(r: RegionDef, x: number, z: number): boolean {
  const p = r.patch;
  return inRect(p, x, z) && (x === p.x || z === p.z || x === p.x + p.w - 1 || z === p.z + p.d - 1);
}

/** Ground a restored tile can wear green on: open, not laid by the player, not a ramp, nothing standing on it. */
const open = (t: TileData) => !t.blocked && !t.laid && !t.ramp && !t.occupantId && t.ground === 'restored';

/**
 * The green a restored Keeper patch's tile wears: its paving and its roads (and Saltwind's sand by the boardwalk),
 * or undefined. Natural ground in a patch (litter, clay) keeps its own planting.
 */
export function patchGreen(t: TileData): GroundStyle | undefined {
  if (t.level === undefined || !open(t)) return undefined;
  const f = t.feature ?? 'lawn';
  if (f !== 'paving' && f !== 'road' && f !== 'sand') return undefined;
  const r = patchRegionAt(t.x, t.z);
  if (!r) return undefined;
  if (f === 'sand' && r.id !== 'saltwind') return undefined;
  const path = PATH_GREEN[r.id];
  if (path && t.z === r.patch.z + Math.floor(r.patch.d / 2) && inRect(r.patch, t.x, t.z)) return groundStyle(path);
  const id = PATCH_GREEN[r.id] ?? VERGE_GREEN[r.id]; // a stray paved square in a natural patch: its region's verge
  return groundStyle(id);
}

/** What `vergeGreen` needs to know about the cells round a tile. */
export type Peek = (x: number, z: number) => TileData | undefined;

const SIDES: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** A wall a verge grows against: a house, a ruin, or the foot of a higher terrace. */
function wallBeside(t: TileData, n: TileData | undefined): boolean {
  if (!n) return false;
  if (n.blocked && (n.feature === 'building' || n.prop?.startsWith('ruin:'))) return true;
  return n.level !== undefined && t.level !== undefined && n.level > t.level;
}

/**
 * The planted strip at the foot of a wall: a restored Old City paving tile with a house, a ruin or a higher terrace
 * on one side and more paving on the other (so a path never narrows to nothing), off the region's roads and clear of
 * its landmark and set pieces. Undefined elsewhere.
 */
export function vergeGreen(t: TileData, peek: Peek): GroundStyle | undefined {
  if (t.feature !== 'paving' || t.level === undefined || !open(t) || t.prop) return undefined;
  const cx = Math.floor(t.x / CHUNK), cz = Math.floor(t.z / CHUNK);
  if (!inOldCity(cx, cz) || (cx === 0 && cz === 0) || setPieceAt(t.x, t.z)) return undefined;
  const r = regionOfCell(t.x, t.z);
  if (r) {
    if (r.roads.some((q) => inRect(q, t.x, t.z))) return undefined;
    if (Math.max(Math.abs(t.x - r.landmark.x - 0.5), Math.abs(t.z - r.landmark.z - 0.5)) < 4) return undefined;
  }
  for (const [dx, dz] of SIDES) {
    if (!wallBeside(t, peek(t.x + dx, t.z + dz))) continue;
    const across = peek(t.x - dx, t.z - dz);
    if (across && !across.blocked && across.feature === 'paving' && (across.level ?? 0) === t.level) {
      return groundStyle(r ? VERGE_GREEN[r.id as RegionId] : BACKSTREET_VERGE);
    }
  }
  return undefined;
}

/**
 * The green a restored tile of the world's own paving or roads wears, or undefined where it stays paved: its Keeper
 * patch, a courtyard, a verge (with `peek`).
 */
export function restoredGreen(t: TileData, peek?: Peek): GroundStyle | undefined {
  if (onJetty(t.x, t.z)) return undefined; // the jetty is its wooden deck
  return patchGreen(t) ?? courtyard(t) ?? (peek ? vergeGreen(t, peek) : undefined);
}

/** The region a patch-green tile belongs to (for its dressing), if it is one. */
export const patchRegionOf = (t: TileData): RegionDef | undefined => (patchGreen(t) ? patchRegionAt(t.x, t.z) : undefined);
