// #976: conversation scenes, played the way a player plays them. Pylon wakes (five Scrap from the backpack) and the
// sample scene, Meeting Pylon (the script's scene 7), plays: the camera frames the two of them, the HUD steps back,
// lines come one at a time with Pylon's name, the player answers, and the world waits (the clock, the weather and
// Bloombot's charge stand still). Played with the keyboard, the mouse and the pad; skipped; waiting for a panel to
// close; at every interface size and with reduced motion; and cut off by a reload.
//
// The Deck runs the same checks at 1280 × 800, its graphics and the interface at 150% (story-scenes-deck.mjs).
import { padPress, usePad } from '../lib/ui.mjs';

const NEAR_PYLON = { x: 10.5, z: -1.8 };

/** Pylon back to asleep and stirred, the scene not played, Bloombot beside Pylon with Scrap in the backpack. */
async function ready(t) {
  await t.run((near) => {
    const g = window.solarbloom;
    const s = g.sim;
    g.story.runner.skip();
    g.story.memory.restore?.(undefined);
    if (g.hud.backpack.isOpen) g.hud.backpack.close();
    s.state.salvage.keepers.pylon = { step: 'asleep', pulsed: true };
    s.inventory.add('scrap', 10);
    g.bot.teleport('g', near.x, near.z);
    g.bot.faceToward(10.5, -3.5);
    // half charged and eating a snack: if the world ran during a scene, the charge would climb
    s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max / 2 };
    s.inventory.add('biomass', 3);
  }, NEAR_PYLON);
  await t.settle(600);
}

/** Pylon wakes (as {interact} beside a stirred Keeper does) and the scene's first line shows. */
async function wake(t) {
  await t.run(() => {
    const s = window.solarbloom.sim;
    s.charge.eat('biomass'); // still eating when the scene starts
    return { woke: s.keepers.interact('pylon'), step: s.keepers.step('pylon'), visible: s.keepers.visible('pylon') };
  }).then((r) => t.expect(r.woke === 'woke', `Pylon should wake (${JSON.stringify(r)})`));
  await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line' && !document.querySelector('#scene')?.hidden, null, { timeout: 15_000 }).catch(() => {});
  await t.settle(400); // past the guard that keeps the waking press from skipping a line
}

/** What the scene shows now, as the page draws it. */
const now = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const v = g.story.runner.view;
    const el = document.querySelector('#scene');
    const box = el?.querySelector('.sc-box')?.getBoundingClientRect();
    return {
      playing: g.story.playing,
      kind: v.kind,
      name: el?.querySelector('.sc-name')?.textContent ?? '',
      text: el?.querySelector('.sc-text')?.getAttribute('aria-label') ?? '',
      replies: [...(el?.querySelectorAll('.sc-reply') ?? [])].map((b) => b.textContent),
      focus: v.kind === 'reply' ? v.focus : -1,
      hudBack: document.querySelector('#hud')?.classList.contains('scene-on') ?? false,
      shown: !!el && !el.hidden,
      box: box ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom } : null,
      win: { w: innerWidth, h: innerHeight },
    };
  });

/** The world's clock, weather and Bloombot's charge. */
const world = (t) =>
  t.run(() => {
    const s = window.solarbloom.sim;
    return { time: s.state.time, weather: `${s.weather.kind()} ${s.clock.gameDay()}`, charge: s.charge.value() };
  });

/** Plays the scene to its end with `press` (one press moves on once), picking the reply with `pick`. */
async function playThrough(t, press, pick, label) {
  const seen = [];
  /** the world as it was at the last look while the scene still played */
  seen.world = undefined;
  for (let i = 0; i < 40; i++) {
    const n = await now(t);
    if (!n.playing) break;
    seen.world = await world(t);
    if (n.kind === 'line' && seen.at(-1) !== n.text) seen.push(n.text);
    if (n.kind === 'reply') await pick(n);
    else await press();
    await t.settle(250);
  }
  t.expect(!(await now(t)).playing, `${label}: the scene should end after its last line`);
  return seen;
}

/** After a scene: the HUD back, Bloombot followed again, the world moving again. */
async function backToPlay(t, label) {
  await t.settle(800);
  const n = await now(t);
  t.expect(!n.hudBack && !n.shown, `${label}: the HUD should come back and the scene box go (${JSON.stringify({ hudBack: n.hudBack, shown: n.shown })})`);
  const b = await t.run(() => ({ following: window.solarbloom.bot.following, cine: window.solarbloom.cinematic }));
  t.expect(b.following && !b.cine, `${label}: the camera should follow Bloombot again and the controls come back (${JSON.stringify(b)})`);
  const w0 = await world(t);
  await t.settle(1500);
  const w1 = await world(t);
  t.expect(w1.time > w0.time, `${label}: the clock should run again after the scene (${w0.time} → ${w1.time})`);
}

export function storyScenes(o) {
  return {
    topic: o.topic,
    about: o.about,
    areas: ['story'],
    viewport: o.viewport,
    query: o.query,
    settings: { hints: false, ...(o.settings ?? {}) },
    setup: async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.tier = 1;
        if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
        s.areas.clear('park', true);
        s.gates.open('g-mastRow', true); // free: the hedge's park-greening rule is not what this tests
        if (s.areas.fog('mastRow') === 'hidden') s.areas.reveal('mastRow');
      });
      await usePad(t.page);
    },
    checks: {
      'keyboard: Pylon wakes, the camera frames them, lines come one at a time with the name, the world waits': async (t) => {
        await ready(t);
        const before = await t.run(() => ({ yaw: window.solarbloom.camera.heading }));
        await wake(t);
        let n = await now(t);
        t.expect(n.playing && n.shown && n.hudBack, `the scene should start with the HUD stepped back (${JSON.stringify(n)})`);
        t.expect(n.name.startsWith('Pylon'), `the line should carry Pylon's name (${n.name})`);
        t.expect(/^Signal! Signal! Five pieces of Scrap, for me\?/.test(n.text), `the first line should name the gift (${n.text.slice(0, 60)})`);
        const cam = await t.run(() => ({ yaw: window.solarbloom.camera.heading, following: window.solarbloom.bot.following }));
        t.expect(!cam.following, 'the camera should leave Bloombot to frame the scene');
        t.log(`camera heading ${before.yaw.toFixed(0)} → ${cam.yaw.toFixed(0)}`);
        const w0 = await world(t);
        await t.settle(1200);
        // both of them on screen, above the box (the camera has settled by now)
        const framed = await t.run(() => {
          const g = window.solarbloom;
          const top = document.querySelector('#scene .sc-box').getBoundingClientRect().top;
          const Vec3 = g.camera.entity.getPosition().constructor;
          const at = (x, y, z) => g.camera.onScreen(new Vec3(x, y, z), 0);
          const [bx, by, bz] = g.bot.world();
          const kp = g.keepers.headWorld('pylon');
          const head = at(bx, by + 0.9, bz);
          const feet = at(bx, by, bz);
          const k = kp && at(kp.x, kp.y, kp.z);
          return { top, bot: head && feet ? { head: head.y, feet: feet.y } : null, pylon: k ? k.y : null };
        });
        t.expect(framed.bot && framed.bot.feet < framed.top, `Bloombot should stand above the box, not behind it (${JSON.stringify(framed)})`);
        t.expect(framed.pylon !== null && framed.pylon < framed.top, `Pylon's head should be in view above the box (${JSON.stringify(framed)})`);
        await t.shot(`${o.topic}-1-first-line`);
        // the waking E press never skips; E moves on a line at a time
        await t.page.keyboard.press('KeyE'); // shows the whole line if it is still appearing
        await t.settle(150);
        n = await now(t);
        if (n.kind === 'line') {
          await t.page.keyboard.press('KeyE');
          await t.settle(250);
        }
        n = await now(t);
        t.expect(/the little robot the maker built/.test(n.text), `E should move on to the second line (${n.text.slice(0, 50)})`);
        const seen = await playThrough(
          t,
          () => t.page.keyboard.press('KeyE'),
          async (r) => {
            await t.shot(`${o.topic}-2-reply`);
            t.expect(r.replies.length === 3 && /Ask why/.test(r.replies[0]), `three replies to pick from (${r.replies.join(' / ')})`);
            await t.page.keyboard.press('ArrowDown');
            await t.settle(150);
            const f = await now(t);
            t.expect(f.focus === 1, `the arrow key should move to the second reply (${f.focus})`);
            await t.page.keyboard.press('Enter');
          },
          'keyboard',
        );
        const w1 = seen.world ?? (await world(t));
        t.expect(w1.time === w0.time, `the clock should not move during the scene (${w0.time} → ${w1.time})`);
        t.expect(w1.weather === w0.weather, 'the weather should not change during the scene');
        t.expect(w1.charge === w0.charge, `Bloombot's charge should not change during the scene (${w0.charge} → ${w1.charge})`);
        t.expect(seen.some((l) => /rusty in the elbow/.test(l)), "Pylon should answer the pat ('rusty in the elbow')");
        t.expect(seen.some((l) => /I need 8 Seeds/.test(l)), 'Pylon should ask for 8 Seeds');
        const m = await t.run(() => ({ played: window.solarbloom.story.memory.hasPlayed('meet-pylon'), reply: window.solarbloom.story.memory.reply('meet-pylon', 'why') }));
        t.expect(m.played && m.reply === 'pat', `the scene should count as played with the pat remembered (${JSON.stringify(m)})`);
        await backToPlay(t, 'keyboard');
        const bubble = await t.run(() => document.querySelector('.oc-bubble:not([hidden])')?.textContent ?? '');
        t.expect(/charger/.test(bubble), `Pylon's knack should follow the scene in a bubble (${bubble})`);
        await t.shot(`${o.topic}-3-after`);
      },
      'mouse: a click moves on, a click picks a reply': async (t) => {
        await ready(t);
        await wake(t);
        const seen = await playThrough(
          t,
          () => t.page.mouse.click(Math.round(o.viewport?.width ?? 1280) / 2, 200),
          async () => {
            await t.page.hover('#scene .sc-reply[data-i="2"]');
            await t.settle(100);
            const f = await now(t);
            t.expect(f.focus === 2, `the pointer over a reply should put the focus on it (${f.focus})`);
            await t.page.click('#scene .sc-reply[data-i="2"]');
          },
          'mouse',
        );
        t.expect(seen.some((l) => /never used to be this quiet/.test(l)), 'Pylon should answer "Listen to the street"');
        const r = await t.run(() => window.solarbloom.story.memory.reply('meet-pylon', 'why'));
        t.expect(r === 'listen', `the clicked reply should be remembered (${r})`);
        await backToPlay(t, 'mouse');
      },
      'gamepad: A moves on, the d-pad and A pick a reply': async (t) => {
        await ready(t);
        await wake(t);
        const seen = await playThrough(
          t,
          () => padPress(t.page, 0),
          async () => {
            await padPress(t.page, 13); // d-pad down
            await padPress(t.page, 12); // and back up
            await padPress(t.page, 0);
          },
          'gamepad',
        );
        t.expect(seen.some((l) => /Nobody's ever asked me that/.test(l)), 'Pylon should answer "Ask why"');
        const r = await t.run(() => window.solarbloom.story.memory.reply('meet-pylon', 'why'));
        t.expect(r === 'ask', `the reply picked with A should be remembered (${r})`);
        await backToPlay(t, 'gamepad');
      },
      'skip: Esc ends the scene where it is, counted as played; B and the Skip button do too': async (t) => {
        for (const how of ['Esc', 'B', 'button']) {
          await ready(t);
          await wake(t);
          await t.page.keyboard.press('KeyE');
          await t.settle(200);
          if (how === 'Esc') await t.page.keyboard.press('Escape');
          else if (how === 'B') await padPress(t.page, 1);
          else await t.page.click('#scene .sc-skip');
          await t.settle(300);
          const m = await t.run(() => ({ playing: window.solarbloom.story.playing, played: window.solarbloom.story.memory.hasPlayed('meet-pylon'), menu: !!window.solarbloom.menu?.isOpen }));
          t.expect(!m.playing && m.played, `${how} should skip the scene and count it played (${JSON.stringify(m)})`);
          t.expect(!m.menu, `${how} should skip, not open the menu`);
          await backToPlay(t, `skip (${how})`);
        }
        await t.shot(`${o.topic}-4-after-skip`);
      },
      'a scene never starts over an open panel: it waits, then plays when the panel closes': async (t) => {
        await ready(t);
        await t.run(() => window.solarbloom.hud.toggleBackpack());
        await t.settle(300);
        await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
        await t.settle(1500);
        let m = await t.run(() => ({ playing: window.solarbloom.story.playing, open: !!window.solarbloom.hud.backpack.isOpen, pending: window.solarbloom.story.memory.pending().map((p) => p.id) }));
        t.expect(m.open && !m.playing && m.pending.includes('meet-pylon'), `the scene should wait, queued, while the backpack is open (${JSON.stringify(m)})`);
        await t.run(() => window.solarbloom.hud.toggleBackpack());
        await t.page.waitForFunction(() => window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
        m = await t.run(() => ({ playing: window.solarbloom.story.playing }));
        t.expect(m.playing, 'the scene should play once the backpack closes');
        await t.page.keyboard.press('Escape');
        await t.settle(300);
      },
      'every interface size: the box fits on screen and grows with the text': async (t) => {
        let last = 0;
        for (const pct of [100, 125, 150]) {
          await t.run((p) => window.solarbloom.setSetting('uiScale', p), pct);
          await ready(t);
          await wake(t);
          await t.page.keyboard.press('KeyE');
          await t.settle(200);
          const n = await now(t);
          const b = n.box;
          t.expect(b && b.left >= 0 && b.right <= n.win.w && b.top >= 0 && b.bottom <= n.win.h, `at ${pct}% the box should sit wholly on screen (${JSON.stringify(b)} in ${JSON.stringify(n.win)})`);
          const size = await t.run(() => {
            const el = document.querySelector('#scene .sc-text');
            return el ? parseFloat(getComputedStyle(el).fontSize) * (Number(getComputedStyle(document.querySelector('#hud')).zoom) || 1) : 0;
          });
          t.expect(size > last, `at ${pct}% the words should be bigger than at the size before (${size} after ${last})`);
          last = size;
          await t.shot(`${o.topic}-5-ui-${pct}`);
          await t.page.keyboard.press('Escape');
          await t.settle(300);
        }
        await t.run((p) => window.solarbloom.setSetting('uiScale', p), o.settings?.uiScale ?? 100);
      },
      'reduced motion: the camera cuts straight to the speakers and the first line shows at once': async (t) => {
        await t.run(() => window.solarbloom.setSetting('reducedMotion', true));
        await ready(t);
        await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
        await t.page.waitForFunction(() => window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
        const r = await t.run(() => {
          const g = window.solarbloom;
          const c = g.camera;
          return { kind: g.story.runner.view.kind, yawGap: Math.abs(c.yaw - c.heading), calm: document.querySelector('#hud').classList.contains('scene-calm') };
        });
        t.expect(r.kind === 'line', `with reduced motion the first line should show at once, no camera move first (${r.kind})`);
        t.expect(r.yawGap < 0.5, `with reduced motion the camera should cut, not turn (${r.yawGap.toFixed(1)}° still to turn)`);
        t.expect(r.calm, 'the scene box should not slide or fade');
        await t.shot(`${o.topic}-6-reduced-motion`);
        await playThrough(t, () => t.page.keyboard.press('KeyE'), () => t.page.keyboard.press('Digit1'), 'reduced motion');
        await backToPlay(t, 'reduced motion');
        await t.run(() => window.solarbloom.setSetting('reducedMotion', false));
      },
      'reload mid-scene: the scene plays again from its start, then the game is back in play': async (t) => {
        await ready(t);
        await wake(t);
        await t.run(() => window.solarbloom.saveNow());
        // the same garden loaded again (the page's own address without "new")
        await t.page.goto(t.page.url().replace(/[?&]new=1/, ''), { waitUntil: 'domcontentloaded' });
        await t.page.waitForFunction(() => window.solarbloom?.onScreen && !document.body.classList.contains('loading-on'), null, { timeout: 240_000 });
        // #977: the save keeps the cut-off scene waiting, so it plays again from its first line, words and all
        await t.page.waitForFunction(() => window.solarbloom.story?.runner.view.kind === 'line', null, { timeout: 20_000 }).catch(() => {});
        await t.settle(400);
        const again = await now(t);
        t.expect(again.playing && /^Signal! Signal! Five pieces of Scrap/.test(again.text), `after a reload the cut-off scene should play again from its first line (${JSON.stringify({ playing: again.playing, text: again.text.slice(0, 50) })})`);
        await t.shot(`${o.topic}-7-after-reload`);
        await playThrough(t, () => t.page.keyboard.press('KeyE'), () => t.page.keyboard.press('Enter'), 'after a reload');
        const r = await t.run(() => ({
          pylon: window.solarbloom.sim.keepers.step('pylon'),
          played: window.solarbloom.story.memory.hasPlayed('meet-pylon'),
          waiting: window.solarbloom.story.memory.pending().length,
        }));
        t.expect(r.played && r.waiting === 0, `played to its end it counts as played and waits no more (${JSON.stringify(r)})`);
        await backToPlay(t, 'after a reload');
        t.expect(r.pylon === 'request1', `Pylon should still be awake after the reload (${r.pylon})`);
        await t.run(() => {
          const s = window.solarbloom.sim;
          s.state.salvage.tier = 1;
          if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
          s.gates.open('g-mastRow', true); // free: the hedge's park-greening rule is not what this tests
        if (s.areas.fog('mastRow') === 'hidden') s.areas.reveal('mastRow');
        });
      },
    },
  };
}

export default storyScenes({
  topic: 'story-scenes',
  about: 'A conversation scene (Meeting Pylon) plays with the keyboard, the mouse and the pad, skips, waits for a panel, fits every interface size, cuts with reduced motion and plays again after a reload.',
  viewport: { width: 1280, height: 720 },
});
