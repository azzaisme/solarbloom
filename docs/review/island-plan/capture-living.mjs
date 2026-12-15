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
try {
  for (const variant of (process.env.ONLY || 'after,before,walk').split(',')) {
    const page = await b.newPage({ viewport: { width: 720, height: 432 } });
    page.on('pageerror', (e) => console.error(e));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().startsWith('foot')) console.error(m.text().slice(0, 420));
    });
    await page.goto(
      'http://127.0.0.1:' +
        server.httpServer.address().port +
        '/docs/review/island-plan/districts.html?' +
        (variant === 'walk' ? 'x=7&z=7' : 'x=31&z=16') +
        '&phase=restored&landmarks&living&' +
        variant,
    );
    await page.waitForFunction(() => window.ready && window.botLoaded(), null, { timeout: 120000 });
    const frames = [];
    for (let i = 0; i < 46; i++) {
      const frame = Buffer.from(await page.evaluate((f) => window.living(f), i), 'base64');
      frames.push(frame);
      if ([14, 24, 35].includes(i)) fs.writeFileSync(dir + 'living-' + variant + '-' + i + '.jpg', frame);
      if (i % 10 === 0) console.log(variant, i);
    }
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        '20',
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
        dir + 'living-' + variant + '.mp4',
      ],
      { input: Buffer.concat(frames) },
    );
    await page.close();
  }
} finally {
  await b.close();
  await server.close();
}
