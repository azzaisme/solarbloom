// #782: decorating the house starts at the fountain's first step. The real delivery wakes the fountain; after its
// moment a gold toast gives the first decoration, the Flower pot; the build menu opens on it; it goes down by the
// house as many times as you like; the gift is saved; and an older garden already past the step gets it once on load.
import { showBuildTab, waitForGame } from '../lib/start-game.mjs';
import { HOUSE_SETTINGS, keyOf, press, recordToasts, restart, toastLike, toastLog } from '../lib/house.mjs';

const GIFT = /gift for the house/i;

/** Some of the park green and a little in the backpack, then the fountain's first delivery for real (if not yet). */
async function firstStep(t) {
  if ((await t.run(() => window.solarbloom.sim.state.salvage.tier)) >= 1) return 0;
  await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    let n = 0;
    for (const t of s.areas.tiles('park')) {
      if (n >= 80) break;
      if (t.blocked || t.occupantId || t.feature === 'water') continue;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = Math.max(1, t.bloom);
      s.grid.touch(t);
      n++;
    }
    const sv = s.state.salvage;
    sv.pack.scrap = (sv.pack.scrap ?? 0) + 20;
    sv.pack.seeds = (sv.pack.seeds ?? 0) + 6;
    g.chunks.markAll();
  });
  const given = await t.run(() => window.solarbloom.sim.fountain.giveAll());
  await t.page.waitForFunction(() => window.solarbloom.sim.state.salvage.tier >= 1, null, { timeout: 30_000, polling: 100 });
  return given;
}

/** The fountain's first step and its moment over: the Flower pot given. */
async function gift(t) {
  if ((await t.run(() => window.solarbloom.sim.state.salvage.decorGift)) === 'pot') return;
  await firstStep(t);
  await t.page.waitForFunction(() => !window.solarbloom.cinematic, null, { timeout: 90_000, polling: 200 });
  await t.page.waitForFunction(() => window.solarbloom.sim.state.salvage.decorGift === 'pot', null, { timeout: 30_000, polling: 100 });
}

/** The build menu opened with the player's key, as it opens. */
async function openMenuWithKey(t) {
  await t.run(() => window.solarbloom.hud.buildMenu?.isOpen && window.solarbloom.doAction('buildMenu'));
  await t.run(() => window.solarbloom.selectTool('inspect'));
  await press(t.page, await keyOf(t.page, 'buildMenu'));
  await t.page.waitForSelector('#buildMenu.open', { timeout: 10_000 });
  await t.settle(400); // the panel slides in
}
const closeMenu = (t) => t.run(() => window.solarbloom.hud.buildMenu?.isOpen && window.solarbloom.doAction('buildMenu'));

/**
 * Two Flower pots put down by the house the way a player does: the pot in hand, Bloombot near the door turned until
 * the hologram is on free ground, then the key. Keeps where they went in t.state.spots.
 */
async function twoPots(t) {
  await gift(t);
  const page = t.page;
  await t.run(() => window.solarbloom.hud.currentTool !== 'decor:pot' && window.solarbloom.selectTool('decor:pot'));
  const placeKey = await keyOf(page, 'pulse');
  const spots = [];
  for (const [sx, sz] of [[2.5, 7.5], [5.5, 7.5]]) {
    // the ground all round the spot green, so wherever the hologram settles is good ground
    await t.run(([x, z]) => {
      const g = window.solarbloom;
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) {
          const t = g.sim.grid.get('g', Math.floor(x) + i, Math.floor(z) + j);
          if (!t || t.blocked || t.occupantId || t.feature === 'water') continue;
          t.ground = 'restored';
          t.pollution = 0;
          g.sim.grid.touch(t);
          g.chunks.markTile(t);
        }
      g.bot.teleport('g', x, z);
      g.bot.following = true;
      g.bot.lastInput = 'keys';
      g.pointer.inside = false;
      g.camera.recentre?.();
    }, [sx, sz]);
    await t.settle(800);
    // The hologram aims where Bloombot faces, within reach: from the second spot it can land on the first pot (and the
    // key would pick that one up to move it), so turn Bloombot, as a player would, until it is on free ground.
    const aimFree = () =>
      t.run(() => {
        const g = window.solarbloom;
        const t = g.buildAim().p?.tile;
        return !!t && t.roofId === 'g' && !g.cozy.decorAt('g', t.x, t.z) && g.cozy.canDecorate('pot', 'g', t.x, t.z) === undefined;
      });
    for (const heading of [null, Math.PI, Math.PI / 2, -Math.PI / 2, 0]) {
      if (heading !== null) {
        await t.run((h) => window.solarbloom.bot.turnTo(h), heading);
        await page
          .waitForFunction((h) => { const d = window.solarbloom.bot.pose.facing - h; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.05; }, heading, { timeout: 10_000, polling: 100 })
          .catch(() => {});
        await t.settle(400);
      }
      if (await aimFree()) break;
    }
    const before = await t.run(() => window.solarbloom.cozy.decorations().map((d) => d.key));
    await press(page, placeKey);
    await page.waitForFunction((n) => window.solarbloom.cozy.decorCount() > n, before.length, { timeout: 10_000, polling: 100 }).catch(() => {});
    const added = await t.run((before) => window.solarbloom.cozy.decorations().filter((d) => !before.includes(d.key)).map((d) => [d.x, d.z])[0] ?? null, before);
    if (added) spots.push(added);
    else t.log('no pot at', sx, sz);
  }
  t.state.spots = spots;
  await t.run(() => window.solarbloom.selectTool('inspect'));
  return spots;
}

/** An older garden past the first step, saved before the gift, then loaded: it gets the gift on load. */
async function olderGardenLoaded(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = 2;
    delete sv.decorGift;
    sv.decorMade = (sv.decorMade ?? []).filter((d) => d !== 'pot');
    if (g.sim.state.cozy?.decorUnlocked) g.sim.state.cozy.decorUnlocked = g.sim.state.cozy.decorUnlocked.filter((d) => d !== 'pot');
    for (const d of g.cozy.decorations()) g.cozy.removeDecor(d.roofId, d.x, d.z);
    g.setSetting('buildNew', (g.settings.buildNew ?? []).filter((x) => x !== 'decor:pot'));
    g.cozyCheckAt = Infinity; // no gift before the save (as an older build saved it)
    g.saveNow?.();
  });
  await reload(t);
  await t.page.waitForFunction(() => window.solarbloom.sim.state.salvage.decorGift === 'pot', null, { timeout: 30_000, polling: 100 }).catch(() => {});
  t.state.olderLoaded = true;
}

/** Saves and loads slot 1 again. */
async function reload(t) {
  await t.run(() => window.solarbloom.saveNow?.());
  await t.page.goto(`${t.base}/?slot=1&gfx=low`);
  await waitForGame(t.page);
  await t.run(() => window.solarbloom.pause?.clear?.('blur'));
}

export default {
  topic: 'house-decor',
  about: "The fountain's first step gives the house its first decoration, the Flower pot, once, and it goes down by the house.",
  areas: ['house', 'build', 'save'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    await recordToasts(t.page);
  },
  checks: {
    'a new garden has no gift yet, the Flower pot still to be made': async (t) => {
      if ((await t.run(() => window.solarbloom.sim.state.salvage.tier)) > 0) await restart(t);
      const s = await t.run(() => {
        const g = window.solarbloom;
        return { tier: g.sim.state.salvage.tier, gift: g.sim.state.salvage.decorGift ?? null, made: g.sim.crafting.decorMade('pot') };
      });
      t.expect(s.tier === 0 && s.gift === null && !s.made, `tier ${s.tier}, gift ${s.gift}, made ${s.made}`);
    },
    'the fountain takes its first delivery and reaches its first step': async (t) => {
      if ((await t.run(() => window.solarbloom.sim.state.salvage.tier)) > 0) await restart(t);
      const given = await firstStep(t);
      t.expect(given > 0, `${given} handed in`);
      t.expect((await t.run(() => window.solarbloom.sim.state.salvage.tier)) >= 1, 'the fountain did not reach its first step');
    },
    "no gift while the fountain's moment is playing": async (t) => {
      // the moment of the delivery just made (or of one made here)
      if (!(await t.run(() => window.solarbloom.sim.state.salvage.tier === 0 || !!window.solarbloom.cinematic))) await restart(t);
      await firstStep(t);
      const seen = await t.run(async () => {
        const g = window.solarbloom;
        const out = { looks: 0, giftDuring: null };
        while (g.cinematic && out.looks < 3000) {
          out.looks++;
          if (g.sim.state.salvage.decorGift) out.giftDuring = g.sim.state.salvage.decorGift;
          await new Promise((r) => setTimeout(r, 50));
        }
        return out;
      });
      t.log('looked during the moment', seen.looks, 'times');
      t.expect(seen.giftDuring === null, `the gift came during the moment: ${seen.giftDuring}`);
    },
    "the Flower pot is given once the fountain's moment is over": async (t) => {
      await gift(t);
      const s = await t.run(() => ({ cine: !!window.solarbloom.cinematic, gift: window.solarbloom.sim.state.salvage.decorGift }));
      t.expect(!s.cine && s.gift === 'pot', JSON.stringify(s));
    },
    'the gift toast says what it is and where to put it': async (t) => {
      await gift(t);
      const toast = await toastLike(t.page, GIFT);
      t.log(`toast: "${toast}"`);
      t.expect(/Flower pot/.test(toast) && /build menu opens right on the gift/.test(toast) && /by the house/.test(toast), `the toast: "${toast}"`);
      await t.shot('gift-toast');
    },
    "the gift toast names the player's own build menu key, with no placeholders": async (t) => {
      await gift(t);
      const toast = await toastLike(t.page, GIFT);
      const bmKey = (await t.run(() => window.solarbloom.hudKey('buildMenu'))).replace(/<[^>]*>/g, '').trim();
      t.expect(!/[{}]/.test(toast) && toast.includes(bmKey || '§'), `the key ${bmKey} in "${toast}"`);
    },
    "then the house's hint says it can be mended now, with the key": async (t) => {
      await gift(t);
      const mt = await toastLike(t.page, /can be mended now/i, 60_000);
      t.expect(!!mt && !/[{}]/.test(mt) && /press [A-Z]/i.test(mt), `the hint: "${mt}"`);
    },
    'the Flower pot comes made, free to place': async (t) => {
      await gift(t);
      t.expect(await t.run(() => window.solarbloom.sim.crafting.decorMade('pot')), 'the pot is not made');
    },
    'the Flower pot is marked New in the build menu': async (t) => {
      await gift(t);
      const fresh = await t.run(() => window.solarbloom.settings.buildNew ?? []);
      // placed once, it is not new any more (a later check): only ask before any pot is down
      if (!(await t.run(() => window.solarbloom.cozy.decorations().some((d) => d.kind === 'pot')))) t.expect(fresh.includes('decor:pot'), `marked New: ${fresh.join(', ')}`);
      else t.fail('a pot is down already, so it is not new: run this check before the pots go down');
    },
    'no second "New decoration" toast for the same pot': async (t) => {
      await gift(t);
      await t.settle(1500); // the game looks for new decorations once a second
      const all = await toastLog(t.page);
      t.expect(!all.some((x) => /New decoration: Flower pot/.test(x)), `toasts: ${all.join(' | ')}`);
    },
    'the build menu, opened with the key, opens right on the Flower pot: Decorations, Plants, marked New, free to place': async (t) => {
      await gift(t);
      await openMenuWithKey(t);
      const menu = await t.run(() => ({
        tab: document.querySelector('#buildMenu [data-kind].on .bm-rnm')?.textContent?.trim(),
        group: document.querySelector('#buildMenu [data-group].on .bm-rnm')?.textContent?.trim(),
        sel: document.querySelector('#buildMenu [data-tool].sel')?.getAttribute('data-tool') ?? null,
        isNew: !!document.querySelector('#buildMenu [data-tool].sel .bm-new'),
        detail: document.querySelector('#bmPieces .bm-detail')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
      }));
      t.expect(menu.tab === 'Decorations' && menu.group === 'Plants', `opens on ${menu.tab}, ${menu.group}`);
      t.expect(menu.sel === 'decor:pot' && menu.isNew, `on ${menu.sel}, New ${menu.isNew}`);
      t.expect(/Flower pot/.test(menu.detail) && /Free to place/.test(menu.detail), `the detail: "${menu.detail}"`);
      await t.shot('build-menu');
      await closeMenu(t);
    },
    "a click on the Flower pot in the build menu puts it in Bloombot's hands": async (t) => {
      await gift(t);
      await openMenuWithKey(t);
      if (!(await t.run(() => window.solarbloom.hud.buildMenu.at === 'piece' && !!document.querySelector('#buildMenu.open [data-tool="decor:pot"]')))) await showBuildTab(t.page, 'decor:pot');
      await t.page.click('#buildMenu [data-tool="decor:pot"]');
      await t.page.waitForFunction(() => window.solarbloom.hud.currentTool === 'decor:pot', null, { timeout: 5_000 }).catch(() => {});
      const inHand = await t.run(() => window.solarbloom.hud.currentTool);
      t.expect(inHand === 'decor:pot', `in hand: ${inHand}`);
      await closeMenu(t);
    },
    "the house's door stays clear of decorations": async (t) => {
      await gift(t);
      const door = await t.run(() => {
        const g = window.solarbloom;
        const t = g.sim.grid.get('g', 4, 5);
        t.ground = 'restored';
        g.sim.grid.touch(t);
        return g.cozy.canDecorate('pot', 'g', 4, 5) ?? '';
      });
      t.expect(/door of the house clear/.test(door), `at the door: "${door}"`);
    },
    'two Flower pots go down by the house with the key, as many as you like': async (t) => {
      const spots = await twoPots(t);
      const placed = await t.run((spots) => spots.map(([x, z]) => window.solarbloom.cozy.decorAt('g', x, z)?.kind ?? null), spots);
      t.expect(spots.every(([x, z]) => Math.max(Math.abs(x - 4), Math.abs(z - 5)) <= 4), `both by the house (${JSON.stringify(spots)})`);
      t.expect(spots.length === 2 && placed.every((k) => k === 'pot'), `two Flower pots: ${placed.join(', ')}`);
      if (spots[0]) {
        await t.run(([x, z]) => {
          const g = window.solarbloom;
          g.bot.teleport('g', x + 1.5, z + 2.5);
          g.bot.faceToward(3.5, 3.5);
          g.camera.recentre?.();
        }, spots[0]);
        await t.settle(1200);
        await t.shot('pots-by-the-house');
      }
    },
    'placed once, the Flower pot is not marked New any more': async (t) => {
      if (!(await t.run(() => window.solarbloom.cozy.decorations().some((d) => d.kind === 'pot' && d.roofId === 'g')))) await twoPots(t);
      t.expect(!(await t.run(() => (window.solarbloom.settings.buildNew ?? []).includes('decor:pot'))), 'still marked New');
    },
    'after a reload the gift stays given, the pots stay, and no second gift toast': async (t) => {
      if ((await t.run(() => window.solarbloom.cozy.decorations().filter((d) => d.kind === 'pot').length)) < 2) await twoPots(t);
      await reload(t);
      await t.settle(3000); // the game looks for a gift to give once a second
      const s = await t.run(() => ({ gift: window.solarbloom.sim.state.salvage.decorGift, pots: window.solarbloom.cozy.decorations().filter((d) => d.kind === 'pot').length }));
      const again = (await toastLog(t.page)).filter((x) => GIFT.test(x));
      t.expect(s.gift === 'pot' && s.pots === 2 && !again.length, `after a reload: ${JSON.stringify(s)}, gift toasts: ${again.join(' | ')}`);
    },
    'an older garden past the first step gets the Flower pot on load, with its toast': async (t) => {
      await olderGardenLoaded(t);
      const toast = await toastLike(t.page, GIFT);
      const s = await t.run(() => ({ gift: window.solarbloom.sim.state.salvage.decorGift ?? null, made: window.solarbloom.sim.crafting.decorMade('pot'), tier: window.solarbloom.sim.state.salvage.tier }));
      t.expect(s.gift === 'pot' && s.made && GIFT.test(toast), `at step ${s.tier}: ${JSON.stringify(s)}, toast "${toast}"`);
      await t.shot('older-save-gift');
    },
    'an older garden gets the gift only once: the next load gives nothing': async (t) => {
      if (!t.state.olderLoaded) await olderGardenLoaded(t);
      t.state.olderLoaded = false;
      await reload(t);
      await t.settle(3000); // the game looks for a gift to give once a second
      const again = (await toastLog(t.page)).filter((x) => GIFT.test(x));
      t.expect(!again.length, `a gift toast again: ${again.join(' | ')}`);
    },
  },
};
