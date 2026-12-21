// Loading-screen backdrops shot in the real game (no painting, no HUD): the island as a new player first meets it,
// seen from out over the sea south of the jetty and Saltwind Beach, still mostly dead.
//
//   bash ~/.solarbloom/heavy.sh "title-real: loading shots" node docs/review/title-real/capture-loading.mjs
//
// It starts the game itself on a Vite dev server (a fresh garden in slot 1, High), hides the HUD, and then takes the
// camera off Bloombot: a director camera placed by hand, the whole island streamed in at full detail, the haze pushed
// out so the far shore is still there, and the sun's shadows reaching the whole view. Nothing in src/ is changed:
// the script wraps the running game's own camera, haze and streaming from the page.
//
//   W=1280 H=720 node ...      a smaller frame for trying camera places (default 2560 x 1440)
//   ONLY=1,4 node ...          just these shots
//   SHOTS=path.json node ...   another list of shots (same shape as SHOTS below)
//   OUT=dir PREFIX=try- EXT=jpg   where and how the files are written (default this folder, loading-<n>.png)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { launchBrowser, rendererOf } from '../../../tests/e2e/lib/browser.mjs';
import { startGame } from '../../../tests/e2e/lib/start-game.mjs';

const W = Number(process.env.W) || 2560;
const H = Number(process.env.H) || 1440;
const OUT = process.env.OUT || 'docs/review/title-real';
const PREFIX = process.env.PREFIX ?? 'loading-';
const EXT = process.env.EXT || 'png';

/**
 * One shot: `pos` and `look` are world points (x, height, z; the sea is to the south, +z; the jetty is at 8, 47),
 * `fov` the lens in degrees, `haze` where the distance starts to fade and where it is gone (metres from the camera),
 * `day` the hour as the game counts it (0 dawn, 0.33 noon, 0.67 dusk), `park` how alive the park is ('dead' or
 * 'green'), `patch` the green patch's radius round the fountain, `open` the regions shown without their cloud cover
 * ('all' for every one), `bot` where Bloombot stands (x, z) or false, `ruins: false` leaves out the far ruins on the
 * horizon, `sheets: false` the cloud cover, `weather` the sky (default sunny).
 */
const SHOTS = process.env.SHOTS
  ? JSON.parse(readFileSync(process.env.SHOTS, 'utf8'))
  : [
      // The whole island is shown without its cloud cover (`open: 'all'`): the cover sheets read as flat white slabs
      // from out at sea. The dead shots come first: greening the park is one way.
      // 1: from the south, low over the sea, straight at the jetty and the arches below the park
      { n: 1, pos: [8, 10, 115], look: [8, 9, 0], fov: 34, haze: [100, 320], day: 0.1, park: 'dead', open: 'all', bot: [8.5, 46.5] },
      // 2: from the south, high above the sea behind the jetty, looking inland into thick morning haze
      { n: 2, pos: [8, 34, 122], look: [8, 2, -5], fov: 40, haze: [40, 200], day: 0.1, park: 'dead', open: 'all', bot: [8.5, 46.5] },
      // 3: from the south-west, low over the sea, along Saltwind Beach to the jetty
      { n: 3, pos: [-60, 16, 105], look: [12, 6, 5], fov: 38, haze: [100, 320], day: 0.1, park: 'dead', open: 'all', bot: [8.5, 46.5], ruins: false },
      // 4: from the south-east, low, across the bay with the near cliffs on the right
      { n: 4, pos: [40, 14, 150], look: [5, 5, 10], fov: 34, haze: [110, 340], day: 0.1, park: 'dead', open: 'all', bot: [8.5, 46.5] },
      // 5: from the south-west, high and far, the park's first green small in the middle of the dead island, misty
      { n: 5, pos: [-30, 40, 140], look: [10, 0, 10], fov: 38, haze: [110, 340], day: 0.1, park: 'green', open: 'all', bot: [8.5, 46.5], patch: 9 },
      // 6: from the south, low, the park's first green showing over the arches
      { n: 6, pos: [8, 12, 100], look: [8, 7, 0], fov: 36, haze: [90, 300], day: 0.1, park: 'green', open: 'all', bot: [8.5, 46.5], patch: 9 },
    ];

mkdirSync(OUT, { recursive: true });
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : undefined;
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await launchBrowser();
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await startGame(page, base, { slot: 1, query: 'gfx=high', timeout: 600000 });
  console.log('renderer', await rendererOf(page));
  // nothing but the game's canvas: no HUD, no prompts, no toasts, no cursor
  await page.addStyleTag({ content: '#hud, #toasts, .toast, #boot, #loading { display: none !important; } html, body, canvas { cursor: none !important; }' });
  await page.mouse.move(W - 2, 2);

  // the director: the game goes on running, but the camera, the haze, the streaming and the shadows are ours
  await page.evaluate(() => {
    const g = window.solarbloom;
    const D = (window.director = { pos: [8, 6, 78], look: [8, 4, 20], fov: 40, haze: [70, 260], shadow: 260 });
    // the whole island (chunks -6..6) and a wide ring of sea, whatever the camera sees (a narrower ring left the far
    // sea ending in a hard line against the haze)
    g.groundRect = () => ({ x0: -176, x1: 191, z0: -176, z1: 207, poly: undefined });
    // the far ruins on the horizon (a backdrop the game keeps at the haze's edge) can be left out of a shot
    const ruinsUpdate = g.ruins.update.bind(g.ruins);
    g.ruins.update = (...a) => {
      ruinsUpdate(...a);
      if (D.ruins === false) g.ruins.root.enabled = false;
    };
    // full detail everywhere: no plain far slabs, the thick grass and flowers
    Object.defineProperty(g.chunks, 'farFrom', { get: () => Infinity, set() {} });
    Object.defineProperty(g.chunks, 'band', { get: () => 2, set() {} });
    const camUpdate = g.camera.update.bind(g.camera);
    g.camera.update = (dt) => {
      camUpdate(dt);
      const e = g.camera.entity;
      e.setPosition(D.pos[0], D.pos[1], D.pos[2]);
      e.lookAt(D.look[0], D.look[1], D.look[2]);
      const c = g.camera.cam;
      c.fov = D.fov;
      c.nearClip = 0.5;
      c.farClip = D.haze[1] + 60;
    };
    const syncView = g.syncView.bind(g);
    g.syncView = () => {
      syncView();
      const fog = g.app.scene.fog;
      fog.start = D.haze[0];
      fog.end = D.haze[1];
      const sun = g.scene.sun.light;
      if (sun) sun.shadowDistance = D.shadow;
    };
    // no goal beam, no trail, no glowing seal on the fountain, no padlock sign on the sealed hedges: they are guidance
    // for a player, and nobody is playing here
    window.quiet = () => {
      g.cinematic = true;
      if (g.waymark?.root) g.waymark.root.enabled = false;
      for (const line of g.hedgeLine?.lines?.values?.() ?? []) {
        const mats = new Set((line.fields ?? []).map((f) => f.mat));
        if (!mats.size) continue;
        const hide = (e) => {
          if (e.render?.meshInstances?.some((mi) => mats.has(mi.material))) e.enabled = false;
          for (const c of e.children) hide(c);
        };
        for (const f of line.fields) f.fill.enabled = f.edge.enabled = false;
        hide(line.root);
      }
      // a shot can ask for no cloud sheets at all (whatever is still hidden then shows as bare far ground)
      if (D.sheets === false) for (const v of g.chunks.views.values()) if (v.fog) v.fog.enabled = false;
    };
    g.app.on('update', window.quiet);
  });

  await page.evaluate(async () => {
    // every piece of land with a name: the regions first, then whatever else the map calls an area (not the sea)
    const ids = new Set((await import('/src/data/oldcity.ts')).REGIONS.map((r) => r.id));
    const map = window.solarbloom.sim.areas.map;
    for (let z = -96; z < 112; z += 2) for (let x = -96; x < 112; x += 2) ids.add(map.areaOfCell(x, z));
    window.regionIds = [...ids].filter((id) => id && id !== 'sea' && !id.startsWith('out_'));
  });
  const settle = async (ms) => {
    await page.waitForFunction(() => (window.solarbloom.chunks?.pending ?? 0) === 0, null, { timeout: 600000, polling: 250 }).catch(() => console.log('chunks still pending'));
    await page.waitForTimeout(ms);
  };
  await settle(4000);
  console.log('island streamed', await page.evaluate(() => window.solarbloom.chunks.stats?.() ?? null));

  let staged;
  for (const s of SHOTS) {
    if (only && !only.includes(s.n)) continue;
    const stageKey = JSON.stringify([s.park, s.open]);
    const info = await page.evaluate(
      ({ s, restage }) => {
        const g = window.solarbloom;
        const sim = g.sim;
        const D = window.director;
        Object.assign(D, { pos: s.pos, look: s.look, fov: s.fov, haze: s.haze, shadow: s.shadow ?? 260, sheets: s.sheets, ruins: s.ruins });
        sim.weather.forceForTest(s.weather ?? 'sunny', 1e9);
        (sim.state.clock ??= { offset: 0 }).offset += (s.day - sim.clock.dayFraction()) * 2880;
        sim.lights.dark = sim.power.sky().dark;
        if (s.bot) {
          g.bot.teleport('g', s.bot[0], s.bot[1]);
          g.bot.pose.facing = s.facing ?? Math.PI;
        }
        const out = { restored: 0, opened: [] };
        if (restage) {
          if (s.park === 'green') {
            // the park's first green: a patch round the fountain, ragged at the edge
            for (let z = -2; z <= 18; z++)
              for (let x = -2; x <= 18; x++) {
                const t = sim.grid.peek('g', x, z);
                if (!t || t.blocked || t.occupantId || t.ramp) continue;
                const d = Math.hypot(x - 7.5, z - 7.5) + 1.6 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
                if (d > (s.patch ?? 8)) continue;
                t.ground = 'restored';
                t.bloom = 3;
                t.pollution = 0;
                sim.grid.touch(t);
                g.chunks.markTile(t);
                out.restored++;
              }
          }
          // lift the cloud cover off these regions: they show as they are, dead (their gates stay shut)
          for (const id of s.open === 'all' ? window.regionIds : (s.open ?? [])) {
            if (sim.areas.fog(id) !== 'hidden') continue;
            sim.state.areas[id] = { fog: 'frontier', revealedAt: sim.time };
            sim.bus.emit('area.revealed', { areaId: id });
            sim.bus.emit('area.fogChanged', { areaId: id, fog: 'frontier' });
            out.opened.push(id);
          }
          if (out.opened.length) for (const v of g.chunks.views.values()) v.dirty = v.fogDirty = true;
        }
        out.areas = Object.fromEntries(Object.entries(sim.state.areas).map(([k, v]) => [k, v.fog]));
        return out;
      },
      { s, restage: staged !== stageKey },
    );
    if (staged !== stageKey) console.log('staged', JSON.stringify(info));
    staged = stageKey;
    await settle(s.wait ?? (info.restored || info.opened.length ? 14000 : 5000));
    // PROBE="x,y;x,y": name whatever is drawn near these screen points (to find a blemish before hiding it)
    if (process.env.PROBE) {
      const pts = process.env.PROBE.split(';').map((p) => p.split(',').map(Number));
      const found = await page.evaluate(({ pts, W, H }) => {
        const g = window.solarbloom;
        const cam = g.camera.cam;
        const out = [];
        const v = new (g.camera.entity.getPosition().constructor)();
        const walk = (e, path) => {
          const p = path + '/' + e.name;
          for (const mi of e.render?.meshInstances ?? e.model?.meshInstances ?? []) {
            if (!e.enabled) continue;
            const c = mi.aabb.center;
            cam.worldToScreen(c, v);
            for (const [px, py] of pts) {
              const d = Math.hypot(v.x - px, v.y - py);
              if (v.z > 0 && d < 120) out.push({ pt: [px, py], d: Math.round(d), path: p, mat: mi.material?.name, half: mi.aabb.halfExtents.toString(), at: c.toString() });
            }
          }
          for (const ch of e.children) walk(ch, p);
        };
        walk(g.app.root, '');
        return out.sort((a, b) => a.d - b.d).slice(0, 40);
      }, { pts, W, H });
      console.log('probe', JSON.stringify(found, null, 1));
    }
    // hide: entity name substrings left out of the shot
    if (s.hide?.length) await page.evaluate((hide) => {
      const walk = (e) => { if (hide.some((h) => e.name?.includes(h))) e.enabled = false; for (const c of e.children) walk(c); };
      walk(window.solarbloom.app.root);
    }, s.hide);
    const file = OUT + '/' + PREFIX + s.n + '.' + EXT;
    writeFileSync(file, await page.screenshot(EXT === 'png' ? { type: 'png' } : { type: 'jpeg', quality: 88 }));
    console.log('wrote', file);
  }
} catch (err) {
  failed = true;
  console.error(err);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
