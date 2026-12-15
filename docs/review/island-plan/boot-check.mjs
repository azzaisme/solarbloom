// Run the unmodified app in an empty Chromium profile.
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 250));
  });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?slot=2&island=1&gfx=low', {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await page.waitForFunction(
    () => {
      const game = window.solarbloom;
      return game && document.getElementById('loading')?.hidden && game.loadSteps().shaders === 1;
    },
    undefined,
    { timeout: 300000, polling: 1000 },
  );
  const gen = await page.evaluate(() => window.solarbloom.sim.areas.map.gen);
  if (gen !== 6) throw Error('Expected the experimental island');
  console.log('Island visible', await page.evaluate(() => performance.now()));
  await page.screenshot({ path: 'docs/review/island-plan/districts/island-opening.jpg', timeout: 90000 });
} finally {
  await browser.close();
  await server.close();
}
