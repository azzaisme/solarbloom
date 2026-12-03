// E22.6 (#343) and E22.7 (#344): the backpack and the build menu with the keyboard alone and with the pad alone, at
// 1280 x 800. Backpack: open it, read a material, deposit a stack, pin a request; axe-core finds no serious or
// critical issue on any tab. Build menu: build a Solar Panel and place a decoration. (150% interface size in high
// contrast: backpack-contrast.)
import { createRequire } from 'node:module';
import { reachPiece } from '../lib/start-game.mjs';
import { PAD, frames, greenPark, lookingDown, padButton, standHome, stillOn, stopBuilding } from '../lib/build.mjs';
import { BTN, closeAll, moveTo, padPress, usePad } from '../lib/ui.mjs';

const require = createRequire(import.meta.url);
const { AxeBuilder } = require('@axe-core/playwright');

const mv = (page, sel, dev) => moveTo(page, sel, dev, { slack: 6, tablist: true, pause: 30 });
const go = (page, dev) => (dev === 'pad' ? padPress(page, BTN.A) : page.keyboard.press('Enter'));
const nextTab = (page, dev) => (dev === 'pad' ? padPress(page, BTN.RB) : page.keyboard.press('KeyE'));
const back = (page, dev) => (dev === 'pad' ? padPress(page, BTN.B) : page.keyboard.press('Escape'));
/**
 * Ready to build: the backpack's materials (seedBackpack), and Bloombot on build-view's patch of green park lawn
 * (tests/e2e/lib/build.mjs greenPark), facing +x. A fresh game's ground by the fountain is still dead, and machines and
 * decorations go only on green ground (BuildSystem.footprintProblem: "Needs green or mossy ground"): the old script
 * built beside the fountain and placed nothing there.
 */
async function readyToBuild(t) {
  await seedBackpack(t);
  if (!t.state.home) await greenPark(t);
  else await standHome(t);
}

/**
 * Places what is in hand on the square in front of Bloombot, as a player without a mouse does (as build-view's "keys
 * alone" checks do): no pointer over the page, the camera settled into the view from above, then Place (Space / A)
 * held over a few frames and let go.
 */
async function act(t, dev, type) {
  await t.run(() => {
    const g = window.solarbloom;
    g.pointer.inside = false;
    g.pointerAt = 0;
  });
  await lookingDown(t);
  const h = t.state.home;
  await stillOn(t, h.x + 3, h.z + 1);
  // Game.botAct does nothing while Bloombot is still in the assemble clip of the last build (the Solar Panel check
  // just before this one plays it, and the clock behind it stops while the build menu pauses the game), nor while
  // the game is paused or a modal is up: a press then is lost, so wait for Bloombot to be free first
  await t.page
    .waitForFunction(() => {
      const g = window.solarbloom;
      return !g.paused && !g.hud.modalOpen && g.bot.visuals.busy !== 'assemble';
    }, null, { timeout: 10_000 })
    .catch(() => {});
  const why = await aimWhy(t, type);
  if (dev === 'pad') await padButton(t, PAD.A, true);
  else await t.page.keyboard.down('Space');
  // a decoration of one square drags as a run (Game.beginDrag): it is placed when Place is let go, not when pressed
  const held = await t.run(() => !!window.solarbloom.drag);
  await frames(t, 3);
  if (dev === 'pad') await padButton(t, PAD.A, false);
  else await t.page.keyboard.up('Space');
  await frames(t, 2);
  const after = await t.run(() => {
    const g = window.solarbloom;
    const fail = document.querySelector('#fail');
    return {
      said: fail && fail.style.display !== 'none' ? fail.innerText.trim() : '',
      tool: g.hud.currentTool,
      paused: g.paused,
      busy: g.bot.visuals.busy ?? 'nothing',
      drag: !!g.drag,
    };
  });
  return `${why}; Place held as a run: ${held}; then in hand ${after.tool}, paused ${after.paused}, Bloombot busy with ${after.busy}, a run still held ${after.drag}${after.said ? `; the game said "${after.said}"` : ''}`;
}
/** Where the build aim is, and (for a machine) what the game says about building there: for a failure's message. */
const aimWhy = (t, type) =>
  t.run((type) => {
    const g = window.solarbloom;
    const tile = g.buildAim().p?.tile;
    if (!tile) return 'no square aimed at';
    const c = type ? g.sim.build.check(type, tile.roofId, tile.x, tile.z) : undefined;
    // for a decoration, what its hologram's tip says is wrong there (Game.previewDecor), if anything
    const tip = document.querySelector('#tip');
    const bad = !type && tip && tip.style.display !== 'none' ? tip.querySelector('.bad')?.textContent?.trim() : '';
    return `aimed at ${tile.x},${tile.z} (${tile.ground})${c && !c.ok ? `: ${c.reason}` : ''}${bad ? `: ${bad}` : ''}`;
  }, type);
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
    // held over two of the game's own frames (it reads the pad once a frame: BotController.readPad acts on the press
    // as it goes down, the keyboard before it or not)
    await padButton(t, PAD.up, true);
    await padButton(t, PAD.up, false);
  } else await t.page.keyboard.press('Tab');
  if (!(await t.page.waitForSelector('#bpScreen.open', { timeout: 5000 }).then(() => true, () => false))) {
    // what took the press instead: an open panel the pad's focus ring works (PadFocus), a modal, the device, the tool
    const why = await t.run(() => {
      const g = window.solarbloom;
      const panel = ['#settings.open', '#bpScreen.open', '#craftScreen.open', '#crateScreen.open', '#menu.open', '#ocPanel.open', '#catPanel:not([hidden])', '#plotPicker.open', '#buildMenu.open', '#inspect.open'].filter((s) => {
        const e = document.querySelector(s);
        return e && !e.hidden && e.getClientRects().length > 0;
      });
      return JSON.stringify({ panels: panel, focus: document.activeElement?.id || document.activeElement?.tagName, device: g.bot.lastInput, tool: g.hud.currentTool, paused: g.pause.list?.(), dialog: !!document.querySelector('[role=alertdialog]') });
    });
    t.fail(`${dev === 'pad' ? 'd-pad up' : 'Tab'} did not open the backpack: ${why}`);
  }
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
    // #605 (68bb68c4): the goal is the fountain's step, and the pinned request is the step under it (#objNext,
    // ObjectiveCard nextStep). Since b8e9d169, once Bloombot can prune and no hedge is pruned through yet, the hedge is
    // the whole card ("the step after can wait"), so this check takes Prune away while it looks (and gives it back).
    [`${D}: closing the backpack resumes the game, and the step under the goal is the pinned request`]: async (t) => {
      await openBackpack(t, dev);
      await pinTide(t, dev);
      const hadPrune = await t.run(() => {
        const a = window.solarbloom.sim.state.salvage.abilities;
        const had = a.includes('prune');
        if (had) a.splice(a.indexOf('prune'), 1);
        return had;
      });
      try {
        await back(t.page, dev);
        await t.page.waitForFunction(() => !document.querySelector('#bpScreen.open'));
        const paused = await t.run(() => window.solarbloom.paused);
        t.expect(!paused, 'the game is still paused');
        // Tide's request in the Keeper's own words (the step names the request, not the Keeper); the card asks again
        // twice a second
        const want = await t.run(() => window.solarbloom.sim.keepers.requests().find((r) => r.id === 'tide')?.text ?? '');
        const shown = await t.page.waitForFunction((want) => !!want && (document.querySelector('#objNext')?.textContent ?? '').includes(want), want, { timeout: 5000 }).then(() => true, () => false);
        const obj = await t.run(() => ({ title: document.querySelector('#objTitle')?.innerText ?? '', next: document.querySelector('#objNext')?.textContent ?? '' }));
        t.expect(shown, `under the goal "${obj.title.replace(/\s+/g, ' ')}" the step says "${obj.next.replace(/\s+/g, ' ')}", not Tide's request "${want}"`);
      } finally {
        if (hadPrune) await t.run(() => window.solarbloom.sim.state.salvage.abilities.push('prune'));
      }
    },
    [`${D}: a Solar Panel is built from the build menu`]: async (t) => {
      const { page } = t;
      await readyToBuild(t);
      await openBuild(page, dev);
      await page.waitForSelector('#buildMenu.open');
      // the Solar Panel is under Power: RB / E to Power, A / Enter steps into it
      await reachPiece(page, dev, 'solar', mv);
      t.expect(await mv(page, '#bm-solar', dev), 'the Solar Panel card was not reached');
      await go(page, dev);
      await page.waitForFunction(() => window.solarbloom.hud.currentTool === 'solar' && !document.querySelector('#buildMenu.open'), null, { timeout: 10_000 });
      const before = await t.run(() => window.solarbloom.sim.state.machines.filter((m) => m.type === 'solar' && !m.starter).map((m) => m.id));
      const why = await act(t, dev, 'solar');
      await t.settle(400);
      const built = await t.run((before) => {
        const s = window.solarbloom.sim;
        const fresh = s.state.machines.filter((m) => m.type === 'solar' && !m.starter && !before.includes(m.id));
        const scrap = s.inventory.count('scrap');
        for (const m of fresh) s.build.remove(m.id); // put the spot back for the next check
        return { n: fresh.length, scrap };
      }, before);
      t.expect(built.n === 1, `${built.n} Solar Panels were built (${built.scrap} Scrap left; ${why})`);
      await stopBuilding(t);
    },
    [`${D}: a decoration is placed from the build menu`]: async (t) => {
      const { page } = t;
      await readyToBuild(t);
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
      const why = await act(t, dev);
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
      t.expect(placed === 1, `${placed} decorations were placed (${why})`);
      await stopBuilding(t);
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
