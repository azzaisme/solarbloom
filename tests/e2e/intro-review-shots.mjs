// #979: review shots of the intro. Each painted panel with its subtitles on (at 16:10, and panel 4 at 16:9 too), then
// the boat arrival's climb out of the boat at its beats (the first heave, the slip, over the rim, the landing, the walk)
// and the rise shot with its ducks. Plays a real new garden with its intro.
//   npm run build && GPU=1 node tests/e2e/intro-review-shots.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { waitForGame } from './lib/start-game.mjs';
import { launchBrowser } from './lib/browser.mjs';

const dir = process.argv[2] ?? 'docs/review/979-intro-panels';
mkdirSync(dir, { recursive: true });
const port = Number(process.env.PORT ?? 4239);
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
const base = `http://localhost:${port}`;

async function open(page) {
  await page.goto(`${base}/__blank`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}/?slot=1&new=1&intro=1`, { waitUntil: 'domcontentloaded' });
  await waitForGame(page);
  await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
}
const saying = (page, voice) =>
  page.waitForFunction((v) => {
    const r = window.solarbloom.story.runner.view;
    return r.kind === 'narration' && r.voice === v && (document.querySelector('#intro .in-sub p')?.textContent ?? '') !== '';
  }, voice, { timeout: 120_000, polling: 100 });

try {
  for (const [w, h, tag] of [
    [1280, 800, '16x10'],
    [1920, 1080, '16x9'],
  ]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.setDefaultTimeout(240_000);
    await open(page);
    for (const n of [1, 2, 3, 4]) {
      if (tag === '16x9' && n !== 4) continue;
      await saying(page, `V0${n}`);
      await page.waitForTimeout(2200); // the cross-fade, and the layers drifting a little
      await page.screenshot({ path: `${dir}/panel-${n}-${tag}.png` });
      console.log(`panel ${n} ${tag}`);
      await page.evaluate(() => window.solarbloom.story.intro && document.querySelector('#intro')?.click());
    }
    if (tag === '16x10') {
      // the world shots: wait for the rise, then step the climb to each beat (time slowed to a crawl between)
      await page.waitForFunction(() => window.solarbloom.introWorld.showing === 'rise', null, { timeout: 180_000, polling: 50 });
      await page.waitForTimeout(1800);
      await page.screenshot({ path: `${dir}/rise-ducks.png` });
      console.log('rise');
      await page.waitForFunction(() => window.solarbloom.introWorld.showing === 'climb', null, { timeout: 60_000, polling: 20 });
      for (const [t, name] of [
        [0.9, 'climb-1-heave'],
        [1.3, 'climb-2-slip'],
        [2.3, 'climb-3-over'],
        [3.3, 'climb-4-landed'],
        [4.4, 'climb-5-walk'],
      ]) {
        await page.evaluate(async (T) => {
          const g = window.solarbloom;
          const iw = g.introWorld;
          g.app.timeScale = 0.25;
          while (iw.hop >= 0 && iw.hop < T) await new Promise((r) => setTimeout(r, 10));
          g.app.timeScale = 0.00001;
          await new Promise((r) => setTimeout(r, 250));
        }, t);
        await page.screenshot({ path: `${dir}/${name}.png` });
        console.log(name);
      }
      await page.evaluate(() => (window.solarbloom.app.timeScale = 1));
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
