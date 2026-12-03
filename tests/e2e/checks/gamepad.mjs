// Bloombot (G.7; #572 for E23's island): a new game played to the island's first goal, fountain step 1 ("Water
// returns", which wakes the park), with only a virtual gamepad: no mouse or keyboard events at all. The scripted
// player (tests/e2e/gamepad-driver.js) reads the game state to choose where to go and acts through
// navigator.getGamepads(): the stick to walk and turn, X to pulse, A held to salvage, A at the fountain to open its
// panel, the d-pad and A to press "Give all I have", B to close panels, d-pad left to eat. The page's frames are
// stepped by the script (30 per simulated second); every frame still reads the pad exactly as in play.
import { foreignInput, usePad, watchForeignInput } from '../lib/ui.mjs';

/** Plays with the pad alone until the park wakes (25 simulated minutes at most), and checks what it took. */
async function playToFirstStep(t) {
  const { page } = t;
  const r = await t.run(async () => {
    const g = window.solarbloom;
    const d = window.padDriver(g);
    for (let i = 0; i < 30 * 60 * 25 && !d.state.woke; i++) {
      d.tick();
      g.update(1 / 30);
      if (i % 3000 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    // what fountain step 1 still wants, if it isn't done
    const f = g.sim.fountain;
    const step = g.sim.state.salvage.tier < 1 ? f.next() : undefined;
    const unmet = [];
    if (step) {
      for (const m of Object.keys(step.delivery)) if (m !== 'biomass' && f.remaining(m) > 0) unmet.push(`${m} ${f.given(m)} of ${step.delivery[m]}`);
      const c = f.condition(step);
      if (!c.done) unmet.push(`${c.label} ${c.have} of ${c.need}`);
    }
    return { ...d.state, minutes: +(g.sim.state.time / 60).toFixed(1), tier: g.sim.state.salvage.tier, unmet };
  });
  const foreign = await foreignInput(page);
  t.log(`after ${r.minutes} min: ${r.pulses} pulses, ${r.salvaged} salvaged, ${r.delivered} handed in`);
  t.expect(r.woke && r.tier >= 1, `fountain step 1 is not done${r.unmet.length ? `; unmet: ${r.unmet.join(', ')}` : ''}\n      what it went for:\n      ${r.trace.join('\n      ')}`);
  t.expect(r.pulses > 0, 'no pulse (X)');
  t.expect(r.salvaged > 0, 'nothing salvaged (A held)');
  t.expect(r.delivered > 0, "nothing handed in at the fountain's panel");
  t.expect(!foreign, `a ${foreign} event reached the page`);
}

export default {
  topic: 'gamepad',
  about: "A new game played with the pad alone wakes the park (the fountain's first step), at 1280 x 800 and 1280 x 720.",
  areas: ['pad', 'input', 'bot', 'ui'],
  setup: async (t) => {
    await usePad(t.page);
    await watchForeignInput(t.page);
  },
  checks: {
    "the pad alone wakes the park, at 1280 x 800": { timeout: 600_000, run: playToFirstStep },
    "the pad alone wakes the park, at 1280 x 720": { viewport: { width: 1280, height: 720 }, timeout: 600_000, run: playToFirstStep },
  },
};
