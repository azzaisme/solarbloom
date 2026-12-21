import type { LayerData } from '../core/types';
import { levelY } from '../core/Height';

/**
 * #981 (the owner's pick Q1 A, 20 Dec 2026): the towers of Spire Heights, staged for Atlas's lines (scripts 49–51):
 * "I ran the lifts in these towers", "the planters on the towers' balconies here are bare", "the square at the foot of
 * the towers", "the lifts running up the towers", "the swallows have the top floors now". Four old glass-and-concrete
 * towers stand round Spire Square, the Solar Spire the tallest of them all (MachineVisuals draws it 7.5 m tall on its
 * plateau; every tower's top is below the Spire's).
 *
 * Each is a solid footprint of ground squares (Generation stamps them `tower:<id>`, blocked) that rendering/SpireTowers
 * draws: glass walls between concrete floor bands, a balcony with a planter on each upper floor of the face that looks
 * at the square (bare earth until Atlas has the 20 Clay, then planted), and a glass lift shaft up that face whose car
 * sits dark at the bottom until the Spire wakes, then runs up and down with nothing in it. Swallows wheel round the top
 * floors once it's awake. The Glass Tower's lift takes Bloombot up: its roof is a raised layer of its own (`TOWER_ROOF`),
 * added to the save as the Spire wakes (gameplay/TowerRoof), with "Ride up to the rooftop" in front of the tower.
 *
 * This is the story's staging, not #352's climbable downtown (every terrace a layer, ladders, the Twins' skybridge
 * repair): that issue stays open for those.
 */
export interface TowerDef {
  id: string;
  name: string;
  /** the footprint's north-west square and its size in squares */
  x: number;
  z: number;
  w: number;
  d: number;
  /** the ground's level under it (gen 6: the island's terraces), for its base and roof heights */
  level: number;
  /** height from its base to its roof, world units */
  height: number;
  /** the face its balconies and lift look out of: the side toward Spire Square ('n' is −z, 'e' is +x) */
  face: 'n' | 's' | 'e' | 'w';
  /** its roof is a layer Bloombot can ride up to (the Glass Tower) */
  roof?: boolean;
}

/** The floors' height (a balcony and its planter on each, from the second floor up). */
export const TOWER_FLOOR = 1.55;

export const SPIRE_TOWERS: readonly TowerDef[] = [
  // west of the square, its lift on the east face looking across it: the one Bloombot can ride up
  { id: 'glass', name: 'the Glass Tower', x: -63, z: -60, w: 4, d: 4, level: 12, height: 8.4, face: 'e', roof: true },
  // east of the square, looking back across it
  { id: 'twins', name: 'the Twins', x: -43, z: -60, w: 4, d: 4, level: 12, height: 7.6, face: 'w' },
  // north of the square, down a terrace, looking up at it
  { id: 'exchange', name: 'the Old Exchange', x: -48, z: -54, w: 4, d: 4, level: 11, height: 8.2, face: 's' },
  // up on the Spire's plateau, south-west, looking out over the square
  { id: 'heights', name: 'the Heights', x: -64, z: -70, w: 4, d: 4, level: 13, height: 7.2, face: 'n' },
];

/** The tower standing on a ground square, if any. */
export function towerAt(x: number, z: number): TowerDef | undefined {
  return SPIRE_TOWERS.find((t) => x >= t.x && x < t.x + t.w && z >= t.z && z < t.z + t.d);
}

/** How many floors a tower has (the ground floor counted). */
export function towerFloors(t: TowerDef): number {
  return Math.max(2, Math.floor(t.height / TOWER_FLOOR));
}

/** The tower's face as a unit direction on the ground (x, z). */
export function faceDir(t: TowerDef): { x: number; z: number } {
  return t.face === 'n' ? { x: 0, z: -1 } : t.face === 's' ? { x: 0, z: 1 } : t.face === 'e' ? { x: 1, z: 0 } : { x: -1, z: 0 };
}

/** The middle of the tower's face at the ground, just outside it (where its lift's door is): world x, z. */
export function liftDoor(t: TowerDef): { x: number; z: number } {
  const f = faceDir(t);
  const cx = t.x + t.w / 2;
  const cz = t.z + t.d / 2;
  return { x: cx + (f.x * t.w) / 2, z: cz + (f.z * t.d) / 2 };
}

/** The tower Bloombot rides up (its roof a raised layer). */
export const ROOF_TOWER = SPIRE_TOWERS.find((t) => t.roof)!;

/** The id of the Glass Tower's roof layer. */
export const TOWER_ROOF_ID = 'tower-glass-roof';

/**
 * The Glass Tower's roof, as a raised layer over its footprint at its top: a rooftop (`cluster`, so the game's lifts
 * reach it, Game.liftAhead) that is a tower's (`tower`: SpireTowers draws the building, not GridRenderer's generic one).
 */
export function towerRoofLayer(): LayerData {
  const t = ROOF_TOWER;
  return {
    id: TOWER_ROOF_ID,
    name: "The Glass Tower's roof",
    kind: 'raised',
    width: t.w,
    depth: t.d,
    height: t.height,
    origin: [t.x, levelY(t.level), t.z],
    unlocked: true,
    preview: false,
    cluster: 'spireHeights',
    tower: t.id,
  };
}
