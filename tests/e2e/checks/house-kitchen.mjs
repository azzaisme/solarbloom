// #858 + #874 (epic #845): the kitchen and cooking. The House brings a kitchen with a stove, a counter and a table;
// at the stove the real key opens cooking; a vegetable soup and a tomato salad are cooked with the panel's buttons;
// the backpack's Eat one eats the soup and Charge rises; Pylon takes the salad and thanks Bloombot; the Home keeps it.
import { atLeast, atLevel, goOut, HOUSE_SETTINGS, keyOf, press, reviewShot, stock, timeOfDay, visitPiece, walk, where } from '../lib/house.mjs';

const KITCHEN = ['stove', 'counter', 'table'];
const panelText = (t) => t.run(() => (document.querySelector('#ocPanel.open') ? document.querySelector('#ocPanel').innerText.replace(/\s+/g, ' ').trim() : ''));
const closePanel = async (t) => {
  if (!(await t.run(() => !!document.querySelector('#ocPanel.open')))) return;
  await press(t.page, 'Escape');
  await t.page.waitForFunction(() => !document.querySelector('#ocPanel.open'), null, { timeout: 5_000 }).catch(() => {});
};

/** Crops kept from harvests in the basket and Food in the backpack: enough for a soup and a salad. */
const groceries = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    g.sim.state.salvage.basket = { potato: 2, radish: 1, tomato: 2, lettuce: 1 };
    if (g.sim.inventory.count('food') < 3) g.sim.inventory.add('food', 3 - g.sim.inventory.count('food'));
  });

/** The stove's cooking opened with the real key (the House or bigger). */
async function openStove(t) {
  await atLeast(t, 3);
  await closePanel(t);
  const v = await visitPiece(t.page, 'stove');
  await press(t.page, await keyOf(t.page, 'interact'));
  await t.page.waitForSelector('#ocPanel.open', { timeout: 10_000 });
  return v;
}

/** A soup and a salad in the backpack (cooked at the stove if there are none). */
async function meals(t) {
  const n = await t.run(() => ({ soup: window.solarbloom.sim.inventory.count('soup'), salad: window.solarbloom.sim.inventory.count('salad') }));
  if (n.soup && n.salad) return;
  await groceries(t);
  await openStove(t);
  for (const m of ['soup', 'salad']) {
    if (n[m]) continue;
    await t.page.waitForFunction((m) => !document.querySelector(`#ocPanel [data-act="cook"][data-arg="${m}"]`)?.disabled, m, { timeout: 10_000 });
    await t.page.click(`#ocPanel [data-act="cook"][data-arg="${m}"]`);
    await t.page.waitForFunction((m) => window.solarbloom.sim.inventory.count(m) > 0, m, { timeout: 10_000 });
  }
  await closePanel(t);
}

export default {
  topic: 'house-kitchen',
  about: "The House's kitchen: a stove, a counter and a table; cooking at the stove, eating a meal for Charge, and giving one to a Keeper.",
  areas: ['house', 'bot'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = async (t) => {
      await stock(t.page);
      await timeOfDay(t.page, 0.4); // morning, so the kitchen is in daylight
    };
    await t.state.prep(t);
  },
  checks: {
    'the Cottage has no stove, counter or table': async (t) => {
      await atLevel(t, 2);
      const has = await t.run((ids) => window.solarbloom.sim.house.furniture().filter((f) => ids.includes(f.id)).map((f) => f.id), KITCHEN);
      t.expect(!has.length, `the Cottage has ${has.join(', ')}`);
    },
    'the House brings the stove, the counter and the table, in the kitchen': async (t) => {
      await atLevel(t, 3);
      const pieces = await t.run((ids) => window.solarbloom.sim.house.furniture().filter((f) => ids.includes(f.id)).map((f) => `${f.id}@${f.x},${f.z}:${window.solarbloom.sim.house.roomAt(f.x, f.z)?.id}`), KITCHEN);
      t.expect(pieces.length === 3 && pieces.every((p) => p.endsWith(':kitchen')), pieces.join(' '));
      await reviewShot(t, '3-house-from-door');
    },
    'Bloombot walks into the kitchen, in view': async (t) => {
      await atLevel(t, 3);
      const k = await t.run(() => window.solarbloom.sim.house.rooms().find((r) => r.id === 'kitchen'));
      const mid = k.x + Math.floor(k.w / 2);
      const there = await walk(t.page, mid, k.z + k.d - 1, mid, k.z);
      const w = await where(t.page);
      t.expect(there && w.room === 'kitchen' && w.blocking === 0, `in the ${w.room}, ${w.blocking} walls in the way`);
      await reviewShot(t, '3-kitchen');
    },
    'Bloombot walks up to the counter': async (t) => {
      await atLeast(t, 3);
      const v = await visitPiece(t.page, 'counter');
      t.expect(v.ok, `the counter: "${v.text}"`);
    },
    'Bloombot walks up to the table': async (t) => {
      await atLeast(t, 3);
      const v = await visitPiece(t.page, 'table');
      t.expect(v.ok, `the table: "${v.text}"`);
    },
    'facing the stove offers to cook': async (t) => {
      await atLeast(t, 3);
      const v = await visitPiece(t.page, 'stove');
      t.expect(v.ok && /Cook at the stove/.test(v.text), `at the stove: "${v.text}"`);
      await reviewShot(t, '3-stove');
    },
    'the real key at the stove opens cooking: four recipes': async (t) => {
      await openStove(t);
      const text = await panelText(t);
      t.expect(/The stove/.test(text) && /Vegetable soup/.test(text) && /Tomato salad/.test(text) && /Corn bake/.test(text) && /Pumpkin pie/.test(text), `the panel: "${text.slice(0, 200)}"`);
      await closePanel(t);
    },
    'with nothing to cook with, every Cook waits': async (t) => {
      const basket = await t.run(() => {
        const sv = window.solarbloom.sim.state.salvage;
        const was = sv.basket;
        sv.basket = {};
        return was;
      });
      await openStove(t);
      const n = await t.page.locator('#ocPanel [data-act="cook"]:disabled').count();
      t.expect(n === 4, `${n} of 4 Cook buttons wait`);
      await t.shot('3-cooking-empty');
      await closePanel(t);
      await t.run((b) => (window.solarbloom.sim.state.salvage.basket = b ?? {}), basket);
    },
    "Cook puts a soup in the backpack and takes its potatoes, radish and Food": async (t) => {
      await groceries(t);
      await openStove(t);
      await t.page.waitForFunction(() => !document.querySelector('#ocPanel [data-act="cook"][data-arg="soup"]')?.disabled, null, { timeout: 10_000 });
      await t.shot('3-cooking-ready');
      const was = await t.run(() => ({ soup: window.solarbloom.sim.inventory.count('soup'), food: window.solarbloom.sim.inventory.count('food') }));
      await t.page.click('#ocPanel [data-act="cook"][data-arg="soup"]');
      await t.page.waitForFunction((n) => window.solarbloom.sim.inventory.count('soup') > n, was.soup, { timeout: 5_000 }).catch(() => {});
      const cooked = await t.run(() => ({ soup: window.solarbloom.sim.inventory.count('soup'), basket: { ...window.solarbloom.sim.state.salvage.basket }, food: window.solarbloom.sim.inventory.count('food') }));
      t.expect(cooked.soup === was.soup + 1 && !cooked.basket.potato && !cooked.basket.radish && cooked.food === was.food - 1, `was ${JSON.stringify(was)}, now ${JSON.stringify(cooked)}`);
      await closePanel(t);
    },
    'Cook makes a tomato salad': async (t) => {
      await groceries(t);
      await openStove(t);
      const was = await t.run(() => window.solarbloom.sim.inventory.count('salad'));
      await t.page.waitForFunction(() => !document.querySelector('#ocPanel [data-act="cook"][data-arg="salad"]')?.disabled, null, { timeout: 10_000 });
      await t.page.click('#ocPanel [data-act="cook"][data-arg="salad"]');
      await t.page.waitForFunction((n) => window.solarbloom.sim.inventory.count('salad') > n, was, { timeout: 5_000 }).catch(() => {});
      t.expect((await t.run(() => window.solarbloom.sim.inventory.count('salad'))) === was + 1, 'no salad');
      await closePanel(t);
    },
    'the stove says how many of each meal you carry': async (t) => {
      await meals(t);
      await t.run(() => {
        const inv = window.solarbloom.sim.inventory;
        for (const m of ['soup', 'salad']) if (inv.count(m) > 1) inv.take?.(m, inv.count(m) - 1);
      });
      await openStove(t);
      const text = await panelText(t);
      t.expect(/You have 1 in your backpack/.test(text), `the panel: "${text.slice(0, 300)}"`);
      await t.shot('3-cooking-cooked');
      await closePanel(t);
    },
    'the soup in the backpack says what it is, what eating it gives, and where it is from': async (t) => {
      await meals(t);
      await t.page.keyboard.press('Tab');
      await t.page.waitForSelector('#bpScreen.open');
      await t.page.click('#bpmat-soup');
      await t.page.waitForSelector('#bp-eat');
      const detail = await t.run(() => document.querySelector('#bpDetail').innerText.replace(/\s+/g, ' '));
      t.expect(/Vegetable soup/.test(detail) && /Eat one \(40 Charge\)/.test(detail) && /Cooked at the stove in your kitchen/.test(detail) && /give it to a Keeper/.test(detail), `"${detail.slice(0, 160)}"`);
      await t.shot('3-backpack-soup');
      await t.page.keyboard.press('Tab');
      await t.page.waitForFunction(() => !document.querySelector('#bpScreen.open'));
    },
    "the backpack's Eat one eats the soup and Charge rises by 40": async (t) => {
      await meals(t);
      await t.run(() => window.solarbloom.sim.charge.drainForTest());
      const before = await t.run(() => ({ v: window.solarbloom.sim.charge.value(), soup: window.solarbloom.sim.inventory.count('soup') }));
      await t.page.keyboard.press('Tab');
      await t.page.waitForSelector('#bpScreen.open');
      await t.page.click('#bpmat-soup');
      await t.page.waitForSelector('#bp-eat');
      await t.page.click('#bp-eat');
      await t.settle(300);
      const live = await t.run(() => document.querySelector('.bp-live')?.textContent ?? '');
      t.expect(/Eating Vegetable soup/.test(live), `Eat one says: "${live}"`);
      await t.page.keyboard.press('Tab');
      await t.page.waitForFunction(() => !document.querySelector('#bpScreen.open'));
      // eating takes game time: run it now rather than wait for it
      for (let i = 0; i < 60 && (await t.run(() => window.solarbloom.sim.charge.eating)); i++) await t.step(1);
      const after = await t.run(() => ({ v: window.solarbloom.sim.charge.value(), soup: window.solarbloom.sim.inventory.count('soup') }));
      t.expect(after.v >= before.v + 40 - 0.01 && after.soup === before.soup - 1, `Charge ${before.v.toFixed(1)} → ${after.v.toFixed(1)} (the house trickles too); soups ${before.soup} → ${after.soup}`);
    },
    'Pylon takes a meal as a gift and thanks Bloombot for it': async (t) => {
      await meals(t);
      const pylon = await t.run(() => {
        const g = window.solarbloom;
        // the salad the only meal carried (a Keeper takes the first thing it loves that Bloombot carries, and a soup
        // comes before a salad: as in play, where the soup was eaten first)
        const soups = g.sim.inventory.count('soup');
        if (soups) g.sim.inventory.take('soup', soups);
        g.sim.state.salvage.keepers.pylon = { step: 'settled' };
        g.sim.gates.open('g-mastRow', true);
        g.sim.areas.clear('mastRow', true); // its fog lifted, so Pylon and Bloombot are in sight for the shot
        return { ...g.sim.keepers.pose('pylon'), thanks: g.sim.keepers.story('pylon').mealThanks, hearts: g.sim.keepers.hearts('pylon') };
      });
      await goOut(t.page);
      await t.run(([x, z]) => {
        const g = window.solarbloom;
        g.bot.teleport('g', Math.floor(x) + 0.5, Math.floor(z) + 1.5);
        g.bot.turnTo(Math.PI); // facing north, to Pylon
        g.bot.lastInput = 'keys';
        g.pointer.inside = false;
      }, [pylon.x, pylon.z]);
      await t.page.waitForFunction(() => /Pylon/.test(document.getElementById('prompt')?.innerText ?? ''), null, { timeout: 30_000, polling: 100 }).catch(() => {});
      await t.settle(3000); // the lifted fog fades (for the shot)
      const salad = await t.run(() => window.solarbloom.sim.inventory.count('salad'));
      const offer = await t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
      await press(t.page, await keyOf(t.page, 'interact'));
      const bubble = await t.page
        .waitForFunction((th) => (document.querySelector('.oc-bubble:not([hidden])')?.textContent.includes(th) ? document.querySelector('.oc-bubble').textContent : ''), pylon.thanks, { timeout: 10_000 })
        .then((h) => h.jsonValue())
        .catch(() => t.run(() => document.querySelector('.oc-bubble')?.textContent ?? ''));
      const gave = await t.run(() => ({ salad: window.solarbloom.sim.inventory.count('salad'), hearts: window.solarbloom.sim.keepers.hearts('pylon') }));
      t.expect(gave.salad === salad - 1 && gave.hearts === pylon.hearts + 1 && bubble.includes(pylon.thanks), `Pylon (offered "${offer}"): salads ${salad} → ${gave.salad}, hearts ${pylon.hearts} → ${gave.hearts}, says "${bubble}"`);
      await reviewShot(t, '3-pylon-meal');
    },
    'at the Home the stove, the counter and the table are still in the kitchen': async (t) => {
      await atLeast(t, 4);
      const home = await t.run((ids) => window.solarbloom.sim.house.furniture().filter((f) => ids.includes(f.id)).map((f) => window.solarbloom.sim.house.roomAt(f.x, f.z)?.id), KITCHEN);
      t.expect(home.length === 3 && home.every((r) => r === 'kitchen'), home.join(', '));
      const k4 = await t.run(() => window.solarbloom.sim.house.rooms().find((r) => r.id === 'kitchen'));
      const mid4 = k4.x + Math.floor(k4.w / 2);
      await walk(t.page, mid4, k4.z + k4.d - 1, mid4, k4.z);
      await reviewShot(t, '4-kitchen');
    },
    "the Home's stove still cooks": async (t) => {
      await atLeast(t, 4);
      const v = await visitPiece(t.page, 'stove');
      t.expect(v.ok && /Cook at the stove/.test(v.text), `at the stove: "${v.text}"`);
    },
  },
};
