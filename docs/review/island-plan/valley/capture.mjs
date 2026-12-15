import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const server = await createServer({ server: { host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const out = '/tmp/valley-frames';
mkdirSync(out, { recursive: true });
try {
  const errors = [];
  const p = await browser.newPage({ viewport: { width: 800, height: 450 } });
  p.on('pageerror', (e) => errors.push(e.stack));
  p.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 200));
  });
  await p.goto(
    'http://127.0.0.1:' + server.httpServer.address().port + '/docs/review/island-plan/valley/?capture',
  );
  await p.waitForFunction(() => window.review, null, { timeout: 60000 });
  if (process.argv.includes('--clip')) {
    for (let i = 0; i < 264; i++) {
      await p.evaluate((i) => window.review.frame(i / 12, 1 / 12), i);
      await p.screenshot({ path: out + '/f' + String(i).padStart(3, '0') + '.jpg', quality: 91 });
      if (i % 24 === 0) console.log(i);
    }
  } else
    for (const stage of [0, 1, 2])
      for (const s of [3, 33, 75]) {
        await p.evaluate(([s, stage]) => window.review.draw(s, stage, 0, 0.02), [s, stage]);
        await p.screenshot({ path: out + '/' + stage + '-' + s + '.jpg', quality: 94 });
      }
  if (errors.length) throw new Error(errors.join('\n'));
  if (await p.evaluate(() => localStorage.length + sessionStorage.length))
    throw new Error('Unexpected storage writes');
} finally {
  await browser.close();
  await server.close();
}
