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

/**
 * The waymark stands fully on Pylon (its goal pinned there, as "Find Pylon" puts it), so waking Pylon finishes that
 * goal and the gold Bloom Pulse goes off on Pylon. `releaseGoal` lets the game pick its goals again.
 */
async function waymarkOnPylon(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const k = g.sim.keepers.pose('pylon');
    g.goal = { roofId: g.bot.pose.roofId, x: k.x, z: k.z, cell: { x: Math.floor(k.x), z: Math.floor(k.z) }, kind: 'keeper', name: 'Pylon' };
    g.goalT = 1e9;
  });
  await t.page
    .waitForFunction(
      () => {
        const g = window.solarbloom;
        const p = g.waymark.place;
        const k = g.sim.keepers.pose('pylon');
        return g.waymark.state.shown > 0.99 && p && Math.hypot(p.x - k.x, p.z - k.z) < 1;
      },
      null,
      { timeout: 20_000 },
    )
    .catch(() => {});
  const w = await t.run(() => ({ shown: window.solarbloom.waymark.state.shown, place: window.solarbloom.waymark.place }));
  t.expect(w.shown > 0.99, `the waymark should stand on Pylon before the wake (${JSON.stringify(w)})`);
}
const releaseGoal = (t) => t.run(() => (window.solarbloom.goalT = 0));

/** Records what a scene waits on before it starts (`window.__sceneWaits`). */
const recordWaits = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    window.__sceneWaits = [];
    clearInterval(window.__sceneWaitsTimer);
    window.__sceneWaitsTimer = setInterval(() => {
      const w = g.story.runner.waitingOn;
      if (w && window.__sceneWaits.at(-1) !== w.blocker) window.__sceneWaits.push(w.blocker);
      if (g.story.playing) clearInterval(window.__sceneWaitsTimer);
    }, 30);
  });

/** At the first line: the scene waited for the Bloom Pulse, and no glow shows over Pylon. */
async function glowGone(t, label) {
  const at = await t.run(() => {
    const g = window.solarbloom;
    return { waits: window.__sceneWaits, glows: g.waymark.state.glows, blooming: g.waymark.blooming, waymark: Math.round(g.waymark.state.shown * 100) / 100, kind: g.story.runner.view.kind };
  });
  t.log(`${label}: before the first line the scene waited on ${at.waits.join(', ') || 'nothing'}`);
  t.expect(at.waits.includes('waking'), `${label}: the scene should wait for the gold Bloom Pulse over Pylon to finish (${JSON.stringify(at)})`);
  t.expect(at.kind === 'line' && at.glows === 0 && !at.blooming, `${label}: no glow should be showing over Pylon at the first line (${JSON.stringify(at)})`);
  // nor the waymark's lotus, back on Pylon for its next ask
  t.expect(at.waymark < 0.05, `${label}: the waymark should not be standing on Pylon at the first line (${JSON.stringify(at)})`);
}

/**
 * Pylon wakes (as {interact} beside a stirred Keeper does) and the scene's first line shows. With `pulse` (after
 * waymarkOnPylon), it checks the scene waited out the Bloom Pulse and starts with Pylon's face clear.
 */
async function wake(t, { pulse = false } = {}) {
  if (pulse) await recordWaits(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    s.charge.eat('biomass'); // still eating when the scene starts
    return { woke: s.keepers.interact('pylon'), step: s.keepers.step('pylon'), visible: s.keepers.visible('pylon') };
  }).then((r) => t.expect(r.woke === 'woke', `Pylon should wake (${JSON.stringify(r)})`));
  await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line' && !document.querySelector('#scene')?.hidden, null, { timeout: 15_000 }).catch(() => {});
  if (pulse) await glowGone(t, 'first line');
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
      // #981: a page of a long line: another follows (the runner), its mark (the box), its words inside the box
      more: !!v.more,
      done: !!v.done,
      shownChars: v.kind === 'line' ? v.shown : 0,
      moreMark: !!el?.querySelector('.sc-more'),
      fits: (() => {
        const p = el?.querySelector('.sc-text');
        return !p || p.scrollHeight <= p.clientHeight + 1;
      })(),
      repliesUp: !!el && !el.querySelector('.sc-replies').hidden,
      hudBack: document.querySelector('#hud')?.classList.contains('scene-on') ?? false,
      shown: !!el && !el.hidden,
      box: box ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom } : null,
      win: { w: innerWidth, h: innerHeight },
    };
  });

/**
 * A two-shot: both of them between the top bar and the box, big enough to read Pylon's face (the camera has settled).
 * A far-off pair fails: Pylon fills at least 40% of the room above the box (about 18% when the camera stood back).
 */
async function checkFraming(t, label) {
  const framed = await t.run(() => {
    const g = window.solarbloom;
    const top = document.querySelector('#scene .sc-box').getBoundingClientRect().top;
    const bar = document.querySelector('#scene .sc-bar.t').getBoundingClientRect().bottom;
    const Vec3 = g.camera.entity.getPosition().constructor;
    const at = (x, y, z) => g.camera.onScreen(new Vec3(x, y, z), 0);
    const [bx, by, bz] = g.bot.world();
    const kp = g.keepers.headWorld('pylon');
    const head = at(bx, by + 0.9, bz);
    const feet = at(bx, by, bz);
    const kh = kp && at(kp.x, kp.y, kp.z);
    const kf = kp && at(kp.x, kp.y - 1.15, kp.z);
    const r = (p) => (p ? { x: Math.round(p.x), y: Math.round(p.y) } : null);
    return { top, bar, h: innerHeight, w: innerWidth, pitch: g.camera.pitch, bot: { head: r(head), feet: r(feet) }, pylon: { head: r(kh), feet: r(kf) }, shot: g.story.lastShot };
  });
  const fj = JSON.stringify(framed);
  const band = framed.top - framed.bar;
  t.expect(framed.bot.feet && framed.bot.head && framed.bot.feet.y < framed.top, `${label}: Bloombot should stand above the box, not behind it (${fj})`);
  t.expect(framed.pylon.feet && framed.pylon.head && framed.pylon.feet.y < framed.top, `${label}: Pylon should stand above the box (${fj})`);
  t.expect(framed.pylon.head && framed.bot.head && framed.pylon.head.y > framed.bar - 4 && framed.bot.head.y > framed.bar - 4, `${label}: their heads should be under the top bar (${fj})`);
  for (const p of [framed.bot.feet, framed.pylon.feet]) t.expect(p && p.x > 0 && p.x < framed.w, `${label}: both should be on screen across (${fj})`);
  t.expect(framed.pitch <= 16.5, `${label}: the camera should look at them nearly level, the horizon in the picture, not down from above (${framed.pitch.toFixed(1)}°)`);
  const pylonTall = framed.pylon.feet && framed.pylon.head ? framed.pylon.feet.y - framed.pylon.head.y : 0;
  const botTall = framed.bot.feet && framed.bot.head ? framed.bot.feet.y - framed.bot.head.y : 0;
  // #981: the shot is framed for the room left when the box is at its tallest (a full page: longer lines are read in
  // pages), so both stay clear of it on every page; "fills the room" is measured against that room
  const framedBand = framed.shot?.band ? (framed.shot.band.bottom - framed.shot.band.top) * framed.h : band;
  t.log(`${label}: Pylon ${pylonTall}px, Bloombot ${botTall}px tall, in a band of ${Math.round(band)}px above the box now, ${Math.round(framedBand)}px at its tallest (screen ${framed.h}px)`);
  t.expect(pylonTall >= 0.4 * framedBand, `${label}: Pylon should fill the room above the box, a two-shot, not a far-off pair (${pylonTall}px of ${Math.round(framedBand)}px)`);
  t.expect(botTall >= 0.28 * framedBand, `${label}: Bloombot should be big in the shot too (${botTall}px of ${Math.round(framedBand)}px)`);
}

/**
 * #978: how Pylon stands. `off` is how far (radians) Pylon's drawn facing is from Bloombot during a scene, or from
 * the sim's own facing after it; `held`/`drawn` are the sim's scene hold and the scene look on its body.
 */
const pylonFacing = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const bot = g.bot.visuals.root.getPosition();
    const k = g.sim.keepers.pose('pylon');
    const f = g.keepers.facingOf('pylon');
    const gap = (a) => Math.abs(Math.atan2(Math.sin(a - f), Math.cos(a - f)));
    return {
      toBot: gap(Math.atan2(bot.x - k.x, bot.z - k.z)),
      toOwn: gap(k.facing),
      held: g.sim.keepers.inSceneNow('pylon'),
      drawn: g.keepers.inScene('pylon'),
    };
  });

/** #978: during the scene Pylon is held and faces Bloombot. */
async function pylonFacesBot(t, label) {
  const p = await pylonFacing(t);
  t.expect(p.held && p.drawn, `${label}: Pylon should be held in the scene (${JSON.stringify(p)})`);
  t.expect(p.toBot < 0.2, `${label}: Pylon should face Bloombot while they talk (${p.toBot.toFixed(2)} rad off)`);
}

/** #978: after the scene Pylon is let go and faces where the sim has it again (it turns back over about a second). */
async function pylonLetGo(t, label) {
  await t.page
    .waitForFunction(
      () => {
        const g = window.solarbloom;
        const f = g.keepers.facingOf('pylon');
        const s = g.sim.keepers.pose('pylon').facing;
        return !g.keepers.inScene('pylon') && Math.abs(Math.atan2(Math.sin(s - f), Math.cos(s - f))) < 0.05;
      },
      null,
      { timeout: 6_000 },
    )
    .catch(() => {});
  const p = await pylonFacing(t);
  t.expect(!p.held && !p.drawn, `${label}: Pylon should be let go after the scene (${JSON.stringify(p)})`);
  t.expect(p.toOwn < 0.05, `${label}: Pylon should turn back to what it was doing (${p.toOwn.toFixed(2)} rad off its own facing)`);
}

/** #978: records the gestures Bloombot plays from now on (`window.__gestures`). */
const recordGestures = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    window.__gestures = [];
    clearInterval(window.__gesturesTimer);
    window.__gesturesTimer = setInterval(() => {
      const id = g.bot.visuals.gesturing;
      if (id && window.__gestures.at(-1) !== id) window.__gestures.push(id);
    }, 30);
  });
const gesturesSeen = (t) =>
  t.run(() => {
    clearInterval(window.__gesturesTimer);
    return window.__gestures ?? [];
  });

/** The toasts on screen now (their words). */
const toastsShown = (t) =>
  t.run(() =>
    [...document.querySelectorAll('#toasts > *')]
      .filter((e) => e.style.opacity !== '0' && getComputedStyle(e).display !== 'none' && getComputedStyle(document.querySelector('#toasts')).visibility !== 'hidden' && e.getBoundingClientRect().width > 0)
      .map((e) => e.textContent ?? ''),
  );

/** The world's clock, weather and Bloombot's charge. */
const world = (t) =>
  t.run(() => {
    const s = window.solarbloom.sim;
    return { time: s.state.time, weather: `${s.weather.kind()} ${s.clock.gameDay()}`, charge: s.charge.value() };
  });

/** Plays the scene to its end with `press` (one press moves on once), picking the reply with `pick`. */
/**
 * #981: Pylon's plans speech ("Doesn't matter! See the tall mast...") is too long for the box, so it is read in pages:
 * each page types out from its start, a press shows it whole, the next press turns to the next page; every page fits
 * the box, the more mark shows on all but the last, the replies come only after the last, and the pages joined are
 * the script's line word for word. Space and Enter move on, as they do a line. Returns the pages.
 */
async function readPlans(t, label, shot) {
  const want = await t.run(() => window.solarbloom.story.runner.def('meet-pylon').steps.find((s) => s.kind === 'say' && s.text.startsWith("Doesn't matter!")).text);
  let n = await now(t);
  for (let i = 0; i < 30 && n.playing && !(n.kind === 'line' && want.startsWith(n.text) && n.text.startsWith("Doesn't matter!")); i++) {
    await t.page.keyboard.press('Space');
    await t.settle(120);
    n = await now(t);
  }
  t.expect(n.kind === 'line' && n.text.startsWith("Doesn't matter!"), `${label}: the plans speech should come (${n.text.slice(0, 50)})`);
  const pages = [];
  const tops = [];
  for (let i = 0; i < 12 && n.kind === 'line'; i++) {
    const page = n.text;
    t.expect(!n.done && n.shownChars < page.length, `${label}: page ${i + 1} should type out from its start (${n.shownChars} of ${page.length})`);
    await t.page.keyboard.press(i % 2 ? 'Enter' : 'Space'); // the whole page at once
    await t.settle(150);
    n = await now(t);
    t.expect(n.text === page && n.done, `${label}: a press while page ${i + 1} types should show it whole, not turn it`);
    t.expect(n.fits, `${label}: page ${i + 1} should fit the box ("${page.slice(0, 40)}")`);
    t.expect(n.moreMark === n.more, `${label}: the more mark should show just when another page follows (page ${i + 1}, more ${n.more})`);
    t.expect(!n.repliesUp, `${label}: the replies should wait for the last page (page ${i + 1})`);
    tops.push(Math.round(n.box.top));
    pages.push(page);
    if (i === 0 && shot) {
      await checkFraming(t, `${label} plans`);
      await t.shot(shot);
    }
    const last = !n.more;
    await t.page.keyboard.press(i % 2 ? 'Space' : 'Enter'); // the next page (or what follows the line)
    await t.settle(150);
    n = await now(t);
    if (last) break;
  }
  t.log(`${label}: the plans speech in ${pages.length} pages; the box's top at ${tops.join(', ')}px`);
  t.expect(pages.length >= 2, `${label}: the plans speech should be too long for one page (${pages.length})`);
  t.expect(pages.join(' ') === want, `${label}: the pages joined should be the script's line word for word (${pages.join(' | ')})`);
  const shot0 = await t.run(() => window.solarbloom.story.lastShot?.band);
  if (shot0) for (const top of tops) t.expect(top >= shot0.bottom * (await now(t)).win.h, `${label}: a full page should stay inside the room the shot left for the box (${top} vs ${JSON.stringify(shot0)})`);
  t.expect(n.kind === 'reply' || n.kind === 'act', `${label}: what follows the last page is the reply (${n.kind})`);
  return pages;
}

async function playThrough(t, press, pick, label) {
  const seen = [];
  /** the world as it was at the last look while the scene still played */
  seen.world = undefined;
  let page = '';
  let more = false;
  for (let i = 0; i < 50; i++) {
    const n = await now(t);
    if (!n.playing) break;
    seen.world = await world(t);
    if (n.kind === 'line' && page !== n.text) {
      // a long line's pages, joined back into the line
      if (more) seen[seen.length - 1] += ` ${n.text}`;
      else seen.push(n.text);
      page = n.text;
      more = n.more;
    }
    if (n.kind === 'reply') {
      // read the replies first: a press as they appear picks nothing (#977's reply guard)
      await t.settle(600);
      await pick(n);
    } else await press();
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
        await waymarkOnPylon(t);
        // a toast up just before the wake (as "Mast Row is open!" is when the hedge opens): it steps aside for the scene
        // and comes back after it. (The setup's unlock toasts are cleared first, so it is the one up.)
        await t.run(() => {
          const T = window.solarbloom.hud.toasts;
          T.queue.length = 0;
          T.readUntil = 0;
          document.querySelector('#toasts').replaceChildren();
          window.solarbloom.hud.toast('🔓 Mast Row is open!', 'gold', 4);
        });
        const pre = await toastsShown(t);
        t.expect(pre.some((x) => /Mast Row is open/.test(x)), `the toast should show before the scene (${pre.join(' / ')})`);
        await wake(t, { pulse: true });
        let n = await now(t);
        t.expect((await toastsShown(t)).length === 0, `no toast should show over the scene (${(await toastsShown(t)).join(' / ')})`);
        // and one that comes during it waits
        await t.run(() => window.solarbloom.hud.toast('🎁 A gift for the house', 'gold', 4));
        await t.settle(300);
        t.expect((await toastsShown(t)).length === 0, `a toast that comes during the scene should wait for its end (${(await toastsShown(t)).join(' / ')})`);
        t.expect(n.playing && n.shown && n.hudBack, `the scene should start with the HUD stepped back (${JSON.stringify(n)})`);
        t.expect(n.name.startsWith('Pylon'), `the line should carry Pylon's name (${n.name})`);
        t.expect(/^Signal! Signal! Five pieces of Scrap, for me\?/.test(n.text), `the first line should name the gift (${n.text.slice(0, 60)})`);
        const cam = await t.run(() => ({ yaw: window.solarbloom.camera.heading, following: window.solarbloom.bot.following }));
        t.expect(!cam.following, 'the camera should leave Bloombot to frame the scene');
        t.log(`camera heading ${before.yaw.toFixed(0)} → ${cam.yaw.toFixed(0)}`);
        const w0 = await world(t);
        await t.settle(1200);
        await checkFraming(t, `${o.viewport?.width ?? 1280}×${o.viewport?.height ?? 720}`);
        await pylonFacesBot(t, 'first line');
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
            await pylonFacesBot(t, 'the reply');
            await recordGestures(t);
            await t.page.keyboard.press('Enter');
          },
          'keyboard',
        );
        // #978: the picked reply (the pat) is acted out, Bloombot reaching to pat Pylon
        const acted = await gesturesSeen(t);
        t.log(`the pat reply played: ${acted.join(' → ') || 'nothing'}`);
        t.expect(acted.includes('pat'), `Bloombot should act out the pat it picked (${acted.join(' → ') || 'no gesture'})`);
        const w1 = seen.world ?? (await world(t));
        t.expect(w1.time === w0.time, `the clock should not move during the scene (${w0.time} → ${w1.time})`);
        t.expect(w1.weather === w0.weather, 'the weather should not change during the scene');
        t.expect(w1.charge === w0.charge, `Bloombot's charge should not change during the scene (${w0.charge} → ${w1.charge})`);
        t.expect(seen.some((l) => /rusty in the elbow/.test(l)), "Pylon should answer the pat ('rusty in the elbow')");
        t.expect(seen.some((l) => /I need 8 Seeds/.test(l)), 'Pylon should ask for 8 Seeds');
        const m = await t.run(() => ({ played: window.solarbloom.story.memory.hasPlayed('meet-pylon'), reply: window.solarbloom.story.memory.reply('meet-pylon', 'why') }));
        t.expect(m.played && m.reply === 'pat', `the scene should count as played with the pat remembered (${JSON.stringify(m)})`);
        await releaseGoal(t);
        await backToPlay(t, 'keyboard');
        await pylonLetGo(t, 'keyboard');
        const bubble = await t.run(() => document.querySelector('.oc-bubble:not([hidden])')?.textContent ?? '');
        t.expect(/charger/.test(bubble), `Pylon's knack should follow the scene in a bubble (${bubble})`);
        await t.page.waitForFunction(() => [...document.querySelectorAll('#toasts > *')].some((e) => e.style.opacity !== '0' && /Mast Row is open/.test(e.textContent ?? '')), null, { timeout: 20_000 }).catch(() => {});
        const after = await toastsShown(t);
        t.expect(after.some((x) => /Mast Row is open/.test(x)), `the toast held back should show after the scene (${after.join(' / ')})`);
        const queued = await t.run(() => window.solarbloom.hud.toasts.waiting());
        t.expect(queued.some((x) => /gift for the house/.test(x)) || (await toastsShown(t)).some((x) => /gift for the house/.test(x)), `the toast that came during the scene should wait its turn after it (${queued.join(' / ')})`);
        await t.shot(`${o.topic}-3-after`);
      },
      ...(o.screens
        ? {
            'the two-shot at other screen shapes (16:10 and a wide 16:9): both clear of the box, Pylon big enough to read': async (t) => {
              for (const v of o.screens) {
                await t.page.setViewportSize(v);
                await t.settle(600);
                await ready(t);
                await wake(t);
                await t.settle(1200);
                await checkFraming(t, `${v.width}×${v.height}`);
                await t.shot(`${o.topic}-8-shot-${v.width}x${v.height}`);
                await t.page.keyboard.press('Escape');
                await t.settle(300);
              }
              await t.page.setViewportSize(o.viewport);
              await t.settle(600);
            },
          }
        : {}),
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
      // #985: never mid-something: building, photo mode and sitting on a bench each hold a scene back, named as the
      // reason, and it plays once Bloombot is free again
      'a scene never starts mid-something: building, photo mode or sitting on a bench holds it until Bloombot is free': async (t) => {
        // each hold on, then off again, in the page
        const hold = (why, on) =>
          t.run(([why, on]) => {
            const g = window.solarbloom;
            if (why === 'building') return g.selectTool(on ? 'solar' : 'inspect');
            if (why === 'photo') return on ? g.photo.enter() : g.photo.exit();
            if (!on) return g.resting.stand();
            const b = g.sim.rest.benchAt(10, 6);
            const mended = (g.sim.state.rest ??= { mended: [] }).mended;
            if (!mended.includes(b.id)) mended.push(b.id);
            g.bot.teleport('g', 10.5, 7.5); // in front of the bench, so it sits straight down
            g.resting.sitBench(b);
          }, [why, on]);
        for (const why of ['building', 'photo', 'resting']) {
          await ready(t);
          await hold(why, true);
          await t.settle(400);
          await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
          await t.settle(1500);
          const m = await t.run(() => {
            const g = window.solarbloom;
            const def = g.story.runner.scenes.get('meet-pylon');
            return { playing: g.story.playing, blocker: g.story.blocker(def) ?? null, pending: g.story.memory.pending().map((p) => p.id) };
          });
          t.expect(!m.playing && m.pending.includes('meet-pylon') && m.blocker === why, `${why}: the scene should wait, queued, with ${why} named as the reason (${JSON.stringify(m)})`);
          await hold(why, false);
          // back beside Pylon (sitting took Bloombot to the bench)
          await t.run((near) => window.solarbloom.bot.teleport('g', near.x, near.z), NEAR_PYLON);
          await t.page.waitForFunction(() => window.solarbloom.story.playing, null, { timeout: 15_000 }).catch(() => {});
          const p = await t.run(() => ({ playing: window.solarbloom.story.playing, blocker: window.solarbloom.story.blocker(window.solarbloom.story.runner.scenes.get('meet-pylon')) ?? null }));
          t.expect(p.playing, `${why}: the scene should play once Bloombot is free (${JSON.stringify(p)})`);
          await t.page.keyboard.press('Escape');
          await t.settle(300);
          await backToPlay(t, `after waiting on ${why}`);
        }
      },
      // #985: quit to the title mid-scene, then Continue: the scene plays again from its first line
      'quit to the title mid-scene: Continue plays the scene again from its start, then the game is back in play': { timeout: 300_000, run: async (t) => {
        await ready(t);
        await wake(t);
        // the game's own address (quitting leaves for the title screen's, ?title=1)
        const game = t.page.url().replace(/[?&]new=1/, '');
        const before = await now(t);
        t.expect(before.playing, 'the meeting should be playing before quitting');
        await t.run(() => window.solarbloom.quitToTitle());
        // (it saves first, then leaves for the title screen)
        await t.page.waitForFunction(() => !window.solarbloom?.onScreen || document.body.classList.contains('loading-on'), null, { timeout: 30_000 }).catch(() => {});
        await t.settle(1500);
        // the same garden opened again, as Continue does
        await t.page.goto(game, { waitUntil: 'domcontentloaded' });
        await t.page.waitForFunction(() => window.solarbloom?.onScreen && !document.body.classList.contains('loading-on'), null, { timeout: 240_000 });
        await t.page.waitForFunction(() => window.solarbloom.story?.runner.view.kind === 'line', null, { timeout: 20_000 }).catch(() => {});
        await t.settle(400);
        const again = await now(t);
        t.expect(again.playing && /^Signal! Signal! Five pieces of Scrap/.test(again.text), `after quitting mid-scene the scene should play again from its first line (${JSON.stringify({ playing: again.playing, text: again.text.slice(0, 50) })})`);
        await playThrough(t, () => t.page.keyboard.press('KeyE'), () => t.page.keyboard.press('Enter'), 'after quitting');
        const r = await t.run(() => ({ played: window.solarbloom.story.memory.hasPlayed('meet-pylon'), waiting: window.solarbloom.story.memory.pending().length, pylon: window.solarbloom.sim.keepers.step('pylon') }));
        t.expect(r.played && r.waiting === 0 && r.pylon === 'request1', `played to its end it counts as played, waits no more, and Pylon stays awake (${JSON.stringify(r)})`);
        await backToPlay(t, 'after quitting');
      } },
      'long lines: Pylon\'s plans speech is read in pages, the same again in Watch again': async (t) => {
        await ready(t);
        await wake(t);
        const pct = o.settings?.uiScale ?? 100;
        const pages = await readPlans(t, `${pct}%`, `${o.topic}-6-pages-${pct}`);
        await t.page.keyboard.press('Escape');
        await t.settle(800);
        // Watch again, from the journal: the same pages
        await t.run(() => window.solarbloom.replayScene('meet-pylon'));
        await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 10_000 }).catch(() => {});
        await t.settle(500);
        const again = await readPlans(t, `${pct}% Watch again`);
        t.expect(JSON.stringify(again) === JSON.stringify(pages), `Watch again should read the same pages (${again.length} vs ${pages.length})`);
        await t.page.keyboard.press('Escape');
        await t.settle(600);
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
        await waymarkOnPylon(t);
        await recordWaits(t);
        await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
        await t.page.waitForFunction(() => window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
        await glowGone(t, 'reduced motion');
        const r = await t.run(() => {
          const g = window.solarbloom;
          const c = g.camera;
          return { kind: g.story.runner.view.kind, yawGap: Math.abs(c.yaw - c.heading), calm: document.querySelector('#hud').classList.contains('scene-calm') };
        });
        t.expect(r.kind === 'line', `with reduced motion the first line should show at once, no camera move first (${r.kind})`);
        t.expect(r.yawGap < 0.5, `with reduced motion the camera should cut, not turn (${r.yawGap.toFixed(1)}° still to turn)`);
        t.expect(r.calm, 'the scene box should not slide or fade');
        // #1086 (the owner's pick): each line appears whole at once, never typed out letter by letter; the first one
        // the moment it shows, and the next one the moment it comes
        const whole = () =>
          t.run(() => {
            const v = window.solarbloom.story.runner.view;
            const rest = document.querySelector('#scene .sc-rest')?.textContent ?? '';
            return { kind: v.kind, shown: v.shown, len: v.text?.length, rest: rest.length };
          });
        let w = await whole();
        t.expect(w.kind === 'line' && w.shown === w.len && w.rest === 0, `with reduced motion the line shows whole at once (${JSON.stringify(w)})`);
        await t.shot(`${o.topic}-6-reduced-motion`);
        await t.page.keyboard.press('KeyE');
        await t.page.waitForFunction(() => true);
        w = await whole();
        t.expect(w.kind !== 'line' || (w.shown === w.len && w.rest === 0), `and so does the next line, the moment it comes (${JSON.stringify(w)})`);
        await playThrough(t, () => t.page.keyboard.press('KeyE'), () => t.page.keyboard.press('Digit1'), 'reduced motion');
        await releaseGoal(t);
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
  screens: [
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ],
});
