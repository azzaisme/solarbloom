import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import type { MeshBuilder } from '../src/rendering/ChunkRenderer';
import { shoreRock } from '../src/rendering/IslandShore';
import { clearCable } from '../src/rendering/PowerLines';

type Point = [number, number, number];
it('keeps the sandstone arch continuous across both walking columns, with headroom at either detail', () => {
  const s = createInitialState(7);
  s.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(s);
  for (const far of [false, true])
    for (const live of [false, true]) {
      const points: Point[] = [];
      const mesh = {
        add(_type: string, _colour: string, p: Point) {
          points.push(p);
        },
        tri(_colour: string, a: Point, b: Point, c: Point, n: Point) {
          if (!n.every(Number.isFinite)) throw Error('Invalid arch normal');
          points.push(a, b, c);
        },
      } as unknown as MeshBuilder;
      for (const x of [4, 5]) {
        const t = sim.grid.get(GROUND, x, 39)!;
        t.ground = live ? 'restored' : 'polluted';
        shoreRock(mesh, t, 0, far);
      }
      const span = points.filter(([x, , z]) => x >= 4.24 && x <= 5.76 && z >= 38 && z <= 41);
      expect(span.length).toBeGreaterThan(0);
      expect(span.filter(([, y]) => y >= 0.8 && y <= 2).slice(0, 3)).toEqual([]);
      expect(span.some(([, y]) => y > 3)).toBe(true);
    }
});

it('raises a sagging lead before the lip and keeps both sockets fixed', () => {
  const points: Point[] = Array.from({ length: 11 }, (_, i) => [i * 0.2, i === 0 ? 0.6 : i === 10 ? 2 : 0.22, 0]);
  const run = clearCable(points, (x) => (x >= 1 ? 1.2 : 0));
  expect(run[0]).toEqual(points[0]);
  expect(run.at(-1)).toEqual(points.at(-1));
  expect(run[4][1]).toBeGreaterThan(1.2);
  expect(run.slice(5, -1).every((p) => p[1] > 1.2)).toBe(true);
  expect(points[4][1]).toBe(0.22);
});
