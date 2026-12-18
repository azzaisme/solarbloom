// #981, The Terraces: Gable's four scenes (the script's 33–36). The meeting reply picked is "Step back from the edge",
// whose later line belongs to the landmark scene, as the Rooftop Core wakes. Review shots of the roof garden scene.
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
  things: {
    landmark: [{ at: /^Beans on this side/, spot: 'landmark', name: 'core' }],
  },
  shot: 'patch',
  firstLine: {
    meet: 'Mind the edge!',
    patch: 'Swallows! Under the eaves!',
    landmark: 'Beans on this side',
    friends: "Oh, you didn't have to!",
  },
});
