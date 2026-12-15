import { expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { headlessApp } from './helpers';
import { salvageGeo } from '../src/rendering/SalvageArt';
import { Vfx } from '../src/rendering/Vfx';
import { MATERIALS } from '../src/data/salvage';

it('keeps salvage templates finite, inside a tile, and cached across chunk rebuilds', () => {
  const models = Object.values(MATERIALS)
    .flatMap((m) => m.models)
    .filter((m) => m !== 'salvage-steel');
  for (const model of models) {
    const g = salvageGeo(model);
    expect(salvageGeo(model)).toBe(g);
    expect(g.tris, model).toBeGreaterThan(0);
    expect(g.tris, model).toBeLessThan(6500);
    expect(g.nrm.every(Number.isFinite)).toBe(true);
    expect(g.idx.every((i) => i < g.pos.length / 4)).toBe(true);
    let radius = 0;
    for (let i = 0; i < g.pos.length; i += 4) radius = Math.max(radius, Math.hypot(g.pos[i], g.pos[i + 2]));
    const maxScale = model === 'rubble-pile' ? 1.21 : model.startsWith('salvage-') ? 1.05 : 1.45;
    expect(radius * maxScale, model).toBeLessThanOrEqual(0.51);
  }
});

it('pops loose parts, bounces on the sampled floor, settles, then follows the moving pack', () => {
  const { app, root, device, destroy } = headlessApp();
  try {
    app.systems.add(new pc.LightComponentSystem(app));
    const fx = new Vfx(root, device);
    const active = fx['pickups'].active;
    const collect = (amount = 3) => fx.collect(new pc.Vec3(0, 0.2, 0), 'scrap', amount);
    fx.pickupTarget.set(1, 0.5, 0);
    fx.pickupFloor = () => undefined;
    collect();
    expect(active).toHaveLength(0);
    fx.pickupFloor = (x) => (x > 0 ? 0.09 : undefined);
    collect(0);
    expect(active).toHaveLength(0);
    collect();
    expect(active.map((f) => f.part.kind)).toEqual(['gears', 'copper', 'steel']);
    const first = active[0];
    const mesh = first.part.entity;
    fx.update(0.36);
    expect(active.every((f) => f.part.entity.getPosition().y > 0.55)).toBe(true);
    fx.update(first.impact - 0.36);
    expect(mesh.getPosition().y).toBeCloseTo(first.end.y);
    fx.update(0.1);
    expect(mesh.getPosition().y).toBeGreaterThan(first.end.y + 0.04);
    fx.update(0.4);
    for (const f of active) {
      expect(f.part.entity.getPosition().y - f.part.height).toBeCloseTo(0.093);
    }
    const landed = mesh.getPosition().clone();
    fx.pickupTarget.set(3, 0.6, 0);
    fx.update(0.06);
    expect(mesh.getPosition().equals(landed)).toBe(true);
    fx.update(first.lift + 0.36 - first.age);
    expect(mesh.getPosition().x).toBeGreaterThan(landed.x + 0.5);
    fx.pickupTarget.set(4, 0.6, 0);
    fx.update(0.27);
    expect(mesh.getPosition().distance(fx.pickupTarget)).toBeLessThan(0.3);
    fx.update(0.8);
    expect(active).toHaveLength(0);
    expect(mesh.enabled).toBe(false);
    fx.density = 0.45;
    collect();
    expect(active).toHaveLength(1);
    expect(active[0].part.entity).toBe(mesh);
    for (let i = 0; i < 15; i++) {
      fx.pickupTarget.x += 0.46;
      fx.update(0.1);
    }
    expect(active).toHaveLength(1);
    fx.pickupTarget.set(30, 0.6, 0);
    fx.update(0.01);
    expect(active).toHaveLength(0);
    collect();
    expect(active).toHaveLength(0);
    fx.pickupTarget.set(1, 0.5, 0);
    fx.reducedMotion = true;
    collect();
    expect(active).toHaveLength(0);
    expect(fx['particles'].some((p) => p.active)).toBe(true);
  } finally {
    destroy();
  }
});
