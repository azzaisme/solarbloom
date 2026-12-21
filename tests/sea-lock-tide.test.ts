// #985 (script 17): Tide says "The lock gates are open. The water can do what it likes now." as the Sea Lock wakes,
// a whole ring before the Old Cistern's spring sends the river down the canal. So the open gates let the sea in: the
// channel below the lock floods up to the gates as they open, then the tide comes and goes. It is only the sea's water,
// seen: the river, the watered ground and what a pump draws are unchanged.
import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { canal, lockOpen, RIVER, riverWet, TIDE, tideFront, tideWet } from '../src/core/IslandRiver';
import { TIDE_WATER } from '../src/data/scenes';
import { Sim } from '../src/gameplay/Sim';

function island() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
}

/** The Sea Lock wakes now: its hedge pruned through, Saltwind Beach cleared. */
function wakeLock(sim: Sim) {
  sim.gates.open('g-saltwind', true);
  sim.areas.reveal('saltwind');
  sim.areas.clear('saltwind', true);
}

const after = (sim: Sim, seconds: number) => (sim.state.time += seconds);

describe('the sea in through the open Sea Lock', () => {
  it('a shut lock keeps the channel below it dry (before the Cistern, no river either)', () => {
    const sim = island();
    expect(lockOpen(sim)).toBe(false);
    expect(tideFront(sim)).toBe(RIVER.mouth);
    for (let z = RIVER.lockExit; z < RIVER.mouth; z++) for (let x = -5; x <= 1; x++) expect(riverWet(sim, x, z)).toBe(false);
    // the gate alone is not enough: the lock itself must be awake
    sim.gates.open('g-saltwind', true);
    expect(lockOpen(sim)).toBe(false);
  });

  it('as the gates open the sea floods up the channel from the bay, a row at a time, and reaches the gates', () => {
    const sim = island();
    wakeLock(sim);
    expect(lockOpen(sim)).toBe(true);
    const rows: number[] = [];
    for (let s = 0; s <= TIDE.fill; s += 0.5) {
      rows.push(tideFront(sim));
      after(sim, 0.5);
    }
    // it starts at the mouth and only ever moves up, ending at the lock's exit
    expect(rows[0]).toBe(RIVER.mouth - 1);
    for (let i = 1; i < rows.length; i++) expect(rows[i]).toBeLessThanOrEqual(rows[i - 1]);
    expect(tideFront(sim)).toBe(RIVER.lockExit);
    // every channel cell from the exit down is under water, and the river above the lock is not
    for (let z = RIVER.lockExit; z < RIVER.mouth; z++) for (let x = -5; x <= 1; x++) expect(tideWet(sim, x, z)).toBe(canal(x, z));
    for (let z = RIVER.lip; z < RIVER.lockExit; z++) for (let x = -5; x <= 1; x++) expect(riverWet(sim, x, z)).toBe(false);
  });

  it('the water Tide names is beside the gates: the scene spot is a channel cell, wet once they are open', () => {
    const sim = island();
    expect(canal(TIDE_WATER.x, TIDE_WATER.z)).toBe(true);
    wakeLock(sim);
    after(sim, TIDE.fill);
    expect(tideWet(sim, TIDE_WATER.x, TIDE_WATER.z)).toBe(true);
    expect(sim.water.covered(sim.grid.get(GROUND, TIDE_WATER.x, TIDE_WATER.z))).toBe(true);
  });

  it('then the tide comes and goes: low water bares the top rows by the gates, high water fills them again', () => {
    const sim = island();
    wakeLock(sim);
    after(sim, TIDE.fill);
    expect(tideFront(sim)).toBe(RIVER.lockExit);
    after(sim, TIDE.period / 2);
    expect(tideFront(sim)).toBe(RIVER.lockExit + TIDE.low);
    // still water below that, all the way to the bay
    for (let z = RIVER.lockExit + TIDE.low; z < RIVER.mouth; z++) expect(tideWet(sim, -2, z)).toBe(canal(-2, z));
    expect(tideWet(sim, TIDE_WATER.x, TIDE_WATER.z)).toBe(TIDE_WATER.z >= RIVER.lockExit + TIDE.low);
    after(sim, TIDE.period / 2);
    expect(tideFront(sim)).toBe(RIVER.lockExit);
  });

  it('it is seen only: the channel body holds no more water, so nothing counts as watered or pumpable from it', () => {
    const sim = island();
    const body = sim.water.bodyAt(sim.grid.get(GROUND, -3, RIVER.lockExit));
    const before = body ? sim.water.levelOf(body.id) : 0;
    wakeLock(sim);
    after(sim, TIDE.fill + 1);
    sim.water.tick(TIDE.fill + 1);
    expect(body ? sim.water.levelOf(body.id) : 0).toBe(before);
  });

  it('a save from before this loads with its lock long open: the channel already full', () => {
    const sim = island();
    wakeLock(sim);
    delete sim.state.areas.saltwind!.clearedAt;
    expect(tideFront(sim)).toBeLessThanOrEqual(RIVER.lockExit + TIDE.low);
    expect(tideFront(sim)).toBeGreaterThanOrEqual(RIVER.lockExit);
  });
});
