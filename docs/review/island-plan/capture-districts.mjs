import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const dir = 'docs/review/island-plan/districts/';
fs.mkdirSync(dir, { recursive: true });
try {
  for (const [id, x, z] of [
    ['landing', 5, 39],
    ['park', 8, 8],
    ['grove', -19, 7],
    ['market', 31, 16],
    ['mast', 18, -26],
    ['basin', 57, 48],
    ['spillway', 63, 47],
    ['farm', 12, -46],
    ['glass', -44, 0],
    ['clock', 64, 5],
    ['spire', -50, -65],
    ['summit', 59, -65],
    ['falls', -2, 16],
    ['mill', -2, 22],
  ]) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue;
    for (const phase of (process.env.PHASE || 'dead,partial,restored').split(',')) {
      const p = await b.newPage({ viewport: { width: 720, height: 432 } });
      p.setDefaultTimeout(150000);
      p.on('pageerror', (e) => console.log(e.stack));
      await p.goto(
        'http://127.0.0.1:' +
          server.httpServer.address().port +
          '/docs/review/island-plan/districts.html?x=' +
          x +
          '&z=' +
          z +
          '&phase=' +
          phase + (process.env.LANDMARKS ? '&landmarks' : '') + (process.env.FAR ? '&far' : ''),
      );
      await p.waitForFunction(() => window.ready, null, { timeout: 160000 });
      for (const view of id === 'landing' ? ['walk', 'above', 'reverse', 'water'] : ['walk', 'above']) {
        console.log(id, phase, view, await p.evaluate((v) => window.shot(v), view));
        fs.writeFileSync(
          dir + id + (process.env.FAR ? '-far-' : '-') + phase + '-' + view + '.jpg',
          Buffer.from(
            await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.89).split(',')[1]),
            'base64',
          ),
        );
      }
      await p.close();
    }
  }
} finally {
  await b.close();
  await server.close();
}
