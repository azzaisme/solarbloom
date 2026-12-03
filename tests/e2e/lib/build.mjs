// Helpers for the build checks (tests/e2e/checks/build-menu.mjs, build-view.mjs, wire-tool.mjs, workshop.mjs and any
// later ground or build topic): an open patch of green park to build on, the build menu stepped through the way a
// player does, aiming at a square and placing on it with the real mouse, and a virtual pad.
//
// A topic's setup usually calls `greenPark(t)` (it keeps the patch in `t.state.home`), and each check starts with
// `stopBuilding(t)` so it begins from the same place whatever ran before it: the menu shut, nothing in hand, Fill off,
// no gift waiting, Bloombot back on the patch.

// ── frames and drawing ─────────────────────────────────────────────────────────────────────────────────────────────

/** Waits until the game has drawn `n` more frames (an input is seen once a frame, so a press is held over frames). */
export async function frames(t, n = 2) {
  const f0 = await t.run(() => window.solarbloom.frameNo);
  await t.page.waitForFunction(([f0, n]) => window.solarbloom.frameNo >= f0 + n, [f0, n], { timeout: 30_000, polling: 16 });
}

/** Waits until the ground has been redrawn after a change (the chunks rebuilt), then a frame or two. */
export async function drawn(t) {
  await t.page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 30_000 }).catch(() => {});
  await frames(t, 2);
}

// ── the patch of park to build on ──────────────────────────────────────────────────────────────────────────────────

/**
 * Greens the park (its ground restored, no pollution), hands over the build tools (the first fountain step's salvage
 * level), finds a patch of open lawn 4 squares by 2 west of the fountain, and stands Bloombot in the middle of it,
 * facing +x. Keeps the patch's corner in `t.state.home` and returns it; fails the setup if there is none.
 */
export async function greenPark(t) {
  const home = await t.run(() => {
    const g = window.solarbloom;
    for (const tile of g.sim.areas.tiles('park')) {
      if (tile.blocked || tile.feature === 'water') continue;
      tile.ground = 'restored';
      tile.pollution = 0;
      tile.bloom = Math.max(1, tile.bloom);
      g.sim.grid.touch(tile);
    }
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
    g.sim.inventory.add('stone', 20); // #925: paving costs Stone (1 for every 4 squares)
    // (the park's lawns are small pockets between its paths and beds)
    const open = (x, z) => {
      const tile = g.sim.grid.get('g', x, z);
      return !!tile && !tile.blocked && !tile.occupantId && (tile.feature ?? 'lawn') === 'lawn' && !g.cozy.plotUnder('g', x, z, 1);
    };
    for (let z = 9; z < 16; z++)
      for (let x = 4; x < 16; x++) {
        let ok = true;
        for (let dz = 0; dz < 2 && ok; dz++) for (let dx = 0; dx < 4 && ok; dx++) ok = open(x + dx, z + dz);
        if (ok) {
          g.chunks.markAll();
          return { x, z };
        }
      }
    return null;
  });
  if (!home) t.fail('no open patch of lawn to build on');
  t.state.home = home;
  await standHome(t);
  await drawn(t);
  return home;
}

/** Stands Bloombot in the middle of the patch (`t.state.home`), facing +x, following the camera. */
export async function standHome(t, home = t.state.home) {
  await t.run((home) => {
    const g = window.solarbloom;
    g.bot.cancelWalk?.();
    g.bot.teleport('g', home.x + 2, home.z + 1);
    g.bot.pose.facing = Math.PI / 2;
    g.bot.following = true;
  }, home);
}

/**
 * Puts everything a build check may have left back as a fresh check expects it: the build menu shut with no gift
 * waiting to open it, nothing in hand (back to the pulse), no wire end picked, Fill off, the build cursor and the
 * pointer back with the mouse, no pad, and Bloombot on the patch. Waits for the camera to come back down.
 */
export async function stopBuilding(t, { home = true } = {}) {
  await t.run(() => {
    const g = window.solarbloom;
    const m = g.hud.buildMenu;
    if (m.isOpen) g.doAction('buildMenu'); // as Q shuts it: the pause it holds goes too
    m.close();
    g.syncPanelPause();
    m.next = undefined; // a gift (#852 can bring one at any moment) would open the menu on itself next time
    g.fillOn = false;
    g.hud.buildBar.fillOn = false;
    g.selectTool('pulse');
    g.cursor = undefined;
    g.pointerAt = 0;
    if (window.__pad) {
      for (const b of window.__pad.buttons) Object.assign(b, { pressed: false, value: 0 });
      window.__pad.axes.fill(0);
    }
  });
  await t.page.mouse.up().catch(() => {});
  await t.page.mouse.up({ button: 'right' }).catch(() => {});
  if (home && t.state.home) await standHome(t);
  await t.page.waitForFunction(() => !window.solarbloom.camera.building, null, { timeout: 10_000 }).catch(() => {});
}

// ── aiming with the mouse ──────────────────────────────────────────────────────────────────────────────────────────

/** Where a ground square's middle (`h` above the ground) is on screen. */
export const screenOf = (t, x, z, h = 0.1) =>
  t.run(
    ([x, z, h]) => {
      const g = window.solarbloom;
      const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', x, z), h));
      return { x: v.x, y: v.y };
    },
    [x, z, h],
  );

/**
 * Waits until a square stops moving on screen (the camera glides into the build view, or over to where Bloombot was
 * stood), checking between drawn frames. Returns where it is.
 */
export async function stillOn(t, x, z, h = 0.1) {
  let s = await screenOf(t, x, z, h);
  for (let i = 0; i < 60; i++) {
    await frames(t, 3);
    const n = await screenOf(t, x, z, h);
    const still = Math.hypot(n.x - s.x, n.y - s.y) < 0.3;
    s = n;
    if (still) break;
  }
  return s;
}

/** The square the build aim is on, as [x, z] (or null). */
export const aimed = (t) =>
  t.run(() => {
    const tile = window.solarbloom.buildAim().p?.tile;
    return tile ? [tile.x, tile.z] : null;
  });

/** Moves the mouse onto a square once the view is still there, and lets the aim follow it. */
export async function pointAt(t, x, z, h = 0.1) {
  const s = await stillOn(t, x, z, h);
  await t.page.mouse.move(s.x, s.y);
  await frames(t, 2);
  return s;
}

/** Clicks a square with the left mouse button: places what is in hand there. */
export async function placeAt(t, x, z) {
  await pointAt(t, x, z);
  await t.page.mouse.down();
  await frames(t, 2);
  await t.page.mouse.up();
  await frames(t, 2);
}

/** Holds the left mouse button on one square, moves to another and lets go (a run, or with Fill on a patch). */
export async function dragAcross(t, from, to, { before } = {}) {
  await pointAt(t, from.x, from.z);
  await t.page.mouse.down();
  await frames(t, 2);
  const s = await screenOf(t, to.x, to.z);
  await t.page.mouse.move(s.x, s.y, { steps: 8 });
  await frames(t, 3);
  await before?.();
  await t.page.mouse.up();
  await frames(t, 2);
  await drawn(t);
}

/** Squares laid, by ground type (#915: every paving style counts as paving, every lawn as grass). */
export const laid = (t) =>
  t.run(() => {
    const p = window.solarbloom.sim.paths;
    return { paving: p.count('paving'), sand: p.count('sand'), soil: p.count('soil'), road: p.count('road'), grass: p.count('grass') };
  });

/** Lifts every square laid, of every style (the park's own paving comes back under grass). */
export async function liftAllPaths(t) {
  await t.run(() => {
    const g = window.solarbloom;
    for (const k of Object.keys(g.sim.state.laid ?? {})) for (const q of [...(g.sim.state.laid?.[k] ?? [])]) g.sim.paths.lift(...q.split(',').map(Number));
    g.chunks.markAll();
  });
  await drawn(t);
}

// ── the build menu ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Is the build menu open? */
export const isOpen = (t) => t.run(() => !!document.querySelector('#buildMenu.open'));
/** What is in Bloombot's hands (the tool). */
export const inHand = (t) => t.run(() => window.solarbloom.hud.currentTool);
/** The kind, group or piece the focus is on. */
export const focused = (t) =>
  t.run(() => {
    const a = document.activeElement;
    return a?.dataset?.kind ?? a?.dataset?.group ?? a?.dataset?.tool ?? null;
  });
/** The menu's panels in view (once a step's slide is over, the level stepped away from has gone), as one string. */
export const shown = (t) =>
  t.run(() =>
    [...document.querySelectorAll('#buildMenu .bm-col')]
      .filter((c) => !c.hidden)
      .map((c) => c.id || 'bmKindsCol')
      .join(','),
  );
/** The level in view: 'kind', 'group' or 'piece'. */
export const level = (t) => t.run(() => window.solarbloom.hud.buildMenu.at);

/** Presses a key `n` times, a couple of frames apart. */
export async function press(t, key, n = 1) {
  for (let i = 0; i < n; i++) {
    await t.page.keyboard.press(key);
    await frames(t, 2);
  }
}

/** Ends the menu's slides at once: the animations finished and the level stepped away from dropped. */
export async function finishSlides(t) {
  await t.run(() => {
    for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) a.finish();
    window.solarbloom.hud.buildMenu.settle();
  });
}

/**
 * Opens the build menu with Q (the way a player does) and waits for it, its opening slide done. A gift waiting to be
 * shown is dropped first unless `gift`.
 */
export async function openMenu(t, { gift = false } = {}) {
  if (!gift) await t.run(() => (window.solarbloom.hud.buildMenu.next = undefined));
  await t.page.keyboard.press('KeyQ');
  await t.page.waitForSelector('#buildMenu.open', { timeout: 10_000 });
  await finishSlides(t);
}

/** Shuts the menu straight away, without stepping back (still building), and lets the world run again. */
export const shutMenu = (t) =>
  t.run(() => {
    window.solarbloom.hud.buildMenu.close();
    window.solarbloom.syncPanelPause();
  });

/** Steps the open menu back to the kinds (as B / Esc would, short of shutting it). */
export async function toKinds(t) {
  await t.run(() => {
    const m = window.solarbloom.hud.buildMenu;
    for (let i = 0; i < 3 && m.at !== 'kind'; i++) m.back();
  });
  await finishSlides(t);
}

/** Opens the menu on the kinds, nothing in hand. */
export async function openKinds(t) {
  await stopBuilding(t);
  await openMenu(t);
  await toKinds(t);
}

/**
 * Clicks an element of the HUD with the real mouse. If something else would take the click, fails the check saying what
 * (rather than waiting out Playwright's half minute).
 */
export async function clickOn(t, sel, opts = {}) {
  try {
    await t.page.click(sel, { timeout: 5_000, ...opts });
  } catch (e) {
    const why = await t.run((sel) => {
      const el = document.querySelector(sel);
      if (!el) return 'it is not there';
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const name = (n) => (n ? `${n.tagName.toLowerCase()}${n.id ? `#${n.id}` : ''}${n.className && typeof n.className === 'string' ? `.${n.className.trim().replace(/\s+/g, '.')}` : ''}` : 'nothing');
      const inert = el.closest('[inert]');
      return `${Math.round(r.width)}×${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}; on top: ${name(top)}; inert: ${inert ? name(inert) : 'no'}; menu at ${window.solarbloom.hud.buildMenu.at}, columns ${[...document.querySelectorAll('#buildMenu .bm-col')].map((c) => `${c.id || 'kinds'}${c.hidden ? '(hidden)' : ''}[${c.className}]`).join(' ')}`;
    }, sel);
    t.fail(`could not click ${sel}: ${why}`);
  }
}

/** Clicks a kind on the open menu (its pieces, or Decorations' groups or Ground's types, slide in) and finishes the slide. */
export async function clickKind(t, kind) {
  await clickOn(t, `#buildMenu [data-kind="${kind}"]`);
  await finishSlides(t);
}

/** Clicks a group on the open menu (Decorations' group, or #915 Ground's type) and finishes the slide to its pieces. */
export async function clickGroup(t, group) {
  await clickOn(t, `#bmGroups [data-group="${group}"]`);
  await finishSlides(t);
}

/**
 * Takes a piece from the build menu with the mouse (Q, its kind, its group, a click on its card) and waits until it is
 * in hand and the menu has gone. Decorations go through All; Ground through the piece's type (`group`: Paving, where
 * the Road is, unless said). Returns whether it is in hand.
 */
export async function takeWithMouse(t, kind, tool, group) {
  await openMenu(t);
  await toKinds(t);
  await clickKind(t, kind);
  if (kind === 'decorations') await clickGroup(t, group ?? 'all');
  if (kind === 'paths') await clickGroup(t, group ?? 'paving');
  await clickOn(t, `#buildMenu.open [data-tool="${tool}"]`);
  const ok = await t.page
    .waitForFunction((tool) => window.solarbloom.hud.currentTool === tool && !document.querySelector('#buildMenu.open'), tool, { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  await afterMouseTake(t);
  return ok;
}

/**
 * The menu swallows every click for a moment after a piece is taken with the mouse (src/ui/BuildMenu.ts SWALLOW_MS,
 * 450 ms: the rest of that click, or a quick second one, must not build in the world). A player's next click comes
 * later than that; a check waits it out before its next click.
 */
export const afterMouseTake = (t) => t.settle(500);

/** Holds the camera's glide into the build view until it has arrived (looking down). */
export const lookingDown = (t) =>
  t.page.waitForFunction(() => window.solarbloom.camera.building && window.solarbloom.camera.pitch > 65, null, { timeout: 10_000, polling: 50 }).catch(() => {});

// ── a virtual pad ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Plugs in one standard pad the check drives (`window.__pad`), in place of any real one. */
export async function plugInPad(t) {
  await t.run(() => {
    const pad = {
      id: 'virtual pad (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = pad;
  });
}

/** Unplugs the virtual pad. */
export const unplugPad = (t) =>
  t.run(() => {
    navigator.getGamepads = () => [];
    delete window.__pad;
  });

/** Holds a pad button down or lets it go, over the frames it takes the game to see it. */
export async function padButton(t, i, down) {
  await t.run(([i, down]) => Object.assign(window.__pad.buttons[i], { pressed: down, value: down ? 1 : 0 }), [i, down]);
  await frames(t, 2);
}

/** A pad button pressed and let go. */
export async function padPress(t, i) {
  await padButton(t, i, true);
  await padButton(t, i, false);
}

/** The pad's buttons by name (standard mapping). */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, R3: 11, up: 12, down: 13, left: 14, right: 15 };
