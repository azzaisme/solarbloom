// #981, Saltwind Beach: Tide's four scenes (the script's 15–18). Tide is woken with {interact}, as a player does, and
// Tide's first sketch (photo mode) opens only after the meeting. The meeting reply picked is "Point at the sea", whose
// later line belongs to the Sea Lock scene. Review shots of the meeting.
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
  later: "You pointed at the sea the day you woke me. Look at it now. The water's coming back in.",
  laterIn: 'landmark',
  likes: 'timber',
  keepsake: 'ks-beach',
  propSquare: true,
  shot: 'meet',
  photoAfterMeet: true,
  firstLine: {
    meet: '...Five {gift}. Thank you.',
    patch: 'A crab walked over my foot this morning.',
    landmark: 'The lock gates are open.',
    friends: '...Sit with me a while.',
  },
});
