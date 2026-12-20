// #981, Elder Grove: Moss's four scenes (the script's 19–22). The meeting reply picked is "Yawn with Moss", whose
// later line belongs to the ring of stumps scene. Review shots of the Elder Tree scene.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-elder-grove',
  keeper: 'moss',
  name: 'Moss',
  place: 'Elder Grove',
  region: 'elderGrove',
  gates: ['g-elderGrove'],
  patchName: 'the ring of stumps',
  landmarkName: 'the Elder Tree',
  pick: 0,
  replyStep: 'morning',
  replyId: 'yawn',
  answer: "Ha. You're sleepy too? We'll get on.",
  later: "You yawned at me, the day you woke me. I've been yawning at the old tree stumps ever since. It seems to work.",
  laterIn: 'patch',
  likes: 'seeds',
  keepsake: 'ks-grove',
  propSquare: true,
  shot: 'landmark',
  // #981: the little pond the shears went in is in the shot as Moss says it (the conductor's story-world-matches builds it)
  things: { landmark: [{ at: /little pond over there/, spot: 'pond', pending: 'story-world-matches (the pond near the Elder Tree)' }] },
  firstLine: {
    meet: 'Five {gift}... mm, breakfast.',
    patch: 'The old stumps are sprouting!',
    landmark: "I've thrown my old cutting shears in the little pond",
    friends: "You shouldn't have.",
  },
});
