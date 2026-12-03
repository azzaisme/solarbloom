import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { allPiles } from '../src/core/OldCityLayout';
import { MATERIAL_RECIPES } from '../src/data/crafting';
import { ORCHARD } from '../src/data/farmExtras';
import { DEFAULT_STYLE, GROUND_STYLES, groundStyle, LAY_COST, LAY_GET, type GroundStyle } from '../src/data/ground';
import { DIG_SPOTS } from '../src/data/oldcity';
import { DIG, SALVAGE } from '../src/data/salvage';
import { cost, paidFor, rateLabel, squaresFor, type LayCost } from '../src/gameplay/GroundCost';
import { FREE_LAYING } from '../src/gameplay/LaidPaths';
import { Sim } from '../src/gameplay/Sim';
import { afterPark } from './dig-balance';

SaveService.clock = () => 0;
const saver = new SaveService(undefined);
const STONE: LayCost = { item: 'stone', per: 4 };
const fresh = () => new Sim(createInitialState(7));
/** Bloombot far from the store, so only the backpack pays. */
const away = { roofId: GROUND, x: 200, z: 200 };

describe('#925: the shared cost rule (with #920 edging)', () => {
  it('what is paid is ceil(total ÷ per), so a drag is counted together', () => {
    expect(paidFor(4, 0)).toBe(0);
    expect(paidFor(4, 1)).toBe(1);
    expect(paidFor(4, 4)).toBe(1);
    expect(paidFor(4, 5)).toBe(2);
    expect(paidFor(4, 100)).toBe(25);
    expect(cost('stone', 4, 0, 1)).toBe(1);
    expect(cost('stone', 4, 1, 4)).toBe(0); // the next three squares are already paid for
    expect(cost('stone', 4, 4, 5)).toBe(1);
    expect(cost('stone', 4, 5, 4)).toBe(-1); // lifting back below a multiple gives one back
    expect(cost('stone', 4, 4, 1)).toBe(0);
    expect(cost('stone', 4, 1, 0)).toBe(-1);
    expect(squaresFor(4, 0, 3)).toBe(12);
    expect(squaresFor(4, 1, 0)).toBe(3); // already paid for up to 4
    expect(squaresFor(4, 1, 2, 5)).toBe(5);
    expect(rateLabel(STONE)).toBe('1 Stone for 4 squares');
    expect(rateLabel({ item: 'sand', per: 1 })).toBe('1 Sand a square');
    expect(rateLabel(undefined)).toBe('Free');
  });

  it('a single square pays 1, and the next three are already paid for', () => {
    const sim = fresh();
    sim.inventory.add('stone', 2);
    expect(sim.groundCost.settle(STONE, 0, 1, away)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(1);
    for (let n = 1; n < 4; n++) expect(sim.groundCost.settle(STONE, n, n + 1, away)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(1);
    expect(sim.groundCost.settle(STONE, 4, 5, away)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
  });

  it('a drag stops at what you can afford, and a short charge takes nothing', () => {
    const sim = fresh();
    sim.inventory.add('stone', 3);
    expect(sim.groundCost.affordable(STONE, 0, 20, away)).toBe(12);
    const p = sim.groundCost.preview(STONE, 0, 20, away);
    expect(p.fits).toBe(12);
    expect(p.units).toBe(3);
    expect(p.text).toMatch(/enough for 12 of 20/);
    expect(sim.groundCost.preview(STONE, 0, 8, away).text).toBe('🪨 2 Stone');
    expect(sim.groundCost.settle(STONE, 0, 13, away)).toBe(false);
    expect(sim.inventory.count('stone')).toBe(3);
    expect(sim.groundCost.settle(STONE, 0, 12, away)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    // what's laid already paid for its whole last unit: 2 more fit with nothing on hand
    expect(sim.groundCost.affordable(STONE, 10, 20, away)).toBe(2);
  });

  it('takes from the store when Bloombot is near it', () => {
    const sim = fresh();
    sim.inventory.addToStore('stone', 5);
    const core = sim.machinesOfType('core')[0];
    const near = { roofId: core.roofId, x: core.x, z: core.z + 2 };
    expect(sim.groundCost.affordable(STONE, 0, 100, away)).toBe(0);
    expect(sim.groundCost.settle(STONE, 0, 20, near)).toBe(true);
    expect(sim.inventory.stored('stone')).toBe(0);
  });

  it('free ground costs nothing', () => {
    const sim = fresh();
    expect(sim.groundCost.settle(undefined, 0, 50, away)).toBe(true);
    expect(sim.groundCost.preview(undefined, 0, 50, away)).toMatchObject({ free: true, fits: 50, text: 'Free' });
    expect(sim.groundCost.change(undefined, 50, 0)).toBe(0);
  });
});

describe('#925: lifting gives the material back', () => {
  it('lifting gives back exactly what was paid', () => {
    const sim = fresh();
    sim.inventory.add('stone', 10);
    sim.groundCost.settle(STONE, 0, 10, away); // pays 3
    expect(sim.inventory.count('stone')).toBe(7);
    sim.groundCost.settle(STONE, 10, 8, away); // 8 is still 2
    expect(sim.inventory.count('stone')).toBe(8);
    sim.groundCost.settle(STONE, 8, 0, away);
    expect(sim.inventory.count('stone')).toBe(10);
  });

  it('laying and lifting again and again never makes or loses material', () => {
    const sim = fresh();
    sim.inventory.add('stone', 5);
    let total = 0;
    for (let i = 0; i < 60; i++) {
      const n = 1 + (i % 3);
      const next = i % 2 ? Math.max(0, total - n) : total + n;
      sim.groundCost.settle(STONE, total, next, away);
      total = next;
    }
    sim.groundCost.settle(STONE, total, 0, away);
    expect(sim.inventory.count('stone')).toBe(5);
  });

  it('a full backpack sends the refund to the store', () => {
    const sim = fresh();
    sim.inventory.add('stone', 8);
    sim.groundCost.settle(STONE, 0, 32, away);
    sim.inventory.add('stone', sim.inventory.stackLimit());
    sim.groundCost.settle(STONE, 32, 0, away);
    expect(sim.inventory.stored('stone')).toBe(8);
  });
});

const SLABS = DEFAULT_STYLE.paving;
/** A second Stone style (the catalogue tickets add the real ones), for a test and taken out again. */
const SETTS: GroundStyle = { id: 'test-setts', type: 'paving', name: 'Test setts', textures: [], scale: 2, edge: 'kerb', mapColour: '#777777', cost: LAY_COST.stone, unlock: { start: true } };
/** A soft sand, as #917's are (they cost Sand), for a test and taken out again. */
const SOFT: GroundStyle = { id: 'test-soft-sand', type: 'sand', name: 'Test soft sand', textures: [], scale: 2, edge: 'soft', mapColour: '#dcbd80', cost: LAY_COST.sand, unlock: { start: true } };
/** A brick, as #923's are (they cost Clay), for a test and taken out again. */
const BRICK: GroundStyle = { id: 'test-brick', type: 'paving', name: 'Test brick', textures: [], scale: 2, edge: 'kerb', mapColour: '#a0523a', cost: LAY_COST.clay, unlock: { start: true } };
function withStyle<T>(st: GroundStyle, fn: () => T): T {
  GROUND_STYLES.push(st);
  try {
    return fn();
  } finally {
    GROUND_STYLES.splice(GROUND_STYLES.indexOf(st), 1);
  }
}
const GRAVEL = DEFAULT_STYLE.sand;
const SOIL = DEFAULT_STYLE.soil;

/** The park cleared, Bloombot far from the store (only the backpack pays), and its open lawn squares. */
function parkLawn() {
  const sim = fresh();
  sim.areas.clear(PARK, true);
  sim.bot = away;
  // the open lawn whatever is in the pack (laying is free for the look, then costs again)
  const hook = sim.paths.cost;
  sim.paths.cost = FREE_LAYING;
  const lawn = sim.areas.tiles(PARK).filter((t) => !sim.paths.layProblem(SLABS, GROUND, t.x, t.z));
  sim.paths.cost = hook;
  return { sim, lawn };
}

describe('#925: laying and lifting ground in the game', () => {
  it('the starting styles cost Stone (paving, gravel); farm soil and grass are free (owner, 2 Dec)', () => {
    expect(groundStyle(DEFAULT_STYLE.paving).cost).toEqual(LAY_COST.stone);
    expect(groundStyle(DEFAULT_STYLE.sand).cost).toEqual(LAY_COST.stone);
    expect(groundStyle(DEFAULT_STYLE.soil).cost).toBeUndefined();
    expect(groundStyle(DEFAULT_STYLE.grass).cost).toBeUndefined();
    for (const c of Object.values(LAY_COST)) expect(c.per).toBe(4);
  });

  it('farm soil goes down with nothing on hand, and lifting it gives nothing back', () => {
    const { sim, lawn } = parkLawn();
    expect(sim.paths.layProblem(SOIL, GROUND, lawn[0].x, lawn[0].z)).toBeUndefined();
    expect(sim.paths.lay(SOIL, GROUND, lawn[0].x, lawn[0].z)).toBe(true);
    expect(sim.paths.lift(lawn[0].x, lawn[0].z)).toBe(true);
    expect(sim.inventory.count('compost')).toBe(0);
  });

  it('laying paving squares charges 1 Stone for every 4, and lifting gives it back', () => {
    const { sim, lawn } = parkLawn();
    sim.inventory.add('stone', 3);
    for (let i = 0; i < 5; i++) expect(sim.paths.lay(SLABS, GROUND, lawn[i].x, lawn[i].z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(1); // 5 squares: 2 Stone
    for (let i = 0; i < 5; i++) expect(sim.paths.lift(lawn[i].x, lawn[i].z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(3);
  });

  it('with no Stone a paving square is refused and says where Stone comes from; a road is still free', () => {
    const { sim, lawn } = parkLawn();
    const fails: string[] = [];
    sim.bus.on('action.failed', (e) => fails.push(e.reason));
    expect(sim.paths.lay(SLABS, GROUND, lawn[0].x, lawn[0].z)).toBe(false);
    expect(fails[0]).toMatch(/^Needs Stone 🪨 from the rubble at the top of Saltwind Beach/);
    expect(sim.paths.count()).toBe(0);
    expect(sim.paths.lay('road', GROUND, lawn[0].x, lawn[0].z)).toBe(true);
  });

  it('a drag stops at what you can afford: the squares after the last paid one are left', () => {
    const { sim, lawn } = parkLawn();
    sim.inventory.add('stone', 2);
    expect(sim.groundCost.affordableStyle(SLABS)).toBe(8);
    const plan = sim.groundCost.planDrag(SLABS, lawn.slice(0, 12));
    expect(plan).toMatchObject({ fits: 8, units: 2 });
    expect(plan.text).toBe('🪨 2 Stone: enough for 8 of 12. Dig or fetch more Stone');
    let laid = 0;
    for (let i = 0; i < 12; i++) if (sim.paths.lay(SLABS, GROUND, lawn[i].x, lawn[i].z)) laid++;
    expect(laid).toBe(8);
    expect(sim.inventory.count('stone')).toBe(0);
  });

  it('an old save: its footpaths load and stay, at no charge; lifting them gives nothing back, and laying more costs as normal', () => {
    const { sim: maker, lawn } = parkLawn();
    const keys = lawn.slice(0, 6).map((t) => `${t.x},${t.z}`).sort();
    const state = maker.state;
    state.laid = { footpath: keys }; // as a save from before #915 and #925
    delete state.laidFree;
    const sim = new Sim(saver.deserialize(saver.serialize(state))!);
    sim.bot = away;
    expect(sim.paths.count('paving')).toBe(6); // (#915 reads an old footpath list as the default slabs, never paid for)
    expect(sim.state.laidFree).toEqual(keys);
    expect(sim.groundCost.laidAt(LAY_COST.stone)).toBe(0); // none of them counts toward what is paid
    // a new square costs as if nothing were laid: 1 Stone pays for it and the next three
    sim.inventory.add('stone', 1);
    expect(sim.groundCost.affordableStyle(SLABS)).toBe(4);
    // lifting an old square gives nothing; relaying it is a new square like any other
    const [x, z] = keys[0].split(',').map(Number);
    expect(sim.paths.lift(x, z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(1);
    expect(sim.paths.lay(SLABS, GROUND, x, z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    // laying over an old square (gravel on old slabs) gives nothing back for it, and is paid within the same Stone
    const [x2, z2] = keys[1].split(',').map(Number);
    expect(sim.paths.lay(GRAVEL, GROUND, x2, z2)).toBe(true);
    expect([sim.inventory.count('stone'), sim.groundCost.laidAt(LAY_COST.stone)]).toEqual([0, 2]);
    // lifting the two paid squares gives the 1 Stone back; the four old ones still give nothing
    sim.paths.lift(x, z);
    sim.paths.lift(x2, z2);
    expect(sim.inventory.count('stone')).toBe(1);
    for (const k of keys.slice(2)) sim.paths.lift(...(k.split(',').map(Number) as [number, number]));
    expect(sim.inventory.count('stone')).toBe(1);
    // it loads again the same: what is still free stays free
    const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(again.state.laidFree ?? []).toEqual([]);
  });

  it('styles at the same cost share one total; a swap at the same cost is free, a swap to another refunds one and pays the other', () => {
    withStyle(SETTS, () => withStyle(BRICK, () => {
      const { sim, lawn } = parkLawn();
      sim.inventory.add('stone', 1);
      sim.inventory.add('clay', 1);
      // 2 slabs and 2 setts: 4 squares of Stone, 1 Stone
      sim.paths.lay(SLABS, GROUND, lawn[0].x, lawn[0].z);
      sim.paths.lay(SLABS, GROUND, lawn[1].x, lawn[1].z);
      sim.paths.lay(SETTS.id, GROUND, lawn[2].x, lawn[2].z);
      expect(sim.paths.lay(SETTS.id, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
      expect(sim.inventory.count('stone')).toBe(0);
      expect(sim.groundCost.affordableStyle(SETTS.id)).toBe(0);
      // slabs over setts with no Stone left: the same cost, nothing to pay
      expect(sim.paths.layProblem(SLABS, GROUND, lawn[3].x, lawn[3].z)).toBeUndefined();
      expect(sim.paths.lay(SLABS, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
      expect(sim.inventory.count('stone')).toBe(0);
      // brick over a slab: 3 squares of Stone now (still 1 paid), and 1 Clay
      expect(sim.paths.lay(BRICK.id, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
      expect([sim.inventory.count('stone'), sim.inventory.count('clay')]).toEqual([0, 0]);
      // lifting the brick and one more slab: 2 squares of Stone (1 paid), the Clay back
      sim.paths.lift(lawn[3].x, lawn[3].z);
      sim.paths.lift(lawn[0].x, lawn[0].z);
      expect([sim.inventory.count('stone'), sim.inventory.count('clay')]).toEqual([0, 1]);
      sim.paths.lift(lawn[1].x, lawn[1].z);
      sim.paths.lift(lawn[2].x, lawn[2].z);
      expect(sim.inventory.count('stone')).toBe(1);
    }));
  });

  it('a swap at the same cost passes with nothing on hand whatever is laid (1, 5 or 9 squares: the refund pays for it)', () => {
    withStyle(SETTS, () => {
      for (const n of [1, 5, 9]) {
        const { sim, lawn } = parkLawn();
        sim.inventory.add('stone', paidFor(4, n));
        for (let i = 0; i < n; i++) expect(sim.paths.lay(SLABS, GROUND, lawn[i].x, lawn[i].z), `slab ${i} of ${n}`).toBe(true);
        expect(sim.inventory.count('stone'), `${n}`).toBe(0);
        const t = lawn[n - 1];
        expect(sim.paths.layProblem(SETTS.id, GROUND, t.x, t.z), `${n}`).toBeUndefined();
        expect(sim.paths.lay(SETTS.id, GROUND, t.x, t.z), `${n}`).toBe(true);
        expect([sim.inventory.count('stone'), sim.paths.styleAt(t.x, t.z)], `${n}`).toEqual([0, SETTS.id]);
        // the square after them is already paid for (n is 1 past a step of 4)
        expect(sim.paths.layProblem(SETTS.id, GROUND, lawn[n].x, lawn[n].z), `${n}`).toBeUndefined();
      }
    });
  });

  it('a swap to another item pays that item and gives back its own: Sand for soft sand over a slab, the Stone back', () => withStyle(SOFT, () => {
    const GRAVEL = SOFT.id;
    const { sim, lawn } = parkLawn();
    sim.inventory.add('stone', 1);
    sim.paths.lay(SLABS, GROUND, lawn[0].x, lawn[0].z);
    // no Sand: gravel over the slab is refused (its Stone refund doesn't pay in Sand), and the slab stays
    expect(sim.paths.layProblem(GRAVEL, GROUND, lawn[0].x, lawn[0].z)).toMatch(/^Needs Sand/);
    expect(sim.paths.lay(GRAVEL, GROUND, lawn[0].x, lawn[0].z)).toBe(false);
    expect([sim.paths.styleAt(lawn[0].x, lawn[0].z), sim.inventory.count('stone')]).toEqual([SLABS, 0]);
    // with Sand: the gravel takes 1 Sand and the slab's Stone comes back
    sim.inventory.add('sand', 1);
    expect(sim.paths.lay(GRAVEL, GROUND, lawn[0].x, lawn[0].z)).toBe(true);
    expect([sim.inventory.count('stone'), sim.inventory.count('sand')]).toEqual([1, 0]);
  }));

  it('the drag preview and letting go agree, over a run that mixes new squares and swaps', () => {
    withStyle(SETTS, () => {
      // 6 slabs laid for 2 Stone (0 left); setts dragged over 12 squares: the 6 slabs (swaps) and 6 new ones, mixed
      const { sim, lawn } = parkLawn();
      sim.inventory.add('stone', 2);
      const run = lawn.slice(0, 12);
      for (const i of [0, 2, 4, 6, 8, 10]) sim.paths.lay(SLABS, GROUND, run[i].x, run[i].z);
      expect(sim.inventory.count('stone')).toBe(0);
      const plan = sim.groundCost.planDrag(SETTS.id, run);
      const laid = run.map((t) => sim.paths.lay(SETTS.id, GROUND, t.x, t.z));
      expect(plan.ok).toEqual(laid);
      // the swaps all go; 2 Stone pays for 8 squares, so 2 of the new ones fit
      expect(laid.filter(Boolean).length).toBe(8);
      expect(plan.text).toBe('Already paid for: enough for 8 of 12. Dig or fetch more Stone');
      // 8 slabs, 0 Stone, setts dragged over all 8: all of it goes down
      const b = parkLawn();
      b.sim.inventory.add('stone', 2);
      const eight = b.lawn.slice(0, 8);
      for (const t of eight) b.sim.paths.lay(SLABS, GROUND, t.x, t.z);
      const p2 = b.sim.groundCost.planDrag(SETTS.id, eight);
      expect(p2.ok.every(Boolean)).toBe(true);
      expect(eight.every((t) => b.sim.paths.lay(SETTS.id, GROUND, t.x, t.z))).toBe(true);
    });
  });

  it('when paying fails after all, the square is refused and nothing changes (the old square stays, its refund taken back)', () => withStyle(BRICK, () => {
    const { sim, lawn } = parkLawn();
    sim.inventory.add('stone', 1);
    sim.inventory.add('clay', 1);
    const a = lawn[0];
    sim.paths.lay(SLABS, GROUND, a.x, a.z);
    // the store, a crate or the pack changes between the check and the charge: the next pay fails, once
    const real = sim.inventory.pay.bind(sim.inventory);
    let failNext = true;
    sim.inventory.pay = ((c: Parameters<typeof real>[0], at?: Parameters<typeof real>[1]) => {
      if (failNext) {
        failNext = false;
        return false;
      }
      return real(c, at);
    }) as typeof sim.inventory.pay;
    const fails: string[] = [];
    sim.bus.on('action.failed', (e) => fails.push(e.reason));
    expect(sim.paths.lay(BRICK.id, GROUND, a.x, a.z)).toBe(false);
    expect([sim.paths.styleAt(a.x, a.z), sim.inventory.count('stone'), sim.inventory.count('clay')]).toEqual([SLABS, 0, 1]);
    expect(sim.state.laid).toEqual({ [SLABS]: [`${a.x},${a.z}`] });
    expect(fails).toHaveLength(1);
    // a bare square too
    failNext = true;
    expect(sim.paths.lay(BRICK.id, GROUND, lawn[1].x, lawn[1].z)).toBe(false);
    expect([sim.paths.laidAt(lawn[1].x, lawn[1].z), sim.inventory.count('clay')]).toEqual([undefined, 1]);
  }));

  it('a new game has no free squares', () => {
    const sim = fresh();
    expect(sim.state.laidFree ?? []).toEqual([]);
  });
});

/**
 * #925 (owner): laying only ever costs materials Bloombot can always get more of. Each cost material, and the source
 * of it that never runs out.
 */
const SOURCES: Record<string, string> = {
  stone: 'dug at the Stone dig spots, which fill again in minutes',
  sand: 'dug at the Sand dig spots on the beach, which fill again in minutes',
  clay: 'turns up now and then while digging at any dig spot',
  glass: 'made from Sand at the workbench, known from the start',
  timber: 'salvage piles that fill again, and pruning orchard trees',
};

describe('#925: every material laying costs has a source that never runs out', () => {
  it('the cost materials are exactly the ones with a never-ending source, and nothing costs Compost', () => {
    const items = new Set<string>([...Object.values(LAY_COST).map((c) => c.item), ...GROUND_STYLES.flatMap((st) => (st.cost ? [st.cost.item] : []))]);
    expect([...items].sort()).toEqual(Object.keys(SOURCES).sort());
    expect(Object.keys(LAY_GET).sort()).toEqual(Object.keys(SOURCES).sort());
    expect(items.has('compost')).toBe(false);
  });

  it('Stone and Sand: dig spots of each, that fill again', () => {
    for (const m of ['stone', 'sand']) expect(DIG_SPOTS.filter((p) => p.material === m).length, `${m}: ${SOURCES[m]}`).toBeGreaterThan(0);
    expect(DIG.refillDays).toBeGreaterThan(0);
    expect(DIG.refillDays).toBeLessThanOrEqual(0.1);
  });

  it('Clay: digging at a dig spot turns it up about as often as DIG.clay says; a salvage pile never does', () => {
    expect(DIG.clay.chance).toBeGreaterThan(0);
    expect(DIG.clay.n).toBeGreaterThan(0);
    const sim = afterPark();
    const spot = DIG_SPOTS.find((p) => p.material === 'stone' && !sim.salvage.problem(p.id))!;
    const N = 200;
    let clay = 0;
    sim.bus.on('pile.salvaged', (e) => (clay += e.clay ?? 0));
    for (let i = 0; i < N; i++) {
      sim.state.salvage!.piles[spot.id] = DIG.units;
      delete sim.state.salvage!.pack.stone;
      delete sim.state.salvage!.pack.clay;
      sim.salvage.salvage(spot.id);
    }
    const want = N * DIG.clay.chance * DIG.clay.n;
    expect(clay, SOURCES.clay).toBeGreaterThan(want * 0.75);
    expect(clay).toBeLessThan(want * 1.25);
    // the same digs from a fresh game turn up the same Clay (the sim's own dice)
    const again = afterPark();
    let clay2 = 0;
    again.bus.on('pile.salvaged', (e) => (clay2 += e.clay ?? 0));
    for (let i = 0; i < N; i++) {
      again.state.salvage!.piles[spot.id] = DIG.units;
      delete again.state.salvage!.pack.stone;
      delete again.state.salvage!.pack.clay;
      again.salvage.salvage(spot.id);
    }
    expect(clay2).toBe(clay);
    // a salvage pile gives only its own material
    const pile = allPiles().find((q) => !q.dig && q.material !== 'clay' && !sim.salvage.problem(q.id))!;
    delete sim.state.salvage!.pack.clay;
    const before = sim.inventory.count('clay');
    for (let i = 0; i < 6 && !sim.salvage.problem(pile.id); i++) sim.salvage.salvage(pile.id);
    expect(sim.inventory.count('clay')).toBe(before);
  });

  it('Glass: made from Sand at the workbench from the start, so it never waits on salvage', () => {
    const r = MATERIAL_RECIPES.find((x) => x.id === 'glass')!;
    expect(r).toMatchObject({ cost: { sand: 2 }, makes: 1, unlock: { home: true } });
    const sim = fresh();
    sim.inventory.add('sand', 4);
    expect(sim.crafting.components().map((x) => x.id)).toContain('glass');
    expect(sim.crafting.craft('glass', 2)).toBe(2);
    sim.crafting.work(r.seconds * 2);
    expect([sim.inventory.count('sand'), sim.inventory.count('glass')]).toEqual([0, 2]);
  });

  it('Timber: salvage piles of it that fill again, and orchard trees give it when pruned', () => {
    expect(allPiles().some((p) => !p.dig && p.material === 'timber'), SOURCES.timber).toBe(true);
    expect(SALVAGE.refillDays).toBeGreaterThan(0);
    expect(ORCHARD.timber).toBeGreaterThan(0);
  });
});
