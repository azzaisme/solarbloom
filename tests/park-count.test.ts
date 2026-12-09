import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, isRestorable } from '../src/core/GameState';
import { TIERS } from '../src/data/salvage';
import { TUNING } from '../src/data/tuning';
import { Sim } from '../src/gameplay/Sim';
import { objectiveSentence } from '../src/ui/ObjectiveCard';
import { oldCityHint, oldCityStep } from '../src/ui/OldCityGuide';
import { parkGoal, regionProgress, regionProgressHtml } from '../src/ui/RegionProgress';

/** Green `n` more park tiles. */
function green(sim: Sim, n: number) {
  const tiles = sim.areas.tiles(PARK).filter((t) => isRestorable(t, sim.state.machines) && t.ground !== 'restored');
  for (const t of tiles.slice(0, n)) {
    t.ground = 'restored';
    t.bloom = 1;
    t.pollution = 0;
    sim.grid.touch(t);
  }
}

/** The card's park count ("Park 3 of 60"), if the card has one. */
function cardPark(sim: Sim) {
  const p = objectiveSentence(sim).parts?.find((q) => q.icon === '🌿');
  return p && `${p.have} of ${p.need}`;
}

const key = (a: 'pulse' | 'interact') => (a === 'pulse' ? 'E' : 'Q');

describe('#959: one park count for the card, the guide and the map', () => {
  it('the fountain goal lives in tuning and the fountain asks for exactly that', () => {
    expect(TUNING.park.fountainTiles).toBe(30);
    expect(TIERS[0].needs.parkTiles).toBe(TUNING.park.fountainTiles);
    expect(TUNING.park.fountainTiles).toBeLessThan(TUNING.park.restoredTiles);
  });

  it('before the fountain wakes, the map row, the card and the guide line all count to the fountain goal', () => {
    const sim = new Sim(createInitialState(7));
    const goal = TUNING.park.fountainTiles;
    for (const n of [0, 5, goal - 1, goal, goal + 10]) {
      const have = Math.min(n, goal);
      if (n > 0) green(sim, n - sim.areas.counts(PARK).restored);
      expect(sim.areas.counts(PARK).restored).toBe(n);
      const row = regionProgress(sim, PARK);
      expect(row.target).toBe(goal);
      expect(row.green).toBe(have);
      expect(row.complete).toBe(n >= goal);
      expect(regionProgressHtml(row)).toContain(`${have} of ${goal} patches green`);
      expect(cardPark(sim)).toBe(`${have} of ${goal}`);
      expect(oldCityHint(sim, 3, key).text).toContain(`${have} of ${goal}`);
    }
  });

  it('the park step of the first steps is done at the same count the map ticks', () => {
    const sim = new Sim(createInitialState(7));
    const sv = sim.state.salvage!;
    sv.piles['p-test'] = 1; // a salvage pile taken from (an unknown id is not a dig spot)
    sim.state.stats.tilesRestored = 4;
    sv.pack.seeds = 1;
    green(sim, TUNING.park.fountainTiles - 1);
    expect(oldCityStep(sim)).toBe(3);
    expect(regionProgress(sim, PARK).complete).toBe(false);
    green(sim, 1);
    expect(oldCityStep(sim)).toBe(4);
    expect(regionProgress(sim, PARK).complete).toBe(true);
  });

  it('once the fountain wakes, the map row counts the whole park', () => {
    const sim = new Sim(createInitialState(7));
    green(sim, TUNING.park.fountainTiles);
    expect(parkGoal(sim)).toBe(TUNING.park.fountainTiles);
    sim.state.salvage!.tier = 1;
    expect(parkGoal(sim)).toBe(TUNING.park.restoredTiles);
    const row = regionProgress(sim, PARK);
    expect(row.target).toBe(TUNING.park.restoredTiles);
    expect(row.green).toBe(TUNING.park.fountainTiles);
    expect(row.complete).toBe(false);
    expect(regionProgressHtml(row)).toContain(`${TUNING.park.fountainTiles} of ${TUNING.park.restoredTiles} patches green`);
    // the card has moved on to the next tier, which asks for landmarks, not park tiles
    expect(cardPark(sim)).toBeUndefined();
  });
});
