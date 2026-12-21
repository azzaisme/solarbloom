// Helpers for the story group's Lucky Cat topics (tests/e2e/checks/cat-secret.mjs, cat-sight.mjs, cat-rewards.mjs),
// taken from the old tests/e2e/cat-proof.e2e.mjs: helpers put in the page, the camera's settling, turning the view
// round a cat until it can be seen, the pointer on a cat, and finding a cat with the Interact key.

/** The same word list as tests/cat-secrecy.test.ts. */
export const CAT_WORD = /\b(cats?|kitt(?:y|en|ens)|kitties|meows?|mews?|paws?|pawprints?|whiskers?|purr\w*|felines?|tabby|something (?:small|little)|hiding (?:nearby|close by|close|here))\b|🐱|🐈|🐾|😺|😸/i;

/** A tip or prompt's words on one line. */
export const flat = (s) => s.replace(/\n/g, ' ') || 'nothing';

/**
 * Puts the helpers in the page: `__paws()` (whether any paw-print hint shows), `__meows` (meows counted), `aim`
 * (bloombot at a spot, the camera on it), `hide` (a cat hides at the next free spot), `goTo` (bloombot beside a cat,
 * facing it) and `view` (bloombot just beyond a spot, seen from a heading, in the overview). With `grow`, the park's
 * free ground is restored and in bloom.
 */
export async function catHelpers(t, { grow = true } = {}) {
  await t.run((grow) => {
    const g = window.solarbloom;
    const s = g.sim;
    // E23.11 dropped the old paw chip (#pawBtn); the hint is the trail of prints drawn in front of a hiding cat
    window.__paws = () => {
      const chip = document.querySelector('#pawBtn');
      const views = [...(g.cat.views?.values?.() ?? [])];
      const active = g.sim.state.cat.active;
      return { chip: !!chip && !chip.hidden, prints: views.some((v) => !!v.prints), activePrints: !!(active && g.cat.views?.get(active.id)?.prints) };
    };
    window.__meows = 0;
    const meow = g.sfx.meow.bind(g.sfx);
    g.sfx.meow = (...a) => (window.__meows++, meow(...a));
    if (grow) {
      for (const tile of s.areas.tiles('park')) {
        if (tile.blocked || tile.occupantId || tile.feature === 'water') continue;
        tile.ground = 'restored';
        tile.pollution = 0;
        tile.bloom = Math.max(1, tile.bloom);
        s.grid.touch(tile);
      }
      g.chunks.markAll();
    }
    window.aim = (x, z, zoom = 1.5) => {
      g.bot.teleport('g', x, z);
      g.camera.recentre();
      g.camera.zoomTo(zoom);
      for (let i = 0; i < 200; i++) g.camera.update(0.05);
      g.hud.hideTip();
    };
    /** A cat hides at a free spot (the camera is on the park, so the usual out-of-view pick is skipped). */
    window.__nextSpot = 0;
    window.hide = (variant) => {
      // a cat still hiding goes, and so does its drawn view: a view left behind stays in Interact's list (CatVisuals
      // views), and a new cat at the same spot would lose Interact to it (the old one comes first, claims nothing)
      const prev = s.state.cat.active;
      if (prev) g.cat.hide(prev.id, false);
      s.state.cat.active = undefined;
      const spots = s.cat.candidates();
      const a = spots[window.__nextSpot++ % spots.length];
      if (!a || !s.cat.spawn(a.id)) return undefined;
      if (variant) s.state.cat.active.variant = variant;
      return { id: s.state.cat.active.id, anchor: a.id, x: a.pos[0], z: a.pos[2] };
    };
    window.goTo = (c) => {
      g.bot.teleport('g', c.x + 0.9, c.z + 0.9);
      g.bot.pose.facing = Math.atan2(c.x - (c.x + 0.9), c.z - (c.z + 0.9));
      g.camera.recentre();
      for (let i = 0; i < 120; i++) g.camera.update(0.05);
    };
    window.view = (x, z, yaw = g.camera.heading, zoom = 2, tilt = 0) => {
      const yr = (yaw * Math.PI) / 180;
      g.overviewOn = true;
      g.camera.turnTo(yaw, true);
      g.camera.pitchOffset = tilt; // a player's tilt (0: the camera's own pitch)
      // just beyond the spot; if that cell is taken, nearer the camera side instead (still within reach)
      for (const k of [0.8, 0.6, -0.8]) {
        g.bot.teleport('g', x - Math.sin(yr) * k, z - Math.cos(yr) * k);
        const b = g.bot.world();
        if (Math.hypot(b[0] - x, b[2] - z) < 1.3) break;
      }
      g.camera.zoomTo(zoom);
      for (let i = 0; i < 240; i++) g.camera.update(0.05);
    };
  }, grow);
}

/** Waits until the camera has stopped: at its goals (point, zoom, heading), and still across two looks. */
export async function settleCamera(t) {
  await t.page
    .waitForFunction(
      () => {
        const c = window.solarbloom.camera;
        const p = c.entity.getPosition();
        const g = c.goalPoint;
        const key = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
        const still = window.__camKey === key;
        window.__camKey = key;
        const there = Math.hypot(c.target.x - g.x, c.target.z - g.z) < 0.01 && Math.abs(c.zoom - c.zoomTarget) < 0.005 && Math.abs(c.yaw - c.heading) < 0.1;
        return still && there;
      },
      null,
      { timeout: 15_000, polling: 100 },
    )
    .catch(() => {});
  await frames(t, 3);
}

/** Waits `n` drawn frames. */
export const frames = (t, n) => t.run((n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n)), n);

/**
 * Before the first find a cat only answers when the player can see it: as a player would, the view turns around the
 * cat (a quarter turn at a time) until enough of it shows. Returns that heading (with `best`, the one that shows the
 * most of it), or undefined.
 */
export async function lookAround(t, c, zoom, best = false) {
  const start = await t.run(() => window.solarbloom.camera.heading);
  let top;
  for (const turn of [0, 90, 180, 270, 45, 135, 225, 315]) {
    await t.run(([c, yaw, zoom]) => window.view(c.x, c.z, yaw, zoom), [c, start + turn, zoom]);
    await settleCamera(t);
    const px = await t.run(() => window.solarbloom.catSeenPixels(window.solarbloom.sim.state.cat.active.id));
    if (px >= 100 && !best) {
      await frames(t, 5); // the frame's own measure catches up (Game.measureCatsAfterFrame)
      return start + turn;
    }
    if (px >= 100 && (!top || px > top.px)) top = { yaw: start + turn, px };
  }
  return top?.yaw;
}

/**
 * Optionally frames a view (bloombot just beyond the spot, the overview's free pointer), then puts the pointer on the
 * cat and reads what it shows: the tip, bloombot's prompt, and how much of the cat is drawn. With `shot`, a screenshot
 * with the tip on screen (an expect that it is).
 */
export async function pointAtCat(t, view, shot) {
  const page = t.page;
  if (view) {
    await t.run((v) => window.view(v.x, v.z, v.yaw, v.zoom, v.tilt ?? 0), view);
    await settleCamera(t);
  }
  const at = await t.run(() => {
    const g = window.solarbloom;
    g.overviewOn = true;
    g.hud.hideTip();
    const id = g.sim.state.cat.active.id;
    const sc = g.camera.onScreen(g.cat.targetWorld(id), 0);
    const c = g.cat.targetWorld(id);
    const b = g.bot.world();
    return sc && { x: sc.x, y: sc.y, px: g.catSeenPixels(id), visible: g.catVisible(id), botDist: Math.hypot(b[0] - c.x, b[2] - c.z) };
  });
  if (!at) return undefined;
  await page.mouse.move(at.x + 40, at.y + 40);
  await frames(t, 2);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  // a hand on the mouse never rests quite still: the pointer keeps moving by a pixel every frame until the tip is up
  // (after 1.5 s of no movement bloombot's own preview takes the tip back)
  await t.run(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    let k = 0;
    const app = window.solarbloom.app;
    window.__jiggle = () => el?.dispatchEvent(new PointerEvent('pointermove', { clientX: x + (k++ % 2), clientY: y, pointerType: 'mouse', pointerId: 1, bubbles: true }));
    window.__jiggle();
    app.on('frameupdate', window.__jiggle);
  }, at);
  await page.waitForFunction(() => document.querySelector('#tip')?.style.display !== 'none' && document.querySelector('#tip')?.innerText.trim(), null, { timeout: 5_000, polling: 50 }).catch(() => {});
  const read = await t.run(({ x, y }) => {
    const tip = document.querySelector('#tip');
    const g = window.solarbloom;
    const el = document.elementFromPoint(x, y);
    return {
      tip: tip && tip.style.display !== 'none' ? tip.innerText : '',
      prompt: document.querySelector('#prompt')?.innerText ?? '',
      under: el ? `${el.tagName}#${el.id}.${el.className}` : 'none',
      hit: g.catHit(x, y) ?? 'none',
    };
  }, at);
  if (shot && read.tip) {
    // the shot must show the tip: a watcher notes if it is hidden at any moment while the frame is captured, and the
    // shot is taken again then. For the capture only, the pointer counts as in use (a hand resting on the mouse)
    await t.run(() => (window.solarbloom.pointerRecent = () => true));
    let held = false;
    for (let n = 0; n < 4 && !held; n++) {
      await page.waitForFunction(() => document.querySelector('#tip')?.style.display !== 'none', null, { timeout: 5_000, polling: 50 }).catch(() => {});
      await t.run(() => {
        const tip = document.querySelector('#tip');
        window.__tipHeld = tip.style.display !== 'none';
        window.__tipWatch?.disconnect();
        window.__tipWatch = new MutationObserver(() => {
          if (tip.style.display === 'none') window.__tipHeld = false;
        });
        window.__tipWatch.observe(tip, { attributes: true, attributeFilter: ['style'] });
      });
      await t.shot(shot);
      held = await t.run(() => {
        window.__tipWatch.disconnect();
        return window.__tipHeld && document.querySelector('#tip').style.display !== 'none';
      });
    }
    await t.run(() => delete window.solarbloom.pointerRecent); // back to the class's own
    t.expect(held, `${shot}: the tip should be on screen in the shot`);
  } else if (shot) await t.shot(shot);
  await t.run(() => window.solarbloom.app.off('frameupdate', window.__jiggle));
  return { ...at, ...read };
}

/**
 * Bloombot's prompt beside the hiding cat, read in bloombot's own view (the map's overview shows no world prompts, by
 * design since 8 Dec 2026): the overview left, bloombot where `view` put it (just beyond the spot) and turned to face
 * the cat, the camera on the same heading. Waits up to `wait` ms for "Say hello" (the cat is measured after a frame).
 * Returns the prompt, bloombot's distance from the cat and whether the cat counts as seen.
 */
export async function helloBeside(t, wait = 3_000) {
  await t.page.mouse.move(5, 5);
  await t.run(() => {
    const g = window.solarbloom;
    g.hud.hideTip();
    g.overviewOn = false;
    const v = g.cat.targetWorld(g.sim.state.cat.active.id);
    const b = g.bot.world();
    g.bot.pose.facing = Math.atan2(v.x - b[0], v.z - b[2]);
    for (let i = 0; i < 120; i++) g.camera.update(0.05);
  });
  await settleCamera(t);
  await t.page.waitForFunction(() => /Say hello/.test(document.querySelector('#prompt')?.innerText ?? ''), null, { timeout: wait, polling: 100 }).catch(() => {});
  return t.run(() => {
    const g = window.solarbloom;
    const id = g.sim.state.cat.active.id;
    const v = g.cat.targetWorld(id);
    const b = g.bot.world();
    return { prompt: document.querySelector('#prompt')?.innerText ?? '', botDist: Math.hypot(b[0] - v.x, b[2] - v.z), visible: g.catVisible(id), overview: g.overviewOn };
  });
}

/** Back to bloombot's own view a few tiles from the cat, the pointer out of the way. */
export async function backToBloombot(t, c) {
  await t.page.mouse.move(5, 5);
  await t.run((c) => {
    const g = window.solarbloom;
    g.overviewOn = false;
    g.bot.following = true;
    g.camera.pitchOffset = 0;
    g.hud.hideTip();
    window.aim(c.x + 4, c.z + 4, 1.3);
  }, c);
}

const SAY_HELLO = '#interactPrompt, .interact-prompt, #prompt';

/**
 * Bloombot walks up to the hiding cat `c` and finds it with the Interact key (before the first find, the view first
 * turns until the cat can be seen). Expects the find; returns what the cat panel says and the find count.
 */
export async function findWith(t, c, label) {
  const page = t.page;
  const known = await t.run(() => window.solarbloom.sim.cat.known);
  if (known) {
    await t.run((c) => window.goTo(c), c);
    await frames(t, 20); // ground just changed under it (a dead patch) is drawn again over the next frames
  } else {
    t.expect((await lookAround(t, c, 1.6)) !== undefined, `${label}: the view should turn until the cat can be seen`);
  }
  // a player turns bloombot to the cat before saying hello: Interact only offers a cat in front of bloombot
  await t.run(() => {
    const g = window.solarbloom;
    const v = g.cat.targetWorld(g.sim.state.cat.active.id);
    const [bx, , bz] = g.bot.world();
    if (v) g.bot.pose.facing = Math.atan2(v.x - bx, v.z - bz);
  });
  const hello = () => t.run((sel) => /Say hello/.test(document.querySelector(sel)?.textContent ?? ''), SAY_HELLO);
  await page.waitForFunction((sel) => /Say hello/.test(document.querySelector(sel)?.textContent ?? ''), SAY_HELLO, { timeout: 5_000 }).catch(() => {});
  if (!(await hello())) {
    // something nearer wins the prompt (Interact takes the nearest target): as a player would, step round to another
    // side of the cat, facing it, until bloombot offers to say hello
    const cells = await t.run(() => {
      const g = window.solarbloom;
      const v = g.cat.targetWorld(g.sim.state.cat.active.id);
      const out = [];
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          const x = Math.floor(v.x) + dx;
          const z = Math.floor(v.z) + dz;
          const d = Math.hypot(x + 0.5 - v.x, z + 0.5 - v.z);
          if (d > 0.4 && d < 2 && g.bot.walker.walkable(g.bot.pose.roofId, x, z)) out.push({ x, z, d });
        }
      return out.sort((a, b) => a.d - b.d);
    });
    for (const cell of cells) {
      await t.run((cell) => {
        const g = window.solarbloom;
        const v = g.cat.targetWorld(g.sim.state.cat.active.id);
        g.bot.teleport('g', cell.x + 0.5, cell.z + 0.5);
        const [bx, , bz] = g.bot.world();
        g.bot.pose.facing = Math.atan2(v.x - bx, v.z - bz);
      }, cell);
      await page.waitForFunction((sel) => /Say hello/.test(document.querySelector(sel)?.textContent ?? ''), SAY_HELLO, { timeout: 2_000 }).catch(() => {});
      if (await hello()) break;
    }
  }
  const prompt = await t.run((sel) => document.querySelector(sel)?.textContent ?? '', SAY_HELLO);
  const found0 = await t.run(() => window.solarbloom.sim.state.cat.found);
  // what stands between the key and the cat, if it isn't found (a panel, the menu, the cat not seen, too far)
  const why = await t.run(() => {
    const g = window.solarbloom;
    const c = g.sim.state.cat.active;
    const a = c && g.sim.cat.anchor(c.anchorId);
    const b = g.bot.pose;
    return {
      px: c ? Math.round(g.catSeenPixels(c.id)) : null,
      dist: a ? +Math.hypot(a.pos[0] - b.x, a.pos[2] - b.z).toFixed(2) : null,
      catPanel: !!document.querySelector('#catPanel') && !document.querySelector('#catPanel').hidden,
      // the cats Interact can pick from (drawn views) against the one hiding
      views: g.cat.ids(), active: c?.id ?? null,
      modal: g.hud.modalOpen,
      paused: !!g.paused,
    };
  });
  await page.keyboard.press('e');
  await page.waitForFunction((n) => window.solarbloom.sim.state.cat.found > n, found0, { timeout: 5_000 }).catch(() => {});
  // the panel opens
  await page.waitForFunction(() => document.querySelector('#catPanel')?.hidden === false && (document.querySelector('#catPanelBody')?.innerText ?? '').trim(), null, { timeout: 5_000 }).catch(() => {});
  await frames(t, 5);
  await t.run(() => (window.solarbloom.overviewOn = false));
  const r = await t.run(() => ({ found: window.solarbloom.sim.state.cat.found, panel: document.querySelector('#catPanelBody')?.innerText ?? '', last: window.solarbloom.sim.state.cat.lastReward }));
  t.expect(r.found === found0 + 1, `${label}: bloombot should find the cat with Interact${prompt ? ` ("${prompt.trim()}")` : ''}${r.found === found0 + 1 ? '' : ` ${JSON.stringify(why)}`}`);
  return r;
}

/** A cat has been found in this game (one is hidden and found if not): the hints are open from then on. */
export async function catKnown(t) {
  if (await t.run(() => window.solarbloom.sim.cat.known)) return;
  const c = await t.run(() => window.hide());
  if (!c) t.fail('no cat could hide');
  await findWith(t, c, 'a first cat');
}
