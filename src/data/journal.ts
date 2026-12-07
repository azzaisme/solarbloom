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
    // the wording agreed with the story script (docs/story/script.md, "The first page, at the jetty", #973)
    text: 'Good morning, little one. If you are reading this, you woke up, and the boat found the jetty. The park is at the top of the beach, up the stone steps. Start there. The ground still remembers how to grow, and the old fountain in the middle will show you what it needs. Its pipes are broken, so bring anything you can dig out of the rubble. Wake one patch and the next will follow.',
  },
  {
    id: 'p-park-2',
    stage: 'arrival',
    title: 'A drawing of you',
    text: 'A pencil drawing of a small round robot holding a watering can, with a sparrow sitting on its head. Underneath, in his hand: "Bloombot. The last one. This one listens."',
  },

  // ── Ring 1: how the old city ran, and what it took ──
  {
    id: 'p-mastRow-1',
    stage: 'ring1',
    title: 'The mast',
    text: 'The mast told every machine in the city what to do, day and night. Pump more. Dig deeper. Burn what is left over. I keep wondering what the mast would say if it listened instead.',
  },
  {
    id: 'p-mastRow-2',
    stage: 'ring1',
    title: 'About Pylon',
    text: 'Pylon passed the mast\'s orders down the line and never once asked where they came from. Pylon is a good robot, and only ever did what the mast said. Be patient.',
  },
  {
    id: 'p-oldMarket-1',
    stage: 'ring1',
    title: 'The price board',
    text: 'Water by the jar, soil by the sack, shade by the hour. Everything here had a price, and when something ran out we fetched more from further away. I would like to try growing it here instead.',
  },
  {
    id: 'p-oldMarket-2',
    stage: 'ring1',
    title: 'Tally\'s ledger',
    text: 'Tally counted everything the market ever sold. Today I drew a new column in Tally’s ledger, for what we give back. Empty for now, but not for long.',
  },
  {
    id: 'p-saltwind-1',
    stage: 'ring1',
    title: 'The tide table',
    text: 'The Sea Lock kept the canals full. We pumped the fresh water inland faster than the rain could bring it back, and every year the beach grew a little wider and a little quieter.',
  },
  {
    id: 'p-saltwind-2',
    stage: 'ring1',
    title: 'Under the jetty',
    text: 'I found a crab under the jetty today, the first in years. I left the crab alone. I think that was most of what it wanted.',
  },
  {
    id: 'p-elderGrove-1',
    stage: 'ring1',
    title: 'The Elder Tree',
    text: 'The grove was cut back a little every year to make room. The Elder Tree is all that is left, and the old tree is still alive. Trees are patient. I am trying to learn that from them.',
  },
  {
    id: 'p-elderGrove-2',
    stage: 'ring1',
    title: 'Moss\'s list',
    text: 'Moss wrote this in big square letters and pinned the note to the tree: "Water the stumps. Talk to the tree. Wait." I could not have put it better.',
  },

  // ── Ring 2: how the fog came, and how everyone faded away ──
  {
    id: 'p-cistern-1',
    stage: 'ring2',
    title: 'The dry basin',
    text: 'The cistern held the last water the city had. The week the basin ran dry, fog rose out of the empty bowl, thick and quiet, and never lifted. I do not think the fog was angry. I think the land was tired.',
  },
  {
    id: 'p-cistern-2',
    stage: 'ring2',
    title: 'Sluice\'s map',
    text: 'Sluice drew me every pipe under the city. They all run the same way, out of the ground and into the machines. Tomorrow we are going to draw one that runs the other way.',
  },
  {
    id: 'p-clockPlaza-1',
    stage: 'ring2',
    title: 'Twenty past four',
    text: 'The clock stopped at twenty past four, the day the fog reached the plaza. After that, people left a few at a time, for somewhere that still had water. Fewer came back each year, and then no one did.',
  },
  {
    id: 'p-clockPlaza-2',
    stage: 'ring2',
    title: 'Tock keeps time',
    text: 'Tock still winds the clock every Sunday, though the hands have not moved in years. I asked Tock why. Someone ought to keep the time, Tock said, until the time is worth keeping again.',
  },
  {
    id: 'p-terraces-1',
    stage: 'ring2',
    title: 'The roof gardens',
    text: 'Beans on the south roofs, herbs on the north. The roof gardens were the last green things in the city. When everyone had gone, Gable and I watered them for as long as the tanks held out.',
  },
  {
    id: 'p-terraces-2',
    stage: 'ring2',
    title: 'From the roofs',
    text: 'From up here I can see how far the fog goes. Not an ending, I think: the world is only closing its eyes for a while, and will open them again if we are gentle.',
  },

  // ── Ring 3: his plan for the Great Bloom, and what he never finished ──
  {
    id: 'p-glasshouse-1',
    stage: 'ring3',
    title: 'The Heart Seed',
    text: 'Fern and I saved one seed of every plant the island ever grew and kept them warm under the glass. The Heart Seed. When the fountain is ready, it goes into the water, and the whole island remembers how to bloom.',
  },
  {
    id: 'p-glasshouse-2',
    stage: 'ring3',
    title: 'The bridge, half done',
    text: 'A drawing of the glasshouse bridge with its middle missing. The timber is stacked by the bank. In the margin: "For the hedgehogs. Finish before winter." Underneath, later, in a shakier hand: "Next winter, then."',
  },
  {
    id: 'p-observatory-1',
    stage: 'ring3',
    title: 'The Star Lens',
    text: 'Vega helped me grind the Star Lens, which gathers the morning sun into one bright point. With the Heart Seed and the Lens together, the fountain could wake the whole island at once. I have worked out everything but the time.',
  },
  {
    id: 'p-observatory-2',
    stage: 'ring3',
    title: 'No lights tonight',
    text: 'No lights on the mainland again tonight. The fog lies over the whole coast like snow. One island first, and then the next: that is how this will have to go.',
  },
  {
    id: 'p-spireHeights-1',
    stage: 'ring3',
    title: 'Things I did not finish',
    text: 'The glasshouse bridge. The lifts on the Spire. The nesting boxes for the swallows. The old causeway. Saying a proper goodbye to the Keepers. I am leaving them to you, little one. Take your time. There is no hurry any more.',
  },
  {
    id: 'p-spireHeights-2',
    stage: 'ring3',
    title: 'The causeway',
    text: 'From the top of the Spire you can just see the old causeway, sunk under the bay. When the island blooms, the causeway will rise. Where the road leads after that, I never got to see. You will.',
  },

  // ── The Great Bloom: his last message ──
  {
    id: LAST_PAGE,
    stage: 'bloom',
    title: 'His last page',
    text: 'If this page has found you, the island is blooming. The bees are back, and the frogs in the fountain, and the swallows on the Spire. I built you to help the world grow back gently, with the land and never against it. You did. None of this was ever for us; every bit was for them. There is more fog out there, and more ground that remembers how to grow. Go and see, little one. Take your friends.',
  },
];

/** The pages by id (title and text), in book order. */
export const PAGES: Record<string, { title: string; text: string }> = Object.fromEntries(JOURNAL.map((p) => [p.id, { title: p.title, text: p.text }]));

/** A page's stage. */
export function pageStage(id: string): JournalStage | undefined {
  return JOURNAL.find((p) => p.id === id)?.stage;
}
