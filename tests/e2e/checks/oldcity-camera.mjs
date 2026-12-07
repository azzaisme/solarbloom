// The exploration camera in the Old City (E21.22, E21.24; from oldcity-camera.e2e.mjs and oldcity-drawcalls.e2e.mjs),
// on the Deck preset: its pitch and zoom limits, how it swings in behind a running Bloombot, that it never ends below
// the ground, that buildings fade out of the way, and that a full turn stays inside the Deck's draw calls.
import { chunksDrawn, frames } from '../lib/world.mjs';

// The Deck preset's draw-call limit. E21.24 set it at the Medium preset's 450 (tests/perf/browser.perf.mjs); the Old
// City has grown since and a full turn now measures about 600 to 800, so the owner raised it to 850 (2 Dec 2026).
const DRAW_LIMIT = 850;

/** Runs `secs` of Bloombot and the follow camera frame by frame, as the game loop would. */
const walk = (t, secs) =>
  t.run((secs) => {
    const g = window.solarbloom;
    for (let s = 0; s < secs; s += 0.05) {
      g.bot.update(0.05);
      g.updateExploreCamera(0.05);
      g.updateBotZoom?.();
      g.camera.update(0.05);
    }
  }, secs);

/** The pitch, zoom step and Bloombot's place as they are now, to put back after a check. */
const keep = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    return { pitch: g.camera.pitchGoal, zoomStep: g.zoomStep, at: [g.bot.pose.x, g.bot.pose.z], following: g.bot.following };
  });
const putBack = (t, was) =>
  t.run((was) => {
    const g = window.solarbloom;
    g.bot.cancelWalk?.();
    g.bot.following = was.following;
    g.bot.teleport('g', was.at[0], was.at[1]);
    g.camera.pitchBy(was.pitch - g.camera.pitchGoal);
    g.zoomStep = was.zoomStep;
    g.updateBotZoom();
    for (let i = 0; i < 60; i++) g.camera.update(0.05);
  }, was);

/** Fog lifted off `ids` (as if revealed); returns what they were, for `fogBack`. */
const reveal = (t, ids) =>
  t.run((ids) => {
    const s = window.solarbloom.sim;
    const was = {};
    for (const id of ids) {
      was[id] = s.state.areas[id] ?? null;
      s.state.areas[id] = { fog: 'thinning', revealedAt: 0 };
    }
    window.solarbloom.chunks.markAll();
    return was;
  }, ids);
const fogBack = (t, was) =>
  t.run((was) => {
    const s = window.solarbloom.sim;
    for (const [id, v] of Object.entries(was)) {
      if (v) s.state.areas[id] = v;
      else delete s.state.areas[id];
    }
    window.solarbloom.chunks.markAll();
  }, was);

/** A full circle of the follow camera at Bloombot's zoom step `zs` beside (x, z): the most draw calls seen. */
async function circleDraws(t, x, z, zs) {
  await t.run(({ x, z, zs }) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z);
    g.zoomStep = zs;
    g.updateBotZoom();
  }, { x, z, zs });
  await t.settle(500); // the follow camera eases to the new zoom
  await chunksDrawn(t);
  let worst = 0;
  for (let k = 0; k < 12; k++) {
    await t.run(() => window.solarbloom.camTurn(30, 0));
    await frames(t, 6);
    worst = Math.max(worst, await t.run(() => window.solarbloom.app.stats.drawCalls.total));
  }
  return worst;
}

/** A full circle of the free camera over (x, z) at `zoom`: the median and worst draw calls. */
async function orbitDraws(t, x, z, zoom) {
  await t.run(({ x, z, zoom }) => {
    const g = window.solarbloom;
    g.bot.following = false;
    g.camera.glide(x, 0, z, zoom);
  }, { x, z, zoom });
  await t.settle(800); // the glide
  await chunksDrawn(t);
  const draws = [];
  for (let k = 0; k < 12; k++) {
    await t.run(() => window.solarbloom.camera.orbit(30));
    await frames(t, 6);
    draws.push(await t.run(() => window.solarbloom.app.stats.drawCalls.total));
  }
  draws.sort((a, b) => a - b);
  return { median: draws[Math.floor(draws.length / 2)], worst: draws[draws.length - 1] };
}

/** The cliffs, ramps and stairs round (x, z) at three zooms: every median inside the limit. */
async function drawCallsOver(t, x, z) {
  const was = await reveal(t, ['mastRow', 'elderGrove', 'oldMarket']);
  const keepBot = await keep(t);
  try {
    for (const zoom of [0.6, 1, 1.6]) {
      const r = await orbitDraws(t, x, z, zoom);
      t.log(`${x},${z} zoom ${zoom}: median ${r.median}, worst ${r.worst}`);
      t.expect(r.median <= DRAW_LIMIT, `${x},${z} zoom ${zoom}: draw calls median ${r.median}, worst ${r.worst} (limit ${DRAW_LIMIT})`);
    }
  } finally {
    await fogBack(t, was);
    await putBack(t, keepBot);
  }
}

export default {
  topic: 'oldcity-camera',
  about: "The Old City's follow camera keeps to its limits, swings in behind Bloombot, stays above ground and inside the draw calls.",
  areas: ['camera', 'oldcity', 'bot'],
  query: 'gfx=deck',
  checks: {
    'the camera starts pitched at 16 degrees': async (t) => {
      const pitch = await t.run(() => window.solarbloom.camera.pitchGoal);
      t.expect(pitch === 16, `the default pitch is ${pitch}°, wanted 16°`);
    },

    'the pitch stays between -15 and 70 degrees': async (t) => {
      const was = await keep(t);
      const r = await t.run(() => {
        const c = window.solarbloom.camera;
        const out = {};
        c.pitchBy(200);
        for (let i = 0; i < 60; i++) c.update(0.05);
        out.max = c.explorePitchNow;
        c.pitchBy(-400);
        for (let i = 0; i < 60; i++) c.update(0.05);
        out.min = c.explorePitchNow;
        return out;
      });
      t.expect(Math.abs(r.max - 70) < 0.5 && Math.abs(r.min + 15) < 0.5, `the pitch went from ${r.min.toFixed(1)}° to ${r.max.toFixed(1)}°, wanted -15° to 70°`);
      await putBack(t, was);
    },

    'the zoom stays on its three steps': async (t) => {
      const was = await keep(t);
      const zooms = await t.run(() => {
        const g = window.solarbloom;
        const zs = [];
        for (let i = 0; i < 4; i++) { g.zoomStepBy(1); g.updateBotZoom(); zs.push(g.camera.zoomTarget); }
        for (let i = 0; i < 4; i++) { g.zoomStepBy(-1); g.updateBotZoom(); zs.push(g.camera.zoomTarget); }
        return zs.map((z) => Math.round(z * 100) / 100);
      });
      t.expect(Math.max(...zooms) <= 4.27 + 0.01 && Math.min(...zooms) >= 2.04, `the zoom went to ${[...new Set(zooms)].join(', ')}`);
      await putBack(t, was);
    },

    'a running Bloombot keeps the view for a moment': async (t) => {
      const was = await keep(t);
      const r = await swing(t);
      t.expect(Math.abs(r.soon) < 0.5, `the view swung ${r.soon.toFixed(1)}° straight away`);
      await putBack(t, was);
    },

    'the view swings in behind a running Bloombot after a moment': async (t) => {
      const was = await keep(t);
      const r = await swing(t);
      t.expect(Math.abs(r.later) > 5, `the view swung only ${r.later.toFixed(1)}° after a moment`);
      await putBack(t, was);
    },

    "the camera stays above the ground beside Mast Row's embankment": async (t) => {
      const was = await keep(t);
      const fog = await reveal(t, ['mastRow']);
      // tilted low, looking across the embankment, all the way round
      const lowest = await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 23.5, -26.5);
        g.camera.pitchBy(-100);
        let worst = Infinity;
        for (let a = 0; a < 360; a += 15) {
          g.camera.turnTo(a, true);
          for (let i = 0; i < 40; i++) g.camera.update(0.05);
          const p = g.camera.entity.getPosition();
          worst = Math.min(worst, p.y - g.groundY(p.x, p.z));
        }
        return worst;
      });
      t.expect(lowest >= 0.3, `the camera came within ${lowest.toFixed(2)} of the ground (wanted at least 0.3)`);
      await fogBack(t, fog);
      await putBack(t, was);
    },

    'a full turn in the park stays inside the draw calls at every zoom step': async (t) => {
      const was = await keep(t);
      try {
        for (const zs of [0, 1, 2]) {
          const worst = await circleDraws(t, 8.5, 10.5, zs);
          t.expect(worst <= DRAW_LIMIT, `the park, zoom step ${zs}: a full turn drew up to ${worst} draw calls (limit ${DRAW_LIMIT})`);
        }
      } finally {
        await putBack(t, was);
      }
    },

    'a full turn in Mast Row stays inside the draw calls at every zoom step': async (t) => {
      const was = await keep(t);
      try {
        for (const zs of [0, 1, 2]) {
          const worst = await circleDraws(t, 8.5, -12.5, zs);
          t.expect(worst <= DRAW_LIMIT, `Mast Row, zoom step ${zs}: a full turn drew up to ${worst} draw calls (limit ${DRAW_LIMIT})`);
        }
      } finally {
        await putBack(t, was);
      }
    },

    "walking down Mast Row's main street, no building hides Bloombot": async (t) => {
      const was = await keep(t);
      let worst = 0;
      try {
        for (let zc = -4; zc >= -30; zc -= 4) {
          await t.run((zc) => {
            const g = window.solarbloom;
            g.bot.teleport('g', 8.5, zc + 0.5);
            g.bot.pose.facing = Math.PI;
            g.camera.turnTo(0, true);
          }, zc);
          // the buildings in the way fade over a few frames
          await t.settle(600);
          const cover = await t.run(() => {
            const g = window.solarbloom;
            const [bx, by, bz] = g.bot.world();
            const eye = g.camera.cam.entity.getPosition();
            const to = { x: bx, y: by + 0.45, z: bz };
            let worst = 0;
            for (const v of g.chunks.views.values())
              for (const b of v.towers ?? []) {
                // the game's own sight-line test: a box standing between the camera and Bloombot
                let hit = false;
                for (let i = 1; i < 40 && !hit; i++) {
                  const k = i / 40;
                  const x = eye.x + (to.x - eye.x) * k, y = eye.y + (to.y - eye.y) * k, z = eye.z + (to.z - eye.z) * k;
                  if (Math.abs(x - b.x) <= b.r && Math.abs(z - b.z) <= b.r && y >= b.base && y <= b.top) hit = true;
                }
                if (hit) worst = Math.max(worst, b.a);
              }
            return worst;
          });
          worst = Math.max(worst, cover);
        }
        t.expect(worst <= 0.31, `walking down Mast Row, a building over Bloombot was ${Math.round(worst * 100)}% opaque (at most 30%)`);
      } finally {
        await putBack(t, was);
      }
    },

    "the park's steps stay inside the draw calls all the way round": async (t) => drawCallsOver(t, 8, 14),
    'the beach stays inside the draw calls all the way round': async (t) => drawCallsOver(t, 8, 30),
    "Mast Row's tram embankment stays inside the draw calls all the way round": async (t) => drawCallsOver(t, 26, -24),
  },
};

/**
 * Turns the view 90° away, then sends Bloombot running south: how far the view turned after 0.3 s (`soon`) and
 * between then and 2.8 s (`later`).
 */
async function swing(t) {
  await t.run(() => {
    const g = window.solarbloom;
    g.sim.journal.read('p-park-1'); // #975: his first page already read, so the Journal doesn't stop the run
    g.bot.teleport('g', 8.5, 34.5);
    g.bot.pose.facing = Math.PI;
    g.camTurn(90, 0);
    g.bot.goTo('g', 8, 18, 1, () => {});
  });
  const h0 = await t.run(() => window.solarbloom.camera.heading);
  await walk(t, 0.3);
  const h1 = await t.run(() => window.solarbloom.camera.heading);
  await walk(t, 2.5);
  const h2 = await t.run(() => window.solarbloom.camera.heading);
  return { soon: h1 - h0, later: h2 - h1 };
}
