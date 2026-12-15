import { expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import type { MaterialId } from '../src/core/types';
import { REGIONS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';

// Exercise the actual Keeper transitions across a reload, independently of resource
// balance. Supply the requested inventory and bypass gate costs and landmark works.
it('keeps all ten island requests attached to reachable Keepers and their own patches across reloads', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  let sim = new Sim(state);
  const save = new SaveService(undefined);
  const reload = () => new Sim(save.deserialize(save.serialize(sim.state))!);
  sim.areas.clear('park', true);
  for (const region of REGIONS) {
    const id = region.keeper;
    sim.gates.open(region.gate.id, true);
    const k = sim.keepers.def(id);
    const path = new Walker(sim).pathOrNearest(
      GROUND,
      9.5,
      45.5,
      (x, z) => Math.hypot(x - k.x, z - k.z) <= 1.5,
      k,
      22000,
    );
    expect(path.reached, id).toBe(true);
    sim.bot = { roofId: GROUND, ...path.path.at(-1)! };
    expect(sim.keepers.pulse(id), id).toBe(true);
    sim.inventory.add('scrap', 5);
    expect(sim.keepers.interact(id), id).toBe('woke');
    for (const [item, n] of Object.entries(k.request1)) sim.inventory.add(item as MaterialId, n);
    expect(sim.keepers.interact(id), id).toBe('done');
    sim = reload();
    expect(sim.keepers.step(id), id).toBe('request2');
    const patch = [...sim.keepers.patchTiles(id)];
    expect(patch.length, id).toBeGreaterThan(0);
    for (const t of patch) {
      expect(sim.areas.areaOf(t), id).toBe(region.id);
      sim.restoration.complete(t, 'pulse', undefined, true);
    }
    sim = reload();
    expect(sim.keepers.step(id), id).toBe('landmark');
    expect(sim.keepers.wants(id), id).toEqual(k.landmark);
    sim.areas.clear(region.id, true);
  }
}, 60000);
