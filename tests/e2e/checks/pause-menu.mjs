// E22.11 (#337): the pause menu with the keyboard alone and with the pad alone, at 1280 x 800: it opens and pauses,
// a setting changes and is saved, Save now saves, and Quit to title saves first so the game carries on from the title.
import { BTN, closeAll, moveTo, padPress, toSettingsTab, usePad, waitForPlay } from '../lib/ui.mjs';

const keyTo = (page, sel) => moveTo(page, sel, 'keys', { tab: true, pause: 60 });
const padTo = (page, sel) => moveTo(page, sel, 'pad');
const settings = (t) => t.run(() => JSON.parse(localStorage.getItem('solarbloom.settings') ?? '{}'));
const where = (t) => t.run(() => ({ seed: window.solarbloom.sim.state.seed, time: window.solarbloom.sim.state.time, bot: window.solarbloom.sim.state.bot }));

/** Esc for the menu (nothing else open first). */
async function keyMenu(t) {
  await closeAll(t.page);
  await t.page.keyboard.press('Escape');
  await t.page.waitForSelector('#menu.open');
  await t.settle(200);
}
async function padMenu(t) {
  await closeAll(t.page);
  await padPress(t.page, BTN.MENU);
  await t.page.waitForSelector('#menu.open');
}

export default {
  topic: 'pause-menu',
  about: 'The pause menu with the keyboard or the pad alone: it pauses, changes a setting, saves, and quits to the title.',
  areas: ['ui', 'input', 'pad', 'save'],
  setup: async (t) => {
    await usePad(t.page);
    await t.settle(800);
  },
  checks: {
    'Esc opens the menu and pauses, and the world dims': async (t) => {
      await keyMenu(t);
      const paused = await t.run(() => [window.solarbloom.menu.isOpen, window.solarbloom.paused, document.body.classList.contains('paused')]);
      t.expect(paused.every(Boolean), `menu open, paused, dimmed: ${paused}`);
      await closeAll(t.page);
    },
    'nothing ticks while the menu is open': async (t) => {
      await keyMenu(t);
      const t0 = await t.run(() => window.solarbloom.sim.state.time);
      await t.settle(1500); // real time passing is the point here
      const t1 = await t.run(() => window.solarbloom.sim.state.time);
      t.expect(t1 === t0, `the game's time went ${t0} -> ${t1}`);
      await closeAll(t.page);
    },
    'a setting changed from the menu with keys is saved': async (t) => {
      const { page } = t;
      await keyMenu(t);
      await keyTo(page, '#menu-settings');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#settings.open');
      t.expect(await toSettingsTab(page, 'game', 'keys'), 'E did not reach the Game tab');
      t.expect(await keyTo(page, '#set-hints'), 'the setting was not reached');
      const was = (await settings(t)).hints;
      await page.keyboard.press('Space');
      await t.settle(150);
      const now = (await settings(t)).hints;
      t.expect(now === false, `hints were ${was}, now saved as ${now}`);
      if (now === false) await page.keyboard.press('Space'); // put it back
      await closeAll(page);
    },
    'Save now says Saved, with keys': async (t) => {
      const { page } = t;
      await keyMenu(t);
      t.expect(await keyTo(page, '#menu-save'), 'Save now was not reached');
      await page.keyboard.press('Enter');
      await t.settle(200);
      const said = await t.run(() => document.querySelector('.menu-saved').textContent);
      t.expect(/Saved/.test(said), `it says "${said}"`);
      await closeAll(page);
    },
    'quit to title saves first, and the game carries on from the title, with keys': async (t) => {
      const { page } = t;
      await keyMenu(t);
      const before = await where(t);
      await keyTo(page, '#menu-title');
      await Promise.all([page.waitForNavigation({ timeout: 60_000 }), page.keyboard.press('Enter')]);
      // E22.12: the title; any key, then Play and Load (each has the focus in turn)
      await page.waitForSelector('#tPress');
      await page.keyboard.press('Space');
      await page.waitForSelector('#tPlay');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#tLoad1');
      await page.keyboard.press('Enter');
      await waitForPlay(page);
      const after = await where(t);
      t.expect(after.seed === before.seed && after.time >= before.time && Math.hypot(after.bot.x - before.bot.x, after.bot.z - before.bot.z) < 0.5, `time ${before.time.toFixed(1)} -> ${after.time.toFixed(1)}, bloombot moved ${Math.hypot(after.bot.x - before.bot.x, after.bot.z - before.bot.z).toFixed(2)}`);
    },
    "the pad's Menu button opens the menu and pauses": async (t) => {
      await padMenu(t);
      t.expect(await t.run(() => window.solarbloom.menu.isOpen && window.solarbloom.paused), 'the menu is not open, or the game is not paused');
      await closeAll(t.page);
    },
    'a setting changed from the menu with the pad is saved': async (t) => {
      const { page } = t;
      await padMenu(t);
      t.expect(await padTo(page, '#menu-settings'), 'Settings was not reached');
      await padPress(page, BTN.A);
      await page.waitForSelector('#settings.open');
      t.expect(await toSettingsTab(page, 'sound', 'pad'), 'RB did not reach the Sound tab');
      t.expect(await padTo(page, '#set-music'), 'Music was not reached on the Sound tab');
      await padPress(page, BTN.A);
      const music = (await settings(t)).music;
      t.expect(music === false, `music is saved as ${music}`);
      if (music === false) await padPress(page, BTN.A); // put it back
      await closeAll(page);
    },
    'Save now says Saved, with the pad': async (t) => {
      const { page } = t;
      await padMenu(t);
      t.expect(await padTo(page, '#menu-save'), 'Save now was not reached');
      await padPress(page, BTN.A);
      const said = await t.run(() => document.querySelector('.menu-saved').textContent);
      t.expect(/Saved/.test(said), `it says "${said}"`);
      await closeAll(page);
    },
    'quit to title and the game carries on, with the pad': async (t) => {
      const { page } = t;
      await padMenu(t);
      const before = await where(t);
      t.expect(await padTo(page, '#menu-title'), 'Quit to title was not reached');
      await Promise.all([page.waitForNavigation({ timeout: 60_000 }), padPress(page, BTN.A)]); // the page leaves mid-press
      await page.waitForSelector('#tPress');
      await padPress(page, BTN.A); // any button
      await page.waitForSelector('#tPlay');
      await padPress(page, BTN.A); // Play has the focus
      await page.waitForSelector('#tLoad1');
      await padPress(page, BTN.A); // then Load on the latest garden
      await waitForPlay(page);
      const after = await where(t);
      t.expect(after.seed === before.seed && after.time >= before.time, `seed ${before.seed} -> ${after.seed}, time ${before.time.toFixed(1)} -> ${after.time.toFixed(1)}`);
    },
    'B resumes from the menu': async (t) => {
      await padMenu(t);
      await padPress(t.page, BTN.B);
      t.expect(await t.run(() => !window.solarbloom.menu.isOpen && !window.solarbloom.paused), 'the menu is still open, or the game still paused');
    },
  },
};
