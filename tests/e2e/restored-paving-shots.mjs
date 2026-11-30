// #921: review shots of restored world paving. For the Old Market and two other regions (Clock Plaza, Mast Row) it
// opens the region, then photographs its paving from the follow camera three times: dead (the worn look), half
// restored (the swap spreading square by square: the west half clean, the east half still worn), and fully restored
// (the region's own clean style). REGIONS=oldMarket,clockPlaza picks regions.
//
//   BASE=http://localhost:5173 GPU=1 node tests/e2e/restored-paving-shots.mjs [outDir]   (against a running dev server)
//   node tests/e2e/restored-paving-shots.mjs [outDir]                                    (after `vite build`)
// Run it through the heavy-job lock (bash ~/.solarbloom/heavy.sh "921: restored paving shots" ...).
// Prints what each shot shows and the styles read from the game; fails on page errors, or when a restored square
// doesn't take its region's style, or a dead one isn't left worn.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/921';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4300 + Math.floor(Math.random() * 300), strictPort: false }, logLevel: 'silent' });
const base = process.env.BASE ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
const wrong = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(240_000);
const run = (fn, arg) => page.evaluate(fn, arg);

async function shot(name, what) {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE ?? 2500));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 180_000 });
  console.log(`shot ${name}.jpg: ${what}`);
}

await startGame(page, base, { query: `gfx=${process.env.GFX ?? 'high'}` });
await page.addStyleTag({ content: '#toasts, .toast, #fail, #obj, #minimap, #dock, #res, #prompt { display: none !important; }' });
await run(() => {
  const s = window.solarbloom.sim;
  s.weather.forceForTest('sunny', 1e9);
  (s.state.clock ??= { offset: 0 }).offset += (0.3 - s.clock.dayFraction()) * 2880; // noon
  s.lights.dark = s.power.sky().dark;
});

// what each region turns to (data/restoredPaving)
const REGIONS = { oldMarket: 'market-slabs', clockPlaza: 'granite-setts', mastRow: 'herringbone-brick' };
const pick = process.env.REGIONS?.split(',') ?? Object.keys(REGIONS);

/** Opens a region (revealed, unsealed) and lists its open paving squares, west to east. */
const open = (id) =>
  run((id) => {
    const g = window.solarbloom;
    const s = g.sim;
    s.areas.reveal(id);
    if (s.state.areas[id]) s.state.areas[id].sealed = false;
    const cells = s.areas
      .tiles(id)
      .filter((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp && s.areas.areaOf(t) === id)
      .map((t) => [t.x, t.z]);
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [lx, lz] = s.areas.info(id).landmark;
    g.chunks.markAll();
    return { cells, landmark: [lx, lz] };
  }, id);

/** Restores squares as a pulse does (RestorationSystem.complete), so the swap goes the game's own way. */
const restore = (cells) =>
  run((cells) => {
    const g = window.solarbloom;
    for (const [x, z] of cells) {
      const t = g.sim.grid.get('g', x, z);
      if (t && t.ground !== 'restored') g.sim.restoration.complete(t, 'pulse');
    }
    g.chunks.markAll();
  }, cells);

/** The style the renderer gives each square (ChunkRenderer.styleFor), and its ground. */
const styles = (cells) =>
  run((cells) => {
    const g = window.solarbloom;
    const r = g.chunks;
    r.surfMemo?.clear(); // its lookups are memoised per chunk build
    return cells.map(([x, z]) => {
      const t = g.sim.grid.get('g', x, z);
      const st = r.styleFor(t);
      return { x, z, ground: t.ground, style: st?.id };
    });
  }, cells);

async function standAt(fx, fz) {
  await run(([x, z]) => {
    const g = window.solarbloom;
    g.hud.setTool('inspect');
    g.bot.following = true;
    g.bot.teleport('g', x, z + 4);
    g.bot.pose.x = x + 0.5;
    g.bot.pose.z = z + 4.5;
    g.bot.pose.facing = -Math.PI / 2;
    g.camera.turnTo(0, true);
  }, [fx, fz]);
}

for (const id of pick) {
  const want = REGIONS[id];
  const { cells, landmark } = await open(id);
  if (!cells.length) {
    wrong.push(`${id}: no open paving found`);
    continue;
  }
  // the paving nearest the landmark, so the camera looks at the place's heart
  const near = cells.filter(([x, z]) => Math.abs(x - landmark[0]) < 9 && Math.abs(z - landmark[1]) < 9);
  const here = near.length ? near : cells;
  const fx = landmark[0] + 1, fz = landmark[1] + 3;
  await standAt(fx, fz);
  await shot(`${id}-1-dead`, `${id}: dead paving, the worn look`);
  const dead = await styles(here);
  for (const s of dead) if (s.ground !== 'restored' && s.style) wrong.push(`${id} ${s.x},${s.z} is dead but wears ${s.style}`);
  // the west half of the place restored: the swap spreads with the restoration
  await restore(here.filter(([x]) => x <= fx));
  await standAt(fx, fz);
  await shot(`${id}-2-half`, `${id}: the west half restored (${want}), the east half still worn`);
  await restore(cells);
  await standAt(fx, fz);
  await shot(`${id}-3-restored`, `${id}: all restored, ${want}`);
  const after = await styles(here);
  const off = after.filter((s) => s.style !== want);
  if (off.length) wrong.push(`${id}: ${off.length} of ${after.length} restored squares wear ${[...new Set(off.map((s) => s.style))].join('/')} not ${want}`);
  console.log(`${id}: ${cells.length} paving squares, ${here.length} by the landmark, all ${want}: ${!off.length}`);
}

if (errors.length) console.log('PAGE ERRORS\n' + errors.join('\n'));
if (wrong.length) console.log('WRONG\n' + wrong.join('\n'));
await browser.close();
await server?.close();
process.exit(errors.length || wrong.length ? 1 : 0);
