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
  // the Clock Tower waking: from Bloombot at its foot, the hands as it wakes, part way round, and on the time now
  atWake: async (t) => {
    for (const [ms, name] of [[300, 'tower-waking'], [1100, 'tower-hands-moving'], [2400, 'tower-awake']]) {
      await t.settle(ms);
      await t.shot(`landmark-${name}`);
    }
  },
  // after the plaza scene the flower finishes opening by itself (it never pops open as the scene ends): open, on the
  // plaza, with Bloombot beside it
  afterPatch: async (t) => {
    const at = await t.run(() => +window.solarbloom.storyWorld.flower.level.toFixed(2));
    await t.page.waitForFunction(() => window.solarbloom.storyWorld.flower.level >= 1, null, { timeout: 30_000 }).catch(() => {});
    const f = await t.run(() => ({ open: window.solarbloom.storyWorld.flower.level, shown: window.solarbloom.storyWorld.flower.shown }));
    t.log(`patch: the flower ${at} open as the scene ended, then ${JSON.stringify(f)}`);
    t.expect(at < 1, `the flower should still be opening as the scene ends, not popped open (${at})`);
    t.expect(f.shown && f.open >= 1, `and then open, there on the plaza (${JSON.stringify(f)})`);
    await t.shot('patch-flower-open');
  },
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
