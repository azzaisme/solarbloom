// E24 (#616): the title's menus with the gamepad alone, at 1280 x 800 and 150% interface size, from "Press any button":
// a ringed first focus, every control reached with the d-pad, and Settings' steppers (see pad-menus.mjs for the rules).
import { BTN, padPress, usePad } from '../lib/ui.mjs';
import { focusState, opened, settingsChecks, walk } from './pad-menus.mjs';

const openSettings = async (t) => {
  const has = await t.run(() => !!document.querySelector('.t-menu [data-t="settings"]'));
  if (!has) t.fail('the title has no Settings');
  await t.run(() => document.querySelector('.t-menu [data-t="settings"]').focus({ focusVisible: true }));
  await padPress(t.page, BTN.A, 3);
};
const shutSettings = async (t) => {
  if (await t.run(() => !!document.querySelector('#settings.open'))) await padPress(t.page, BTN.B, 3);
  await t.page.waitForSelector('#settings.open', { state: 'detached', timeout: 5000 }).catch(() => {});
  await t.settle(300);
};

export default {
  topic: 'pad-menus-title',
  about: "The title's menus with the pad alone at 150%: Play focused first, every control reached, Settings' steppers.",
  areas: ['ui', 'pad', 'input', 'title'],
  start: 'none',
  setup: async (t) => {
    const { page, base } = t;
    await usePad(page);
    await page.goto(`${base}/?title=1&intro=0`);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('solarbloom.settings', JSON.stringify({ uiScale: 150 }));
    });
    await page.goto(`${base}/?title=1&intro=0`);
    await page.waitForSelector('#tPress, #tPlay', { timeout: 60_000 });
    await t.settle(800);
    if (await page.$('#tPress')) await padPress(page, BTN.A, 3);
  },
  checks: {
    'the title opens on Play, ringed and on screen': (t) => opened(t, 'title', '.t-menu', { expect: /tPlay/ }),
    'the d-pad reaches every control on the title, each ringed': async (t) => {
      await t.page.waitForSelector('.t-menu');
      await t.run(() => document.getElementById('tPlay').focus({ focusVisible: true }));
      await walk(t, 'title', '.t-menu');
      await t.run(() => document.getElementById('tPlay').focus({ focusVisible: true }));
    },
    ...settingsChecks('on the title', 'title', openSettings, shutSettings),
    'B from Settings puts the focus back on the title menu': async (t) => {
      await openSettings(t);
      await t.page.waitForSelector('#settings.open');
      await t.settle(350);
      await padPress(t.page, BTN.B, 3);
      await t.settle(300);
      const back = await focusState(t);
      t.expect(!back.none && back.ring, `the focus is on "${back.id ?? 'nothing'}", ring ${back.ring}`);
    },
  },
};
