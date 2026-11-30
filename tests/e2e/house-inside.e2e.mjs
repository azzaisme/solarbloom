// #936 (epic #843): the house's inside textures, in the real game.
//  - each house has its floor: planks in the Shed, floorboards in the Cottage and the House, oak in the Home;
//  - every square shows the look data/houseInside floorLookAt picks for it, the same after a reload, and no two
//    side-by-side squares show the same look;
//  - the floor's looks, their normal map, the plaster (with its normal map), the grime and the Home's brick and hearth
//    all load onto their materials;
//  - review shots: the Shed, the Cottage and the Home inside, by day and by night, from the follow camera.
// Shots go to SHOTS_DIR (default docs/review/936). Run after `vite build`.
// BEFORE=1 only takes the shots (for a build from before the change, which has none of this to check).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame, waitForGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/936';
const BEFORE = !!process.env.BEFORE;
const tag = BEFORE ? 'before' : 'after';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4266);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};
const NAME = { 1: 'shed', 2: 'cottage', 3: 'house', 4: 'home' };
const FLOOR = { 1: 'planks', 2: 'boards', 3: 'boards', 4: 'oak' };

/** The light clock at a fraction of the day (0.42 morning, 0.83 night), and a moment for the light to follow. */
const daytime = async (page, f) => {
  await page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += ((f - s.clock.dayFraction() + 1) % 1) * 2880;
  }, f);
  await wait(2500);
};

/** The floor as the game drew it, and whether each texture's maps have loaded (HouseInterior.insideNow). */
const inside = (page) => page.evaluate(() => window.solarbloom.houseInside.insideNow());

/** Waits (up to a minute) until every texture the room wears has loaded. */
const loaded = async (page) => {
  const t0 = Date.now();
  for (;;) {
    const s = await inside(page);
    const missing = Object.entries(s.loaded).filter(([, v]) => !v.colour || (v.wantsNormal && !v.normal));
    if (!missing.length || Date.now() - t0 > 60_000) return { s, missing: missing.map(([k]) => k) };
    await wait(1000);
  }
};

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(LONG);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // low graphics through the setting, so the night shots can turn glow on as a player would
  await startGame(page, `http://localhost:${PORT}`, { settings: { gfx: 'low', hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const sv = window.solarbloom.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
  });

  for (const level of [1, 2, 3, 4]) {
    await grow(page, level);
    await daytime(page, 0.42);
    if (!BEFORE) {
      const { s, missing } = await loaded(page);
      check(s.floor === FLOOR[level], `the ${NAME[level]} has its floor: ${s.floor} (${s.name})`);
      check(s.squares === s.room * s.room, `every square of the floor is drawn (${s.squares} of ${s.room * s.room})`);
      check(s.wrong.length === 0, `each square shows the look floorLookAt picks for it${s.wrong.length ? ` (not: ${s.wrong.slice(0, 4).join(' ')})` : ''}`);
      check(s.sameAsNeighbour === 0, `no two side-by-side squares show the same look (${s.sameAsNeighbour} pairs)`);
      check(s.looksUsed === 5, `all five looks are on the floor (${s.looksUsed})`);
      check(missing.length === 0, `every texture the room wears has loaded, with its normal map where it has relief${missing.length ? ` (missing: ${missing.join(', ')})` : ` (${Object.keys(s.loaded).join(', ')})`}`);
      if (level === 4) check(['brick', 'hearth'].every((k) => s.loaded[k]?.colour && s.loaded[k]?.normal), 'the Home\'s brick and hearth stone are painted, with relief');
    }
    if (level === 3) continue; // the shots: the Shed, the Cottage and the Home
    // Bloombot in the middle of the room, the follow camera as it is (no zoom or turn of the test's own)
    const mid = await page.evaluate(() => {
      const h = window.solarbloom.sim.house;
      const reach = h.reach();
      const r = h.room();
      const c = Math.floor(r / 2);
      for (let d = 0; d < r; d++) for (const [dx, dz] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]]) if (reach.has(`${c + dx},${c + dz}`)) return [c + dx, c + dz];
      return [c, c];
    });
    check(await walkTo(page, mid[0], mid[1], mid[0], mid[1] - 1), `Bloombot stands in the middle of the ${NAME[level]} (${mid})`);
    await wait(1500);
    await shot(page, `${level}-${NAME[level]}-day-${tag}.png`);
    await page.evaluate(() => window.solarbloom.setGraphics('medium'));
    await daytime(page, 0.83);
    await wait(1500);
    await shot(page, `${level}-${NAME[level]}-night-${tag}.png`);
    await page.evaluate(() => window.solarbloom.setGraphics('low'));
    await daytime(page, 0.42);
  }

  if (!BEFORE) {
    // the same looks on the same squares after a real reload
    const was = await inside(page);
    await page.evaluate(() => window.solarbloom.saveNow());
    await page.goto(`http://localhost:${PORT}/?slot=1&gfx=low`);
    await waitForGame(page);
    await wait(4000);
    await page.waitForFunction(() => window.solarbloom.houseInside.insideNow().squares > 0, null, { timeout: LONG, polling: 500 }).catch(() => {});
    const now = await inside(page);
    check(now.squares > 0 && JSON.stringify(now.looks) === JSON.stringify(was.looks), `after a reload every square shows the same look (${now.squares} squares)`);
  }
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.error(e);
  failures.push(String(e));
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
