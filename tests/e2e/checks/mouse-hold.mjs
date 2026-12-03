// Player feedback (r/playmygame, Dec 2026): the camera should turn and tilt freely with the mouse, like most games.
// So Mouse look › Always is the default: a click on the world takes the mouse and moving it turns the view. A menu
// opening lets the mouse go so its buttons can be clicked, and closing it hands the mouse back to the camera. Esc with
// nothing open frees the pointer and it stays free. The older style, where the cursor stays free and the camera turns
// only while the right button is held, is Settings › Accessibility › Mouse look › Hold to look.
// Pointer lock itself is spied on (a headless browser may refuse a real lock): requests and releases are counted, and
// the lock is granted at once so the release path runs as in a real browser.
import { startGame } from '../lib/start-game.mjs';

export default {
  topic: 'mouse-hold',
  about: 'On desktop the mouse turns the camera by default and lets go for menus; Hold to look keeps the cursor free and looks only while the right button is held.',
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
    'Always (the default): a click on the world captures the mouse': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await until(t, () => !!document.pointerLockElement);
      const l = await lock(t);
      t.expect(l.req === 1 && l.locked, `after a click: ${JSON.stringify(l)}`);
    },
    'moving the captured mouse turns the view': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await until(t, () => !!document.pointerLockElement);
      const yaw0 = await turn(t);
      await t.page.waitForFunction((y0) => Math.abs(window.solarbloom.camera.yaw - y0) > 1, yaw0, { timeout: 3_000 }).catch(() => {});
      const yaw1 = await t.run(() => window.solarbloom.camera.yaw);
      t.expect(Math.abs(yaw1 - yaw0) > 1, `the view turned ${yaw0.toFixed(1)} → ${yaw1.toFixed(1)}`);
    },
    'opening a menu lets the mouse go': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await until(t, () => !!document.pointerLockElement);
      await backpack(t, true);
      await until(t, () => window.solarbloom.hud.backpackOpen && !document.pointerLockElement);
      const l = await lock(t);
      const open = await t.run(() => window.solarbloom.hud.backpackOpen);
      t.expect(open && l.exit >= 1 && !l.locked, `with the backpack open: ${JSON.stringify({ ...l, open })}`);
      await backpack(t, false);
    },
    'closing the menu hands the mouse back to the camera': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await until(t, () => !!document.pointerLockElement);
      await backpack(t, true);
      await until(t, () => window.solarbloom.hud.backpackOpen && !document.pointerLockElement);
      const before = await lock(t);
      await backpack(t, false);
      await until(t, () => !window.solarbloom.hud.backpackOpen && !!document.pointerLockElement);
      const l = await lock(t);
      t.expect(!before.locked && l.req === before.req + 1 && l.locked, `before closing ${JSON.stringify(before)}, after ${JSON.stringify(l)}`);
    },
    'Esc with nothing open leaves the pointer free': async (t) => {
      await fresh(t);
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await until(t, () => !!document.pointerLockElement);
      await t.run(() => document.exitPointerLock());
      await t.settle(2_000); // a few frames: nothing takes it back
      const l = await lock(t);
      t.expect(l.req === 1 && !l.locked, `after Esc: ${JSON.stringify(l)}`);
    },
    'Hold to look: a left click on the world leaves the cursor free': async (t) => {
      await fresh(t, 'hold');
      await t.page.mouse.click(t.state.canvas.x, t.state.canvas.y);
      await t.settle(100);
      const l = await lock(t);
      t.expect(l.req === 0 && !l.locked, `after a left click: ${JSON.stringify(l)}`);
    },
    'Hold to look: a HUD button can be clicked right after a click on the world': async (t) => {
      await fresh(t, 'hold');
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
    'Hold to look: holding the right button captures the mouse for looking': async (t) => {
      await fresh(t, 'hold');
      await holdRight(t);
      const l = await lock(t);
      t.expect(l.req === 1 && l.locked, `while held: ${JSON.stringify(l)}`);
      await t.page.mouse.up({ button: 'right' });
    },
    'Hold to look: moving the mouse while the right button is held turns the view': async (t) => {
      await fresh(t, 'hold');
      await holdRight(t);
      const yaw0 = await turn(t);
      await t.page.waitForFunction((y0) => Math.abs(window.solarbloom.camera.yaw - y0) > 1, yaw0, { timeout: 3_000 }).catch(() => {});
      const yaw1 = await t.run(() => window.solarbloom.camera.yaw);
      t.expect(Math.abs(yaw1 - yaw0) > 1, `the view turned ${yaw0.toFixed(1)} → ${yaw1.toFixed(1)}`);
      await t.page.mouse.up({ button: 'right' });
    },
    'Hold to look: letting go of the right button frees the mouse at once': async (t) => {
      await fresh(t, 'hold');
      await holdRight(t);
      await t.page.mouse.up({ button: 'right' });
      await t.settle(100);
      const l = await lock(t);
      t.expect(l.exit >= 1 && !l.locked, `after letting go: ${JSON.stringify(l)}`);
      await fresh(t);
    },
  },
};

const lock = (t) => t.run(() => ({ ...window.__lock, locked: !!document.pointerLockElement }));

/** Waits for the game to catch up (it lets go and takes back on its next frames, which SwiftShader draws slowly). */
const until = (t, fn) => t.page.waitForFunction(fn, null, { timeout: 20_000, polling: 100 }).catch(() => {});

/** Opens or closes the backpack the way its key does (the key itself is covered by the bindings tests). */
const backpack = (t, open) => t.run((o) => { const g = window.solarbloom; g.hud.toggleBackpack(o); g.syncPanelPause?.(); }, open);

/** Holds the right mouse button down on the world. */
async function holdRight(t) {
  await t.page.mouse.down({ button: 'right' });
  await t.settle(100);
}

/** Moves the mouse sideways and returns the yaw from before the move. */
async function turn(t) {
  const yaw0 = await t.run(() => window.solarbloom.camera.yaw);
  await t.run(() => window.solarbloom.app.graphicsDevice.canvas.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: 120, movementY: 0, bubbles: true })));
  return yaw0;
}

/** The mouse let go and free, no menu open, the lock counts back to 0, and Mouse look set to `mode` (default: Always). */
async function fresh(t, mode) {
  await t.page.mouse.up({ button: 'right' }).catch(() => {});
  await t.run((m) => {
    const g = window.solarbloom;
    if (g.hud.backpackOpen) { g.hud.toggleBackpack(false); g.syncPanelPause?.(); }
    if (m) g.settings.mouseMode = m;
    else delete g.settings.mouseMode;
  }, mode);
  await t.settle(500); // a relock the last check asked for lands first, then the pointer is freed
  await t.run(() => { if (document.pointerLockElement) document.exitPointerLock(); });
  await t.settle(300);
  await t.run(() => { window.__lock.req = 0; window.__lock.exit = 0; });
  await t.page.mouse.move(t.state.canvas.x, t.state.canvas.y);
  await t.settle(100);
}
