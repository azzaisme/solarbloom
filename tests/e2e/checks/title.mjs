// E22.12 (#350), E23.7.1 (#446), E23.11: splash, title, a new garden, play, quit to the title and load it again, with
// the keyboard alone (this topic) or the pad alone (title-pad, built from the same `titleTopic`), at 1280 x 800. Also:
// nothing of the 3D world shows before the loading screen fades, the loading bar moves through real steps, no model or
// chunk pops in during the 5 s after the fade, the title keeps its frame rate, and a garden is renamed, deleted or
// started over only after it asks.
//
// The topic's setup plays the start as a player does (splash, title, Play, slot 1, the day question, the loading
// screen) and writes what it saw to t.state; the checks on that part read it.
// SLOW=<rate> runs the hold-to-confirm checks on a CPU slowed that many times (#585), as on a busy machine.
import { writeFileSync, mkdirSync } from 'node:fs';
import { BTN, go, moveTo, padPress, usePad, waitForPlay } from '../lib/ui.mjs';

/** The title topic for one device: 'keys' (keyboard alone) or 'pad' (the pad alone). */
export function titleTopic(dev) {
  const pad = dev === 'pad';
  const anyButton = (page) => (pad ? padPress(page, BTN.A) : page.keyboard.press('Space'));
  const checks = {
    'the splash shows the logo, with no world behind it': (t) => t.expect(t.state.splash, 'the splash or its logo is missing, or a world exists behind it'),
    'the splash is gone once the title shows': (t) => t.expect(t.state.splashGone, 'the splash is still up with the title'),
    "the title holds the Deck preset's 30 frames a second": (t) => t.expect(t.state.fps >= 30, `the title ran at ${t.state.fps.toFixed(0)} frames a second (${t.state.fpsWhy})`),
    'the title menu is Play and Settings': (t) => t.expect(t.state.menuOk, `the menu is ${t.state.menuIds}`),
    'the title panel covers the left third': (t) => t.expect(t.state.leftThird, 'the panel is not the left third of the screen'),
    [`${pad ? 'the d-pad' : 'the arrow keys'} reach Play and slot 1`]: (t) => {
      t.expect(t.state.reachPlay, 'Play was not reached');
      t.expect(t.state.reachSlot, 'slot 1 was not reached');
    },
    'a new garden asks how its days go': (t) => t.expect(/How should the days go\?/.test(t.state.question), `it asked "${t.state.question}"`),
    "the game's own day is focused first, Follow my clock beside it": (t) => {
      t.expect(t.state.ownDayFirst, "The game's own day is not focused first, or Follow my clock is missing");
      t.expect(t.state.reachYes, "The game's own day was not reached");
    },
    'Bloombot’s walk and turn frames are ready when the loading screen appears': (t) =>
      t.expect(t.state.frames.length === 2 && t.state.frames.every(Boolean), `the frames: ${JSON.stringify(t.state.frames)}`),
    'the loading screen shows a tip': (t) => t.expect((t.state.tip ?? '').length > 10, `the tip was "${t.state.tip}"`),
    'the loading bar moves through real steps to 100': (t) => {
      const seen = t.state.barSteps;
      t.expect(seen.length >= 2 && Math.min(...seen) < 100 && Math.max(...seen) === 100, `the bar showed ${seen.join(', ')}`);
    },
    'the game fades in with the ground round Bloombot drawn': (t) => {
      const r = t.state.ready;
      t.expect(r.s.models === 1 && r.s.view === 1 && r.pending === 0 && r.loaded > 0, `${r.loaded} chunks, ${r.pending} near and ${r.far} in all still to draw, steps ${JSON.stringify(r.s)}`);
    },
    "the title's first input picks the glyph set": (t) => t.expect(t.state.ready.device === (pad ? 'pad' : 'keys'), `the glyph set is ${t.state.ready.device}`),
    "the new garden runs on the game's own day": (t) => t.expect(t.state.ready.realClock === false, 'it follows the real clock'),
    'no model or chunk pops in during the first 5 s': async (t) => {
      const { page } = t;
      // the fade itself first; then the world's own time stops (streaming and model loading don't) and two frames 5 s
      // apart must match. The pause's dim is left out of the comparison.
      const since = Date.now() - t.state.fadedAt;
      if (since < 600) await t.settle(600 - since);
      // the HUD is left out too: with keys, the "turn the camera" tip times out in these 5 s, and that is not the world
      // popping in
      const style = await page.addStyleTag({ content: 'body.paused canvas#app { filter: none !important; transition: none !important; } #hud, #toasts { visibility: hidden !important; }' });
      await page.evaluate(() => window.solarbloom.setPaused(true));
      await t.settle(700);
      const a = await page.screenshot();
      await t.settle(5000);
      const b = await page.screenshot();
      const diff = await frameDiff(page, a, b);
      await page.evaluate(() => window.solarbloom.setPaused(false));
      await style.evaluate((s) => s.remove());
      if (diff >= 0.003) {
        const out = `docs/review/e2e/${t.topic}`;
        mkdirSync(out, { recursive: true });
        writeFileSync(`${out}/popin-a.png`, a);
        writeFileSync(`${out}/popin-b.png`, b);
      }
      t.expect(diff < 0.003, `${(diff * 100).toFixed(2)}% of the frame changed`);
    },
    'quitting from the menu lands on the title, with no splash a second time': async (t) => {
      const q = await quitToTitle(t);
      t.expect(q.reach, 'Quit to title was not reached in the menu');
      t.expect(q.landed, 'it did not land on the title, or the splash showed again');
    },
    'quitting saves slot 1 with its header': async (t) => {
      await quitToTitle(t);
      const head = await t.run(() => JSON.parse(localStorage.getItem('solarbloom.save.1.head')));
      t.expect(head && head.name === 'Garden 1' && head.version >= 8 && !head.rules && head.played >= 0 && !!head.region && !!head.step, `slot 1's header: ${JSON.stringify(head)}`);
    },
    'Load brings back the same game, where it was left': async (t) => {
      const { page } = t;
      const q = await quitToTitle(t);
      t.state.quit = undefined; // back in the game after this
      if (await page.$('#tPress')) await anyButton(page);
      await page.waitForSelector('#tPlay');
      t.expect(await moveTo(page, '#tPlay', dev), 'Play was not reached');
      await go(page, dev);
      await page.waitForSelector('#tLoad1');
      t.expect(await moveTo(page, '#tLoad1', dev), 'Load on slot 1 was not reached');
      await go(page, dev);
      await waitForPlay(page);
      const after = await t.run(() => ({ seed: window.solarbloom.sim.state.seed, time: window.solarbloom.sim.state.time }));
      t.expect(after.seed === q.before.seed && after.time >= q.before.time, `seed ${q.before.seed} -> ${after.seed}, time ${q.before.time.toFixed(1)} -> ${after.time.toFixed(1)}`);
    },
  };

  /** Walks a little, then quits to the title from the menu (once; later checks find it done). */
  async function quitToTitle(t) {
    if (t.state.quit) return t.state.quit;
    const { page } = t;
    if (pad) {
      await page.evaluate(() => (window.__pad.axes[1] = -1));
      await t.settle(1000);
      await page.evaluate(() => (window.__pad.axes[1] = 0));
    } else {
      await page.keyboard.down('KeyW');
      await t.settle(1000);
      await page.keyboard.up('KeyW');
    }
    // #975: a step off the jetty hands Bloombot his first page and the Journal opens at it: put it away first
    await page.waitForFunction(() => !window.solarbloom.sim.journal.firstPageDue(window.solarbloom.bot.pose.roofId, window.solarbloom.bot.pose.x, window.solarbloom.bot.pose.z), null, { timeout: 5_000 }).catch(() => {});
    await t.settle(1800);
    await t.run(() => window.solarbloom.hud.backpack?.isOpen && window.solarbloom.hud.backpack.close());
    const before = await t.run(() => ({ seed: window.solarbloom.sim.state.seed, time: window.solarbloom.sim.state.time }));
    if (pad) await padPress(page, BTN.MENU);
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#menu.open');
    const reach = await moveTo(page, '#menu-title', dev);
    await Promise.all([page.waitForNavigation({ timeout: 60_000 }), go(page, dev)]);
    await page.waitForSelector('#tPress');
    const landed = await t.run(() => !document.querySelector('#splash') && !window.solarbloom);
    t.state.quit = { before, reach, landed };
    return t.state.quit;
  }

  if (!pad) Object.assign(checks, keyChecks());
  else Object.assign(checks, padChecks());

  return {
    topic: pad ? 'title-pad' : 'title',
    about: `Splash, title, a new garden, quit and load again, with the ${pad ? 'pad' : 'keyboard'} alone; a garden changes only after it asks.`,
    areas: pad ? ['ui', 'title', 'pad', 'input', 'save'] : ['ui', 'title', 'input', 'save'],
    start: 'none',
    setup: async (t) => {
      const { page, base } = t;
      page.setDefaultTimeout(60_000);
      if (pad) await usePad(page);
      const s = t.state;
      // cold start: the splash, then the title; no game exists yet, so nothing of the world can show
      await page.goto(`${base}/`);
      await page.waitForSelector('#splash');
      s.splash = await t.run(() => !window.solarbloom && !!document.querySelector('#splash .sp-logo'));
      if (!pad) await t.shot('splash', { still: false });
      await page.waitForSelector('#tPress', { timeout: 6000 });
      s.splashGone = await t.run(() => !document.querySelector('#splash:not(.gone)'));
      // the title keeps its frame rate (it draws no 3D). Measured with the tab in front and showing, once the splash's
      // fade is over. A combined run once measured 1 a second here for the pad: the most likely cause is Chromium
      // treating the page as in the background (it then gives about one animation frame a second); the keyboard's run
      // takes a screenshot just before, the pad's took none. The failure message says how the page stood.
      await page.bringToFront();
      await t.settle(300);
      const m = await t.run(() => new Promise((r) => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r({ fps: n / 2, seen: document.visibilityState, focus: document.hasFocus() }); })(); }));
      s.fps = m.fps;
      s.fpsWhy = `the page was ${m.seen}${m.focus ? ', focused' : ', not focused'}`;
      if (!pad) await t.shot('title-press');
      // "Press any button", then a new game on slot 1
      await anyButton(page);
      await page.waitForSelector('#tPlay');
      s.menuIds = await t.run(() => [...document.querySelectorAll('.t-side button')].map((b) => b.id).join());
      s.menuOk = await t.run(() => [...document.querySelectorAll('.t-side button')].map((b) => b.id).join() === (document.querySelector('#tQuit') ? 'tPlay,tSettings,tQuit' : 'tPlay,tSettings'));
      s.leftThird = await t.run(() => { const r = document.querySelector('.t-side').getBoundingClientRect(); return Math.abs(r.width - innerWidth / 3) < 2 && r.left === 0; });
      await t.shot(`title-menu-${dev}`);
      s.reachPlay = await moveTo(page, '#tPlay', dev);
      await go(page, dev);
      await page.waitForSelector('#tStart1');
      s.reachSlot = await moveTo(page, '#tStart1', dev);
      if (!pad) await t.shot('title-slots');
      await go(page, dev);
      // E23.7.1 (#446): a new garden asks how its days go; take the game's own day (the first answer, focused)
      await page.waitForSelector('#tYes');
      s.question = await t.run(() => document.querySelector('#tConfirmText').textContent);
      s.ownDayFirst = await t.run(() => document.activeElement?.id === 'tYes' && /own day/.test(document.querySelector('#tYes').textContent) && /Follow my clock/.test(document.querySelector('#tAlt').textContent));
      if (!pad) await t.shot('title-clock');
      s.reachYes = await moveTo(page, '#tYes', dev);
      await go(page, dev);
      // the loading screen covers everything until the first view is complete
      await page.waitForSelector('#loading:not(.gone):not([hidden])', { timeout: 120_000 });
      s.frames = await page.locator('#loading .ld-frame img').evaluateAll((images) => images.map((image) => image.complete && image.naturalWidth > 0));
      const seen = new Set();
      for (;;) {
        const l = await t.run(() => ({ now: Number(document.querySelector('#loading .ld-bar')?.getAttribute('aria-valuenow') ?? -1), gone: document.querySelector('#loading')?.classList.contains('gone'), tip: document.querySelector('#loading .ld-tip')?.textContent ?? '' }));
        seen.add(l.now);
        if (s.tip === undefined && l.now > 0) {
          s.tip = l.tip;
          if (!pad) await t.shot('loading', { still: false });
        }
        if (l.gone) break;
        await t.settle(100);
      }
      s.fadedAt = Date.now();
      s.barSteps = [...seen].sort((a, b) => a - b);
      s.ready = await t.run(() => {
        const g = window.solarbloom;
        g.pause.clear('blur');
        const st = g.loadSteps();
        // E23.2.6 / #561: third person fades in once the ground round bloombot (two chunks out) is drawn
        return { s: st, pending: g.chunks.pendingNear(g.camera.target, 32), far: g.chunks.pending, loaded: g.chunks.loadedCount, device: g.bot.lastInput, realClock: g.sim.clock.real };
      });
    },
    checks,
  };

  /** The keyboard's own checks: rename, and delete with its hold-to-confirm dialog. */
  function keyChecks() {
    return {
      'a garden is renamed only after it asks': async (t) => {
        const { page } = t;
        await gardens(t);
        await t.shot('title-load');
        t.expect(await moveTo(page, '#tRename1', dev), 'Rename was not reached');
        await go(page, dev);
        await page.waitForSelector('#tName1');
        await page.keyboard.press('Control+A');
        await page.keyboard.type('Saltwind');
        await page.keyboard.press('Tab');
        await go(page, dev);
        await page.waitForSelector('#tYes');
        const asked = await t.run(() => document.querySelector('#tConfirmText').textContent);
        t.expect(/Rename this garden to "Saltwind"\?/.test(asked), `renaming asked "${asked}"`);
        await moveTo(page, '#tYes', dev);
        await go(page, dev);
        const renamed = await page.waitForFunction(() => JSON.parse(localStorage.getItem('solarbloom.save.1.head')).name === 'Saltwind', null, { timeout: 10_000 }).then(() => true, () => false);
        t.expect(renamed, 'the slot was not renamed');
        await page.keyboard.press('Escape'); // back to the menu
      },
      'deleting asks first, with Keep my garden focused': async (t) => {
        const name = await deleteDialog(t);
        const d = await t.run(() => { const d = document.querySelector('[role=alertdialog]'); return d ? { title: d.querySelector('h2').textContent, focus: document.activeElement?.className ?? '' } : undefined; });
        t.expect(d?.title === `Delete ${name}?` && /cf-keep/.test(d.focus), `the dialog: ${JSON.stringify(d)}`);
        await t.shot('title-confirm');
        await closeDialog(t);
      },
      'a quick Enter keeps the garden and goes back to Delete': async (t) => {
        const { page } = t;
        await deleteDialog(t);
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role=alertdialog]', { state: 'detached' });
        t.expect(await saved(t), 'the garden is gone');
        t.expect((await t.run(() => document.activeElement?.id)) === 'tDelete1', 'the focus is not back on Delete');
      },
      'Esc backs out of the delete dialog, the garden kept': async (t) => {
        const { page } = t;
        await deleteDialog(t);
        await page.keyboard.press('Escape');
        await page.waitForSelector('[role=alertdialog]', { state: 'detached' });
        t.expect((await saved(t)) && !!(await page.$('#tLoad1')), 'the garden is gone');
      },
      'letting go of Hold to delete early does nothing': async (t) => {
        const { page } = t;
        await deleteDialog(t);
        t.expect(await moveTo(page, '.cf-go', dev), 'Hold to delete was not reached');
        await page.keyboard.down('Enter');
        await t.settle(350);
        await page.keyboard.up('Enter');
        await t.settle(200);
        t.expect((await saved(t)) && !!(await page.$('[role=alertdialog]')), 'the garden went, or the dialog closed');
        await closeDialog(t);
      },
      'a one-second hold deletes the garden, and the slot is empty again': async (t) => {
        const { page } = t;
        await deleteDialog(t);
        t.expect(await moveTo(page, '.cf-go', dev), 'Hold to delete was not reached');
        const deleted = await holdToConfirm(
          page,
          () => page.keyboard.down('Enter'),
          () => page.keyboard.up('Enter'),
          () => !localStorage.getItem('solarbloom.save.1') && !localStorage.getItem('solarbloom.save.1.head'),
        );
        if (deleted) await page.waitForSelector('#tStart1');
        t.expect(deleted && (await t.run(() => !document.querySelector('#tLoad1') && !document.querySelector('[role=alertdialog]'))), 'the garden was not deleted, or the slot still shows it');
      },
    };
  }

  /** The pad's own checks: the gardens open on the latest one, and Start over with its hold-to-confirm dialog. */
  function padChecks() {
    return {
      'the gardens open on Carry on of the last-played garden': async (t) => {
        await gardens(t);
        t.expect(await t.run(() => document.activeElement?.id === 'tLoad1' && !!document.querySelector('.t-slot.latest #tLoad1')), `the focus is on ${await t.run(() => document.activeElement?.id)}`);
      },
      'starting a garden over asks first': async (t) => {
        await startOverDialog(t);
        const h = await t.run(() => document.querySelector('[role=alertdialog] h2').textContent);
        t.expect(/^Start .+ over\?$/.test(h), `the dialog asks "${h}"`);
        await padPress(t.page, BTN.B);
      },
      'a quick A keeps the garden': async (t) => {
        const { page } = t;
        await startOverDialog(t);
        await padPress(page, BTN.A); // A on Keep my garden
        await page.waitForSelector('[role=alertdialog]', { state: 'detached' });
        t.expect(await t.run(() => !!localStorage.getItem('solarbloom.save.1') && document.activeElement?.id === 'tStart1'), 'the garden is gone, or the focus left Start over');
      },
      'holding A on Hold to start over asks how the days go': async (t) => {
        const asked = await holdStartOver(t);
        t.expect(asked, 'it did not ask how the days go');
        if (asked) await padPress(t.page, BTN.B); // back out before anything is cleared
      },
      'B backs out of the days question, the garden still there': async (t) => {
        const { page } = t;
        const asked = await holdStartOver(t);
        if (!asked) t.fail('holding A did not ask how the days go');
        await padPress(page, BTN.B);
        await page.waitForSelector('#tConfirmText', { state: 'detached' });
        t.expect(await saved(t), 'the garden is gone');
      },
    };
  }

  /** The title's gardens (slot cards), from a fresh title, with slot 1 saved. */
  async function gardens(t) {
    const { page, base } = t;
    // leaving a game saves it (beforeunload); a saved game is kept
    if (await t.run(() => !!window.solarbloom?.saveNow)) await t.run(() => window.solarbloom.saveNow());
    if (!(await saved(t))) t.fail('no garden in slot 1 to work with');
    await page.goto(`${base}/?title=1&intro=0`);
    await page.waitForSelector('#tPress');
    await slowDown(page);
    await anyButton(page);
    await page.waitForSelector('#tPlay');
    t.expect(await moveTo(page, '#tPlay', dev), 'Play was not reached');
    await go(page, dev);
    await page.waitForSelector(pad ? '#tStart1' : '#tDelete1');
  }

  /** The delete dialog for slot 1; returns the garden's name. */
  async function deleteDialog(t) {
    const { page } = t;
    await gardens(t);
    const name = await t.run(() => JSON.parse(localStorage.getItem('solarbloom.save.1.head'))?.name);
    t.expect(await moveTo(page, '#tDelete1', dev), 'Delete was not reached');
    await go(page, dev);
    await page.waitForSelector('[role=alertdialog]');
    return name;
  }

  async function startOverDialog(t) {
    const { page } = t;
    await gardens(t);
    t.expect(await moveTo(page, '#tStart1', dev), 'Start over was not reached');
    await go(page, dev);
    await page.waitForSelector('[role=alertdialog]');
  }

  /** Holds A on Hold to start over; true once it asks how the days go. */
  async function holdStartOver(t) {
    const { page } = t;
    await startOverDialog(t);
    t.expect(await moveTo(page, '.cf-go', dev), 'Hold to start over was not reached with the d-pad');
    return holdToConfirm(
      page,
      () => page.evaluate(() => { window.__pad.buttons[0].pressed = true; window.__pad.buttons[0].value = 1; }),
      () => page.evaluate(() => { window.__pad.buttons[0].pressed = false; window.__pad.buttons[0].value = 0; }),
      () => /How should the days go\?/.test(document.querySelector('#tConfirmText')?.textContent ?? ''),
    );
  }

  async function closeDialog(t) {
    if (await t.page.$('[role=alertdialog]')) {
      await t.page.keyboard.press('Escape');
      await t.page.waitForSelector('[role=alertdialog]', { state: 'detached' });
    }
  }
}

const saved = (t) => t.run(() => !!localStorage.getItem('solarbloom.save.1'));

/** #585: SLOW=<rate> slows the page's CPU that many times (Chromium's throttling), as on a busy machine. */
async function slowDown(page) {
  if (!process.env.SLOW) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
}

/**
 * #585: holds a hold-to-confirm button as a player does, watching the ring: down until `done` is true (at most `ms`),
 * then up. Not a fixed time: the dialog counts frames of real time (at most 250 ms each) and a window blur counts as
 * letting go. When it doesn't confirm, it prints the dialog as it stands.
 */
async function holdToConfirm(page, down, up, done, ms = 8000) {
  await down();
  const ok = await page.waitForFunction(done, null, { timeout: ms }).then(() => true, () => false);
  if (!ok) {
    const was = await page.evaluate(() => {
      const g = document.querySelector('.cf-go');
      return { dialog: !!g, ring: g?.querySelector('.cf-ring')?.style.getPropertyValue('--p') || '0', label: g?.textContent ?? '', armed: !!g?.classList.contains('armed'), holding: !!g?.classList.contains('holding'), focus: document.activeElement?.className ?? '', windowFocus: document.hasFocus() };
    });
    console.log(`    the hold didn't confirm in ${ms / 1000} s: ${JSON.stringify(was)}`);
  }
  await up();
  return ok;
}

/** How different two screenshots are: the share of pixels that differ by more than a little (decoded in the page). */
function frameDiff(page, a, b) {
  return page.evaluate(
    async ([a, b]) => {
      const load = async (b64) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const c = new OffscreenCanvas(img.width, img.height);
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height).data;
      };
      const [x, y] = [await load(a), await load(b)];
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 36) n++;
      return n / (x.length / 4);
    },
    [a.toString('base64'), b.toString('base64')],
  );
}

export default titleTopic('keys');
