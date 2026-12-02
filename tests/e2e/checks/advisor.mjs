// E23.1.5 (#369): no upgrade drawer and no prices in the walking view, and the advisor speaking through the one
// objective line. A new game: no Upgrades button, U opens nothing, no buy button anywhere; the objective names what the
// fountain wants; when bloombot runs low the line under the goal says so, then goes back once charged.
import { collectConsoleErrors } from '../lib/ui.mjs';

const title = (t) => t.run(() => document.querySelector('#objTitle')?.textContent ?? '');
const nextLine = (t) => t.run(() => document.querySelector('#objNext')?.textContent ?? '');
/** The card asks the advisor twice a second: wait for its line to match (or not). */
const lineIs = (t, re, yes = true) =>
  t.page.waitForFunction(([src, yes]) => new RegExp(src, 'i').test(document.querySelector('#objNext')?.textContent ?? '') === yes, [re.source, yes], { timeout: 10_000 }).catch(() => {});

export default {
  topic: 'advisor',
  about: 'No upgrades or prices in the walking view; the advisor speaks through the one objective line.',
  areas: ['ui', 'hud', 'story'],
  setup: async (t) => {
    collectConsoleErrors(t);
    await t.settle(1500);
  },
  checks: {
    'no Upgrades button, drawer or buy button anywhere': async (t) => {
      t.expect(await t.run(() => !document.querySelector('#upgBtn') && !document.querySelector('#upgrades') && !document.querySelector('[data-buy]')), 'an Upgrades button, drawer or buy button is in the page');
    },
    'U opens nothing': async (t) => {
      await t.page.keyboard.press('KeyU');
      await t.settle(400);
      t.expect(await t.run(() => !document.querySelector('.drawer.open')), 'U opened a drawer');
    },
    'the objective names the fountain and every part it wants': async (t) => {
      const start = await title(t);
      const all = await t.run(() => document.querySelector('#obj')?.textContent ?? ''); // #605: the goal, its parts, the next step
      t.expect(/fountain/i.test(start) && /Scrap/.test(all) && /Seeds/.test(all) && /Park/.test(all), `"${start}" / "${all}"`);
      await t.shot('start');
    },
    'running low shows under the goal, the goal kept': async (t) => {
      const start = await title(t);
      await t.run(() => window.solarbloom.sim.charge.drainForTest());
      await lineIs(t, /running low/);
      const low = await nextLine(t);
      t.expect(/running low/i.test(low) && (await title(t)) === start, `the line says "${low}", the goal "${await title(t)}" (was "${start}")`);
      await t.shot('low');
      await t.run(() => window.solarbloom.sim.charge.refillForTest());
      await lineIs(t, /running low/, false);
    },
    'the next step goes back to the fountain once charged': async (t) => {
      const start = await title(t);
      await t.run(() => window.solarbloom.sim.charge.drainForTest());
      await lineIs(t, /running low/);
      await t.run(() => window.solarbloom.sim.charge.refillForTest());
      await lineIs(t, /running low/, false);
      const back = await nextLine(t);
      t.expect(!/running low/i.test(back) && (await title(t)) === start, `the line says "${back}", the goal "${await title(t)}" (was "${start}")`);
    },
    "the advisor's own step is part of the loop": async (t) => {
      const hint = await t.run(() => window.solarbloom.sim.advisor.suggest());
      t.expect(['keeper', 'restore'].includes(hint.topic) && !/upgrade|buy|price|afford|saving/i.test(hint.text), `the advisor says "${hint.text}" (${hint.topic})`);
    },
    'no errors in the console': (t) => t.expect(!t.state.consoleErrors.length, t.state.consoleErrors.join(' / ')),
  },
};
