import { AREA_TYPES, PARK_LAYOUT } from '../data/city';
import { RESTORED_PAVING, type RestoredPaving } from '../data/restoredPaving';
import type { RegionId } from '../data/oldcity';
import { PARK, areaMapFor, genKey } from './Areas';
import { isMainlandArea } from './Mainland';
import { onJetty } from './OldCityLayout';
import type { TileData } from './types';

/**
 * #921: which place a square of the world's own paving belongs to, and the clean style it takes once restored
 * (data/restoredPaving). Pure functions of the seed and generation, like the paving itself (core/Generation).
 */
export type PavingPlace =
  | { kind: 'parkPlaza' }
  | { kind: 'parkWalks' }
  | { kind: 'backstreets' }
  | { kind: 'lanes' }
  | { kind: 'region'; region: RegionId }
  | { kind: 'type'; type: keyof RestoredPaving['types'] };

/** The place a world paving square at (x, z) on the ground belongs to (the caller knows the square is paving). */
export function pavingPlace(seed: number, gen: number, x: number, z: number): PavingPlace {
  const map = areaMapFor(seed, gen);
  const area = map.info(map.areaOfCell(x, z));
  if (area.id === PARK) {
    const [cx, cz] = PARK_LAYOUT.plaza.centre;
    return Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < PARK_LAYOUT.plaza.radius ? { kind: 'parkPlaza' } : { kind: 'parkWalks' };
  }
  if (genKey(gen) === 5) {
    if (area.region) return { kind: 'region', region: area.region as RegionId };
    if (isMainlandArea(area.id)) return { kind: 'type', type: area.type };
    return { kind: 'backstreets' };
  }
  // the old generator: paving in an area whose own ground isn't paving is one of its lanes
  return AREA_TYPES[area.type].ground === 'paving' ? { kind: 'type', type: area.type } : { kind: 'lanes' };
}

/** The style a place's paving takes once restored. */
export function placeStyle(p: PavingPlace, table: RestoredPaving = RESTORED_PAVING): string {
  switch (p.kind) {
    case 'region':
      return table.regions[p.region] ?? table.types.street;
    case 'type':
      return table.types[p.type];
    default:
      return table[p.kind];
  }
}

/** The clean style the world's paving at (x, z) takes once restored. */
export function restoredPavingStyle(seed: number, gen: number, x: number, z: number): string {
  return placeStyle(pavingPlace(seed, gen, x, z));
}

/**
 * The paving style a ground tile draws in now, or undefined where it keeps its own look: dead world paving keeps
 * its worn painted pavers, and the jetty is its wooden deck. A square Bloombot laid draws in the style it was laid
 * with (`laidStyle`, #915); restored world paving draws in its place's clean style, so the swap spreads square by
 * square as the restoration reaches it.
 */
export function pavingStyleAt(t: TileData & { laidStyle?: string }, seed: number, gen: number): string | undefined {
  if (t.feature !== 'paving' || t.blocked) return undefined;
  if (t.laidStyle) return t.laidStyle; // #915: laid ground is read through its style, never `tile.laid`'s values
  if (t.ground !== 'restored') return undefined;
  if (genKey(gen) === 5 && onJetty(t.x, t.z)) return undefined;
  return restoredPavingStyle(seed, gen, t.x, t.z);
}
