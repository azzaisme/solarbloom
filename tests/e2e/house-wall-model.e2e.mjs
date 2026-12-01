// The inner walls read as one piece (owner, 1 Dec), in the real game:
//  - a wall's stretches each side of its doorway, and the lintel over it, sink and stand together: wherever Bloombot
//    stands and the camera turns, every stretch of one wall is the same height, and its lintel shows only while the
//    wall stands tall; the doorway framed in wood; no ceiling beams;
//  - review shots from the follow camera: the Home's main room as the owner saw it, the kitchen's doorway up close and
//    the fireplace, its bricks in level courses on every face of the chimney breast.
// Shots go to SHOTS_DIR (default docs/review/wall-model). Run after `vite build`.
// BEFORE=1 only takes the shots (for a build from before the change, which has none of this to check).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/wall-model';
const BEFORE = !!process.env.BEFORE;
const tag = BEFORE ? 'before' : 'after';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4267);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};

/** The light clock at a fraction of the day (0.42 morning), and a moment for the light to follow. */
const daytime = async (page, f) => {
  await page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += ((f - s.clock.dayFraction() + 1) % 1) * 2880;
  }, f);
  await wait(2500);
};

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(LONG);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startGame(page, `http://localhost:${PORT}`, { settings: { gfx: 'low', hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const sv = window.solarbloom.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
  });
  await grow(page, 4);
  await daytime(page, 0.42);

  // the Home's main room as the owner saw it (#936's review shot): Bloombot in the middle, the camera as it comes
  check(await walkTo(page, 6, 6, 6, 5), 'Bloombot stands in the middle of the home (6,6)');
  await wait(2500);
  await shot(page, `1-home-walls-${tag}.png`);

  // the kitchen's doorway up close: Bloombot just south of it, the camera turned to look through it and zoomed in
  const door = await page.evaluate(() => {
    const h = window.solarbloom.sim.house;
    const w = h.walls().find((w) => w.door !== undefined && w.axis === 'x');
    return w ? { x: w.door + 0.5, z: w.at } : null;
  });
  check(!!door, `the Home has a doorway in an east-west wall (${JSON.stringify(door)})`);
  if (door) {
    check(await walkTo(page, Math.floor(door.x), door.z + 1, Math.floor(door.x), door.z), `Bloombot stands by the doorway (${Math.floor(door.x)},${door.z + 1})`);
    await page.evaluate(() => window.solarbloom.camera.turnTo(0, true));
    await wait(2500);
    await shot(page, `2-doorway-${tag}.png`);
    // up close: zoomed right in (the camera's nearest), at its usual tilt
    const zoom = await page.evaluate(() => window.solarbloom.camera.zoomTarget);
    await page.evaluate(() => window.solarbloom.camera.zoomTo(99));
    await wait(2500);
    await shot(page, `3-doorway-close-${tag}.png`);
    await page.evaluate((z) => window.solarbloom.camera.zoomTo(z), zoom);
    await wait(1500);
  }

  // the fireplace on the west wall (at 0,7 to 0,8): Bloombot a little east of it, the camera turned to look west at it
  check(await walkTo(page, 3, 8, 2, 8), 'Bloombot stands by the fireplace (3,8)');
  await page.evaluate(() => window.solarbloom.camera.turnTo(270, true));
  await wait(2500);
  await shot(page, `4-fireplace-${tag}.png`);
  await page.evaluate(() => window.solarbloom.camera.zoomTo(99));
  await wait(2500);
  await shot(page, `5-fireplace-close-${tag}.png`);
  await page.evaluate(() => {
    const c = window.solarbloom.camera;
    c.zoomTo(1);
    c.turnTo(0, true);
  });
  await wait(1500);

  if (!BEFORE) {
    // every wall one piece: walk Bloombot round the Home's rooms, turn the camera each way, and look at the walls
    const spots = [[6, 6], [2, 2], [9, 2], [2, 9], [9, 9], [6, 3], [3, 6]];
    let looks = 0;
    let sunk = 0;
    let lowWalls = 0;
    const bad = [];
    for (const [x, z] of spots) {
      if (!(await walkTo(page, x, z, x, z - 1))) continue;
      for (const yaw of [0, 90, 180, 270, 45]) {
        await page.evaluate((y) => window.solarbloom.camera.turnTo(y, true), yaw);
        await wait(1800); // the walls ease to their heights
        const s = await page.evaluate(() => ({ walls: window.solarbloom.houseInside.wallsNow(), lintels: window.solarbloom.houseInside.lintelsNow() }));
        looks++;
        const by = new Map();
        for (const w of s.walls) by.set(w.wall.join(','), [...(by.get(w.wall.join(',')) ?? []), w.h]);
        for (const [k, hs] of by) {
          if (Math.max(...hs) - Math.min(...hs) > 0.01) bad.push(`at ${x},${z} turned ${yaw}: wall ${k} stretches ${hs.map((h) => h.toFixed(2)).join(' / ')}`);
          if (Math.max(...hs) < 1) lowWalls++;
        }
        for (const l of s.lintels) {
          const hs = by.get(l.wall.join(',')) ?? [];
          const tall = hs.length ? Math.min(...hs) > 1.6 : l.h > 1.6;
          if (l.shown !== tall) bad.push(`at ${x},${z} turned ${yaw}: the lintel of ${l.wall.join(',')} ${l.shown ? 'shows over a low wall' : 'is gone over a tall wall'}`);
        }
        if (s.walls.some((w) => w.h < 1)) sunk++;
      }
    }
    check(looks >= 25, `the walls looked at from many places (${looks} looks)`);
    check(sunk >= 5 && lowWalls >= 5, `walls sank for the camera along the way, so the check means something (${sunk} looks with a low wall)`);
    check(bad.length === 0, `every wall sinks and stands as one piece, its lintel with it${bad.length ? ': ' + bad.slice(0, 4).join(' · ') : ''}`);
  }
  if (!BEFORE) check((await page.evaluate(() => window.solarbloom.app.root.find((e) => e.name === 'house-beam').length)) === 0, 'no ceiling beams run over the rooms');
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
