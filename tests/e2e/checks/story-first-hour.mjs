// #985: the first hour's lines are true on screen when they play (script section 4). The park's milestone toasts
// name animals that have come, so they are there: a sparrow on the fountain's rim, rabbits along the park's hedge,
// moths round the relit lamps. The first pulse on park ground brings a sparrow down beside Bloombot ("Birds and bees
// only stop where the ground is green"). The dry fountain coughs water with each hand-in. The first night, Bloombot
// stands and looks up at the stars, with no words. And a Keeper waiting on its landmark's works is named on the
// matching piece in the build menu ("Tally needs one by the drinking fountain.").
//
// The milestones are a quarter, a half and three quarters of the 30 green patches the fountain asks for (the goal
// card's "Park 8 of 30"): ProgressionSystem.parkStage and the card count the same thing. So the park is greened here
// patch by patch, as a player greens it, and the game raises each toast itself as it sees the stage rise.
import { timeOfDay } from '../lib/house.mjs';
import { closeBuildMenu, openBuildMenu } from '../lib/start-game.mjs';
import { chunksDrawn } from '../lib/world.mjs';

const FOUNTAIN = { x: 8, z: 8 };
const MILESTONE = {
  1: "A sparrow has landed on the fountain's rim to wait for water.",
  2: 'Rabbits have moved in under the hedge, for the clover.',
  3: 'The lamps are lit again and the moths have found them. A little more green and the fountain can wake.',
};

/** Fauna actors in use whose slot key starts with `prefix`, per kind. */
const cheer = (t, prefix) =>
  t.run((prefix) => {
    const out = {};
    for (const [kind, pool] of Object.entries(window.solarbloom.fauna.pools)) {
      const n = pool.filter((a) => a.used && a.key.startsWith(prefix)).length;
      if (n) out[kind] = n;
    }
    return out;
  }, prefix);

/** Where a fauna actor is (the first in use whose key starts with `prefix`). */
const actorAt = (t, kind, prefix) =>
  t.run(([kind, prefix]) => {
    const a = window.solarbloom.fauna.pools[kind].find((x) => x.used && x.key.startsWith(prefix));
    if (!a) return null;
    const p = a.root.getPosition();
    return { x: p.x, y: p.y, z: p.z, key: a.key };
  }, [kind, prefix]);

/** The toasts on screen now (their words). */
const toasts = (t) => t.run(() => [...document.querySelectorAll('#toasts > *')].map((e) => e.textContent.replace(/\s+/g, ' ')).join(' | '));

/** Waits until no toast is up or waiting (a shot shows only its own). */
const quiet = (t) =>
  t.page.waitForFunction(() => !document.querySelector('#toasts > *') && !window.solarbloom.hud.toasts.waiting().length, null, { timeout: 40_000 }).catch(() => {});

/**
 * The camera held on `p` from `away` world units off, on the side towards `from` (so what's behind it is the park),
 * `up` above it: the game's own fixed camera (the intro's rail). `follow()` gives the camera back to Bloombot.
 */
async function frame(t, p, from, away, up) {
  await t.run(({ p, from, away, up }) => {
    const dx = from.x - p.x;
    const dz = from.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    window.solarbloom.camera.setRail({ x: p.x + (dx / d) * away, y: p.y + up, z: p.z + (dz / d) * away }, { x: p.x, y: p.y, z: p.z });
  }, { p, from, away, up });
  await chunksDrawn(t, 3_000);
  await t.settle(300);
}
const follow = (t) => t.run(() => window.solarbloom.camera.setRail());

/** Greens park patches (the ones `edge` picks first, then the nearest the fountain) until the park reaches `stage`. */
const greenTo = (t, stage, edge = false) =>
  t.run(([stage, edge, f]) => {
    const s = window.solarbloom.sim;
    const onEdge = (tl) => tl.x === 0 || tl.z === 0 || tl.x === 15 || tl.z === 15;
    const tiles = s.areas
      .tiles('park')
      .filter((tl) => s.restoration.isEligible(tl))
      .sort((a, b) => (edge ? Number(onEdge(b)) - Number(onEdge(a)) : 0) || Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z));
    for (const tl of tiles) {
      if (s.progression.parkStage() >= stage) break;
      s.restoration.complete(tl, 'pulse');
    }
    return { stage: s.progression.parkStage(), green: s.areas.counts('park').restored };
  }, [stage, edge, FOUNTAIN]);

/** Waits for a milestone's toast; what was on screen. */
async function milestone(t, n) {
  await t.page.waitForFunction((w) => [...document.querySelectorAll('#toasts > *')].some((e) => e.textContent.includes(w)), MILESTONE[n], { timeout: 10_000 }).catch(() => {});
  return toasts(t);
}

export default {
  topic: 'story-first-hour',
  about: "The first hour's lines shown true: the park's milestone animals, a sparrow on the first green, the fountain coughing water, Bloombot looking up on the first night, and Keepers named in the build menu.",
  areas: ['story'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: false },
  checks: {
    "the park's milestones: a sparrow on the fountain's rim, then rabbits by the hedge, then moths round the lamps": { timeout: 300_000, run: async (t) => {
      await t.run((f) => {
        const g = window.solarbloom;
        g.bot.cancelWalk?.();
        g.bot.teleport('g', f.x + 1.5, f.z + 3.5);
        g.bot.faceToward(f.x, f.z);
      }, FOUNTAIN);
      await quiet(t);

      // a quarter: 8 of 30
      const one = await greenTo(t, 1);
      t.expect(one.stage === 1 && one.green >= 8 && one.green < 15, `a quarter of the 30 patches (${JSON.stringify(one)})`);
      let seen = await milestone(t, 1);
      t.expect(seen.includes(MILESTONE[1]), `the toast should say the sparrow has come (${seen})`);
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.groundBirds.some((a) => a.used && a.key === 'perch:fountain'), null, { timeout: 10_000 }).catch(() => {});
      const bird = await actorAt(t, 'groundBirds', 'perch:fountain');
      const ground = await t.run(() => window.solarbloom.sim.grid.layer('g').height);
      t.expect(!!bird && Math.hypot(bird.x - 8, bird.z - 8) > 0.7 && Math.hypot(bird.x - 8, bird.z - 8) < 1 && bird.y > ground + 0.3, `the sparrow should be up on the fountain's rim (${JSON.stringify(bird)})`);
      const card = await t.run(() => document.getElementById('obj')?.innerText.replace(/\s+/g, ' ') ?? '');
      t.expect(/Park 8 of 30/.test(card), `the goal card counts the same patches (${card})`);
      if (bird) await frame(t, bird, { x: bird.x + (bird.x - 8) - (bird.z - 8), z: bird.z + (bird.z - 8) + (bird.x - 8) }, 1.2, 0.35);
      seen = await toasts(t);
      t.expect(seen.includes(MILESTONE[1]), `the sparrow's toast is still up for its shot (${seen})`);
      await t.shot('story-first-hour-1-sparrow-on-the-rim');
      await follow(t);
      await quiet(t);

      // a half: 15 of 30, the edge greened first (the rabbits come to green lawn along the hedge)
      const two = await greenTo(t, 2, true);
      t.expect(two.stage === 2, `half of the 30 patches (${JSON.stringify(two)})`);
      seen = await milestone(t, 2);
      t.expect(seen.includes(MILESTONE[2]), `the toast should say the rabbits have come (${seen})`);
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.rabbits.filter((a) => a.used && a.key.startsWith('cheer:rabbit')).length >= 2, null, { timeout: 10_000 }).catch(() => {});
      const rabbits = await cheer(t, 'cheer:rabbit');
      t.expect(rabbits.rabbits === 2, `halfway: two rabbits along the hedge (${JSON.stringify(rabbits)})`);
      const rabbit = await actorAt(t, 'rabbits', 'cheer:rabbit');
      if (rabbit) await frame(t, rabbit, { x: 8, z: 8 }, 1.8, 0.7);
      await t.shot('story-first-hour-2-rabbits-by-the-hedge');
      await follow(t);
      await quiet(t);

      // three quarters: 23 of 30, at dusk so the lamps are lit, the camera on a lamp
      await timeOfDay(t.page, 0.85);
      await t.settle(800);
      const three = await greenTo(t, 3);
      t.expect(three.stage === 3, `three quarters of the 30 patches (${JSON.stringify(three)})`);
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.mistMoths.filter((a) => a.used && a.key.startsWith('lamp:')).length >= 3, null, { timeout: 10_000 }).catch(() => {});
      const moths = await cheer(t, 'lamp:');
      t.expect(moths.mistMoths >= 5, `three quarters: several moths round each relit lamp (${JSON.stringify(moths)})`);
      // #1086: the lamp lights the ground round it at night, its bulb glows, and the moths circle close round the glass
      const lamp = await t.run(() => {
        const g = window.solarbloom;
        const m = g.fauna.pools.mistMoths.find((a) => a.used && a.key.startsWith('lamp:'));
        if (!m) return null;
        const p = m.root.getPosition();
        const near = g.fauna.pools.mistMoths.filter((a) => a.used && a.key.startsWith(m.key.replace(/:\d+$/, ':'))).map((a) => Math.hypot(a.root.getPosition().x - m.home.x, a.root.getPosition().z - m.home.z));
        return { x: m.home.x, y: p.y, z: m.home.z, near };
      });
      t.expect(!!lamp && lamp.near.length >= 5 && lamp.near.every((d) => d < 0.3), `five moths close round the lamp's glass (${JSON.stringify(lamp)})`);
      await t.page.waitForFunction((l) => window.solarbloom.lightVisuals.shining.some((s) => Math.hypot(s.x - l.x, s.z - l.z) < 0.7 && s.power > 0.3), lamp, { timeout: 10_000 }).catch(() => {});
      const lit = await t.run((l) => {
        const lv = window.solarbloom.lightVisuals;
        return { stats: lv.stats(), here: lv.shining.filter((s) => Math.hypot(s.x - l.x, s.z - l.z) < 0.7).map((s) => +s.power.toFixed(2)) };
      }, lamp);
      t.expect(lit.here.length > 0 && lit.here[0] > 0.3 && lit.stats.lit >= 1, `the lamp casts its pool of light at night (${JSON.stringify(lit)})`);
      // the lantern in the upper part of the frame, the moths round it, its light on the ground below
      if (lamp) await frame(t, { x: lamp.x, y: lamp.y - 0.3, z: lamp.z }, { x: 8, z: 8 }, 1.5, 0.05);
      seen = await milestone(t, 3);
      t.expect(seen.includes(MILESTONE[3]), `the toast should say the moths have found the lamps (${seen})`);
      await t.settle(600);
      await t.shot('story-first-hour-3-moths-at-the-lamps');
      await follow(t);
      await timeOfDay(t.page, 0.2);
      await quiet(t);
    } },

    'the first pulse on park ground brings a sparrow down beside Bloombot, once': async (t) => {
      await quiet(t);
      // a dead patch whose ground beside Bloombot is open (the game's own test of it), Bloombot on it facing the fountain
      const spots = await t.run(() => {
        const s = window.solarbloom.sim;
        return s.areas
          .tiles('park')
          .filter((tl) => !tl.blocked && !tl.occupantId && !tl.prop && tl.x >= 2 && tl.z >= 2 && tl.x <= 13 && tl.z <= 13)
          .map((tl) => ({ x: tl.x, z: tl.z }))
          .sort((a, b) => Math.hypot(a.x - 10, a.z - 11) - Math.hypot(b.x - 10, b.z - 11))
          .slice(0, 40);
      });
      let at = null;
      for (const c of spots) {
        await t.run((c) => {
          const g = window.solarbloom;
          g.bot.teleport('g', c.x + 0.5, c.z + 0.5);
          g.bot.faceToward(8, 8);
        }, c);
        await t.settle(200); // (the model turns to face the way it was set)
        const ok = await t.run((c) => {
          const g = window.solarbloom;
          const p = g.bot.visuals.visitPoint('perchNear', g.bot.visuals.root.getPosition().clone());
          return g.openGround(p.x, p.z) && g.openGround(c.x + 0.5, c.z + 0.5);
        }, c);
        if (ok) {
          at = c;
          break;
        }
      }
      t.expect(!!at, 'a park patch with open ground beside it');
      await t.settle(600);
      const bot = await t.run(() => {
        const [x, y, z] = window.solarbloom.bot.world();
        return { x, y: y + 0.3, z };
      });
      await frame(t, bot, { x: 8, z: 8 }, 2.4, 1);
      const first = await t.run((at) => {
        const g = window.solarbloom;
        const s = g.sim;
        delete s.state.stats.firsts.firstGreenBird;
        s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max };
        const tile = s.grid.get('g', at.x, at.z);
        if (tile.ground === 'restored') tile.ground = 'polluted';
        return { pulsed: s.restoration.pulse(tile.id), seen: s.state.stats.firsts.firstGreenBird ?? null };
      }, at);
      // (the visitor is placed by the next frame's update)
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length > 0, null, { timeout: 5_000 }).catch(() => {});
      const came = await t.run(() => window.solarbloom.sceneVisitorsNow().map((v) => `${v.kind}:${v.perch}`));
      t.expect(came.includes('songbird:perchNear'), `a sparrow should come down to the new green beside Bloombot (${came.join(', ')}; ${JSON.stringify(first)})`);
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().some((v) => v.landed), null, { timeout: 10_000 }).catch(() => {});
      await t.settle(300);
      await t.shot('story-first-hour-4-sparrow-on-the-first-green');
      await follow(t);
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length === 0, null, { timeout: 20_000 }).catch(() => {});
      await t.run((at) => {
        const g = window.solarbloom;
        const tile = g.sim.grid.get('g', at.x + 1, at.z);
        if (tile.ground === 'restored') tile.ground = 'polluted';
        g.sim.restoration.pulse(tile.id);
      }, at);
      await t.settle(1500);
      const later2 = await t.run(() => window.solarbloom.sceneVisitorsNow().length);
      t.expect(later2 === 0, `only the first pulse brings one (${later2} came the second time)`);
    },

    "beside an old machine the first-green sparrow lands on Bloombot's shoulder, never out of sight inside it": async (t) => {
      await quiet(t);
      // (12, 12): the old machine stands on the ground just beside Bloombot's left
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 12.5, 12.5);
        g.bot.faceToward(8, 8);
      });
      await t.settle(600);
      const r = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const p = g.bot.visuals.visitPoint('perchNear', g.bot.visuals.root.getPosition().clone());
        delete s.state.stats.firsts.firstGreenBird;
        const tile = s.grid.get('g', 12, 12);
        if (tile.ground === 'restored') tile.ground = 'polluted';
        s.restoration.pulse(tile.id);
        return { open: g.openGround(p.x, p.z) };
      });
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length > 0, null, { timeout: 5_000 }).catch(() => {});
      const came = await t.run(() => window.solarbloom.sceneVisitorsNow().map((v) => `${v.kind}:${v.perch}`));
      t.expect(!r.open && came.includes('songbird:shoulderL'), `with the ground beside it taken, on its shoulder (${came.join(', ')}; ${JSON.stringify(r)})`);
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length === 0, null, { timeout: 20_000 }).catch(() => {});
    },

    'the dry fountain coughs a little water with each hand-in': async (t) => {
      await t.run((f) => window.solarbloom.bot.teleport('g', f.x - 0.5, f.z + 1.5), FOUNTAIN);
      await t.settle(500); // (the game's own idea of where Bloombot stands catches up)
      await quiet(t);
      const ground = await t.run(() => window.solarbloom.bot.world()[1]);
      await frame(t, { x: FOUNTAIN.x, y: ground + 1, z: FOUNTAIN.z }, { x: FOUNTAIN.x, z: FOUNTAIN.z + 4 }, 3.4, 1);
      await t.run(() => {
        const g = window.solarbloom;
        // the bursts drawn from now on, and their colours
        window.__bursts = [];
        const burst = g.vfx.burst.bind(g.vfx);
        g.vfx.burst = (pos, n, o) => (window.__bursts.push({ y: pos.y, hex: o?.hex ?? null }), burst(pos, n, o));
      });
      const r = await t.run(() => {
        const s = window.solarbloom.sim;
        s.bus.emit('fountain.delivered', { material: 'scrap', n: 1 });
        return { awake: s.state.progression.coreActivated };
      });
      t.expect(!r.awake, 'the fountain should still be dry');
      // the spurt rises once the 0.55 s cough is over
      await t.page.waitForFunction(() => window.__bursts.some((b) => b.hex && b.y > 1), null, { timeout: 3_000 }).catch(() => {});
      await t.settle(120);
      await t.shot('story-first-hour-5-fountain-coughs');
      const bursts = await t.run(() => window.__bursts);
      t.expect(bursts.some((b) => b.hex && b.y > 1), `a spurt of water should come up out of the fountain's top as the Scrap lands (${JSON.stringify(bursts)})`);
      await follow(t);
    },

    'the first night: Bloombot, standing still, looks up at the stars, once': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        delete g.sim.state.stats.firsts.firstStars;
        g.bot.teleport('g', 8.5, 12.5);
        g.bot.faceToward(8.5, 8);
      });
      await t.settle(1500);
      await quiet(t);
      await timeOfDay(t.page, 0.86);
      await t.page.waitForFunction(() => window.solarbloom.sim.state.stats.firsts.firstStars !== undefined, null, { timeout: 15_000 }).catch(() => {});
      const m = await t.run(() => ({ seen: window.solarbloom.sim.state.stats.firsts.firstStars, gesture: window.solarbloom.bot.visuals.gest?.id ?? null, pitch: window.solarbloom.bot.visuals.gestureAim.pitch }));
      t.expect(m.seen !== undefined && m.gesture === 'look' && m.pitch < -20, `Bloombot should look up at the first stars (${JSON.stringify(m)})`);
      await t.settle(700);
      await t.shot('story-first-hour-6-first-stars');
      await timeOfDay(t.page, 0.2);
    },

    "the build menu names a Keeper waiting on its landmark's works": async (t) => {
      await t.run(() => {
        const s = window.solarbloom.sim;
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        s.state.salvage.keepers.tally = { step: 'landmark' };
      });
      await quiet(t);
      await openBuildMenu(t.page);
      await t.run(() => window.solarbloom.hud.buildMenu.open('condenser'));
      await t.settle(500);
      const note = await t.run(() => ({
        card: document.querySelector('#bm-condenser .bm-keeper')?.textContent ?? null,
        detail: document.querySelector('#buildMenu p.bm-keeper')?.textContent ?? null,
      }));
      t.expect(note.card === 'Tally needs one by the drinking fountain.', `the Water Condenser's card should name Tally (${JSON.stringify(note)})`);
      await t.shot('story-first-hour-7-build-menu-keeper');
      await closeBuildMenu(t.page);
    },
  },
};
