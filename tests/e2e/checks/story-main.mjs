// #982: the main story's scenes, each set off at its real moment the way a player meets it, then watched again from
// the journal. Tide talks in their sleep as Bloombot walks up the beach; the drawing plays when the post by the
// fountain is read (and a sparrow lands on Bloombot's head); water returns after the fountain wakes and the look round
// the park, with his tag turned over; the pump turns when step 2 is handed in, the first Keeper Bloombot woke walking
// up from its side of the park to see it, Bloombot floating and hovering out over the basin, then a wide look toward
// Cistern Basin. (The first page at the jetty is topic first-page.)
//
// Scenes are judged headless: the hidden browser pane runs at about 1 fps.

import { catchInAir, clean, playing, readThrough, seeToast, shotInAir, toasts, view, watchAgain } from '../lib/storyMain.mjs';

export default {
  topic: 'story-main',
  about: "The main story's scenes play at their real moments, in story order, and the journal plays each one again.",
  areas: ['story'],
  settings: { hints: false },
  checks: {
    "Tide talks in their sleep as Bloombot walks up the beach past them, the first voice in the game": async (t) => {
      await clean(t);
      // a new garden: Tide asleep at the foot of the beach steps; walk up from the jetty, past Tide, toward the steps
      const st = await t.run(() => {
        const g = window.solarbloom;
        g.sim.journal.read('p-park-1');
        g.story.memory.markPlayed('first-page');
        g.story.memory.dequeue('first-page');
        g.bot.teleport('g', 9.5, 26.5);
        g.bot.goTo('g', 8, 16, 1, () => {}, true);
        return { tide: g.sim.keepers.step('tide'), played: g.story.memory.hasPlayed('tide-asleep') };
      });
      t.expect(st.tide === 'asleep' && !st.played, `Tide should be asleep and the scene not played yet (${JSON.stringify(st)})`);
      const v = await playing(t, 'tide-asleep', 60_000);
      const where = await t.run(() => {
        const g = window.solarbloom;
        const k = g.sim.keepers.pose('tide');
        return { d: Math.hypot(g.bot.pose.x - k.x, g.bot.pose.z - k.z), following: g.bot.following };
      });
      t.expect(where.d <= 3.5, `it should play as Bloombot passes within a few steps of Tide (${where.d.toFixed(1)} tiles)`);
      t.expect(v.speaker === 'tide' && /^Tide/.test(v.name) && /asleep, slow, muffled/.test(v.name), `Tide speaks, asleep (${v.name})`);
      t.expect(v.text === "…the fountain up in the park's stopped… somebody ought to start the fountain again…", `Tide's line, word for word (${v.text})`);
      await t.settle(900);
      await t.shot('story-main-1-tide-asleep');
      await t.page.keyboard.press('Enter');
      await t.page.keyboard.press('Enter');
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'act', null, { timeout: 5_000 }).catch(() => {});
      await t.settle(700);
      await t.shot('story-main-2-bloombot-looks-up-the-steps');
      await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
      const after = await t.run(() => ({ played: window.solarbloom.story.memory.hasPlayed('tide-asleep'), tide: window.solarbloom.sim.keepers.step('tide') }));
      t.expect(after.played && after.tide === 'asleep', `played once, and Tide sleeps on (${JSON.stringify(after)})`);
    },

    'the drawing plays when the post by the fountain is read: his page with the drawing, then a sparrow on Bloombot': async (t) => {
      await clean(t);
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 13.5, 9.5);
        g.bot.pose.facing = Math.PI / 2; // facing the post at 14, 9
        g.bot.faceToward(14.5, 9.5);
      });
      await t.settle(800);
      await t.page.keyboard.press('KeyE');
      const v = await playing(t, 'the-drawing', 15_000);
      const open = await t.run(() => !!window.solarbloom.hud.backpack.isOpen);
      t.expect(!open, 'the Journal should not open over the scene');
      t.expect(v.page && v.name === 'A drawing of you', `his page, headed "A drawing of you" (${v.name})`);
      t.expect(v.text === "Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener.", `the words under his drawing, word for word (${v.text})`);
      await t.page.waitForFunction(() => (document.querySelector('#scene .sc-pic')?.naturalWidth ?? 0) > 0, null, { timeout: 10_000 }).catch(() => {});
      const pic = (await view(t)).pic;
      t.expect(pic && pic.w > 100 && /drawing-of-you/.test(pic.src), `the page shows his drawing (${JSON.stringify(pic)})`);
      await t.settle(800);
      await t.shot('story-main-3-the-drawing');
      // on to the sparrow: it flies in and sits on Bloombot's head
      await t.page.keyboard.press('Enter');
      await t.page.keyboard.press('Enter');
      await t.page.waitForFunction(() => window.solarbloom.sceneVisits?.length > 0, null, { timeout: 15_000 }).catch(() => {});
      await t.settle(3200);
      const bird = await t.run(() => {
        const g = window.solarbloom;
        const v = g.sceneVisits?.[0];
        const a = g.visitors?.pool?.find?.((x) => x.used && x.kind === 'songbird');
        const p = a?.root.getPosition();
        const [bx, by, bz] = g.bot.world();
        return { visit: v ? { id: v.id, perch: v.perch } : null, at: p ? { dx: p.x - bx, dy: p.y - by, dz: p.z - bz } : null };
      });
      t.log(`the sparrow: ${JSON.stringify(bird)}`);
      t.expect(bird.visit?.id === 'songbird' && bird.visit.perch === 'head', `a sparrow should come to sit on Bloombot's head (${JSON.stringify(bird)})`);
      if (bird.at) t.expect(Math.hypot(bird.at.dx, bird.at.dz) < 0.4 && bird.at.dy > 0.5, `the sparrow should sit on top of Bloombot's head (${JSON.stringify(bird.at)})`);
      await t.shot('story-main-4-sparrow-on-its-head');
      // the sparrow's beat and the rest play out (slowly: the headless page runs at about a frame a second)
      await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 90_000 }).catch(() => {});
      const over = await t.run(() => ({ playing: window.solarbloom.story.playing, played: window.solarbloom.story.memory.hasPlayed('the-drawing'), box: !document.querySelector('#scene')?.hidden }));
      t.expect(!over.playing && over.played, `the scene plays to its end (${JSON.stringify(over)})`);
      await t.settle(1500);
      const gone = await t.run(() => ({ box: !document.querySelector('#scene')?.hidden, on: window.solarbloom.story.box?.on, paused: window.solarbloom.pause?.paused, reasons: [...(window.solarbloom.pause?.reasons ?? [])] }));
      t.expect(!gone.box, `and its box goes once it has ended (${JSON.stringify(gone)})`);
      const ts = await seeToast(t, /maker's pages are scattered.*journal/);
      t.expect(ts.some((x) => /maker's pages are scattered/.test(x) && /journal/.test(x)), `afterwards, once: the toast about his pages and the journal (${ts.join(' / ')})`);
      await t.shot('story-main-5-pages-toast');
      // read again from its post: the Journal opens at it, no scene
      await clean(t);
      await t.page.keyboard.press('KeyE');
      await t.page.waitForFunction(() => /A drawing of you/.test(document.querySelector('#bpDetail')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
      const again = await t.run(() => ({ scene: window.solarbloom.story.playing, detail: document.querySelector('#bpDetail')?.textContent ?? '', pic: document.querySelector('#bpDetail .bp-pic')?.naturalWidth ?? 0 }));
      t.expect(!again.scene && /A drawing of you/.test(again.detail), `read again, the Journal opens at the page (${again.detail.slice(0, 60)})`);
      t.expect(again.pic > 100, `the journal's page shows his drawing too (${again.pic})`);
      // the page is the line: no scene box over it typing the same words (at most its keys, low down)
      const twice = await t.run(() => {
        const sc = document.querySelector('#scene');
        const shown = !!sc && getComputedStyle(sc).display !== 'none';
        const text = document.querySelector('#scene .sc-text');
        const g = window.solarbloom;
        const r = g.story.runner;
        return {
          shown,
          text: shown && !!text && getComputedStyle(text).display !== 'none' && /last robot/.test(text.textContent ?? ''),
          scene: r.scene?.id ?? null,
          view: r.view.kind,
          replaying: !!r.now?.replay,
          pageShown: g.hud.backpack.pageShown ?? null,
          box: document.querySelector('#scene .sc-box')?.className,
          pending: g.story.memory.pending().map((p) => p.id),
        };
      });
      t.expect(!twice.text, `his words show once, on the journal's page (${JSON.stringify(twice)})`);
      await t.shot('story-main-6-journal-page-with-the-drawing');
      await clean(t);
    },

    'water returns: after the fountain wakes and the look round the park, Bloombot looks out at the lights and reads his tag': async (t) => {
      await clean(t);
      // step 1's ground and things: every patch it needs green, its Scrap and Seeds in the backpack, at the fountain
      const st = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const tier = s.fountain.next();
        for (const [m, n] of Object.entries(tier.delivery)) s.inventory.add(m, n);
        g.bot.teleport('g', 9.5, 9.5);
        g.bot.faceToward(8, 8);
        return { tier: s.fountain.tier, needs: tier.needs, have: s.areas.counts('park').restored };
      });
      t.log(`step 1: ${JSON.stringify(st)}`);
      // the park's ground green as step 1 needs: that many free park squares restored (the way other checks set it up)
      const green = await t.run(() => {
        const s = window.solarbloom.sim;
        const need = s.fountain.condition().need;
        for (let z = 0; z < 16 && s.areas.counts('park').restored < need; z++)
          for (let x = 0; x < 16 && s.areas.counts('park').restored < need; x++) {
            const tl = s.grid.get('g', x, z);
            if (!tl || tl.occupantId || tl.blocked || tl.feature === 'water' || s.areas.map.areaOfCell(x, z) !== 'park') continue;
            tl.ground = 'restored';
            tl.pollution = 0;
            s.grid.touch(tl);
          }
        return s.fountain.condition();
      });
      t.log(`park ground: ${JSON.stringify(green)}`);
      await t.settle(500);
      // hand it in at the fountain and wake it, as a player does
      await t.run(() => window.solarbloom.sim.fountain.giveAll());
      await t.settle(300);
      if ((await t.run(() => window.solarbloom.sim.fountain.tier)) < 1) await t.page.keyboard.press('KeyE');
      await t.page.waitForFunction(() => window.solarbloom.sim.fountain.tier >= 1, null, { timeout: 15_000 }).catch(() => {});
      t.expect((await t.run(() => window.solarbloom.sim.fountain.tier)) >= 1, 'the fountain should wake (step 1)');
      // the fountain's own waking (shots A and B) and the look round the park (shot C) come first; the scene waits
      const waits = new Set();
      for (let i = 0; i < 60; i++) {
        const w = await t.run(() => window.solarbloom.story.runner.waitingOn?.blocker ?? (window.solarbloom.story.playing ? 'playing' : null));
        if (w) waits.add(w);
        if (w === 'playing') break;
        await t.settle(500);
      }
      t.log(`water returns waited on: ${[...waits].join(', ')}`);
      t.expect(waits.has('cinematic'), `the scene should wait for the fountain's waking and the look round the park (${[...waits].join(', ')})`);
      const ts0 = await toasts(t);
      t.expect(!ts0.some((x) => /Water returns/.test(x)), `the hedge news waits for the scene (${ts0.join(' / ')})`);
      const v = await playing(t, 'water-returns', 30_000);
      t.expect(v.kind === 'act', `it opens on Bloombot looking out at the lights (${v.kind})`);
      await t.settle(800);
      const cam = await t.run(() => ({ heading: window.solarbloom.camera.heading, following: window.solarbloom.bot.following }));
      t.log(`camera on the lights: ${JSON.stringify(cam)}`);
      await t.shot('story-main-7-water-returns-the-lights');
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 10_000 }).catch(() => {});
      await t.settle(500);
      const tag = await view(t);
      t.expect(tag.speaker === 'maker' && tag.page && tag.name === 'The maker', `his tag, turned over, as his page (${JSON.stringify(tag).slice(0, 120)})`);
      t.expect(/^You did it, little one, the fountain's running!/.test(tag.text) && /give it a pulse, and it'll tell you what it needs to wake up\.$/.test(tag.text), `V31 word for word (${tag.text.slice(0, 80)})`);
      await t.shot('story-main-8-his-tag');
      await readThrough(t);
      const ts = await seeToast(t, /Water returns!.*prune a way through/);
      t.expect(ts.some((x) => /Water returns!/.test(x) && /prune a way through/.test(x)), `then, and only then, the hedge: "Water returns!" (${ts.join(' / ')})`);
      await t.shot('story-main-9-then-the-hedge');
    },

    'the pump turns: the first Keeper Bloombot woke walks up to see it, Bloombot floats and hovers, then a look toward the basin': async (t) => {
      await clean(t);
      // ring 1: Tally woken first, then Pylon; both landmarks awake (step 2 needs two); step 2's things in the backpack
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        if (s.fountain.tier < 1) {
          s.state.salvage.tier = 1;
          if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
        }
        for (const r of ['oldMarket', 'mastRow']) {
          if (s.areas.fog(r) === 'hidden') s.areas.reveal(r);
          s.areas.clear(r, true);
        }
        s.gates.open('g-oldMarket', true);
        s.gates.open('g-mastRow', true);
        s.state.salvage.keepers.tally = { step: 'settled' };
        s.state.salvage.keepers.pylon = { step: 'settled' };
        for (const id of ['meet-tally', 'meet-pylon']) g.story.memory.markPlayed(id);
        for (const [m, n] of Object.entries(s.fountain.next().delivery)) s.inventory.add(m, n);
        g.bot.teleport('g', 9.5, 9.5);
        g.bot.faceToward(8, 8);
      });
      await t.settle(800);
      // the setup's own news (the market and the mast waking) is not this check's
      await clean(t);
      // the float (arc 0.55 m), caught on the way up and again at its top, for a shot each
      await catchInAir(t, 'pump-turns', [0.2, 0.5], 'float');
      await t.run(() => window.solarbloom.sim.fountain.giveAll());
      await t.settle(300);
      if ((await t.run(() => window.solarbloom.sim.fountain.tier)) < 2) await t.page.keyboard.press('KeyE');
      await t.page.waitForFunction(() => window.solarbloom.sim.fountain.tier >= 2, null, { timeout: 15_000 }).catch(() => {});
      t.expect((await t.run(() => window.solarbloom.sim.fountain.tier)) >= 2, 'step 2 should be reached (the pump turns)');
      const queued = await t.run(() => window.solarbloom.story.memory.pending().find((p) => p.id === 'pump-turns') ?? null);
      t.expect(queued?.vars.guide === 'tally', `the guide is Tally, the first Keeper Bloombot woke (${JSON.stringify(queued)})`);
      // Tally walks in through the east gap in the hedge and stands beside the fountain
      await t.page.waitForFunction(() => window.solarbloom.sim.keepers.visiting('tally'), null, { timeout: 10_000 }).catch(() => {});
      const walk = [];
      for (let i = 0; i < 40; i++) {
        const k = await t.run(() => ({ ...window.solarbloom.sim.keepers.pose('tally'), arrived: window.solarbloom.sim.keepers.arrived('tally'), playing: window.solarbloom.story.playing }));
        walk.push(k);
        if (i === 2) await t.shot('story-main-10-tally-walks-up');
        if (k.arrived || k.playing) break;
        await t.settle(500);
      }
      t.log(`Tally's walk: ${walk.map((k) => `${k.x.toFixed(1)},${k.z.toFixed(1)}`).join(' → ')}`);
      t.expect(walk[0].x > 12, `Tally comes in from the east side of the park (${walk[0].x.toFixed(1)}, ${walk[0].z.toFixed(1)})`);
      const v = await playing(t, 'pump-turns', 30_000);
      const k = await t.run(() => window.solarbloom.sim.keepers.pose('tally'));
      t.expect(Math.abs(k.x - 10.5) < 0.2 && Math.abs(k.z - 8.5) < 0.2, `Tally stands beside the fountain on the market side (${k.x.toFixed(2)}, ${k.z.toFixed(2)})`);
      // the float: Bloombot's feet lift off
      const rising = await shotInAir(t, 'story-main-11a-bloombot-lifts-off');
      const lift = await shotInAir(t, 'story-main-11-bloombot-floats');
      t.log(`the float: ${JSON.stringify(rising)} then ${JSON.stringify(lift)}`);
      // its own close camera: low, on a longer lens
      t.expect(lift.pitch <= 6 && lift.lens > 0 && lift.lens < 50, `the float has its own close, low camera (pitch ${lift.pitch}, lens ${lift.lens})`);
      t.expect(v.kind === 'act' && lift.lift > 0.15, `Bloombot floats up off the ground (${JSON.stringify(lift)})`);
      const said = await readThrough(t, { shots: { 1: 'story-main-12-tally-on-the-float' } });
      t.log(`said: ${said.join(' | ')}`);
      t.expect(said[0] === "tally: Your feet are off the ground. That's new." && /^tally: Past the canal, the water channel south-east of the park/.test(said[1] ?? ''), `Tally's two lines, and only Tally's (${said.join(' | ')})`);
      t.expect(said.length === 2, `no other Keeper's lines (${said.length})`);
      const lensAfter = await t.run(() => window.solarbloom.camera.fovOverride ?? null);
      t.expect(lensAfter === null, `the usual lens is back after the float (${lensAfter})`);
      const ts = await seeToast(t, /hover over deep water now.*Cistern Basin/);
      t.expect(ts.some((x) => /hover over deep water now/.test(x) && /Cistern Basin/.test(x)), `the hint once, after the scene (${ts.join(' / ')})`);
      // and Tally walks back out through the hedge and home
      await t.page.waitForFunction(() => !window.solarbloom.sim.keepers.visiting('tally'), null, { timeout: 60_000 }).catch(() => {});
      const home = await t.run(() => ({ visiting: window.solarbloom.sim.keepers.visiting('tally'), pose: window.solarbloom.sim.keepers.pose('tally') }));
      t.expect(!home.visiting && home.pose.x > 16, `Tally goes home after (${JSON.stringify(home)})`);
    },

    'the pump turns: the wide look toward Cistern Basin, when watched again from the journal': async (t) => {
      await clean(t);
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 9.5, 9.5);
        g.bot.faceToward(8, 8);
      });
      await t.settle(500);
      // the last beat: skip to it in a replay and look
      await t.run(() => window.solarbloom.replayScene('pump-turns'));
      await playing(t, 'pump-turns', 15_000);
      // press on through the lines (acts move on by themselves) until the last beat, the look toward the basin
      for (let i = 0; i < 40; i++) {
        const at = await t.run(() => {
          const r = window.solarbloom.story.runner;
          return { step: r.scene?.steps[(r.now?.next ?? 0) - 1]?.id ?? null, kind: r.view.kind };
        });
        if (at.step === 'basin' || !at.step) break;
        if (at.kind === 'line') await t.page.keyboard.press('Enter');
        await t.settle(400);
      }
      // the beat holds its shot a few seconds: the camera gets there
      await t.settle(2500);
      const cam = await t.run(() => ({ playing: window.solarbloom.story.playing, pitch: window.solarbloom.camera.pitchGoal, zoom: window.solarbloom.camera.zoomTarget, min: window.solarbloom.camera.minZoom, heading: window.solarbloom.camera.heading }));
      t.log(`the basin shot: ${JSON.stringify(cam)}`);
      t.expect(cam.pitch > 30 && cam.zoom <= cam.min + 0.01, `the camera pulls back and turns toward the basin (${JSON.stringify(cam)})`);
      await t.shot('story-main-13-toward-cistern-basin');
      await readThrough(t);
    },

    'the journal plays each of them again, in story order, and nothing about them changes': async (t) => {
      const ids = ['first-page', 'tide-asleep', 'the-drawing', 'water-returns', 'pump-turns'];
      await clean(t);
      const listed = await t.run(() => {
        const g = window.solarbloom;
        g.sim.journal.read('p-park-1');
        g.story.memory.markPlayed('first-page');
        g.hud.backpack.open('journal');
        return [...document.querySelectorAll('[data-moment]')].map((e) => e.dataset.moment);
      });
      const order = ids.map((id) => listed.indexOf(id));
      t.expect(order.every((i) => i >= 0) && order.every((i, n) => n === 0 || i > order[n - 1]), `the journal lists them in story order (${listed.join(', ')})`);
      const before = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
      for (const id of ids) {
        const v = await watchAgain(t, id, id === 'first-page' ? 'story-main-14-watch-again-first-page' : undefined);
        t.expect(v.scene === id, `${id} plays again`);
      }
      const after = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
      t.expect(before === after, 'watching again changes nothing the story remembers');
    },
  },
};
