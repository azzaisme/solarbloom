// E21 (#312): the Old City — its map, regions, gates, set pieces, Keepers, caches, pages and the house.
// All data, no rules (docs/E21_OLD_CITY.md §7–§11). Cells are ground cells (chunk × 16 + local); the park is
// chunk (0, 0), so cells 0–15 on both axes. North is −z, south (toward the sea) is +z.

import type { AbilityId, MaterialId } from '../core/types';
import type { AreaType } from './city';
import type { DigKind, MaterialCost, PileSize } from './salvage';
import { TERRAIN } from './terrain';

/**
 * The Old City is an island inside chunks −6…6 on both axes (13 × 13 chunks, 208 × 208 tiles). Every chunk outside
 * that square is open sea (E21.26), and so is the bay: chunks with z ≥ 3 and x ≤ 1.
 */
export const OLD_CITY = {
  min: -6,
  max: 6,
  /** chunks with z ≥ this and x ≤ seaMaxX are sea */
  seaMinZ: 3,
  seaMaxX: 1,
  /** E21.24: one terrace level is this many tiles high */
  levelHeight: 1.2,
  /** the level everything is measured from (drawn at the old flat ground height) */
  baseLevel: 1,
  /** the sea and canals */
  seaLevel: 0,
  /** backstreets: their level until Milestone B blends them between neighbours */
  backstreetLevel: 1,
  /** the park */
  parkLevel: 1,
  /** the beach: rows of shallow surf before the open sea */
  surfRows: 3,
};

export type RegionId = 'mastRow' | 'oldMarket' | 'saltwind' | 'elderGrove' | 'cistern' | 'clockPlaza' | 'terraces' | 'glasshouse' | 'observatory' | 'spireHeights';

export type GateKind = 'hedge' | 'water' | 'lockBridge' | 'bridge' | 'climb' | 'cliff';

export interface GateDef {
  id: string;
  kind: GateKind;
  /** cells the gate covers (a hedge's way in, the deep water, the bridge deck) */
  cells: [number, number][];
  /** what opens it: an ability, a region's landmark waking, or a repair delivery */
  /**
   * `alive` (#hedge-line, owner 27 Nov 2026): the share of the area on Bloombot's side of it that has to be no longer
   * dead first (a hedge's lock: a third of the park, say). GateSystem.aliveArea says which area that is.
   */
  needs: { ability?: AbilityId; landmark?: RegionId; repair?: MaterialCost; alive?: number };
  /**
   * #981: a climb gate's fallen skybridge (the skybridge-collapsed model), placed by hand: its middle (world x, z, the
   * rubble on the gate's squares), its turn about the vertical (degrees: 0 lays its length along x) and its scale (1:
   * 12 m long). Atlas sleeps under its south end (script 49).
   */
  skybridge?: { x: number; z: number; turn: number; scale: number };
  /** what the prompt says while it is shut: what is in the way, in a few words */
  blocked: string;
  /**
   * #606: what the player does about it, in plain words (no "tier": the fountain's steps by their place, the way the
   * fountain's panel counts them). The prompt says `blocked` then `how` (gateText); the hedge round the region says
   * where it is, then `how` (AreaSystem.sealText).
   */
  how: string;
  /**
   * Opening it opens its region (the default). False when the region is open from the start and the gate only
   * shuts off part of it (Saltwind Beach: the boat lands there; a dead hedge blocks the boardwalk to the Sea Lock).
   */
  opensRegion?: boolean;
  /**
   * #hedge-line: a hedge gate inside open ground (not on a sealed region's edge, so no hedge line runs past it): a
   * short stretch of hedge across its way, running along `along`, with its forcefield on the `front` side (+1 or -1 on
   * the other axis), the side Bloombot comes from.
   */
  plug?: { along: 'x' | 'z'; front: 1 | -1 };
}

/** #606: what a shut gate's prompt says: what is in the way, then what to do about it. */
/** #610: what stands in a way, as the player sees it ("the hedge", "the canal"), never the place's name. */
export function gateThing(g: GateDef): string {
  return { hedge: 'the hedge', water: 'the deep water', lockBridge: 'the canal', bridge: 'the broken bridge', climb: 'the climb up to the roofs', cliff: 'the cliff' }[g.kind];
}

export function gateText(g: GateDef): string {
  return `${g.blocked} ${g.how}`;
}

/** #hedge-line: a share the way people say it ("a third"), for the hedge's lock. */
export function shareWords(k: number): string {
  const named: [number, string][] = [[1 / 4, 'a quarter'], [1 / 3, 'a third'], [1 / 2, 'half'], [2 / 3, 'two thirds'], [3 / 4, 'three quarters']];
  return named.find(([v]) => Math.abs(v - k) < 0.01)?.[1] ?? `${Math.round(k * 100)}%`;
}

/** #hedge-line: what a hedge's lock says while the ground on Bloombot's side is still too dead. */
export function aliveText(need: number, have: number, place: string): string {
  // #985: the script's reason (section 4): the hedge's roots reach under the ground it waits on
  return `The hedge's roots reach under ${place}. Green ${shareWords(need)} of ${place} and the roots will let go (${Math.round(have * 100)}% so far).`;
}

/** #hedge-line (owner, 27 Nov 2026): a hedge's lock opens once this share of the ground on Bloombot's side is alive. */
export const HEDGE_ALIVE = 1 / 3;

/** A rectangle of cells (x, z, width, depth). */
export interface CellRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * Deep water in a region: a rectangle, all water unless `mask` draws its outline (one string a row from `z`, one
 * character a cell from `x`; `#` water). `pond`: a natural pond, drawn as a pool (banks, rocks, reeds), not a canal.
 */
export type WaterRect = CellRect & { pond?: boolean; mask?: string[] };

export type RampDir = 'n' | 's' | 'e' | 'w';

/** E21.24: a ramp (one level over 3 tiles) or a stair (one level over 2), walked along `dir` from `from` to `to`. */
export interface RampDef extends CellRect {
  dir: RampDir;
  from: number;
  to: number;
  kind: 'ramp' | 'stair';
}

export interface PileDef {
  id: string;
  x: number;
  z: number;
  material: MaterialId;
  size: PileSize;
  /** which model draws it (one of the material's models) */
  model: string;
  /** #925: a dig spot (Stone, Sand): never goes away, holds DIG.units and fills again in minutes (data/salvage DIG) */
  dig?: DigKind;
}

export interface SpotDef {
  id: string;
  x: number;
  z: number;
}

export interface RegionDef {
  id: RegionId;
  /** map order, 1–9 */
  n: number;
  name: string;
  type: AreaType;
  /** chunk rectangle, inclusive */
  chunks: { x0: number; x1: number; z0: number; z1: number };
  ring: 1 | 2 | 3;
  material: MaterialId;
  landmark: { kind: string; name: string; x: number; z: number };
  keeper: string;
  /** the 2×2 seam: kept clear of generated clutter (E21's Reclaimers stood here; E23.7.4 dropped them) */
  seam: { name: string; x: number; z: number };
  gate: GateDef;
  /** the Keeper's second request: restore every tile of this patch */
  patch: { name: string } & CellRect;
  caches: SpotDef[];
  pages: SpotDef[];
  lookout: SpotDef;
  /** E21.24 height */
  level: number;
  stamps: (CellRect & { level: number })[];
  ramps: RampDef[];
  /** E21.7: ladders (Climb) and perches (Glide, with their landing cell) */
  ladders: { x: number; z: number; to: [number, number] }[];
  perches: { x: number; z: number; to: [number, number] }[];
  /**
   * Loose piles. Ring 1: about 120 of the region's material and 80 Scrap; ring 2: about 160; ring 3: about 200 of each
   * rich material (#327–#329). Laid on open, reachable ground by scripts/place-region-piles.ts; respawning per E23.7.4.
   */
  piles: PileDef[];
  /** the region's main street: a road from its gate (cells, two wide, for generation) */
  roads: CellRect[];
  /**
   * deep water inside the region (a canal: never walked, until Hover; level 0). `pond`: a natural pond rather than
   * a canal, drawn as a pool (rounded painted banks, rocks and reeds, the pool's surface) instead of open water.
   */
  water?: WaterRect[];
  /**
   * E23.5.4.6: shallow ponds beside the Keeper's garden. A silted bed while the ground is dead; restored, it is fresh
   * water (E23.4.1) that waters the planters within reach. Walkable, like the park's pond. `wakes`: the pond comes
   * back with the region's landmark (LandmarkSystem restores its bed as the landmark wakes), because the Keeper
   * speaks of it then.
   */
  ponds?: (CellRect & { wakes?: boolean })[];
}

const P = (id: string, x: number, z: number, material: MaterialId, size: PileSize, model: string): PileDef => ({ id, x, z, material, size, model });

export const REGIONS: RegionDef[] = [
  {
    id: 'mastRow',
    n: 1,
    name: 'Mast Row',
    type: 'street',
    chunks: { x0: 0, x1: 1, z0: -2, z1: -1 },
    ring: 1,
    material: 'copper',
    landmark: { kind: 'mast', name: 'Signal Mast', x: 18, z: -26 },
    keeper: 'pylon',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 9, z: -8, w: 2, d: 3 }],
    seam: { name: 'the Pipeworks', x: 23, z: -8 },
    gate: { id: 'g-mastRow', kind: 'hedge', cells: [[7, -1], [8, -1]], needs: { ability: 'prune', alive: HEDGE_ALIVE }, blocked: 'A dead hedge blocks the way.', how: 'Wake the fountain and Bloombot will learn to prune a way through.' },
    patch: { name: 'The tram stop', x: 10, z: -20, w: 5, d: 3 },
    caches: [
      { id: 'c-mastRow-1', x: 2, z: -30 },
      { id: 'c-mastRow-2', x: 30, z: -12 },
    ],
    pages: [
      { id: 'p-mastRow-1', x: 14, z: -29 },
      { id: 'p-mastRow-2', x: 3, z: -10 },
    ],
    lookout: { id: 'l-mastRow', x: 28, z: -27 },
    level: 1,
    // one raised tram embankment along the east side, reached by a ramp from the south
    stamps: [{ x: 25, z: -31, w: 4, d: 9, level: 2 }],
    ramps: [{ x: 25, z: -22, w: 4, d: 3, dir: 's', from: 2, to: 1, kind: 'ramp' }],
    ladders: [{ x: 8, z: -32, to: [8, -33] }],
    perches: [],
    piles: [
      P('mr-c1', 4, -22, 'copper', 'large', 'salvage-copper'),
      P('mr-c2', 21, -14, 'copper', 'large', 'salvage-copper'),
      P('mr-c3', 12, -8, 'copper', 'medium', 'salvage-copper'),
      P('mr-c4', 14, -31, 'copper', 'medium', 'salvage-copper'),
      P('mr-c5', 22, -20, 'copper', 'medium', 'salvage-copper'),
      P('mr-c6', 2, -6, 'copper', 'medium', 'salvage-copper'),
      P('mr-c7', 15, -3, 'copper', 'small', 'salvage-copper'),
      P('mr-c8', 29, -6, 'copper', 'small', 'salvage-copper'),
      P('mr-c9', 11, -24, 'copper', 'small', 'salvage-copper'),
      P('mr-c10', 26, -28, 'copper', 'small', 'salvage-copper'),
      P('mr-s1', 20, -2, 'scrap', 'large', 'rubble-pile'),
      P('mr-s2', 4, -14, 'scrap', 'medium', 'crate'),
      P('mr-s3', 13, -27, 'scrap', 'medium', 'stone-block'),
      P('mr-s4', 30, -27, 'scrap', 'medium', 'rubble-pile'),
      P('mr-s5', 11, -12, 'scrap', 'small', 'crate'),
      P('mr-s6', 19, -10, 'scrap', 'small', 'rubble-pile'),
      P('mr-s7', 5, -29, 'scrap', 'small', 'stone-block'),
    ],
    roads: [
      { x: 7, z: -32, w: 2, d: 32 },
      { x: 0, z: -17, w: 32, d: 2 },
    ],
  },
  {
    id: 'oldMarket',
    n: 2,
    name: 'Old Market',
    type: 'market',
    chunks: { x0: 1, x1: 2, z0: 0, z1: 1 },
    ring: 1,
    material: 'glass',
    landmark: { kind: 'hall', name: 'Market Hall', x: 32, z: 14 },
    keeper: 'tally',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 21, z: 9, w: 2, d: 3 }],
    seam: { name: 'the Glassworks', x: 40, z: 24 },
    gate: { id: 'g-oldMarket', kind: 'hedge', cells: [[16, 7], [16, 8]], needs: { ability: 'prune', alive: HEDGE_ALIVE }, blocked: 'A dead hedge blocks the way.', how: 'Wake the fountain and Bloombot will learn to prune a way through.' },
    patch: { name: 'The market square', x: 26, z: 18, w: 6, d: 4 },
    caches: [
      { id: 'c-oldMarket-1', x: 45, z: 2 },
      { id: 'c-oldMarket-2', x: 18, z: 29 },
    ],
    pages: [
      { id: 'p-oldMarket-1', x: 30, z: 4 },
      { id: 'p-oldMarket-2', x: 44, z: 28 },
    ],
    lookout: { id: 'l-oldMarket', x: 36, z: 6 },
    level: 1,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [],
    // E23.1.4 (#536): the market's glass, used in glass panes and in the Market Hall delivery: two
    // just past the hedge, two along the market road, two by the Glassworks. They refill like every pile (E23.7.4).
    piles: [
      P('om-g1', 22, 5, 'glass', 'medium', 'salvage-glass'),
      P('om-g2', 27, 11, 'glass', 'small', 'salvage-glass'),
      P('om-g3', 36, 10, 'glass', 'medium', 'salvage-glass'),
      P('om-g4', 44, 4, 'glass', 'small', 'salvage-glass'),
      P('om-g5', 40, 22, 'glass', 'large', 'salvage-glass'),
      P('om-g6', 35, 25, 'glass', 'small', 'salvage-glass'),
      // E23.8: built on E23.1.4's six, to the ring's 120 Glass, and 78 Scrap (scripts/place-region-piles.ts)
      P('om-g7', 16, 30, 'glass', 'large', 'salvage-glass'),
      P('om-g8', 35, 1, 'glass', 'large', 'salvage-glass'),
      P('om-g9', 25, 26, 'glass', 'small', 'salvage-glass'),
      P('om-s1', 44, 12, 'scrap', 'large', 'stone-block'),
      P('om-s2', 45, 30, 'scrap', 'medium', 'rubble-pile'),
      P('om-s3', 33, 18, 'scrap', 'medium', 'rubble-pile'),
      P('om-s4', 16, 21, 'scrap', 'medium', 'crate'),
      P('om-s5', 28, 3, 'scrap', 'small', 'crate'),
      P('om-s6', 22, 20, 'scrap', 'small', 'crate'),
      P('om-s7', 38, 31, 'scrap', 'small', 'stone-block'),
    ],
    roads: [{ x: 16, z: 7, w: 32, d: 2 }],
  },
  {
    id: 'saltwind',
    n: 3,
    name: 'Saltwind Beach',
    type: 'beach',
    chunks: { x0: -1, x1: 0, z0: 1, z1: 2 },
    ring: 1,
    material: 'timber',
    landmark: { kind: 'sealock', name: 'The Sea Lock', x: -6, z: 40 },
    keeper: 'tide',
    // E23.5.4.6: a freshwater rock pool above the tide line beside the Keeper's garden: it fills once restored, and waters the beds.
    // #763: just east of Tide (10, 19), clear of the park's beach steps (x 6–9, z 14–15), which used to land in it at x 7–8, z 16
    ponds: [{ x: 12, z: 18, w: 2, d: 3 }],
    seam: { name: 'the Driftline', x: -12, z: 28 },
    // The boat lands here, so the beach is open from the start. The Sea Lock stands across the canal that runs down
    // to the bay; a dead hedge blocks the boardwalk bridge over it.
    gate: { id: 'g-saltwind', kind: 'hedge', cells: [[-3, 36], [-2, 36], [-3, 37], [-2, 37]], needs: { ability: 'prune', alive: HEDGE_ALIVE }, blocked: 'A dead hedge blocks the boardwalk to the Sea Lock.', how: 'Wake the fountain and Bloombot will learn to prune a way through.', opensRegion: false, plug: { along: 'z', front: 1 } },
    patch: { name: 'The boardwalk', x: 0, z: 36, w: 10, d: 2 },
    caches: [
      { id: 'c-saltwind-1', x: -15, z: 18 },
      { id: 'c-saltwind-2', x: 13, z: 42 },
    ],
    pages: [
      { id: 'p-saltwind-1', x: 2, z: 30 },
      { id: 'p-saltwind-2', x: -10, z: 42 },
    ],
    lookout: { id: 'l-saltwind', x: 12, z: 24 },
    level: 0,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [],
    // the first pile: right in front of bloombot as it steps off the jetty
    piles: [
      P('sw-s1', 8, 44, 'scrap', 'small', 'crate'),
      // sw-t1, sw-t2 and sw-t5 sit a row up from z 44, which the shallows cover since the E28 shoreline (2 Dec 2026)
      P('sw-t1', -16, 43, 'timber', 'large', 'salvage-driftwood'),
      P('sw-t2', 3, 43, 'timber', 'large', 'salvage-driftwood'),
      P('sw-t3', -15, 29, 'timber', 'medium', 'salvage-driftwood'),
      P('sw-t4', -15, 16, 'timber', 'medium', 'salvage-driftwood'),
      P('sw-t5', 13, 43, 'timber', 'medium', 'salvage-driftwood'),
      P('sw-t6', 1, 34, 'timber', 'medium', 'salvage-driftwood'),
      P('sw-t7', -5, 24, 'timber', 'small', 'salvage-driftwood'),
      P('sw-t8', 14, 34, 'timber', 'small', 'salvage-driftwood'),
      P('sw-t9', -7, 33, 'timber', 'small', 'salvage-driftwood'),
      P('sw-t10', -15, 37, 'timber', 'small', 'salvage-driftwood'),
      P('sw-s2', -7, 43, 'scrap', 'large', 'stone-block'),
      P('sw-s3', -8, 16, 'scrap', 'medium', 'crate'),
      P('sw-s4', 2, 27, 'scrap', 'medium', 'stone-block'),
      P('sw-s5', 0, 16, 'scrap', 'medium', 'rubble-pile'),
      P('sw-s6', -15, 22, 'scrap', 'small', 'rubble-pile'),
      P('sw-s7', 15, 28, 'scrap', 'small', 'rubble-pile'),
      // sunstone pebbles in the tide line: sun cells for the first lights, and Fern's 15 before the roofs open
      P('sw-u1', 8, 29, 'sunstone', 'medium', 'salvage-sunstone'),
      P('sw-u2', -10, 21, 'sunstone', 'small', 'salvage-sunstone'),
      P('sw-u3', 0, 21, 'sunstone', 'small', 'salvage-sunstone'),
      P('sw-u4', -10, 26, 'sunstone', 'small', 'salvage-sunstone'),
    ],
    roads: [],
    // E23.13: the canal runs two tiles wide past the boardwalk bridge (the gate spans it at z 36…37), then opens out
    // toward the sea, five wide where it meets the surf (eastward: the Sea Lock stands to its west)
    water: [
      {
        x: -3,
        z: 16,
        w: 5,
        d: 32,
        mask: [
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '##...',
          '###..',
          '###..',
          '####.',
          '####.',
          '####.',
          '#####',
          '#####',
          '#####',
        ],
      },
    ],
  },
  {
    id: 'elderGrove',
    n: 4,
    name: 'Elder Grove',
    type: 'grove',
    chunks: { x0: -2, x1: -1, z0: -1, z1: 0 },
    ring: 1,
    material: 'seeds',
    landmark: { kind: 'elder', name: 'Elder Tree', x: -20, z: -4 },
    keeper: 'moss',
    // Moss's little pond at the foot of the Elder Tree, on its east side (the one the old cutting shears went into, as
    // Moss says when the tree wakes): a silted hollow while the grove is dead, fresh water once its ground is restored,
    // and at the latest when the tree wakes (`wakes`), so the pond is there when Moss points at it. Nothing solid stands
    // on its bank (the broken pots that did, eg-e5, went to the grove's north-west corner), so from the tree's south and
    // north sides the water shows beside the trunk. Whether the landmark scene's camera has it in frame depends on where
    // Bloombot hands over (story/SceneCamera keeps the tree, not the pond, behind the speakers). Level ground on both
    // layouts (the island's upper grove, whose terrace ends at the pond's east bank, and the older layout's hill), clear
    // of the sleeper path and three tiles from the head of the older layout's ramp.
    ponds: [{ x: -18, z: -3, w: 2, d: 3, wakes: true }],
    seam: { name: 'the Seedbank', x: -28, z: 8 },
    gate: { id: 'g-elderGrove', kind: 'hedge', cells: [[-1, 7], [-1, 8]], needs: { ability: 'prune', alive: HEDGE_ALIVE }, blocked: 'A dead hedge blocks the way.', how: 'Wake the fountain and Bloombot will learn to prune a way through.' },
    patch: { name: 'The ring of stumps', x: -14, z: 2, w: 4, d: 4 },
    caches: [
      { id: 'c-elderGrove-1', x: -31, z: -15 },
      { id: 'c-elderGrove-2', x: -3, z: -14 },
    ],
    pages: [
      { id: 'p-elderGrove-1', x: -24, z: 12 },
      { id: 'p-elderGrove-2', x: -10, z: -10 },
    ],
    lookout: { id: 'l-elderGrove', x: -15, z: -3 },
    level: 1,
    // the Elder Tree on a hill, reached by a ramp from the south; its lookout on the east edge faces the park
    // P7-E30 (#743, #745): the Falls overlook, a low bluff over the head of Saltwind's canal (two levels above the
    // beach), reached by a stair from the grove; the showcase waterfall pours off its south lip into the canal
    stamps: [{ x: -26, z: -10, w: 12, d: 12, level: 2 }, { ...TERRAIN.overlook }],
    ramps: [
      { x: -21, z: 2, w: 3, d: 3, dir: 'n', from: 1, to: 2, kind: 'ramp' },
      { ...TERRAIN.overlookStair, dir: 's', from: 1, to: 2, kind: 'stair' },
    ],
    ladders: [],
    perches: [],
    piles: [
      P('eg-e1', -31, -13, 'seeds', 'large', 'broken-pot'),
      P('eg-e2', -31, 4, 'seeds', 'large', 'stump'),
      P('eg-e3', -15, -14, 'seeds', 'medium', 'stump'),
      P('eg-e4', -1, -15, 'seeds', 'medium', 'broken-pot'),
      // off the bank of Moss's pond (it stood at −19, −1, between the tree and the water): Sim.PILES_MOVED
      P('eg-e5', -25, -7, 'seeds', 'medium', 'broken-pot'),
      P('eg-e6', -21, 9, 'seeds', 'medium', 'broken-pot'),
      P('eg-e7', -5, -5, 'seeds', 'small', 'broken-pot'),
      P('eg-e8', -23, -14, 'seeds', 'small', 'stump'),
      P('eg-e9', -27, -5, 'seeds', 'small', 'broken-pot'),
      P('eg-e10', -8, -12, 'seeds', 'small', 'broken-pot'),
      P('eg-c1', -12, -5, 'clay', 'medium', 'salvage-clay'),
      P('eg-c2', -14, 12, 'clay', 'small', 'salvage-clay'),
      P('eg-c3', -21, -8, 'clay', 'small', 'salvage-clay'),
      P('eg-c4', -25, 1, 'clay', 'small', 'salvage-clay'),
      P('eg-s1', -27, 11, 'scrap', 'large', 'rubble-pile'),
      P('eg-s2', -1, 1, 'scrap', 'medium', 'stone-block'),
      P('eg-s3', -9, 3, 'scrap', 'medium', 'rubble-pile'),
      P('eg-s4', -14, 0, 'scrap', 'medium', 'crate'),
      P('eg-s5', -16, 5, 'scrap', 'small', 'stone-block'),
      P('eg-s6', -26, 6, 'scrap', 'small', 'crate'),
      P('eg-s7', -22, 14, 'scrap', 'small', 'stone-block'),
    ],
    roads: [{ x: -32, z: 7, w: 32, d: 2 }],
  },
  {
    id: 'cistern',
    n: 5,
    name: 'Cistern Basin',
    type: 'reservoir',
    chunks: { x0: 2, x1: 4, z0: 2, z1: 3 },
    ring: 2,
    material: 'clay',
    landmark: { kind: 'cistern', name: 'Old Cistern', x: 56, z: 48 },
    keeper: 'sluice',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 36, z: 33, w: 2, d: 3 }],
    seam: { name: 'the Claypits', x: 70, z: 58 },
    gate: { id: 'g-cistern', kind: 'water', cells: [[40, 32], [41, 32], [40, 33], [41, 33], [40, 34], [41, 34]], needs: { ability: 'hover' }, blocked: 'The water\'s too deep to wade.', how: 'Bloombot learns to hover over water at fountain step 2. The card at the top left shows what the fountain needs.' },
    patch: { name: 'The spillway', x: 44, z: 52, w: 4, d: 6 },
    caches: [
      { id: 'c-cistern-1', x: 78, z: 33 },
      { id: 'c-cistern-2', x: 33, z: 62 },
    ],
    pages: [
      { id: 'p-cistern-1', x: 64, z: 36 },
      { id: 'p-cistern-2', x: 48, z: 60 },
    ],
    lookout: { id: 'l-cistern', x: 76, z: 40 },
    level: 1,
    // a sunken basin inside the rim, the cistern on an island in it; a ramp down from the north rim, one up to the island
    stamps: [
      { x: 36, z: 36, w: 40, d: 24, level: 0 },
      { x: 52, z: 44, w: 10, d: 10, level: 1 },
    ],
    ramps: [
      { x: 44, z: 36, w: 3, d: 3, dir: 's', from: 1, to: 0, kind: 'ramp' },
      { x: 56, z: 54, w: 2, d: 3, dir: 'n', from: 0, to: 1, kind: 'ramp' },
    ],
    ladders: [],
    perches: [],
    piles: [
      P('cb-c1', 78, 62, 'clay', 'large', 'salvage-clay'),
      P('cb-c2', 78, 35, 'clay', 'large', 'salvage-clay'),
      P('cb-c3', 58, 62, 'clay', 'large', 'salvage-clay'),
      P('cb-c4', 62, 46, 'clay', 'medium', 'salvage-clay'),
      P('cb-c5', 42, 62, 'clay', 'medium', 'salvage-clay'),
      P('cb-c6', 60, 33, 'clay', 'medium', 'salvage-clay'),
      P('cb-c7', 75, 48, 'clay', 'medium', 'salvage-clay'),
      P('cb-c8', 51, 50, 'clay', 'medium', 'salvage-clay'),
      P('cb-c9', 68, 58, 'clay', 'small', 'salvage-clay'),
      P('cb-c10', 33, 52, 'clay', 'small', 'salvage-clay'),
      P('cb-c11', 69, 36, 'clay', 'small', 'salvage-clay'),
      P('cb-c12', 42, 52, 'clay', 'small', 'salvage-clay'),
      P('cb-c13', 51, 33, 'clay', 'small', 'salvage-clay'),
      P('cb-s1', 51, 41, 'scrap', 'large', 'rubble-pile'),
      P('cb-s2', 59, 54, 'scrap', 'medium', 'stone-block'),
      P('cb-s3', 50, 58, 'scrap', 'medium', 'stone-block'),
      P('cb-s4', 33, 60, 'scrap', 'medium', 'rubble-pile'),
      P('cb-s5', 75, 55, 'scrap', 'small', 'rubble-pile'),
      P('cb-s6', 57, 39, 'scrap', 'small', 'rubble-pile'),
      P('cb-s7', 63, 39, 'scrap', 'small', 'rubble-pile'),
    ],
    roads: [],
    // E23.4.1: the spring-fed pond east of the island (dry until the Old Cistern wakes and its springs run)
    // its outline is irregular (a natural pond, not a tank): `#` is water, `.` the basin floor round it
    water: [
      {
        x: 63,
        z: 40,
        w: 11,
        d: 14,
        pond: true,
        mask: [
          '...####....',
          '..#######..',
          '.#########.',
          '.##########',
          '###########',
          '##########.',
          '.#########.',
          '.########..',
          '..#######..',
          '..########.',
          '.#########.',
          '.########..',
          '..######...',
          '....###....',
        ],
      },
    ],
  },
  {
    id: 'clockPlaza',
    n: 6,
    name: 'Clock Plaza',
    type: 'plaza',
    chunks: { x0: 3, x1: 4, z0: -1, z1: 1 },
    ring: 2,
    material: 'gears',
    landmark: { kind: 'clock', name: 'Clock Tower', x: 64, z: 4 },
    keeper: 'tock',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 53, z: 4, w: 2, d: 3 }],
    seam: { name: 'the Escapement', x: 72, z: -12 },
    gate: { id: 'g-clockPlaza', kind: 'lockBridge', cells: [[48, 7], [49, 7], [48, 8], [49, 8]], needs: { landmark: 'saltwind', ability: 'hover' }, blocked: 'The canal\'s too deep to cross.', how: 'Wake the lock down on the beach and this bridge will rise. Or hover across, once Bloombot learns how.' },
    patch: { name: 'The plaza', x: 60, z: 12, w: 8, d: 4 },
    caches: [
      { id: 'c-clockPlaza-1', x: 78, z: 30 },
      { id: 'c-clockPlaza-2', x: 50, z: -15 },
    ],
    pages: [
      { id: 'p-clockPlaza-1', x: 70, z: 22 },
      { id: 'p-clockPlaza-2', x: 56, z: -8 },
    ],
    lookout: { id: 'l-clockPlaza', x: 76, z: 0 },
    level: 2,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [],
    piles: [
      P('cp-g1', 76, -15, 'gears', 'large', 'salvage-gears'),
      P('cp-g2', 78, 28, 'gears', 'large', 'salvage-gears'),
      P('cp-g3', 78, 1, 'gears', 'large', 'salvage-gears'),
      P('cp-g4', 62, 30, 'gears', 'medium', 'salvage-gears'),
      P('cp-g5', 59, -15, 'gears', 'medium', 'salvage-gears'),
      P('cp-g6', 73, 14, 'gears', 'medium', 'salvage-gears'),
      P('cp-g7', 49, 28, 'gears', 'medium', 'salvage-gears'),
      P('cp-g8', 49, -13, 'gears', 'medium', 'salvage-gears'),
      P('cp-g9', 68, 2, 'gears', 'small', 'salvage-gears'),
      P('cp-g10', 63, 20, 'gears', 'small', 'salvage-gears'),
      P('cp-g11', 58, -6, 'gears', 'small', 'salvage-gears'),
      P('cp-g12', 68, -15, 'gears', 'small', 'salvage-gears'),
      P('cp-g13', 66, -7, 'gears', 'small', 'salvage-gears'),
      P('cp-s1', 77, -7, 'scrap', 'large', 'stone-block'),
      P('cp-s2', 49, -5, 'scrap', 'medium', 'crate'),
      P('cp-s3', 70, 28, 'scrap', 'medium', 'crate'),
      P('cp-s4', 65, 10, 'scrap', 'medium', 'stone-block'),
      P('cp-s5', 56, 19, 'scrap', 'small', 'stone-block'),
      P('cp-s6', 75, 21, 'scrap', 'small', 'rubble-pile'),
      P('cp-s7', 61, 1, 'scrap', 'small', 'crate'),
    ],
    roads: [],
  },
  {
    id: 'terraces',
    n: 7,
    name: 'The Terraces',
    type: 'rooftops',
    chunks: { x0: -1, x1: 1, z0: -4, z1: -3 },
    ring: 2,
    material: 'sunstone',
    landmark: { kind: 'crystal', name: 'Rooftop Core', x: 6, z: -52 },
    keeper: 'gable',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 7, z: -40, w: 2, d: 3 }],
    seam: { name: 'the Sunvein', x: -10, z: -60 },
    gate: { id: 'g-terraces', kind: 'climb', cells: [[8, -33]], skybridge: { x: 8.5, z: -32.5, turn: 0, scale: 0.6 }, needs: { ability: 'climb' }, blocked: 'Only the roofs go on from here.', how: 'Bloombot learns to climb at the fountain\'s third step.' },
    patch: { name: 'The roof garden', x: 18, z: -46, w: 4, d: 4 },
    caches: [
      { id: 'c-terraces-1', x: -15, z: -63 },
      { id: 'c-terraces-2', x: 30, z: -34 },
    ],
    pages: [
      { id: 'p-terraces-1', x: 24, z: -60 },
      { id: 'p-terraces-2', x: -8, z: -40 },
    ],
    lookout: { id: 'l-terraces', x: 28, z: -50 },
    level: 2,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [{ x: 31, z: -48, to: [33, -48] }],
    piles: [
      P('te-u1', -14, -61, 'sunstone', 'large', 'salvage-sunstone'),
      P('te-u2', 27, -63, 'sunstone', 'large', 'salvage-sunstone'),
      P('te-u3', 4, -63, 'sunstone', 'large', 'salvage-sunstone'),
      P('te-u4', -16, -44, 'sunstone', 'medium', 'salvage-sunstone'),
      P('te-u5', 29, -48, 'sunstone', 'medium', 'salvage-sunstone'),
      P('te-u6', 30, -36, 'sunstone', 'medium', 'salvage-sunstone'),
      P('te-u7', 15, -59, 'sunstone', 'medium', 'salvage-sunstone'),
      P('te-u8', -1, -52, 'sunstone', 'medium', 'salvage-sunstone'),
      P('te-u9', -6, -42, 'sunstone', 'small', 'salvage-sunstone'),
      P('te-u10', -16, -34, 'sunstone', 'small', 'salvage-sunstone'),
      P('te-u11', 18, -49, 'sunstone', 'small', 'salvage-sunstone'),
      P('te-u12', -5, -63, 'sunstone', 'small', 'salvage-sunstone'),
      P('te-u13', 9, -50, 'sunstone', 'small', 'salvage-sunstone'),
      P('te-s1', -11, -53, 'scrap', 'large', 'crate'),
      P('te-s2', -8, -34, 'scrap', 'medium', 'crate'),
      P('te-s3', 22, -34, 'scrap', 'medium', 'crate'),
      P('te-s4', 22, -56, 'scrap', 'medium', 'crate'),
      P('te-s5', 29, -56, 'scrap', 'small', 'stone-block'),
      P('te-s6', 1, -44, 'scrap', 'small', 'crate'),
      P('te-s7', 23, -41, 'scrap', 'small', 'stone-block'),
    ],
    roads: [],
  },
  {
    id: 'glasshouse',
    n: 8,
    name: 'Glasshouse Gardens',
    type: 'grove',
    chunks: { x0: -4, x1: -3, z0: -2, z1: 0 },
    ring: 3,
    material: 'glass',
    landmark: { kind: 'greenhouse', name: 'Great Greenhouse', x: -50, z: -10 },
    keeper: 'fern',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds. #981: it
    // comes back as the Great Greenhouse wakes, so Fern's friends scene (script 44) is in their garden by the pond
    ponds: [{ x: -41, z: 2, w: 2, d: 3, wakes: true }],
    seam: { name: 'the Potting Sheds', x: -60, z: -28 },
    gate: { id: 'g-glasshouse', kind: 'bridge', cells: [[-36, 0], [-35, 0], [-34, 0], [-33, 0], [-36, 1], [-35, 1], [-34, 1], [-33, 1]], needs: { repair: { timber: 30, copper: 20, gears: 10 } }, blocked: 'The maker started this bridge for the hedgehogs and never finished it.', how: 'Bring 30 Timber, 20 Copper and 10 Gears to mend the bridge.' }, // #982: scene 40's prompt, worded so it says why
    patch: { name: 'The nursery beds', x: -46, z: 6, w: 4, d: 4 },
    caches: [
      { id: 'c-glasshouse-1', x: -63, z: 14 },
      { id: 'c-glasshouse-2', x: -34, z: -31 },
    ],
    pages: [
      { id: 'p-glasshouse-1', x: -56, z: 2 },
      { id: 'p-glasshouse-2', x: -40, z: -22 },
    ],
    lookout: { id: 'l-glasshouse', x: -48, z: -30 },
    level: 2,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [],
    piles: [
      P('gh-e1', -60, -32, 'seeds', 'large', 'broken-pot'),
      P('gh-e2', -36, -31, 'seeds', 'large', 'stump'),
      P('gh-e3', -62, -14, 'seeds', 'large', 'broken-pot'),
      P('gh-e4', -63, 12, 'seeds', 'large', 'stump'),
      P('gh-e5', -39, -18, 'seeds', 'large', 'stump'),
      P('gh-e6', -60, -1, 'seeds', 'medium', 'stump'),
      P('gh-e7', -51, -19, 'seeds', 'medium', 'broken-pot'),
      P('gh-e8', -52, 14, 'seeds', 'medium', 'broken-pot'),
      P('gh-e9', -50, -32, 'seeds', 'medium', 'broken-pot'),
      P('gh-e10', -50, -7, 'seeds', 'small', 'stump'),
      P('gh-e11', -63, -23, 'seeds', 'small', 'broken-pot'),
      P('gh-e12', -42, -10, 'seeds', 'small', 'broken-pot'),
      P('gh-e13', -34, -10, 'seeds', 'small', 'broken-pot'),
      P('gh-e14', -52, 1, 'seeds', 'small', 'stump'),
      P('gh-e15', -43, -32, 'seeds', 'small', 'stump'),
      P('gh-g1', -44, -25, 'glass', 'large', 'salvage-glass'),
      P('gh-g2', -45, 14, 'glass', 'large', 'salvage-glass'),
      P('gh-g3', -57, -26, 'glass', 'large', 'salvage-glass'),
      P('gh-g4', -51, -26, 'glass', 'large', 'salvage-glass'),
      P('gh-g5', -34, -25, 'glass', 'large', 'salvage-glass'),
      P('gh-g6', -57, -20, 'glass', 'medium', 'salvage-glass'),
      P('gh-g7', -45, -19, 'glass', 'medium', 'salvage-glass'),
      P('gh-g8', -55, -13, 'glass', 'medium', 'salvage-glass'),
      P('gh-g9', -63, -8, 'glass', 'medium', 'salvage-glass'),
      P('gh-g10', -57, -7, 'glass', 'small', 'salvage-glass'),
      P('gh-g11', -63, 5, 'glass', 'small', 'salvage-glass'),
      P('gh-g12', -57, 7, 'glass', 'small', 'salvage-glass'),
      P('gh-g13', -39, 14, 'glass', 'small', 'salvage-glass'),
      P('gh-g14', -42, -4, 'glass', 'small', 'salvage-glass'),
      P('gh-g15', -34, -4, 'glass', 'small', 'salvage-glass'),
      P('gh-s1', -39, -24, 'scrap', 'large', 'rubble-pile'),
      P('gh-s2', -34, -20, 'scrap', 'medium', 'stone-block'),
      P('gh-s3', -34, -15, 'scrap', 'medium', 'stone-block'),
      P('gh-s4', -50, -14, 'scrap', 'medium', 'crate'),
      P('gh-s5', -47, -2, 'scrap', 'small', 'crate'),
      P('gh-s6', -47, 3, 'scrap', 'small', 'crate'),
      P('gh-s7', -52, 6, 'scrap', 'small', 'stone-block'),
    ],
    roads: [],
  },
  {
    id: 'observatory',
    n: 9,
    name: 'Observatory Hill',
    type: 'rooftops',
    chunks: { x0: 2, x1: 4, z0: -5, z1: -3 },
    ring: 3,
    material: 'copper',
    landmark: { kind: 'observatory', name: 'Sky Observatory', x: 60, z: -66 },
    keeper: 'vega',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: 33, z: -45, w: 2, d: 3 }],
    seam: { name: 'the Lens Grinders', x: 72, z: -40 },
    gate: { id: 'g-observatory', kind: 'cliff', cells: [[33, -48]], needs: { ability: 'glide' }, blocked: 'The cliff\'s too high to climb.', how: 'Bloombot learns to glide at fountain step 4. Then glide over from the edge of the rooftops next door.' },
    patch: { name: 'The hilltop', x: 56, z: -74, w: 6, d: 4 },
    caches: [
      { id: 'c-observatory-1', x: 78, z: -79 },
      { id: 'c-observatory-2', x: 34, z: -78 },
    ],
    pages: [
      { id: 'p-observatory-1', x: 50, z: -36 },
      { id: 'p-observatory-2', x: 70, z: -56 },
    ],
    lookout: { id: 'l-observatory', x: 69, z: -70 },
    level: 3,
    // the summit (level 4) round the observatory, reached by a ramp from the south
    stamps: [{ x: 52, z: -76, w: 18, d: 17, level: 4 }],
    ramps: [{ x: 60, z: -59, w: 2, d: 3, dir: 'n', from: 3, to: 4, kind: 'ramp' }],
    ladders: [],
    perches: [],
    piles: [
      P('ob-c1', 78, -77, 'copper', 'large', 'salvage-copper'),
      P('ob-c2', 78, -36, 'copper', 'large', 'salvage-copper'),
      P('ob-c3', 55, -79, 'copper', 'large', 'salvage-copper'),
      P('ob-c4', 68, -57, 'copper', 'large', 'salvage-copper'),
      P('ob-c5', 36, -78, 'copper', 'large', 'salvage-copper'),
      P('ob-c6', 61, -34, 'copper', 'medium', 'salvage-copper'),
      P('ob-c7', 53, -64, 'copper', 'medium', 'salvage-copper'),
      P('ob-c8', 37, -66, 'copper', 'medium', 'salvage-copper'),
      P('ob-c9', 56, -49, 'copper', 'medium', 'salvage-copper'),
      P('ob-c10', 66, -79, 'copper', 'small', 'salvage-copper'),
      P('ob-c11', 64, -68, 'copper', 'small', 'salvage-copper'),
      P('ob-c12', 67, -46, 'copper', 'small', 'salvage-copper'),
      P('ob-c13', 50, -34, 'copper', 'small', 'salvage-copper'),
      P('ob-c14', 74, -67, 'copper', 'small', 'salvage-copper'),
      P('ob-c15', 78, -57, 'copper', 'small', 'salvage-copper'),
      P('ob-u1', 77, -47, 'sunstone', 'large', 'salvage-sunstone'),
      P('ob-u2', 45, -79, 'sunstone', 'large', 'salvage-sunstone'),
      P('ob-u3', 44, -57, 'sunstone', 'large', 'salvage-sunstone'),
      P('ob-u4', 45, -71, 'sunstone', 'large', 'salvage-sunstone'),
      P('ob-u5', 69, -38, 'sunstone', 'large', 'salvage-sunstone'),
      P('ob-u6', 42, -34, 'sunstone', 'medium', 'salvage-sunstone'),
      P('ob-u7', 33, -58, 'sunstone', 'medium', 'salvage-sunstone'),
      P('ob-u8', 33, -34, 'sunstone', 'medium', 'salvage-sunstone'),
      P('ob-u9', 48, -45, 'sunstone', 'medium', 'salvage-sunstone'),
      P('ob-u10', 52, -72, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-u11', 44, -64, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-u12', 60, -61, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-u13', 51, -57, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-u14', 57, -42, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-u15', 72, -79, 'sunstone', 'small', 'salvage-sunstone'),
      P('ob-s1', 70, -73, 'scrap', 'large', 'crate'),
      P('ob-s2', 33, -72, 'scrap', 'medium', 'rubble-pile'),
      P('ob-s3', 60, -55, 'scrap', 'medium', 'rubble-pile'),
      P('ob-s4', 63, -40, 'scrap', 'medium', 'rubble-pile'),
      P('ob-s5', 44, -51, 'scrap', 'small', 'stone-block'),
      P('ob-s6', 42, -40, 'scrap', 'small', 'rubble-pile'),
      P('ob-s7', 50, -79, 'scrap', 'small', 'stone-block'),
    ],
    roads: [],
  },
  {
    // E21.25: a downtown of five glass towers on a raised plateau (the towers themselves land with #352)
    id: 'spireHeights',
    n: 10,
    name: 'Spire Heights',
    type: 'downtown',
    chunks: { x0: -5, x1: -2, z0: -6, z1: -3 },
    ring: 3,
    material: 'gears',
    landmark: { kind: 'spire', name: 'Solar Spire', x: -50, z: -66 },
    keeper: 'atlas',
    // E23.5.4.6: a small silted pond beside the Keeper's garden: it fills once restored, and waters the beds
    ponds: [{ x: -27, z: -40, w: 2, d: 3 }],
    seam: { name: 'the Foundry Vaults', x: -70, z: -50 },
    gate: { id: 'g-spireHeights', kind: 'climb', cells: [[-24, -33], [-23, -33]], skybridge: { x: -23, z: -33, turn: 90, scale: 0.75 }, needs: { ability: 'climb' }, blocked: 'A fallen skybridge blocks the avenue.', how: 'Bloombot learns to climb at the fountain\'s third step.' },
    patch: { name: 'Spire Square', x: -54, z: -58, w: 8, d: 4 },
    caches: [
      { id: 'c-spireHeights-1', x: -79, z: -90 },
      { id: 'c-spireHeights-2', x: -20, z: -92 },
    ],
    pages: [
      { id: 'p-spireHeights-1', x: -40, z: -40 },
      { id: 'p-spireHeights-2', x: -70, z: -80 },
    ],
    lookout: { id: 'l-spireHeights', x: -30, z: -60 },
    level: 2,
    stamps: [],
    ramps: [],
    ladders: [],
    perches: [],
    piles: [
      P('sh-g1', -77, -91, 'gears', 'large', 'salvage-gears'),
      P('sh-g2', -41, -92, 'gears', 'large', 'salvage-gears'),
      P('sh-g3', -79, -56, 'gears', 'large', 'salvage-gears'),
      P('sh-g4', -54, -66, 'gears', 'large', 'salvage-gears'),
      P('sh-g5', -18, -92, 'gears', 'large', 'salvage-gears'),
      P('sh-g6', -61, -33, 'gears', 'medium', 'salvage-gears'),
      P('sh-g7', -33, -71, 'gears', 'medium', 'salvage-gears'),
      P('sh-g8', -59, -92, 'gears', 'medium', 'salvage-gears'),
      P('sh-g9', -79, -38, 'gears', 'medium', 'salvage-gears'),
      P('sh-g10', -79, -74, 'gears', 'small', 'salvage-gears'),
      P('sh-g11', -58, -50, 'gears', 'small', 'salvage-gears'),
      P('sh-g12', -18, -77, 'gears', 'small', 'salvage-gears'),
      P('sh-g13', -18, -61, 'gears', 'small', 'salvage-gears'),
      P('sh-g14', -39, -56, 'gears', 'small', 'salvage-gears'),
      P('sh-g15', -60, -79, 'gears', 'small', 'salvage-gears'),
      P('sh-s1', -45, -43, 'scrap', 'large', 'rubble-pile'),
      P('sh-s2', -30, -92, 'scrap', 'medium', 'rubble-pile'),
      P('sh-s3', -44, -79, 'scrap', 'medium', 'crate'),
      P('sh-s4', -68, -68, 'scrap', 'medium', 'crate'),
      P('sh-s5', -34, -82, 'scrap', 'small', 'stone-block'),
      P('sh-s6', -44, -69, 'scrap', 'small', 'crate'),
      P('sh-s7', -28, -61, 'scrap', 'small', 'stone-block'),
    ],
    roads: [{ x: -24, z: -96, w: 2, d: 64 }],
  },
];

// ───────────── E23.8.1 (#399): region strengths ─────────────

/**
 * A region's natural strength, as well as its E21 material: the reason to link regions together. A machine that
 * matches a strength gives that much more output when it stands in the region (see `strengthAt` in
 * core/RegionStrengths). `shelter` and `water` read as yes/no: greenhouses ignore weather, springs refill for free.
 */
export type StrengthKind = 'wind' | 'tide' | 'sun' | 'soil' | 'water' | 'machinery' | 'salvage' | 'shelter' | 'trade';

/** Starting value: about 1.5× output for a matching machine in its strength region. */
export const STRENGTH_BONUS = 1.5;

export const REGION_STRENGTHS: Record<RegionId, { strengths: Partial<Record<StrengthKind, number>>; text: string }> = {
  mastRow: { strengths: { wind: STRENGTH_BONUS }, text: 'Wind' },
  oldMarket: { strengths: { trade: STRENGTH_BONUS }, text: 'Trade: swap materials, buy seeds' },
  saltwind: { strengths: { wind: 1.75, tide: STRENGTH_BONUS }, text: 'Wind and tide: the strongest wind' },
  elderGrove: { strengths: { soil: STRENGTH_BONUS }, text: 'Fertile soil: faster crops, more Greens' },
  cistern: { strengths: { water: STRENGTH_BONUS }, text: 'Water: springs refill for free' },
  clockPlaza: { strengths: { machinery: STRENGTH_BONUS }, text: 'Machinery' },
  terraces: { strengths: { sun: STRENGTH_BONUS }, text: 'Sun: more solar on the roofs' },
  glasshouse: { strengths: { shelter: STRENGTH_BONUS }, text: 'Shelter: greenhouses ignore weather' },
  observatory: { strengths: { sun: STRENGTH_BONUS, wind: STRENGTH_BONUS }, text: 'Sun and wind' },
  spireHeights: { strengths: { salvage: STRENGTH_BONUS }, text: 'Scrap and metals: the richest salvage' },
};

/**
 * Which machines a strength boosts. Machine ids are the E23 build ids; several belong to sessions still landing
 * (power, water, farm, crafting), so this is a plain lookup they can extend. A machine not listed has no strength.
 */
export const STRENGTH_MACHINES: Record<StrengthKind, string[]> = {
  wind: ['windTurbine', 'turbineField'],
  tide: ['tidalPump', 'desalinationPlant'],
  sun: ['solar', 'largeSolar'],
  soil: ['planter', 'orchard', 'floodedBed', 'roofGarden', 'beehive'],
  water: ['pump', 'reservoir', 'largeReservoir', 'gravityFeed', 'spring'],
  machinery: ['craftingTable', 'assembler', 'motor', 'bioDigester', 'mulcher'],
  salvage: ['salvage'],
  shelter: ['greenhouse', 'mushroomLog'],
  trade: ['trade'],
};

// ───────────── E21.26: the island ─────────────

export type CoastKind = 'cliff' | 'rocky' | 'beach';

/**
 * The island's coastline, per edge: what kind of shore and how many tiles of each outer chunk are sea. Sea cliffs
 * in the north (under Spire Heights and Observatory Hill), rocky shore east and west, beaches in the south. The bay
 * (z ≥ 3, x ≤ 1) has its own shore: Saltwind Beach.
 */
export const COAST: Record<'north' | 'south' | 'east' | 'west', { kind: CoastKind; band: number }> = {
  north: { kind: 'cliff', band: 3 },
  east: { kind: 'rocky', band: 3 },
  west: { kind: 'rocky', band: 3 },
  south: { kind: 'beach', band: 4 },
};

/**
 * E21.26: the Landing. A new old-city game starts on this jetty on Saltwind Beach, at the foot of the beach below the
 * park's south steps, facing north toward the park (the boat arrival cinematic comes with #353).
 */
export const LANDING = {
  /** 3 × 4 tiles: the jetty model at half size, so its planks and rope posts suit bloombot (0.85 m) */
  jetty: { x: 7, z: 45, w: 3, d: 4 } as CellRect,
  /**
   * The jetty model's turn about +Y. The model runs 8 m along its +X, with the rope rail across its +X end; −π/2 sends
   * that end south (+z), out to sea, so the open end meets the beach and its side ropes run along the walkway's edges
   * (at π/2 it was backwards: the end rail crossed the planks at the beach, where bloombot starts).
   */
  jettyYaw: -Math.PI / 2,
  spawn: [8.5, 45.5] as [number, number],
  /** radians, 0 = +z (south): π faces north, up the beach to the park */
  facing: Math.PI,
  /**
   * #975: his first page (data/journal FIRST_PAGE) on its post at the foot of the jetty, on the sand just west of the
   * planks, beside the way off them (the first pile stands straight ahead at 8, 44). It used to stand in the park.
   */
  page: { id: 'p-park-1', x: 6, z: 44 } as SpotDef,
  /**
   * the follow camera's turn (degrees) on a new game's first frame: a little west of straight behind, so Bloombot
   * stands clear beside the first crate with the park ahead, no rope post across it
   */
  cameraYaw: -29,
};

/** The park's set pieces (chunk 0, 0). The first pile stands right in front of bloombot when it wakes. */
export const PARK_SET = {
  /** E21.12: 60 Scrap and 18 Seeds (see data/salvage LOOSE_YIELD) */
  piles: [
    P('pk-s1', 8, 9, 'scrap', 'small', 'rubble-pile'),
    P('pk-s2', 13, 5, 'scrap', 'small', 'crate'),
    P('pk-s3', 12, 11, 'scrap', 'medium', 'rubble-pile'),
    P('pk-s4', 5, 2, 'scrap', 'medium', 'stone-block'),
    P('pk-s5', 13, 14, 'scrap', 'large', 'rubble-pile'),
    P('pk-e1', 11, 13, 'seeds', 'small', 'broken-pot'),
    P('pk-e2', 3, 15, 'seeds', 'small', 'broken-pot'),
    P('pk-e3', 14, 1, 'seeds', 'small', 'stump'),
  ],
  /** E21.11: the ruined shed, north-west of the fountain (3 × 3; its door faces the fountain, on the south-east) */
  shed: { x: 2, z: 2, size: 3, door: [4, 5] as [number, number] },
  /**
   * #783: the workbench, outside against the house's east wall from the first day (crafting is no longer done in the
   * house). It is one square; its front (the drawer and the tools) faces east, so Bloombot walks up from the path.
   * An older save gets it here too, or on the nearest free square beside the house (gameplay/CraftBench).
   */
  bench: { x: 5, z: 3 },
  level: 1,
  /** broad steps down to the beach through the south gate */
  ramps: [{ x: 6, z: 14, w: 4, d: 2, dir: 's', from: 1, to: 0, kind: 'stair' }] as RampDef[],
  pages: [
    // #975: his first note no longer waits here at the top of the beach steps (4, 13): it is at the jetty (LANDING.page)
    { id: 'p-park-2', x: 14, z: 9 },
  ] as SpotDef[],
};

/** The arrival pages' posts: his first note at the jetty, then the park's (all count as the park's for seed finds). */
export const ARRIVAL_PAGES: SpotDef[] = [LANDING.page, ...PARK_SET.pages];

/**
 * #925: where Bloombot digs Stone and Sand. A dig spot is a pile that never goes away (data/salvage DIG): dug out, it
 * fills again within minutes. Sand on Saltwind Beach (open from the start, just below the park's south steps), Stone
 * in fallen rubble at the top of the beach, then an old quarry face, broken paving and a spoil heap in the regions
 * past the first hedges. Placed on open, reachable ground (scripts: the same rules as place-region-piles).
 */
const D = (id: string, x: number, z: number, material: 'stone' | 'sand', dig: DigKind): PileDef => ({ id, x, z, material, size: 'medium', model: `dig-${dig}`, dig });

export const DIG_SPOTS: PileDef[] = [
  // Saltwind Beach, open from the start: rubble from the old sea wall at the top of the beach, west of the steps,
  // and soft sand to either side of the walk up from the jetty (kept off it)
  // Stay on the flat shoulder. At x=3 the beach falls between two cliffs.
  D('dg-rubble1', 5, 18, 'stone', 'rubble'),
  D('dg-sand1', 6, 21, 'sand', 'shore'),
  D('dg-sand2', -5, 21, 'sand', 'shore'),
  D('dg-sand3', 12, 28, 'sand', 'shore'),
  // past the first hedges (open once the fountain wakes): an old quarry face in Mast Row, broken paving in the
  // Old Market, both a few steps past the hedge from the park
  D('dg-quarry1', 6, -6, 'stone', 'quarry'),
  D('dg-paving1', 19, 5, 'stone', 'paving'),
  // further out: a spoil heap in the Cistern basin
  D('dg-spoil1', 40, 40, 'stone', 'spoil'),
];

// ───────────── §8 Keepers ─────────────

export type RewardId = 'beacons' | 'trade' | 'lockBridge' | 'seedsDouble' | 'waterCap' | 'helpersFast' | 'energyCap' | 'heartSeed' | 'starLens' | 'lifts';

export interface KeeperDef {
  id: string;
  name: string;
  region: RegionId;
  /** where it sleeps (near the region's entrance) */
  x: number;
  z: number;
  /** bloombot's model, tinted */
  tint: string;
  /** the one prop it carries (a model name) */
  prop: string;
  request1: MaterialCost;
  landmark: MaterialCost;
  reward: RewardId;
  rewardText: string;
  /** speech bubbles, one to three lines each */
  say: {
    asleep: string[];
    stirred: string[];
    woke: string[];
    request1: string[];
    request2: string[];
    landmark: string[];
    settled: string[];
  };
}

export const KEEPERS: KeeperDef[] = [
  {
    id: 'pylon', name: 'Pylon', region: 'mastRow', x: 10, z: -4, tint: '#d08a4c', prop: 'copper-pipe',
    request1: { seeds: 8 }, landmark: { copper: 20, scrap: 10 }, reward: 'beacons', rewardText: 'Every landmark beacon shows on the minimap',
    say: {
      asleep: ['Slumped against a lamp post. Stand close and press {pulse} to stir them.'],
      // #981: the script's stirred line (scene 7); the how-to sentence after it stays
      stirred: ["…bzzt… signal's low… bring me five of the same thing from your backpack… five Scrap, or five Seeds… any one kind will do… and I'm up, I'm up…",'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Pylon, signal keeper of Mast Row! You woke me!'],
      request1: ["Could you bring me 8 Seeds? The broken pots round the fountain have them. I'd like to plant the verges."],
      request2: ['The old tram stop up the street was the busiest spot on it.', 'Press {pulse} on the ground around it until every bit is green.'],
      landmark: ['The Signal Mast is ready to sing.', 'Bring 20 Copper and 10 Scrap to the mast to wake it.'],
      settled: ['Every big landmark shows a light on your map now. Go and find them.'],
    },
  },
  {
    id: 'tally', name: 'Tally', region: 'oldMarket', x: 19, z: 10, tint: '#7fb8c4', prop: 'lantern',
    request1: { timber: 10 }, landmark: { glass: 20, timber: 10 }, reward: 'trade', rewardText: 'Tally trades any 3 of one material for 1 of another',
    say: {
      asleep: ['Asleep behind a broken stall. Stand close and press {pulse} to stir them.'],
      // #981: the script's stirred line (scene 11); the how-to sentence after it stays
      stirred: ["…stock's low… the market's low on everything… five of the same thing from your backpack, that's my price… five Scrap, say, or five Seeds… any one kind…", 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Tally, keeper of the Old Market. Everything here had a price.'],
      request1: ["The stalls need mending. 10 Timber, please: the driftwood on the beach will do. I'll put it on your account."],
      // #981: the script's line when the Timber is handed in (scene 11), in two bubbles' worth of lines
      request2: ["Thank you. Now, could you bring the market square back to life? Pulse the dead ground until it's green.", "I'd like to count bees there. I counted customers for forty years, so bees should be easy."],
      landmark: ['The Market Hall can open its doors.', 'Bring 20 Glass and 10 Timber to the hall to wake it.'],
      // #981: the trade, as the script's Market Hall scene says it (scene 13)
      settled: ["And if you're ever short of something, come and see me.", "Bring me three of anything, and I'll swap them for one of whatever you need. I still like a trade."],
    },
  },
  {
    id: 'tide', name: 'Tide', region: 'saltwind', x: 10, z: 19, tint: '#5f9ec0', prop: 'barrel',
    request1: { copper: 10 }, landmark: { timber: 20, copper: 10 }, reward: 'lockBridge', rewardText: 'The sea comes back into the canal below the lock, and the bridge goes up',
    say: {
      asleep: ['A robot lies half buried in the sand, facing the sea.'],
      // #981: the script's stirred line (scene 15); the how-to sentence after it stays
      stirred: ['…stiff… so stiff… five of the same thing, from your backpack… five Scrap… or five Seeds… any one kind… would loosen my joints…', 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Tide, keeper of Saltwind Beach. I kept the Sea Lock.'],
      request1: ["The lock's hinges are gone. 10 Copper, please. Try the street with the tall mast."],
      request2: ['Pulse the ground along the boardwalk green again, so the beach can be walked.'],
      landmark: ['The Sea Lock is ready to work again.', 'Bring 20 Timber and 10 Copper to the lock gates to wake it.'],
      // #981: the bridge, as the script's Sea Lock scene says it (scene 17)
      settled: ['The canals are full and the bridge is up. Cross it to reach the square with the big clock.'],
    },
  },
  {
    id: 'moss', name: 'Moss', region: 'elderGrove', x: -4, z: 10, tint: '#7aa05a', prop: 'planter-pot',
    request1: { glass: 10 }, landmark: { seeds: 20, biomass: 40 }, reward: 'seedsDouble', rewardText: 'Loose Seeds piles give double',
    say: {
      asleep: ['Curled up in the dead leaves. Stand close and press {pulse} to stir them.'],
      stirred: ['…five of the same thing, for breakfast… from your backpack… five Seeds would be nice… or five Scrap… any one kind, really… is it breakfast…', 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Moss, keeper of Elder Grove. Mm. Good morning.'],
      request1: ['The seedlings need cloches. 10 Glass, if you would. The old market stalls have some.'],
      request2: ['Pulse the ring of stumps green again. That\'s where the grove began.'],
      landmark: ['Bring 20 Seeds and 40 Greens to the big old tree to wake it.'],
      settled: ['Seed piles give you twice as many Seeds now.'],
    },
  },
  {
    id: 'sluice', name: 'Sluice', region: 'cistern', x: 38, z: 37, tint: '#6a8fb0', prop: 'dry-drain',
    request1: { gears: 12 }, landmark: { clay: 30, copper: 15 }, reward: 'waterCap', rewardText: 'Water Condensers fill twice as fast',
    say: {
      asleep: ['Asleep on the rim of a dry basin. Stand close and press {pulse} to stir them.'],
      // #981: the script's stirred line (scene 25); the how-to sentence after it stays
      stirred: ['…dry… it\'s all dry… could you bring me five of the same thing from your backpack? Five Scrap, or five Seeds? Any one kind… sorry…', 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Sluice, keeper of Cistern Basin. Is that rain? There’s never any rain.'],
      request1: ['The valves are seized. 12 Gears, please, from the square with the big clock. Sorry. Please.'],
      request2: ['Pulse the spillway green again, so the water has somewhere to go.'],
      landmark: ['Bring 30 Clay and 15 Copper to the old cistern to wake it.'],
      settled: ['Your Water Condensers fill twice as fast now.'],
    },
  },
  {
    id: 'tock', name: 'Tock', region: 'clockPlaza', x: 52, z: 8, tint: '#c4a85a', prop: 'vent',
    request1: { glass: 12 }, landmark: { gears: 30, glass: 15 }, reward: 'helpersFast', rewardText: 'Helpers work 25% faster',
    say: {
      asleep: ['Frozen mid-step by the bridge. Stand close and press {pulse} to stir them.'],
      // #981: the script's stirred line (scene 29); the how-to sentence after it stays
      stirred: ['…tick… wound down… five of the same thing from your backpack, to wind me up… five Scrap, five Seeds, any one kind… promptly, please…', 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ["Tock, keeper of Clock Plaza. You're late. The clock stopped at twenty past four."],
      request1: ['The clock face is shattered. 12 Glass, please. The old market stalls have it.'],
      request2: ['Pulse the plaza round the tower green again.'],
      landmark: ['Bring 30 Gears and 15 Glass to the clock tower to wake it.'],
      settled: ['Your drones and Cultivators work faster now.'],
    },
  },
  {
    id: 'gable', name: 'Gable', region: 'terraces', x: 10, z: -36, tint: '#b07a8a', prop: 'planter-trough',
    request1: { clay: 15 }, landmark: { sunstone: 30, gears: 15 }, reward: 'energyCap', rewardText: 'Batteries hold twice as much',
    say: {
      asleep: ['Asleep against a chimney. Stand close and press {pulse} to stir them.'],
      // #981: the script's stirred line (scene 33); the how-to sentence after it stays
      stirred: ["…someone up here?… hand us five of the same thing from your backpack… five Scrap, five Seeds, any one kind… and I'll get up… mind the edge…","Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again."],
      woke: ['Gable, keeper of The Terraces! Mind the edge.'],
      request1: ['The roof beds need clay. 15 Clay, please, from the dry basin by the water.'],
      request2: ['Pulse the roof garden green again.'],
      landmark: ['Bring 30 Sunstone and 15 Gears to the core on the roof to wake it.'],
      settled: ['Your batteries hold twice as much now.'],
    },
  },
  {
    id: 'fern', name: 'Fern', region: 'glasshouse', x: -38, z: 4, tint: '#5aa07a', prop: 'planter-bed',
    request1: { sunstone: 15 }, landmark: { glass: 40, seeds: 40, clay: 20 }, reward: 'heartSeed', rewardText: 'The Heart Seed',
    say: {
      asleep: ['Asleep among cracked glass. Stand close and press {pulse} to stir them.'],
      stirred: ["…oh… cold… could you bring me five of the same thing from your backpack… five Seeds, or five Scrap… any one kind… if you've got them…", "Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again."],
      woke: ['Fern, keeper of the Glasshouse Gardens. Hello. Sorry. Hello.'],
      request1: ['The heaters need light. 15 Sunstone, please. It glints on the beach and up on the roofs.'],
      request2: ['Pulse the nursery beds green again.'],
      landmark: ['Bring 40 Glass, 40 Seeds and 20 Clay to the big greenhouse to wake it.'],
      settled: ['Take the Heart Seed to the fountain.'],
    },
  },
  {
    id: 'vega', name: 'Vega', region: 'observatory', x: 36, z: -46, tint: '#8a7ac4', prop: 'satellite-dish',
    request1: { glass: 20 }, landmark: { sunstone: 40, copper: 30, gears: 20 }, reward: 'starLens', rewardText: 'The Star Lens; buried boxes show on the map',
    say: {
      asleep: ['Staring at the sky, not moving. Stand close and press {pulse} to stir them.'],
      stirred: ["…is someone down there?… bring me five of the same thing from your backpack… five Scrap… five Glass… any one kind… and I'll wake up and look down…", 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Vega, keeper of Observatory Hill.'],
      request1: ['The telescope needs lenses. 20 Glass, please. The old market stalls have it.'],
      request2: ['Pulse the hilltop green again.'],
      landmark: ['Bring 40 Sunstone, 30 Copper and 20 Gears to the observatory dome to wake it.'],
      settled: ['Take the Star Lens. Buried boxes show on your map now: go and dig them up.'],
    },
  },
  {
    id: 'atlas', name: 'Atlas', region: 'spireHeights', x: -24, z: -36, tint: '#9aa6b8', prop: 'lamp-post',
    request1: { clay: 20 }, landmark: { glass: 40, gears: 30, sunstone: 20 }, reward: 'lifts', rewardText: 'Every tower lift runs; the Spire\'s top becomes a travel point',
    say: {
      asleep: ['Tall, and asleep under a fallen skybridge. Stand close and press {pulse} to stir them.'],
      // #981: the script's sleepy line (scene 49); the how-to after it stays
      stirred: ['…heavy… so heavy… five of the same thing from your backpack… five Scrap, five Stone… any one kind… and I\'ll stand up…', 'Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to talk to me again.'],
      woke: ['Atlas, keeper of Spire Heights. I ran the lifts.'],
      request1: ['The planters on the terraces are bare. 20 Clay, please, from the dry basin by the water.'],
      request2: ['Pulse the square at the foot of the towers green again.'],
      landmark: ['Bring 40 Glass, 30 Gears and 20 Sunstone to the solar spire to wake it.'],
      settled: ['Every lift runs again. Step into one to ride to the top.'],
    },
  },
];

// ───────────── §10 caches, blueprints, keepsakes, pages ─────────────

/** One blueprint per region, in map order. */
export const BLUEPRINTS: { id: string; name: string; region: RegionId }[] = [
  { id: 'networks', name: 'Power line plans', region: 'mastRow' },
  { id: 'fog', name: 'Fog-clearing plans', region: 'oldMarket' },
  { id: 'pulse3', name: 'Pulse, level 3', region: 'saltwind' },
  { id: 'machines3', name: 'Machines, level 3', region: 'elderGrove' },
  { id: 'drones3', name: 'Drones, level 3', region: 'cistern' },
  { id: 'storage3', name: 'Storage, level 3', region: 'clockPlaza' },
  { id: 'salvageLore', name: 'Salvage Lore (piles refill twice as fast)', region: 'terraces' },
  { id: 'packFrame', name: 'Pack Frame (Bloombot carries 40 more of each thing)', region: 'glasshouse' },
  { id: 'sprintServos', name: 'Sprint Servos (Bloombot hovers along faster)', region: 'observatory' },
  { id: 'longGlide', name: 'Long Glide (glides from a tower top reach twice as far)', region: 'spireHeights' },
];

/** One keepsake decoration per region (existing models). */
export const KEEPSAKES: { id: string; name: string; model: string; region: RegionId }[] = [
  { id: 'ks-mast', name: 'Tram sign', model: 'keepsake-tram-sign', region: 'mastRow' },
  { id: 'ks-market', name: 'Market scales', model: 'keepsake-scales', region: 'oldMarket' },
  { id: 'ks-beach', name: 'Ship\'s bell', model: 'keepsake-ship-bell', region: 'saltwind' },
  { id: 'ks-grove', name: 'Acorn lamp', model: 'keepsake-acorn-lamp', region: 'elderGrove' },
  { id: 'ks-cistern', name: 'Water jug', model: 'keepsake-water-jug', region: 'cistern' },
  { id: 'ks-clock', name: 'Cuckoo clock', model: 'keepsake-cuckoo-clock', region: 'clockPlaza' },
  { id: 'ks-roofs', name: 'Weathercock', model: 'keepsake-weathercock', region: 'terraces' },
  { id: 'ks-glass', name: 'Terrarium', model: 'keepsake-terrarium', region: 'glasshouse' },
  { id: 'ks-observatory', name: 'Orrery', model: 'keepsake-orrery', region: 'observatory' },
  { id: 'ks-spire', name: 'Lift dial', model: 'keepsake-lift-dial', region: 'spireHeights' },
];

/** E23.9.1: the journal's pages live in data/journal (book order, by stage); the posts are placed above. */
export { PAGES } from './journal';

// ───────────── §11 the house ─────────────

export interface HouseLevel {
  level: number;
  name: string;
  delivery: MaterialCost;
  /** inside, tiles a side */
  room: number;
  /** decorations allowed inside */
  decor: number;
  gives: string[];
}

/**
 * #782: the house grows one level at a time, each a delivery handed in at its door (a bit at a time; part deliveries
 * are saved), from the fountain's first step on (the step that gives "the house plot"). Before that it is the ruined
 * shed, with no inside. `room` is the inside's size and `decor` how many decorations it holds.
 */
export const HOUSE_GROWTH = {
  /** the fountain step from which the house can be mended */
  opensAtStep: 1,
  /** the level that lets Bloombot go home from anywhere (the Home's "Travel home from anywhere", in the menu) */
  goHomeLevel: 4,
};

/** #782: a piece of furniture inside the house (cells from the room's north-west corner; `w` × `d` cells). */
export interface HouseFurniture {
  id: 'bed' | 'chest' | 'radio' | 'shelf' | 'desk' | 'stove' | 'counter' | 'table' | 'fireplace' | 'nook';
  name: string;
  /** what {interact} does at it, as the prompt says it ("Sleep", "Open"); none for a piece that is only there to look at */
  verb?: string;
  /** the level it arrives at */
  level: number;
  x: number;
  z: number;
  /** its footprint, as it stands now (a quarter turn swaps them) */
  w: number;
  d: number;
  /** #875: quarter turns from how it is drawn by default (0 at its level's own spot) */
  rot: number;
  /** #875: built into the house (the fireplace: its chimney is in the wall): it can't be moved */
  fixed?: boolean;
}

/** #860: a room of the house: the main room is the whole floor less the others (cells from the north-west corner). */
export interface HouseRoom {
  id: 'main' | 'kitchen' | 'bedroom';
  /** as a sentence says it ("the kitchen") */
  name: string;
  /** the level it arrives at */
  level: number;
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * #860: a straight inner wall standing on the cells' edges. `axis` 'x' runs along x on the line z = `at` (between rows
 * at − 1 and at), from cell `from` up to `to` (not included); 'z' runs along z on the line x = `at`. `door` is the
 * cell along it left open as the doorway.
 */
export interface HouseWall {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  door?: number;
  /** the level it arrives at */
  level: number;
}

/**
 * #782: the inside of the house: a room of `room` × `room` floorboards (HOUSE), drawn far above the park and shown
 * only while Bloombot is in it. The door is in the middle of the south wall; furniture stands along the north wall
 * and the side walls, placed from the room's size so each level's bigger room keeps the same shape.
 */
export const HOUSE_INSIDE = {
  layer: 'house',
  /** world position of the room's north-west cell: high over the park, above where birds and clouds go, out of sight */
  origin: [0, 400, 0] as [number, number, number],
  /** the floor's thickness under the cells (the slab tops sit at origin + height + SLAB_TOP) */
  height: 0,
  /** the walls' height (metres): Bloombot is 0.85 m */
  wall: 2.2,
};

/**
 * #782: the House's fenced garden (level 3 on): the strip of lawn west of the house, open on its east side to the
 * path by the door (clear of the crafting bench by the door, #783). Decorations go in it like anywhere green.
 */
export const HOUSE_GARDEN = { x: 0, z: 2, w: 2, d: 4, gate: 'e' as const, level: 3 };

/**
 * #782 / #860: where each piece stands at each level (cells from the room's north-west corner, by level 1 … 4). The
 * Shed and the Cottage keep the spots they always had. From the House on, the kitchen fills the north-west corner, so
 * the bed, the radio and the desk move along; at the Home the bed and the chest go into the bedroom.
 */
const FURNITURE: (Omit<HouseFurniture, 'x' | 'z' | 'rot'> & { at: ([number, number] | undefined)[] })[] = [
  { id: 'bed', name: 'the bed', verb: 'Sleep', level: 1, w: 1, d: 2, at: [[0, 0], [0, 0], [5, 0], [11, 0]] },
  { id: 'radio', name: 'the radio', verb: 'Listen to', level: 1, w: 1, d: 1, at: [[2, 0], [3, 0], [7, 0], [5, 0]] },
  { id: 'chest', name: 'the chest', verb: 'Open', level: 1, w: 1, d: 1, at: [[5, 0], [7, 0], [9, 0], [8, 0]] },
  { id: 'shelf', name: 'the keepsake shelf', verb: 'Look at', level: 2, w: 1, d: 2, at: [undefined, [7, 2], [9, 2], [11, 7]] },
  { id: 'desk', name: 'the journal desk', verb: 'Read', level: 2, w: 1, d: 1, at: [undefined, [0, 3], [0, 6], [0, 6]] },
  // #858: the kitchen (the House on): a stove in its corner and a counter along its back wall, a table with four chairs
  { id: 'stove', name: 'the stove', verb: 'Cook at', level: 3, w: 1, d: 1, at: [undefined, undefined, [0, 0], [0, 0]] },
  { id: 'counter', name: 'the kitchen counter', level: 3, w: 2, d: 1, at: [undefined, undefined, [1, 0], [1, 0]] },
  { id: 'table', name: 'the kitchen table', level: 3, w: 2, d: 2, at: [undefined, undefined, [0, 2], [0, 2]] },
  // #859: the Home's main room: a fireplace on the west wall to sit by (Charge comes back quicker there), between the
  // journal desk and a window, and a reading nook in the south-east corner (an armchair, a standing lamp and a low
  // bookcase under the window) for reading the journal's pages again
  { id: 'fireplace', name: 'the fire', verb: 'Sit by', level: 4, w: 1, d: 2, fixed: true, at: [undefined, undefined, undefined, [0, 7]] },
  { id: 'nook', name: 'the reading nook', verb: 'Read in', level: 4, w: 2, d: 2, at: [undefined, undefined, undefined, [10, 10]] },
];

/**
 * #843: how high each piece of furniture reaches up a wall it stands against (m above the floor), as HouseArt draws it:
 * a wall piece hung on that square's stretch of wall must start above it (the bed's headboard, the counter's tiles,
 * the stove's flue and the fireplace's chimney breast, which goes up to the ceiling).
 */
export const FURNITURE_TOP: Record<HouseFurniture['id'], number> = { bed: 0.75, radio: 0.6, chest: 0.55, shelf: 1.65, desk: 0.8, stove: 2.1, counter: 1.25, table: 0.9, fireplace: 2.2, nook: 0.9 };

/** #782: the room's furniture at a level (each piece from the level it arrives at). */
export function houseFurniture(level: number): HouseFurniture[] {
  if (!HOUSE[level - 1]) return [];
  return FURNITURE.flatMap(({ at, ...f }) => {
    const p = f.level <= level ? at[level - 1] : undefined;
    return p ? [{ ...f, x: p[0], z: p[1], rot: 0 }] : [];
  });
}

/**
 * #875: a piece of furniture moved to (`x`, `z`) and turned `rot` quarter turns: its footprint swaps on an odd turn.
 */
export function furnitureAt(f: HouseFurniture, x: number, z: number, rot: number): HouseFurniture {
  const base = FURNITURE.find((p) => p.id === f.id)!;
  const r = ((rot % 4) + 4) % 4;
  return { ...f, x, z, rot: r, w: r % 2 ? base.d : base.w, d: r % 2 ? base.w : base.d };
}

/** #875: a piece's footprint as drawn by default (before any turn): `w` × `d` cells. */
export function furnitureBase(id: HouseFurniture['id']): { w: number; d: number } {
  const b = FURNITURE.find((p) => p.id === id)!;
  return { w: b.w, d: b.d };
}

/**
 * #860: the rooms beyond the main one. The Shed and the Cottage are one room; the House adds a kitchen in the
 * north-west corner, and the Home a bedroom in the north-east one. Each keeps its cells as the house grows (the room
 * widens to the east and the south), so what was placed in the kitchen stays in the kitchen.
 */
export const HOUSE_ROOMS: HouseRoom[] = [
  { id: 'kitchen', name: 'the kitchen', level: 3, x: 0, z: 0, w: 4, d: 4 },
  { id: 'bedroom', name: 'the bedroom', level: 4, x: 8, z: 0, w: 4, d: 5 },
];

/** #860: the inner walls round those rooms, each with its doorway (on the south side, toward the camera). */
export const HOUSE_WALLS: HouseWall[] = [
  { axis: 'z', at: 4, from: 0, to: 4, level: 3 }, // the kitchen's east wall
  { axis: 'x', at: 4, from: 0, to: 4, door: 2, level: 3 }, // the kitchen's south wall, with its doorway
  { axis: 'z', at: 8, from: 0, to: 5, level: 4 }, // the bedroom's west wall
  { axis: 'x', at: 5, from: 8, to: 12, door: 10, level: 4 }, // the bedroom's south wall, with its doorway
];

/** #860: the rooms at a level, the main room (the rest of the floor) first. */
export function houseRooms(level: number): HouseRoom[] {
  const room = HOUSE[level - 1]?.room ?? 0;
  if (!room) return [];
  return [{ id: 'main', name: 'the main room', level: 1, x: 0, z: 0, w: room, d: room }, ...HOUSE_ROOMS.filter((r) => r.level <= level)];
}

/** #860: the inner walls standing at a level. */
export function houseWalls(level: number): HouseWall[] {
  return HOUSE[level - 1] ? HOUSE_WALLS.filter((w) => w.level <= level) : [];
}

/**
 * #860: is there a wall between two cells side by side (not the doorway)? Diagonal neighbours: see
 * HouseSystem.connected.
 */
export function houseWallBetween(level: number, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.abs(dx) + Math.abs(dz) !== 1) return false;
  const axis = dz ? 'x' : 'z';
  const line = dz ? Math.max(az, bz) : Math.max(ax, bx);
  const along = dz ? ax : az;
  return houseWalls(level).some((w) => w.axis === axis && w.at === line && along >= w.from && along < w.to && along !== w.door);
}

/** #860: the room a cell is in at a level (the main room for any cell outside the others). */
export function houseRoomAt(level: number, x: number, z: number): HouseRoom | undefined {
  const rooms = houseRooms(level);
  return rooms.slice(1).find((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d) ?? rooms[0];
}

/** #861: the pieces too tall for a window above them (a window there is left out). */
const TALL = new Set<string>(['shelf', 'fireplace']);

/**
 * #861: the room's windows, more as it widens. Along the back wall each room's stretch has its own (one every three
 * squares or so), none behind the radio; from the Cottage on, the side walls have them too (one every four squares),
 * clear of where an inner wall meets them and of anything tall against them. `along` is in cells along the wall.
 */
export function windowSpots(p: { room: number; level: number; furniture: HouseFurniture[]; walls: HouseWall[] }): { axis: 'z' | 'x'; at: number; along: number }[] {
  const R = p.room;
  const out: { axis: 'z' | 'x'; at: number; along: number }[] = [];
  const cuts = [0, ...p.walls.filter((w) => w.axis === 'z' && w.from === 0).map((w) => w.at), R].sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, c] = [cuts[i], cuts[i + 1]];
    const n = Math.max(1, Math.floor((c - a) / 3));
    for (let k = 0; k < n; k++) {
      const wx = a + ((c - a) * (k + 0.5)) / n;
      if (p.furniture.some((f) => f.z === 0 && wx >= f.x - 0.2 && wx <= f.x + f.w + 0.2 && (f.id === 'radio' || TALL.has(f.id)))) continue;
      out.push({ axis: 'z', at: 0, along: wx });
    }
  }
  if (p.level < 2) return out;
  for (const side of [0, R]) {
    const n = Math.floor(R / 4);
    const joins = p.walls.filter((w) => w.axis === 'x' && (side === 0 ? w.from === 0 : w.to === R)).map((w) => w.at);
    const col = side === 0 ? 0 : R - 1;
    for (let k = 0; k < n; k++) {
      const wz = (R * (k + 0.5)) / n;
      if (joins.some((j) => Math.abs(j - wz) < 0.6)) continue;
      if (p.furniture.some((f) => TALL.has(f.id) && col >= f.x && col < f.x + f.w && wz >= f.z - 0.2 && wz <= f.z + f.d + 0.2)) continue;
      out.push({ axis: 'x', at: side, along: wz });
    }
  }
  return out;
}

/**
 * #861: the lamps on the back walls (cells from the room's north-west corner, along x and the wall's z): one in each
 * room, the main room's moved out of the kitchen's corner once there is a kitchen. Each hangs at 1.75–2.0 m (HouseArt).
 */
export function houseWallLamps(rooms: HouseRoom[]): [number, number][] {
  const lamps: [number, number][] = [[rooms.some((r) => r.id === 'kitchen') ? 4.6 : 0.6, 0.05]];
  for (const r of rooms.slice(1)) lamps.push([r.x + r.w - 0.5, r.z + 0.05]);
  return lamps;
}

/** #861: a rug laid in the room (cells from its north-west corner; its middle and its size, edge to edge). */
export interface HouseRug {
  x: number;
  z: number;
  w: number;
  d: number;
  colour: 'red' | 'blue' | 'green';
}

/**
 * #861: the rugs that come with the room, more as it grows: one in the middle of the main room at every size; from
 * the Cottage on a small one beside the bed; from the House on a runner along the kitchen's counter; at the Home one
 * at the reading nook's armchair's feet.
 */
export function houseRugs(level: number, furniture: HouseFurniture[] = houseFurniture(level)): HouseRug[] {
  const R = HOUSE[level - 1]?.room ?? 0;
  if (!R) return [];
  const out: HouseRug[] = [{ x: R / 2, z: R / 2 + 0.3, w: Math.min(3.2, R - 3), d: Math.min(2.2, R - 3.5), colour: 'red' }];
  const bed = furniture.find((f) => f.id === 'bed');
  if (level >= 2 && bed) {
    // beside the bed's long side (#875: wherever it stands, and however it is turned)
    if (bed.d >= bed.w) out.push({ x: bed.x + (bed.x + bed.w < R ? bed.w + 0.5 : -0.5), z: bed.z + bed.d / 2, w: 0.8, d: 1.4, colour: 'blue' });
    else out.push({ x: bed.x + bed.w / 2, z: bed.z + (bed.z + bed.d < R ? bed.d + 0.5 : -0.5), w: 1.4, d: 0.8, colour: 'blue' });
  }
  if (level >= 3) out.push({ x: 2, z: 1.5, w: 3.3, d: 0.7, colour: 'green' });
  // #859: the reading nook's, at the armchair's feet (just west of the nook, clear of it)
  const nook = furniture.find((f) => f.id === 'nook');
  if (nook) out.push({ x: nook.x - 0.5, z: nook.z + nook.d / 2 + 0.05, w: 0.9, d: 1.5, colour: 'green' });
  // #875: with the furniture moved, a rug that would end up under a piece, outside the room or across a wall is left
  // rolled up (today's layout keeps every one)
  return out.filter((r) => {
    const [x0, x1, z0, z1] = [r.x - r.w / 2, r.x + r.w / 2, r.z - r.d / 2, r.z + r.d / 2];
    if (x0 < 0 || z0 < 0 || x1 > R || z1 > R) return false;
    if (furniture.some((f) => x0 < f.x + f.w && x1 > f.x && z0 < f.z + f.d && z1 > f.z)) return false;
    const cells: [number, number][] = [];
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) for (let z = Math.floor(z0); z < Math.ceil(z1); z++) cells.push([x, z]);
    return !cells.some(([ax, az]) => cells.some(([bx, bz]) => houseWallBetween(level, ax, az, bx, bz)));
  });
}

/** #782: the room's door cell (inside, in the middle of the south wall) at a level. */
export function houseDoorInside(level: number): [number, number] {
  const room = HOUSE[level - 1]?.room ?? 6;
  return [Math.floor(room / 2), room - 1];
}

export const HOUSE: HouseLevel[] = [
  { level: 1, name: 'Shed', delivery: { scrap: 15, timber: 10 }, room: 6, decor: 12, gives: ['A bed', 'A storage chest', 'A radio by the window'] },
  { level: 2, name: 'Cottage', delivery: { timber: 30, glass: 20, clay: 20 }, room: 8, decor: 40, gives: ['Keepsake shelf', 'Journal desk'] },
  { level: 3, name: 'House', delivery: { gears: 40, copper: 40, glass: 30 }, room: 10, decor: 80, gives: ['A kitchen with a stove for cooking', 'A kitchen counter', 'A table and four chairs', 'A fenced garden outside'] },
  { level: 4, name: 'Home', delivery: { sunstone: 40, timber: 60, clay: 40 }, room: 12, decor: 140, gives: ['A bedroom', 'A fireplace to sit by', 'A reading nook', 'Travel home from anywhere'] },
];

/** §17 one-off items. */
export const ITEMS: Record<string, { name: string; from: RegionId }> = {
  heartSeed: { name: 'Heart Seed', from: 'glasshouse' },
  starLens: { name: 'Star Lens', from: 'observatory' },
};

// ───────────── the Old City's models ─────────────

/**
 * Every model the Old City expects, by file name (`assets/raw/models/final/<name>.glb` plus `<name>.lod1.glb`), as
 * listed in docs/art/old-city-models.md. They are loaded by name through src/rendering/Models.ts. Until a file has
 * landed the game draws its STAND-IN (an existing model, or 'procedural' for code-drawn shapes): stand-ins are
 * placeholders, not the finished art. Keepers are rigged (clips idle, wave, sleep) and play through the bloombot
 * pipeline once they land. Dead and restored looks come from the neglected-look shader (E20.6), not extra files.
 */
export const MODEL_NAMES: Record<string, { standIn: string; what: string }> = {
  // Keepers (rigged)
  'keeper-pylon': { standIn: 'procedural', what: 'Pylon, Keeper of Mast Row' },
  'keeper-tally': { standIn: 'procedural', what: 'Tally, Keeper of the Old Market' },
  'keeper-tide': { standIn: 'procedural', what: 'Tide, Keeper of Saltwind Beach' },
  'keeper-moss': { standIn: 'procedural', what: 'Moss, Keeper of Elder Grove' },
  'keeper-sluice': { standIn: 'procedural', what: 'Sluice, Keeper of Cistern Basin' },
  'keeper-tock': { standIn: 'procedural', what: 'Tock, Keeper of Clock Plaza' },
  'keeper-gable': { standIn: 'procedural', what: 'Gable, Keeper of The Terraces' },
  'keeper-fern': { standIn: 'procedural', what: 'Fern, Keeper of the Glasshouse Gardens' },
  'keeper-vega': { standIn: 'procedural', what: 'Vega, Keeper of Observatory Hill' },
  'keeper-atlas': { standIn: 'procedural', what: 'Atlas, Keeper of Spire Heights' },
  // landmarks and towers
  'solar-spire': { standIn: 'skyline-tower', what: 'The Solar Spire (Spire Heights landmark)' },
  'glass-tower': { standIn: 'skyline-tower', what: 'Glass Tower' },
  'twin-tower': { standIn: 'skyline-tower', what: 'The Twins (placed twice)' },
  'old-exchange': { standIn: 'skyline-tower', what: 'Old Exchange' },
  'great-greenhouse': { standIn: 'skyline-dome', what: 'The Great Greenhouse (Glasshouse Gardens landmark)' },
  'sky-observatory': { standIn: 'satellite-dish', what: 'The Sky Observatory (Observatory Hill landmark)' },
  'sea-lock-light': { standIn: 'lamp-post', what: 'The Sea Lock\'s beacon, beside the existing lock-gate' },
  // the house
  'house-shed': { standIn: 'procedural', what: 'House level 1: the patched shed' },
  'house-cottage': { standIn: 'procedural', what: 'House level 2: the cottage' },
  'house-two-storey': { standIn: 'procedural', what: 'House level 3: two storeys' },
  'house-home': { standIn: 'procedural', what: 'House level 4: home' },
  bed: { standIn: 'procedural', what: 'The bed' },
  workbench: { standIn: 'procedural', what: 'The Workbench' },
  'keepsake-shelf': { standIn: 'procedural', what: 'The keepsake shelf' },
  'journal-desk': { standIn: 'procedural', what: 'The journal desk' },
  // the island
  boat: { standIn: 'procedural', what: 'The boat that brings bloombot' },
  jetty: { standIn: 'procedural', what: 'The Landing\'s jetty' },
  'causeway-span': { standIn: 'procedural', what: 'A span of the Long Causeway' },
  'causeway-broken': { standIn: 'procedural', what: 'The Long Causeway\'s broken middle' },
  'sea-cliff': { standIn: 'skyline-cliff', what: 'Close-range sea cliffs in the north' },
  // machines
  'storage-chest': { standIn: 'crate', what: 'The Storage Chest' },
  // E23.8.3.2: the mainland's steel and its big machines (E23.10.2 makes the real models)
  'salvage-steel': { standIn: 'procedural', what: 'A heap of steel girders from the industrial ruins' },
  'grid-battery': { standIn: 'storage-chest', what: 'The Big Battery: a huge bank of batteries, two squares across' },
  // salvage piles (Scrap stays rubble-pile, crate, stone-block; Seeds stays broken-pot, stump)
  'salvage-copper': { standIn: 'copper-pipe', what: 'A Copper pile' },
  'salvage-driftwood': { standIn: 'barrel', what: 'A Timber (driftwood) pile' },
  'salvage-glass': { standIn: 'lantern', what: 'A Glass pile' },
  'salvage-clay': { standIn: 'planter-pot', what: 'A Clay pile' },
  'salvage-gears': { standIn: 'vent', what: 'A Gears pile' },
  'salvage-sunstone': { standIn: 'procedural', what: 'A Sunstone pile' },
  // gates and getting about
  barricade: { standIn: 'rubble-pile', what: 'A rubble barricade (Pry)' },
  'skybridge-collapsed': { standIn: 'procedural', what: 'The collapsed skybridge into Spire Heights (Climb)' },
  'bridge-broken': { standIn: 'procedural', what: 'The broken bridge to the Glasshouse Gardens' },
  'bridge-repaired': { standIn: 'procedural', what: 'The same bridge, repaired' },
  'lift-bridge': { standIn: 'procedural', what: 'The lock bridge to Clock Plaza' },
  'glide-perch': { standIn: 'procedural', what: 'A glide perch' },
  'tower-lift': { standIn: 'procedural', what: 'A tower lift' },
  'lookout-telescope': { standIn: 'procedural', what: 'A lookout\'s telescope' },
  // finds
  'cache-box': { standIn: 'crate', what: 'A buried box' },
  'journal-page-post': { standIn: 'procedural', what: 'A journal page on its post' },
  // keepsakes
  'keepsake-tram-sign': { standIn: 'procedural', what: 'Keepsake: the old tram stop sign, MAST RO, its W fallen off (Mast Row)' },
  'keepsake-scales': { standIn: 'procedural', what: 'Keepsake: scales (Old Market)' },
  'keepsake-ship-bell': { standIn: 'procedural', what: 'Keepsake: ship\'s bell (Saltwind Beach)' },
  'keepsake-acorn-lamp': { standIn: 'procedural', what: 'Keepsake: acorn lamp (Elder Grove)' },
  'keepsake-water-jug': { standIn: 'procedural', what: 'Keepsake: water jug (Cistern Basin)' },
  'keepsake-cuckoo-clock': { standIn: 'procedural', what: 'Keepsake: cuckoo clock (Clock Plaza)' },
  'keepsake-weathercock': { standIn: 'procedural', what: 'Keepsake: weathercock (The Terraces)' },
  'keepsake-terrarium': { standIn: 'procedural', what: 'Keepsake: terrarium (Glasshouse Gardens)' },
  'keepsake-orrery': { standIn: 'procedural', what: 'Keepsake: orrery (Observatory Hill)' },
  'keepsake-lift-dial': { standIn: 'procedural', what: 'Keepsake: lift dial (Spire Heights)' },
};

/** The model each gate kind is drawn with (names from MODEL_NAMES). */
/** (a hedge has none: HedgeLine draws it, with its forcefield) */
export const GATE_MODELS: Record<GateKind, string> = { hedge: '', water: 'lift-bridge', lockBridge: 'lift-bridge', bridge: 'bridge-broken', climb: 'skybridge-collapsed', cliff: 'glide-perch' };
/** The model each new landmark kind is drawn with. */
export const OLD_LANDMARK_MODELS: Record<string, string> = { greenhouse: 'great-greenhouse', observatory: 'sky-observatory', spire: 'solar-spire' };
