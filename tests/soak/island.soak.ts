import { expect, it } from 'vitest';
import { SaveService } from '../../src/app/SaveService';
import { newGarden } from '../../src/app/NewGarden';
import { TUNING } from '../../src/data/tuning';
import { Sim } from '../../src/gameplay/Sim';
import { runOldCityBot } from '../oldcity-bot';

// Exercise the shipping map with real paths, salvage, restoration, building and decay.
const opening = () => runOldCityBot(7, 20, 'intro', { generation: newGarden(7).layers[0].gen });

it('plays a repeatable opening and runs the settlement for six hours across hourly reloads', async () => {
  const saver = new SaveService(undefined);
  const clock = SaveService.clock;
  SaveService.clock = () => 0;
  try {
    const report = opening();
    console.log(report.firsts, report.longestIdle);
    let sim = report.sim;
    expect(report.firsts.keeper).toBeDefined();
    expect(report.firsts.solar).toBeDefined();
    expect(saver.serialize(opening().sim.state) === saver.serialize(sim.state)).toBe(true);
    const start = sim.time;
    const times: number[] = [];
    for (let hour = 1; hour <= 6; hour++) {
      for (let i = 0; i < Math.round(3600 / TUNING.simStep); i++) {
        const before = performance.now();
        sim.tick(TUNING.simStep);
        times.push(performance.now() - before);
      }
      expect(sim.time).toBeCloseTo(start + hour * 3600, 3);
      const before = performance.now();
      const stored = await saver.serializeCompressed(sim.state);
      expect(performance.now() - before).toBeLessThan(400);
      expect(stored.length).toBeLessThan(6 * 1048576);
      const json = saver.serialize(sim.state);
      sim = new Sim(saver.deserialize(await SaveService.decode(stored))!);
      expect(saver.serialize(sim.state) === json).toBe(true);
      console.log({ hour, size: stored.length });
    }
    times.sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const p99 = times[Math.floor(times.length * 0.99)];
    const worst = times[times.length - 1];
    console.log({ mean, p99, worst });
    expect(mean).toBeLessThan(3);
    expect(p99).toBeLessThan(25);
    expect(worst).toBeLessThan(120);
    expect(process.memoryUsage().heapUsed).toBeLessThan(900 * 1048576);
  } finally {
    SaveService.clock = clock;
  }
}, 300000);
