// #981, Mast Row: Pylon's four scenes (the script's 7–10). The meeting reply picked is "Listen to the street", whose
// later line belongs to the tram stop scene. Review shots of the tram stop scene.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-mast-row',
  keeper: 'pylon',
  name: 'Pylon',
  place: 'Mast Row',
  region: 'mastRow',
  gates: ['g-mastRow'],
  patchName: 'the tram stop',
  landmarkName: 'the Signal Mast',
  pick: 2,
  replyStep: 'why',
  replyId: 'listen',
  answer: "...It's quiet, isn't it? This street used to be so noisy. It never used to be this quiet.",
  later: 'Remember how quiet the street was when you woke me? Listen now. No, really listen... bees!',
  laterIn: 'patch',
  likes: 'copper',
  keepsake: 'ks-mast',
  shot: 'patch',
  // #981: the swallows Pylon names land before he says it, and the bees callback brings a bumblebee
  animals: { patch: [{ at: /swallows/i, kind: 'songbird', n: 2 }, { at: /bees!/, kind: 'bumblebee', n: 1 }] },
  firstLine: {
    meet: 'Signal! Signal! Five {gift}, for me?',
    patch: "Look, the tram stop's all green again!",
    landmark: "The mast's humming!",
    friends: 'Is that present for me? For me!',
  },
});
