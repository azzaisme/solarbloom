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

it('arcs a successful pickup to the moving pack, recycles the pool and respects motion settings', () => {
  const { app, root, device, destroy } = headlessApp();
  try {
    app.systems.add(new pc.LightComponentSystem(app));
    const fx = new Vfx(root, device);
    const active = () => fx['particles'].filter((p) => p.active);
    const collect = (amount = 3) => fx.collect(new pc.Vec3(0, 0.2, 0), '#ce8643', amount);
    fx.pickupTarget.set(1, 0.5, 0);
    collect(0);
    expect(active()).toHaveLength(0);
    collect();
    expect(active()).toHaveLength(13);
    fx.update(0.22);
    expect(active().every((p) => p.y > 0.4)).toBe(true);
    fx.pickupTarget.set(1.6, 0.6, 0);
    fx.update(0.22);
    expect(active().every((p) => p.x > 0.4)).toBe(true);
    fx.update(0.5);
    expect(active()).toHaveLength(0);
    fx.density = 0.45;
    collect();
    expect(active()).toHaveLength(6);
    fx.pickupTarget.set(30, 0.6, 0);
    fx.update(0.01);
    expect(active()).toHaveLength(0);
    collect();
    expect(active()).toHaveLength(0);
    fx.pickupTarget.set(1, 0.5, 0);
    fx.reducedMotion = true;
    collect();
    expect(active().length).toBeGreaterThan(0);
    expect(active().every((p) => !p.pickup)).toBe(true);
  } finally {
    destroy();
  }
});
