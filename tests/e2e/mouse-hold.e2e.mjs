// Reddit feedback (Dec 2026): the mouse should turn and tilt the camera like any third-person game, and let go for menus.
// By default (Settings › Turning the camera with the mouse › Always) a click on the world captures the mouse; opening a
// panel frees it and closing the panel takes it back; Esc on its own leaves it free. The other choice, Hold to look
// (earlier feedback: "I had to press Esc to click on menus"), keeps the cursor free and captures only while the right
// button is held. Pointer lock itself is spied on (headless Chromium may refuse a real lock). Run after `vite build`.
import { createRequire } from 'node:module';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = Number(process.env.PORT ?? 4243);
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // count lock requests and releases; pretend the lock was granted so the release path runs as in a real browser
  await page.addInitScript(() => {
    window.__lock = { req: 0, exit: 0 };
    let locked = null;
    Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => locked, configurable: true });
    HTMLCanvasElement.prototype.requestPointerLock = function () {
      window.__lock.req++;
      locked = this;
      document.dispatchEvent(new Event('pointerlockchange'));
      return Promise.resolve();
    };
    Document.prototype.exitPointerLock = function () {
      window.__lock.exit++;
      locked = null;
      document.dispatchEvent(new Event('pointerlockchange'));
    };
  });
  await page.goto(`http://localhost:${PORT}/?slot=1&new=1&gfx=low`);
  await page.waitForFunction(() => window.solarbloom?.bot && window.solarbloom.loadSteps?.().models === 1, null, { timeout: 240000, polling: 500 });
  // the loading screen covers everything until the first view is complete
  await page.waitForFunction(() => { const l = document.getElementById('loading'); return !l || l.hidden || l.classList.contains('gone'); }, null, { timeout: 600000, polling: 1000 });
  await page.waitForTimeout(2500);
  const canvas = await page.evaluate(() => {
    const r = window.solarbloom.app.graphicsDevice.canvas.getBoundingClientRect();
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.55 };
  });
  const lock = () => page.evaluate(() => ({ ...window.__lock, locked: !!document.pointerLockElement }));

  // 1. the default: a click on the world takes the mouse for looking
  await page.mouse.click(canvas.x, canvas.y);
  await page.waitForTimeout(300);
  let l = await lock();
  check(l.req === 1 && l.locked, `Always (default): a click on the world captures the mouse (${JSON.stringify(l)})`);
  const yaw0 = await page.evaluate(() => window.solarbloom.camera.yaw);
  await page.evaluate(() => window.solarbloom.app.graphicsDevice.canvas.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: 120, movementY: 0, bubbles: true })));
  await page.waitForTimeout(300);
  const yaw1 = await page.evaluate(() => window.solarbloom.camera.yaw);
  check(Math.abs(yaw1 - yaw0) > 1, `moving the captured mouse turns the view (${yaw0.toFixed(1)} → ${yaw1.toFixed(1)})`);

  // 2. a menu opens: the mouse is let go; it closes: the camera takes the mouse back
  // (the game lets go on its next frames, which SwiftShader draws slowly: wait for the state, not a fixed time)
  const until = (fn) => page.waitForFunction(fn, null, { timeout: 20000, polling: 100 }).catch(() => {});
  // (opened the way the backpack key does it: the key itself is covered by the bindings tests)
  const backpack = (open) => page.evaluate((o) => { const g = window.solarbloom; g.hud.toggleBackpack(o); g.syncPanelPause?.(); }, open);
  await backpack(true);
  await until(() => window.solarbloom.hud.backpackOpen && !document.pointerLockElement);
  l = await lock();
  const open = await page.evaluate(() => window.solarbloom.hud.backpackOpen);
  check(open && l.exit >= 1 && !l.locked, `opening the backpack frees the mouse for the menu (${JSON.stringify(l)})`);
  await backpack(false);
  await until(() => !window.solarbloom.hud.backpackOpen && !!document.pointerLockElement);
  l = await lock();
  const closed = await page.evaluate(() => ({ open: window.solarbloom.hud.backpackOpen, may: window.solarbloom.mayCapture?.(), relock: window.solarbloom.relockWanted, paused: window.solarbloom.paused }));
  check(l.req === 2 && l.locked, `closing it takes the mouse back for the camera (${JSON.stringify({ ...l, ...closed })})`);

  // 3. Esc with nothing open: the player wants the pointer, so it stays free
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(2000); // a few frames: nothing takes it back
  l = await lock();
  check(!l.locked && l.req === 2, `Esc on its own leaves the pointer free (${JSON.stringify(l)})`);

  // 4. Hold to look, chosen in Settings: a left click acts and never captures
  await page.evaluate(() => window.solarbloom.setSetting?.('mouseMode', 'hold') ?? (window.solarbloom.settings.mouseMode = 'hold'));
  const req0 = (await lock()).req;
  await page.mouse.click(canvas.x, canvas.y);
  await page.waitForTimeout(300);
  l = await lock();
  check(l.req === req0 && !l.locked, `Hold to look: a left click on the world leaves the cursor free (${JSON.stringify(l)})`);

  // the HUD is clickable straight away: the element under a HUD button is the button, not a locked canvas
  const hudFree = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && x.getBoundingClientRect().width > 0);
    if (!b) return 'no button';
    const r = b.getBoundingClientRect();
    const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !document.pointerLockElement && (under === b || b.contains(under)) ? 'ok' : 'blocked';
  });
  check(hudFree === 'ok', `a HUD button can be clicked right after (${hudFree})`);

  // holding the right button: captured while held, free again on release
  await page.mouse.move(canvas.x, canvas.y);
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(200);
  l = await lock();
  check(l.req === req0 + 1 && l.locked, `holding the right button captures the mouse for looking (${JSON.stringify(l)})`);
  const exits = l.exit;
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(200);
  l = await lock();
  check(l.exit > exits && !l.locked, `letting go frees the mouse at once (${JSON.stringify(l)})`);
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.error(e);
  failures.push(String(e));
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
