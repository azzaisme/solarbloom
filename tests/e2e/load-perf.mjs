// #960: how long the first load takes, stage by stage. A measuring tool, not a test: it isn't in the quick suite or CI.
//
// Each run starts Chromium on a brand-new profile (nothing cached: no HTTP cache, no GPU shader cache), opens a new
// game in slot 3 straight from the URL, and times the load from navigation to the loading screen fading: the page's
// own script, the game built (the "world" step), each loading step reaching full, the shader warm-up, every frame
// longer than 100 ms (and which step it fell in), and the time spent waiting on the GPU driver to link shader programs
// (getProgramParameter LINK_STATUS, where WebGL blocks until a program is ready). Then it loads the same page again
// in the same profile: the warm (second) load. The graphics driver keeps its own shader cache outside the profile,
// which no script can empty, so a "cold" run here is cold for Chromium and may be warmer for the driver.
//
// Build the game, then run it alone, through the heavy lock (numbers taken while another heavy job runs are noise):
//   npx vite build && bash ~/.solarbloom/heavy.sh "960: load perf" node tests/e2e/load-perf.mjs --out after.json
// Another build: ROOT=<that worktree> node tests/e2e/load-perf.mjs --out before.json
//
// Env: PORT (preview port, 4239), RUNS (cold + warm pairs, 2), SEED (run N plays the world of seed SEED + N - 1, so
// two builds load the same worlds; 960; `random` for the game's own pick), VIEWPORT (1600x900), HEADED=1 (a visible window),
// SHOTS=<dir> (screenshots 0, 1, 3, 10 and 30 s after the fade, first pair only: look for pop-in; skews the timings
// after the fade a little), PROFILE=1 (a CPU profile of the first cold load, printed: build with --minify false).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { browserArgs } from './lib/browser.mjs';

const require = createRequire(import.meta.url);
const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const out = flag('--out');
const runs = Number(process.env.RUNS) || 2;
const port = Number(process.env.PORT) || 4239;
const [vw, vh] = (process.env.VIEWPORT ?? '1600x900').split('x').map(Number);
const root = resolve(process.env.ROOT ?? '.');
const SEED = process.env.SEED ?? '960';

/** Runs in the page before any of its scripts: hooks WebGL and samples the load every frame. */
function probe() {
  const P = (window.__loadProbe = { frames: [], long: [], marks: {}, gl: { compiles: 0, links: 0, linkWaitMs: 0, linkWaits: 0 }, bar: [], callMs: {}, frameCalls: {} });
  const gl = P.gl;
  for (const proto of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) {
    if (!proto) continue;
    const cs = proto.compileShader;
    proto.compileShader = function (s) {
      gl.compiles++;
      return cs.call(this, s);
    };
    const lp = proto.linkProgram;
    proto.linkProgram = function (p) {
      gl.links++;
      return lp.call(this, p);
    };
    // the calls that can stall on the GPU process (uploads, read-backs, syncs): time spent in each, per frame
    for (const name of ['readPixels', 'getError', 'finish', 'clientWaitSync', 'getBufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D', 'generateMipmap', 'bufferData', 'bufferSubData', 'compileShader', 'linkProgram', 'createProgram', 'getShaderParameter', 'useProgram', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const f = proto[name];
      if (typeof f !== 'function') continue;
      proto[name] = function (...a) {
        const t = performance.now();
        try {
          return f.apply(this, a);
        } finally {
          const d = performance.now() - t;
          P.callMs[name] = (P.callMs[name] ?? 0) + d;
          P.frameCalls[name] = (P.frameCalls[name] ?? 0) + d;
        }
      };
    }
    const gpp = proto.getProgramParameter;
    proto.getProgramParameter = function (p, pname) {
      if (pname === 0x91b1) {
        // COMPLETION_STATUS_KHR: meant not to block, but each one is a round trip to the GPU process
        const t = performance.now();
        try {
          return gpp.call(this, p, pname);
        } finally {
          const d = performance.now() - t;
          P.callMs.completionStatus = (P.callMs.completionStatus ?? 0) + d;
          P.frameCalls.completionStatus = (P.frameCalls.completionStatus ?? 0) + d;
          gl.statusAsks = (gl.statusAsks ?? 0) + 1;
        }
      }
      if (pname !== 0x8b82) return gpp.call(this, p, pname); // LINK_STATUS: blocks until the program is linked
      const t = performance.now();
      const r = gpp.call(this, p, pname);
      const d = performance.now() - t;
      gl.linkWaitMs += d;
      gl.linkWaits++;
      // a slow one: note what it is (its #defines and the names it declares), to find the material
      if (d > 300) {
        const src = (this.getAttachedShaders(p) ?? []).map((sh) => this.getShaderSource(sh) ?? '');
        const all = src.join('\n');
        const defs = [...new Set(all.match(/^\s*#define\s+\w+/gm) ?? [])].map((x) => x.trim().slice(8));
        const uniforms = [...new Set(all.match(/uniform\s+\w+\s+\w+/g) ?? [])].map((x) => x.split(/\s+/)[2]);
        (P.slowLinks ??= []).push({ at: Math.round(t), ms: Math.round(d), defs: defs.join(' '), uniforms: uniforms.join(' '), len: src.map((x) => x.length) });
      }
      return r;
    };
  }
  const mark = (k) => {
    if (P.marks[k] === undefined) P.marks[k] = Math.round(performance.now());
  };
  let last = performance.now();
  let lastWait = 0;
  let stage = 'page';
  const tick = () => {
    const now = performance.now();
    const gap = now - last;
    const g = window.solarbloom;
    const ld = document.getElementById('loading');
    if (ld && !ld.hidden) mark('loadingShown');
    if (g) {
      mark('gameBuilt');
      try {
        g.pause?.clear?.('blur');
      } catch {}
      let s;
      try {
        s = g.loadSteps();
      } catch {}
      if (s) {
        for (const k of ['models', 'world', 'view', 'shaders']) if (s[k] >= 1) mark(k);
        stage = ['models', 'view', 'shaders'].find((k) => s[k] < 1) ?? 'fading';
      }
      const w = g.warmup;
      if (w && w.state !== 'idle') mark('warmupStart');
      if (w && w.state === 'done') mark('warmupDone');
      // #960: how many shaders the warm-up still waits for, frame by frame (only when it changes)
      if (w && w.state === 'running' && typeof w.linking === 'number') {
        const n = w.linking;
        if (!P.waiting?.length || P.waiting[P.waiting.length - 1][1] !== n) (P.waiting ??= []).push([Math.round(now), n]);
      }
      if (w && P.marks.faded !== undefined && w.parallel === false) mark('parallelEnd'); // #960: draws wait for shaders again
    }
    const bar = ld?.querySelector('.ld-bar')?.getAttribute('aria-valuenow');
    if (bar !== undefined && bar !== null && (!P.bar.length || P.bar[P.bar.length - 1][1] !== Number(bar))) P.bar.push([Math.round(now), Number(bar)]);
    if (gap > 100) {
      const top = Object.entries(P.frameCalls).sort((x, y) => y[1] - x[1]).slice(0, 3).filter(([, ms]) => ms >= 20).map(([k, ms]) => `${k} ${Math.round(ms)}`);
      P.long.push({ at: Math.round(last), ms: Math.round(gap), stage, linkWaitMs: Math.round(gl.linkWaitMs - lastWait), calls: top.join(', '), pending: g?.chunks?.pending });
    }
    P.frameCalls = {};
    lastWait = gl.linkWaitMs;
    P.frames.push([Math.round(now), Math.round(gap)]);
    last = now;
    if (ld?.classList.contains('gone') && g?.bot) {
      mark('faded');
      // the first 30 s of play: keep counting long frames (hitches after the fade)
      if (now - P.marks.faded > 30_000) return void mark('end');
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function load(page, base, label) {
  // PROFILE=1: a CPU profile of the first cold load, up to the fade (build with --minify false for readable names)
  const cdp = process.env.PROFILE === '1' && label === 'cold 1' ? await page.context().newCDPSession(page) : undefined;
  if (cdp) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
  }
  await page.goto(`${base}/?slot=3&new=1`, { waitUntil: 'domcontentloaded', timeout: 300_000 });
  if (cdp) {
    await page.waitForFunction(() => window.__loadProbe?.marks.faded !== undefined, null, { timeout: 400_000, polling: 500 });
    const { profile } = await cdp.send('Profiler.stop');
    printProfile(profile);
  }
  // SHOTS=<dir>: screenshots of the first 30 s after the fade (pop-in), for the cold and warm loads of the first run
  if (process.env.SHOTS && label.endsWith(' 1')) {
    await page.waitForFunction(() => window.__loadProbe?.marks.faded !== undefined, null, { timeout: 400_000, polling: 50 });
    const t0 = Date.now();
    for (const at of [0, 1, 3, 10, 30]) {
      const wait = at * 1000 - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      await page.screenshot({ path: join(process.env.SHOTS, `${label.replace(' ', '-')}-${String(at).padStart(2, '0')}s.png`) });
    }
  }
  await page.waitForFunction(() => window.__loadProbe?.marks.end !== undefined, null, { timeout: 400_000, polling: 1000 });
  const r = await page.evaluate(() => {
    const P = window.__loadProbe;
    const res = performance.getEntriesByType('resource');
    const nav = performance.getEntriesByType('navigation')[0];
    const g = window.solarbloom;
    return {
      marks: P.marks,
      gl: P.gl,
      long: P.long,
      frames: P.frames,
      slowLinks: P.slowLinks ?? [],
      waiting: P.waiting ?? [],
      bar: P.bar,
      callMs: Object.fromEntries(Object.entries(P.callMs).map(([k, v]) => [k, Math.round(v)]).sort((x, y) => y[1] - x[1])),
      net: {
        files: res.length,
        mib: +(res.reduce((n, e) => n + (e.transferSize || 0), 0) / 1048576).toFixed(1),
        decodedMiB: +(res.reduce((n, e) => n + (e.decodedBodySize || 0), 0) / 1048576).toFixed(1),
        lastEnd: Math.round(Math.max(0, ...res.map((e) => e.responseEnd))),
        domContentLoaded: Math.round(nav?.domContentLoadedEventEnd ?? 0),
      },
      warming: g?.warmup?.warming,
    };
  });
  const m = r.marks;
  const before = r.long.filter((l) => l.at < m.faded);
  const after = r.long.filter((l) => l.at >= m.faded);
  for (const l of after) if (l.ms > 200) console.log(`         after the fade +${((l.at - m.faded) / 1000).toFixed(1)} s: ${l.ms} ms frame (${l.linkWaitMs} ms linking${l.pending ? `, ${l.pending} chunks to build` : ''}${l.calls ? `; WebGL: ${l.calls} ms` : ''})`);
  const pre = r.frames.filter(([t]) => t < m.faded).map(([, g]) => g).sort((x, y) => x - y);
  const summary = {
    label,
    frames: pre.length,
    medianFrame: pre[pre.length >> 1],
    total: m.faded,
    gameBuilt: m.gameBuilt,
    models: m.models,
    view: m.view,
    warmupStart: m.warmupStart,
    warmupDone: m.warmupDone,
    shaders: m.shaders,
    programs: r.gl.links,
    linkWaitMs: Math.round(r.gl.linkWaitMs),
    longBefore: before.length,
    worstBefore: Math.max(0, ...before.map((l) => l.ms)),
    longAfter: after.length,
    worstAfter: Math.max(0, ...after.map((l) => l.ms)),
    net: r.net,
  };
  console.log(
    `${label.padEnd(8)} faded ${(m.faded / 1000).toFixed(1)} s | built ${(m.gameBuilt / 1000).toFixed(1)} | models ${(m.models / 1000).toFixed(1)} | view ${(m.view / 1000).toFixed(1)} | warm-up ${(m.warmupStart / 1000).toFixed(1)}→${(m.warmupDone / 1000).toFixed(1)} | shaders ${(m.shaders / 1000).toFixed(1)}${m.parallelEnd ? ` (parallel links until ${(m.parallelEnd / 1000).toFixed(1)})` : ''} | ${r.gl.links} programs, ${(r.gl.linkWaitMs / 1000).toFixed(1)} s waiting on links, ${r.gl.statusAsks ?? 0} link-status asks (${((r.callMs.completionStatus ?? 0) / 1000).toFixed(1)} s) | long frames before fade ${before.length} (worst ${summary.worstBefore} ms), in the 30 s after ${after.length} (worst ${summary.worstAfter} ms) | ${pre.length} frames, median ${pre[pre.length >> 1]} ms | ${r.net.files} files ${r.net.mib} MiB`,
  );
  for (const l of r.long.filter((x) => x.ms > 500)) console.log(`         ${(l.at / 1000).toFixed(1)} s  ${l.ms} ms frame in "${l.stage}"  (${l.linkWaitMs} ms of it linking shaders${l.pending ? `; ${l.pending} chunks to build` : ''}${l.calls ? `; WebGL: ${l.calls} ms` : ''})`);
  for (const l of r.slowLinks) console.log(`         slow link at ${(l.at / 1000).toFixed(1)} s: ${l.ms} ms, sources ${l.len.join('+')} chars
           defines: ${l.defs.slice(0, 900)}
           uniforms: ${l.uniforms.slice(0, 900)}`);
  if (r.waiting.length) console.log(`         warm-up waiting on: ${r.waiting.map(([t, n]) => `${(t / 1000).toFixed(1)}s:${n}`).join(' ')}`);
  const until = Object.entries(r.callMs).slice(0, 6).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)} s`).join(', ');
  console.log(`         WebGL calls, whole run: ${until}`);
  return { summary, detail: r };
}

/** The functions that took the most time themselves, and the most time with what they called (top 25 each). */
function printProfile(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (dt[i] ?? 0)));
  const key = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  const selfBy = new Map();
  for (const [id, us] of self) {
    const k = key(byId.get(id));
    selfBy.set(k, (selfBy.get(k) ?? 0) + us);
  }
  // total: a node's own time plus its children's, counted once per function on each stack
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const total = new Map();
  for (const [id, us] of self) {
    const seen = new Set();
    for (let at = id; at !== undefined; at = parent.get(at)) {
      const k = key(byId.get(at));
      if (seen.has(k)) continue;
      seen.add(k);
      total.set(k, (total.get(k) ?? 0) + us);
    }
  }
  const show = (m, title) => {
    console.log(`  ${title}`);
    for (const [k, us] of [...m].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`    ${(us / 1e6).toFixed(2).padStart(6)} s  ${k}`);
  };
  show(selfBy, 'CPU profile, self time:');
  show(total, 'CPU profile, total time:');
}

const server = await preview({ root, preview: { port, strictPort: true }, logLevel: 'silent' });
const base = `http://localhost:${port}`;
const { chromium } = require('playwright');
const results = [];
for (let i = 0; i < runs; i++) {
  const dir = mkdtempSync(join(tmpdir(), 'sb-load-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    executablePath: process.env.CHROME || process.env.CHROME_PATH || undefined,
    headless: process.env.HEADED !== '1',
    viewport: { width: vw, height: vh },
    args: browserArgs(),
  });
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    page.on('pageerror', (e) => console.log('page error:', e.message));
    await page.addInitScript(probe);
    // each run its own world (a new game picks one at random), but the same worlds on every build: SEED + run
    const seed = SEED === 'random' ? undefined : Number(SEED) + i;
    if (seed !== undefined)
      await page.addInitScript((seed) => {
        let s = seed;
        Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
      }, seed);
    console.log(`run ${i + 1}: ${seed === undefined ? 'a random world' : `seed ${seed}`}`);
    results.push({ seed, ...(await load(page, base, `cold ${i + 1}`)) });
    results.push({ seed, ...(await load(page, base, `warm ${i + 1}`)) });
  } finally {
    await ctx.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
await server.close();
if (out) writeFileSync(out, JSON.stringify({ root, runs: results }, null, 1));
