import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { ISLAND_GEN, regionPond } from '../src/core/OldCityLayout';
import { wallDrop, weirEdge } from '../src/rendering/ChunkRenderer';

// Two holes in the island's cliffs, seen from out at sea (loading shot 6): a Keeper's garden pond (the Glasshouse's,
// the Cistern's) straddles a terrace step, so both tiles across the step are water and the terrace took the edge for
// a canal's weir. A weir draws a faint curtain of foam instead of the wall, so the sky showed through where the wall
// should be. A pond is still water on its own level: the wall stays.
describe('ponds across a terrace step keep their wall', () => {
  const s0 = createInitialState(7);
  s0.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(s0);
  const gen = sim.areas.map.gen;
  const feature = (x: number, z: number) => sim.grid.get(GROUND, x, z)?.feature;

  it('the two holes from loading shot 6 (and a third in Mast Row) are walls again', () => {
    for (const [x, z, dx, dz] of [
      [-41, 2, 1, 0], // the Glasshouse pond, by the office block
      [-41, 3, 1, 0],
      [-41, 4, 1, 0],
      [36, 34, 0, 1], // the Cistern pond, beside the ramp down
      [37, 34, 0, 1],
      [9, -7, 1, 0], // the Mast Row pond (out of that shot)
      [9, -6, 1, 0],
    ]) {
      // the case is real: water on both sides of a drop
      expect(wallDrop(x, z, dx, dz, gen)).toBeDefined();
      expect(feature(x, z)).toBe('water');
      expect(feature(x + dx, z + dz)).toBe('water');
      expect(weirEdge(feature, x, z, dx, dz)).toBe(false);
    }
  });

  it('no pond anywhere on the island pours over a weir', () => {
    let ponds = 0;
    for (let z = -100; z < 120; z++)
      for (let x = -100; x < 120; x++) {
        if (!regionPond(x, z) || feature(x, z) !== 'water') continue;
        ponds++;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (wallDrop(x, z, dx, dz, gen) !== undefined) expect(weirEdge(feature, x, z, dx, dz), `${x},${z} ${dx},${dz}`).toBe(false);
      }
    expect(ponds).toBeGreaterThan(0);
  });

  it('a canal dropping a level still pours over its weir', () => {
    // Saltwind's canal steps down a level at the mill
    for (const x of [-3, -2]) {
      expect(wallDrop(x, 21, 0, 1, gen)).toBeDefined();
      expect(weirEdge(feature, x, 21, 0, 1)).toBe(true);
    }
  });
});
