// #985: the first hour's lines are true on screen when they play (script section 4). The park's milestone toasts
// name animals that have come, so they are there: a sparrow on the fountain's rim, rabbits along the park's hedge,
// moths round the relit lamps. The first pulse on park ground brings a sparrow down beside Bloombot ("Birds and bees
// only stop where the ground is green"). The dry fountain coughs water with each hand-in. The first night, Bloombot
// stands and looks up at the stars, with no words. And a Keeper waiting on its landmark's works is named on the
// matching piece in the build menu ("Tally needs one by the drinking fountain.").
import { timeOfDay } from '../lib/house.mjs';
import { closeBuildMenu, openBuildMenu } from '../lib/start-game.mjs';

const FOUNTAIN = { x: 8, z: 8 };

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

export default {
  topic: 'story-first-hour',
  about: "The first hour's lines shown true: the park's milestone animals, a sparrow on the first green, the fountain coughing water, Bloombot looking up on the first night, and Keepers named in the build menu.",
  areas: ['story'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: false },
  checks: {
    "the park's milestones: a sparrow on the fountain's rim, then rabbits by the hedge, then moths round the lamps": async (t) => {
      await t.run((f) => {
        const g = window.solarbloom;
        const s = g.sim;
        // the park's edge greened, as it is by halfway
        for (let i = 0; i < 16; i++)
          for (const [x, z] of [[i, 0], [i, 15], [0, i], [15, i]]) {
            const tile = s.grid.peek('g', x, z);
            if (tile && !tile.blocked && !tile.occupantId && (tile.feature ?? 'lawn') === 'lawn') {
              tile.ground = 'restored';
              s.grid.touch(tile);
            }
          }
        g.bot.cancelWalk?.();
        g.bot.teleport('g', f.x + 1.5, f.z + 3.5);
        g.bot.faceToward(f.x, f.z);
        window.__stage = 1;
        s.progression.parkStage = () => window.__stage;
      }, FOUNTAIN);
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.groundBirds.some((a) => a.used && a.key === 'perch:fountain'), null, { timeout: 10_000 }).catch(() => {});
      await t.settle(800);
      const one = await cheer(t, 'perch:');
      t.expect(one.groundBirds === 1, `a quarter of the way: a sparrow should sit on the fountain's rim (${JSON.stringify(one)})`);
      const at = await t.run(() => {
        const a = window.solarbloom.fauna.pools.groundBirds.find((x) => x.used && x.key === 'perch:fountain');
        const p = a.root.getPosition();
        return { x: p.x, y: p.y, z: p.z, ground: window.solarbloom.sim.grid.layer('g').height };
      });
      t.expect(Math.hypot(at.x - 8, at.z - 8) > 0.7 && Math.hypot(at.x - 8, at.z - 8) < 1 && at.y > at.ground + 0.3, `the sparrow should be up on the rim, not on the ground (${JSON.stringify(at)})`);
      await t.shot('story-first-hour-1-sparrow-on-the-rim');

      await t.run(() => (window.__stage = 2));
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.rabbits.some((a) => a.used && a.key.startsWith('cheer:rabbit')), null, { timeout: 10_000 }).catch(() => {});
      const two = await cheer(t, 'cheer:rabbit');
      t.expect(two.rabbits === 2, `halfway: two rabbits should have moved in along the hedge (${JSON.stringify(two)})`);

      await t.run(() => (window.__stage = 3));
      await t.page.waitForFunction(() => window.solarbloom.fauna.pools.mistMoths.some((a) => a.used && a.key.startsWith('lamp:')), null, { timeout: 10_000 }).catch(() => {});
      await t.settle(800);
      const three = await cheer(t, 'lamp:');
      t.expect(three.mistMoths >= 3, `three quarters: moths should fly round the relit lamps (${JSON.stringify(three)})`);
      await timeOfDay(t.page, 0.85);
      await t.run(() => window.solarbloom.bot.teleport('g', 11.5, 7.5));
      await t.settle(1500);
      await t.shot('story-first-hour-2-moths-at-the-lamps');
      await timeOfDay(t.page, 0.2);
    },

    'the first pulse on park ground brings a sparrow down beside Bloombot, once': async (t) => {
      const first = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        delete s.state.stats.firsts.firstGreenBird;
        g.bot.teleport('g', 12.5, 12.5);
        s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max };
        const tile = s.grid.get('g', 12, 12);
        if (tile.ground === 'restored') tile.ground = 'polluted';
        return { pulsed: s.restoration.pulse(tile.id), seen: s.state.stats.firsts.firstGreenBird ?? null };
      });
      // (the visitor is placed by the next frame's update)
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length > 0, null, { timeout: 5_000 }).catch(() => {});
      const came = await t.run(() => window.solarbloom.sceneVisitorsNow().map((v) => `${v.kind}:${v.perch}`));
      t.expect(came.includes('songbird:perchNear'), `a sparrow should come down to the new green (${came.join(', ')}; ${JSON.stringify(first)})`);
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().some((v) => v.landed), null, { timeout: 10_000 }).catch(() => {});
      await t.settle(300);
      await t.shot('story-first-hour-3-sparrow-on-the-first-green');
      await t.page.waitForFunction(() => window.solarbloom.sceneVisitorsNow().length === 0, null, { timeout: 20_000 }).catch(() => {});
      await t.run(() => {
        const g = window.solarbloom;
        const tile = g.sim.grid.get('g', 13, 12);
        if (tile.ground === 'restored') tile.ground = 'polluted';
        g.sim.restoration.pulse(tile.id);
      });
      await t.settle(1500);
      const later2 = await t.run(() => window.solarbloom.sceneVisitorsNow().length);
      t.expect(later2 === 0, `only the first pulse brings one (${later2} came the second time)`);
    },

    'the dry fountain coughs a little water with each hand-in': async (t) => {
      await t.run((f) => window.solarbloom.bot.teleport('g', f.x - 0.5, f.z + 1.5), FOUNTAIN);
      await t.settle(500); // (the game's own idea of where Bloombot stands catches up)
      const r = await t.run((f) => {
        const g = window.solarbloom;
        const s = g.sim;
        // the bursts drawn from now on, and their colours
        window.__bursts = [];
        const burst = g.vfx.burst.bind(g.vfx);
        g.vfx.burst = (pos, n, o) => (window.__bursts.push({ y: pos.y, hex: o?.hex ?? null }), burst(pos, n, o));
        s.bus.emit('fountain.delivered', { material: 'scrap', n: 1 });
        return { awake: s.state.progression.coreActivated, water: window.solarbloom.palette?.water ?? null };
      }, FOUNTAIN);
      t.expect(!r.awake, 'the fountain should still be dry');
      await t.settle(800);
      const bursts = await t.run(() => window.__bursts);
      t.expect(bursts.some((b) => b.hex && b.y > 1), `a spurt of water should come up out of the fountain's top as the Scrap lands (${JSON.stringify(bursts)})`);
      await t.shot('story-first-hour-4-fountain-coughs');
    },

    'the first night: Bloombot, standing still, looks up at the stars, once': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        delete g.sim.state.stats.firsts.firstStars;
        g.bot.teleport('g', 8.5, 12.5);
        g.bot.faceToward(8.5, 8);
      });
      await t.settle(1500);
      await timeOfDay(t.page, 0.86);
      await t.page.waitForFunction(() => window.solarbloom.sim.state.stats.firsts.firstStars !== undefined, null, { timeout: 15_000 }).catch(() => {});
      const m = await t.run(() => ({ seen: window.solarbloom.sim.state.stats.firsts.firstStars, gesture: window.solarbloom.bot.visuals.gest?.id ?? null, pitch: window.solarbloom.bot.visuals.gestureAim.pitch }));
      t.expect(m.seen !== undefined && m.gesture === 'look' && m.pitch < -20, `Bloombot should look up at the first stars (${JSON.stringify(m)})`);
      await t.settle(700);
      await t.shot('story-first-hour-5-first-stars');
      await timeOfDay(t.page, 0.2);
    },

    "the build menu names a Keeper waiting on its landmark's works": async (t) => {
      await t.run(() => {
        const s = window.solarbloom.sim;
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        s.state.salvage.keepers.tally = { step: 'landmark' };
      });
      await openBuildMenu(t.page);
      await t.run(() => window.solarbloom.hud.buildMenu.open('condenser'));
      await t.settle(500);
      const note = await t.run(() => ({
        card: document.querySelector('#bm-condenser .bm-keeper')?.textContent ?? null,
        detail: document.querySelector('#buildMenu p.bm-keeper')?.textContent ?? null,
      }));
      t.expect(note.card === 'Tally needs one by the drinking fountain.', `the Water Condenser's card should name Tally (${JSON.stringify(note)})`);
      await t.shot('story-first-hour-6-build-menu-keeper');
      await closeBuildMenu(t.page);
    },
  },
};
