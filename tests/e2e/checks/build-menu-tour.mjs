// #915: a walk through the whole build menu as it steps a level at a time. Every kind steps to its pieces, or to its
// groups (Decorations) or types (Ground) and each of those to its pieces; then, kind by kind, the first piece that can
// be built now is taken from the menu with the mouse and put down on a block of open park ground; last, the follow
// camera looks at everything built. Shots of every level go to docs/review/e2e/build-menu-tour/.
//
// So that the tour has something to take in each kind, the setup climbs the fountain to its last step and fills the
// store with every material; pieces a Keeper, a gift or research opens stay locked, as in play.
//
// Each "comes to hand and goes down" check starts from `stopBuilding(t)` and puts its piece on the next free spot of
// the block, so it passes on its own; the last check looks at whatever the ones before it built.
import {
  stopBuilding,
  standHome,
  openMenu,
  toKinds,
  clickKind,
  clickGroup,
  clickOn,
  afterMouseTake,
  placeAt,
  drawn,
  shown,
} from '../lib/build.mjs';

/** The kinds, in the menu's order (src/ui/BuildCatalog BUILD_TABS). */
const KINDS = [
  { id: 'power', name: 'Power' },
  { id: 'water', name: 'Water' },
  { id: 'farm', name: 'Garden' },
  { id: 'paths', name: 'Ground' },
  { id: 'machines', name: 'Machines' },
  { id: 'storage', name: 'Storage' },
  { id: 'decorations', name: 'Decorations' },
];
/** The sizes of open block looked for, biggest first (width, depth in squares). */
const BLOCKS = [
  [12, 6],
  [9, 5],
  [8, 3],
];

export default {
  topic: 'build-menu-tour',
  about: 'Every kind and group of the build menu steps to its pieces, the first open piece of each kind is taken and put down, and the follow camera sees it all.',
  areas: ['ground', 'build-menu', 'build', 'ui'],
  quiet: true,
  setup: async (t) => {
    await openBlock(t);
    await stockUp(t);
  },
  checks: {
    'every kind steps to its pieces, or to its groups and each group to its pieces': async (t) => {
      await stopBuilding(t);
      await openMenu(t);
      await toKinds(t);
      const kinds = await t.run(() => [...document.querySelectorAll('#buildMenu [data-kind]')].map((k) => k.dataset.kind));
      t.expect(kinds.join(',') === KINDS.map((k) => k.id).join(','), `the kinds: ${kinds.join(', ')}`);
      let n = 0;
      for (const kind of kinds) {
        await toKinds(t);
        await clickKind(t, kind);
        const s = await shown(t);
        if (s === 'bmGroups') {
          const groups = await t.run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.dataset.group));
          t.expect(groups.length > 0, `${kind} steps to an empty list of groups`);
          await t.shot(`${String(++n).padStart(2, '0')}-${kind}`);
          for (const g of groups) {
            await clickGroup(t, g);
            const pieces = await pieceList(t);
            t.expect((await shown(t)) === 'bmPieces' && pieces.length > 0, `${kind} › ${g} shows ${pieces.length} pieces on ${await shown(t)}`);
            t.log(`${kind} › ${g}: ${pieces.map((p) => p.tool + (p.open ? '' : ' (not yet)')).join(', ')}`);
            await t.shot(`${String(++n).padStart(2, '0')}-${kind}-${g}`);
            await t.run(() => window.solarbloom.hud.buildMenu.back());
            await t.page.waitForFunction(() => window.solarbloom.hud.buildMenu.at === 'group', null, { timeout: 5_000 }).catch(() => {});
          }
        } else {
          const pieces = await pieceList(t);
          t.expect(s === 'bmPieces' && pieces.length > 0, `${kind} shows ${pieces.length} pieces on ${s}`);
          t.log(`${kind}: ${pieces.map((p) => p.tool + (p.open ? '' : ' (not yet)')).join(', ')}`);
          await t.shot(`${String(++n).padStart(2, '0')}-${kind}`);
        }
      }
      await stopBuilding(t);
    },
    ...Object.fromEntries(
      KINDS.map((k) => [
        `the first ${k.name} piece that can be built comes to hand from the menu and goes down`,
        async (t) => {
          await stopBuilding(t);
          const tool = await takeFirstOpen(t, k.id);
          if (!tool) {
            // a kind whose pieces are all still to be opened is shown as it is: nothing to take is not a fault
            t.log(`${k.name}: nothing can be built yet`);
            return;
          }
          await t.shot(`hand-${k.id}`);
          const at = await putDown(t);
          t.expect(!!at, `${tool} did not go down on any free spot of the block`);
          if (at) t.log(`${tool} at ${at.x},${at.z}`);
          await stopBuilding(t);
        },
      ]),
    ),
    'the follow camera sees what was built': async (t) => {
      await stopBuilding(t, { home: false });
      await t.run((b) => {
        const g = window.solarbloom;
        g.bot.teleport('g', b.x + Math.floor(b.w / 2), b.z + b.h + 1);
        g.bot.pose.facing = Math.PI / 2;
        g.bot.following = true;
        g.chunks.markAll();
      }, t.state.block);
      await drawn(t);
      await t.settle(2500);
      const v = await t.run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building }));
      t.expect(!v.build, `still in the build view (pitch ${v.pitch.toFixed(0)}°)`);
      await t.shot('follow-camera');
    },
  },
};

/**
 * Greens the park and finds the biggest block of open ground (of BLOCKS) nearest its middle that garden slabs can go
 * on (a new game is seeded afresh), greening around it too. Keeps it in `t.state.block` (with its size, w by h) and
 * `t.state.home` (where the build helpers stand Bloombot), and its squares in `t.state.free`: those 3 apart first (room
 * for a piece wider than one square), then the rest.
 */
async function openBlock(t) {
  const block = await t.run((sizes) => {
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
    for (const [w, h] of sizes) {
      let best;
      let bestD = Infinity;
      for (let z = -40; z < 50; z++)
        for (let x = -40; x < 50; x++) {
          const d = Math.abs(x - 5) + Math.abs(z - 5);
          if (d >= bestD) continue;
          let ok = true;
          for (let dz = 0; dz < h && ok; dz++) for (let dx = 0; dx < w && ok; dx++) ok = open(x + dx, z + dz);
          if (ok) {
            best = { x, z, w, h };
            bestD = d;
          }
        }
      if (!best) continue;
      for (let dz = -2; dz < h + 3; dz++) for (let dx = -2; dx < w + 2; dx++) green(g.sim.grid.get('g', best.x + dx, best.z + dz));
      g.chunks.markAll();
      return best;
    }
    return null;
  }, BLOCKS);
  if (!block) t.fail(`no open block of ${BLOCKS.map(([w, h]) => `${w} by ${h}`).join(', or ')} squares to build on`);
  t.log(`the block: ${block.w} by ${block.h} at ${block.x},${block.z}`);
  t.state.block = block;
  t.state.home = { x: block.x + Math.floor(block.w / 2) - 2, z: block.z + Math.floor(block.h / 2) - 1 }; // standHome adds (2, 1): the middle
  const spaced = [];
  const rest = [];
  for (let dz = 0; dz < block.h; dz++) for (let dx = 0; dx < block.w; dx++) (dx % 3 === 1 && dz % 3 === 1 ? spaced : rest).push({ x: block.x + dx, z: block.z + dz });
  t.state.free = [...spaced, ...rest];
  await standHome(t);
  await drawn(t);
}

/**
 * The fountain at its last step, and a backpack with plenty of every material and part (src/core/types MaterialId and
 * ComponentId). The backpack, not the store: building pays from the store only near a way into it
 * (src/gameplay/Inventory canPay). Logs what the backpack took.
 */
const stockUp = async (t) => {
  const held = await t.run(() => {
    const g = window.solarbloom;
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 5);
    const items = ['scrap', 'copper', 'wire', 'planks', 'glassPane', 'motor', 'gears', 'clay', 'timber', 'glass', 'stone', 'sand', 'pipe', 'batteryCell', 'sunCell', 'seeds', 'biomass', 'compost', 'steel', 'sunstone'];
    for (const m of items) g.sim.inventory.add(m, 60);
    return items.map((m) => `${m} ${g.sim.inventory.count(m)}`).join(', ');
  });
  t.log(`in the backpack: ${held}`);
};

/** The pieces on the pieces' level: each one's tool and whether it can be taken now (not locked, enough to build). */
const pieceList = (t) =>
  t.run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => ({ tool: c.dataset.tool, open: !c.classList.contains('locked') && !c.classList.contains('short') })));

/**
 * Opens the menu on `kind` and takes, with the mouse, the first piece that can be built now: from its pieces, or from
 * the first of its groups (or Ground's types) that has one. Returns the piece taken, or undefined if there is none.
 */
async function takeFirstOpen(t, kind) {
  await openMenu(t);
  await toKinds(t);
  await clickKind(t, kind);
  let tool;
  if ((await shown(t)) === 'bmGroups') {
    const groups = await t.run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.dataset.group));
    for (const g of groups) {
      await clickGroup(t, g);
      tool = (await pieceList(t)).find((p) => p.open)?.tool;
      if (tool) break;
      await t.run(() => window.solarbloom.hud.buildMenu.back());
      await t.page.waitForFunction(() => window.solarbloom.hud.buildMenu.at === 'group', null, { timeout: 5_000 }).catch(() => {});
    }
  } else tool = (await pieceList(t)).find((p) => p.open)?.tool;
  if (!tool) return undefined;
  await clickOn(t, `#buildMenu.open [data-tool="${tool}"]`);
  const took = await t.page
    .waitForFunction((tool) => window.solarbloom.hud.currentTool === tool && !document.querySelector('#buildMenu.open'), tool, { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  await afterMouseTake(t);
  t.expect(took, `${tool} was shown as ready to build but did not come to hand (${await t.run(() => window.solarbloom.hud.currentTool)})`);
  return took ? tool : undefined;
}

/**
 * Puts the piece in hand down with a click on the first free spot where it goes, trying at most 8 that are still bare
 * (nothing standing or laid there: a machine put down earlier covers more than its own spot). Logs where each try
 * aimed and any message it showed. Returns the spot, or undefined if it went down on none of them.
 */
async function putDown(t) {
  const bare = (spots) =>
    t.run((spots) => spots.filter((s) => {
      const tile = window.solarbloom.sim.grid.get('g', s.x, s.z);
      return tile && !tile.occupantId && !tile.laid;
    }), spots);
  t.state.free = await bare(t.state.free);
  const busy = () =>
    t.run((b) => {
      const g = window.solarbloom;
      let n = 0;
      for (let dz = 0; dz < b.h; dz++)
        for (let dx = 0; dx < b.w; dx++) {
          const tile = g.sim.grid.get('g', b.x + dx, b.z + dz);
          if (tile?.occupantId || tile?.laid) n++;
        }
      return n;
    }, t.state.block);
  for (const spot of t.state.free.slice(0, 8)) {
    // a press does nothing while Bloombot is still putting the last piece together (its assemble act), as for a player
    await t.page
      .waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 10_000, polling: 50 })
      .catch(() => {});
    const before = await busy();
    await t.run(() => {
      const f = document.querySelector('#fail');
      if (f) f.textContent = '';
    });
    await placeAt(t, spot.x, spot.z);
    await drawn(t);
    if ((await busy()) > before) {
      t.state.free = t.state.free.filter((s) => s !== spot);
      return spot;
    }
    const why = await t.run((s) => {
      const g = window.solarbloom;
      const tool = g.hud.currentTool;
      const style = tool.startsWith('ground:') ? tool.slice('ground:'.length) : undefined;
      return {
        aim: g.buildAim().p?.tile,
        fail: document.querySelector('#fail')?.textContent ?? '',
        tool,
        building: g.building(),
        act: g.bot.visuals.busy ?? 'none',
        bot: `${g.bot.pose.x.toFixed(1)},${g.bot.pose.z.toFixed(1)}`,
        reach: g.inReach('g', s.x, s.z, 1),
        lay: style ? (g.sim.paths.layProblem(style, 'g', s.x, s.z) ?? 'ok') : undefined,
      };
    }, spot);
    t.log(`not at ${spot.x},${spot.z}: aimed at ${why.aim ? `${why.aim.x},${why.aim.z}` : 'nothing'}, ${why.tool} in hand, building ${why.building}, acting: ${why.act}, Bloombot at ${why.bot}, in reach ${why.reach}${why.lay ? `, lay: ${why.lay}` : ''}${why.fail ? `, "${why.fail}"` : ''}`);
  }
  return undefined;
}
