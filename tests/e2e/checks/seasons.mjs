// The seasons in the real game (#830): a new garden starts in spring, the map's season pill says it plainly, each
// season looks its own and is greeted by a warm toast, snow falls and builds up in winter, autumn leaves drift down,
// the weather follows the seasons, sleeping through a season's last night wakes in the next, the season saves and
// loads (and an older garden starts a fresh spring), and Cozy Mode keeps winter from slowing the panels.
// The Low graphics setting's costs are in seasons-low. Converted from the old seasons.e2e.mjs.
import { waitForGame } from '../lib/start-game.mjs';
import { frames, goTo, greenPark, hideToasts, seasonNow, showToasts } from '../lib/garden.mjs';

const ARRIVE = {
  summer: ['sunny', /Summer has come/],
  autumn: ['wind', /Autumn is turning the leaves/],
  winter: ['snow', /Winter has settled in/],
  spring: ['rain', /Spring is here/],
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export default {
  topic: 'seasons',
  about: 'The year turns through four seasons, each with its own look, welcome and weather, and the season saves.',
  areas: ['garden', 'ui'],
  settings: { hints: false },
  setup: async (t) => {
    // the season and pill the new garden opened with, before anything moves the year
    t.state.start = await seasonNow(t.page);
    await greenPark(t.page);
  },
  checks: {
    // ── a new garden starts in spring ──
    'a new garden starts in spring, year 1': async (t) => {
      const s = t.state.start;
      t.expect(s.season === 'spring' && s.year === 1, `it started in ${s.season}, year ${s.year} (game day ${s.day})`);
    },
    'the map’s season pill says the season in plain words': async (t) => {
      const s = t.state.start;
      t.expect(/Spring, day 1 of 3/.test(s.pill) && !/[{}]/.test(s.pill), `the pill reads "${s.pill}"`);
    },

    // ── each season: its toast, its pill, its look ──
    ...Object.fromEntries(
      Object.entries(ARRIVE).map(([season, [weather, toast]]) => [
        `a warm toast greets ${season}`,
        async (t) => {
          // the year starts a season before, so the step that moves into this one announces it
          await goTo(t.page, before(season), 3, weather);
          await t.step(0.1);
          await clearToasts(t);
          await goTo(t.page, season, 2, weather);
          await t.step(0.1);
          const seen = await toastSeen(t, toast);
          t.expect(!!seen && !/[{}]/.test(seen), `no toast like ${toast} (seen: ${await t.page.evaluate(() => window.__toasts.join(' | '))})`);
          await t.shot(`${season}-arrives`);
        },
      ]),
    ),
    'the season pill names each season and its day': async (t) => {
      for (const [season, [weather]] of Object.entries(ARRIVE)) {
        await goTo(t.page, season, 2, weather);
        const pill = await t.page
          .waitForFunction((want) => (document.querySelector('#minimap .mm-season')?.innerText ?? '').includes(want) && document.querySelector('#minimap .mm-season').innerText.trim(), `${cap(season)}, day 2 of 3`, { timeout: 5_000 })
          .then((h) => h.jsonValue())
          .catch(() => t.page.evaluate(() => document.querySelector('#minimap .mm-season')?.innerText.trim() ?? ''));
        t.expect(pill.includes(`${cap(season)}, day 2 of 3`), `in ${season} the pill reads "${pill}"`);
        await hideToasts(t.page);
        await t.shot(season);
        await showToasts(t.page);
      }
    },
    'no snow layer at all in summer': async (t) => {
      await goTo(t.page, 'summer', 2, 'sunny');
      await frames(t, 4);
      const sheets = await t.page.evaluate(() => window.solarbloom.snowSheets.count);
      t.expect(sheets === 0, `${sheets} snow sheets in summer`);
    },
    'spring blossoms and summer does not': async (t) => {
      const L = await looks(t, ['spring', 'summer']);
      t.expect(L.spring.blossom > 0.3 && L.summer.blossom === 0, `blossom: spring ${L.spring.blossom.toFixed(2)}, summer ${L.summer.blossom}`);
    },
    'autumn turns the leaves and many more fall': async (t) => {
      const L = await looks(t, ['summer', 'autumn']);
      t.expect(L.autumn.autumn > 0.6 && L.autumn.leafFall > L.summer.leafFall * 2, `autumn ${L.autumn.autumn.toFixed(2)}, leaves falling ${L.autumn.leafFall} vs ${L.summer.leafFall} in summer`);
    },
    'winter has bare branches and frost': async (t) => {
      const L = await looks(t, ['winter']);
      t.expect(L.winter.bare > 0.7 && L.winter.frost > 0.2, `bare ${L.winter.bare.toFixed(2)}, frost ${L.winter.frost.toFixed(2)}`);
    },
    'the grass shifts in autumn and winter, and is its own green in summer': async (t) => {
      const L = await looks(t, ['summer', 'autumn', 'winter']);
      t.expect(L.summer.grass === 0 && L.autumn.grass > 0.4 && L.winter.grass > 0.4, `grass: summer ${L.summer.grass}, autumn ${L.autumn.grass.toFixed(2)}, winter ${L.winter.grass.toFixed(2)}`);
    },

    // ── snow, and autumn leaves ──
    'snow falls in winter': async (t) => {
      await goTo(t.page, 'winter', 2, 'snow');
      const flakes = await t.page
        .waitForFunction(() => window.solarbloom.weatherVisuals.flakesShown > 50 && window.solarbloom.weatherVisuals.flakesShown, null, { timeout: 15_000 })
        .then((h) => h.jsonValue())
        .catch(() => t.page.evaluate(() => window.solarbloom.weatherVisuals.flakesShown));
      const s = await seasonNow(t.page);
      t.expect(s.weather === 'snow' && flakes > 50, `weather ${s.weather}, ${flakes} flakes`);
      await t.page.waitForTimeout(1500); // more of it in the air for the picture
      await t.shot('winter-snowfall');
    },
    'snow builds up over snowy days, all the way to white': async (t) => {
      const { deep, lying } = await deepSnow(t);
      t.expect(deep.season === 'winter' && deep.day === 3 && lying.cover >= 0.88 && lying.shader >= 0.88, `after ${deep.years} years on, winter day ${deep.day}: cover ${lying.cover.toFixed(2)}, shading ${lying.shader.toFixed(2)}`);
      await hideToasts(t.page);
      await t.shot('winter-deep-snow');
      // up close the lying snow is lumpy: soft drifts, sunlit tops and pale blue hollows
      await t.page.evaluate(() => window.solarbloom.camera.glide(11, 0, 9, 2.6));
      await t.page.waitForTimeout(1500);
      await t.shot('winter-deep-snow-close');
      await t.page.evaluate(() => window.solarbloom.camera.glide(12, 0, 10, 1));
      await showToasts(t.page);
    },
    'the lying snow is a real layer with height near the camera': async (t) => {
      const { lying } = await deepSnow(t);
      t.expect(lying.sheets > 0, `${lying.sheets} chunk sheets of snow`);
    },
    'autumn leaves drift down in gold and red': async (t) => {
      await goTo(t.page, 'autumn', 2, 'wind');
      const leaves = await t.page
        .waitForFunction(() => window.solarbloom.vfx.particles.filter((p) => p.active && p.leaf && p.color[0] > p.color[1]).length, null, { timeout: 30_000, polling: 250 })
        .then((h) => h.jsonValue())
        .catch(() => 0);
      t.expect(leaves > 0, `${leaves} gold and red leaves falling`);
      await t.shot('autumn-leaves-falling');
    },

    // ── the weather follows the seasons (each day's kind is picked from its season's odds) ──
    'snow falls only in winter': async (t) => {
      const wx = await weatherOdds(t);
      t.expect(!wx.spring.snow && !wx.summer.snow && !wx.autumn.snow && (wx.winter.snow ?? 0) > 0, `snowy days by season: ${JSON.stringify(Object.fromEntries(Object.entries(wx).map(([k, v]) => [k, v.snow ?? 0])))}`);
    },
    'spring brings showers, summer sun and autumn wind': async (t) => {
      const wx = await weatherOdds(t);
      const share = (season, k) => (wx[season][k] ?? 0) / Object.values(wx[season]).reduce((a, b) => a + b, 0);
      t.expect(share('spring', 'rain') > share('summer', 'rain') && share('summer', 'sunny') > share('winter', 'sunny') && share('autumn', 'wind') > share('summer', 'wind'), `the days by season: ${JSON.stringify(wx)}`);
    },
    'no storms in winter': async (t) => {
      const wx = await weatherOdds(t);
      t.expect(!wx.winter.storm, `${wx.winter.storm} stormy winter days`);
    },

    // ── sleeping through the last night of a season wakes Bloombot in the next one ──
    'sleeping through summer’s last night wakes to autumn, day 1': async (t) => {
      const slept = await sleepThroughSummer(t);
      t.expect(slept.ok && slept.before === 'summer' && slept.after === 'autumn' && slept.day === 1, `slept: ${JSON.stringify(slept)}`);
    },
    'waking into autumn brings its toast': async (t) => {
      await sleepThroughSummer(t);
      await t.step(0.1);
      t.expect(!!(await toastSeen(t, /Autumn is turning the leaves/, 30_000)), `no autumn toast (seen: ${await t.page.evaluate(() => window.__toasts.join(' | '))})`);
    },

    // ── saves and loads ──
    'a reload keeps the season': async (t) => {
      const { saved, s } = await reloadInWinter(t);
      t.expect(s.season === saved.season && s.year === saved.year && Math.abs(s.progress - saved.progress) < 0.02, `saved ${saved.season} (${saved.progress.toFixed(3)}), loaded ${s.season} (${s.progress.toFixed(3)})`);
    },
    'after a reload the pill still names the season and day': async (t) => {
      const { s } = await reloadInWinter(t);
      t.expect(/Winter, day 3 of 3/.test(s.pill), `the pill reads "${s.pill}"`);
    },
    'a garden saved before seasons existed starts a fresh spring': async (t) => {
      // ten days in, with no season saved
      await t.page.evaluate(async () => {
        const g = window.solarbloom;
        (g.sim.state.clock ??= { offset: 0.06 * 2880 }).offset += 9 * 2880;
        delete g.sim.state.seasons;
        await g.saveNow?.();
      });
      await reload(t);
      const s = await t.page
        .waitForFunction(() => (document.querySelector('#minimap .mm-season')?.innerText ?? '').includes('Spring'), null, { timeout: 5_000 })
        .catch(() => {})
        .then(() => seasonNow(t.page));
      t.expect(s.season === 'spring' && s.pill.includes('Spring, day 1 of 3') && s.day > 9, `game day ${s.day}, ${s.season}, the pill reads "${s.pill}"`);
      await t.shot('older-garden-fresh-spring');
    },

    // ── Cozy Mode: winter never slows the panels ──
    'Cozy Mode keeps a foggy winter day’s solar panels up': async (t) => {
      const cozy = await t.page.evaluate(() => {
        const g = window.solarbloom;
        const was = g.settings.cozyMode;
        g.sim.seasons.jumpTo('winter', 2);
        g.sim.weather.forceForTest('fog', 1e6);
        g.settings.cozyMode = false;
        g.applySettings();
        const off = g.sim.weather.effects().solar;
        g.settings.cozyMode = true;
        g.applySettings();
        const on = g.sim.weather.effects().solar;
        g.sim.seasons.jumpTo('summer', 2);
        const summer = g.sim.weather.effects().solar;
        g.settings.cozyMode = was;
        g.applySettings();
        return { off, on, summer };
      });
      t.expect(cozy.on >= 0.8 && cozy.off < cozy.on && cozy.summer === cozy.off, `foggy winter panels ${cozy.off} → ${cozy.on} in Cozy Mode; summer fog stays ${cozy.summer}`);
    },
  },
};

/** The season before `season`. */
const before = (season) => ({ spring: 'winter', summer: 'spring', autumn: 'summer', winter: 'autumn' })[season];

/**
 * Lets go of the toasts already shown or waiting (a new garden queues its own welcome news, and toasts take turns), and
 * starts a fresh record of every toast shown from now (several can come at once, so a single look could miss one).
 */
async function clearToasts(t) {
  await t.page.evaluate(() => {
    const toasts = window.solarbloom.hud.toasts;
    toasts.queue.length = 0;
    toasts.readUntil = 0;
    document.querySelector('#toasts')?.replaceChildren();
    window.__toasts = [];
    if (window.__toastWatch) return;
    window.__toastWatch = new MutationObserver(() => {
      for (const el of document.querySelectorAll('.toast')) {
        const text = el.innerText.replace(/\s+/g, ' ').trim();
        if (text && !window.__toasts.includes(text)) window.__toasts.push(text);
      }
    });
    window.__toastWatch.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}

/** A toast matching `re` seen since the last clearToasts (by default up to 10 s: toasts take turns): its text, or ''. */
const toastSeen = (t, re, timeout = 10_000) =>
  t.page.waitForFunction((src) => window.__toasts.find((x) => new RegExp(src).test(x)), re.source, { timeout, polling: 100 }).then((h) => h.jsonValue()).catch(() => '');

/** Each season's look (SeasonLook) at day 2 with its usual weather. */
async function looks(t, seasons) {
  const out = {};
  for (const season of seasons) {
    await goTo(t.page, season, 2, ARRIVE[season][0]);
    await frames(t, 3);
    out[season] = (await seasonNow(t.page)).look;
  }
  return out;
}

/** A winter whose first two days were snowy, on a snowy third day: how much snow lies, once the layer has built. */
async function deepSnow(t) {
  const deep = await t.page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.seasons.jumpTo('winter', 3);
    const today = s.clock.gameDay();
    let years = 0;
    while (years < 200 && !(s.weather.kindOn(today + years * 12 - 2) === 'snow' && s.weather.kindOn(today + years * 12 - 1) === 'snow')) years++;
    (s.state.clock ??= { offset: 0.06 * 2880 }).offset += years * 12 * 2880; // whole years on: still winter, day 3
    s.weather.forceForTest('snow', 1e6);
    return { years, season: s.seasons.season(), day: s.seasons.dayOfSeason() };
  });
  const read = () => t.page.evaluate(() => ({ cover: window.solarbloom.sim.seasons.snowCover(), shader: window.solarbloom.seasonShading.current.uSeasonB[2], sheets: window.solarbloom.snowSheets.count }));
  await t.page.waitForFunction(() => window.solarbloom.seasonShading.current.uSeasonB[2] >= 0.88 && window.solarbloom.snowSheets.count > 0, null, { timeout: 10_000 }).catch(() => {});
  return { deep, lying: await read() };
}

/** 30 years of each day's weather, counted by season and kind (the first year's day 1 left out). */
const weatherOdds = (t) =>
  t.page.evaluate(() => {
    const g = window.solarbloom;
    const st = g.sim.state.seasons.startDay;
    const count = {};
    for (let y = 0; y < 30; y++)
      for (let d = 0; d < 12; d++) {
        const day = st + y * 12 + d + 12;
        const season = g.sim.seasons.seasonOnDay(day);
        const k = g.sim.weather.kindOn(day);
        count[season] ??= {};
        count[season][k] = (count[season][k] ?? 0) + 1;
      }
    return count;
  });

/** The evening of summer's last day, then Bloombot sleeps the night. */
async function sleepThroughSummer(t) {
  await clearToasts(t);
  return t.page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.seasons.jumpTo('summer', 3);
    const f = s.clock.gameDayFraction();
    (s.state.clock ??= { offset: 0.06 * 2880 }).offset += (0.75 - f) * 2880; // evening
    s.tick(0.1);
    const before = s.seasons.season();
    const ok = s.clock.sleep();
    return { ok, before, after: s.seasons.season(), day: s.seasons.dayOfSeason() };
  });
}

/** Saves and reloads the garden from its slot, and waits until it is back. */
async function reload(t) {
  await t.page.goto(`${t.base}/?slot=1`, { waitUntil: 'domcontentloaded' });
  await waitForGame(t.page);
  await t.page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
}

/** Winter, day 3, saved and reloaded. Returns the season saved and the season after loading. */
async function reloadInWinter(t) {
  await goTo(t.page, 'winter', 3, 'snow');
  const saved = await t.page.evaluate(async () => {
    const g = window.solarbloom;
    await g.saveNow?.();
    return g.sim.seasons.now();
  });
  await reload(t);
  await t.page.waitForFunction(() => (document.querySelector('#minimap .mm-season')?.innerText ?? '').trim(), null, { timeout: 5_000 }).catch(() => {});
  return { saved, s: await seasonNow(t.page) };
}
