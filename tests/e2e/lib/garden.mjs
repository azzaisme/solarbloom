// Shared helpers for the garden checks (farm, compost, crossbreed, fruit trees, seasons): running code in the game,
// standing Bloombot in front of things, reading the prompt and panels, and passing game days for the farm alone.
import { readFileSync } from 'node:fs';

export const DAY = 2880;

/** Runs `fn(g, s, arg)` in the page, with the game (`g`) and its simulation (`s`) in scope. */
export const game = (t, fn, arg) =>
  t.page.evaluate(({ src, arg }) => new Function('g', 's', 'arg', `return (${src})(g, s, arg)`)(window.solarbloom, window.solarbloom.sim, arg), { src: fn.toString(), arg });

/** Waits for `n` drawn frames. */
export const frames = (t, n = 2) => t.page.evaluate((n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n)), n);

/** The prompt line's text now. */
export const prompt = (t) => t.page.evaluate(() => document.querySelector('#prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');

/** The prompt once it matches `re` (it is set once a frame), or whatever it shows after `timeout`. */
export async function promptFor(t, re, timeout = 10_000) {
  await t.page
    .waitForFunction(({ src, flags }) => new RegExp(src, flags).test(document.querySelector('#prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? ''), { src: re.source, flags: re.flags }, { timeout, polling: 'raf' })
    .catch(() => {});
  return prompt(t);
}

/** The open object panel's text ('' when none is open). */
export const panel = (t) => t.page.evaluate(() => (document.querySelector('#ocPanel.open') ? document.querySelector('#ocPanel')?.innerText.replace(/\s+/g, ' ').trim() : ''));

/** The open panel's text once it matches `re` (it opens on a later frame), or whatever it shows after `timeout`. */
export async function panelFor(t, re, timeout = 5_000) {
  await t.page
    .waitForFunction(({ src, flags }) => !!document.querySelector('#ocPanel.open') && new RegExp(src, flags).test(document.querySelector('#ocPanel')?.innerText.replace(/\s+/g, ' ').trim() ?? ''), { src: re.source, flags: re.flags }, { timeout })
    .catch(() => {});
  return panel(t);
}

/** Presses Interact (E) once. */
export async function pressE(t) {
  await t.page.keyboard.press('KeyE');
  await frames(t, 3);
}

/** Closes an open panel with Escape, as a player does. */
export async function closePanel(t) {
  if (!(await t.page.$('#ocPanel.open'))) return;
  await t.page.keyboard.press('Escape');
  await t.page.waitForSelector('#ocPanel.open', { state: 'detached', timeout: 5_000 }).catch(() => {});
  await frames(t, 2);
}

/**
 * Closes any open panel, then stands Bloombot on a free tile beside (x, z), facing it, and waits until a drawn frame
 * shows it facing that tile (something early in a fresh game can still turn it: it is set again until it stays).
 * Returns false if it can't.
 */
export async function face(t, x, z) {
  await closePanel(t); // a panel left open (a check that stopped early) hides the prompt and takes Interact
  for (let tries = 0; tries < 5; tries++) {
    const ok = await game(
      t,
      (g, s, { x, z }) => {
        for (const [dx, dz, facing] of [[0, 1, Math.PI], [0, -1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2]]) {
          const u = s.grid.get('g', x + dx, z + dz);
          if (!u || u.blocked || u.occupantId || u.feature === 'water') continue;
          g.bot.pose.x = x + dx + 0.5;
          g.bot.pose.z = z + dz + 0.5;
          g.bot.pose.facing = facing;
          g.bot.walk = undefined; // a click that fell through a closing panel would walk it off the spot
          return true;
        }
        return false;
      },
      { x, z },
    );
    if (!ok) return false;
    await frames(t, 4);
    const f = await game(t, (g) => g.bot.front());
    if (f.x === x && f.z === z) return true;
  }
  return false;
}

/** Moves the game clock on to the next mid-morning, so a picture is in daylight (nothing is ticked). */
export const morning = (t) =>
  game(t, (g, s) => {
    const f = s.clock.gameDayFraction();
    s.state.time += ((((0.3 - f) % 1) + 1) % 1) * 2880;
  });

/**
 * Passes `n` game days for the farm's own systems only (the rest of the world is left alone), in 30 s steps, held in
 * `season` if one is given. Instant: nothing waits on real time.
 */
export const days = (t, n, { season, systems = ['farm', 'compost', 'farmExtras'] } = {}) =>
  game(
    t,
    (g, s, { n, season, systems }) => {
      for (let i = 0, steps = Math.round((n * 2880) / 30); i < steps; i++) {
        s.state.time += 30;
        if (season) s.seasons.jumpTo(season);
        for (const k of systems) s[k].tick(30);
      }
    },
    { n, season, systems },
  );

/** Passes farm days half a day at a time until `until(g, s, arg)` holds, at most `max` days. Returns the days passed. */
export async function daysUntil(t, until, arg, { max = 8, step = 0.25, season, systems } = {}) {
  let passed = 0;
  while (passed < max && !(await game(t, until, arg))) {
    await days(t, step, { season, systems });
    passed += step;
  }
  return passed;
}

/** The virtual gamepad (tests/e2e/gamepad-driver.js), as an init script for the page. */
export const PAD_SCRIPT =
  readFileSync(new URL('../gamepad-driver.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\ninstallVirtualPad(); window.padDriver = padDriver; window.installVirtualPad = installVirtualPad;';

/** Presses and lets go of pad button `b` over a few frames (the page has the virtual pad). */
export async function pressPad(t, b) {
  await t.page.evaluate(async (b) => {
    const frames = (n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n));
    window.__pad.buttons[b].pressed = true;
    window.__pad.buttons[b].value = 1;
    await frames(2);
    window.__pad.buttons[b].pressed = false;
    window.__pad.buttons[b].value = 0;
    await frames(2);
  }, b);
}

/** Moves the focus onto `sel` with the d-pad (`dev` 'pad') or the arrow keys, as a player would. True once there. */
export async function moveTo(t, sel, dev) {
  for (let i = 0; i < 80; i++) {
    const dir = await t.page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const c = document.activeElement;
      if (!el) return 'missing';
      if (c === el) return 'here';
      if (!c || c === document.body) return 'down';
      const a = c.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      return Math.abs(dy) > 6 ? (dy > 0 ? 'down' : 'up') : dx > 0 ? 'right' : 'left';
    }, sel);
    if (dir === 'here') return true;
    if (dir === 'missing') return false;
    if (dev === 'pad') await pressPad(t, { up: 12, down: 13, left: 14, right: 15 }[dir]);
    else await t.page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]);
    await frames(t, 1);
  }
  return false;
}

// ── the seasons (#830) ──

/** Greens the park with its trees fully grown, and looks at its trees. */
export const greenPark = (page) =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    for (const u of s.areas.tiles('park')) {
      if (!s.restoration.isEligible(u)) continue;
      s.restoration.complete(u, 'pulse');
      u.bloom = 3 + ((u.x + u.z) % 2);
      u.treeAt = undefined; // grown, not saplings
      s.grid.touch(u);
    }
    s.state.progression.coreActivated = true;
    s.areas.clear('park', true);
    g.chunks.markAll();
    g.bot.teleport('g', 10.5, 9.5);
    g.camera.glide(12, 0, 10, 1);
  });

/** The season now, the map's season pill, the toasts showing, the season's look on screen and the weather. */
export const seasonNow = (page) =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const n = g.sim.seasons.now();
    return {
      ...n,
      day: g.sim.clock.gameDay(),
      pill: document.querySelector('#minimap .mm-season')?.innerText.trim() ?? '',
      toasts: [...document.querySelectorAll('.toast')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()),
      look: g.seasonNow,
      weather: g.sim.weather.kind(),
      flakes: g.weatherVisuals.flakesShown,
    };
  });

/**
 * Moves the year to `season` (day `day`) with a fixed weather. For a dry or snowy picture, waits (up to 10 s) for the
 * last weather's rain to ease out (it fades over a few seconds).
 */
export async function goTo(page, season, day, weather) {
  await page.evaluate(
    ([season, day, weather]) => {
      const g = window.solarbloom;
      g.sim.seasons.jumpTo(season, day);
      g.sim.weather.forceForTest(weather, 1e6);
    },
    [season, day, weather],
  );
  if (weather !== 'rain' && weather !== 'storm') await page.waitForFunction(() => window.solarbloom.weatherVisuals.rainA < 0.02, null, { timeout: 10_000 }).catch(() => {});
}

const HIDE_TOASTS = '#toasts, .toast { display: none !important; }';
/** Hides the toasts for a clean picture. */
export const hideToasts = (page) => page.addStyleTag({ content: HIDE_TOASTS });
/** Shows the toasts again. */
export const showToasts = (page) => page.evaluate((css) => document.querySelectorAll('style').forEach((st) => st.textContent === css && st.remove()), HIDE_TOASTS);
