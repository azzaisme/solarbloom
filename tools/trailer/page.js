// Page-side helpers for the trailer's shots (injected as window.T). g = the game, s = its simulation.
(() => {
  const g = window.solarbloom;
  const s = g.sim;
  const T = (window.T = {});
  window.g = g; // the shots' frame code reads these by name
  window.s = s;
  T.ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  T.mix = (a, b, k) => a + (b - a) * k;
  /** world height of the ground at a tile */
  T.y = (x, z) => {
    const t = s.grid.peek ? s.grid.peek('g', Math.floor(x), Math.floor(z)) : s.grid.get('g', Math.floor(x), Math.floor(z));
    return t ? s.grid.tileWorld(t)[1] : 0;
  };
  /** The game's own camera, held where the shot wants it: looking at (x, z), yaw in degrees, zoom (bigger is closer). */
  T.cam = ({ x, z, y, yaw = 0, zoom = 1, tilt = 0, fov, roll = 0 }) => {
    const c = g.camera;
    c.bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
    if (g.bot) g.bot.following = false;
    const t = [x, (y ?? T.y(x, z)) - 0.95, z];
    c.restore({ ...c.snapshot(), target: t, goal: t, yaw, yawGoal: yaw, zoom, zoomGoal: zoom, minZoom: 0.05, maxZoom: Math.max(zoom, 4), pitchOffset: tilt, held: true, fovOverride: fov, roll });
  };
  /** A camera move between two poses over the shot: T.move(i, n, from, to). */
  T.move = (i, n, a, b, ease = true) => {
    const k = ease ? T.ease(i / Math.max(1, n - 1)) : i / Math.max(1, n - 1);
    const o = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = a[key] === undefined || b[key] === undefined ? (a[key] ?? b[key]) : T.mix(a[key], b[key], k);
    T.cam(o);
  };
  T.time = (f) => {
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
    g.look.snapMood?.();
  };
  T.weather = (kind) => s.weather.forceForTest(kind, 1e9);
  T.bot = (x, z, facing) => {
    g.bot.walk = undefined;
    g.bot.teleport('g', x, z);
    if (facing !== undefined) g.bot.pose.facing = facing;
    s.bot = { roofId: 'g', x, z };
    g.bot.wake();
  };
  /** Every tile of an area that can be restored. */
  T.tiles = (area) => s.areas.tiles(area).filter((t) => s.restoration.isEligible(t));
  /** Restores a tile at once, fully grown (quiet: no transition). */
  T.grown = (t) => {
    s.restoration.complete(t, 'pulse');
    t.bloom = 3 + ((t.x + t.z) % 2);
    t.treeAt = undefined;
    s.grid.touch(t);
  };
  T.healArea = (area) => {
    for (const t of T.tiles(area)) T.grown(t);
    s.areas.clear(area, true);
    g.chunks.markAll();
  };
  T.rich = () => {
    const sv = s.state.salvage;
    sv.tier = 4;
    for (const a of ['prune', 'hover', 'climb', 'glide']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    for (const m of ['scrap', 'seeds', 'copper', 'timber', 'glass', 'clay', 'gears', 'sunstone', 'biomass', 'food']) {
      sv.pack[m] = 999;
      sv.store[m] = 400;
    }
    s.pulseLoad?.introduced?.();
    if (g.hud.loadWheel) g.hud.loadWheel.shown = 0;
  };
  /** Runs the world ahead without drawing until the ground has finished building and `sec` game seconds have gone by. */
  T.settle = async (sec = 14) => {
    const t0 = s.time;
    g.app.timeScale = 5;
    g.app.autoRender = false;
    while (g.chunks.pending > 0 || s.time < t0 + sec) await new Promise((r) => setTimeout(r, 200));
    g.app.timeScale = 1;
    g.app.autoRender = true;
    await new Promise((r) => setTimeout(r, 1500));
  };
  /** No guide beam or trail in the picture. */
  T.noGuides = () => {
    for (const k of ['waymark', 'trail']) {
      if (!g[k]?.root) continue;
      g[k].root.enabled = false;
      g[k].update = () => {};
    }
  };
  /** Lifts the fog from every area within `r` chunks of the park, so far views show the city and not a grey sheet. */
  T.openIsland = (r = 6, fog = 'cleared') => {
    for (let cx = -r; cx <= r; cx++)
      for (let cz = -r; cz <= r; cz++) {
        const id = s.areas.map.areaOfChunk(cx, cz);
        if (!id || s.state.areas[id]?.fog === 'cleared') continue;
        s.state.areas[id] = { ...(s.state.areas[id] ?? {}), fog, revealedAt: 0, clearedAt: s.time };
      }
    g.chunks.markAll();
    g.hedgeLine?.sync?.();
  };
  /** Hands the camera back to the game (it follows bloombot again). */
  T.free = () => {
    const c = g.camera;
    c.restore({ ...c.snapshot(), held: false, fovOverride: undefined, roll: 0, pitchOffset: 0 });
    if (g.bot) g.bot.following = true;
    c.recentre?.();
  };
  /** Game seconds go by without drawing (weather coming in, an animation playing out). */
  T.pass = async (sec) => {
    const t0 = s.time;
    g.app.timeScale = 5;
    g.app.autoRender = false;
    while (s.time < t0 + sec) await new Promise((r) => setTimeout(r, 100));
    g.app.timeScale = 1;
    g.app.autoRender = true;
    await new Promise((r) => setTimeout(r, 1200));
  };
  T.quiet = () => {
    g.hud.hideTip?.();
    g.closeAll?.();
    g.overlays?.hideFrame?.();
    if (g.overlays) g.overlays.showFrame = () => {}; // no aim square under bloombot
    g.overlays?.hideRadius?.();
  };
})();
