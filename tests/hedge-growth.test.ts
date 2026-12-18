// #980 follow-up (owner, 18 Dec 2026): the green, flowering growth on the park side of the dead hedges waits for the
// fountain. The intro says the island is "all dry and dead now", so a new park's hedges are dead on both sides; the
// growth comes in as the fountain wakes, and a save whose fountain already flows keeps it.
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { PARK } from '../src/core/Areas';
import { Sim } from '../src/gameplay/Sim';
import { parkHedgeGrows } from '../src/rendering/HedgeLine';

/** The fountain reaches its first step, as FountainSystem.tick does once its delivery and condition are met. */
const wake = (sim: Sim) => (sim.fountain as unknown as { advance(): void }).advance();

describe('the park side of the hedges grows only once the fountain flows', () => {
  it('a new garden: the fountain is dry and the hedges carry no growth', () => {
    const sim = new Sim(createInitialState(7));
    expect(sim.state.progression.coreActivated).toBe(false);
    expect(parkHedgeGrows(sim)).toBe(false);
  });

  it('the fountain\'s first step brings it, and the park clears with the fountain already flowing (so the rebuild sees the growth)', () => {
    const sim = new Sim(createInitialState(7));
    expect(sim.fountain.next()?.tier).toBe(1);
    const seen: { area: string; grows: boolean }[] = [];
    sim.bus.on('area.cleared', ({ areaId }) => seen.push({ area: areaId, grows: parkHedgeGrows(sim) }));
    let tier = 0;
    sim.bus.on('fountain.tier', (e) => (tier = e.tier));
    wake(sim);
    expect(tier).toBe(1);
    expect(parkHedgeGrows(sim)).toBe(true);
    expect(seen.find((c) => c.area === PARK)).toEqual({ area: PARK, grows: true });
  });

  it('an older save whose fountain already flows keeps the growth', () => {
    const state = createInitialState(7);
    state.progression.coreActivated = true;
    state.progression.coreActivatedAt = 120;
    const sim = new Sim(JSON.parse(JSON.stringify(state)));
    expect(parkHedgeGrows(sim)).toBe(true);
  });
});
