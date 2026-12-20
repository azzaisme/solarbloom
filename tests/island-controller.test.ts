import { it, expect } from 'vitest';
import { GROUND, createInitialState } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { rampAt } from '../src/core/Height';
import { TUNING } from '../src/data/tuning';
import { BOT, Walker, spawnPose } from '../src/gameplay/Walker';
import { Sim } from '../src/gameplay/Sim';
import { Cozy } from '../src/gameplay/Cozy';
import { walkCost } from '../src/gameplay/Advisor';
import { openIsland } from './helpers';

function island(seed = 7) {
  const state = createInitialState(seed);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
}

it('keeps the spawn clear and walks from the landing to the two passages and park', () => {
  for (const seed of [7, 21, 52]) {
    const s = island(seed),
      walker = new Walker(s);
    const start = spawnPose(s, walker);
    expect(walker.fits(GROUND, start.x, start.z)).toBe(true);
    expect(walker.front(start)).toEqual({ x: 8, z: 44 });
    const costs = walker.costsFrom(GROUND, start.x, start.z);
    expect(costs.size).toBeGreaterThan(250);
    for (let i = 0; i < 8; i++) {
      const p = { ...start };
      const angle = (i * Math.PI) / 4;
      for (let j = 0; j < 16; j++) {
        walker.move(
          p,
          BOT.sprint * TUNING.maxFrameDt * Math.sin(angle),
          BOT.sprint * TUNING.maxFrameDt * Math.cos(angle),
        );
        expect(walker.fits(GROUND, p.x, p.z)).toBe(true);
      }
    }
    const times = [];
    for (const [x, z] of [
      [4, 38],
      [11, 38],
      [8, 12],
    ]) {
      const p = { ...start };
      const route = walker.path(GROUND, p.x, p.z, (a, b) => a === x && b === z, { x, z })!;
      let seconds = 0;
      for (const to of route) {
        const dx = to.x - p.x,
          dz = to.z - p.z;
        const length = Math.hypot(dx, dz);
        seconds += length / (BOT.walk * (walker.wading(p) ? BOT.wade : 1));
        walker.move(p, dx, dz);
        expect(Math.hypot(to.x - p.x, to.z - p.z)).toBeLessThan(1e-6);
      }
      times.push(Number(seconds.toFixed(2)));
    }
    expect(times).toEqual([3.55, 4.62, 13.24]);
    console.log('spawn', seed, costs.size, times);
  }
});

it('sprints onto and off both ends of island slopes without a jump', () => {
  const s = openIsland(island()),
    walker = new Walker(s);
  const flights = new Set<string>(),
    crossed = new Set<string>();
  const occupied: string[] = [];
  let lanes = 0;
  for (let z = -96; z <= 111; z++)
    for (let x = -96; x <= 111; x++) {
      const h = rampAt(x, z, ISLAND_GEN);
      if (!h || h.i !== 0) continue;
      flights.add(h.key);
      const dx = h.ramp.dir === 'e' ? 1 : 0,
        dz = dx - 1;
      const ends = [-1, h.n].map((i) => ({ x: x + dx * i, z: z + dz * i }));
      const solid = ends.find((t) => !walker.walkable(GROUND, t.x, t.z));
      if (solid) {
        // The crate, Keepers and landmark footprints occupy some outer
        // lanes. They must block that lane but never the whole flight.
        const t = s.grid.get(GROUND, solid.x, solid.z)!;
        occupied.push(t.prop ?? s.machine(t.occupantId!)!.type);
        const sign = solid === ends[0] ? -1 : 1;
        const p = { roofId: GROUND, x: solid.x + 0.5 - dx * sign, z: solid.z + 0.5 - dz * sign, facing: 0 };
        expect(walker.move(p, dx * sign, dz * sign)).toBeLessThan(0.5);
        continue;
      }
      const p = { roofId: GROUND, x: ends[0].x + 0.5, z: ends[0].z + 0.5, facing: 0 };
      const distance = h.n + 1;
      for (const sign of [1, -1]) {
        let moved = 0;
        while (moved < distance - 1e-6) {
          const step = Math.min(BOT.sprint * TUNING.maxFrameDt, distance - moved);
          const actual = walker.move(p, dx * step * sign, dz * step * sign);
          expect(actual, h.key).toBeCloseTo(step, 6);
          expect(walker.fits(GROUND, p.x, p.z)).toBe(true);
          moved += actual;
        }
      }
      crossed.add(h.key);
      lanes++;
    }
  console.log({ flights: flights.size, lanes, occupied });
  expect(crossed).toEqual(flights);
  expect(lanes).toBeGreaterThanOrEqual(133);
  expect(occupied.sort()).toEqual([
    'core',
    'core',
    'keeper:pylon',
    'pile:cb-s6',
    'pile:mr-c9',
    'pile:mr-s5',
    'pile:sw-s1',
    'works:oldMarket',
  ]);
});

it('reaches the same crate face at 30, 60, 144 Hz and after a hitch', () => {
  const s = island(),
    walker = new Walker(s);
  const stopped = [1 / 30, 1 / 60, 1 / 144, TUNING.maxFrameDt].map((dt) => {
    const p = spawnPose(s, walker);
    for (let t = 0; t < 1; t += dt) walker.move(p, 0, -BOT.sprint * dt);
    expect(walker.fits(GROUND, p.x, p.z)).toBe(true);
    return p.z;
  });
  console.log({ stopped });
  for (const z of stopped) expect(z).toBeCloseTo(45 + BOT.radius, 2);
});

it('a chosen orchard blocks all walkers, and clearing it reopens the path', () => {
  const s = island(1234),
    cozy = new Cozy(s),
    walker = new Walker(s);
  const spot = cozy.spots('park')[0];
  for (const t of s.grid.footprint(GROUND, spot.x, spot.z, spot.size)) {
    t!.ground = 'restored';
    s.grid.touch(t!);
  }
  expect(cozy.choose(spot.id, 'meadow')).toBeUndefined();
  const { x, z } = spot;
  expect(walker.walkable(GROUND, x, z)).toBe(true);
  expect(cozy.choose(spot.id, 'orchard')).toBeUndefined();
  expect(cozy.solidAt(GROUND, x, z)).toBe(true);
  expect(walker.walkable(GROUND, x, z)).toBe(false);
  expect(cozy.choose(spot.id, undefined)).toBeUndefined();
  expect(walker.walkable(GROUND, x, z)).toBe(true);
});

it('a goal one cell across a cliff is a long walk, even for the advisor', () => {
  const sim = openIsland(island());
  sim.bot = { roofId: GROUND, x: 57.5, z: -58.5 };
  expect(walkCost(sim, 58, -59)).toBeGreaterThan(10);
});

it('only routes to repaired park benches and chooses reachable seats over those across water', () => {
  const sim = island();
  sim.bot = { roofId: GROUND, x: 2.5, z: 6.5 };
  const b = sim.rest.benchAt(3, 6)!;
  expect(sim.advisor.restSpot().name).not.toBe('the bench');
  sim.inventory.add('scrap', 10);
  expect(sim.rest.mend(b)).toBeUndefined();
  expect(sim.advisor.restSpot()).toMatchObject({ x: 3, z: 6, name: 'the bench' });

  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  state.cozy = { decor: { [`${GROUND}|-6|42`]: 'bench', [`${GROUND}|8|24`]: 'bench@1' } };
  const shore = new Sim(state);
  shore.bot = { roofId: GROUND, x: 8.5, z: 45.5 };
  expect(walkCost(shore, -6, 42)).toBeUndefined();
  expect(shore.advisor.restSpot()).toMatchObject({ x: 8, z: 24, name: 'the bench' });
});

it('refreshes the walking map while stationary when building and clearing obstacles', () => {
  const sim = island();
  const walker = new Walker(sim);
  sim.bot = spawnPose(sim, walker);
  const before = walkCost(sim, 11, 38)!;
  expect(before).toBeGreaterThan(0);
  // The crate blocks the north side. Close the three remaining ways out.
  const fixtures = [[7, 45], [9, 45], [8, 46]].map(([x, z]) => {
    const t = sim.grid.get(GROUND, x, z)!;
    const machine = { ...sim.areas.landmark('park')!, id: sim.newId('m'), x, z, size: 1 };
    sim.grid.indexMachine(machine);
    t.occupantId = machine.id;
    return { t, machine };
  });
  expect(walkCost(sim, 11, 38)).toBeUndefined();
  for (const { t, machine } of fixtures) {
    t.occupantId = undefined;
    sim.grid.unindexMachine(machine);
  }
  expect(walkCost(sim, 11, 38)).toBe(before);
});
