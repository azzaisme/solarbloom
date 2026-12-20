// #981, Saltwind Beach: Tide's four scenes (the script's 15–18). Tide is woken with {interact}, as a player does, and
// Tide's first sketch (photo mode) opens only after the meeting. The meeting reply picked is "Point at the sea", whose
// later line belongs to the Sea Lock scene. Review shots of the meeting. #985: as the gates open the sea comes in
// through them, so the water Tide names is there beside the gates when the line plays.
import { keeperRegion } from '../lib/keeperScenes.mjs';

export default keeperRegion({
  topic: 'story-keepers-saltwind',
  keeper: 'tide',
  name: 'Tide',
  place: 'Saltwind Beach',
  region: 'saltwind',
  gates: ['g-saltwind'],
  patchName: 'the boardwalk',
  landmarkName: 'the Sea Lock',
  pick: 1,
  replyStep: 'sea',
  replyId: 'point',
  answer: "The sea's still there. ...Waiting to come back in.",
  later: "You pointed at the sea the day you woke me. Look. The gates are open to it now.",
  laterIn: 'landmark',
  likes: 'timber',
  keepsake: 'ks-beach',
  propSquare: true,
  // #985: "The water can do what it likes now": the sea is in through the open gates, beside them, in the shot
  things: { landmark: [{ at: /water can do what it likes/, spot: 'lockWater', name: 'sea-in', wet: true, wait: 1500 }] },
  shot: 'meet',
  photoAfterMeet: true,
  firstLine: {
    meet: '...Five {gift}. Thank you.',
    patch: 'A crab walked over my foot this morning.',
    landmark: 'The lock gates are open.',
    friends: '...Sit with me a while.',
  },
});
