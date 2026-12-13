// Story epic #971: the conversation scenes, as data (shapes in src/story/SceneTypes.ts). Every word is the approved
// script's (docs/story/script.md, approved 7 Dec 2026), copied word for word; a content ticket adds a scene here and
// nothing else. Scene ids are kept forever: saves remember scenes and replies by them. Ids (agreed with #977):
// meet-, patch-, landmark-, friends-<keeper> for each Keeper's four scenes; intro-panels, intro-world, first-page,
// tide-asleep, the-drawing, water-returns, pump-turns, fog-dry-basin, fog-basin-fills, garden-climbs, light-on-roofs,
// broken-bridge, great-bloom for the rest.

import type { SceneDef } from '../story/SceneTypes';
import { MAIN_SCENES } from './scenesMain';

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

/** Every scene in the game: the Keepers' own here, the main story's (#982) in data/scenesMain. */
export const SCENES: readonly SceneDef[] = [MEET_PYLON, ...MAIN_SCENES];
