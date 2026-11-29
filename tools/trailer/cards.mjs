// Draws the trailer's words as pictures, in the game's own fonts with its own badge: one see-through PNG per shot
// that has a `card`, and the end card. `vite build` first (the badge is read from the built title screen).
//   node tools/trailer/cards.mjs <outDir> <width> <height>
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { preview } from 'vite';
import { SHOTS, END } from './shots.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [out, w, h] = process.argv.slice(2);
const W = Number(w);
const H = Number(h);
mkdirSync(out, { recursive: true });
const font = (f) => `data:font/woff2;base64,${readFileSync(new URL(`../../src/ui/fonts/${f}`, import.meta.url)).toString('base64')}`;
const server = await preview({ preview: { port: 4590, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium', args: ['--headless', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto('http://localhost:4590/?title=1');
await page.waitForSelector('.t-badge svg', { state: 'attached', timeout: 120_000 });
const badge = await page.evaluate(() => document.querySelector('.t-badge svg').outerHTML);
const u = H / 1080; // sizes are written for 1080p
const css = `
  @font-face { font-family: Fredoka; src: url(${font('fredoka-latin.woff2')}); font-weight: 300 700; }
  @font-face { font-family: Nunito; src: url(${font('nunito-latin.woff2')}); font-weight: 200 1000; }
  html, body { margin: 0; width: ${W}px; height: ${H}px; background: transparent; overflow: hidden; }
  .card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; color: #fffdf6; text-align: center; }
  .card.low { justify-content: flex-end; padding-bottom: ${110 * u}px; }
  .card.mid { justify-content: center; }
  .big { font: 600 ${84 * u}px/1.1 Fredoka; letter-spacing: .01em; text-shadow: 0 ${3 * u}px ${18 * u}px rgba(20, 30, 24, .55), 0 ${1 * u}px ${3 * u}px rgba(20, 30, 24, .6); }
  .tag { font: 600 ${58 * u}px/1.1 Fredoka; padding: ${10 * u}px ${34 * u}px ${14 * u}px; border-radius: ${999}px; background: rgba(28, 44, 34, .62); text-shadow: none; }
  .end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${26 * u}px; background: #fbf6e9; color: #24342a; }
  .end svg { width: ${250 * u}px; height: ${250 * u}px; }
  .end h1 { margin: 0; font: 700 ${150 * u}px/1 Fredoka; letter-spacing: .01em; }
  .end p { margin: 0; font: 700 ${48 * u}px/1.3 Nunito; }
  .end .where { margin-top: ${22 * u}px; font: 800 ${40 * u}px/1.3 Nunito; color: #2f6b3f; }
`;
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const shoot = async (html, path, clear) => {
  await page.setContent(`<style>${css}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: clear });
};
for (const s of SHOTS) {
  if (!s.card) continue;
  await shoot(`<div class="card ${s.card.at ?? 'low'}"><div class="${s.card.tag ? 'tag' : 'big'}">${esc(s.card.text)}</div></div>`, `${out}/${s.id}.png`, true);
}
await shoot(`<div class="end">${badge}<h1>${esc(END.title)}</h1><p>${esc(END.line)}</p><p class="where">${esc(END.where)}</p></div>`, `${out}/end.png`, false);
console.log('cards in', out);
await browser.close();
await server.httpServer.close();
