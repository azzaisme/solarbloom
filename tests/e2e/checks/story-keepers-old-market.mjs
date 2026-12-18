// #981, Old Market: Tally's four scenes (the script's 11–14). The meeting reply picked is "No charge", whose later
// line belongs to the Market Hall scene. Review shots of the Market Hall scene.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-old-market',
  keeper: 'tally',
  name: 'Tally',
  place: 'the Old Market',
  region: 'oldMarket',
  gates: ['g-oldMarket'],
  patchName: 'the market square',
  landmarkName: 'the Market Hall',
  pick: 0,
  replyStep: 'price',
  replyId: 'free',
  answer: "You'll do it for nothing? That's not... no. That's not how a market works. I'm writing it in my book anyway.",
  later: "That first job you did for me, mending the stalls, you wouldn't let me pay for. I wrote it in my new column. It was the very first entry.",
  laterIn: 'landmark',
  likes: 'glass',
  keepsake: 'ks-market',
  propSquare: true,
  shot: 'landmark',
  // #981: Tally counts the butterflies that have landed: two, then three
  animals: { patch: [{ at: /two butterflies/, kind: 'butterfly', n: 2 }, { at: /^Three!/, kind: 'butterfly', n: 3 }] },
  firstLine: {
    meet: 'Five {gift}, handed over just like that?',
    patch: 'One butterfly. Two.',
    landmark: "Look at my account book. I've started a new column",
    friends: 'A present? What do I owe you for it?',
  },
});
