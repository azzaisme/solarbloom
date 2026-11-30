// #915: ground you lay, in its types and styles. Plays the catalogue the way a player does: the build menu's Ground
// (its types slide in, then a type's styles, each with a thumbnail), a style taken into Bloombot's hands, a run laid
// by dragging, a patch filled, other types laid beside it, a square lifted with Remove, the game saved and loaded, and
// an old save (footpath and grass lists, from before styles) loaded into its default styles. Review shots, from the
// build view and from the follow camera, go to docs/review/ground-catalogue/.
//
//   npm run test:ground-catalogue                                        (builds, then serves the build)
//   BASE=http://localhost:5173 node tests/e2e/ground-catalogue.e2e.mjs    (against a running dev server)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame, waitForGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/ground-catalogue';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4201, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4201';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));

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
const drawn = async () => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 60_000 }).catch(() => {});
  await settle(400);
};
const shot = async (file) => {
  await page.screenshot({ path: `${out}/${file}`, timeout: 180_000 });
  console.log('shot', file);
};
const screenOf = (x, z) =>
  run(([x, z]) => {
    const g = window.solarbloom;
    const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', x, z), 0.1));
    return { x: v.x, y: v.y };
  }, [x, z]);
/** Holds the mouse on one square and drags to another (a run, or with Fill on a patch), then lets go. */
const drag = async (from, to) => {
  let s = await screenOf(from.x, from.z);
  await page.mouse.move(s.x, s.y);
  await frames(2);
  await page.mouse.down();
  s = await screenOf(to.x, to.z);
  await page.mouse.move(s.x, s.y, { steps: 8 });
  await settle(500);
  await page.mouse.up();
  await drawn();
};
const styleAt = (x, z) => run(([x, z]) => window.solarbloom.sim.paths.styleAt(x, z) ?? null, [x, z]);
const tileOf = (x, z) => run(([x, z]) => { const t = window.solarbloom.sim.grid.get('g', x, z); return { feature: t.feature ?? 'lawn', laid: t.laid ?? null, style: t.laidStyle ?? null }; }, [x, z]);
const isOpen = () => run(() => !!document.querySelector('#buildMenu.open'));
const inHand = () => run(() => window.solarbloom.hud.currentTool);
/** Opens the build menu on Ground's type `type` and takes the style `id` from it. */
const takeStyle = async (type, tool, shotName) => {
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open', { timeout: 60_000 });
  await settle(400);
  await page.click('#bmk-paths');
  await page.waitForSelector(`#buildMenu.open #bmg-${type}`, { timeout: 60_000 });
  await page.click(`#buildMenu.open #bmg-${type}`);
  await page.waitForSelector(`#buildMenu.open [data-tool="${tool}"]`, { timeout: 60_000 });
  await page.hover(`#buildMenu.open [data-tool="${tool}"]`);
  await settle(500);
  if (shotName) await shot(shotName);
  await page.click(`#buildMenu.open [data-tool="${tool}"]`);
  const took = await page.waitForFunction((t) => window.solarbloom.hud.currentTool === t && !document.querySelector('#buildMenu.open'), tool, { timeout: 60_000, polling: 200 }).then(() => true).catch(() => false);
  check(took, `the build menu finds ${tool} under Ground › ${type} and puts it in hand`);
  await settle(600);
};

await startGame(page, base);
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });

// Green, open park ground, Bloombot beside a block of open lawn 6 squares by 3.
const home = await run(() => {
  const g = window.solarbloom;
  for (const t of g.sim.areas.tiles('park')) {
    if (t.blocked || t.feature === 'water') continue;
    t.ground = 'restored';
    t.pollution = 0;
    t.bloom = Math.max(1, t.bloom);
    g.sim.grid.touch(t);
  }
  g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
  // #925: laying costs (paving and gravel Stone, farm soil Compost, 1 for every 4 squares)
  g.sim.inventory.add('stone', 30);
  g.sim.inventory.add('compost', 30);
  // open ground the ground can go on (lawn, bare earth, litter or sand: every new game is seeded afresh, and the
  // park's own lawns are small pockets), nearest the park's middle first
  const open = (x, z) => {
    const t = g.sim.grid.get('g', x, z);
    return !!t && !t.occupantId && !g.cozy.plotUnder('g', x, z, 1) && !g.sim.paths.layProblem('garden-slabs', 'g', x, z);
  };
  let best;
  let bestD = Infinity;
  for (let z = -40; z < 50; z++)
    for (let x = -40; x < 50; x++) {
      const d = Math.abs(x - 5) + Math.abs(z - 5);
      if (d >= bestD) continue;
      let ok = true;
      for (let dz = 0; dz < 3 && ok; dz++) for (let dx = 0; dx < 6 && ok; dx++) ok = open(x + dx, z + dz);
      if (ok) {
        best = { x, z };
        bestD = d;
      }
    }
  if (best) for (let dz = -2; dz < 6; dz++) for (let dx = -2; dx < 8; dx++) {
    const t = g.sim.grid.get('g', best.x + dx, best.z + dz);
    if (t && !t.blocked && t.feature !== 'water') { t.ground = 'restored'; t.pollution = 0; t.bloom = Math.max(1, t.bloom); g.sim.grid.touch(t); }
  }
  if (!best) return null;
  best.under = g.sim.grid.get('g', best.x + 5, best.z).feature ?? 'lawn';
  g.bot.teleport('g', best.x + 3, best.z + 4);
  g.bot.pose.facing = Math.PI / 2;
  g.bot.following = true;
  g.chunks.markAll();
  return best;
});
if (!home) {
  console.log('FAIL no open block of lawn to lay ground on');
  process.exit(1);
}
console.log('open block', JSON.stringify(home));
await settle(1500);
const a = home;

// 1. The build menu: Ground slides in its four types (each with a thumbnail), and each type its styles.
await page.keyboard.press('KeyQ');
await page.waitForSelector('#buildMenu.open', { timeout: 60_000 });
await settle(400);
await page.click('#bmk-paths');
await page.waitForSelector('#buildMenu.open #bmg-paving', { timeout: 60_000 });
await settle(500);
const types = await run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => ({ id: g.dataset.group, name: g.querySelector('.bm-rnm').textContent, thumb: !!g.querySelector('.bm-thumb') })));
check(JSON.stringify(types.map((t) => t.name)) === JSON.stringify(['Paving', 'Sand and gravel', 'Farm soil', 'Grass']), `Ground's types: ${types.map((t) => t.name).join(', ')}`);
check(types.every((t) => t.thumb), 'each type shows a thumbnail');
await shot('1-ground-types.png');
for (const t of types) {
  await page.click(`#buildMenu.open #bmg-${t.id}`);
  await settle(500);
  const styles = await run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => ({ tool: c.dataset.tool, thumb: !!c.querySelector('.bm-thumb') || c.classList.contains('locked') || c.dataset.tool === 'road' })));
  check(styles.length >= 1 && styles.every((s) => s.thumb), `${t.name} slides in its styles, each with a thumbnail: ${styles.map((s) => s.tool).join(', ')}`);
  await shot(`2-styles-${t.id}.png`);
}
// Esc steps back a level at a time (pieces, types, kinds) and then shuts it; one more would open the pause menu
let escs = 0;
for (; escs < 4 && (await isOpen()); escs++) {
  await page.keyboard.press('Escape');
  await settle(300);
}
check(!(await isOpen()) && escs >= 2, `Esc steps back out and shuts the menu (${escs} presses)`);
check(await run(() => !document.querySelector('#menu.open, #menu:not([hidden])')), 'and the pause menu stays shut');

// 2. Garden slabs: one press lays a square, a drag lays a run.
await takeStyle('paving', 'ground:garden-slabs', '3-garden-slabs-detail.png');
let s = await screenOf(a.x, a.z);
await page.mouse.move(s.x, s.y);
await frames(2);
await page.mouse.down();
await page.mouse.up();
await settle(600);
check(JSON.stringify(await tileOf(a.x, a.z)) === JSON.stringify({ feature: 'paving', laid: 'paving', style: 'garden-slabs' }), `a press lays one square of garden slabs (${JSON.stringify(await tileOf(a.x, a.z))})`);
await drag({ x: a.x, z: a.z }, { x: a.x + 5, z: a.z });
const run1 = await run(([a]) => [0, 1, 2, 3, 4, 5].map((d) => window.solarbloom.sim.paths.styleAt(a.x + d, a.z)), [a]);
check(run1.every((v) => v === 'garden-slabs'), `a drag lays a run of six (${run1.join(', ')})`);
await shot('4-run-laid.png');

// 3. Park gravel, Fill on: a patch below the run.
await takeStyle('sand', 'ground:park-gravel');
await page.keyboard.press('KeyF');
await settle(300);
check(await run(() => window.solarbloom.fillOn), 'F turns Fill on');
await drag({ x: a.x, z: a.z + 1 }, { x: a.x + 2, z: a.z + 2 });
const patch = await run(([a]) => { const out = []; for (let dz = 1; dz <= 2; dz++) for (let dx = 0; dx <= 2; dx++) out.push(window.solarbloom.sim.paths.styleAt(a.x + dx, a.z + dz)); return out; }, [a]);
check(patch.every((v) => v === 'park-gravel'), `with Fill on a 3 by 2 patch of gravel is laid (${patch.join(', ')})`);
check(JSON.stringify(await tileOf(a.x, a.z + 1)) === JSON.stringify({ feature: 'sand', laid: 'sand', style: 'park-gravel' }), 'gravel is sand underfoot');
await page.keyboard.press('KeyF');
await settle(200);

// 4. Farm soil beside it, a run of three; then a gravel square laid over a slab swaps it.
await takeStyle('soil', 'ground:farm-soil');
await drag({ x: a.x + 3, z: a.z + 1 }, { x: a.x + 5, z: a.z + 1 });
check(JSON.stringify(await tileOf(a.x + 4, a.z + 1)) === JSON.stringify({ feature: 'clay', laid: 'soil', style: 'farm-soil' }), `farm soil laid (${JSON.stringify(await tileOf(a.x + 4, a.z + 1))})`);
await shot('5-three-types.png');

// 5. Remove lifts one square, and the ground the seed made comes back.
const seedFeature = home.under;
await page.keyboard.press('KeyX');
await settle(300);
s = await screenOf(a.x + 5, a.z);
await page.mouse.move(s.x, s.y);
await frames(2);
await page.mouse.down();
await page.mouse.up();
await drawn();
const lifted = await tileOf(a.x + 5, a.z);
check(lifted.laid === null && lifted.style === null && lifted.feature === seedFeature, `Remove lifts a slab and the ground under it is back (${lifted.feature})`);

// 6. Put the tools away: the follow camera on the new ground.
await page.keyboard.press('Escape');
await drawn();
await settle(1800);
const down = await run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building }));
check(!down.build, `out of build mode, the chase view is back (pitch ${down.pitch.toFixed(0)}°)`);
await shot('6-follow-camera.png');

// 7. Saved and loaded: every square comes back in its style.
const before = await run(() => JSON.stringify(window.solarbloom.sim.state.laid));
check(/garden-slabs/.test(before) && /park-gravel/.test(before) && /farm-soil/.test(before) && !/footpath/.test(before), `the save lists squares by style (${before.slice(0, 120)}…)`);
await run(() => window.solarbloom.saveNow());
await page.goto(`${base}/?slot=1`, { waitUntil: 'domcontentloaded' });
await waitForGame(page);
await run(() => window.solarbloom.pause?.clear?.('blur'));
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });
const after = await run(() => JSON.stringify(window.solarbloom.sim.state.laid));
check(after === before, 'loaded: the same squares in the same styles');
check(JSON.stringify(await tileOf(a.x + 1, a.z + 2)) === JSON.stringify({ feature: 'sand', laid: 'sand', style: 'park-gravel' }), 'and on the ground: gravel is gravel again');
await run(([a]) => { const g = window.solarbloom; g.bot.teleport('g', a.x + 3, a.z + 4); g.bot.pose.facing = Math.PI / 2; g.bot.following = true; g.chunks.markAll(); }, [a]);
await drawn();
await settle(1500);
await shot('7-loaded.png');

// 8. An old save: footpath and grass lists from before styles load as garden slabs and lawn; roads stay roads.
const old = await run(([a]) => {
  const g = window.solarbloom;
  for (const k of Object.keys(g.sim.state.laid ?? {})) for (const q of [...g.sim.state.laid[k]]) g.sim.paths.lift(...q.split(',').map(Number));
  const paved = g.sim.areas.tiles('park').find((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp && !g.sim.paths.layProblem('park-lawn', 'g', t.x, t.z));
  g.sim.state.laid = { footpath: [`${a.x},${a.z}`, `${a.x + 1},${a.z}`, `${a.x + 2},${a.z}`].sort(), road: [`${a.x},${a.z + 2}`] };
  if (paved) g.sim.state.laid.grass = [`${paved.x},${paved.z}`];
  g.saveNow();
  return { paved: paved ? { x: paved.x, z: paved.z } : null, laid: JSON.stringify(g.sim.state.laid) };
}, [a]);
console.log('old save', old.laid);
await page.goto(`${base}/?slot=1`, { waitUntil: 'domcontentloaded' });
await waitForGame(page);
await run(() => window.solarbloom.pause?.clear?.('blur'));
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });
check(JSON.stringify(await tileOf(a.x + 1, a.z)) === JSON.stringify({ feature: 'paving', laid: 'paving', style: 'garden-slabs' }), `an old footpath loads as garden slabs (${JSON.stringify(await tileOf(a.x + 1, a.z))})`);
check(JSON.stringify(await tileOf(a.x, a.z + 2)) === JSON.stringify({ feature: 'road', laid: 'road', style: null }), 'an old road stays a road');
if (old.paved) check(JSON.stringify(await tileOf(old.paved.x, old.paved.z)) === JSON.stringify({ feature: 'lawn', laid: 'grass', style: 'park-lawn' }), 'old grass loads as the starting lawn');
const migrated = await run(() => window.solarbloom.sim.state.laid);
check(!('footpath' in migrated) && !('grass' in migrated) && migrated['garden-slabs']?.length === 3, `the save is written in the new form (${JSON.stringify(migrated)})`);
check((await styleAt(a.x + 2, a.z)) === 'garden-slabs', 'LaidPaths.styleAt reads it');
// lifts as ever
check(await run(([a]) => window.solarbloom.sim.paths.lift(a.x, a.z), [a]), 'an old footpath square lifts');
await run(([a]) => { const g = window.solarbloom; g.bot.teleport('g', a.x + 3, a.z + 4); g.bot.pose.facing = Math.PI / 2; g.bot.following = true; g.chunks.markAll(); }, [a]);
await drawn();
await settle(1500);
await shot('8-old-save-loaded.png');

await browser.close();
await server?.httpServer?.close();
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
