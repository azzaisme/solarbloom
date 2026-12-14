import { chromium } from 'playwright';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const out = 'docs/review/bloombot-ceramic';
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage();
  p.on('pageerror', console.error);
  await p.goto('http://127.0.0.1:' + server.httpServer.address().port + '/tools/bot-sprite/?review');
  await p.waitForFunction(() => window.scene?.bot.loaded && window.scene.bot.faceMat?.emissiveMap);
  const images = await p.evaluate(() => {
    const { app, bot, camera, canvas, pc, holder } = window.scene;
    camera.camera.clearColor = new pc.Color(0.93, 0.89, 0.85, 1);
    camera.camera.orthoHeight = 0.54;
    camera.lookAt(0, 0.46, 0);
    app.timeScale = 0;
    bot.setFace('happy', 10);
    bot.place(0, 0, 0, 0);
    for (let i = 0; i < 15; i++) {
      bot.update(1 / 30);
      app.update(1 / 30);
    }
    // Capture the battery expressions at a fixed pose before the action shots.
    const strip = document.createElement('canvas');
    strip.width = 960;
    strip.height = 250;
    const ctx = strip.getContext('2d');
    bot.clearFace();
    for (const [i, charge] of [1, 0.35, 0].entries()) {
      bot.setMood(charge);
      app.render();
      ctx.drawImage(canvas, 100, 115, 320, 250, i * 320, 0, 320, 250);
    }
    bot.setMood(1);
    const result = [strip.toDataURL().split(',')[1]];
    for (const angle of [24, 94, 180, 0, -28]) {
      if (angle === 0) bot.setFace('surprised', 2);
      if (angle === -28) {
        const d = bot.play('pulse');
        bot.setFace('happy', 2);
        for (let i = 0; i < 18; i++) {
          bot.update(d / 36);
          app.update(d / 36);
        }
      }
      holder.setLocalEulerAngles(0, angle, 0);
      app.render();
      result.push(canvas.toDataURL().split(',')[1]);
    }
    return result;
  });
  images.forEach((data, i) =>
    writeFileSync(
      out + '/after-' + ['charge', 'front', 'side', 'back', 'surprised', 'pulse'][i] + '.png',
      Buffer.from(data, 'base64'),
    ),
  );
} finally {
  await browser.close();
  await server.close();
}
