// The compost bin and the Bio Digester (E23.5.3, #388): on the crafting table, built from their recipes, filled and
// fed from their panels, and at night the digester powers a charger. Converted from the old compost.e2e.mjs.
import { closePanel, face, frames, game, panelFor, pressE, prompt, promptFor } from '../lib/garden.mjs';

export default {
  topic: 'compost',
  about: 'The compost bin and the Bio Digester are on the crafting table, take Greens from their panels, and the digester powers a charger at night.',
  areas: ['garden', 'farm', 'power'],
  quiet: true,
  // Restored ground round Bloombot, Tock (the digester) and Pylon (poles and chargers) awake, materials, and the bin,
  // a power pole, the digester and a charger built from their table recipes on a site in an L.
  setup: async (t) => {
    const lay = await game(t, (g, s) => {
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      const level = s.grid.get('g', bx, bz)?.level ?? 0;
      const open = new Set();
      for (let dx = -8; dx <= 8; dx++)
        for (let dz = -8; dz <= 8; dz++) {
          const u = s.grid.get('g', bx + dx, bz + dz);
          if (u && !u.blocked && !u.occupantId && u.feature !== 'water' && (u.level ?? 0) === level && !s.salvage.pileAt(bx + dx, bz + dz)) open.add(`${bx + dx},${bz + dz}`);
        }
      for (const k of open) {
        const [x, z] = k.split(',').map(Number);
        const u = s.grid.get('g', x, z);
        s.restoration.complete(u, 'pulse');
        u.bloom = 2;
        s.grid.touch(u);
      }
      s.state.salvage.tier = 3;
      s.state.salvage.keepers.tock = { step: 'request1' };
      s.state.salvage.keepers.pylon = { step: 'request1' };
      for (const [k, v] of Object.entries({ planks: 12, scrap: 30, clay: 10, motor: 4, wire: 8, biomass: 40 })) s.inventory.add(k, v);
      // three tiles in an L (pole, digester, charger) with open ground round them, and a fourth for the bin
      const has = (x, z) => open.has(`${x},${z}`);
      let site;
      for (const k of open) {
        const [x, z] = k.split(',').map(Number);
        if (Math.abs(x - bx) + Math.abs(z - bz) < 3) continue;
        if (has(x + 1, z) && has(x, z + 1) && has(x + 1, z + 1) && has(x - 1, z) && has(x, z - 1) && has(x + 3, z) && has(x + 3, z + 1) && has(x, z + 2)) {
          site = [x, z];
          break;
        }
      }
      return { open: open.size, site };
    });
    if (lay.open < 40 || !lay.site) t.fail(`restored only ${lay.open} open tiles, site ${lay.site}`);
    const [sx, sz] = lay.site;
    t.state.built = await game(
      t,
      (g, s, { sx, sz }) => {
        const before = { planks: s.inventory.count('planks'), motor: s.inventory.count('motor') };
        const bin = s.build.place('compostBin', 'g', sx + 3, sz);
        const pole = s.build.place('relay', 'g', sx, sz);
        const dig = s.build.place('bioDigester', 'g', sx + 1, sz);
        const charger = s.build.place('charger', 'g', sx, sz + 1);
        const at = (m) => m && { id: m.id, x: m.x, z: m.z };
        return { bin: at(bin), dig: at(dig), charger: at(charger), pole: !!pole, paid: { planks: before.planks - s.inventory.count('planks'), motor: before.motor - s.inventory.count('motor') } };
      },
      { sx, sz },
    );
  },
  checks: {
    'the crafting table lists the compost bin and the Bio Digester': async (t) => {
      await game(t, (g) => {
        g.hud.craft.open();
        g.syncPanelPause?.();
      });
      const table = await t.page
        .waitForFunction(() => /Bio Digester/i.test(document.body.innerText) && document.body.innerText, null, { timeout: 5_000 })
        .then((h) => h.jsonValue())
        .catch(() => t.page.evaluate(() => document.body.innerText));
      t.expect(/Compost bin/i.test(table) && /Bio Digester/i.test(table), 'the crafting table does not list both the Compost bin and the Bio Digester');
      await t.shot('crafting-table');
      await t.page.keyboard.press('Escape');
      await frames(t, 3);
    },
    'the game runs again once the crafting table is closed': async (t) => {
      await game(t, (g) => {
        g.hud.craft.open();
        g.syncPanelPause?.();
      });
      await frames(t, 3);
      await t.page.keyboard.press('Escape'); // closed like a player closes it
      const running = await t.page.waitForFunction(() => !(window.solarbloom.paused ?? false), null, { timeout: 5_000 }).then(() => true, () => false);
      t.expect(running, 'the game is still paused after the table closed');
    },
    'builds a compost bin, a power pole, a Bio Digester and a charger': async (t) => {
      const b = t.state.built;
      t.expect(!!b.bin && !!b.dig && !!b.charger && b.pole, `not everything was built: ${JSON.stringify(b)}`);
    },
    'building them pays their table recipes': async (t) => {
      const { paid } = t.state.built;
      t.expect(paid.planks >= 4 && paid.motor === 2, `paid planks ${paid.planks}, motors ${paid.motor}`);
    },
    'facing the bin, the prompt offers the compost bin': async (t) => {
      const { bin } = t.state.built;
      await face(t, bin.x, bin.z);
      const p = await promptFor(t, /compost bin/i);
      t.expect(/compost bin/i.test(p), `the prompt reads "${p}"`);
    },
    'Interact opens the compost bin panel': async (t) => {
      const { bin } = t.state.built;
      await face(t, bin.x, bin.z);
      await promptFor(t, /compost bin/i);
      await pressE(t);
      const text = await panelFor(t, /Compost Bin/i);
      t.expect(/Compost Bin/i.test(text), `the panel reads "${text.slice(0, 80)}" (prompt "${await prompt(t)}")`);
      await closePanel(t);
    },
    'filling from the panel puts Greens in the bin': async (t) => {
      const { bin } = t.state.built;
      await game(t, (g, s) => s.inventory.add('biomass', 10));
      const before = await game(t, (g, s, id) => s.compost.bin(s.machine(id)).feed ?? 0, bin.id);
      await face(t, bin.x, bin.z);
      await promptFor(t, /compost bin/i);
      await pressE(t);
      await panelFor(t, /Compost Bin/i);
      await t.page.click('#ocPanel [data-act="fill"][data-arg="biomass"]');
      await frames(t, 3);
      const after = await game(t, (g, s, id) => s.compost.bin(s.machine(id)).feed ?? 0, bin.id);
      t.expect(after > before, `the bin held ${before} and then ${after}`);
      await t.shot('bin-filled');
      await closePanel(t);
    },
    'Interact opens the Bio Digester panel': async (t) => {
      const { dig } = t.state.built;
      await face(t, dig.x, dig.z);
      await promptFor(t, /Digester/i);
      await pressE(t);
      const text = await panelFor(t, /Bio Digester/i);
      t.expect(/Bio Digester/i.test(text), `the panel reads "${text.slice(0, 80)}"`);
      await closePanel(t);
    },
    'feeding from the panel puts Greens in the digester': async (t) => {
      const { dig } = t.state.built;
      await game(t, (g, s) => s.inventory.add('biomass', 10));
      const before = await game(t, (g, s, id) => s.compost.fuel(s.machine(id)), dig.id);
      await face(t, dig.x, dig.z);
      await promptFor(t, /Digester/i);
      await pressE(t);
      await panelFor(t, /Bio Digester/i);
      await t.page.click('#ocPanel [data-act="feed"]');
      await frames(t, 3);
      const after = await game(t, (g, s, id) => s.compost.fuel(s.machine(id)), dig.id);
      t.expect(after > before, `the digester held ${before} and then ${after}`);
      await t.shot('digester-fed');
      await closePanel(t);
    },
    'at night the fed digester runs': async (t) => {
      const night = await atNight(t);
      t.expect(night.night, 'it is not night on the game clock');
      t.expect(night.mood === 'running' && night.supplying > 0, `the digester is ${night.mood}, giving ${night.supplying.toFixed(2)} W`);
      await t.shot('night-digester-powers-charger');
      await putBackTime(t, night);
    },
    'at night the digester powers the charger': async (t) => {
      const night = await atNight(t);
      t.expect(night.powered, `the charger is not powered at night (charging: ${night.charging})`);
      await putBackTime(t, night);
    },
    'at night the digester panel says it is running': async (t) => {
      const night = await atNight(t);
      const { dig } = t.state.built;
      await face(t, dig.x, dig.z);
      await promptFor(t, /Digester/i);
      await pressE(t);
      const text = await panelFor(t, /Running/i);
      t.expect(/Running/i.test(text), `the panel reads "${text.slice(0, 120)}"`);
      await t.shot('night-digester-panel');
      await closePanel(t);
      await putBackTime(t, night);
    },
  },
};

/**
 * The middle of the game night with the digester fed and Bloombot, drained, at the charger's edge; a few seconds of
 * the simulation run. Returns what the digester and charger do then, and the time to put back.
 */
async function atNight(t) {
  const { dig, charger } = t.state.built;
  const was = await game(
    t,
    (g, s, { dig, charger }) => {
      const was = s.clock.gameDayFraction();
      const d = s.machine(dig.id);
      if (s.compost.fuel(d) < 1) {
        s.inventory.add('biomass', 10);
        s.compost.feed(d);
      }
      const f0 = s.clock.gameDayFraction();
      s.state.time += ((((0.75 - f0) % 1) + 1) % 1) * 2880; // the middle of the game night
      g.bot.pose.x = charger.x + 0.5;
      g.bot.pose.z = charger.z + 1.3; // at the pad's edge
      g.bot.pose.facing = 0;
      g.bot.walk = undefined;
      s.charge.drainForTest();
      return was;
    },
    { dig, charger },
  );
  await t.step(3);
  await frames(t, 3);
  const got = await game(
    t,
    (g, s, { dig, charger }) => {
      const d = s.machine(dig.id);
      const c = s.machine(charger.id);
      return { night: s.clock.gameIsNight(), mood: s.compost.mood(d), supplying: s.compost.supplying(d), charging: s.chargers.charging(c), powered: s.power.isPowered(c) };
    },
    { dig, charger },
  );
  return { ...got, was };
}

/** Back to the time of day before the night (the battery fills again for later checks). */
const putBackTime = (t, night) =>
  game(
    t,
    (g, s, was) => {
      const f = s.clock.gameDayFraction();
      s.state.time += ((((was - f) % 1) + 1) % 1) * 2880;
      s.charge.refillForTest();
    },
    night.was,
  );
