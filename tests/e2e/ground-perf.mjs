// #922: what laid ground costs. A measuring tool, not a test: it isn't in the quick suite or CI, and it changes
// nothing in a save you keep (it plays in slot 3 of a throwaway browser profile).
//
// It runs the same scenes on any build of the game, so a build from before the ground epic (2cbf3b4e) and one after
// it can be compared square for square. The world is the same every run: Math.random is seeded before the game
// starts, so the same seed, the same Old City and the same squares are laid.
//
//   1. park        the start, as a new game shows it, from the follow camera
//   2. laid        a big laid area: six long paths in six paving styles, a sand patch, a farm bed with edging two
//                  courses high, and a grass patch (an older build lays its Footpath and Grass on the same squares)
//   3. every       every style in the catalogue as a 3 × 3 patch, side by side (an older build: Footpath and Grass)
//   4. market      the Old Market, restored, from the follow camera
//   5. city-*      every Old City area restored, from each paved landmark, then zoomed right out (the worst case
//                  for texture layers)
// For each view: the frame interval (median, p95; uncapped, no vsync), the script-plus-submit part of a frame, the
// GPU's own frame time where the browser has timer queries, draw calls and triangles per frame, GPU texture memory,
// and (a build with the ground epic) the ground texture arrays: layers in use, bytes, styles drawn flat.
// For each scene: every loaded chunk rebuilt once (markAll), timed per chunk.
// Laying: one square, a dragged run of 20 and a filled 10 × 10 patch, each timed from the lay to the last chunk
// rebuilt (the game's own time-sliced rebuild), with the worst frame on the way.
// Saving and loading: the save written (uncompressed, as on unload, and compressed, as the game saves in play), its
// size, and the time from opening the page to the ground built round Bloombot.
//
// Build the game, then run it alone, through the heavy lock (numbers taken while another heavy job runs are noise):
//   npm run build && bash ~/.solarbloom/heavy.sh "922: ground perf" node tests/e2e/ground-perf.mjs --out after.json
// Another build (say a worktree at 2cbf3b4e, built there): ROOT=<that worktree> node tests/e2e/ground-perf.mjs --out before.json
// Compare two runs:  node tests/e2e/ground-perf.mjs --compare before.json after.json
//
// Env: PORT (preview port, 4238), ROUNDS (frame samples per view, 3), VIEWPORT (1600x900).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser, rendererOf } from './lib/browser.mjs';
import { startGame, waitForGame } from './lib/start-game.mjs';

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

// ───────────── compare two runs ─────────────

if (argv[0] === '--compare') {
  // each side may be several runs (a,b,c): their numbers are averaged view by view (a single run is noisy)
  const avg = (xs) => {
    const v = xs.filter((x) => typeof x === 'number');
    return v.length ? +(v.reduce((n, x) => n + x, 0) / v.length).toFixed(2) : undefined;
  };
  const merge = (runs) => {
    const r = structuredClone(runs[0]);
    r.runs = runs.length;
    for (const v of r.views) {
      const all = runs.map((x) => x.views.find((w) => w.name === v.name)).filter(Boolean);
      for (const k of ['frame', 'cpu', 'gpu'])
        if (v[k])
          v[k] = {
            mean: avg(all.map((w) => w[k]?.mean)),
            med: avg(all.map((w) => w[k]?.med)),
            p95: avg(all.map((w) => w[k]?.p95)),
          };
      for (const k of ['drawCalls', 'triangles', 'texMiB']) v[k] = avg(all.map((w) => w[k]));
    }
    for (const list of ['rebuilds', 'laying']) {
      const key = list === 'rebuilds' ? 'scene' : 'what';
      for (const e of r[list]) {
        const all = runs.map((x) => x[list].find((w) => w[key] === e[key])).filter(Boolean);
        for (const k of Object.keys(e)) if (typeof e[k] === 'number') e[k] = avg(all.map((w) => w[k]));
      }
    }
    for (const k of Object.keys(r.save ?? {})) r.save[k] = avg(runs.map((x) => x.save?.[k]));
    return r;
  };
  const [a, b] = [argv[1], argv[2]].map((list) => merge(list.split(',').map((f) => JSON.parse(readFileSync(f, 'utf8')))));
  console.log(`(averages of ${a.runs} and ${b.runs} runs)`);
  const pct = (x, y) => (x ? `${(((y - x) / x) * 100).toFixed(1).replace(/^(?!-)/, '+')}%` : 'n/a');
  const row = (name, x, y, unit = '') =>
    console.log(
      `  ${name.padEnd(28)} ${String(x ?? '–').padStart(10)} → ${String(y ?? '–').padEnd(10)}${unit.padEnd(4)} ${x != null && y != null ? pct(x, y) : ''}`,
    );
  console.log(`before: ${a.build} (${a.gpu})\nafter:  ${b.build} (${b.gpu})\n`);
  for (const v of b.views) {
    const o = a.views.find((w) => w.name === v.name);
    console.log(`${v.name}`);
    row('frame mean', o?.frame.mean, v.frame.mean, 'ms');
    row('frame p95', o?.frame.p95, v.frame.p95, 'ms');
    row('cpu mean', o?.cpu.mean, v.cpu.mean, 'ms');
    if (v.gpu) row('gpu mean', o?.gpu?.mean, v.gpu.mean, 'ms');
    row('draw calls', o?.drawCalls, v.drawCalls);
    row('triangles', o?.triangles, v.triangles);
    row('texture memory', o?.texMiB, v.texMiB, 'MiB');
    if (v.ground) row('ground arrays', o?.ground?.MiB ?? 0, v.ground.MiB, 'MiB');
    if (v.ground) console.log(`  ${'paving layers'.padEnd(28)} ${String(v.ground.paving?.colour ?? 0).padStart(10)}   flat styles: ${v.ground.flatCount}`);
  }
  // texture memory by owner, in the heaviest view of the after run
  const heavy = [...b.views].sort((x, y) => y.texMiB - x.texMiB)[0];
  if (heavy?.texOwners) {
    const o = a.views.find((w) => w.name === heavy.name);
    const was = new Map(o?.texOwners ?? []);
    console.log(`\ntexture memory by owner (${heavy.name}: ${o?.texMiB ?? '–'} → ${heavy.texMiB} MiB)`);
    const names = new Set([...heavy.texOwners.map(([k]) => k), ...(o?.texOwners ?? []).slice(0, 10).map(([k]) => k)]);
    const now = new Map(heavy.texOwners);
    for (const k of names) row(k, was.get(k) ?? 0, now.get(k) ?? 0, 'MiB');
  }
  console.log('\nchunk rebuild (every loaded chunk once)');
  for (const r of b.rebuilds) {
    const o = a.rebuilds.find((w) => w.scene === r.scene);
    row(`${r.scene} per chunk median`, o?.med, r.med, 'ms');
    row(`${r.scene} per chunk max`, o?.max, r.max, 'ms');
  }
  console.log('\nlaying');
  for (const l of b.laying) {
    const o = a.laying.find((w) => w.what === l.what);
    row(`${l.what}: lay to built`, o?.settleMs, l.settleMs, 'ms');
    row(`${l.what}: rebuild work`, o?.rebuildMs, l.rebuildMs, 'ms');
    row(`${l.what}: worst frame`, o?.worstFrame, l.worstFrame, 'ms');
  }
  console.log('\nsave and load');
  for (const k of ['saveNowMs', 'compressMs', 'saveKiB', 'loadMs']) row(k, a.save?.[k], b.save?.[k], k.endsWith('KiB') ? 'KiB' : 'ms');
  process.exit(0);
}

// ───────────── measure ─────────────

const port = Number(process.env.PORT ?? 4238);
const ROUNDS = Number(process.env.ROUNDS ?? 4);
const [vw, vh] = (process.env.VIEWPORT ?? '1600x900').split('x').map(Number);
const root = resolve(process.env.ROOT ?? '.');
const out = flag('--out');
const SLOT = 3;
// the graphics tier, held for the whole run: on Auto the game steps down a tier after a few slow frames (loading, a
// big lay), and a run would then measure two tiers at once
const GFX = process.env.GFX ?? 'high';
/** The follow camera's zoom steps (Game.zoomStep; EXPLORE.zoomSteps 4.27, 3.2, 2.05): near, the default, far. */
const CLOSE = 0;
const FOLLOW = 1;
const WIDE = 2;

const server = await preview({
  root,
  preview: { port, strictPort: true },
  logLevel: 'silent',
});
const base = `http://localhost:${port}`;
const browser = await launchBrowser({
  args: ['--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-webgl-draft-extensions'],
});
const context = await browser.newContext({
  viewport: { width: vw, height: vh },
});
const page = await context.newPage();
page.setDefaultTimeout(300_000);
// the same world every run: a seeded Math.random from the first script on
await page.addInitScript(() => {
  let s = 922;
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
});

const stats = (a) => {
  if (!a.length) return { mean: null, med: null, p95: null };
  a = a.filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (!a.length) return { mean: null, med: null, p95: null };
  const s = [...a].sort((x, y) => x - y);
  // the mean is what the comparison uses: some passes (shadows) run every other frame, so a median flips between
  // two values from run to run, while the mean (the frame rate, the draws per second) holds
  return {
    mean: +(s.reduce((n, x) => n + x, 0) / s.length).toFixed(2),
    med: +s[s.length >> 1].toFixed(2),
    p95: +s[Math.floor(s.length * 0.95)].toFixed(2),
  };
};
const med = (a) => stats(a).med;
const log = (...a) => console.log(...a);
const result = {
  build: '',
  gpu: '',
  viewport: `${vw}×${vh}`,
  views: [],
  rebuilds: [],
  laying: [],
  save: {},
  notes: [],
};

/** Waits for every chunk in view to be built, then a little longer. */
async function settle(ms = 2500) {
  await page
    .waitForFunction(() => window.solarbloom.chunks.pending === 0, null, {
      timeout: 180_000,
    })
    .catch(() => result.notes.push('chunks still pending after 180 s'));
  await page.waitForTimeout(ms);
}

/** Sets up the page: noon, sunny, Bloombot following, the chunk rebuild timer, free laying (and every style open). */
async function setup() {
  return page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (0.5 - s.clock.dayFraction()) * 2880;
    // every chunk build timed: runJob runs a build's steps within a frame's budget; the slices add up per build
    const c = g.chunks;
    if (!c.__timed) {
      c.__timed = true;
      c.__builds = [];
      let acc = 0;
      const run = c.runJob.bind(c);
      c.runJob = (over) => {
        const t = performance.now();
        const done = run(over);
        acc += performance.now() - t;
        if (done) {
          c.__builds.push(acc);
          acc = 0;
        }
        return done;
      };
    }
    // laying free and every style open (only the epic's build has costs and locks)
    const p = s.paths;
    if (g.groundPerf) {
      p.cost = { short: () => undefined, pay: () => {}, refund: () => {} };
      p.isOpen = () => true;
      if (s.edging) s.edging.affordable = () => 1e6;
      if (s.groundCost) s.groundCost.settle = () => true;
    }
    const dev = g.app.graphicsDevice;
    const gl = dev.gl;
    const timer = !!gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (timer && dev.gpuProfiler) dev.gpuProfiler.enabled = true;
    return {
      epic: !!g.groundPerf,
      timer,
      canvas: `${dev.width}×${dev.height}`,
      seed: s.state.seed,
    };
  });
}

/** Stands Bloombot at (x, z) facing `facing` with the follow camera behind it, at `zoom` (FOLLOW, CLOSE, WIDE). */
async function view(x, z, facing, zoom) {
  await page.evaluate(
    ([x, z, facing, zoom]) => {
      const g = window.solarbloom;
      g.hud.setTool?.('inspect');
      g.bot.following = true;
      g.bot.teleport('g', Math.floor(x), Math.floor(z));
      Object.assign(g.bot.pose, { x, z, facing });
      g.camera.turnTo((facing * 180) / Math.PI + 180, true);
      // the follow camera holds its own zoom step (a jumpZoom alone is undone next frame)
      g.zoomStep = zoom;
      g.camera.jumpZoom([4.27, 3.2, 2.05][zoom]);
    },
    [x, z, facing, zoom],
  );
  await settle();
}

/** Samples frames for `ROUNDS` × 2.5 s: intervals, cpu part, gpu time, draw calls, triangles, texture memory. */
async function measure(name) {
  const acc = { iv: [], cpu: [], gpu: [], dc: [], tri: [] };
  for (let r = 0; r < ROUNDS; r++) {
    const m = await page.evaluate(async () => {
      const g = window.solarbloom;
      const app = g.app;
      const prof = app.graphicsDevice.gpuProfiler;
      const o = { iv: [], cpu: [], gpu: [], dc: [], tri: [] };
      let last = 0;
      let fu = 0;
      const onFu = () => (fu = performance.now());
      const onFe = () => {
        const now = performance.now();
        o.cpu.push(now - fu);
        if (last) o.iv.push(now - last);
        last = now;
        const t = prof?.enabled ? (prof._frameTime ?? prof.frameTime) : undefined;
        // (a disjoint timer query now and then reads seconds: not a frame's GPU time)
        if (typeof t === 'number' && t > 0 && t < 1000) o.gpu.push(t);
        o.dc.push(app.stats.drawCalls.total);
        o.tri.push(app.stats.frame.triangles);
      };
      app.on('frameupdate', onFu);
      app.on('frameend', onFe);
      await new Promise((res) => setTimeout(res, 2500));
      app.off('frameupdate', onFu);
      app.off('frameend', onFe);
      return o;
    });
    for (const k of Object.keys(acc)) acc[k].push(...m[k]);
    await page.waitForTimeout(300);
  }
  const extra = await page.evaluate(() => {
    const g = window.solarbloom;
    const v = g.app.graphicsDevice._vram ?? {};
    const gp = g.groundPerf?.();
    // screen pixels per metre of ground at Bloombot, along x and along z (the larger: how sharp a texture can show)
    const cam = g.camera.entity.camera;
    const V = cam.entity.getPosition().constructor;
    const { x, z } = g.bot.pose;
    const y = g.bot.pose.y ?? 0;
    const a = cam.worldToScreen(new V(x, y, z));
    const bx = cam.worldToScreen(new V(x + 1, y, z));
    const bz = cam.worldToScreen(new V(x, y, z + 1));
    const pxPerM = Math.max(Math.hypot(bx.x - a.x, bx.y - a.y), Math.hypot(bz.x - a.x, bz.y - a.y));
    const ds = g.chunks.detailStats?.();
    // texture memory by owner: each texture's name, numbers and hashes taken off, summed (MiB)
    const owners = {};
    let texAll = 0;
    for (const t of g.app.graphicsDevice.textures ?? []) {
      const key =
        String(t.name || 'unnamed')
          .replace(/[-_.]?[0-9a-f]{6,}.*$/i, '')
          .replace(/[-_ ]?\d+$/, '') || 'unnamed';
      // PlayCanvas's gpuSize counts one layer of a texture array (its depth is 1): times its layers
      const bytes = (t.gpuSize ?? 0) * Math.max(1, t.arrayLength ?? 0);
      owners[key] = (owners[key] ?? 0) + bytes;
      texAll += bytes;
    }
    // the ground style arrays (#916) by name, counted over every texture, not only the top 25
    const groundArrays = Object.entries(owners)
      .filter(([k]) => /^ground-(paving|sand|soil|grass)(-normal)?$/.test(k))
      .reduce((n, [, b]) => n + b, 0);
    const texOwners = Object.entries(owners)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([k, b]) => [k, +(b / 2 ** 20).toFixed(1)]);
    return {
      tier: g.gfxTier,
      dpr: g.app.graphicsDevice.maxPixelRatio,
      texOwners,
      groundArrays,
      loadedTris: ds ? ds.ground + ds.foliage : null,
      tex: texAll,
      texPc: v.tex ?? 0,
      ground: gp ? { layers: gp.layers, flat: gp.flat } : undefined,
      chunks: g.chunks.loadedCount,
      pxPerM: +pxPerM.toFixed(0),
      zoom: +g.camera.zoom.toFixed(2),
    };
  });
  let ground;
  if (extra.ground) {
    const bytes = Object.values(extra.ground.layers).reduce((n, t) => n + t.bytes, 0);
    const flat = Object.values(extra.ground.flat).flat();
    ground = {
      MiB: +(bytes / 2 ** 20).toFixed(1),
      ...extra.ground.layers,
      flat: extra.ground.flat,
      flatCount: flat.length,
    };
    // check the by-owner count against the arrays' own (layers × size² × 4 × 4/3): they must agree
    const counted = extra.groundArrays / 2 ** 20;
    ground.ownerCountMiB = +counted.toFixed(1);
    if (Math.abs(counted - ground.MiB) > 0.2 + ground.MiB * 0.02)
      result.notes.push(`${name}: texture count by owner gives the ground arrays ${counted.toFixed(1)} MiB, the arrays say ${ground.MiB}`);
  }
  const v = {
    name,
    frame: stats(acc.iv),
    cpu: stats(acc.cpu),
    gpu: acc.gpu.length ? stats(acc.gpu) : undefined,
    frames: acc.iv.length,
    drawCalls: stats(acc.dc).mean,
    triangles: med(acc.tri) ?? extra.loadedTris,
    texMiB: +(extra.tex / 2 ** 20).toFixed(1),
    texPcMiB: +(extra.texPc / 2 ** 20).toFixed(1),
    chunks: extra.chunks,
    zoom: extra.zoom,
    tier: extra.tier,
    dpr: extra.dpr,
    pxPerM: extra.pxPerM,
    texOwners: extra.texOwners,
    ground,
  };
  result.views.push(v);
  log(
    `  ${name}: frame ${v.frame.mean} ms mean (p95 ${v.frame.p95}), cpu ${v.cpu.mean} ms${v.gpu ? `, gpu ${v.gpu.mean} ms` : ''}; ${v.drawCalls} draws, ${v.triangles} tris; textures ${v.texMiB} MiB` +
      (ground ? `; ground arrays ${ground.MiB} MiB, paving ${ground.paving?.colour ?? 0} layers, ${ground.flatCount} flat` : ''),
  );
  return v;
}

/** Every loaded chunk rebuilt once, each build timed (ms of work, however many frames it was sliced over). */
async function rebuildAll(scene) {
  await page.evaluate(() => {
    const c = window.solarbloom.chunks;
    c.__builds.length = 0;
    c.markAll();
  });
  await settle(500);
  const b = await page.evaluate(() => [...window.solarbloom.chunks.__builds]);
  const s = stats(b);
  const r = {
    scene,
    chunks: b.length,
    med: s.med,
    p95: s.p95,
    max: b.length ? +Math.max(...b).toFixed(2) : null,
    total: +b.reduce((n, x) => n + x, 0).toFixed(1),
  };
  result.rebuilds.push(r);
  log(`  rebuild ${scene}: ${r.chunks} chunks, ${r.med} ms median, ${r.p95} p95, ${r.max} max, ${r.total} ms in all`);
}

/** Opens every area (revealed, unsealed), so laying and the camera aren't stopped by fog. */
async function openAll() {
  return page.evaluate(() => {
    const s = window.solarbloom.sim;
    // every area round the start (the save only lists the ones met so far): the area of each chunk within 10
    // chunks (160 squares) of Bloombot, the open sea left out
    const found = new Set(Object.keys(s.state.areas));
    const c0x = Math.floor(window.solarbloom.bot.pose.x / 16),
      c0z = Math.floor(window.solarbloom.bot.pose.z / 16);
    for (let cz = c0z - 10; cz <= c0z + 10; cz++)
      for (let cx = c0x - 10; cx <= c0x + 10; cx++)
        try {
          found.add(s.areas.map.areaOfChunk(cx, cz));
        } catch {}
    const ids = [...found].filter((id) => id && id !== 'sea');
    window.__areaIds = ids;
    for (const id of ids) {
      s.areas.reveal(id);
      if (s.state.areas[id]) s.state.areas[id].sealed = false;
    }
    window.solarbloom.chunks.markAll();
    return ids.length;
  });
}

/**
 * Places boxes on open ground, nearest `near` first, each where every square of it can take `what` (a style id, or
 * on an older build its Footpath or Grass), a square apart from each other and from `taken` ([x0, z0, x1, z1]).
 * Returns each box's corner (null where none fits) and adds the boxes to `taken`. The Old City is mostly paving and
 * water, so a scene is laid where a player could lay it: on the dead ground between.
 */
async function spots(boxes, near, taken) {
  const r = await page.evaluate(
    ([boxes, near, taken]) => {
      const g = window.solarbloom;
      const p = g.sim.paths;
      const epic = !!g.groundPerf;
      const as = (what) => (epic ? what : /grass/.test(what) ? 'grass' : 'footpath');
      const memo = new Map();
      const ok = (x, z, what) => {
        const k = `${x},${z},${what}`;
        let v = memo.get(k);
        if (v === undefined) memo.set(k, (v = p.layProblem(as(what), 'g', x, z) === undefined));
        return v;
      };
      const clash = (x0, z0, w, h) => taken.some(([a, b, c, d]) => x0 - 1 < c && x0 + w + 1 > a && z0 - 1 < d && z0 + h + 1 > b);
      const out = [];
      for (const { w, h, what } of boxes) {
        let found = null;
        search: for (let r = 0; r < 160; r++)
          for (let dz = -r; dz <= r; dz++)
            for (let dx = -r; dx <= r; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
              const x0 = near[0] + dx,
                z0 = near[1] + dz;
              if (clash(x0, z0, w, h)) continue;
              let good = true;
              for (let z = z0; z < z0 + h && good; z++) for (let x = x0; x < x0 + w && good; x++) good = ok(x, z, what);
              if (good) {
                found = [x0, z0];
                break search;
              }
            }
        if (found) taken.push([found[0], found[1], found[0] + w, found[1] + h]);
        out.push(found);
      }
      return { out, taken };
    },
    [boxes, near, taken],
  );
  taken.splice(0, taken.length, ...r.taken);
  return r.out;
}

/** The middle of some boxes ([x0, z0, x1, z1]). */
const middle = (boxes) => {
  const xs = boxes.flatMap((b) => [b[0], b[2]]),
    zs = boxes.flatMap((b) => [b[1], b[3]]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
};

/**
 * Lays a list of [x, z, kind-or-style] squares (an older build gets Footpath for every paving, sand and soil style
 * and Grass for grass). Returns { laid, failed }.
 */
async function lay(cells) {
  return page.evaluate((cells) => {
    const g = window.solarbloom;
    const p = g.sim.paths;
    const gp = g.groundPerf?.();
    const type = new Map(gp?.styles.map((s) => [s.id, s.type]) ?? []);
    let laid = 0;
    let failed = 0;
    for (const [x, z, what, dir] of cells) {
      const t = gp ? type.get(what) : undefined;
      const id = gp ? what : what === 'grass' || type.get(what) === 'grass' || what.startsWith('grass') ? 'grass' : 'footpath';
      const ok = gp ? p.lay(id, 'g', x, z, dir ?? 'x') : p.lay(id, 'g', x, z);
      if (ok) {
        laid++;
        const q = g.sim.grid.get('g', x, z);
        if (q) g.chunks.markTile(q);
      } else failed++;
      void t;
    }
    return { laid, failed };
  }, cells);
}

/** The catalogue (an older build: the one Footpath and Grass it has). */
async function catalogue() {
  return page.evaluate(() => window.solarbloom.groundPerf?.().styles ?? null);
}

try {
  // ── a new game ──
  const t0 = Date.now();
  await startGame(page, base, {
    slot: SLOT,
    query: `gfx=${GFX}`,
    settings: { uiScale: 100 },
  });
  result.firstLoadMs = Date.now() - t0;
  const env = await setup();
  result.gpu = await rendererOf(page);
  result.build =
    (await page.evaluate(() => document.querySelector('meta[name="build"]')?.content ?? '')) || (env.epic ? 'ground epic' : 'before the ground epic');
  result.env = env;
  log(`${result.build}: ${JSON.stringify(env)} on ${result.gpu}`);
  if (/swiftshader/i.test(result.gpu)) result.notes.push('drawn in software: these numbers mean nothing');
  const start = await page.evaluate(() => ({
    x: window.solarbloom.bot.pose.x,
    z: window.solarbloom.bot.pose.z,
  }));

  // ── 1. the park ──
  log('park');
  await view(start.x, start.z, Math.PI, FOLLOW);
  await measure('park');
  await rebuildAll('park');

  const areaCount = await openAll();
  log(`opened ${areaCount} areas`);
  await settle();

  // ── 2. a big laid area ──
  const styles = await catalogue();
  const of = (type) => (styles ? styles.filter((s) => s.type === type).map((s) => s.id) : [type === 'grass' ? 'grass' : 'footpath']);
  const paving = of('paving');
  const pick = (list, n) => Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n) % list.length]);
  const near = [Math.round(start.x), Math.round(start.z)];
  const taken = [];
  // six paths, 2 wide and 16 long, in six paving styles; a sand patch, a farm bed (edged) and a grass patch, 5 × 5
  const laidBoxes = [
    ...pick(paving, 6).map((what) => ({ w: 16, h: 2, what })),
    { w: 5, h: 5, what: of('sand')[0] },
    { w: 5, h: 5, what: of('soil')[0] },
    { w: 5, h: 5, what: of('grass')[0] },
  ];
  const at = await spots(laidBoxes, near, taken);
  const laidCells = [];
  laidBoxes.forEach((b, i) => {
    if (!at[i]) return result.notes.push(`laid scene: no room for ${b.what} ${b.w} × ${b.h}`);
    for (let z = 0; z < b.h; z++) for (let x = 0; x < b.w; x++) laidCells.push([at[i][0] + x, at[i][1] + z, b.what]);
  });
  const la = await lay(laidCells);
  log(`laid scene: ${la.laid} squares laid, ${la.failed} failed, in ${at.filter(Boolean).length} of ${laidBoxes.length} places`);
  result.laidScene = { at, ...la };
  // the farm bed's edging, brick, two courses high (the epic's build only)
  const bed = at[7];
  if (styles && bed) {
    const e = await page.evaluate(([x0, z0]) => {
      const s = window.solarbloom.sim;
      const edges = [];
      for (let x = x0; x < x0 + 5; x++) edges.push({ dir: 'h', x, z: z0 }, { dir: 'h', x, z: z0 + 5 });
      for (let z = z0; z < z0 + 5; z++) edges.push({ dir: 'v', x: x0, z }, { dir: 'v', x: x0 + 5, z });
      const r = s.edging.layMany('brick', 2, 'g', edges);
      window.solarbloom.chunks.markAll();
      return { done: r.done.length, why: r.why };
    }, bed);
    log(`  edging: ${e.done} of 20 edges${e.why ? ` (${e.why})` : ''}`);
    result.laidScene.edging = e;
  }
  const laidMid = middle(taken);
  result.laidScene.middle = laidMid;
  log('laid');
  await view(laidMid[0], laidMid[1] + 8, -Math.PI / 2, FOLLOW);
  await measure('laid');
  await view(laidMid[0], laidMid[1] + 4, -Math.PI / 2, CLOSE);
  await measure('laid-close');
  await view(laidMid[0], laidMid[1] + 4, -Math.PI / 2, WIDE);
  await measure('laid-wide');
  await rebuildAll('laid');

  // ── laying: one square, a dragged run of 20, a filled 10 × 10 ──
  const style = paving[Math.min(3, paving.length - 1)];
  const [one, drag] = await spots(
    [
      { w: 1, h: 1, what: style },
      { w: 20, h: 1, what: style },
    ],
    near,
    taken,
  );
  // the biggest square fill the dead ground has room for, 10 × 10 down to 6 × 6 (the same on every build: same seed)
  let fill = null,
    fn = 10;
  for (; fn >= 6 && !fill; fn -= 2) [fill] = await spots([{ w: fn, h: fn, what: style }], near, taken);
  fn += 2;
  const runs = [
    one && { what: 'one square', at: one, cells: [[one[0], one[1], style]] },
    drag && {
      what: 'drag of 20',
      at: drag,
      cells: Array.from({ length: 20 }, (_, i) => [drag[0] + i, drag[1], style, 'x']),
    },
    fill && {
      what: `fill ${fn} × ${fn}`,
      at: fill,
      cells: Array.from({ length: fn * fn }, (_, i) => [fill[0] + (i % fn), fill[1] + Math.floor(i / fn), style]),
    },
  ];
  for (const r of runs) {
    if (!r) {
      result.notes.push('no room for one of the laying runs');
      continue;
    }
    await view(r.at[0] + 0.5, r.at[1] + 8, -Math.PI / 2, FOLLOW);
    // three times over (laid, timed, lifted again): one lay is a handful of frames, too few to trust alone
    const reps = [];
    for (let rep = 0; rep < 3; rep++) {
      await page.evaluate(() => (window.solarbloom.chunks.__builds.length = 0));
      const done = await page.evaluate(async (cells) => {
        const g = window.solarbloom;
        const p = g.sim.paths;
        const epic = !!g.groundPerf;
        const iv = [];
        let last = performance.now();
        const onFe = () => {
          const now = performance.now();
          iv.push(now - last);
          last = now;
        };
        g.app.on('frameend', onFe);
        const t0 = performance.now();
        let n = 0;
        for (const [x, z, id, dir] of cells) {
          if (epic ? p.lay(id, 'g', x, z, dir ?? 'x') : p.lay('footpath', 'g', x, z)) {
            n++;
            g.chunks.markTile(g.sim.grid.get('g', x, z));
          }
        }
        const layMs = performance.now() - t0;
        await new Promise((res) => {
          const tick = () => (g.chunks.pending === 0 && !g.chunks.job ? res() : requestAnimationFrame(tick));
          requestAnimationFrame(tick);
        });
        const settleMs = performance.now() - t0;
        g.app.off('frameend', onFe);
        return {
          n,
          layMs: +layMs.toFixed(2),
          settleMs: +settleMs.toFixed(1),
          worstFrame: +Math.max(0, ...iv).toFixed(1),
          frames: iv.length,
          rebuildMs: +g.chunks.__builds.reduce((a, b) => a + b, 0).toFixed(1),
          chunks: g.chunks.__builds.length,
        };
      }, r.cells);
      reps.push(done);
      log(
        `  ${r.what} (${rep + 1}): ${done.n} laid in ${done.layMs} ms; built after ${done.settleMs} ms (${done.frames} frames, worst ${done.worstFrame} ms); ${done.chunks} chunk builds, ${done.rebuildMs} ms of work`,
      );
      // lifted again for the next time round
      await page.evaluate((cells) => {
        const g = window.solarbloom;
        for (const [x, z] of cells) if (g.sim.paths.lift(x, z)) g.chunks.markTile(g.sim.grid.get('g', x, z));
      }, r.cells);
      await settle(800);
    }
    const mean = (k) => +(reps.reduce((n, d) => n + d[k], 0) / reps.length).toFixed(1);
    result.laying.push({
      what: r.what,
      n: reps[0].n,
      layMs: mean('layMs'),
      settleMs: mean('settleMs'),
      worstFrame: mean('worstFrame'),
      frames: mean('frames'),
      rebuildMs: mean('rebuildMs'),
      chunks: mean('chunks'),
      reps,
    });
  }

  // ── 3. every style, side by side: a 3 × 3 patch of each (an older build: 62 Footpath and 10 Grass patches) ──
  const every = styles ? styles.map((s) => s.id) : Array.from({ length: 72 }, (_, i) => (i >= 62 ? 'grass' : 'footpath'));
  const before = taken.length;
  const everyAt = await spots(
    every.map((what) => ({ w: 3, h: 3, what })),
    near,
    taken,
  );
  const cells = [];
  every.forEach((id, i) => {
    if (!everyAt[i]) return;
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) cells.push([everyAt[i][0] + x, everyAt[i][1] + z, id]);
  });
  const le = await lay(cells);
  const placed = everyAt.filter(Boolean).length;
  log(`every style: ${placed} of ${every.length} patches placed; ${le.laid} squares laid, ${le.failed} failed`);
  result.everyScene = { styles: every.length, placed, ...le };
  const everyMid = middle(taken.slice(before));
  log('every');
  await view(everyMid[0], everyMid[1] + 8, -Math.PI / 2, FOLLOW);
  await measure('every');
  await view(everyMid[0], everyMid[1] + 4, -Math.PI / 2, WIDE);
  await measure('every-wide');
  await rebuildAll('every');

  // ── saving and loading (the game with every style laid: the most laid ground a save holds here) ──
  const sv = await page.evaluate(async (slot) => {
    const g = window.solarbloom;
    const t0 = performance.now();
    g.saveNow();
    const saveNowMs = performance.now() - t0;
    const t1 = performance.now();
    const data = await g.saver.serializeCompressed(g.sim.state);
    const compressMs = performance.now() - t1;
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.includes(String(slot))) bytes += (localStorage.getItem(k) ?? '').length * 2;
    }
    const size = typeof data === 'string' ? data.length : (data?.byteLength ?? data?.length ?? 0);
    return {
      saveNowMs: +saveNowMs.toFixed(1),
      compressMs: +compressMs.toFixed(1),
      compressedKiB: +(size / 1024).toFixed(1),
      saveKiB: +(bytes / 1024).toFixed(1),
    };
  }, SLOT);
  const tl = Date.now();
  await page.goto(`${base}/?slot=${SLOT}&gfx=${GFX}`, {
    waitUntil: 'domcontentloaded',
  });
  await waitForGame(page, 300_000);
  await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
  await page
    .waitForFunction(() => window.solarbloom.chunks.pending === 0, null, {
      timeout: 180_000,
    })
    .catch(() => {});
  sv.loadMs = Date.now() - tl;
  sv.laidAfterLoad = await page.evaluate(() => window.solarbloom.sim.paths.count());
  result.save = sv;
  log(`save: ${JSON.stringify(sv)}`);

  // ── a fresh game (the same seed) for the Old City, so the laid styles above don't take its layers ──
  await startGame(page, base, {
    slot: SLOT,
    query: `gfx=${GFX}`,
    settings: { uiScale: 100 },
  });
  await setup();
  log(`opened ${await openAll()} areas`);
  await settle();

  // ── 4. the Old Market, restored ──
  const restore = (ids) =>
    page.evaluate((ids) => {
      const g = window.solarbloom;
      const s = g.sim;
      let n = 0;
      for (const id of ids)
        for (const q of s.areas.tiles(id))
          if (q.ground !== 'restored' && !q.blocked && q.feature !== 'water') {
            s.restoration.complete(q, 'pulse', undefined, true);
            n++;
          }
      g.chunks.markAll();
      return n;
    }, ids);
  const landmarks = await page.evaluate(() => {
    const s = window.solarbloom.sim;
    return (window.__areaIds ?? Object.keys(s.state.areas)).map((id) => {
      const paved = s.areas.tiles(id).filter((q) => q.feature === 'paving').length;
      return { id, landmark: s.areas.info(id).landmark, paved };
    });
  });
  const market = landmarks.find((l) => l.id === 'oldMarket');
  if (market) {
    log(`market: ${await restore(['oldMarket'])} squares restored`);
    await view(market.landmark[0] + 1.5, market.landmark[1] + 7.5, -Math.PI / 2, FOLLOW);
    await measure('market');
    await rebuildAll('market');
  } else result.notes.push('no Old Market in this world');

  // ── 5. the whole Old City restored ──
  log(`city: ${await restore(landmarks.map((l) => l.id))} squares restored`);
  const paved = landmarks.filter((l) => l.paved >= 20).sort((a, b) => b.paved - a.paved);
  for (const l of paved.slice(0, 6)) {
    await view(l.landmark[0] + 1.5, l.landmark[1] + 7.5, -Math.PI / 2, FOLLOW);
    await measure(`city-${l.id}`);
  }
  if (market) {
    await view(market.landmark[0] + 1.5, market.landmark[1] + 7.5, -Math.PI / 2, WIDE);
    await measure('city-wide');
    // a restored city with a player's own garden in it: six paths in six more styles by the market
    const cityTaken = [];
    const cityBoxes = pick(
      paving.filter((id) => !/slab|setts|herringbone|terracotta|basketweave|slate|crazy|cobbles|stepping|decking/.test(id)),
      6,
    ).map((what) => ({ w: 12, h: 2, what }));
    const cityAt = await spots(cityBoxes, [Math.round(market.landmark[0]), Math.round(market.landmark[1])], cityTaken);
    const cityCells = [];
    cityBoxes.forEach((b, i) => {
      if (cityAt[i]) for (let z = 0; z < b.h; z++) for (let x = 0; x < b.w; x++) cityCells.push([cityAt[i][0] + x, cityAt[i][1] + z, b.what]);
    });
    const lc = await lay(cityCells);
    log(`city garden: ${lc.laid} squares laid in ${cityAt.filter(Boolean).length} paths`);
    const cm = cityTaken.length ? middle(cityTaken) : [market.landmark[0], market.landmark[1]];
    await view(cm[0], cm[1] + 8, -Math.PI / 2, FOLLOW);
    await measure('city-garden');
    await view(cm[0], cm[1] + 4, -Math.PI / 2, WIDE);
    await measure('city-garden-wide');
    await rebuildAll('city');
  }
} finally {
  if (out) writeFileSync(out, JSON.stringify(result, null, 2));
  if (out) log(`written to ${out}`);
  if (result.notes.length) log(`notes: ${result.notes.join('; ')}`);
  await browser.close();
  await server.close();
}
