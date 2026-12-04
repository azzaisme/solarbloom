// #922: review shots of laid ground, from the follow camera, by day and by night. Every style of every type, laid
// as a patch on the same open ground (lifted again before the next, so each is seen alone and the arrays never fill),
// the edging in brick, timber and stone, one and two courses high round a farm soil bed, and the Old Market dead and
// then restored. Each picture goes to `<out>/<n>-<name>-<day|night>.jpg`, and a contact sheet of each set to
// `<out>/sheet-*.jpg` (tests/e2e/ground-review-sheets.py makes them).
//
// Build the game, then run it alone, through the heavy lock:
//   npm run build && bash ~/.solarbloom/heavy.sh "922: review shots" node tests/e2e/ground-review-shots.mjs [out]
// out defaults to docs/review/922. Env: ONLY (comma list of style ids, or 'edging' / 'market', to shoot just those),
// ZOOMS (comma list: follow, close; default close), TIMES (day,night), ROOT (another build's folder), PORT (4241).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from './lib/browser.mjs';
import { startGame } from './lib/start-game.mjs';

const out = process.argv[2] ?? 'docs/review/922';
mkdirSync(out, { recursive: true });
const port = Number(process.env.PORT ?? 4241);
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : undefined;
// the follow camera's zoom steps (Game.zoomStep): close stands Bloombot at the patch's edge, at the near step
const ZOOM = { follow: 1, close: 0 };
const BACK = { follow: 3.5, close: 1 };
// the near step by default: the patch fills the view, as a player looking at what they just laid sees it
const zooms = (process.env.ZOOMS ?? 'close').split(',');
const TIME = { day: 0.4, night: 0.83 };
const times = (process.env.TIMES ?? 'day,night').split(',');
const PATCH = 6;

const server = await preview({
  root: resolve(process.env.ROOT ?? '.'),
  build: { outDir: process.env.DIST ?? 'dist' },
  preview: { port, strictPort: true },
  logLevel: 'silent',
});
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(300_000);
await page.addInitScript(() => {
  let s = 922;
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
});
let n = 0;

const settle = async (ms = 2000) => {
  await page
    .waitForFunction(() => window.solarbloom.chunks.pending === 0, null, {
      timeout: 120_000,
    })
    .catch(() => {});
  await page.waitForTimeout(ms);
};

/** The time of day (0…1 of a day), the weather held sunny. */
const timeOf = (f) =>
  page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
  }, f);

/** Bloombot stands at (x, z) facing north, the follow camera behind it at zoom step `zoom`. */
const standAt = (x, z, zoom) =>
  page.evaluate(
    ([x, z, zoom]) => {
      const g = window.solarbloom;
      g.bot.following = true;
      g.bot.teleport('g', Math.floor(x), Math.floor(z));
      Object.assign(g.bot.pose, { x, z, facing: -Math.PI / 2 });
      g.camera.turnTo(0, true);
      g.zoomStep = zoom;
      g.camera.jumpZoom([4.27, 3.2, 2.05][zoom]);
    },
    [x, z, zoom],
  );

/** One picture per zoom and time of day, Bloombot standing BACK[zoom] south of (x, z) facing north. */
async function shoot(name, x, z, zs = zooms) {
  n++;
  for (const zoom of zs)
    for (const time of times) {
      await timeOf(TIME[time]);
      await standAt(x, z + BACK[zoom], ZOOM[zoom]);
      await settle(time === 'night' ? 3500 : 2000);
      const file = `${out}/${String(n).padStart(3, '0')}-${name}${zs.length > 1 ? `-${zoom}` : ''}-${time}.jpg`;
      await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
    }
  console.log(`  ${n} ${name}`);
}

try {
  await startGame(page, `http://localhost:${port}`, {
    slot: 3,
    settings: { uiScale: 100 },
  });
  await page.addStyleTag({
    content: '#hud, #obj, #prompt, #toasts, .toast, #tip, .tip, #labels, .area-label, #minimap, #dock, #res { display: none !important; }',
  });
  const info = await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    s.paths.cost = { short: () => undefined, pay: () => {}, refund: () => {} };
    s.paths.isOpen = () => true;
    s.edging.affordable = () => 1e6;
    s.groundCost.settle = () => true;
    // open every area round the start (laying stops at the fog)
    const c0x = Math.floor(g.bot.pose.x / 16),
      c0z = Math.floor(g.bot.pose.z / 16);
    const ids = new Set();
    for (let cz = c0z - 10; cz <= c0z + 10; cz++)
      for (let cx = c0x - 10; cx <= c0x + 10; cx++)
        try {
          ids.add(s.areas.map.areaOfChunk(cx, cz));
        } catch {}
    for (const id of ids) {
      if (!id || id === 'sea') continue;
      s.areas.reveal(id);
      if (s.state.areas[id]) s.state.areas[id].sealed = false;
    }
    g.chunks.markAll();
    return {
      styles: g.groundPerf().styles,
      start: [Math.round(g.bot.pose.x), Math.round(g.bot.pose.z)],
    };
  });
  await settle();

  // one patch of open dead ground every style can go on (grass can't go on lawn), nearest the start
  const spot = await page.evaluate(
    ([styles, near, P]) => {
      const p = window.solarbloom.sim.paths;
      const probe = ['paving', 'sand', 'soil', 'grass'].map((t) => styles.find((s) => s.type === t).id);
      for (let r = 0; r < 160; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const x0 = near[0] + dx,
              z0 = near[1] + dz;
            let good = true;
            // the patch and a square round it (the edging goes on the patch's own edges)
            for (let z = z0 - 1; z <= z0 + P && good; z++)
              for (let x = x0 - 1; x <= x0 + P && good; x++) good = probe.every((id) => p.layProblem(id, 'g', x, z) === undefined);
            if (good) return [x0, z0];
          }
      return null;
    },
    [info.styles, info.start, PATCH],
  );
  if (!spot) throw new Error('no open patch for the shots');
  const [px, pz] = spot;
  // shots are taken from south of the patch's near edge
  const cx = px + PATCH / 2,
    cz = pz + PATCH;
  console.log(`patch at ${px}, ${pz}`);

  const layPatch = (id) =>
    page.evaluate(
      ([id, x0, z0, P]) => {
        const g = window.solarbloom;
        let k = 0;
        for (let z = z0; z < z0 + P; z++)
          for (let x = x0; x < x0 + P; x++)
            if (g.sim.paths.lay(id, 'g', x, z, 'x')) {
              k++;
              g.chunks.markTile(g.sim.grid.get('g', x, z));
            }
        return k;
      },
      [id, px, pz, PATCH],
    );
  const liftPatch = () =>
    page.evaluate(
      ([x0, z0, P]) => {
        const g = window.solarbloom;
        for (let z = z0; z < z0 + P; z++) for (let x = x0; x < x0 + P; x++) if (g.sim.paths.lift(x, z)) g.chunks.markTile(g.sim.grid.get('g', x, z));
      },
      [px, pz, PATCH],
    );

  // ── every style ──
  for (const s of info.styles) {
    // (skipped ones keep their number, so a set shot again lands on the same files)
    if (only && !only.has(s.id) && !only.has(s.type)) {
      n++;
      continue;
    }
    const k = await layPatch(s.id);
    if (k !== PATCH * PATCH) console.log(`  ! ${s.id}: ${k} of ${PATCH * PATCH} squares laid`);
    await shoot(`${s.type}-${s.id}`, cx, cz);
    await liftPatch();
  }

  // ── edging round a farm soil bed: brick, timber, stone, one and two courses high ──
  if (only && !only.has('edging')) n += 6;
  else {
    const soil = info.styles.find((s) => s.type === 'soil').id;
    for (const mat of ['brick', 'timber', 'stone'])
      for (const h of [1, 2]) {
        await layPatch(soil);
        const done = await page.evaluate(
          ([mat, h, x0, z0, P]) => {
            const g = window.solarbloom;
            const e = [];
            for (let x = x0; x < x0 + P; x++) e.push({ dir: 'h', x, z: z0 }, { dir: 'h', x, z: z0 + P });
            for (let z = z0; z < z0 + P; z++) e.push({ dir: 'v', x: x0, z }, { dir: 'v', x: x0 + P, z });
            const r = g.sim.edging.layMany(mat, h, 'g', e);
            g.chunks.markAll();
            return r.done.length;
          },
          [mat, h, px, pz, PATCH],
        );
        if (done !== PATCH * 4) console.log(`  ! edging ${mat} ${h}: ${done} of ${PATCH * 4} edges`);
        await shoot(`edging-${mat}-${h}-high`, cx, cz);
        await page.evaluate(() => {
          const g = window.solarbloom;
          // a lift takes one course off: twice for two courses
          while (g.sim.edging.all().length) g.sim.edging.liftMany(g.sim.edging.all().map(([e]) => e));
          g.chunks.markAll();
        });
        await liftPatch();
      }
  }

  // ── the Old Market, dead and then restored ──
  if (!only || only.has('market')) {
    const lm = await page.evaluate(() => window.solarbloom.sim.areas.info('oldMarket').landmark);
    // the market from the default step: at the near one the camera stands in the market hall
    await shoot('market-dead', lm[0] + 1.5, lm[1] + 4, ['follow']);
    await page.evaluate(() => {
      const g = window.solarbloom;
      for (const q of g.sim.areas.tiles('oldMarket'))
        if (q.ground !== 'restored' && !q.blocked && q.feature !== 'water') g.sim.restoration.complete(q, 'pulse', undefined, true);
      g.chunks.markAll();
    });
    await shoot('market-restored', lm[0] + 1.5, lm[1] + 4, ['follow']);
  }
} finally {
  await browser.close();
  await server.close();
}
