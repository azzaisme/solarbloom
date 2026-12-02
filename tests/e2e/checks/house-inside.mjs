// #936 (epic #843): the house's inside textures. Each house has its floor (planks in the Shed, floorboards in the
// Cottage and the House, oak in the Home); every square shows the look data/houseInside floorLookAt picks for it, the
// same after a reload, and no two side-by-side squares look the same; the floor, plaster, grime and the Home's brick
// and hearth all load with their normal maps. Review shots: the Shed, the Cottage and the Home by day and by night.
import { waitForGame } from '../lib/start-game.mjs';
import { atLevel, HOUSE_NAMES, levelOf, reviewShot, stock, timeOfDay, walk } from '../lib/house.mjs';

const FLOOR = { 1: 'planks', 2: 'boards', 3: 'boards', 4: 'oak' };
const NAME = (l) => `the ${HOUSE_NAMES[l][0].toUpperCase()}${HOUSE_NAMES[l].slice(1)}`;

/** The floor as the game drew it, and whether each texture's maps have loaded (HouseInterior.insideNow). */
const insideNow = (t) => t.run(() => window.solarbloom.houseInside.insideNow());
const missingOf = (s) => Object.entries(s.loaded).filter(([, v]) => !v.colour || (v.wantsNormal && !v.normal)).map(([k]) => k);

/** The house at `level`, in the morning, once every texture the room wears has loaded (up to 30 s). */
async function room(t, level) {
  await atLevel(t, level);
  await timeOfDay(t.page, 0.42);
  await t.page
    .waitForFunction(() => {
      const s = window.solarbloom.houseInside.insideNow();
      return Object.values(s.loaded).every((v) => v.colour && (!v.wantsNormal || v.normal));
    }, null, { timeout: 30_000, polling: 250 })
    .catch(() => {});
  return insideNow(t);
}

/** The checks for one level's floor. */
const floorChecks = (level) => ({
  [`${NAME(level)} has its ${FLOOR[level]} floor`]: async (t) => {
    const s = await room(t, level);
    t.expect(s.floor === FLOOR[level], `the floor is ${s.floor} (${s.name})`);
  },
  [`every square of ${NAME(level)}'s floor is drawn with the look floorLookAt picks for it`]: async (t) => {
    const s = await room(t, level);
    t.expect(s.squares === s.room * s.room, `${s.squares} of ${s.room * s.room} squares drawn`);
    t.expect(s.wrong.length === 0, `not the picked look: ${s.wrong.slice(0, 4).join(' ')}`);
  },
  [`no two side-by-side squares of ${NAME(level)}'s floor look the same`]: async (t) => {
    const s = await room(t, level);
    t.expect(s.sameAsNeighbour === 0, `${s.sameAsNeighbour} pairs`);
  },
  [`all five looks are on ${NAME(level)}'s floor`]: async (t) => {
    const s = await room(t, level);
    t.expect(s.looksUsed === 5, `${s.looksUsed} looks`);
  },
  [`every texture ${NAME(level)} wears has loaded, with its normal map where it has relief`]: async (t) => {
    const s = await room(t, level);
    const missing = missingOf(s);
    t.expect(missing.length === 0, `missing: ${missing.join(', ')} (of ${Object.keys(s.loaded).join(', ')})`);
  },
});

/** Shots of a level by day and by night, Bloombot in the middle of the room, the follow camera as it is. */
const shots = (level) => async (t) => {
  await room(t, level);
  const mid = await t.run(() => {
    const h = window.solarbloom.sim.house;
    const reach = h.reach();
    const r = h.room();
    const c = Math.floor(r / 2);
    for (let d = 0; d < r; d++) for (const [dx, dz] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]]) if (reach.has(`${c + dx},${c + dz}`)) return [c + dx, c + dz];
    return [c, c];
  });
  t.expect(await walk(t.page, mid[0], mid[1], mid[0], mid[1] - 1), `Bloombot did not reach the middle (${mid})`);
  await t.settle(800);
  await reviewShot(t, `${level}-${HOUSE_NAMES[level]}-day`);
  await t.run(() => window.solarbloom.setGraphics('medium'));
  await timeOfDay(t.page, 0.83);
  await t.settle(1500);
  await reviewShot(t, `${level}-${HOUSE_NAMES[level]}-night`);
  await t.run(() => window.solarbloom.setGraphics('low'));
  await timeOfDay(t.page, 0.42);
};

export default {
  topic: 'house-inside',
  about: "The house's inside textures: each level's floor, a picked look per square, and every texture loaded with relief.",
  areas: ['house'],
  // low graphics through the setting, so the night shots can turn glow on as a player would
  settings: { gfx: 'low', hints: false, noVistas: true },
  setup: async (t) => {
    t.state.query = '';
    t.state.prep = (t) => stock(t.page);
    await stock(t.page);
  },
  checks: {
    ...floorChecks(1),
    'the Shed by day and by night, from the middle of the room (shots)': shots(1),
    ...floorChecks(2),
    'the Cottage by day and by night, from the middle of the room (shots)': shots(2),
    ...floorChecks(3),
    ...floorChecks(4),
    "the Home's brick and hearth stone are painted, with relief": async (t) => {
      const s = await room(t, 4);
      t.expect(['brick', 'hearth'].every((k) => s.loaded[k]?.colour && s.loaded[k]?.normal), `brick ${JSON.stringify(s.loaded.brick)}, hearth ${JSON.stringify(s.loaded.hearth)}`);
    },
    'the Home by day and by night, from the middle of the room (shots)': shots(4),
    'after a reload every square shows the same look': async (t) => {
      if ((await levelOf(t.page)) < 1) await room(t, 1);
      const was = await insideNow(t);
      await t.run(() => window.solarbloom.saveNow());
      await t.page.goto(`${t.base}/?slot=1&gfx=low`);
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause?.clear?.('blur'));
      await t.page.waitForFunction(() => window.solarbloom.houseInside.insideNow().squares > 0, null, { timeout: 30_000, polling: 250 }).catch(() => {});
      const now = await insideNow(t);
      t.expect(now.squares > 0 && JSON.stringify(now.looks) === JSON.stringify(was.looks), `${now.squares} squares; the looks ${JSON.stringify(now.looks) === JSON.stringify(was.looks) ? 'match' : 'differ'}`);
    },
  },
};
