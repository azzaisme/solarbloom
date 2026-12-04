// E22.6 (#343): the backpack at 150% interface size in high contrast still fits the screen and passes axe-core.
import { axe, cardFits, seedBackpack } from './backpack.mjs';

// #620 added the Bloombot tab after Items
const TABS = ['Items', 'Bloombot', 'Requests', 'Journal', 'Collection', 'Blueprints'];

/** Opens the backpack with Tab and visits each tab in turn with E, calling `fn(tab)` on each. */
async function eachTab(t, fn) {
  await seedBackpack(t);
  await t.page.keyboard.press('Tab');
  await t.page.waitForSelector('#bpScreen.open');
  for (const tab of TABS) {
    await t.page.waitForFunction((name) => document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent === name, tab, { timeout: 5000 });
    await fn(tab);
    await t.page.keyboard.press('KeyE');
  }
  await t.run(() => window.solarbloom.closeAll());
}

export default {
  topic: 'backpack-contrast',
  about: 'The backpack at 150% interface size in high contrast fits the screen and passes axe-core.',
  areas: ['ui'],
  settings: { uiScale: 150, highContrast: true },
  setup: seedBackpack,
  checks: {
    'every backpack tab stays on screen at 150% in high contrast': (t) =>
      eachTab(t, async (tab) => {
        t.expect(await cardFits(t, 1), `${tab} runs off screen`);
        if (tab === 'Items') await t.shot('items-150-contrast');
      }),
    'every backpack tab passes axe-core at 150% in high contrast': (t) =>
      eachTab(t, async (tab) => {
        const bad = await axe(t, '#bpScreen');
        t.expect(!bad.length, `${tab}: ${bad.join('; ')}`);
      }),
  },
};
