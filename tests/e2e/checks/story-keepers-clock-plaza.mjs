// #981, Clock Plaza: Tock's four scenes (the script's 29–32). The meeting reply picked is "Say sorry for being late",
// whose later line belongs to the landmark scene, as the Clock Tower's hands move off twenty past four. Review shots of
// the plaza scene. The plaza scene meets at the flower in the middle of the plaza (owner's pick A1): Tock hurries there,
// Bloombot walks over, and the flower opens through the scene (a bud at the first line, part open a few seconds on); it
// is there, open, when Tock shows it off as friends. The Clock Tower is in the shot as Tock says they set it by the sun.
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
  meet: true,
  things: {
    patch: [
      { at: /took all morning to open/, spot: 'flower', name: 'flower-bud', open: [0, 0.35] },
      { at: /took all morning to open/, spot: 'flower', name: 'flower-opening', open: [0.15, 0.95], wait: 6000 },
      { at: /^Next, the Clock Tower/, spot: 'flower', name: 'flower-later', open: [0.3, 1] },
    ],
    landmark: [{ at: /set the clock by the sun/, spot: 'landmark', name: 'tower' }],
    friends: [{ at: /the flower in the middle of the plaza/, spot: 'flower', name: 'flower-open', open: [1, 1] }],
  },
  shot: 'patch',
  firstLine: {
    meet: "You're late!",
    patch: 'That flower took all morning to open.',
    landmark: "I've set the clock by the sun.",
    friends: "You're early. Good.",
  },
});
