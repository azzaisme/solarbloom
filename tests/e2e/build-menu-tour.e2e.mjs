// #915: a play-through of the whole build menu (#910's levels with Ground on them): every kind, every group or ground
// type, the first open piece of each kind taken and placed in the build view, then the follow camera on what was
// built. Review shots go to docs/review/build-menu-tour/ (or argv[2]).
//
//   BASE=http://localhost:5173 GPU=1 node tests/e2e/build-menu-tour.e2e.mjs    (against a running dev server)
//   node tests/e2e/build-menu-tour.e2e.mjs                                     (serves the build)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/build-menu-tour';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4237, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4237';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); errors.push(e.message); });
const run = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 600) => page.waitForTimeout(ms);
const shot = async (f) => { await page.screenshot({ path: `${out}/${f}`, timeout: 120_000 }); console.log('shot', f); };
const isOpen = () => run(() => !!document.querySelector('#buildMenu.open'));
const openMenu = async () => {
  for (let i = 0; i < 3 && !(await isOpen()); i++) { await page.keyboard.press('KeyQ'); await settle(700); }
  if (!(await isOpen())) throw new Error('the build menu did not open');
};
const closeMenu = async () => { for (let i = 0; i < 4 && (await isOpen()); i++) { await page.keyboard.press('Escape'); await settle(300); } };

await startGame(page, base, { slot: 3 });
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });
const home = await run(() => {
  const g = window.solarbloom;
  for (const t of g.sim.areas.tiles('park')) {
    if (t.blocked || t.feature === 'water') continue;
    t.ground = 'restored'; t.pollution = 0; t.bloom = Math.max(1, t.bloom); g.sim.grid.touch(t);
  }
  g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
  const open = (x, z) => { const t = g.sim.grid.get('g', x, z); return !!t && !t.occupantId && !g.cozy.plotUnder('g', x, z, 1) && !g.sim.paths.layProblem('garden-slabs', 'g', x, z); };
  let best, bd = 1e9;
  for (let z = -40; z < 50; z++) for (let x = -40; x < 50; x++) {
    let ok = true;
    for (let dz = 0; dz < 3 && ok; dz++) for (let dx = 0; dx < 8 && ok; dx++) ok = open(x + dx, z + dz);
    const d = Math.abs(x - 5) + Math.abs(z - 5);
    if (ok && d < bd) { best = { x, z }; bd = d; }
  }
  if (!best) return null;
  for (let dz = -2; dz < 6; dz++) for (let dx = -2; dx < 10; dx++) { const t = g.sim.grid.get('g', best.x + dx, best.z + dz); if (t && !t.blocked && t.feature !== 'water') { t.ground = 'restored'; t.pollution = 0; t.bloom = Math.max(1, t.bloom); g.sim.grid.touch(t); } }
  g.bot.teleport('g', best.x + 4, best.z + 4); g.bot.pose.facing = Math.PI / 2; g.bot.following = true; g.chunks.markAll();
  return best;
});
if (!home) throw new Error('no open block');
await settle(1500);
const screenOf = (x, z) => run(([x, z]) => { const g = window.solarbloom; const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', x, z), 0.1)); return { x: v.x, y: v.y }; }, [x, z]);

await openMenu();
const kinds = await run(() => [...document.querySelectorAll('#buildMenu [data-kind]')].map((k) => k.dataset.kind));
console.log('kinds', kinds.join(', '));
const taken = [];
let n = 0;
for (const kind of kinds) {
  await openMenu();
  await page.click(`#buildMenu [data-kind="${kind}"]`);
  await settle(700);
  const groups = await run(() => [...document.querySelectorAll('#buildMenu.open [data-group]')].map((e) => e.dataset.group));
  const pieces = async () => run(() => [...document.querySelectorAll('#buildMenu.open #bmPieces [data-tool]')].map((e) => ({ tool: e.dataset.tool, locked: e.classList.contains('locked') || e.classList.contains('short') })));
  let open = null;
  if (groups.length) {
    console.log(`${kind}: groups ${groups.join(', ')}`);
    for (const gr of groups) {
      await page.click(`#buildMenu.open [data-group="${gr}"]`);
      await settle(600);
      const ps = await pieces();
      console.log(`  ${gr}: ${ps.map((p) => p.tool + (p.locked ? ' (locked)' : '')).join(', ')}`);
      await shot(`${String(++n).padStart(2, '0')}-${kind}-${gr}.png`);
      open ??= ps.find((p) => !p.locked)?.tool ?? null;
    }
    // take the first open piece from the first group that has one
    for (const gr of groups) {
      await page.click(`#buildMenu.open [data-group="${gr}"]`);
      await settle(500);
      const ps = await pieces();
      const p = ps.find((q) => !q.locked);
      if (p) { open = p.tool; break; }
    }
  } else {
    const ps = await pieces();
    console.log(`${kind}: ${ps.map((p) => p.tool + (p.locked ? ' (locked)' : '')).join(', ')}`);
    await shot(`${String(++n).padStart(2, '0')}-${kind}.png`);
    open = ps.find((p) => !p.locked)?.tool ?? null;
  }
  if (!open) { console.log(`  nothing open to take in ${kind}`); await closeMenu(); continue; }
  await page.click(`#buildMenu.open [data-tool="${open}"]`);
  const took = await page.waitForFunction((t) => window.solarbloom.hud.currentTool === t && !document.querySelector('#buildMenu.open'), open, { timeout: 20_000, polling: 200 }).then(() => true).catch(() => false);
  console.log(`  ${took ? 'took' : 'COULD NOT TAKE'} ${open}`);
  if (!took) { await closeMenu(); continue; }
  await settle(600);
  const spot = { x: home.x + (taken.length % 4) * 2, z: home.z + (taken.length < 4 ? 0 : 2) };
  const s = await screenOf(spot.x, spot.z);
  await page.mouse.move(s.x, s.y); await settle(500);
  await shot(`${String(++n).padStart(2, '0')}-${kind}-hologram.png`);
  await page.mouse.down(); await page.mouse.up(); await settle(800);
  const placed = await run(([x, z]) => { const t = window.solarbloom.sim.grid.get('g', x, z); return !!(t.occupantId || t.laid); }, [spot.x, spot.z]);
  console.log(`  ${placed ? 'placed' : 'NOT PLACED'} ${open} at ${spot.x},${spot.z}`);
  taken.push({ kind, tool: open, placed });
  await page.keyboard.press('Escape'); await settle(600);
}
await closeMenu();
// leave build view and look from the follow camera
for (let i = 0; i < 3 && (await run(() => window.solarbloom.camera.building)); i++) { await page.keyboard.press('Escape'); await settle(700); }
await run(() => document.querySelector('#menu.open') && window.solarbloom.doAction?.('menu'));
await run(([h]) => { const g = window.solarbloom; g.bot.teleport('g', h.x + 4, h.z + 5); g.bot.pose.facing = Math.PI / 2; g.bot.following = true; g.chunks.markAll(); }, [home]);
await settle(2500);
await shot(`${String(++n).padStart(2, '0')}-follow-camera.png`);
console.log('taken', JSON.stringify(taken));
console.log(errors.length ? `PAGE ERRORS ${errors.length}` : 'no page errors');
const failed = taken.filter((t) => !t.placed).length + errors.length;
await browser.close();
await server?.close();
console.log(failed ? `${failed} problem(s)` : 'all placed, no page errors');
process.exit(failed ? 1 : 0);
