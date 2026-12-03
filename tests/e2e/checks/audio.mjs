// Phase 8 (A04, A09): the sound of restoration, in the real game. A new garden: dead ground has only the thin wind and
// no music; restored ground around bloombot brings the local soundscape up (leaves, meadow, birds) and the music after
// its opening rest, while the wind steps back; walking back into the wasteland fades life behind; a 50-bloom chain over
// a landmark stays within the voice pool and never clips; a hidden page goes quiet.
// Sound runs on real time, so these checks listen in real time (the stages are measured once and shared by the checks
// that read them; a check on its own measures what it needs). The final output, after the limiter, is recorded to
// docs/audio/captures/dead-to-living.webm with the sound-state log in dead-to-living.json.
import { mkdirSync, writeFileSync } from 'node:fs';

const CAPTURES = 'docs/audio/captures';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (t) => t.run(() => window.__audio());

/** Average output RMS (dB), the loudest peak and the last snapshot, over `ms`. */
async function listen(t, ms) {
  const n = Math.max(1, Math.round(ms / 250));
  let sum = 0;
  let peak = -120;
  for (let i = 0; i < n; i++) {
    await wait(250);
    const o = await t.run(() => window.__audio().out);
    sum += Math.pow(10, o.rms / 10);
    peak = Math.max(peak, o.peak);
  }
  return { rms: 10 * Math.log10(sum / n), peak, snap: await snap(t) };
}

/** 1. Dead ground, before anything is restored. */
async function dead(t) {
  if (!t.state.dead) {
    if (t.state.restored) t.fail('the ground round bloombot is already restored');
    t.state.dead = await listen(t, 9000);
    t.log('dead:', t.state.dead.snap.stage, JSON.stringify(t.state.dead.snap.beds), `${t.state.dead.rms.toFixed(1)} dB`, t.state.dead.snap.music);
  }
  return t.state.dead;
}

/** 2. Everything within 13 tiles of bloombot restored, fully grown: 4 s in, then 14 s of listening. */
async function alive(t) {
  if (!t.state.alive) {
    await dead(t);
    const n = await t.run(() => {
      const g = window.solarbloom;
      const p = g.bot.pose;
      let n = 0;
      for (let dz = -13; dz <= 13; dz++)
        for (let dx = -13; dx <= 13; dx++) {
          const tile = g.sim.grid.get(p.roofId, Math.floor(p.x) + dx, Math.floor(p.z) + dz);
          if (!tile || tile.blocked || tile.occupantId) continue;
          if (tile.ground !== 'restored') g.sim.restoration.complete(tile, 'drone', undefined, true);
          tile.bloom = 3;
          n++;
        }
      g.sfx.at(g.bot.pose && { x: p.x, y: 0, z: p.z }, (q) => q.restored(0));
      return n;
    });
    t.state.restored = true;
    t.log(`restored ${n} tiles round bloombot`);
    await wait(4000);
    t.state.early = await snap(t);
    t.state.alive = await listen(t, 14000);
    t.log('alive:', t.state.alive.snap.stage, JSON.stringify(t.state.alive.snap.beds), `${t.state.alive.rms.toFixed(1)} dB`, t.state.alive.snap.music);
  }
  return t.state.alive;
}

/** 3. Back into the wasteland, 60 tiles away on dead ground: 2 s in, then 12 s of listening. */
async function away(t) {
  if (!t.state.away) {
    await alive(t);
    const found = await t.run(() => {
      const g = window.solarbloom;
      const p = g.bot.pose;
      for (const [dx, dz] of [[60, 0], [-60, 0], [0, 60], [0, -60], [45, 45], [-45, -45]]) {
        const x = p.x + dx;
        const z = p.z + dz;
        const tile = g.sim.grid.get(p.roofId, Math.floor(x), Math.floor(z));
        if (tile && !tile.blocked && tile.ground === 'polluted' && tile.feature !== 'water') {
          g.bot.teleport(p.roofId, x, z);
          return true;
        }
      }
      return false;
    });
    if (!found) t.fail('found no dead ground to walk back into');
    await wait(2000);
    const mid = await snap(t);
    const back = await listen(t, 12000);
    t.log('wasteland again:', back.snap.stage, JSON.stringify(back.snap.beds), back.snap.music);
    t.state.away = { mid, back };
  }
  return t.state.away;
}

/** 4. A 50-bloom chain over a landmark cue. */
async function stress(t) {
  if (!t.state.stress) {
    t.state.stress = await t.run(async () => {
      const s = window.solarbloom.sfx;
      const v = s.director.voices;
      // the pool's own rule (src/audio/AudioMath.ts VoiceLimiter.admit): once it is full, only sounds of priority 4 and
      // up (events, the cat, the interface, building, restoring) still start; the rest wait
      const low = () => v.total - Object.entries(v.rules).reduce((a, [fam, r]) => a + (r.priority >= 4 ? v.count(fam) : 0), 0);
      s.landmark();
      let maxVoices = 0;
      let maxLow = 0;
      let peak = -120;
      for (let i = 1; i <= 50; i++) {
        s.bloom(i);
        if (i % 3 === 0) s.coin();
        s.drone('restorer');
        await new Promise((r) => setTimeout(r, 40));
        const d = window.__audio();
        maxVoices = Math.max(maxVoices, d.voices);
        maxLow = Math.max(maxLow, low());
        peak = Math.max(peak, d.out.peak);
      }
      s.chainEnd(50);
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        peak = Math.max(peak, window.__audio().out.peak);
      }
      return { maxVoices, maxLow, pool: v.maxVoices, peak };
    });
    t.log('stress:', JSON.stringify(t.state.stress));
  }
  return t.state.stress;
}

/** Starts recording the final output and a sound-state log twice a second. */
const record = (t) =>
  t.run(() => {
    const s = window.solarbloom.sfx.director.captureStream();
    const rec = new MediaRecorder(s, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 96000 });
    window.__chunks = [];
    rec.ondataavailable = (e) => window.__chunks.push(e.data);
    rec.start(1000);
    window.__rec = rec;
    window.__log = [];
    window.__logT = setInterval(() => {
      const d = window.__audio();
      window.__log.push({ t: +(performance.now() / 1000).toFixed(1), stage: d.stage, life: +d.area.life.toFixed(3), beds: Object.fromEntries(Object.entries(d.beds).map(([k, v]) => [k, +v.toFixed(3)])), music: d.music, rms: +d.out.rms.toFixed(1), peak: +d.out.peak.toFixed(1), voices: d.voices, wildlife: d.wildlife[0] });
    }, 500);
  });

const LONG = 150_000;

export default {
  topic: 'audio',
  about: 'The sound of restoration: wind over dead ground, life and music over restored ground, capped and unclipped.',
  areas: ['audio'],
  query: 'audiodebug&gfx=low',
  setup: async (t) => {
    const { page } = t;
    await page.waitForFunction(() => window.solarbloom.loadSteps?.().models === 1, null, { timeout: 120_000, polling: 500 });
    await t.settle(1500);
    t.state.before = (await snap(t)).state; // before any gesture
    await page.mouse.click(640, 400);
    await page.waitForFunction(() => window.__audio().state === 'running', null, { polling: 500, timeout: 30_000 });
    await record(t);
  },
  checks: {
    'no sound before the first gesture': (t) => t.expect(t.state.before === 'locked', `the audio was ${t.state.before} before any gesture`),
    'the start is barren': async (t) => {
      const d = await dead(t);
      t.expect(d.snap.stage === 'barren' || d.snap.area.life < 0.12, `stage ${d.snap.stage}, life ${d.snap.area.life.toFixed(2)}`);
    },
    'a thin wind blows over dead ground': async (t) => {
      const d = await dead(t);
      t.expect(d.snap.beds.wind > 0.05, `wind ${d.snap.beds.wind}`);
    },
    'no garden sounds over dead ground': async (t) => {
      const d = await dead(t);
      t.expect(d.snap.beds.leaves + d.snap.beds.meadow + d.snap.beds.night < 0.02, `beds ${JSON.stringify(d.snap.beds)}`);
    },
    'no music before anything is restored': async (t) => {
      const d = await dead(t);
      t.expect(!/\(/.test(d.snap.music) || !d.snap.restoredOnce, `music ${d.snap.music}`);
    },
    'life returns gradually after restoring, not in a jump': {
      timeout: LONG,
      run: async (t) => {
        await alive(t);
        t.expect(t.state.early.area.life < 0.85, `after 4 s life was already ${t.state.early.area.life.toFixed(2)}`);
      },
    },
    'the restored patch sounds alive': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(a.snap.area.life > 0.6, `life ${a.snap.area.life.toFixed(2)}, ${a.snap.stage}`);
      },
    },
    'leaves move in the restored ground': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(a.snap.beds.leaves > 0.08, `leaves ${a.snap.beds.leaves}`);
      },
    },
    'the dry wind steps back over restored ground': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(a.snap.beds.wind < t.state.dead.snap.beds.wind * 0.7, `wind ${t.state.dead.snap.beds.wind} -> ${a.snap.beds.wind}`);
      },
    },
    'living ground is audibly fuller than dead ground': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(a.rms > t.state.dead.rms + 3, `${t.state.dead.rms.toFixed(1)} -> ${a.rms.toFixed(1)} dB`);
      },
    },
    'the score begins after its opening rest': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(/\(\d+\/\d+ s\)/.test(a.snap.music), `music ${a.snap.music}`);
      },
    },
    'living ground is never a loud wall of sound': {
      timeout: LONG,
      run: async (t) => {
        const a = await alive(t);
        t.expect(a.rms < -14, `${a.rms.toFixed(1)} dB RMS`);
      },
    },
    'leaving, life fades behind rather than cutting off': {
      timeout: LONG,
      run: async (t) => {
        const w = await away(t);
        t.expect(w.mid.area.life > 0.2, `2 s later life was ${w.mid.area.life.toFixed(2)}`);
      },
    },
    'the wasteland is sparse again': {
      timeout: LONG,
      run: async (t) => {
        const w = await away(t);
        t.expect(w.back.snap.area.life < 0.15, `life ${w.back.snap.area.life.toFixed(2)}`);
      },
    },
    'the wind returns in the wasteland': {
      timeout: LONG,
      run: async (t) => {
        const w = await away(t);
        t.expect(w.back.snap.beds.wind > t.state.alive.snap.beds.wind, `wind ${t.state.alive.snap.beds.wind} -> ${w.back.snap.beds.wind}`);
      },
    },
    // The pool is 24 voices for everyday sounds; a sound that matters more (a landmark's cue, a restore) may still
    // start on a full pool by design (203504a0), so the old "never more than 24 in all" saw 25 at times.
    'a 50-bloom chain keeps its everyday sounds within the voice pool': async (t) => {
      const s = await stress(t);
      t.expect(s.maxLow <= s.pool, `${s.maxLow} everyday voices at once, over the pool of ${s.pool} (${s.maxVoices} in all)`);
    },
    'a 50-bloom chain over a landmark never clips': async (t) => {
      const s = await stress(t);
      t.expect(s.peak < -0.3, `peak ${s.peak.toFixed(1)} dBFS after the limiter`);
    },
    'a hidden page goes quiet': async (t) => {
      await t.run(() => {
        window.solarbloom.pause.set('hidden');
        window.solarbloom.pause.onReasons?.();
      });
      await wait(1500);
      const hidden = await snap(t);
      await t.run(() => {
        window.solarbloom.pause.clear('hidden');
        window.solarbloom.pause.onReasons?.();
      });
      t.expect(hidden.out.rms < -70, `${hidden.out.rms.toFixed(0)} dB while hidden`);
      await wait(3000); // it fades back in
    },
    'the recording of the final output is saved': async (t) => {
      if (!(await t.run(() => window.__log.length))) await wait(1500); // on its own: a second or so to record
      const { b64, log } = await t.run(async () => {
        clearInterval(window.__logT);
        await new Promise((r) => {
          window.__rec.onstop = r;
          window.__rec.stop();
        });
        const blob = new Blob(window.__chunks, { type: 'audio/webm' });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return { b64: btoa(s), log: window.__log };
      });
      mkdirSync(CAPTURES, { recursive: true });
      writeFileSync(`${CAPTURES}/dead-to-living.webm`, Buffer.from(b64, 'base64'));
      writeFileSync(`${CAPTURES}/dead-to-living.json`, JSON.stringify(log, null, 0).replace(/\},\{/g, '},\n{'));
      t.log(`capture: ${CAPTURES}/dead-to-living.webm (${((b64.length * 0.75) / 1024).toFixed(0)} KB), ${log.length} log rows`);
      t.expect(b64.length > 0 && log.length > 0, 'the recording is empty');
      await record(t); // recording again, for anything after
    },
  },
};
