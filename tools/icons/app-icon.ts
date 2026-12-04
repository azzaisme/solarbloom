// Paints the desktop app's icon (build/icon.png, 1024²) from the Solarbloom lotus (src/rendering/Emblem.ts
// lotusSvg), the same lotus as the page's icon and the title's badge. electron-builder makes the Windows .ico,
// the Mac .icns and the Linux icon from this one file. Run after changing the lotus:
//   npx vite-node tools/icons/app-icon.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { lotusSvg } from '../../src/rendering/Emblem';

const SIZE = 1024;
// A rounded tile in the game's night teal (the window's own background colour in the middle), inset a little
// the way Mac icons are, with the lotus across most of its width.
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:${SIZE}px;height:${SIZE}px;display:flex;align-items:center;justify-content:center">
  <div style="width:824px;height:824px;border-radius:185px;display:flex;align-items:center;justify-content:center;
    background:radial-gradient(circle at 50% 42%, #1d4a48 0%, #0e2224 78%);box-shadow:inset 0 0 0 6px rgba(255,255,255,0.06)">
    <div style="width:640px;margin-top:-10px">${lotusSvg().replace('<svg ', '<svg style="display:block;width:100%" ')}</div>
  </div>
</div></body></html>`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); // CHROMIUM_PATH: use a browser already on this machine
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
await page.setContent(html);
mkdirSync('build', { recursive: true });
writeFileSync('build/icon.png', await page.screenshot({ omitBackground: true }));
await browser.close();
console.log('build/icon.png written');
