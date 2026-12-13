// Story epic #971: the conversation scenes, as data (shapes in src/story/SceneTypes.ts). Every word is the approved
// script's (docs/story/script.md, approved 7 Dec 2026), copied word for word; a content ticket adds a scene here and
// nothing else. Scene ids are kept forever: saves remember scenes and replies by them. Ids (agreed with #977):
// meet-, patch-, landmark-, friends-<keeper> for each Keeper's four scenes; intro-panels, intro-world, first-page,
// tide-asleep, the-drawing, water-returns, pump-turns, fog-dry-basin, fog-basin-fills, garden-climbs, light-on-roofs,
// broken-bridge, great-bloom for the rest.

import type { SceneDef } from '../story/SceneTypes';

/** Script scene 7, "Meeting Pylon" (#976's sample scene: it proves the scene system end to end). */
export const MEET_PYLON: SceneDef = {
  id: 'meet-pylon',
  num: '7',
  title: 'Meeting Pylon',
  trigger: { on: 'keeper.woke', keeper: 'pylon' },
  frame: {
    actors: ['bloombot', 'pylon'],
    look: { spot: 'landmark' },
    note: 'Pylon, slumped against a lamp post at the foot of Mast Row, copper pipe in hand. Bloombot in front. The dark Signal Mast behind, far up the street.',
  },
  steps: [
    { kind: 'say', id: 'signal', speaker: 'pylon', text: "Signal! Signal! Five {gift}, for me? Signal received! I'm Pylon, the signal keeper here on Mast Row! Is it morning? Who's... oh, you woke me up!" },
    { kind: 'say', id: 'maker', speaker: 'pylon', text: "Wait, you're the little robot the maker built, aren't you? He told me you'd come one day, so I've been standing here waiting for the signal ever since, and... how long has that been?" },
    { kind: 'act', id: 'shrug', actor: 'bloombot', act: { gestures: [{ name: 'shrug' }], note: 'Bloombot: shrug.' } },
    {
      kind: 'say',
      id: 'mast',
      speaker: 'pylon',
      text: "Doesn't matter! See the tall mast at the top of the street? That's the Signal Mast, and it used to give orders to every machine in the city. All day I passed its orders down the street: pump more water, dig deeper. I never once asked why.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
    {
      kind: 'reply',
      id: 'why',
      choices: [
        {
          id: 'ask',
          label: 'Ask why',
          act: { chirp: 'question', gestures: [{ name: 'tilt' }, { name: 'look', at: { spot: 'landmark' } }], note: 'Head tilt, question chirp, looks up at the mast.' },
          answer: [{ kind: 'say', id: 'why-ask', speaker: 'pylon', text: "Why? ...Huh. Nobody's ever asked me that before. Give me a few days to think about it." }],
          later: { scene: 'landmark-pylon', speaker: 'pylon', text: "Hey, the day you woke me up, you asked me why I passed on the mast's orders. I've got an answer now! I'll pass on whatever keeps the swallows happy, so they've got somewhere to sit! That's my answer." },
        },
        {
          id: 'pat',
          label: "Pat Pylon's arm",
          act: { chirp: 'coo', gestures: [{ name: 'pat', at: 'pylon' }], note: "Reaches up and pats Pylon's arm. Soft coo." },
          answer: [{ kind: 'say', id: 'why-pat', speaker: 'pylon', text: "Ha, thanks! I'm fine, just a bit rusty in the elbow after all that standing." }],
          later: { scene: 'friends-pylon', speaker: 'pylon', text: "You patted my arm the day you woke me up, and I've been patting everybody since. Tally, the Keeper down at the market, hates it." },
        },
        {
          id: 'listen',
          label: 'Listen to the street',
          act: { gestures: [{ name: 'turn', at: { spot: 'street' } }, { name: 'still' }], note: 'Turns and looks down the empty street. Stands very still.' },
          answer: [{ kind: 'say', id: 'why-listen', speaker: 'pylon', text: "...It's quiet, isn't it? This street used to be so noisy. It never used to be this quiet." }],
          later: { scene: 'patch-pylon', speaker: 'pylon', text: 'Remember how quiet the street was when you woke me? Listen now. No, really listen... bees!' },
        },
      ],
    },
    { kind: 'say', id: 'job', speaker: 'pylon', text: "Right, a proper job for you! I'd like to plant flowers along the edges of this street, and for that I need 8 Seeds. Dig them out of the glinting piles of broken flower pots around the fountain in the park, then bring them back here to me and press {interact}!" },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'pylon',
      text: "And these are for you! They're plans for power poles and wire. Build a Solar Panel (open Build with {buildMenu} and look under Power), and the poles carry its power to anything that needs it. Every street in the city had them once, and I knew each one by its hum! Oh, and the old tram stop right here, the busiest spot on the street! Pulse the grey ground round it till every bit of it's green, would you?",
    },
    { kind: 'act', id: 'wires', actor: 'bloombot', act: { gestures: [{ name: 'nod' }, { name: 'look', at: { spot: 'wires' } }], note: 'Bloombot: nods, then looks up at the wires, following one from pole to pole.' } },
  ],
};

/** Script scene 8, "The tram stop comes back" (#981). */
export const PATCH_PYLON: SceneDef = {
  id: 'patch-pylon',
  num: '8',
  title: 'The tram stop comes back',
  trigger: { on: 'keeper.patch', keeper: 'pylon' },
  frame: {
    actors: ['bloombot', 'pylon'],
    look: { spot: 'patch' },
    note: 'the tram stop, green. Pylon turning on the spot. A pair of swallows landing on the overhead wire.',
  },
  steps: [
    { kind: 'say', id: 'green', speaker: 'pylon', text: "Look, the tram stop's all green again! Who ordered that? Nobody ordered that, it just grew!", act: { gestures: [{ name: 'turn', at: { spot: 'patch' } }] } },
    { kind: 'callback', id: 'listen', from: { scene: 'meet-pylon', reply: 'why' } },
    { kind: 'act', id: 'swallows', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'point', at: { spot: 'patch' } }], eyes: 'happy', note: 'Bloombot: happy trill, points at the swallows.' } },
    {
      kind: 'say',
      id: 'mast',
      speaker: 'pylon',
      text: "And swallows on the wire, ha! Right. Next I'd love to wake up the Signal Mast, and it needs 20 Copper and 10 Scrap brought to its foot. There's Copper in the glinting piles all along this street! But the little junction box at the bottom has no power, so first you'll have to get power to it. Build a Solar Panel right next to the box, or run a power pole to it from a panel.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 9, "The Signal Mast wakes" (#981). */
export const LANDMARK_PYLON: SceneDef = {
  id: 'landmark-pylon',
  num: '9',
  title: 'The Signal Mast wakes',
  trigger: { on: 'landmark.woke', keeper: 'pylon' },
  frame: {
    actors: ['bloombot', 'pylon'],
    look: { spot: 'landmark' },
    note: 'the mast, lights running up to the top. The fog across Mast Row rolling back. Pylon at the base, head tipped back.',
  },
  steps: [
    { kind: 'act', id: 'hum', actor: 'pylon', act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }], note: 'The mast hums, a low note that rises and falls with the wind. Gulls wheel round the top.' } },
    { kind: 'say', id: 'weather', speaker: 'pylon', text: "The mast's humming! What's it saying? Hang on... wind from the west... rain by teatime. That's the weather! The mast's telling me the weather!" },
    { kind: 'callback', id: 'ask', from: { scene: 'meet-pylon', reply: 'why' } },
    { kind: 'act', id: 'listen', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'leanIn' }], note: 'Bloombot: leans in, listening. Soft coo.' } },
    { kind: 'say', id: 'map', speaker: 'pylon', manner: 'shouting down the empty street', text: 'Rain by teatime, everybody! ...And press {map} to look at your map, little one. The mast is showing you where every big landmark on the island is now.' },
  ],
};

/** Script scene 10, "Friends with Pylon" (#981). */
export const FRIENDS_PYLON: SceneDef = {
  id: 'friends-pylon',
  num: '10',
  title: 'Friends with Pylon',
  trigger: { on: 'keeper.friend', keeper: 'pylon' },
  frame: { actors: ['bloombot', 'pylon'], note: 'Pylon and Bloombot under the lamp post. Swallows on the wires.' },
  steps: [
    { kind: 'say', id: 'present', speaker: 'pylon', text: "Is that present for me? For me! Hang on, I've got something for you too. Somewhere. Hang on." },
    { kind: 'callback', id: 'pat', from: { scene: 'meet-pylon', reply: 'why' } },
    { kind: 'say', id: 'sign', speaker: 'pylon', text: "Here, it's the old sign from the tram stop. It's meant to say Mast Row, but... well, it says Mast Ro. The W fell off.", act: { gestures: [{ name: 'holdOut', item: 'ks-mast' }] } },
    { kind: 'act', id: 'hug', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'holdOut' }, { name: 'hug', item: 'ks-mast' }], eyes: 'happy', note: 'Bloombot: holds out both arms, takes the tram sign, hugs it. Happy trill.' } },
  ],
};

/** Every scene in the game, each Keeper's four together (meet, patch, landmark, friends). */
export const SCENES: readonly SceneDef[] = [MEET_PYLON, PATCH_PYLON, LANDMARK_PYLON, FRIENDS_PYLON];
