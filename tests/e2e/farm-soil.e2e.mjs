// #918: farm soil you lay, and food grown in it. Plays it the way a player does: farm soil taken from the build menu,
// a run dragged along z (its rows follow the drag), Interact on a square opens the soil's panel, a radish planted
// from it, rain waters it, it grows, Interact picks it into the backpack; a pumpkin left growing is saved and loaded
// and still growing; lifting a growing square gives its Seed back. Review shots, from the build view and the follow
// camera, go to docs/review/farm-soil/.
//
//   npm run test:farm-soil                                        (builds, then serves the build)
//   BASE=http://localhost:5173 node tests/e2e/farm-soil.e2e.mjs    (against a running dev server)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame, waitForGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/farm-soil';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4218, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4218';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
const takeStyle = async (type, tool) => {
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open', { timeout: 60_000 });
  await settle(400);
  await page.click('#bmk-paths');
  await page.waitForSelector(`#buildMenu.open #bmg-${type}`, { timeout: 60_000 });
  await page.click(`#buildMenu.open #bmg-${type}`);
  await page.waitForSelector(`#buildMenu.open [data-tool="${tool}"]`, { timeout: 60_000 });
  await page.click(`#buildMenu.open [data-tool="${tool}"]`);
  const took = await page.waitForFunction((t) => window.solarbloom.hud.currentTool === t && !document.querySelector('#buildMenu.open'), tool, { timeout: 60_000, polling: 200 }).then(() => true).catch(() => false);
  check(took, `the build menu finds ${tool} under Ground › ${type} and puts it in hand`);
  await settle(600);
};
const prompt = () => run(() => document.querySelector('#prompt, .prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
const promptFor = async (re) => {
  for (let k = 0; k < 60; k++) {
    const t = await prompt();
    if (re.test(t)) return t;
    await settle(500);
  }
  return prompt();
};
const panel = () => run(() => (document.querySelector('#ocPanel.open') ? document.querySelector('#ocPanel').innerText.replace(/\s+/g, ' ').trim() : ''));
const panelFor = async (re) => {
  for (let k = 0; k < 20; k++) {
    const t = await panel();
    if (re.test(t)) return t;
    await settle(500);
  }
  return panel();
};
/** Bloombot one square south of (x, z), facing it (out of build mode, the follow camera behind it). */
const face = (x, z) =>
  run(([x, z]) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z + 1);
    g.bot.pose.facing = Math.PI;
    g.bot.walk = undefined;
    g.bot.following = true;
    const f = g.bot.front();
    return f.x === x && f.z === z;
  }, [x, z]);
/** Passes game time for the farm alone (the rest of the world is left as it is). */
const days = (n) =>
  run((n) => {
    const s = window.solarbloom.sim;
    for (let i = 0, steps = Math.round((n * 2880) / 30); i < steps; i++) {
      s.state.time += 30;
      s.farm.tick(30);
      s.farmExtras.tick(30);
    }
  }, n);
const bed = (x, z) => run(([x, z]) => { const s = window.solarbloom.sim; const b = s.farm.soilBed(x, z); return b ? { ...s.farm.bed(b), ...s.farm.look(b), id: b.id } : null; }, [x, z]);

await startGame(page, base);
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });

// Green park ground, Bloombot beside a block of open ground 3 squares by 5, and Compost and Seeds in the store.
const a = await run(() => {
  const g = window.solarbloom;
  for (const t of g.sim.areas.tiles('park')) {
    if (t.blocked || t.feature === 'water') continue;
    t.ground = 'restored';
    t.pollution = 0;
    t.bloom = Math.max(1, t.bloom);
    g.sim.grid.touch(t);
  }
  g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 3);
  g.sim.inventory.addToStore('compost', 10);
  g.sim.inventory.add('seeds', 6);
  const open = (x, z) => {
    const t = g.sim.grid.get('g', x, z);
    return !!t && !t.occupantId && !g.cozy.plotUnder('g', x, z, 1) && !g.sim.paths.layProblem('farm-soil', 'g', x, z);
  };
  let best;
  let bestD = Infinity;
  for (let z = -40; z < 50; z++)
    for (let x = -40; x < 50; x++) {
      const d = Math.abs(x - 5) + Math.abs(z - 5);
      if (d >= bestD) continue;
      let ok = true;
      for (let dz = 0; dz < 6 && ok; dz++) for (let dx = 0; dx < 3 && ok; dx++) ok = open(x + dx, z + dz);
      if (ok) {
        best = { x, z };
        bestD = d;
      }
    }
  if (!best) return null;
  g.bot.teleport('g', best.x + 4, best.z + 2);
  g.bot.pose.facing = -Math.PI / 2;
  g.bot.following = true;
  g.chunks.markAll();
  return best;
});
if (!a) {
  console.log('FAIL no open block of ground to lay soil on');
  process.exit(1);
}
await settle(1500);

// 1. Farm soil from the build menu, dragged along z: five squares, their rows running down the drag.
await takeStyle('soil', 'ground:farm-soil');
const compost = await run(() => window.solarbloom.sim.inventory.available('compost'));
await drag({ x: a.x + 1, z: a.z }, { x: a.x + 1, z: a.z + 4 });
const laid = await run(([a]) => [0, 1, 2, 3, 4].map((d) => ({ style: window.solarbloom.sim.paths.styleAt(a.x + 1, a.z + d), dir: window.solarbloom.sim.paths.dirAt(a.x + 1, a.z + d) })), [a]);
check(laid.every((q) => q.style === 'farm-soil'), `a drag lays a run of five soil squares (${laid.map((q) => q.style).join(', ')})`);
check(laid.every((q) => q.dir === 'z'), `their rows run along the drag (${laid.map((q) => q.dir).join('')})`);
check((await run(() => window.solarbloom.sim.inventory.available('compost'))) < compost, 'laying soil costs Compost');
await shot('1-soil-laid-build-view.png');
await page.keyboard.press('Escape');
await drawn();
await settle(1500);

// 2. Interact on a soil square opens its panel; a radish is planted from it.
const sx = a.x + 1;
const sz = a.z + 1;
check(await face(sx, sz), 'Bloombot faces a soil square');
check(/Plant in the soil/.test(await promptFor(/Plant in the soil/)), `the prompt offers "Plant in the soil" (${await prompt()})`);
await page.keyboard.press('KeyE');
check(/Bare soil/.test(await panelFor(/Bare soil/)), `Interact opens the soil's panel (${(await panel()).slice(0, 60)})`);
await shot('2-soil-panel.png');
await page.locator('#ocPanel button[data-act=plant][data-arg=radish]').click();
await settle(400);
check((await bed(sx, sz))?.crop === 'radish', 'a radish planted in the soil from the panel');
await page.keyboard.press('Escape');

// 3. Rain waters it, it grows and ripens; Interact picks it into the backpack.
await run(() => void window.solarbloom.sim.weather.forceForTest('rain', 1e9));
check(!(await bed(sx, sz)).wilting, 'rain waters the soil square');
await days(0.4);
await settle(2500);
await shot('3-radish-growing.png');
await days(1);
await settle(2500);
check((await bed(sx, sz)).ripe, 'a game day later the radish is ripe');
await shot('4-radish-ripe.png');
await face(sx, sz);
check(/Harvest/.test(await promptFor(/Harvest/)), `the prompt offers Harvest (${await prompt()})`);
const food = await run(() => window.solarbloom.sim.inventory.available('food'));
await page.keyboard.press('KeyE');
await settle(800);
if (await panel()) {
  await page.locator('#ocPanel button[data-act=harvest]').click().catch(() => {});
  await settle(400);
  await page.keyboard.press('Escape');
}
check((await run(() => window.solarbloom.sim.inventory.available('food'))) > food, 'picking the radish puts food in the backpack');
check(!(await bed(sx, sz))?.crop, 'and the square is bare again');

// 4. A pumpkin left growing in the next square; saved, loaded, still there and still growing.
const px = a.x + 1;
const pz = a.z + 3;
await run(([x, z]) => {
  const s = window.solarbloom.sim;
  if (!s.farm.knows('pumpkin')) (s.state.salvage.crops ??= []).push('pumpkin');
  s.farm.plant(s.farm.soilBed(x, z), 'pumpkin');
}, [px, pz]);
await days(0.5);
const growing = await bed(px, pz);
check(growing?.crop === 'pumpkin' && growing.grown > 0 && !growing.ripe, `a pumpkin growing in soil (grown ${growing?.grown?.toFixed?.(2)})`);
await run(() => window.solarbloom.saveNow());
await page.goto(`${base}/?slot=1`, { waitUntil: 'domcontentloaded' });
await waitForGame(page);
await run(() => window.solarbloom.pause?.clear?.('blur'));
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });
const back = await bed(px, pz);
check(back?.crop === 'pumpkin' && Math.abs(back.grown - growing.grown) < 1e-6, `loaded: the pumpkin is there, as grown as it was (${back?.grown?.toFixed?.(2)})`);
check((await run(([x, z]) => window.solarbloom.sim.paths.dirAt(x, z), [px, pz])) === 'z', 'and the rows still run along z');
await face(px, pz);
await drawn();
await settle(2500);
await shot('5-loaded-pumpkin-follow-camera.png');
await run(() => void window.solarbloom.sim.weather.forceForTest('rain', 1e9));
await days(1);
check((await bed(px, pz)).grown > back.grown, 'it grows on after loading');

// 5. Lifting a growing square gives its Seed back; nothing is lost.
const seeds = await run(() => window.solarbloom.sim.inventory.available('seeds'));
check(await run(([x, z]) => window.solarbloom.sim.paths.lift(x, z), [px, pz]), 'the pumpkin square lifts');
check((await run(() => window.solarbloom.sim.inventory.available('seeds'))) > seeds, 'lifting it gives its Seed back');
check(!(await bed(px, pz)), 'and it is no bed any more');

check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
await browser.close();
await server?.httpServer?.close();
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
