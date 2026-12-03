// Epic #845: helpers for the house e2e scripts (house-rooms, house-grow-decor): Bloombot walks for real inside the
// house, the house grows with the real delivery, and Bloombot goes in through the front door with the real key.
//
// The house checks (tests/e2e/checks/house*.mjs) use the helpers below the line "for the checks": they wait on the game
// rather than on the clock, and they can bring the house to the level a check needs (or start a fresh garden when it
// has already grown past it), so every check can run on its own.
import { gameUrl, QUIET_CSS, waitForGame } from './start-game.mjs';

/** How long a slow step may take: E2E_TIMEOUT (ms) for slow software-rendered browsers, else 4 minutes. */
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const keyOf = (page, action) => page.evaluate((a) => window.solarbloom.bindings.keys[a].find((k) => !/^Mouse/.test(k)), action);
export const press = async (page, code) => page.keyboard.press(code.replace(/^Key/, '').replace(/^Digit/, ''));
export const prompt = (page) => page.evaluate(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
export const shot = async (page, dir, file) => {
  const css = await page.addStyleTag({ content: `${QUIET_CSS} #obj, #res { display: none !important; }` });
  await wait(400);
  await page.screenshot({ path: `${dir}/${file}` });
  await css.evaluate((e) => e.remove());
};

/** Walks Bloombot for real to cell (x, z) and faces (fx, fz). True once it is standing there. */
export const walkTo = async (page, x, z, fx, fz) => {
  const ok = await page.evaluate(
    ([x, z, fx, fz]) => {
      const g = window.solarbloom;
      g.bot.lastInput = 'keys';
      g.pointer.inside = false;
      window.__arrived = false;
      return g.bot.goToCell(g.bot.pose.roofId, x, z, { x: fx, z: fz }, () => (window.__arrived = true));
    },
    [x, z, fx, fz],
  );
  if (!ok) return false;
  await page.waitForFunction(() => window.__arrived === true, null, { timeout: LONG, polling: 250 }).catch(() => {});
  await wait(1200);
  return page.evaluate(([x, z]) => Math.floor(window.solarbloom.bot.pose.x) === x && Math.floor(window.solarbloom.bot.pose.z) === z, [x, z]);
};

/** Walks to a free square beside a piece of furniture (not through a wall), faces it, and reads the prompt. */
export const visit = async (page, id) => {
  const spot = await page.evaluate((id) => {
    const h = window.solarbloom.sim.house;
    const f = h.furniture().find((p) => p.id === id);
    const reach = h.reach();
    for (let x = f.x; x < f.x + f.w; x++)
      for (let z = f.z; z < f.z + f.d; z++)
        for (const [sx, sz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (reach.has(`${x + sx},${z + sz}`) && !h.wallBetween(x, z, x + sx, z + sz)) return [x + sx, z + sz, x, z];
    return null;
  }, id);
  if (!spot) return { ok: false, text: 'no square beside it' };
  const ok = await walkTo(page, ...spot);
  return { ok, text: await prompt(page) };
};

/** The room Bloombot stands in, and the inner walls' heights now. */
export const where = (page) =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const p = g.bot.pose;
    // every stretch of inner wall standing across the line from the camera to Bloombot's head (none should)
    const cam = g.camera.entity.getPosition();
    const floor = g.houseInside.floorY();
    const [ox, , oz] = [0, 400, 0];
    const head = { x: ox + p.x, y: floor + 0.6, z: oz + p.z };
    const blocking = g.houseInside.wallsNow().filter(({ line: [x0, z0, x1, z1], h }) => {
      // where the line from the camera to the head crosses the wall's plane
      const alongX = z0 === z1;
      const at = alongX ? oz + z0 : ox + x0;
      const a = alongX ? cam.z : cam.x;
      const b = alongX ? head.z : head.x;
      if ((a - at) * (b - at) > 0 || a === b) return false;
      const t = (at - a) / (b - a);
      const across = alongX ? cam.x + (head.x - cam.x) * t - ox : cam.z + (head.z - cam.z) * t - oz;
      const lo = alongX ? x0 : z0;
      const hi = alongX ? x1 : z1;
      const y = cam.y + (head.y - cam.y) * t;
      return across >= lo && across <= hi && y < floor + h;
    });
    return { room: g.sim.house.roomAt(Math.floor(p.x), Math.floor(p.z))?.id, walls: g.houseInside.wallHeights().map((h) => +h.toFixed(2)), blocking: blocking.length };
  });

export const grow = async (page, level) => {
  await page.evaluate(() => window.solarbloom.exitHouse());
  await wait(800);
  await page.evaluate(() => window.solarbloom.bot.teleport('g', 4.5, 6.5)); // at the door, in reach of the chests
  await wait(1500);
  const why = await page.evaluate((l) => {
    const g = window.solarbloom;
    g.sim.bot = { roofId: 'g', x: 4.5, z: 6.5 }; // where the sim reads Bloombot (it follows the pose each frame)
    for (let i = 0; i < 4 && g.sim.house.level < l; i++) g.sim.house.giveAll();
    return g.sim.house.level < l ? `${g.sim.house.problem()} (pose ${JSON.stringify(g.bot.pose)}, paused ${JSON.stringify(g.pause?.reasons ?? null)})` : '';
  }, level);
  if (why) console.log('  the house did not grow:', why);
  await page.waitForFunction((l) => window.solarbloom.sim.house.level === l, level, { timeout: 60_000 });
  await wait(1500);
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.bot.teleport('g', 4.5, 6.5);
    g.bot.turnTo(Math.PI);
    g.bot.lastInput = 'keys';
    g.pointer.inside = false;
  });
  // through the front door with the real key, once the prompt offers it
  await page.waitForFunction(() => /Go inside/.test(document.getElementById('prompt')?.innerText ?? ''), null, { timeout: 60_000, polling: 300 }).catch(() => {});
  await press(page, await keyOf(page, 'interact'));
  await page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'house', null, { timeout: 60_000, polling: 300 });
  // the first time in, the indoor shaders compile (slow in a software-rendered browser): wait until the camera has
  // reached Bloombot inside, then let it settle
  await page.waitForFunction(
    () => {
      const g = window.solarbloom;
      const c = g.camera.target;
      return c.y > 300 && Math.hypot(c.x - g.bot.pose.x, c.z - g.bot.pose.z) < 1.5;
    },
    null,
    { timeout: LONG, polling: 500 },
  );
  await wait(2500);
};

export const PROMPTS = { bed: /Sleep|bed is for the night/, radio: /Listen to the radio/, chest: /Open the chest/, shelf: /Look at the keepsake shelf/, desk: /Read your journal/ };

// ───────────── for the checks ─────────────

/** Every material the house asks for. */
export const MATERIALS = ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone'];
/** The house's levels by name. */
export const HOUSE_NAMES = ['ruined shed', 'shed', 'cottage', 'house', 'home'];
/** The settings every house check plays with (no hints, no vistas). */
export const HOUSE_SETTINGS = { hints: false, noVistas: true };

/** The fountain's first step (so the house can grow) and `n` of every material in the chests. */
export const stock = (page, n = 999) =>
  page.evaluate((n) => {
    const sv = window.solarbloom.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = n;
  }, n);

/** The light clock at a share of the day (0.4 a morning, 0.83 or 0.9 a night). The light follows over a few frames. */
export const timeOfDay = (page, f) =>
  page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += ((f - s.clock.dayFraction() + 1) % 1) * 2880;
  }, f);

/** The house's level now (0 the ruined shed … 4 the Home). */
export const levelOf = (page) => page.evaluate(() => window.solarbloom.sim.house.level);
/** True while Bloombot is inside the house. */
export const isInside = (page) => page.evaluate(() => window.solarbloom.bot.pose.roofId === 'house');
/** The tool in Bloombot's hands. */
export const inHand = (page) => page.evaluate(() => window.solarbloom.hud.currentTool);

/**
 * A fresh garden in slot 1, as the topic started it: the topic's setup keeps `t.state.query` (the URL's extra) and
 * `t.state.prep` (what its setup did to the new garden), and this does both again. For a check that needs the house
 * smaller than an earlier check has grown it.
 */
export async function restart(t) {
  const { page, base } = t;
  await page.goto(gameUrl(base, { query: t.state.query ?? '' }), { waitUntil: 'domcontentloaded' });
  await waitForGame(page);
  await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
  await t.state.prep?.(t);
}

/** Bloombot out of the house onto the doorstep (if it is inside). */
export async function goOut(page) {
  if (!(await isInside(page))) return;
  await page.evaluate(() => window.solarbloom.exitHouse());
  await page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'g' && !window.solarbloom.camera.isIndoors, null, { timeout: 30_000 });
}

/** Waits until Bloombot faces `facing` (Bloombot turns smoothly). */
export const facingDone = (page, facing) =>
  page
    .waitForFunction(
      (facing) => {
        const d = window.solarbloom.bot.pose.facing - facing;
        return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.05;
      },
      facing,
      { timeout: 30_000, polling: 100 },
    )
    .catch(() => {});

/** Stands Bloombot on (x, z) of a layer, facing an angle (0 south, π north), and lets the camera settle `ms`. */
export async function stand(page, roofId, x, z, facing, ms = 600) {
  await page.evaluate(
    ([roofId, x, z, facing]) => {
      const g = window.solarbloom;
      g.bot.teleport(roofId, x, z);
      g.bot.turnTo(facing);
      g.bot.following = true;
      g.bot.lastInput = 'keys';
      g.pointer.inside = false;
      g.camera.recentre?.();
    },
    [roofId, x, z, facing],
  );
  await facingDone(page, facing);
  await page.waitForTimeout(ms);
}

/** In through the front door with the real key, once the prompt offers it; waits until the camera is inside. */
export async function goIn(page) {
  await goOut(page);
  await stand(page, 'g', 4.5, 6.5, Math.PI, 200);
  await page.waitForFunction(() => /Go inside/.test(document.getElementById('prompt')?.innerText ?? ''), null, { timeout: 30_000, polling: 100 }).catch(() => {});
  await press(page, await keyOf(page, 'interact'));
  await page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'house', null, { timeout: 30_000, polling: 100 });
  await page.waitForFunction(
    () => {
      const g = window.solarbloom;
      const c = g.camera.target;
      return c.y > 300 && Math.hypot(c.x - g.bot.pose.x, c.z - g.bot.pose.z) < 1.5;
    },
    null,
    { timeout: 60_000, polling: 100 },
  );
  await page.waitForTimeout(400);
}

/**
 * Grows the house with the real delivery ("Give all", from the chests, Bloombot at the door) until it is `level`, then
 * goes in by the front door with the real key (unless `inside` is false: then Bloombot waits on the doorstep).
 */
export async function growTo(page, level, { inside = true } = {}) {
  if ((await levelOf(page)) < level) {
    await goOut(page);
    const why = await page.evaluate((l) => {
      const g = window.solarbloom;
      g.bot.teleport('g', 4.5, 6.5); // at the door, in reach of the chests
      g.sim.bot = { roofId: 'g', x: 4.5, z: 6.5 }; // where the sim reads Bloombot (it follows the pose each frame)
      for (let i = 0; i < 4 && g.sim.house.level < l; i++) g.sim.house.giveAll();
      return g.sim.house.level < l ? `${g.sim.house.problem()}` : '';
    }, level);
    if (why) throw new Error(`the house did not grow to ${level}: ${why}`);
    await page.waitForFunction((l) => window.solarbloom.sim.house.level === l, level, { timeout: 30_000 });
  }
  if (inside && !(await isInside(page))) await goIn(page);
  if (!inside) await goOut(page);
}

/**
 * The house at exactly `level` (a fresh garden first if it has grown past it), Bloombot inside (or on the doorstep if
 * `inside` is false).
 */
export async function atLevel(t, level, opts) {
  if ((await levelOf(t.page)) > level) await restart(t);
  await growTo(t.page, level, opts);
}

/** The house at `level` or bigger, Bloombot inside (or on the doorstep), hands free. */
export async function atLeast(t, level, opts) {
  await t.run(() => window.solarbloom.hud.currentTool !== 'pulse' && window.solarbloom.selectTool('pulse'));
  await growTo(t.page, Math.max(level, await levelOf(t.page)), opts);
}

/** walkTo, waiting for the walk rather than a fixed time: true once Bloombot stands on (x, z), facing (fx, fz). */
export const walk = async (page, x, z, fx, fz) => {
  const ok = await page.evaluate(
    ([x, z, fx, fz]) => {
      const g = window.solarbloom;
      g.bot.lastInput = 'keys';
      g.pointer.inside = false;
      window.__arrived = false;
      return g.bot.goToCell(g.bot.pose.roofId, x, z, { x: fx, z: fz }, () => (window.__arrived = true));
    },
    [x, z, fx, fz],
  );
  if (!ok) return false;
  await page.waitForFunction(() => window.__arrived === true, null, { timeout: 60_000, polling: 100 }).catch(() => {});
  // the last turn to face, and the camera catching up
  await page.waitForTimeout(500);
  return page.evaluate(([x, z]) => Math.floor(window.solarbloom.bot.pose.x) === x && Math.floor(window.solarbloom.bot.pose.z) === z, [x, z]);
};

/** visit, with walk: to a free square beside a piece of furniture, facing it; and the prompt there. */
export const visitPiece = async (page, id) => {
  const spot = await page.evaluate((id) => {
    const h = window.solarbloom.sim.house;
    const f = h.furniture().find((p) => p.id === id);
    if (!f) return null;
    const reach = h.reach();
    for (let x = f.x; x < f.x + f.w; x++)
      for (let z = f.z; z < f.z + f.d; z++)
        for (const [sx, sz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (reach.has(`${x + sx},${z + sz}`) && !h.wallBetween(x, z, x + sx, z + sz)) return [x + sx, z + sz, x, z];
    return null;
  }, id);
  if (!spot) return { ok: false, text: `no square beside the ${id}` };
  const ok = await walk(page, ...spot);
  return { ok, text: await prompt(page) };
};

/** Clean review shots: no toasts, no objective or resource lines. */
export const reviewShot = async (t, name) => {
  const css = await t.page.addStyleTag({ content: `${QUIET_CSS} #obj, #res { display: none !important; }` });
  await t.settle(150);
  const path = await t.shot(name);
  await css.evaluate((e) => e.remove());
  return path;
};

/**
 * Keeps every toast's text in `window.__toastLog`, on this page and every page it loads after. Call once, in a topic's
 * setup. Toasts take turns (a new garden queues its own welcome news, only a few wait and the oldest waiting is
 * dropped), so a toast can wait its turn for many seconds, be gone before a check looks, or never show at all: each is
 * kept as the game raises it (its words, keys filled in), and again as it shows on screen.
 */
export async function recordToasts(page) {
  const install = () => {
    if (window.__toastLog) return;
    window.__toastLog = [];
    // as the game raises it
    const wrap = () => {
      const ts = window.solarbloom?.hud?.toasts;
      if (!ts) return false;
      if (ts.__logged) return true;
      ts.__logged = true;
      const raise = ts.toast.bind(ts);
      ts.toast = (html, ...rest) => {
        try {
          const el = document.createElement('div');
          el.innerHTML = String(html).replace(/<small>/g, ' <small>');
          window.__toastLog.push((el.textContent ?? '').replace(/\s+/g, ' ').trim());
        } catch {}
        return raise(html, ...rest);
      };
      return true;
    };
    if (!wrap()) {
      const timer = setInterval(() => wrap() && clearInterval(timer), 20);
    }
    // as it shows
    const seen = new WeakSet();
    const grab = () =>
      document.querySelectorAll('#toasts .toast').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        requestAnimationFrame(() => window.__toastLog.push((el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()));
      });
    new MutationObserver(grab).observe(document, { childList: true, subtree: true });
  };
  await page.addInitScript(install);
  await page.evaluate(install);
}
/** Every toast seen on this page load, oldest first. */
export const toastLog = (page) => page.evaluate(() => window.__toastLog ?? []);
/** The first toast seen on this page load that matches `re` (waits up to `ms` for one), or ''. */
export const toastLike = (page, re, ms = 30_000) =>
  page
    .waitForFunction(([src, fl]) => (window.__toastLog ?? []).find((x) => new RegExp(src, fl).test(x)) ?? false, [re.source, re.flags], { timeout: ms, polling: 100 })
    .then((h) => h.jsonValue())
    .catch(() => '');
