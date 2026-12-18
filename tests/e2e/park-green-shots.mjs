// The restored park's paving (the round plaza and the four walks), from the follow camera: review shots, and what
// the view costs (draw calls, triangles, ground texture layers). A measuring tool, not a test. It plays in slot 3 of
// a throwaway browser profile.
//
// Build the game, then run it alone, through the heavy lock:
//   npx vite build --outDir dist-park && DIST=dist-park bash ~/.solarbloom/heavy.sh "park green: shots" node tests/e2e/park-green-shots.mjs <out dir>
// It writes <out>/park-<phase>-<spot>.jpg and <out>/park-perf.json. Env: DIST (dist), PORT (4247), PHASES (dead,restored).
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const out = process.argv[2] ?? 'docs/review/park-green';
mkdirSync(out, { recursive: true });
const port = Number(process.env.PORT ?? 4247);
const phases = (process.env.PHASES ?? 'dead,restored').split(',');

const server = await preview({
  root: resolve(process.env.ROOT ?? '.'),
  build: { outDir: process.env.DIST ?? 'dist' },
  preview: { port, strictPort: true },
  logLevel: 'silent',
});
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(300_000);
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => {
  let s = 1216;
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
});

const settle = async (ms = 2200) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(ms);
};
/** Bloombot stands at (x, z), the follow camera behind it at its usual zoom, turned by `yaw` degrees. */
const standAt = (x, z, yaw = 0) =>
  page.evaluate(
    ([x, z, yaw]) => {
      const g = window.solarbloom;
      g.bot.following = true;
      g.bot.teleport('g', Math.floor(x), Math.floor(z));
      Object.assign(g.bot.pose, { x, z, facing: -Math.PI / 2 });
      g.camera.turnTo(yaw, true);
      g.zoomStep = 1;
      g.camera.jumpZoom(3.2);
    },
    [x, z, yaw],
  );
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/**
 * Draw calls a frame over 2.5 s, the triangles of the loaded chunks (ground and foliage; a release build keeps no
 * per-frame triangle count), and the ground texture arrays.
 */
const measure = () =>
  page.evaluate(async () => {
    const g = window.solarbloom;
    const app = g.app;
    const dc = [], tri = [];
    const onEnd = () => {
      dc.push(app.stats.drawCalls.total);
      tri.push(app.stats.frame.triangles);
    };
    app.on('frameend', onEnd);
    await new Promise((res) => setTimeout(res, 2500));
    app.off('frameend', onEnd);
    const gp = g.groundPerf?.();
    const ds = g.chunks.detailStats?.();
    return { dc, tri: tri.filter((n) => typeof n === 'number'), loaded: ds ? ds.ground + ds.foliage : undefined, layers: gp?.layers, flat: gp?.flat };
  });

const perf = {};
try {
  await startGame(page, `http://localhost:${port}`, { slot: 3, settings: { uiScale: 100 } });
  await page.addStyleTag({
    content: '#hud, #obj, #prompt, #toasts, .toast, #tip, .tip, #labels, .area-label, #minimap, #dock, #res, #keeperTag, .keeper-tag { display: none !important; }',
  });
  const lm = await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (0.4 - s.clock.dayFraction()) * 2880;
    g.chunks.markAll();
    return s.areas.info('park').landmark;
  });
  // the plaza from the south walk, the east walk from its gate end, the plaza from the north looking back
  const spots = [
    ['plaza', lm[0] + 0.5, lm[1] + 6.5, 0],
    ['walk', lm[0] + 6.5, lm[1] + 6.5, 0],
    ['north', lm[0] + 1.5, lm[1] - 4.5, 180],
  ];
  for (const phase of phases) {
    if (phase === 'restored')
      await page.evaluate(() => {
        const g = window.solarbloom;
        for (const q of g.sim.areas.tiles('park'))
          if (q.ground !== 'restored' && !q.blocked && q.feature !== 'water') g.sim.restoration.complete(q, 'pulse', undefined, true);
        g.chunks.markAll();
      });
    await settle(4000);
    for (const [spot, x, z, yaw] of spots) {
      await standAt(x, z, yaw);
      await settle();
      await page.screenshot({ path: `${out}/park-${phase}-${spot}.jpg`, type: 'jpeg', quality: 86 });
      const m = await measure();
      const tris = m.tri.length ? median(m.tri) : m.loaded;
      perf[`${phase}-${spot}`] = { drawCalls: median(m.dc), triangles: tris, frames: m.dc.length, layers: m.layers, flat: m.flat };
      console.log(`  ${phase} ${spot}: ${median(m.dc)} draws, ${tris} tris${Object.values(m.flat ?? {}).flat().length ? `; flat: ${JSON.stringify(m.flat)}` : ''}`);
    }
  }
  writeFileSync(`${out}/park-perf.json`, JSON.stringify(perf, null, 1));
} finally {
  await browser.close();
  await server.close();
}
