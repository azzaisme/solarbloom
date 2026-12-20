// #990 / #991 (first-hour audit): shots of the Elder Grove hedge's words once the fountain is awake, and the goal
// card naming the mouse button (and the pad's) while the park greens. #989 has its own e2e topic (drone-lamp).
// Run after `vite build`: GPU=1 node tests/e2e/first-hour-fixes-shots.mjs. Shots go to docs/review/first-hour-fixes/.
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const dir = process.env.SHOTS_DIR ?? 'docs/review/first-hour-fixes';
mkdirSync(dir, { recursive: true });
const port = Number(process.env.PORT ?? 4257);
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const prompt = () => page.evaluate(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
const card = () => page.evaluate(() => document.getElementById('obj')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
const clearToasts = () => page.evaluate(() => document.querySelectorAll('#toasts > *').forEach((t) => t.remove()));

/** Greens park ground until `share` of it is alive. */
const greenPark = (share) =>
  page.evaluate((share) => {
    const s = window.solarbloom.sim;
    const tiles = s.areas.tiles('park');
    let want = Math.ceil(tiles.length * share) - s.areas.counts('park').restored;
    for (const t of tiles) {
      if (want <= 0) break;
      if (t.ground === 'restored' || t.occupantId || t.blocked) continue;
      t.ground = 'restored';
      t.bloom = 1;
      t.pollution = 0;
      s.grid.touch(t);
      want--;
    }
  }, share);

try {
  await startGame(page, `http://localhost:${port}`, { settings: { hints: false } });
  await page.waitForTimeout(2500);

  // ── #991: the card while the park greens, on the mouse and on a pad ──
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.sim.state.salvage.delivered = { scrap: 20, seeds: 6 };
    g.sim.state.oldDroneAwake = true;
    g.hud.guide.hide();
  });
  await greenPark(0.05);
  await page.waitForTimeout(1500);
  await clearToasts();
  const mouse = await card();
  check(/Press the left mouse button to wake the dead ground around the fountain/.test(mouse) && !/Left mouse/.test(mouse), `the card on the mouse: "${mouse}"`);
  await page.screenshot({ path: `${dir}/991-card-mouse.png` });
  await page.evaluate(() => {
    // a pad in hand (as the game reads it each frame from Bloombot's last input)
    window.solarbloom.bot.lastInput = 'pad';
    window.solarbloom.glyphs.setting = 'xbox';
  });
  await page.waitForTimeout(1500);
  const pad = await card();
  check(/Press X to wake the dead ground around the fountain/.test(pad), `the card on a pad: "${pad}"`);
  await page.screenshot({ path: `${dir}/991-card-pad.png` });
  await page.evaluate(() => {
    window.solarbloom.bot.lastInput = 'keys';
    window.solarbloom.glyphs.setting = 'auto';
  });

  // ── #990: the fountain awake, at the Elder Grove's hedge (its clouds, away from the hedge's gap) ──
  const spot = await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    s.state.salvage.tier = 1;
    if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
    s.areas.clear('park', true); // as waking the fountain does: the regions beside the park show, each behind its hedge
    // a park cell Bloombot can stand on with the Elder Grove's clouds in front (west), not the hedge's gap
    for (let z = 0; z < 16; z++)
      for (let x = -4; x < 6; x++) {
        if (s.areas.map.areaOfCell(x - 1, z) !== 'elderGrove' || s.areas.map.areaOfCell(x, z) !== 'park') continue;
        const t = s.grid.get('g', x, z);
        if (!t || t.blocked || t.occupantId || s.gates.gateAt(x - 1, z)) continue;
        return { x: x + 0.5, z: z + 0.5 };
      }
    return undefined;
  });
  check(!!spot, `a place to stand at the Elder Grove's clouds (${JSON.stringify(spot)})`);
  const stand = async () => {
    await page.evaluate((p) => {
      const g = window.solarbloom;
      g.oc?.panel?.close();
      g.bot.teleport('g', p.x, p.z);
      g.bot.faceToward(p.x - 1, p.z);
    }, spot);
    await page.waitForTimeout(1500);
    await clearToasts();
  };
  // the park not yet a third alive
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    for (const t of s.areas.tiles('park')) if (t.ground === 'restored') {
      t.ground = 'bare';
      s.grid.touch(t);
    }
  });
  await greenPark(0.15);
  await stand();
  const notYet = await prompt();
  check(/Elder Grove is overgrown\. The hedge's roots reach under the park\. Green a third of the park and the roots will let go \(\d+% so far\)\./.test(notYet) && !/Wake the fountain/.test(notYet), `the hedge before the park is green enough: "${notYet}"`);
  await page.screenshot({ path: `${dir}/990-hedge-not-green-enough.png` });
  // press E: the refusal says the same
  await page.keyboard.press('e');
  await page.waitForTimeout(800);
  const fail = await page.evaluate(() => [...document.querySelectorAll('#toasts > *, .fail, #fail')].map((e) => e.textContent).join(' | '));
  check(!/Wake the fountain/.test(fail), `pressing E there: "${fail}"`);
  // a third of the park alive: ready to prune
  await greenPark(0.4);
  await stand();
  const ready = await prompt();
  check(/Elder Grove is overgrown\. Hold E at the green glow in the hedge to prune a way through\./.test(ready), `the hedge once the park is green enough: "${ready}"`);
  await page.screenshot({ path: `${dir}/990-hedge-ready.png` });
} finally {
  await browser.close();
  server.httpServer.close();
}
if (errors.length) check(false, `page errors: ${errors.join(' | ')}`);
console.log(failures.length ? `${failures.length} failed` : 'all good');
process.exit(failures.length ? 1 : 0);
