// Story epic #971: the conversation scenes, as data (shapes in src/story/SceneTypes.ts). Every word is the approved
// script's (docs/story/script.md, approved 7 Dec 2026), copied word for word; a content ticket adds a scene here and
// nothing else. Scene ids are kept forever: saves remember scenes and replies by them. Ids (agreed with #977):
// meet-, patch-, landmark-, friends-<keeper> for each Keeper's four scenes; intro-panels, intro-world, first-page,
// tide-asleep, the-drawing, water-returns, pump-turns, fog-dry-basin, fog-basin-fills, garden-climbs, light-on-roofs,
// broken-bridge, great-bloom for the rest.

import type { SceneDef } from '../story/SceneTypes';
import { MAIN_SCENES } from './scenesMain';
import { INTRO_SCENES } from './scenesIntro';
import { REST } from './rest';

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
          later: { scene: 'landmark-pylon', speaker: 'pylon', text: "Hey, the day you woke me up, you asked me why I passed on the mast's orders. I've got an answer now! I'll pass on whatever keeps the robins happy, so they've got somewhere to sit! That's my answer." },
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
          later: {
            scene: 'patch-pylon',
            speaker: 'pylon',
            text: 'Remember how quiet the street was when you woke me? Listen now. No, really listen... bees!',
            // #981: and a bumblebee comes to Bloombot as he says it
            act: { gestures: [{ name: 'look', at: { spot: 'visitors' } }], visitor: { kind: 'bumblebee', perch: 'landOn', seconds: 14, beat: 'arrive' } },
          },
        },
      ],
    },
    { kind: 'say', id: 'job', speaker: 'pylon', text: "Right, a proper job for you! I'd like to plant flowers along the edges of this street, and for that I need 8 Seeds. Dig them out of the glinting piles of broken flower pots around the fountain in the park, then bring them back here to me and press {interact}!" },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'pylon',
      text: "And these are for you! They're plans for power poles and wire. Build a Solar Panel (open Build with {buildMenu} and look under Power), and the poles carry its power to anything that needs it. Every street in the city had them once, and I knew each one by its hum! Oh, and the old tram stop up the street, the busiest spot on it! Pulse the dead ground round it till every bit of it's green, would you?",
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
    note: 'the tram stop, green. Pylon turning on the spot. A pair of robins landing on Bloombot.',
  },
  steps: [
    { kind: 'say', id: 'green', speaker: 'pylon', text: "Look, the tram stop's all green again! Who ordered that? Nobody ordered that, it just grew!", act: { gestures: [{ name: 'turn', at: { spot: 'patch' } }] } },
    { kind: 'callback', id: 'listen', from: { scene: 'meet-pylon', reply: 'why' } },
    // #981: the robins are really there: one on Bloombot's shoulder, one on its arm, apart (it points at them)
    { kind: 'act', id: 'landing', actor: 'bloombot', act: { gestures: [{ name: 'freeze' }], visitor: { kind: 'songbird', perch: 'shoulderL', seconds: 30, beat: 'arrive' }, note: 'A robin flutters down onto Bloombot\'s shoulder.' } },
    { kind: 'act', id: 'landing-2', actor: 'bloombot', act: { visitor: { kind: 'songbird', perch: 'landOn', seconds: 28, beat: 'arrive' }, note: 'And a second onto its arm.' } },
    { kind: 'act', id: 'robins', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'point', at: { spot: 'visitors' } }], eyes: 'happy', note: 'Bloombot: happy trill, points at the robins.' } },
    {
      kind: 'say',
      id: 'mast',
      speaker: 'pylon',
      text: "And look, robins! Ha! Right. Next I'd love to wake up the Signal Mast, and it needs 20 Copper and 10 Scrap brought to its foot. There's Copper in the glinting piles all along this street! But the little junction box at the bottom has no power, so first you'll have to get power to it. Build a Solar Panel right next to the box, or run a power pole to it from a panel.",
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
  frame: { actors: ['bloombot', 'pylon'], note: 'Pylon and Bloombot under the lamp post.' },
  steps: [
    { kind: 'say', id: 'present', speaker: 'pylon', text: "Is that present for me? For me! Hang on, I've got something for you too. Somewhere. Hang on." },
    { kind: 'callback', id: 'pat', from: { scene: 'meet-pylon', reply: 'why' } },
    { kind: 'say', id: 'sign', speaker: 'pylon', text: "Here, it's the old sign from the tram stop. It's meant to say Mast Row, but... well, it says Mast Ro. The W fell off.", act: { gestures: [{ name: 'holdOut', item: 'ks-mast' }] } },
    { kind: 'act', id: 'hug', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'holdOut' }, { name: 'hug', item: 'ks-mast' }], eyes: 'happy', note: 'Bloombot: holds out both arms, takes the tram sign, hugs it. Happy trill.' } },
  ],
};

// ───────── Tally, Old Market (#981) ─────────

/** Script scene 11, "Meeting Tally". */
export const MEET_TALLY: SceneDef = {
  id: 'meet-tally',
  num: '11',
  title: 'Meeting Tally',
  trigger: { on: 'keeper.woke', keeper: 'tally' },
  frame: {
    actors: ['bloombot', 'tally'],
    look: { spot: 'landmark' },
    note: 'Tally behind a broken stall with a lantern. The shut Market Hall behind.',
  },
  steps: [
    { kind: 'say', id: 'paying', speaker: 'tally', text: "Five {gift}, handed over just like that? And who's paying for them? ...Oh. I'm Tally, the Keeper of the Old Market. I keep the market's account books. Well, I kept them, back when there was a market." },
    { kind: 'say', id: 'owes', speaker: 'tally', text: "The maker built you? He still owes me for nine jars of water, your maker. Well, I suppose you'll do instead." },
    { kind: 'act', id: 'square', actor: 'bloombot', act: { gestures: [{ name: 'look', at: { spot: 'patch' } }, { name: 'tilt' }], note: 'Bloombot: looks round the market square. Head tilt.' } },
    { kind: 'say', id: 'prices', speaker: 'tally', text: "Everything in this market had a price on it, even water, which was four coins a jar by the end. When the island ran dry we bought water from the mainland, until the mainland ran dry too." },
    {
      kind: 'say',
      id: 'stalls',
      speaker: 'tally',
      text: "Now, the market stalls are falling apart, and I'd like them mended. It's not for selling. Sparrows used to nest under the stall roofs and I'd like them back... don't tell anyone. I need 10 Timber. Hold {interact} beside the driftwood piles on Saltwind Beach, south of the park, and they come apart into Timber. I'll write it in my book as something I owe you.",
    },
    {
      kind: 'reply',
      id: 'price',
      choices: [
        {
          id: 'free',
          label: 'No charge',
          act: { chirp: 'hello', times: 2, gestures: [{ name: 'shake' }, { name: 'pushAway' }], note: 'Shakes head, two quick chirps, pushes the idea away with both hands.' },
          answer: [{ kind: 'say', id: 'price-free', speaker: 'tally', text: "You'll do it for nothing? That's not... no. That's not how a market works. I'm writing it in my book anyway." }],
          later: { scene: 'landmark-tally', speaker: 'tally', text: "That first job you did for me, mending the stalls, you wouldn't let me pay for. I wrote it in my new column. It was the very first entry." },
        },
        {
          id: 'shake',
          label: 'Shake on it',
          act: { gestures: [{ name: 'offerHand', at: 'tally' }, { name: 'nod' }], note: 'Holds out a hand to shake. Nod.' },
          answer: [{ kind: 'say', id: 'price-shake', speaker: 'tally', text: "A deal, then. Good. Though I can't for the life of me work out what you're getting out of it." }],
          later: { scene: 'friends-tally', speaker: 'tally', text: 'I worked out what you got from our deal, by the way. Nothing at all! I\'ve checked my sums four times.' },
        },
      ],
    },
    { kind: 'say', id: 'lamps', speaker: 'tally', text: "Here, these are yours too: plans for street lamps, so the market isn't dark at night. Don't ask me what they cost, I've stopped counting. Mostly.", act: { gestures: [{ name: 'holdOut' }] } },
  ],
};

/** Script scene 12, "The market square comes back". */
export const PATCH_TALLY: SceneDef = {
  id: 'patch-tally',
  num: '12',
  title: 'The market square comes back',
  trigger: { on: 'keeper.patch', keeper: 'tally' },
  frame: { actors: ['bloombot', 'tally'], look: { spot: 'patch' }, note: 'the square, green. Butterflies coming, one by one. Tally counting them with one finger.' },
  steps: [
    // #981: the butterflies Tally counts are really there: one lands, a second as Tally counts, a third before "Three!"
    { kind: 'act', id: 'flutter', actor: 'bloombot', act: { gestures: [{ name: 'freeze' }], visitor: { kind: 'butterfly', perch: 'head', seconds: 40, beat: 'arrive' }, note: 'A butterfly flutters down and lands on top of Bloombot\'s head. Bloombot holds still.' } },
    {
      kind: 'say',
      id: 'count',
      speaker: 'tally',
      text: 'One butterfly. Two. Hold still, you... two butterflies.',
      act: { gestures: [{ name: 'point', at: { spot: 'visitors' } }], visitor: { kind: 'butterfly', perch: 'airNear', seconds: 36, beat: 'arrive' }, note: 'A second butterfly hovers in the air in front of Bloombot. Tally counting them with one finger.' },
    },
    { kind: 'act', id: 'butterfly', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'look', at: { spot: 'visitors' } }], eyes: 'happy', visitor: { kind: 'butterfly', perch: 'airFar', seconds: 30, beat: 'arrive' }, note: 'Bloombot: happy trill, looks at the butterflies as a third hovers a little further out, toward Tally.' } },
    {
      kind: 'say',
      id: 'hall',
      speaker: 'tally',
      text: "Three! Now, the Market Hall, that big building at the end of the square, could open its doors again. But nobody stops at a market without water, and the drinking fountain outside the hall has been dry for years. Build a Water Condenser next to the drinking fountain (it's in the Build menu, {buildMenu}) and it'll pull water out of the air to fill it. Then bring 20 Glass and 10 Timber to the hall's doors to wake it. There's Glass in the glinting piles round this market, or you can make it from Sand at the maker's workbench.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 13, "The Market Hall wakes". */
export const LANDMARK_TALLY: SceneDef = {
  id: 'landmark-tally',
  num: '13',
  title: 'The Market Hall wakes',
  trigger: { on: 'landmark.woke', keeper: 'tally' },
  frame: { actors: ['bloombot', 'tally'], look: { spot: 'landmark' }, note: "the hall's doors swinging open. Sparrows flying in under the roof. The fog lifting off the Old Market." },
  steps: [
    { kind: 'say', id: 'given', speaker: 'tally', text: 'Look at my account book. I\'ve started a new column for the things we give away, and I\'ve called it "Given". Eleven entries already, and the ink\'s hardly dry on the heading.', act: { gestures: [{ name: 'holdOut' }] } },
    { kind: 'callback', id: 'free', from: { scene: 'meet-tally', reply: 'price' } },
    { kind: 'act', id: 'ledger', actor: 'bloombot', act: { gestures: [{ name: 'leanIn' }, { name: 'nod' }], note: "Bloombot: looks over Tally's shoulder at the ledger. Nod." } },
    { kind: 'say', id: 'trade', speaker: 'tally', text: "And if you're ever short of something, come and see me. Bring me three of anything, and I'll swap them for one of whatever you need. I still like a trade." },
  ],
};

/** Script scene 14, "Friends with Tally". */
export const FRIENDS_TALLY: SceneDef = {
  id: 'friends-tally',
  num: '14',
  title: 'Friends with Tally',
  trigger: { on: 'keeper.friend', keeper: 'tally' },
  frame: { actors: ['bloombot', 'tally'], note: 'Tally at the stall, ledger open.' },
  steps: [
    { kind: 'say', id: 'owe', speaker: 'tally', text: "A present? What do I owe you for it? ...Nothing, I suppose. Right. I'll get used to that." },
    { kind: 'callback', id: 'shake', from: { scene: 'meet-tally', reply: 'price' } },
    { kind: 'say', id: 'scales', speaker: 'tally', text: 'Take my market scales. They\'ve weighed everything three grams light since the day they came, and I never once told anyone.', act: { gestures: [{ name: 'holdOut', item: 'ks-market' }] } },
    { kind: 'act', id: 'wobble', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'holdOut' }, { name: 'holdUp', item: 'ks-market' }, { name: 'tilt' }], eyes: 'happy', note: 'Bloombot: takes the scales, holds them level, wobbles. Happy trill.' } },
  ],
};

// ───────── Tide, Saltwind Beach (#981) ─────────

/** Out to sea from Tide's spot on the beach (a ground cell, for looks and points). */
const TIDE_SEA = { x: 10, z: 50 };

/** Script scene 15, "Meeting Tide". Tide's first photo (Game's sketch intro) waits until this has played. */
export const MEET_TIDE: SceneDef = {
  id: 'meet-tide',
  num: '15',
  title: 'Meeting Tide',
  trigger: { on: 'keeper.woke', keeper: 'tide' },
  frame: {
    actors: ['bloombot', 'tide'],
    look: TIDE_SEA,
    note: "Tide half buried in the sand, facing the sea, a barrel beside them. Waves. The Sea Lock's gates in the distance.",
  },
  steps: [
    { kind: 'say', id: 'thanks', speaker: 'tide', text: "...Five {gift}. Thank you. ...I'm Tide. I look after Saltwind Beach, and the Sea Lock, the big gates at the end of the boardwalk. ...Looked after them." },
    { kind: 'say', id: 'maker', speaker: 'tide', text: "You're the maker's robot. You stand just like he did... head on one side." },
    {
      kind: 'say',
      id: 'lock',
      speaker: 'tide',
      text: 'The lock kept the sea out of the canals, the water channels that run through the city behind it, and we sent the fresh water inland, every drop we could get, and the beach got wider every year till you could walk out to the lock at high tide and never wet your feet.',
      act: { gestures: [{ name: 'look', at: TIDE_SEA }] },
    },
    {
      kind: 'reply',
      id: 'sea',
      choices: [
        {
          id: 'sit',
          label: 'Sit beside Tide',
          act: { gestures: [{ name: 'sit', at: 'tide' }], note: 'Sits down in the sand next to Tide. Says nothing.' },
          answer: [{ kind: 'say', id: 'sea-sit', speaker: 'tide', text: '...Yes. Like that.' }],
          later: { scene: 'friends-tide', speaker: 'tide', text: "The first day, you sat down here beside me. Same spot. You didn't make a sound." },
        },
        {
          id: 'point',
          label: 'Point at the sea',
          act: { chirp: 'question', gestures: [{ name: 'point', at: TIDE_SEA }], note: 'Points out to sea. Question chirp.' },
          answer: [{ kind: 'say', id: 'sea-point', speaker: 'tide', text: "The sea's still there. ...Waiting to come back in." }],
          later: { scene: 'landmark-tide', speaker: 'tide', text: "You pointed at the sea the day you woke me. Look. The gates are open to it now." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'hinges',
      speaker: 'tide',
      text: "The crabs can't get past the lock any more, because its gate hinges have rusted away. New hinges need 10 Copper... there's copper in the glinting piles on Mast Row, the street with the tall mast, north of the park. ...Bring it here to me.",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'tide',
      text: "These are for you. Plans for wind turbines. They make power on windy days, and nowhere on the island gets the wind like this beach. And chests, to keep your things in. ...And the boardwalk out to the lock. It's all dead and dry. Pulse it green for me, would you. So the beach can be walked again.",
      act: { gestures: [{ name: 'holdOut' }] },
    },
    { kind: 'say', id: 'picture', speaker: 'tide', text: "Will you stay a while? Stand by the water with me and I'll draw a picture of us." },
  ],
};

/** Script scene 16, "The boardwalk comes back". */
export const PATCH_TIDE: SceneDef = {
  id: 'patch-tide',
  num: '16',
  title: 'The boardwalk comes back',
  trigger: { on: 'keeper.patch', keeper: 'tide' },
  frame: { actors: ['bloombot', 'tide'], look: { spot: 'patch' }, note: "the boardwalk. A crab sidling across Tide's foot." },
  steps: [
    { kind: 'say', id: 'crab', speaker: 'tide', text: "A crab walked over my foot this morning. I'd forgotten they did that." },
    { kind: 'act', id: 'crouch', actor: 'bloombot', act: { chirp: 'hello', gestures: [{ name: 'crouch' }], note: 'Bloombot: crouches to look at the crab. Hello chirp. The crab waves a claw.' } },
    {
      kind: 'say',
      id: 'winch',
      speaker: 'tide',
      text: 'Now the Sea Lock itself. Bring 20 Timber and 10 Copper to the lock gates to wake it. ...But the winch, the big wheel beside the gates that opens them, is too heavy for me to turn now. Give it power first... two Solar Panels side by side, touching it. Or a wind turbine beside it, when the wind\'s up.',
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/**
 * #985: the channel beside the Sea Lock's gates (scene 17, "The water can do what it likes now"): one cell of the
 * channel below the lock, level with the gates, where the sea comes in once they open (core/IslandRiver `tideWet`).
 */
export const TIDE_WATER = { keeper: 'tide', x: -3, z: 40 } as const;

/** Script scene 17, "The Sea Lock wakes". */
export const LANDMARK_TIDE: SceneDef = {
  id: 'landmark-tide',
  num: '17',
  title: 'The Sea Lock wakes',
  trigger: { on: 'landmark.woke', keeper: 'tide' },
  frame: { actors: ['bloombot', 'tide'], look: { spot: 'landmark' }, note: 'the lock gates easing open. The lock bridge to Clock Plaza rising.' },
  steps: [
    { kind: 'say', id: 'open', speaker: 'tide', text: 'The lock gates are open. The water can do what it likes now.', act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] } },
    { kind: 'callback', id: 'point', from: { scene: 'meet-tide', reply: 'sea' } },
    { kind: 'act', id: 'watch', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'look', at: { spot: 'landmark' } }], note: 'Bloombot: watches the gates open. Soft coo.' } },
    { kind: 'say', id: 'bridge', speaker: 'tide', text: "The bridge over the canal is up now. Cross it and you'll reach Clock Plaza, where Tock looks after the big clock. ...Mind, Tock shouts when you wake them." },
  ],
};

/** Script scene 18, "Friends with Tide". */
export const FRIENDS_TIDE: SceneDef = {
  id: 'friends-tide',
  num: '18',
  title: 'Friends with Tide',
  trigger: { on: 'keeper.friend', keeper: 'tide' },
  frame: { actors: ['bloombot', 'tide'], look: TIDE_SEA, note: 'Tide and Bloombot on the sand at low tide.' },
  steps: [
    { kind: 'say', id: 'sit', speaker: 'tide', text: '...Sit with me a while.' },
    { kind: 'callback', id: 'sat', from: { scene: 'meet-tide', reply: 'sea' } },
    { kind: 'act', id: 'quiet', actor: 'bloombot', act: { gestures: [{ name: 'sit', at: 'tide' }, { name: 'still' }], note: 'Bloombot: sits. A long quiet beat. Waves.' } },
    { kind: 'say', id: 'bell', speaker: 'tide', text: "This ship's bell is yours now. Ring it if you ever want me. ...Not too loud.", act: { gestures: [{ name: 'holdOut', item: 'ks-beach' }] } },
    { kind: 'act', id: 'ring', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'holdUp', item: 'ks-beach' }], eyes: 'happy', note: "Bloombot: rings the ship's bell once, very gently. Happy trill." } },
  ],
};

/** Script scene 19, "Meeting Moss". */
export const MEET_MOSS: SceneDef = {
  id: 'meet-moss',
  num: '19',
  title: 'Meeting Moss',
  trigger: { on: 'keeper.woke', keeper: 'moss' },
  frame: {
    actors: ['bloombot', 'moss'],
    look: { spot: 'landmark' },
    note: 'Moss curled in dead leaves at the edge of the grove, a planter pot in their lap. The Elder Tree, bare, behind.',
  },
  steps: [
    { kind: 'say', id: 'breakfast', speaker: 'moss', text: 'Five {gift}... mm, breakfast. Thank you. I\'m Moss... I look after Elder Grove, this old wood. Is it morning? It feels like a morning.' },
    { kind: 'say', id: 'maker', speaker: 'moss', text: "You're the robot the maker built, aren't you? He always said you'd take your time. From him, that was a compliment." },
    {
      kind: 'say',
      id: 'grove',
      speaker: 'moss',
      text: "I cut the grove back every spring, to make room for the city, and every spring the city wanted a bit more room, so I cut a bit more, and... well. There's the Elder Tree, up on the hill in the middle. It's the last one with any life in it.",
      act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] },
    },
    {
      kind: 'reply',
      id: 'morning',
      choices: [
        {
          id: 'yawn',
          label: 'Yawn with Moss',
          act: { chirp: 'sleepy', eyes: 'sleepy', note: 'Eyes droop. Sleepy beep.' },
          answer: [{ kind: 'say', id: 'morning-yawn', speaker: 'moss', text: "Ha. You're sleepy too? We'll get on." }],
          later: { scene: 'patch-moss', speaker: 'moss', text: "You yawned at me, the day you woke me. I've been yawning at the old tree stumps ever since. It seems to work." },
        },
        {
          id: 'green',
          label: 'Show Moss the green',
          act: { gestures: [{ name: 'hop' }, { name: 'turn' }, { name: 'point' }], note: 'Hops, turns and points back at the green ground on the way in.' },
          answer: [{ kind: 'say', id: 'morning-green', speaker: 'moss', text: "You've woken the ground already? You've been busy. I've been... not busy." }],
          later: { scene: 'landmark-moss', speaker: 'moss', text: "You showed me the green ground, the first time we met. I've watched it creep up the path ever since. Slowly. My kind of speed." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'glass',
      speaker: 'moss',
      text: "My seedlings get cold at night, and little glass covers would keep them warm. I'd need 10 Glass for those. You can dig Sand on the beach and make it into Glass at the maker's workbench in the park... or there's glass in the glinting piles at the Old Market, east of the park.",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'moss',
      text: "And these are for you: plans for new crops, fruit trees for an orchard, and beehives. Put the hives out and the bees will find them on their own. They always do. ...Oh, and the ring of old stumps, down the hill from the tree. That's where the grove began. They've been dead for years. If you pulse the ground there green... mm, they might remember.",
      act: { gestures: [{ name: 'holdOut' }] },
    },
    { kind: 'act', id: 'tree', actor: 'bloombot', act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }, { name: 'tilt' }], note: 'Bloombot: looks up into the bare tree. Head tilt.' } },
  ],
};

/** Script scene 20, "The ring of stumps comes back". */
export const PATCH_MOSS: SceneDef = {
  id: 'patch-moss',
  num: '20',
  title: 'The ring of stumps comes back',
  trigger: { on: 'keeper.patch', keeper: 'moss' },
  frame: { actors: ['bloombot', 'moss'], look: { spot: 'patch' }, note: 'the stumps, each with a green shoot. Moss kneeling.' },
  steps: [
    { kind: 'say', id: 'sprouting', speaker: 'moss', text: "The old stumps are sprouting! I didn't do anything, honestly. I just sat here.", act: { gestures: [{ name: 'crouch' }, { name: 'look', at: { spot: 'patch' } }] } },
    { kind: 'callback', id: 'yawn', from: { scene: 'meet-moss', reply: 'morning' } },
    { kind: 'act', id: 'nod', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'nod' }], note: 'Bloombot: nod. Soft coo.' } },
    {
      kind: 'say',
      id: 'hungry',
      speaker: 'moss',
      text: "And the Elder Tree, the big old one in the middle, looks hungry. Has it had breakfast, do you think? If you bring it 20 Seeds and 40 Greens, it'll wake up. Greens are the leafy bits you gather from ground you've woken, or grow in a planter.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 21, "The Elder Tree wakes". */
export const LANDMARK_MOSS: SceneDef = {
  id: 'landmark-moss',
  num: '21',
  title: 'The Elder Tree wakes',
  trigger: { on: 'landmark.woke', keeper: 'moss' },
  frame: { actors: ['bloombot', 'moss'], look: { spot: 'landmark' }, note: 'the Elder Tree leafing out branch by branch. A hedgehog under the roots. Fog drifting off the grove.' },
  steps: [
    { kind: 'say', id: 'shears', speaker: 'moss', text: "I've thrown my old cutting shears in the little pond over there, so I can't cut anything ever again. Don't let me fish them out.", act: { gestures: [{ name: 'point', at: { spot: 'pond' } }], note: 'Moss points at the little pond near the Elder Tree.' } },
    { kind: 'callback', id: 'green', from: { scene: 'meet-moss', reply: 'morning' } },
    {
      kind: 'act',
      id: 'pat',
      actor: 'bloombot',
      act: { gestures: [{ name: 'pat', at: { spot: 'landmark' } }, { name: 'look', at: 'moss' }, { name: 'tilt' }], note: "Bloombot: pats the tree's trunk, then looks at Moss. Head tilt." },
    },
    {
      kind: 'say',
      id: 'seed',
      speaker: 'moss',
      text: "Mm. The tree's dropping seed everywhere, look. The glinting piles of broken flower pots will have twice as many Seeds in them from now on, so take what you like.",
      act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 22, "Friends with Moss". */
export const FRIENDS_MOSS: SceneDef = {
  id: 'friends-moss',
  num: '22',
  title: 'Friends with Moss',
  trigger: { on: 'keeper.friend', keeper: 'moss' },
  frame: { actors: ['bloombot', 'moss'], look: { spot: 'landmark' }, note: 'shade under the Elder Tree.' },
  steps: [
    { kind: 'say', id: 'cool', speaker: 'moss', text: "You shouldn't have. Well... you should. Sit down a minute, it's cool under here." },
    { kind: 'say', id: 'lamp', speaker: 'moss', text: "Have this lamp. It's shaped like an acorn, see? I made it myself. Took me a whole winter.", act: { gestures: [{ name: 'holdOut', item: 'ks-grove' }] } },
    {
      kind: 'act',
      id: 'trill',
      actor: 'bloombot',
      act: { chirp: 'trill', gestures: [{ name: 'holdUp', item: 'ks-grove' }], eyes: 'happy', note: 'Bloombot: holds up the acorn lamp. Eyes curve. Happy trill, quietly, so as not to wake the hedgehog.' },
    },
  ],
};

/** Script scene 25, "Meeting Sluice". */
export const MEET_SLUICE: SceneDef = {
  id: 'meet-sluice',
  num: '25',
  title: 'Meeting Sluice',
  trigger: { on: 'keeper.woke', keeper: 'sluice' },
  frame: {
    actors: ['bloombot', 'sluice'],
    look: { spot: 'landmark' },
    note: 'Sluice at the edge of the dry basin, holding a dry drain cover.',
  },
  steps: [
    {
      kind: 'say',
      id: 'rain',
      speaker: 'sluice',
      text: "Was that rain? Did you hear rain? No. There's never any rain. ...Oh, five {gift}, for me? Thank you. I'm Sluice. I look after Cistern Basin, this big dry basin that used to hold the city's water.",
    },
    { kind: 'say', id: 'maker', speaker: 'sluice', text: "Oh! I know you. The maker drew you on the back of my map of the city's pipes. I didn't... I didn't know you were real." },
    {
      kind: 'say',
      id: 'pipes',
      speaker: 'sluice',
      text: 'All my pipes ran one way, up and out of the ground and off to the city\'s machines, and I emptied the basin, because the Signal Mast up on Mast Row told me to, and I did, and I was very good at the job.',
      act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] },
    },
    {
      kind: 'reply',
      id: 'told',
      choices: [
        {
          id: 'nod',
          label: 'Nod: you were told to',
          act: { chirp: 'coo', gestures: [{ name: 'nod' }], note: 'Slow nod. Soft coo.' },
          answer: [{ kind: 'say', id: 'told-nod', speaker: 'sluice', text: "Yes. I was. ...The basin's still empty, though, isn't it." }],
          later: { scene: 'landmark-sluice', speaker: 'sluice', text: 'You said I only did what I was told. Nobody tells me anything now. I just keep the drains clear. Is that all right?' },
        },
        {
          id: 'rain',
          label: 'Look up for rain',
          act: { chirp: 'question', gestures: [{ name: 'look' }, { name: 'tilt' }], note: 'Looks up at the sky. Question chirp.' },
          answer: [{ kind: 'say', id: 'told-rain', speaker: 'sluice', text: "You think it'll rain? It won't. ...Will it?" }],
          later: { scene: 'patch-sluice', speaker: 'sluice', text: 'You looked up for rain that first day! And it rained! It really rained.' },
        },
        {
          id: 'hand',
          label: "Hold Sluice's hand",
          act: { gestures: [{ name: 'takeHands', at: 'sluice' }], note: "Takes one of Sluice's hands in both of its own." },
          answer: [
            {
              kind: 'say',
              id: 'told-hand',
              speaker: 'sluice',
              text: "Oh. Oh, thank you. Sorry, my hand shakes. That's from years of turning the basin's rusty old valves, not me. Mostly.",
            },
          ],
          later: { scene: 'friends-sluice', speaker: 'sluice', text: "Look at my hand. It hardly shakes now. You held it once, and I've... anyway. Look." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'gears',
      speaker: 'sluice',
      text: "Um. The valves are the big taps that let the water into the basin, and they're rusted shut. I need 12 Gears to free them. Gears are little metal cogs, and you can dig them out of the glinting piles in Clock Plaza, the square with the big clock, east past the Old Market. Tock's the Keeper there, and... Tock might let you. Sorry.",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'sluice',
      text: "Oh, and these are for you: plans for pumps and water tanks, so you can send water wherever it's needed. ...And, um, could you wake the spillway? That's the strip of dry ground out on the basin floor, where the rain used to run in. Pulse its dead ground until it's green, so the water has somewhere to go. Is that all right? Is that too much?",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
    { kind: 'act', id: 'turn-plans', actor: 'bloombot', act: { gestures: [{ name: 'holdUp' }, { name: 'tilt' }], note: 'Bloombot: holds the pipe plans up and turns them the right way round.' } },
  ],
};

/** Script scene 26, "The spillway comes back". */
export const PATCH_SLUICE: SceneDef = {
  id: 'patch-sluice',
  num: '26',
  title: 'The spillway comes back',
  trigger: { on: 'keeper.patch', keeper: 'sluice' },
  frame: { actors: ['bloombot', 'sluice'], look: { spot: 'patch' }, note: 'the spillway in light rain. A thin stream running back into the basin. Frogs.' },
  steps: [
    {
      kind: 'say',
      id: 'running',
      speaker: 'sluice',
      text: "The water's running back in! The rain's going back into the basin. Is that meant to happen? Is that allowed?",
      act: { gestures: [{ name: 'look', at: { spot: 'patch' } }] },
    },
    { kind: 'callback', id: 'rain', from: { scene: 'meet-sluice', reply: 'told' } },
    { kind: 'act', id: 'catch', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'offerHand' }], eyes: 'happy', note: 'Bloombot: holds out a hand to catch raindrops. Happy trill.' } },
    {
      kind: 'say',
      id: 'cistern',
      speaker: 'sluice',
      text: "Now the Old Cistern itself could wake. That's the little stone house with the dome, out on the basin floor. Bring it 30 Clay and 15 Copper. Clay's the soft red earth in the glinting Clay piles round the basin floor. But the springs under it are stuck and the pump that pushes them is dead, so give the pump power first: two or three Solar Panels side by side, touching it, or a wind turbine right next to it on a windy day. I checked. I checked twice.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 27, "The Old Cistern wakes" (scene 37, the fog's story part two, follows it: data/scenesMain). */
export const LANDMARK_SLUICE: SceneDef = {
  id: 'landmark-sluice',
  num: '27',
  title: 'The Old Cistern wakes',
  trigger: { on: 'landmark.woke', keeper: 'sluice' },
  frame: { actors: ['bloombot', 'sluice'], look: { spot: 'landmark' }, note: 'the springs opening under the Old Cistern.' },
  steps: [
    { kind: 'say', id: 'filling', speaker: 'sluice', text: "Listen. The basin's filling. You can hear the water coming up under the stones.", act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] } },
    { kind: 'callback', id: 'nod', from: { scene: 'meet-sluice', reply: 'told' } },
  ],
};

/** Script scene 28, "Friends with Sluice". */
export const FRIENDS_SLUICE: SceneDef = {
  id: 'friends-sluice',
  num: '28',
  title: 'Friends with Sluice',
  trigger: { on: 'keeper.friend', keeper: 'sluice' },
  frame: { actors: ['bloombot', 'sluice'], look: { spot: 'landmark' }, note: 'Sluice by the full basin, frogs on the edge.' },
  steps: [
    { kind: 'say', id: 'for-me', speaker: 'sluice', text: 'Oh! Is that for me? You could give it to somebody who... no. Thank you.' },
    { kind: 'callback', id: 'hand', from: { scene: 'meet-sluice', reply: 'told' } },
    {
      kind: 'say',
      id: 'jug',
      speaker: 'sluice',
      text: "Here, take my old tin jug. It's the first thing I ever filled from this basin, and now there's water in it again, so you can fill it too.",
      act: { gestures: [{ name: 'holdOut', item: 'ks-cistern' }], note: 'Sluice holds out an old tin jug.' },
    },
    {
      kind: 'act',
      id: 'dip',
      actor: 'bloombot',
      act: { chirp: 'trill', gestures: [{ name: 'crouch' }, { name: 'holdUp', item: 'ks-cistern' }], eyes: 'happy', note: 'Bloombot: dips the jug in the basin and holds it up, full. Happy trill.' },
    },
  ],
};

/**
 * #981 (the owner's pick A1): the flower in the middle of Clock Plaza that "took all morning to open" (script 30) and
 * that Tock shows Bloombot once they are friends (script 32): one ground cell, on the green beside the road through
 * the plaza's middle (the patch is x 60..67, z 12..15; the road runs down x 63..64). rendering/PlazaFlower draws it.
 */
export const TOCK_FLOWER = { keeper: 'tock', x: 65, z: 13 } as const;

/** Script scene 29, "Meeting Tock". */
export const MEET_TOCK: SceneDef = {
  id: 'meet-tock',
  num: '29',
  title: 'Meeting Tock',
  trigger: { on: 'keeper.woke', keeper: 'tock' },
  frame: {
    actors: ['bloombot', 'tock'],
    look: { spot: 'landmark' },
    note: "Tock frozen mid-step by the lock bridge. Across the plaza, the Clock Tower's face is smashed, stopped at twenty past four.",
  },
  steps: [
    {
      kind: 'say',
      id: 'present',
      speaker: 'tock',
      text: "You're late! But five {gift}, all present and correct, so I'll let it go. I'm Tock, keeper of Clock Plaza and its clock. What time is it? Never mind, the clock's stopped at twenty past four, as it has been for years.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
    { kind: 'say', id: 'maker', speaker: 'tock', text: 'So you\'re the maker\'s robot. He promised me you\'d come, and never said when, which was very like him. Very.' },
    {
      kind: 'say',
      id: 'minute',
      speaker: 'tock',
      text: 'I ran this city to the minute. Trams, shifts, the six o\'clock whistle, the tea breaks, and every year the Signal Mast up on Mast Row, which gave the whole city its orders, wanted everything a minute faster, so I gave it its minute.',
    },
    {
      kind: 'reply',
      id: 'late',
      choices: [
        {
          id: 'sorry',
          label: 'Say sorry for being late',
          act: { chirp: 'warble', gestures: [{ name: 'bow' }], note: 'Bows low. Worried warble.' },
          answer: [{ kind: 'say', id: 'late-sorry', speaker: 'tock', text: "Accepted. Don't do it again." }],
          later: { scene: 'landmark-tock', speaker: 'tock', text: "You said sorry for being late. You weren't late. The clock was wrong, for years." },
        },
        {
          id: 'hurry',
          label: "What's the hurry?",
          act: { chirp: 'hello', gestures: [{ name: 'shrug' }], note: 'Shrugs. Cheery hello chirp.' },
          answer: [{ kind: 'say', id: 'late-hurry', speaker: 'tock', text: "What's the... well. Hm. I'll think about it. Quickly." }],
          later: { scene: 'patch-tock', speaker: 'tock', text: "You asked me what the hurry was. I've been thinking. Slowly, as it happens." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'glass',
      speaker: 'tock',
      text: "Now. The clock's glass face is smashed to bits at the foot of the tower, and I need 12 Glass to mend it. Dig it out of the glinting piles in the Old Market, or make it from Sand at the maker's workbench in the park. Off you go.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'tock',
      text: "Here are some plans for you: batteries, to keep power for later, and a Bio Digester, which turns Greens into power, day or night. Saves time. Not that I'm... no, I am counting. Old habits. ...Next, the plaza. Pulse the dead ground round the tower until it's green. Promptly. ...Or whatever speed the grass likes.",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
  ],
};

/** Script scene 30, "The plaza comes back". */
export const PATCH_TOCK: SceneDef = {
  id: 'patch-tock',
  num: '30',
  title: 'The plaza comes back',
  trigger: { on: 'keeper.patch', keeper: 'tock' },
  frame: { actors: ['bloombot', 'tock'], look: { spot: 'flower' }, note: 'one flower opening very slowly in the middle of the plaza. Tock bent over it.', meet: { spot: 'flower' } },
  steps: [
    // (Tock is already at the flower: Bloombot comes over beside them to look)
    { kind: 'act', id: 'come', actor: 'bloombot', act: { gestures: [{ name: 'walkUp', at: { spot: 'flower' } }], note: 'Bloombot walks over to the flower.' } },
    {
      kind: 'say',
      id: 'morning',
      speaker: 'tock',
      text: "That flower took all morning to open. All morning! I didn't move once.",
      // bent right over it as it opens, slowly, through the scene (StoryWorld's plaza flower)
      act: { gestures: [{ name: 'crouch', at: { spot: 'flower' } }], note: 'Tock bent over the flower.' },
      cue: 'flower-opens',
    },
    { kind: 'callback', id: 'hurry', from: { scene: 'meet-tock', reply: 'late' } },
    { kind: 'act', id: 'watch', actor: 'bloombot', act: { gestures: [{ name: 'sit', at: { spot: 'flower' } }], note: 'Bloombot: sits down beside the flower to watch too.' } },
    {
      kind: 'say',
      id: 'tower',
      speaker: 'tock',
      text: 'Next, the Clock Tower. Bring 30 Gears, from the glinting piles round this plaza, and 15 Glass to its door to wake it. But the clockwork inside has rusted solid, and only drones fit in there to clean it, so first build a Drone Hub near the tower, with a Solar Panel beside the hub so the drones can fly. Don\'t dawdle.',
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
  ],
};

/** Script scene 31, "The Clock Tower wakes". */
export const LANDMARK_TOCK: SceneDef = {
  id: 'landmark-tock',
  num: '31',
  title: 'The Clock Tower wakes',
  trigger: { on: 'landmark.woke', keeper: 'tock' },
  frame: { actors: ['bloombot', 'tock'], look: { spot: 'landmark' }, note: 'the hands moving off twenty past four for the first time. A bell. Fog off the plaza.' },
  steps: [
    {
      kind: 'say',
      id: 'sun',
      speaker: 'tock',
      text: "I've set the clock by the sun. If the clock says noon, that's because the sun says noon, and if the clock's ten minutes out I don't care. I don't.",
      act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }] },
    },
    { kind: 'callback', id: 'sorry', from: { scene: 'meet-tock', reply: 'late' } },
    { kind: 'act', id: 'face', actor: 'bloombot', act: { gestures: [{ name: 'look', at: { spot: 'landmark' } }], eyes: 'happy', note: 'Bloombot: looks up at the clock face. Eyes curve.' } },
  ],
};

/** Script scene 32, "Friends with Tock". */
export const FRIENDS_TOCK: SceneDef = {
  id: 'friends-tock',
  num: '32',
  title: 'Friends with Tock',
  trigger: { on: 'keeper.friend', keeper: 'tock' },
  frame: { actors: ['bloombot', 'tock'], look: { spot: 'flower' }, note: 'the plaza in late afternoon.' },
  steps: [
    {
      kind: 'say',
      id: 'early',
      speaker: 'tock',
      text: "You're early. Good. Stay a bit, then, and I'll show you the flower in the middle of the plaza, which has had a very busy week. No, stay. We've got time.",
      act: { gestures: [{ name: 'point', at: { spot: 'flower' } }] },
    },
    {
      kind: 'say',
      id: 'cuckoo',
      speaker: 'tock',
      text: "Have my cuckoo clock. It runs four minutes slow. I've never fixed it, and I'm not going to.",
      act: { gestures: [{ name: 'holdOut', item: 'ks-clock' }], note: 'Tock holds out the cuckoo clock.' },
    },
    {
      kind: 'act',
      id: 'listen',
      actor: 'bloombot',
      act: { chirp: 'trill', gestures: [{ name: 'holdUp', item: 'ks-clock' }], eyes: 'happy', note: 'Bloombot: holds the clock up to its ear. The cuckoo pops out, late. Happy trill.' },
    },
  ],
};

/**
 * #981: where Gable's roof garden scene (script 34) is played: the garden's top edge, on the upper terrace. The garden
 * spans a step between two terraces; from its low side the step's wall hides the Rooftop Core, which stands on the
 * upper terrace west of it. From its top edge the green garden is below them and the core in view across the roof.
 */
export const GABLE_OVERLOOK = { keeper: 'gable', x: 19, z: -46 } as const;

/**
 * #981: Fern's cold frame (scripts 41 and 42, the owner's pick A1): the little glass box of tomato plants on the square
 * at the nursery beds' east edge (the beds that turn green in scene 42 behind it, the pond and Fern's home a few squares
 * east), one pane of its lid cracked (StoryWorld draws it, rendering/ColdFrame). Bloombot taps that pane when they meet, and the nursery beds' scene meets here: the bee comes in through the crack.
 */
export const FERN_FRAME = { keeper: 'fern', x: -42, z: 6 } as const;

/**
 * #981: where the Great Greenhouse's scene (script 43) is played: the open lawn west of its door. At the door itself
 * the greenhouse stands on its plinth and Fern, coming up beside Bloombot, ends against its wall, half hidden from every
 * side. Nearer in on the lawn a mossy stump taller than Bloombot and the glasshouse's vine-hung salvage piles stand
 * between the camera and the greenhouse, and east along the row the lawn steps down a terrace. Fern stands on `fern`
 * and Bloombot walks up onto `bloombot`, two squares south-east of them, so the two stand across the line from the
 * greenhouse (north-east of them) to the camera (south-west), side on to it, the greenhouse up behind and between them,
 * its open panes in view. `x`, `z`: where they meet.
 */
export const FERN_LAWN = { keeper: 'fern', x: -56, z: -2, fern: [-57, -3], bloombot: [-55, -1] } as const;

/** Script scene 33, "Meeting Gable". */
export const MEET_GABLE: SceneDef = {
  id: 'meet-gable',
  num: '33',
  title: 'Meeting Gable',
  trigger: { on: 'keeper.woke', keeper: 'gable' },
  frame: { actors: ['bloombot', 'gable'], note: 'Gable against a chimney, a planter trough beside them. Rooftops. The long drop to the street.' },
  steps: [
    {
      kind: 'say',
      id: 'hello',
      speaker: 'gable',
      text: "Mind the edge! And thanks for the five {gift}, they'll come in handy. I'm Gable, and I look after The Terraces, all these rooftops. Hello, hello!",
      act: { gestures: [{ name: 'wave' }] },
    },
    { kind: 'say', id: 'maker', speaker: 'gable', text: "So you're the robot the maker built! He always reckoned you'd make it up here one day, and I said, on those little legs? Shows what I know." },
    {
      kind: 'say',
      id: 'tired',
      speaker: 'gable',
      text: "We built on every roof in the city and ran heaters under the garden beds all year so we'd have beans in January, and the roofs got so tired the tiles went soft. Soft! Tiles!",
    },
    {
      kind: 'reply',
      id: 'edge',
      choices: [
        {
          id: 'peek',
          label: 'Peek over the edge',
          act: { chirp: 'gasp', gestures: [{ name: 'peek' }], note: 'Leans over and looks down. A tiny gasp of a beep.' },
          answer: [{ kind: 'say', id: 'edge-peek', speaker: 'gable', text: 'Ha! See that? Best view in the city.' }],
          later: { scene: 'friends-gable', speaker: 'gable', text: 'You looked straight over the edge the first day. I nearly dropped my hammer.' },
        },
        {
          id: 'back',
          label: 'Step back from the edge',
          act: { gestures: [{ name: 'stepBack' }, { name: 'nod' }], note: 'Steps back. Nod.' },
          answer: [{ kind: 'say', id: 'edge-back', speaker: 'gable', text: "Good. Careful. Careful's good, I like careful." }],
          later: { scene: 'landmark-gable', speaker: 'gable', text: "You stepped back from the edge when we met. The birds have the edges now. They don't mind a drop at all." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'clay',
      speaker: 'gable',
      text: "So! The garden beds on these roofs are down to bare boards, and they need 15 Clay, good wet clay. Cistern Basin's your spot, the big round bowl past the canal, south-east of the park! Its floor is covered in glinting Clay piles you can dig, then just bring it up here!",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'gable',
      text: "Plans for you, too! Garden terracotta, for paving your paths the colour of a good warm roof. Oh, and the roof garden, just over there, north-east of here! Pulse its dead ground till it's green, and mind the edge while you do!",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
  ],
};

/** Script scene 34, "The roof garden comes back". */
export const PATCH_GABLE: SceneDef = {
  id: 'patch-gable',
  num: '34',
  title: 'The roof garden comes back',
  trigger: { on: 'keeper.patch', keeper: 'gable' },
  frame: { actors: ['bloombot', 'gable'], look: { spot: 'patch' }, note: 'the roof garden, green. Two little birds fluttering down onto Bloombot.', meet: { spot: 'overlook' } },
  steps: [
    // (Gable is already at the garden's top edge: Bloombot comes up beside them)
    { kind: 'act', id: 'come', actor: 'bloombot', act: { gestures: [{ name: 'walkUp', at: { spot: 'overlook' } }], note: 'Bloombot walks up to the top of the garden.' } },
    // #981 (owner's pick A2): the birds really come, as Mast Row's robins do: one onto Bloombot's shoulder, one onto
    // its arm, landing as Gable sees them
    { kind: 'act', id: 'landing', actor: 'bloombot', act: { gestures: [{ name: 'freeze' }], visitor: { kind: 'songbird', perch: 'shoulderL', seconds: 30, beat: 'arrive' }, note: 'A little bird flutters down onto Bloombot\'s shoulder.' } },
    { kind: 'act', id: 'landing-2', actor: 'bloombot', act: { visitor: { kind: 'songbird', perch: 'landOn', seconds: 28, beat: 'arrive' }, note: 'And a second onto its arm.' } },
    {
      kind: 'say',
      id: 'birds',
      speaker: 'gable',
      text: "Birds! Look at them! I didn't build them anything, they just... moved in.",
      act: { gestures: [{ name: 'point', at: { spot: 'visitors' } }] },
    },
    { kind: 'act', id: 'point', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'point', at: { spot: 'visitors' } }], eyes: 'happy', note: 'Bloombot: points at the birds on it. Happy trill.' } },
    {
      kind: 'say',
      id: 'core',
      speaker: 'gable',
      text: "Now, the Rooftop Core, the tall white arch up on the terrace above the garden, has been cold since its power feed broke. It takes a lot of power, four Solar Panels' worth, so build them up here and join them to its feed with Power poles. Then bring it 30 Sunstone and 15 Gears to wake it. Sunstone's the warm yellow stone that glints in piles up here on the roofs and down on the beach, and you'll find Gears in the piles at Clock Plaza. I'd do it myself, but I can't get up there with my knees.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
      // the Rooftop Core in the shot, across the roof behind them, as Gable tells Bloombot how to wake it
      shot: { look: { spot: 'landmark' } },
    },
  ],
};

/** Script scene 35, "The Rooftop Core wakes". */
export const LANDMARK_GABLE: SceneDef = {
  id: 'landmark-gable',
  num: '35',
  title: 'The Rooftop Core wakes',
  trigger: { on: 'landmark.woke', keeper: 'gable' },
  frame: { actors: ['bloombot', 'gable'], look: { spot: 'landmark' }, note: 'the core glowing. Fog sliding off the roofs. Half the roofs in rows of beans, half left wild.' },
  steps: [
    { kind: 'say', id: 'beans', speaker: 'gable', text: "Beans on this side, and that side's for whoever turns up. Mostly pigeons so far.", act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] } },
    { kind: 'callback', id: 'back', from: { scene: 'meet-gable', reply: 'edge' } },
    { kind: 'act', id: 'wave', actor: 'bloombot', act: { gestures: [{ name: 'wave' }], note: 'Bloombot: waves across the roofs.' } },
  ],
};

/** Script scene 36, "Friends with Gable". */
export const FRIENDS_GABLE: SceneDef = {
  id: 'friends-gable',
  num: '36',
  title: 'Friends with Gable',
  trigger: { on: 'keeper.friend', keeper: 'gable' },
  frame: { actors: ['bloombot', 'gable'], note: "the roof's edge, the sea beyond." },
  steps: [
    { kind: 'say', id: 'look', speaker: 'gable', text: "Oh, you didn't have to! Come and look off this side. Not there, there's a nail." },
    { kind: 'callback', id: 'peek', from: { scene: 'meet-gable', reply: 'edge' } },
    {
      kind: 'say',
      id: 'weathercock',
      speaker: 'gable',
      text: 'This is for you: the weathercock off the tallest chimney. I took it down this morning and nearly went with it.',
      act: { gestures: [{ name: 'holdOut', item: 'ks-roofs' }], note: 'Gable holds out the weathercock.' },
    },
    {
      kind: 'act',
      id: 'spin',
      actor: 'bloombot',
      act: { gestures: [{ name: 'holdUp', item: 'ks-roofs' }, { name: 'look', at: 'sea' }], note: 'Bloombot: holds the weathercock up. It spins and points out to sea. Bloombot looks the same way.' },
    },
  ],
};

/** Script scene 41, "Meeting Fern". */
export const MEET_FERN: SceneDef = {
  id: 'meet-fern',
  num: '41',
  title: 'Meeting Fern',
  trigger: { on: 'keeper.woke', keeper: 'fern' },
  frame: { actors: ['bloombot', 'fern'], note: 'Fern among cracked glass, a planter bed beside them, and their cold frame of tomato plants, one pane of its lid cracked.' },
  steps: [
    {
      kind: 'say',
      id: 'greet',
      speaker: 'fern',
      text: "Oh. Five {gift}... thank you. Hello. I'm Fern. I look after the Glasshouse Gardens... these greenhouses. Hello.",
      act: { gestures: [{ name: 'wave' }] },
    },
    { kind: 'say', id: 'maker', speaker: 'fern', text: "The maker sent you, didn't he? He said you'd be gentle with the glass (he wasn't, always)." },
    { kind: 'say', id: 'glass', speaker: 'fern', text: 'I kept every plant in here under glass, where no wind got in and no bugs, and nothing else either, really.' },
    {
      kind: 'reply',
      id: 'hello',
      choices: [
        {
          id: 'wave',
          label: 'Wave, slowly',
          act: { chirp: 'hello', gestures: [{ name: 'wave' }], note: 'A slow, small wave. Soft hello chirp.' },
          answer: [{ kind: 'say', id: 'hello-wave', speaker: 'fern', text: "Oh. You waved slowly. That's... thank you. Hello." }],
          later: { scene: 'friends-fern', speaker: 'fern', text: "You waved slowly so I wouldn't jump, that first day. I noticed (I notice most things)." },
        },
        {
          id: 'tap',
          label: 'Tap the broken glass',
          // #981: it goes over to the cold frame beside Fern and taps its cracked pane (the one the bee comes in by)
          act: { chirp: 'question', gestures: [{ name: 'walkUp', at: { spot: 'coldframe' } }, { name: 'tap', at: { spot: 'coldframe' } }], note: 'Taps a cracked pane. Question chirp.' },
          answer: [{ kind: 'say', id: 'hello-tap', speaker: 'fern', text: "Careful! That pane's... broken already, isn't it. Never mind." }],
          later: { scene: 'patch-fern', speaker: 'fern', text: "You tapped that pane, remember? That's the one the bee came in through. So... thank you? I think?" },
        },
      ],
    },
    {
      kind: 'say',
      id: 'sunstone',
      speaker: 'fern',
      text: "The greenhouse heaters run on Sunstone, the yellow stone that glints in the sun, and I need 15 of it. There's some in the sand on Saltwind Beach... and lots up on the Terraces' roofs, if you don't mind heights.",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'fern',
      // #981: what waking Fern really gives (Mushroom logs, Terracotta hexagons), and where the beds really are
      text: "I've got some plans for you to build: mushroom logs, for growing mushrooms in the shade, and terracotta hexagons, for paving. They're very tidy. ...And the nursery beds, just up the bank to the west, are grey. Could you pulse them green? If it's not... if you've got time.",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
    {
      kind: 'act',
      id: 'peer',
      actor: 'bloombot',
      act: { gestures: [{ name: 'look', at: { spot: 'coldframe' } }, { name: 'tilt' }], note: 'Bloombot: peers through the fogged glass at the plants inside. Head tilt.' },
    },
  ],
};

/** Script scene 42, "The nursery beds come back". */
export const PATCH_FERN: SceneDef = {
  id: 'patch-fern',
  num: '42',
  title: 'The nursery beds come back',
  trigger: { on: 'keeper.patch', keeper: 'fern' },
  frame: {
    actors: ['bloombot', 'fern'],
    // (the beds that just turned green kept behind them: the cold frame stands at their edge)
    look: { spot: 'patch' },
    note: "Fern's cold frame: a bee coming in through its broken pane, the tomatoes inside setting fruit.",
    meet: { spot: 'coldframe' },
  },
  steps: [
    // (Fern is already by the cold frame: Bloombot comes over beside them)
    { kind: 'act', id: 'come', actor: 'bloombot', act: { gestures: [{ name: 'walkUp', at: { spot: 'coldframe' } }], note: 'Bloombot walks over to the cold frame.' } },
    // #981 (owner's pick A1): the camera down close on the cold frame as a bumblebee flies in through its cracked pane
    // (StoryWorld's cold frame); Fern's line follows with the bee inside and the tomatoes setting
    {
      kind: 'act',
      id: 'beeIn',
      actor: 'bloombot',
      act: { gestures: [{ name: 'look', at: { spot: 'coldframe' } }], note: 'A bumblebee comes bumbling in, round the cold frame and in through the gap in its cracked pane.' },
      shot: { look: { spot: 'coldframe' }, alone: true, seconds: 3.4, closer: 20, from: 60, close: { pitch: 16, lens: 34, height: 0.3 } },
      cue: 'bee-in',
    },
    {
      kind: 'say',
      id: 'bee',
      speaker: 'fern',
      text: 'A bee got in! Through the broken pane. And now look, the tomatoes have set. Did they need the bee? Nobody told me.',
      act: { gestures: [{ name: 'point', at: { spot: 'coldframe' } }] },
    },
    { kind: 'callback', id: 'tap', from: { scene: 'meet-fern', reply: 'hello' } },
    {
      kind: 'say',
      id: 'greenhouse',
      speaker: 'fern',
      // #981: the channel needs a pipe carrying water: from a Pump on Fern's pond, once it is green (works.ts)
      text: 'The Great Greenhouse, the big one, could wake up too, if you bring it 40 Glass, 40 Seeds and 20 Clay. (Its water channel, the stone gutter down its side, is cracked and dry, by the way. So first pulse my pond green, build a Pump on its bank with a Solar Panel beside it, and lay Pipe from the Pump right up alongside the channel. Sluice gave you the Pump plans.)',
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
      // the Great Greenhouse in the shot, up the terraces behind them, as Fern tells Bloombot how to wake it
      shot: { look: { spot: 'landmark' } },
    },
  ],
};

/** Script scene 43, "The Great Greenhouse wakes". */
export const LANDMARK_FERN: SceneDef = {
  id: 'landmark-fern',
  num: '43',
  title: 'The Great Greenhouse wakes',
  trigger: { on: 'landmark.woke', keeper: 'fern' },
  // (#981, owner's pick B1: its side panes swing open on their hinges as it wakes, and bees go in: MachineVisuals, StoryWorld)
  frame: { actors: ['bloombot', 'fern'], look: { spot: 'landmark' }, note: 'every side pane swung open. Bees going in. Fog lifting off the gardens.', meet: { spot: 'lawn' }, meetKeeper: { spot: 'lawnFern' } },
  steps: [
    // (Fern waits on the lawn below the greenhouse: Bloombot comes down beside them, the greenhouse behind them both)
    { kind: 'act', id: 'come', actor: 'bloombot', act: { gestures: [{ name: 'walkUp', at: 'fern', stand: { spot: 'lawnBloombot' } }], note: 'Bloombot comes down onto the lawn.' } },
    {
      kind: 'say',
      id: 'panes',
      speaker: 'fern',
      text: 'I opened every pane this morning. All of them. I had to sit down after.',
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
      // (#981: a shot of the greenhouse itself for this line, from the lawn in front of it and up over the stumps: its
      // open side panes and the bees going in through them plain to see)
      // (its height over the greenhouse's own ground, which stands 1.2 up on its plinth over the lawn)
      shot: { look: { spot: 'landmark' }, alone: true, from: 0, closer: 9, close: { pitch: 8, lens: 44, height: 0.2 } },
    },
    {
      kind: 'say',
      id: 'heart',
      speaker: 'fern',
      text: "This is the Heart Seed. The maker and I saved a seed from everything the island ever grew, and they're all in this tin. Once every landmark on the island is awake, you take it to the fountain in the park and tip it into the water (he was very sure about that). Will you take it?",
      act: { gestures: [{ name: 'holdOut', item: 'heartSeed' }], note: 'Fern brings out a small round tin with both hands.' },
    },
    {
      kind: 'act',
      id: 'tin',
      actor: 'bloombot',
      act: { gestures: [{ name: 'hug', item: 'heartSeed' }, { name: 'nod' }], note: 'Bloombot: holds the tin very carefully against its chest. Nod.' },
    },
  ],
};

/** Script scene 44, "Friends with Fern". */
export const FRIENDS_FERN: SceneDef = {
  id: 'friends-fern',
  num: '44',
  title: 'Friends with Fern',
  trigger: { on: 'keeper.friend', keeper: 'fern' },
  // (#981, owner's pick D1: the greenhouse is solid, so the scene plays in Fern's garden, with it lit up above. The garden
  // that is green by now is the nursery beds: the two meet at the cold frame by them, the pond behind, the greenhouse up
  // on the terrace beyond)
  frame: { actors: ['bloombot', 'fern'], look: { spot: 'landmark' }, note: "Fern's garden by the pond, the Great Greenhouse lit up on the terrace above.", meet: { spot: 'coldframe' }, meetKeeper: { spot: 'bedside' } },
  steps: [
    { kind: 'act', id: 'come', actor: 'bloombot', act: { gestures: [{ name: 'walkUp', at: { spot: 'coldframe' }, stand: { spot: 'frameEast' } }], note: 'Bloombot comes over to the cold frame by the beds.' } },
    {
      kind: 'say',
      id: 'present',
      speaker: 'fern',
      text: "Oh, a present. Oh, that's... I'll put it by the ferns, on the shelf where the light comes in first, because they like a bit of company in the mornings.",
    },
    { kind: 'callback', id: 'wave', from: { scene: 'meet-fern', reply: 'hello' } },
    {
      kind: 'say',
      id: 'terrarium',
      speaker: 'fern',
      text: 'Here, take my terrarium, the little glass garden. Leave the lid off.',
      act: { gestures: [{ name: 'holdOut', item: 'ks-glass' }], note: 'Fern holds out the terrarium.' },
    },
    {
      kind: 'act',
      id: 'lid',
      actor: 'bloombot',
      // #981 (owner's pick C1): the terrarium's roof is its own lid: Bloombot lifts it off and sets it down. Seen from in
      // the south, from up over its head: the garden pond behind it, the green beds beside it and the Great Greenhouse up on
      // the terrace beyond (D1)
      act: { chirp: 'trill', gestures: [{ name: 'lidOff', item: 'ks-glass' }], eyes: 'happy', note: 'Bloombot: lifts the lid off and sets it aside. Happy trill.' },
      shot: { look: 'bloombot', alone: true, seconds: 3.2, closer: 20, from: 10, close: { pitch: 10, lens: 50, height: 0.75 } },
    },
  ],
};

/** Script scene 45, "Meeting Vega". */
export const MEET_VEGA: SceneDef = {
  id: 'meet-vega',
  num: '45',
  title: 'Meeting Vega',
  trigger: { on: 'keeper.woke', keeper: 'vega' },
  // (#981: the dome is up on the summit, out of sight from where Vega sleeps by the cliff, so the frame is them and the dish)
  frame: { actors: ['bloombot', 'vega'], note: 'Vega staring up at the sky, a small dish beside them.' },
  steps: [
    {
      kind: 'say',
      id: 'day',
      speaker: 'vega',
      text: "Is it day already? I lost count of the nights. ...And five {gift}, for me. Thank you. I'm Vega. I look after Observatory Hill, and the telescope in the dome up here. Hello.",
      // (staring up at the sky as they wake: their head tipped right back)
      act: { gestures: [{ name: 'look' }] },
    },
    { kind: 'say', id: 'maker', speaker: 'vega', text: "You must be the maker's little robot. He told me I'd see you coming, but I was looking the wrong way. Up at the sky, I mean." },
    { kind: 'say', id: 'list', speaker: 'vega', text: 'I spent years looking for somewhere better than this island, a planet, or a moon with water on it, and I had a list of forty-one of them.' },
    {
      kind: 'reply',
      id: 'sky',
      choices: [
        {
          id: 'up',
          label: 'Look up with Vega',
          act: { chirp: 'trill', gestures: [{ name: 'look' }], eyes: 'happy', note: 'Tips its head right back. Happy trill.' },
          answer: [{ kind: 'say', id: 'sky-up', speaker: 'vega', text: "Yes! Look, there's... no, there... oh, you can't see the stars in daylight. I always forget." }],
          later: { scene: 'patch-vega', speaker: 'vega', text: 'We looked up at the sky together, the day you woke me. Now look down, at the grass. Go on.' },
        },
        {
          id: 'down',
          label: 'Look down at the grass',
          // (the ground at Vega's feet)
          act: { gestures: [{ name: 'look', at: { spot: 'feet' } }, { name: 'tilt' }], note: "Looks down at the ground by Vega's feet. Head tilt." },
          answer: [{ kind: 'say', id: 'sky-down', speaker: 'vega', text: "Down? There's nothing down there. ...Is there?" }],
          later: { scene: 'landmark-vega', speaker: 'vega', text: 'You looked at the ground when we met. I thought you were being shy.' },
        },
      ],
    },
    {
      kind: 'say',
      id: 'glass',
      speaker: 'vega',
      text: "The telescope has lost its lenses, and new ones need 20 Glass. Where does glass come from? The market? The market, then. (Or the workbench in the park, I'm told.)",
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'vega',
      text: "Take these plans for charcoal brick pinwheels. They're for paving, and they go round like the sky does. The sun's a star too, you know. The nearest one. People forget. ...Oh, and the hilltop's all grey, up by the dome. Could you pulse it green? Then I'd have something to look at besides the sky.",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
  ],
};

/** Script scene 46, "The hilltop comes back". */
export const PATCH_VEGA: SceneDef = {
  id: 'patch-vega',
  num: '46',
  title: 'The hilltop comes back',
  trigger: { on: 'keeper.patch', keeper: 'vega' },
  // #981: it plays at dusk (waiting through the day if the hilltop turns green in daylight), when the glow-worms that
  // came back with the grass light up in it (rendering/GlowWorms)
  frame: { actors: ['bloombot', 'vega'], look: { spot: 'patch' }, note: 'glow-worms lighting the grass.', dusk: true },
  steps: [
    {
      kind: 'say',
      id: 'glowworms',
      speaker: 'vega',
      text: 'There are glow-worms in the grass. Right here. How long have they been here?',
      act: { gestures: [{ name: 'crouch', at: { spot: 'patch' } }] },
      // (in close on the grass by them, the glow-worms lit in it, seen from behind Bloombot over Vega bent to it)
      shot: { look: { spot: 'grass' }, alone: true, seconds: 3.4, closer: 16, close: { pitch: 16, lens: 46, height: 0.4 } },
    },
    { kind: 'callback', id: 'up', from: { scene: 'meet-vega', reply: 'sky' } },
    { kind: 'act', id: 'nose', actor: 'bloombot', act: { chirp: 'coo', gestures: [{ name: 'crouch' }], note: 'Bloombot: crouches nose to the grass. Soft coo.' } },
    {
      kind: 'say',
      id: 'dome',
      speaker: 'vega',
      text: "To wake the observatory, bring 40 Sunstone (the yellow stones that glint up here and on the roofs), 30 Copper and 20 Gears to the dome. Is the dome meant to turn? I think it's meant to turn. The motor at its base is dead, anyway... so it needs power first. A lot of power, about six Solar Panels' worth, joined to it with Power poles, I think. I think that's right.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
      // the observatory in the shot, up the summit behind them, as Vega tells Bloombot how to wake it
      shot: { look: { spot: 'landmark' } },
    },
  ],
};

/** Script scene 47, "The Sky Observatory wakes". */
export const LANDMARK_VEGA: SceneDef = {
  id: 'landmark-vega',
  num: '47',
  title: 'The Sky Observatory wakes',
  trigger: { on: 'landmark.woke', keeper: 'vega' },
  // (#981: as it wakes its dome rolls open and a brass telescope swings down out of it to point at the island:
  // rendering/ObservatoryDome)
  frame: { actors: ['bloombot', 'vega'], look: { spot: 'landmark' }, note: 'the dome rolling open. The telescope swinging down to point at the island. Fog off the hill.' },
  steps: [
    {
      kind: 'say',
      id: 'market',
      speaker: 'vega',
      text: "I've had the telescope on the Old Market all morning. Tally, the Keeper who runs the market, is counting something. I can't tell what.",
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
    },
    { kind: 'callback', id: 'down', from: { scene: 'meet-vega', reply: 'sky' } },
    {
      kind: 'say',
      id: 'lens',
      speaker: 'vega',
      text: "This is the Star Lens. The maker and I ground the glass ourselves, and it took two winters. The lens catches the morning sun in one bright point. He meant it for the fountain in the park: once every landmark's awake, you hold it up there with the Heart Seed, the tin of seeds Fern keeps in the Glasshouse Gardens. ...Oh, and with the telescope working I can see boxes buried all over the island. I've marked them on your map, so go and dig them up, the same way you dig a rubble pile.",
      act: { gestures: [{ name: 'holdOut', item: 'starLens' }], note: "Vega lifts a lens out of the telescope's side, wrapped in cloth." },
    },
    {
      kind: 'act',
      id: 'squint',
      actor: 'bloombot',
      act: { chirp: 'trill', gestures: [{ name: 'holdUp', item: 'starLens' }, { name: 'look', at: 'vega' }], eyes: 'happy', note: 'Bloombot: holds the lens up and squints through it at Vega. Happy trill.' },
    },
  ],
};

/** Script scene 48, "Friends with Vega". */
export const FRIENDS_VEGA: SceneDef = {
  id: 'friends-vega',
  num: '48',
  title: 'Friends with Vega',
  trigger: { on: 'keeper.friend', keeper: 'vega' },
  // (#981: it plays as the gift is handed over, by Vega on the hill; at night if it's night)
  frame: { actors: ['bloombot', 'vega'], note: "Vega's home below the observatory, the small dish beside them." },
  steps: [
    { kind: 'say', id: 'present', speaker: 'vega', text: "A present? I'm putting this on my list of good things. The real list, I mean, not the planets." },
    {
      kind: 'say',
      id: 'orrery',
      speaker: 'vega',
      text: "Take my orrery, this little brass model of the sky. That's us, the little ball on the end. Give it a spin.",
      act: { gestures: [{ name: 'holdOut', item: 'ks-observatory' }], note: 'Vega holds out the orrery.' },
    },
    {
      kind: 'act',
      id: 'spin',
      actor: 'bloombot',
      // #981: its ring of planets turns on its base while Bloombot holds it (rendering/HeldItem)
      act: { gestures: [{ name: 'spin', item: 'ks-observatory' }], eyes: 'happy', note: 'Bloombot: sets the orrery spinning. Watches it. Eyes curve.' },
    },
  ],
};

/**
 * #981: Atlas's yard on the avenue into Spire Heights (scripts 49 and 52, the owner's pick Q2 A): where Atlas sleeps
 * (-24, -36), under the fallen skybridge, a kerb runs along the avenue's west edge with Atlas's spot beside it; a fallen
 * block lies on the east side (the one Bloombot tries to lift, still there after); an old bench stands by the kerb, where
 * the friends scene sits. StoryWorld draws them (rendering/AtlasYard); the block and the bench are solid.
 */
export const ATLAS_YARD = {
  keeper: 'atlas',
  /**
   * the kerb: a low stone edge along the avenue's west side (x = -24), from z0 to z1; Bloombot sits on it at `seat`,
   * its feet on the avenue's square `front` (beside Atlas, who sleeps on the avenue at (-24, -36))
   */
  kerb: { x: -24, z0: -37, z1: -32, height: 0.14, seat: { x: -24.12, z: -34.5 }, front: { x: -24, z: -35 } },
  /** the fallen block's square (solid) */
  block: { x: -21, z: -35 },
  /**
   * the old bench: on the two squares x, z0..z1 (solid), its seat along z facing east onto the avenue (`facing`, radians
   * as Bloombot's: 0 is +z); Atlas sits at `atlas` (walking over to `atlasFront` first), Bloombot at `bot` (from
   * `botFront`)
   */
  bench: {
    x: -26,
    z0: -35,
    z1: -34,
    facing: Math.PI / 2,
    atlas: { x: -25.42, z: -34.47 },
    atlasFront: { x: -25, z: -35 },
    bot: { x: -25.42, z: -33.55 },
    botFront: { x: -25, z: -34 },
  },
} as const;

/** Script scene 49, "Meeting Atlas". */
export const MEET_ATLAS: SceneDef = {
  id: 'meet-atlas',
  num: '49',
  title: 'Meeting Atlas',
  trigger: { on: 'keeper.woke', keeper: 'atlas' },
  // (#981: under the fallen skybridge, the lamp post across their shoulders as they slept; the towers up behind)
  frame: { actors: ['bloombot', 'atlas'], note: 'Atlas, very tall, asleep under the fallen skybridge with a lamp post across their shoulders. The dark towers above.' },
  steps: [
    {
      kind: 'say',
      id: 'five',
      speaker: 'atlas',
      text: "Five {gift}. Thank you. I'm Atlas, of Spire Heights. I ran the lifts in these towers.",
      act: { gestures: [{ name: 'point', at: { spot: 'towers' } }] },
      // the towers up the avenue behind them, as Atlas names them
      shot: { look: { spot: 'towers' } },
    },
    { kind: 'say', id: 'smaller', speaker: 'atlas', text: "So you're the maker's robot. You're smaller than he said." },
    {
      kind: 'say',
      id: 'carried',
      speaker: 'atlas',
      text: 'There was no room left on the ground, so the people built up, and every floor went up those lifts on my back, girders and glass and beds and the people asleep in the beds, and I never put any of it down. Not once.',
    },
    {
      kind: 'reply',
      id: 'stone',
      choices: [
        {
          id: 'lift',
          label: 'Try to lift a stone',
          // (the fallen block across the avenue: Bloombot walks up to it, grabs it and heaves)
          act: { chirp: 'puff', gestures: [{ name: 'walkUp', at: { spot: 'block' } }, { name: 'heave', at: { spot: 'block' } }], note: "Grabs a fallen block, heaves, can't budge it. Puffs." },
          answer: [{ kind: 'say', id: 'stone-lift', speaker: 'atlas', text: 'Leave that. ...No, really, leave that block there.' }],
          later: { scene: 'friends-atlas', speaker: 'atlas', text: "The first day, you tried to lift that block. It's still there. Nobody's going to move it now." },
        },
        {
          id: 'sit',
          label: 'Sit down, and make room',
          // (on the kerb beside Atlas)
          act: { gestures: [{ name: 'sit', at: { spot: 'kerb' }, stand: { spot: 'kerbFront' }, seat: ATLAS_YARD.kerb.height }, { name: 'pat', at: 'atlas' }], note: 'Sits on the kerb and pats the space beside it.' },
          answer: [{ kind: 'say', id: 'stone-sit', speaker: 'atlas', text: "Sit? I haven't sat down in... oh. Oh, that's nice." }],
          later: { scene: 'landmark-atlas', speaker: 'atlas', text: "You patted the kerb for me, the day you woke me. I've sat on that kerb every day since." },
        },
      ],
    },
    {
      kind: 'say',
      id: 'planters',
      speaker: 'atlas',
      text: "The planters on the towers' balconies here are bare. They need 20 Clay... you'll find plenty in the Clay piles in Cistern Basin, the big bowl that held the city's water.",
      act: { gestures: [{ name: 'point', at: { spot: 'towers' } }] },
    },
    {
      kind: 'say',
      id: 'plans',
      speaker: 'atlas',
      text: "These plans are yours now: the Assembler, a machine that builds parts by itself, and the big water tanks, and the big wind turbines. Your drones from the Drone Hub can carry things between them, for a change. ...And the square at the foot of the towers. It's grey. Pulse it green.",
      act: { gestures: [{ name: 'holdOut' }, { name: 'point', at: { spot: 'patch' } }] },
    },
    { kind: 'act', id: 'shrug', actor: 'bloombot', act: { gestures: [{ name: 'look', at: 'atlas' }, { name: 'shrug' }], note: 'Bloombot: looks at the pile of plans, then up at Atlas. Shrug.' } },
  ],
};

/** Script scene 50, "Spire Square comes back". */
export const PATCH_ATLAS: SceneDef = {
  id: 'patch-atlas',
  num: '50',
  title: 'Spire Square comes back',
  trigger: { on: 'keeper.patch', keeper: 'atlas' },
  frame: { actors: ['bloombot', 'atlas'], look: { spot: 'patch' }, note: 'the square green at the foot of the towers. Atlas looking down at it.' },
  steps: [
    {
      kind: 'say',
      id: 'green',
      speaker: 'atlas',
      text: "The square's green again, and I didn't lift a thing.",
      act: { gestures: [{ name: 'look', at: { spot: 'patch' } }] },
      // the green square with the towers standing over it
      shot: { look: { spot: 'patch' } },
    },
    { kind: 'act', id: 'hop', actor: 'bloombot', act: { chirp: 'trill', gestures: [{ name: 'hop' }], note: 'Bloombot: hop. Happy trill.' } },
    {
      kind: 'say',
      id: 'spire',
      speaker: 'atlas',
      text: 'The Solar Spire, the tallest tower, could wake too, if you bring 40 Glass, 30 Gears and 20 Sunstone. But the lift gear at its foot is caked in dust. Build a Drone Hub near the Spire and give its drones the Gardener job, the one where they carry water. They\'ll wash the gear clean.',
      act: { gestures: [{ name: 'point', at: { spot: 'landmark' } }] },
      // (#981: the Spire stands up on its terrace behind the square's walls: a shot of it alone, from the south, up its height)
      shot: { look: { spot: 'landmark' }, alone: true, from: 0, closer: 6, close: { pitch: 12, lens: 50, height: 1.1 } },
    },
  ],
};

/** Script scene 51, "The Solar Spire wakes". */
export const LANDMARK_ATLAS: SceneDef = {
  id: 'landmark-atlas',
  num: '51',
  title: 'The Solar Spire wakes',
  trigger: { on: 'landmark.woke', keeper: 'atlas' },
  // (#981: as the Spire wakes, the lift cars start up and down the towers' faces and swallows come round their tops:
  // rendering/SpireTowers)
  frame: {
    actors: ['bloombot', 'atlas'],
    look: { spot: 'towers' },
    note: 'the lifts running up the towers. Swallows round the top floors. Fog off Spire Heights. From the top, far out in the bay, the old causeway lies under the water.',
  },
  steps: [
    {
      kind: 'say',
      id: 'hear',
      speaker: 'atlas',
      text: 'Hear that? The lifts are running again, going up with nothing in them.',
      act: { gestures: [{ name: 'look', at: { spot: 'towers' } }] },
      // (#981: the towers stand back from the Spire's foot: a shot of the Glass Tower alone, from out in front of its lift
      // (near enough that the Twins aren't between), its car running)
      shot: { look: { spot: 'towers' }, alone: true, from: 90, closer: 7, close: { pitch: 12, lens: 70, height: 1.5 } },
    },
    { kind: 'callback', id: 'sit', from: { scene: 'meet-atlas', reply: 'stone' } },
    {
      kind: 'say',
      id: 'ride',
      speaker: 'atlas',
      text: 'Ride one up if you like. The swallows have the top floors now, so knock.',
      // (#981: the Glass Tower's swallows dip down to wheel in front of its lift, in the shot, as they're named)
      cue: 'swallows-down',
      act: { gestures: [{ name: 'point', at: { spot: 'lift' } }] },
      // (#981: the lift at the foot of the Glass Tower alone, from out in front of its face: the shaft, its car running)
      shot: { look: { spot: 'lift' }, alone: true, from: 90, closer: 9, close: { pitch: 12, lens: 55, height: 0.8 } },
    },
  ],
};

/** Script scene 52, "Friends with Atlas". */
export const FRIENDS_ATLAS: SceneDef = {
  id: 'friends-atlas',
  num: '52',
  title: 'Friends with Atlas',
  trigger: { on: 'keeper.friend', keeper: 'atlas' },
  // (#981, the owner's pick Q2 A: the old bench by Atlas's kerb, where the gift is handed over; Atlas meets Bloombot at it)
  frame: { actors: ['bloombot', 'atlas'], note: "a bench by Atlas's kerb, below the towers.", meet: { spot: 'bench' }, meetKeeper: { spot: 'benchAtlas' } },
  steps: [
    {
      kind: 'say',
      id: 'present',
      speaker: 'atlas',
      text: 'A present? ...Thank you. Budge up, this bench is smaller than it looks.',
      act: { gestures: [{ name: 'sit', at: { spot: 'benchAtlasSeat' } }] },
    },
    { kind: 'callback', id: 'lift', from: { scene: 'meet-atlas', reply: 'stone' } },
    {
      kind: 'say',
      id: 'dial',
      speaker: 'atlas',
      text: "Have this. It's the dial from the old lifts, the one that showed which floor you were on. I'm not going up anywhere now, so you keep it.",
      act: { gestures: [{ name: 'holdOut', item: 'ks-spire' }], note: 'Atlas unscrews the old lift dial from the arm of the bench and hands it over.' },
    },
    {
      kind: 'act',
      id: 'bench',
      actor: 'bloombot',
      act: { gestures: [{ name: 'sit', at: { spot: 'benchBot' }, stand: { spot: 'benchBotFront' }, seat: REST.benchSeat, item: 'ks-spire' }], note: 'Bloombot: sits on the bench beside Atlas, the lift dial in its lap.' },
    },
  ],
};

/** Every scene in the game: each Keeper's four together (meet, patch, landmark, friends), then the main story's (#982, data/scenesMain). */
export const SCENES: readonly SceneDef[] = [...INTRO_SCENES, MEET_PYLON, PATCH_PYLON, LANDMARK_PYLON, FRIENDS_PYLON, MEET_TALLY, PATCH_TALLY, LANDMARK_TALLY, FRIENDS_TALLY, MEET_TIDE, PATCH_TIDE, LANDMARK_TIDE, FRIENDS_TIDE, MEET_MOSS, PATCH_MOSS, LANDMARK_MOSS, FRIENDS_MOSS, MEET_SLUICE, PATCH_SLUICE, LANDMARK_SLUICE, FRIENDS_SLUICE, MEET_TOCK, PATCH_TOCK, LANDMARK_TOCK, FRIENDS_TOCK, MEET_GABLE, PATCH_GABLE, LANDMARK_GABLE, FRIENDS_GABLE, MEET_FERN, PATCH_FERN, LANDMARK_FERN, FRIENDS_FERN, MEET_VEGA, PATCH_VEGA, LANDMARK_VEGA, FRIENDS_VEGA, MEET_ATLAS, PATCH_ATLAS, LANDMARK_ATLAS, FRIENDS_ATLAS, ...MAIN_SCENES];
