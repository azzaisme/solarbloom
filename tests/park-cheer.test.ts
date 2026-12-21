// #985: the park's milestone toasts name animals that have come ("A sparrow has landed on the fountain's rim to wait
// for water.", "Rabbits have moved in under the hedge, for the clover.", "The lamps are lit again and the moths have
// found them."). The owner's rule is that every line is true on screen when it plays, so each stage brings its animals.
import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { PARK } from '../src/core/Areas';
import { Sim } from '../src/gameplay/Sim';
import { PARK_CHEER, parkCheer } from '../src/rendering/FaunaPlan';
import { PARK_LAMP_CELLS } from '../src/gameplay/ParkLamps';

function atStage(stage: number): Sim {
  const sim = new Sim(createInitialState(7));
  sim.progression.parkStage = () => stage;
  // the park's edge greened, as it is by halfway
  for (let i = 0; i < 16; i++)
    for (const [x, z] of [[i, 0], [i, 15], [0, i], [15, i]]) {
      const t = sim.grid.peek(GROUND, x, z);
      if (t && !t.blocked && !t.occupantId && (t.feature ?? 'lawn') === 'lawn') t.ground = 'restored';
    }
  return sim;
}

describe('#985: the park cheers up with the animals its toasts name', () => {
  it('nothing has come before the first quarter', () => {
    const c = parkCheer(atStage(0));
    expect([c.sparrow.length, c.rabbits.length, c.moths.length]).toEqual([0, 0, 0]);
  });

  it('a quarter of the way: a sparrow sits on the fountain rim, facing into the basin', () => {
    const sim = atStage(1);
    const c = parkCheer(sim);
    expect(c.sparrow).toHaveLength(1);
    expect(c.rabbits).toHaveLength(0);
    expect(c.moths).toHaveLength(0);
    const f = sim.state.machines.find((m) => m.type === 'core' && sim.areas.areaOf(m) === PARK)!;
    const s = c.sparrow[0];
    const r = Math.hypot(s.home.x - (f.x + f.size / 2), s.home.z - (f.z + f.size / 2));
    expect(r).toBeCloseTo(PARK_CHEER.rimR, 5);
    expect(s.lift).toBe(PARK_CHEER.rimY);
  });

  it('halfway: two rabbits in the lawn at the foot of the park hedge', () => {
    const c = parkCheer(atStage(2));
    expect(c.sparrow).toHaveLength(1);
    expect(c.rabbits).toHaveLength(PARK_CHEER.rabbits);
    for (const r of c.rabbits) {
      const x = Math.floor(r.home.x);
      const z = Math.floor(r.home.z);
      expect(x === 0 || x === 15 || z === 0 || z === 15).toBe(true);
    }
  });

  it('three quarters: moths round every relit lamp', () => {
    const sim = atStage(3);
    const lamps = PARK_LAMP_CELLS.filter(({ x, z }) => sim.grid.peek(GROUND, x, z)?.prop === 'lamp');
    expect(lamps.length).toBeGreaterThan(0);
    const c = parkCheer(sim);
    expect(c.moths).toHaveLength(lamps.length * PARK_CHEER.mothsPerLamp);
    expect(c.moths.every((m) => m.lift === PARK_CHEER.lampY)).toBe(true);
  });

  it('the same world puts them in the same places', () => {
    expect(parkCheer(atStage(3))).toEqual(parkCheer(atStage(3)));
  });
});
