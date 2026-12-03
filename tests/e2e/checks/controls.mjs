// E22.3 and E22.4 (#337): the prompt's glyph follows the device in hand, and Interact can be rebound from
// Settings › Controls with the keyboard alone or the pad alone, then used, at 1280 x 800.
import { BTN, closeAll, faceFountain, moveTo, padPress, toSettingsTab, usePad } from '../lib/ui.mjs';

const keyTo = (page, sel) => moveTo(page, sel, 'keys', { tab: true, pause: 60 });
const padTo = (page, sel) => moveTo(page, sel, 'pad');

/** Mouse first, then a touch of the pad's right stick: the prompt's glyph and box before and after. */
async function glyphSwap(t) {
  const { page } = t;
  await closeAll(page);
  await faceFountain(page);
  await page.mouse.move(640, 300);
  await page.mouse.move(650, 310);
  await t.settle(300);
  const before = await t.run(() => ({ label: document.querySelector('#prompt svg')?.getAttribute('aria-label'), r: document.querySelector('#prompt .pr-main')?.getBoundingClientRect().toJSON() }));
  const after = await t.run(async () => {
    const pad = window.__pad;
    pad.axes[2] = 0.3; // the right stick turns the view a little: the pad is now the device in use
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // one frame reads it, the next draws
    pad.axes[2] = 0;
    return { label: document.querySelector('#prompt svg')?.getAttribute('aria-label'), r: document.querySelector('#prompt .pr-main')?.getBoundingClientRect().toJSON() };
  });
  return { before, after };
}

/** Settings › Controls with the keyboard alone: Interact on the keyboard becomes T. */
async function rebindKey(t) {
  const { page } = t;
  await closeAll(page);
  await page.keyboard.press('Escape'); // the menu
  await t.settle(200);
  t.expect(await keyTo(page, '#menu-settings'), 'Settings was not reached in the menu');
  await page.keyboard.press('Enter');
  await t.settle(200);
  t.expect(await toSettingsTab(page, 'controls', 'keys'), 'E did not reach the Controls tab');
  t.expect(await keyTo(page, '#ctl-interact-key'), 'Interact was not reached on the Controls tab');
  await page.keyboard.press('Enter');
  await t.settle(150);
  await page.keyboard.press('KeyT');
  await t.settle(200);
  const kb = await t.run(() => window.solarbloom.bindings.keys.interact);
  await page.keyboard.press('Escape'); // Settings closes
  await page.keyboard.press('Escape'); // the menu closes
  await t.settle(200);
  return kb;
}

/** Settings › Controls with the pad alone, up to the clash question for Interact on the left stick click. */
async function padRebindAsk(t) {
  const { page } = t;
  await closeAll(page);
  await padPress(page, BTN.MENU);
  t.expect(await padTo(page, '#menu-settings'), 'Settings was not reached in the menu');
  await padPress(page, BTN.A);
  await page.waitForSelector('#settings.open');
  t.expect(await toSettingsTab(page, 'controls', 'pad'), 'RB did not reach the Controls tab');
  t.expect(await padTo(page, '#ctl-interact-pad'), 'Interact was not reached in the gamepad column');
  await padPress(page, BTN.A);
  await padPress(page, BTN.LS); // left stick click: Sprint on or off has it, so the row asks
  return t.run(() => document.querySelector('.ctl-ask')?.textContent ?? '');
}

/** Answers the clash with Swap; returns [Interact, Sprint toggle] on the pad, with the menus closed again. */
async function padRebindSwap(t) {
  const { page } = t;
  await padRebindAsk(t);
  t.expect(await padTo(page, '#ctlSwap'), 'Swap was not reached');
  await padPress(page, BTN.A);
  const pb = await t.run(() => [window.solarbloom.bindings.pad.interact, window.solarbloom.bindings.pad.sprintToggle]);
  await padPress(page, BTN.B); // Settings closes
  await padPress(page, BTN.B); // the menu closes
  return pb;
}

/** The fountain answers Interact: its panel opens (old-city rules) or it is selected. */
const fountainAnswered = (t) => t.run(() => !!window.solarbloom.selected || !!document.querySelector('#ocPanel.open'));

export default {
  topic: 'controls',
  about: "The prompt's glyph follows the device in hand, and Interact can be rebound with the keyboard or the pad alone.",
  areas: ['ui', 'input', 'pad'],
  setup: async (t) => {
    await usePad(t.page);
    await t.settle(800);
  },
  checks: {
    "the prompt's glyph follows the device, from the mouse to the pad": async (t) => {
      const { before, after } = await glyphSwap(t);
      t.expect(before.label === 'E key' && after.label === 'A button', `the glyph went ${before.label} -> ${after.label}`);
    },
    'nothing moves when the glyph set changes': async (t) => {
      const { before, after } = await glyphSwap(t);
      const b = before.r, a = after.r;
      t.expect(!!b && !!a && Math.abs(b.width - a.width) < 1 && Math.abs(b.height - a.height) < 1, `the prompt went ${b?.width.toFixed(1)}x${b?.height.toFixed(1)} -> ${a?.width.toFixed(1)}x${a?.height.toFixed(1)}`);
    },
    'Interact can be rebound to T with the keyboard alone': async (t) => {
      const kb = await rebindKey(t);
      t.expect(kb[0] === 'KeyT', `Interact on the keyboard is ${kb}`);
    },
    'T then interacts with the fountain': async (t) => {
      const { page } = t;
      if ((await t.run(() => window.solarbloom.bindings.keys.interact[0])) !== 'KeyT') await rebindKey(t);
      await faceFountain(page);
      await t.settle(300);
      await page.keyboard.press('KeyT');
      await t.settle(300);
      const used = await fountainAnswered(t);
      const why = used ? '' : await t.run(() => JSON.stringify({ p: window.solarbloom.pause.list(), m: window.solarbloom.menu.isOpen, s: window.solarbloom.settingsUi.isOpen, prompt: document.getElementById('prompt').innerText, k: window.solarbloom.bindings.keys.interact }));
      t.expect(used, `T did not open the fountain's panel ${why}`);
      await closeAll(page);
    },
    "the pad's Menu button opens the menu": async (t) => {
      await closeAll(t.page);
      await padPress(t.page, BTN.MENU);
      t.expect(await t.run(() => window.solarbloom.menu.isOpen), 'the menu is not open');
      await closeAll(t.page);
    },
    'rebinding Interact on the pad to a taken button asks first': async (t) => {
      const asked = await padRebindAsk(t);
      t.expect(/Swap with Hover to move faster: on or off/.test(asked), `the row asked "${asked}"`);
      await closeAll(t.page);
    },
    'Swap gives Interact the left stick click, and Sprint toggle takes A': async (t) => {
      const pb = await padRebindSwap(t);
      t.expect(pb[0] === 10 && pb[1] === 0, `Interact is ${pb[0]}, Sprint toggle ${pb[1]}`);
    },
    'the left stick click then interacts with the fountain': async (t) => {
      const { page } = t;
      if ((await t.run(() => window.solarbloom.bindings.pad.interact)) !== 10) await padRebindSwap(t);
      await closeAll(page);
      await faceFountain(page);
      await t.settle(300);
      await padPress(page, BTN.LS);
      await t.settle(300);
      t.expect(await fountainAnswered(t), "the left stick click did not open the fountain's panel");
      await closeAll(page);
    },
  },
};
