import * as pc from 'playcanvas';
import { Sim } from '../src/gameplay/Sim';
import { GROUND, createInitialState } from '../src/core/GameState';
import { Pollinators } from '../src/rendering/Pollinators';
import { initLowPoly } from '../src/rendering/Shapes';
import { describe, expect, it } from 'vitest';
import { butterflyPath } from '../src/rendering/Butterflies';
import { Skeleton } from './helpers/gltfPose';

describe('butterfly flight between flowers', () => {
  const from = new pc.Vec3(1, .4, 1);
  const to = new pc.Vec3(1, .8, 4);
  function sample(t: number, swallow = false) {
    const point = new pc.Vec3();
    butterflyPath(point, from, to, t, 3, 1.2, swallow, false);
    return point;
  }

  it('arcs over the flowers and brakes to a stop at the chosen perch', () => {
    expect(sample(0).distance(from)).toBeLessThan(1e-6);
    expect(sample(1.5).y).toBeGreaterThan(to.y + .2);
    expect(sample(2.999).distance(to)).toBeLessThan(.0001);
    expect(sample(3.01).distance(to)).toBeLessThan(1e-6);
  });

  it('uses a distinct glide for the swallowtail', () => {
    expect(sample(1.5).distance(sample(1.5, true))).toBeGreaterThan(.02);
  });
});

describe.each(['butterfly', 'swallowtail', 'bumblebee'])('%s wing rig', (kind) => {
  const insect = new Skeleton('assets/raw/models/visitors/' + kind + '.glb');
  const duration = insect.clipLength('follow');
  it('beats both wing pairs symmetrically and closes the loop', () => {
    const poses = Array.from({ length: 71 }, (_, i) => insect.pose('follow', i / 70 * duration));
    for (const pair of ['Fore', 'Hind']) {
      const heights = poses.map((p) => p['tip' + pair + 'L'][1]);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(.015);
      expect(heights[70]).toBeCloseTo(heights[0], 6);
      for (const p of poses) {
        expect(Math.abs(p['tip' + pair + 'L'][1] - p['tip' + pair + 'R'][1])).toBeLessThan(.009);
      }
    }
  });

  it('uses a short final flare and places its legs back beneath it', () => {
    const seconds = insect.clipLength('climb');
    expect(seconds).toBeCloseTo(.48);
    const landed = insect.pose('climb', seconds);
    expect(landed.legL0[1]).toBeLessThan(landed.spine[1]);
    expect(landed.legR2[1]).toBeLessThan(landed.spine[1]);
  });
});

it('a foraging bee flies continuously between flower visits, including the switch to a new perch', () => {
  const canvas = { width: 1, height: 1, getContext: () => null, addEventListener() {}, removeEventListener() {}, style: {} } as unknown as HTMLCanvasElement;
  const app = new pc.AppBase(canvas);
  const opts = new pc.AppOptions();
  opts.graphicsDevice = new pc.NullGraphicsDevice(canvas);
  opts.componentSystems = [pc.RenderComponentSystem];
  app.init(opts);
  initLowPoly(opts.graphicsDevice);
  try {
    const sim = new Sim(createInitialState(7));
    for (let x = 5; x < 13; x++) for (let z = 7; z < 13; z++) {
      const tile = sim.grid.get(GROUND, x, z)!;
      if (tile.blocked || tile.feature === 'water') continue;
      tile.ground = 'restored';
      tile.pollution = 0;
      tile.bloom = 4;
      sim.grid.touch(tile);
    }
    const swarm = new Pollinators(sim, app.root);
    const rect = { x0: 4, z0: 6, x1: 13, z1: 13 };
    swarm.update(1 / 30, rect);
    const bee = app.root.findByName('bee')!;
    const origin = bee.getPosition().clone();
    const previous = origin.clone();
    let farthest = 0;
    for (let frame = 0; frame < 300; frame++) {
      swarm.update(1 / 30, rect);
      const now = bee.getPosition();
      expect(now.distance(previous)).toBeLessThan(.2);
      farthest = Math.max(farthest, now.distance(origin));
      previous.copy(now);
    }
    expect(farthest).toBeGreaterThan(.6);
  } finally {
    app.destroy();
  }
});
