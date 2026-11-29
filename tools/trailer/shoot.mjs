// Records the trailer's shots (tools/trailer/shots.mjs) as numbered frames, one folder a shot.
//   node tools/trailer/shoot.mjs <outDir> <width> <height> [shotId,shotId… | all]
// One game runs the shots in order, so later shots build on what earlier ones did to the world. A shot that is
// not asked for still runs its `setup` when it is marked `state` (it changes the world for the shots after it).
// PORT (default 4500) lets several run side by side; QUERY sets the graphics (default gfx=high).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { open, FPS } from './rig.mjs';
import { SHOTS, BEAT } from './shots.mjs';

const [out, w, h, pick = 'all'] = process.argv.slice(2);
const want = pick === 'all' ? undefined : new Set(pick.split(','));
const last = want ? Math.max(...SHOTS.map((s, i) => (want.has(s.id) ? i : -1))) : SHOTS.length - 1;
mkdirSync(out, { recursive: true });
const { page, errors, close } = await open({ port: Number(process.env.PORT) || 4500, width: Number(w), height: Number(h), query: process.env.QUERY ?? 'gfx=high', settings: { hints: false, noVistas: true } });
await page.evaluate(readFileSync(new URL('./page.js', import.meta.url), 'utf8'));
const HUD = '#toasts, .toast, #hud, #res, #obj, #minimap, #prompt, #dock, #buildbar, #buildStop, #fail, #loadWheel, .load-wheel';
await page.addStyleTag({ content: `${HUD.split(', ').map((s) => `body.clean ${s}`).join(', ')} { display: none !important; } #toasts, .toast, #obj, #minimap, #res, #prompt { display: none !important; }` });
const run = (src) => page.evaluate(`(async () => { const g = window.solarbloom, s = g.sim, T = window.T; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); ${src} })()`);
// the page-side frame hooks: __each(i, n, st) before each frame; the trailer's clock stands still between shots
await page.evaluate(() => {
  window.__st = {};
  window.__frame = (src) => (window.__each = (0, eval)(`(${src})`));
});

for (let k = 0; k <= last; k++) {
  const shot = SHOTS[k];
  const on = !want || want.has(shot.id);
  if (!on && !shot.state) continue;
  const t0 = Date.now();
  try {
    await page.evaluate((clean) => {
      window.__free();
      document.body.classList.toggle('clean', clean);
    }, !shot.hud);
    if (shot.setup) {
      const r = await run(shot.setup);
      if (r !== undefined) console.log(`${shot.id} setup:`, JSON.stringify(r));
    }
    if (shot.node) await shot.node(page);
    if (!on) {
      // a state shot that is not being recorded still plays its frames' effects on the world, without drawing
      if (shot.each && shot.replay) {
        await page.evaluate(([src, n]) => {
          const g = window.solarbloom;
          window.__frame(src);
          window.__st = {};
          for (let i = 0; i < n; i++) window.__each(i, n, window.__st);
        }, [shot.each, Math.round(shot.beats * BEAT)]);
        if (shot.after) await run(shot.after);
      }
      console.log(`${shot.id}: set up (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      continue;
    }
    const n = Math.round(shot.beats * BEAT);
    const dir = `${out}/${shot.id}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await page.evaluate((src) => {
      window.__frame(src);
      window.__st = {};
      window.__manual = true;
    }, shot.each ?? '() => {}');
    await page.waitForTimeout(400);
    // a few frames run before the first one kept, so the camera and the light are where the shot starts
    for (let i = -(shot.lead ?? 4); i < n; i++) {
      const cue = shot.cues?.[i];
      if (cue) await cue(page);
      await page.evaluate(([i, n, ms]) => {
        window.__each(Math.max(0, i), n, window.__st);
        window.__step(ms);
      }, [i, n, 1000 / FPS]);
      if (i >= 0) await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, quality: 95 });
    }
    await page.evaluate(() => window.__free());
    if (shot.after) await run(shot.after);
    console.log(`${shot.id}: ${n} frames (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  } catch (e) {
    console.log(`${shot.id}: FAILED ${String(e).slice(0, 500)}`);
    await page.evaluate(() => window.__free()).catch(() => {});
  }
}
if (errors.length) console.log('page errors:', [...new Set(errors)].slice(0, 6));
writeFileSync(`${out}/done-${process.env.PORT ?? 4500}.txt`, new Date().toISOString());
await close();
