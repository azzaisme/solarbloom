import { solidTileTop } from '../src/app/WorldSolids';
import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { activeApron } from '../src/rendering/OldMarket';
import { openIsland } from './helpers';

it('reaches the market stalls, salvage, hall and Tally from the gate on their own level', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const s = openIsland(new Sim(state)),
    w = new Walker(s);
  const tile = (x: number, z: number) => s.grid.get(GROUND, x, z)!;
  let stalls = 0;
  for (let x = 16; x < 48; x++)
    for (let z = 0; z < 32; z++) {
      const t = tile(x, z);
      if (t.prop === 'stall') {
        stalls++;
        expect(activeApron(t, tile)).toBe(false);
      } else if (!t.prop?.startsWith('pile:') && !(x === 32 && z === 14) && !(x === 19 && z === 10)) continue;
      const route = w.pathOrNearest(
        GROUND,
        16.5,
        7.5,
        (a, b) => Math.hypot(a - x, b - z) <= 1.5 && tile(a, b).level === t.level,
        t,
        22000,
      );
      expect(route.reached, t.id).toBe(true);
    }
  expect(stalls).toBeGreaterThan(0);
  const stall = tile(28, 15),
    apron = tile(28, 16);
  apron.ground = 'restored';
  expect(activeApron(stall, tile)).toBe(true);
  expect(activeApron(tile(30, 12), tile)).toBe(false);
  apron.ground = 'polluted';
  expect(activeApron(stall, tile)).toBe(false);
  expect(s.build.footprintProblem(GROUND, 28, 16, 2, ['polluted'])).toBeUndefined();
  expect(s.build.footprintProblem(GROUND, 24, 12, 2, ['polluted'])).toBeTruthy();
});

it('keeps the camera out of restored stalls and repeaters', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = openIsland(new Sim(state));
  for (const [x, z, height] of [
    [28, 15, 1.4],
    [16, -29, 2.14],
  ]) {
    const y = sim.grid.surfaceY(GROUND, x + 0.5, z + 0.5);
    sim.grid.get(GROUND, x, z);
    expect(solidTileTop(sim, x, z, y)).toBeCloseTo(y + height);
  }
});
