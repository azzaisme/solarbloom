import { expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { openIsland } from './helpers';

it('powers a pump and irrigates a higher bench, cuts supply and reconnects after loading', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  let sim = openIsland(new Sim(state));
  sim.state.salvage!.keepers.sluice = { step: 'request1' };
  for (let x = 5; x < 20; x++)
    for (let z = -49; z <= -37; z++) {
      const t = sim.grid.get(GROUND, x, z)!;
      if (t.blocked) continue;
      t.ground = 'restored';
      t.pollution = 0;
      sim.grid.touch(t);
    }
  const pack = { ...sim.state.salvage!.pack };
  expect(sim.build.place('solar', GROUND, 10, -45)).toBeUndefined();
  expect(sim.state.salvage!.pack).toEqual(pack);
  const pump = sim.build.place('pump', GROUND, 8, -41)!;
  const panel = sim.build.place('solar', GROUND, 7, -42)!;
  const hub = sim.build.place('droneHub', GROUND, 5, -43)!;
  const planter = sim.build.place('planter', GROUND, 10, -48)!;
  expect([pump, panel, hub, planter].every(Boolean)).toBe(true);
  expect(sim.grid.get(GROUND, pump.x, pump.z)!.level).toBe(7);
  expect(sim.grid.get(GROUND, planter.x, planter.z)!.level).toBe(8);
  for (const [x, z] of [
    [9, -41],
    [10, -41],
    [10, -42],
    [10, -43],
    [10, -44],
    [10, -45],
    [10, -46],
    [10, -47],
  ])
    expect(sim.water.pipes.lay(GROUND, x, z)).toBe(true);
  function power(sun: number) {
    const sky = sim.power.sky();
    sim.power.skyOverride = () => ({ ...sky, solar: sun, sun, wind: 0 });
    for (let i = 0; i < 20; i++) {
      sim.power.tick(1);
      sim.water.tick(1);
    }
    return sim.water.pipes.carries(10, -47);
  }
  expect(power(1)).toBe(true);
  expect(sim.water.isWatered(sim.grid.get(GROUND, 10, -48)!)).toBe(true);
  expect(power(0)).toBe(false);
  const save = new SaveService(undefined);
  sim = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(power(1)).toBe(true);
  expect(sim.machine(hub.id)).toBeDefined();
  expect(sim.build.remove(panel.id)).toBe(true);
  expect(power(1)).toBe(false);
  const moved = sim.build.place('solar', GROUND, 7, -46)!;
  expect(moved).toBeDefined();
  expect(power(1)).toBe(false);
  expect(sim.wires.connect(moved, sim.machine(pump.id)!)).toEqual({ done: 'joined' });
  expect(power(1)).toBe(true);
});
