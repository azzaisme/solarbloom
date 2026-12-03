// The park's old drone sleeps on its old solar lamp in a new garden (the owner: "don't start with a drone already
// going"), until the player walks up to the lamp and wakes it with Interact. Converted from old-drone.e2e.mjs.
import { stepUntil, until } from '../lib/bot.mjs';

export default {
  topic: 'old-drone',
  about: 'The old drone sleeps on its lamp in a new garden until Bloombot wakes it with Interact, and stays awake after a reload.',
  areas: ['bot', 'drones'],
  settings: { hints: false },
  checks: {
    'in a new garden the old drone is asleep on its lamp': async (t) => {
      const s = await look(t);
      t.expect(s.asleep && s.status === 'asleep', `the old drone is ${s.status} (asleep: ${s.asleep})`);
    },
    'asleep, it does not follow Bloombot around': async (t) => {
      const s = await look(t);
      t.expect(s.asleep, 'the old drone was awake at the start');
      t.expect(s.companion !== s.oldId, `the drone keeping Bloombot company is the old one (${s.companion})`);
    },
    'asleep, it does no work at all': async (t) => {
      const a = await look(t);
      t.expect(a.asleep, 'the old drone was awake at the start');
      await t.step(30);
      const b = await look(t);
      t.expect(b.jobs === a.jobs, `it did ${b.jobs - a.jobs} jobs in 30 s of game time while asleep`);
    },
    'at the lamp the prompt reads "Wake the old drone"': async (t) => {
      await toLamp(t);
      const ok = await until(t, () => /Wake the old drone/.test(document.getElementById('prompt')?.innerText ?? ''));
      const prompt = await t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
      t.expect(ok && !/\{/.test(prompt), `the prompt at the lamp: "${prompt}"`);
      await t.shot('asleep-at-the-lamp');
    },
    'pressing Interact at the lamp wakes it': async (t) => {
      await wake(t);
      const s = await look(t);
      t.expect(!s.asleep, 'it is still asleep');
      await putBackToSleep(t);
    },
    'waking it shows a toast that says so': async (t) => {
      await wake(t);
      const ok = await until(t, () => [...document.querySelectorAll('.toast')].some((e) => /old drone wakes up/i.test(e.innerText)));
      const toast = await t.run(() => [...document.querySelectorAll('.toast')].map((e) => e.innerText).join(' | '));
      t.expect(ok && !/\{/.test(toast), `the toast: "${toast.slice(0, 120)}"`);
      await t.shot('woken');
      await putBackToSleep(t);
    },
    'woken, it starts tending the ground': async (t) => {
      await wake(t);
      const before = (await look(t)).jobs;
      await stepUntil(t, (n) => window.solarbloom.sim.state.stats.droneJobs > n, before, { max: 180 });
      const s = await look(t);
      t.expect(s.jobs > before, `it did no jobs in 3 minutes of game time (${s.jobs})`);
      await putBackToSleep(t);
    },
    'woken, it keeps Bloombot company': async (t) => {
      await wake(t);
      const ok = await until(t, () => {
        const g = window.solarbloom;
        return g.drones.companionId() === g.sim.state.drones.find((x) => x.old)?.id;
      });
      const s = await look(t);
      t.expect(ok, `the drone keeping Bloombot company is ${s.companion}, not the old one (${s.oldId})`);
      await putBackToSleep(t);
    },
    'the garden saves it awake, and a reload keeps it awake': async (t) => {
      await wake(t);
      await t.run(() => window.solarbloom.saveNow?.());
      const { waitForGame } = await import('../lib/start-game.mjs');
      await t.page.goto(`${t.base}/?slot=1`);
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause?.clear?.('blur'));
      const s = await look(t);
      t.expect(!s.asleep, 'after a reload it is asleep again');
      await putBackToSleep(t);
    },
  },
};

/** The old drone: asleep or not, its status, the jobs drones have done, and who keeps Bloombot company. */
const look = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const d = g.sim.state.drones.find((x) => x.old);
    return { asleep: g.sim.drones.oldAsleep, status: d && g.sim.drones.statusOf(d), jobs: g.sim.state.stats.droneJobs, companion: g.drones.companionId(), oldId: d?.id };
  });

/** Bloombot beside the old drone's lamp, facing it. */
async function toLamp(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const lamp = g.sim.machine(g.sim.drones.oldHomeId());
    const spots = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dz]) => [lamp.x + 0.5 + dx, lamp.z + 0.5 + dz]);
    const [x, z] = spots.find(([x, z]) => { const tl = g.sim.grid.get(lamp.roofId, Math.floor(x), Math.floor(z)); return tl && !tl.blocked && !tl.occupantId; }) ?? spots[0];
    g.bot.teleport(lamp.roofId, x, z);
    g.bot.faceToward(lamp.x + 0.5, lamp.z + 0.5);
  });
}

/** Walks up to the lamp and presses the player's Interact key, as a player wakes it. */
async function wake(t) {
  await toLamp(t);
  t.expect(await until(t, () => /Wake the old drone/.test(document.getElementById('prompt')?.innerText ?? '')), 'the prompt never offered to wake the old drone');
  const key = await t.run(() => window.solarbloom.bindings.keys.interact[0]);
  await t.page.keyboard.press(key.replace(/^Key/, ''));
  await until(t, () => !window.solarbloom.sim.drones.oldAsleep, undefined, 5_000);
}

/** Puts the old drone back to sleep on its lamp, so a later check starts from a new garden's drone. */
const putBackToSleep = (t) =>
  t.run(() => {
    // the drones' tick settles a sleeping old drone back on its lamp, idle
    const g = window.solarbloom;
    g.sim.state.oldDroneAwake = false;
    g.sim.advance(0.5);
  });
