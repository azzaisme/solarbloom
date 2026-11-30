// #856 (epic #843): the first wall pieces, in the real game.
//  - every piece for the walls is in the build menu, made at the workbench as the house grows, and hangs;
//  - curtains go up on every window of the house at every level (2, 5, 6 and 8 windows);
//  - string lights glow at night (brighter bulbs, real light) and only softly by day; the clock's hands keep time;
//  - review shots: in the Home, every wall dressed, each seen from two camera angles, by day and by night.
// Screenshots go to SHOTS_DIR (default docs/review/856). Run after `vite build`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/856';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4264);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};
const KINDS = ['picture', 'photoframe', 'wallshelf', 'pennant', 'mirror', 'curtains', 'hangingplant', 'wallclock', 'stringlights'];
const WINDOWS = { 1: 2, 2: 5, 3: 6, 4: 8 };

/** The light clock at a fraction of the day (0.4 morning, 0.83 night), and a moment for the light to follow. */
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
  // low graphics through the setting (not the URL), so the night shots can turn glow on as a player would
  await startGame(page, `http://localhost:${PORT}`, { settings: { gfx: 'low', hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
    // what the workbench asks for the wall pieces, in Bloombot's pack
    for (const [k, n] of Object.entries({ planks: 10, seeds: 10, scrap: 6, glassPane: 4, clay: 4, wire: 3 })) g.sim.inventory.add(k, n);
  });
  await wait(1500);

  /** What the workbench and the build menu say of each wall piece now. */
  const menu = () =>
    page.evaluate((kinds) => {
      const g = window.solarbloom;
      return Object.fromEntries(kinds.map((k) => [k, { made: g.sim.crafting.decorMade(k), why: g.sim.crafting.decorProblem(k) ?? '' }]));
    }, KINDS);

  for (const level of [1, 2, 3, 4]) {
    await grow(page, level);
    // the workbench learns the level's pieces: make each one it can (as the player would, at the workbench)
    const made = await page.evaluate((kinds) => {
      const g = window.solarbloom;
      const out = [];
      for (const k of kinds) if (!g.sim.crafting.decorMade(k) && !g.sim.crafting.decorProblem(k)) out.push([k, g.sim.crafting.makeDecor(k)]);
      return out;
    }, KINDS);
    const m = await menu();
    const want = { 1: ['picture', 'photoframe', 'wallshelf', 'pennant'], 2: ['mirror', 'curtains', 'hangingplant'], 3: ['wallclock', 'stringlights'], 4: [] }[level];
    check(want.every((k) => m[k].made), `level ${level}: the workbench makes ${want.join(', ') || 'nothing new for the walls'} (${JSON.stringify(made)})`);
    // curtains on every window
    const R = await page.evaluate(() => window.solarbloom.sim.house.room());
    if (level >= 2) {
      const cur = await page.evaluate(() => {
        const g = window.solarbloom;
        const c = g.cozy;
        for (const p of c.wallPieces()) c.takeDown(p.key);
        const R = g.sim.house.room();
        for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 'w']) c.hang('curtains', { roofId: 'house', x, z, side, high: false });
        return c.wallPieces().filter((p) => p.kind === 'curtains').map((p) => `${p.x},${p.z} ${p.side}`);
      });
      check(cur.length === WINDOWS[level], `level ${level}: curtains on all ${WINDOWS[level]} windows (${cur.join(' · ')})`);
      await walkTo(page, Math.floor(R / 2), Math.floor(R / 2), Math.floor(R / 2), 0);
      for (const yaw of [0, 270]) {
        await page.evaluate((y) => window.solarbloom.camera.turnTo(y, true), yaw);
        await wait(1800);
        await shot(page, `${level}-curtains-${yaw}.png`);
      }
    } else {
      // the Shed: curtains come with the Cottage; until then the workbench says so
      check(/cottage/i.test(m.curtains.why), `level 1: curtains aren't made yet, and the workbench says when ("${m.curtains.why}")`);
    }
  }

  // ── the Home dressed: every piece on every wall ──
  const dressed = await page.evaluate((kinds) => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
    const R = g.sim.house.room();
    // curtains on every window, then the others round the walls, low and high, each kind in turn
    for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 'w']) c.hang('curtains', { roofId: 'house', x, z, side, high: false });
    const rest = kinds.filter((k) => k !== 'curtains');
    let i = 0;
    for (const high of [false, true])
      for (let z = 0; z < R; z++)
        for (let x = 0; x < R; x++)
          for (const side of ['n', 'e', 's', 'w']) {
            if ((x + z) % 2) continue; // every other stretch, so the walls don't look crammed
            for (let t = 0; t < rest.length; t++) {
              const k = rest[(i + t) % rest.length];
              if (c.hang(k, { roofId: 'house', x, z, side, high }) === undefined) {
                i = (i + t + 1) % rest.length;
                break;
              }
            }
          }
    const ps = c.wallPieces();
    return { count: ps.length, kinds: [...new Set(ps.map((p) => p.kind))].sort(), max: c.wallMax() };
  }, KINDS);
  check(dressed.kinds.length === KINDS.length, `in the Home every one of the ${KINDS.length} pieces hangs (${dressed.kinds.join(', ')}; ${dressed.count} of ${dressed.max})`);

  // each wall, from two angles, by day: Bloombot across the room from it, the camera facing it and turned aside
  await daytime(page, 0.42);
  const R = await page.evaluate(() => window.solarbloom.sim.house.room());
  const views = [
    ['north', [6, 5], [0, -40]],
    ['west', [5, 5], [90, 50]],
    ['east', [6, 5], [270, 310]],
    ['inner-front', [6, 9], [0, 35]],
    ['inner-back', [5, 2], [180, 145]],
  ];
  for (const [name, [x, z], yaws] of views) {
    const ok = await walkTo(page, x, z, x, z - 1);
    if (!ok) console.log(`  (Bloombot could not reach ${x},${z} for the ${name} wall)`);
    for (const [i, yaw] of yaws.entries()) {
      await page.evaluate((y) => window.solarbloom.camera.turnTo(((y % 360) + 360) % 360, true), yaw);
      await wait(2000);
      await shot(page, `4-${name}-${i ? 'aside' : 'straight'}.png`);
    }
  }
  const shownDay = await page.evaluate(() => window.solarbloom.houseInside.hungNow().filter((h) => h.shown).length);
  check(shownDay > 0, `pieces are in sight (${shownDay} now)`);

  // string lights and the clock: soft by day, glowing at night with real light
  const lightsDay = await page.evaluate(() => ({ glow: window.solarbloom.houseInside.bulbGlow(), hands: window.solarbloom.houseInside.clockHandsNow(), hour: window.solarbloom.sim.clock.hour(), minute: window.solarbloom.sim.clock.minute() }));
  await daytime(page, 0.86);
  const lightsNight = await page.evaluate(() => ({ glow: window.solarbloom.houseInside.bulbGlow(), night: window.solarbloom.sim.clock.isNight(), lights: window.solarbloom.houseInside.bulbLightsOn() }));
  check(lightsDay.glow < 0.6, `by day the string lights glow softly (${lightsDay.glow.toFixed(2)})`);
  check(lightsNight.night && lightsNight.glow > 2, `at night they glow bright (${lightsNight.glow.toFixed(2)})`);
  check(lightsNight.lights > 0, `and light the room (${lightsNight.lights} lights on)`);
  const [h, mm] = lightsDay.hands[0] ?? [NaN, NaN];
  const wantH = ((lightsDay.hour % 12) + lightsDay.minute / 60) * 30;
  check(lightsDay.hands.length > 0 && Math.abs(((h - wantH + 540) % 360) - 180) < 8 && Math.abs(((mm - lightsDay.minute * 6 + 540) % 360) - 180) < 8, `the wall clock's hands show the garden's time (${lightsDay.hour}:${String(lightsDay.minute).padStart(2, '0')} → hour ${h?.toFixed(0)}°, minute ${mm?.toFixed(0)}°)`);
  // the night shots with glow on (Medium), so the bulbs halo as they do in the garden
  const tierWas = await page.evaluate(() => window.solarbloom.gfxTier);
  await page.evaluate(() => window.solarbloom.setGraphics('medium'));
  await wait(2500);
  const tierNight = await page.evaluate(() => window.solarbloom.gfxTier);
  check(tierWas === 'low' && tierNight === 'medium', `the night shots have glow on (graphics ${tierWas} → ${tierNight})`);
  for (const [name, [x, z], yaws] of views.slice(0, 3)) {
    await walkTo(page, x, z, x, z - 1);
    await page.evaluate((y) => window.solarbloom.camera.turnTo(((y % 360) + 360) % 360, true), yaws[0]);
    await wait(2000);
    await shot(page, `4-${name}-night.png`);
  }
  await page.evaluate(() => window.solarbloom.setGraphics('low'));
  await daytime(page, 0.42);

  // the build menu lists them (the tray, as the player opens it)
  await page.evaluate(() => window.solarbloom.hud.toggleTray());
  await wait(1200);
  const tray = await page.evaluate((kinds) => kinds.filter((k) => !!document.querySelector(`[data-tool="decor:${k}"]`)), KINDS);
  check(tray.length === KINDS.length, `the build menu has every piece for the walls (${tray.join(', ')})`);
  await shot(page, '4-build-menu.png');
  await page.evaluate(() => window.solarbloom.hud.toggleTray());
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
