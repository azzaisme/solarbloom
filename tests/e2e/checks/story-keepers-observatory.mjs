// #981, Observatory Hill: Vega's four scenes (the script's 45–48). The meeting reply picked is "Look down at the
// grass": Bloombot looks at the ground at Vega's feet, and the later line ("You looked at the ground when we met")
// belongs to the observatory's scene. The hilltop turns green by day and its scene waits for dusk, when glow-worms
// light up in the grass. As the Sky Observatory wakes its dome rolls open and a brass telescope swings down to point
// at the island; Vega holds out the Star Lens, wrapped in cloth, and Bloombot holds it up to squint through it. As
// friends, Bloombot sets the orrery spinning. The buried boxes the lens shows on the map dig up like a rubble pile.
import { keeperRegion } from '../lib/keeperScenes.mjs';

/** The game's day, moved to `f` (0 dawn, 2/3 dusk). */
const dayAt = (t, f) =>
  t.run((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    return +s.clock.dayFraction().toFixed(3);
  }, f);

/** The glow-worms: how lit, how many, and how many on screen over the box. */
const worms = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const w = g.storyWorld.glowWorms;
    const top = document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight;
    const seen = w.positions().map((p) => g.camera.onScreen(p, 0)).filter((q) => q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < top);
    return { level: +w.level.toFixed(2), count: w.count, seen: seen.length, dusk: g.sim.clock.dusky() };
  });

/** The observatory's dome and telescope: how far open, where the telescope points (and how much toward the island). */
const dome = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const d = g.machines.observatoryDome;
    if (!d) return null;
    const p = d.pointing;
    const lens = d.lensWorld;
    const r = g.sim.keepers.region('vega').landmark;
    // the way to the island's middle from the observatory, along the ground
    const len = Math.hypot(r.x, r.z);
    const toward = (-r.x * p.x - r.z * p.z) / len / (Math.hypot(p.x, p.z) || 1);
    return { level: +d.level.toFixed(2), ok: d.ok, down: +p.y.toFixed(2), toward: +toward.toFixed(2), lens: lens ? [lens.x, lens.y, lens.z].map((v) => +v.toFixed(1)) : null };
  });

const region = keeperRegion({
  topic: 'story-keepers-observatory',
  keeper: 'vega',
  name: 'Vega',
  place: 'Observatory Hill',
  region: 'observatory',
  gates: ['g-observatory'],
  tier: 4,
  patchName: 'the hilltop',
  landmarkName: 'the Sky Observatory',
  pick: 1,
  replyStep: 'sky',
  replyId: 'down',
  answer: "Down? There's nothing down there. ...Is there?",
  later: 'You looked at the ground when we met. I thought you were being shy.',
  laterIn: 'landmark',
  likes: 'glass',
  keepsake: 'ks-observatory',
  // the hilltop is healed by day: its scene waits for dusk (Vega stays home meanwhile), then the glow-worms light up
  beforeHeal: async (t) => {
    const f = await dayAt(t, 0.3);
    t.log(`patch: the hilltop healed at ${f} of the day (daylight)`);
  },
  patchWait: async (t) => {
    await t.page.waitForFunction(() => window.solarbloom.story.runner.waitingOn?.blocker === 'daylight', null, { timeout: 30_000 }).catch(() => {});
    await t.settle(1500);
    const w = await t.run(() => ({ waiting: window.solarbloom.story.runner.waitingOn ?? null, playing: window.solarbloom.story.playing }));
    const g = await worms(t);
    t.log(`patch: by day the scene waits (${JSON.stringify(w)}); the glow-worms ${JSON.stringify(g)}`);
    t.expect(w.waiting?.blocker === 'daylight' && !w.playing, `patch: in daylight the scene should wait for dusk (${JSON.stringify(w)})`);
    t.expect(g.level === 0, `patch: no glow-worms lit by day (${JSON.stringify(g)})`);
    await t.shot('patch-day-waiting');
    const f = await dayAt(t, 0.69);
    // (the Keeper's walk over is timed from dusk)
    await t.run(() => (window.__simT0 = window.solarbloom.sim.time));
    t.log(`patch: dusk now (${f} of the day)`);
  },
  patchStart: async (t, label) => {
    await t.page.waitForFunction(() => window.solarbloom.storyWorld.glowWorms.level >= 1, null, { timeout: 10_000 }).catch(() => {});
    await t.settle(600);
    const g = await worms(t);
    t.log(`${label}: the glow-worms at the first line: ${JSON.stringify(g)}`);
    t.expect(g.dusk && g.level >= 1, `${label}: it should be dusk, the glow-worms lit (${JSON.stringify(g)})`);
    t.expect(g.seen >= 8, `${label}: the glow-worms in the grass should be on screen, over the box (${JSON.stringify(g)})`);
    await t.shot(`${label}-glow-worms`);
  },
  // the observatory waking: its dome rolls open, then the telescope rises and swings down onto the island
  atWake: async (t) => {
    let last = -1;
    for (const [ms, name] of [[900, 'dome-opening'], [1300, 'telescope-rising'], [2600, 'telescope-on-island']]) {
      await t.settle(ms);
      const d = await dome(t);
      t.log(`landmark: the dome at ${name}: ${JSON.stringify(d)}`);
      t.expect(!!d && d.ok && d.level >= last, `landmark: the dome should be drawn apart, and only ever open further (${JSON.stringify(d)})`);
      last = d?.level ?? last;
      await t.shot(`landmark-${name}`);
    }
    await t.page.waitForFunction(() => window.solarbloom.machines.observatoryDome?.level >= 1, null, { timeout: 10_000 }).catch(() => {});
    const d = await dome(t);
    t.log(`landmark: the telescope once the dome is open: ${JSON.stringify(d)}`);
    t.expect(d?.level === 1 && d.down < 0 && d.toward > 0.8, `landmark: the telescope should point down, out over the island (${JSON.stringify(d)})`);
  },
  acts: {
    // the reply: Bloombot looks down at the ground by Vega's feet
    meet: [
      {
        after: /^I spent years looking/,
        run: async (t, label) => {
          await t.settle(900);
          await t.shot(`${label}-looks-down`);
        },
      },
    ],
    // Bloombot holds the Star Lens up and squints through it at Vega
    landmark: [
      {
        after: /the same way you dig a rubble pile\.$/,
        run: async (t, label) => {
          await t.settle(700);
          const h = await t.run(() => {
            const it = window.solarbloom.actors?.heldItem;
            return it ? { model: it.model, holder: it.holder, up: +(it.at.y - window.solarbloom.bot.world()[1]).toFixed(2) } : null;
          });
          t.log(`${label}: the lens held up: ${JSON.stringify(h)}`);
          t.expect(h?.model === 'star-lens' && h.holder === 'bloombot', `${label}: Bloombot should hold the Star Lens (${JSON.stringify(h)})`);
          await t.shot(`${label}-lens-up`);
        },
      },
    ],
    // Bloombot sets the orrery spinning, and watches it
    friends: [
      {
        after: /Give it a spin\.$/,
        run: async (t, label) => {
          await t.page.waitForFunction(() => (window.solarbloom.actors?.heldItem?.spun ?? 0) > 60, null, { timeout: 6000 }).catch(() => {});
          const a = await t.run(() => window.solarbloom.actors?.heldItem?.spun ?? null);
          await t.settle(300);
          const b = await t.run(() => window.solarbloom.actors?.heldItem?.spun ?? null);
          t.log(`${label}: the orrery's top turned ${a}° then ${b}°`);
          t.expect(a !== null && b !== null && b > a && a > 60, `${label}: the orrery's planets should be spinning (${a}°, then ${b}°)`);
          await t.shot(`${label}-orrery-spinning`);
        },
      },
    ],
  },
  things: {
    patch: [
      { at: /^There are glow-worms in the grass/, spot: 'patch', name: 'glow-worms-line' },
      { at: /^To wake the observatory/, spot: 'landmark', name: 'observatory-line' },
    ],
    landmark: [{ at: /^I've had the telescope/, spot: 'landmark', name: 'telescope-line' }],
  },
  shot: 'patch',
  firstLine: {
    meet: 'Is it day already?',
    patch: 'There are glow-worms in the grass.',
    landmark: "I've had the telescope",
    friends: 'A present?',
  },
});

// #981 (script 47): the buried boxes the Star Lens marks on the map: one dug up like a rubble pile, a held press
region.checks['Vega: a buried box the Star Lens marks digs up like a rubble pile'] = async (t) => {
  await dayAt(t, 0.3); // (by day, to see it)
  const box = await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const c = s.keepers.region('vega').caches[0];
    // open ground beside it, to stand on and face it
    const side = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dz]) => g.bot.walker.walkable('g', c.x + dx, c.z + dz));
    g.bot.teleport('g', c.x + side[0] + 0.5, c.z + side[1] + 0.5);
    g.bot.faceToward(c.x + 0.5, c.z + 0.5);
    return { id: c.id, x: c.x, z: c.z, lens: s.landmarks.has('starLens'), there: !!s.moves.boxAt(c.x, c.z) };
  });
  t.log(`a buried box at (${box.x}, ${box.z}): ${JSON.stringify(box)}`);
  t.expect(box.lens, 'Bloombot should have the Star Lens by now');
  t.expect(box.there, `the box should be in the ground, unopened (${JSON.stringify(box)})`);
  await t.settle(800);
  const prompt = await t.run(() => document.querySelector('#interact-prompt, .interact-prompt, [data-prompt]')?.textContent ?? '');
  t.log(`the prompt in front of it: "${prompt.trim()}"`);
  await t.shot('buried-box');
  // a held press, as for a rubble pile
  await t.page.keyboard.down('e');
  await t.page.waitForFunction((id) => window.solarbloom.sim.state.salvage.caches.includes(id), box.id, { timeout: 10_000 }).catch(() => {});
  await t.page.keyboard.up('e');
  const dug = await t.run((id) => ({ opened: window.solarbloom.sim.state.salvage.caches.includes(id), toast: document.querySelector('.toast, #toast, .hud-toast')?.textContent ?? '' }), box.id);
  t.log(`dug up: ${JSON.stringify(dug)}`);
  t.expect(dug.opened, `holding the press should dig the box up (${JSON.stringify(dug)})`);
  await t.settle(500);
  await t.shot('buried-box-dug');
};

export default region;
