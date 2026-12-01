// #920: the edging tool in the build view, with the real mouse: a press lays one edge, a drag lays a run or an L,
// Fill drags out a whole closed bed; brick, timber and stone, one or two high (the one-high tool over low edging does
// nothing; the two-high tool raises it). Picking up with Remove, the cost in Clay and Timber and its give-back, saving and loading, and Bloombot
// stepping over one course but stopped by two. Takes review shots (build view and follow camera) into
// docs/review/edging/.
//
//   npm run build && GPU=1 node tests/e2e/edging.e2e.mjs                (serves the build, on the real GPU)
//   GPU=1 BASE=http://localhost:5173 node tests/e2e/edging.e2e.mjs       (against a running dev server)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame, waitForGame, gameUrl } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/edging';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4199';
const gpu = process.env.GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: gpu });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log('PAGE ERROR', e.message);
});

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const run = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 1200) => page.waitForTimeout(ms);
const frames = async (n = 2) => {
  const f0 = await page.evaluate(() => window.solarbloom.frameNo);
  await page.waitForFunction(([f0, n]) => window.solarbloom.frameNo >= f0 + n, [f0, n], { timeout: 60_000, polling: 50 });
};
const shot = async (file) => {
  await frames(3);
  await page.screenshot({ path: `${out}/${file}`, timeout: 180_000 });
  console.log('shot', file);
};

await startGame(page, base);
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });

// An open block of park lawn 9 squares across, restored, with Bloombot beside it and Clay and Timber in the pack.
const plot = await run(() => {
  const g = window.solarbloom;
  for (const t of g.sim.areas.tiles('park')) {
    if (t.blocked || t.feature === 'water') continue;
    t.ground = 'restored';
    t.pollution = 0;
    g.sim.grid.touch(t);
  }
  const park = new Set(g.sim.areas.tiles('park').map((t) => `${t.x},${t.z}`));
  // every square must be park ground that nothing is built on (no machine, ramp, water, laid path or garden plot);
  // of those blocks, the one with the most open lawn already, then cleared of loose props and rocks
  const usable = (x, z) => {
    const t = g.sim.grid.get('g', x, z);
    return park.has(`${x},${z}`) && !!t && !t.occupantId && !t.ramp && t.feature !== 'water' && !g.sim.paths.styleAt(x, z) && !g.cozy.plotUnder('g', x, z, 1);
  };
  let best;
  let score = -1;
  for (const t of g.sim.areas.tiles('park')) {
    let n = 0;
    let ok = true;
    for (let dx = -1; dx <= 9 && ok; dx++)
      for (let dz = -1; dz <= 9 && ok; dz++) {
        ok = usable(t.x + dx, t.z + dz);
        if (ok && !g.sim.grid.get('g', t.x + dx, t.z + dz).blocked && g.bot.walker.walkable('g', t.x + dx, t.z + dz)) n++;
      }
    if (ok && n > score) [score, best] = [n, { x: t.x, z: t.z }];
  }
  if (!best) return null;
  for (let dx = -1; dx <= 9; dx++)
    for (let dz = -1; dz <= 9; dz++) {
      const t = g.sim.grid.get('g', best.x + dx, best.z + dz);
      t.blocked = false;
      t.prop = undefined;
      if (t.feature !== 'lawn') t.feature = 'lawn';
      g.sim.grid.touch(t);
    }
  for (let dx = -1; dx <= 9; dx++)
    for (let dz = -1; dz <= 9; dz++) if (!g.bot.walker.walkable('g', best.x + dx, best.z + dz)) return { x: best.x, z: best.z, notWalkable: [best.x + dx, best.z + dz] };
  g.sim.inventory.add('clay', 20);
  g.sim.inventory.add('timber', 20);
  g.sim.inventory.add('stone', 20);
  g.bot.teleport('g', best.x + 4.5, best.z + 8.5);
  g.bot.pose.facing = Math.PI;
  g.bot.following = true;
  g.chunks.markAll();
  return best;
});
if (!plot) {
  console.log('FAIL no open block of park lawn for edging');
  process.exit(1);
}
if (plot.notWalkable) {
  console.log(`FAIL the cleared park block still has a square Bloombot can't walk on: ${JSON.stringify(plot)}`);
  process.exit(1);
}
console.log('plot', JSON.stringify(plot));
await settle(1500);

const state = () =>
  run(() => {
    const g = window.solarbloom;
    return { edges: g.sim.edging.count(), clay: g.sim.inventory.count('clay'), timber: g.sim.inventory.count('timber'), stone: g.sim.inventory.count('stone'), saved: JSON.stringify(g.sim.state.edging ?? null), shown: g.edgingVis.previewShown };
  });
/** Where a point of the ground (cell units) is on screen. */
const screenOf = (x, z) =>
  run(([x, z]) => {
    const g = window.solarbloom;
    const t = g.sim.grid.get('g', Math.floor(x), Math.floor(z));
    const c = g.tileVec(t, 0.08);
    c.x += x - Math.floor(x) - 0.5;
    c.z += z - Math.floor(z) - 0.5;
    const v = g.camera.toScreen(c);
    return { x: v.x, y: v.y };
  }, [x, z]);
const hold = async () => {
  await run(() => { window.solarbloom.pointerAt = performance.now() + 600_000; });
};
const mouseTo = async (x, z) => {
  const s = await screenOf(x, z);
  await page.mouse.move(s.x, s.y, { steps: 4 });
  await hold();
  await frames(3);
  await settle(250);
};
/** A drag with the Place button from one point of the ground to another. */
const drag = async (a, b, shotName) => {
  await mouseTo(a[0], a[1]);
  await page.mouse.down();
  await frames(2);
  const s = await screenOf(b[0], b[1]);
  await page.mouse.move(s.x, s.y, { steps: 8 });
  await hold();
  await frames(4);
  await settle(300);
  if (shotName) await shot(shotName);
  await page.mouse.up();
  await frames(3);
  await settle(300);
};
const click = async (x, z) => {
  await mouseTo(x, z);
  await page.mouse.down();
  await frames(2);
  await page.mouse.up();
  await frames(3);
  await settle(250);
};
const tool = async (t) => {
  await run((t) => window.solarbloom.selectTool(t), t);
  await frames(3);
};
const fill = (on) => run((on) => { const g = window.solarbloom; if (g.fillOn !== on) g.toggleFill(); }, on);

const { x: X, z: Z } = plot;

// 1. Brick, one course: a press lays the edge nearest the pointer.
await run(() => { window.solarbloom.zoomStep = 1; });
await tool('edging:brick:1');
await page.waitForFunction(() => window.solarbloom.camera.building, null, { timeout: 60_000, polling: 100 }).catch(() => {});
await mouseTo(X + 1.5, Z + 1.1);
let s = await state();
check(s.shown === 1, `aiming shows the edge it would go on (${s.shown})`);
await shot('1-aim-one-edge.png');
await click(X + 1.5, Z + 1.1);
s = await state();
check(s.edges === 1 && s.clay === 19, `a press lays one length of brick, for a Clay (${s.edges} edges, ${s.clay} Clay)`);

// 2. Fill on: a drag from corner to corner lays a whole closed bed, 3 by 3 squares.
await fill(true);
await drag([X + 1, Z + 1], [X + 4, Z + 4], '2-drag-closed-bed.png');
s = await state();
check(s.edges === 12, `a Fill drag lays the bed's whole outline, 12 lengths (${s.edges})`);
check(s.clay === 17, `12 edges one brick high cost 3 Clay (${s.clay} left)`);
await fill(false);

// 3. The one-high tool over the bed does nothing; the two-high tool raises a side of it (3 edges: 15 in all, 4 Clay).
await drag([X + 1, Z + 1], [X + 4, Z + 1]);
s = await state();
check(!JSON.parse(s.saved).brick2 && s.clay === 17, `one high over one high lays nothing (${s.saved}, ${s.clay} Clay)`);
await tool('edging:brick:2');
await drag([X + 1, Z + 1], [X + 4, Z + 1]);
s = await state();
check(JSON.parse(s.saved).brick2?.length === 3 && s.clay === 16, `the two-high tool raises that side (${s.saved}, ${s.clay} Clay)`);

// 4. Timber two courses high: an L with one corner.
await tool('edging:timber:2');
await drag([X + 6, Z + 1], [X + 8, Z + 4], '3-drag-timber-L.png');
s = await state();
check(JSON.parse(s.saved).timber2?.length === 5, `a drag lays an L of timber, two courses (${s.saved})`);

// 5. Stone, one course: a straight run, paid in Stone (4 lengths, 1 Stone), then two courses (2 × 2 lengths, 1 more).
await tool('edging:stone:1');
await drag([X + 1, Z + 6], [X + 5, Z + 6]);
s = await state();
check(JSON.parse(s.saved).stone1?.length === 4 && s.stone === 19, `a straight run of stone, for a Stone (${s.saved}, ${s.stone} Stone)`);
await tool('edging:stone:2');
await drag([X + 1, Z + 7], [X + 3, Z + 7]);
s = await state();
check(s.stone === 18, `two lengths two courses high take one more Stone (${s.stone} left)`);
await run(() => window.solarbloom.selectTool('inspect'));
await settle(800);
await shot('4-build-view-all.png');

// 6. Picking up: Remove on a length takes its top course off, and a drag along a run picks it up.
const before = await state();
await tool('remove');
await mouseTo(X + 1.5, Z + 1.05);
await shot('5-remove-aim.png');
await click(X + 1.5, Z + 1.05);
s = await state();
check(JSON.parse(s.saved).brick2?.length === 2, `Remove takes the top course off a length (${s.saved})`);
await drag([X + 1, Z + 6], [X + 5, Z + 6]);
s = await state();
check(!JSON.parse(s.saved).stone1, `a Remove drag along the stone run picks it all up (${s.saved})`);
check(s.edges === before.edges - 4, `the rest stays (${s.edges} edges)`);
await run(() => window.solarbloom.selectTool('inspect'));

// 7. Bloombot steps over one course and is stopped by two.
const walk = (from, dx, secs) =>
  run(async ([from, dx, secs]) => {
    const g = window.solarbloom;
    g.bot.teleport('g', from[0], from[1]);
    const p = g.bot.pose;
    for (let i = 0; i < secs * 30; i++) g.bot.walker.move(p, dx / 30, 0);
    return { x: p.x, hop: g.sim.edging.hop(p.x, p.z) };
  }, [from, dx, secs]);
// the bed's west side (x = X + 1) is one course; walk in from the west
const over = await walk([X + 0.5, Z + 2.5], 1, 1.2);
check(over.x > X + 1.6, `Bloombot walks over one course into the bed (x ${over.x.toFixed(2)})`);
// the timber L (x = X + 8, two courses): walk at it from the west
const stop = await walk([X + 7.5, Z + 2.5], 1, 1.2);
check(stop.x < X + 8 - 0.2, `Bloombot is stopped by two courses (x ${stop.x.toFixed(2)})`);

// 8. The follow camera: the bed, the L and the run, as the player sees them.
await run(([x, z]) => {
  const g = window.solarbloom;
  g.bot.teleport('g', x + 4.5, z + 8.6);
  g.bot.pose.facing = Math.PI;
}, [X, Z]);
await settle(2500);
await shot('6-follow-camera.png');
await run(([x, z]) => {
  const g = window.solarbloom;
  g.bot.teleport('g', x + 0.4, z + 2.5);
  g.bot.pose.facing = Math.PI / 2;
}, [X, Z]);
await settle(2500);
await shot('7-follow-camera-bed.png');

// 9. Saved and loaded: the edging comes back as it was.
const saved = (await state()).saved;
await run(() => window.solarbloom.saveNow());
await settle(800);
await page.goto(gameUrl(base, { fresh: false }), { waitUntil: 'domcontentloaded' });
await waitForGame(page);
await settle(2500);
const after = await state();
check(after.saved === saved, `a loaded game has its edging back (${after.edges} edges)`);
await run(([x, z]) => {
  const g = window.solarbloom;
  g.bot.teleport('g', x + 4.5, z + 8.6);
  g.bot.pose.facing = Math.PI;
}, [X, Z]);
await settle(2500);
await shot('8-after-load.png');

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
server?.httpServer.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
