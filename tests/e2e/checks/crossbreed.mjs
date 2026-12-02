// Crossbreeding in the game (E23.6.2, #391), on the keyboard alone and the pad alone: with the Crossbreeds research
// bought, a ripe Radish beside a growing Lettuce; harvesting it finds the cross, a toast names it, the empty planter's
// picker offers it, the arrows / d-pad and Enter / A plant it, and the growing cross is named for both parents.
// Converted from the old crossbreed.e2e.mjs.
import { startGame } from '../lib/start-game.mjs';
import { closePanel, frames, game, moveTo, PAD_SCRIPT, pressPad } from '../lib/garden.mjs';

const CROSS = '#ocPanel button[data-arg="radish+lettuce"]';
const DEVS = { keys: 'with the keys', pad: 'with a pad' };
const interact = (t, dev) => (dev === 'pad' ? pressPad(t, 0) : t.page.keyboard.press('KeyE'));
const go = (t, dev) => (dev === 'pad' ? pressPad(t, 0) : t.page.keyboard.press('Enter'));

export default {
  topic: 'crossbreed',
  about: 'A ripe crop harvested beside another finds their cross, which is planted from the picker with the keys or a pad.',
  areas: ['garden', 'farm', 'input', 'pad'],
  // the virtual pad goes in before the game loads (it reads navigator.getGamepads), so setup opens the page itself
  start: 'none',
  setup: async (t) => {
    await t.page.addInitScript(PAD_SCRIPT);
    await startGame(t.page, t.base, { query: 'gfx=deck' });
    // A farm a little way in: Tide awake, the Crossbreeds research bought, a sunny day, and two planters side by side
    // by the fountain.
    t.state.ids = await game(t, (g, s) => {
      const sv = s.state.salvage;
      sv.tier = 1;
      sv.keepers.tide = { step: 'request1' };
      sv.research = { analysed: [], done: ['fm-crossbreed'], running: [], levels: { crossbreed: 1 } };
      s.weather.forceForTest('sunny', 1e12);
      for (let x = 10; x < 16; x++)
        for (let z = 12; z < 17; z++) {
          const u = s.grid.get('g', x, z);
          if (!u || u.occupantId) continue;
          u.blocked = false;
          u.feature = undefined;
          u.ground = 'restored';
          u.pollution = 0;
          u.bloom = 1;
          s.grid.touch(u);
          g.chunks.markTile(u);
        }
      s.inventory.add('planks', 6);
      const a = s.build.place('planter', 'g', 12, 14);
      const b = s.build.place('planter', 'g', 13, 14);
      (sv.crops ??= []).push('lettuce');
      return { a: a?.id, b: b?.id };
    });
    if (!t.state.ids.a || !t.state.ids.b) t.fail(`could not build the two planters (${JSON.stringify(t.state.ids)})`);
  },
  checks: {
    'facing a ripe radish, Interact offers to harvest it': async (t) => {
      await scene(t);
      const target = await game(t, (g) => g.interactTarget());
      t.expect(target?.id === `planter:${t.state.ids.a}` && target?.verb === 'Harvest', `the target is "${target?.verb} ${target?.name}" (${target?.id})`);
    },
    ...Object.fromEntries(
      Object.entries(DEVS).flatMap(([dev, how]) => [
        [
          `${how}: harvesting a ripe radish beside lettuce finds their cross`,
          async (t) => {
            const crosses = await harvest(t, dev);
            t.expect(crosses?.includes('radish+lettuce'), `the crosses known are ${JSON.stringify(crosses)}`);
          },
        ],
        [
          `${how}: a toast names the new cross`,
          async (t) => {
            await harvest(t, dev);
            // toasts take turns: the cross's comes once the one before it has gone
            const toast = await t.page
              .waitForFunction(() => /Radish × Lettuce/.test(document.querySelector('#toasts')?.textContent ?? '') && document.querySelector('#toasts').textContent, null, { timeout: 20_000 })
              .then((h) => h.jsonValue())
              .catch(() => t.page.evaluate(() => `(not seen) ${document.querySelector('#toasts')?.textContent ?? ''}`));
            t.expect(/Radish × Lettuce/.test(toast), `the toasts read "${toast.slice(0, 80)}"`);
            await t.shot(`cross-found-${dev}`);
          },
        ],
        [
          `${how}: the empty planter offers the cross`,
          async (t) => {
            const open = await openEmpty(t, dev);
            t.expect(open, 'Interact did not open the empty planter');
            t.expect(!!(await t.page.$(CROSS)), 'the picker has no Radish × Lettuce');
            await closePanel(t);
          },
        ],
        [
          `${how}: the ${dev === 'pad' ? 'd-pad reaches' : 'arrow keys reach'} the cross in the picker`,
          async (t) => {
            await openEmpty(t, dev);
            const there = await moveTo(t, CROSS, dev);
            t.expect(there, `the focus stopped at ${await t.page.evaluate(() => document.activeElement?.id || document.activeElement?.getAttribute('data-arg') || document.activeElement?.tagName)}`);
            await t.shot(`cross-picker-${dev}`);
            await closePanel(t);
          },
        ],
        [
          `${how}: ${dev === 'pad' ? 'A' : 'Enter'} plants the cross`,
          async (t) => {
            const bed = await plantCross(t, dev);
            t.expect(bed.bed.crop === 'radish' && bed.bed.cross === 'lettuce' && !bed.open, `after the press: ${JSON.stringify(bed)}`);
          },
        ],
        [
          `${how}: the growing cross is named for both parents`,
          async (t) => {
            await plantCross(t, dev);
            await frames(t, 10);
            await interact(t, dev);
            await t.page.waitForSelector('#ocPanel.open', { timeout: 10_000 }).catch(() => {});
            const title = await t.page.evaluate(() => document.querySelector('#ocPanel h2')?.textContent ?? '');
            t.expect(/Radish × Lettuce/.test(title), `the panel's title is "${title}"`);
            await t.shot(`cross-growing-${dev}`);
            await closePanel(t);
          },
        ],
      ]),
    ),
  },
};

/**
 * The scene each check starts from: a ripe Radish and a growing Lettuce side by side, the cross not yet found, Seeds
 * to plant it, no panel open and Bloombot facing the Radish.
 */
async function scene(t) {
  await closePanel(t);
  await game(
    t,
    (g, s, { a, b }) => {
      const sv = s.state.salvage;
      sv.crosses = (sv.crosses ?? []).filter((k) => k !== 'radish+lettuce');
      s.inventory.add('seeds', 4);
      for (const [id, crop] of [[a, 'radish'], [b, 'lettuce']]) {
        const m = s.machine(id);
        if (sv.planters) delete sv.planters[id];
        s.farm.plant(m, crop);
      }
      sv.planters[a].grown = 1;
      for (const id of [a, b]) s.bus.emit('planter.changed', { machineId: id });
      g.bot.teleport('g', 12.5, 15.6);
      g.bot.pose.facing = Math.PI;
      g.bot.walk = undefined;
    },
    t.state.ids,
  );
  await frames(t, 3);
}

/**
 * The scene, then Interact harvests the Radish. The news before it has had its turn first: a new garden queues its own
 * welcome toasts (the house's gift, the old shed), and toasts take turns, so they are let go here rather than waited
 * out (each stays 5 to 14 s, four can wait).
 */
async function harvest(t, dev) {
  await scene(t);
  await game(t, (g) => {
    const toasts = g.hud.toasts;
    toasts.queue.length = 0;
    toasts.readUntil = 0;
    document.querySelector('#toasts')?.replaceChildren();
  });
  await interact(t, dev);
  return t.page
    .waitForFunction(() => window.solarbloom.sim.state.salvage.crosses?.includes('radish+lettuce') && window.solarbloom.sim.state.salvage.crosses, null, { timeout: 5_000 })
    .then((h) => h.jsonValue())
    .catch(() => t.page.evaluate(() => window.solarbloom.sim.state.salvage.crosses));
}

/** Harvested, then Interact on the now empty planter opens its panel. True once it is open. */
async function openEmpty(t, dev) {
  await harvest(t, dev);
  for (let i = 0; i < 6; i++) {
    // the harvest's own act runs a moment first: Interact again until the panel opens
    await interact(t, dev);
    if (await t.page.waitForSelector('#ocPanel.open', { timeout: 1_000 }).then(() => true, () => false)) return true;
  }
  return false;
}

/** The cross reached in the picker and planted with Enter / A. Returns the bed and whether the panel is still open. */
async function plantCross(t, dev) {
  await openEmpty(t, dev);
  await moveTo(t, CROSS, dev);
  await go(t, dev);
  await frames(t, 3);
  return t.page.evaluate((id) => ({ bed: window.solarbloom.sim.farm.bed(id), open: !!document.querySelector('#ocPanel.open') }), t.state.ids.a);
}
