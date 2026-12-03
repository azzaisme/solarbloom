// #915: ground you lay, in its types and styles, played the way a player does: the build menu's Ground steps to its
// five types (each with a thumbnail, Edging with its icon), a type to its styles, a style taken into Bloombot's hands, one square pressed,
// a run dragged, a patch filled, other types laid beside it, a square lifted with Remove, the game saved and loaded,
// and an old save (footpath and grass lists, from before styles) loaded into its default styles.
//
// Every check starts from `fresh(t)`: the menu shut, nothing in hand, nothing laid, Bloombot by the block. The two
// reload checks come last: they load the page again, and every check after them would play on the loaded game.
import { waitForGame, QUIET_CSS } from '../lib/start-game.mjs';
import {
  stopBuilding,
  standHome,
  liftAllPaths,
  openMenu,
  toKinds,
  clickKind,
  clickGroup,
  clickOn,
  afterMouseTake,
  finishSlides,
  takeWithMouse,
  placeAt,
  dragAcross,
  drawn,
  isOpen,
  shown,
} from '../lib/build.mjs';

/** Ground's four types, in the menu's order, with each one's starting style (src/data/ground DEFAULT_STYLE). */
const TYPES = [
  { id: 'paving', name: 'Paving', first: 'ground:garden-slabs' },
  { id: 'sand', name: 'Sand and gravel', first: 'ground:park-gravel' },
  { id: 'soil', name: 'Farm soil', first: 'ground:farm-soil' },
  { id: 'grass', name: 'Grass', first: 'ground:park-lawn' },
];

export default {
  topic: 'ground-catalogue',
  about: "Ground's types and styles in the build menu, laid by press, drag and Fill, lifted, saved, loaded, and old saves moved into styles.",
  areas: ['ground', 'build', 'save'],
  quiet: true,
  setup: async (t) => {
    await openBlock(t);
  },
  checks: {
    // ── the menu ──
    'Ground steps to its five types, each with a thumbnail (Edging its icon)': async (t) => {
      await toGround(t);
      const types = await t.run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => ({ id: g.dataset.group, name: g.querySelector('.bm-rnm').textContent, thumb: !!g.querySelector(g.dataset.group === 'edging' ? '.bm-ric svg' : '.bm-thumb') })));
      t.expect(types.map((g) => g.name).join(', ') === [...TYPES.map((g) => g.name), 'Edging'].join(', '), `Ground's types: ${types.map((g) => g.name).join(', ')}`);
      t.expect(types.every((g) => g.thumb), `a type without its thumbnail (or Edging without its icon): ${types.filter((g) => !g.thumb).map((g) => g.id).join(', ') || 'none'}`);
      await t.shot('1-ground-types');
    },
    ...Object.fromEntries(
      TYPES.map((ty) => [
        `${ty.name} steps to its styles, each with a thumbnail, its starting style among them`,
        async (t) => {
          await toGround(t);
          await clickGroup(t, ty.id);
          const styles = await t.run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => ({ tool: c.dataset.tool, thumb: !!c.querySelector('.bm-thumb') || c.classList.contains('locked') || c.dataset.tool === 'road' })));
          t.expect(styles.some((s) => s.tool === ty.first), `${ty.name} lists ${styles.map((s) => s.tool).join(', ')}: no ${ty.first}`);
          t.expect(styles.every((s) => s.thumb), `${ty.name}: a style without its thumbnail: ${styles.filter((s) => !s.thumb).map((s) => s.tool).join(', ') || 'none'}`);
          await t.shot(`2-styles-${ty.id}`);
        },
      ]),
    ),
    'Esc steps back out a level at a time and shuts the menu, and the pause menu stays shut': async (t) => {
      await toGround(t);
      await clickGroup(t, 'paving');
      let escs = 0;
      for (; escs < 4 && (await isOpen(t)); escs++) {
        await t.page.keyboard.press('Escape');
        await finishSlides(t);
      }
      t.expect(!(await isOpen(t)) && escs === 3, `the menu shut after ${escs} presses of Esc (styles, types, kinds), wanted 3`);
      t.expect(await t.run(() => !document.querySelector('#menu.open')), 'the pause menu opened');
    },
    'a style taken from the menu is in hand, with its detail shown first': async (t) => {
      await toGround(t);
      await clickGroup(t, 'paving');
      await t.page.hover('#buildMenu.open [data-tool="ground:garden-slabs"]');
      const detail = await t.page
        .waitForFunction(() => /Garden slabs|slabs/i.test(document.querySelector('#bmPieces .bm-detail')?.innerText ?? '') && document.querySelector('#bmPieces .bm-detail').innerText, null, { timeout: 5_000 })
        .then((h) => h.jsonValue())
        .catch(() => '');
      t.expect(!!detail, 'pointing at garden slabs shows no detail');
      await t.shot('3-garden-slabs-detail');
      await clickOn(t, '#buildMenu.open [data-tool="ground:garden-slabs"]');
      const took = await t.page
        .waitForFunction(() => window.solarbloom.hud.currentTool === 'ground:garden-slabs' && !document.querySelector('#buildMenu.open'), null, { timeout: 10_000 })
        .then(() => true)
        .catch(() => false);
      await afterMouseTake(t);
      t.expect(took, `garden slabs never came to hand (${await t.run(() => window.solarbloom.hud.currentTool)})`);
    },

    // ── laying ──
    'a press lays one square of garden slabs': async (t) => {
      const a = await holding(t, 'ground:garden-slabs', 'paving');
      await placeAt(t, a.x, a.z);
      const tile = await tileOf(t, a.x, a.z);
      t.expect(same(tile, { feature: 'paving', laid: 'paving', style: 'garden-slabs' }), `the square: ${JSON.stringify(tile)}`);
    },
    'a drag lays a run of six': async (t) => {
      const a = await holding(t, 'ground:garden-slabs', 'paving');
      await dragAcross(t, a, { x: a.x + 5, z: a.z });
      const row = await stylesAt(t, [0, 1, 2, 3, 4, 5].map((d) => [a.x + d, a.z]));
      t.expect(row.every((v) => v === 'garden-slabs'), `the run: ${row.join(', ')}`);
      await t.shot('4-run-laid');
    },
    'with Fill on, a drag lays a 3 by 2 patch of gravel, sand underfoot': async (t) => {
      const a = await holding(t, 'ground:park-gravel', 'sand');
      await t.page.keyboard.press('KeyF');
      await t.settle(300);
      t.expect(await t.run(() => window.solarbloom.fillOn), 'F did not turn Fill on');
      await dragAcross(t, { x: a.x, z: a.z + 1 }, { x: a.x + 2, z: a.z + 2 });
      const cells = [];
      for (let dz = 1; dz <= 2; dz++) for (let dx = 0; dx <= 2; dx++) cells.push([a.x + dx, a.z + dz]);
      const patch = await stylesAt(t, cells);
      t.expect(patch.every((v) => v === 'park-gravel'), `the patch: ${patch.join(', ')}`);
      const tile = await tileOf(t, a.x, a.z + 1);
      t.expect(same(tile, { feature: 'sand', laid: 'sand', style: 'park-gravel' }), `gravel underfoot: ${JSON.stringify(tile)}`);
    },
    'farm soil lays as tilled clay': async (t) => {
      const a = await holding(t, 'ground:farm-soil', 'soil');
      await dragAcross(t, { x: a.x + 3, z: a.z + 1 }, { x: a.x + 5, z: a.z + 1 });
      const tile = await tileOf(t, a.x + 4, a.z + 1);
      t.expect(same(tile, { feature: 'clay', laid: 'soil', style: 'farm-soil' }), `the soil: ${JSON.stringify(tile)}`);
    },
    'three types laid side by side, seen from the build view': async (t) => {
      await layThree(t);
      await t.shot('5-three-types');
    },
    'Remove lifts a square and the ground under it comes back': async (t) => {
      const a = await holding(t, 'ground:garden-slabs', 'paving');
      await placeAt(t, a.x + 5, a.z);
      if ((await tileOf(t, a.x + 5, a.z)).style !== 'garden-slabs') t.fail('the square to lift was never laid');
      await t.page.keyboard.press('KeyX');
      await t.settle(300);
      await placeAt(t, a.x + 5, a.z);
      await drawn(t);
      const tile = await tileOf(t, a.x + 5, a.z);
      t.expect(tile.laid === null && tile.style === null && tile.feature === t.state.block.under, `after Remove: ${JSON.stringify(tile)}, wanted ${t.state.block.under}`);
    },
    'putting the tools away brings back the follow camera over the new ground': async (t) => {
      await layThree(t);
      await stopBuilding(t, { home: false });
      await lookFromBelow(t);
      const v = await t.run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building }));
      t.expect(!v.build, `still in the build view (pitch ${v.pitch.toFixed(0)}°)`);
      await t.shot('6-follow-camera');
    },

    // ── saved and loaded (these load the page again: they go last) ──
    'a save lists the squares by style, and loading brings each back in its style': async (t) => {
      await layThree(t);
      const before = await t.run(() => JSON.stringify(window.solarbloom.sim.state.laid));
      t.expect(/garden-slabs/.test(before) && /park-gravel/.test(before) && /farm-soil/.test(before) && !/footpath/.test(before), `the save: ${before.slice(0, 160)}`);
      await reload(t);
      const after = await t.run(() => JSON.stringify(window.solarbloom.sim.state.laid));
      t.expect(after === before, `loaded: ${after.slice(0, 160)}`);
      const a = t.state.block;
      const tile = await tileOf(t, a.x + 1, a.z + 2);
      t.expect(same(tile, { feature: 'sand', laid: 'sand', style: 'park-gravel' }), `gravel after loading: ${JSON.stringify(tile)}`);
      await lookFromBelow(t);
      await t.shot('7-loaded');
    },
    "an old save's footpaths load as garden slabs, its roads stay roads, and its grass becomes the starting lawn": async (t) => {
      await stopBuilding(t, { home: false });
      const a = t.state.block;
      const old = await t.run((a) => {
        const g = window.solarbloom;
        for (const k of Object.keys(g.sim.state.laid ?? {})) for (const q of [...g.sim.state.laid[k]]) g.sim.paths.lift(...q.split(',').map(Number));
        const paved = g.sim.areas.tiles('park').find((tile) => tile.feature === 'paving' && !tile.blocked && !tile.occupantId && !tile.ramp && !g.sim.paths.layProblem('park-lawn', 'g', tile.x, tile.z));
        g.sim.state.laid = { footpath: [`${a.x},${a.z}`, `${a.x + 1},${a.z}`, `${a.x + 2},${a.z}`].sort(), road: [`${a.x},${a.z + 2}`] };
        if (paved) g.sim.state.laid.grass = [`${paved.x},${paved.z}`];
        g.saveNow();
        return paved ? { x: paved.x, z: paved.z } : null;
      }, a);
      if (!old) t.fail('no park paving that grass can go on, for the old save');
      await reload(t);
      const slab = await tileOf(t, a.x + 1, a.z);
      t.expect(same(slab, { feature: 'paving', laid: 'paving', style: 'garden-slabs' }), `an old footpath: ${JSON.stringify(slab)}`);
      const road = await tileOf(t, a.x, a.z + 2);
      t.expect(same(road, { feature: 'road', laid: 'road', style: null }), `an old road: ${JSON.stringify(road)}`);
      const lawn = await tileOf(t, old.x, old.z);
      t.expect(same(lawn, { feature: 'lawn', laid: 'grass', style: 'park-lawn' }), `old grass: ${JSON.stringify(lawn)}`);
      const saved = await t.run(() => window.solarbloom.sim.state.laid);
      t.expect(!('footpath' in saved) && !('grass' in saved) && saved['garden-slabs']?.length === 3, `the save is rewritten in the new form: ${JSON.stringify(saved)}`);
      t.expect(await t.run((a) => window.solarbloom.sim.paths.lift(a.x, a.z), a), 'an old footpath square would not lift');
      await lookFromBelow(t);
      await t.shot('8-old-save-loaded');
    },
  },
};

/**
 * Greens the park and finds the block of open ground 6 squares by 3 nearest its middle that garden slabs can go on
 * (lawn, bare earth, litter or sand: a new game is seeded afresh, and the park's own lawns are small pockets), the
 * ground around it greened too. Keeps it in `t.state.block` (with the ground under its far corner, `under`) and in
 * `t.state.home`, where the build helpers stand Bloombot.
 */
async function openBlock(t) {
  const block = await t.run(() => {
    const g = window.solarbloom;
    const green = (tile) => {
      if (!tile || tile.blocked || tile.feature === 'water') return;
      tile.ground = 'restored';
      tile.pollution = 0;
      tile.bloom = Math.max(1, tile.bloom);
      g.sim.grid.touch(tile);
    };
    for (const tile of g.sim.areas.tiles('park')) green(tile);
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
    // #925: laying costs (paving and gravel Stone, 1 for every 4 squares; farm soil is free)
    g.sim.inventory.add('stone', 30);
    const open = (x, z) => {
      const tile = g.sim.grid.get('g', x, z);
      return !!tile && !tile.occupantId && !g.cozy.plotUnder('g', x, z, 1) && !g.sim.paths.layProblem('garden-slabs', 'g', x, z);
    };
    let best;
    let bestD = Infinity;
    for (let z = -40; z < 50; z++)
      for (let x = -40; x < 50; x++) {
        const d = Math.abs(x - 5) + Math.abs(z - 5);
        if (d >= bestD) continue;
        let ok = true;
        for (let dz = 0; dz < 3 && ok; dz++) for (let dx = 0; dx < 6 && ok; dx++) ok = open(x + dx, z + dz);
        if (ok) {
          best = { x, z };
          bestD = d;
        }
      }
    if (!best) return null;
    for (let dz = -2; dz < 6; dz++) for (let dx = -2; dx < 8; dx++) green(g.sim.grid.get('g', best.x + dx, best.z + dz));
    best.under = g.sim.grid.get('g', best.x + 5, best.z).feature ?? 'lawn';
    g.chunks.markAll();
    return best;
  });
  if (!block) t.fail('no open block 6 squares by 3 to lay ground on');
  t.state.block = block;
  t.state.home = { x: block.x + 1, z: block.z + 1 }; // standHome stands Bloombot at home + (2, 1): inside the block
  await standHome(t);
  await drawn(t);
}

/** Menu shut, nothing in hand, nothing laid, Bloombot on the block. */
async function fresh(t) {
  await stopBuilding(t);
  await liftAllPaths(t);
}

/** From a fresh start, the build menu open on Ground's types. */
async function toGround(t) {
  await fresh(t);
  await openMenu(t);
  await toKinds(t);
  await clickKind(t, 'paths');
  const s = await shown(t);
  if (s !== 'bmGroups') t.fail(`Ground did not step to its types (showing ${s})`);
}

/** From a fresh start, `tool` taken from Ground's `type` with the mouse. Returns the block's corner. */
async function holding(t, tool, type) {
  await fresh(t);
  if (!(await takeWithMouse(t, 'paths', tool, type))) t.fail(`${tool} never came to hand from Ground › ${type}`);
  return t.state.block;
}

/** Garden slabs along the block's top row, a 3 by 2 patch of gravel below, and a run of farm soil beside it. */
async function layThree(t) {
  await fresh(t);
  const a = t.state.block;
  await t.run((a) => {
    const g = window.solarbloom;
    for (let dx = 0; dx < 6; dx++) g.sim.paths.lay('garden-slabs', 'g', a.x + dx, a.z);
    for (let dz = 1; dz <= 2; dz++) for (let dx = 0; dx <= 2; dx++) g.sim.paths.lay('park-gravel', 'g', a.x + dx, a.z + dz);
    for (let dx = 3; dx <= 5; dx++) g.sim.paths.lay('farm-soil', 'g', a.x + dx, a.z + 1);
    g.chunks.markAll();
  }, a);
  await drawn(t);
}

/** Bloombot just below the block, facing it, the follow camera settled on it. */
async function lookFromBelow(t) {
  await t.run((a) => {
    const g = window.solarbloom;
    g.bot.teleport('g', a.x + 3, a.z + 4);
    g.bot.pose.facing = Math.PI / 2;
    g.bot.following = true;
    g.chunks.markAll();
  }, t.state.block);
  await drawn(t);
  await t.settle(1500);
}

/** Saves, loads the slot again, and waits for the game (toasts hidden again). */
async function reload(t) {
  await t.run(async () => await window.solarbloom.saveNow());
  await t.page.goto(`${t.base}/?slot=1`, { waitUntil: 'domcontentloaded' });
  await waitForGame(t.page);
  await t.run(() => window.solarbloom.pause?.clear?.('blur'));
  await t.page.addStyleTag({ content: QUIET_CSS });
  await drawn(t);
}

const tileOf = (t, x, z) =>
  t.run(([x, z]) => {
    const tile = window.solarbloom.sim.grid.get('g', x, z);
    return { feature: tile.feature ?? 'lawn', laid: tile.laid ?? null, style: tile.laidStyle ?? null };
  }, [x, z]);
const stylesAt = (t, cells) => t.run((cells) => cells.map(([x, z]) => window.solarbloom.sim.paths.styleAt(x, z) ?? null), cells);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
