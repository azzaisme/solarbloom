// #919: the start park's lawn without the grid. Takes the same views before and after the fix, from the build camera
// (the owner's view: something to lay in hand, the camera looking down) and the follow camera:
//   1 dead: the park as a new game starts
//   2 pulsing: a patch of lawn just pulsed, its squares still changing (transitions slowed so the shot catches them)
//   3 wave: one pulse's wave part way across the lawn
//   4 green: the whole park restored, its stages mixed square by square as play leaves them
//
//   BASE=http://localhost:5173 node tests/e2e/lawn-grid-shots.mjs docs/review/919/after
//   (without BASE it serves the last `vite build` on port 4196)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame, QUIET_CSS } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/919';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4196, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4196';
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const run = async (page, fn, arg) => page.evaluate(fn, arg);
const drawn = async (page) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(800);
};
const shot = async (page, file) => {
  await page.screenshot({ path: `${out}/${file}`, timeout: 180_000 });
  console.log('shot', file);
};
/** The build camera over (x, z): the grass tool in hand, Bloombot standing there. */
const buildView = async (page, x, z) => {
  await run(page, ([x, z]) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z);
    g.bot.following = true;
    g.selectTool('grass');
  }, [x, z]);
  await page.waitForFunction(() => window.solarbloom.camera.building && window.solarbloom.camera.pitch > 65, null, { timeout: 60_000, polling: 100 }).catch(() => {});
  await drawn(page);
};
/** The follow camera behind Bloombot at (x, z), looking along `yaw` (degrees). */
const followView = async (page, x, z, yaw) => {
  await run(page, ([x, z, yaw]) => {
    const g = window.solarbloom;
    g.selectTool('pulse');
    g.bot.teleport('g', x, z);
    g.bot.following = true;
    g.camera.yaw = g.camera.yawGoal = yaw;
    g.camera.pitch = g.camera.pitchGoal = 30;
  }, [x, z, yaw]);
  await page.waitForFunction(() => !window.solarbloom.camera.building, null, { timeout: 60_000, polling: 100 }).catch(() => {});
  await page.waitForTimeout(1500);
  await drawn(page);
};
const fresh = async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(`page: ${e.message}`));
  await startGame(page, base, { slot: 3 });
  await page.addStyleTag({ content: `${QUIET_CSS} #fail, #obj, .hint, #tip { display: none !important; }` });
  await page.waitForTimeout(1500);
  return page;
};
/** Pulses every dead square of the open lawn south-east of the fountain (the park's biggest lawn). */
const pulseLawn = (page) =>
  run(page, () => {
    const s = window.solarbloom.sim;
    let n = 0;
    for (let z = 11; z <= 15; z++)
      for (let x = 9; x <= 15; x++) {
        const t = s.grid.get('g', x, z);
        if (!t || t.ground !== 'polluted' || t.blocked) continue;
        s.state.charge.value = 100;
        if (s.restoration.checkPulse(t).ok && s.restoration.pulse(t.id)) n++;
      }
    return n;
  });

try {
  // 1 dead
  let page = await fresh();
  await buildView(page, 8, 9);
  await shot(page, '1-dead-build.png');
  await followView(page, 12, 9, 225);
  await shot(page, '1-dead-follow.png');
  await page.close();

  // 2 pulsing: transitions slowed tenfold, so the squares are still changing when the shots are taken
  page = await fresh();
  await run(page, () => {
    window.solarbloom.chunks.transitions.durScale = 10;
    window.solarbloom.bot.teleport('g', 12, 11);
  });
  await page.waitForTimeout(1500);
  console.log('pulsed', await pulseLawn(page));
  await buildView(page, 12, 11);
  await page.waitForTimeout(4000);
  await shot(page, '2-pulsing-build.png');
  await followView(page, 12, 9, 225);
  await shot(page, '2-pulsing-follow.png');
  await page.close();

  // 3 wave: one pulse with the reach of a wide pulse, its wave caught part way (slowed)
  page = await fresh();
  await run(page, () => {
    const g = window.solarbloom;
    g.chunks.transitions.durScale = 14;
    g.bot.teleport('g', 12, 12);
    g.sim.restoration.pulseRadius = () => 2.5; // a wide pulse, as later in play (the shot's only reach change)
  });
  await page.waitForTimeout(1500);
  await buildView(page, 12, 11);
  await run(page, () => {
    const s = window.solarbloom.sim;
    s.state.charge.value = 100;
    s.restoration.pulse(s.grid.get('g', 12, 13).id);
  });
  await page.waitForTimeout(2500);
  await shot(page, '3-wave-build.png');
  await page.close();

  // 4 green: the whole park restored, stages mixed square by square (as many pulses over time leave them)
  page = await fresh();
  await run(page, () => {
    const g = window.solarbloom;
    const s = g.sim;
    for (const t of s.areas.tiles('park')) {
      if (!s.restoration.isEligible(t)) continue;
      s.restoration.complete(t, 'pulse');
      const h = Math.imul(t.x * 73856093 ^ t.z * 19349663, 0x5bd1e995) >>> 0;
      t.bloom = 1 + (h % 3);
      s.grid.touch(t);
    }
    g.chunks.markAll();
  });
  await page.waitForTimeout(3000);
  await buildView(page, 8, 9);
  await shot(page, '4-green-build.png');
  await followView(page, 12, 9, 225);
  await shot(page, '4-green-follow.png');
  await page.close();
} finally {
  await browser.close();
  await server?.close();
}
if (errors.length) {
  console.log('ERRORS\n' + errors.join('\n'));
  process.exit(1);
}
