import { expect, it } from 'vitest';
import { gardenSprayGeo, turfGeo } from '../src/rendering/Flora';
import { shootWindow, TrMeshBuilder } from '../src/rendering/transitions/TrMeshBuilder';
import { SEM_A, SEM_B, SEM_C } from '../src/rendering/transitions/TransitionMaterial';
import { headlessApp } from './helpers';

const front = { x: 0.5, z: 0.5, radius: 0.81, seconds: 0.575 };

it('sends growth out from the impact, leaving time for the last flower to settle', () => {
  const centre = shootWindow(front, 0.5, 0.5, 2.6, false);
  const edge = shootWindow(front, 1.31, 0.5, 2.6, false);
  const flower = shootWindow(front, 1.31, 0.5, 2.6, true);
  expect(edge.start).toBeGreaterThan(centre.start);
  expect(edge.start * 2.6).toBeGreaterThanOrEqual(front.seconds);
  expect(flower.start).toBeGreaterThan(edge.start);
  expect(flower.end).toBeLessThan(1);
});

it('anchors rotated grass at individual roots and keeps each opening flower on its stem', () => {
  const { device, destroy } = headlessApp();
  try {
    const builder = new TrMeshBuilder();
    builder.pen.mode = 1;
    builder.pen.d = 2.6;
    builder.pulseFront = front;
    const turf = turfGeo(1, 0, 2);
    builder.addGeo(turf, 0.5, 0, 0.5, Math.PI / 2, 0.8);
    const first = builder.verts;
    const flowers = gardenSprayGeo(1);
    builder.addGeo(flowers, 0.5, 0, 0.5, 0, 1);
    const mesh = builder.build(device)!;
    const a: number[] = [], b: number[] = [], c: number[] = [];
    mesh.getVertexStream(SEM_A, a);
    mesh.getVertexStream(SEM_B, b);
    mesh.getVertexStream(SEM_C, c);
    expect(turf.shoots!.length).toBeGreaterThan(1);
    for (const shoot of turf.shoots!) {
      const i = shoot.first * 4;
      expect(a[i + 2]).toBe(6);
      expect(c[i]).toBeCloseTo(0.5 - shoot.root[2] * 0.8);
      expect(c[i + 2]).toBeCloseTo(0.5 + shoot.root[0] * 0.8);
      expect(b[i + 1]).toBeLessThan(1);
    }
    expect(flowers.shoots!.some(s => s.bud)).toBe(true);
    for (const shoot of flowers.shoots!) {
      if (!shoot.bud) continue;
      const i = (first + shoot.bud.first) * 4;
      const stem = (first + shoot.first) * 4;
      expect(b[i + 3]).toBe(1);
      expect(b[stem + 3]).toBe(0);
      expect(b.slice(i, i + 2)).toEqual(b.slice(stem, stem + 2));
      expect(c.slice(i, i + 3)).toEqual(c.slice(stem, stem + 3));
    }
    mesh.destroy();
  } finally { destroy(); }
});
