// #916: laid paving draws as one surface cut to the shape laid. On open ground (its left half green, its right half
// dead, so a path across both shows it looks the same on either) each check lays one of the done-when shapes, checks
// the game drew a paving surface over every square of it, and photographs it from the follow camera behind Bloombot
// and from the build view above. Then the run of 10 at night, each paving style at noon and in low sun (the relief),
// and the see-through preview of ground in hand. Each check lifts what it laid.
import { drawn, liftAllPaths, pointAt } from '../lib/build.mjs';

/** The ten paving styles of #916 (garden-slabs is the start style, the rest unlock as regions are restored). */
const STYLES = ['garden-slabs', 'crazy-paving', 'herringbone-brick', 'basketweave-brick', 'cobbles', 'granite-setts', 'terracotta-tiles', 'slate', 'stepping-stones', 'timber-decking'];
/** The time of day as a fraction: noon, low late-afternoon sun (shows the relief), night. */
const TIME = { noon: 0.3, low: 0.6, night: 0.83 };

/** Sets the time of day (clear sky). */
const at = (t, f) =>
  t.run((f) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
  }, f);

const runOf = (x0, z0, n, dx = 1, dz = 0) => Array.from({ length: n }, (_, i) => [x0 + i * dx, z0 + i * dz]);

/** Lays squares in a style with the game's own laying (no reach limit); returns how many went down. */
const lay = (t, cells, style = 'garden-slabs') =>
  t.run(
    ([cells, style]) => {
      const g = window.solarbloom;
      let n = 0;
      for (const [x, z] of cells) if (g.sim.paths.lay(style, 'g', x, z)) n++;
      g.chunks.markAll();
      return n;
    },
    [cells, style],
  );

/** The squares of `cells` that no paving surface mesh covers (a drawn surface covers them all). */
const uncovered = (t, cells) =>
  t.run((cells) => {
    const boxes = [];
    const walk = (e) => {
      if (e.name?.startsWith('ground-paving-') && e.enabled && e.render) for (const mi of e.render.meshInstances) boxes.push(mi.aabb);
      for (const c of e.children ?? []) walk(c);
    };
    walk(window.solarbloom.app.root);
    const inside = (b, x, z) => Math.abs(x - b.center.x) <= b.halfExtents.x + 1e-3 && Math.abs(z - b.center.z) <= b.halfExtents.z + 1e-3;
    return cells.filter(([x, z]) => !boxes.some((b) => inside(b, x + 0.5, z + 0.5)));
  }, cells);

/** Stands Bloombot just south of a square, facing it, the follow camera behind. */
const standAt = (t, [x, z]) =>
  t.run(
    ([x, z]) => {
      const g = window.solarbloom;
      g.hud.setTool('inspect');
      g.bot.following = true;
      g.bot.teleport('g', x, z + 3);
      g.bot.pose.x = x + 0.5;
      g.bot.pose.z = z + 3.5;
      g.bot.pose.facing = -Math.PI / 2;
      g.camera.turnTo(0, true);
    },
    [x, z],
  );

/** Shots of a spot from the follow camera and (unless `above` is false) the build view. */
async function look(t, name, focus, { above = true } = {}) {
  await standAt(t, focus);
  await drawn(t);
  await t.settle(1500);
  await t.shot(`${name}-follow`);
  if (!above) return;
  await t.run(() => window.solarbloom.hud.setTool('ground:garden-slabs'));
  await t.page.mouse.move(40, 40);
  await t.settle(1500);
  await t.shot(`${name}-above`);
  await t.run(() => window.solarbloom.hud.setTool('inspect'));
}

/** Lays a shape on clear ground, checks every square of it is drawn as surface, photographs it, lifts it. */
async function shape(t, name, cells, focus, { style = 'garden-slabs', above = true, keep = false } = {}) {
  await liftAllPaths(t);
  const n = await lay(t, cells, style);
  t.expect(n === cells.length, `${name}: ${n} of ${cells.length} squares laid`);
  await drawn(t);
  const bare = await uncovered(t, cells);
  t.expect(bare.length === 0, `${name}: squares with no paving surface drawn: ${JSON.stringify(bare)}`);
  await look(t, name, focus, { above });
  if (!keep) await liftAllPaths(t);
}

export default {
  topic: 'paving',
  about: 'Laid paving draws as one surface cut to the shape laid (runs, corners, bends, junctions, diagonals, gaps, up to a machine), the same on dead and green ground, in every style, with a joined-up preview in hand.',
  areas: ['ground', 'build', 'look'],
  query: 'gfx=high',
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail, #obj, #minimap, #dock, #res, #prompt { display: none !important; }' });
    await at(t, TIME.noon);
    // the biggest block of free, natural ground at one height near Bloombot; its left half made green
    const area = await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      const W = 34;
      const D = 26;
      const free = (x, z, lv) => {
        const q = s.grid.get('g', x, z);
        return !!q && !q.blocked && !q.occupantId && !q.ramp && !q.prop && ['lawn', 'clay', 'litter', 'sand', undefined].includes(q.feature) && q.level === lv && s.areas.fog(s.areas.map.areaOfCell(x, z)) !== 'hidden';
      };
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      let best;
      for (let z0 = bz - 60; z0 < bz + 60; z0 += 2)
        for (let x0 = bx - 60; x0 < bx + 60; x0 += 2) {
          const q0 = s.grid.get('g', x0 + 5, z0 + 5);
          if (!q0) continue;
          let n = 0;
          for (let z = z0; z < z0 + D; z += 2) for (let x = x0; x < x0 + W; x += 2) if (free(x, z, q0.level)) n++;
          if (!best || n > best.n) best = { x: x0, z: z0, n, lv: q0.level };
        }
      for (let z = best.z; z < best.z + D; z++)
        for (let x = best.x; x < best.x + W / 2; x++) {
          const q = s.grid.get('g', x, z);
          if (!q || !free(x, z, best.lv)) continue;
          q.ground = 'restored';
          q.pollution = 0;
          q.bloom = Math.max(1, q.bloom ?? 1);
          s.grid.touch(q);
        }
      // every style open and paid for (#925: 1 Stone, Clay or Timber for every 4 squares)
      s.state.salvage.tier = Math.max(s.state.salvage.tier, 1);
      for (const m of ['stone', 'clay', 'timber']) s.inventory.add(m, 400);
      // the styles that open as regions are restored: open here without restoring ten regions
      s.paths.isOpen = () => true;
      g.chunks.markAll();
      return { ...best, W, D, mid: best.x + W / 2 };
    });
    if (!area || area.n < 100) t.fail(`no open ground to lay on near Bloombot (${area?.n ?? 0} free spots)`);
    t.state.area = area;
    await drawn(t);
  },
  checks: {
    'a single square draws as a surface': (t) => {
      const { x, z } = t.state.area;
      return shape(t, 'single', [[x + 3, z + 2]], [x + 3, z + 2]);
    },
    'a run of 10 across green and dead ground is one surface': (t) => {
      const { z, mid } = t.state.area;
      return shape(t, 'run-10', runOf(mid - 5, z + 2, 10), [mid, z + 2]);
    },
    'a 90° corner': (t) => {
      const { x, z } = t.state.area;
      return shape(t, 'corner-90', [...runOf(x + 3, z + 6, 5), ...runOf(x + 7, z + 7, 4, 0, 1)], [x + 6, z + 8]);
    },
    'an S-bend': (t) => {
      const { z, mid } = t.state.area;
      return shape(t, 's-bend', [...runOf(mid + 2, z + 6, 4), ...runOf(mid + 5, z + 7, 3, 0, 1), ...runOf(mid + 6, z + 9, 4)], [mid + 6, z + 8]);
    },
    'a T-junction': (t) => {
      const { x, z } = t.state.area;
      return shape(t, 't-junction', [...runOf(x + 2, z + 13, 7), ...runOf(x + 5, z + 14, 4, 0, 1)], [x + 5, z + 15]);
    },
    'a crossing': (t) => {
      const { z, mid } = t.state.area;
      // the two runs share their middle square
      const cells = [...runOf(mid + 2, z + 15, 7), ...runOf(mid + 5, z + 12, 7, 0, 1).filter(([, cz]) => cz !== z + 15)];
      return shape(t, 'crossing', cells, [mid + 5, z + 15]);
    },
    'a diagonal staircase joins at its corners': (t) => {
      const { x, z } = t.state.area;
      const cells = Array.from({ length: 6 }, (_, i) => [
        [x + 10 + i, z + 19 + i],
        [x + 11 + i, z + 19 + i],
      ]).flat();
      // squares of neighbouring steps overlap: lay each once
      const once = [...new Map(cells.map((c) => [c.join(','), c])).values()];
      return shape(t, 'diagonal', once, [x + 13, z + 21]);
    },
    'lifting the middle of a run leaves a clean gap': async (t) => {
      const { z, mid } = t.state.area;
      const cells = runOf(mid + 3, z + 21, 9);
      await shape(t, 'gap-before', cells, [mid + 7, z + 21], { above: false, keep: true });
      const gap = [mid + 7, z + 21];
      await t.run(([x, z]) => {
        window.solarbloom.sim.paths.lift(x, z);
        window.solarbloom.chunks.markAll();
      }, gap);
      await drawn(t);
      const still = await uncovered(t, cells.filter(([cx]) => cx !== gap[0]));
      t.expect(still.length === 0, `the run's other squares lost their surface: ${JSON.stringify(still)}`);
      const laidThere = await t.run(([x, z]) => !!window.solarbloom.sim.grid.get('g', x, z)?.laid, gap);
      t.expect(!laidThere, 'the lifted square is still laid');
      await look(t, 'gap', [mid + 7, z + 21]);
      await liftAllPaths(t);
    },
    'a path runs up to a machine': async (t) => {
      const { x, z } = t.state.area;
      await liftAllPaths(t);
      // a solar panel at the end of the run, placed with the cost and checks waived
      const placed = await t.run(([x, z]) => {
        const s = window.solarbloom.sim;
        const check = s.build.check.bind(s.build);
        const pay = s.inventory.pay.bind(s.inventory);
        s.build.check = () => ({ ok: true, cost: {}, spotOk: true });
        s.inventory.pay = () => true;
        const m = s.build.place('solar', 'g', x, z);
        s.build.check = check;
        s.inventory.pay = pay;
        window.solarbloom.chunks.markAll();
        return m?.id;
      }, [x + 14, z + 10]);
      t.expect(placed, 'the solar panel was not placed');
      await shape(t, 'machine', runOf(x + 9, z + 10, 5), [x + 12, z + 10]);
      if (placed) await t.run((id) => window.solarbloom.sim.build.remove(id), placed);
    },
    'at night the run looks the same on dead and green ground': async (t) => {
      const { z, mid } = t.state.area;
      await at(t, TIME.night);
      try {
        const dark = await t.run(() => window.solarbloom.sim.lights.dark);
        t.expect(dark, 'it is not dark at the night hour');
        await shape(t, 'run-10-night', runOf(mid - 5, z + 2, 10), [mid, z + 2], { above: false });
      } finally {
        await at(t, TIME.noon);
      }
    },
    'every paving style draws from its own textures, at noon and in low sun': {
      timeout: 600_000,
      run: async (t) => {
        const { z, mid } = t.state.area;
        const x0 = mid - 4;
        const z0 = z + 4;
        // a bent run with a crook in it, half on green, half on dead ground
        const cells = [...runOf(x0, z0, 8), ...runOf(x0 + 7, z0 + 1, 3, 0, 1), ...runOf(x0 + 4, z0 + 4, 4), ...runOf(x0 + 3, z0 + 1, 3, 0, 1)];
        const once = [...new Map(cells.map((c) => [c.join(','), c])).values()];
        for (const [i, id] of STYLES.entries()) {
          const name = `style-${String(i + 1).padStart(2, '0')}-${id}`;
          await shape(t, name, once, [x0 + 4, z0 + 2], { style: id, keep: true });
          // the paving material samples the paving texture array (not the empty stand-in) with a layer per look
          const tex = await t.run(() => {
            let got;
            const walk = (e) => {
              if (!got && e.name?.startsWith('ground-paving-') && e.render) got = e.render.meshInstances[0]?.material.getParameter('gs_array')?.data;
              for (const c of e.children ?? []) walk(c);
            };
            walk(window.solarbloom.app.root);
            return got && { name: got.name, layers: got.arrayLength };
          });
          t.expect(tex?.name === 'ground-paving' && tex.layers >= 1, `${id}: the paving material samples ${JSON.stringify(tex)}`);
          await at(t, TIME.low);
          await look(t, `${name}-low-sun`, [x0 + 4, z0 + 2], { above: false });
          await at(t, TIME.noon);
          await liftAllPaths(t);
        }
      },
    },
    'ground in hand shows the see-through path it would make, joined to what is laid': async (t) => {
      const { x, z } = t.state.area;
      await liftAllPaths(t);
      await lay(t, runOf(x + 3, z + 6, 4));
      await drawn(t);
      await standAt(t, [x + 7, z + 6]);
      await t.run(() => window.solarbloom.hud.setTool('ground:garden-slabs'));
      await t.settle(800);
      // point at the square after the end of the run
      await pointAt(t, x + 7, z + 6);
      await t.settle(500);
      const shown = await t.run(() => ({ shown: window.solarbloom.overlays.path.shown, on: window.solarbloom.overlays.path.root.enabled }));
      t.expect(shown.on && shown.shown === 1, `the preview: ${JSON.stringify(shown)}`);
      await t.shot('preview-joined');
      await t.run(() => window.solarbloom.hud.setTool('inspect'));
      await liftAllPaths(t);
    },
  },
};
