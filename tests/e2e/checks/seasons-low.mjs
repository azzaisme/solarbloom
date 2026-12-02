// The seasons on the Low graphics setting (the Steam Deck's, #830): winter (with snow falling) and autumn cost about
// what summer does to draw, the season's look and the snow take little script time a frame, and Low draws a third of
// the snowflakes. Converted from the old seasons.e2e.mjs (its Low part).
import { goTo, greenPark, hideToasts } from '../lib/garden.mjs';

export default {
  topic: 'seasons-low',
  about: 'On the Low graphics setting the seasons cost about the same to draw, and winter draws a third of the snowflakes.',
  areas: ['garden'],
  query: 'gfx=low',
  settings: { hints: false },
  setup: async (t) => {
    await greenPark(t.page);
    await hideToasts(t.page);
  },
  checks: {
    'on Low, winter with snow and autumn draw about as fast as summer': async (t) => {
      // a picture of each season on Low, for a person to look at
      for (const [season, weather] of [['spring', 'rain'], ['summer', 'sunny'], ['autumn', 'wind'], ['winter', 'snow']]) {
        await goTo(t.page, season, 2, weather);
        await t.page.waitForTimeout(1000); // the weather eases in
        await t.shot(`low-${season}`);
      }
      // each look timed in turn, the order flipped every round, with the world held still while it is timed (only the
      // drawing is measured: the season's own script is a fraction of a millisecond)
      const ms = {};
      const timed = [['summer', 'sunny'], ['winter', 'snow'], ['autumn', 'wind']];
      for (let round = 0; round < 4; round++)
        for (const [season, weather] of round % 2 ? [...timed].reverse() : timed) {
          await goTo(t.page, season, 2, weather);
          await t.page.waitForTimeout(800); // snow and wind ease in
          await t.page.evaluate(() => window.solarbloom.pause.set('blur', true));
          await t.page.waitForTimeout(100);
          (ms[season] ??= []).push(await frameMs(t.page, 1500));
          await t.page.evaluate(() => window.solarbloom.pause.set('blur', false));
        }
      const median = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
      t.log(`frame time on Low, by round: ${Object.entries(ms).map(([k, v]) => `${k} ${v.map((x) => x.toFixed(1)).join('/')} ms`).join(', ')}`);
      t.expect(median(ms.winter) < median(ms.summer) * 1.15 && median(ms.autumn) < median(ms.summer) * 1.15, `medians: summer ${median(ms.summer).toFixed(1)}, winter ${median(ms.winter).toFixed(1)}, autumn ${median(ms.autumn).toFixed(1)} ms`);
    },
    'on Low, the season’s look and the snow take under 2 ms of script a frame': async (t) => {
      await goTo(t.page, 'winter', 2, 'snow');
      const cpu = await t.page.evaluate(
        () =>
          new Promise((done) => {
            const g = window.solarbloom;
            const wv = g.weatherVisuals;
            const up = wv.update.bind(wv);
            const sl = g.updateSeasonLook.bind(g);
            let total = 0;
            let n = 0;
            wv.update = (...a) => {
              const t0 = performance.now();
              up(...a);
              total += performance.now() - t0;
            };
            g.updateSeasonLook = () => {
              const t0 = performance.now();
              sl();
              total += performance.now() - t0;
              n++;
            };
            setTimeout(() => {
              delete wv.update;
              delete g.updateSeasonLook;
              done(total / Math.max(1, n));
            }, 2000);
          }),
      );
      t.expect(cpu < 2, `${cpu.toFixed(2)} ms a frame`);
    },
    'on Low, a third of the snowflakes fall': async (t) => {
      await goTo(t.page, 'winter', 2, 'snow');
      // the snow eases in over a few seconds: wait until it is all falling
      await t.page.waitForFunction(() => window.solarbloom.weatherVisuals.snow > 0.98, null, { timeout: 20_000 }).catch(() => {});
      const flakes = await t.page.evaluate(() => window.solarbloom.weatherVisuals.flakesShown);
      t.expect(flakes > 0 && flakes <= 140, `${flakes} of 420 flakes`);
    },
  },
};

/** Average frame time (ms) over `ms` of real time. */
const frameMs = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        const t0 = performance.now();
        let n = 0;
        const step = () => {
          n++;
          if (performance.now() - t0 < ms) requestAnimationFrame(step);
          else done((performance.now() - t0) / n);
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
