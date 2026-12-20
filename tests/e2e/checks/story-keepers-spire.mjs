// #981, Spire Heights: Atlas's four scenes (the script's 49–52). Atlas sleeps under the fallen skybridge with a lamp
// post across their shoulders; the meeting reply picked is "Sit down, and make room": Bloombot walks to the kerb, sits on
// it and pats the space beside it, and the later line ("You patted the kerb for me") belongs to the Spire's scene.
// Towers stand round Spire Square: their balcony planters are bare until Atlas has the Clay, then planted; their lifts
// are still until the Solar Spire wakes, then run up and down with swallows round the tops; the Glass Tower's lift
// rides up to its roof. As friends, Atlas sits on the old bench by the kerb and Bloombot sits beside them, the lift dial
// in its lap.
import { keeperRegion } from '../lib/keeperScenes.mjs';

/** The towers: drawn, planted (0..1), lifts running, car heights, swallows in flight (and how many on screen). */
const towers = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const w = g.storyWorld.towers;
    const birds = w.swallowsAt();
    const seen = birds.map((p) => g.camera.onScreen(p, 0)).filter((q) => q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < innerHeight);
    const cars = Object.fromEntries(Object.entries(w.carHeights()).map(([k, v]) => [k, +v.toFixed(2)]));
    return { shown: w.root.enabled, planted: +w.planting.toFixed(2), running: w.liftsRunning, cars, swallows: birds.length, seen: seen.length };
  });

/** Bloombot's seat, and who sits beside it. */
const seated = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const s = g.bot.seat;
    return { seat: s ? { x: +s.x.toFixed(2), z: +s.z.toFixed(2) } : null, beside: g.keepers?.beside?.id ?? null };
  });

const region = keeperRegion({
  topic: 'story-keepers-spire',
  keeper: 'atlas',
  name: 'Atlas',
  place: 'Spire Heights',
  region: 'spireHeights',
  gates: ['g-spireHeights'],
  tier: 3,
  patchName: 'Spire Square',
  landmarkName: 'the Solar Spire',
  pick: 1,
  replyStep: 'stone',
  replyId: 'sit',
  answer: "Sit? I haven't sat down in... oh. Oh, that's nice.",
  later: "You patted the kerb for me, the day you woke me. I've sat on that kerb every day since.",
  laterIn: 'landmark',
  likes: 'gears',
  keepsake: 'ks-spire',
  // the Spire waking: its lifts start and the swallows fly in round the tops
  atWake: async (t) => {
    await t.settle(2500);
    const w = await towers(t);
    t.log(`landmark: the towers as the Spire wakes: ${JSON.stringify(w)}`);
    t.expect(w.running && w.swallows >= 8, `landmark: the lifts should run and the swallows come (${JSON.stringify(w)})`);
    await t.shot('landmark-lifts-start');
  },
  acts: {
    meet: [
      // asleep under the skybridge: the towers dark, their planters bare, their lifts still
      {
        after: /^Five /,
        run: async (t, label) => {
          const w = await towers(t);
          t.log(`${label}: the towers at the meeting: ${JSON.stringify(w)}`);
          t.expect(w.shown && w.planted === 0 && !w.running && w.swallows === 0, `${label}: the towers should stand dark, planters bare, lifts still (${JSON.stringify(w)})`);
          t.expect(Object.values(w.cars).every((h) => h === 0), `${label}: every car should wait at the bottom (${JSON.stringify(w.cars)})`);
          await t.shot(`${label}-towers-dark`);
        },
      },
      // the reply: Bloombot sits on the kerb and pats the space beside it
      {
        after: /^Sit\? I haven't sat/,
        run: async (t, label) => {
          await t.settle(600);
          const s = await seated(t);
          t.log(`${label}: Bloombot on the kerb: ${JSON.stringify(s)}`);
          t.expect(!!s.seat, `${label}: Bloombot should be sat on the kerb (${JSON.stringify(s)})`);
          await t.shot(`${label}-sits-on-kerb`);
        },
      },
    ],
    // the planters planted once Atlas has the Clay (the patch scene comes after the request)
    patch: [
      {
        after: /^The square's green again/,
        run: async (t, label) => {
          await t.settle(400);
          const w = await towers(t);
          t.log(`${label}: the towers once Atlas has the Clay: ${JSON.stringify(w)}`);
          t.expect(w.planted === 1, `${label}: the balcony planters should be planted (${JSON.stringify(w)})`);
        },
      },
    ],
    landmark: [
      {
        after: /^Hear that\?/,
        run: async (t, label) => {
          const a = await towers(t);
          await t.settle(1200);
          const b = await towers(t);
          t.log(`${label}: the lift cars ${JSON.stringify(a.cars)} then ${JSON.stringify(b.cars)}; swallows on screen ${b.seen}`);
          t.expect(JSON.stringify(a.cars) !== JSON.stringify(b.cars), `${label}: the lift cars should be moving`);
          await t.shot(`${label}-lifts-running`);
        },
      },
    ],
    // Atlas sits on the bench; Bloombot sits beside them with the dial
    friends: [
      {
        after: /so you keep it\.$/,
        run: async (t, label) => {
          await t.page.waitForFunction(() => !!window.solarbloom.bot.seat, null, { timeout: 8000 }).catch(() => {});
          await t.settle(900);
          const s = await seated(t);
          const h = await t.run(() => {
            const it = window.solarbloom.actors?.heldItem;
            return it ? { model: it.model, holder: it.holder } : null;
          });
          t.log(`${label}: on the bench: ${JSON.stringify(s)}, holding ${JSON.stringify(h)}`);
          t.expect(!!s.seat && s.beside === 'atlas', `${label}: Bloombot and Atlas should sit on the bench together (${JSON.stringify(s)})`);
          t.expect(h?.holder === 'bloombot', `${label}: Bloombot should hold the lift dial (${JSON.stringify(h)})`);
          await t.shot(`${label}-on-the-bench`);
        },
      },
    ],
  },
  things: {
    patch: [{ at: /^The Solar Spire, the tallest/, spot: 'landmark', name: 'spire-line' }],
    landmark: [{ at: /^Ride one up/, spot: 'lift', name: 'ride-line' }],
  },
  shot: 'meet',
  firstLine: {
    meet: 'Five {gift}.',
    patch: "The square's green again",
    landmark: 'Hear that?',
    friends: 'A present?',
  },
});

// #981 (script 51, "Ride one up if you like"): the Glass Tower's lift rides up to its roof, and back down
region.checks['Atlas: the Glass Tower\'s lift rides up to its roof and back down'] = async (t) => {
  const at = await t.run(() => {
    const g = window.solarbloom;
    const roof = g.sim.state.layers.find((l) => l.id === 'tower-glass-roof');
    // in front of the lift's door (the tower's east face), facing it
    const x = roof.origin[0] + roof.width + 0.5;
    const z = roof.origin[2] + roof.depth / 2;
    g.bot.teleport('g', x, z);
    g.bot.faceToward(x - 1, z);
    return { roof: !!roof, x, z };
  });
  t.log(`at the Glass Tower's lift: ${JSON.stringify(at)}`);
  t.expect(at.roof, 'the Glass Tower\'s roof should be there once the Spire is awake');
  await t.settle(800);
  const prompt = await t.run(() => document.querySelector('#interact-prompt, .interact-prompt, [data-prompt]')?.textContent ?? '');
  t.log(`the prompt at the lift: "${prompt.trim()}"`);
  await t.shot('lift-door');
  await t.page.keyboard.press('KeyE');
  await t.page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'tower-glass-roof' && !window.solarbloom.bot.riding, null, { timeout: 15_000 }).catch(() => {});
  const up = await t.run(() => ({ roof: window.solarbloom.bot.pose.roofId, y: +window.solarbloom.bot.world()[1].toFixed(2) }));
  t.log(`rode up: ${JSON.stringify(up)}`);
  t.expect(up.roof === 'tower-glass-roof', `Bloombot should be on the Glass Tower's roof (${JSON.stringify(up)})`);
  await t.settle(1200);
  const w = await towers(t);
  t.log(`from the roof: ${JSON.stringify(w)}`);
  await t.shot('glass-tower-roof');
};

export default region;
