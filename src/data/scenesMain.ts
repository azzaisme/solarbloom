// Story epic #971, #982: the main story's scenes, the plot's beats from the first page to the Great Bloom, as data
// (shapes in src/story/SceneTypes.ts). Every word is the approved script's (docs/story/script.md, approved 7 Dec
// 2026), copied word for word; the maker's pages are also his pages in data/journal.ts, and a test keeps the two the
// same. Kept apart from the Keepers' own scenes (#981, data/scenes.ts) so the two never get in each other's way.
// Scene ids are kept forever: saves remember scenes by them (data/storyScenes.ts lists them for the journal).

import { FIRST_PAGE } from './journal';
import type { SceneDef } from '../story/SceneTypes';

/** Where the main scenes look: ground cells (data/oldcity). */
export const MAIN_SPOTS = {
  /** the broad stone steps from the beach up into the park (PARK_SET.ramps) */
  beachSteps: { x: 8, z: 14 },
  /** the fountain in the middle of the park (two cells square from 7, 7) */
  fountain: { x: 7, z: 7 },
  /** the gap in the park's north hedge, toward Mast Row and the first of the lights past the hedges */
  northHedge: { x: 7, z: -1 },
  /** the Old Cistern, in the middle of Cistern Basin, south-east of the park */
  cistern: { x: 56, z: 48 },
};

/** The four ring 1 Keepers, in the script's order: the first one Bloombot woke is the guide at the fountain. */
export const RING1_KEEPERS = ['pylon', 'tally', 'tide', 'moss'];

/** Script scene 3: the first page, at the jetty (his note, read as Bloombot steps off the jetty onto the sand). */
export const FIRST_PAGE_SCENE: SceneDef = {
  id: 'first-page',
  num: '3',
  title: 'The first page, at the jetty',
  trigger: { on: 'page.read', page: FIRST_PAGE },
  frame: {
    actors: ['bloombot'],
    look: MAIN_SPOTS.beachSteps,
    note: 'The page, full screen in his handwriting, over a soft view of the jetty. He reads it aloud as it shows (V07 in the recording list). The words on the page are the words he says.',
  },
  steps: [
    {
      kind: 'say',
      id: 'page',
      speaker: 'maker',
      title: 'Start with the park',
      page: FIRST_PAGE,
      voice: 'V07',
      text:
        "Good morning, little one. If you're reading this, you've woken up and the boat has brought you to the island's jetty. Good.\n\n" +
        "Climb the stone steps at the top of the beach and you'll come to the old park. In the middle of the park there's a fountain. Its pipes are broken, and it needs mending before anything here can grow. Start by digging through the piles of rubble you find (there's one right in front of you) and keep what you dig up. Then walk up to the fountain and press {interact} beside it, and it will show you a list of everything it needs, and how many of each.\n\n" +
        "The fountain also needs the grey ground around it brought back to life, one patch at a time. You'll learn how to do that once you're up there.",
    },
    {
      kind: 'act',
      id: 'hold',
      actor: 'bloombot',
      act: { chirp: 'coo', gestures: [{ name: 'hug', item: 'page' }, { name: 'look', at: MAIN_SPOTS.beachSteps }], note: 'Bloombot closes the page and holds it to its chest for a moment. Soft coo. Looks up the beach to the steps.' },
    },
  ],
};

/** Script scene 4a: Tide talks in their sleep (the first voice in the game, and it points uphill). */
export const TIDE_ASLEEP: SceneDef = {
  id: 'tide-asleep',
  num: '4a',
  title: 'Tide talks in their sleep',
  trigger: { on: 'near', keeper: 'tide', tiles: 3, asleep: true },
  frame: {
    actors: ['bloombot', 'tide'],
    look: MAIN_SPOTS.beachSteps,
    note: 'Tide half buried in the sand, facing the sea. Bloombot on the way up from the jetty. The steps up to the park behind.',
  },
  steps: [
    { kind: 'say', id: 'mumble', speaker: 'tide', manner: 'asleep, slow, muffled', text: "…the fountain up in the park's stopped… somebody ought to start the fountain again…" },
    {
      kind: 'act',
      id: 'listen',
      actor: 'bloombot',
      act: { chirp: 'question', gestures: [{ name: 'still' }, { name: 'tilt' }, { name: 'look', at: 'tide' }, { name: 'look', at: MAIN_SPOTS.beachSteps }], note: 'Bloombot: stops. Head tilt. Looks at Tide, then up the steps toward the park. Question chirp.' },
    },
  ],
};

/** Script scene 5: the drawing (the second page, on the post by the fountain), and a sparrow. */
export const THE_DRAWING: SceneDef = {
  id: 'the-drawing',
  num: '5',
  title: 'The drawing',
  trigger: { on: 'page.read', page: 'p-park-2' },
  frame: { actors: ['bloombot'], look: MAIN_SPOTS.fountain, note: 'Bloombot at the post, the page on screen.' },
  steps: [
    { kind: 'say', id: 'page', speaker: 'maker', title: 'A drawing of you', page: 'p-park-2', voice: 'V08', text: "Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener." },
    { kind: 'act', id: 'hands', actor: 'bloombot', act: { gestures: [{ name: 'lookSelf' }], note: 'The page closes. Bloombot looks down at its own hands,' } },
    { kind: 'act', id: 'head', actor: 'bloombot', act: { gestures: [{ name: 'lookSelf' }, { name: 'tilt' }], note: 'then up at the top of its own head. Head tilt.' } },
    {
      kind: 'act',
      id: 'sparrow',
      actor: 'bloombot',
      act: { chirp: 'trill', eyes: 'happy', gestures: [{ name: 'freeze' }], visitor: { kind: 'songbird', perch: 'head', seconds: 4 }, note: 'A sparrow flutters down and lands on Bloombot\'s head. Bloombot freezes, eyes curving up, and lets out a tiny happy trill. The sparrow stays a few seconds and flies off.' },
    },
  ],
};

/** Script scene 6: water returns (ring 1 opens). Shots A to C are the fountain's waking and the look round the park. */
export const WATER_RETURNS: SceneDef = {
  id: 'water-returns',
  num: '6',
  title: 'Water returns',
  trigger: { on: 'fountain.step', step: 1 },
  frame: { actors: ['bloombot'], look: MAIN_SPOTS.northHedge, note: 'The fountain, Bloombot beside it, then the park\'s hedges and the sky over them.' },
  steps: [
    {
      kind: 'act',
      id: 'lights',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.northHedge },
      act: { chirp: 'question', gestures: [{ name: 'look', at: MAIN_SPOTS.northHedge }, { name: 'tilt' }], note: 'Back on Bloombot, looking out at the lights. Head tilt, question chirp. A green glow pulses in the nearest hedge.' },
    },
    {
      kind: 'say',
      id: 'tag',
      speaker: 'maker',
      voice: 'V31',
      text: "You did it, little one, the fountain's running! Now, past the dead hedges around the park you'll find my old friends, the Keepers. They're robots who used to look after this city, one for each part of it. They'll be asleep at their posts by now, and stiff as old gates. Follow the lights past the hedges, stand close to a sleeping robot and give it a pulse, and it'll tell you what it needs to wake up.",
    },
  ],
};

/** Script scene 23: the pump turns (ring 2 opens). The first ring 1 Keeper Bloombot woke walks up to see it. */
export const PUMP_TURNS: SceneDef = {
  id: 'pump-turns',
  num: '23',
  title: 'The pump turns',
  trigger: { on: 'fountain.step', step: 2 },
  guide: RING1_KEEPERS,
  gather: 'walkUp',
  frame: {
    actors: ['bloombot', 'guide'],
    look: MAIN_SPOTS.fountain,
    note: 'The fountain, running full, and the first Keeper Bloombot woke, who has walked up to see it.',
  },
  steps: [
    // close on Bloombot, the fountain behind it, so its feet off the ground read
    { kind: 'act', id: 'float', actor: 'bloombot', shot: { look: 'bloombot', alone: true, seconds: 2, closer: 20, from: 135, close: { pitch: 4, lens: 46, height: 0.9, follow: true } }, act: { gestures: [{ name: 'float' }], note: "Water leaps higher. Bloombot's feet lift off the ground. It bobs in the air above the basin for a second, wobbles, and drops back down." } },
    { kind: 'act', id: 'warble', actor: 'bloombot', act: { chirp: 'warble', eyes: 'worried', note: 'Worried warble,' } },
    { kind: 'act', id: 'trill', actor: 'bloombot', act: { chirp: 'trill', eyes: 'happy', note: 'then a happy trill.' } },
    { kind: 'say', id: 'see-pylon', for: 'pylon', speaker: 'pylon', text: 'You\'re floating! Are you flying? Is that flying?' },
    { kind: 'say', id: 'see-tally', for: 'tally', speaker: 'tally', text: "Your feet are off the ground. That's new." },
    { kind: 'say', id: 'see-tide', for: 'tide', speaker: 'tide', text: "...You're floating. Over the water, too." },
    { kind: 'say', id: 'see-moss', for: 'moss', speaker: 'moss', text: "Oh! You're up in the air. Mind yourself." },
    { kind: 'act', id: 'hover', actor: 'bloombot', act: { gestures: [{ name: 'hoverOut', at: MAIN_SPOTS.fountain }], note: 'Bloombot: hovers out over the basin and back, and hops on landing.' } },
    {
      kind: 'say',
      id: 'basin-pylon',
      for: 'pylon',
      speaker: 'pylon',
      text: "There's a big round basin past the canal, the water channel south-east of the park, and the city kept all its water in it once. Fog's thickest there, nobody's been in for years, and I bet there's a Keeper asleep on the rim! You can float over the canal now, so go and wake them! I'd come with you, but... I don't like fog.",
    },
    {
      kind: 'say',
      id: 'basin-tally',
      for: 'tally',
      speaker: 'tally',
      text: "Past the canal, the water channel south-east of the park, is the basin that held the city's water. It's had the thickest fog on the island since it ran dry, and nobody's been in since. I'd know, because I'd have counted them. There's a Keeper asleep on its rim, I'd put money on it. Go and wake them.",
    },
    {
      kind: 'say',
      id: 'basin-tide',
      for: 'tide',
      speaker: 'tide',
      text: "There's a big basin past the canal... south-east, where the water runs. It held the city's water. ...The fog's thick there. Someone's asleep on the rim, I think. Go slowly.",
    },
    {
      kind: 'say',
      id: 'basin-moss',
      for: 'moss',
      speaker: 'moss',
      text: "There's a big round basin past the canal, the water channel south-east of here... the city kept its water in it. The fog's worst there. Nobody goes in. I wouldn't. But you might... and there's a Keeper asleep on the edge, I think, who'd be glad of the company.",
    },
    {
      kind: 'act',
      id: 'basin',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.cistern, wide: true, seconds: 4.5 },
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.cistern }], note: 'Camera: a slow turn south-east toward Cistern Basin, a grey wall of fog over it.' },
    },
  ],
};

/**
 * What the game says once, as a toast, when a main scene has played to its end or been skipped (never when it's
 * watched again): the script's "Hint, once" and "One toast, once" lines, word for word. Keys fill in as the player's
 * own.
 */
export const MAIN_SCENE_HINTS: Record<string, { title: string; body?: string; gold?: boolean; seconds?: number }> = {
  // the fountain's own news, held back until the scene: "Then, and only then, the hedge" (°, the game's words)
  'water-returns': { title: '⛲ Water returns!', body: 'Dead hedges still wall in the park. Walk up to the green glow in one and hold {interact} to prune a way through.', gold: true, seconds: 7 },
  // then the journal's key, the way the game already names it (ui/words: the backpack holds the journal)
  'the-drawing': { title: "The maker's pages are scattered through the city. Each page you find goes in the journal.", body: 'Press {backpack} to open your backpack: what you carry, your requests and your journal.' },
  'pump-turns': { title: "Bloombot can hover over deep water now. Walk up to the water's edge and press {interact} to hover across. Cross the canal south-east of the park to reach Cistern Basin, where another Keeper is asleep." },
};

/** The main story's scenes, in story order. */
export const MAIN_SCENES: readonly SceneDef[] = [FIRST_PAGE_SCENE, TIDE_ASLEEP, THE_DRAWING, WATER_RETURNS, PUMP_TURNS];
