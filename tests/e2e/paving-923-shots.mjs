// #923: review shots of the 32 paving styles #923 adds, the no-grid check by eye. Each style is laid on open ground
// (half restored, half dead) as a 6 x 5 patch with a bent run leading off it, and photographed from the build view
// (looking down: squares meeting must not show a line) and from the follow camera behind bloombot. The patch styles
// get the shapes they're for: the rings a 9 x 9 plaza, the stripe a path 5 wide (stripe down its middle) beside one
// 2 wide (plain), the brick-edged gravel a bed with a bend in its outline. LOWSUN=1 adds a low-sun shot of each
// (the relief); ONLY=stone-rosette,cobble-fans picks styles.
//
//   BASE=http://localhost:5173 GPU=1 node tests/e2e/paving-923-shots.mjs [outDir]    (against a running dev server)
//   node tests/e2e/paving-923-shots.mjs [outDir]                                     (after `vite build`)
// Run it through the heavy-job lock (bash ~/.solarbloom/heavy.sh "923: paving shots" node tests/e2e/paving-923-shots.mjs).
// Locked styles are opened and laying made free for the shots only. Prints what each shot shows and how many squares
// each style laid; fails on page errors or a style that laid nothing.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const out = process.argv[2] ?? 'docs/review/paving-923';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4300 + Math.floor(Math.random() * 300), strictPort: false }, logLevel: 'silent' });
const base = process.env.BASE ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(240_000);
const run = (fn, arg) => page.evaluate(fn, arg);

/** #923's styles in build-menu order (data/groundPaving MORE_PAVING; tests/ground-paving checks there are 32). */
const STYLES = [
  'market-slabs', 'grey-flagstones', 'rose-flagstones', 'blue-flagstones', 'worn-limestone', 'mossy-flags', 'river-mosaic', 'pebble-rounds', 'marble-chequer',
  'red-running-bond', 'cream-running-bond', 'reclaimed-brick', 'charcoal-stack-bond', 'cream-soldier-bond', 'red-pinwheel', 'charcoal-pinwheel',
  'small-mosaic', 'hex-tiles', 'fish-scale', 'star-and-cross', 'blue-white-tiles', 'garden-terracotta',
  'boardwalk', 'log-rounds', 'railway-sleepers',
  'stepping-moss', 'stones-in-grass', 'brick-edged-gravel', 'striped-setts',
  'stone-rosette', 'brick-circles', 'cobble-fans',
];

async function shot(name, what) {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE ?? 2500));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 180_000 });
  console.log(`shot ${name}.jpg: ${what}`);
}

await startGame(page, base, { query: `gfx=${process.env.GFX ?? 'high'}` });
await page.addStyleTag({ content: '#toasts, .toast, #fail, #obj, #minimap, #dock, #res, #prompt { display: none !important; }' });
const TIME = { noon: 0.3, low: 0.6 };
const at = (f) =>
  run((f) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
  }, f);
await at(TIME.noon);

// every style open and laying free, for the shots only
await run(() => {
  const p = window.solarbloom.sim.paths;
  p.isOpen = () => true;
  p.cost = { short: () => undefined, pay: () => {}, refund: () => {} };
});

// open ground: the most free squares in a block near bloombot, its left half restored, its right half left dead
const area = await run(() => {
  const g = window.solarbloom;
  const s = g.sim;
  const W = 28, D = 22;
  const free = (x, z, lv) => {
    const t = s.grid.get('g', x, z);
    return !!t && !t.blocked && !t.occupantId && !t.ramp && !t.prop && ['lawn', 'clay', 'litter', 'sand', undefined].includes(t.feature) && t.level === lv && s.areas.fog(s.areas.map.areaOfCell(x, z)) !== 'hidden';
  };
  const bx = Math.floor(g.bot.pose.x), bz = Math.floor(g.bot.pose.z);
  let best;
  for (let z0 = bz - 60; z0 < bz + 60; z0 += 2)
    for (let x0 = bx - 60; x0 < bx + 60; x0 += 2) {
      const t0 = s.grid.get('g', x0 + 5, z0 + 5);
      if (!t0) continue;
      let n = 0;
      for (let z = z0; z < z0 + D; z += 2) for (let x = x0; x < x0 + W; x += 2) if (free(x, z, t0.level)) n++;
      if (!best || n > best.n) best = { x: x0, z: z0, n, lv: t0.level };
    }
  for (let z = best.z; z < best.z + D; z++)
    for (let x = best.x; x < best.x + W / 2; x++) {
      const t = s.grid.get('g', x, z);
      if (!t || !free(x, z, best.lv)) continue;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = Math.max(1, t.bloom ?? 1);
      s.grid.touch(t);
    }
  return { ...best, W, D };
});
console.log('open ground', area);

const lay = (cells, style) =>
  run(([cells, style]) => {
    const g = window.solarbloom;
    let n = 0;
    for (const [x, z] of cells) if (g.sim.paths.lay(style, 'g', x, z)) n++;
    g.chunks.markAll();
    return n;
  }, [cells, style]);
const lift = (cells) =>
  run((cells) => {
    const g = window.solarbloom;
    for (const [x, z] of cells) g.sim.paths.lift(x, z);
    g.chunks.markAll();
  }, cells);

const X = area.x, Z = area.z;
const mid = X + area.W / 2; // where restored meets dead
const block = (x0, z0, w, d) => Array.from({ length: w * d }, (_, i) => [x0 + (i % w), z0 + Math.floor(i / w)]);
const runOf = (x0, z0, n, dx = 1, dz = 0) => Array.from({ length: n }, (_, i) => [x0 + i * dx, z0 + i * dz]);

/** The shape each style is laid in, and where the camera looks. */
function shapeOf(id) {
  if (id === 'stone-rosette' || id === 'brick-circles') return { cells: block(mid - 4, Z + 4, 9, 9), focus: [mid, Z + 8], what: 'a 9 x 9 plaza: the medallion in its middle, rings round it' };
  if (id === 'striped-setts') return { cells: [...block(mid - 6, Z + 4, 12, 5), ...block(mid - 6, Z + 12, 12, 2)], focus: [mid, Z + 8], what: 'a path 5 wide (brick stripe down its middle) and one 2 wide (plain setts)' };
  if (id === 'brick-edged-gravel') return { cells: [...block(mid - 5, Z + 4, 8, 4), ...block(mid, Z + 8, 3, 4)], focus: [mid, Z + 7], what: 'a gravel bed with a bend in its outline, the brick kerb all round' };
  // a 6 x 5 patch across restored and dead ground, and a bent run off it
  return { cells: [...block(mid - 3, Z + 4, 6, 5), ...runOf(mid + 3, Z + 6, 4), ...runOf(mid + 6, Z + 7, 3, 0, 1), ...runOf(mid + 7, Z + 9, 3)], focus: [mid + 1, Z + 7], what: 'a 6 x 5 patch across restored and dead ground, and a bent run off it' };
}

async function standAt(fx, fz) {
  await run(([x, z]) => {
    const g = window.solarbloom;
    g.hud.setTool('inspect');
    g.bot.following = true;
    g.bot.teleport('g', x, z + 5);
    g.bot.pose.x = x + 0.5;
    g.bot.pose.z = z + 5.5;
    g.bot.pose.facing = -Math.PI / 2;
    g.camera.turnTo(0, true);
  }, [fx, fz]);
}

const ONLY = process.env.ONLY?.split(',');
const laid = {};
for (const [i, id] of STYLES.entries()) {
  if (ONLY && !ONLY.includes(id)) continue;
  const s = shapeOf(id);
  laid[id] = await lay(s.cells, id);
  const name = `${String(i + 1).padStart(2, '0')}-${id}`;
  await standAt(...s.focus);
  await shot(`${name}-follow`, `${id}: ${s.what}, from the follow camera`);
  await run((id) => window.solarbloom.hud.setTool(`ground:${id}`), id);
  await page.mouse.move(40, 40);
  await shot(`${name}-above`, `${id}: ${s.what}, from the build view above (no line where squares meet)`);
  await run(() => window.solarbloom.hud.setTool('inspect'));
  if (process.env.LOWSUN) {
    await at(TIME.low);
    await standAt(...s.focus);
    await shot(`${name}-low-sun`, `${id} in low late-afternoon sun (the relief)`);
    await at(TIME.noon);
  }
  await lift(s.cells);
}

console.log('squares laid', Object.entries(laid).map(([id, n]) => `${id}:${n}`).join(' '));
const none = Object.entries(laid).filter(([, n]) => !n).map(([id]) => id);
if (none.length) console.log(`LAID NOTHING: ${none.join(', ')}`);
if (errors.length) console.log('PAGE ERRORS\n' + errors.join('\n'));
await browser.close();
await server?.close();
process.exit(errors.length || none.length ? 1 : 0);
