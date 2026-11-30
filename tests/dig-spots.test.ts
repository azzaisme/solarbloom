import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { allPiles, regionOfCell } from '../src/core/OldCityLayout';
import { DIG_SPOTS, REGIONS } from '../src/data/oldcity';
import { DIG, MATERIALS, SALVAGE } from '../src/data/salvage';
import { ITEM_IDS } from '../src/data/items';
import { gameDays } from '../src/data/time';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { materialIcon } from '../src/ui/MaterialIcons';

SaveService.clock = () => 0;
const saver = new SaveService(undefined);
const fresh = () => new Sim(createInitialState(7));
const spot = (id: string) => DIG_SPOTS.find((p) => p.id === id)!;

describe('#925: Stone and Sand', () => {
  it('are ordinary backpack items, with names, icons and colours', () => {
    for (const m of ['stone', 'sand'] as const) {
      expect(MATERIALS[m].name).toBe(m === 'stone' ? 'Stone' : 'Sand');
      expect(ITEM_IDS).toContain(m);
      expect(materialIcon(m)).toContain(`mi-${m}`);
      expect(MATERIALS[m].place).toBeTruthy();
    }
  });

  it('go in the store and chests, and in a crate', () => {
    const sim = fresh();
    sim.inventory.add('stone', 10);
    sim.inventory.add('sand', 6);
    expect(sim.inventory.depositAll()).toBe(16);
    expect(sim.inventory.stored('stone')).toBe(10);
    expect(sim.inventory.withdraw('sand', 4)).toBe(4);
    expect(sim.inventory.count('sand')).toBe(4);
    sim.state.machines.push({ id: 'crate-t', type: 'crate', roofId: GROUND, x: 20, z: 20, size: 1, boostUntil: 0, timer: 0, charge: 0 });
    expect(sim.automation.put('crate-t', 'stone', 5)).toBe(5);
    expect(sim.automation.take('crate-t', 'stone', 3)).toBe(3);
  });
});

describe('#925: dig spots', () => {
  it('stand on open ground, Stone and Sand both, and Sand on the beach that is open from the start', () => {
    expect(DIG_SPOTS.some((p) => p.material === 'stone')).toBe(true);
    expect(DIG_SPOTS.some((p) => p.material === 'sand')).toBe(true);
    for (const p of DIG_SPOTS) expect(allPiles().map((q) => q.id)).toContain(p.id);
    // at least one of each on Saltwind Beach (where the boat lands)
    for (const m of ['stone', 'sand']) expect(DIG_SPOTS.some((p) => p.material === m && regionOfCell(p.x, p.z)?.id === 'saltwind')).toBe(true);
    // never on top of another set piece's cell, and three cells clear of every other pile
    for (const p of DIG_SPOTS) for (const q of allPiles()) if (q.id !== p.id) expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.z - q.z)), `${p.id} by ${q.id}`).toBeGreaterThanOrEqual(3);
  });

  it('can each be reached on foot from the park once the hedges are open', () => {
    const sim = fresh();
    sim.state.salvage!.abilities = ['prune'];
    for (const r of REGIONS) {
      sim.state.areas[r.id] = { fog: 'thinning', revealedAt: 0 };
      // the hedges a pruning Bloombot opens
      if (r.gate.kind === 'hedge') for (const [x, z] of r.gate.cells) Object.assign(sim.grid.get(GROUND, x, z)!, { blocked: false, unblocked: true });
    }
    const w = new Walker(sim);
    const seen = new Set<string>(['8,12']);
    const q: [number, number][] = [[8, 12]];
    while (q.length) {
      const [x, z] = q.shift()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, k = `${nx},${nz}`;
        if (seen.has(k) || Math.abs(nx - 8) > 60 || Math.abs(nz - 12) > 60 || !w.walkable(GROUND, nx, nz) || !w.stepOk(GROUND, x, z, nx, nz)) continue;
        seen.add(k);
        q.push([nx, nz]);
      }
    }
    for (const p of DIG_SPOTS) {
      expect(sim.grid.get(GROUND, p.x, p.z)!.blocked, p.id).toBe(true);
      // a cell beside it that a walk from the fountain reaches
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => seen.has(`${p.x + dx},${p.z + dz}`)), p.id).toBe(true);
    }
  });

  it('give 2 a dig, and stay where they are when dug out', () => {
    const sim = fresh();
    const p = spot('dg-sand1');
    expect(sim.salvage.size(p)).toBe(DIG.units);
    expect(sim.salvage.salvage(p.id)).toBe(DIG.perTake);
    expect(sim.inventory.count('sand')).toBe(2);
    for (let i = 1; i < DIG.units / DIG.perTake; i++) sim.salvage.salvage(p.id);
    expect(sim.salvage.left(p.id)).toBe(0);
    expect(sim.inventory.count('sand')).toBe(DIG.units);
    // the spot is still there: its tile stays blocked and it can be found and described
    expect(sim.grid.get(GROUND, p.x, p.z)!.blocked).toBe(true);
    expect(sim.salvage.pileAt(p.x, p.z)?.id).toBe(p.id);
    expect(sim.salvage.problem(p.id)).toMatch(/Dug out for now/);
    expect(sim.salvage.describe(sim.grid.get(GROUND, p.x, p.z)!)?.title).toMatch(/Soft sand/);
  });

  it('fill again within minutes, a few units at a time (never run out for good)', () => {
    const sim = fresh();
    const p = spot('dg-rubble1');
    while (sim.salvage.left(p.id) > 0) sim.salvage.salvage(p.id);
    expect(sim.salvage.perUnit(p)).toBeCloseTo(gameDays(DIG.refillDays) / DIG.units);
    // half the refill time: about half full
    const step = SALVAGE.refillCheckSeconds;
    for (let t = 0; t < gameDays(DIG.refillDays) / 2; t += step) {
      sim.state.time += step;
      sim.salvage.tick(step);
    }
    expect(sim.salvage.left(p.id)).toBeGreaterThanOrEqual(DIG.units / 2 - 1);
    for (let t = 0; t < gameDays(DIG.refillDays); t += step) {
      sim.state.time += step;
      sim.salvage.tick(step);
    }
    expect(sim.salvage.left(p.id)).toBe(DIG.units);
    // dug many times over: it keeps giving
    let got = 0;
    for (let round = 0; round < 5; round++) {
      while (sim.salvage.left(p.id) > 0) got += sim.salvage.salvage(p.id);
      sim.inventory.deposit('stone');
      for (let t = 0; t <= gameDays(DIG.refillDays); t += step) {
        sim.state.time += step;
        sim.salvage.tick(step);
      }
    }
    expect(got).toBeGreaterThanOrEqual(5 * DIG.units);
  });

  it('a spot under the fog waits to be dug', () => {
    const sim = fresh();
    expect(sim.salvage.problem('dg-quarry1')).toMatch(/fog/);
  });

  it('a dug spot saves and loads', () => {
    const sim = fresh();
    const p = spot('dg-sand3');
    expect(sim.salvage.salvage(p.id)).toBe(DIG.perTake);
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(back.salvage.left(p.id)).toBe(DIG.units - DIG.perTake);
    expect(back.grid.get(GROUND, p.x, p.z)!.blocked).toBe(true);
  });

  it('emptying one never turns up a seed packet (it empties every few minutes)', () => {
    const sim = fresh();
    const found: string[] = [];
    sim.bus.on('seeds.found', (e) => found.push(e.crop));
    const p = spot('dg-sand2');
    while (sim.salvage.left(p.id) > 0) sim.salvage.salvage(p.id);
    expect(found).toEqual([]);
    expect(sim.state.salvage!.crops ?? []).toEqual([]);
  });
});
