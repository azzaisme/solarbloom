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

/**
 * The shapes, as squares placed from a corner `a` (`x`, `z`, and `mid`, the column where green ground meets dead).
 * Each check asks `spot` for a corner where every square of its shapes can be laid, so it lays all of them.
 */
const SHAPES = {
  single: (a) => [[a.x + 3, a.z + 2]],
  run10: (a) => runOf(a.mid - 5, a.z + 2, 10),
  corner: (a) => [...runOf(a.x + 3, a.z + 6, 5), ...runOf(a.x + 7, a.z + 7, 4, 0, 1)],
  sBend: (a) => [...runOf(a.mid + 2, a.z + 6, 4), ...runOf(a.mid + 5, a.z + 7, 3, 0, 1), ...runOf(a.mid + 6, a.z + 9, 4)],
  tJunction: (a) => [...runOf(a.x + 2, a.z + 13, 7), ...runOf(a.x + 5, a.z + 14, 4, 0, 1)],
  // the two runs share their middle square
  crossing: (a) => [...runOf(a.mid + 2, a.z + 15, 7), ...runOf(a.mid + 5, a.z + 12, 7, 0, 1).filter(([, cz]) => cz !== a.z + 15)],
  // a staircase of pairs, each step overlapping the last by one square
  diagonal: (a) => uniq(Array.from({ length: 6 }, (_, i) => [[a.x + 10 + i, a.z + 19 + i], [a.x + 11 + i, a.z + 19 + i]]).flat()),
  gap: (a) => runOf(a.mid + 3, a.z + 21, 9),
  toMachine: (a) => runOf(a.x + 9, a.z + 10, 5),
  /** the solar panel's square, at the end of the run to the machine */
  machine: (a) => [[a.x + 14, a.z + 10]],
  // a bent run with a crook in it, half on green, half on dead ground (each style in turn)
  bent: (a) => uniq([...runOf(a.mid - 4, a.z + 4, 8), ...runOf(a.mid + 3, a.z + 5, 3, 0, 1), ...runOf(a.mid, a.z + 8, 4), ...runOf(a.mid - 1, a.z + 5, 3, 0, 1)]),
  /** a short run, and the square after its end the preview is pointed at */
  previewRun: (a) => runOf(a.x + 3, a.z + 6, 4),
  previewAt: (a) => [[a.x + 7, a.z + 6]],
};
/** Where a block's green left half meets its dead right half, from its corner. */
const MID = 17;
function uniq(cells) {
  return [...new Map(cells.map((c) => [c.join(','), c])).values()];
}

/**
 * Finds the nearest place to Bloombot where every square of the named shapes can be laid (not water, a dig spot, the
 * world's own paving, a prop, a slope or the fog), all at one height, and returns its corner `a` for `SHAPES`. Greens
 * the ground round the shapes left of `a.mid` and kills it right of it, so a shape that crosses `mid` lies on both.
 * Lifts anything laid first. Fails the check if there is no such place.
 */
async function spot(t, keys) {
  await liftAllPaths(t);
  const zero = { x: 0, z: 0, mid: MID };
  const cells = uniq(keys.flatMap((k) => SHAPES[k](zero)));
  const a = await t.run(
    ([cells, mid]) => {
      const g = window.solarbloom;
      const s = g.sim;
      const memo = new Map();
      const layable = (x, z) => {
        const k = `${x},${z}`;
        if (!memo.has(k)) {
          const q = s.grid.get('g', x, z);
          memo.set(k, q && !q.ramp && s.areas.fog(s.areas.map.areaOfCell(x, z)) !== 'hidden' && !s.paths.layProblem('garden-slabs', 'g', x, z) ? q.level : null);
        }
        return memo.get(k);
      };
      const xs = cells.map(([x]) => x);
      const zs = cells.map(([, z]) => z);
      const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      const shifts = [];
      for (let dz = -90; dz <= 90; dz++) for (let dx = -90; dx <= 90; dx++) shifts.push([bx + dx - (box.x0 + box.x1) / 2, bz + dz - (box.z0 + box.z1) / 2]);
      shifts.sort((p, q) => Math.hypot(p[0] + (box.x0 + box.x1) / 2 - bx, p[1] + (box.z0 + box.z1) / 2 - bz) - Math.hypot(q[0] + (box.x0 + box.x1) / 2 - bx, q[1] + (box.z0 + box.z1) / 2 - bz));
      for (const [ox, oz] of shifts) {
        const x0 = Math.round(ox);
        const z0 = Math.round(oz);
        const lv = layable(x0 + cells[0][0], z0 + cells[0][1]);
        if (lv == null || !cells.every(([cx, cz]) => layable(x0 + cx, z0 + cz) === lv)) continue;
        // green left of mid, dead right of it, a square round the shapes
        for (let z = z0 + box.z0 - 2; z <= z0 + box.z1 + 2; z++)
          for (let x = x0 + box.x0 - 2; x <= x0 + box.x1 + 2; x++) {
            const q = s.grid.get('g', x, z);
            if (!q || q.blocked || q.feature === 'water') continue;
            if (x < x0 + mid) {
              q.ground = 'restored';
              q.pollution = 0;
              q.bloom = Math.max(1, q.bloom ?? 1);
            } else if (q.ground === 'restored') q.ground = 'polluted';
            s.grid.touch(q);
          }
        g.chunks.markAll();
        return { x: x0, z: z0, mid: x0 + mid };
      }
      return null;
    },
    [cells, MID],
  );
  if (!a) t.fail(`no ground near Bloombot where every square of ${keys.join(', ')} can be laid`);
  await drawn(t);
  return a;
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
    await t.run(() => {
      const s = window.solarbloom.sim;
      // every style open and paid for (#925: 1 Stone, Clay or Timber for every 4 squares)
      s.state.salvage.tier = Math.max(s.state.salvage.tier, 1);
      for (const m of ['stone', 'clay', 'timber']) s.inventory.add(m, 400);
      // the styles that open as regions are restored: open here without restoring ten regions
      s.paths.isOpen = () => true;
    });
  },
  checks: {
    'a single square draws as a surface': async (t) => {
      const a = await spot(t, ['single']);
      await shape(t, 'single', SHAPES.single(a), [a.x + 3, a.z + 2]);
    },
    'a run of 10 across green and dead ground is one surface': async (t) => {
      const a = await spot(t, ['run10']);
      await shape(t, 'run-10', SHAPES.run10(a), [a.mid, a.z + 2]);
    },
    'a 90° corner': async (t) => {
      const a = await spot(t, ['corner']);
      await shape(t, 'corner-90', SHAPES.corner(a), [a.x + 6, a.z + 8]);
    },
    'an S-bend': async (t) => {
      const a = await spot(t, ['sBend']);
      await shape(t, 's-bend', SHAPES.sBend(a), [a.mid + 6, a.z + 8]);
    },
    'a T-junction': async (t) => {
      const a = await spot(t, ['tJunction']);
      await shape(t, 't-junction', SHAPES.tJunction(a), [a.x + 5, a.z + 15]);
    },
    'a crossing': async (t) => {
      const a = await spot(t, ['crossing']);
      await shape(t, 'crossing', SHAPES.crossing(a), [a.mid + 5, a.z + 15]);
    },
    'a diagonal staircase joins at its corners': async (t) => {
      const a = await spot(t, ['diagonal']);
      await shape(t, 'diagonal', SHAPES.diagonal(a), [a.x + 13, a.z + 21]);
    },
    'lifting the middle of a run leaves a clean gap': async (t) => {
      const a = await spot(t, ['gap']);
      const cells = SHAPES.gap(a);
      await shape(t, 'gap-before', cells, [a.mid + 7, a.z + 21], { above: false, keep: true });
      const gap = [a.mid + 7, a.z + 21];
      await t.run(([x, z]) => {
        window.solarbloom.sim.paths.lift(x, z);
        window.solarbloom.chunks.markAll();
      }, gap);
      await drawn(t);
      const still = await uncovered(t, cells.filter(([cx]) => cx !== gap[0]));
      t.expect(still.length === 0, `the other squares of the run lost their surface: ${JSON.stringify(still)}`);
      const laidThere = await t.run(([x, z]) => !!window.solarbloom.sim.grid.get('g', x, z)?.laid, gap);
      t.expect(!laidThere, 'the lifted square is still laid');
      await look(t, 'gap', gap);
      await liftAllPaths(t);
    },
    'a path runs up to a machine': async (t) => {
      const a = await spot(t, ['toMachine', 'machine']);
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
      }, SHAPES.machine(a)[0]);
      t.expect(placed, 'the solar panel was not placed');
      try {
        await shape(t, 'machine', SHAPES.toMachine(a), [a.x + 12, a.z + 10]);
      } finally {
        if (placed) {
          // the panel goes again, so later checks lay on clear ground
          const gone = await t.run((id) => {
            const g = window.solarbloom;
            const ok = g.sim.build.remove(id);
            g.chunks.markAll();
            return ok && !g.sim.machine(id);
          }, placed);
          t.expect(gone, 'the solar panel could not be taken away again');
          await drawn(t);
        }
      }
    },
    'at night the run looks the same on dead and green ground': async (t) => {
      const a = await spot(t, ['run10']);
      await at(t, TIME.night);
      try {
        const dark = await t.run(() => window.solarbloom.sim.lights.dark);
        t.expect(dark, 'it is not dark at the night hour');
        await shape(t, 'run-10-night', SHAPES.run10(a), [a.mid, a.z + 2], { above: false });
      } finally {
        await at(t, TIME.noon);
      }
    },
    'every paving style draws from its own textures, at noon and in low sun': {
      timeout: 600_000,
      run: async (t) => {
        const a = await spot(t, ['bent']);
        const cells = SHAPES.bent(a);
        const focus = [a.mid, a.z + 6];
        for (const [i, id] of STYLES.entries()) {
          const name = `style-${String(i + 1).padStart(2, '0')}-${id}`;
          await shape(t, name, cells, focus, { style: id, keep: true });
          // the paving material samples the paving texture array (not the empty stand-in)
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
          await look(t, `${name}-low-sun`, focus, { above: false });
          await at(t, TIME.noon);
          await liftAllPaths(t);
        }
      },
    },
    'ground in hand shows the see-through path it would make, joined to what is laid': async (t) => {
      const a = await spot(t, ['previewRun', 'previewAt']);
      await lay(t, SHAPES.previewRun(a));
      await drawn(t);
      const [px, pz] = SHAPES.previewAt(a)[0];
      await standAt(t, [px, pz]);
      await t.run(() => window.solarbloom.hud.setTool('ground:garden-slabs'));
      await t.settle(800);
      // point at the square after the end of the run
      await pointAt(t, px, pz);
      await t.settle(500);
      const shown = await t.run(() => ({ shown: window.solarbloom.overlays.path.shown, on: window.solarbloom.overlays.path.root.enabled }));
      t.expect(shown.on && shown.shown === 1, `the preview: ${JSON.stringify(shown)}`);
      await t.shot('preview-joined');
      await t.run(() => window.solarbloom.hud.setTool('inspect'));
      await liftAllPaths(t);
    },
  },
};
