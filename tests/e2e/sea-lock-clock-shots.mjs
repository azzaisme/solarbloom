// Review shots of the two landmarks whose moving parts the story talks about: the Sea Lock's doors (shut asleep,
// open once awake, still open after the models are rebuilt as on a reload) and the Clock Tower's hands (twenty past
// four asleep, the game clock awake). A looking tool, not a test. It plays in slot 3 of a throwaway browser profile.
//
// Build the game, then run it through the heavy lock:
//   bash ~/.solarbloom/heavy.sh "landmark shots" node tests/e2e/sea-lock-clock-shots.mjs <out dir>
// Env: DIST (dist), PORT (4251).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const out = process.argv[2] ?? 'docs/review/landmark-poses';
mkdirSync(out, { recursive: true });
const port = Number(process.env.PORT ?? 4251);
const server = await preview({ root: resolve('.'), build: { outDir: process.env.DIST ?? 'dist' }, preview: { port, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(300_000);
page.on('pageerror', (e) => console.log('pageerror', e.message));

const settle = async (ms = 2000) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(ms);
};
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 });
/** Bloombot stands `dz` south of the region's landmark, the follow camera turned by `yaw`, zoomed to `zoom`. */
const lookAt = (region, yaw, zoom, dx = 0.5, dz = 3.5) =>
  page.evaluate(([region, yaw, zoom, dx, dz]) => {
    const g = window.solarbloom;
    const s = g.sim;
    const lm = s.areas.landmark(region);
    const l = { x: lm.x + lm.size / 2 - 0.5, z: lm.z + lm.size / 2 - 0.5 };
    g.bot.following = true;
    g.bot.teleport('g', l.x + dx, l.z + dz);
    g.bot.faceToward(l.x + 0.5, l.z + 0.5);
    g.camera.turnTo(yaw, true);
    g.camera.jumpZoom(zoom);
    return l;
  }, [region, yaw, zoom, dx, dz]);
/** The landmark's view state, by its machine id (the doors' and hands' angles as drawn). */
const pose = (region) =>
  page.evaluate((region) => {
    const g = window.solarbloom;
    const s = g.sim;
    const l = s.areas.info(region).landmark;
    const m = s.areas.landmark(region);
    const v = m && g.machines?.views?.get(m.id);
    if (!v) return { machine: m?.id ?? null, view: false };
    const eul = (n) => { const e = n.getLocalEulerAngles(); return [e.x, e.y, e.z].map((a) => Math.round(a * 10) / 10); };
    return {
      machine: m.id,
      tags: ['dormant', 'ready', 'awake'].filter((t) => v.root.tags.has(t)),
      leaves: v.lockLeaves?.map((x) => [x.side, eul(x.node)]),
      hands: v.dial?.map((d) => [d.minute ? 'minute' : 'hour', d.nx, d.nz, eul(d.hand)]),
      clock: [s.clock.hour(), s.clock.minute()],
    };
  }, region);

try {
  await startGame(page, `http://localhost:${port}`, { slot: 3, settings: { uiScale: 100, hints: false } });
  await page.addStyleTag({ content: '#hud, #obj, #prompt, #toasts, .toast, #tip, .tip, #labels, .area-label, #minimap, #dock, #res { display: none !important; }' });
  await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (0.4 - s.clock.dayFraction()) * 2880;
    s.areas.clear('park', true);
    for (const gate of ['g-saltwind', 'g-clockPlaza']) s.gates.open(gate, true);
    for (const r of ['saltwind', 'clockPlaza']) if (s.areas.fog(r) === 'hidden') s.areas.reveal(r);
    for (const sc of g.story.runner.all()) { g.story.memory.markPlayed(sc.id); g.story.memory.dequeue(sc.id); }
    if (g.story.runner.playing) g.story.runner.skip();
    g.chunks.markAll();
  });
  // whatever opened on the way in (the maker's first page) is closed, so the game runs
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.evaluate(() => { const g = window.solarbloom; g.sim.journal.read('p-park-1'); g.pause.clear(...g.pause.list()); });
  for (const [region, name, zoom] of [['saltwind', 'sealock', 2.2], ['clockPlaza', 'clock', 2.6]]) {
    for (const yaw of [0, 180]) {
      await lookAt(region, yaw, zoom);
      await settle();
      await shot(`${name}-asleep-yaw${yaw}`);
    }
    console.log(name, 'asleep', JSON.stringify(await pose(region)));
    console.log('  state', JSON.stringify(await page.evaluate(() => { const g = window.solarbloom; return { paused: g.pause.list(), story: g.story.runner.playing ? g.story.runner.scene.id : null, t: g.sim.state.time, following: g.bot.following, bot: [g.bot.pose.x, g.bot.pose.z], hidden: document.hidden }; })));
    const woke = await page.evaluate((region) => {
      const g = window.solarbloom;
      const s = g.sim;
      const l = s.areas.info(region).landmark;
      const m = s.areas.landmark(region);
      g.machines.setLandmarkState(m.id, 'awake');
      return m.id;
    }, region);
    await page.waitForTimeout(900);
    await shot(`${name}-waking`);
    console.log(name, 'waking', JSON.stringify(await pose(region)));
    await page.waitForTimeout(3500);
    for (const yaw of [180, 0]) {
      await lookAt(region, yaw, zoom);
      await settle(1200);
      await shot(`${name}-awake-yaw${yaw}`);
    }
    console.log(name, 'awake', woke, JSON.stringify(await pose(region)));
    // as after a reload: every model rebuilt, the landmark set awake at once
    await page.evaluate(() => window.solarbloom.machines.rebuildAll());
    await settle(800);
    await shot(`${name}-rebuilt-yaw0`);
    console.log(name, 'rebuilt', JSON.stringify(await pose(region)));
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
