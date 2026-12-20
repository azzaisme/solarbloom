import { expect, it } from 'vitest';
import { islandGarden } from '../src/rendering/IslandGardens';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import type { BankGeo } from '../src/rendering/Shore';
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
        patch(g: BankGeo) {
          expect([...g.pos, ...g.nrm, ...g.col].every(Number.isFinite)).toBe(true);
          expect(g.idx.every((i) => i >= 0 && i < g.pos.length / 3)).toBe(true);
          for (let i = 0; i < g.pos.length; i += 3) points.push([g.pos[i], g.pos[i + 1], g.pos[i + 2]]);
        },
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

it('keeps both ends of each curved rock ring joined in position, tint and lighting', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(state);
  for (const far of [true, false])
    for (const x of [4, 11]) {
      const patches: BankGeo[] = [];
      const mesh = {
        patch(g: BankGeo) {
          patches.push(g);
        },
        add() {},
        tri() {},
      } as unknown as MeshBuilder;
      const tile = sim.grid.get(GROUND, x, 39)!;
      tile.ground = 'restored';
      shoreRock(mesh, tile, 0, far);
      const arch = patches.reduce((a, b) => (a.pos.length > b.pos.length ? a : b));
      const stride = ((x === 4 ? 16 : 48) * (far ? 1 : 3) + 1) * 3;
      for (const key of ['pos', 'nrm', 'col'] as const) {
        const seam = arch[key].slice(-stride);
        seam.forEach((value, i) => expect(value).toBeCloseTo(arch[key][i], 6));
      }
      for (let i = 0; i < arch.pos.length; i += 3) {
        const [px, py] = arch.pos.slice(i, i + 2);
        if (Math.abs(px - (x === 4 ? 5 : 12)) < 0.75) expect(py).toBeGreaterThan(2);
      }
    }
});

it('keeps sea oats off every jetty plank and roots dry grass without rectangular stands', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(state);
  const pieces: string[] = [];
  const mesh = {
    add(kind: string) { pieces.push(kind); },
    patch() { pieces.push('patch'); },
    tri() { pieces.push('blade'); },
  } as unknown as MeshBuilder;
  for (const ground of ['restored', 'polluted'] as const)
    for (let x = 7; x < 10; x++)
      for (let z = 45; z < 49; z++)
        islandGarden(mesh, { ...sim.grid.get(GROUND, x, z)!, variant: 4, ground }, 0, 'saltwind');
  expect(pieces).toEqual([]);
  for (let x = 1; x <= 7; x++)
    islandGarden(mesh, { ...sim.grid.get(GROUND, x, 43)!, x, z: 43, variant: 4, feature: 'sand', ground: 'polluted', blocked: false, prop: undefined }, 0, 'saltwind');
  expect(pieces).toContain('blade');
  expect(pieces).not.toContain('box');
});
