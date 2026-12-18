// The farm played in the game (E23.5, #359): gathering Greens with a hold of Interact, a planter planted from its
// panel that drinks real water (and wilts and waits when it runs dry), the harvest, the compost bin and the Bio
// Digester, the hive, the fruit tree, the mushroom log, the wildlife homes, and a Keeper's garden watered by a restored
// rock pool. Real key presses for Interact (E) and holds; the sim is only nudged to set the scene and to pass farm
// days quickly. Converted from the old farm.e2e.mjs.
import { closePanel, days, daysUntil, face, frames, game, morning, panel, panelFor, pressE, prompt, promptFor } from '../lib/garden.mjs';

/**
 * Saltwind's rock pool beside Tide (10, 19): Saltwind's `ponds` in src/data/oldcity.ts (tests/farm-extras checks every
 * Keeper's). #763 moved it just east of Tide, off the foot of the park's beach steps (it was at x 7–8, z 16–18).
 */
const POOL = { x: 12, z: 18, w: 2, d: 3 };

export default {
  topic: 'farm',
  about: 'A farm played with real key presses: gathering, planting, water, harvest, compost, the digester, hives, homes and a Keeper garden.',
  areas: ['garden', 'farm', 'water'],
  // the story so far is played (the first page read, the main scenes done), so no scene takes the screen mid-check
  storyPlayed: true,
  viewport: { width: 1024, height: 640 },
  quiet: true,
  // A patch of restored, flowering ground round Bloombot's start, the Keepers whose recipes the farm uses awake,
  // materials, and the farm laid out on it: the first planter by real fresh water, the rest on the patch.
  setup: async (t) => {
    await game(t, (g, s) => {
      s.pulseLoad.introduced(); // seen in an earlier session: no introduction mid-check
      g.hud.loadWheel.shown = 0; // nor the load wheel's (it would sit over every picture)
    });
    const lay = await game(t, (g, s) => {
      // the fountain awake first: its dig spots stand now, so none comes up later on the restored patch
      s.state.salvage.tier = 3;
      s.salvage.standDigSpots();
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      const level = s.grid.get('g', bx, bz)?.level ?? 0;
      const open = [];
      for (let r = 1; r <= 8 && open.length < 60; r++)
        for (let dx = -r; dx <= r; dx++)
          for (let dz = -r; dz <= r; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const u = s.grid.get('g', bx + dx, bz + dz);
            if (u && !u.blocked && !u.occupantId && u.feature !== 'water' && (u.level ?? 0) === level && ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([ex, ez]) => s.salvage.pileAt(bx + dx + ex, bz + dz + ez))) open.push([bx + dx, bz + dz]);
          }
      for (const [x, z] of open) {
        const u = s.grid.get('g', x, z);
        s.restoration.complete(u, 'pulse');
        u.bloom = 2;
        s.grid.touch(u);
      }
      s.state.salvage.tier = 3;
      // the Keepers whose crafting-table recipes the farm uses: Tide (planters, bird box), Moss (hive, fruit tree),
      // Tock (digester), Fern (mushroom log)
      for (const id of ['tide', 'moss', 'tock', 'fern']) s.state.salvage.keepers[id] = { step: 'request1' };
      s.state.salvage.recipes = ['wormBin', 'fishPond', 'butterflyGarden', 'batBox'];
      for (const [k, v] of Object.entries({ scrap: 60, timber: 40, seeds: 40, biomass: 40, clay: 30, gears: 10, food: 6, compost: 6, planks: 40, motor: 2 })) s.inventory.add(k, v);
      return { open };
    });
    if (lay.open.length < 24) t.fail(`restored only ${lay.open.length} open tiles beside Bloombot`);
    const spots = lay.open;
    const placed = await game(
      t,
      (g, s, spots) => {
        const want = ['planter', 'compostBin', 'bioDigester', 'beehive', 'orchard', 'mushroomLog', 'birdBox', 'butterflyGarden', 'wormBin'];
        const got = {};
        // E23.4.1: the first planter goes by real fresh water (a canal or pond within reach), searching out from
        // Bloombot; only the ground round it is restored to set the scene
        const bx = Math.floor(g.bot.pose.x);
        const bz = Math.floor(g.bot.pose.z);
        search: for (let r = 1; r <= 60; r++)
          for (let dx = -r; dx <= r; dx++)
            for (const dz of Math.abs(dx) === r ? [...Array(2 * r + 1).keys()].map((k) => k - r) : [-r, r]) {
              const u = s.grid.get('g', bx + dx, bz + dz);
              if (!u || u.blocked || u.occupantId || u.feature === 'water' || s.salvage.pileAt(u.x, u.z)) continue;
              const b = s.water.bodyNear(u);
              if (!b || s.water.levelOf(b.id) < 0.5) continue;
              for (let ex = -1; ex <= 1; ex++)
                for (let ez = -1; ez <= 1; ez++) {
                  const v = s.grid.get('g', u.x + ex, u.z + ez);
                  if (v && !v.blocked && v.feature !== 'water' && !v.occupantId) s.restoration.complete(v, 'pulse');
                }
              const m = s.build.place('planter', 'g', u.x, u.z);
              if (m) {
                got.planter = [{ id: m.id, x: u.x, z: u.z }];
                break search;
              }
            }
        let i = 2;
        for (const type of want) {
          for (; i < spots.length; i += 2) {
            const [x, z] = spots[i];
            const m = s.build.place(type, 'g', x, z);
            if (m) {
              (got[type] ??= []).push({ id: m.id, x, z });
              i += 2;
              break;
            }
          }
        }
        return got;
      },
      spots,
    );
    if (!placed.planter?.length || !placed.compostBin || !placed.bioDigester) t.fail(`could not build the farm: ${Object.keys(placed).join(', ')}`);
    t.state.placed = placed;
    t.state.spots = spots;
    // a dry spell throughout: only real water waters a bed
    await game(t, (g, s) => void s.weather.forceForTest('sunny', 1e9));
  },
  checks: {
    // ── E23.5.1: gather clippings with a real hold of Interact ──
    'facing flowering ground, the prompt offers to gather Greens': async (t) => {
      const [gx, gz] = await gatherSpot(t);
      await face(t, gx, gz);
      const p = await promptFor(t, /Gather Greens/);
      t.expect(/Gather Greens/.test(p), `the prompt reads "${p}"`);
    },
    'holding Interact gathers Greens': async (t) => {
      const [gx, gz] = await gatherSpot(t);
      await face(t, gx, gz);
      await promptFor(t, /Gather Greens/);
      const before = await game(t, (g, s) => s.inventory.count('biomass'));
      // held like a player holds it, until the hold completes (8 s at most)
      await t.page.keyboard.down('KeyE');
      await t.page.waitForFunction((b) => window.solarbloom.sim.inventory.count('biomass') > b, before, { timeout: 8_000 }).catch(() => {});
      await t.page.keyboard.up('KeyE');
      const after = await game(t, (g, s) => s.inventory.count('biomass'));
      t.expect(after > before, `Greens went ${before} → ${after}`);
    },

    // ── E23.5.2: a planter, planted with the real panel ──
    'facing an empty planter, the prompt offers to plant in it': async (t) => {
      const p = await emptyPlanter(t);
      await face(t, p.x, p.z);
      const text = await promptFor(t, /Plant in the planter/);
      t.expect(/Plant in the planter/.test(text), `the prompt reads "${text}"`);
    },
    'Interact opens the empty planter panel': async (t) => {
      const p = await emptyPlanter(t);
      await face(t, p.x, p.z);
      await promptFor(t, /Plant in the planter/);
      await pressE(t);
      const text = await panelFor(t, /empty planter/i);
      t.expect(/empty planter/i.test(text), `the panel reads "${text.slice(0, 80)}"`);
      await t.shot('planter-panel');
      await closePanel(t);
    },
    'plants a radish from the planter panel': async (t) => {
      const p = await emptyPlanter(t);
      await face(t, p.x, p.z);
      await promptFor(t, /Plant in the planter/);
      await pressE(t);
      await panelFor(t, /empty planter/i);
      await t.page.locator('#ocPanel button[data-act=plant][data-arg=radish]').click();
      await frames(t, 3);
      const crop = await game(t, (g, s, id) => s.farm.bed(id).crop, p.id);
      t.expect(crop === 'radish', `the bed grows ${crop}`);
      await closePanel(t);
    },

    // ── E23.4.1: real water. A dry spell, then the canal it drinks from runs dry: it wilts and waits ──
    'a planted bed drinks from real water nearby': async (t) => {
      const p = await radish(t);
      const drank = await water(t, p);
      t.expect(drank.watered && !!drank.body, `watered ${drank.watered}, by ${drank.body} at level ${drank.level.toFixed(2)}`);
    },
    'when its water runs dry the radish wilts and stops growing': async (t) => {
      const p = await radish(t);
      const { body } = await water(t, p);
      await game(t, (g, s, b) => void s.water.draw(b, 1e9), body);
      const wilt = await game(t, (g, s, { id, b }) => ({ ...s.farm.look(s.machine(id)), level: s.water.levelOf(b) }), { id: p.id, b: body });
      t.expect(wilt.wilting && !wilt.ripe && wilt.level < 0.08, `level ${wilt.level.toFixed(2)}, wilting ${wilt.wilting}, ripe ${wilt.ripe}`);
      await refill(t, body);
    },
    'a whole dry day later the radish is still there, wilting and waiting': async (t) => {
      const p = await radish(t);
      const { body } = await water(t, p);
      await game(t, (g, s, b) => void s.water.draw(b, 1e9), body);
      await days(t, 1);
      const waited = await game(t, (g, s, id) => ({ crop: s.farm.bed(id).crop, wilting: s.farm.look(s.machine(id)).wilting }), p.id);
      t.expect(waited.crop === 'radish' && waited.wilting, `a day later: ${JSON.stringify(waited)}`);
      await refill(t, body);
    },
    'the panel of a dry bed says its water has run low': async (t) => {
      const p = await radish(t);
      const { body } = await water(t, p);
      await game(t, (g, s, b) => void s.water.draw(b, 1e9), body);
      await morning(t);
      await face(t, p.x, p.z);
      await frames(t, 10);
      await t.shot('radish-wilting'); // drooping by the drained canal
      await pressE(t);
      const text = await panelFor(t, /water has run low/);
      t.expect(/water has run low/.test(text), `the panel reads "${text.slice(0, 90)}"`);
      await t.shot('radish-wilting-panel');
      await closePanel(t);
      await refill(t, body);
    },
    'when the water comes back the radish perks up and grows again': async (t) => {
      const p = await radish(t);
      const { body } = await water(t, p);
      await game(t, (g, s, b) => void s.water.draw(b, 1e9), body);
      await refill(t, body);
      const perked = await game(t, (g, s, id) => s.farm.look(s.machine(id)), p.id);
      t.expect(!perked.wilting && perked.rate > 0, `wilting ${perked.wilting}, growing at ${perked.rate.toFixed(2)}`);
    },
    'a ripe radish offers to be harvested': async (t) => {
      const p = await radish(t);
      // grown on until ripe (likes unmet slow it: half rate per unmet like), at most three and a half days
      await daysUntil(t, (g, s, id) => s.farm.look(s.machine(id)).ripe, p.id, { max: 3.5 });
      const lk = await game(t, (g, s, id) => s.farm.look(s.machine(id)), p.id);
      await face(t, p.x, p.z);
      const text = await promptFor(t, /Harvest Radish/);
      t.expect(lk.ripe && /Harvest Radish/.test(text), `ripe ${lk.ripe} (progress ${lk.progress.toFixed(2)}, rate ${lk.rate.toFixed(2)}), the prompt reads "${text}"`);
      await t.shot('radish-ripe');
    },
    'harvesting a ripe radish gives food': async (t) => {
      const p = await radish(t);
      await game(t, (g, s, id) => s.farm.ripenNow(s.machine(id)), p.id);
      await face(t, p.x, p.z);
      await promptFor(t, /Harvest Radish/);
      const food0 = await game(t, (g, s) => s.inventory.count('food'));
      await pressE(t);
      const food1 = await t.page
        .waitForFunction((f) => window.solarbloom.sim.inventory.count('food') > f && window.solarbloom.sim.inventory.count('food'), food0, { timeout: 5_000 })
        .then((h) => h.jsonValue())
        .catch(() => food0);
      t.expect(food1 > food0, `food went ${food0} → ${food1}`);
    },

    // ── E23.5.3: the compost bin and the Bio Digester ──
    'Interact opens the compost bin': async (t) => {
      const bin = t.state.placed.compostBin[0];
      await face(t, bin.x, bin.z);
      await promptFor(t, /compost bin/i);
      await pressE(t);
      const text = await panelFor(t, /Compost bin/i); // the card's title is "Compost Bin"
      t.expect(/Compost bin/i.test(text), `the panel reads "${text.slice(0, 60)}"`);
      await closePanel(t);
    },
    'two days after filling it, the compost bin gives fertiliser': async (t) => {
      const bin = t.state.placed.compostBin[0];
      await game(t, (g, s) => {
        s.inventory.add('food', 3);
        s.inventory.add('biomass', 20);
      });
      await face(t, bin.x, bin.z);
      await promptFor(t, /compost bin/i);
      await pressE(t);
      await panelFor(t, /Compost bin/i);
      // food first (the bin holds 30 parts, and the backpack's Greens alone would fill it)
      await t.page.locator('#ocPanel button[data-act=fill][data-arg=food]').click();
      await frames(t, 3);
      await t.page.locator('#ocPanel button[data-act=fill][data-arg=biomass]').click();
      await frames(t, 3);
      await closePanel(t);
      await t.shot('compost-heap');
      await days(t, 2);
      await pressE(t);
      await panelFor(t, /Compost bin/i);
      const fert0 = await game(t, (g, s) => s.inventory.count('fertiliser'));
      await t.page.locator('#ocPanel button[data-act=take][data-arg=fertiliser]').click();
      await frames(t, 3);
      const fert1 = await game(t, (g, s) => s.inventory.count('fertiliser'));
      t.expect(fert1 > fert0, `fertiliser went ${fert0} → ${fert1}`);
      await closePanel(t);
    },
    'the Bio Digester takes Greens from its panel': async (t) => {
      const dig = t.state.placed.bioDigester[0];
      await game(t, (g, s) => s.inventory.add('biomass', 20));
      await face(t, dig.x, dig.z);
      await promptFor(t, /Digester/i);
      await pressE(t);
      await panelFor(t, /Digester/i);
      await t.page.locator('#ocPanel button[data-act=feed]').click();
      const text = await panelFor(t, /Fed|Running/);
      t.expect(/Fed|Running/.test(text), `the panel reads "${text.slice(0, 120)}"`);
      await t.shot('digester-panel');
      await closePanel(t);
    },

    // ── E23.5.4: hives, fruit, mushrooms, homes ──
    'bees settle by the flowers and the hive offers its honey': async (t) => {
      const hive = await flowersRoundHive(t);
      await daysUntil(t, (g, s, id) => (s.farmExtras.st(id).ready ?? 0) >= 1, hive.id, { max: 8, step: 0.5 });
      await face(t, hive.x, hive.z);
      const text = await promptFor(t, /Harvest the Beehive/);
      const bees = await hiveNow(t, hive);
      t.expect(/Harvest the Beehive/.test(text), `the prompt reads "${text}" (${JSON.stringify(bees)})`);
      await t.shot('beehive');
    },
    'takes honey from the hive panel': async (t) => {
      const hive = await flowersRoundHive(t);
      await daysUntil(t, (g, s, id) => (s.farmExtras.st(id).ready ?? 0) >= 1, hive.id, { max: 8, step: 0.5 });
      const before = await game(t, (g, s) => s.inventory.count('honey') + s.inventory.stored('honey'));
      await face(t, hive.x, hive.z);
      await promptFor(t, /Harvest the Beehive/);
      await pressE(t);
      await t.page.waitForSelector('#ocPanel.open', { timeout: 5_000 }).catch(() => {});
      await t.page.locator('#ocPanel button[data-act=honey]').click({ timeout: 10_000 });
      await frames(t, 3);
      const after = await game(t, (g, s) => s.inventory.count('honey') + s.inventory.stored('honey'));
      t.expect(after > before, `honey went ${before} → ${after}`);
      await closePanel(t);
    },
    'the fruit tree comes into ripe fruit': async (t) => {
      const tree = placedOne(t, 'orchard');
      await daysUntil(t, (g, s, id) => s.farmExtras.fruitReady(s.machine(id)), tree.id, { max: 8, step: 0.5 });
      const stood = await face(t, tree.x, tree.z);
      // #785: the prompt names the tree's own kind of fruit ("Pick the ripe apples"), no longer "the ripe fruit"
      const text = await promptFor(t, /Pick the ripe/);
      const ripe = await game(t, (g, s, id) => s.farmExtras.fruitReady(s.machine(id)), tree.id);
      t.expect(/Pick the ripe/.test(text), `the prompt reads "${text}" (ripe ${ripe}, Bloombot stood facing it: ${stood})`);
      await t.shot('fruit-tree');
    },
    'a mushroom log takes compost from its panel': async (t) => {
      const log = placedOne(t, 'mushroomLog');
      await game(t, (g, s, id) => {
        s.inventory.add('compost', 6);
        if (s.state.salvage.extras) delete s.state.salvage.extras[id]; // a spent log again
      }, log.id);
      const stood = await face(t, log.x, log.z);
      await pressE(t);
      const text = await panelFor(t, /Feed it Compost/i);
      await t.page.locator('#ocPanel button[data-act=inoculate]').click({ timeout: 5_000 }).catch(() => {});
      await frames(t, 3);
      await closePanel(t);
      const flushes = await game(t, (g, s, id) => s.farmExtras.st(id).flushes ?? 0, log.id);
      const compost = await game(t, (g, s) => s.inventory.available('compost'));
      t.expect(flushes > 0, `the log has ${flushes} crops of mushrooms to come (Bloombot stood facing it: ${stood}; ${compost} Compost; the panel read "${text.slice(0, 100)}")`);
      await game(t, (g, s) => void s.weather.forceForTest('fog', 1e9));
      await days(t, 0.6);
      await t.shot('mushroom-log');
      await game(t, (g, s) => void s.weather.forceForTest('sunny', 1e9));
    },
    'butterflies move into the butterfly garden': async (t) => {
      const home = placedOne(t, 'butterflyGarden');
      await daysUntil(t, (g, s, id) => s.farmExtras.occupied(s.machine(id)), home.id, { max: 4, step: 0.5 });
      const occ = await game(t, (g, s, id) => s.farmExtras.occupied(s.machine(id)), home.id);
      const missing = await game(t, (g, s, id) => s.farmExtras.missing(s.machine(id)), home.id);
      t.expect(occ, `nobody moved in (it lacks ${missing.join(', ') || 'nothing'})`);
      await face(t, home.x, home.z);
      await t.shot('butterfly-garden');
    },
    'Interact opens the bird box panel': async (t) => {
      const box = placedOne(t, 'birdBox');
      await face(t, box.x, box.z);
      await pressE(t);
      const text = await panelFor(t, /bird/i);
      t.expect(/bird/i.test(text), `the panel reads "${text.slice(0, 80)}"`);
      await t.shot('bird-box-panel');
      await closePanel(t);
    },

    // ── E23.5.4.6: a Keeper garden, watered by the rock pool beside Tide ──
    'a silted rock pool lies beside Tide, dead until restored': async (t) => {
      const pool = await poolNow(t);
      t.expect(pool.silted, `the rock pool is not all silted, dead water: ${JSON.stringify(pool.tiles)}`);
      await morning(t);
      await face(t, POOL.x + POOL.w - 1, POOL.z + 1);
      await frames(t, 10);
      await t.shot('tide-pool-silted');
    },
    'restored, the rock pool is fresh water': async (t) => {
      const level = await restorePool(t);
      t.expect(level > 0.5, `its water is at ${level.toFixed(2)}`);
      await face(t, POOL.x + POOL.w - 1, POOL.z + 1);
      await frames(t, 10);
      await t.shot('tide-pool-restored');
    },
    'a planter beside Tide is Tide’s garden': async (t) => {
      const garden = await tideGarden(t);
      t.expect(garden?.keeper === 'tide', `the planter belongs to ${garden?.keeper}`);
    },
    'the planter panel in Tide’s garden shows Tide’s request': async (t) => {
      const garden = await tideGarden(t);
      if (!garden) t.fail('no planter in Tide’s garden');
      await face(t, garden.x, garden.z);
      await pressE(t);
      const text = await panelFor(t, /Tide's garden/);
      t.expect(/Tide's garden/.test(text), `the panel reads "${text.slice(0, 80)}"`);
      await t.shot('keeper-garden-panel');
      await closePanel(t);
    },
    'Tide’s garden drinks from the rock pool, no rain needed': async (t) => {
      const garden = await tideGarden(t);
      if (!garden) t.fail('no planter in Tide’s garden');
      await seaKale(t, garden);
      const wilting = await game(t, (g, s, id) => s.farm.look(s.machine(id)).wilting, garden.id);
      t.expect(!wilting, 'the sea kale wilts in the dry spell');
    },
    'growing sea kale for Tide gives watercress seeds': async (t) => {
      const garden = await tideGarden(t);
      if (!garden) t.fail('no planter in Tide’s garden');
      await seaKale(t, garden);
      await days(t, 4);
      await face(t, garden.x, garden.z);
      await pressE(t);
      await t.page.waitForFunction(() => window.solarbloom.sim.farm.knows('watercress'), null, { timeout: 5_000 }).catch(() => {});
      t.expect(await game(t, (g, s) => s.farm.knows('watercress')), `no watercress seeds (the bed: ${JSON.stringify(await game(t, (g, s, id) => s.farm.bed(id), garden.id))})`);
      await t.shot('keeper-thanks');
      await closePanel(t);
    },
  },
};

/** One of the farm's machines of `type`, or the check fails. */
function placedOne(t, type) {
  const m = t.state.placed[type]?.[0];
  if (!m) t.fail(`the farm has no ${type}`);
  return m;
}

/**
 * The farm's hive, with flowering ground round it for the bees (at least BEEHIVE.minFlowers flowering tiles in its
 * reach of 3). The patch round Bloombot's start is mostly built over near the hive (a machine on every other square), and
 * the squares between that the patch left out (piles near, another level) are dead ground, so they are greened here.
 */
async function flowersRoundHive(t) {
  const hive = placedOne(t, 'beehive');
  await game(
    t,
    (g, s, id) => {
      const m = s.machine(id);
      for (let dx = -3; dx <= 3; dx++)
        for (let dz = -3; dz <= 3; dz++) {
          const u = s.grid.get('g', m.x + dx, m.z + dz);
          if (!u || u.blocked || u.occupantId || u.feature === 'water') continue;
          s.restoration.complete(u, 'pulse');
          u.bloom = Math.max(2, u.bloom);
          s.grid.touch(u);
        }
    },
    hive.id,
  );
  return hive;
}

/** What the hive's bees see: whether they have settled, the flowers in reach, the honey, and the ground round it. */
const hiveNow = (t, hive) =>
  game(
    t,
    (g, s, id) => {
      const m = s.machine(id);
      const ground = {};
      for (let dx = -3; dx <= 3; dx++)
        for (let dz = -3; dz <= 3; dz++) {
          const u = s.grid.peek('g', m.x + dx, m.z + dz);
          if (!u) continue;
          const k = `${u.ground}/bloom ${u.bloom}${u.occupantId ? '/built' : ''}`;
          ground[k] = (ground[k] ?? 0) + 1;
        }
      return { settled: s.farmExtras.hiveSettled(m), flowers: s.farmExtras.flowersNear(m, 3), st: s.farmExtras.st(id), ground };
    },
    hive.id,
  );

/** A square of the flowering patch with no salvage pile near (Interact acts on what is in front first, #581). */
const gatherSpot = (t) =>
  game(
    t,
    (g, s, spots) => {
      // a backpack with room for what a hold gathers (the old play-through gathered with 10 Greens in it)
      const extra = s.inventory.count('biomass') - 10;
      if (extra > 0) s.inventory.take('biomass', extra);
      for (const [x, z] of spots) {
        const u = s.grid.get('g', x, z);
        if (!u || u.occupantId || u.blocked || u.ground !== 'restored') continue;
        let near = false;
        for (let dx = -2; dx <= 2 && !near; dx++) for (let dz = -2; dz <= 2 && !near; dz++) if (s.salvage.pileAt(x + dx, z + dz) || s.grid.get('g', x + dx, z + dz)?.occupantId) near = true;
        if (near) continue;
        u.bloom = 2; // flowering again, whatever an earlier gather took
        s.grid.touch(u);
        return [x, z];
      }
      return spots[0];
    },
    t.state.spots,
  );

/** The planter by the water, emptied. */
async function emptyPlanter(t) {
  const p = t.state.placed.planter[0];
  await game(t, (g, s, id) => {
    if (s.state.salvage.planters) delete s.state.salvage.planters[id];
    s.inventory.add('seeds', 2);
    s.bus.emit('planter.changed', { machineId: id });
  }, p.id);
  return p;
}

/** The planter by the water with a radish just come up (planted afresh), its water full. */
async function radish(t) {
  const p = await emptyPlanter(t);
  await game(t, (g, s, id) => {
    s.farm.plant(s.machine(id), 'radish');
    const b = s.water.bodyNear(s.grid.get('g', s.machine(id).x, s.machine(id).z));
    if (b) s.water.fill(b.id, 1e9);
  }, p.id);
  await days(t, 0.2);
  return p;
}

/** Whether the bed is watered, and the body of water it drinks from. */
const water = (t, p) =>
  game(
    t,
    (g, s, id) => {
      const m = s.machine(id);
      const b = s.water.bodyNear(s.grid.get('g', m.x, m.z));
      return { watered: s.farm.isWatered(m), body: b?.id, level: b ? s.water.levelOf(b.id) : 0 };
    },
    p.id,
  );

/** Fills the body of water back up. */
const refill = (t, body) => game(t, (g, s, b) => void s.water.fill(b, 1e9), body);

/** The rock pool's tiles now. */
const poolNow = (t) =>
  game(
    t,
    (g, s, q) => {
      const tiles = [];
      for (let x = q.x; x < q.x + q.w; x++) for (let z = q.z; z < q.z + q.d; z++) tiles.push(s.grid.get('g', x, z));
      return {
        silted: tiles.every((u) => u.feature === 'water' && !u.blocked && u.ground !== 'restored' && !s.water.isFresh(u)),
        tiles: tiles.map((u) => ({ x: u.x, z: u.z, feature: u.feature, ground: u.ground, fresh: s.water.isFresh(u) })),
      };
    },
    POOL,
  );

/** Bloombot restores the rock pool; returns its water level. */
const restorePool = (t) =>
  game(
    t,
    (g, s, q) => {
      for (let x = q.x; x < q.x + q.w; x++) for (let z = q.z; z < q.z + q.d; z++) s.restoration.complete(s.grid.get('g', x, z), 'pulse');
      const b = s.water.bodyAt(s.grid.get('g', q.x, q.z));
      return b ? s.water.levelOf(b.id) : -1;
    },
    POOL,
  );

/** The rock pool restored and a planter built beside Tide where its water reaches (once a game). */
async function tideGarden(t) {
  await restorePool(t);
  t.state.garden ??= await game(t, (g, s) => {
    const k = s.keepers.def('tide');
    s.state.salvage.keepers.tide = { step: 'request1' };
    for (let r = 1; r <= 4; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          const x = k.x + dx;
          const z = k.z + dz;
          const u = s.grid.get('g', x, z);
          if (!u || u.blocked || u.occupantId || u.feature === 'water') continue;
          s.restoration.complete(u, 'pulse');
          if (!s.water.isWatered(u)) continue; // a spot the rock pool's water reaches
          s.inventory.add('planks', 3); // the Planter box's table recipe
          const m = s.build.place('planter', 'g', x, z);
          if (m) return { id: m.id, x, z, keeper: s.farmExtras.gardenOf(m) };
        }
    return null;
  });
  return t.state.garden;
}

/** Sea kale planted afresh in Tide's garden, from its panel (or straight in, if the panel has no button for it). */
async function seaKale(t, garden) {
  await game(t, (g, s, id) => {
    if (s.state.salvage.planters) delete s.state.salvage.planters[id];
    s.inventory.add('seeds', 2);
    s.bus.emit('planter.changed', { machineId: id });
  }, garden.id);
  await face(t, garden.x, garden.z);
  await pressE(t);
  await panelFor(t, /Tide's garden/);
  await t.page.locator('#ocPanel button[data-act=plant][data-arg=seaKale]').click({ timeout: 3_000 }).catch(() => {});
  await closePanel(t);
  await game(t, (g, s, id) => {
    if (s.farm.bed(id).crop) return;
    (s.state.salvage.crops ??= []).push('seaKale');
    s.inventory.add('seeds', 1);
    s.farm.plant(s.machine(id), 'seaKale');
  }, garden.id);
}
