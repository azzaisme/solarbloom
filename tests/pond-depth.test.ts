import * as pc from 'playcanvas';
import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { PARK_LAYOUT } from '../src/data/city';
import { Sim } from '../src/gameplay/Sim';
import { Fauna } from '../src/rendering/Fauna';
import { WATER } from '../src/rendering/Water';

it('keeps the first pond’s koi between the sunken floor and the surface on their terrace', () => {
  const sim = new Sim(createInitialState(7));
  for (const [x, z] of PARK_LAYOUT.pond) {
    const t = sim.grid.get(GROUND, x, z)!;
    t.ground = 'restored';
    t.bloom = 2;
  }
  sim.ecosystem.has = kind => kind === 'koi';
  new pc.AppBase({ id: 'pond-depth' } as HTMLCanvasElement);
  const root = new pc.Entity();
  const fauna = new Fauna(sim, root);
  // Headless PlayCanvas has no primitive renderer. Keep the real slot assignment and actor transforms.
  const actors = fauna as unknown as {
    makeKoi(): unknown;
    actor(root: pc.Entity, parts: pc.Entity[], kind: string): unknown;
  };
  actors.makeKoi = () => {
    const fish = new pc.Entity('fish');
    root.addChild(fish);
    return actors.actor(fish, [], 'koi');
  };
  fauna.update(.1, { x0: 0, z0: 9, x1: 5, z1: 15 }, { quality: 'high', reducedMotion: true, fireflies: false });
  const fish = root.children.filter(c => c.name === 'fish');
  expect(fish.length).toBeGreaterThan(0);
  for (const f of fish) {
    const { x, y, z } = f.getPosition();
    const surface = sim.grid.surfaceY(GROUND, x, z) - WATER.drop;
    expect(y).toBeGreaterThan(surface - WATER.pondDepth);
    expect(y).toBeLessThan(surface - .08);
  }
});
