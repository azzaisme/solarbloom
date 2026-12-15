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
const dir = 'docs/review/island-plan/districts/';
try {
  {
    const page = await b.newPage({ viewport: { width: 540, height: 324 } });
    page.on('pageerror', (e) => console.error(e));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().startsWith('foot')) console.error(m.text().slice(0, 420));
    });
    const flow = process.argv.includes('--flow');
    const crest = process.argv.includes('--crest');
    const wheel = crest || flow || process.argv.includes('--wheel');
    await page.goto(
      'http://127.0.0.1:' +
        server.httpServer.address().port +
        '/docs/review/island-plan/districts.html?' +
        (crest
          ? 'x=-2&z=22&phase=restored&wheel&crest'
          : flow
            ? 'x=-2&z=22&phase=restored&flow'
            : wheel
              ? 'x=-2&z=22&phase=restored&wheel'
              : 'x=56&z=-55&phase=restored&climb'),
    );
    await page.waitForFunction(() => window.ready && (window.wheelFrame || window.botLoaded()), null, {
      timeout: 120000,
    });
    if (wheel && process.argv.includes('--measure')) {
      const samples = [];
      for (let i = 0; i < 7; i++) samples.push(await page.evaluate((t) => window.wheelFrame(t, true), i * 0.1));
      console.log(JSON.stringify(samples));
    } else {
      const frames = [];
      for (let i = 0; i < (crest ? 36 : wheel ? 60 : 187); i++) {
        const frame = Buffer.from(
          await page.evaluate(
            (f) => (window.wheelFrame ? window.wheelFrame(f) : window.climb(f)),
            wheel && !flow ? i / 15 : i,
          ),
          'base64',
        );
        frames.push(frame);
        if (flow && [0, 24, 42, 59].includes(i)) fs.writeFileSync(dir + 'river-' + i + '.jpg', frame);
        if (crest && !i) {
          fs.writeFileSync(dir + 'crest.jpg', frame);
          if (process.argv.includes('--still')) break;
        }
        if (!crest && !flow && wheel && i === 0) fs.writeFileSync(dir + 'wheel-detail.jpg', frame);
        if (!wheel && [0, 42, 94, 148].includes(i)) fs.writeFileSync(dir + 'climb-' + i + '.jpg', frame);
        if (i % 10 === 0) console.log(i);
      }
      if (frames.length > 1)
        execFileSync(
          'ffmpeg',
          [
            '-loglevel',
            'error',
            '-y',
            '-f',
            'image2pipe',
            '-framerate',
            flow ? '10' : '15',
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
            dir + (crest ? 'crest.mp4' : flow ? 'river.mp4' : wheel ? 'mill-flow.mp4' : 'summit-return.mp4'),
          ],
          { input: Buffer.concat(frames) },
        );
    }
    await page.close();
  }
} finally {
  await b.close();
  await server.close();
}
