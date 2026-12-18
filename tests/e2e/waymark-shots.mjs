// E24 (#609): review shots of the way marked to the current goal, at the Steam Deck's size (1280 × 800, UI at 150%,
// the deck graphics), by day and at night, into docs/review/waymark/ (or argv[2]).
//   npx vite build && GPU=1 node tests/e2e/waymark-shots.mjs [outDir]
// Each goal is set up through the game's own state (as a player would reach it), bloombot is put a little way off,
// and the shot shows the minimap's pin, the light standing on the goal and Show me where's trail (#632). Close crops of the minimap show the pin
// on the rim (goal off the map), the barricades and the hatched shut regions. Fails on any page error, and when the
// pin or the light is missing where the goal card has a goal.
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { QUIET_CSS, startGame } from './lib/start-game.mjs';
import { launchBrowser } from './lib/browser.mjs';

const dir = process.argv[2] ?? 'docs/review/waymark';
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 4209, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
let failed = false;
const fail = (why) => {
  failed = true;
  console.error(`  ✗ ${why}`);
};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.setDefaultTimeout(240_000);
  await startGame(page, 'http://localhost:4209', { slot: 3, query: 'gfx=deck', settings: { uiScale: 150 } });
  await page.addStyleTag({ content: QUIET_CSS });

  /** Sets the light clock to a fraction of the day (0.3 morning, 0.83 midnight), clear weather. */
  const clock = (f) =>
    page.evaluate((f) => {
      const s = window.solarbloom.sim;
      s.weather.forceForTest('sunny', 1e9);
      (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
      s.lights.dark = s.power.sky().dark;
    }, f);
  /** Puts bloombot at a cell, facing a way (radians, 0 = south, π = north), presses Show me where (H), and lets the camera and the goal settle. */
  const stand = async (x, z, facing, wait = 6000) => {
    await page.evaluate(({ x, z, facing }) => {
      const b = window.solarbloom.bot;
      Object.assign(b.pose, { x, z, facing });
      // the follow camera, straight behind bloombot (as after walking that way)
      window.solarbloom.camera.turnTo((facing * 180) / Math.PI + 180, true);
    }, { x, z, facing });
    await page.waitForTimeout(1500);
    // Show me where (#605): the trail runs along the ground to the goal (#632); the camera stays behind bloombot
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(wait);
  };
  /** What the game marks now: the goal, the light's place, the pin. */
  const marked = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const pin = document.querySelector('#minimap .mm-goal');
      return { goal: g.goal, light: g.waymark.place, pin: !pin.hidden, edge: pin.classList.contains('edge'), card: document.querySelector('#objTitle')?.textContent, label: document.querySelector('#minimap').getAttribute('aria-label') };
    });
  const shot = async (name, { pin = true, light = true, edge } = {}) => {
    const m = await marked();
    console.log(`  ${name}: goal ${m.goal?.kind} "${m.goal?.name}" · card "${m.card}" · pin ${m.pin}${m.edge ? ' (rim)' : ''} · light ${!!m.light}`);
    if (pin !== m.pin) fail(`${name}: pin ${m.pin ? 'shown' : 'missing'}`);
    if (edge !== undefined && edge !== m.edge) fail(`${name}: pin ${m.edge ? 'on the rim' : 'on the map'}`);
    if (light !== !!m.light) fail(`${name}: light ${m.light ? 'shown' : 'missing'}`);
    await page.screenshot({ path: `${dir}/${name}.png` });
    const box = await page.locator('#minimap').boundingBox();
    if (box) await page.screenshot({ path: `${dir}/${name}-map.png`, clip: { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 36), width: box.width + 48, height: box.height + 60 } });
    console.log(`  ✓ ${dir}/${name}.png`);
  };

  // 1. The first goal: the fountain wants what bloombot carries. Bloombot on the beach path, the fountain ahead.
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.inventory.add('scrap', 20);
    s.inventory.add('seeds', 6);
  });
  await clock(0.3);
  await stand(8.5, 21.5, Math.PI);
  await shot('day-fountain');
  // the same, from the jetty: the fountain is off the map, so its pin waits on the rim
  await stand(8.5, 45.5, Math.PI);
  await shot('day-fountain-from-jetty', { edge: true });

  // 2. Past the first step, with Pry: the fountain wants copper and glass, found behind barricades. The goal is the
  // Mast Row barricade; every shut way in, and the regions behind them, show on the map.
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    const sv = s.state.salvage;
    s.inventory.take?.('scrap', 20);
    s.inventory.take?.('seeds', 6);
    sv.delivered.scrap = 20;
    sv.delivered.seeds = 6;
    sv.tier = 1;
    if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
    sv.delivered.timber = 30;
  });
  await stand(8.5, 9.5, Math.PI);
  await shot('day-barricade');
  // walking in: the shaft fades from `far` cells and is gone by `close`; the emblem settles onto the spot
  await stand(7.5, 5, Math.PI);
  await shot('day-barricade-near');
  await stand(7.5, 1.5, Math.PI);
  await shot('day-arrived', { pin: false });
  const wm = () => page.evaluate(() => window.solarbloom.waymark.state);
  console.log(`  arrived: ${JSON.stringify(await wm())}`);
  if ((await wm()).glows) fail('a Bloom Pulse before the goal was done');
  // the goal done while bloombot stands there (the barricade pried open, as the Interact would): the seal's Bloom
  // Pulse, then the soft glow it leaves
  await page.evaluate(() => {
    const g = window.solarbloom;
    const gate = g.sim.gates.gateAt(g.goal.cell.x, g.goal.cell.z);
    g.sim.gates.open(gate.id, true);
  });
  await page.waitForFunction(() => window.solarbloom.waymark.state.glows > 0, null, { timeout: 20_000 }).catch(() => fail('no Bloom Pulse when the barricade opened'));
  // opening a way in plays a vista: the pulse waits for the camera to come back, then plays where the player sees it
  await page.waitForTimeout(500);
  await page.waitForFunction(() => !window.solarbloom.cinematic, null, { timeout: 30_000 });
  const frames = async (tag) => {
    for (const [ms, name] of [[120, 'gather'], [300, 'release'], [300, 'wave'], [900, 'settle']]) {
      await page.waitForTimeout(ms);
      await page.screenshot({ path: `${dir}/${tag}-${name}.png` });
      console.log(`  ✓ ${dir}/${tag}-${name}.png ${JSON.stringify(await wm())}`);
    }
  };
  await frames('day-gate-pulse');
  await page.waitForTimeout(3000);
  await shot('day-glow-next-beam');
  // a pile dug where the waymark stands: no vista, the pulse plays at once
  const pile = await page.evaluate(() => {
    const g = window.solarbloom;
    return g.goal?.kind === 'pile' ? { x: g.goal.x, z: g.goal.z, cx: g.goal.cell.x, cz: g.goal.cell.z } : undefined;
  });
  if (!pile) fail('the next goal is not a pile');
  else {
    // stand on an open side of the pile, a few cells off, facing it
    const side = await page.evaluate(({ cx, cz }) => {
      const s = window.solarbloom.sim;
      const open = (x, z) => {
        for (let k = 1; k <= 4; k++) {
          const t = s.grid.get('g', x * k + cx, z * k + cz);
          if (!t || t.blocked) return false;
        }
        return true;
      };
      for (const [dx, dz, facing] of [[0, 1, Math.PI], [0, -1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2]]) if (open(dx, dz)) return { dx, dz, facing };
      return { dx: 0, dz: 1, facing: Math.PI };
    }, pile);
    await stand(pile.x + side.dx * 2.2, pile.z + side.dz * 2.2, side.facing, 3000);
    await shot('day-pile-arrived', { pin: false });
    const cues = await page.evaluate(() => {
      const w = window.solarbloom.waymark;
      return w.lights.root.enabled && !w.root.findByName('emblem') && !w.root.findByName('ring');
    });
    if (!cues) fail('the nearby pile should have fireflies without a lotus or ground ring');
    console.log(`  at the pile: ${JSON.stringify(await wm())}`);
    // dig it out (the last dig is the goal done)
    await page.evaluate(({ cx, cz }) => {
      const s = window.solarbloom.sim;
      const p = s.salvage.pileAt(cx, cz);
      for (let i = 0; i < 40 && s.salvage.pileAt(cx, cz); i++) {
        s.inventory.take?.('copper', 99);
        s.salvage.salvage(p.id);
      }
    }, pile);
    if (await page.evaluate(() => window.solarbloom.waymark.glows.some(g => g.kind === 'pile' && g.root.findByName('emblem'))))
      fail('the lotus reappeared on the collected pile');
    await frames('day-pile-pulse');
  }
  // dusk, then night, from across the park towards the next goal
  await clock(0.54);
  await stand(8.5, 21.5, Math.PI);
  await shot('dusk-far');
  await clock(0.83);
  await page.waitForTimeout(3000);
  await shot('night-far');
  await stand(8.5, 9.5, Math.PI);
  await shot('night-near');

  if (errors.length) fail(`page errors:\n${errors.join('\n')}`);
} finally {
  await browser.close();
  server.httpServer.close();
}
process.exit(failed ? 1 : 0);
