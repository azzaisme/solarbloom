// E22.6 (#343) and E22.7 (#344): the backpack and the build menu with the keyboard alone and with the pad alone, at
// 1280 x 800. Backpack: open it, read a material, deposit a stack, pin a request; axe-core finds no serious or
// critical issue on any tab. Build menu: build a Solar Panel and place a decoration. (150% interface size in high
// contrast: backpack-contrast.)
import { createRequire } from 'node:module';
import { reachPiece } from '../lib/start-game.mjs';
import { BTN, closeAll, moveTo, padPress, usePad } from '../lib/ui.mjs';

const require = createRequire(import.meta.url);
const { AxeBuilder } = require('@axe-core/playwright');

const mv = (page, sel, dev) => moveTo(page, sel, dev, { slack: 6, tablist: true, pause: 30 });
const go = (page, dev) => (dev === 'pad' ? padPress(page, BTN.A) : page.keyboard.press('Enter'));
const nextTab = (page, dev) => (dev === 'pad' ? padPress(page, BTN.RB) : page.keyboard.press('KeyE'));
const back = (page, dev) => (dev === 'pad' ? padPress(page, BTN.B) : page.keyboard.press('Escape'));
/**
 * Places what is in hand at the square in front of bloombot, as a player without a mouse does (the build view's own
 * checks do the same): no pointer over the page, the camera settled into the view from above, then Place (Space / A)
 * held a few frames and let go.
 */
async function act(page, dev) {
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.pointer.inside = false;
    g.pointerAt = 0;
  });
  await page.waitForTimeout(600); // the camera lifts to look down
  if (dev === 'pad') return padPress(page, BTN.A, 4);
  await page.keyboard.down('Space');
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await page.keyboard.up('Space');
}
const openBuild = (page, dev) => (dev === 'pad' ? padPress(page, BTN.Y) : page.keyboard.press('KeyQ'));

/**
 * An Old City game some way in: things carried and stored, two Keepers asking (none pinned), a page and a blueprint
 * found, the fountain's first step done (so there is build mode), bloombot beside the fountain facing open ground.
 */
export async function seedBackpack(t) {
  await closeAll(t.page);
  await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    Object.assign(sv.pack, { scrap: 30, seeds: 12, copper: 32, timber: 20 });
    Object.assign(sv.store, { copper: 110, scrap: 60, timber: 40 });
    sv.keepers.pylon = { step: 'request1' };
    sv.keepers.tide = { step: 'request1' };
    sv.seen = (sv.seen ?? []).filter((x) => !x.startsWith('pin:'));
    sv.pages = ['p-park-1', 'p-mastRow-1'];
    sv.blueprints = ['networks'];
    sv.tier = Math.max(sv.tier, 1);
    if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
    const f = s.state.machines.find((m) => m.type === 'core' && s.areas.areaOf(m) === 'park');
    g.bot.teleport(f.roofId, f.x + f.size / 2, f.z + f.size + 1.6);
    g.bot.pose.facing = 0; // facing away from the fountain: open ground in front
  });
  await t.settle(300);
}

export async function axe(t, sel) {
  const r = await new AxeBuilder({ page: t.page }).include(sel).analyze();
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} (${v.nodes.length}: ${v.nodes[0].target})`);
}

/** The backpack's card is wholly on screen (`slack` px of give). */
export const cardFits = (t, slack = 0) =>
  t.run((slack) => {
    const r = document.querySelector('#bpScreen .bp-card').getBoundingClientRect();
    return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + slack && r.bottom <= innerHeight + slack;
  }, slack);

const selectedTab = (t) => t.run(() => document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent);

async function openBackpack(t, dev) {
  await seedBackpack(t);
  if (dev === 'pad') {
    await padPress(t.page, BTN.UP);
    if (!(await t.page.waitForSelector('#bpScreen.open', { timeout: 2000 }).then(() => true, () => false))) {
      t.log('the first d-pad up after the keyboard did not open the backpack; pressing again');
      await padPress(t.page, BTN.UP);
    }
  } else await t.page.keyboard.press('Tab');
  await t.page.waitForSelector('#bpScreen.open', { timeout: 10_000 });
  // it opens on the tab used last: each check starts from Items, as a fresh game does
  await toTab(t, dev, 'Items');
}

/** Steps to the backpack's tab called `name` with RB / E. */
async function toTab(t, dev, name) {
  for (let i = 0; i < 6 && (await selectedTab(t)) !== name; i++) {
    await nextTab(t.page, dev);
    await t.page.waitForFunction((was) => document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent !== was, await selectedTab(t), { timeout: 2000 }).catch(() => {});
  }
  if ((await selectedTab(t)) !== name) t.fail(`the ${name} tab was not reached`);
}

/** Pins Tide's request from the Requests tab; returns the live line and Tide's pressed state. */
async function pinTide(t, dev) {
  await toTab(t, dev, 'Requests');
  await t.page.waitForSelector('#bpreq-tide');
  t.expect(await mv(t.page, '#bpreq-tide', dev), "Tide's request was not reached");
  await go(t.page, dev);
  return t.run(() => ({ live: document.querySelector('.bp-live').textContent, pressed: document.querySelector('#bpreq-tide').getAttribute('aria-pressed') }));
}

/** The checks for one device: 'keys' (the keyboard alone) or 'pad' (the pad alone). */
function checksFor(dev) {
  const D = dev === 'pad' ? 'with a pad' : 'with keys';
  return {
    [`${D}: the backpack opens and the game pauses`]: async (t) => {
      await openBackpack(t, dev);
      t.expect(await t.run(() => window.solarbloom.paused), 'the game is not paused');
      await closeAll(t.page);
    },
    [`${D}: reading Copper shows its amounts, where it comes from and the store`]: async (t) => {
      await openBackpack(t, dev);
      t.expect(await mv(t.page, '#bpmat-copper', dev), 'Copper was not reached in the grid');
      const read = await t.run(() => ({ label: document.querySelector('#bpmat-copper').getAttribute('aria-label'), detail: document.querySelector('#bpDetail').innerText, sel: document.querySelector('#bpmat-copper').getAttribute('aria-selected') }));
      t.expect(read.label === 'Copper, 32 of 40 in backpack, 110 in store' && read.sel === 'true' && /Mast Row/.test(read.detail) && /Put away\s*110/.test(read.detail) /* 0cc7b47e's text pass: "In the store" became "Put away" */, `Copper reads "${read.label}" (selected ${read.sel}); detail "${read.detail.replace(/\s+/g, ' ')}"`);
      await t.shot(`items-${dev}`);
      await closeAll(t.page);
    },
    [`${D}: a whole stack of Copper goes into the store`]: async (t) => {
      await openBackpack(t, dev);
      t.expect(await mv(t.page, '#bpmat-copper', dev), 'Copper was not reached in the grid');
      await go(t.page, dev); // Enter / A on the material steps into its moves
      t.expect(await mv(t.page, '#bp-put-stack', dev), '"All of it" was not reached');
      await go(t.page, dev);
      const dep = await t.run(() => ({ live: document.querySelector('.bp-live').textContent, pack: window.solarbloom.sim.inventory.count('copper'), store: window.solarbloom.sim.inventory.stored('copper'), label: document.querySelector('#bpmat-copper').getAttribute('aria-label') }));
      t.expect(dep.live === 'Deposited 32 Copper' && dep.pack === 0 && dep.store === 142, `"${dep.live}", ${dep.pack} carried, ${dep.store} stored (${dep.label})`);
      await closeAll(t.page);
    },
    [`${D}: a request is pinned`]: async (t) => {
      await openBackpack(t, dev);
      const pin = await pinTide(t, dev);
      t.expect(pin.pressed === 'true' && /Pinned: Tide/.test(pin.live), `"${pin.live}", pressed ${pin.pressed}`);
      await t.shot(`requests-${dev}`);
      await closeAll(t.page);
    },
    [`${D}: every backpack tab passes axe-core`]: async (t) => {
      await openBackpack(t, dev);
      for (const tab of ['Items', 'Bloombot', 'Requests', 'Journal', 'Collection', 'Blueprints']) {
        await toTab(t, dev, tab);
        if (dev === 'keys' && !['Items', 'Bloombot', 'Requests'].includes(tab)) await t.shot(`backpack-${tab.toLowerCase()}`);
        const bad = await axe(t, '#bpScreen');
        t.expect(!bad.length, `${tab}: ${bad.join('; ')}`);
      }
      await closeAll(t.page);
    },
    [`${D}: Journal, Collection and Blueprints stay on screen`]: async (t) => {
      await openBackpack(t, dev);
      for (const tab of ['Journal', 'Collection', 'Blueprints']) {
        await toTab(t, dev, tab);
        t.expect(await cardFits(t), `${tab} runs off screen`);
      }
      await closeAll(t.page);
    },
    [`${D}: all the backpack's text is 16 px or more`]: async (t) => {
      await openBackpack(t, dev);
      await toTab(t, dev, 'Blueprints');
      const small = await t.run(() => [...document.querySelectorAll('#bpScreen *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `${e.className || e.tagName}:${getComputedStyle(e).fontSize}`));
      t.expect(!small.length, `smaller text: ${small.slice(0, 4).join(', ')}`);
      await closeAll(t.page);
    },
    [`${D}: closing the backpack resumes the game, and the objective shows the pinned request`]: async (t) => {
      await openBackpack(t, dev);
      await pinTide(t, dev);
      await back(t.page, dev);
      await t.page.waitForFunction(() => !document.querySelector('#bpScreen.open'));
      const after = await t.run(() => ({ paused: window.solarbloom.paused, obj: document.querySelector('#objTitle').innerText }));
      t.expect(!after.paused, 'the game is still paused');
      t.expect(/Tide/.test(after.obj), `the objective shows "${after.obj.replace(/\s+/g, ' ')}"`);
    },
    [`${D}: a Solar Panel is built from the build menu`]: async (t) => {
      const { page } = t;
      await seedBackpack(t);
      await openBuild(page, dev);
      await page.waitForSelector('#buildMenu.open');
      // the Solar Panel is under Power: RB / E to Power, A / Enter steps into it
      await reachPiece(page, dev, 'solar', mv);
      t.expect(await mv(page, '#bm-solar', dev), 'the Solar Panel card was not reached');
      await go(page, dev);
      await page.waitForFunction(() => window.solarbloom.hud.currentTool === 'solar' && !document.querySelector('#buildMenu.open'), null, { timeout: 10_000 });
      const before = await t.run(() => window.solarbloom.sim.state.machines.filter((m) => m.type === 'solar' && !m.starter).map((m) => m.id));
      await act(page, dev);
      await t.settle(400);
      const built = await t.run((before) => {
        const s = window.solarbloom.sim;
        const fresh = s.state.machines.filter((m) => m.type === 'solar' && !m.starter && !before.includes(m.id));
        const scrap = s.inventory.count('scrap');
        for (const m of fresh) s.build.remove(m.id); // put the spot back for the next check
        return { n: fresh.length, scrap };
      }, before);
      t.expect(built.n === 1, `${built.n} Solar Panels were built (${built.scrap} Scrap left)`);
      await closeAll(page);
    },
    [`${D}: a decoration is placed from the build menu`]: async (t) => {
      const { page } = t;
      await seedBackpack(t);
      await t.run(() => (window.solarbloom.bot.pose.facing = Math.PI / 2));
      await openBuild(page, dev);
      await page.waitForSelector('#buildMenu.open');
      // B / Esc back to the kinds, RB / E to Decorations, A / Enter into its groups, then onto All and in
      for (let i = 0; i < 3 && (await t.run(() => window.solarbloom.hud.buildMenu.at)) !== 'kind'; i++) await back(page, dev);
      for (let i = 0; i < 8 && (await t.run(() => document.activeElement?.dataset?.kind)) !== 'decorations'; i++) await nextTab(page, dev);
      await page.waitForFunction(() => document.activeElement?.dataset?.kind === 'decorations', null, { timeout: 10_000 });
      await go(page, dev);
      await page.waitForFunction(() => window.solarbloom.hud.buildMenu.at === 'group', null, { timeout: 10_000 });
      t.expect(await mv(page, '#bmGroups [data-group="all"]', dev), 'Decorations: All was not reached');
      await go(page, dev);
      await page.waitForFunction(() => !!document.querySelector('#bmPieces:not([hidden]):not(.out-fwd) [data-tool^="decor:"]'), null, { timeout: 10_000 });
      await t.settle(260);
      await t.shot(`build-decorations-${dev}`);
      const first = await t.run(() => document.querySelector('#buildMenu .bm-card:not([aria-disabled=true])')?.id);
      t.expect(!!first && (await mv(page, `#${first}`, dev)), 'no decoration card was reached');
      await go(page, dev);
      await page.waitForFunction(() => window.solarbloom.hud.currentTool.startsWith('decor:'), null, { timeout: 10_000 });
      const d0 = await t.run(() => Object.keys(window.solarbloom.sim.state.cozy?.decor ?? {}));
      await act(page, dev);
      await t.settle(400);
      const placed = await t.run((d0) => {
        const g = window.solarbloom;
        const fresh = Object.keys(g.sim.state.cozy?.decor ?? {}).filter((k) => !d0.includes(k));
        for (const k of fresh) {
          const [roofId, x, z] = k.split('|');
          g.cozy.removeDecor(roofId, Number(x), Number(z)); // put the spot back for the next check
        }
        return fresh.length;
      }, d0);
      t.expect(placed === 1, `${placed} decorations were placed`);
      await closeAll(page);
    },
    [`${D}: the build menu passes axe-core on Machines and Decorations`]: async (t) => {
      const { page } = t;
      await seedBackpack(t);
      await openBuild(page, dev);
      await page.waitForSelector('#buildMenu.open');
      await t.shot(`build-machines-${dev}`);
      let bad = await axe(t, '#buildMenu');
      t.expect(!bad.length, `the kinds: ${bad.join('; ')}`);
      for (let i = 0; i < 3 && (await t.run(() => window.solarbloom.hud.buildMenu.at)) !== 'kind'; i++) await back(page, dev);
      for (let i = 0; i < 8 && (await t.run(() => document.activeElement?.dataset?.kind)) !== 'decorations'; i++) await nextTab(page, dev);
      await go(page, dev);
      await page.waitForFunction(() => window.solarbloom.hud.buildMenu.at === 'group', null, { timeout: 10_000 });
      await mv(page, '#bmGroups [data-group="all"]', dev);
      await go(page, dev);
      await page.waitForFunction(() => !!document.querySelector('#bmPieces:not([hidden]):not(.out-fwd) [data-tool^="decor:"]'), null, { timeout: 10_000 });
      await t.settle(260);
      bad = await axe(t, '#buildMenu');
      t.expect(!bad.length, `Decorations: ${bad.join('; ')}`);
      await closeAll(page);
    },
  };
}

export default {
  topic: 'backpack',
  about: 'The backpack and the build menu with the keyboard alone and the pad alone: read, deposit, pin, build, place.',
  areas: ['ui', 'input', 'pad', 'build'],
  setup: async (t) => {
    await usePad(t.page);
    await seedBackpack(t);
  },
  checks: { ...checksFor('keys'), ...checksFor('pad') },
};
