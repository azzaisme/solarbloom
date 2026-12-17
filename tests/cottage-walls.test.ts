import { expect, it, vi } from 'vitest';
import { cottageWalls } from '../src/rendering/CottageWalls';
import { MeshBuilder } from '../src/rendering/ChunkRenderer';
import { FoliageBuilder } from '../src/rendering/Foliage';
import { PALETTE } from '../src/rendering/Palette';
import { bulbPosition } from '../src/rendering/PowerLines';
import type { BankGeo } from '../src/rendering/Shore';

it('cuts real openings through the plaster on all four walls and plants the restored boxes', () => {
  for (const alive of [true, false]) {
    const b = new MeshBuilder();
    const parts = vi.spyOn(b, 'add');
    const fb = new FoliageBuilder();
    let plants = 0;
    fb.add = () => { plants++; };
    let surface = 0;
    b.patch = (g: BankGeo) => {
      for (let i = 0; i < g.idx.length; i += 3) {
        const [a, c, d] = g.idx.slice(i, i + 3).map(k => k * 3);
        const u = (k: number) => g.pos[k] * g.nrm[k + 2] - g.pos[k + 2] * g.nrm[k];
        const y = (k: number) => g.pos[k + 1];
        surface += ((u(c) - u(a)) * (y(d) - y(a)) - (u(d) - u(a)) * (y(c) - y(a))) / 2;
      }
    };
    cottageWalls(b, fb, {x: 0, z: -3, w: 3, d: 3, storeys: 2, style: 7}, 0, .42, PALETTE.house.plaster, alive);
    expect(surface).toBeCloseTo(4 * 2.75 * .84 - .24 * (15 * .195 + .301), 5);
    expect(plants > 0).toBe(alive);
    const lit = parts.mock.calls.filter(call => call[4] === .8);
    expect(lit.length > 0).toBe(alive);
    expect(lit.length).toBeLessThan(15);
  }
});

it('suspends bulbs directly beneath each segment without duplicating the midpoint', () => {
  const wire: [number, number, number][] = [[0, 1, 0], [1, 1.5, 0], [2, 1.5, 0], [3, 1, 0]];
  expect(bulbPosition(wire, 0, 2, .06)).toEqual([.375, 1.1575, 0]);
  expect(bulbPosition(wire, 1, 2, .06)).toEqual([1.125, 1.47, 0]);
  expect(bulbPosition(wire.reverse(), 1, 2, .06)).toEqual([1.875, 1.47, 0]);
});
