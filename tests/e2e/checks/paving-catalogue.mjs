// #923: the 32 paving styles #923 adds, laid in a real game and photographed (the no-grid check by eye). Each style
// is laid on open ground (half restored, half dead) as a 6 x 5 patch with a bent run leading off it, and shot from the
// build view (looking down: squares meeting must not show a line or a change of look) and from the follow camera
// behind Bloombot. The patch styles get the shapes they're for: the rings a 9 x 9 plaza, the stripe a path 5 wide
// (stripe down its middle) beside one 2 wide (plain), the brick-edged gravel a bed with a bend in its outline; those
// five also get a shot in low late-afternoon sun (the relief). Locked styles are opened and laying made free for these
// checks only. Shots go to docs/review/e2e/paving-catalogue/.
import { drawn } from '../lib/build.mjs';

/** #923's styles in build-menu order (data/groundPaving MORE_PAVING; tests/ground-paving checks the list matches). */
export const STYLES = [
  'market-slabs', 'grey-flagstones', 'rose-flagstones', 'blue-flagstones', 'worn-limestone', 'mossy-flags', 'river-mosaic', 'pebble-rounds', 'marble-chequer',
  'red-running-bond', 'cream-running-bond', 'reclaimed-brick', 'charcoal-stack-bond', 'cream-soldier-bond', 'red-pinwheel', 'charcoal-pinwheel',
  'small-mosaic', 'hex-tiles', 'fish-scale', 'star-and-cross', 'blue-white-tiles', 'garden-terracotta',
  'boardwalk', 'log-rounds', 'railway-sleepers',
  'stepping-moss', 'stones-in-grass', 'brick-edged-gravel', 'striped-setts',
  'stone-rosette', 'brick-circles', 'cobble-fans',
];
/** The styles laid over a whole patch (or with a painted kerb), shot in low sun too. */
const PATTERNS = ['stone-rosette', 'brick-circles', 'striped-setts', 'brick-edged-gravel', 'cobble-fans'];

const TIME = { noon: 0.3, low: 0.6 };
/** Sets the time of day (a fraction of the day), sunny. */
const at = (t, f) =>
  t.run((f) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
  }, f);

const block = (x0, z0, w, d) => Array.from({ length: w * d }, (_, i) => [x0 + (i % w), z0 + Math.floor(i / w)]);
const runOf = (x0, z0, n, dx = 1, dz = 0) => Array.from({ length: n }, (_, i) => [x0 + i * dx, z0 + i * dz]);

/** The shape a style is laid in, where the camera looks, and what the shots show. */
function shapeOf(id, area) {
  const Z = area.z;
  const mid = area.x + area.W / 2; // where restored meets dead
  if (id === 'stone-rosette' || id === 'brick-circles') return { cells: block(mid - 4, Z + 4, 9, 9), focus: [mid, Z + 8], what: 'a 9 x 9 plaza: the medallion in its middle, rings round it' };
  if (id === 'striped-setts') return { cells: [...block(mid - 6, Z + 4, 12, 5), ...block(mid - 6, Z + 12, 12, 2)], focus: [mid, Z + 8], what: 'a path 5 wide (brick stripe down its middle) and one 2 wide (plain)' };
  if (id === 'brick-edged-gravel') return { cells: [...block(mid - 5, Z + 4, 8, 4), ...block(mid, Z + 8, 3, 4)], focus: [mid, Z + 7], what: 'a gravel bed with a bend in its outline, the brick kerb all round' };
  return { cells: [...block(mid - 3, Z + 4, 6, 5), ...runOf(mid + 3, Z + 6, 4), ...runOf(mid + 6, Z + 7, 3, 0, 1), ...runOf(mid + 7, Z + 9, 3)], focus: [mid + 1, Z + 7], what: 'a 6 x 5 patch across restored and dead ground, and a bent run off it' };
}

const lay = (t, cells, style) =>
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
const lift = (t, cells) =>
  t.run((cells) => {
    const g = window.solarbloom;
    for (const [x, z] of cells) g.sim.paths.lift(x, z);
    g.chunks.markAll();
  }, cells);

/** Bloombot a few squares south of a point, facing it, the follow camera behind. */
const standAt = (t, [x, z]) =>
  t.run(
    ([x, z]) => {
      const g = window.solarbloom;
      g.hud.setTool('inspect');
      g.bot.following = true;
      g.bot.teleport('g', x, z + 5);
      g.bot.pose.x = x + 0.5;
      g.bot.pose.z = z + 5.5;
      g.bot.pose.facing = -Math.PI / 2;
      g.camera.turnTo(0, true);
    },
    [x, z],
  );

/** A shot once every chunk is drawn and the textures have had time to decode. */
async function shot(t, name) {
  await drawn(t);
  await t.settle(2500);
  await t.shot(name);
}

/** One style: laid in its shape, shot from the follow camera and the build view, then lifted again. */
async function layAndShoot(t, id, i) {
  const s = shapeOf(id, t.state.area);
  const name = `${String(i + 1).padStart(2, '0')}-${id}`;
  try {
    const n = await lay(t, s.cells, id);
    t.expect(n === s.cells.length, `${id}: laid ${n} of ${s.cells.length} squares (${s.what})`);
    if (!n) return;
    await standAt(t, s.focus);
    await shot(t, `${name}-follow`);
    // the build view looks down on Bloombot: stand it in the shape's middle so the whole shape is in the shot
    await t.run(
      ([id, [x, z]]) => {
        const g = window.solarbloom;
        g.bot.teleport('g', x, z);
        g.bot.pose.x = x + 0.5;
        g.bot.pose.z = z + 0.5;
        g.hud.setTool(`ground:${id}`);
      },
      [id, s.focus],
    );
    await t.page.mouse.move(40, 40);
    await shot(t, `${name}-above`);
    await t.run(() => window.solarbloom.hud.setTool('inspect'));
    t.log(`${id}: ${s.what}; shots ${name}-follow, ${name}-above`);
  } finally {
    await lift(t, s.cells);
  }
}

const checks = {};
STYLES.forEach((id, i) => {
  checks[`${id} lays across restored and dead ground, shot from above and behind`] = { timeout: 240_000, run: (t) => layAndShoot(t, id, i) };
});
for (const id of PATTERNS)
  checks[`${id} shows its relief in low sun`] = {
    timeout: 240_000,
    run: async (t) => {
      const s = shapeOf(id, t.state.area);
      const name = `${String(STYLES.indexOf(id) + 1).padStart(2, '0')}-${id}-low-sun`;
      try {
        const n = await lay(t, s.cells, id);
        t.expect(n === s.cells.length, `${id}: laid ${n} of ${s.cells.length} squares`);
        await at(t, TIME.low);
        await standAt(t, s.focus);
        await shot(t, name);
      } finally {
        await at(t, TIME.noon);
        await lift(t, s.cells);
      }
    },
  };

export default {
  topic: 'paving-catalogue',
  about: "Each of #923's 32 paving styles lays in a real game and is photographed from above and behind (no line where squares meet); the patterns in low sun too.",
  areas: ['ground', 'build'],
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail, #obj, #minimap, #dock, #res, #prompt { display: none !important; }' });
    await at(t, TIME.noon);
    // every style open and laying free, for these checks only
    await t.run(() => {
      const p = window.solarbloom.sim.paths;
      p.isOpen = () => true;
      p.cost = { short: () => undefined, pay: () => {}, refund: () => {} };
    });
    // a fresh game hides everything past the park under fog (nothing is laid there) and the park is too full for these
    // shapes: the areas round Bloombot are revealed and unsealed, so their dead ground can be laid on
    await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      const bx = Math.floor(g.bot.pose.x);
      const bz = Math.floor(g.bot.pose.z);
      const ids = new Set();
      for (let dz = -80; dz <= 80; dz += 4) for (let dx = -80; dx <= 80; dx += 4) ids.add(s.areas.map.areaOfCell(bx + dx, bz + dz));
      for (const id of ids) {
        if (!id) continue;
        s.areas.reveal(id);
        if (s.state.areas[id]) s.state.areas[id].sealed = false;
      }
      g.chunks.markAll();
    });
    // open ground near Bloombot where every square of every shape below can be laid (the game's own rule,
    // paths.layProblem: no dig spot, water, world paving, building or prop), all at one height and in sight; the
    // block's west half is then restored, its east half left dead
    const W = 28;
    const D = 22;
    const cells = new Map();
    for (const id of STYLES) for (const [x, z] of shapeOf(id, { x: -W / 2, z: 0, W }).cells) cells.set(`${x},${z}`, [x, z]);
    const area = await t.run(
      ([cells, W, D, probe]) => {
        const g = window.solarbloom;
        const s = g.sim;
        const ok = (x, z, lv) => {
          const tile = s.grid.get('g', x, z);
          return !!tile && tile.level === lv && !s.paths.layProblem(probe, 'g', x, z) && s.areas.fog(s.areas.map.areaOfCell(x, z)) !== 'hidden';
        };
        const bx = Math.floor(g.bot.pose.x);
        const bz = Math.floor(g.bot.pose.z);
        // nearest first, so the camera and Bloombot stay in ground already streamed in
        const spots = [];
        for (let dz = -70; dz <= 70; dz += 2) for (let dx = -70; dx <= 70; dx += 2) spots.push([bx + dx, bz + dz]);
        spots.sort((a, b) => Math.hypot(a[0] - bx, a[1] - bz) - Math.hypot(b[0] - bx, b[1] - bz));
        for (const [ax, az] of spots) {
          const lv = s.grid.get('g', ax, az + 8)?.level;
          if (lv === undefined || !cells.every(([dx, dz]) => ok(ax + dx, az + dz, lv))) continue;
          // the west half restored (only squares the shapes leave alone are left as they were)
          for (let z = az; z < az + D; z++)
            for (let x = ax - W / 2; x < ax; x++) {
              const tile = s.grid.get('g', x, z);
              if (!tile || tile.level !== lv || tile.blocked || tile.feature === 'water') continue;
              tile.ground = 'restored';
              tile.pollution = 0;
              tile.bloom = Math.max(1, tile.bloom ?? 1);
              s.grid.touch(tile);
            }
          // still layable once restored
          const bad = cells.filter(([dx, dz]) => !ok(ax + dx, az + dz, lv)).map(([dx, dz]) => `${ax + dx},${az + dz}: ${s.paths.layProblem(probe, 'g', ax + dx, az + dz)}`);
          return { x: ax - W / 2, z: az, W, D, lv, bad };
        }
        return undefined;
      },
      [[...cells.values()], W, D, STYLES[0]],
    );
    if (!area) t.fail(`no open ground within 70 squares of Bloombot where all ${cells.size} squares of the shapes can be laid`);
    if (area.bad.length) t.fail(`squares refused after restoring: ${area.bad.slice(0, 5).join('; ')}`);
    t.state.area = area;
    t.log('open ground', JSON.stringify({ x: area.x, z: area.z, lv: area.lv }));
  },
  checks,
};
