// #983 (story 11): review shots of the goal card saying why, at four moments of the game: a new game (the fountain's
// first step), the park greening, the robot past the first pruned hedge, and a later fountain step with its lead-in.
// Run after `vite build`: GPU=1 node tests/e2e/goal-reasons-shots.mjs. Shots go to docs/review/goal-reasons/.
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const dir = process.env.SHOTS_DIR ?? 'docs/review/goal-reasons';
mkdirSync(dir, { recursive: true });
const port = Number(process.env.PORT ?? 4259);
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
const card = () =>
  page.evaluate(() => {
    const text = (s) => document.querySelector(s)?.textContent?.trim() ?? '';
    const why = document.querySelector('#objWhy');
    return { title: text('#objTitle'), why: why?.hidden ? '' : text('#objWhy'), next: text('#objNext'), cut: !!why && why.scrollWidth > why.clientWidth + 1 };
  });
const redraw = async () => {
  await page.evaluate(() => {
    window.solarbloom.hud.objective.adviceAt = -Infinity;
    document.querySelectorAll('#toasts > *').forEach((t) => t.remove());
    window.solarbloom.hud.guide.hide();
  });
  await page.waitForTimeout(1500);
};
const shoot = async (name, want) => {
  await redraw();
  const c = await card();
  check(want(c) && !c.cut, `${name}: "${c.title}" · "${c.why}" · "${c.next}"${c.cut ? ' (the reason is cut off)' : ''}`);
  await page.screenshot({ path: `${dir}/${name}.png`, clip: { x: 0, y: 0, width: 640, height: 400 } });
  await page.screenshot({ path: `${dir}/${name}-full.png` });
};

try {
  await startGame(page, `http://localhost:${port}`, { settings: { hints: false } });
  await page.waitForTimeout(2500);

  // 1. a new game: the fountain's first step and why the park needs it
  await shoot('1-first-step', (c) => c.title === 'Wake the fountain' && /waters the whole park/.test(c.why));

  // 2. the park greening (the Scrap and Seeds in, a few patches green)
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.state.salvage.delivered = { scrap: 12, seeds: 4 };
    s.state.oldDroneAwake = true;
    let want = 6;
    for (const t of s.areas.tiles('park')) {
      if (want <= 0) break;
      if (t.ground === 'restored' || t.occupantId || t.blocked || !s.restoration.checkPulse(t).ok) continue;
      t.ground = 'restored';
      t.bloom = 1;
      t.pollution = 0;
      s.grid.touch(t);
      want--;
    }
  });
  await shoot('2-park-greening', (c) => /so the birds and bees have somewhere to land \(\d+ of 30 patches green\)/.test(c.next));

  // 3. the fountain awake and the Old Market's hedge pruned, every Keeper still asleep
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.state.salvage.tier = 1;
    if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
    s.state.salvage.opened.push('g-oldMarket');
  });
  await shoot('3-robot-past-hedge', (c) => c.title === 'Wake the robot past the hedge' && /asleep in the Old Market, past the hedge on the east side of the park/.test(c.why));

  // 4. a later step: the Keepers awake and the fountain on its third step (climb)
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.state.salvage.keepers.tally = { step: 'settled' };
    s.state.salvage.tier = 2;
    s.state.salvage.abilities = ['prune', 'hover'];
  });
  await shoot('4-garden-climbs', (c) => c.title === 'The garden climbs' && /Bloombot learns to climb/.test(c.why));

  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
} finally {
  await browser.close();
  await server.httpServer.close();
}
if (failures.length) {
  console.log(`\n${failures.length} failed`);
  process.exit(1);
}
