// Bloombot walks the Long Causeway (E23.8.3.1, #451; from causeway-walk.e2e.mjs), in the mainland build (the mainland
// is closed for players). Before the Great Bloom the broken middle is open sea and there is no way across; after it,
// Bloombot walks from the island end down the ramp onto the raised sea-level middle, up the far ramp and onto the
// mainland's landing district, with no step or jump on the way.
import { chunksDrawn } from '../lib/world.mjs';

const START = [101.5, 7.5];
const GOAL = [150, 7];

/** The Great Bloom (the fountain's top tier) raises the causeway's middle. */
const greatBloom = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    if (s.state.salvage.tier >= 5) return;
    s.state.salvage.tier = 5;
    s.bus.emit('fountain.tier', { tier: 5 });
    g.chunks.markAll();
  });

/** Bloombot runs `secs` frame by frame with the camera following; where it ends and its [x, height] each frame. */
const walkFor = (t, secs) =>
  t.run((secs) => {
    const g = window.solarbloom;
    const ys = [];
    for (let s = 0; s < secs; s += 0.05) {
      g.bot.update(0.05);
      g.updateExploreCamera?.(0.05);
      g.camera.update(0.05);
      const [x, y] = g.bot.world();
      ys.push([+x.toFixed(2), +y.toFixed(3)]);
    }
    return { x: g.bot.pose.x, z: g.bot.pose.z, ys };
  }, secs);

async function shot(t, name) {
  await chunksDrawn(t);
  await t.shot(name);
}

/**
 * The walk across, once per game (the checks after it read it): after the Great Bloom, Bloombot sent from the island
 * end to the landing district. Shots at the start, on the ramp, in the middle and on the mainland.
 */
async function walkAcross(t) {
  if (t.state.walk) return t.state.walk;
  await greatBloom(t);
  await t.run((start) => window.solarbloom.bot.teleport('g', start[0], start[1]), START);
  if (!(await t.run((goal) => window.solarbloom.bot.goTo('g', goal[0], goal[1]), GOAL))) t.fail('after the Great Bloom, Bloombot found no path to the mainland');
  const track = [];
  // the game's own loop walks Bloombot between batches too (while a shot waits): no frame pair across those
  const gaps = new Set();
  let middle = false;
  await shot(t, 'causeway-walk-1-start');
  for (let i = 0; i < 60; i++) {
    const r = await walkFor(t, 1);
    gaps.add(track.length);
    track.push(...r.ys);
    if (i === 8) await shot(t, 'causeway-walk-2-ramp');
    if (r.x >= 122 && !middle) {
      middle = true;
      await shot(t, 'causeway-walk-3-middle');
    }
    if (r.x >= GOAL[0] - 1.5) break;
  }
  await shot(t, 'causeway-walk-4-mainland');
  const end = await t.run(() => {
    const g = window.solarbloom;
    return { x: g.bot.pose.x, z: g.bot.pose.z, area: g.sim.areas.map.areaOfChunk(Math.floor(g.bot.pose.x / 16), Math.floor(g.bot.pose.z / 16)) };
  });
  t.state.walk = { track, gaps: [...gaps], end };
  return t.state.walk;
}

export default {
  topic: 'causeway-walk',
  about: 'Bloombot finds no way across the broken causeway until the Great Bloom, then walks it smoothly to the mainland.',
  areas: ['mainland', 'water', 'bot'],
  mode: 'mainland',
  query: 'gfx=deck&mainland=1',
  quiet: true,
  // Bloombot at the island end of the causeway (its ground cleared, so it can stand there)
  setup: async (t) => {
    t.state.at = await t.run((start) => {
      const g = window.solarbloom;
      const s = g.sim;
      s.areas.clear(s.areas.map.areaOfChunk(6, 0), true);
      g.bot.teleport('g', start[0], start[1]);
      return [g.bot.pose.x, g.bot.pose.z];
    }, START);
  },
  checks: {
    'Bloombot stands at the island end of the causeway': async (t) => {
      t.expect(Math.abs(t.state.at[0] - START[0]) < 1.5, `Bloombot stands at ${t.state.at.map((v) => v.toFixed(1))}, wanted ${START}`);
    },

    'before the Great Bloom there is no way across': async (t) => {
      if (await t.run(() => window.solarbloom.sim.state.salvage.tier >= 5)) t.fail('the Great Bloom has already happened in this game');
      const found = await t.run((goal) => window.solarbloom.bot.goTo('g', goal[0], goal[1]), GOAL);
      t.expect(found === false, 'before the Great Bloom, Bloombot found a way across the broken causeway');
      await t.run((start) => {
        const g = window.solarbloom;
        g.bot.cancelWalk?.();
        g.bot.teleport('g', start[0], start[1]);
      }, START);
    },

    'after the Great Bloom there is a path to the mainland': async (t) => {
      await greatBloom(t);
      const found = await t.run((goal) => window.solarbloom.bot.goTo('g', goal[0], goal[1]), GOAL);
      t.expect(found === true, 'after the Great Bloom, Bloombot found no path to the mainland');
      await t.run(() => window.solarbloom.bot.cancelWalk?.());
    },

    'Bloombot walks onto a mainland district': {
      timeout: 180_000,
      run: async (t) => {
        const { end } = await walkAcross(t);
        t.expect(end.x >= 144, `Bloombot stopped at x ${end.x.toFixed(1)} (${end.area}), short of the mainland`);
        t.expect(String(end.area).startsWith('ml_'), `Bloombot ended in ${end.area}, not a mainland district`);
      },
    },

    'the walk goes down onto the sea-level middle and back up': {
      timeout: 180_000,
      run: async (t) => {
        const { track } = await walkAcross(t);
        const onDeck = track.filter(([x]) => x >= 104 && x <= 146);
        const hi = Math.max(...track.map(([, y]) => y)); // the deck's high ends
        const lo = Math.min(...onDeck.filter(([x]) => x >= 120 && x <= 129).map(([, y]) => y));
        t.expect(onDeck.length > 20, `the walk spent only ${onDeck.length} frames on the causeway`);
        t.expect(lo < hi - 0.2, `the middle (${lo.toFixed(2)} m) is not below the deck's ends (${hi.toFixed(2)} m)`);
      },
    },

    'Bloombot never steps or jumps on the way': {
      timeout: 180_000,
      run: async (t) => {
        const { track, gaps } = await walkAcross(t);
        const skip = new Set(gaps);
        let worst = 0;
        let at = 0;
        for (let i = 1; i < track.length; i++) {
          if (skip.has(i)) continue;
          const d = Math.abs(track[i][1] - track[i - 1][1]);
          if (d > worst) [worst, at] = [d, i];
        }
        if (worst >= 0.25) t.log('jump at', JSON.stringify(track.slice(Math.max(0, at - 3), at + 3)));
        t.expect(worst < 0.25, `Bloombot's height jumped ${worst.toFixed(3)} m in one frame (under 0.25 m wanted)`);
      },
    },
  },
};
