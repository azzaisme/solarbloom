import { regionWater, ISLAND_GEN } from './OldCityLayout';
import type { Sim } from '../gameplay/Sim';
import { WATER_NET } from '../data/water';

// The Cistern opens the spring beneath the western ridge. The aquifer is
// underground. The plunge pool narrows into the existing mill race and estuary.
export const RIVER = { spring: 13, lip: 16, mill: 22, mouth: 48 };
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
  const supply = sim.water.levelOf('-3,16');
  if (supply <= 0) return -1;
  return still
    ? RIVER.mouth
    : Math.min(
        RIVER.mouth,
        RIVER.spring + Math.floor(((RIVER.mouth - RIVER.spring) * Math.max(0, elapsed)) / WATER_NET.wakeRush),
      );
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
