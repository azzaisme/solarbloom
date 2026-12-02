// #861 (epic #845): the house's own dressing at every level, with no player decorations: the house grows with the real
// delivery and Bloombot goes in by the front door. Each level is photographed from the door by day and at night, and
// each extra room from inside it.
import { atLevel, HOUSE_NAMES, HOUSE_SETTINGS, reviewShot, stock, timeOfDay, walk, where } from '../lib/house.mjs';

const prep = async (t) => {
  await stock(t.page);
  await timeOfDay(t.page, 0.4);
};

/** The level's own dressing, with nothing of the player's: no decorations of theirs inside; shots by day and night. */
const ownDressing = (level) => async (t) => {
  await atLevel(t, level);
  await timeOfDay(t.page, 0.4);
  const mine = await t.run(() => window.solarbloom.cozy.insideCount());
  t.expect(mine === 0, `${mine} decorations of the player's inside`);
  await t.settle(800);
  await reviewShot(t, `inside-${level}-${HOUSE_NAMES[level]}`);
  await timeOfDay(t.page, 0.83);
  await t.settle(800);
  await reviewShot(t, `inside-${level}-${HOUSE_NAMES[level]}-night`);
  await timeOfDay(t.page, 0.4);
};

const noBeams = (level) => async (t) => {
  await atLevel(t, level);
  const beams = await t.run(() => window.solarbloom.app.root.find((e) => e.name === 'house-beam').length);
  t.expect(beams === 0, `${beams} ceiling beams`);
};

/** Walks into an extra room of the level: in it, in view (its near wall sunk); a shot from inside it. */
const inRoom = (level, id) => async (t) => {
  await atLevel(t, level);
  const r = await t.run((id) => window.solarbloom.sim.house.rooms().find((r) => r.id === id), id);
  if (!r) t.fail(`the ${HOUSE_NAMES[level]} has no ${id}`);
  const x = r.x + Math.floor(r.w / 2);
  const there = await walk(t.page, x, r.z + 1, x, r.z);
  const w = await where(t.page);
  t.expect(there && w.room === id && w.blocking === 0, `in the ${w.room}, ${w.blocking} walls in the way`);
  await reviewShot(t, `inside-${level}-${HOUSE_NAMES[level]}-${id}`);
};

export default {
  topic: 'house-dressing',
  about: "Every level of the house is dressed by the house alone, with no player decorations, and each room is in view.",
  areas: ['house'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = prep;
    await prep(t);
  },
  checks: {
    'the Shed has only its own dressing, none of the player\'s': ownDressing(1),
    'the Shed has no ceiling beams': noBeams(1),
    'the Cottage has only its own dressing, none of the player\'s': ownDressing(2),
    'the Cottage has no ceiling beams': noBeams(2),
    'the House has only its own dressing, none of the player\'s': ownDressing(3),
    'the House has no ceiling beams over its rooms': noBeams(3),
    "the House's kitchen is in view from inside it": inRoom(3, 'kitchen'),
    'the Home has only its own dressing, none of the player\'s': ownDressing(4),
    'the Home has no ceiling beams over its rooms': noBeams(4),
    "the Home's kitchen is in view from inside it": inRoom(4, 'kitchen'),
    "the Home's bedroom is in view from inside it": inRoom(4, 'bedroom'),
  },
};
