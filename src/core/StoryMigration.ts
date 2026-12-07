import { FIRST_PAGE } from '../data/journal';
import { FRIENDSHIP } from '../data/keepers';
import { KEEPERS, REGIONS } from '../data/oldcity';
import { keeperScene, STORY_SCENES } from '../data/storyScenes';
import type { GameState, KeeperStep, StoryState } from './types';

/** #977: the story part of the save's own version (StoryState.v). */
export const STORY_VERSION = 1;

/** A new garden's story: nothing played, nothing chosen. */
export function newStory(): StoryState {
  return { v: STORY_VERSION, played: [], replies: {} };
}

const PAST: Record<KeeperStep, number> = { asleep: 0, request1: 1, request2: 2, landmark: 3, settled: 4 };

/**
 * #977: a save from before the story epic has no story part. Everything it has already passed counts as played, in
 * script order, so none of it plays on its own and all of it can be watched again from the journal. What it hasn't
 * reached plays when it gets there. A scene that waits for a place (Cistern Basin, the Glasshouse bridge) counts only
 * when the save shows Bloombot got past it; one that waits for a beat that has passed (a fountain step, a Keeper's
 * patch) can never come again, so it counts whenever that beat is done. No replies: none were ever asked.
 */
export function storyFromProgress(state: GameState): StoryState {
  const sv = state.salvage;
  const tier = sv?.tier ?? 0;
  const pages = sv?.pages ?? [];
  const opened = sv?.opened ?? [];
  const keeper = (id: string) => sv?.keepers?.[id];
  const past = (id: string) => PAST[keeper(id)?.step ?? 'asleep'];
  const met = (id: string) => past(id) >= 1;
  const gate = (region: string) => opened.includes(REGIONS.find((r) => r.id === region)!.gate.id);
  const passed = new Set<string>([
    // an older save is never a new garden: Bloombot has landed, so the intro is behind it
    'intro-panels',
    'intro-world',
  ]);
  const add = (id: string, yes: boolean) => yes && passed.add(id);
  add('first-page', pages.includes(FIRST_PAGE));
  // Tide sleeps at the foot of the beach steps: anyone who reached the fountain or stirred Tide walked past them
  add('tide-asleep', !!keeper('tide') || pages.includes('p-park-2') || tier >= 1);
  add('the-drawing', pages.includes('p-park-2'));
  add('water-returns', tier >= 1);
  add('pump-turns', tier >= 2);
  add('fog-dry-basin', gate('cistern') || met('sluice'));
  add('fog-basin-fills', past('sluice') >= 4);
  add('garden-climbs', tier >= 3);
  add('light-on-roofs', tier >= 4);
  add('broken-bridge', gate('glasshouse') || met('fern'));
  add('great-bloom', tier >= 5);
  for (const k of KEEPERS) {
    add(keeperScene(k.id, 'meet'), met(k.id));
    add(keeperScene(k.id, 'patch'), past(k.id) >= 3);
    add(keeperScene(k.id, 'landmark'), past(k.id) >= 4);
    add(keeperScene(k.id, 'friends'), (keeper(k.id)?.hearts ?? 0) >= FRIENDSHIP.giftsToFriend);
  }
  const played = STORY_SCENES.map((s) => s.id).filter((id) => passed.has(id));
  return { v: STORY_VERSION, played, replies: {}, carried: [...played] };
}

/**
 * #977: a loaded save's story part, made sound: missing (an older save) → worked out from its progress; anything else
 * keeps what it remembers, minus what isn't a list of ids or a map of picks.
 */
export function migrateStory(state: GameState): void {
  const st = state.story as Partial<StoryState> | undefined;
  if (!st || typeof st !== 'object') {
    state.story = storyFromProgress(state);
    return;
  }
  const ids = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((x): x is string => typeof x === 'string'))] : []);
  const replies: Record<string, string> = {};
  if (st.replies && typeof st.replies === 'object') for (const [k, v] of Object.entries(st.replies)) if (typeof v === 'string') replies[k] = v;
  const pending: { id: string; vars: Record<string, string> }[] = [];
  if (Array.isArray(st.pending))
    for (const p of st.pending as unknown[]) {
      const q = p as { id?: unknown; vars?: unknown };
      if (!q || typeof q.id !== 'string' || pending.some((x) => x.id === q.id)) continue;
      const vars: Record<string, string> = {};
      if (q.vars && typeof q.vars === 'object') for (const [k, v] of Object.entries(q.vars)) if (typeof v === 'string') vars[k] = v;
      pending.push({ id: q.id, vars });
    }
  const vars: Record<string, Record<string, string>> = {};
  if (st.vars && typeof st.vars === 'object')
    for (const [id, v] of Object.entries(st.vars)) {
      if (!v || typeof v !== 'object') continue;
      const w: Record<string, string> = {};
      for (const [k, x] of Object.entries(v)) if (typeof x === 'string') w[k] = x;
      vars[id] = w;
    }
  state.story = { v: STORY_VERSION, played: ids(st.played), replies, ...(pending.length ? { pending } : {}), ...(Object.keys(vars).length ? { vars } : {}), ...(st.carried ? { carried: ids(st.carried) } : {}) };
}
