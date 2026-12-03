// #784: charging, in the real built game. The player must SEE Bloombot charging, whatever it charges from: a bench
// (the Charge meter stays on screen while the rest of the HUD fades, glows and rises 2 a second, sparkles rise, the
// chip reads "Charging up"), standing still by the fountain (a slower trickle), a snack (+25) and a powered Charger
// (the fastest; with no sun it says it waits for sunshine; with no Solar Panel at all, to build one beside it).
// Converted from charging.e2e.mjs.
import { stepUntil, until } from '../lib/bot.mjs';

export default {
  topic: 'charging',
  about: 'Bloombot charges on a bench, by the fountain, from a snack and at a Charger, and the screen shows it each time.',
  areas: ['bot', 'hud', 'power'],
  query: 'gfx=low',
  settings: { hints: false },
  quiet: true,
  checks: {
    // ── a bench ──
    'facing the old bench, E mends it': async (t) => {
      await t.run(() => window.solarbloom.sim.inventory.add('scrap', 3));
      await before(t, 10, 6);
      t.expect(await until(t, () => /Mend/.test(document.getElementById('prompt')?.innerText ?? '')), 'facing the old bench, the prompt does not offer to mend it');
      await key(t, 'KeyE');
      t.expect(await until(t, () => /Sit on/.test(document.getElementById('prompt')?.innerText ?? '')), 'after E, the prompt does not offer to sit on the bench');
    },
    'E on the mended bench sits Bloombot down': async (t) => {
      await sitOnBench(t);
      t.expect(await t.run(() => window.solarbloom.sim.rest.sitting?.kind === 'bench'), 'Bloombot is not sitting on the bench');
      await standUp(t);
    },
    'on the bench the rest of the HUD fades but the Charge meter stays': async (t) => {
      await sitOnBench(t);
      await until(t, () => document.body.classList.contains('resting'), undefined, 5_000);
      const s = await look(t);
      t.expect(s.resting, 'sitting, the calm view did not come (the rest of the HUD stays)');
      t.expect(s.meter, `the Charge meter is not on screen (${s.pct})`);
      await standUp(t);
    },
    'the meter glows and the chip reads "Charging up" on the bench': async (t) => {
      await sitOnBench(t);
      await until(t, () => document.getElementById('chargeRow')?.classList.contains('charging') && /Charging up/.test(document.getElementById('tallyText')?.textContent ?? ''), undefined, 5_000);
      const s = await look(t);
      t.expect(s.from === 'bench' && s.glow, `the meter does not glow while the bench charges Bloombot (from ${s.from}, glow ${s.glow})`);
      t.expect(/Charging up/.test(s.chip), `the chip reads "${s.chip}"`);
      await standUp(t);
    },
    'sparkles rise from Bloombot on the bench': async (t) => {
      await sitOnBench(t);
      t.expect(await sawSparkles(t), 'no sparkles rose from Bloombot on the bench');
      await standUp(t);
    },
    'the bench gives 2 Charge a second and the meter visibly rises': async (t) => {
      const bench = await benchRate(t);
      t.expect(bench > 1.8 && bench < 2.2, `the bench gives ${bench.toFixed(2)} Charge a second`);
      await sitOnBench(t);
      const p0 = Number((await look(t)).pct.replace(/\D/g, ''));
      await t.step(3);
      const ok = await until(t, (p) => Number(document.querySelector('#chargeRow .pct').textContent.replace(/\D/g, '')) >= p + 3, p0);
      const s = await look(t);
      t.expect(ok, `the meter did not visibly rise (${p0}% → ${s.pct})`);
      await t.run(() => window.solarbloom.camera.jumpZoom(6));
      await t.settle(300);
      await t.shot('bench-charging');
      await standUp(t);
    },
    'E stands Bloombot up from the bench': async (t) => {
      await sitOnBench(t);
      await key(t, 'KeyE');
      t.expect(await until(t, () => !window.solarbloom.sim.rest.sitting), 'E did not stand Bloombot up');
    },

    // ── the fountain ──
    'standing still beside the fountain charges Bloombot': async (t) => {
      const home = await byFountain(t);
      t.expect(home.at, 'Bloombot is not beside the fountain');
      t.expect(home.charging, 'standing still a moment by the fountain, nothing charges Bloombot');
    },
    'the meter glows and the chip reads "Charging up" by the fountain': async (t) => {
      await byFountain(t);
      await until(t, () => document.getElementById('chargeRow')?.classList.contains('charging') && /Charging up/.test(document.getElementById('tallyText')?.textContent ?? ''), undefined, 5_000);
      const s = await look(t);
      t.expect(s.meter && s.glow, `the meter does not glow by the fountain (shown ${s.meter}, glow ${s.glow})`);
      t.expect(/Charging up/.test(s.chip), `the chip reads "${s.chip}"`);
    },
    'sparkles rise from Bloombot by the fountain': async (t) => {
      await byFountain(t);
      t.expect(await sawSparkles(t), 'no sparkles rose from Bloombot by the fountain');
    },
    'the fountain gives 1 Charge a second, slower than the bench': async (t) => {
      const { rate: fountain, still0, still1 } = await fountainRate(t);
      t.expect(still1 > still0, `Bloombot did not stand still the whole time it was measured (${still0.toFixed(1)} s → ${still1.toFixed(1)} s)`);
      const bench = await benchRate(t);
      t.expect(fountain > 0.85 && fountain < 1.15 && fountain < bench, `the fountain gives ${fountain.toFixed(2)} a second (the bench ${bench.toFixed(2)})`);
      await byFountain(t);
      await t.run(() => (window.solarbloom.zoomStep = 0));
      await t.settle(800);
      await t.shot('fountain-charging');
    },

    // ── a snack ──
    'away from the fountain, the Eat key eats some Food': async (t) => {
      await readyToEat(t);
      t.expect(!(await t.run(() => window.solarbloom.sim.charge.atHome())), 'Bloombot is still by the fountain');
      await key(t, 'KeyF');
      t.expect(await until(t, () => window.solarbloom.sim.charge.eating?.id === 'food'), 'the Eat key did not eat Food');
      await stepUntil(t, () => !window.solarbloom.sim.charge.eating, undefined, { max: 30 });
    },
    'the meter glows while eating': async (t) => {
      await readyToEat(t);
      await key(t, 'KeyF');
      await until(t, () => window.solarbloom.sim.charge.eating?.id === 'food');
      await until(t, () => document.getElementById('chargeRow')?.classList.contains('charging'), undefined, 3_000);
      const s = await look(t);
      t.expect(s.glow, 'the meter does not glow while eating');
      await t.shot('eating');
      await stepUntil(t, () => !window.solarbloom.sim.charge.eating, undefined, { max: 30 });
    },
    'one Food gives 25 Charge': async (t) => {
      await readyToEat(t);
      const v0 = (await look(t)).v;
      await key(t, 'KeyF');
      t.expect(await until(t, () => window.solarbloom.sim.charge.eating?.id === 'food'), 'the Eat key did not eat Food');
      await stepUntil(t, () => !window.solarbloom.sim.charge.eating, undefined, { max: 30 });
      const ate = (await look(t)).v - v0;
      t.expect(ate > 24 && ate < 26.5, `one Food gave ${ate.toFixed(1)} Charge`);
    },

    // ── a powered Charger ──
    'facing a Charger, the prompt offers to meditate': async (t) => {
      const c = await charger(t, 'lit');
      await before(t, c.x, c.z);
      t.expect(await until(t, () => /Meditate/.test(document.getElementById('prompt')?.innerText ?? '')), 'facing the Charger, the prompt does not offer to meditate');
    },
    'E at the Charger sets Bloombot meditating': async (t) => {
      await meditate(t, 'lit');
      t.expect(await t.run(() => window.solarbloom.sim.rest.sitting?.kind === 'charger'), 'Bloombot is not meditating at the Charger');
      await standUp(t);
    },
    'a Charger with Solar Panels in the sun charges Bloombot': async (t) => {
      await meditate(t, 'lit');
      await t.run(() => (window.solarbloom.sim.state.charge.value = 10));
      t.expect(await until(t, () => window.solarbloom.sim.charge.chargingFrom === 'charger'), 'the powered Charger does not charge Bloombot');
      await standUp(t);
    },
    'at the Charger the meter stays, glows, and the chip reads "Charging up"': async (t) => {
      await meditate(t, 'lit');
      await t.run(() => (window.solarbloom.sim.state.charge.value = 10));
      await until(t, () => window.solarbloom.sim.charge.chargingFrom === 'charger' && document.getElementById('chargeRow')?.classList.contains('charging') && /Charging up/.test(document.getElementById('tallyText')?.textContent ?? ''), undefined, 5_000);
      const s = await look(t);
      t.expect(s.meter && s.glow && /Charging up/.test(s.chip), `the meter shown ${s.meter}, glowing ${s.glow}, the chip reads "${s.chip}"`);
      await t.run(() => window.solarbloom.camera.jumpZoom(6));
      await t.settle(300);
      await t.shot('charger-charging');
      await standUp(t);
    },
    'sparkles rise from Bloombot at the Charger': async (t) => {
      await meditate(t, 'lit');
      await t.run(() => (window.solarbloom.sim.state.charge.value = 10));
      t.expect(await sawSparkles(t), 'no sparkles rose from Bloombot at the Charger');
      await standUp(t);
    },
    'the Charger is the fastest: Charger, then bench, then fountain': async (t) => {
      const charger = await chargerRate(t);
      const bench = await benchRate(t);
      const { rate: fountain } = await fountainRate(t);
      t.expect(charger > bench * 4, `the Charger gives ${charger.toFixed(2)} a second, not over 4 times the bench's ${bench.toFixed(2)}`);
      t.expect(charger > bench && bench > fountain, `the order is wrong: Charger ${charger.toFixed(2)}, bench ${bench.toFixed(2)}, fountain ${fountain.toFixed(2)}`);
    },
    'with no sun on its panels the Charger stops and says it waits for sunshine': async (t) => {
      await meditate(t, 'lit');
      await t.run(() => {
        const sim = window.solarbloom.sim;
        sim.power.skyOverride = () => ({ sun: 0, solar: 0, cloudy: false, wind: 0, dark: 1 });
        sim.state.charge.value = 10;
      });
      t.expect(await until(t, () => !window.solarbloom.sim.charge.chargingFrom), 'with no sun on its panels, the Charger still charges');
      t.expect(await until(t, () => /waiting for sunshine/.test(document.getElementById('tallyText')?.textContent ?? '')), `the chip reads "${(await look(t)).chip}", not that it waits for sunshine`);
      await until(t, () => !document.getElementById('chargeRow')?.classList.contains('charging'), undefined, 3_000);
      t.expect(!(await look(t)).glow, 'the meter still glows');
      await t.shot('charger-no-sun');
      await t.run(() => (window.solarbloom.sim.power.skyOverride = () => ({ sun: 1, solar: 1, cloudy: false, wind: 0, dark: 0 })));
      await standUp(t);
    },

    // ── a Charger with no Solar Panel at all ──
    'facing a Charger with no Solar Panel, the prompt offers to meditate': async (t) => {
      const c = await charger(t, 'lone');
      await before(t, c.x, c.z);
      t.expect(await until(t, () => /Meditate/.test(document.getElementById('prompt')?.innerText ?? '')), 'facing the lone Charger, the prompt does not offer to meditate');
    },
    'E at a Charger with no Solar Panel sets Bloombot meditating': async (t) => {
      await meditate(t, 'lone');
      t.expect(await t.run(() => window.solarbloom.sim.rest.sitting?.kind === 'charger'), 'Bloombot is not meditating at the lone Charger');
      await standUp(t);
    },
    'a Charger with no Solar Panel says to build one beside it, and charges nothing': async (t) => {
      const c = await meditate(t, 'lone');
      await t.run(() => (window.solarbloom.sim.state.charge.value = 10));
      t.expect(await until(t, () => /needs a Solar Panel right beside it/.test(document.getElementById('tallyText')?.textContent ?? '')), `the chip reads "${(await look(t)).chip}", not that the Charger needs a Solar Panel beside it`);
      const s = await look(t);
      t.expect(!s.glow && !s.from, `something charges Bloombot there (from ${s.from}, glow ${s.glow})`);
      t.expect(await t.run((id) => window.solarbloom.sim.power.networkOf(window.solarbloom.sim.machine(id))?.sources.length === 0, c.id), 'a Solar Panel or other source shares its line');
      await t.run(() => window.solarbloom.camera.jumpZoom(6));
      await t.settle(300);
      await t.shot('charger-no-panel');
      await standUp(t);
    },
  },
};

/** The sim's clock, the charge, where it comes from, and what the screen shows of it. */
const look = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const row = document.getElementById('chargeRow');
    const res = document.getElementById('res');
    const tally = document.getElementById('tally');
    const shown = (el) => !!el && !el.hidden && Number(getComputedStyle(el).opacity) > 0.5 && el.getBoundingClientRect().width > 0;
    const bot = g.bot.seat ?? g.bot.pose;
    const sparkles = g.vfx.particles.filter((p) => p.active && p.glow >= 1 && Math.hypot(p.x - bot.x, p.z - bot.z) < 1.2).length;
    return {
      t: g.sim.state.time,
      v: g.sim.charge.value(),
      from: g.sim.charge.chargingFrom ?? null,
      meter: shown(row) && shown(res),
      glow: row.classList.contains('charging'),
      pct: row.querySelector('.pct').textContent,
      chip: shown(tally) ? document.getElementById('tallyText').textContent : '',
      sparkles,
      resting: document.body.classList.contains('resting'),
    };
  });

/** The charge a second over `secs` of game time, run at once. */
async function rate(t, secs) {
  const a = await look(t);
  await t.step(secs);
  const b = await look(t);
  return (b.v - a.v) / (b.t - a.t);
}

/** Bloombot in front of a tile, facing it (from +z). */
const before = (t, x, z) =>
  t.run(({ x, z }) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z + 1);
    g.bot.pose.x = x + 0.5;
    g.bot.pose.z = z + 1.6;
    g.bot.pose.facing = Math.PI;
  }, { x, z });

/** A sparkle is short-lived: look a few times. */
async function sawSparkles(t) {
  for (let i = 0; i < 12; i++) {
    if ((await look(t)).sparkles > 0) return true;
    await t.settle(150);
  }
  return false;
}

async function key(t, code) {
  await t.page.keyboard.press(code);
  await t.settle(200);
}

/** Bloombot stands up if it is sitting or meditating. */
async function standUp(t) {
  if (!(await t.run(() => !!window.solarbloom.sim.rest.sitting))) return;
  await key(t, 'KeyE');
  await until(t, () => !window.solarbloom.sim.rest.sitting);
}

/** Bloombot sits on the old bench at (10, 6), mending it first if it needs it, from a charge of 20. */
async function sitOnBench(t) {
  await standUp(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    s.state.charge.value = 20;
    if (s.inventory.count('scrap') < 3) s.inventory.add('scrap', 3);
  });
  await before(t, 10, 6);
  await until(t, () => /Mend|Sit on/.test(document.getElementById('prompt')?.innerText ?? ''));
  if (await t.run(() => /Mend/.test(document.getElementById('prompt')?.innerText ?? ''))) {
    await key(t, 'KeyE');
    await until(t, () => /Sit on/.test(document.getElementById('prompt')?.innerText ?? ''));
  }
  await key(t, 'KeyE');
  if (!(await until(t, () => window.solarbloom.sim.rest.sitting?.kind === 'bench'))) t.fail('Bloombot did not sit on the bench');
  await until(t, () => window.solarbloom.sim.charge.chargingFrom === 'bench', undefined, 5_000);
}

/** The bench's charge a second (measured once per game). */
async function benchRate(t) {
  if (t.state.bench === undefined) {
    await sitOnBench(t);
    t.state.bench = await rate(t, 4);
    await standUp(t);
  }
  return t.state.bench;
}

/** Bloombot stands still beside the park's fountain from a charge of 20 until the fountain charges it. */
async function byFountain(t) {
  await standUp(t);
  const home = await t.run(() => {
    const g = window.solarbloom;
    const core = g.sim.state.machines.find((m) => m.type === 'core' && g.sim.areas.areaOf(m) === 'park');
    g.sim.state.charge.value = 20;
    g.bot.teleport('g', core.x + core.size + 1, core.z + 1);
    return { at: g.sim.charge.atHome(), t: g.sim.state.time };
  });
  // a frame or two so the game sees Bloombot where it now stands, then it stands still a moment
  await t.settle(100);
  const charging = !!(await stepUntil(t, (t0) => window.solarbloom.sim.state.time > t0 + 2 && window.solarbloom.sim.charge.chargingFrom === 'home', home.t, { max: 20, chunk: 0.25 }));
  await stepUntil(t, (t0) => window.solarbloom.sim.state.time > t0 + 3.5 && window.solarbloom.sim.charge.still > 1.5, home.t, { max: 20, chunk: 0.25 });
  return { at: home.at, charging };
}

/** The fountain's charge a second, and how long Bloombot had stood still before and after (measured once per game). */
async function fountainRate(t) {
  if (t.state.fountain === undefined) {
    await byFountain(t);
    const still0 = await t.run(() => window.solarbloom.sim.charge.still);
    const r = await rate(t, 4);
    const still1 = await t.run(() => window.solarbloom.sim.charge.still);
    t.state.fountain = { rate: r, still0, still1 };
  }
  return t.state.fountain;
}

/** Bloombot on open park ground away from the fountain, a charge of 20, and two Food in the backpack (nothing else). */
async function readyToEat(t) {
  await standUp(t);
  await t.run(() => {
    const g = window.solarbloom;
    g.bot.teleport('g', 3, 8); // open park ground by the west bench, out of the fountain's reach
    g.sim.state.charge.value = 20;
    const pack = g.sim.state.salvage.pack;
    for (const k of Object.keys(pack)) delete pack[k];
    pack.food = 2;
  });
  await t.run(() => (window.solarbloom.zoomStep = 0));
  await t.settle(300);
}

/**
 * A Charger in the park, set down once per game (the sun held on it): 'lit' has a Solar Panel either side; 'lone' has
 * none, a few tiles clear of every other machine, as near the fountain as that allows.
 */
async function charger(t, which) {
  return t.run((which) => {
    const g = window.solarbloom;
    const sim = g.sim;
    sim.power.skyOverride = () => ({ sun: 1, solar: 1, cloudy: false, wind: 0, dark: 0 });
    g.__chargers ??= {};
    if (g.__chargers[which]) return g.__chargers[which];
    const at = (x, z) => sim.grid.get('g', x, z);
    const free = (x, z, lvl) => {
      const tl = at(x, z);
      return !!tl && !tl.blocked && !tl.occupantId && !tl.prop && !tl.ramp && tl.feature !== 'water' && (tl.level ?? 0) === lvl;
    };
    const room = (tl) => [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 2]].every(([dx, dz]) => free(tl.x + dx, tl.z + dz, tl.level ?? 0));
    let spot;
    if (which === 'lit') spot = sim.areas.tiles('park').find((tl) => tl.x > 2 && tl.z > 2 && room(tl));
    else {
      // only touching machines share a line here (no poles yet)
      const far = (tl) => sim.state.machines.every((m) => Math.hypot(m.x + m.size / 2 - tl.x - 0.5, m.z + m.size / 2 - tl.z - 0.5) > 3.5);
      const core = sim.state.machines.find((m) => m.type === 'core' && sim.areas.areaOf(m) === 'park');
      spot = sim.areas
        .tiles('park')
        .filter((tl) => far(tl) && room(tl))
        .sort((a, b) => Math.hypot(a.x - core.x, a.z - core.z) - Math.hypot(b.x - core.x, b.z - core.z))[0];
    }
    const check = sim.build.check.bind(sim.build);
    const pay = sim.inventory.pay.bind(sim.inventory);
    sim.build.check = () => ({ ok: true, cost: {}, spotOk: true });
    sim.inventory.pay = () => true;
    const put = (type, x, z) => {
      const tl = sim.grid.get('g', x, z);
      tl.ground = 'restored';
      tl.blocked = false;
      tl.bloom = 1;
      tl.pollution = 0;
      sim.grid.touch(tl);
      return sim.build.place(type, 'g', x, z);
    };
    if (which === 'lit') {
      put('solar', spot.x - 1, spot.z);
      put('solar', spot.x + 1, spot.z);
    }
    const m = put('charger', spot.x, spot.z);
    sim.build.check = check;
    sim.inventory.pay = pay;
    return (g.__chargers[which] = { x: spot.x, z: spot.z, id: m.id });
  }, which);
}

/** Bloombot meditates at the Charger ('lit' or 'lone'). Returns the Charger. */
async function meditate(t, which) {
  await standUp(t);
  const c = await charger(t, which);
  await t.run(() => (window.solarbloom.sim.state.charge.value = 20));
  await before(t, c.x, c.z);
  await until(t, () => /Meditate/.test(document.getElementById('prompt')?.innerText ?? ''));
  await key(t, 'KeyE');
  if (!(await until(t, () => window.solarbloom.sim.rest.sitting?.kind === 'charger'))) t.fail(`Bloombot did not meditate at the ${which} Charger`);
  return c;
}

/** The powered Charger's charge a second (measured once per game). */
async function chargerRate(t) {
  if (t.state.charger === undefined) {
    await meditate(t, 'lit');
    await t.run(() => (window.solarbloom.sim.state.charge.value = 10));
    await until(t, () => window.solarbloom.sim.charge.chargingFrom === 'charger');
    t.state.charger = await rate(t, 2);
    await standUp(t);
  }
  return t.state.charger;
}
