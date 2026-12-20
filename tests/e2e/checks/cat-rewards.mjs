// E23.12.3 (#530), part 2 (was tests/e2e/cat-proof.e2e.mjs, sections 2 to 5): paused, a cat's clock stands still;
// bloombot finds the first cat with the Interact key (a Lucky Harvest and the first cat-only decoration), and from then
// on the next cat leaves paw prints; each reward type, found the same way, is checked in the world by its own effect
// and in the panel's words; every cat-only decoration ends up in the build menu.
import { catHelpers, catKnown, findWith, frames } from '../lib/story.mjs';

const CAT_DECOR = ['catstatue', 'catbench', 'pawstones', 'catfountain', 'goldlantern', 'rainbowbunting'];

// the words of each reward, and the world check it stands for
const KINDS = [
  [/gift in your backpack/, 'harvest'],
  [/Charge full/, 'surge'],
  [/A Mega Bloom!/, 'mega'],
  [/drones nearby work faster/, 'party'],
  [/power pole turns gold/, 'golden'],
  [/little garden blooms/, 'garden'],
  [/fog thins/, 'whisker'],
  [/ripen/, 'ripe'],
];
const kindsIn = (text) => KINDS.filter(([re]) => re.test(text)).map(([, k]) => k);

export default {
  topic: 'cat-rewards',
  about: 'Lucky Cats are found with Interact, each reward does what its words say, and their decorations can be placed.',
  areas: ['story', 'garden'],
  storyPlayed: true,
  setup: async (t) => {
    await catHelpers(t);
  },
  checks: {
    "pausing stops game time and every cat timer, and unpausing runs them again": async (t) => {
      const c = await t.run(() => window.solarbloom.sim.state.cat.active ?? window.hide());
      if (!c) t.fail('no cat could hide');
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => window.solarbloom.paused === true, null, { timeout: 5_000 }).catch(() => {});
      const p0 = await t.run(() => ({ paused: window.solarbloom.paused, t: window.solarbloom.sim.time, cat: JSON.stringify(window.solarbloom.sim.state.cat) }));
      await t.settle(2000);
      const p1 = await t.run(() => ({ t: window.solarbloom.sim.time, cat: JSON.stringify(window.solarbloom.sim.state.cat) }));
      t.expect(p0.paused === true, 'Escape should pause the game');
      t.expect(p1.t === p0.t && p1.cat === p0.cat, `paused, game time and every cat timer should stand still (${p0.t.toFixed(1)} → ${p1.t.toFixed(1)})`);
      await t.shot('2-paused');
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => !window.solarbloom.paused, null, { timeout: 5_000 }).catch(() => {});
      const p2 = await t.run(() => window.solarbloom.sim.time);
      await t.page.waitForFunction((n) => window.solarbloom.sim.time > n, p2, { timeout: 5_000 }).catch(() => {});
      t.expect((await t.run(() => window.solarbloom.sim.time)) > p2, 'unpaused, game time should run again');
    },
    'bloombot finds the first cat with Interact: a Lucky Harvest and the Lucky Cat statue': async (t) => {
      if (await t.run(() => window.solarbloom.sim.state.cat.found > 0)) t.fail('a cat was already found in this game');
      const c = await t.run(() => window.hide());
      if (!c) t.fail('no cat could hide');
      await t.run((c) => window.aim(c.x + 4, c.z + 4, 1.3), c);
      const first = await findWith(t, c, 'the first cat');
      t.expect(/Lucky Harvest/.test(first.panel) && /gift in your backpack/.test(first.panel), `a Lucky Harvest (${first.panel.replace(/\n/g, ' ')})`);
      t.expect(/Lucky Cat statue to place in your gardens/.test(first.panel), `and the Lucky Cat statue (${first.panel.replace(/\n/g, ' ')})`);
      await t.shot('3-first-find');
    },
    'once a cat has been found, the next one leaves paw prints': async (t) => {
      await catKnown(t);
      const c = await t.run(() => {
        const c = window.hide();
        window.solarbloom.sim.state.time += 120;
        return c;
      });
      if (!c) t.fail('no cat could hide');
      await t.page.waitForFunction(() => window.__paws().activePrints, null, { timeout: 10_000 }).catch(() => {});
      const opened = await t.run(() => ({ paw: window.__paws(), hinted: window.solarbloom.sim.cat.hinted(window.solarbloom.sim.state.cat.active) }));
      t.expect(opened.hinted && opened.paw.activePrints, `the next cat should leave paw prints in the world (hinted ${opened.hinted}, prints ${opened.paw.activePrints})`);
      await t.run((c) => window.aim(c.x + 2.5, c.z + 2.5, 1.6), c);
      await frames(t, 10);
      await t.shot('3-paw-prints-after-first');
      // that cat is found too (whatever it rolls), so nothing is left hiding for a later check
      await findWith(t, c, 'the cat with paw prints');
    },
    'a Fog Whisker cat restores the tiles at the fog edge and says so': (t) => reward(t, 'fogWhisker', /Fog Whisker/, ['whisker']),
    'a Solar Surge cat fills the Charge and says so': (t) => reward(t, 'solarFrenzy', /Solar Surge/, ['surge']),
    'a Mega Bloom cat restores a chain of dead ground and says so': (t) => reward(t, 'megaBloom', /Mega Bloom/, ['mega']),
    'a Drone Party cat makes nearby drones work faster and says so': (t) => reward(t, 'droneParty', /Drone Party/, ['party']),
    'a Golden Relay cat turns a power pole gold and says so': (t) => reward(t, 'goldenRelay', /Golden Relay/, ['golden']),
    "a Cat's Garden cat grows a little garden in a cleared area and says so": (t) => reward(t, 'catsGarden', /Cat's Garden/, ['garden']),
    'a Ripe All Around cat ripens the planters and says so': (t) => reward(t, 'ripeAround', /Ripe All Around/, ['ripe']),
    "a Rainbow Cat's Jackpot gives two different rewards, both in the world": (t) => reward(t, 'jackpot', /Rainbow Cat: JACKPOT/, undefined),
    'every cat-only decoration is left by a cat along the way': async (t) => {
      const decor = await sixDecor(t);
      t.expect(decor.length === 6, `every cat-only decoration should be found along the way (${decor.join(' ')})`);
    },
    'the build menu shows all six cat-only decorations on screen': async (t) => {
      await sixDecor(t);
      await t.run(() => {
        const g = window.solarbloom;
        g.hud.hideTip();
        document.querySelector('#catPanel')?.classList.remove('open');
        window.aim(9, 16, 1.4);
      });
      await t.page.keyboard.press('q'); // the Build menu key, as the player would
      await t.page.waitForSelector('#buildMenu.open', { timeout: 5_000 }).catch(() => {});
      // Decorations, then its All group
      await t.run(() => {
        for (let i = 0; i < 8 && document.querySelector('#buildMenu [data-kind].on')?.dataset.kind !== 'decorations'; i++) window.solarbloom.hud.buildMenu.tab(1);
        document.querySelector('#buildMenu [data-kind].on')?.click();
        document.querySelector('#bmGroups [data-group="all"]')?.click();
      });
      await t.page.waitForSelector('#buildMenu.open #bmPieces:not(.out-fwd):not(.out-back) [data-tool="decor:catstatue"]', { state: 'visible', timeout: 5_000 }).catch(() => {});
      const tray = await t.run((ids) => {
        for (const a of document.getAnimations()) if (a.effect?.getComputedTiming?.().iterations !== Infinity) a.finish();
        const open = document.querySelector('#buildMenu')?.classList.contains('open');
        const seen = (b) => {
          for (let e = b; e && e !== document.body; e = e.parentElement) {
            const c = getComputedStyle(e);
            if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.9) return false;
          }
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
        };
        const shown = ids.filter((id) => {
          const b = document.querySelector(`#buildMenu [data-tool="decor:${id}"]`);
          return b && !b.hidden && seen(b);
        });
        return { open, shown };
      }, CAT_DECOR);
      t.expect(tray.open && tray.shown.length === 6, `the build menu should show all six, on screen (${tray.shown.join(' ')})`);
      await t.shot('5-decorate-tray');
      await t.page.keyboard.press('q');
      await t.page.waitForSelector('#buildMenu.open', { state: 'detached', timeout: 5_000 }).catch(() => {});
    },
  },
};

/**
 * In the page: a relay, a Drone Hub with drones and two growing planters in the park, Keepers settled and tier 4, and
 * `__snap` / `__verify(kind)` / `__deadPatch()` to measure each reward's own effect in the world. Runs once per game.
 */
async function rewardWorld(t) {
  await catKnown(t);
  if (!(await t.run(() => !!window.__verify))) {
    await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      const sv = s.state.salvage;
      sv.tier = Math.max(sv.tier, 4);
      for (const k of ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas']) if (!sv.keepers[k] || sv.keepers[k].step === 'asleep') sv.keepers[k] = { step: 'settled' };
      s.state.progression.coreActivated = true; // the fountain awake: the fog's next area for a Fog Whisker
      s.areas.clear('park', true); // a cleared area for a Cat's Garden to grow in
      s.power.register('droneHub', { consumer: undefined }); // the hub's drones fly without a line (the grid is tested elsewhere)
      s.water && (s.water.isWatered = () => true);
      s.bot = { roofId: 'g', x: 8.5, z: 11.5 };
      const store = () => {
        for (const m of ['scrap', 'copper', 'wire', 'planks', 'glassPane', 'motor', 'seeds', 'clay', 'biomass', 'gears', 'timber']) s.inventory.addToStore(m, 40);
      };
      const build = (type) => {
        for (const tile of s.areas.tiles('park').sort((a, b) => Math.hypot(a.x - 9, a.z - 15) - Math.hypot(b.x - 9, b.z - 15))) {
          store();
          if (tile.occupantId || !s.build.check(type, 'g', tile.x, tile.z).ok) continue;
          const m = s.build.place(type, 'g', tile.x, tile.z);
          if (m) return m;
        }
        return undefined;
      };
      window.__relay = build('relay')?.id;
      window.__hub = build('droneHub')?.id;
      const beds = [];
      for (let i = 0; i < 2; i++) {
        const m = build('planter');
        if (m) {
          s.inventory.add('seeds', 1);
          s.farm.plant(m, 'radish');
          beds.push(m.id);
        }
      }
      window.__beds = beds;
      g.chunks.markAll();

      // Each reward's own effect, measured in the world. Chain events say which tiles a reward's own chain touched
      // (cause 'mega' for a Mega Bloom, 'cat' for a Cat's Garden or a Fog Whisker), so the drones' ordinary work and
      // spreading blooms never count for it.
      window.__ev = [];
      s.bus.on('chain.event', ({ event }) => window.__ev.push({ type: event.type, target: event.target, cause: event.cause }));
      const tileOf = (id) => {
        const [, x, z] = id.split(':').map(Number);
        return s.grid.get('g', x, z);
      };
      window.__snap = () => {
        window.__ev = [];
        window.__s0 = {
          t: s.time,
          food: s.inventory.count('food') + s.inventory.stored('food'),
          party: s.state.buffs.filter((b) => b.type === 'droneParty').length,
          gold: s.machinesOfType('relay').filter((m) => m.golden).length,
          fog: Object.fromEntries(s.areas.revealed().map((id) => [id, s.areas.fog(id)])),
          // the tiles a Fog Whisker would restore now (a fixed walk in from the fog edge, so known before the claim)
          whisker: s.cat.fogWhiskerTiles().map((tile) => tile.id),
        };
      };
      // the park was cleared for the setup, so it has hardly any dead ground left for a Mega Bloom to spread through:
      // a patch of it goes back to dead earth (as an unfinished garden would be) before such a cat is found
      window.__deadPatch = (n = 14) => {
        const ok = (tile) => tile && tile.ground === 'restored' && !tile.blocked && !tile.occupantId && tile.feature !== 'water' && !s.isCoreTile(tile) && s.areas.areaOf(tile) === 'park';
        const start = s.areas.tiles('park').filter(ok).sort((a, b) => Math.hypot(b.x - 9, b.z - 15) - Math.hypot(a.x - 9, a.z - 15))[0];
        const out = [start];
        const seen = new Set([start.id]);
        for (let i = 0; i < out.length && out.length < n; i++)
          for (const nb of s.grid.neighbors(out[i])) {
            if (seen.has(nb.id) || !ok(nb) || out.length >= n) continue;
            seen.add(nb.id);
            out.push(nb);
          }
        for (const tile of out) {
          tile.ground = 'polluted';
          tile.bloom = 0;
          tile.pollution = 1;
          s.grid.touch(tile);
        }
        g.chunks.markAll();
        return out.length;
      };
      /** The tiles a cat chain touched (restored or grown), split by whether their area was clear of fog before. */
      const catTiles = (cause) => {
        const ids = [...new Set(window.__ev.filter((e) => e.cause === cause && (e.type === 'RESTORE' || e.type === 'GROW')).map((e) => e.target))];
        return ids.map(tileOf).filter(Boolean).map((tile) => ({ t: tile, wasClear: window.__s0.fog[s.areas.areaOf(tile)] === 'cleared' }));
      };
      window.__verify = (kind) => {
        const s0 = window.__s0;
        switch (kind) {
          case 'harvest': {
            const d = s.inventory.count('food') + s.inventory.stored('food') - s0.food;
            return { ok: d > 0, detail: `+${d} food` };
          }
          case 'surge': {
            const on = s.state.buffs.some((b) => b.type === 'solarFrenzy' && b.until > s.time);
            return { ok: on && s.charge.value() >= s.charge.max - 1e-6, detail: `surge ${on}, charge ${s.charge.value().toFixed(1)}/${s.charge.max}` };
          }
          case 'party': {
            const n = s.state.buffs.filter((b) => b.type === 'droneParty').length;
            return { ok: n > s0.party && s.state.buffs.some((b) => b.type === 'droneParty' && b.until > s.time), detail: `${n - s0.party} new party` };
          }
          case 'golden': {
            const n = s.machinesOfType('relay').filter((m) => m.golden).length;
            return { ok: n > s0.gold, detail: `${n - s0.gold} relay turned gold` };
          }
          case 'mega': {
            const ids = [...new Set(window.__ev.filter((e) => e.cause === 'mega' && e.type === 'RESTORE').map((e) => e.target))];
            const restored = ids.map(tileOf).filter((tile) => tile?.ground === 'restored').length;
            // its own chain through the dead patch: at least 4 tiles (TUNING.cat.megaBloomTiles is 8), capped at
            // TUNING.cat.megaBloomMax (30); the drones' work and ordinary spread aren't counted
            return { ok: ids.length >= 4 && restored === ids.length && ids.length <= 30, detail: `${restored}/${ids.length} of its own tiles restored`, tiles: ids };
          }
          case 'garden': {
            // its own tiles (at most TUNING.cat.catsGardenTiles, 6), all in one cleared area, each restored and grown
            const own = catTiles('cat').filter((x) => x.wasClear);
            const grown = (tile) => window.__ev.some((e) => e.cause === 'cat' && e.type === 'GROW' && e.target === tile.id);
            const done = own.filter((x) => x.t.ground === 'restored' && x.t.bloom >= 1 && grown(x.t));
            const areas = new Set(own.map((x) => s.areas.areaOf(x.t)));
            const ok = own.length > 0 && own.length <= 6 && areas.size === 1 && done.length === own.length;
            return { ok, detail: `${done.length}/${own.length} of its tiles restored and grown, in ${[...areas].join(', ')}`, tiles: own.map((x) => x.t.id) };
          }
          case 'whisker': {
            // its own tiles (at most TUNING.cat.fogWhiskerTiles × 2), all in one area that was still fogged, now restored
            const own = catTiles('cat').filter((x) => !x.wasClear);
            const areas = new Set(own.map((x) => s.areas.areaOf(x.t)));
            const done = own.filter((x) => x.t.ground === 'restored');
            // exactly the tiles the whisker walks in from the fog edge (known before the claim), every one restored
            const same = own.length === s0.whisker.length && own.every((x) => s0.whisker.includes(x.t.id));
            const ok = own.length > 0 && same && areas.size === 1 && done.length === own.length;
            return { ok, detail: `${done.length}/${own.length} fogged tiles restored, in ${[...areas].map((a) => `${a} (was ${window.__s0.fog[a] ?? 'hidden'})`).join(', ')}`, tiles: own.map((x) => x.t.id) };
          }
          case 'ripe':
            return { ok: window.__beds.every((id) => s.farm.look(s.machine(id)).ripe), detail: 'both planters ripe' };
        }
        return { ok: false, detail: `unknown ${kind}` };
      };
    });
  }
  // the hub's drones take off
  await t.page.waitForFunction(() => window.solarbloom.sim.state.drones.some((d) => d.hubId === window.__hub), null, { timeout: 15_000 }).catch(() => {});
  const setup = await t.run(() => ({ relay: !!window.__relay, hub: !!window.__hub, drones: window.solarbloom.sim.state.drones.filter((d) => d.hubId === window.__hub).length, beds: window.__beds.length }));
  t.expect(setup.relay && setup.hub && setup.drones > 0 && setup.beds === 2, `a relay, a Drone Hub with drones and two growing planters in the park (${JSON.stringify(setup)})`);
}

/** A cat whose roll lands on `type` is found; its panel names it, its words say what it does, and each effect happens. */
async function reward(t, type, title, expected) {
  await rewardWorld(t);
  const c = await t.run((type) => {
    const s = window.solarbloom.sim;
    const c = window.hide(type === 'jackpot' ? 'rainbow' : 'standard');
    // this cat's roll lands on the reward being shown (the roll's odds are tested in the unit tests)
    window.__roll ??= s.cat.rollReward;
    s.cat.rollReward = () => type;
    if (type === 'megaBloom' || type === 'catsGarden' || type === 'jackpot') window.__deadPatch();
    window.__snap();
    return c;
  }, type);
  if (!c) t.fail(`${type}: no cat could hide`);
  let r;
  try {
    r = await findWith(t, c, type);
  } finally {
    await t.run(() => (window.solarbloom.sim.cat.rollReward = window.__roll));
  }
  const body = r.panel.split('\n').slice(1).join(' ');
  const kinds = kindsIn(body);
  t.expect(title.test(r.panel), `the panel should name it (${r.panel.replace(/\n/g, ' ')})`);
  if (expected) t.expect(JSON.stringify(kinds) === JSON.stringify(expected), `its words should say what it does (${kinds.join(', ')})`);
  else t.expect(kinds.length === 2 && /^JACKPOT!/.test(body.trim()), `a Jackpot of two different rewards (${kinds.join(', ')})`);
  // the chains play out in game time: run it on until each effect shows (up to 40 s of game time)
  const results = {};
  for (const k of kinds) {
    for (let i = 0; i < 40 && !(await t.run((k) => window.__verify(k).ok, k)); i++) await t.step(1);
    results[k] = await t.run((k) => window.__verify(k), k);
    t.expect(results[k].ok, `${k} should happen in the world (${results[k].detail})`);
  }
  // the shot looks at what the reward changed: the gold relay, the hub, the planters, the reward's own tiles
  await t.run(
    ([type, tiles]) => {
      const s = window.solarbloom.sim;
      const g = window.solarbloom;
      g.hud.closePlotPicker(); // a seed menu bloombot's last press may have opened
      g.hud.loadWheel.shown = 0; // the pulse load wheel's one-time introduction closes on its own: not in the shots
      const id = { goldenRelay: window.__relay, droneParty: window.__hub, ripeAround: window.__beds[0] }[type];
      const m = id && s.machine(id);
      if (m) return window.aim(m.x + m.size / 2 + 1.5, m.z + m.size / 2 + 2, 1.7);
      if (tiles?.length) {
        const xs = tiles.map((id) => Number(id.split(':')[1]) + 0.5);
        const zs = tiles.map((id) => Number(id.split(':')[2]) + 0.5);
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const cz = zs.reduce((a, b) => a + b, 0) / zs.length;
        window.aim(cx + 1.5, cz + 2.5, 1.5);
        if (type === 'fogWhisker') {
          // its tiles seen from further out, with the fog it thinned around them (the free overview camera)
          g.overviewOn = true;
          g.bot.following = false;
          g.camera.glide(cx, 0, cz, 0.75);
          for (let i = 0; i < 240; i++) g.camera.update(0.05);
        }
      }
    },
    [type, Object.values(results).find((x) => x.tiles?.length)?.tiles],
  );
  await frames(t, 20);
  await t.shot(`4-reward-${type}`);
  await t.run(() => {
    const g = window.solarbloom;
    g.overviewOn = false;
    g.bot.following = true;
  });
}

/** Cats found until bloombot has every cat-only decoration (each cat leaves the next one). Returns those made. */
async function sixDecor(t) {
  await catKnown(t);
  const made = () => t.run((ids) => ids.filter((id) => window.solarbloom.sim.crafting.decorMade(id)), CAT_DECOR);
  for (let i = 0; i < 10 && (await made()).length < 6; i++) {
    const c = await t.run(() => window.hide());
    if (!c) t.fail('no cat could hide');
    await findWith(t, c, `cat ${i + 2}`);
  }
  return made();
}
