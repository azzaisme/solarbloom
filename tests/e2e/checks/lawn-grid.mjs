// #919: the park's lawn without the grid, dead and alive, near and zoomed right out, while it changes and once it is
// green; and laid grass styles wearing their klad paintings over the lawn. Dead checks come first (a fresh game is
// dead); each later check restores what it needs itself.
import { drawn } from '../lib/build.mjs';

/** The build camera over (x, z), with the lawn tool in hand (the owner's view: looking down). */
async function buildView(t, x, z, zoomStep) {
  await t.run(
    ([x, z, zoomStep]) => {
      const g = window.solarbloom;
      g.bot.teleport('g', x, z);
      g.bot.following = true;
      if (zoomStep !== undefined) g.zoomStep = zoomStep;
      g.selectTool('ground:park-lawn');
    },
    [x, z, zoomStep],
  );
  await t.page.waitForFunction(() => window.solarbloom.camera.building && window.solarbloom.camera.pitch > 65, null, { timeout: 60_000, polling: 100 }).catch(() => {});
  await t.settle(zoomStep === undefined ? 800 : 2500);
  await drawn(t);
  return t.run(() => ({ building: window.solarbloom.camera.building, pitch: window.solarbloom.camera.pitch }));
}

/** The follow camera behind Bloombot at (x, z), looking along `yaw` (degrees). */
async function followView(t, x, z, yaw) {
  await t.run(
    ([x, z, yaw]) => {
      const g = window.solarbloom;
      g.selectTool('pulse');
      g.bot.teleport('g', x, z);
      g.bot.following = true;
      g.camera.yaw = g.camera.yawGoal = yaw;
      g.camera.pitch = g.camera.pitchGoal = 30;
    },
    [x, z, yaw],
  );
  await t.page.waitForFunction(() => !window.solarbloom.camera.building, null, { timeout: 60_000, polling: 100 }).catch(() => {});
  await t.settle(1500);
  await drawn(t);
  return t.run(() => !window.solarbloom.camera.building);
}

/** The park's centre square (its tiles' average). */
const parkCentre = (t) =>
  t.run(() => {
    let sx = 0, sz = 0, n = 0;
    for (const q of window.solarbloom.sim.areas.tiles('park')) {
      sx += q.x;
      sz += q.z;
      n++;
    }
    return { x: Math.round(sx / n), z: Math.round(sz / n) };
  });

/** Restores every square of the park that can be, at once (stages mixed square by square when `mixed`). */
const restorePark = (t, mixed = false) =>
  t.run((mixed) => {
    const g = window.solarbloom;
    const s = g.sim;
    let n = 0;
    for (const q of s.areas.tiles('park')) {
      if (!s.restoration.isEligible(q)) continue;
      s.restoration.complete(q, 'pulse');
      if (mixed) {
        const h = Math.imul((q.x * 73856093) ^ (q.z * 19349663), 0x5bd1e995) >>> 0;
        q.bloom = 1 + (h % 3);
        s.grid.touch(q);
      }
      n++;
    }
    g.chunks.markAll();
    return n;
  }, mixed);

/** Squares of the park still changing on screen. */
const changing = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    return g.sim.areas.tiles('park').filter((q) => g.chunks.transitions.fadeWindow(q) !== undefined).length;
  });

export default {
  topic: 'lawn-grid',
  about: "The park's lawn reads as one stretch of grass, never a grid of squares: dead, pulsed, mid-wave, green, and zoomed right out; laid grass styles wear their paintings once green.",
  areas: ['ground', 'look', 'pulse'],
  quiet: true,
  slot: 3,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail, #obj, .hint, #tip { display: none !important; }' });
    await t.settle(1500);
  },
  checks: {
    // ── dead ──
    'the dead park from the build camera': async (t) => {
      const v = await buildView(t, 8, 9);
      t.expect(v.building && v.pitch > 65, `build view ${v.building}, pitch ${v.pitch.toFixed(0)}°`);
      await t.shot('1-dead-build');
    },
    'the dead park from the follow camera': async (t) => {
      t.expect(await followView(t, 12, 9, 225), 'the follow camera did not come back');
      await t.shot('1-dead-follow');
    },
    'the dead park zoomed right out (the far chunks)': async (t) => {
      const c = await parkCentre(t);
      const v = await buildView(t, c.x, c.z, 2);
      t.expect(v.building, 'not in the build view');
      await t.shot('5-owner-dead');
      await t.run(() => (window.solarbloom.zoomStep = 0));
    },

    // ── changing ──
    'a pulsed patch changes square by square (transitions slowed)': {
      timeout: 120_000,
      run: async (t) => {
        await t.run(() => {
          window.solarbloom.chunks.transitions.durScale = 10;
          window.solarbloom.bot.teleport('g', 12, 11);
        });
        await t.settle(1500);
        const pulsed = await t.run(() => {
          const s = window.solarbloom.sim;
          let n = 0;
          for (let z = 11; z <= 15; z++)
            for (let x = 9; x <= 15; x++) {
              const q = s.grid.get('g', x, z);
              if (!q || q.ground !== 'polluted' || q.blocked) continue;
              s.state.charge.value = 100;
              if (s.restoration.checkPulse(q).ok && s.restoration.pulse(q.id)) n++;
            }
          return n;
        });
        t.expect(pulsed > 0, 'no square of the lawn could be pulsed');
        await buildView(t, 12, 11);
        await t.settle(4000);
        t.expect((await changing(t)) > 0, 'no square is still changing four seconds in (slowed tenfold)');
        await t.shot('2-pulsing-build');
        await followView(t, 12, 9, 225);
        await t.shot('2-pulsing-follow');
        await t.run(() => (window.solarbloom.chunks.transitions.durScale = 1));
      },
    },
    "one pulse's wave caught part way across the lawn": {
      timeout: 120_000,
      run: async (t) => {
        // a dead square of the lawn with dead lawn all round it, clear of the patch the check above pulsed (x 9–15,
        // z 11–15), so this wave runs over ground of its own whichever checks ran before it
        const spot = await t.run(() => {
          const s = window.solarbloom.sim;
          s.state.charge.value = 100;
          let best, most = -1;
          for (const q of s.areas.tiles('park')) {
            if (q.ground !== 'polluted' || !s.restoration.checkPulse(q).ok) continue;
            if (q.x >= 7 && q.x <= 17 && q.z >= 9 && q.z <= 17) continue;
            let dead = 0;
            for (let dz = -2; dz <= 2; dz++)
              for (let dx = -2; dx <= 2; dx++) if (s.grid.get('g', q.x + dx, q.z + dz)?.ground === 'polluted') dead++;
            if (dead > most) (most = dead), (best = { x: q.x, z: q.z, dead });
          }
          return best;
        });
        t.expect(!!spot, 'no dead square of the lawn left to pulse');
        if (!spot) return;
        await t.run(([x, z]) => {
          const g = window.solarbloom;
          g.chunks.transitions.durScale = 14;
          g.bot.teleport('g', x, z - 1);
        }, [spot.x, spot.z]);
        await buildView(t, spot.x, spot.z - 1);
        const wave = await t.run(([x, z]) => {
          const s = window.solarbloom.sim;
          const wide = s.restoration.pulseRadius;
          s.restoration.pulseRadius = () => 2.5; // a wide pulse, as later in play
          s.state.charge.value = 100;
          const q = s.grid.get('g', x, z);
          const why = s.restoration.checkPulse(q).reason;
          const ok = !!s.restoration.pulse(q.id);
          s.restoration.pulseRadius = wide;
          let woke = 0;
          for (let dz = -2; dz <= 2; dz++)
            for (let dx = -2; dx <= 2; dx++) if (s.grid.get('g', x + dx, z + dz)?.ground !== 'polluted') woke++;
          return { ok, why, woke };
        }, [spot.x, spot.z]);
        t.expect(wave.ok, `the pulse at ${spot.x},${spot.z} did not go off${wave.why ? `: ${wave.why}` : ''}`);
        t.expect(wave.woke > 1, `the wide pulse woke ${wave.woke} square(s) round ${spot.x},${spot.z}, not a wave`);
        await t.settle(2500);
        await t.shot('3-wave-build');
        await t.run(() => (window.solarbloom.chunks.transitions.durScale = 1));
      },
    },
    'zoomed right out, the whole park comes back and settles': {
      timeout: 180_000,
      run: async (t) => {
        const c = await parkCentre(t);
        await buildView(t, c.x, c.z, 2);
        const n = await restorePark(t);
        t.expect(n > 0, 'nothing in the park to restore');
        await t.settle(1200);
        t.expect((await changing(t)) > 0, 'zoomed out, the squares turned green at once (no transition on the far chunks)');
        await t.shot('5-owner-changing');
        await t.page.waitForFunction(() => {
          const g = window.solarbloom;
          return g.sim.areas.tiles('park').every((q) => g.chunks.transitions.fadeWindow(q) === undefined);
        }, null, { timeout: 120_000, polling: 1000 }).catch(() => {});
        await drawn(t);
        t.expect((await changing(t)) === 0, 'the park was still changing two minutes on');
        await t.shot('5-owner-green');
        await t.run(() => (window.solarbloom.zoomStep = 0));
      },
    },

    // ── green ──
    'the green park, its stages mixed, from both cameras': {
      timeout: 120_000,
      run: async (t) => {
        await restorePark(t, true);
        await t.settle(3000);
        await buildView(t, 8, 9);
        await t.shot('4-green-build');
        t.expect(await followView(t, 12, 9, 225), 'the follow camera did not come back');
        await t.shot('4-green-follow');
      },
    },

    // ── laid grass styles ──
    'laid grass wears its painting once green, fading into the lawn at its edge': {
      timeout: 120_000,
      run: async (t) => {
        await restorePark(t);
        const laid = await t.run(() => {
          const g = window.solarbloom;
          const s = g.sim;
          // grass is laid where grass doesn't grow already (the park's paving, its sand and soil)
          const out = [];
          for (const q of s.areas.tiles('park')) {
            if (out.length >= 6) break;
            if (q.ground !== 'restored' || s.paths.layProblem('park-lawn', 'g', q.x, q.z)) continue;
            if (s.paths.lay('park-lawn', 'g', q.x, q.z)) out.push([q.x, q.z]);
          }
          g.chunks.markAll();
          return out;
        });
        t.expect(laid.length > 0, 'no square of the green park took laid grass');
        await drawn(t);
        const painted = await t.run(() => [...window.solarbloom.chunks.views.values()].some((v) => !!v.grass));
        t.expect(painted, 'no chunk drew a laid grass painting');
        if (laid.length) await buildView(t, laid[0][0], laid[0][1]);
        await t.shot('6-laid-grass');
        await t.run((laid) => {
          const s = window.solarbloom.sim;
          for (const [x, z] of laid) s.paths.lift(x, z);
          window.solarbloom.chunks.markAll();
        }, laid);
      },
    },
  },
};
