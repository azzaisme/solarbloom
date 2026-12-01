// Bloombot's battery mood, in the real built game: its visor face and eye colour follow the charge (src/data/botMood.ts).
// Sets the battery to 100, 75, 50, 25, 10 and 0% and takes a shot from the normal follow camera at each, by day and at
// night, plus a close crop of the face from the same shot. Checks the mood at each step (happy, happy, content, tired,
// sad, sad), that the eyes are leaf green when full and red when empty (read from the screen's own pixels), and that
// a short expression still shows on top and hands back to the battery face when it ends.
// `npx vite build`, then `node tests/e2e/bot-mood.e2e.mjs`. Shots go to SHOTS_DIR (default docs/review/bot-mood).
// Slow software-rendered browsers: E2E_TIMEOUT=900000 and CHROME=/path/to/chromium.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame, QUIET_CSS } from './lib/start-game.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/bot-mood';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4261);
const T = Number(process.env.E2E_TIMEOUT) || 240_000;
const STEPS = [
  [100, 'happy'],
  [75, 'happy'],
  [50, 'content'],
  [25, 'tired'],
  [10, 'sad'],
  [0, 'sad'],
];
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(T);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startGame(page, `http://localhost:${PORT}`, { settings: { hints: false } });
  await page.addStyleTag({ content: QUIET_CSS });
  await page.waitForFunction(() => window.solarbloom.bot.visuals.loaded, null, { timeout: T });

  // Bloombot on the paving in front of the fountain (clear of the dig piles, whose glow would crowd the face), facing
  // the follow camera at its normal zoom. The charge is held where the script puts it (no trickle, no sun soak), and its
  // idle blinks are put off, so each shot shows the battery face itself.
  await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    s.areas.clear('park', true);
    const f = s.state.machines.find((m) => m.type === 'core' && s.areas.areaOf(m) === 'park');
    g.bot.teleport(f.roofId, f.x + f.size / 2, f.z + f.size + 2.5);
    s.charge.tick = () => {};
    g.bot.visuals.blinkAt = 1e12;
  });
  await wait(2500);
  const faceCamera = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const c = g.camera.entity.getPosition();
      const [x, , z] = g.bot.world();
      g.bot.turnTo(Math.atan2(c.x - x, c.z - z));
    });
  await faceCamera();
  await wait(2000);

  /** The visor on screen: the middle of its drawn mesh and how big it is, in screen pixels. */
  const faceBox = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const mi = g.bot.visuals.root.findComponents('render').flatMap((r) => r.meshInstances).find((m) => m.material?.name === 'bloombot_visor_face');
      const box = mi.aabb;
      const c = g.camera.cam;
      const p = box.center.clone();
      const s = c.worldToScreen(p);
      const e = box.halfExtents;
      // its size on screen: the corners of its box, projected
      let w = 0;
      let h = 0;
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) {
        p.set(box.center.x + dx * e.x, box.center.y + dy * e.y, box.center.z + dz * e.z);
        const q = c.worldToScreen(p);
        w = Math.max(w, Math.abs(q.x - s.x));
        h = Math.max(h, Math.abs(q.y - s.y));
      }
      return { x: Math.round(s.x), y: Math.round(s.y), w: Math.max(6, Math.round(w)), h: Math.max(4, Math.round(h)) };
    });
  const tally = async (buf) =>
    page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let red = 0;
      let green = 0;
      for (let i = 0; i < d.length; i += 4) {
        const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
        if (r > 110 && r > gr * 1.7 && r > b * 1.7) red++;
        if (gr > 110 && gr > r * 1.2 && gr > b * 1.3) green++;
      }
      return { red, green };
    }, buf.toString('base64'));

  const seen = {};
  /** the follow camera's normal zoom, as a new game starts */
  const normalZoom = await page.evaluate(() => window.solarbloom.camera.zoom);
  for (const [when, hour] of [['day', 12], ['night', 0]]) {
    await page.evaluate((hour) => {
      const c = window.solarbloom.sim.clock;
      c.now = () => new Date(2026, 11, 1, hour, 0);
      c.real = true;
    }, hour);
    await wait(3000);
    for (const [pct, want] of STEPS) {
      await page.evaluate((pct) => {
        const s = window.solarbloom.sim;
        s.state.charge.value = (pct / 100) * s.charge.max;
      }, pct);
      const ok = await page
        .waitForFunction((want) => window.solarbloom.bot.visuals.face === want, want, { timeout: 60_000, polling: 200 })
        .then(() => true, () => false);
      await faceCamera();
      await wait(1500);
      const face = await page.evaluate(() => window.solarbloom.bot.visuals.face);
      check(ok && face === want, `${when} ${pct}%: the face is ${want} (${face})`);
      await page.screenshot({ path: `${dir}/bot-mood-${when}-${pct}.png` });
      const at = await faceBox();
      // the colour is read from the visor alone (its box on screen), the crop saved round it for a look
      const visor = await page.screenshot({ clip: { x: at.x - at.w, y: at.y - at.h, width: at.w * 2, height: at.h * 2 } });
      await page.screenshot({ path: `${dir}/bot-mood-${when}-${pct}-face.png`, clip: { x: Math.max(0, at.x - 110), y: Math.max(0, at.y - 80), width: 220, height: 160 } });
      seen[`${when}-${pct}`] = await tally(visor);
      console.log(`  ${when} ${pct}%: visor at ${at.x},${at.y} (±${at.w}x${at.h}); red px ${seen[`${when}-${pct}`].red}, green px ${seen[`${when}-${pct}`].green}`);
      // and from the follow camera pulled in as close as it goes
      await page.evaluate(() => window.solarbloom.camera.zoomTo(window.solarbloom.camera.minZoom));
      await wait(2500);
      await page.screenshot({ path: `${dir}/bot-mood-${when}-${pct}-close.png` });
      await page.evaluate((z) => window.solarbloom.camera.zoomTo(z), normalZoom);
      await wait(2500);
    }
  }
  for (const when of ['day', 'night']) {
    const full = seen[`${when}-100`];
    const empty = seen[`${when}-0`];
    check(full.green >= 6 && full.red === 0, `${when}: full battery shows leaf green eyes (${full.green} green, ${full.red} red px)`);
    check(empty.red >= 6 && empty.green === 0, `${when}: empty battery shows red eyes (${empty.red} red, ${empty.green} green px)`);
  }

  // an expression shows over the battery mood and hands back to it when it ends
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.state.charge.value = 0.25 * s.charge.max;
  });
  await page.waitForFunction(() => window.solarbloom.bot.visuals.face === 'tired', null, { timeout: 60_000, polling: 200 });
  const during = await page.evaluate(() => {
    window.solarbloom.bot.visuals.setFace('surprised', 0.8);
    return window.solarbloom.bot.visuals.face;
  });
  check(during === 'surprised', `a short expression shows on top of the battery mood (${during})`);
  const back = await page
    .waitForFunction(() => window.solarbloom.bot.visuals.face === 'tired', null, { timeout: 60_000, polling: 200 })
    .then(() => true, () => false);
  check(back, 'when it ends, the face goes back to the battery mood (tired at 25%)');
  // charging back up: the face recovers
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.state.charge.value = s.charge.max;
  });
  const up = await page
    .waitForFunction(() => window.solarbloom.bot.visuals.face === 'happy', null, { timeout: 60_000, polling: 200 })
    .then(() => true, () => false);
  check(up, 'charged back up, the face is happy again');
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
} catch (e) {
  failures.push(String(e?.stack ?? e));
  console.error(e);
} finally {
  await browser.close();
  await server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
