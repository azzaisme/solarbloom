// #980: the intro, from New garden to the first control. A new garden opens on four painted panels (holding cards
// until #979's paintings are in), each with the maker's recorded line and the same words as subtitles; then the real
// world: the boat coming in over the sea (shot A), the dead park (B), the jetty (C), Bloombot waking in the boat (D)
// and finding the page under its arm (E); then his first page, read aloud (scene 3), and control (F).
//
// Every check opens its own new garden, so each passes alone. The intro plays in real time (about a minute and a half
// before the page), so the play-through check has a long time limit.
import { readFileSync } from 'node:fs';
import { PAD, padButton, plugInPad, unplugPad } from '../lib/build.mjs';
import { waitForGame } from '../lib/start-game.mjs';

const FIRST = 'p-park-1';
/** The recording list: V01 … V07 and the words of each. */
const LINES = Object.fromEntries(
  readFileSync(new URL('../../../assets/raw/audio/voice/maker/lines.txt', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.split('\t')),
);
/** How long each baked recording really is, seconds (tools/audio/bake.py measures the file it wrote). */
const REPORT = JSON.parse(readFileSync(new URL('../../../docs/audio/bake-report.json', import.meta.url), 'utf8'));
const SECONDS = Object.fromEntries(Object.keys(LINES).map((v) => [v, REPORT[`voice/maker/${v}`].seconds]));
const SHOTS = ['sea', 'park', 'jetty', 'close', 'rise', 'climb', 'page'];

/** A new garden that plays its intro, opened straight from the URL (the title's way in is the play-through's). */
async function open(t, { settings = {}, query = '' } = {}) {
  await t.page.goto(`${t.base}/__blank`);
  await t.run((s) => {
    localStorage.clear();
    localStorage.setItem('solarbloom.settings', JSON.stringify(s));
  }, settings);
  await t.page.goto(`${t.base}/?slot=1&new=1&intro=1${query ? `&${query}` : ''}`, { waitUntil: 'domcontentloaded' });
  await waitForGame(t.page);
  await t.run(() => window.solarbloom.pause?.clear?.('blur'));
}

/** What the intro shows and says right now. */
const now = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const r = g.story.runner;
    const v = r.view;
    const st = g.narration.state();
    const slot = [...document.querySelectorAll('#intro .in-art.on')].pop();
    return {
      scene: r.scene?.id ?? null,
      kind: v.kind,
      voice: v.kind === 'narration' ? v.voice : (st?.id ?? null),
      text: v.kind === 'narration' ? v.text : '',
      panel: v.kind === 'narration' ? (v.panel ?? null) : null,
      onScreen: document.querySelector('#intro .in-sub p')?.textContent ?? '',
      panelShown: g.story.intro.panelShown ?? null,
      art: slot?.dataset.art ?? null,
      at: st?.at ?? null,
      length: st?.length ?? null,
      shot: g.introWorld.showing,
      boat: g.introWorld.boatState,
      hud: document.querySelector('#hud').className,
      t: performance.now(),
    };
  });

const waitFor = (t, fn, arg, timeout = 30_000) =>
  t.page
    .waitForFunction(fn, arg, { timeout, polling: 100 })
    .then(() => true)
    .catch(() => false);

/** Waits until a narrated line is being said. */
const saying = (t, voice, timeout = 60_000) =>
  waitFor(
    t,
    (voice) => {
      const v = window.solarbloom.story.runner.view;
      return v.kind === 'narration' && v.voice === voice;
    },
    voice,
    timeout,
  );

/** A pad button pressed and let go, held long enough for the game's once-a-frame read to see both. */
async function tap(t, i) {
  await padButton(t, i, true);
  await t.settle(140);
  await padButton(t, i, false);
  await t.settle(140);
}

/** Past the scene's first moment, when a press counts. */
const settled = (t) => t.settle(700);

/** The world after the intro, however it ended: the boat moored and dark, Bloombot on the jetty, the camera its own. */
async function worldAfter(t, what) {
  const w = await t.run(() => {
    const g = window.solarbloom;
    const p = g.bot.pose;
    return {
      boat: g.introWorld.boatState,
      shot: g.introWorld.showing,
      seat: !!g.bot.seat,
      x: p.x,
      z: p.z,
      roof: p.roofId,
      rail: g.camera.onRail,
      panels: g.story.memory.hasPlayed('intro-panels'),
      world: g.story.memory.hasPlayed('intro-world'),
      intro: !document.querySelector('#intro').hidden && !!document.querySelector('#intro .in-art.on:not(.leaving)'),
      voice: g.narration.state()?.id ?? null,
      seen: localStorage.getItem('solarbloom.introSeen'),
    };
  });
  t.expect(w.panels && w.world, `${what}: both intro scenes should count as played (${JSON.stringify(w)})`);
  t.expect(w.boat.u === 1 && !w.boat.lit && w.boat.drawn, `${what}: the boat should lie moored at the jetty, its lantern out (${JSON.stringify(w.boat)})`);
  t.expect(w.shot === 'none' && !w.rail && !w.seat, `${what}: the intro should have let go of the camera and of Bloombot (${JSON.stringify(w)})`);
  t.expect(w.roof === 'g' && Math.abs(w.x - 8.5) < 0.6 && Math.abs(w.z - 46.5) < 0.6, `${what}: Bloombot should stand in the middle of the jetty, by the boat (${w.x.toFixed(1)}, ${w.z.toFixed(1)})`);
  t.expect(!w.intro, `${what}: no panel should still cover the world`);
  t.expect(w.voice === null || w.voice === 'V07', `${what}: the intro's narration should have stopped (${w.voice})`);
  t.expect(w.seen === '1', `${what}: this device should remember the intro was seen`);
  return w;
}

/** His first page comes next (scene 3): wait for it, then read through it to the end. */
async function throughThePage(t, what) {
  const got = await waitFor(t, () => window.solarbloom.story.runner.scene?.id === 'first-page', null, 20_000);
  t.expect(got, `${what}: his first page should open next`);
  if (!got) return;
  const said = await waitFor(t, () => window.solarbloom.narration.state()?.id === 'V07', null, 10_000);
  t.expect(said, `${what}: he should read the page aloud (V07)`);
  await settled(t);
  await t.page.keyboard.press('Enter'); // the whole page shows
  await t.page.keyboard.press('Enter'); // on: Bloombot holds it to its chest
  await waitFor(t, () => !window.solarbloom.story.playing, null, 20_000);
}

/** Control is the player's: the HUD is back, nothing holds the game, and Bloombot walks when asked. */
async function control(t, what) {
  await waitFor(t, () => !window.solarbloom.story.playing && !document.querySelector('#hud').classList.contains('intro-on'), null, 15_000);
  // (the HUD fades back in)
  await waitFor(t, () => Number(getComputedStyle(document.querySelector('#res')).opacity) > 0.5, null, 5_000);
  const before = await t.run(() => {
    const g = window.solarbloom;
    return { z: g.bot.pose.z, playing: g.story.playing, hud: document.querySelector('#hud').className, follow: g.bot.following, rail: g.camera.onRail, page: g.sim.journal.found('p-park-1'), res: getComputedStyle(document.querySelector('#res')).opacity };
  });
  t.expect(!before.playing && !/intro-on|scene-on/.test(before.hud) && before.res !== '0', `${what}: the HUD should be back and no scene playing (${JSON.stringify(before)})`);
  t.expect(before.follow && !before.rail, `${what}: the camera should follow Bloombot again (${JSON.stringify(before)})`);
  t.expect(before.page, `${what}: his first page should be read`);
  await t.page.keyboard.down('KeyW');
  const moved = await waitFor(t, (z) => Math.abs(window.solarbloom.bot.pose.z - z) > 0.4 || Math.abs(window.solarbloom.bot.pose.x - 8.5) > 0.4, before.z, 10_000);
  await t.page.keyboard.up('KeyW');
  t.expect(moved, `${what}: Bloombot should walk when the player pushes forward`);
}

export default {
  topic: 'intro',
  about: 'A new garden opens on the intro: four panels with the maker\'s voice and subtitles, the boat\'s arrival in the real world, his first page, then control. A held press skips it at any point.',
  areas: ['story', 'ui'],
  start: 'none',
  checks: {
    'from New garden to first control: every recorded line plays with its own words as subtitles, on the recording\'s time': {
      timeout: 420_000,
      run: async (t) => {
        await t.page.goto(`${t.base}/__blank`);
        await t.run(() => localStorage.clear());
        // the way a player gets it: title, Play, an empty garden, the day question
        await t.page.goto(`${t.base}/?title=1`);
        await t.page.waitForSelector('#tPress', { timeout: 60_000 });
        await t.page.keyboard.press('Space');
        await t.page.waitForSelector('#tPlay');
        await t.page.click('#tPlay');
        await t.page.waitForSelector('#tStart1');
        await t.page.click('#tStart1');
        await t.page.waitForSelector('#tYes');
        const asked = await t.run(() => document.querySelector('#title')?.textContent ?? '');
        t.expect(!/opening story/i.test(asked), 'a first garden should not be asked about the opening story');
        await t.page.click('#tYes'); // the game's own day
        await waitForGame(t.page);
        await t.run(() => window.solarbloom.pause?.clear?.('blur'));
        const first = await now(t);
        t.expect(first.scene === 'intro-panels' || first.kind === 'none', `the intro should be what a new garden opens on (${JSON.stringify(first).slice(0, 200)})`);
        t.expect(/intro-on/.test(first.hud), 'the HUD should stay away during the intro');
        const cover = await t.run(() => {
          const el = document.querySelector('#intro');
          const r = el.getBoundingClientRect();
          return { hidden: el.hidden, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, card: !!el.querySelector('.in-art.on .in-card, .in-art.on .in-layer') };
        });
        t.expect(!cover.hidden && cover.card && Math.abs(cover.w - cover.vw) < 2 && Math.abs(cover.h - cover.vh) < 2, `the first panel should cover the whole screen as the loading screen fades (${JSON.stringify(cover)})`);

        // watch it play, with no input
        const seen = [];
        const shots = [];
        const shotTaken = new Set();
        const deadline = Date.now() + 240_000;
        let last;
        while (Date.now() < deadline) {
          const s = await now(t);
          seen.push(s);
          last = s;
          if (s.scene === 'first-page') break;
          if (s.shot !== 'none' && shots[shots.length - 1] !== s.shot) shots.push(s.shot);
          // a review shot of each panel and of each in-world shot, a moment into it
          const key = s.panel ? `panel-${s.panel}` : s.shot !== 'none' ? s.shot : '';
          if (key && !shotTaken.has(key)) {
            shotTaken.add(key);
            await t.settle(key === 'park' ? 3600 : key === 'sea' ? 1500 : key === 'jetty' ? 2200 : key === 'close' ? 1100 : 900);
            await t.shot(`intro-${key.startsWith('panel') ? key : `shot-${'ABCDDDE'[SHOTS.indexOf(key)]}-${key}`}`, { still: false });
            if (key === 'park') {
              // the sparrow on the dry fountain's rim, a little later in the same shot
              await t.settle(900);
              await t.shot('intro-shot-B-park-sparrow', { still: false });
            }
          } else await t.settle(120);
        }
        t.expect(last?.scene === 'first-page', `the intro should play through to his first page by itself (ended at ${JSON.stringify(last).slice(0, 220)})`);

        // each recorded line: said once, in order, its subtitles the line's own words, on screen for the recording's length
        // (his page's recording, V07, starts once the page is up: give it a moment)
        await waitFor(t, () => window.solarbloom.narration.log.some((l) => l.id === 'V07'), null, 15_000);
        const said = await t.run(() => window.solarbloom.narration.log);
        t.expect(said.map((l) => l.id).join(' ') === 'V01 V02 V03 V04 V05 V06 V07', `the seven recordings should play once each, in order (${said.map((l) => l.id).join(' ')})`);
        for (const l of said) t.expect(l.length !== undefined && Math.abs(l.length - SECONDS[l.id]) < 0.15, `${l.id}: the game should read the recording's real length (${l.length} against ${SECONDS[l.id]} s baked)`);
        for (const v of ['V01', 'V02', 'V03', 'V04', 'V05', 'V06']) {
          const rows = seen.filter((s) => s.kind === 'narration' && s.voice === v);
          if (!t.expect(rows.length > 3, `${v} should be on screen as a narrated line`)) continue;
          const parts = [];
          for (const r of rows) if (parts[parts.length - 1] !== r.text) parts.push(r.text);
          t.expect(parts.join(' ') === LINES[v], `${v}: the subtitles, in order, should be the line word for word ("${parts.join(' | ')}")`);
          // the one sample taken just as the subtitle changes may still show the old words (the page has not painted
          // yet); every later sample must match
          const changing = (r) => { const i = seen.indexOf(r); return i > 0 && seen[i - 1].text !== r.text; };
          const off = rows.filter((r) => r.onScreen !== r.text && r.onScreen !== '' && !changing(r));
          t.expect(!off.length, `${v}: the words on screen should be the runner's subtitle (${off.map((r) => `"${r.onScreen}" for "${r.text}"`).join(', ')})`);
          t.expect(rows.filter((r) => r.onScreen === r.text).length >= rows.length - 2, `${v}: its subtitle should be on screen while it is said`);
          // on screen for the recording's own length (and the short breath after it), not a table's
          const shown = (rows[rows.length - 1].t - rows[0].t) / 1000;
          t.expect(shown > SECONDS[v] - 2.5 && shown < SECONDS[v] + 4, `${v}: should be on screen about as long as its recording (${shown.toFixed(1)} s for ${SECONDS[v]} s)`);
          // each subtitle changes when the recording reaches its words: the share of the line said so far
          const line = LINES[v];
          for (const r of rows) {
            if (r.at === null || !r.length) continue;
            const from = line.indexOf(r.text);
            const share = r.at / r.length;
            t.expect(from >= 0 && from / line.length <= share + 0.2 && (from + r.text.length) / line.length >= share - 0.2, `${v}: "${r.text.slice(0, 30)}…" showed ${Math.round(share * 100)}% of the way through the recording, far from its place in the line`);
          }
        }
        // the panels: one to four with the first four lines, holding cards (or the paintings once they are in)
        for (const [i, v] of ['V01', 'V02', 'V03', 'V04'].entries()) {
          const rows = seen.filter((s) => s.kind === 'narration' && s.voice === v);
          t.expect(rows.every((r) => r.panel === i + 1 && r.scene === 'intro-panels'), `${v} should be said over panel ${i + 1}`);
          t.expect(rows.slice(2).every((r) => r.panelShown === i + 1 && r.art), `panel ${i + 1} should be on screen while ${v} is said`);
        }
        // the world: shots A to E in order, V05 over A and B, V06 over C and D
        t.expect(shots.join(' ') === SHOTS.join(' '), `the in-world shots should play in order (${shots.join(' ')})`);
        const over = (v) => [...new Set(seen.filter((s) => s.kind === 'narration' && s.voice === v).map((s) => s.shot))].join(' ');
        t.expect(over('V05') === 'sea park', `V05 should be said over the sea and then the park (${over('V05')})`);
        t.expect(over('V06') === 'jetty close', `V06 should be said as the boat reaches the jetty and then close on Bloombot (${over('V06')})`);
        const world = seen.filter((s) => s.scene === 'intro-world');
        t.expect(world.every((s) => s.panelShown === null || s.shot === 'sea'), 'no panel should cover the world once its shots are playing');
        const sea = world.filter((s) => s.shot === 'sea');
        t.expect(sea.length > 3 && sea.every((s) => s.boat.lit) && sea[sea.length - 1].boat.u > sea[0].boat.u, 'in shot A the boat should be sailing in with its lantern lit');
        const afterBump = world.filter((s) => ['close', 'rise', 'climb', 'page'].includes(s.shot));
        t.expect(afterBump.length > 3 && afterBump.every((s) => s.boat.u === 1 && !s.boat.lit), 'from shot D on the boat should be at the jetty with its lantern out');
        const during = seen.filter((s) => s.scene === 'intro-panels' || s.scene === 'intro-world');
        t.expect(during.length > 20 && during.every((s) => /intro-on/.test(s.hud)), `the HUD should stay away for the whole intro (${during.filter((s) => !/intro-on/.test(s.hud)).length} of ${during.length} samples showed it)`);

        // his first page: on screen as he reads it, its words coming as his voice reaches them
        await waitFor(t, () => window.solarbloom.narration.state()?.id === 'V07' && document.querySelector('#scene .sc-box.page'), null, 15_000);
        await t.settle(2500);
        const p1 = await t.run(() => ({ v: window.solarbloom.story.runner.view, st: window.solarbloom.narration.state() }));
        await t.settle(2500);
        const p2 = await t.run(() => ({ v: window.solarbloom.story.runner.view, st: window.solarbloom.narration.state(), title: document.querySelector('#scene .sc-name')?.textContent ?? '' }));
        t.expect(p2.st?.id === 'V07' && /Start with the park/.test(p2.title), `his first page should show while V07 plays (${JSON.stringify(p2).slice(0, 200)})`);
        t.expect(p1.v.kind === 'line' && p2.v.kind === 'line' && p2.v.shown > p1.v.shown && p2.v.shown < p2.v.text.length / 2, `the page's words should come as he reads them (${p1.v.shown} then ${p2.v.shown} of ${p2.v.text?.length})`);
        await t.shot('intro-shot-E-first-page', { still: false });
        // the page closes and the box carries on reading it, over a shot of Bloombot on the jetty: nothing of the
        // jetty (a rope post, its rope) between the camera and Bloombot
        // (as a player does: Enter shows the whole page, Enter again closes it and Bloombot holds it to its chest)
        const pageClosed = () => window.solarbloom.story.runner.view.kind === 'act' && document.querySelector('#scene .sc-box') && !document.querySelector('#scene .sc-box.page');
        await settled(t);
        await t.page.keyboard.press('Enter');
        let boxed = await waitFor(t, pageClosed, null, 2_000);
        if (!boxed) {
          await t.page.keyboard.press('Enter');
          boxed = await waitFor(t, pageClosed, null, 5_000);
        }
        t.expect(boxed, 'the page should close and the box carry on reading it');
        // the camera settles on its shot
        await t.settle(1500);
        const view = await t.run(() => {
          const g = window.solarbloom;
          const c = g.camera.entity.getPosition();
          const [bx, by, bz] = g.bot.world();
          const hit = [];
          // its whole figure: up it and across it (the camera's right, along the ground)
          const yaw = (g.camera.heading * Math.PI) / 180;
          const looks = [];
          for (const f of [0.3, 0.55, 0.8, 0.95]) for (const side of [-0.2, 0, 0.2]) looks.push({ x: bx + Math.cos(yaw) * side, y: by + 0.9 * f, z: bz - Math.sin(yaw) * side });
          for (const to of looks) {
            for (let i = 0; i < 100; i++) {
              const t = i / 100;
              const x = c.x + (to.x - c.x) * t;
              const y = c.y + (to.y - c.y) * t;
              const z = c.z + (to.z - c.z) * t;
              if (Math.hypot(x - bx, z - bz) < 0.6) break;
              if (g.solidAt(x, y, z)) {
                hit.push([x, y, z].map((n) => +n.toFixed(2)));
                break;
              }
            }
          }
          return { cam: [c.x, c.y, c.z].map((n) => +n.toFixed(2)), bot: [bx, by, bz].map((n) => +n.toFixed(2)), hit };
        });
        t.expect(view.hit.length === 0, `nothing should stand between the camera and Bloombot as the box reads the page (${JSON.stringify(view)})`);
        await t.shot('intro-shot-E-reading', { still: false });
        await worldAfter(t, 'played through');
        await waitFor(t, () => !window.solarbloom.story.playing, null, 20_000);
        await control(t, 'played through');
        await t.settle(1200);
        await t.shot('intro-shot-F-control');
      },
    },

    'keyboard: Enter moves on a line, a tap skips nothing, and any key held skips the whole intro to the first page': {
      timeout: 240_000,
      run: async (t) => {
        await open(t);
        t.expect(await saying(t, 'V01'), 'the first panel\'s line should start');
        await settled(t);
        const pill = await t.run(() => document.querySelector('#intro .in-skip')?.textContent?.trim());
        t.expect(pill === 'Hold any key to skip', `the skip line should say how, for the keyboard ("${pill}")`);
        await t.page.keyboard.press('Enter');
        t.expect(await saying(t, 'V02', 5_000), 'Enter should move on to the second panel\'s line');
        // a tap on another key is not a skip
        await t.page.keyboard.down('KeyX');
        await t.settle(120);
        await t.page.keyboard.up('KeyX');
        await t.settle(300);
        const tap = await now(t);
        t.expect(tap.scene === 'intro-panels' && tap.voice === 'V02', `a tap should skip nothing (${JSON.stringify(tap).slice(0, 160)})`);
        // held, the pill fills and the intro is skipped
        await t.page.keyboard.down('KeyX');
        const filling = await waitFor(t, () => window.solarbloom.story.holdShare > 0.25 && document.querySelector('#intro .in-skip').classList.contains('holding'), null, 5_000);
        t.expect(filling, 'the skip pill should fill while the key is held');
        await t.shot('intro-skip-keys', { still: false });
        const skipped = await waitFor(t, () => !window.solarbloom.story.runner.scene?.intro && window.solarbloom.story.memory.hasPlayed('intro-world'), null, 8_000);
        await t.page.keyboard.up('KeyX');
        t.expect(skipped, 'holding a key should skip the whole intro');
        await worldAfter(t, 'skipped from the panels');
        await throughThePage(t, 'skipped from the panels');
        await control(t, 'skipped from the panels');
      },
    },

    // #984: the intro's music, the quiet harp Sarabande, under both its scenes, stepping back while he speaks
    'music: the harp piece plays under the panels and on into the boat, steps back under his voice, and lets go after': {
      timeout: 240_000,
      run: async (t) => {
        await open(t);
        t.expect(await saying(t, 'V01'), 'the first panel\'s line should start');
        // a tap unlocks sound in the browser (a tap skips nothing)
        await t.page.keyboard.down('KeyX');
        await t.settle(120);
        await t.page.keyboard.up('KeyX');
        const sound = () =>
          t.run(() => {
            const g = window.solarbloom;
            const d = g.sfx.debug();
            const st = g.narration.state();
            return { scene: g.story.runner.scene?.id ?? null, piece: d.scenePiece ?? null, music: d.music, ducking: d.ducking, voice: st && !st.ended ? st.id : null };
          });
        const started = await waitFor(t, () => /Sarabande/.test(window.solarbloom.sfx.debug().scenePiece ?? ''), null, 15_000);
        let s = await sound();
        t.expect(started, `the harp Sarabande should play under the panels (${JSON.stringify(s)})`);
        const secs = (m) => Number(/\((\d+) s\)/.exec(m ?? '')?.[1] ?? NaN);
        // under his voice the score steps back (the duck is held while a line plays)
        const ducked = await waitFor(t, () => !!window.solarbloom.narration.state() && !window.solarbloom.narration.state().ended && window.solarbloom.sfx.debug().ducking, null, 10_000);
        s = await sound();
        t.expect(ducked && s.voice, `the music should step back while he speaks (${JSON.stringify(s)})`);
        // on through the panels to the boat: the same piece plays on, never starting again
        for (const v of ['V02', 'V03', 'V04']) {
          await settled(t);
          await t.page.keyboard.press('Enter');
          t.expect(await saying(t, v, 5_000), `Enter should move on to ${v}`);
        }
        const inPanels = secs((await sound()).music);
        await settled(t);
        await t.page.keyboard.press('Enter');
        const world = await waitFor(t, () => window.solarbloom.story.runner.scene?.id === 'intro-world', null, 15_000);
        t.expect(world, 'the boat\'s scene should follow the panels');
        await t.settle(1500);
        s = await sound();
        t.expect(/Sarabande/.test(s.piece ?? ''), `the Sarabande should still play over the boat (${JSON.stringify(s)})`);
        t.expect(secs(s.music) >= inPanels, `it should play on, not start again (${inPanels} s in the panels, then ${s.music})`);
        await t.shot('intro-music-boat');
        // held, the intro is skipped: the piece is let go (his first page has nothing under it)
        await t.page.keyboard.down('KeyX');
        await waitFor(t, () => !window.solarbloom.story.runner.scene?.intro && window.solarbloom.story.memory.hasPlayed('intro-world'), null, 8_000);
        await t.page.keyboard.up('KeyX');
        await t.settle(500);
        s = await sound();
        t.expect(!s.piece, `after the intro the score should be the world's again (${JSON.stringify(s)})`);
        await throughThePage(t, 'after the music check');
      },
    },

    'a held press skips from the middle of the world shots too, with Bloombot still asleep in the boat': {
      timeout: 240_000,
      run: async (t) => {
        await open(t);
        t.expect(await saying(t, 'V01'), 'the first panel\'s line should start');
        for (const v of ['V02', 'V03', 'V04']) {
          await settled(t);
          await t.page.keyboard.press('Space');
          t.expect(await saying(t, v, 5_000), `Space should move on to ${v}`);
        }
        await settled(t);
        await t.page.keyboard.press('Space');
        const sea = await waitFor(t, () => window.solarbloom.introWorld.showing === 'sea', null, 10_000);
        t.expect(sea, 'after the last panel the world should show: the boat out on the sea');
        await t.settle(1500);
        const mid = await t.run(() => ({ seat: !!window.solarbloom.bot.seat, rail: window.solarbloom.camera.onRail, boat: window.solarbloom.introWorld.boatState }));
        t.expect(mid.seat && mid.rail && mid.boat.u < 0.6 && mid.boat.lit, `in shot A Bloombot should be in the boat, out at sea (${JSON.stringify(mid)})`);
        await t.page.mouse.move(400, 300);
        await t.page.mouse.down(); // the mouse, held anywhere on the screen
        const skipped = await waitFor(t, () => !window.solarbloom.story.runner.scene?.intro, null, 8_000);
        await t.page.mouse.up();
        t.expect(skipped, 'holding the mouse button should skip the intro from shot A');
        await worldAfter(t, 'skipped at sea');
        await throughThePage(t, 'skipped at sea');
        await control(t, 'skipped at sea');
      },
    },

    'pad: A moves on a line, any button held skips, and Menu holds the intro and his voice': {
      timeout: 240_000,
      run: async (t) => {
        await open(t);
        await plugInPad(t);
        try {
          t.expect(await saying(t, 'V01'), 'the first panel\'s line should start');
          await settled(t);
          await tap(t, PAD.A);
          t.expect(await saying(t, 'V02', 5_000), 'A should move on to the second panel\'s line');
          // Menu: the game's menu opens over the intro and his voice waits
          await settled(t);
          await tap(t, 9);
          const menu = await waitFor(t, () => window.solarbloom.paused, null, 5_000);
          t.expect(menu, 'Menu should open the menu and hold the game');
          const a1 = await t.run(() => window.solarbloom.narration.state()?.at);
          await t.settle(1200);
          const a2 = await t.run(() => ({ at: window.solarbloom.narration.state()?.at, scene: window.solarbloom.story.runner.scene?.id }));
          t.expect(a2.scene === 'intro-panels' && Math.abs(a2.at - a1) < 0.15, `his voice should wait while the menu is open (${a1} then ${a2.at})`);
          await tap(t, 9);
          await waitFor(t, () => !window.solarbloom.paused, null, 5_000);
          await t.settle(900);
          const a3 = await t.run(() => window.solarbloom.narration.state()?.at);
          t.expect(a3 > a2.at + 0.3, `and carry on from the same word when it closes (${a2.at} then ${a3})`);
          // a button held: the pill names buttons, fills, and the intro is skipped
          await padButton(t, PAD.X, true);
          const filling = await waitFor(t, () => window.solarbloom.story.holdShare > 0.25, null, 5_000);
          const pill = await t.run(() => document.querySelector('#intro .in-skip')?.textContent?.trim());
          t.expect(filling && pill === 'Hold any button to skip', `the pill should fill and speak of buttons on a pad ("${pill}")`);
          const skipped = await waitFor(t, () => !window.solarbloom.story.runner.scene?.intro, null, 8_000);
          await padButton(t, PAD.X, false);
          t.expect(skipped, 'holding a pad button should skip the whole intro');
          await worldAfter(t, 'skipped with the pad');
          // through the page with the pad: A shows it whole, A again moves on
          const page = await waitFor(t, () => window.solarbloom.story.runner.scene?.id === 'first-page', null, 20_000);
          t.expect(page, 'his first page should open next');
          // (Bloombot takes the page out first; A counts once the page is up and he is reading it)
          await waitFor(t, () => window.solarbloom.story.runner.view.kind === 'line' && window.solarbloom.narration.state()?.id === 'V07', null, 15_000);
          await settled(t);
          // (the game reads the pad once a frame: each press is held a moment, with a moment between)
          await tap(t, PAD.A);
          await waitFor(t, () => { const v = window.solarbloom.story.runner.view; return v.kind === 'line' && v.shown >= v.text.length; }, null, 5_000);
          await tap(t, PAD.A);
          await waitFor(t, () => !window.solarbloom.story.playing, null, 20_000);
          const end = await t.run(() => ({ playing: window.solarbloom.story.playing, hud: document.querySelector('#hud').className, follow: window.solarbloom.bot.following }));
          t.expect(!end.playing && !/intro-on/.test(end.hud) && end.follow, `control should come to the player (${JSON.stringify(end)})`);
          // the left stick walks Bloombot
          const z0 = await t.run(() => window.solarbloom.bot.pose.z);
          await t.run(() => (window.__pad.axes[1] = -1));
          const moved = await waitFor(t, (z) => Math.abs(window.solarbloom.bot.pose.z - z) > 0.4, z0, 10_000);
          await t.run(() => (window.__pad.axes[1] = 0));
          t.expect(moved, 'the left stick should walk Bloombot once the intro is over');
        } finally {
          await unplugPad(t);
        }
      },
    },

    'reduced motion: panels cut, nothing drifts, every shot is a still frame, and the words and voice are the same': {
      timeout: 300_000,
      run: async (t) => {
        await open(t, { settings: { reducedMotion: true } });
        t.expect(await saying(t, 'V01'), 'the first panel\'s line should start');
        const calm = await t.run(() => {
          const el = document.querySelector('#intro');
          const slot = el.querySelector('.in-art.on');
          const cs = getComputedStyle(slot);
          const card = slot.querySelector('.in-card');
          return { calm: el.classList.contains('calm'), fade: cs.transitionDuration, glow: card ? getComputedStyle(card, '::before').animationName : 'none' };
        });
        t.expect(calm.calm && /^0s/.test(calm.fade) && calm.glow === 'none', `the panels should cut and hold still (${JSON.stringify(calm)})`);
        await settled(t);
        await t.page.keyboard.press('Enter');
        t.expect(await saying(t, 'V02', 5_000), 'Enter should move on');
        const cut = await t.run(() => ({ on: document.querySelectorAll('#intro .in-art.on').length, panel: window.solarbloom.story.intro.panelShown }));
        t.expect(cut.on === 1 && cut.panel === 2, `the next panel should be there at once, the old one gone (${JSON.stringify(cut)})`);
        for (const v of ['V03', 'V04']) {
          await settled(t);
          await t.page.keyboard.press('Enter');
          await saying(t, v, 5_000);
        }
        await settled(t);
        await t.page.keyboard.press('Enter');
        // each shot: the camera does not move while it is on screen (the boat may)
        const eye = () => t.run(() => {
          const g = window.solarbloom;
          const p = g.camera.entity.getPosition();
          const f = g.camera.entity.forward;
          return { shot: g.introWorld.showing, scene: g.story.runner.scene?.id ?? null, p: [p.x, p.y, p.z], f: [f.x, f.y, f.z], sub: document.querySelector('#intro .in-sub p')?.textContent ?? '' };
        });
        const moved = {};
        const still = new Set();
        const subs = new Set();
        let prev;
        const deadline = Date.now() + 120_000;
        while (Date.now() < deadline) {
          const e = await eye();
          if (e.scene !== 'intro-world' && still.size) break;
          if (e.sub) subs.add(e.sub);
          if (e.shot !== 'none') {
            still.add(e.shot);
            // (shot A rides behind the boat, which is the world moving, and D follows Bloombot's step: both still cuts)
            if (prev && prev.shot === e.shot && !['sea', 'climb'].includes(e.shot)) {
              const d = Math.hypot(e.p[0] - prev.p[0], e.p[1] - prev.p[1], e.p[2] - prev.p[2]) + Math.hypot(e.f[0] - prev.f[0], e.f[1] - prev.f[1], e.f[2] - prev.f[2]);
              moved[e.shot] = Math.max(moved[e.shot] ?? 0, d);
            }
          }
          prev = e;
          await t.settle(150);
        }
        t.expect(SHOTS.every((s) => still.has(s)), `every shot should still play (${[...still].join(' ')})`);
        for (const [shot, d] of Object.entries(moved)) t.expect(d < 0.02, `shot ${shot}: the camera should hold still with reduced motion (moved ${d.toFixed(3)})`);
        t.expect([...subs].join(' ').includes('Wake up.') && [...subs].some((s) => s.startsWith("There's the island.")), `the subtitles should be the same words (${[...subs].join(' | ').slice(0, 200)})`);
        const said = await t.run(() => window.solarbloom.narration.log.map((l) => l.id).join(' '));
        t.expect(said.startsWith('V01 V02 V03 V04 V05 V06'), `the same recordings should play (${said})`);
        await worldAfter(t, 'reduced motion');
        await throughThePage(t, 'reduced motion');
        await control(t, 'reduced motion');
      },
    },

    'on the Deck at 150% text the subtitles fit in two lines inside the screen, clear of the skip pill': {
      timeout: 240_000,
      viewport: { width: 1280, height: 800 },
      run: async (t) => {
        await open(t, { settings: { uiScale: 150 }, query: 'gfx=deck' });
        const box = () =>
          t.run(() => {
            const p = document.querySelector('#intro .in-sub p');
            const k = document.querySelector('#intro .in-skip');
            const r = p.getBoundingClientRect();
            const s = k.getBoundingClientRect();
            const lh = parseFloat(getComputedStyle(p).lineHeight);
            const pad = parseFloat(getComputedStyle(p).paddingTop) + parseFloat(getComputedStyle(p).paddingBottom);
            const zoom = r.height / p.offsetHeight || 1;
            return {
              text: p.textContent,
              lines: Math.round((p.scrollHeight - pad) / lh),
              clipped: p.scrollHeight > p.clientHeight + 1,
              left: r.left, right: r.right, top: r.top, bottom: r.bottom,
              vw: innerWidth, vh: innerHeight,
              px: parseFloat(getComputedStyle(p).fontSize) * zoom,
              skip: { left: s.left, top: s.top, right: s.right, bottom: s.bottom },
            };
          });
        const seenLines = [];
        for (const v of ['V01', 'V02', 'V03', 'V04']) {
          t.expect(await saying(t, v, 60_000), `${v} should be said`);
          // every subtitle of the line, as the recording reaches it
          const texts = new Set();
          const until = Date.now() + 25_000;
          while (Date.now() < until) {
            const s = await now(t);
            if (s.voice !== v || s.kind !== 'narration') break;
            if (s.onScreen && !texts.has(s.onScreen)) {
              texts.add(s.onScreen);
              const b = await box();
              seenLines.push(b);
              t.expect(b.lines <= 2 && !b.clipped, `${v}: "${b.text.slice(0, 40)}…" should fit in two lines (${b.lines})`);
              // panel 4 carries its subtitles at the top (Bloombot's face is low in that painting); the rest at the bottom
              const top = v === 'V04';
              t.expect(b.left >= 8 && b.right <= b.vw - 8 && b.bottom <= b.vh - 8 && b.top >= 8 && (top ? b.bottom < b.vh * 0.5 : b.top > b.vh * 0.5), `${v}: the subtitle should sit inside the ${top ? 'top' : 'bottom'} of the screen (${Math.round(b.left)}–${Math.round(b.right)} × ${Math.round(b.top)}–${Math.round(b.bottom)})`);
              t.expect(b.bottom <= b.skip.top + 1 || b.right <= b.skip.left + 1, `${v}: the subtitle should not sit over the skip pill`);
              t.expect(b.px >= 28, `${v}: the words should be large at 150% (${b.px.toFixed(0)} px)`);
              if (texts.size === 1 && v === 'V02') await t.shot('intro-deck-150', { still: false });
            }
            await t.settle(150);
          }
          t.expect([...texts].join(' ') === LINES[v], `${v}: its subtitles should be the line word for word at this size ("${[...texts].join(' | ').slice(0, 120)}")`);
        }
        t.expect(seenLines.length > 4, `a long line should be read in more than one subtitle at this size (${seenLines.length} for four lines)`);
        const k = seenLines[0]?.skip;
        t.expect(k && k.right <= 1280 - 8 && k.bottom <= 800 - 4 && k.bottom - k.top >= 40, `the skip pill should be whole and big enough to press (${JSON.stringify(k)})`);
      },
    },

    'a second new garden asks first, and "Skip it" starts at the jetty with the intro counted as seen': {
      timeout: 240_000,
      run: async (t) => {
        await t.page.goto(`${t.base}/__blank`);
        await t.run(() => {
          localStorage.clear();
          localStorage.setItem('solarbloom.introSeen', '1');
        });
        await t.page.goto(`${t.base}/?title=1`);
        await t.page.waitForSelector('#tPress', { timeout: 60_000 });
        await t.page.keyboard.press('Space');
        await t.page.waitForSelector('#tPlay');
        await t.page.click('#tPlay');
        await t.page.waitForSelector('#tStart1');
        await t.page.click('#tStart1');
        await t.page.waitForSelector('#tYes');
        await t.page.click('#tYes'); // the day question
        const asked = await waitFor(t, () => /opening story/i.test(document.querySelector('#title')?.textContent ?? ''), null, 10_000);
        t.expect(asked, 'the title should ask about the opening story once it has been seen on this device');
        const q = await t.run(() => ({ yes: document.querySelector('#tYes')?.textContent?.trim(), alt: document.querySelector('#tAlt')?.textContent?.trim() }));
        t.expect(q.yes === 'Skip it' && q.alt === 'Watch it again', `it should offer to skip it or watch it again (${JSON.stringify(q)})`);
        await t.shot('intro-title-question');
        await t.page.click('#tYes');
        await waitForGame(t.page);
        await t.run(() => window.solarbloom.pause?.clear?.('blur'));
        const g = await t.run(() => {
          const s = window.solarbloom;
          return { intro: s.story.introOn, hidden: document.querySelector('#intro').hidden, played: ['intro-panels', 'intro-world'].every((id) => s.story.memory.hasPlayed(id)), x: s.bot.pose.x, z: s.bot.pose.z, boat: s.introWorld.boatState, said: s.narration.log.length, hud: document.querySelector('#hud').className };
        });
        t.expect(!g.intro && g.hidden && !/intro-on/.test(g.hud) && g.said === 0, `no intro should play (${JSON.stringify(g)})`);
        t.expect(g.played, 'the intro should count as played, so the Journal can show it again');
        t.expect(Math.abs(g.x - 8.5) < 0.6 && Math.abs(g.z - 45.5) < 0.6, `Bloombot should start on the jetty (${g.x.toFixed(1)}, ${g.z.toFixed(1)})`);
        t.expect(g.boat.u === 1 && !g.boat.lit, 'its boat should lie moored at the jetty');
        // and the Journal lists both, to watch again
        const rows = await t.run(() => window.solarbloom.sim.storyLog.replayable().map((s) => s.id));
        t.expect(rows.includes('intro-panels') && rows.includes('intro-world'), `the Journal should offer the intro to watch again (${rows.join(' ')})`);
      },
    },

    'watched again from the Journal, the boat\'s arrival borrows Bloombot and puts it back where it stood': {
      timeout: 240_000,
      run: async (t) => {
        // a garden past its intro
        await t.page.goto(`${t.base}/__blank`);
        await t.run(() => localStorage.clear());
        await t.page.goto(`${t.base}/?slot=1&new=1`, { waitUntil: 'domcontentloaded' });
        await waitForGame(t.page);
        await t.run((id) => {
          const g = window.solarbloom;
          g.pause?.clear?.('blur');
          g.sim.journal.read(id);
          for (const s of ['intro-panels', 'intro-world', 'first-page', 'tide-asleep']) {
            g.story.memory.markPlayed(s);
            g.story.memory.dequeue(s);
          }
          g.bot.teleport('g', 8.5, 30.5);
        }, FIRST);
        await t.settle(600);
        const ok = await t.run(() => window.solarbloom.story.runner.replay('intro-world', {}, { anywhere: true }));
        t.expect(ok, 'the scene should play again from the Journal');
        const sea = await waitFor(t, () => window.solarbloom.introWorld.showing === 'sea' && !!window.solarbloom.bot.seat, null, 10_000);
        t.expect(sea, 'Bloombot should be back in the boat, out at sea');
        await t.settle(1200);
        await t.page.keyboard.down('KeyX');
        await waitFor(t, () => !window.solarbloom.story.playing, null, 8_000);
        await t.page.keyboard.up('KeyX');
        const back = await t.run(() => {
          const g = window.solarbloom;
          return { x: g.bot.pose.x, z: g.bot.pose.z, seat: !!g.bot.seat, rail: g.camera.onRail, boat: g.introWorld.boatState, scene: g.story.runner.scene?.id ?? null, hud: document.querySelector('#hud').className, follow: g.bot.following };
        });
        t.expect(Math.abs(back.x - 8.5) < 0.3 && Math.abs(back.z - 30.5) < 0.3 && !back.seat, `Bloombot should be back where it stood (${back.x.toFixed(1)}, ${back.z.toFixed(1)})`);
        t.expect(!back.rail && back.follow && back.boat.u === 1 && !back.boat.lit, `the camera and the boat should be as they were (${JSON.stringify(back)})`);
        await t.settle(INTRO_AFTER_MS);
        const after = await t.run(() => ({ scene: window.solarbloom.story.runner.scene?.id ?? null, hud: document.querySelector('#hud').className }));
        t.expect(after.scene === null && !/intro-on/.test(after.hud), `a replay should lead nowhere: no first page, the HUD back (${JSON.stringify(after)})`);
      },
    },
  },
};

/** After a replay: long enough for anything it wrongly started to show. */
const INTRO_AFTER_MS = 2500;
