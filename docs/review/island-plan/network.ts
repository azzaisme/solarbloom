import { createInitialState, GROUND } from '../../../src/core/GameState';
import { ISLAND_GEN, seaCell } from '../../../src/core/OldCityLayout';
import { heightAt } from '../../../src/core/Height';
import { Sim } from '../../../src/gameplay/Sim';
import { Walker, BOT } from '../../../src/gameplay/Walker';
import { REGIONS } from '../../../src/data/oldcity';
import { openIsland } from '../../../tests/helpers';

function snapshot(gen: number) {
  const state = createInitialState(7);
  state.layers[0].gen = gen;
  const s = openIsland(new Sim(state)),
    w = new Walker(s);
  const grid = [];
  for (let z = -96; z < 112; z++) {
    const row = [];
    for (let x = -96; x < 112; x++) {
      const t = s.grid.get(GROUND, x, z)!;
      row.push(seaCell(x, z, gen) ? -2 : t.feature === 'water' ? -1 : t.level);
    }
    grid.push(row);
  }
  const marks = REGIONS.map((r) => [r.name, r.landmark.x, r.landmark.z]);
  marks.push(['Fountain', 8, 8]);
  const trips = [];
  if (gen === ISLAND_GEN)
    for (const [name, x, z] of [...marks, ['Summit', 57, -63]] as [string, number, number][]) {
      const route = w.pathOrNearest(
        GROUND,
        9.5,
        45.5,
        (a, b) => Math.hypot(a - x, b - z) < (name === 'Summit' ? 0.1 : 1.51),
        { x, z },
        22000,
      );
      if (!route.reached) throw Error(name);
      const points = route.path.map((p) => [p.x, p.z, heightAt(p.x, p.z, gen)]);
      const length = points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
      trips.push({ name, points, seconds: Math.round(length / BOT.walk) });
    }
  return { gen, grid, marks, trips };
}
console.log(JSON.stringify([snapshot(5), snapshot(ISLAND_GEN)]));
