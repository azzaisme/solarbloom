// The trailer's camera rig: starts the built game in a headless browser and steps it one frame at a time on a
// made-up clock, so a clip plays at an even 30 frames a second however slowly the browser draws.
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from '../../tests/e2e/lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

export const FPS = 30;
export const HIDE_HUD = '#toasts, .toast, #hud, #res, #obj, #minimap, #prompt, #dock, #buildbar, #buildStop, #topbar, #side { display: none !important; }';

export async function open({ port, width = 1280, height = 720, query = 'gfx=high', slot = 1, settings = { hints: false } } = {}) {
  const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
  const chrome = process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium';
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // frames on request: while __manual is set, requestAnimationFrame callbacks wait for __step
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let q = [];
    let t = 0;
    window.__manual = false;
    window.requestAnimationFrame = (cb) => {
      if (!window.__manual) return raf(cb);
      q.push(cb);
      return 0;
    };
    // back to the browser's own frames: the callbacks that were waiting go to the real queue
    window.__free = () => {
      window.__manual = false;
      const run = q;
      q = [];
      for (const cb of run) raf(cb);
    };
    window.__step = (ms) => {
      t = (t || performance.now()) + ms;
      const run = q;
      q = [];
      for (const cb of run) cb(t);
    };
  });
  await startGame(page, `http://localhost:${port}`, { slot, query, settings, timeout: 600_000 });
  await page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 180_000 }).catch(() => {});
  const close = async () => {
    await browser.close();
    await server.httpServer.close();
  };
  return { page, errors, close };
}

/**
 * Records `frames` frames into dir/NNNN.png. `each` is page-side source `(i, n, st) => …` run before each frame
 * (camera moves, actions on a cue); `st` is an object kept between frames.
 */
export async function record(page, dir, frames, each = '() => {}', { hud = false, from = 0 } = {}) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  if (!hud) await page.addStyleTag({ content: HIDE_HUD });
  await page.evaluate((src) => {
    // the trailer's own camera: when __cam = { pos, look, fov?, roll? } is set, it places the view after the
    // game's camera has had its say each frame (the game's camera is left as it was underneath)
    const g = window.solarbloom;
    if (!window.__camHook) {
      window.__camHook = true;
      g.app.on('update', () => {
        const c = window.__cam;
        if (!c) return;
        const e = g.camera.entity;
        e.setPosition(c.pos[0], c.pos[1], c.pos[2]);
        e.lookAt(c.look[0], c.look[1], c.look[2]);
        if (c.roll) e.rotateLocal(0, 0, c.roll);
        if (c.fov) e.camera.fov = c.fov;
      });
    }
    window.__each = (0, eval)(`(${src})`);
    window.__st = {};
    window.__manual = true;
  }, each);
  await page.waitForTimeout(300); // the last free-running frame hands over
  const t0 = Date.now();
  for (let i = from; i < frames; i++) {
    await page.evaluate(([i, n, ms]) => {
      window.__each(i, n, window.__st);
      window.__step(ms);
    }, [i, frames, 1000 / FPS]);
    await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.png` });
    if (i % 30 === 29) console.log(`  ${dir}: ${i + 1}/${frames} (${((Date.now() - t0) / (i + 1 - from) / 1000).toFixed(2)} s a frame)`);
  }
  await page.evaluate(() => window.__free());
}
