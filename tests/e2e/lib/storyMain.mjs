// #982: helpers for the main story's scene topics (story-main.mjs, story-ring2.mjs): what the scene box shows, waiting
// for a scene, pressing on through it, the toasts, and Watch again from the journal.

/** What the scene shows now, as the page draws it. */
export const view = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const v = g.story.runner.view;
    const el = document.querySelector('#scene');
    return {
      scene: g.story.runner.scene?.id ?? null,
      kind: v.kind,
      speaker: v.kind === 'line' ? v.speaker : null,
      page: !!el?.querySelector('.sc-box.page'),
      name: el?.querySelector('.sc-name')?.textContent ?? '',
      text: el?.querySelector('.sc-text')?.getAttribute('aria-label') ?? '',
      pic: (() => {
        const i = el?.querySelector('.sc-pic');
        return i && !i.hidden ? { src: i.getAttribute('src'), w: i.naturalWidth } : null;
      })(),
    };
  });

/** Waits until scene `id` is playing (and past the press guard). */
export async function playing(t, id, timeout = 30_000) {
  await t.page.waitForFunction((id) => window.solarbloom.story.runner.scene?.id === id && window.solarbloom.story.runner.view.kind !== 'framing', id, { timeout }).catch(() => {});
  await t.settle(400);
  const v = await view(t);
  t.expect(v.scene === id, `scene ${id} should be playing (${JSON.stringify(v).slice(0, 160)}; waiting on ${JSON.stringify(await t.run(() => window.solarbloom.story.runner.waitingOn ?? null))})`);
  return v;
}

/** Presses on through the scene, collecting every line said; returns them once it has ended. */
export async function readThrough(t, { shots = {}, max = 40 } = {}) {
  const said = [];
  let lastStep = -1;
  for (let i = 0; i < max; i++) {
    const v = await view(t);
    if (!v.scene) break;
    if (v.kind === 'line') {
      // a long line is read in pages (#981): it counts once, as the whole of it
      const line = await t.run(() => {
        const n = window.solarbloom.story.runner.now;
        return { step: n?.next ?? -1, text: n?.pages?.length ? n.pages.join(' ') : null };
      });
      const said1 = `${v.speaker}: ${line.text ?? v.text}`;
      if (lastStep !== line.step || said.at(-1) !== said1) said.push(said1);
      lastStep = line.step;
    }
    const at = await t.run(() => window.solarbloom.story.runner.scene && window.solarbloom.story.runner.scene.steps.length);
    void at;
    const step = await t.run(() => {
      const r = window.solarbloom.story.runner;
      const b = r.view;
      return b.kind;
    });
    if (shots[said.length] && step === 'line') {
      await t.settle(600);
      await t.shot(shots[said.length]);
      delete shots[said.length];
    }
    if (step === 'act') {
      // Bloombot's beat moves on by itself once it has played
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind !== 'act', null, { timeout: 8_000 }).catch(() => {});
      continue;
    }
    await t.page.keyboard.press('Enter');
    await t.settle(120);
    await t.page.keyboard.press('Enter');
    await t.settle(200);
  }
  await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
  return said;
}

/** The toasts on screen now (their words). */
export const toasts = (t) => t.run(() => [...document.querySelectorAll('#toasts > *')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()));

/**
 * Waits for a toast whose words match `re` to come up on screen (toasts take turns: the game's own news can be ahead
 * of it in the line); returns every toast seen meanwhile.
 */
export async function seeToast(t, re, timeout = 40_000) {
  const seen = new Set();
  for (let waited = 0; waited < timeout; waited += 500) {
    for (const x of await toasts(t)) seen.add(x);
    if ([...seen].some((x) => re.test(x))) break;
    await t.settle(500);
  }
  return [...seen];
}

/** Clears the toasts and anything left from another check. */
/**
 * #982: catches one of Bloombot's scene moves in the air for its shot. Watches Bloombot's height from the start of the
 * scene's step `step` (any step when left out) and, once it is `rise` above where the step began (or each of a list of
 * heights in turn, one shot each), stops the game's
 * clock (the engine's time scale, as the pause does), so the shot shows the move, not the landing (the headless page
 * runs at about a frame a second, too slow to time a shot of a one-second move). Call it before the scene starts;
 * `shotInAir` takes the shot and lets the clock go on.
 */
export async function catchInAir(t, scene, rise, step) {
  await t.run(({ scene, rises, step }) => {
    const g = window.solarbloom;
    if (window.__air) window.__air.done = true;
    const w = (window.__air = { y0: null, top: -Infinity, held: false, done: false, at: null, rises, stage: 0, lifts: [] });
    const tick = () => {
      if (w.done) return;
      const r = g.story.runner;
      const on = r.scene?.id === scene && (!step || r.scene.steps[(r.now?.next ?? 0) - 1]?.id === step);
      if (on) {
        const y = g.bot.world()[1];
        if (w.y0 === null) w.y0 = y;
        if (y > w.top) Object.assign(w, { top: y, at: [g.bot.pose.x, g.bot.pose.z] });
        if (!w.held && w.stage < w.rises.length && y - w.y0 >= w.rises[w.stage]) {
          w.held = true;
          w.lifts.push(y - w.y0);
          g.app.timeScale = 0;
        }
      }
      requestAnimationFrame(tick);
    };
    tick();
  }, { scene, rises: Array.isArray(rise) ? rise : [rise], step });
}

/**
 * The shot of a move `catchInAir` caught (the next of its heights); the game's clock goes on after it. Returns how
 * high it was caught, and the camera then.
 */
export async function shotInAir(t, name, timeout = 30_000) {
  await t.page.waitForFunction(() => window.__air?.held, null, { timeout }).catch(() => {});
  const air = await t.run(() => {
    const w = window.__air;
    const c = window.solarbloom.camera;
    return { held: w.held, lift: w.lifts[w.lifts.length - 1] ?? w.top - w.y0, at: w.at, pitch: c.pitchGoal, lens: c.fovOverride ?? null };
  });
  t.expect(air.held, `Bloombot is caught in the air for ${name} (${JSON.stringify(air)})`);
  // the clock is stopped, so the camera stops where it was gliding to: put it there (where the beat's shot was going)
  await t.run(() => {
    const c = window.solarbloom.camera;
    c.target.copy(c.goal);
    c.zoom = c.zoomGoal;
    c.yaw = c.yawGoal;
    if (c.explorePitch !== undefined) c.explorePitch = c.pitchGoal;
  });
  await t.settle(1500); // (a frame or two at the held moment)
  air.camera = await t.run(() => {
    const g = window.solarbloom;
    const c = g.camera;
    const p = c.entity.getPosition();
    const r = (n) => Math.round(n * 100) / 100;
    const [bx, by, bz] = g.bot.world();
    return { at: [r(p.x), r(p.y), r(p.z)], looks: [r(c.target.x), r(c.target.y), r(c.target.z)], bot: [r(bx), r(by), r(bz)], off: r(Math.hypot(p.x - bx, p.z - bz)), fov: r(c.cam.fov) };
  });
  await t.shot(name);
  await t.run(() => {
    const w = window.__air;
    w.held = false;
    if (++w.stage >= w.rises.length) w.done = true;
    window.solarbloom.app.timeScale = 1;
  });
  return air;
}

export async function clean(t) {
  await t.run(() => {
    const g = window.solarbloom;
    g.story.runner.skip();
    if (g.hud.backpack.isOpen) g.hud.backpack.close();
    g.oc?.panel.close();
    const T = g.hud.toasts;
    T.queue.length = 0;
    T.readUntil = 0;
    document.querySelector('#toasts').replaceChildren();
  });
}

/** Journal: Watch again plays the scene (from anywhere), and nothing about it changes. */
export async function watchAgain(t, id, shot) {
  await clean(t);
  const ok = await t.run((id) => {
    const g = window.solarbloom;
    g.hud.backpack.open('journal');
    const m = document.querySelector(`[data-moment="${id}"]`);
    m?.click();
    const w = document.querySelector('#bp-watch');
    w?.click();
    return { listed: !!m, button: !!w };
  }, id);
  t.expect(ok.listed && ok.button, `the journal should list ${id} with Watch again (${JSON.stringify(ok)})`);
  const v = await playing(t, id, 15_000);
  if (shot) {
    await t.settle(800);
    await t.shot(shot);
  }
  await readThrough(t);
  return v;
}
