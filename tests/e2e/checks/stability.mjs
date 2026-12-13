// Stability (8 Dec 2026 review): a throw in one system of a frame doesn't stop the world; one that keeps throwing
// saves the garden and shows the calm card ("Your garden is saved"), and the garden opens again from that save.
import { waitForGame } from '../lib/start-game.mjs';

/** Throws in a made-up system for `frames` frames (Game.injectFault), or until cleared when `frames` is 0. */
const inject = (t, frames) =>
  t.run(async (frames) => {
    const g = window.solarbloom;
    g.injectFault = 'test fault';
    if (!frames) return;
    for (let i = 0; i < frames; i++) await new Promise((r) => requestAnimationFrame(r));
    g.injectFault = undefined;
  }, frames);

export default {
  topic: 'stability',
  about: 'One failing system never stops the world; one that keeps failing saves the garden and shows a calm card.',
  areas: ['save', 'ui'],
  checks: {
    'a system that fails for a few frames is counted, and the world goes on': async (t) => {
      const before = await t.run(() => window.solarbloom.sim.time);
      await inject(t, 5);
      const ran = await t.page.waitForFunction((a) => window.solarbloom.sim.time > a + 0.5, before, { timeout: 30_000 }).then(() => true, () => false);
      t.expect(ran, 'the world stopped after a few failing frames');
      const counts = await t.run(() => window.solarbloom.guard.counts);
      t.expect(counts['test fault'] >= 4 && counts['test fault'] <= 6, `counted ${JSON.stringify(counts)}, wanted about 5 failures of "test fault"`);
      t.expect(!(await t.page.$('.cr-veil')), 'the card showed for a short-lived failure');
    },
    'a system that keeps failing saves the garden, shows the card, and the garden opens again': {
      timeout: 300_000,
      run: async (t) => {
        // something to find again: a known amount of play
        await t.step(42);
        const time = await t.run(() => window.solarbloom.sim.time);
        await inject(t, 0);
        await t.page.waitForSelector('.cr-veil', { timeout: 15_000 });
        const card = await t.run(() => ({
          title: document.querySelector('#cr-title')?.textContent,
          body: document.querySelector('#cr-body')?.textContent,
          buttons: [...document.querySelectorAll('.cr-veil button')].map((b) => b.textContent),
          focused: document.activeElement?.textContent,
        }));
        t.log(JSON.stringify(card));
        t.expect(card.title === 'Your garden is saved', `the card says "${card.title}"`);
        t.expect(card.buttons.join('|') === 'Return to title|Copy report', `the buttons are ${card.buttons.join(', ')}`);
        t.expect(card.focused === 'Return to title', `the focus is on "${card.focused}"`);
        await t.shot('crash-card');
        // the report survives a reload: the error, where, the build, and the flag that this session ended badly
        const report = await t.run(() => ({ r: JSON.parse(localStorage.getItem('solarbloom.crash') ?? 'null'), session: localStorage.getItem('solarbloom.session') }));
        t.expect(report.r?.source === 'frame: test fault', `the report's source is ${report.r?.source}`);
        t.expect(report.r?.saved === true, 'the report says the garden was not saved');
        t.expect(/Injected fault/.test(report.r?.message ?? ''), `the report's message is ${report.r?.message}`);
        t.expect(!!report.r?.build, 'the report has no build');
        t.expect(report.session === 'crashed', `the session flag is ${report.session}`);
        // the world has stopped (the card is over a still frame)
        const t0 = await t.run(() => window.solarbloom.sim.time);
        await t.settle(1000);
        t.expect((await t.run(() => window.solarbloom.sim.time)) === t0, 'the world kept running under the card');
        // Copy report: copied, or the text shown to copy by hand
        await t.page.click('[data-copy]');
        await t.settle(300);
        const copy = await t.run(() => ({ label: document.querySelector('[data-copy]')?.textContent, shown: !document.querySelector('.cr-text')?.hidden }));
        t.expect(copy.label === 'Copied' || copy.shown, `Copy report did nothing (${JSON.stringify(copy)})`);
        await t.shot('crash-card-copied');
        // Return to title, then open the garden: it is where the card said it was saved
        await t.page.click('.cr-veil .cf-keep');
        await t.page.waitForURL(/title=1/, { timeout: 30_000 });
        await t.page.goto(`${t.base.replace(/\/$/, '')}/?slot=1`, { waitUntil: 'domcontentloaded' });
        await waitForGame(t.page);
        const back = await t.run(() => window.solarbloom.sim.time);
        t.expect(back >= time, `the garden opened at ${back.toFixed(1)} s of play, saved at ${time.toFixed(1)} s or later`);
        t.expect(!(await t.page.$('.cr-veil')), 'the card is still up in the new game');
      },
    },
  },
};
