// Fruit trees you can harvest (#785, seasons #830 / #831), in the real built game: a planted tree grows up and
// flowers, its first crop comes a game day after planting (in any season but winter), later crops follow the seasons;
// a row shows every stage of a summer day; a ripe tree's prompt and hover tip, picking it with a hold of Interact,
// one tree through the year, each kind of fruit, and the fruit's progress kept across a reload.
// Converted from the old fruit-trees.e2e.mjs.
import { waitForGame, QUIET_CSS } from '../lib/start-game.mjs';
import { days as farmDays, frames, game, promptFor } from '../lib/garden.mjs';

/** Clean pictures: no toasts, and not the seed wheel's one-time introduction (it shows when Seeds first come in). */
const CLEAN = `${QUIET_CSS} #loadWheel { display: none !important; }`;
const PLURAL = { apple: 'apples', pear: 'pears', peach: 'peaches', lemon: 'lemons' };
/** The row's trees, one at each stage of a summer day (their saved state), at squares 0 to 5 of the row. */
const LOOKS = [
  ['young', { age: 0.06, growing: 0.06 }],
  ['bare', { age: 2, growing: 0.02, crops: 2 }],
  ['green', { age: 2, growing: 0.5, crops: 2 }],
  ['nearly', { age: 2, growing: 0.86, crops: 2 }],
  ['ripe', { age: 2, ready: 1, crops: 2 }],
  ['ripe overgrown', { age: 6, sincePrune: 5, ready: 1, crops: 5, overgrownCrop: true }],
];
const RIPE = 4;
const OVERGROWN = 5;
/** Square 6 of the row: the tree planted in winter; square 7: the tree planted for real in spring. */
const WINTRY = 6;
const PLANTED = 7;

export default {
  topic: 'fruit-trees',
  about: 'Fruit trees grow, flower and ripen with the seasons, are picked with a hold of Interact, and keep their fruit across a reload.',
  areas: ['garden', 'farm'],
  settings: { hints: false },
  // A row of eight free squares of ground near Bloombot, with free ground south of them to stand on: greened, and
  // the fruit tree's Keeper (Moss) awake.
  setup: async (t) => {
    await t.page.addStyleTag({ content: CLEAN });
    const row = await game(t, (g, s) => {
      s.state.salvage.keepers.moss ??= { step: 'request1' };
      const free = (x, z) => {
        const u = s.grid.get('g', x, z);
        return u && !u.blocked && !u.occupantId && u.feature !== 'water' && !s.salvage.pileAt(x, z) && !s.cozy?.plotUnder?.('g', x, z, 1);
      };
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      for (let r = 2; r < 40; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            const x0 = bx + dx;
            const z0 = bz + dz;
            let ok = true;
            for (let i = 0; i < 8 && ok; i++) for (const z of [z0 - 1, z0, z0 + 1, z0 + 2]) ok = free(x0 + i, z);
            if (!ok) continue;
            for (let i = -1; i < 9; i++)
              for (const z of [z0 - 1, z0, z0 + 1, z0 + 2]) {
                const u = s.grid.get('g', x0 + i, z);
                if (u && free(u.x, u.z)) s.restoration.complete(u, 'pulse');
              }
            // the game itself must agree a tree can stand on every square (props like vents don't block a walk)
            let fits = true;
            for (let i = 0; i < 8 && fits; i++) {
              const c = s.build.check('orchard', 'g', x0 + i, z0);
              fits = !!(c.ok || c.spotOk);
            }
            if (fits) return { x0, z0 };
          }
      return null;
    });
    if (!row) t.fail('found no row of free ground for the trees');
    t.state.row = row;
  },
  checks: {
    // ── one tree planted for real, in spring ──
    'just planted, the prompt says the tree is still growing': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await face(t, tree, 0, -35); // this end of the row looks toward the open garden, not the edge of the map
      const p = await promptFor(t, /Fruit Tree: still growing/);
      t.expect(/Look at the Fruit Tree: still growing/.test(p), `the prompt reads "${p}"`);
      await t.shot('01-just-planted');
    },
    'a planted tree grows up on screen': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await face(t, tree, 0, -35);
      const scale = () => game(t, (g, s, id) => g.crops.trees.get(id)?.shown ?? 0, tree.id);
      await t.page.waitForFunction((id) => (window.solarbloom.crops.trees.get(id)?.shown ?? 0) > 0, tree.id, { timeout: 5_000 }).catch(() => {});
      const s0 = await scale();
      await days(t, 0.3, 'spring');
      await t.page.waitForFunction(({ id, s0 }) => (window.solarbloom.crops.trees.get(id)?.shown ?? 0) > s0 + 0.3, { id: tree.id, s0 }, { timeout: 10_000 }).catch(() => {});
      const s1 = await scale();
      t.expect(s0 > 0 && s1 > s0 + 0.3, `drawn at ${s0.toFixed(2)}, then ${s1.toFixed(2)}`);
    },
    'grown in spring, a tree flowers': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await days(t, 0.3, 'spring');
      const ph = await phase(t, tree);
      t.expect(ph === 'blossom', `it is ${ph}`);
    },
    'a tree in flower says so in its prompt': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await days(t, 0.3, 'spring');
      await face(t, tree, 0, -35);
      const p = await promptFor(t, /in flower/);
      t.expect(/Look at the Fruit Tree: in flower/.test(p), `the prompt reads "${p}"`);
      await t.shot('02-grown-in-flower-spring');
    },
    // #831: a newly planted tree's first crop comes in any season but winter: a game day after planting, in spring too
    'a new tree’s first crop is ripe a game day after planting, even in spring': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await days(t, 1.02, 'spring');
      const r = await game(t, (g, s, id) => ({ ripe: s.farmExtras.fruitReady(s.machine(id)), kind: s.farmExtras.fruitOf(s.machine(id)), age: s.farmExtras.st(id).age, season: s.seasons.season() }), tree.id);
      t.expect(r.ripe && r.season === 'spring' && r.age <= 1.05, `ripe ${r.ripe} (${r.kind}) in ${r.season}, ${r.age.toFixed(2)} days after planting`);
    },
    'at its first ripe crop the prompt asks for a hold to pick it': async (t) => {
      const tree = await plantAt(t, PLANTED, 'spring');
      await days(t, 1.02, 'spring');
      await face(t, tree, 0, -35);
      const p = await promptFor(t, /Pick the ripe/);
      t.expect(/Hold Pick the ripe/.test(p), `the prompt reads "${p}"`);
      await t.shot('02b-first-crop-ripe-spring');
    },
    'picked in spring, its second crop waits for summer, still in flower': async (t) => {
      const tree = await pickedInSpring(t);
      const second = await game(t, (g, s, id) => ({ ripe: s.farmExtras.fruitReady(s.machine(id)), phase: s.farmExtras.fruitPhase(s.machine(id)) }), tree.id);
      t.expect(!second.ripe && second.phase === 'blossom', `a day after picking it is ${second.phase}, ripe ${second.ripe}`);
      await face(t, tree, 0, -35);
      const p = await promptFor(t, /in flower/);
      t.expect(/Look at the Fruit Tree: in flower/.test(p), `the prompt reads "${p}"`);
    },
    'a game day into summer its second crop is ripe': async (t) => {
      const tree = await pickedInSpring(t);
      await days(t, 1.02, 'summer');
      t.expect(await game(t, (g, s, id) => s.farmExtras.fruitReady(s.machine(id)), tree.id), 'not ripe a game day into summer');
    },

    // ── #831: planted in winter, the first crop waits for spring ──
    'planted in winter, a tree rests with no fruit': async (t) => {
      const tree = await plantAt(t, WINTRY, 'winter');
      await days(t, 1.2, 'winter');
      const w = await game(t, (g, s, id) => ({ ripe: s.farmExtras.fruitReady(s.machine(id)), phase: s.farmExtras.fruitPhase(s.machine(id)) }), tree.id);
      t.expect(!w.ripe && w.phase === 'bare', `it is ${w.phase}, ripe ${w.ripe}`);
      await face(t, tree, 0, -35);
      const p = await promptFor(t, /resting for the winter/);
      t.expect(/Look at the Fruit Tree: resting for the winter/.test(p), `the prompt reads "${p}"`);
      await t.shot('02c-planted-in-winter-resting');
      await season(t, 'summer');
    },
    'planted in winter, its first crop is ripe a game day into spring': async (t) => {
      const tree = await plantAt(t, WINTRY, 'winter');
      await days(t, 1.2, 'winter');
      await days(t, 1.02, 'spring');
      t.expect(await game(t, (g, s, id) => s.farmExtras.fruitReady(s.machine(id)), tree.id), 'not ripe a game day into spring');
      await season(t, 'summer');
    },

    // ── the row: every stage of a summer day side by side ──
    'a row of trees shows each stage of a summer day': async (t) => {
      const trees = await stagedRow(t);
      const phases = await game(t, (g, s, ids) => ids.map((id) => s.farmExtras.fruitPhase(s.machine(id))), trees.map((x) => x.id));
      t.expect(phases.join(',') === 'young,bare,green,nearly,ripe,ripe', `the row shows ${phases.join(', ')}`);
      const { x0, z0 } = t.state.row;
      await standAt(t, x0 + 3.5, z0 + 2.5, 1);
      await t.page.waitForTimeout(400); // the camera settles
      await t.shot('03-a-summer-day-of-fruit-row');
      for (const tree of trees) {
        await face(t, tree, 0);
        await t.page.waitForTimeout(300);
        await t.shot(`04-tree-${tree.name.replace(/ /g, '-')}`);
      }
    },

    // ── a ripe tree: the prompt, the hover tip, then holding Interact picks it ──
    'at a ripe tree the prompt asks for a hold to pick the ripe fruit by name': async (t) => {
      const ripe = await ripeTree(t);
      await face(t, ripe);
      const p = await promptFor(t, new RegExp(`Pick the ripe ${ripe.plural}`));
      t.expect(new RegExp(`Hold Pick the ripe ${ripe.plural}`).test(p) && !/\{/.test(p), `the prompt reads "${p}"`);
      await t.shot('06-ripe-prompt');
    },
    'the hover tip over a ripe tree says the fruit is ripe and to hold the key': async (t) => {
      const ripe = await ripeTree(t);
      // in Bloombot's play the pointer has a tip over the world in the map's overview (M): open it and rest the
      // pointer on the tree
      await game(t, (g) => g.toggleOverview());
      let tip = '';
      for (let k = 0; k < 40 && !/Fruit Tree/.test(tip); k++) {
        const at = await game(t, (g, s, m) => g.botTileScreen(s.grid.get('g', m.x, m.z)), ripe);
        await t.page.mouse.move(at.x + (k % 3) - 1, at.y + 1 + (k % 2));
        await frames(t, 6);
        tip = await t.page.evaluate(() => (getComputedStyle(document.getElementById('tip')).display !== 'none' ? document.getElementById('tip').innerText.replace(/\s+/g, ' ').trim() : ''));
      }
      t.expect(new RegExp(`Ripe ${ripe.plural} hang`).test(tip) && /Hold .+ to pick them/.test(tip) && !/\{/.test(tip), `the tip reads "${tip}"`);
      await t.shot('05-ripe-hover-tip');
      await t.page.mouse.move(5, 5);
      await game(t, (g) => g.toggleOverview());
      await frames(t, 3);
    },
    'holding Interact picks the ripe fruit into the backpack': async (t) => {
      const ripe = await ripeTree(t);
      const got = await holdToPick(t, ripe);
      t.expect(got.after - got.before === 4, `the backpack got ${got.after - got.before} ${ripe.plural}`);
      await t.page.waitForTimeout(300);
      await t.shot('08-picked-fly-up');
    },
    'Bloombot acts out the picking while it lasts': async (t) => {
      const ripe = await ripeTree(t);
      const got = await holdToPick(t, ripe);
      t.expect(/harvest/.test(got.acting), `Bloombot was acting "${got.acting}"`);
    },
    'a picked tree shows no fruit': async (t) => {
      const ripe = await ripeTree(t);
      await game(t, (g, s, id) => s.farmExtras.pick(s.machine(id)), ripe.id);
      const bare = await game(t, (g, s, id) => ({ phase: s.farmExtras.fruitPhase(s.machine(id)), shown: s.farmExtras.fruitShown(s.machine(id)) }), ripe.id);
      t.expect(bare.phase === 'bare' && bare.shown === 0, `it is ${bare.phase}, showing ${bare.shown}`);
    },
    'a picked tree’s prompt says it is picked clean': async (t) => {
      const ripe = await ripeTree(t);
      await game(t, (g, s, id) => s.farmExtras.pick(s.machine(id)), ripe.id);
      await face(t, ripe);
      const p = await promptFor(t, /picked clean/);
      t.expect(/Look at the Fruit Tree: picked clean/.test(p), `the prompt reads "${p}"`);
      await t.shot('09-picked-bare');
    },

    // ── one tree through the year ──
    'a grown tree flowers in spring, is ripe in summer and autumn, and is bare in winter': async (t) => {
      const year = await treeAt(t, OVERGROWN);
      for (const [name, st] of [
        ['spring', { age: 9, sincePrune: 1, crops: 6 }],
        ['summer', { age: 9, sincePrune: 1, crops: 6, ready: 1 }],
        ['autumn', { age: 9, sincePrune: 1, crops: 6, ready: 1 }],
        ['winter', { age: 9, sincePrune: 1, crops: 6 }],
      ]) {
        await season(t, name);
        await setTree(t, year.id, st);
        await face(t, year, 0);
        const got = await game(t, (g, s, id) => ({ phase: s.farmExtras.fruitPhase(s.machine(id)), season: s.seasons.season() }), year.id);
        const want = { spring: 'blossom', summer: 'ripe', autumn: 'ripe', winter: 'bare' }[name];
        t.expect(got.season === name && got.phase === want, `${name}: the tree is ${got.phase} (wanted ${want}) in ${got.season}`);
        await t.page.waitForTimeout(400); // the leaves turn
        await t.shot(`10-season-${name}`);
      }
      await season(t, 'summer');
    },

    // ── each kind of fruit on its tree. A tree bears its region's kind; here four trees side by side are shown as
    //    each kind in turn (the look only: the unit tests check which region grows which) ──
    'each kind of fruit names its fruit in the prompt': async (t) => {
      await season(t, 'summer');
      const shown = [];
      for (const i of [1, 2, 3, 4]) shown.push(await treeAt(t, i));
      await game(t, (g, s, ids) => {
        const kinds = ['apple', 'pear', 'peach', 'lemon'];
        const fx = s.farmExtras;
        const own = Object.getPrototypeOf(fx).fruitOf.bind(fx);
        fx.fruitOf = (m) => (ids.includes(m.id) ? kinds[ids.indexOf(m.id)] : own(m));
        for (const id of ids) {
          s.state.salvage.extras[id] = { age: 3, sincePrune: 1, crops: 3, ready: 1 };
          g.crops.refresh(id);
        }
      }, shown.map((x) => x.id));
      await standAt(t, shown[0].x + 2, t.state.row.z0 + 2.2, 0);
      await t.page.waitForTimeout(400);
      await t.shot('11-kinds-apple-pear-peach-lemon');
      const prompts = [];
      for (const tree of shown) {
        await face(t, tree, 0);
        prompts.push(await promptFor(t, /Pick the ripe/));
      }
      t.expect(['apples', 'pears', 'peaches', 'lemons'].every((w, i) => prompts[i].includes(`Pick the ripe ${w}`)), `the prompts read: ${prompts.join(' | ')}`);
      // back to the prototype's (by region), and the row's own stages
      await game(t, (g, s) => void delete s.farmExtras.fruitOf);
      await stagedRow(t);
    },

    // ── saves: the fruit's progress survives a reload, and it ripens on from there ──
    'after a reload a tree’s fruit is where it was': async (t) => {
      const { saved, loaded } = await pickedAndReloaded(t);
      t.expect(Math.abs((loaded.st.growing ?? 0) - (saved.st.growing ?? 0)) < 0.01 && loaded.phase === saved.phase, `saved ${saved.phase} at ${(saved.st.growing ?? 0).toFixed(2)}, loaded ${loaded.phase} at ${(loaded.st.growing ?? 0).toFixed(2)}`);
      await face(t, (await ripeTree(t, false)));
      await t.page.waitForTimeout(300);
      await t.shot('12-after-reload');
    },
    'after a reload a picked tree ripens again a day after it was picked': async (t) => {
      const { tree } = await pickedAndReloaded(t);
      await days(t, 0.52);
      t.expect(await game(t, (g, s, id) => s.farmExtras.fruitReady(s.machine(id)), tree.id), 'not ripe again a day after it was picked');
      await face(t, tree);
      await t.page.waitForTimeout(300);
      await t.shot('13-ripe-again');
    },
  },
};

/** Passes game days for the fruit trees only, held in a season (summer unless said). */
const days = (t, n, s = 'summer') => farmDays(t, n, { season: s, systems: ['farmExtras'] });

/** Sets the season for the look of the world (the trees' leaves follow it) without passing any time. */
const season = (t, name) => game(t, (g, s, name) => s.seasons.jumpTo(name), name);

/** The tree's fruit phase now. */
const phase = (t, tree) => game(t, (g, s, id) => s.farmExtras.fruitPhase(s.machine(id)), tree.id);

/** Stands Bloombot at (x, z) facing north, the camera turned a little and at zoom step `zoom`. */
const standAt = (t, x, z, zoom) =>
  game(
    t,
    (g, s, { x, z, zoom }) => {
      g.bot.teleport('g', x, z);
      Object.assign(g.bot.pose, { roofId: 'g', x, z, facing: Math.PI });
      g.bot.walk = undefined;
      g.camera.turnTo(20, true);
      g.zoomStep = zoom;
    },
    { x, z, zoom },
  );

/** Stands Bloombot just south of a tree, facing it, the camera behind and close in; waits for a drawn frame. */
async function face(t, m, zoom = 0, turn = 25) {
  await game(
    t,
    (g, s, { m, zoom, turn }) => {
      g.bot.teleport('g', m.x + 0.5, m.z + 1.5);
      Object.assign(g.bot.pose, { roofId: 'g', x: m.x + 0.5, z: m.z + 1.5, facing: Math.PI });
      g.bot.walk = undefined;
      g.camera.turnTo(turn, true);
      g.zoomStep = zoom; // the bot camera's zoom step (0: the close view)
    },
    { m, zoom, turn },
  );
  await frames(t, 3);
}

/** A fruit tree planted for real on square `i` of the row in `season` (whatever stood there taken away first). */
async function plantAt(t, i, inSeason) {
  await season(t, inSeason);
  const { x0, z0 } = t.state.row;
  const tree = await game(
    t,
    (g, s, { x, z }) => {
      const old = s.state.machines.find((m) => m.roofId === 'g' && m.x === x && m.z === z);
      if (old) s.build.remove(old.id);
      for (const [k, v] of Object.entries(s.build.recipe('orchard') ?? {})) {
        s.inventory.add(k, v);
        s.inventory.addToStore(k, v);
      }
      const m = s.build.place('orchard', 'g', x, z);
      return m ? { id: m.id, x: m.x, z: m.z } : { why: s.build.check('orchard', 'g', x, z).reason };
    },
    { x: x0 + i, z: z0 },
  );
  if (!tree.id) t.fail(`could not plant a fruit tree on square ${i} of the row (${tree.why})`);
  return tree;
}

/** The tree on square `i` of the row, planted if none stands there yet. */
async function treeAt(t, i) {
  const { x0, z0 } = t.state.row;
  const there = await game(t, (g, s, { x, z }) => s.state.machines.find((m) => m.type === 'orchard' && m.roofId === 'g' && m.x === x && m.z === z)?.id, { x: x0 + i, z: z0 });
  if (there) return { id: there, x: x0 + i, z: z0 };
  return plantAt(t, i, await game(t, (g, s) => s.seasons.season()));
}

/** Gives a tree a saved state, and redraws it. */
const setTree = (t, id, st) =>
  game(
    t,
    (g, s, { id, st }) => {
      s.state.salvage.extras[id] = { ...st, sincePrune: st.sincePrune ?? 1 };
      s.bus.emit('farm.machine', { machineId: id });
    },
    { id, st },
  );

/** The row in summer: a tree on each of squares 0 to 5, each at its stage of a summer day. */
async function stagedRow(t) {
  await season(t, 'summer');
  const trees = [];
  for (const [i, [name, st]] of LOOKS.entries()) {
    const tree = await treeAt(t, i);
    await setTree(t, tree.id, st);
    trees.push({ ...tree, name });
  }
  return trees;
}

/** The row's ripe tree (square 4), in summer, ripe again unless `ripen` is false; with its kind of fruit. */
async function ripeTree(t, ripen = true) {
  await season(t, 'summer');
  const tree = await treeAt(t, RIPE);
  if (ripen) await setTree(t, tree.id, LOOKS[RIPE][1]);
  const kind = await game(t, (g, s, id) => s.farmExtras.fruitOf(s.machine(id)), tree.id);
  return { ...tree, kind, plural: PLURAL[kind] };
}

/** The tree planted in spring, ripe a day later, picked, then another day in spring. */
async function pickedInSpring(t) {
  const tree = await plantAt(t, PLANTED, 'spring');
  await days(t, 1.02, 'spring');
  await game(t, (g, s, id) => s.farmExtras.pick(s.machine(id)), tree.id);
  await days(t, 1.2, 'spring');
  return tree;
}

/** Holds Interact (the player's own key) at a ripe tree until the fruit is in. Returns the counts and the act shown. */
async function holdToPick(t, tree) {
  await face(t, tree);
  await promptFor(t, new RegExp(`Pick the ripe ${tree.plural}`));
  const key = (await t.page.evaluate(() => window.solarbloom.bindings.keys.interact[0])).replace(/^Key/, '');
  const count = () => game(t, (g, s, kind) => s.inventory.count(kind) + s.inventory.stored(kind), tree.kind);
  const before = await count();
  await t.page.keyboard.down(key);
  const acting = await t.page
    .waitForFunction(() => /harvest/.test(window.solarbloom.bot.visuals.acting ?? '') && window.solarbloom.bot.visuals.acting, null, { timeout: 3_000, polling: 'raf' })
    .then((h) => h.jsonValue())
    .catch(() => game(t, (g) => g.bot.visuals.acting ?? ''));
  await t.shot('07-picking', { still: false });
  await t.page.waitForFunction(({ kind, before }) => window.solarbloom.sim.inventory.count(kind) + window.solarbloom.sim.inventory.stored(kind) > before, { kind: tree.kind, before }, { timeout: 10_000 }).catch(() => {});
  await t.page.keyboard.up(key);
  return { before, after: await count(), acting };
}

/** The ripe tree picked, half a day on, saved and the game reloaded from its slot. Returns its state either side. */
async function pickedAndReloaded(t) {
  const tree = await ripeTree(t);
  await game(t, (g, s, id) => s.farmExtras.pick(s.machine(id)), tree.id); // picked: start from bare
  await days(t, 0.5);
  const now = () => game(t, (g, s, id) => ({ st: s.farmExtras.st(id), phase: s.farmExtras.fruitPhase(s.machine(id)) }), tree.id);
  const saved = await now();
  await t.page.evaluate(async () => await window.solarbloom.saveNow?.());
  await t.page.goto(`${t.base}/?slot=1`, { waitUntil: 'domcontentloaded' });
  await waitForGame(t.page);
  await t.page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
  await t.page.addStyleTag({ content: CLEAN });
  const loaded = await now();
  return { tree, saved, loaded };
}
