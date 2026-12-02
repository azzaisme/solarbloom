// E23.1 (#355): no idle mechanics. A hidden tab waits, exactly as a closed game: the world does not advance while
// hidden, nothing is paid back when the tab returns, and no "catching up" toast appears. The "Pause when the window
// is not in focus" setting is off, so only the hidden page can be what pauses it. Hidden and back are real time:
// the point is that real time passing while hidden adds nothing.
import { collectConsoleErrors } from '../lib/ui.mjs';

const simTime = (t) => t.run(() => window.solarbloom.sim.time);
const setHidden = (t, h) =>
  t.run((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, h);

/** Hides the tab for three seconds of real time; returns the game's time as it was hidden and as it came back. */
async function hideAWhile(t) {
  await setHidden(t, true);
  const t0 = await simTime(t);
  await t.settle(3000);
  const t1 = await simTime(t);
  return { t0, t1 };
}

/** Shows the tab again and lets a second run; how far the game went in how much real time. */
async function showAgain(t, t1) {
  const wallBack = Date.now();
  await setHidden(t, false);
  await t.page.waitForFunction((t1) => window.solarbloom.sim.time > t1, t1, { timeout: 30_000 });
  await t.settle(1000);
  const t2 = await simTime(t);
  return { ran: t2 - t1, wall: (Date.now() - wallBack) / 1000 };
}

export default {
  topic: 'hidden-tab',
  about: 'A hidden tab waits like a closed game: nothing advances, nothing is paid back, no catching-up toast.',
  areas: ['ui', 'save'],
  settings: { pauseOnBlur: false },
  setup: collectConsoleErrors,
  checks: {
    'the game runs while the tab shows': async (t) => {
      const a = await simTime(t);
      const ran = await t.page.waitForFunction((a) => window.solarbloom.sim.time > a + 1, a, { timeout: 30_000 }).then(() => true, () => false);
      t.expect(ran, 'the game did not advance a second while showing');
    },
    'a few seconds hidden advance the game not at all': async (t) => {
      const { t0, t1 } = await hideAWhile(t);
      await showAgain(t, t1);
      t.expect(t1 === t0, `the game went on ${(t1 - t0).toFixed(2)} s while hidden`);
    },
    'back, it carries on from where it was, no faster than real time': async (t) => {
      const { t1 } = await hideAWhile(t);
      const { ran, wall } = await showAgain(t, t1);
      t.expect(ran <= wall + 0.5, `${ran.toFixed(2)} s of game in ${wall.toFixed(2)} s: something was paid back`);
    },
    'no "catching up" toast when the tab comes back': async (t) => {
      const { t1 } = await hideAWhile(t);
      await showAgain(t, t1);
      const toasts = await t.run(() => document.querySelector('#toasts')?.textContent ?? '');
      t.expect(!/catching up|while you were away/i.test(toasts), `a toast says "${toasts}"`);
      await t.shot('back');
    },
    'no errors in the console': (t) => t.expect(!t.state.consoleErrors.length, t.state.consoleErrors.join(' / ')),
  },
};
