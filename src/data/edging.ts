import { LAY_COST } from './ground';
import { MATERIALS } from './salvage';
/**
 * #920 (epic #914): edging, laid along the edges of squares in brick, timber or stone, one or two courses high. A
 * patch edged all round and filled with farm soil reads as a raised bed of any shape (the Planter stays as it is).
 *
 * Sizes are in tiles (a tile is about a metre). Each course of each material is built from simple boxes
 * (rendering/EdgingVisuals): bricks laid flat and staggered course over course, a timber sleeper a course with a
 * square post at every corner, or dressed stone blocks staggered like the bricks.
 */

export type EdgingMaterial = 'brick' | 'timber' | 'stone';
export const EDGING_MATERIALS: readonly EdgingMaterial[] = ['brick', 'timber', 'stone'];
/** How many courses high: one, or two. */
export type EdgingHeight = 1 | 2;

/** Plain names, for the build menu and tips. */
export const EDGING_NAME: Record<EdgingMaterial, string> = { brick: 'Brick edging', timber: 'Timber edging', stone: 'Stone edging' };
/** The material inside a sentence: "the brick edging". */
export const EDGING_WORD: Record<EdgingMaterial, string> = { brick: 'brick', timber: 'timber', stone: 'stone' };

export interface EdgingLook {
  /** one course's height (tiles) */
  course: number;
  /** how wide the edging is, across the edge it sits on (tiles; it straddles the edge) */
  width: number;
  /** how many pieces make one edge's length in a course (bricks or blocks; a timber sleeper is one) */
  pieces: number;
  /** the gap between pieces and the mortar's inset (tiles) */
  joint: number;
  /** a corner post stands this much higher than the courses round it (timber's square posts) */
  postRise: number;
  /** the palette colours its pieces pick from by position */
  colours: readonly string[];
  /** the colour behind the joints (mortar, or the shadow between sleepers) */
  backing: string;
}

/**
 * Brick: bricks a quarter of a square long laid flat, the second course shifted half a brick (stretcher bond), in
 * the city's own brick reds (PALETTE.surfaces.bricks) on pale mortar. Timber: one sleeper a course in the city's
 * plank browns, with a square post a little proud at every corner and end. Stone: dressed blocks half a square long,
 * staggered, in the warm limestone the planters and plinths are made of (PALETTE stone).
 */
export const EDGING_LOOK: Record<EdgingMaterial, EdgingLook> = {
  brick: { course: 0.085, width: 0.12, pieces: 4, joint: 0.012, postRise: 0, colours: ['#a8573c', '#b5654a', '#93503a', '#a25a40'], backing: '#cfc6b8' },
  timber: { course: 0.12, width: 0.1, pieces: 1, joint: 0.006, postRise: 0.03, colours: ['#b9824f', '#a8794f', '#b07c52'], backing: '#6e5a48' },
  stone: { course: 0.11, width: 0.15, pieces: 2, joint: 0.01, postRise: 0, colours: ['#d6d0c6', '#cac4b9', '#c0baae', '#dfdad2'], backing: '#9c968d' },
};

/**
 * What edging costs (owner, 30 Nov 2026): its own material, not Scrap. Brick takes Clay, timber takes Timber and
 * stone takes Stone, one for every `per` lengths of edge in every course; it is given back when picked up. The rates
 * are #925's (data/ground LAY_COST), the same as laying ground in that material.
 */
export const EDGING_COST: Record<EdgingMaterial, { item: 'clay' | 'timber' | 'stone'; per: number }> = {
  brick: LAY_COST.clay,
  timber: LAY_COST.timber,
  stone: LAY_COST.stone,
};

/** One piece of each material, for saying how high edging is: "one brick high", "two planks high". */
export const EDGING_UNIT: Record<EdgingMaterial, string> = { brick: 'brick', timber: 'plank', stone: 'stone' };

/** How high edging is, in plain words: "one brick high", "two planks high". */
export const edgingHigh = (mat: EdgingMaterial, h: EdgingHeight): string => (h === 2 ? `two ${EDGING_UNIT[mat]}s high` : `one ${EDGING_UNIT[mat]} high`);

/** A piece's name, the same in the menu, its tips and the dock: "Brick edging, two bricks high". */
export const edgingTitle = (mat: EdgingMaterial, h: EdgingHeight): string => `${EDGING_NAME[mat]}, ${edgingHigh(mat, h)}`;

/** What a piece costs, in plain words: "1 Clay for 4 edges" (two high: "1 Clay for 2 edges"). */
export function edgingRate(mat: EdgingMaterial, h: EdgingHeight): string {
  const c = EDGING_COST[mat];
  const n = c.per / h;
  return `1 ${MATERIALS[c.item].name} for ${n === 1 ? 'each edge' : `${n} edges`}`;
}

/**
 * Bloombot and edging (#920's decision): one course is low enough to step over (a brick course is under 9 cm, a
 * timber sleeper 12 cm: about a stair's tread, and Bloombot already climbs the Old City's steps), so a bed one
 * course high never fences Bloombot out of its own garden. Two courses are a wall Bloombot can't step over: it walks
 * round, or through a gap. Crossing one course, Bloombot rises over it (`hop` tiles at its peak, over `hopReach`
 * tiles either side of the edge) instead of walking through it.
 */
export const EDGING_STEP = { blocksFrom: 2 as EdgingHeight, hopReach: 0.3 };
