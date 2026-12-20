import { WeatherVisuals } from '../src/rendering/WeatherVisuals';
import { COMPONENT_IDS, COMPONENTS } from '../src/data/crafting';
import { loosePart } from '../src/rendering/SalvageArt';
import { expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { headlessApp } from './helpers';
import { Vfx } from '../src/rendering/Vfx';
import { sidestep } from '../src/rendering/FaunaPlan';
import { GrassContact } from '../src/rendering/Foliage';

function withFx(run: (fx: Vfx) => void) {
  const { app, root, device, destroy } = headlessApp();
  try {
    app.systems.add(new pc.LightComponentSystem(app));
    run(new Vfx(root, device));
  } finally {
    destroy();
  }
}

it('hands off parts in order, with a distinct impact for each and no replay after pause', () => {
  withFx((fx) => {
    const from = new pc.Vec3(0, 0.5, 0),
      to = new pc.Vec3(1, 0.1, 0);
    const flying = fx['pickups']['outbound'];
    const arrival = fx.deliver(from, to, 'scrap', 3, 'spark');
    expect(flying.map((f) => f.part.kind)).toEqual(['gears', 'copper', 'steel']);
    fx.update(0.1);
    expect(flying[0].part.entity.getPosition().y).toBeGreaterThan(0.5);
    expect(flying[1].part.entity.enabled).toBe(false);
    const pos = flying[0].part.entity.getPosition().clone();
    fx.update(0);
    expect(flying[0].part.entity.getPosition().equals(pos)).toBe(true);
    fx.update(arrival - 0.3);
    expect(flying).toHaveLength(2);
    expect(fx['particles'].filter((p) => p.active)).toHaveLength(5);
    fx.update(0.21);
    expect(flying).toHaveLength(0);
    expect(fx['particles'].filter((p) => p.active)).toHaveLength(15);
    fx.update(2);
    expect(fx['particles'].some((p) => p.active)).toBe(false);
  });
});

it('reserves pool space for pickups and cancels in-flight deliveries on reduced motion', () => {
  withFx((fx) => {
    const p = new pc.Vec3(0, 0.4, 0);
    for (let i = 0; i < 20; i++) fx.deliver(p, new pc.Vec3(2, 0, 0), 'seeds', 12, 'soil');
    expect(fx['pickups']['outbound']).toHaveLength(8);
    fx.collect(p, 'steel', 3);
    expect(fx['pickups'].active).toHaveLength(3);
    fx.reducedMotion = true;
    fx.update(0.2);
    expect(fx['pickups']['outbound']).toHaveLength(0);
    expect(fx['pickups'].active).toHaveLength(0);
    expect(fx.deliver(p, p, 'seeds', 1, 'soil')).toBe(0);
    fx.step(p, 'water', 0, 1);
    expect(fx['particles'].some((p) => p.active)).toBe(false);
  });
});

it('kicks up material at the foot and lands it on the terrace, leaving solid paths quiet', () => {
  withFx((fx) => {
    const at = new pc.Vec3(2, 3, 4);
    fx.step(at, 'stone', 0, 1);
    fx.step(at, 'wood', 0, 1);
    expect(fx['particles'].some((p) => p.active)).toBe(false);
    fx.step(at, 'grass', 0, 1);
    const leaves = fx['particles'].filter((p) => p.active);
    expect(leaves).toHaveLength(3);
    expect(leaves.every((p) => p.leaf)).toBe(true);
    for (let i = 0; i < 54; i++) fx.update(1 / 60);
    expect(leaves.every((p) => p.y === p.floor && p.y > 3)).toBe(true);
    fx.step(at, 'water', 0, 1);
    expect(fx['rings'].some((r) => r.active)).toBe(true);
    fx.update(2);
    fx.scatter(at, 'soil', 5);
    const clods = fx['particles'].filter((p) => p.active);
    for (let i = 0; i < 39; i++) fx.update(1 / 60);
    expect(clods.every((p) => p.rebound === 0 && p.y >= 3)).toBe(true);
    fx.update(2);
    fx.burst(at, 2);
    expect(fx['particles'].filter((p) => p.active).every((p) => p.floor === undefined)).toBe(true);
  });
});

it('leaves a short grass wake, resets it after travel and releases it for reduced motion', () => {
  const contact = new GrassContact();
  contact.update(0.1, 1, 0, 0, true);
  contact.update(0.05, 1.5, 0, 0, true);
  expect(contact['wake'][0]).toBeGreaterThan(1);
  expect(contact['wake'][0]).toBeLessThan(1.5);
  contact.update(0.05, 30, 4, 10, true);
  expect(contact['wake'][0]).toBe(30);
  contact.update(0.05, 30, 4, 10, false);
  expect(contact['feet'][3]).toBe(0);
});

it('animals move away, turn along a bank and stay put when boxed in', () => {
  const at = { x: 0.88, z: 0.5 },
    walker = { x: 0, z: 0.5 };
  const free = sidestep(at, walker, at, 2, () => true)!;
  expect(free.x).toBeGreaterThan(at.x + 0.9);
  expect(sidestep(at, walker, at, 2, (x) => x !== 1)).toBeUndefined();
  const near = { x: 0.65, z: 0.5 };
  const turn = sidestep(near, walker, near, 2, (x) => x === 0)!;
  expect(turn.x).toBeLessThan(1);
  expect(Math.abs(turn.z - near.z)).toBeGreaterThan(0.4);
});

it('gives every crafted component a finite, hand-sized mesh', () => {
  for (const id of COMPONENT_IDS) {
    const geo = loosePart(id, COMPONENTS[id].colour);
    expect(geo.nrm.every(Number.isFinite), id).toBe(true);
    expect(geo.tris, id).toBeGreaterThan(20);
    expect(geo.pos.every((v, i) => i % 4 === 3 || Math.abs(v) < 0.2), id).toBe(true);
  }
});

it('samples rain impacts outside and stops for shelter, low effects and reduced motion', () => {
  const { app, root, destroy } = headlessApp();
  try {
    const weather = new WeatherVisuals(app, root);
    let hits = 0;
    weather.onRainHit = () => hits++;
    const center = new pc.Vec3();
    for (let i = 0; i < 120; i++) weather.update(1 / 30, { kind: 'rain' }, center);
    expect(hits).toBeGreaterThan(0);
    const outside = hits;
    weather.update(1, { kind: 'rain', indoors: true }, center);
    weather.lowVfx = true;
    weather.update(1, { kind: 'storm' }, center);
    weather.lowVfx = false;
    weather.reducedMotion = true;
    weather.update(1, { kind: 'storm' }, center);
    expect(hits).toBe(outside);
  } finally {
    destroy();
  }
});
