import { expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { openIsland } from './helpers';

/** The river takes about five minutes to run down to the reservoir once the cistern wakes. */
function fillReservoir(sim: Sim) {
  const bank = sim.grid.get(GROUND, 65, 40)!;
  for (let i = 0; i < 400; i++) sim.water.tick(1);
  expect(sim.water.available(bank, sim.water.bodyNear(bank, 1)!, 1)).toBe(true);
}

it('powers a pump and irrigates a higher bench, cuts supply and reconnects after loading', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  let sim = openIsland(new Sim(state));
  fillReservoir(sim);
  sim.state.salvage!.keepers.sluice = { step: 'request1' };
  for (let x = 56; x < 76; x++)
    for (let z = 30; z <= 41; z++) {
      const t = sim.grid.get(GROUND, x, z)!;
      if (t.blocked) continue;
      t.ground = 'restored';
      t.pollution = 0;
      sim.grid.touch(t);
    }
  const pack = { ...sim.state.salvage!.pack };
  // a wide building will not stand astride the step in the bank
  expect(sim.build.place('droneHub', GROUND, 64, 39)).toBeUndefined();
  expect(sim.state.salvage!.pack).toEqual(pack);
  const pump = sim.build.place('pump', GROUND, 65, 40)!;
  const panel = sim.build.place('solar', GROUND, 67, 35)!;
  const hub = sim.build.place('droneHub', GROUND, 60, 36)!;
  const planter = sim.build.place('planter', GROUND, 65, 33)!;
  expect([pump, panel, hub, planter].every(Boolean)).toBe(true);
  expect(sim.wires.connect(panel, pump)).toEqual({ done: 'joined' });
  // The planter stands more than a full level up the hill, above anything the reservoir reaches by itself.
  expect(sim.grid.get(GROUND, planter.x, planter.z)!.level! - sim.grid.get(GROUND, pump.x, pump.z)!.level!).toBeGreaterThan(1);
  for (const [x, z] of [
    [65, 39],
    [65, 38],
    [65, 37],
    [65, 36],
    [65, 35],
    [65, 34],
  ])
    expect(sim.water.pipes.lay(GROUND, x, z)).toBe(true);
  function power(sun: number) {
    const sky = sim.power.sky();
    sim.power.skyOverride = () => ({ ...sky, solar: sun, sun, wind: 0 });
    for (let i = 0; i < 20; i++) {
      sim.power.tick(1);
      sim.water.tick(1);
    }
    return sim.water.pipes.carries(65, 34);
  }
  expect(power(1)).toBe(true);
  expect(sim.water.isWatered(sim.grid.get(GROUND, 65, 33)!)).toBe(true);
  expect(power(0)).toBe(false);
  const save = new SaveService(undefined);
  sim = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(power(1)).toBe(true);
  expect(sim.machine(hub.id)).toBeDefined();
  expect(sim.build.remove(panel.id)).toBe(true);
  expect(power(1)).toBe(false);
  const moved = sim.build.place('solar', GROUND, 68, 31)!;
  expect(moved).toBeDefined();
  expect(power(1)).toBe(false);
  expect(sim.wires.connect(moved, sim.machine(pump.id)!)).toEqual({ done: 'joined' });
  expect(power(1)).toBe(true);
});

it('keeps output, water and inventory equal to a flat control for the same machines and sky', () => {
  function run(flat: boolean) {
    const state = createInitialState(7);
    state.layers[0].gen = ISLAND_GEN;
    const sim = openIsland(new Sim(state));
    fillReservoir(sim);
    sim.state.salvage!.keepers.sluice = { step: 'request1' };
    for (let x = 56; x < 76; x++)
      for (let z = 30; z <= 41; z++) {
        const t = sim.grid.get(GROUND, x, z)!;
        if (t.blocked) continue;
        if (flat) {
          t.level = 2;
          t.ramp = undefined;
        }
        t.ground = 'restored';
        t.pollution = 0;
        sim.grid.touch(t);
      }
    const pump = sim.build.place('pump', GROUND, 65, 40)!;
    const panel = sim.build.place('solar', GROUND, 67, 35)!;
    const planter = sim.build.place('planter', GROUND, 65, 33)!;
    expect([pump, panel, planter].every(Boolean)).toBe(true);
    expect(sim.wires.connect(panel, pump)).toEqual({ done: 'joined' });
    const tile = sim.grid.get(GROUND, planter.x, planter.z)!;
    if (flat) expect(tile.level).toBe(2);
    else expect(tile.level).toBeGreaterThan(3);
    for (let z = 39; z >= 34; z--) expect(sim.water.pipes.lay(GROUND, 65, z)).toBe(true);
    const sky = sim.power.sky();
    sim.power.skyOverride = () => ({ ...sky, solar: 1, sun: 1, wind: 0 });
    for (let i = 0; i < 20; i++) {
      sim.power.tick(1);
      sim.water.tick(1);
    }
    const supply = sim.power.output(panel);
    const water = sim.water.pipes.availableAt(tile);
    expect(supply).toBeGreaterThan(0);
    expect(water).toBeGreaterThan(0);
    const pack = { ...sim.state.salvage!.pack };
    expect(sim.build.remove(panel.id)).toBe(true);
    const refund = { ...sim.state.salvage!.pack };
    expect(sim.build.remove(panel.id)).toBe(false);
    expect(sim.state.salvage!.pack).toEqual(refund);
    return { supply, water, pack, refund };
  }
  expect(run(false)).toEqual(run(true));
});
