// #921: the world's own paving swaps from its worn dead look to its area's clean style as it is restored, square by
// square. For the Old Market and two other regions (Clock Plaza, Mast Row): dead paving keeps the worn look, a half
// restored place shows the swap spreading (the west half clean, the east still worn), and a fully restored place wears
// its own style everywhere. Each check reads the style the renderer gives every square (ChunkRenderer.styleFor) and
// takes a picture from the follow camera; the half and full checks put the place back to dead afterwards.

/** What each region turns to (data/restoredPaving). */
const REGIONS = { oldMarket: 'market-slabs', clockPlaza: 'granite-setts', mastRow: 'herringbone-brick' };
const NAME = { oldMarket: 'the Old Market', clockPlaza: 'Clock Plaza', mastRow: 'Mast Row' };

/** Opens a region (revealed, unsealed) and lists its open paving squares by its landmark, west to east. */
const open = (t, id) =>
  t.run((id) => {
    const g = window.solarbloom;
    const s = g.sim;
    s.areas.reveal(id);
    if (s.state.areas[id]) s.state.areas[id].sealed = false;
    const [lx, lz] = s.areas.info(id).landmark;
    const all = s.areas
      .tiles(id)
      .filter((q) => q.feature === 'paving' && !q.blocked && !q.occupantId && !q.ramp && !q.laid && s.areas.areaOf(q) === id);
    const near = all.filter((q) => Math.abs(q.x - lx) < 9 && Math.abs(q.z - lz) < 9);
    const cells = (near.length ? near : all).map((q) => [q.x, q.z]);
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    g.chunks.markAll();
    return { cells, all: all.map((q) => [q.x, q.z]), landmark: [lx, lz] };
  }, id);

/** The state of a region's squares, to put back after a check restored them. */
const snapshot = (t, id) =>
  t.run((id) => window.solarbloom.sim.areas.tiles(id).map((q) => [q.x, q.z, q.ground, q.pollution, q.bloom]), id);
const putBack = (t, snap) =>
  t.run((snap) => {
    const g = window.solarbloom;
    for (const [x, z, ground, pollution, bloom] of snap) {
      const q = g.sim.grid.get('g', x, z);
      if (!q) continue;
      Object.assign(q, { ground, pollution, bloom });
      g.sim.grid.touch(q);
    }
    g.chunks.markAll();
  }, snap);

/** Restores squares as a pulse does (RestorationSystem.complete), so the swap goes the game's own way. */
const restore = (t, cells) =>
  t.run((cells) => {
    const g = window.solarbloom;
    for (const [x, z] of cells) {
      const q = g.sim.grid.get('g', x, z);
      if (q && q.ground !== 'restored') g.sim.restoration.complete(q, 'pulse');
    }
    g.chunks.markAll();
  }, cells);

/** The style the renderer gives each square (read live, not from a build's memo), and its ground. */
const styles = (t, cells) =>
  t.run((cells) => {
    const g = window.solarbloom;
    return cells.map(([x, z]) => {
      const q = g.sim.grid.get('g', x, z);
      return { x, z, ground: q.ground, style: g.chunks.styleFor(q, false)?.id };
    });
  }, cells);

/** Stands Bloombot just south of a place's landmark, facing it, with the follow camera behind. */
async function standBy(t, [lx, lz]) {
  await t.run(([x, z]) => {
    const g = window.solarbloom;
    g.hud.setTool('inspect');
    g.bot.following = true;
    g.bot.teleport('g', x + 1, z + 7);
    g.bot.pose.x = x + 1.5;
    g.bot.pose.z = z + 7.5;
    g.bot.pose.facing = -Math.PI / 2;
    g.camera.turnTo(0, true);
  }, [lx, lz]);
  await t.page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await t.settle(2500);
}

/** Squares wearing a style other than `want`, as a short note. */
const off = (list, want) => {
  const bad = list.filter((s) => s.style !== want);
  return bad.length ? `${bad.length} of ${list.length} wear ${[...new Set(bad.map((s) => s.style ?? 'the worn look'))].join(' / ')}` : '';
};

const checks = {};
for (const [id, want] of Object.entries(REGIONS)) {
  checks[`${NAME[id]}: dead paving keeps its worn look`] = async (t) => {
    const { cells, landmark } = await open(t, id);
    if (!t.expect(cells.length > 0, `${id}: no open paving found`)) return;
    const now = await styles(t, cells);
    const clean = now.filter((s) => s.style);
    t.expect(!clean.length, `${id}: ${clean.length} dead squares wear a clean style (${[...new Set(clean.map((s) => s.style))].join(', ')})`);
    await standBy(t, landmark);
    await t.shot(`${id}-1-dead`);
  };

  checks[`${NAME[id]}: half restored, the swap spreads square by square`] = async (t) => {
    const { cells, landmark } = await open(t, id);
    if (!t.expect(cells.length > 0, `${id}: no open paving found`)) return;
    const snap = await snapshot(t, id);
    try {
      const mid = landmark[0] + 1;
      const west = cells.filter(([x]) => x <= mid);
      await restore(t, west);
      const now = await styles(t, cells);
      const restored = now.filter((s) => s.ground === 'restored');
      const dead = now.filter((s) => s.ground !== 'restored');
      t.expect(restored.length > 0 && dead.length > 0, `${id}: ${restored.length} restored and ${dead.length} dead squares; wanted some of each`);
      const r = off(restored, want);
      t.expect(!r, `${id}: restored squares should wear ${want}: ${r}`);
      const d = dead.filter((s) => s.style);
      t.expect(!d.length, `${id}: ${d.length} dead squares beside the restored ones wear a clean style`);
      await standBy(t, landmark);
      await t.shot(`${id}-2-half`);
    } finally {
      await putBack(t, snap);
    }
  };

  checks[`${NAME[id]}: fully restored, it wears ${want}`] = async (t) => {
    const { cells, all, landmark } = await open(t, id);
    if (!t.expect(cells.length > 0, `${id}: no open paving found`)) return;
    const snap = await snapshot(t, id);
    try {
      await restore(t, all);
      const r = off(await styles(t, all), want);
      t.expect(!r, `${id}: every restored square should wear ${want}: ${r}`);
      await standBy(t, landmark);
      await t.shot(`${id}-3-restored`);
    } finally {
      await putBack(t, snap);
    }
  };
}

export default {
  topic: 'restored-paving',
  about: 'Restoring a place turns its worn paving to the place’s own clean style, square by square: the Old Market to market slabs, Clock Plaza to granite blocks, Mast Row to herringbone brick. Dead paving keeps its worn look.',
  areas: ['ground', 'restoration', 'oldcity', 'look'],
  quiet: true,
  setup: async (t) => {
    await t.run(() => {
      const s = window.solarbloom.sim;
      s.weather.forceForTest('sunny', 1e9);
      (s.state.clock ??= { offset: 0 }).offset += (0.3 - s.clock.dayFraction()) * 2880; // noon
      s.lights.dark = s.power.sky().dark;
    });
  },
  checks,
};
