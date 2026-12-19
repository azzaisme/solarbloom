// #981, The Terraces: Gable's four scenes (the script's 33–36). The meeting reply picked is "Step back from the edge",
// whose later line belongs to the landmark scene, as the Rooftop Core wakes. Two birds land on Bloombot as Gable
// says "Birds!", and the Rooftop Core (the white arch) is in the shot as Gable tells Bloombot how to wake it.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-terraces',
  keeper: 'gable',
  name: 'Gable',
  place: 'The Terraces',
  region: 'terraces',
  gates: ['g-terraces'],
  tier: 3,
  patchName: 'the roof garden',
  landmarkName: 'the Rooftop Core',
  pick: 1,
  replyStep: 'edge',
  replyId: 'back',
  answer: "Good. Careful. Careful's good, I like careful.",
  later: "You stepped back from the edge when we met. The birds have the edges now. They don't mind a drop at all.",
  laterIn: 'landmark',
  likes: 'sunstone',
  keepsake: 'ks-roofs',
  propSquare: true,
  meet: true,
  // the birds really land on Bloombot as Gable sees them (owner's pick A2), one on its shoulder and one on its arm
  animals: { patch: [{ at: /^Birds! Look at them!/, kind: 'songbird', n: 2 }] },
  things: {
    patch: [{ at: /^Now, the Rooftop Core/, spot: 'landmark', name: 'core-line' }],
    landmark: [{ at: /^Beans on this side/, spot: 'landmark', name: 'core' }],
  },
  shot: 'patch',
  firstLine: {
    meet: 'Mind the edge!',
    patch: 'Birds! Look at them!',
    landmark: 'Beans on this side',
    friends: "Oh, you didn't have to!",
  },
});
