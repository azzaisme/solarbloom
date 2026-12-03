// #859 (epic #845): the Home's fireplace and reading nook. At the fire the real key sits Bloombot down on the hearth,
// Charge comes back at the fire's rate (twice that with Gable's Easy rest) and the real key stands it up; by night the
// fire lights its corner and its flames flicker; at the reading nook the real key opens the journal on the pages found.
import { atLeast, atLevel, HOUSE_SETTINGS, keyOf, press, reviewShot, stock, timeOfDay, visitPiece, walk } from '../lib/house.mjs';

const HOME = ['fireplace', 'nook'];
const prep = async (t) => {
  await stock(t.page);
  await t.run(() => (window.solarbloom.sim.state.salvage.pages = ['p-park-1', 'p-park-2'])); // two journal pages found, for the nook
  await timeOfDay(t.page, 0.4);
};

const sitting = (t) => t.run(() => window.solarbloom.sim.rest.sitting?.kind ?? null);

/** Bloombot sat by the Home's fire with the real key. */
async function sitByFire(t) {
  await atLeast(t, 4);
  if ((await sitting(t)) === 'fire') return;
  await visitPiece(t.page, 'fireplace');
  await press(t.page, await keyOf(t.page, 'interact'));
  await t.page.waitForFunction(() => window.solarbloom.sim.rest.sitting?.kind === 'fire', null, { timeout: 10_000, polling: 100 }).catch(() => {});
}
async function standUp(t) {
  if (!(await sitting(t))) return;
  await press(t.page, await keyOf(t.page, 'interact'));
  await t.page.waitForFunction(() => !window.solarbloom.sim.rest.sitting, null, { timeout: 10_000, polling: 100 }).catch(() => {});
}

/** Charge a second by the fire over `secs` of game time, from near empty (run now, not waited for). */
async function rate(t, secs) {
  const a = await t.run(() => {
    const s = window.solarbloom.sim;
    s.state.charge.value = 5;
    return { v: s.charge.value(), t: s.time };
  });
  await t.step(secs);
  const b = await t.run(() => ({ v: window.solarbloom.sim.charge.value(), t: window.solarbloom.sim.time, from: window.solarbloom.sim.charge.chargingFrom }));
  return { perSecond: (b.v - a.v) / (b.t - a.t), from: b.from };
}

/** Night, and the fire's light then (with the day's for comparison). */
async function night(t) {
  const day = await t.run(() => window.solarbloom.houseInside.fireLight());
  await timeOfDay(t.page, 0.9);
  await t.page.waitForFunction((d) => window.solarbloom.sim.clock.isNight() && window.solarbloom.houseInside.fireIntensity() > (d?.intensity ?? 0) * 1.5, day, { timeout: 15_000, polling: 100 }).catch(() => {});
  await t.settle(500);
  return day;
}

export default {
  topic: 'house-fireplace',
  about: "The Home's fireplace and reading nook: sitting by the fire for Charge, its light and flames at night, and the journal at the nook.",
  areas: ['house', 'bot'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = prep;
    await prep(t);
  },
  checks: {
    'the House has no fireplace or reading nook': async (t) => {
      await atLevel(t, 3);
      const has = await t.run((ids) => window.solarbloom.sim.house.furniture().filter((f) => ids.includes(f.id)).map((f) => f.id), HOME);
      t.expect(!has.length, `the House has ${has.join(', ')}`);
    },
    'the Home brings the fireplace and the reading nook, in the main room': async (t) => {
      await atLevel(t, 4);
      const pieces = await t.run((ids) => window.solarbloom.sim.house.furniture().filter((f) => ids.includes(f.id)).map((f) => `${f.id}@${f.x},${f.z}:${window.solarbloom.sim.house.roomAt(f.x, f.z)?.id}`), HOME);
      t.expect(pieces.length === 2 && pieces.every((p) => p.endsWith(':main')), pieces.join(' '));
      await reviewShot(t, '4-home-from-door');
    },
    'facing the fire offers to sit by it': async (t) => {
      await atLeast(t, 4);
      await standUp(t);
      const v = await visitPiece(t.page, 'fireplace');
      t.expect(v.ok && /Sit by the fire/.test(v.text), `at the fire: "${v.text}"`);
    },
    'the real key sits Bloombot down on the hearth': async (t) => {
      await standUp(t);
      await sitByFire(t);
      const sat = await t.run(() => ({ kind: window.solarbloom.sim.rest.sitting?.kind, x: window.solarbloom.bot.pose.x, z: window.solarbloom.bot.pose.z, f: window.solarbloom.sim.house.furniture().find((p) => p.id === 'fireplace') }));
      t.expect(sat.kind === 'fire' && Math.floor(sat.x) === sat.f.x + sat.f.w && sat.z >= sat.f.z && sat.z < sat.f.z + sat.f.d, `${sat.kind} at ${sat.x.toFixed(2)},${sat.z.toFixed(2)} (the fire at ${sat.f.x},${sat.f.z}, ${sat.f.w}×${sat.f.d})`);
      await t.settle(1000);
      await reviewShot(t, '4-by-the-fire');
    },
    'by the fire, Charge comes back at 3 a second': async (t) => {
      await sitByFire(t);
      const plain = await rate(t, 4);
      t.expect(Math.abs(plain.perSecond - 3) < 0.35 && plain.from === 'fire', `${plain.perSecond.toFixed(2)}/s, from ${plain.from}`);
    },
    'sitting by the fire, the prompt offers to stand up': async (t) => {
      await sitByFire(t);
      const p = await t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
      t.expect(/Stand up/.test(p), `sitting, the prompt says: "${p}"`);
    },
    "with Gable's Easy rest, Charge comes back by the fire twice as fast": async (t) => {
      await sitByFire(t);
      await t.run(() => (window.solarbloom.sim.state.salvage.keepers.gable = { step: 'request1' }));
      const gable = await rate(t, 3);
      await t.run(() => delete window.solarbloom.sim.state.salvage.keepers.gable);
      t.expect(Math.abs(gable.perSecond - 6) < 0.6, `${gable.perSecond.toFixed(2)}/s`);
    },
    'the real key stands Bloombot up again': async (t) => {
      await sitByFire(t);
      await press(t.page, await keyOf(t.page, 'interact'));
      await t.page.waitForFunction(() => !window.solarbloom.sim.rest.sitting, null, { timeout: 10_000, polling: 100 }).catch(() => {});
      t.expect(!(await sitting(t)), 'still sitting');
    },
    'by night the fire is the warmest light in its corner': async (t) => {
      await atLeast(t, 4);
      await standUp(t);
      const day = await night(t);
      const n = await t.run(() => ({ ...window.solarbloom.houseInside.fireLight(), isNight: window.solarbloom.sim.clock.isNight(), base: window.solarbloom.houseInside.fireIntensity() }));
      const f = await t.run(() => window.solarbloom.sim.house.furniture().find((p) => p.id === 'fireplace'));
      t.expect(!!day && n.on && n.isNight && n.base > day.intensity * 1.5 && Math.abs(n.x - (f.x + 0.63)) < 0.2 && n.z > f.z && n.z < f.z + f.d && n.range >= 4, `light at ${n.x?.toFixed(2)},${n.z?.toFixed(2)}, reach ${n.range}, by day ${day?.intensity.toFixed(2)}, by night ${n.base.toFixed(2)}`);
      await walk(t.page, f.x + 3, f.z + 1, f.x, f.z + 1);
      await reviewShot(t, '4-fire-night');
      await timeOfDay(t.page, 0.4);
    },
    "at night the fire's flames flicker, each tongue its own height": async (t) => {
      await atLeast(t, 4);
      await night(t);
      await sitByFire(t);
      await t.settle(1500);
      await reviewShot(t, '4-by-the-fire-night');
      const f1 = await t.run(() => window.solarbloom.houseInside.flames());
      await t.settle(400);
      const f2 = await t.run(() => window.solarbloom.houseInside.flames());
      t.expect(f1.length === 5 && f1.some((h, i) => Math.abs(h - f2[i]) > 0.005) && new Set(f1.map((h) => h.toFixed(3))).size > 3, `${f1.map((h) => h.toFixed(2)).join(', ')} → ${f2.map((h) => h.toFixed(2)).join(', ')}`);
      // a close look from the follow camera, Bloombot sitting by the fire
      await t.run(() => window.solarbloom.camera.zoomTo(window.solarbloom.camera.maxZoom));
      await t.settle(1500);
      await reviewShot(t, '4-fire-night-close');
      await standUp(t);
      await timeOfDay(t.page, 0.4);
    },
    'facing the reading nook offers to read': async (t) => {
      await atLeast(t, 4);
      await standUp(t);
      const v = await visitPiece(t.page, 'nook');
      t.expect(v.ok && /Read in the reading nook/.test(v.text), `at the nook: "${v.text}"`);
      await reviewShot(t, '4-nook');
    },
    'the real key at the reading nook opens the journal on the pages found': async (t) => {
      await atLeast(t, 4);
      await standUp(t);
      await visitPiece(t.page, 'nook');
      await press(t.page, await keyOf(t.page, 'interact'));
      await t.page.waitForSelector('#bpScreen.open', { timeout: 10_000 }).catch(() => {});
      const journal = await t.run(() => (document.querySelector('#bpScreen.open') ? document.querySelector('#bpScreen').innerText.replace(/\s+/g, ' ') : ''));
      const titles = await t.run(() => [...document.querySelectorAll('.bp-page:not(.unseen)')].map((b) => b.textContent));
      t.expect(/2 of \d+ pages found/.test(journal) && titles.length === 2 && /Page 1:/.test(journal), `pages: ${titles.join(' | ')}`);
      await t.shot('4-nook-journal');
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => !document.querySelector('#bpScreen.open'), null, { timeout: 5_000 }).catch(() => {});
    },
  },
};
