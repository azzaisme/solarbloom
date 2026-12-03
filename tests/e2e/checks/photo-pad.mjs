// Photo mode 2 (#photo-2) with only a controller, as on a Steam Deck: no mouse or keyboard events at all. A new game at
// the Deck's size and preset, with the desktop build's preload stood in for (so the Deck's glyphs show). A virtual
// standard pad opens photo mode from the pause menu, walks the panel with the d-pad, presses rows with A, uses the
// shortcuts on Y, RT, View and the bumpers, moves the camera with the sticks, takes a picture with X, saves one and
// dismisses one on the card, leaves with B, and finds the saved picture in the Backpack's Collection.
// The pad is stepped a frame at a time (the game's own update), so every press is read exactly once.
import { QUIET_CSS, startGame } from '../lib/start-game.mjs';
import { BTN, PAD, foreignInput, watchForeignInput } from '../lib/ui.mjs';

const { A, B, X, Y, LB, RB, RT, VIEW, MENU, DOWN, LEFT, RIGHT } = BTN;
const tap = (t, b, times = 1) => t.run(([b, n]) => window.tap(b, n), [b, times]);
const stick = (t, axes, frames) => t.run(([a, n]) => window.stick(a, n), [axes, frames]);

const state = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const p = g.photo;
    const s = p.state;
    return {
      active: p.active, tab: s.tab, row: s.row, clean: s.clean, hideBot: s.hideBot, freeze: s.freeze, pose: p.pose, filter: p.filter, weather: p.weather, fov: g.camera.fovOverride,
      tilt: g.camera.pitchOffset, yaw: g.camera.snapshot().yawGoal, zoom: g.camera.zoomTarget, goal: [g.camera.goalPoint.x, g.camera.goalPoint.z], view: JSON.stringify(g.camera.snapshot()),
      shot: document.querySelector('#photoShot')?.classList.contains('on'), focus: document.activeElement?.dataset?.shot ?? document.activeElement?.textContent?.trim().slice(0, 30),
      best: g.photoAlbum.best.length, small: g.photoAlbum.others.length, style: g.glyphs.style, pick: p.rows('focus').find((r) => r.id === 'pick')?.off,
    };
  });

/** Out of photo mode (and any sheet), with what a visit keeps (the tab, hidden bloombot, freeze, clean) back to plain. */
async function plain(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const p = g.photo;
    if (document.querySelector('#photoShot.on')) window.tap(1); // B dismisses a card left up
    if (p.active) p.exit();
    Object.assign(p, { tab: 'view', hideBot: false, freeze: false, clean: false });
    g.closeAll();
    window.stick([0, 0, 0, 0], 2);
  });
}

/** Menu opens the pause menu; the d-pad finds "Photo mode"; A opens it. Returns whether the d-pad found it. */
async function enterPhoto(t) {
  await plain(t);
  await tap(t, MENU);
  await t.page.waitForSelector('#menu.open');
  let found = false;
  for (let i = 0; i < 12 && !found; i++) {
    found = await t.run(() => /Photo mode/.test(document.activeElement?.textContent ?? ''));
    if (!found) await tap(t, DOWN);
  }
  await tap(t, A);
  return found;
}

/** A check that starts in photo mode, ends out of it, and lets no mouse or key event reach the page. */
const inPhoto = (fn) => async (t) => {
  if (!(await enterPhoto(t))) t.fail('the d-pad did not reach "Photo mode" in the pause menu');
  await fn(t);
  t.expect(!(await foreignInput(t.page)), 'a mouse or keyboard event reached the page');
  await plain(t);
};

/** Takes a picture (X) and saves it (A) if the album has none yet. */
async function ensureSaved(t) {
  if ((await state(t)).best > 0) return;
  await enterPhoto(t);
  await tap(t, X);
  await t.page.waitForSelector('#photoShot.on');
  await tap(t, A);
  await t.page.waitForFunction(() => !document.querySelector('#photoShot').classList.contains('on'));
  await plain(t);
}

export default {
  topic: 'photo-pad',
  about: "Photo mode with only a controller on the Deck: the panel, the shortcuts, the sticks, taking and saving a picture.",
  areas: ['photo', 'pad', 'ui', 'camera'],
  start: 'none',
  setup: async (t) => {
    const { page, base } = t;
    await page.addInitScript(() => (window.solarbloomDesktop = { deck: true })); // the Deck build's preload: its glyphs and preset
    await page.addInitScript(PAD);
    await startGame(page, base, { query: 'gfx=deck' });
    await page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 120_000 }).catch(() => {});
    await t.settle(1500);
    await page.addStyleTag({ content: QUIET_CSS });
    await watchForeignInput(page);
    // the pad, stepped a frame at a time so every press is read exactly once
    await t.run(() => {
      const g = window.solarbloom;
      const pad = window.__pad;
      const set = (b, on) => {
        pad.buttons[b].pressed = on;
        pad.buttons[b].value = on ? 1 : 0;
      };
      window.tap = (b, times = 1) => {
        for (let i = 0; i < times; i++) {
          set(b, true);
          g.update(1 / 30);
          set(b, false);
          g.update(1 / 30);
        }
      };
      window.stick = (axes, frames) => {
        pad.axes = axes;
        for (let i = 0; i < frames; i++) g.update(1 / 30);
        pad.axes = [0, 0, 0, 0];
        g.update(1 / 30);
      };
      window.stick([0, 0.6, 0, 0], 3); // a nudge of the stick: the pad is in hand
    });
  },
  checks: {
    'the d-pad reaches "Photo mode" in the pause menu': async (t) => {
      t.expect(await enterPhoto(t), 'the d-pad did not reach "Photo mode"');
      t.expect(!(await foreignInput(t.page)), 'a mouse or keyboard event reached the page');
      await plain(t);
    },
    "A opens photo mode, with the Deck's glyphs": inPhoto(async (t) => {
      const s = await state(t);
      t.expect(s.active && s.style === 'deck', `active ${s.active}, glyphs ${s.style}`);
    }),
    "the help line is the pad's": inPhoto(async (t) => {
      const help = await t.page.locator('#photoBar .pb-help').textContent();
      t.expect(/left stick/.test(help) && /d-pad/.test(help) && /change the tab/.test(help), `the help line says "${help}"`);
    }),
    'rows with a button show its glyph': inPhoto(async (t) => {
      t.expect((await t.page.locator('#photoBar [data-glyph]').count()) > 0, 'no row shows a glyph');
    }),
    'all five tabs fit between L1 and R1': inPhoto(async (t) => {
      const strip = await t.run(() => { const s = document.querySelector('#photoBar .pb-tabs'); return [s.scrollWidth, s.clientWidth]; });
      t.expect(strip[0] <= strip[1], `the tabs take ${strip[0]} px in ${strip[1]}`);
      await t.settle(1500);
      await t.shot('pad-1-panel');
    }),
    'the tabs show L1 and R1': inPhoto(async (t) => {
      t.expect((await t.page.locator('#photoBar .pb-tabline svg.glyph').count()) === 2, 'the tab line does not show two glyphs');
    }),
    'd-pad right on the tabs opens Focus': inPhoto(async (t) => {
      await tap(t, RIGHT);
      const s = await state(t);
      t.expect(s.tab === 'focus' && s.row === -1, `tab ${s.tab}, row ${s.row}`);
    }),
    '"Pick a spot" says it needs a mouse': inPhoto(async (t) => {
      await tap(t, RIGHT);
      const s = await state(t);
      t.expect(/mouse/.test(s.pick ?? ''), `it says "${s.pick}"`);
    }),
    'd-pad down to the lens and right three times gives a longer lens': inPhoto(async (t) => {
      await tap(t, DOWN);
      await tap(t, RIGHT, 3);
      const s = await state(t);
      t.expect(s.tab === 'view' && s.row === 0 && s.fov !== undefined, `tab ${s.tab}, row ${s.row}, lens ${s.fov}`);
    }),
    'A on the Bloombot row hides Bloombot': inPhoto(async (t) => {
      await tap(t, RIGHT, 3);
      await tap(t, DOWN);
      await tap(t, A);
      const s = await state(t);
      t.expect(s.tab === 'bot' && s.hideBot, `tab ${s.tab}, hidden ${s.hideBot}`);
    }),
    'A again brings Bloombot back, and A on the pose row strikes a pose': inPhoto(async (t) => {
      await tap(t, RIGHT, 3);
      await tap(t, DOWN);
      await tap(t, A);
      await tap(t, A);
      await tap(t, DOWN);
      await tap(t, A);
      const s = await state(t);
      t.expect(!s.hideBot && s.pose === 'cheer', `hidden ${s.hideBot}, pose ${s.pose}`);
    }),
    'Y freezes, RT picks a filter, View the weather': inPhoto(async (t) => {
      await tap(t, Y);
      await tap(t, RT);
      await tap(t, VIEW);
      const s = await state(t);
      t.expect(s.freeze && s.filter === 'warm' && s.weather === 'sunny', `freeze ${s.freeze}, filter ${s.filter}, weather ${s.weather}`);
    }),
    'R1 twice from Bloombot goes round to View, and L1 back to Frame': inPhoto(async (t) => {
      await tap(t, RIGHT, 3); // the Bloombot tab
      await tap(t, RB, 2);
      const two = (await state(t)).tab;
      await tap(t, LB);
      const s = await state(t);
      t.expect(two === 'view' && s.tab === 'frame' && s.tilt === 0, `R1 twice: ${two}, L1: ${s.tab}, tilt ${s.tilt}`);
    }),
    'the left stick moves the camera': inPhoto(async (t) => {
      const was = await state(t);
      await stick(t, [1, 0, 0, 0], 20);
      const s = await state(t);
      t.expect(Math.hypot(s.goal[0] - was.goal[0], s.goal[1] - was.goal[1]) > 0.5, `the camera moved ${Math.hypot(s.goal[0] - was.goal[0], s.goal[1] - was.goal[1]).toFixed(2)}`);
    }),
    'the right stick turns the camera': inPhoto(async (t) => {
      const was = await state(t);
      await stick(t, [0, 0, 1, 0], 20);
      const s = await state(t);
      t.expect(Math.abs(s.yaw - was.yaw) > 5, `it turned ${Math.abs(s.yaw - was.yaw).toFixed(1)} degrees`);
    }),
    'the right stick zooms the camera': inPhoto(async (t) => {
      const was = await state(t);
      await stick(t, [0, 0, 0, -1], 20);
      const s = await state(t);
      t.expect(s.zoom !== was.zoom, `the zoom stayed ${s.zoom}`);
    }),
    'the last Frame row hides the panel': inPhoto(async (t) => {
      await tap(t, RIGHT, 4); // the Frame tab
      await tap(t, DOWN, 4);
      await tap(t, A);
      const s = await state(t);
      t.expect(s.tab === 'frame' && s.clean, `tab ${s.tab}, panel hidden ${s.clean}`);
    }),
    'a d-pad press brings the hidden panel back': inPhoto(async (t) => {
      await tap(t, RIGHT, 4);
      await tap(t, DOWN, 4);
      await tap(t, A);
      if (!(await state(t)).clean) t.fail('the last Frame row did not hide the panel');
      await tap(t, DOWN);
      t.expect(!(await state(t)).clean, 'the panel is still hidden');
    }),
    'X takes a picture: the card is up, Save in focus, nothing kept yet': inPhoto(async (t) => {
      const before = await state(t);
      await tap(t, X);
      await t.page.waitForSelector('#photoShot.on');
      const s = await state(t);
      t.expect(s.focus === 'keep' && s.best === before.best, `focus ${s.focus}, kept ${s.best - before.best}`);
      await t.settle(800);
      await t.shot('pad-2-save-or-dismiss');
    }),
    "the d-pad moves between the card's buttons": inPhoto(async (t) => {
      await tap(t, X);
      await t.page.waitForSelector('#photoShot.on');
      await tap(t, RIGHT);
      const moved = (await state(t)).focus;
      await tap(t, LEFT);
      const back = (await state(t)).focus;
      t.expect(moved === 'file' && back === 'keep', `right: ${moved}, left: ${back}`);
    }),
    'A saves the picture to the album, and photo mode stays open': inPhoto(async (t) => {
      const before = await state(t);
      await tap(t, X);
      await t.page.waitForSelector('#photoShot.on');
      await tap(t, X); // the shutter does nothing while the card is up
      await tap(t, A);
      await t.page.waitForFunction(() => !document.querySelector('#photoShot').classList.contains('on'));
      const s = await state(t);
      t.expect(s.best === before.best + 1 && s.active, `kept ${s.best - before.best}, active ${s.active}`);
    }),
    'B dismisses a picture: nothing more is kept': inPhoto(async (t) => {
      const before = await state(t);
      await tap(t, X);
      await t.page.waitForSelector('#photoShot.on');
      await tap(t, B);
      const s = await state(t);
      t.expect(!s.shot && s.best === before.best && s.small === before.small && s.active, `card up ${s.shot}, kept ${s.best - before.best} + ${s.small - before.small} small, active ${s.active}`);
    }),
    'B leaves photo mode, and the camera is exactly as it was': async (t) => {
      await plain(t);
      const before = await state(t);
      if (!(await enterPhoto(t))) t.fail('the d-pad did not reach "Photo mode"');
      await stick(t, [1, 0, 0, 0], 20);
      await stick(t, [0, 0, 1, 0], 20);
      await tap(t, B);
      const s = await state(t);
      t.expect(!s.active && s.view === before.view, `active ${s.active}; the view ${s.view === before.view ? 'is back' : `went ${before.view} -> ${s.view}`}`);
      t.expect(!(await foreignInput(t.page)), 'a mouse or keyboard event reached the page');
      await plain(t);
    },
    "the d-pad reaches the saved picture in Backpack's Collection, and A opens it": async (t) => {
      await ensureSaved(t);
      await t.run(() => window.solarbloom.hud.backpack.open('collection'));
      let onPhoto = false;
      for (let i = 0; i < 12 && !onPhoto; i++) {
        onPhoto = await t.run(() => !!document.activeElement?.dataset?.album);
        if (!onPhoto) await tap(t, DOWN);
      }
      t.expect(onPhoto, 'the d-pad did not reach the saved picture');
      await t.settle(1000);
      await t.shot('pad-3-collection');
      await tap(t, A);
      t.expect(await t.run(() => !!document.querySelector('.bp-photo-view img')), 'A did not open it');
      await t.settle(1000);
      await t.shot('pad-4-collection-photo');
      t.expect(!(await foreignInput(t.page)), 'a mouse or keyboard event reached the page');
      await plain(t);
    },
  },
};
