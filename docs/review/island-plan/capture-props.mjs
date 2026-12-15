import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const dir = 'docs/review/island-plan/props/';
fs.mkdirSync(dir, { recursive: true });
try {
  for (const variant of (process.env.ONLY || 'pickup,fallback,loaded').split(',')) {
    const p = await b.newPage({ viewport: { width: 720, height: 432 } });
    p.on('pageerror', (e) => console.error(e.message));
    await p.goto(
      'http://127.0.0.1:' +
        server.httpServer.address().port +
        '/docs/review/island-plan/districts.html?x=31&z=16&phase=restored&landmarks&px=33&pz=18&' +
        variant,
    );
    await p.waitForFunction(() => window.ready, null, { timeout: 160000 });
    if (variant === 'pickup') {
      await p.waitForFunction(() => window.botLoaded(), null, { timeout: 90000 });
      const frames = [];
      for (let i = 0; i < 74; i++) {
        frames.push(Buffer.from(await p.evaluate((f) => window.pickup(f), i), 'base64'));
      }
      fs.writeFileSync(dir + 'pickup.jpg', frames[15]);
      fs.writeFileSync(dir + 'pickup-land.jpg', frames[35]);
      fs.writeFileSync(dir + 'pickup-suction.jpg', frames[51]);
      execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-framerate',
          '24',
          '-i',
          '-',
          '-pix_fmt',
          'yuv420p',
          '-vcodec',
          'libx264',
          '-crf',
          '17',
          '-movflags',
          '+faststart',
          dir + 'pickup.mp4',
        ],
        { input: Buffer.concat(frames) },
      );
      await p.close();
      continue;
    }
    await p.evaluate(() => window.shot('detail'));
    await p.waitForTimeout(350);
    for (const view of ['detail', 'walk']) {
      console.log(variant, view, await p.evaluate((v) => window.shot(v), view));
      fs.writeFileSync(
        dir + (process.env.PREFIX || 'after') + '-' + variant + '-' + view + '.jpg',
        Buffer.from(
          await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.95).split(',')[1]),
          'base64',
        ),
      );
    }
    if (variant === 'fallback') {
      for (const frame of [0.55, 0.75, 0.9]) {
        fs.writeFileSync(
          dir + (process.env.PREFIX || 'after') + '-road-' + frame + '.jpg',
          Buffer.from(await p.evaluate((f) => window.crossMarket(f), frame), 'base64'),
        );
      }
    }
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
