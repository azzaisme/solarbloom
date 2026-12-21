// Renders an intro panel's 3D set (tools/intro-sets) at 1920 × 1200: the whole frame and, with --layers, each depth
// layer as a transparent PNG. The renders are the underpainting for the klad paint-over
// (assets/tools/klad_intro_panels.sh); they are not shipped themselves.
//
//   node tools/intro-sets/shoot.mjs <1-4> [--layers]
//
// Writes assets/raw/story/panels/renders/panel-<n>.png and panel-<n>-<layer>.png. One heavy job: run it through
// ~/.solarbloom/heavy.sh. It serves the repo with Vite's dev server and renders in Chromium with the GPU.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const panel = process.argv[2] ?? '3';
const layers = process.argv.includes('--layers');
const qi = process.argv.indexOf('--q');
const query = qi > 0 ? `?${process.argv[qi + 1]}` : '';
const tag = qi > 0 ? `-${process.argv[qi + 1].replace(/[^a-z0-9]+/gi, '_')}` : '';
const out = 'assets/raw/story/panels/renders';
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 4217, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1200 } });
  page.on('pageerror', (e) => console.error('page error:', e));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text());
  });
  await page.goto(`http://localhost:4217/tools/intro-sets/index.html${query}`, { waitUntil: 'domcontentloaded', timeout: 240_000 });
  await page.waitForFunction(() => 'renderPanel' in window, null, { timeout: 240_000 });
  const r = await page.evaluate(async ([id, l]) => window.renderPanel(id, { layers: l }), [panel, layers]);
  const save = (name, url) => writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  if (r.debug) console.log(JSON.stringify(r.debug));
  save(`panel-${panel}${tag}`, r.full);
  for (const [k, v] of Object.entries(r.layers)) save(`panel-${panel}-${k}`, v);
  console.log(`saved panel ${panel}${layers ? ` and ${Object.keys(r.layers).length} layers` : ''} to ${out}`);
} finally {
  await browser.close();
  await server.close();
}
