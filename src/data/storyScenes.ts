// #977: the story's scenes as the save knows them: an id for each scene in the approved script
// (docs/story/script.md, "Scene list"), its title in the journal's list of moments, and the part of the story it
// belongs to. The scenes' lines, cameras and triggers belong to the scene runner (#976); this is only what the save
// and the journal need. Scene 4 of the script ("Why each new thing matters") is hint lines, not a scene, so it has
// no id here.

import { KEEPERS } from './oldcity';

/** The four scenes every Keeper gets, in the order they play. */
export const KEEPER_SCENE_KINDS = ['meet', 'patch', 'landmark', 'friends'] as const;
export type KeeperSceneKind = (typeof KEEPER_SCENE_KINDS)[number];

/** A Keeper's scene id, as the scene data (#976, data/scenes) names it: `meet-pylon`, `friends-tally` and so on. */
export const keeperScene = (keeper: string, kind: KeeperSceneKind) => `${kind}-${keeper}`;

/**
 * The reply in each Keeper's meeting: its step id in the scene data (#976, data/scenes) and its choices' ids, in the
 * script's order. Pylon's are the scene data's own; the rest are what the scene data is to use when those scenes are
 * written (tests/story-saves.test.ts checks every scene that exists against this).
 */
export const MEET_REPLIES: Record<string, { step: string; choices: string[] }> = {
  pylon: { step: 'why', choices: ['ask', 'pat', 'listen'] },
  tally: { step: 'price', choices: ['free', 'shake'] },
  tide: { step: 'sea', choices: ['sit', 'point'] },
  moss: { step: 'morning', choices: ['yawn', 'green'] },
  sluice: { step: 'told', choices: ['nod', 'rain', 'hand'] },
  tock: { step: 'late', choices: ['sorry', 'hurry'] },
  gable: { step: 'edge', choices: ['peek', 'back'] },
  fern: { step: 'hello', choices: ['wave', 'tap'] },
  vega: { step: 'sky', choices: ['up', 'down'] },
  atlas: { step: 'stone', choices: ['lift', 'sit'] },
};

/** A Keeper's meeting reply, as a later line refers to it: `{ scene: 'meet-pylon', line: 'why', choice: 'ask' }`. */
export function meetReply(keeper: string, choice: string): { scene: string; line: string; choice: string } {
  const r = MEET_REPLIES[keeper];
  if (!r?.choices.includes(choice)) throw new Error(`no reply choice ${choice} for ${keeper}`);
  return { scene: keeperScene(keeper, 'meet'), line: r.step, choice };
}

export type StoryPart = 'intro' | 'firstHour' | 'ring1' | 'ring2' | 'ring3' | 'bloom';

export interface StoryScene {
  id: string;
  /** script number, for cross-reference (1, 2, 3, '4a', 5 …) */
  n: number | string;
  /** the scene's name in the journal */
  title: string;
  part: StoryPart;
  /** a Keeper's own scene: which Keeper */
  keeper?: string;
}

/** The parts of the story, as the journal heads them. */
export const STORY_PARTS: { id: StoryPart; title: string }[] = [
  { id: 'intro', title: 'Arriving' },
  { id: 'firstHour', title: 'The park' },
  { id: 'ring1', title: 'Ring 1' },
  { id: 'ring2', title: 'Ring 2' },
  { id: 'ring3', title: 'Ring 3' },
  { id: 'bloom', title: 'The Great Bloom' },
];

// a Keeper's patch and landmark, as the script's headings name them
const KEEPER_TITLES: Record<string, { patch: string; landmark: string }> = {
  pylon: { patch: 'The tram stop comes back', landmark: 'The Signal Mast wakes' },
  tally: { patch: 'The market square comes back', landmark: 'The Market Hall wakes' },
  tide: { patch: 'The boardwalk comes back', landmark: 'The Sea Lock wakes' },
  moss: { patch: 'The ring of stumps comes back', landmark: 'The Elder Tree wakes' },
  sluice: { patch: 'The spillway comes back', landmark: 'The Old Cistern wakes' },
  tock: { patch: 'The plaza comes back', landmark: 'The Clock Tower wakes' },
  gable: { patch: 'The roof garden comes back', landmark: 'The Rooftop Core wakes' },
  fern: { patch: 'The nursery beds come back', landmark: 'The Great Greenhouse wakes' },
  vega: { patch: 'The hilltop comes back', landmark: 'The Sky Observatory wakes' },
  atlas: { patch: 'Spire Square comes back', landmark: 'The Solar Spire wakes' },
};

function keeperScenes(keeper: string, first: number, part: StoryPart): StoryScene[] {
  const name = KEEPERS.find((k) => k.id === keeper)!.name;
  const t = KEEPER_TITLES[keeper];
  const titles = [`Meeting ${name}`, t.patch, t.landmark, `Friends with ${name}`];
  return KEEPER_SCENE_KINDS.map((kind, i) => ({ id: keeperScene(keeper, kind), n: first + i, title: titles[i], part, keeper }));
}

/** Every scene, in script order. */
export const STORY_SCENES: StoryScene[] = [
  { id: 'intro-panels', n: 1, title: 'The painted panels', part: 'intro' },
  { id: 'intro-world', n: 2, title: 'The boat reaches the island', part: 'intro' },
  { id: 'first-page', n: 3, title: 'The first page, at the jetty', part: 'intro' },
  { id: 'tide-asleep', n: '4a', title: 'Tide talks in their sleep', part: 'firstHour' },
  { id: 'the-drawing', n: 5, title: 'The drawing', part: 'firstHour' },
  { id: 'water-returns', n: 6, title: 'Water returns', part: 'firstHour' },
  ...keeperScenes('pylon', 7, 'ring1'),
  ...keeperScenes('tally', 11, 'ring1'),
  ...keeperScenes('tide', 15, 'ring1'),
  ...keeperScenes('moss', 19, 'ring1'),
  { id: 'pump-turns', n: 23, title: 'The pump turns', part: 'ring2' },
  { id: 'fog-dry-basin', n: 24, title: "The fog's story, part one", part: 'ring2' },
  ...keeperScenes('sluice', 25, 'ring2'),
  ...keeperScenes('tock', 29, 'ring2'),
  ...keeperScenes('gable', 33, 'ring2'),
  { id: 'fog-basin-fills', n: 37, title: "The fog's story, part two", part: 'ring2' },
  { id: 'garden-climbs', n: 38, title: 'The garden climbs', part: 'ring3' },
  { id: 'light-on-roofs', n: 39, title: 'Light on the roofs', part: 'ring3' },
  { id: 'broken-bridge', n: 40, title: 'The broken bridge', part: 'ring3' },
  ...keeperScenes('fern', 41, 'ring3'),
  ...keeperScenes('vega', 45, 'ring3'),
  ...keeperScenes('atlas', 49, 'ring3'),
  { id: 'great-bloom', n: 53, title: 'The Great Bloom, and his last page', part: 'bloom' },
];

export const STORY_SCENE_IDS = new Set(STORY_SCENES.map((s) => s.id));

/**
 * Watching a moment again (the journal): `{gift}` for a Keeper's waking that played before the game kept what was
 * handed over ("Five things, for me?"), and the note when a moment can't play just now (something else is on).
 */
export const REPLAY_GIFT = 'things';
export const REPLAY_BUSY = "That moment can't play just now. Try again in a little while.";
