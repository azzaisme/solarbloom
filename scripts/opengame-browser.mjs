// Run after npm run build. A disposable profile keeps the island check away from player saves.
import { preview } from 'vite';
import { chromium } from 'playwright';
import { statSync } from 'node:fs';
import { assessEvidence } from '../.agents/skills/opengame-verification/helpers/browser-evidence.mjs';

const server = await preview({ preview: { host: '127.0.0.1' }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
try {
  const unsupported = await browser.newPage();
  await unsupported.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args);
    };
  });
  await unsupported.goto(base + '?slot=2&island=1');
  await unsupported.getByRole('heading', { name: 'Solarbloom needs WebGL 2' }).waitFor();
  await unsupported.getByRole('button', { name: 'Try again' }).waitFor();
  console.log('Missing WebGL 2 shows recovery controls');
  await unsupported.close();
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  const requests = new Set();
  page.on('request', (r) => {
    if (!r.url().startsWith(base)) return;
    const path = new URL(r.url()).pathname.slice(1) || 'index.html';
    requests.add(path);
  });
  page.on('requestfailed', (r) => {
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(r.url());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  function report(stage) {
    const sizes = {};
    for (const path of requests) {
      const ext = path.split('.').pop();
      sizes[ext] = (sizes[ext] || 0) + statSync('dist/' + path).size;
    }
    console.log(
      stage,
      requests.size,
      sizes,
      Object.values(sizes).reduce((a, b) => a + b, 0),
      errors,
    );
  }
  await page.goto(base + '?title=1&intro=0');
  await page.locator('#tPress,#tPlay').first().waitFor();
  report('Title');
  if (await page.locator('#tPress').isVisible()) await page.click('#tPress');
  await page.click('#tSettings');
  await page.keyboard.press('Escape');
  await page.locator('#tPlay').waitFor();
  await page.goto(base + '?slot=2&gfx=low', { waitUntil: 'domcontentloaded' });
  const log = setInterval(() => report('Loading'), 30000);
  try {
    await page.waitForFunction(
      () => document.querySelector('#loading')?.hidden && window.solarbloom?.onScreen,
      undefined,
      { timeout: 300000 },
    );
  } finally {
    clearInterval(log);
    report('End of wait');
  }
  console.log('Island visible after ms', await page.evaluate(() => performance.now()));
  const overlaps = await page.evaluate(() => {
    const ids = ['obj', 'res', 'prompt', 'minimap'];
    const issues = [];
    for (const [i, id] of ids.entries()) {
      const rect = document.getElementById(id)?.getBoundingClientRect();
      if (!rect?.width || !rect.height) {
        issues.push('Missing ' + id);
        continue;
      }
      if (rect.top < 0 || rect.left < 0 || rect.bottom > innerHeight || rect.right > innerWidth)
        issues.push('Clipped ' + id);
      for (const other of ids.slice(i + 1)) {
        const b = document.getElementById(other)?.getBoundingClientRect();
        if (b && rect.right > b.left && rect.left < b.right && rect.bottom > b.top && rect.top < b.bottom)
          issues.push(id + ' covers ' + other);
      }
    }
    return issues;
  });
  console.log('Opening HUD', overlaps);
  if (overlaps.length) process.exitCode = 1;
  await page.screenshot({ path: process.env.OG_CAPTURE || '.opengame/island.png', timeout: 60000 });
  if ((await page.evaluate(() => window.solarbloom.sim.areas.map.gen)) !== 6) throw Error('Expected the redesigned island');
  const position = () =>
    page.evaluate(() => {
      const p = window.solarbloom.bot.pose;
      return [p.x, p.z];
    });
  const before = await position();
  await page.keyboard.down('w');
  const framesMs = await page.evaluate(async () => {
    const times = [];
    for (let i = 0; i < 31; i++) times.push(await new Promise(requestAnimationFrame));
    return times.slice(1).map((v, i) => v - times[i]);
  });
  await page.keyboard.up('w');
  const evidence = assessEvidence(
    { before, after: await position(), framesMs, pageErrors: errors },
    { movementMin: 0.1, frameP95MsMax: 1000 / 30 },
  );
  console.log(evidence);
  if (!evidence.ok) process.exitCode = 1;
} finally {
  await browser.close();
  server.httpServer.close();
}
