// Story epic #971, #982: the main story's scenes, the plot's beats from the first page to the Great Bloom, as data
// (shapes in src/story/SceneTypes.ts). Every word is the approved script's (docs/story/script.md, approved 7 Dec
// 2026), copied word for word; the maker's pages are also his pages in data/journal.ts, and a test keeps the two the
// same. Kept apart from the Keepers' own scenes (#981, data/scenes.ts) so the two never get in each other's way.
// Scene ids are kept forever: saves remember scenes by them (data/storyScenes.ts lists them for the journal).

import { FIRST_PAGE, LAST_PAGE } from './journal';
import { workshopWindow } from './makerWorkshop';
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
  /** where Sluice sleeps, at the north-west corner of the bowl (data/oldcity KEEPER_SPOTS) */
  sluice: { x: 38, z: 37 },
  /** the old lamp post north-east of the fountain Bloombot climbs in scene 38, looking north toward the Terraces (one of
   * four round the plaza: PARK_LAMPS) */
  lampPost: { x: 11, z: 5 },
  /** out over the island to the north-east, where the fog still lies over the far regions (Clock Plaza, the Terraces) */
  farFog: { x: 40, z: -24 },
  /** the middle of the broken bridge's gap */
  bridge: { x: -35, z: 0 },
  /** the Long Causeway's broken middle, out in the bay (data/mainland MAINLAND.broken, z 7 to 8) */
  causeway: { x: 124, z: 7 },
  /** the maker's workshop where the causeway reaches the mainland: its window over the slipway (data/makerWorkshop) */
  workshop: workshopWindow(),
};

/** Every Keeper, for the ring round the fountain at the Great Bloom. */
export const ALL_KEEPERS = ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas'];

/** The broken bridge to the Glasshouse Gardens (its gate's cells, data/oldcity g-glasshouse): from (-36, 0), 4 × 2. */
export const BRIDGE = { x: -36, z: 0, w: 4, d: 2 };
/** its gate: once mended, the hedgehog from scene 40 crosses first (app/Game) */
export const BRIDGE_GATE = 'g-glasshouse';
/** The four old lamp posts round the park's plaza (data/city PARK_LAYOUT's lamps), where the ivy climbs in scene 38. */
export const PARK_LAMPS: readonly { x: number; z: number }[] = [
  { x: 4, z: 12 },
  { x: 5, z: 4 },
  { x: 11, z: 5 },
  { x: 13, z: 11 },
];

/** Cistern Basin's sunken bowl (the region's level 0 stamp): its rim is the edge of this box. */
export const BASIN = { x: 36, z: 36, w: 40, d: 24 };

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
        "The fountain also needs the dead ground around it brought back to life, one patch at a time. You'll learn how to do that once you're up there.",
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
    { kind: 'act', id: 'float', actor: 'bloombot', shot: { look: 'bloombot', alone: true, seconds: 2, closer: 20, from: 0, close: { pitch: 1, lens: 46, height: 0.55, follow: true } }, act: { gestures: [{ name: 'float' }], note: "Water leaps higher. Bloombot's feet lift off the ground. It bobs in the air above the basin for a second, wobbles, and drops back down." } },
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

/** Script scene 24: the fog's story, part one (the dry basin). No words; the page post nearby glows. */
export const FOG_DRY_BASIN: SceneDef = {
  id: 'fog-dry-basin',
  num: '24',
  title: "The fog's story, part one: the dry basin",
  trigger: { on: 'near', x: BASIN.x, z: BASIN.z, w: BASIN.w, d: BASIN.d, tiles: 2 },
  frame: {
    actors: ['bloombot'],
    look: MAIN_SPOTS.cistern,
    note: 'The huge cracked bowl of the Old Cistern. Fog rolling slowly out of it and over the rim. Sluice asleep on the rim, very small.',
  },
  steps: [
    {
      kind: 'act',
      id: 'bowl',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.cistern, wide: true, seconds: 4 },
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.cistern }], note: 'No words. The camera pulls back from Bloombot to show the whole bowl. Fog spills over the edge like water.' },
    },
    { kind: 'act', id: 'back', actor: 'bloombot', act: { chirp: 'warble', eyes: 'worried', gestures: [{ name: 'stepBack' }], note: 'Bloombot steps back from the rim. Worried warble.' } },
    {
      kind: 'act',
      id: 'sluice',
      actor: 'bloombot',
      cue: 'page-glow',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.sluice }], note: 'Then it sees Sluice asleep,' },
    },
    { kind: 'act', id: 'walk', actor: 'bloombot', act: { gestures: [{ name: 'walkToward', at: MAIN_SPOTS.sluice }], note: 'and walks toward them.' } },
  ],
};

/** Script scene 37: the fog's story, part two (the basin fills), straight after the Old Cistern wakes. */
export const FOG_BASIN_FILLS: SceneDef = {
  id: 'fog-basin-fills',
  num: '37',
  title: "The fog's story, part two: the basin fills",
  // "straight after scene 27": the Old Cistern waking; Sluice's own landmark scene (#981) comes first in the list,
  // so when both wait on the same moment it plays first and this one follows it
  trigger: { on: 'landmark.woke', keeper: 'sluice' },
  frame: { actors: ['bloombot', 'sluice'], look: MAIN_SPOTS.cistern, note: 'The whole basin from above. Sluice and Bloombot on the rim.' },
  steps: [
    {
      kind: 'act',
      id: 'fills',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.cistern, wide: true, seconds: 7 },
      cue: 'basin-fills',
      act: {
        gestures: [{ name: 'look', at: MAIN_SPOTS.cistern }],
        note: 'Water wells up from the springs and spreads across the bottom of the bowl. As it rises, the fog over the basin thins, and the last of it slips over the rim and away. The streets round the basin come into view.',
      },
    },
    { kind: 'say', id: 'watched', speaker: 'sluice', text: 'The fog came up out of this bowl the week the basin went dry. I was here. I watched it come.' },
    { kind: 'act', id: 'coo', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'look', at: 'sluice' }], note: 'Bloombot: looks at Sluice. Soft coo.' } },
    { kind: 'say', id: 'where', speaker: 'sluice', text: "Where's it going now? Out to sea, do you think? ...Fog doesn't like green ground. I've noticed that." },
    {
      kind: 'act',
      id: 'out',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.farFog, wide: true, seconds: 4 },
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.farFog }, { name: 'nod' }], note: 'Bloombot: looks out over the island, at the fog still lying over the far regions. Nod.' },
    },
  ],
};

/** Script scene 38: the garden climbs (ring 3 opens). Ivy runs up the old lamp posts; the same Keeper as scene 23. */
export const GARDEN_CLIMBS: SceneDef = {
  id: 'garden-climbs',
  num: '38',
  title: 'The garden climbs',
  trigger: { on: 'fountain.step', step: 3 },
  guide: RING1_KEEPERS,
  gather: 'walkUp',
  frame: { actors: ['bloombot', 'guide'], look: MAIN_SPOTS.fountain, note: 'The fountain. Vines running up the old lamp posts round the park. The same Keeper as scene 23.' },
  steps: [
    {
      kind: 'act',
      id: 'ivy',
      actor: 'bloombot',
      // the lamp post north of the fountain, close enough to see the leaves climb, with the plaza round it
      shot: { look: MAIN_SPOTS.lampPost, alone: true, seconds: 5, closer: 12 },
      cue: 'ivy',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.lampPost }], note: 'Ivy climbs the lamp posts round the fountain.' },
    },
    {
      kind: 'act',
      id: 'climb',
      actor: 'bloombot',
      // seen from the east at Bloombot's height, close, on a longer lens: Bloombot climbs the post's south side, so the
      // post fills half the view from top to bottom with Bloombot holding on partway up, and nothing stands in front
      shot: { look: MAIN_SPOTS.lampPost, alone: true, seconds: 3, closer: 20, from: 115, close: { pitch: 4, lens: 40, height: 0.95 } },
      act: { chirp: 'trill', eyes: 'happy', gestures: [{ name: 'climbPost', at: MAIN_SPOTS.lampPost }], note: 'Bloombot grabs a vine, climbs halfway up a lamp post, and looks out from it. Happy trill.' },
    },
    { kind: 'say', id: 'see-pylon', for: 'pylon', speaker: 'pylon', text: 'Up the lamp post, like the ivy! Can you see the mast from up there?' },
    { kind: 'say', id: 'see-tally', for: 'tally', speaker: 'tally', text: "Halfway up a lamp post. I've seen it all now." },
    { kind: 'say', id: 'see-tide', for: 'tide', speaker: 'tide', text: "...You're climbing now." },
    { kind: 'say', id: 'see-moss', for: 'moss', speaker: 'moss', text: "Look at you, up the post like ivy. I used to climb trees. ...No, I didn't." },
    {
      kind: 'say',
      id: 'roofs-pylon',
      for: 'pylon',
      speaker: 'pylon',
      text: "You can climb now, so you can get up onto the roofs! The Terraces, all those rooftops north of Mast Row! And the tall glass towers of Spire Heights, off to the north-west! A walkway between two towers fell across the road there, and you can climb over it now! Nobody's been up those towers since their lifts stopped working!",
    },
    {
      kind: 'say',
      id: 'roofs-tally',
      for: 'tally',
      speaker: 'tally',
      text: "That's the roofs open to you. The Terraces, north of Mast Row. And the glass towers of Spire Heights to the north-west, if you're daft enough to climb over the walkway that fell across their road. Nobody's been up those towers since the lifts inside them stopped. I'd know. I'd have counted them.",
    },
    {
      kind: 'say',
      id: 'roofs-tide',
      for: 'tide',
      speaker: 'tide',
      text: "The roofs are open to you. The Terraces... north, past Mast Row. Then the tall towers, Spire Heights, to the north-west... past the walkway that fell across the road. Nobody's been up there for years.",
    },
    {
      kind: 'say',
      id: 'roofs-moss',
      for: 'moss',
      speaker: 'moss',
      text: "You'll get onto the roofs now. The Terraces, they're called, north of Mast Row. And onto the tall towers of Spire Heights, past the walkway that fell across the road out north-west. The lifts in those towers stopped years ago, so nobody's been up there since.",
    },
  ],
};

/** Script scene 39: light on the roofs (the cliff). The fountain lit gold; the same Keeper as scene 23. */
export const LIGHT_ON_ROOFS: SceneDef = {
  id: 'light-on-roofs',
  num: '39',
  title: 'Light on the roofs',
  trigger: { on: 'fountain.step', step: 4 },
  guide: RING1_KEEPERS,
  gather: 'walkUp',
  frame: { actors: ['bloombot', 'guide'], look: MAIN_SPOTS.fountain, note: 'The fountain lit gold. The same Keeper.' },
  steps: [
    {
      kind: 'act',
      id: 'glide',
      actor: 'bloombot',
      // low and from the side, close, following Bloombot through the hop: the far plaza shows under it, so the gap reads
      shot: { look: 'bloombot', alone: true, seconds: 2, closer: 20, from: 135, close: { pitch: 1, lens: 46, height: 0.55, follow: true } },
      act: { chirp: 'hello', eyes: 'happy', gestures: [{ name: 'glideHop', at: 'guide' }], note: "Bloombot hops off the fountain's rim and, instead of dropping, drifts a little way, arms out. Lands. Hello chirp, very pleased with itself." },
    },
    {
      kind: 'say',
      id: 'glide-pylon',
      for: 'pylon',
      speaker: 'pylon',
      text: "Gliding! You're gliding. Climb up onto the Terraces' roofs, go to the east edge and give it a go, and you'd glide right across to Observatory Hill! There's an old observatory up there, a big dome with a telescope, and a Keeper asleep beside it! If the wind's right and you don't look down. Try it!",
    },
    {
      kind: 'say',
      id: 'glide-tally',
      for: 'tally',
      speaker: 'tally',
      text: "You're gliding now. Right. Climb onto the Terraces' roofs, stand at the east edge, and you could glide across to Observatory Hill. That's the cliff with the old observatory on it, the domed building with a telescope inside. Thirty metres, give or take.",
    },
    {
      kind: 'say',
      id: 'glide-tide',
      for: 'tide',
      speaker: 'tide',
      text: "...You can glide now. Climb up on the Terraces' roofs... stand at the east edge... and you'll glide across to Observatory Hill... the cliff with the domed observatory on top.",
    },
    {
      kind: 'say',
      id: 'glide-moss',
      for: 'moss',
      speaker: 'moss',
      text: "You came down like a seed! There's an old observatory, a domed building with a telescope, up on the cliff east of the Terraces' roofs. Stand at the edge of those roofs, have a go, and you'll float across. Nobody's been up there in years. Go on, then.",
    },
  ],
};

/** Script scene 40: the broken bridge. A hedgehog tries to find a way across and turns back. */
export const BROKEN_BRIDGE: SceneDef = {
  id: 'broken-bridge',
  num: '40',
  title: 'The broken bridge',
  trigger: { on: 'near', x: BRIDGE.x, z: BRIDGE.z, w: BRIDGE.w, d: BRIDGE.d, tiles: 3 },
  frame: {
    actors: ['bloombot'],
    look: MAIN_SPOTS.bridge,
    note: 'The bridge with its middle gone. The timber stacked on the bank, grey with age. A hedgehog trying to find a way across and turning back.',
  },
  steps: [
    {
      kind: 'act',
      id: 'hedgehog',
      actor: 'bloombot',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.bridge }], visitor: { kind: 'hedgehog', perch: 'sniff', seconds: 3, from: 'side' }, note: 'A hedgehog trying to find a way across and turning back. Bloombot watches the hedgehog.' },
    },
    { kind: 'act', id: 'coo', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'tilt' }], note: 'Head tilt. Soft coo.' } },
  ],
};

/**
 * Script scene 53: the Great Bloom, and his last page. All ten Keepers stand round the fountain. The bloom's own show
 * (the light running out, the birds' heart, the causeway rising) plays on its beats here, not before (app/StoryWorld).
 */
export const GREAT_BLOOM: SceneDef = {
  id: 'great-bloom',
  num: '53',
  title: 'The Great Bloom, and his last page',
  trigger: { on: 'fountain.step', step: 5 },
  gather: 'ring',
  frame: { actors: ['bloombot', ...ALL_KEEPERS], look: MAIN_SPOTS.fountain, note: 'All ten Keepers round the fountain at dawn. Bloombot on the rim.' },
  steps: [
    // the whole ring, pulled back from the south (no lamp post stands on that side of the fountain), so the fountain
    // and all ten Keepers read
    { kind: 'act', id: 'rim', actor: 'bloombot', shot: { look: MAIN_SPOTS.fountain, alone: true, seconds: 4, closer: 8, from: 20 }, act: { gestures: [{ name: 'look', at: MAIN_SPOTS.fountain }, { name: 'hop' }], note: 'The ten Keepers stand in a ring round the fountain. Bloombot climbs onto the rim with the tin and the lens.' } },
    { kind: 'act', id: 'seed', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'holdOut', item: 'heartSeed', at: MAIN_SPOTS.fountain }], note: "Bloombot opens Fern's tin and tips the Heart Seed into the water. Soft coo." } },
    { kind: 'act', id: 'lens', actor: 'bloombot', cue: 'lens-light', act: { gestures: [{ name: 'holdUp', item: 'starLens' }], note: 'Bloombot holds up the Star Lens. The first sun of the morning comes through it in one bright point onto the water.' } },
    {
      kind: 'act',
      id: 'light',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.fountain, wide: true, seconds: 5 },
      cue: 'bloom-light',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.fountain }], note: 'Light runs out from the fountain along the ground in every direction, through the park, past the hedges, up the towers. Flowers open as it passes.' },
    },
    {
      kind: 'act',
      id: 'birds',
      actor: 'bloombot',
      shot: { look: MAIN_SPOTS.fountain, wide: true, seconds: 6 },
      cue: 'bird-heart',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.fountain }], note: 'Birds fly in from both sides of the sky and make a heart over the island (the flock the game already has).' },
    },
    {
      kind: 'act',
      id: 'causeway',
      actor: 'bloombot',
      // (the camera glides out along the bay, about five seconds, then holds on the road coming up)
      shot: { look: MAIN_SPOTS.causeway, alone: true, seconds: 8 },
      cue: 'causeway',
      act: { gestures: [{ name: 'look', at: MAIN_SPOTS.causeway }], note: 'Out in the bay, the old causeway rises out of the water.' },
    },
    { kind: 'say', id: 'tin', speaker: 'fern', text: "There's... there's something tucked in the lid of the tin. I never opened the lid, because the maker told me not to until the seeds were in the fountain." },
    { kind: 'act', id: 'lid', actor: 'bloombot', act: { gestures: [{ name: 'turn' }, { name: 'tilt' }], note: 'Bloombot: turns the lid over. A folded page is tucked inside. Head tilt. Unfolds it.' } },
    {
      kind: 'say',
      id: 'page',
      speaker: 'maker',
      title: 'His last page',
      page: LAST_PAGE,
      voice: 'V29',
      text: "If this has found you, the island's blooming. The bees are back, and the frogs in the ponds, and the swallows up on the Spire. I built you to help the place grow back gently, at its own pace, and you did. Did the sparrow ever come back to drink at the fountain? I hope so. There's more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends.",
    },
    { kind: 'act', id: 'holds', actor: 'bloombot', act: { gestures: [{ name: 'hug', item: 'page' }, { name: 'look', at: 'pylon' }, { name: 'look', at: 'fern' }, { name: 'look', at: 'atlas' }], note: 'Bloombot holds the page to its chest, the way it did at the jetty. Looks round at the Keepers one by one.' } },
    { kind: 'say', id: 'friends', speaker: 'pylon', text: 'Did you hear that? "Take your friends." That\'s us! That\'s us, isn\'t it?' },
    { kind: 'say', id: 'road', speaker: 'tide', text: 'The old road across the bay is up out of the water. ...Look where it goes.' },
    {
      kind: 'act',
      id: 'window',
      actor: 'bloombot',
      // (along the risen causeway, about five seconds, then the long look the script asks for)
      shot: { look: MAIN_SPOTS.workshop, alone: true, seconds: 10, closer: 6 },
      act: { chirp: 'coo', gestures: [{ name: 'look', at: MAIN_SPOTS.workshop }], note: 'Camera: along the risen causeway, across the bay to the mainland shore. A slipway, and above it a workshop window, the one from the third panel of the intro, dark now. The callback is only the picture. Nobody names it. Bloombot: looks for a long moment. Soft coo.' },
    },
    { kind: 'say', id: 'walk', speaker: 'atlas', text: "I'll walk across that road with you. Slowly." },
    { kind: 'say', id: 'hurry', speaker: 'moss', text: "Mm. There's no hurry." },
    { kind: 'act', id: 'trill', actor: 'bloombot', act: { chirp: 'trill', times: 3, eyes: 'happy', gestures: [{ name: 'turn', at: MAIN_SPOTS.causeway }], note: 'Bloombot: happy trill, the longest one in the game. Turns toward the causeway.' } },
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
  'garden-climbs': { title: "Bloombot can climb now. Walk up to a ladder or a climbable wall and press {interact}. The Terraces' roofs are up the ladder north of Mast Row." },
  'light-on-roofs': { title: "Bloombot can glide now. Walk up to a high edge and press {interact} to glide down and across. To reach Observatory Hill, climb onto the Terraces' roofs and glide from their east edge." },
};

/** The main story's scenes, in story order. */
export const MAIN_SCENES: readonly SceneDef[] = [FIRST_PAGE_SCENE, TIDE_ASLEEP, THE_DRAWING, WATER_RETURNS, PUMP_TURNS, FOG_DRY_BASIN, FOG_BASIN_FILLS, GARDEN_CLIMBS, LIGHT_ON_ROOFS, BROKEN_BRIDGE, GREAT_BLOOM];
