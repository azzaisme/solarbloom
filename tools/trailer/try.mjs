// Tries trailer staging without recording: starts one game, then runs each step file given, in order. A step file
// is page-side JavaScript (an async function body with g, s and T in scope); a line `//shot name` in it is where
// a still is taken (the code is run up to each such line in turn). Stills go to <outDir>/<step>-<name>.jpg and
// each part's return value is printed.
//   node tools/trailer/try.mjs <outDir> <width> <height> <step.js>...
import { mkdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { open } from './rig.mjs';
const [out, w, h, ...steps] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { page, errors, close } = await open({ port: 4400 + (Number(process.env.SLOT) || 0), width: Number(w), height: Number(h), query: process.env.QUERY ?? 'gfx=high', settings: { hints: false, noVistas: true } });
await page.evaluate(readFileSync(new URL('./page.js', import.meta.url), 'utf8'));
await page.addStyleTag({ content: 'body.clean #toasts, body.clean .toast, body.clean #hud, body.clean #res, body.clean #obj, body.clean #minimap, body.clean #prompt, body.clean #dock { display: none !important; }' });
await page.evaluate(() => document.body.classList.add('clean'));
for (const file of steps) {
  const name = basename(file, '.js');
  const parts = readFileSync(file, 'utf8').split(/^\/\/shot (.*)$/m);
  for (let i = 0; i < parts.length; i += 2) {
    try {
      const r = await page.evaluate(`(async () => { const g = window.solarbloom, s = g.sim, T = window.T; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); ${parts[i]} })()`);
      if (r !== undefined) console.log(`${name}:`, JSON.stringify(r));
    } catch (e) {
      console.log(`${name}: FAILED`, String(e).slice(0, 600));
    }
    if (parts[i + 1]) {
      await page.screenshot({ path: `${out}/${name}-${parts[i + 1].trim()}.jpg`, quality: 82 });
      console.log(`  shot ${name}-${parts[i + 1].trim()}`);
    }
  }
}
if (errors.length) console.log('page errors:', errors.slice(0, 5));
await close();
