import { describe, expect, it } from 'vitest';
import { groundStyle, DEFAULT_STYLE, LAY_COST } from '../src/data/ground';
import { DIG } from '../src/data/salvage';
import { paidFor } from '../src/gameplay/GroundCost';
import { afterPark, digFor } from './dig-balance';

/**
 * #925 balance check. Owner's decision (30 Nov, option C): laying stays at 1 per 4 squares with quick digging, and a
 * 100-square path at about 3 to 4 minutes of digging is accepted. Measured on the real map and dig rules
 * (tests/dig-balance.ts): the first path after the park is restored digs spots that start full, so it is quicker; the
 * paths after it dig spots that are filling again, which is the rate a player settles into.
 */
const PATH = 100;

describe('#925: digging pays for paths', () => {
  it('a 100-square path of the starting paving: quick from full spots, about 3 to 4 minutes once they are dug out', () => {
    const cost = groundStyle(DEFAULT_STYLE.paving).cost!;
    expect(cost).toEqual({ item: 'stone', per: 4 });
    const need = paidFor(cost.per, PATH);
    expect(need).toBe(25);
    const sim = afterPark();
    const first = digFor(sim, 'stone', need);
    // each path is laid (its Stone spent) and the digging for the next starts straight away. Single paths swing (one
    // waits for the spots to fill, the next finds them full again), so the steady rate is the average over several.
    const spend = () => {
      delete sim.state.salvage!.pack.stone;
      delete sim.state.salvage!.store.stone;
    };
    const after: number[] = [];
    for (let i = 0; i < 6; i++) {
      spend();
      after.push(digFor(sim, 'stone', need).seconds / 60);
    }
    const steady = after.reduce((a, b) => a + b, 0) / after.length;
    console.log(`[925 balance] 100 squares = ${need} Stone. First path: ${(first.seconds / 60).toFixed(1)} min (${first.digs} digs, ${Math.round(first.walked)} tiles). The next six: ${after.map((m) => m.toFixed(1)).join(', ')} min, ${steady.toFixed(1)} min each on average. (Spots hold ${DIG.units}, ${DIG.perTake} a dig, full again in ${DIG.refillDays} game days.)`);
    expect(first.seconds / 60).toBeLessThan(4);
    expect(steady).toBeGreaterThan(2.5);
    expect(steady).toBeLessThan(4.5);
  }, 60_000);

  it('Sand never runs out either: 100 squares of a soft sand (the #917 sands cost Sand), again and again', () => {
    // a soft sand costs LAY_COST.sand, as #917's golden and shell sand do (gravels and pebbles cost Stone)
    const soft = LAY_COST.sand;
    expect(soft).toEqual({ item: 'sand', per: 4 });
    expect(paidFor(soft.per, PATH)).toBe(25);
    const sim = afterPark();
    const runs: number[] = [];
    for (let i = 0; i < 4; i++) {
      delete sim.state.salvage!.pack.sand;
      delete sim.state.salvage!.store.sand;
      runs.push(digFor(sim, 'sand', 25).seconds / 60);
    }
    const steady = runs.slice(1).reduce((a, b) => a + b, 0) / (runs.length - 1);
    console.log(`[925 balance] 100 squares of soft sand = 25 Sand: ${runs.map((m) => m.toFixed(1)).join(', ')} min (${steady.toFixed(1)} each after the first)`);
    expect(steady).toBeLessThan(4.5);
  }, 60_000);
});
