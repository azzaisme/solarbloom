import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { DEFAULT_STYLE, groundStyle, LAY_COST } from '../src/data/ground';
import { cost, paidFor, rateLabel, squaresFor, type LayCost } from '../src/gameplay/GroundCost';
import { FREE_LAYING } from '../src/gameplay/LaidPaths';
import { Sim } from '../src/gameplay/Sim';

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
  it('the starting styles cost Stone (paving, gravel) and Compost (farm soil); grass is free', () => {
    expect(groundStyle(DEFAULT_STYLE.paving).cost).toEqual(LAY_COST.stone);
    expect(groundStyle(DEFAULT_STYLE.sand).cost).toEqual(LAY_COST.stone);
    expect(groundStyle(DEFAULT_STYLE.soil).cost).toEqual(LAY_COST.compost);
    expect(groundStyle(DEFAULT_STYLE.grass).cost).toBeUndefined();
    for (const c of Object.values(LAY_COST)) expect(c.per).toBe(4);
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
    expect(sim.groundCost.previewStyle(SLABS, 12)).toMatchObject({ fits: 8, units: 2 });
    expect(sim.groundCost.previewStyle(SLABS, 12).text).toMatch(/enough for 8 of 12/);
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
    const { sim, lawn } = parkLawn();
    sim.inventory.add('stone', 1);
    sim.inventory.add('compost', 1);
    // 2 slabs and 2 gravel: 4 squares of Stone, 1 Stone
    sim.paths.lay(SLABS, GROUND, lawn[0].x, lawn[0].z);
    sim.paths.lay(SLABS, GROUND, lawn[1].x, lawn[1].z);
    sim.paths.lay(GRAVEL, GROUND, lawn[2].x, lawn[2].z);
    expect(sim.paths.lay(GRAVEL, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    expect(sim.groundCost.affordableStyle(GRAVEL)).toBe(0);
    // slabs over gravel with no Stone left: the same cost, nothing to pay
    expect(sim.paths.layProblem(SLABS, GROUND, lawn[3].x, lawn[3].z)).toBeUndefined();
    expect(sim.paths.lay(SLABS, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    // farm soil over a slab: 3 squares of Stone now (still 1 paid), and 1 Compost
    expect(sim.paths.lay(SOIL, GROUND, lawn[3].x, lawn[3].z)).toBe(true);
    expect([sim.inventory.count('stone'), sim.inventory.count('compost')]).toEqual([0, 0]);
    // lifting the soil and one more slab: 2 squares of Stone (1 paid), the Compost back
    sim.paths.lift(lawn[3].x, lawn[3].z);
    sim.paths.lift(lawn[0].x, lawn[0].z);
    expect([sim.inventory.count('stone'), sim.inventory.count('compost')]).toEqual([0, 1]);
    sim.paths.lift(lawn[1].x, lawn[1].z);
    sim.paths.lift(lawn[2].x, lawn[2].z);
    expect(sim.inventory.count('stone')).toBe(1);
  });

  it('a new game has no free squares', () => {
    const sim = fresh();
    expect(sim.state.laidFree ?? []).toEqual([]);
  });
});
