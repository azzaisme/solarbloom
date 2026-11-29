// #853 (epic #843): pieces hung on the house's walls, in the real game.
//  - a piece hung through the game's own call (what sbDev.hang does in the dev build) shows on the right wall: drawn
//    flat against that wall, about the middle of its square's stretch, at its spot (low or high);
//  - the square in front of it stays free (Bloombot walks onto it);
//  - it saves and loads (a real reload of the page);
//  - it survives the house growing a level, every level up to the Home: north and west pieces stay put, the east
//    wall's move out with the wall;
//  - each level's walls hold their own number of pieces, apart from the floor's decorations, and no more.
// Screenshots go to SHOTS_DIR (default docs/review/853). Run after `vite build`.
// Slow software-rendered browsers: E2E_TIMEOUT=900000 and CHROME=/path/to/chromium.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame, waitForGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/853';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4261);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};

/** Hangs a piece through the game, as sbDev.hang does: undefined when it hung, else why not. */
const hang = (page, kind, x, z, side, high) =>
  page.evaluate(([kind, x, z, side, high]) => window.solarbloom.cozy.hang(kind, { roofId: 'house', x, z, side, high }), [kind, x, z, side, high]);

/** Where each piece hangs now, by kind: its square, side and spot, and whether it is in sight. */
const pieces = (page) =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const shown = Object.fromEntries(g.houseInside.hungNow().map((h) => [h.key, h.shown]));
    return g.cozy.wallPieces().map((p) => ({ key: p.key, kind: p.kind, x: p.x, z: p.z, side: p.side, high: p.high, shown: !!shown[p.key] }));
  });

/**
 * Is what is drawn for a piece on its own wall, about its square's stretch, at its spot? The box round its drawing
 * (with any other piece on that stretch at that spot) must hold the middle of where it should hang, and lie within a
 * few centimetres of the wall's face.
 */
const onItsWall = (page, key) =>
  page.evaluate((key) => {
    const g = window.solarbloom;
    const p = g.cozy.wallByKey(key);
    const box = g.houseInside.hungBox(key);
    if (!p || !box) return { ok: false, why: 'not drawn' };
    const floor = g.houseInside.floorY();
    const ns = p.side === 'n' || p.side === 's';
    const line = p.side === 'n' ? p.z : p.side === 's' ? p.z + 1 : p.side === 'w' ? p.x : p.x + 1;
    const along = (ns ? p.x : p.z) + 0.5;
    const y = floor + (p.high ? 1.68 : 1.15);
    const c = ns ? [along, y, line] : [line, y, along];
    const holds = c.every((v, i) => v >= box.min[i] - 0.05 && v <= box.max[i] + 0.05);
    // across the wall: everything within 0.35 m of its line (a shelf stands out 0.22, a plant on its bracket 0.3)
    const k = ns ? 2 : 0;
    const near = Math.abs(box.min[k] - line) < 0.4 && Math.abs(box.max[k] - line) < 0.4;
    return { ok: holds && near, why: JSON.stringify({ c, box }) };
  }, key);

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(LONG);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startGame(page, `http://localhost:${PORT}`, { query: 'gfx=low', settings: { hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'picture', 'pennant', 'wallshelf', 'cushions'])].sort();
  });
  await wait(1500);

  // ── the Shed: three pieces, on the north, west and east walls, low and high ──
  await grow(page, 1);
  const R1 = await page.evaluate(() => window.solarbloom.sim.house.room());
  check((await hang(page, 'picture', 3, 0, 'n', false)) === undefined, 'a framed picture hangs low on the back wall');
  check((await hang(page, 'pennant', 0, 3, 'w', true)) === undefined, 'a pennant hangs high on the west wall');
  check((await hang(page, 'wallshelf', R1 - 1, 4, 'e', true)) === undefined, 'a wall shelf hangs high on the east wall');
  await wait(1500);
  let ps = await pieces(page);
  check(ps.length === 3 && ps.every((p) => p.shown), `all three are drawn and in sight (${ps.map((p) => `${p.kind} ${p.shown}`).join(', ')})`);
  for (const p of ps) {
    const w = await onItsWall(page, p.key);
    check(w.ok, `the ${p.kind} is drawn on its own wall (${p.side}), at its square and its spot (${p.high ? 'high' : 'low'})${w.ok ? '' : ': ' + w.why}`);
  }
  // looking at the back wall, then the west wall, then the east wall
  for (const [yaw, file] of [[0, '1-shed-back.png'], [90, '1-shed-west.png'], [270, '1-shed-east.png']]) {
    await page.evaluate((y) => window.solarbloom.camera.turnTo(y, true), yaw);
    await wait(1800);
    await shot(page, file);
  }
  // the square in front of the picture stays free: Bloombot walks onto it, facing the wall
  const onto = await walkTo(page, 3, 0, 3, -1);
  check(onto, 'Bloombot walks onto the square in front of the picture (the piece takes no floor)');
  check(!(await page.evaluate(() => window.solarbloom.sim.grid.peek('house', 3, 0)?.occupantId)), 'the square has nothing standing on it');

  // ── a real reload: they come back where they were ──
  const before = (await pieces(page)).map((p) => p.key).sort();
  await page.evaluate(() => window.solarbloom.saveNow());
  await page.goto(`http://localhost:${PORT}/?slot=1&gfx=low`);
  await waitForGame(page);
  await wait(4000);
  ps = await pieces(page);
  check(JSON.stringify(ps.map((p) => p.key).sort()) === JSON.stringify(before) && ps.every((p) => p.shown), `after a reload the three hang where they were, in sight (${ps.map((p) => p.key).join(' ')})`);

  // ── the house grows: each level, the pieces stay (the east wall's move out with it) ──
  for (const level of [2, 3, 4]) {
    await grow(page, level);
    const R = await page.evaluate(() => window.solarbloom.sim.house.room());
    ps = await pieces(page);
    const by = Object.fromEntries(ps.map((p) => [p.kind, p]));
    check(by.picture?.x === 3 && by.picture?.z === 0 && by.picture?.side === 'n', `level ${level}: the picture is still on the back wall at its square`);
    check(by.pennant?.x === 0 && by.pennant?.z === 3 && by.pennant?.side === 'w' && by.pennant?.high, `level ${level}: the pennant is still high on the west wall`);
    check(by.wallshelf?.x === R - 1 && by.wallshelf?.z === 4 && by.wallshelf?.side === 'e', `level ${level}: the wall shelf moved out with the east wall (square ${by.wallshelf?.x}, room ${R})`);
    for (const p of ps) {
      const w = await onItsWall(page, p.key);
      check(w.ok && p.shown, `level ${level}: the ${p.kind} is drawn on its wall, in sight${w.ok ? '' : ': ' + w.why}`);
    }
    if (level === 4) {
      await page.evaluate(() => window.solarbloom.camera.turnTo(270, true));
      await wait(1800);
      await shot(page, '4-home-east.png');
    }
  }

  // ── each level's own limit: the Home's walls fill to it and refuse one more; the floor keeps its own ──
  const lim = await page.evaluate(() => {
    const g = window.solarbloom;
    const c = g.cozy;
    const free = [];
    const R = g.sim.house.room();
    for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 's', 'w']) for (const high of [false, true]) free.push({ roofId: 'house', x, z, side, high });
    let tries = 0;
    for (const s of free) {
      if (c.wallCount() >= c.wallMax()) break;
      tries++;
      c.hang('pennant', s);
    }
    const more = free.find((s) => !c.wallAt(s) && /walls hold/.test(c.canHang('pennant', s) ?? ''));
    const floorOk = g.sim.grid.tilesOf('house').some((t) => c.canDecorate('cushions', 'house', t.x, t.z) === undefined);
    return { count: c.wallCount(), max: c.wallMax(), why: more && c.canHang('pennant', more), floorOk, floorCount: c.insideCount(), floorMax: g.sim.house.decorMax() };
  });
  check(lim.count === lim.max && lim.max === 60, `the Home's walls hold ${lim.max} pieces (${lim.count} hung)`);
  check(/walls hold 60 pieces: take one down first/.test(lim.why ?? ''), `one more is refused: "${lim.why}"`);
  check(lim.floorOk, `the floor's decorations have their own limit (${lim.floorCount} of ${lim.floorMax}): a cushion still goes down`);
  await page.evaluate(() => window.solarbloom.camera.turnTo(0, true));
  await wait(1800);
  await shot(page, '4-home-full-walls.png');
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
