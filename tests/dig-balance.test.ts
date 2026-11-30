import { describe, expect, it } from 'vitest';
import { DIG } from '../src/data/salvage';
import { paidFor } from '../src/gameplay/GroundCost';
import { afterPark, digFor } from './dig-balance';

/**
 * #925 balance check (owner's target): in a fresh game, after the park is restored, about 15 minutes of digging pays
 * for a 100-square path. Measured on the real map and dig rules (tests/dig-balance.ts).
 */
const minutesFor = (per: number, squares = 100) => {
  const need = paidFor(per, squares);
  const run = digFor(afterPark(), 'stone', need);
  return { need, minutes: run.seconds / 60, ...run };
};

describe('#925: digging pays for paths', () => {
  it('reports what a 100-square path costs in digging, at each rate', () => {
    for (const per of [1, 2, 4]) {
      const r = minutesFor(per);
      console.log(`[925 balance] 1 Stone per ${per}: ${r.need} Stone, ${r.minutes.toFixed(1)} min (${r.digs} digs, ${Math.round(r.walked)} tiles walked, ${r.trips} trips to the store; dig spot ${DIG.units} units, ${DIG.perTake} a dig, full in ${DIG.refillDays} days)`);
      expect(r.need).toBe(Math.ceil(100 / per));
      expect(r.minutes).toBeGreaterThan(0);
    }
  });

  it('Sand never runs out either', () => {
    const run = digFor(afterPark(), 'sand', 60);
    console.log(`[925 balance] 60 Sand: ${(run.seconds / 60).toFixed(1)} min`);
    expect(run.seconds).toBeGreaterThan(0);
  });
});
