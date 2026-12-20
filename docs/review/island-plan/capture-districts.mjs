import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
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
    ['island', 8, 8],
    ['grotto', 12, 39],
    ['shelf', 12, 46],
    ['landing', 5, 39],
    ['park', 8, 8],
    ['grove', -19, 7],
    ['market', 31, 16],
    ['cliff', 29, 15],
    ['mast', 18, -26],
    ['basin', 57, 48],
    ['spillway', 63, 47],
    ['farm', 12, -46],
    ['glass', -44, 0],
    ['clock', 64, 5],
    ['spire', -50, -65],
    ['summit', 59, -65],
    ['falls', -2, 16],
    ['mill-garden', -6, 24],
    ['mill', -2, 22],
  ]) {
    if (id === 'island' && !process.env.ONLY) continue;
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
          phase +
          (id === 'island' ? '&overview' : '') +
          (process.env.PANORAMA ? '&panorama' : '') +
          (process.env.LANDMARKS ? '&landmarks' : '') +
          (process.env.FAR ? '&far' : ''),
      );
      await p.waitForFunction(() => window.ready, null, { timeout: 160000 });
      for (const view of id === 'island' ? ['north','angled'] : process.env.PANORAMA ? ['vista'] : id === 'landing' || id === 'grotto' ? ['walk', 'above', 'reverse', 'water'] : ['walk', 'above']) {
        console.log(id, phase, view, await p.evaluate((v) => window.shot(v), view));
        fs.writeFileSync(
          dir + id + (process.env.FAR ? '-far-' : '-') + phase + '-' + view + '.jpg',
          Buffer.from(
            await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.89).split(',')[1]),
            'base64',
          ),
        );
      }
      if (id === 'market' && phase === 'restored' && process.env.CROSSING) {
        const encoder = spawn(
          'ffmpeg',
          [
            '-loglevel',
            'error',
            '-y',
            '-f',
            'image2pipe',
            '-framerate',
            '15',
            '-i',
            '-',
            '-c:v',
            'libx264',
            '-crf',
            '18',
            '-pix_fmt',
            'yuv420p',
            '-movflags',
            '+faststart',
            dir + 'market-crossing.mp4',
          ],
          { stdio: ['pipe', 'ignore', 'inherit'] },
        );
        const done = once(encoder, 'exit');
        try {
          for (let frame = 0; frame < 90; frame++) {
            const pixels = await p.evaluate((t) => window.crossMarket(t), frame / 89);
            if (!encoder.stdin.write(Buffer.from(pixels, 'base64'))) await once(encoder.stdin, 'drain');
          }
        } finally {
          encoder.stdin.end();
        }
        if ((await done)[0]) throw Error('Could not encode crossing');
      }
      await p.close();
    }
  }
} finally {
  await b.close();
  await server.close();
}
