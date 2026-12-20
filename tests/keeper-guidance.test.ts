import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { goalSpot } from '../src/ui/GoalSpot';
import { objectiveSentence } from '../src/ui/ObjectiveCard';
import { walkCost } from '../src/gameplay/Advisor';

function market() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(state);
  state.salvage.tier = 1;
  state.salvage.abilities.push('prune');
  sim.areas.clear('park', true);
  sim.gates.open('g-oldMarket', true);
  const k = sim.keepers.def('tally');
  sim.bot = { roofId: GROUND, x: k.x - 0.5, z: k.z + 0.5 };
  return sim;
}

it('follows the newly opened way, finds a waking gift, then returns to the Keeper', () => {
  const sim = market();
  expect(goalSpot(sim)).toMatchObject({ kind: 'keeper', name: 'the sleeping robot' });
  expect(objectiveSentence(sim).next).toContain('{pulse}');
  expect(sim.keepers.pulse('tally')).toBe(true);
  const supply = goalSpot(sim)!;
  expect(supply.kind).toBe('pile');
  expect(walkCost(sim, supply.cell.x, supply.cell.z)).toBeDefined();
  sim.inventory.add('scrap', 5);
  expect(goalSpot(sim)).toMatchObject({ kind: 'keeper', name: 'Tally' });
  expect(sim.keepers.interact('tally')).toBe('woke');
  sim.inventory.add('timber', 10);
  expect(goalSpot(sim)).toMatchObject({ kind: 'keeper', name: 'Tally' });
  expect(sim.keepers.interact('tally')).toBe('done');
  expect(goalSpot(sim)?.patchKeeperId).toBe('tally');
});

it('finishes local ground, gathers the shortfall and hands in at the landmark', () => {
  const sim = market();
  const id = 'oldMarket';
  sim.state.salvage.keepers.tally = { step: 'landmark' };
  sim.works.start(id);
  const tile = goalSpot(sim)!;
  expect(tile.kind).toBe('spot');
  expect(sim.restoration.checkPulse(sim.grid.get(GROUND, tile.cell.x, tile.cell.z)!).ok).toBe(true);
  expect(objectiveSentence(sim).next).toContain('tiles left');
  for (const t of sim.areas.tiles(id)) {
    if (sim.areas.counts(id).restored >= sim.areas.need(id)) break;
    if (sim.restoration.isEligible(t)) sim.restoration.complete(t, 'pulse');
  }
  expect(sim.landmarks.problem(id)).toBeUndefined();
  expect(goalSpot(sim)?.kind).toBe('pile');
  sim.inventory.add('glass', 20);
  sim.inventory.add('timber', 10);
  expect(goalSpot(sim)).toMatchObject({ kind: 'landmark', name: 'Market Hall' });
  expect(sim.landmarks.interact(id)).toBe('woke');
  expect(sim.landmarks.canTrade()).toBe(true);
});
