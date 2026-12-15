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
    ['falls', -2, 16],
    ['market', 31, 16],
    ['summit', 59, -65],
  ]) {
    for (const detail of ['far', 'near'])
      for (const gen of ['legacy', 'island']) {
        const p = await b.newPage({ viewport: { width: 720, height: 432 } });
        p.on('pageerror', (e) => console.log(e.stack));
        await p.goto(
          'http://127.0.0.1:' +
            server.httpServer.address().port +
            '/docs/review/island-plan/districts.html?bench&' +
            detail +
            '&' +
            gen +
            '&x=' +
            x +
            '&z=' +
            z +
            '&phase=restored',
        );
        await p.waitForFunction(() => window.ready, null, { timeout: 160000 });
        const result = await p.evaluate(() => {
          const a = [];
          for (let i = 0; i < 6; i++) a.push(window.shot('walk'));
          return { buildMs: window.buildMs, frames: a, heap: performance.memory?.usedJSHeapSize };
        });
        console.log(JSON.stringify({ id, gen, detail, ...result }));
        await p.close();
      }
  }
} finally {
  await b.close();
  await server.close();
}
