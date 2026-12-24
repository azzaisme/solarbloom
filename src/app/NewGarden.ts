import { createInitialState } from '../core/GameState';
import { ISLAND_GEN } from '../core/OldCityLayout';

/** Choose the map for a new slot before Sim generates any terrain. */
export function newGarden(seed?: number) {
  const state = createInitialState(seed);
  state.layers[0].gen = ISLAND_GEN;
  state.streets = 1;
  return state;
}
