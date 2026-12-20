// E23.9.1 (#402): the maker's journal. The story thread, in his own hand.
//
// He is never seen. He built bloombot last, to give back what the old city took and to bring the island back for
// its wildlife. The pages are told in stages, and each stage is only reachable once bloombot gets that far:
//   arrival      the jetty, where the boat lands bloombot: his first note ("Start with the park", #975); then the park
//   ring 1       how the old city ran, and what it took from the land
//   ring 2       how the fog came, and how everyone faded away
//   ring 3       his plan for the Great Bloom, and what he never finished
//   bloom        his last message, found when the Great Bloom happens (not on a post)
// Hopeful, never a lecture: the pages remember, the world shows.

export type JournalStage = 'arrival' | 'ring1' | 'ring2' | 'ring3' | 'bloom';

export const JOURNAL_STAGES: JournalStage[] = ['arrival', 'ring1', 'ring2', 'ring3', 'bloom'];

export interface JournalPage {
  id: string;
  stage: JournalStage;
  title: string;
  text: string;
  /**
   * #982: a picture on the page (his pencil drawing), shown above the words in the journal and in the scene that reads
   * it: the name of an image in assets/raw/story/pages (`<name>.png`, painted with klad)
   */
  picture?: string;
}

/** The page bloombot is given when the Great Bloom happens (E23.9.3). */
export const LAST_PAGE = 'p-bloom';

/**
 * #975: his first note, written to be read on waking. Its post stands at the foot of the jetty (data/oldcity
 * LANDING.page), and bloombot is handed the page as it steps off the jetty onto the sand, so it is always read on the
 * beach before the walk up to the park. The id keeps its old name (it used to stand in the park) so saves keep it.
 */
export const FIRST_PAGE = 'p-park-1';

/** Every page, in book order. The posts that hold them are placed in data/oldcity (the jetty, the park and each region). */
export const JOURNAL: JournalPage[] = [
  // ── Arrival: the jetty, then the park ──
  {
    id: FIRST_PAGE,
    stage: 'arrival',
    title: 'Start with the park',
    // #982: the approved script's words, word for word (docs/story/script.md, scene 3 and V07); the scene `first-page`
    // shows this page and tests/story-main.test.ts keeps the two the same
    text:
      "Good morning, little one. If you're reading this, you've woken up and the boat has brought you to the island's jetty. Good.\n\n" +
      "Climb the stone steps at the top of the beach and you'll come to the old park. In the middle of the park there's a fountain. Its pipes are broken, and it needs mending before anything here can grow. Start by digging through the piles of rubble you find (there's one right in front of you) and keep what you dig up. Then walk up to the fountain and press {interact} beside it, and it will show you a list of everything it needs, and how many of each.\n\n" +
      "The fountain also needs the dead ground around it brought back to life, one patch at a time. You'll learn how to do that once you're up there.",
  },
  {
    id: 'p-park-2',
    stage: 'arrival',
    title: 'A drawing of you',
    // #982: the words he wrote under his drawing (script scene 5, V08); the drawing itself is the page's picture
    text: "Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener.",
    picture: 'drawing-of-you',
  },

  // ── Ring 1: how the old city ran, and what it took ──
  {
    id: 'p-mastRow-1',
    stage: 'ring1',
    title: 'The mast',
    // V09: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "The Signal Mast, the tall mast at the top of this street, told every machine in the city what to do, all day and half the night. Pump more, dig deeper. I keep wondering what the mast would say if it ever stopped and listened.",
  },
  {
    id: 'p-mastRow-2',
    stage: 'ring1',
    title: 'About Pylon',
    // V10: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Pylon, the Keeper who looks after this street, passed the Signal Mast's orders down to the city for years and never once asked where they came from. Pylon's a good robot, just loud. Be patient with them.",
  },
  {
    id: 'p-oldMarket-1',
    stage: 'ring1',
    title: 'The price board',
    // V11: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Water was sold by the jar here, and shade by the hour. Everything in this market had a price on it, and when something ran out we just fetched more from further off. I'd like to try growing our own for once, right here in the market.",
  },
  {
    id: 'p-oldMarket-2',
    stage: 'ring1',
    title: 'Tally\'s ledger',
    // V12: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Tally, the Keeper who looks after this market, wrote down everything it ever sold, in a big account book. Today I ruled a new column in Tally's account book, for the things we give away. Tally pretended not to notice.",
  },
  {
    id: 'p-saltwind-1',
    stage: 'ring1',
    title: 'The tide table',
    // V13: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "The Sea Lock, the big gates at the end of the boardwalk, kept the sea out of the canals. We pumped the fresh water inland faster than the rain could bring it back, and every year the beach got a bit wider, and quieter.",
  },
  {
    id: 'p-saltwind-2',
    stage: 'ring1',
    title: 'Under the jetty',
    // V14: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Found a crab under the jetty today. First one in years! I left the crab be, and off it went sideways, looking very busy.",
  },
  {
    id: 'p-elderGrove-1',
    stage: 'ring1',
    title: 'The Elder Tree',
    // V15: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Moss, the Keeper who looks after this wood, cut the grove back a little every year, to make room for the city. The Elder Tree, up on its hill in the middle, is the last tree here with any life in it, somehow. Trees are patient. I'm trying to learn that off them, with mixed results.",
  },
  {
    id: 'p-elderGrove-2',
    stage: 'ring1',
    title: 'Moss\'s list',
    // V16: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Moss, the Keeper here, pinned a note to the Elder Tree, in big square letters. Water the stumps. Talk to the tree. Wait. Don't cut anything. I've added 'eat breakfast' at the bottom, because Moss forgets.",
  },

  // ── Ring 2: how the fog came, and how everyone faded away ──
  {
    id: 'p-cistern-1',
    stage: 'ring2',
    title: 'The dry basin',
    text: "This basin held the last of the city's water. The week it ran dry, fog came up off the empty basin and sat there, and hasn't lifted since. The ground's worn out, I think. Can you blame it?",
  },
  {
    id: 'p-cistern-2',
    stage: 'ring2',
    title: 'Sluice\'s map',
    // V18: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Sluice, the Keeper who looks after this basin, drew me a map of every pipe under the city, which took most of a week. They all run the same way, up out of the ground and into the city's machines. Tomorrow we'll draw one pipe that runs the other way, back into the ground.",
  },
  {
    id: 'p-clockPlaza-1',
    stage: 'ring2',
    title: 'Twenty past four',
    // V19: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "The clock stopped at twenty past four, the day the fog got to the plaza. People started leaving after that, a few at a time, for anywhere that still had water. Fewer came back each year. Then nobody did.",
  },
  {
    id: 'p-clockPlaza-2',
    stage: 'ring2',
    title: 'Tock keeps time',
    // V20: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Tock, the Keeper who looks after this plaza and its clock, still winds the clock every Sunday, though the hands haven't moved in years. I asked why. 'Somebody has to,' Tock said, and wouldn't say any more.",
  },
  {
    id: 'p-terraces-1',
    stage: 'ring2',
    title: 'The roof gardens',
    // V21: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "The roof gardens were the last green things in the city. After everyone had gone, Gable, the Keeper who looks after these rooftops, and I kept watering them as long as the water tanks up here held out. Then a bit longer, with a bucket.",
  },
  {
    id: 'p-terraces-2',
    stage: 'ring2',
    title: 'From the roofs',
    // V22: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "From up here you can see how far the fog goes, right out past the coast and on. Looks to me like the whole world's having a long sleep. We'll just have to be gentle when we wake it.",
  },

  // ── Ring 3: his plan for the Great Bloom, and what he never finished ──
  {
    id: 'p-glasshouse-1',
    stage: 'ring3',
    title: 'The Heart Seed',
    // V23: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Fern, the Keeper of these glasshouses, and I have saved a seed from every plant this island ever grew, and we keep them warm under the glass, in one little tin. Fern calls the lot the Heart Seed. Once every landmark on the island is awake, the Heart Seed goes into the fountain in the park, and the island should remember how to bloom.",
  },
  {
    id: 'p-glasshouse-2',
    stage: 'ring3',
    title: 'The bridge, half done',
    // V24: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "The little bridge over the glasshouse stream is for the hedgehogs. Finish it before winter.\n\nNext winter, then.",
    // #984: his pencil drawing of it, planked halfway over the stream, a hedgehog waiting (assets/tools/story/bridge-half-done.py)
    picture: 'bridge-half-done',
  },
  {
    id: 'p-observatory-1',
    stage: 'ring3',
    title: 'The Star Lens',
    // V25: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Vega, the Keeper of this hill, helped me grind the Star Lens. Two winters, and most of my patience. The lens takes the morning sun and puts all that light on one bright point, and with the Heart Seed (the tin of seeds Fern keeps in the Glasshouse Gardens) tipped into the fountain, that should wake the whole island at once. I've worked out everything except when.",
  },
  {
    id: 'p-observatory-2',
    stage: 'ring3',
    title: 'No lights tonight',
    // V26: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "No lights on the mainland again tonight. The fog's lying over the whole coast like snow. One island at a time, then. That's how this will have to go.",
  },
  {
    id: 'p-spireHeights-1',
    stage: 'ring3',
    title: 'Things I did not finish',
    // V27: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "Things I didn't finish. The little bridge to the glasshouses. The lifts on the Spire. Nesting boxes for the swallows. The old causeway, the road across the bay to the mainland, sunk under the water. A proper goodbye to the Keepers. I'm leaving the lot to you, little one. No hurry.",
  },
  {
    id: 'p-spireHeights-2',
    stage: 'ring3',
    title: 'The causeway',
    // V28: the recorded words (assets/raw/audio/voice/maker-take1/lines.txt); tests/maker-voice.test.ts keeps them the same
    text: "From the top of the Spire you can just make out the old causeway, the stone road that used to run across the bay, lying under the water now. When the Heart Seed and the Star Lens wake the island, the causeway should come up again. The road runs straight to my workshop door on the mainland, and on past the workshop to places I never got round to seeing.",
  },

  // ── The Great Bloom: his last message ──
  {
    id: LAST_PAGE,
    stage: 'bloom',
    title: 'His last page',
    text: "If this has found you, the island's blooming. The bees are back, and the frogs in the ponds, and the swallows up on the Spire. I built you to help the place grow back gently, at its own pace, and you did. Did the sparrow ever come back to drink at the fountain? I hope so. There's more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends.",
  },
];

/** The pages by id (title and text), in book order. */
export const PAGES: Record<string, { title: string; text: string; picture?: string }> = Object.fromEntries(JOURNAL.map((p) => [p.id, { title: p.title, text: p.text, ...(p.picture ? { picture: p.picture } : {}) }]));

/** A page's stage. */
export function pageStage(id: string): JournalStage | undefined {
  return JOURNAL.find((p) => p.id === id)?.stage;
}
