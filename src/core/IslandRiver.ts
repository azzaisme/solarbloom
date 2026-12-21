import { GROUND } from './GameState';
import { regionWater, ISLAND_GEN } from './OldCityLayout';
import type { Sim } from '../gameplay/Sim';
import { WATER_NET } from '../data/water';

// The Cistern opens the spring beneath the western ridge. The aquifer is
// underground. The plunge pool narrows into the existing mill race and estuary.
export const RIVER = { spring: 13, lip: 16, mill: 22, lock: 36, lockExit: 38, outlet: '-3,38', mouth: 48 };
export function canal(x: number, z: number) {
  if (z < RIVER.lip || z >= RIVER.mouth || x < -5 || x > 1) return false;
  if (z === 17 || z === 20) return x >= -4 && x <= -1;
  if (z === 18 || z === 19) return x >= -5 && x <= 0;
  return regionWater(x, z);
}

/** A pool drains sideways to the central run before the next vertical drop. */
export function downstream(x: number, z: number) {
  return canal(x, z + 1) || z < RIVER.lip || z === RIVER.mouth - 1 ? { x, z: z + 1 } : { x: x + (x < -3 ? 1 : -1), z };
}
export function bedLevel(z: number) {
  return z < RIVER.lip ? 3 : z < RIVER.mill ? 1 : 0;
}
export function riverFront(sim: Sim) {
  return sim.water.flow?.front ?? -1;
}

export const WET = 0.025;
export function riverWet(sim: Sim, x: number, z: number) {
  return (sim.water.flow?.depth(x, z) ?? 0) > WET || tideWet(sim, x, z);
}

/**
 * #985 (script 17, Tide: "The lock gates are open. The water can do what it likes now."): once the Sea Lock is awake
 * its gates stand open to the sea, and the sea comes in and goes out again through them. The channel below the lock
 * (from its exit down to the mouth) floods from the bay up to the gates over `fill` seconds as the gates open, then
 * the tide comes and goes: at low tide the top `low` rows by the gates run dry, at high tide the water is back at the
 * gates, once every `period` seconds of play. It is the sea's water, so it is only seen: the river above the lock,
 * what the ground counts as watered and what a pump can draw stay the river's own (WaterSystem, IslandFlow).
 */
export const TIDE = { fill: 6, period: 480, low: 3 };

/** Is the Sea Lock awake, its gates open to the sea? (The same test the river uses for its lock.) */
export function lockOpen(sim: Sim): boolean {
  return sim.areas?.map.gen === ISLAND_GEN && sim.areas.fog('saltwind') === 'cleared' && sim.gates.isOpen('g-saltwind');
}

/** The top row the sea reaches in the channel below the lock right now (`RIVER.mouth`: none, the lock is shut). */
export function tideFront(sim: Sim): number {
  if (!lockOpen(sim)) return RIVER.mouth;
  // (a save from before this has no wake time: its lock has long been open, its tide in, high)
  const at = sim.state.areas.saltwind?.clearedAt;
  const age = at === undefined ? TIDE.fill : sim.time - at;
  const rows = RIVER.mouth - RIVER.lockExit;
  if (age < TIDE.fill) return RIVER.mouth - Math.max(1, Math.ceil((rows * Math.max(0, age)) / TIDE.fill));
  const ebb = (1 - Math.cos((2 * Math.PI * (age - TIDE.fill)) / TIDE.period)) / 2;
  return RIVER.lockExit + Math.round(TIDE.low * ebb);
}

/** Is this channel cell under the sea's water (the tide in through the open lock)? */
export function tideWet(sim: Sim, x: number, z: number): boolean {
  return z >= RIVER.lockExit && z < RIVER.mouth && canal(x, z) && z >= tideFront(sim);
}

// The east spillway is a walkable stone flume feeding the existing deep pond.
// It displays that body's supply, so it never creates a second pump source.
export const EAST = { first: 57, lip: 64, z: 47, pond: '66,40' };
export function onSpillway(x: number, z: number) {
  return z === EAST.z && x >= EAST.first && x < EAST.lip;
}
export function eastFront(sim: Sim) {
  return sim.water.flow?.eastFront ?? -1;
}

// The restored wheel diverts existing canal water to four beds outside the
// natural three-tile reach. No stored output or second source on reload.
export const MILL = { intake: '-3,16', repairX: -4, bend: 25, end: -9 };
export function millBed(x: number, z: number) {
  return (x === MILL.end || x === MILL.end + 1) && (z === MILL.bend || z === MILL.bend - 1);
}
export function millRepaired(sim: Sim) {
  return sim.areas.map.gen === ISLAND_GEN &&
    sim.grid.peek(GROUND, MILL.repairX, RIVER.mill)?.ground === 'restored';
}
export function millSupply(sim: Sim) {
  if (!millRepaired(sim)) return 0;
  const level = sim.water.flow?.depth(-3, RIVER.mill) ?? 0;
  return level > WATER_NET.dryBelow ? level : 0;
}

// Rate across the lip, normalised to the steady spring. Stored water can
// irrigate a bed even when the wheel has stopped turning.
export function millCurrent(sim: Sim) {
  const flow = sim.water.flow;
  if (!flow) return 0;
  const rate = flow.at(-3, RIVER.mill - 1)?.discharge ?? 0;
  return Math.min(1, rate / 0.35) * flow.depth(-3, RIVER.mill);
}
