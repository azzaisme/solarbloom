import type { GameState, MaterialId } from './types';
import { LEGACY_RECLAIMER } from '../data/salvage';
import { CAT_DECOR } from '../data/cozy';
import { migrateStory } from './StoryMigration';
import { migrateStreets } from './StreetMigration';

/**
 * E23.7.4 (#398): saves from before the Reclaimer was dropped. Every placed Reclaimer is taken down and its recipe
 * refunded to the store (nothing the player built is lost), its undelivered fractions go, and the Terraces' old
 * "Reclaimer Mk 2" blueprint becomes Salvage Lore, the blueprint that replaced it, so that reward isn't lost either.
 * Runs on every load; a save without any of these is left exactly as it was.
 * E23.12.2 (#529): also the cat-only decorations (below).
 */
export function migrateSave(state: GameState): GameState {
  const sv = state.salvage;
  const old = state.machines.filter((m) => (m.type as string) === 'reclaimer');
  if (old.length) {
    state.machines = state.machines.filter((m) => (m.type as string) !== 'reclaimer');
    if (sv)
      for (const [k, v] of Object.entries(LEGACY_RECLAIMER.refund) as [MaterialId, number][]) sv.store[k] = (sv.store[k] ?? 0) + v * old.length;
  }
  const raw = sv as unknown as { reclaim?: unknown } | undefined;
  if (raw && 'reclaim' in raw) delete raw.reclaim;
  if (sv?.blueprints.includes(LEGACY_RECLAIMER.blueprint)) {
    sv.blueprints = sv.blueprints.filter((b) => b !== LEGACY_RECLAIMER.blueprint);
    if (!sv.blueprints.includes(LEGACY_RECLAIMER.becomes)) sv.blueprints.push(LEGACY_RECLAIMER.becomes);
  }
  // E23.12.2 (#529): a cat-only decoration earned before it had a recipe (E20.5's keepsakes) comes made, so it stays
  // open to place and counts as found
  const had = (state.cozy?.decorUnlocked ?? []).filter((id) => CAT_DECOR.includes(id) && !sv?.decorMade?.includes(id));
  if (sv && had.length) sv.decorMade = [...(sv.decorMade ?? []), ...had].sort();
  // #hedge-line (owner, 27 Nov 2026): the first move is Prune now (it was Pry, for rubble): a save that learned it
  // keeps it, and its second level (the pry bar for vaults) with it
  if (sv?.abilities.includes('pry' as never)) sv.abilities = sv.abilities.map((a) => ((a as string) === 'pry' ? 'prune' : a));
  // #981 (owner, 17 Dec): the street lamps came from Mast Row's first buried box and come from waking Tally now; the
  // festoon bulbs were known from the start and come from that box now. A save from before keeps what it knew.
  if (sv && !sv.lampsMoved) {
    const kept = ['festoon', ...(sv.caches.includes('c-mastRow-1') ? ['lamppost', 'solarlamppost'] : [])];
    sv.kept = [...new Set([...(sv.kept ?? []), ...kept])];
    sv.lampsMoved = true;
  }
  // #977: the story's memory (a save from before the story epic: what it has passed counts as played)
  migrateStory(state);
  migrateStreets(state);
  return state;
}
