// Run from a disposable browser context. No player profiles or saved games are opened.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-precise-memory-info',
    '--disable-dev-shm-usage',
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(
    'http://127.0.0.1:' + server.httpServer.address().port + '/docs/review/island-plan/streaming.html?tier=low&gate',
  );
  await page.waitForFunction(() => !!window.visit);
  await page.evaluate(async () => {
    await Promise.all([import('/src/ui/styles.css'), import('/src/ui/hud.css')]);
    const { Prompt } = await import('/src/ui/Prompt.ts');
    const { actionGlyph } = await import('/src/ui/Glyphs.ts');
    const { Bindings } = await import('/src/app/Bindings.ts');
    const { REGIONS } = await import('/src/data/oldcity.ts');
    const r = REGIONS.find((r) => r.id === 'mastRow');
    const [x, z] = r.gate.cells[0];
    if (window.visit(x, z).pending) throw Error('Gate still loading');
    const prompt = new Prompt(document.body);
    window.showInput = (style) =>
      prompt.show({
        text: 'Look at the hedge',
        refused: window.sealText(r.id),
        glyph: actionGlyph(new Bindings(), 'interact', style),
      });
  });
  for (const style of ['deck', 'keys']) {
    await page.evaluate((style) => window.showInput(style), style);
    await page.evaluate(() => document.fonts.ready);
    const card = await page.locator('#prompt .pr-main').boundingBox();
    if (!card || card.x < 0 || card.y < 0 || card.x + card.width > 1280 || card.y + card.height > 800)
      throw Error('Clipped prompt');
    await page.screenshot({ path: 'docs/review/island-plan/districts/gate-' + style + '.jpg' });
  }
} finally {
  await browser.close();
  await server.close();
}
