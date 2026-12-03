// #920: edging along the edges of squares, in brick, timber or stone, one or two high, laid in the build view with the
// real mouse. A press lays the edge nearest the pointer, a drag lays a run or an L, and Fill drags out a whole closed
// bed. The one-high tool over low edging does nothing; the two-high tool raises it. Remove picks up the top row.
// The material is paid and given back. Bloombot steps over one high, is stopped by two, and can't ring itself in.
// Farm soil inside a closed ring is a raised bed. It saves and loads. Shots go to docs/review/e2e/edging/.
import { frames, drawn, stopBuilding, lookingDown } from '../lib/build.mjs';
import { gameUrl, waitForGame } from '../lib/start-game.mjs';

/**
 * Greens the park and finds a block of park lawn 11 squares across that nothing is built on (no machine, ramp, water,
 * laid path or garden plot): of those, the one with the most open lawn already, then cleared of loose props and rocks.
 * Keeps its corner in `t.state.plot`.
 */
async function findPlot(t) {
  const plot = await t.run(() => {
    const g = window.solarbloom;
    for (const tile of g.sim.areas.tiles('park')) {
      if (tile.blocked || tile.feature === 'water') continue;
      tile.ground = 'restored';
      tile.pollution = 0;
      g.sim.grid.touch(tile);
    }
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
    const park = new Set(g.sim.areas.tiles('park').map((q) => `${q.x},${q.z}`));
    const usable = (x, z) => {
      const q = g.sim.grid.get('g', x, z);
      return park.has(`${x},${z}`) && !!q && !q.occupantId && !q.ramp && q.feature !== 'water' && !g.sim.paths.styleAt(x, z) && !g.cozy.plotUnder('g', x, z, 1);
    };
    let best;
    let score = -1;
    for (const q of g.sim.areas.tiles('park')) {
      let n = 0;
      let ok = true;
      for (let dx = -1; dx <= 9 && ok; dx++)
        for (let dz = -1; dz <= 9 && ok; dz++) {
          ok = usable(q.x + dx, q.z + dz);
          if (ok && !g.sim.grid.get('g', q.x + dx, q.z + dz).blocked && g.bot.walker.walkable('g', q.x + dx, q.z + dz)) n++;
        }
      if (ok && n > score) [score, best] = [n, { x: q.x, z: q.z }];
    }
    if (!best) return null;
    for (let dx = -1; dx <= 9; dx++)
      for (let dz = -1; dz <= 9; dz++) {
        const q = g.sim.grid.get('g', best.x + dx, best.z + dz);
        q.blocked = false;
        q.prop = undefined;
        if (q.feature !== 'lawn') q.feature = 'lawn';
        g.sim.grid.touch(q);
      }
    for (let dx = -1; dx <= 9; dx++) for (let dz = -1; dz <= 9; dz++) if (!g.bot.walker.walkable('g', best.x + dx, best.z + dz)) return { ...best, notWalkable: [best.x + dx, best.z + dz] };
    g.chunks.markAll();
    return best;
  });
  if (!plot) t.fail('no open block of park lawn for edging');
  if (plot.notWalkable) t.fail(`the cleared park block still has a square Bloombot can't walk on: ${JSON.stringify(plot)}`);
  t.state.plot = plot;
  await drawn(t);
  return plot;
}

/**
 * Every check starts here: nothing in hand, no edging laid anywhere, 20 Clay, Timber and Stone in the pack, Bloombot
 * standing below the plot facing it. With a tool, takes it and waits for the build view to settle.
 */
async function fresh(t, tool) {
  await stopBuilding(t, { home: false });
  const P = t.state.plot;
  await t.run((P) => {
    const g = window.solarbloom;
    g.sim.edging.liftMany(g.sim.edging.all().map(([e]) => e));
    g.sim.edging.liftMany(g.sim.edging.all().map(([e]) => e)); // a second row comes off on the second pass
    for (const id of ['clay', 'timber', 'stone']) {
      const n = g.sim.inventory.count(id);
      if (n > 20) g.sim.inventory.take(id, n - 20);
      else if (n < 20) g.sim.inventory.add(id, 20 - n);
    }
    g.bot.cancelWalk?.();
    g.bot.teleport('g', P.x + 4.5, P.z + 8.5);
    g.bot.pose.facing = Math.PI;
    g.bot.following = true;
  }, P);
  if (tool) {
    await t.run((tool) => {
      window.solarbloom.zoomStep = 1;
      window.solarbloom.selectTool(tool);
    }, tool);
    await lookingDown(t);
    await stillAt(t, P.x + 4.5, P.z + 4.5);
  }
  return P;
}

/** Where a point of the ground (in squares, not only square middles) is on screen. */
const screenAt = (t, x, z) =>
  t.run(
    ([x, z]) => {
      const g = window.solarbloom;
      const c = g.tileVec(g.sim.grid.get('g', Math.floor(x), Math.floor(z)), 0.08);
      c.x += x - Math.floor(x) - 0.5;
      c.z += z - Math.floor(z) - 0.5;
      const v = g.camera.toScreen(c);
      return { x: v.x, y: v.y };
    },
    [x, z],
  );

/** Waits until a point stops moving on screen (the camera gliding into the build view). */
async function stillAt(t, x, z) {
  let s = await screenAt(t, x, z);
  for (let i = 0; i < 60; i++) {
    await frames(t, 3);
    const n = await screenAt(t, x, z);
    const still = Math.hypot(n.x - s.x, n.y - s.y) < 0.3;
    s = n;
    if (still) break;
  }
}

/** Moves the mouse onto a point of the ground and lets the aim follow it. */
async function mouseTo(t, x, z) {
  const s = await screenAt(t, x, z);
  await t.page.mouse.move(s.x, s.y, { steps: 4 });
  await hold(t);
  await frames(t, 3);
}

/** Keeps the aim on the mouse (it hands over to the stick after a while without moving). */
const hold = (t) =>
  t.run(() => {
    window.solarbloom.pointerAt = performance.now() + 600_000;
  });

/** One press of the Place button at a point of the ground. */
async function pressAt(t, x, z) {
  await mouseTo(t, x, z);
  await t.page.mouse.down();
  await frames(t, 2);
  await t.page.mouse.up();
  await frames(t, 3);
}

/** A drag with the Place button from one grid corner to another (`before` runs while still held). */
async function drag(t, a, b, before) {
  await mouseTo(t, a[0], a[1]);
  await t.page.mouse.down();
  await frames(t, 2);
  const s = await screenAt(t, b[0], b[1]);
  await t.page.mouse.move(s.x, s.y, { steps: 8 });
  await hold(t);
  await frames(t, 4);
  await before?.();
  await t.page.mouse.up();
  await frames(t, 3);
}

const fill = (t, on) =>
  t.run((on) => {
    const g = window.solarbloom;
    if (g.fillOn !== on) g.toggleFill();
  }, on);

/** What is laid, what is in the pack and what is shown. */
const state = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const e = g.sim.state.edging ?? {};
    return {
      edges: g.sim.edging.count(),
      clay: g.sim.inventory.count('clay'),
      timber: g.sim.inventory.count('timber'),
      stone: g.sim.inventory.count('stone'),
      lists: Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v.length])),
      shown: g.edgingVis.previewShown,
    };
  });

/** Lays edging straight through the sim (for checks about something else than laying it). */
const layRing = (t, mat, h, a, b) =>
  t.run(
    ([mat, h, a, b]) => {
      const g = window.solarbloom;
      const edges = [];
      const walk = (from, to) => {
        const sx = Math.sign(to.x - from.x);
        const sz = Math.sign(to.z - from.z);
        for (let x = from.x; x !== to.x; x += sx) edges.push({ dir: 'h', x: sx > 0 ? x : x - 1, z: from.z });
        for (let z = from.z; z !== to.z; z += sz) edges.push({ dir: 'v', x: from.x, z: sz > 0 ? z : z - 1 });
      };
      if (a.x !== b.x && a.z !== b.z) {
        walk(a, { x: b.x, z: a.z });
        walk({ x: b.x, z: a.z }, b);
        walk(b, { x: a.x, z: b.z });
        walk({ x: a.x, z: b.z }, a);
      } else walk(a, b);
      return g.sim.edging.layMany(mat, h, 'g', edges).done.length;
    },
    [mat, h, a, b],
  );

/** Walks Bloombot from a point along x for a while, through the Walker (as the stick does). */
const walk = (t, from, dx, secs) =>
  t.run(
    ([from, dx, secs]) => {
      const g = window.solarbloom;
      g.bot.teleport('g', from[0], from[1]);
      const p = g.bot.pose;
      for (let i = 0; i < secs * 30; i++) g.bot.walker.move(p, dx / 30, 0);
      return { x: p.x };
    },
    [from, dx, secs],
  );

export default {
  topic: 'edging',
  about: 'Edging along the edges of squares: brick, timber or stone, one or two high, laid, raised and picked up with the mouse, paid in its own material; Bloombot steps over one high and is stopped by two; soil in a closed ring is a raised bed; it saves and loads.',
  areas: ['ground', 'build', 'save'],
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail { display: none !important; }' });
    await findPlot(t);
  },
  checks: {
    // ── laying with the mouse ──
    'aiming shows the one edge it would go on': async (t) => {
      const P = await fresh(t, 'edging:brick:1');
      await mouseTo(t, P.x + 1.5, P.z + 1.1);
      const s = await state(t);
      t.expect(s.shown === 1, `${s.shown} edges shown while aiming, wanted 1`);
      await t.shot('1-aim-one-edge');
    },
    'a press lays one edge of brick, for a Clay': async (t) => {
      const P = await fresh(t, 'edging:brick:1');
      await pressAt(t, P.x + 1.5, P.z + 1.1);
      const s = await state(t);
      t.expect(s.edges === 1 && s.clay === 19, `${s.edges} edges laid, ${s.clay} Clay left (wanted 1 and 19)`);
    },
    'a Fill drag lays a closed bed of 12 edges for 3 Clay': async (t) => {
      const P = await fresh(t, 'edging:brick:1');
      await fill(t, true);
      await drag(t, [P.x + 1, P.z + 1], [P.x + 4, P.z + 4], () => t.shot('2-drag-closed-bed'));
      const s = await state(t);
      t.expect(s.edges === 12 && s.clay === 17, `${s.edges} edges laid, ${s.clay} Clay left (wanted 12 and 17)`);
    },
    'the one-high tool over low edging lays nothing': async (t) => {
      const P = await fresh(t, 'edging:brick:1');
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 1 });
      const before = await state(t);
      await drag(t, [P.x + 1, P.z + 1], [P.x + 4, P.z + 1]);
      const s = await state(t);
      t.expect(!s.lists.brick2 && s.clay === before.clay, `after the drag: ${JSON.stringify(s.lists)}, ${s.clay} Clay (was ${before.clay})`);
    },
    'the two-high tool raises low edging': async (t) => {
      const P = await fresh(t, 'edging:brick:2');
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 1 });
      await drag(t, [P.x + 1, P.z + 1], [P.x + 4, P.z + 1]);
      const s = await state(t);
      // 3 edges one high (3 of 4, 1 Clay), raised: 6 of 8, 2 Clay
      t.expect(s.lists.brick2 === 3 && !s.lists.brick1 && s.clay === 18, `after the drag: ${JSON.stringify(s.lists)}, ${s.clay} Clay (wanted 3 two high, 18 Clay)`);
    },
    'a drag off the line lays an L of timber two planks high': async (t) => {
      const P = await fresh(t, 'edging:timber:2');
      await drag(t, [P.x + 6, P.z + 1], [P.x + 8, P.z + 4], () => t.shot('3-drag-timber-L'));
      const s = await state(t);
      // 5 edges two high: 10 of 12, 3 Timber
      t.expect(s.lists.timber2 === 5 && s.timber === 17, `${JSON.stringify(s.lists)}, ${s.timber} Timber left (wanted 5 two high, 17 Timber)`);
    },
    'stone edging is paid in Stone': async (t) => {
      const P = await fresh(t, 'edging:stone:1');
      await drag(t, [P.x + 1, P.z + 6], [P.x + 5, P.z + 6]);
      const s = await state(t);
      t.expect(s.lists.stone1 === 4 && s.stone === 19, `${JSON.stringify(s.lists)}, ${s.stone} Stone left (wanted 4 one high, 19 Stone)`);
    },
    'every material and height drawn in the build view': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 4 });
      await layRing(t, 'brick', 2, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 1 });
      await layRing(t, 'timber', 2, { x: P.x + 6, z: P.z + 1 }, { x: P.x + 8, z: P.z + 1 });
      await layRing(t, 'timber', 2, { x: P.x + 8, z: P.z + 1 }, { x: P.x + 8, z: P.z + 4 });
      await layRing(t, 'stone', 1, { x: P.x + 1, z: P.z + 6 }, { x: P.x + 5, z: P.z + 6 });
      await layRing(t, 'stone', 2, { x: P.x + 1, z: P.z + 7 }, { x: P.x + 3, z: P.z + 7 });
      await t.run(() => window.solarbloom.selectTool('edging:brick:1'));
      await lookingDown(t);
      await stillAt(t, P.x + 4.5, P.z + 4.5);
      await mouseTo(t, P.x + 9.5, P.z + 9.5);
      const n = await t.run(() => window.solarbloom.sim.edging.count());
      t.expect(n === 12 + 3 + 5 + 4 + 2, `${n} edges laid, wanted 26`);
      await t.shot('4-build-view-all');
    },

    // ── picking up ──
    'Remove on an edge takes its top row off': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 2, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 1 });
      await t.run(() => window.solarbloom.selectTool('remove'));
      await lookingDown(t);
      await stillAt(t, P.x + 4.5, P.z + 4.5);
      await mouseTo(t, P.x + 1.5, P.z + 1.05);
      await t.shot('5-remove-aim');
      await pressAt(t, P.x + 1.5, P.z + 1.05);
      const s = await state(t);
      t.expect(s.lists.brick2 === 2 && s.lists.brick1 === 1, `after Remove: ${JSON.stringify(s.lists)}`);
    },
    'a Remove drag picks up a run and gives its Stone back': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'stone', 1, { x: P.x + 1, z: P.z + 6 }, { x: P.x + 5, z: P.z + 6 });
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 3, z: P.z + 1 });
      await t.run(() => window.solarbloom.selectTool('remove'));
      await lookingDown(t);
      await stillAt(t, P.x + 4.5, P.z + 4.5);
      await drag(t, [P.x + 1, P.z + 6], [P.x + 5, P.z + 6]);
      const s = await state(t);
      t.expect(!s.lists.stone1 && s.stone === 20 && s.edges === 2, `after the drag: ${JSON.stringify(s.lists)}, ${s.stone} Stone, ${s.edges} edges left (wanted no stone, 20 Stone, the 2 brick)`);
    },

    // ── Bloombot ──
    'Bloombot walks over edging one brick high': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 4 });
      const r = await walk(t, [P.x + 0.5, P.z + 2.5], 1, 1.2);
      t.expect(r.x > P.x + 1.6, `Bloombot got to x ${r.x.toFixed(2)}, wanted past ${P.x + 1.6}`);
    },
    'Bloombot is stopped by edging two planks high': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'timber', 2, { x: P.x + 8, z: P.z + 1 }, { x: P.x + 8, z: P.z + 4 });
      const r = await walk(t, [P.x + 7.5, P.z + 2.5], 1, 1.2);
      t.expect(r.x < P.x + 8 - 0.2, `Bloombot got to x ${r.x.toFixed(2)}, wanted short of ${P.x + 7.8}`);
    },
    'Bloombot can’t ring itself in two high': async (t) => {
      const P = await fresh(t, 'edging:brick:2');
      await t.run((P) => window.solarbloom.bot.teleport('g', P.x + 2.5, P.z + 2.5), P);
      await fill(t, true);
      await drag(t, [P.x + 1, P.z + 1], [P.x + 4, P.z + 4]);
      const s = await state(t);
      t.expect(s.edges === 0 && s.clay === 20, `${s.edges} edges laid round Bloombot, ${s.clay} Clay (wanted none laid)`);
    },

    // ── the follow camera and raised beds ──
    'the edging reads from the follow camera': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 4 });
      await layRing(t, 'timber', 2, { x: P.x + 6, z: P.z + 1 }, { x: P.x + 8, z: P.z + 4 });
      await layRing(t, 'stone', 1, { x: P.x + 1, z: P.z + 6 }, { x: P.x + 5, z: P.z + 6 });
      await t.run((P) => {
        const g = window.solarbloom;
        g.bot.teleport('g', P.x + 4.5, P.z + 8.6);
        g.bot.pose.facing = Math.PI;
      }, P);
      await t.page.waitForFunction(() => !window.solarbloom.camera.building, null, { timeout: 10_000 }).catch(() => {});
      await t.settle(2000);
      await drawn(t);
      const n = await t.run(() => window.solarbloom.sim.edging.count());
      t.expect(n > 0, `${n} edges laid`);
      await t.shot('6-follow-camera');
    },
    'farm soil in a closed ring is a raised bed; lawn beside it is not': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 2, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 4 });
      const r = await t.run((P) => {
        const g = window.solarbloom;
        const id = 'farm-soil';
        let laid = 0;
        for (let x = P.x + 1; x < P.x + 4; x++)
          for (let z = P.z + 1; z < P.z + 3; z++) {
            g.sim.inventory.add('compost', 1);
            if (g.sim.paths.lay(id, 'g', x, z)) laid++;
          }
        return { id, laid, soil: g.sim.edging.bedHeight(P.x + 2, P.z + 1), lawn: g.sim.edging.bedHeight(P.x + 2, P.z + 3), outside: g.sim.edging.bedHeight(P.x + 6, P.z + 6) };
      }, P);
      t.expect(r.laid === 6, `${r.laid} squares of farm soil laid (style ${r.id})`);
      t.expect(r.soil > 0.1 && r.lawn === 0 && r.outside === 0, `bed heights: soil ${r.soil}, lawn inside ${r.lawn}, outside ${r.outside}`);
      await t.run((P) => {
        const g = window.solarbloom;
        g.bot.teleport('g', P.x + 0.4, P.z + 2.5);
        g.bot.pose.facing = Math.PI / 2;
      }, P);
      await t.settle(2000);
      await drawn(t);
      await t.shot('7-follow-camera-bed');
      await t.run((P) => {
        const g = window.solarbloom;
        for (let x = P.x + 1; x < P.x + 4; x++) for (let z = P.z + 1; z < P.z + 3; z++) g.sim.paths.lift(x, z);
      }, P);
    },

    // ── saving ──
    'a saved game loads with its edging as it was': async (t) => {
      const P = await fresh(t);
      await layRing(t, 'brick', 1, { x: P.x + 1, z: P.z + 1 }, { x: P.x + 4, z: P.z + 4 });
      await layRing(t, 'timber', 2, { x: P.x + 6, z: P.z + 1 }, { x: P.x + 8, z: P.z + 4 });
      await layRing(t, 'stone', 2, { x: P.x + 1, z: P.z + 7 }, { x: P.x + 3, z: P.z + 7 });
      const saved = await t.run(async () => {
        const g = window.solarbloom;
        await g.saveNow();
        return JSON.stringify(g.sim.state.edging);
      });
      await t.page.goto(gameUrl(t.base, { fresh: false }), { waitUntil: 'domcontentloaded' });
      await waitForGame(t.page);
      await t.page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });
      const back = await t.run(() => JSON.stringify(window.solarbloom.sim.state.edging));
      t.expect(back === saved, `loaded: ${back}\nsaved: ${saved}`);
      await t.run((P) => {
        const g = window.solarbloom;
        g.bot.teleport('g', P.x + 4.5, P.z + 8.6);
        g.bot.pose.facing = Math.PI;
      }, P);
      await t.settle(2000);
      await drawn(t);
      await t.shot('8-after-load');
      await findPlot(t); // the reloaded game, made ready for any check after this one
    },
  },
};
