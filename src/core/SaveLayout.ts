import { GROUND, OLD_CITY_GEN } from './GameState';
import { ISLAND_GEN } from './OldCityLayout';
import type { GameState } from './types';

/**
 * Tile deltas, buildings and actors all share one coordinate system. A new
 * renderer or save format must never silently select a different generator.
 * v8 saves predating layoutKey already identify it in their ground layer.
 */
export function saveLayout(state: GameState): string | undefined {
  if (!Number.isSafeInteger(state.seed) || !Array.isArray(state.layers)) return undefined;
  const ground = state.layers.filter((l) => l?.kind === 'ground' || l?.id === GROUND);
  if (ground.length !== 1 || ground[0].id !== GROUND || ground[0].kind !== 'ground') return undefined;
  const gen = ground[0].gen;
  if (gen !== OLD_CITY_GEN && gen !== ISLAND_GEN) return undefined;
  const key = `ground/${gen}/${state.seed}`;
  return state.layoutKey === undefined || state.layoutKey === key ? key : undefined;
}
