// #916: review shots of laid paving. Lays the Done-when shapes on open ground (half of it restored, half dead, so a
// path crossing both shows whether it looks the same on any ground), then photographs each from the build view
// (looking down) and from the follow camera behind bloombot, plus the run of 10 at night. With STYLES=1 it also lays
// a bent run of each paving style, at noon and in low sun (for the relief). ONLY=run-10,night picks shapes.
//
//   BASE=http://localhost:5173 GPU=1 node tests/e2e/paving-shots.mjs [outDir]    (against a running dev server)
//   node tests/e2e/paving-shots.mjs [outDir]                                     (after `vite build`)
// Run it through the heavy-job lock (bash ~/.solarbloom/heavy.sh "916: paving shots" node tests/e2e/paving-shots.mjs).
// Prints what each shot shows and a few numbers read from the game; fails on page errors.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/paving-916';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4300 + Math.floor(Math.random() * 300), strictPort: false }, logLevel: 'silent' });
const base = process.env.BASE ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(240_000);
const run = (fn, arg) => page.evaluate(fn, arg);

/** A still view: the ground redrawn, the camera settled, then the picture. */
async function shot(name, what) {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE ?? 2500));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 180_000 });
  console.log(`shot ${name}.jpg: ${what}`);
}

await startGame(page, base, { query: `gfx=${process.env.GFX ?? 'high'}` });
await page.addStyleTag({ content: '#toasts, .toast, #fail, #obj, #minimap, #dock, #res, #prompt { display: none !important; }' });
// the time of day: noon 0.3, low sun 0.6 (late afternoon, shows the relief), night 0.83; always clear sky
const TIME = { noon: 0.3, low: 0.6, night: 0.83 };
const at = (f) =>
  run((f) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
  }, f);
await at(TIME.noon);

// Open ground: the biggest block of free, natural ground at one height near bloombot. Its left half is made green.
const area = await run(() => {
  const g = window.solarbloom;
  const s = g.sim;
  const W = 34, D = 26;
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
  // the green half: restored lawn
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

const STYLE = process.env.STYLE ?? '';
/** Lays footpath squares (the game's own laying, without bloombot's reach), in a style when given. */
const lay = (cells, style = STYLE) =>
  run(([cells, style]) => {
    const g = window.solarbloom;
    let n = 0;
    for (const [x, z] of cells) {
      if (!g.sim.paths.lay('footpath', 'g', x, z)) continue;
      n++;
      const t = g.sim.grid.get('g', x, z);
      if (style && g.sim.paths.setStyle) g.sim.paths.setStyle(x, z, style);
      else if (style) t.laidStyle = style;
    }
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
const mid = X + area.W / 2; // where dead meets green
const shapes = [];
const add = (name, what, cells, focus) => shapes.push({ name, what, cells, focus });
const runOf = (x0, z0, n, dx = 1, dz = 0) => Array.from({ length: n }, (_, i) => [x0 + i * dx, z0 + i * dz]);
// a run of 10 across the line where the green half meets the dead half
add('run-10', 'a straight run of 10, half on green ground and half on dead ground', runOf(mid - 5, Z + 2, 10), [mid, Z + 2]);
add('single', 'a single square', [[X + 3, Z + 2]], [X + 3, Z + 2]);
add('corner-90', 'a 90° corner', [...runOf(X + 3, Z + 6, 5), ...runOf(X + 7, Z + 7, 4, 0, 1)], [X + 6, Z + 8]);
add('s-bend', 'an S-bend', [...runOf(mid + 2, Z + 6, 4), ...runOf(mid + 5, Z + 7, 3, 0, 1), ...runOf(mid + 6, Z + 9, 4)], [mid + 6, Z + 8]);
add('t-junction', 'a T-junction', [...runOf(X + 2, Z + 13, 7), ...runOf(X + 5, Z + 14, 4, 0, 1)], [X + 5, Z + 15]);
add('crossing', 'a crossing', [...runOf(mid + 2, Z + 15, 7), ...runOf(mid + 5, Z + 12, 7, 0, 1)], [mid + 5, Z + 15]);
// the real diagonal drag lays a run with one corner (core/BuildShape); a staircase of short drags steps across
add('diagonal', 'a diagonal: a staircase of squares stepping across, and the corner a single diagonal drag lays', [...Array.from({ length: 6 }, (_, i) => [[X + 10 + i, Z + 19 + i], [X + 11 + i, Z + 19 + i]]).flat()], [X + 13, Z + 21]);
add('gap', 'a run of 9 with its middle square lifted again', runOf(mid + 3, Z + 21, 9), [mid + 7, Z + 21]);

for (const s of shapes) s.n = await lay(s.cells);
await lift([[mid + 7, Z + 21]]);

// a path running up to a machine: a solar panel at the end of a run (placed with the cost and checks waived)
const machine = await run(([x, z]) => {
  const s = window.solarbloom.sim;
  const check = s.build.check.bind(s.build);
  const pay = s.inventory.pay.bind(s.inventory);
  s.build.check = () => ({ ok: true, cost: {}, spotOk: true });
  s.inventory.pay = () => true;
  const m = s.build.place('solar', 'g', x, z);
  s.build.check = check;
  s.inventory.pay = pay;
  window.solarbloom.chunks.markAll();
  return !!m;
}, [X + 14, Z + 10]);
await lay(runOf(X + 9, Z + 10, 5));
shapes.push({ name: 'machine', what: `a path running up to a machine (a solar panel${machine ? '' : ': NOT PLACED'})`, focus: [X + 12, Z + 10] });

/** Stands bloombot near a spot and takes the build view from above and the follow camera behind it. */
async function look(s, { above = true } = {}) {
  const [fx, fz] = s.focus;
  await standAt(fx, fz);
  await shot(`${s.name}-follow`, `${s.what}, from the follow camera`);
  if (!above) return;
  await run(() => window.solarbloom.hud.setTool('footpath'));
  await page.mouse.move(40, 40);
  await shot(`${s.name}-above`, `${s.what}, from the build view above`);
  await run(() => window.solarbloom.hud.setTool('inspect'));
}
async function standAt(fx, fz) {
  await run(([x, z]) => {
    const g = window.solarbloom;
    g.hud.setTool('inspect');
    g.bot.following = true;
    g.bot.teleport('g', x, z + 3);
    g.bot.pose.x = x + 0.5;
    g.bot.pose.z = z + 3.5;
    g.bot.pose.facing = -Math.PI / 2;
    g.camera.turnTo(0, true);
  }, [fx, fz]);
}
const ONLY = process.env.ONLY?.split(',');
for (const s of shapes) if (!ONLY || ONLY.includes(s.name)) await look(s);
// the run across dead and green ground at night: the same paving, darkened the same on both sides
if (!ONLY || ONLY.includes('night')) {
  await at(TIME.night);
  await look({ ...shapes[0], name: 'run-10-night', what: 'the run of 10 across dead and green ground, at night' }, { above: false });
  await at(TIME.noon);
}

if (process.env.STYLES) {
  const ids = ['garden-slabs', 'crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles', 'granite-setts', 'terracotta-tiles', 'slate', 'stepping-stones', 'timber-decking'];
  await lift(shapes.flatMap((s) => s.cells ?? []));
  for (const [i, id] of ids.entries()) {
    // a bent run with a crook in it, half on green, half on dead ground
    const x0 = mid - 4, z0 = Z + 4;
    const cells = [...runOf(x0, z0, 8), ...runOf(x0 + 7, z0 + 1, 3, 0, 1), ...runOf(x0 + 4, z0 + 4, 4), ...runOf(x0 + 3, z0 + 1, 3, 0, 1)];
    await lay(cells, id);
    const name = `style-${String(i + 1).padStart(2, '0')}-${id}`;
    await look({ name, what: id, focus: [x0 + 4, z0 + 2] });
    // low sun across the path, for the relief
    await at(TIME.low);
    await look({ name: `${name}-low-sun`, what: `${id} in low late-afternoon sun`, focus: [x0 + 4, z0 + 2] }, { above: false });
    await at(TIME.noon);
    await lift(cells);
  }
}

const info = await run(() => ({ laid: window.solarbloom.sim.paths.count('footpath') }));
console.log('laid now', info, 'shapes', shapes.map((s) => `${s.name}:${s.n ?? '-'}`).join(' '));
if (errors.length) console.log('PAGE ERRORS\n' + errors.join('\n'));
await browser.close();
await server?.close();
process.exit(errors.length ? 1 : 0);
