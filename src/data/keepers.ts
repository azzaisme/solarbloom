// E23.9.2 (#403, #454–#463): the Keepers as friends. All words and numbers, no rules (gameplay/KeeperSystem).
//
// The Keepers are the other robots, bloombot's friends and the only characters. Each one did a job for the old city
// that only took, and each remembers it. Restoring its region shows it the new way. Its arc runs in four beats:
//   taker    on waking: what it remembers doing for the old city
//   turning  its patch comes back (request 2 done): it notices something it never saw before
//   tender   its landmark wakes: it does its old job the new way, with the world and not against it
//   friend   after three gifts it likes: it says so, and gives bloombot its region's keepsake
// Its mechanical requests (what it asks for, its landmark's delivery) stay in data/oldcity KEEPERS.

import { gameDays, gameHours, gameMinutes } from './time';
import type { MaterialCost } from './salvage';
import { meetReply } from './storyScenes';

export type ArcBeat = 'taker' | 'turning' | 'tender' | 'friend';
export const ARC_BEATS: ArcBeat[] = ['taker', 'turning', 'tender', 'friend'];

export interface KeeperStory {
  /** one line, for the Friends list */
  personality: string;
  /** the four beats, one or two lines each */
  arc: Record<ArcBeat, string[]>;
  /**
   * Gifts it loves, best first: item ids. Crops from the farm (E23.5) count once they exist as backpack items; until
   * then only the ones the backpack knows are offered. Every Keeper also loves a tomato (FRIENDSHIP.everyoneLikes).
   */
  likes: string[];
  /** what it says when handed a gift */
  thanks: string;
  /** #874: what it says when handed a meal cooked at the stove (every Keeper loves one) */
  mealThanks: string;
  /** what it gives back on the first gift (its region's material) */
  giftBack: MaterialCost;
  /** what it says when talked to as a friend (one line, in turn) */
  chatter: string[];
  /**
   * #977: chatter that hangs on a reply the player picked (gameplay/StoryLog): each line joins the turn only once that
   * pick was made, so a friend can bring up how Bloombot answered them. Words only.
   */
  replyChatter?: { text: string; when: { scene: string; line: string; choice: string } }[];
  /** what it notices when two friends stand together: the time of day and the weather (testing, 20 Dec) */
  observations: Record<'day' | 'night' | 'rain' | 'snow', string>;
}

/** Starting values for friendship. */
export const FRIENDSHIP = {
  /** gifts a Keeper likes before it calls bloombot a friend */
  giftsToFriend: 3,
  /** a Keeper takes one gift a game day (E23.7's clock) */
  giftEverySeconds: gameDays(1),
  /** every Keeper's favourite, whatever else it likes */
  everyoneLikes: 'tomato',
  /** E23.5 crops count as gifts: each harvest keeps one of its crop for a friend, up to this many of each */
  basketMax: 5,
};

/**
 * Keepers help out: a settled Keeper tends its region, bringing one restored tile near it one bloom step on (never
 * past full bloom) every so often; a friend does it twice as often. Starting values.
 */
export const KEEPER_HELP = {
  /** time between a settled Keeper's tending: one game hour (about 24 tiles a game day) */
  tendEverySeconds: gameHours(1),
  /** a friend tends this many times as often */
  friendMult: 2,
  /** how far from where it sleeps a Keeper wanders and tends, in tiles */
  radius: 8,
  /** a wandering Keeper heads home when bloombot comes this close to it, so it can be talked to */
  comeHomeTiles: 6,
  /** with bloombot this close (talking to it), a Keeper waits to set off to tend until bloombot steps away */
  talkTiles: 1.6,
  /** how fast a Keeper walks, in tiles a second (bloombot strolls at about 2) */
  walkSpeed: 0.7,
  /** #982: a Keeper walking up to the fountain for a story scene goes this many times faster (eager to see) */
  visitHurry: 2,
  /**
   * #981: how fast a Keeper hurries over to Bloombot for a scene at its patch or landmark, in tiles a second (about
   * twice Bloombot's stroll) when it is near; from further off it hurries faster, to be there in about `visitSeconds`
   * (never faster than `hurryMax`), so the player never stands waiting long
   */
  hurrySpeed: 4,
  hurryMax: 6.5,
  visitSeconds: 6.5,
  /** #981: hurrying over, it stops this close to Bloombot, in tiles */
  visitStopTiles: 2,
  /** #981: it comes over only while Bloombot is in its region and no further than this, in tiles */
  visitReach: 48,
  /** time a Keeper spends tending a tile once it gets there (a little over a game minute) */
  tendSeconds: gameMinutes(1.25),
  /** how close to a cell's centre counts as there, in tiles */
  arriveTiles: 0.05,
  /** while tending, a Keeper leans over its tile this many degrees, bobbing this much */
  tendLean: 24,
  tendBob: 7,
};

/**
 * #985: each Keeper's Card lines, word for word from the approved script (docs/story/script.md, the "**Card:**" line
 * under each of its scenes): what the goal card says once the Keeper has asked for something, so a player who skipped
 * the scene has it too, and the toast once its landmark wakes.
 *
 * - `request`: the meeting's ask (step request1), shown while nothing of it has been handed in yet (the counts are
 *   the whole ask: part handed in, the card counts what is left instead).
 * - `landmark`: the patch scene's ask (step landmark). With `works`, it names the works the landmark waits on (power,
 *   a machine beside it), so it shows only while those still wait; once they run, the card just counts what to bring.
 * - `awake`: the landmark scene's card, a toast once the scene ends (or is skipped). Fern's has none: the Heart Seed is
 *   handed over in the scene itself.
 */
export const KEEPER_CARDS: Record<string, { request: string; landmark: string; works?: true; awake?: string }> = {
  pylon: {
    request: 'Pylon wants 8 Seeds, from the broken pots round the fountain.',
    landmark: 'Signal Mast: bring 20 Copper and 10 Scrap. Power its junction box first, with a Solar Panel touching it or a pole carrying power from one.',
    works: true,
    awake: 'Every big landmark now shows a light on your map ({map}).',
  },
  tally: {
    request: 'Tally wants 10 Timber. Dig it out of the driftwood piles on Saltwind Beach.',
    landmark: 'Market Hall: build a Water Condenser beside the drinking fountain, then bring 20 Glass and 10 Timber to the hall.',
    works: true,
    awake: 'Tally trades now: press {interact} beside Tally to swap 3 of anything for 1 of what you need.',
  },
  tide: {
    request: 'Tide wants 10 Copper, from the glinting piles on Mast Row, north of the park.',
    landmark: 'Sea Lock: bring 20 Timber and 10 Copper. First power the winch beside the gates: two Solar Panels side by side touching it, or a wind turbine beside it on a windy day.',
    works: true,
    awake: 'The lock bridge is up. Cross it to reach Clock Plaza.',
  },
  moss: {
    request: "Moss wants 10 Glass. Dig it from the piles in the Old Market, or make it from Sand at the maker's workbench.",
    landmark: 'Elder Tree: bring 20 Seeds and 40 Greens (gather Greens from woken ground, or grow them in a planter).',
    awake: 'The Elder Tree is awake. Broken flower pots give twice as many Seeds now.',
  },
  sluice: {
    request: 'Sluice wants 12 Gears. Dig them from the glinting piles in Clock Plaza, east past the Old Market.',
    landmark: 'Old Cistern: bring 30 Clay (from the Clay piles in the basin) and 15 Copper. First power its pump, at the bottom of the basin, with two or three Solar Panels side by side touching it, or a wind turbine next to it.',
    works: true,
    awake: 'The Old Cistern is awake. Water Condensers pull water out of the air twice as fast now.',
  },
  tock: {
    request: "Tock wants 12 Glass. Dig it from the piles in the Old Market, or make it from Sand at the maker's workbench.",
    landmark: 'Clock Tower: bring 30 Gears (from the piles in Clock Plaza) and 15 Glass. First build a Drone Hub (Build menu) near the tower, with a Solar Panel beside it, and its drones will free the clockwork.',
    works: true,
    awake: "The Clock Tower is awake. Your drones, and the Cultivators you'll build later, work faster now.",
  },
  gable: {
    request: 'Gable wants 15 Clay. Dig it from the Clay piles in Cistern Basin.',
    landmark: 'Rooftop Core: bring 30 Sunstone (piles on the roofs and the beach) and 15 Gears (Clock Plaza). First power its feed with four Solar Panels, joined up with Power poles.',
    works: true,
    awake: "The Rooftop Core is awake. Batteries, which store your panels' power for later, hold twice as much now.",
  },
  fern: {
    request: "Fern wants 15 Sunstone, from Saltwind Beach or the Terraces' roofs.",
    landmark: "Great Greenhouse: bring 40 Glass, 40 Seeds and 20 Clay. First pulse Fern's pond green, put a Pump on its bank with a Solar Panel beside it, and lay Pipe from it to the dry channel.",
    works: true,
  },
  vega: {
    request: 'Vega wants 20 Glass, from the Old Market.',
    landmark: "Sky Observatory: bring 40 Sunstone, 30 Copper and 20 Gears. First power the dome's motor with about six Solar Panels, joined to it with Power poles.",
    works: true,
    awake: 'Buried boxes now show on your map.',
  },
  atlas: {
    request: 'Atlas wants 20 Clay, from Cistern Basin.',
    landmark: 'Solar Spire: bring 40 Glass, 30 Gears and 20 Sunstone. Build a Drone Hub nearby and give its drones the Gardener job, so they wash the lift gear clean.',
    works: true,
    awake: 'Every lift runs again. Step into one to ride to the top.',
  },
};

export const KEEPER_STORIES: Record<string, KeeperStory> = {
  pylon: {
    personality: 'Eager and loyal, a little loud. Learning to listen instead of passing on orders.',
    arc: {
      taker: ['I passed on the mast\'s orders all day long. Pump more. Dig deeper. I never once asked why.'],
      turning: ['The tram stop is green! Nobody ordered that. It just grew.'],
      tender: ['The mast is humming again, but not with orders. Listen: wind, gulls, the weather coming in.'],
      friend: ['I used to tell things what to do. Now I listen, and pass on what I hear.', 'Thank you, friend. Here, this was the stop\'s old sign.'],
    },
    likes: ['sunflower', 'copper'],
    thanks: 'For me? Nobody ever gave me anything that wasn\'t an order!',
    mealThanks: "You cooked this? For me? I'll tell everyone. Quietly, I mean.",
    giftBack: { gears: 5 },
    chatter: ['The swallows are back on the wires. I counted eleven!', 'Wind from the sea today. Rain by evening, I think.', 'I don\'t miss the orders. I thought I would.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('pylon', 'ask'), text: "Why do swallows on a wire all face the same way? Why? You got me asking why, the day I woke up, and now I can't stop!" },
      { when: meetReply('pylon', 'pat'), text: "Tally says I've got to stop patting everybody. So I patted the lamp post! You started it, patting my arm the day we met." },
      { when: meetReply('pylon', 'listen'), text: "Shh, listen, like you did when I woke up! Hear that squeak? There's no cart! It's a starling copying one!" },
    ],
    observations: {
      day: "I used to pass messages down the wire. Today I watched a spider walk the whole length of it.",
      night: "When the lights come on, I like to imagine each one is somebody saying hello.",
      rain: "Hear that hum between the drops? That's the longest wire singing.",
      snow: "Snow on the wires! Look how neatly it sits.",
    },
  },
  tally: {
    personality: 'Fussy and exact, counts everything. Learning that some things are worth more given away.',
    arc: {
      taker: ['Water by the jar, soil by the sack. When we ran out, we bought more from further away.'],
      turning: ['You brought the square back and didn\'t charge me a thing. That doesn\'t add up. I like it.'],
      tender: ['I\'ve opened a new column in my ledger: what we give back. It\'s filling up nicely.'],
      friend: ['No charge, ever, for a friend. Write that down. Actually, I already have.', 'Take the market scales. They never weighed anything fairly. You will.'],
    },
    likes: ['radish', 'glass', 'pear'], // #785: its region's fruit
    thanks: 'A gift? I\'ll need a new column for this.',
    mealThanks: "Home-cooked. That's worth more than I can count.",
    giftBack: { copper: 5 },
    chatter: ['A sparrow took a crumb off my counter today. I let it.', 'Three bees, two butterflies, one beetle. Business is good.', 'The ledger balances. First time in years.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('tally', 'free'), text: "I count the jobs you've done for me without taking a thing. Forty-one so far. I had forty-two, but I'd written the stalls down twice." },
      { when: meetReply('tally', 'shake'), text: "We shook on a deal, the day I woke up. You still haven't got a single thing out of it. I'll check my book again Thursday." },
    ],
    observations: {
      day: "I saved the smallest pear for myself. It fits perfectly in my hand.",
      night: "I leave one stall open for the moths. They're very good company.",
      rain: "The awning's full of water. Stand on this side with me.",
      snow: "Two sets of tracks by the stalls. Mine and a very small customer's.",
    },
  },
  tide: {
    personality: 'Slow and calm, says very little. Learning to let the water come and go.',
    arc: {
      taker: ['We held the sea out and pumped the sweet water inland. The beach grew wide, and quiet.'],
      turning: ['A crab walked over my foot this morning. I had forgotten they did that.'],
      tender: ['This time the lock lets the water come and go. In, and out. As it likes.'],
      friend: ['Sit with me a while. The sea does the talking.', 'Friends don\'t need much more than that. Take the bell.'],
    },
    likes: ['seaKale', 'timber', 'lemon'], // #785: its region's fruit
    thanks: 'Oh. Thank you. That is kind.',
    mealThanks: "Warm. Like the shallows at noon. Thank you.",
    giftBack: { glass: 5 },
    chatter: ['Low tide. Good for crabs.', 'The gulls came back. Loud. I don\'t mind.', 'Rain upriver. It will reach us.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('tide', 'sit'), text: "Sit in your spot beside me, if you like. The one you sat in on the first day. ...The sand still has the dent you made." },
      { when: meetReply('tide', 'point'), text: "You pointed at the sea, the day I woke. ...The tide's come in now, all the way up. It'll go out again by suppertime." },
    ],
    observations: {
      day: "Hold still a second. I'm trying to get the curl of your leaves right.",
      night: "I left a strip of blank paper down the middle of the sea. There's my moonlight.",
      rain: "The rain's putting little rings all over my sketch. I think I'll keep them.",
      snow: "I brought a white pencil all the way down here. Should've brought dark paper too.",
    },
  },
  moss: {
    personality: 'Sleepy and gentle. Learning that waiting can be a kind of work.',
    arc: {
      taker: ['I trimmed the grove back every year to make room. The room filled with nothing.'],
      turning: ['The stumps are sprouting. I did nothing but wait. Was that all they wanted?'],
      tender: ['I will not cut anything any more. I will water, and talk to the tree, and wait.'],
      friend: ['You are like the tree. Patient. Come and sit in the shade whenever you like.', 'Take this lamp. It is shaped like an acorn. Mm.'],
    },
    likes: ['potato', 'seeds', 'apple'], // #785: Elder Grove's fruit trees bear apples
    thanks: 'Mm. For me? Thank you, little one.',
    mealThanks: "Mm, still warm. I'll eat it slowly, little one.",
    giftBack: { timber: 5 },
    chatter: ['A hedgehog sleeps under the roots. Shh.', 'The tree said good morning. In its way.', 'Mm. Mushrooms after the rain.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('moss', 'yawn'), text: "You yawned at me the morning I woke, and now the hedgehog under the roots yawns at me too. Mm. I've been mulching all day. Where was I." },
      { when: meetReply('moss', 'green'), text: "The green you showed me the first morning has got as far as the bench by the gate. I watered the moss on the stones while I waited." },
    ],
    observations: {
      day: "There's a root under my foot. Every year I have to stand a little further over.",
      night: "Sometimes I put my ear to the bark. Little feet, all the way up.",
      rain: "Wait here a moment. That smell only comes out when the earth gets wet.",
      snow: "Under all that white, the moss is still green.",
    },
  },
  sluice: {
    personality: 'Anxious and exact. Learning that water comes back if you let it.',
    arc: {
      taker: ['Every pipe I kept ran one way: out of the ground. I drained the basin dry. I was told to.'],
      turning: ['Rain fell on the spillway and the water ran back into the basin. Back! I didn\'t know water could do that.'],
      tender: ['Now it runs down, and comes back with the rain. Round and round. I only keep the way clear.'],
      friend: ['I worry less with you around. The water knows its way. So do you.', 'Take the old jug. A jug should be full, and now this one can be.'],
    },
    likes: ['watercress', 'clay'],
    thanks: 'For me? Are you sure? Thank you. Thank you.',
    mealThanks: "You made this yourself? Perfect. Is that right? Yes, perfect. Thank you.",
    giftBack: { copper: 5 },
    chatter: ['The frogs are back. Very loud. Very good.', 'The level\'s fine. I checked. Twice.', 'Rain tomorrow, maybe. I hope so.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('sluice', 'nod'), text: "When we met I said I only drained the basin because I was told to, and you nodded. I was so... I was glad you didn't think badly of me." },
      { when: meetReply('sluice', 'rain'), text: "Do you still look up for rain? You did, the day we met. I do it every morning now. It's rained twice this week! Is that a lot?" },
      { when: meetReply('sluice', 'hand'), text: "The sticky valve by the spillway turned first go this morning. With this hand, the one you held. It didn't shake. Hardly." },
    ],
    observations: {
      day: "A leaf made it all the way through the sluice. I went round to see it come out.",
      night: "I can tell how full the basin is by the sound. Almost.",
      rain: "I used to count every drop. I got as far as seven today.",
      snow: "I keep a little gap in the ice. The water needs to breathe too.",
    },
  },
  tock: {
    personality: 'Punctual and fussy, always in a hurry. Learning to keep time with the seasons.',
    arc: {
      taker: ['I kept the whole city running to the minute, faster every year. Nobody stopped to look up.'],
      turning: ['A flower opened in the plaza today and took all morning about it. I watched the whole thing.'],
      tender: ['The clock runs again, but I\'ve set it by the sun and the seasons. No more hurrying.'],
      friend: ['Time with a friend never runs short. I\'ve checked. Take as long as you like.', 'Here, the cuckoo clock. It\'s always a little late. I like that now.'],
    },
    likes: ['lettuce', 'gears'],
    thanks: 'Right on time. Thank you!',
    mealThanks: "Cooked and still hot. Perfect timing!",
    giftBack: { glass: 5 },
    chatter: ['The bees are early today. Good for them.', 'Sunset at about… whenever it likes.', 'I wound the clock and forgot to look at it. Lovely.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('tock', 'sorry'), text: "Twenty past nine. You bowed to me once and said sorry for being late. Nobody's apologised to me since. Carry on." },
      { when: meetReply('tock', 'hurry'), text: "I timed a snail across the plaza. Forty minutes. Didn't hurry it once. You're the one who asked me what the hurry was." },
    ],
    observations: {
      day: "See that shadow moving? The first clock I ever met.",
      night: "A cricket's keeping time out there. I'm letting it take my shift.",
      rain: "Listen. The rain keeps changing the beat.",
      snow: "The snow's muffled the bell. I quite like the softer chime.",
    },
  },
  gable: {
    personality: 'Cheerful and busy, always building. Learning to leave some roofs to the birds.',
    arc: {
      taker: ['We built over every roof and forced the gardens with heaters, winter and summer. The roofs never rested.'],
      turning: ["Birds! Look at them! I didn't build them anything, they just... moved in."],
      tender: ['Half the roofs for beans, half left wild for the birds. The sun does the heating.'],
      friend: ['Best view in the city, and the best company. Come up any time, friend.', 'Take the weathercock. It always knows where the wind is going.'],
    },
    likes: ['beans', 'sunstone', 'peach'], // #785: its region's fruit
    thanks: 'Ha! Lovely. Thank you!',
    mealThanks: "Ha! Home cooking! That's how you build a friend.",
    giftBack: { seeds: 5 },
    chatter: ['Twelve swallow nests and counting!', 'The north roofs went wild. I love them.', 'You can see the sea from every roof. Did you know?'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('gable', 'peek'), text: "You leaned right over the edge the first time you came up here, and I've had one eye on you since, and one on that gutter. Mind the edge." },
      { when: meetReply('gable', 'back'), text: "After you stepped back from the edge that first time, I put a little rail up out of old nails and driftwood, and look, sparrows!" },
    ],
    observations: {
      day: "A swallow borrowed a strand of my twine. Best use I've found for it.",
      night: "From up here, every lit window looks like a little room for one.",
      rain: "I know which roof slate is loose now. Hear that little plink?",
      snow: "You can see every little footprint that crossed the roof last night.",
    },
  },
  fern: {
    personality: 'Shy and careful. Learning to open the glass and let the world in.',
    arc: {
      taker: ['I kept every plant under glass, safe from the weather and the bugs. Safe from everything.'],
      turning: ['A bee got in through a broken pane, and the tomatoes set fruit. I didn\'t know they needed it.'],
      tender: ['I open the panes every morning now. The bees come in, and the plants go out.'],
      friend: ['You\'re the first friend I\'ve had who isn\'t a plant. I\'m glad it\'s you.', 'This terrarium is for you. Leave the lid off.'],
    },
    likes: ['flowers', 'herbs', 'glass'],
    thanks: 'Oh! For me? Thank you. Sorry. Thank you.',
    mealThanks: "You cooked? For me? It smells like the glasshouse in spring. Thank you.",
    giftBack: { seeds: 5 },
    chatter: ['The lavender\'s out. The bees are very happy about it.', 'I left a window open for the moths.', 'The seedlings are hardier now. So am I.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('fern', 'wave'), text: "Hello. Hello again. You waved at me very slowly when we met, so I wouldn't jump (I jumped a bit, inside). Wave like that any time." },
      { when: meetReply('fern', 'tap'), text: "I kept the cracked pane, the one you knocked on when you found me. The bee uses the crack as its door (it's a very small bee)." },
    ],
    observations: {
      day: "I turn the pots a little each morning. The seedlings turn them back.",
      night: "A moth landed on my finger once. I stood there till morning.",
      rain: "I opened the roof a crack. The ferns can have a shower.",
      snow: "I drew a flower in the mist on the glass. Just till spring.",
    },
  },
  vega: {
    personality: 'Dreamy and far away. Learning to look at what is right here.',
    arc: {
      taker: ['I spent years searching the sky for somewhere better. I never looked at what was under my feet.'],
      turning: ['There are glow-worms in the grass up here. I never noticed. I was always looking up.'],
      tender: ['The telescope points down the hill now as often as up. There is plenty to see.'],
      friend: ['Of everything I charted, the best thing I found was here. You, and this hill.', 'Take the orrery. It shows where we are. Here is enough.'],
    },
    // (#981: script 48's trigger: "moonflowers, glass, or a tomato")
    likes: ['moonflower', 'glass', 'tomato'],
    thanks: 'For me? How lovely. Thank you.',
    mealThanks: "Something warm, from right here. I'll remember this one.",
    giftBack: { copper: 5 },
    chatter: ['A comet tonight, maybe. Or a moth. Both are nice.', 'The owls are back on the hill.', 'I used to look for lights out there. Now I count the stars, and the fireflies.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('vega', 'up'), text: "The morning you woke me, we looked up at the sky together. I keep thinking we saw Vega, the star with my name. But it was daylight." },
      { when: meetReply('vega', 'down'), text: "You looked down at the grass when we met. There's a beetle down there with a shell like Jupiter. Browner. Is Jupiter brown?" },
    ],
    observations: {
      day: "I found a tiny feather in the telescope. Someone else has been looking through it.",
      night: "There's a little patch of sky I always come back to. Want to see?",
      rain: "Clouds all the way across. We could watch the drops race down the lens instead.",
      snow: "For a second I thought the stars were coming down.",
    },
  },
  atlas: {
    personality: 'Big, proud and tired. Learning to set things down and rest.',
    arc: {
      taker: ['We built higher every year because the ground was used up. I carried all of it, floor by floor.'],
      turning: ['The square is green, and I didn\'t have to lift a thing. The ground did it by itself.'],
      tender: ['The lifts run on sunlight now, and the top floors belong to the swallows. I carry less. I like it.'],
      friend: ['I held up a city for years. Turns out a bench is better. Sit with me, friend.', 'Take the old lift dial. I won\'t be needing it.'],
    },
    likes: ['pumpkin', 'gears'],
    thanks: 'For me? That is very kind. Thank you.',
    mealThanks: "A hot meal. I'll sit down for this one. Thank you.",
    giftBack: { sunstone: 5 },
    chatter: ['Swallows on the forty-first floor. No rent.', 'I took the stairs today. Slowly. Nice view.', 'The causeway is down there, under the bay. Waiting.'],
    // #977: chatter about how Bloombot answered at their first meeting (owner's Q2, 7 Dec 2026)
    replyChatter: [
      { when: meetReply('atlas', 'lift'), text: "That block you tried to lift on the first day is still lying where it fell. I've grown fond of it, so I'm leaving it there for good." },
      { when: meetReply('atlas', 'sit'), text: "The kerb's warm from the sun today, so sit with me. You're the one who showed me how to sit down and rest, the day you woke me." },
    ],
    observations: {
      day: "I know every step down to the bay. I keep finding new things on the way.",
      night: "The dark makes the island sound bigger, doesn't it?",
      rain: "The steps down to the bay have turned into a hundred little waterfalls.",
      snow: "I used to clear the whole stair. Now I leave one side for footprints.",
    },
  },
};
