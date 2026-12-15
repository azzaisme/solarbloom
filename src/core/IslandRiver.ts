import { GROUND } from './GameState';
import { regionWater, ISLAND_GEN } from './OldCityLayout';
import type { Sim } from '../gameplay/Sim';
import { WATER_NET } from '../data/water';

// The Cistern opens the spring beneath the western ridge. The aquifer is
// underground. The plunge pool narrows into the existing mill race and estuary.
export const RIVER = { spring: 13, lip: 16, mill: 22, lockExit: 38, outlet: '-3,38', mouth: 48 };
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
export function riverFront(sim: Sim, still = false) {
  if (sim.areas.map.gen !== ISLAND_GEN || sim.areas.fog('cistern') !== 'cleared') return -1;
  const elapsed = sim.time - (sim.state.areas.cistern.clearedAt ?? -Infinity);
  const supply = sim.water.levelOf(MILL.intake);
  if (supply <= 0) return -1;
  // The Sea Lock splits the canal into two independently drained bodies.
  // Do not paint fresh water through an empty lower reach to the sea.
  const limit = sim.water.levelOf(RIVER.outlet) > 0 ? RIVER.mouth : RIVER.lockExit - 1;
  const distance = (RIVER.mouth - RIVER.spring) * Math.max(0, elapsed) / WATER_NET.wakeRush;
  return still ? limit : Math.min(limit, RIVER.spring + Math.floor(distance));
}

// The east spillway is a walkable stone flume feeding the existing deep pond.
// It displays that body's supply, so it never creates a second pump source.
export const EAST = { first: 57, lip: 64, z: 47, pond: '66,40' };
export function onSpillway(x: number, z: number) {
  return z === EAST.z && x >= EAST.first && x < EAST.lip;
}
export function eastFront(sim: Sim, still = false) {
  if (sim.areas.map.gen !== ISLAND_GEN || sim.areas.fog('cistern') !== 'cleared' || sim.water.levelOf(EAST.pond) <= 0)
    return -1;
  const elapsed = Math.max(0, sim.time - (sim.state.areas.cistern.clearedAt ?? -Infinity));
  return still
    ? EAST.lip
    : Math.min(EAST.lip, EAST.first + Math.floor((elapsed * (RIVER.mouth - RIVER.spring)) / WATER_NET.wakeRush));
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
  if (!millRepaired(sim) || riverFront(sim) < RIVER.mill) return 0;
  const level = sim.water.levelOf(MILL.intake);
  return level > WATER_NET.dryBelow ? level : 0;
}
