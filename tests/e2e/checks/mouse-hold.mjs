// Player feedback: "the controls on desktop seemed geared for mobile: I had to press Esc to click on menus". In
// Bloombot's view on desktop the cursor stays free by default: a left click on the world acts and never takes the
// mouse, so a HUD button can be clicked straight after; holding the right mouse button captures the mouse for looking
// and letting go frees it. The older click-to-capture look is Settings › Accessibility › Mouse look › Always.
// Pointer lock itself is spied on (a headless browser may refuse a real lock): requests and releases are counted, and
// the lock is granted at once so the release path runs as in a real browser.
import { startGame } from '../lib/start-game.mjs';

export default {
  topic: 'mouse-hold',
  about: 'On desktop the cursor stays free: a left click never takes the mouse, holding the right button looks around, and Mouse look Always still captures on a click.',
  areas: ['input', 'camera'],
  start: 'none',
  setup: async (t) => {
    await t.page.addInitScript(() => {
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
    await startGame(t.page, t.base, { query: 'gfx=low' });
    await t.page.waitForFunction(() => window.solarbloom.loadSteps?.().models === 1, null, { timeout: 60_000, polling: 100 });
    t.state.canvas = await t.run(() => {
      const r = window.solarbloom.app.graphicsDevice.canvas.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.55 };
    });
  },
  checks: {
    'a left click on the world leaves the cursor free': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await t.settle(100);
      const l = await lock(t);
      t.expect(l.req === 0 && !l.locked, `after a left click: ${JSON.stringify(l)}`);
    },
    'a HUD button can be clicked right after a click on the world': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await t.settle(100);
      const free = await t.run(() => {
        const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && x.getBoundingClientRect().width > 0);
        if (!b) return 'no button';
        const r = b.getBoundingClientRect();
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !document.pointerLockElement && (under === b || b.contains(under)) ? 'ok' : 'blocked';
      });
      t.expect(free === 'ok', `the first HUD button: ${free}`);
    },
    'holding the right button captures the mouse for looking': async (t) => {
      await fresh(t);
      await holdRight(t);
      const l = await lock(t);
      t.expect(l.req === 1 && l.locked, `while held: ${JSON.stringify(l)}`);
      await t.page.mouse.up({ button: 'right' });
    },
    'moving the mouse while the right button is held turns the view': async (t) => {
      await fresh(t);
      await holdRight(t);
      const yaw0 = await t.run(() => window.solarbloom.camera.yaw);
      await t.run(() => window.solarbloom.app.graphicsDevice.canvas.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: 120, movementY: 0, bubbles: true })));
      await t.page.waitForFunction((y0) => Math.abs(window.solarbloom.camera.yaw - y0) > 1, yaw0, { timeout: 3_000 }).catch(() => {});
      const yaw1 = await t.run(() => window.solarbloom.camera.yaw);
      t.expect(Math.abs(yaw1 - yaw0) > 1, `the view turned ${yaw0.toFixed(1)} → ${yaw1.toFixed(1)}`);
      await t.page.mouse.up({ button: 'right' });
    },
    'letting go of the right button frees the mouse at once': async (t) => {
      await fresh(t);
      await holdRight(t);
      await t.page.mouse.up({ button: 'right' });
      await t.settle(100);
      const l = await lock(t);
      t.expect(l.exit >= 1 && !l.locked, `after letting go: ${JSON.stringify(l)}`);
    },
    'Mouse look › Always: a click captures the mouse, as before': async (t) => {
      await fresh(t);
      await t.run(() => (window.solarbloom.settings.mouseMode = 'capture'));
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await t.settle(100);
      const l = await lock(t);
      t.expect(l.locked, `after a click: ${JSON.stringify(l)}`);
      await fresh(t);
    },
  },
};

const lock = (t) => t.run(() => ({ ...window.__lock, locked: !!document.pointerLockElement }));

/** The mouse let go and free, the lock counts back to 0, and Mouse look back to its default (hold to look). */
async function fresh(t) {
  await t.page.mouse.up({ button: 'right' }).catch(() => {});
  await t.run(() => {
    delete window.solarbloom.settings.mouseMode;
    if (document.pointerLockElement) document.exitPointerLock();
    window.__lock.req = 0;
    window.__lock.exit = 0;
  });
  await t.page.mouse.move(t.state.canvas.x, t.state.canvas.y);
  await t.settle(100);
}

/** Holds the right mouse button down on the world. */
async function holdRight(t) {
  await t.page.mouse.down({ button: 'right' });
  await t.settle(100);
}
