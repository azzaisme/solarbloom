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

/** Where a scene sits in the story (for ordering and tests only: the player never sees these names). */
export type StoryPart = 'intro' | 'firstHour' | 'ring1' | 'ring2' | 'ring3' | 'bloom';

export interface StoryScene {
  id: string;
  /** script number, for cross-reference (1, 2, 3, '4a', 5 …) */
  n: number | string;
  /** the scene's name in the journal */
  title: string;
  /** where and when it happened, in plain words, for the journal's moment card */
  where: string;
  part: StoryPart;
  /** a Keeper's own scene: which Keeper */
  keeper?: string;
}

// a Keeper's patch and landmark, as the script's headings name them, and where the Keeper lives (as the journal says it)
const KEEPER_PLACES: Record<string, { at: string; patch: string; patchWhere: string; landmark: string; landmarkWhere: string }> = {
  pylon: {
    at: 'On Mast Row',
    patch: 'The tram stop comes back',
    patchWhere: 'At the tram stop on Mast Row, when the last of the grey ground there turned green.',
    landmark: 'The Signal Mast wakes',
    landmarkWhere: 'On Mast Row, the day the Signal Mast at the top of the street woke up.',
  },
  tally: {
    at: 'In the Old Market',
    patch: 'The market square comes back',
    patchWhere: 'In the Old Market, when the last patch of the market square turned green.',
    landmark: 'The Market Hall wakes',
    landmarkWhere: 'In the Old Market, the day the Market Hall woke up.',
  },
  tide: {
    at: 'On Saltwind Beach',
    patch: 'The boardwalk comes back',
    patchWhere: 'On Saltwind Beach, when the last of the ground along the boardwalk turned green.',
    landmark: 'The Sea Lock wakes',
    landmarkWhere: 'On Saltwind Beach, the day the Sea Lock woke up.',
  },
  moss: {
    at: 'In Elder Grove',
    patch: 'The ring of stumps comes back',
    patchWhere: 'In Elder Grove, when the bare ground round the circle of old tree stumps, where Moss asked you to start, turned green again.',
    landmark: 'The Elder Tree wakes',
    landmarkWhere: 'In Elder Grove, the day the Elder Tree woke up.',
  },
  sluice: {
    at: 'At Cistern Basin',
    patch: 'The spillway comes back',
    patchWhere: 'At Cistern Basin, when the last of the ground by the spillway turned green.',
    landmark: 'The Old Cistern wakes',
    landmarkWhere: 'At Cistern Basin, the day the Old Cistern woke up and springs started to fill the dry bowl.',
  },
  tock: {
    at: 'In Clock Plaza',
    patch: 'The plaza comes back',
    patchWhere: 'In Clock Plaza, when the last patch of the plaza turned green.',
    landmark: 'The Clock Tower wakes',
    landmarkWhere: 'In Clock Plaza, the day the Clock Tower woke up.',
  },
  gable: {
    at: 'On the Terraces',
    patch: 'The roof garden comes back',
    patchWhere: 'Up on the rooftops of the Terraces, when the last of the roof garden turned green.',
    landmark: 'The Rooftop Core wakes',
    landmarkWhere: 'On the Terraces, the day the Rooftop Core woke up.',
  },
  fern: {
    at: 'In the Glasshouse Gardens',
    patch: 'The nursery beds come back',
    patchWhere: 'In the Glasshouse Gardens, when the last of the nursery beds turned green.',
    landmark: 'The Great Greenhouse wakes',
    landmarkWhere: 'In the Glasshouse Gardens, the day the Great Greenhouse woke up.',
  },
  vega: {
    at: 'On Observatory Hill',
    patch: 'The hilltop comes back',
    patchWhere: 'On Observatory Hill one evening, when the hilltop had turned green and the glow-worms came out at dusk.',
    landmark: 'The Sky Observatory wakes',
    landmarkWhere: 'On Observatory Hill, the day the Sky Observatory woke up.',
  },
  atlas: {
    at: 'In Spire Heights',
    patch: 'Spire Square comes back',
    patchWhere: 'In Spire Heights, when the last of Spire Square turned green.',
    landmark: 'The Solar Spire wakes',
    landmarkWhere: 'In Spire Heights, the day the Solar Spire woke up.',
  },
};

function keeperScenes(keeper: string, first: number, part: StoryPart): StoryScene[] {
  const name = KEEPERS.find((k) => k.id === keeper)!.name;
  const k = KEEPER_PLACES[keeper];
  const scenes = [
    { title: `Meeting ${name}`, where: `${k.at}, the day you woke ${name} up.` },
    { title: k.patch, where: k.patchWhere },
    { title: k.landmark, where: k.landmarkWhere },
    { title: `Friends with ${name}`, where: `${k.at}, the day ${name} became your friend.` },
  ];
  return KEEPER_SCENE_KINDS.map((kind, i) => ({ id: keeperScene(keeper, kind), n: first + i, ...scenes[i], part, keeper }));
}

/** Every scene, in script order. */
export const STORY_SCENES: StoryScene[] = [
  { id: 'intro-panels', n: 1, title: 'The painted panels', where: "The maker's story of the island, told in painted pictures before your boat set out from the mainland.", part: 'intro' },
  { id: 'intro-world', n: 2, title: 'The boat reaches the island', where: "At dawn, when the morning tide carried your boat across the bay to the island's jetty and you woke up.", part: 'intro' },
  { id: 'first-page', n: 3, title: 'The first page, at the jetty', where: 'At the jetty, as you climbed out of the boat and unfolded the note the maker had tucked under your arm.', part: 'intro' },
  { id: 'tide-asleep', n: '4a', title: 'Tide talks in their sleep', where: 'At the foot of the beach steps, when you walked past Tide asleep in the sand and heard them mumble about the fountain.', part: 'firstHour' },
  { id: 'the-drawing', n: 5, title: 'The drawing', where: "In the park, when you read the maker's page on the post by the fountain, the one with his drawing of you.", part: 'firstHour' },
  { id: 'water-returns', n: 6, title: 'Water returns', where: 'In the park, the day you mended the fountain and water ran in it again.', part: 'firstHour' },
  ...keeperScenes('pylon', 7, 'ring1'),
  ...keeperScenes('tally', 11, 'ring1'),
  ...keeperScenes('tide', 15, 'ring1'),
  ...keeperScenes('moss', 19, 'ring1'),
  { id: 'pump-turns', n: 23, title: 'The pump turns', where: "In the park, the day the fountain's pump started up and you found you could hover over water.", part: 'ring2' },
  { id: 'fog-dry-basin', n: 24, title: "The fog's story, part one", where: 'At Cistern Basin, the first time you reached the rim and saw fog spilling out of the dry bowl.', part: 'ring2' },
  ...keeperScenes('sluice', 25, 'ring2'),
  ...keeperScenes('tock', 29, 'ring2'),
  ...keeperScenes('gable', 33, 'ring2'),
  { id: 'fog-basin-fills', n: 37, title: "The fog's story, part two", where: 'At Cistern Basin, straight after the Old Cistern woke, as water filled the bowl and the fog over it drifted away.', part: 'ring2' },
  { id: 'garden-climbs', n: 38, title: 'The garden climbs', where: 'In the park, the day ivy grew up the lamp posts round the fountain and you learned to climb.', part: 'ring3' },
  { id: 'light-on-roofs', n: 39, title: 'Light on the roofs', where: 'In the park, the day the fountain lit up gold and you learned to glide.', part: 'ring3' },
  { id: 'broken-bridge', n: 40, title: 'The broken bridge', where: 'At the broken bridge to the Glasshouse Gardens, the first time you got there and watched a hedgehog turn back.', part: 'ring3' },
  ...keeperScenes('fern', 41, 'ring3'),
  ...keeperScenes('vega', 45, 'ring3'),
  ...keeperScenes('atlas', 49, 'ring3'),
  { id: 'great-bloom', n: 53, title: 'The Great Bloom, and his last page', where: 'At the fountain at dawn, with all ten Keepers round it, the day you brought the Heart Seed and the Star Lens and the island bloomed.', part: 'bloom' },
];

export const STORY_SCENE_IDS = new Set(STORY_SCENES.map((s) => s.id));

/**
 * Watching a moment again (the journal): `{gift}` for a Keeper's waking that played before the game kept what was
 * handed over ("Five things, for me?"), and the note when a moment can't play just now (something else is on).
 */
export const REPLAY_GIFT = 'things';
export const REPLAY_BUSY = "That moment can't play just now. Try again in a little while.";
