// #982, part 2: the main story's scenes in ring 2 and the first of ring 3, each set off at its real moment. The fog's
// story, part one, as Bloombot first reaches the rim of Cistern Basin (fog spilling over it, the page post nearby
// glowing until it is read); part two straight after the Old Cistern wakes (the fog thinning and slipping away over
// the rim), with shallow water rising over the bowl's floor and staying; the garden climbs when fountain step 3 is
// handed in (ivy climbs the park's four old lamp posts and Bloombot climbs one); light on the roofs when step 4 is
// (the first Keeper Bloombot woke walks up to see Bloombot glide). Then each is watched again from the journal.
//
// Scenes are judged headless: the hidden browser pane runs at about 1 fps.

import { catchInAir, clean, playing, readThrough, seeToast, shotInAir, watchAgain } from '../lib/storyMain.mjs';

/** Ring 2 open: the fountain at step 2 (hover), Cistern Basin in view, its deep water crossed. */
async function ringTwo(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    if (s.fountain.tier < 2) sv.tier = 2;
    for (const a of ['prune', 'hover']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    for (const id of ['first-page', 'tide-asleep', 'the-drawing', 'water-returns', 'pump-turns']) {
      g.story.memory.markPlayed(id);
      g.story.memory.dequeue(id);
    }
    if (s.areas.fog('cistern') === 'hidden') s.areas.reveal('cistern');
    s.gates.open('g-cistern', true);
  });
}

/** The fog over the bowl, the water on its floor and the ivy up the park's lamp posts, as the game holds them. */
const fog = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const w = g.storyWorld;
    // on the island (generation 6) the basin's water is the Cistern's own pond, which main's watershed fills
    const island = g.sim.areas.map.gen === 6;
    return { thick: w.fog.thickness, glow: w.glow.page ?? null, water: w.water.level, sheet: w.water.shown, island, pond: island ? g.sim.water.levelOf('66,40') : null, ivy: w.ivy.level };
  });

/** Ring 1's four Keepers settled, six landmarks awake (step 4 needs them), the next step's delivery in the backpack. */
async function readyForStep(t, step) {
  await t.run((step) => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    sv.tier = step - 1;
    if (step > 3 && !sv.abilities.includes('climb')) sv.abilities.push('climb');
    if (step > 3) {
      g.story.memory.markPlayed('garden-climbs');
      g.story.memory.dequeue('garden-climbs');
    }
    for (const r of ['mastRow', 'oldMarket', 'saltwind', 'elderGrove', 'cistern', 'clockPlaza']) {
      s.areas.reveal(r);
      if (s.state.areas[r]) s.state.areas[r].sealed = false; // past its gate
      s.areas.clear(r, true);
    }
    for (const id of ['pylon', 'tally', 'tide', 'moss']) sv.keepers[id] = { step: 'settled' };
    for (const id of ['meet-moss', 'meet-tally', 'meet-pylon', 'meet-tide']) g.story.memory.markPlayed(id);
    for (const [m, n] of Object.entries(s.fountain.next().delivery)) s.inventory.add(m, n);
    g.bot.teleport('g', 9.5, 9.5);
    g.bot.faceToward(8, 8);
  }, step);
}

/** Hands the next fountain step in, the way Interact at the fountain does. */
async function handIn(t, step) {
  await t.run(() => window.solarbloom.sim.fountain.giveAll());
  await t.settle(300);
  if ((await t.run(() => window.solarbloom.sim.fountain.tier)) < step) await t.page.keyboard.press('KeyE');
  await t.page.waitForFunction((n) => window.solarbloom.sim.fountain.tier >= n, step, { timeout: 15_000 }).catch(() => {});
  return t.run(() => window.solarbloom.sim.fountain.tier);
}

export default {
  topic: 'story-ring2',
  about: "The fog's story at Cistern Basin, the garden climbing and light on the roofs play at their real moments, and the journal plays them again.",
  areas: ['story'],
  settings: { hints: false },
  checks: {
    "the fog's story, part one: Bloombot reaches the rim, the camera pulls back over the foggy bowl, and the page post nearby glows": async (t) => {
      await clean(t);
      await ringTwo(t);
      // on the north rim, a few steps short of the bowl, then walk up to its edge
      const st = await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 50.5, 32.5);
        const ok = g.bot.walker.walkable('g', 50, 34);
        g.bot.goTo('g', 50, 34, 1, () => {}, true);
        return { ok, played: g.story.memory.hasPlayed('fog-dry-basin'), sluice: g.sim.keepers.step('sluice') };
      });
      t.expect(st.ok && !st.played && st.sluice === 'asleep', `the rim is walkable, the scene not played, Sluice asleep (${JSON.stringify(st)})`);
      const f0 = await fog(t);
      t.expect(f0.thick === 1 && !f0.glow && f0.water === 0, `fog lies over the dry bowl, no water on its floor, and no post glows yet (${JSON.stringify(f0)})`);
      const v = await playing(t, 'fog-dry-basin', 60_000);
      const at = await t.run(() => ({ x: window.solarbloom.bot.pose.x, z: window.solarbloom.bot.pose.z }));
      t.expect(at.z > 33 && at.z < 36.5, `it plays as Bloombot reaches the rim (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
      t.expect(v.kind === 'act', `no words: Bloombot acts (${v.kind})`);
      await t.settle(2600);
      const cam = await t.run(() => ({ pitch: window.solarbloom.camera.pitchGoal, zoom: window.solarbloom.camera.zoomTarget, min: window.solarbloom.camera.minZoom }));
      t.expect(cam.pitch > 30 && cam.zoom <= cam.min + 0.01, `the camera pulls back to show the whole bowl (${JSON.stringify(cam)})`);
      await t.shot('story-ring2-1-the-foggy-bowl');
      // steps back, worried; then sees Sluice and walks toward them
      await t.page.waitForFunction(() => window.solarbloom.story.runner.scene?.steps[window.solarbloom.story.runner.now?.next - 1]?.id === 'back', null, { timeout: 15_000 }).catch(() => {});
      await t.settle(600);
      await t.shot('story-ring2-2-steps-back');
      await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 30_000 }).catch(() => {});
      const end = await t.run(() => {
        const g = window.solarbloom;
        const k = g.sim.keepers.pose('sluice');
        return { played: g.story.memory.hasPlayed('fog-dry-basin'), x: g.bot.pose.x, z: g.bot.pose.z, toSluice: Math.hypot(g.bot.pose.x - k.x, g.bot.pose.z - k.z) };
      });
      t.log(`after: ${JSON.stringify(end)}`);
      t.expect(end.played, 'played once');
      t.expect(end.toSluice < Math.hypot(50.5 - 38.5, 34.5 - 37.5) - 0.5, `Bloombot walked toward Sluice (${end.toSluice.toFixed(1)} tiles off)`);
      const f1 = await fog(t);
      t.expect(f1.glow === 'p-cistern-1' && f1.thick === 1, `the post nearby glows, and the fog is still there (${JSON.stringify(f1)})`);
      // look at the glowing post
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 63.5, 36.5);
        g.bot.faceToward(64.5, 36.5);
      });
      await t.settle(1500);
      await t.shot('story-ring2-3-the-post-glows');
      // reading it there: his words, V17, in the journal; the glow goes
      await t.page.keyboard.press('KeyE');
      await t.page.waitForFunction(() => /The dry basin/.test(document.querySelector('#bpDetail')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
      const page = await t.run(() => document.querySelector('#bpDetail')?.textContent ?? '');
      t.expect(page.includes("This basin held the last of the city's water. The week it ran dry, fog came up off the empty basin and sat there, and hasn't lifted since. The ground's worn out, I think. Can you blame it?"), `the page reads V17 word for word (${page.slice(0, 100)})`);
      await t.shot('story-ring2-4-the-dry-basin-page');
      await clean(t);
      await t.settle(500);
      t.expect((await fog(t)).glow === null, 'once read, the post stops glowing');
    },

    "the fog's story, part two: straight after the Old Cistern wakes, the fog thins and slips away over the rim, and Sluice talks": async (t) => {
      await clean(t);
      await ringTwo(t);
      // Sluice met and asking for the Old Cistern's delivery; it in the backpack; Bloombot at the cistern on its island
      const st = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        g.story.memory.markPlayed('fog-dry-basin');
        g.story.memory.markPlayed('meet-sluice');
        s.state.salvage.keepers.sluice = { step: 'landmark', given: {} };
        // what the landmark waits on first: enough of Cistern Basin green, and its spring pump running (#787)
        const need = s.areas.need('cistern');
        for (let z = 30; z < 64 && s.areas.counts('cistern').restored < need; z++)
          for (let x = 30; x < 80 && s.areas.counts('cistern').restored < need; x++) {
            const tl = s.grid.get('g', x, z);
            if (!tl || tl.occupantId || tl.blocked || tl.feature === 'water' || s.areas.map.areaOfCell(x, z) !== 'cistern') continue;
            tl.ground = 'restored';
            tl.pollution = 0;
            s.grid.touch(tl);
          }
        const sv = s.state.salvage;
        sv.works = [...(sv.works ?? []), 'cistern'];
        for (const [m, n] of Object.entries(s.keepers.wants('sluice') ?? {})) s.inventory.add(m, n);
        g.bot.teleport('g', 56.5, 46.5);
        g.bot.faceToward(56.5, 48.5);
        return { wants: s.keepers.wants('sluice'), fog: s.areas.fog('cistern'), problem: s.landmarks.problem('cistern') ?? null };
      });
      t.log(`setup: ${JSON.stringify(st)}`);
      t.expect((await fog(t)).thick === 1, 'fog over the bowl before the cistern wakes');
      // wake it, the way Interact at the landmark does
      const woke = await t.run(() => window.solarbloom.sim.landmarks.interact('cistern'));
      t.expect(woke === 'woke', `the Old Cistern wakes (${woke})`);
      // Sluice hurries over (#981) or, before that lands, the scene waits until Bloombot is back with them
      let w;
      for (let i = 0; i < 20; i++) {
        w = await t.run(() => window.solarbloom.story.runner.waitingOn?.blocker ?? (window.solarbloom.story.playing ? 'playing' : null));
        if (w === 'playing') break;
        await t.settle(500);
      }
      t.log(`the scene waited on: ${w}`);
      if (w === 'far') {
        await t.run(() => {
          const g = window.solarbloom;
          g.bot.teleport('g', 40.5, 37.5);
          g.bot.faceToward(38.5, 37.5);
        });
      }
      // Sluice's own scene for the Old Cistern (#981, the script's 27) plays first; this one follows it straight on
      const own = await playing(t, 'landmark-sluice', 30_000);
      t.expect(own.text === "Listen. The basin's filling. You can hear the water coming up under the stones.", `Sluice's own scene first (${own.text})`);
      // pressed on to its end (not readThrough: that would read on into the next scene too)
      for (let i = 0; i < 20 && (await t.run(() => window.solarbloom.story.runner.scene?.id)) === 'landmark-sluice'; i++) {
        await t.page.keyboard.press('Enter');
        await t.settle(300);
      }
      const v = await playing(t, 'fog-basin-fills', 30_000);
      t.expect(v.kind === 'act', `it opens on the basin (${v.kind})`);
      await t.settle(2500);
      const mid = await fog(t);
      const cam = await t.run(() => ({ pitch: window.solarbloom.camera.pitchGoal, zoom: window.solarbloom.camera.zoomTarget, min: window.solarbloom.camera.minZoom }));
      t.log(`the fog as it clears: ${JSON.stringify(mid)}; camera ${JSON.stringify(cam)}`);
      t.expect(mid.thick < 1, `the fog thins as the beat plays (${mid.thick.toFixed(2)})`);
      if (mid.island) {
        // no sheet of ours: the springs fill the Cistern's own pond (main's watershed), and nothing doubles it
        t.expect(!mid.sheet && mid.water === 0, `on the island the story adds no water of its own (${JSON.stringify(mid)})`);
        const flow = await t.run(() => ({ flow: !!window.solarbloom.sim.water.flow, front: window.solarbloom.sim.water.flow?.eastFront ?? -1 }));
        t.log(`main's watershed as the beat plays: ${JSON.stringify(flow)}`);
        t.expect(flow.flow, `and the Cistern's springs run into its pond (${JSON.stringify(flow)})`);
      } else t.expect(mid.water > 0, `and water rises over the bowl's floor (${mid.water.toFixed(2)})`);
      t.expect(cam.pitch > 30 && cam.zoom <= cam.min + 0.01, `the whole basin from above (${JSON.stringify(cam)})`);
      await t.shot('story-ring2-5-the-fog-thins');
      const said = await readThrough(t, { shots: { 1: 'story-ring2-6-sluice-watched-it-come' } });
      t.log(`said: ${said.join(' | ')}`);
      t.expect(said[0] === 'sluice: The fog came up out of this bowl the week the basin went dry. I was here. I watched it come.', `Sluice's first line, word for word (${said[0]})`);
      t.expect(said[1] === "sluice: Where's it going now? Out to sea, do you think? ...Fog doesn't like green ground. I've noticed that.", `and the second (${said[1]})`);
      const after = await fog(t);
      t.expect(after.thick === 0, `the fog is gone from the basin once it's over (${after.thick})`);
      if (after.island) t.expect(after.water === 0 && after.pond > 0, `the Cistern's pond has water in it, and no sheet of ours (${JSON.stringify(after)})`);
      else t.expect(after.water === 1, `and shallow water stands over its floor, full (${after.water})`);
      // ankle deep: Bloombot walks out across the floor through it
      const wade = await t.run(() => {
        const g = window.solarbloom;
        return { floor: g.bot.walker.walkable('g', 44, 50), tile: g.sim.grid.get('g', 44, 50).level };
      });
      if (!after.island) t.expect(wade.floor && wade.tile === 0, `the floor under the water is still walkable ground (${JSON.stringify(wade)})`);
      else t.expect(wade.floor, `the basin's floor stays walkable ground (${JSON.stringify(wade)})`);
      await t.run((island) => {
        const g = window.solarbloom;
        // the island: by the Cistern's pond, filling; the older map: out on the flooded floor
        const [bx, bz, cx, cz] = island ? [60.5, 50.5, 65, 46] : [44.5, 50.5, 46, 49];
        g.bot.teleport('g', bx, bz);
        g.camera.target.set(cx, g.bot.world()[1], cz);
        g.camera.pitchGoal = 38;
      }, after.island);
      await t.settle(1500);
      await t.shot('story-ring2-12-wading-in-the-basin');
      await t.settle(800);
      await t.shot('story-ring2-7-the-basin-clear');
    },

    'the garden climbs: step 3 handed in, ivy climbs the four old lamp posts round the plaza, Bloombot climbs one halfway, and the hint after': async (t) => {
      await clean(t);
      await ringTwo(t);
      await readyForStep(t, 3);
      const posts = await t.run(() => [[4, 12], [5, 4], [11, 5], [13, 11]].map(([x, z]) => {
        const tl = window.solarbloom.sim.grid.get('g', x, z);
        return `${x},${z}:${tl.prop}:${tl.blocked}`;
      }));
      t.expect(posts.every((p) => p.endsWith(':lamp:true')), `four old lamp posts stand round the plaza (${posts.join(' ')})`);
      t.expect((await fog(t)).ivy === 0, 'and no ivy on them yet');
      await t.settle(800);
      // Bloombot's height and where it is through the climb, from the page (the headless page runs at a frame a second)
      await t.run(() => {
        const g = window.solarbloom;
        const w = (window.__climb = { y0: null, top: -Infinity, at: null });
        const tick = () => {
          const sc = g.story.runner.scene;
          if (sc?.id === 'garden-climbs' && sc.steps[g.story.runner.now?.next - 1]?.id === 'climb') {
            const y = g.bot.world()[1];
            if (w.y0 === null) w.y0 = y;
            if (y > w.top) Object.assign(w, { top: y, at: [g.bot.pose.x, g.bot.pose.z] });
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      // the climb (arc 0.6 m), caught halfway up and at the top, against the post, for a shot each
      await catchInAir(t, 'garden-climbs', [0.3, 0.57], 'climb');
      t.expect((await handIn(t, 3)) >= 3, 'step 3 should be reached (the garden climbs)');
      const queued = await t.run(() => window.solarbloom.story.memory.pending().find((p) => p.id === 'garden-climbs') ?? null);
      t.expect(queued?.vars.guide === 'moss', `the guide is Moss, the first Keeper Bloombot woke (${JSON.stringify(queued)})`);
      await playing(t, 'garden-climbs', 60_000);
      await t.page.waitForFunction(() => window.solarbloom.storyWorld.ivy.level > 0.3, null, { timeout: 20_000 }).catch(() => {});
      t.expect((await fog(t)).ivy > 0, 'ivy climbs the lamp posts as the scene opens');
      // the close shot of the post (the camera glides in over a few frames at the headless page's rate)
      await t.page.waitForFunction(() => {
        const c = window.solarbloom.camera;
        return Math.abs(c.zoom - c.zoomGoal) < 0.03 && Math.hypot(c.target.x - 11.5, c.target.z - 5.5) < 1.5;
      }, null, { timeout: 15_000 }).catch(() => {});
      const near = await t.run(() => ({ zoom: window.solarbloom.camera.zoom, min: window.solarbloom.camera.minZoom, x: window.solarbloom.camera.target.x, z: window.solarbloom.camera.target.z }));
      t.expect(near.zoom > near.min * 3 && Math.hypot(near.x - 11.5, near.z - 5.5) < 1.5, `the camera comes in close on the post (${JSON.stringify(near)})`);
      await t.shot('story-ring2-13-ivy-climbs-the-lamp-posts');
      // the climb: up beside the lamp post north-east of the fountain, about halfway (the post is 1.14 m to its lamp)
      const halfway = await shotInAir(t, 'story-ring2-14a-bloombot-starts-up-the-post');
      const air = await shotInAir(t, 'story-ring2-14-bloombot-climbs-a-lamp-post');
      const side = await t.run(() => window.solarbloom.camera.heading);
      t.log(`caught on the post: ${JSON.stringify(halfway)} then ${JSON.stringify(air)}, the camera's heading ${side}`);
      t.expect(air.pitch <= 8 && air.lens > 0 && air.lens < 50, `the climb has its own close camera at Bloombot's height (pitch ${air.pitch}, lens ${air.lens})`);
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 20_000 }).catch(() => {});
      const climb = await t.run(() => ({ lift: window.__climb.top - window.__climb.y0, at: window.__climb.at }));
      t.log(`the climb: ${JSON.stringify(climb)}`);
      t.expect(climb.lift > 0.4 && climb.lift < 0.9, `Bloombot climbs about halfway up (${climb.lift.toFixed(2)} m)`);
      t.expect(climb.at && Math.abs(climb.at[0] - 11.5) + Math.abs(climb.at[1] - 5.5) <= 1.2, `beside the lamp post at 11, 5 (${JSON.stringify(climb.at)})`);
      t.expect((await fog(t)).ivy === 1, 'the ivy is right up the posts by then');
      const said = await readThrough(t, { shots: { 1: 'story-ring2-15-moss-up-the-post-like-ivy', 2: 'story-ring2-16-moss-the-roofs' } });
      t.log(`said: ${said.join(' | ')}`);
      t.expect(said.length === 2 && said[0] === "moss: Look at you, up the post like ivy. I used to climb trees. ...No, I didn't.", `Moss on seeing it, word for word (${said[0]})`);
      t.expect(/^moss: You'll get onto the roofs now\. The Terraces, they're called, north of Mast Row\./.test(said[1] ?? ''), `then Moss on the roofs, and only Moss (${said[1]})`);
      const ts = await seeToast(t, /Bloombot can climb now.*north of Mast Row/);
      t.expect(ts.some((x) => /Bloombot can climb now/.test(x) && /north of Mast Row/.test(x)), `the hint once, after the scene (${ts.join(' / ')})`);
      await t.shot('story-ring2-17-climb-hint');
      t.expect((await fog(t)).ivy === 1, 'and the ivy stays');
    },

    'light on the roofs: step 4 handed in, the first Keeper Bloombot woke walks up, Bloombot hops off and glides, and the hint after': async (t) => {
      await clean(t);
      await ringTwo(t);
      await readyForStep(t, 4);
      await t.settle(800);
      // Bloombot's height through the scene, watched from its start (the headless page runs at about a frame a second,
      // so sampling after the scene is seen to play can miss most of a short glide)
      await t.run(() => {
        const g = window.solarbloom;
        const w = (window.__glide = { y0: null, top: -Infinity, x0: 0, z0: 0, moved: 0 });
        const tick = () => {
          if (g.story.runner.scene?.id === 'light-on-roofs') {
            const y = g.bot.world()[1];
            if (w.y0 === null) Object.assign(w, { y0: y, x0: g.bot.pose.x, z0: g.bot.pose.z });
            w.top = Math.max(w.top, y);
            w.moved = Math.max(w.moved, Math.hypot(g.bot.pose.x - w.x0, g.bot.pose.z - w.z0));
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      // the glide (arc 0.7 m), caught on the way up and at the top, for a shot each
      await catchInAir(t, 'light-on-roofs', [0.3, 0.66], 'glide');
      t.expect((await handIn(t, 4)) >= 4, 'step 4 should be reached (light on the roofs)');
      const queued = await t.run(() => window.solarbloom.story.memory.pending().find((p) => p.id === 'light-on-roofs') ?? null);
      t.expect(queued?.vars.guide === 'moss', `the guide is Moss, the first Keeper Bloombot woke (${JSON.stringify(queued)})`);
      const v = await playing(t, 'light-on-roofs', 60_000);
      const k = await t.run(() => window.solarbloom.sim.keepers.pose('moss'));
      t.log(`Moss at the fountain: ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`);
      t.expect(Math.hypot(k.x - 8, k.z - 8) < 4, `Moss stands by the fountain (${k.x.toFixed(1)}, ${k.z.toFixed(1)})`);
      // the glide: Bloombot drifts a little way, arms out, and lands
      const up = await shotInAir(t, 'story-ring2-8a-bloombot-hops-off');
      const top = await shotInAir(t, 'story-ring2-8-bloombot-glides');
      t.log(`the glide's shots: ${JSON.stringify(up)} then ${JSON.stringify(top)}`);
      t.expect(top.pitch <= 6 && top.lens > 0 && top.lens < 50, `the glide has its own close, low camera (pitch ${top.pitch}, lens ${top.lens})`);
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind !== 'act', null, { timeout: 15_000 }).catch(() => {});
      const glide = await t.run(() => ({ y0: window.__glide.y0, top: window.__glide.top, moved: window.__glide.moved }));
      t.log(`the glide: ${JSON.stringify(glide)}`);
      t.expect(v.kind === 'act' && glide.top - glide.y0 > 0.2, `Bloombot lifts into a glide (${JSON.stringify(glide)})`);
      const said = await readThrough(t, { shots: { 1: 'story-ring2-9-moss-like-a-seed' } });
      t.log(`said: ${said.join(' | ')}`);
      t.expect(said.length === 1 && /^moss: You came down like a seed!/.test(said[0]), `Moss's line, and only Moss's (${said.join(' | ')})`);
      const ts = await seeToast(t, /Bloombot can glide now.*Observatory Hill/);
      t.expect(ts.some((x) => /Bloombot can glide now/.test(x) && /Observatory Hill/.test(x)), `the hint once, after the scene (${ts.join(' / ')})`);
      await t.shot('story-ring2-10-glide-hint');
    },

    'the journal plays each of them again, in story order, and nothing about them changes': async (t) => {
      const ids = ['fog-dry-basin', 'fog-basin-fills', 'garden-climbs', 'light-on-roofs'];
      await clean(t);
      const listed = await t.run(() => {
        window.solarbloom.hud.backpack.open('journal');
        return [...document.querySelectorAll('[data-moment]')].map((e) => e.dataset.moment);
      });
      const order = ids.map((id) => listed.indexOf(id));
      t.expect(order.every((i) => i >= 0) && order.every((i, n) => n === 0 || i > order[n - 1]), `the journal lists them in story order (${listed.join(', ')})`);
      const before = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
      for (const id of ids) {
        const shot = { 'fog-basin-fills': 'story-ring2-11-watch-again-basin', 'garden-climbs': 'story-ring2-18-watch-again-ivy' }[id];
        const v = await watchAgain(t, id, shot);
        t.expect(v.scene === id, `${id} plays again`);
      }
      const after = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
      t.expect(before === after, 'watching again changes nothing the story remembers');
      const w = await fog(t);
      // (on the island the basin's water is the Cistern's own pond: the replay adds and takes away none of it)
      const full = w.island ? w.water === 0 && w.pond > 0 : w.water === 1;
      t.expect(w.thick === 0 && full, `and the basin is clear and full again after its replay (${JSON.stringify(w)})`);
      t.expect(w.ivy === 1, `and the ivy back up the lamp posts after its replay (${w.ivy})`);
    },
  },
};
