// Shared helpers for the ui group of e2e checks (tests/e2e/checks/: title, controls, pause-menu, pad-menus, backpack,
// photo-pad, gamepad, ...): the virtual pad, a press of its buttons, and moving the focus the way a player does.
import { readFileSync } from 'node:fs';

const driver = readFileSync(new URL('../gamepad-driver.js', import.meta.url), 'utf8').replace(/^export /gm, '');
/** The gamepad driver as a page script: installs the virtual pad and leaves `padDriver` on the window. */
export const PAD = `${driver}\ninstallVirtualPad(); window.padDriver = padDriver; window.installVirtualPad = installVirtualPad;`;

/** The standard pad's buttons. */
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DPAD = { up: 12, down: 13, left: 14, right: 15 };
const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

/**
 * Puts the virtual pad in the page now and on every page it opens next (a connected pad that nobody touches changes
 * nothing: the game picks the device from the input it gets).
 */
export async function usePad(page) {
  if (!page.__padInit) {
    page.__padInit = true;
    await page.addInitScript(PAD);
  }
  if (page.url() !== 'about:blank' && !(await page.evaluate(() => !!window.__pad).catch(() => false))) await page.addScriptTag({ content: PAD });
}

/** One press of a pad button: held for `frames` drawn frames, then let go for as many (the game reads it once a frame). */
export async function padPress(page, b, frames = 2) {
  await page
    .evaluate(
      async ([b, n]) => {
        const f = (k) => new Promise((r) => (function go(i) { i ? requestAnimationFrame(() => go(i - 1)) : r(); })(k));
        window.__pad.buttons[b].pressed = true;
        window.__pad.buttons[b].value = 1;
        await f(n);
        window.__pad.buttons[b].pressed = false;
        window.__pad.buttons[b].value = 0;
        await f(n);
      },
      [b, frames],
    )
    .catch((e) => {
      // the page may leave mid-press (a press that quits to the title)
      if (!/context was destroyed|navigation|Target closed/i.test(String(e))) throw e;
    });
}

/**
 * Moves the focus onto `sel` with the d-pad (dev 'pad') or the arrow keys (dev 'keys'), one press at a time, as a
 * player would. `slack`: how far apart two rows' centres must be to count as up or down; `tablist`: from a tab strip,
 * go down into the panel; `tab`: with keys, Tab out of a tab strip or a select. Returns true once it is there.
 */
export async function moveTo(page, sel, dev, { slack = 4, tablist = false, tab = false, tries = 60, pause = 40 } = {}) {
  for (let i = 0; i < tries; i++) {
    const dir = await page.evaluate(
      ([sel, slack, tablist, tab]) => {
        const t = document.querySelector(sel);
        const c = document.activeElement;
        if (!t) return 'missing';
        if (c === t) return 'here';
        if (!c || c === document.body) return tab ? 'tab' : 'down';
        if (tab && (c.closest('[role=tablist]') || c.tagName === 'SELECT')) return 'tab';
        if (tablist && c.closest('[role=tablist]')) return 'down';
        const a = c.getBoundingClientRect(), b = t.getBoundingClientRect();
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
        return Math.abs(dy) > slack ? (dy > 0 ? 'down' : 'up') : dx > 0 ? 'right' : 'left';
      },
      [sel, slack, tablist, tab],
    );
    if (dir === 'here') return true;
    if (dir === 'missing') return false;
    if (dev === 'pad') await padPress(page, DPAD[dir === 'tab' ? 'down' : dir]);
    else await page.keyboard.press(dir === 'tab' ? 'Tab' : ARROW[dir]);
    await page.waitForTimeout(pause);
  }
  return false;
}

/** A / Enter on what has the focus. */
export const go = (page, dev) => (dev === 'pad' ? padPress(page, BTN.A) : page.keyboard.press('Enter'));

/** Waits for a game to be on screen (after a load from the title) and clears the blur pause. */
export async function waitForPlay(page, timeout = 180_000) {
  await page.waitForFunction(() => window.solarbloom?.bot && document.querySelector('#loading')?.classList.contains('gone'), null, { timeout });
  await page.evaluate(() => window.solarbloom.pause.clear('blur'));
}

/**
 * Steps the open Settings to its tab `id` ('game', 'controls', 'display', 'sound', 'access') with RB (pad) or E (keys),
 * as a player does. Settings opens on the tab used last, so a check can't count presses from the first. True once there.
 */
export async function toSettingsTab(page, id, dev) {
  const at = () => page.evaluate(() => document.querySelector('#settings [role=tab][aria-selected=true]')?.dataset.tab);
  for (let i = 0; i < 6 && (await at()) !== id; i++) {
    if (dev === 'pad') await padPress(page, BTN.RB);
    else await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
  }
  return (await at()) === id;
}

/** Puts bloombot in front of the park's fountain, facing it. */
export const faceFountain = (page) =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const f = g.sim.state.machines.find((m) => m.type === 'core');
    g.bot.teleport(f.roofId, f.x + f.size / 2, f.z + f.size + 0.6);
    g.bot.pose.facing = Math.PI;
  });

/** Closes every sheet and panel (the menu, Settings, the backpack, the build menu, the fountain's panel), puts the
 *  pulse back in hand, and waits a frame or two for them to go. */
export async function closeAll(page) {
  await page.evaluate(() => {
    const g = window.solarbloom;
    if (g.hud.buildMenu?.isOpen) g.doAction('buildMenu');
    if (g.oc?.panel?.isOpen) g.oc.panel.close();
    g.closeAll();
  });
  await page.waitForTimeout(100);
}

/** Records trusted mouse, touch and key events from now on (`foreignInput` reads the first one seen). */
export const watchForeignInput = (page) =>
  page.evaluate(() => {
    if (window.__watchingInput) return;
    window.__watchingInput = true;
    for (const t of ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'wheel']) window.addEventListener(t, (e) => e.isTrusted && (window.__foreignInput = t), true);
  });
export const foreignInput = (page) => page.evaluate(() => window.__foreignInput ?? null);

/** Collects console errors (not the headless "no audio device" ones) into `t.state.consoleErrors`. */
export function collectConsoleErrors(t) {
  t.state.consoleErrors = [];
  t.page.on('console', (m) => m.type() === 'error' && !/AudioContext/.test(m.text()) && t.state.consoleErrors.push(m.text()));
}
