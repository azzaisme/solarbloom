// Restored ground review shots, from the follow camera: the park and every Old City region, dead and then restored,
// at each Keeper's patch and at the region's landmark. Each picture goes to `<out>/<phase>-<place>-<spot>.jpg`.
//
// Build the game, then run it alone, through the heavy lock:
//   npm run build && bash ~/.solarbloom/heavy.sh "restored ground: shots" node tests/e2e/restored-ground-shots.mjs [out]
// out defaults to docs/review/restored-ground. Env: ONLY (comma list of places: park, mastRow, oldMarket, …),
// PHASES (dead,restored), ZOOMS (follow,wide; default follow), TIMES (day,night; default day), PORT (4243).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const out = process.argv[2] ?? 'docs/review/restored-ground';
mkdirSync(out, { recursive: true });
const port = Number(process.env.PORT ?? 4243);
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : undefined;
const phases = (process.env.PHASES ?? 'dead,restored').split(',');
// the follow camera's zoom steps (Game.zoomStep) and how far south of the spot Bloombot stands
const ZOOM = { follow: 1, wide: 2 };
const BACK = { follow: 3.5, wide: 5 };
const zooms = (process.env.ZOOMS ?? 'follow').split(',');
const TIME = { day: 0.4, night: 0.83 };
const times = (process.env.TIMES ?? 'day').split(',');
const KEEPER_OF = {
  mastRow: 'pylon', oldMarket: 'tally', saltwind: 'tide', elderGrove: 'moss', cistern: 'sluice',
  clockPlaza: 'tock', terraces: 'gable', glasshouse: 'fern', observatory: 'vega', spireHeights: 'atlas',
};

const server = await preview({
  root: resolve(process.env.ROOT ?? '.'),
  build: { outDir: process.env.DIST ?? 'dist' },
  preview: { port, strictPort: true },
  logLevel: 'silent',
});
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(300_000);
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => {
  let s = 1216;
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
});

const settle = async (ms = 2000) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(ms);
};
const timeOf = (f) =>
  page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
  }, f);
/** Bloombot stands at (x, z) facing north, the follow camera behind it. */
const standAt = (x, z, zoom, yaw = 0) =>
  page.evaluate(
    ([x, z, zoom, yaw]) => {
      const g = window.solarbloom;
      g.bot.following = true;
      g.bot.teleport('g', Math.floor(x), Math.floor(z));
      Object.assign(g.bot.pose, { x, z, facing: yaw ? Math.PI / 2 : -Math.PI / 2 });
      g.camera.turnTo(yaw, true);
      g.zoomStep = zoom;
      g.camera.jumpZoom([4.27, 3.2, 2.05][zoom]);
    },
    [x, z, zoom, yaw],
  );

async function shoot(phase, place, spot, x, z, yaw = 0) {
  for (const zoom of zooms)
    for (const time of times) {
      await timeOf(TIME[time]);
      await standAt(x, z + (yaw ? -BACK[zoom] : BACK[zoom]), ZOOM[zoom], yaw);
      await settle(time === 'night' ? 3500 : 2200);
      const tail = `${zooms.length > 1 ? `-${zoom}` : ''}${times.length > 1 ? `-${time}` : ''}`;
      await page.screenshot({ path: `${out}/${phase}-${place}-${spot}${tail}.jpg`, type: 'jpeg', quality: 86 });
      // styles drawn flat for want of a texture layer (an older build has no groundPerf)
      const flat = await page.evaluate(() => Object.values(window.solarbloom.groundPerf?.().flat ?? {}).flat());
      if (flat.length) console.log(`    flat: ${flat.join(', ')}`);
    }
  console.log(`  ${phase} ${place} ${spot}`);
}

try {
  await startGame(page, `http://localhost:${port}`, { slot: 3, settings: { uiScale: 100 } });
  await page.addStyleTag({
    content: '#hud, #obj, #prompt, #toasts, .toast, #tip, .tip, #labels, .area-label, #minimap, #dock, #res, #keeperTag, .keeper-tag { display: none !important; }',
  });
  const places = await page.evaluate((KEEPER_OF) => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    const ids = new Set();
    for (let cz = -12; cz <= 12; cz++)
      for (let cx = -12; cx <= 12; cx++)
        try {
          ids.add(s.areas.map.areaOfChunk(cx, cz));
        } catch {}
    for (const id of ids) {
      if (!id || id === 'sea') continue;
      s.areas.reveal(id);
      if (s.state.areas[id]) s.state.areas[id].sealed = false;
    }
    g.chunks.markAll();
    const out = [];
    const park = s.areas.info('park');
    out.push({ place: 'park', spots: [['plaza', park.landmark[0] + 0.5, park.landmark[1] + 3.5], ['walk', park.landmark[0] + 6.5, park.landmark[1] + 6.5]] });
    for (const [region, keeper] of Object.entries(KEEPER_OF)) {
      const info = s.areas.info(region);
      const p = s.keepers.region(keeper).patch;
      // Saltwind's boardwalk is seen from the north (the arch stands south of it); at Elder Grove (a wall south of the
      // patch) and the Terraces (the patch up on a ledge) Bloombot stands on the patch itself, the camera behind it
      const yaw = region === 'saltwind' ? 180 : 0;
      const on = region === 'elderGrove' || region === 'terraces' ? 3.5 : 0;
      out.push({ place: region, spots: [['patch', p.x + p.w / 2, p.z + p.d / 2 - on, yaw], ['landmark', info.landmark[0] + 0.5, info.landmark[1] + 4.5]] });
    }
    return out;
  }, KEEPER_OF);
  await settle();

  for (const phase of phases) {
    if (phase === 'restored')
      await page.evaluate((only) => {
        const g = window.solarbloom;
        const ids = only ?? ['park', 'mastRow', 'oldMarket', 'saltwind', 'elderGrove', 'cistern', 'clockPlaza', 'terraces', 'glasshouse', 'observatory', 'spireHeights'];
        for (const id of ids)
          for (const q of g.sim.areas.tiles(id))
            if (q.ground !== 'restored' && !q.blocked && q.feature !== 'water') g.sim.restoration.complete(q, 'pulse', undefined, true);
        g.chunks.markAll();
      }, only ? [...only] : null);
    await settle(4000);
    for (const { place, spots } of places) {
      if (only && !only.has(place)) continue;
      for (const [spot, x, z, yaw] of spots) await shoot(phase, place, spot, x, z, yaw);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
