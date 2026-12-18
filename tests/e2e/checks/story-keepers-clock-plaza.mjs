// #981, Clock Plaza: Tock's four scenes (the script's 29–32). The meeting reply picked is "Say sorry for being late",
// whose later line belongs to the landmark scene, as the Clock Tower's hands move off twenty past four. Review shots of
// the plaza scene.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-clock-plaza',
  keeper: 'tock',
  name: 'Tock',
  place: 'Clock Plaza',
  region: 'clockPlaza',
  gates: ['g-clockPlaza'],
  tier: 2,
  patchName: 'the plaza',
  landmarkName: 'the Clock Tower',
  pick: 0,
  replyStep: 'late',
  replyId: 'sorry',
  answer: "Accepted. Don't do it again.",
  later: "You said sorry for being late. You weren't late. The clock was wrong, for years.",
  laterIn: 'landmark',
  likes: 'gears',
  keepsake: 'ks-clock',
  propSquare: true,
  shot: 'patch',
  firstLine: {
    meet: "You're late!",
    patch: 'That flower took all morning to open.',
    landmark: "I've set the clock by the sun.",
    friends: "You're early. Good.",
  },
});
