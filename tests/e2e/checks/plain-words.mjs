// E22.10 (#337): plain words on screen. Bloombot plays the island's first goal with the virtual pad
// (tests/e2e/gamepad-driver.js), the frames stepped by the script, and every HUD string shown on the way is scanned
// for the banned words and for "/" as a rate.
import { usePad } from '../lib/ui.mjs';

const BANNED = /\b(rates?|per second|caps?|overflow\w*|reward at|frontiers?|sealed|specialt(y|ies)|permits?|tiers?|combos?|multipliers?|buffs?|frenzy|full[- ]bloom|biomass|nodes?|seams?|old[- ]city|classic)\b|\/\s*(min|s)\b|[×x]\d/i;

export default {
  topic: 'plain-words',
  about: 'No banned word or rate shows in the HUD over a stretch of play.',
  areas: ['ui', 'hud'],
  setup: async (t) => {
    await usePad(t.page);
  },
  checks: {
    'no banned word or rate shows on screen over a stretch of play': {
      timeout: 300_000,
      run: async (t) => {
        await t.settle(1500);
        await t.shot('walking');
        const res = await t.run(async () => {
          const g = window.solarbloom;
          const d = window.padDriver(g);
          const out = [];
          for (let i = 0; i < 30 * 60 * 12; i++) {
            d.tick();
            g.update(1 / 30);
            if (i % 45 === 0) {
              const hud = document.getElementById('hud');
              // what is on screen: the visible text
              const vis = [...hud.querySelectorAll('*')].filter((e) => e.offsetParent !== null && e.childElementCount === 0).map((e) => e.textContent.trim()).filter(Boolean);
              out.push(...vis);
            }
            if (i % 3000 === 0) await new Promise((r) => setTimeout(r, 0));
            if (d.state.woke) break;
          }
          return { out: [...new Set(out)], woke: d.state.woke, pulses: d.state.pulses };
        });
        const bad = res.out.filter((s) => BANNED.test(s));
        t.log(`${res.out.length} strings seen, ${res.pulses} pulses, the park ${res.woke ? 'woke' : 'did not wake'}`);
        t.expect(bad.length === 0, `banned words or rates: ${bad.slice(0, 8).join(' | ')}`);
      },
    },
  },
};
