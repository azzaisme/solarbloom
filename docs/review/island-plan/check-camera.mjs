import { chromium } from 'playwright';
import { createServer } from 'vite';

import assert from 'node:assert/strict';

const server = await createServer({
  plugins: [
    {
      name: 'camera-engine',
      resolveId(id) {
        if (id === '/camera-pc.js') return id;
      },
      load(id) {
        if (id === '/camera-pc.js')
          return "import * as pc from 'playcanvas'; export { pc }; export { SLAB_TOP } from '/src/core/Picking.ts';";
      },
    },
  ],
  server: { host: '127.0.0.1', hmr: false, watch: null },
  logLevel: 'error',
});
await server.listen();
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  // Only mount the camera and terrain queries. No shader warmup, character
  // assets or timed render loop are needed for these round trips.
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  await page.route(origin + '/camera-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>body {margin:0}</style><canvas width="1280" height="800"></canvas>',
    }),
  );
  await page.goto(origin + '/camera-test');
  const report = await page.evaluate(async () => {
    const [
      { Game },
      { WorldSolids },
      { CameraController, EXPLORE },
      { Tweens },
      { Sim },
      { openIsland },
      { createInitialState },
      { ISLAND_GEN },
    ] = await Promise.all([
      import('/src/app/Game.ts'),
      import('/src/app/WorldSolids.ts'),
      import('/src/rendering/CameraController.ts'),
      import('/src/rendering/Tween.ts'),
      import('/src/gameplay/Sim.ts'),
      import('/tests/helpers.ts'),
      import('/src/core/GameState.ts'),
      import('/src/core/OldCityLayout.ts'),
    ]);
    const { pc, SLAB_TOP } = await import('/camera-pc.js');
    const app = new pc.Application(document.querySelector('canvas'));
    const state = createInitialState(7);
    state.layers[0].gen = ISLAND_GEN;
    const sim = openIsland(new Sim(state));
    const camera = new CameraController(app, new Tweens());
    const g = Object.assign(Object.create(Game.prototype), { sim, camera });
    camera.explore = true;
    camera.clearFooting = true;
    camera.bounds = { minX: -96, maxX: 111, minZ: -96, maxZ: 111 };
    camera.maxZoom = EXPLORE.zoomSteps[0];
    camera.ground = (x, z) => g.groundY(x, z);
    const solids = new WorldSolids(sim, camera.ground, () => -Infinity);
    camera.blockers = { trunks: () => [], ceiling: (x,z) => solids.ceiling(x,z), solid: (x, z) => solids.top(x, z) };
    const samples = [];
    for (const build of [0, 1])
      for (const yaw of [0, 90, 180, 270])
        for (const [x, z] of [
          [25, 10],
          [25, 11],
          [25, 12],
          [25, 14],
          [-19, 7],
          [57, -63],
          [4, 39],
          [11, 39],
          [12, 47],
          [-4, 22],
          [10, -48],
          [16, 7],
        ]) {
          camera.buildGoal = build;
          camera.turnTo(yaw, true);
          camera.track(x + 0.5, sim.grid.surfaceY('g', x + 0.5, z + 0.5) - SLAB_TOP, z + 0.5);
          camera.setZoom(EXPLORE.zoomSteps[1]);
          for (let i = 0; i < 80; i++) camera.update(0.05);
          const eye = camera.entity.getPosition();
          const base = g.groundY(eye.x, eye.z);
          const p = eye.clone().set(x + 0.5, g.groundY(x + 0.5, z + 0.5), z + 0.5);
          const screen = camera.toScreen(p);
          const hit = g.pick(screen.x, screen.y)?.tile;
          samples.push({
            build,
            yaw,
            x,
            z,
            clearance: eye.y - base,
            screen: [screen.x, screen.y],
            hit: hit && [hit.x, hit.z],
          });
        }
    camera.buildGoal = 0;
    camera.turnTo(0, true);
    camera.track(57.5, g.groundY(57.5, -48.5) - SLAB_TOP, -48.5);
    for (let i = 0; i < 80; i++) camera.update(0.05);
    const before = camera.snapshot();
    camera.held = true;
    for (let i = 0; i < 400 && camera.target.z > -60; i++) {
      camera.pan(0, 5);
      camera.update(0.05);
    }
    for (let i = 0; i < 60; i++) camera.update(0.05);
    const { x, y, z } = camera.target;
    const photo = { z, rise: y - before.target[1], error: y - g.groundY(x, z) + SLAB_TOP };
    camera.restore(before);
    return { gen: sim.areas.map.gen, samples, photo, before, restored: camera.snapshot() };
  });
  console.log(JSON.stringify(report));
  assert.equal(report.gen, 6);
  assert.ok(report.photo.z <= -60 && report.photo.rise > 1 && Math.abs(report.photo.error) < 0.001, JSON.stringify(report.photo));
  assert.deepEqual(report.restored, report.before);
  assert.equal(report.samples.length, 96);
  for (const sample of report.samples) {
    assert.ok(sample.clearance > 0);
    assert.ok(sample.screen[0] >= 0 && sample.screen[0] < 1280 && sample.screen[1] >= 0 && sample.screen[1] < 720);
    assert.deepEqual(sample.hit, [sample.x, sample.z], JSON.stringify(sample));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
