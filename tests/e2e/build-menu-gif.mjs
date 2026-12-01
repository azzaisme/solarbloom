// Records the build menu in action for review (the owner's ask, 1 Dec 2026): two short runs at the game's own frame
// rate on the real GPU, captured with Chrome's screencast (a frame each time the page draws, with its time), then
// turned into GIFs by tests/e2e/frames-to-gif.py. The mouse run opens the menu, steps into Ground and back, into
// Decorations, a group, back up, then takes a piece and the menu goes away; the pointer is drawn as a dot, with a
// ring on each click. The pad run does the same with Y, the d-pad, A and B, each press shown as a chip.
//
//   npx vite build && node tests/e2e/build-menu-gif.mjs [outDir]       (writes <outDir>/menu-mouse.gif, menu-pad.gif)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/build-menu';
mkdirSync(out, { recursive: true });
const tmp = `${out}/.frames`;
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4197, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4197';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const driver = readFileSync(new URL('./gamepad-driver.js', import.meta.url), 'utf8').replace(/^export /gm, '');

/** The pointer as a dot, and a ring where it clicks (a screen recording shows no cursor of its own). */
const POINTER = `
addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style');
  s.textContent = '#recDot{position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,255,255,.9);border:3px solid #2d5b2a;box-shadow:0 2px 8px rgba(0,0,0,.4);pointer-events:none;left:-40px;top:-40px}' +
    '.recRing{position:fixed;z-index:99998;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:4px solid #f2c14e;pointer-events:none;animation:recRing .45s ease-out forwards}' +
    '@keyframes recRing{to{transform:scale(2.6);opacity:0}}' +
    '#recKey{position:fixed;z-index:99999;right:24px;bottom:120px;padding:8px 18px;border-radius:999px;background:rgba(30,40,30,.85);color:#fff;font:900 24px system-ui;pointer-events:none;opacity:0;transition:opacity .15s}';
  document.head.appendChild(s);
  const dot = document.createElement('div'); dot.id = 'recDot'; document.body.appendChild(dot);
  const key = document.createElement('div'); key.id = 'recKey'; document.body.appendChild(key);
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', (e) => { const r = document.createElement('div'); r.className = 'recRing'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 500); }, true);
  let t = 0;
  window.recKey = (label) => { key.textContent = label; key.style.opacity = '1'; clearTimeout(t); t = setTimeout(() => (key.style.opacity = '0'), 550); };
});`;

async function record(name, pad, act) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(POINTER);
  if (pad) await page.addInitScript(driver + '\ninstallVirtualPad();');
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await startGame(page, base);
  await page.addStyleTag({ content: '#toasts, .toast { display: none !important; }' });
  await page.evaluate(() => {
    const g = window.solarbloom;
    for (const t of g.sim.areas.tiles('park')) {
      if (t.blocked || t.feature === 'water') continue;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = Math.max(1, t.bloom);
      g.sim.grid.touch(t);
    }
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
    g.sim.crafting.giveDecor('pot');
    g.bot.teleport('g', 9.5, 12.5);
    g.bot.pose.facing = Math.PI / 2;
    g.chunks.markAll();
  });
  await page.waitForTimeout(2500);
  const frames = [];
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    frames.push({ data, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1280, maxHeight: 800, everyNthFrame: 1 });
  await page.waitForTimeout(600);
  await act(page);
  await page.waitForTimeout(900);
  await cdp.send('Page.stopScreencast');
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); })(); }));
  await page.close();
  const dir = `${tmp}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')));
  writeFileSync(`${dir}/times.json`, JSON.stringify(frames.map((f) => f.t)));
  console.log(`${name}: ${frames.length} frames over ${(frames.at(-1).t - frames[0].t).toFixed(1)} s, the page at ${fps} fps`);
  execFileSync('python', ['tests/e2e/frames-to-gif.py', dir, `${out}/${name}.gif`], { stdio: 'inherit' });
}

const wait = (page, ms) => page.waitForTimeout(ms);
/** a glide of the pointer onto an element's middle, then a click */
async function clickOn(page, sel, pause = 700) {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
  await wait(page, 250);
  await page.mouse.down();
  await page.mouse.up();
  await wait(page, pause);
}
async function key(page, k, label) {
  await page.evaluate((l) => window.recKey(l), label);
  await page.keyboard.press(k);
}
async function padButton(page, b, label) {
  await page.evaluate(async ([b, l]) => {
    window.recKey(l);
    const frames = (n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n));
    window.__pad.buttons[b].pressed = true;
    window.__pad.buttons[b].value = 1;
    await frames(3);
    window.__pad.buttons[b].pressed = false;
    window.__pad.buttons[b].value = 0;
    await frames(3);
  }, [b, label]);
  await wait(page, 380);
}

try {
  await record('menu-mouse', false, async (page) => {
    await page.mouse.move(900, 500);
    await wait(page, 300);
    await key(page, 'KeyQ', 'Q');
    await wait(page, 900);
    await page.mouse.move(150, 300, { steps: 20 });
    await wait(page, 300);
    await clickOn(page, '#buildMenu [data-kind="paths"]', 1100); // into Ground
    await clickOn(page, '#bmPieces .bm-up', 900); // back to Build
    await clickOn(page, '#buildMenu [data-kind="decorations"]', 900); // into Decorations
    await clickOn(page, '#bmGroups [data-group="plants"]', 1100); // into Plants
    await clickOn(page, '#bmPieces .bm-up', 900); // back to Decorations
    await clickOn(page, '#bmGroups [data-group="all"]', 1100); // into All
    await clickOn(page, '#buildMenu [data-tool="decor:pot"]', 1400); // take the Flower pot: the menu goes away
    await page.mouse.move(760, 430, { steps: 25 });
    await wait(page, 1000);
  });
  await record('menu-pad', true, async (page) => {
    await padButton(page, 3, 'Y'); // the build menu
    await wait(page, 500);
    for (let i = 0; i < 3; i++) await padButton(page, 13, 'D-pad ↓');
    await padButton(page, 0, 'A'); // into Ground
    await wait(page, 500);
    await padButton(page, 1, 'B'); // back
    await wait(page, 300);
    for (let i = 0; i < 3; i++) await padButton(page, 13, 'D-pad ↓');
    await padButton(page, 0, 'A'); // into Decorations
    await wait(page, 400);
    for (let i = 0; i < 2; i++) await padButton(page, 13, 'D-pad ↓');
    await padButton(page, 0, 'A'); // into Plants
    await wait(page, 600);
    await padButton(page, 0, 'A'); // take the first: the menu goes away
    await wait(page, 1200);
  });
} finally {
  await browser.close();
  server?.httpServer.close();
  rmSync(tmp, { recursive: true, force: true });
}
