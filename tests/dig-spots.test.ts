import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { allPiles, regionOfCell, setPieceAt } from '../src/core/OldCityLayout';
import { generateTile } from '../src/core/Generation';
import { DEFAULT_STYLE } from '../src/data/ground';
import { STASHES, VAULTS } from '../src/data/moveSpots';
import { WORKS } from '../src/data/works';
import { oldCityStep } from '../src/ui/OldCityGuide';
import { ARRIVAL_PAGES, DIG_SPOTS, KEEPERS, PARK_SET, REGIONS } from '../src/data/oldcity';
import { DIG, MATERIALS, SALVAGE } from '../src/data/salvage';
import { ITEM_IDS } from '../src/data/items';
import { gameDays } from '../src/data/time';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { materialIcon } from '../src/ui/MaterialIcons';

SaveService.clock = () => 0;
const saver = new SaveService(undefined);
/** A new game whose fountain is awake (dig spots stand only once it wakes). */
const fresh = () => {
  const state = createInitialState(7);
  state.salvage!.tier = 1;
  return new Sim(state);
};
const asleep = () => new Sim(createInitialState(7));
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

  it('keeps the two Saltwind sites by the steps visible from the path and clear of old builds', () => {
    const sim = fresh();
    const sand = spot('dg-sand1');
    const rubble = spot('dg-rubble1');
    for (const p of [sand, rubble]) {
      const level = sim.grid.get(GROUND, p.x, p.z)!.level;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = sim.grid.get(GROUND, p.x + dx, p.z + dz)!;
        expect(next.level).toBe(level);
        expect(next.ramp).toBeFalsy();
        expect(next.blocked).toBe(false);
      }
    }
    const state = sim.state;
    const ground = state.layers.find((l) => l.kind === 'ground')!;
    ground.pondsChecked = 3;
    state.machines.push({ ...state.machines[0], id: 'm-shore', roofId: ground.id, x: sand.x, z: sand.z, size: 1, starter: false });
    state.salvage!.piles[rubble.id] = 0;
    state.salvage!.since = { [rubble.id]: state.time };
    const back = new Sim(saver.deserialize(saver.serialize(state))!);
    expect(back.salvage.skipped(sand)).toBe(true);
    expect(back.salvage.left(rubble.id)).toBe(0);
    expect(back.salvage.pileAt(rubble.x, rubble.z)?.id).toBe(rubble.id);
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
  it('digging Stone or Sand is not the guide’s first salvage; taking from a real pile is', () => {
    const sim = fresh();
    expect(oldCityStep(sim)).toBe(0);
    sim.salvage.salvage('dg-sand1');
    expect(oldCityStep(sim)).toBe(0);
    const pile = allPiles().find((q) => !q.dig && !sim.salvage.problem(q.id))!;
    sim.salvage.salvage(pile.id);
    expect(oldCityStep(sim)).toBeGreaterThan(0);
  });
});

describe('#925: dig spots and what is already on the map', () => {
  it('no dig spot stands on another set piece (pages, caches, lookouts, Keepers, vaults, stashes, works, gates, piles, the shed)', () => {
    const others = new Map<string, string>();
    const add = (x: number, z: number, what: string) => others.set(`${x},${z}`, what);
    for (const q of PARK_SET.piles) add(q.x, q.z, `pile ${q.id}`);
    for (const pg of ARRIVAL_PAGES) add(pg.x, pg.z, `page ${pg.id}`);
    const sh = PARK_SET.shed;
    for (let dz = 0; dz < sh.size; dz++) for (let dx = 0; dx < sh.size; dx++) add(sh.x + dx, sh.z + dz, 'shed');
    for (const r of REGIONS) {
      for (const q of r.piles) add(q.x, q.z, `pile ${q.id}`);
      for (const [x, z] of r.gate.cells) add(x, z, `gate ${r.gate.id}`);
      for (const c of r.caches) add(c.x, c.z, `cache ${c.id}`);
      for (const c of r.pages) add(c.x, c.z, `page ${c.id}`);
      add(r.lookout.x, r.lookout.z, `lookout ${r.lookout.id}`);
    }
    for (const k of KEEPERS) add(k.x, k.z, `keeper ${k.id}`);
    for (const v of VAULTS) add(v.x, v.z, `vault ${v.id}`);
    for (const st of STASHES) add(st.x, st.z, `stash ${st.id}`);
    for (const w of WORKS) add(w.x, w.z, `works ${w.region}`);
    for (const p of DIG_SPOTS) {
      expect(others.get(`${p.x},${p.z}`), p.id).toBeUndefined();
      const sp = setPieceAt(p.x, p.z);
      expect(sp?.kind === 'pile' && sp.pile.id, p.id).toBe(p.id);
    }
  });

  it('an old save with something on every spot’s cell keeps it all: those spots are left out, and the ground stays its own', () => {
    const state = createInitialState(7);
    const ground = state.layers.find((l) => l.kind === 'ground')!;
    delete ground.digChecked; // as a save from before the dig spots
    const [first, second, ...rest] = DIG_SPOTS;
    // a machine on one, a decoration on another, laid paving on the rest
    state.machines.push({ ...state.machines[0], id: 'm-test-solar', type: 'solar', roofId: ground.id, x: first.x, z: first.z, size: 1, starter: false });
    state.cozy = { ...(state.cozy ?? {}), decor: { ...(state.cozy?.decor ?? {}), [`${ground.id}|${second.x}|${second.z}`]: 'pot' } } as typeof state.cozy;
    state.laid = { [DEFAULT_STYLE.paving]: rest.map((p) => `${p.x},${p.z}`).sort() };
    const sim = new Sim(saver.deserialize(saver.serialize(state))!);
    const g = sim.state.layers.find((l) => l.kind === 'ground')!;
    expect([...(g.digSkip ?? [])].sort()).toEqual(DIG_SPOTS.map((p) => p.id).sort());
    expect(sim.salvage.digSpots()).toEqual([]);
    for (const p of DIG_SPOTS) {
      const t = sim.grid.get(GROUND, p.x, p.z)!;
      expect(t.prop ?? '', p.id).not.toBe(`pile:${p.id}`);
      expect(sim.salvage.pileAt(p.x, p.z), p.id).toBeUndefined();
      expect(sim.salvage.problem(p.id), p.id).toBe('Nothing to salvage here');
    }
    // the laid squares are still laid; lifting one gives the ground it would be, not a heap
    for (const p of rest) expect(sim.paths.laidAt(p.x, p.z), p.id).toBe(DEFAULT_STYLE.paving);
    const q = rest[0];
    expect(sim.paths.lift(q.x, q.z)).toBe(true);
    const after = sim.grid.get(GROUND, q.x, q.z)!;
    expect(after.feature).not.toBe('obstacle');
    expect(after.feature).toBe(generateTile(sim.grid.seed, g, q.x, q.z)!.feature);
    // checked once: a later load keeps the same, even with the cells clear by then
    const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect([...(again.state.layers.find((l) => l.kind === 'ground')!.digSkip ?? [])].sort()).toEqual(DIG_SPOTS.map((p) => p.id).sort());
  });

  it('a game whose fountain is awake has every dig spot', () => {
    const sim = fresh();
    expect(sim.state.layers.find((l) => l.kind === 'ground')!.digSkip).toBeUndefined();
    expect(sim.salvage.digSpots().map((p) => p.id)).toEqual(DIG_SPOTS.map((p) => p.id));
    for (const p of DIG_SPOTS) expect(sim.grid.get(GROUND, p.x, p.z)!.prop, p.id).toBe(`pile:${p.id}`);
  });
});

describe('dig spots wait for the fountain (owner, 9 Dec 2026)', () => {
  const wake = (sim: Sim) => {
    sim.state.salvage!.tier = 1;
    sim.state.time += SALVAGE.refillCheckSeconds;
    sim.salvage.tick(SALVAGE.refillCheckSeconds);
  };

  it('a new game shows none: no mound, no blocked cell, nothing to dig, nothing on the map', () => {
    const sim = asleep();
    const g = sim.state.layers.find((l) => l.kind === 'ground')!;
    expect([...(g.digLater ?? [])].sort()).toEqual(DIG_SPOTS.map((p) => p.id).sort());
    expect(sim.salvage.digSpots()).toEqual([]);
    for (const p of DIG_SPOTS) {
      const t = sim.grid.get(GROUND, p.x, p.z)!;
      expect(t.prop ?? '', p.id).not.toBe(`pile:${p.id}`);
      expect(t.feature, p.id).not.toBe('obstacle');
      expect(sim.salvage.pileAt(p.x, p.z), p.id).toBeUndefined();
      expect(sim.salvage.problem(p.id), p.id).toBe('Nothing to salvage here');
    }
    // the Sand mound that sat beside the first Scrap piles is plain beach
    const sand3 = spot('dg-sand3');
    expect(sim.grid.get(GROUND, sand3.x, sand3.z)!.blocked).toBe(false);
  });

  it('they stand once the fountain wakes, and stay after a save and load', () => {
    const sim = asleep();
    for (const p of DIG_SPOTS) sim.grid.get(GROUND, p.x, p.z); // their cells are already made
    const stood: string[] = [];
    sim.bus.on('pile.refilled', (e) => stood.push(e.pileId));
    wake(sim);
    expect(sim.state.layers.find((l) => l.kind === 'ground')!.digLater).toBeUndefined();
    expect(sim.salvage.digSpots().map((p) => p.id)).toEqual(DIG_SPOTS.map((p) => p.id));
    expect(stood.sort()).toEqual(DIG_SPOTS.map((p) => p.id).sort());
    for (const p of DIG_SPOTS) {
      const t = sim.grid.get(GROUND, p.x, p.z)!;
      expect(t.prop, p.id).toBe(`pile:${p.id}`);
      expect(t.blocked, p.id).toBe(true);
    }
    expect(sim.salvage.salvage('dg-sand1')).toBe(DIG.perTake);
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(back.salvage.digSpots().map((p) => p.id)).toEqual(DIG_SPOTS.map((p) => p.id));
    expect(back.salvage.left('dg-sand1')).toBe(DIG.units - DIG.perTake);
    for (const p of DIG_SPOTS) expect(back.grid.get(GROUND, p.x, p.z)!.prop, p.id).toBe(`pile:${p.id}`);
  });

  it('a save made while the fountain slept and loaded after it woke has them all', () => {
    const sim = asleep();
    sim.state.salvage!.tier = 1;
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    // still held from the save; the first check stands them
    back.state.time += SALVAGE.refillCheckSeconds;
    back.salvage.tick(SALVAGE.refillCheckSeconds);
    for (const p of DIG_SPOTS) expect(back.grid.get(GROUND, p.x, p.z)!.prop, p.id).toBe(`pile:${p.id}`);
  });

  it('one waits while Bloombot stands on its cell, then stands', () => {
    const sim = asleep();
    const p = spot('dg-sand1');
    sim.bot = { roofId: GROUND, x: p.x + 0.5, z: p.z + 0.5 } as Sim['bot'];
    wake(sim);
    expect(sim.salvage.pileAt(p.x, p.z)).toBeUndefined();
    expect(sim.grid.get(GROUND, p.x, p.z)!.blocked).toBe(false);
    expect(sim.state.layers.find((l) => l.kind === 'ground')!.digLater).toEqual([p.id]);
    sim.bot = { roofId: GROUND, x: p.x + 2.5, z: p.z + 0.5 } as Sim['bot'];
    wake(sim);
    expect(sim.salvage.pileAt(p.x, p.z)?.id).toBe(p.id);
  });

  it('one whose cell the player built on before it woke is left out, and what they made stays', () => {
    const state = createInitialState(7);
    const p = spot('dg-sand2');
    state.laid = { [DEFAULT_STYLE.paving]: [`${p.x},${p.z}`] };
    const sim = new Sim(state);
    wake(sim);
    const g = sim.state.layers.find((l) => l.kind === 'ground')!;
    expect(g.digSkip).toEqual([p.id]);
    expect(sim.salvage.pileAt(p.x, p.z)).toBeUndefined();
    expect(sim.grid.get(GROUND, p.x, p.z)!.prop ?? '').not.toBe(`pile:${p.id}`);
    expect(sim.salvage.digSpots().map((q) => q.id)).toEqual(DIG_SPOTS.filter((q) => q.id !== p.id).map((q) => q.id));
  });
});
