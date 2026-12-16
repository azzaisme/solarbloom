// #982, part 3: the last of the main story's scenes, each set off at its real moment. The broken bridge, as Bloombot
// first reaches the gap in it (a hedgehog sniffs at the edge; once the bridge is mended, one trots across behind
// Bloombot); the Great Bloom, when fountain step 5 is handed in (the ten Keepers in a ring, the bloom's light, the
// birds' heart and the causeway rising on the scene's own beats, his last page, and the maker's workshop across the
// bay). Then each is watched again from the journal.
//
// Scenes are judged headless: the hidden browser pane runs at about 1 fps.

import { clean, playing, readThrough, watchAgain } from '../lib/storyMain.mjs';

const KEEPERS = ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas'];

/** Every region open and awake, every Keeper settled and met, the fountain at step 4: the Great Bloom is next. */
async function lateGame(t) {
  await t.run((keepers) => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    sv.tier = 4;
    for (const a of ['prune', 'hover', 'climb', 'glide']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    s.areas.clear('park', true);
    for (const k of keepers) {
      const r = s.keepers.def(k).region;
      s.gates.openRegion(r);
      s.areas.clear(r, true);
      sv.keepers[k] = { step: 'settled' };
    }
    for (const id of ['first-page', 'tide-asleep', 'the-drawing', 'water-returns', 'pump-turns', 'fog-dry-basin', 'fog-basin-fills', 'garden-climbs', 'light-on-roofs', 'broken-bridge'])
      g.story.memory.markPlayed(id);
    for (const p of g.story.memory.pending()) g.story.memory.dequeue(p.id);
    g.updateCityBounds();
  }, KEEPERS);
}

const camera = (t) => t.run(() => ({ x: window.solarbloom.camera.target.x, z: window.solarbloom.camera.target.z, zoom: window.solarbloom.camera.zoomTarget }));

/** Waits until the scene playing is at step `id`. */
const atStep = (t, id, timeout = 30_000) =>
  t.page.waitForFunction((id) => {
    const r = window.solarbloom.story.runner;
    return r.scene?.steps[(r.now?.next ?? 1) - 1]?.id === id;
  }, id, { timeout }).catch(() => {});

export default {
  topic: 'story-bloom',
  about: 'The broken bridge and the Great Bloom play at their real moments, and the journal plays them again.',
  areas: ['story'],
  settings: { hints: false },
  checks: {
    'the broken bridge: Bloombot reaches the gap, a hedgehog sniffs at its edge, and once it is mended one trots across': async (t) => {
      await clean(t);
      // Elder Grove open (the near side of the gap), the bridge on to the Glasshouse still broken
      const st = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.gates.openRegion('elderGrove');
        s.areas.clear('elderGrove', true);
        g.bot.teleport('g', -27.5, 0.5);
        const ok = g.bot.walker.walkable('g', -31, 0);
        g.bot.goTo('g', -31, 0, 1, () => {}, true);
        return { ok, played: g.story.memory.hasPlayed('broken-bridge'), open: s.gates.isOpen('g-glasshouse') };
      });
      t.expect(st.ok && !st.played && !st.open, `the near side is walkable, the scene not played, the bridge broken (${JSON.stringify(st)})`);
      t.log(`setup: ${JSON.stringify(st)}`);
      const v = await playing(t, 'broken-bridge', 60_000);
      t.expect(v.kind === 'act', `no words: Bloombot and the hedgehog (${v.kind})`);
      await t.settle(1500);
      const hog = await t.run(() => window.solarbloom.sceneVisits.map((x) => `${x.id}:${x.perch}`));
      t.expect(hog.some((x) => x.startsWith('hedgehog:')), `a hedgehog comes to the edge (${hog.join(', ')})`);
      await t.shot('story-bloom-1-hedgehog-at-the-gap');
      await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 30_000 }).catch(() => {});
      t.expect(await t.run(() => window.solarbloom.story.memory.hasPlayed('broken-bridge')), 'played once');
      // the prompt at the gap says why it's broken (the script's line)
      const why = await t.run(() => window.solarbloom.sim.gates.problem(window.solarbloom.sim.gates.gateAt(-35, 0)) ?? '');
      t.expect(why.startsWith('The maker started this bridge for the hedgehogs and never finished it.'), `the prompt at the gap (${why})`);
      // mend it: a hedgehog trots across behind Bloombot
      const mended = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        for (const [m, n] of Object.entries({ timber: 30, copper: 20, gears: 10 })) s.inventory.add(m, n);
        g.sceneVisits.length = 0;
        return s.gates.open('g-glasshouse');
      });
      t.expect(mended, 'the bridge is mended');
      await t.settle(1200);
      const across = await t.run(() => window.solarbloom.sceneVisits.map((x) => `${x.id}:${x.perch}`));
      t.expect(across.includes('hedgehog:passBy'), `a hedgehog trots across behind Bloombot (${across.join(', ')})`);
      await t.shot('story-bloom-2-hedgehog-crosses');
    },

    'the Great Bloom: step 5 handed in, the ring of Keepers, the light, the heart and the causeway on their beats, his last page, the workshop': async (t) => {
      await clean(t);
      await lateGame(t);
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 8.5, 12.5);
        g.bot.faceToward(8.5, 8.5);
        const s = g.sim;
        s.state.salvage.tier = 5;
        s.bus.emit('fountain.tier', { tier: 5 });
      });
      const held = await t.run(() => ({ held: window.solarbloom.chunks.causewayHeld, birds: window.solarbloom.birdHeart.active, open: window.solarbloom.sim.mainland.opened }));
      t.expect(held.open && held.held && !held.birds, `the causeway is up, but drawn under the sea and no birds yet, until the scene shows them (${JSON.stringify(held)})`);
      const v = await playing(t, 'great-bloom', 90_000);
      t.expect(v.kind === 'act', `it opens on Bloombot at the fountain (${v.kind})`);
      const ring = await t.run((keepers) => {
        const s = window.solarbloom.sim;
        return keepers.map((k) => Math.hypot(s.keepers.pose(k).x - 8, s.keepers.pose(k).z - 8));
      }, KEEPERS);
      t.log(`the ring: ${ring.map((d) => d.toFixed(1)).join(' ')}`);
      t.expect(ring.every((d) => d < 8), 'all ten Keepers stand round the fountain');
      // the ring from above: the camera pulls right back over the fountain
      await t.page.waitForFunction(() => {
        const c = window.solarbloom.camera;
        return Math.abs(c.zoom - c.zoomGoal) < 0.03 && Math.hypot(c.target.x - 8, c.target.z - 8) < 2.5;
      }, null, { timeout: 15_000 }).catch(() => {});
      const wide = await t.run(() => ({ zoom: window.solarbloom.camera.zoom, min: window.solarbloom.camera.minZoom, heading: window.solarbloom.camera.heading, x: window.solarbloom.camera.target.x, z: window.solarbloom.camera.target.z }));
      t.expect(Math.abs(wide.zoom - wide.min * 8) < 0.1 && Math.hypot(wide.x - 8, wide.z - 8) < 2.5, `the ring shot looks at the fountain from the south (${JSON.stringify(wide)})`);
      // no lamp post between the camera and the fountain: each post is well off the line the camera looks along
      const clear = await t.run((h) => {
        const a = (h * Math.PI) / 180;
        const dir = [Math.sin(a), Math.cos(a)];
        return window.solarbloom.sim.parkLamps.standing().map((p) => {
          const dx = p.x + 0.5 - 7.5;
          const dz = p.z + 0.5 - 7.5;
          const along = dx * dir[0] + dz * dir[1];
          return along <= 0 || Math.abs(dx * dir[1] - dz * dir[0]) > 2;
        });
      }, wide.heading);
      t.expect(clear.every(Boolean), `no lamp post stands in front of the ring (${JSON.stringify(clear)})`);
      await t.shot('story-bloom-3-the-ring');
      await atStep(t, 'light');
      await t.settle(1500);
      await t.shot('story-bloom-4-the-light');
      await atStep(t, 'birds');
      await t.settle(2500);
      t.expect(await t.run(() => window.solarbloom.birdHeart.active), 'the birds fly in on their beat');
      await t.shot('story-bloom-5-the-heart');
      t.expect(await t.run(() => window.solarbloom.chunks.causewayHeld), 'the causeway still waits for its beat');
      // (the headless page runs at about a frame a second, and draws a few chunks a frame nearest the camera first: the
      // risen road far out in the bay would still be drawn under the sea in the shot, so it may draw more a frame)
      await t.run(() => (window.solarbloom.chunks.budgetMs = 200));
      await atStep(t, 'causeway');
      await t.page.waitForFunction(() => window.solarbloom.camera.target.x > 100, null, { timeout: 12_000 }).catch(() => {});
      // the risen road is drawn anew over a few frames: wait until the chunks along the causeway (row 0 of chunks, out
      // past x 96) have been rebuilt
      await t.page
        .waitForFunction(() => [...window.solarbloom.chunks.views.values()].filter((v) => v.cz === 0 && v.cx >= 6 && v.cx <= 9).every((v) => !v.dirty), null, { timeout: 30_000 })
        .catch(() => {});
      await t.settle(1500);
      const left = await t.run(() => [...window.solarbloom.chunks.views.values()].filter((v) => v.cz === 0 && v.cx >= 6 && v.cx <= 9 && v.dirty).map((v) => v.key));
      t.expect(left.length === 0, `the causeway's chunks are drawn anew before the shot (${left.join(' ')})`);
      const road = await t.run(() => {
        const g = window.solarbloom;
        const tl = g.sim.grid.get('g', 124, 7);
        const vs = [...g.chunks.views.values()].filter((v) => v.cz === 0 && v.cx >= 6 && v.cx <= 9).map((v) => `${v.key}:${v.far ? 'far' : 'near'}:${v.band ?? ''}`);
        return { blocked: tl.blocked, unblocked: !!tl.unblocked, prop: tl.prop, views: vs };
      });
      t.log(`the causeway's middle: ${JSON.stringify(road)}`);
      t.expect(!road.blocked, `the causeway's middle is raised, not blocked (${JSON.stringify(road)})`);
      t.expect(!(await t.run(() => window.solarbloom.chunks.causewayHeld)), 'the causeway rises on its beat');
      const cw = await camera(t);
      t.expect(cw.x > 100, `the camera looks out at the causeway (${JSON.stringify(cw)})`);
      await t.shot('story-bloom-6-the-causeway');
      const said = await readThrough(t, {
        shots: { 1: 'story-bloom-7-fern-the-lid', 2: 'story-bloom-8-his-last-page', 4: 'story-bloom-9-tide-the-road' },
        max: 80,
      });
      t.log(`said: ${said.map((x) => x.slice(0, 50)).join(' | ')}`);
      t.expect(said.map((x) => x.split(':')[0]).join(',') === 'fern,maker,pylon,tide,atlas,moss', `in the script's order (${said.map((x) => x.split(':')[0]).join(',')})`);
      t.expect(said[1]?.startsWith("maker: If this has found you, the island's blooming.") && said[1].endsWith('Take your friends.'), 'his last page, word for word');
      t.expect(said[4] === "atlas: I'll walk across that road with you. Slowly.", `Atlas's line (${said[4]})`);
      t.expect(await t.run(() => window.solarbloom.sim.journal.found('p-bloom')), 'his last page is in the journal');
    },

    "the Great Bloom's last look: across the bay to the slipway and the workshop's dark window": async (t) => {
      await clean(t);
      // watched again: the window beat
      const ok = await t.run(() => window.solarbloom.story.runner.replay('great-bloom', {}, { anywhere: true }));
      t.expect(ok, 'it plays again');
      await playing(t, 'great-bloom', 30_000);
      let reached = null;
      for (let i = 0; i < 300; i++) {
        const st = await t.run(() => {
          const r = window.solarbloom.story.runner;
          return { id: r.scene?.steps[(r.now?.next ?? 1) - 1]?.id ?? null, kind: r.view.kind };
        });
        if (!st.id || st.id === 'window') {
          reached = st.id;
          break;
        }
        if (st.kind === 'line') await t.page.keyboard.press('Enter');
        await t.settle(400);
      }
      t.expect(reached === 'window', `the replay reaches the window beat (${reached})`);
      await t.page.waitForFunction(() => Math.hypot(window.solarbloom.camera.target.x - 141, window.solarbloom.camera.target.z - 4) < 4, null, { timeout: 12_000 }).catch(() => {});
      await t.settle(1500);
      const cam = await camera(t);
      t.log(`camera: ${JSON.stringify(cam)}`);
      t.expect(Math.hypot(cam.x - 141, cam.z - 4) < 4 && cam.zoom > 1, `close on the workshop window across the bay (${JSON.stringify(cam)})`);
      t.expect(await t.run(() => window.solarbloom.storyWorld.workshop.entity.children.length > 5), 'the workshop is built');
      await t.shot('story-bloom-10-the-workshop');
      await t.run(() => window.solarbloom.story.runner.skip());
      await t.settle(800);
      t.expect(!(await t.run(() => window.solarbloom.chunks.causewayHeld)), 'the causeway is up again after the replay');
    },

    'the journal plays each of them again, and nothing about them changes': async (t) => {
      for (const id of ['broken-bridge', 'great-bloom']) {
        const before = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
        await watchAgain(t, id, `story-bloom-replay-${id}`);
        const after = await t.run(() => JSON.stringify(window.solarbloom.sim.storyLog.snapshot()));
        t.expect(before === after, `${id}: the save is the same after watching it again`);
      }
    },
  },
};
