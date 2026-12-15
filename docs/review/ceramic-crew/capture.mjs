import { chromium } from 'playwright';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const view of process.argv.slice(2)) {
    const p = await b.newPage();
    p.on('pageerror', console.error);
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await p.goto('http://127.0.0.1:' + server.httpServer.address().port + '/docs/review/ceramic-crew/?' + view);
    await p.waitForFunction(() => window.done);
    writeFileSync(
      'docs/review/ceramic-crew/' + view.replace('clip=', '').replaceAll('&', '-') + '.png',
      Buffer.from(await p.evaluate(() => document.querySelector('canvas').toDataURL().split(',')[1]), 'base64'),
    );
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
