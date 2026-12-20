import { solidTileTop } from '../src/app/WorldSolids';
import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { activeApron, tradingBooth } from '../src/rendering/OldMarket';
import { openIsland } from './helpers';

it('reaches the market stalls, salvage, hall and Tally from the gate on their own level', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const s = openIsland(new Sim(state)),
    w = new Walker(s);
  const tile = (x: number, z: number) => s.grid.get(GROUND, x, z)!;
  let stalls = 0;
  for (let x = 16; x < 48; x++)
    for (let z = 0; z < 32; z++) {
      const t = tile(x, z);
      if (t.prop === 'stall') {
        stalls++;
        expect(activeApron(t, tile)).toBe(false);
      } else if (!t.prop?.startsWith('pile:') && !(x === 32 && z === 14) && !(x === 19 && z === 10)) continue;
      const route = w.pathOrNearest(
        GROUND,
        16.5,
        7.5,
        (a, b) => Math.hypot(a - x, b - z) <= 1.5 && tile(a, b).level === t.level,
        t,
        22000,
      );
      expect(route.reached, t.id).toBe(true);
    }
  expect(stalls).toBeGreaterThan(0);
  const stall = tile(28, 15),
    apron = tile(28, 16);
  apron.ground = 'restored';
  expect(activeApron(stall, tile)).toBe(true);
  expect(activeApron(tile(30, 12), tile)).toBe(false);
  apron.ground = 'polluted';
  expect(activeApron(stall, tile)).toBe(false);
  expect(s.build.footprintProblem(GROUND, 28, 16, 2, ['polluted'])).toBeUndefined();
  expect(s.build.footprintProblem(GROUND, 24, 12, 2, ['polluted'])).toBeTruthy();
});

it('keeps the camera out of restored stalls and repeaters', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = openIsland(new Sim(state));
  for (const [x, z, height] of [
    [28, 15, 1.4],
    [16, -29, 2.14],
  ]) {
    const y = sim.grid.surfaceY(GROUND, x + 0.5, z + 0.5);
    sim.grid.get(GROUND, x, z);
    expect(solidTileTop(sim, x, z, y)).toBeCloseTo(y + height);
  }
});

it('varies broken stall silhouettes within the original tile and camera clearance, consistently across rebuilds', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = openIsland(new Sim(state));
  const heights = new Set<number>();
  for (let x = 16; x < 48; x++) for (let z = 0; z < 32; z++) {
    const tile = sim.grid.get(GROUND, x, z)!;
    if (tile.prop !== 'stall') continue;
    const draw = () => {
      const boxes: number[][] = [];
      tradingBooth({
        grey: 0,
        add(_, __, [u, h, w], size) {
          const [a, b, c] = typeof size === 'number' ? [size, size, size] : size;
          boxes.push([Math.abs(u - x - 0.5) + a / 2, h - b / 2, h + b / 2, Math.abs(w - z - 0.5) + c / 2]);
        },
      }, tile, 0, false);
      return boxes;
    };
    const boxes = draw();
    expect(draw()).toEqual(boxes);
    expect(boxes.every(([u, bottom, top, w]) => u <= 0.5 && w <= 0.5 && bottom >= 0 && top <= 1.4)).toBe(true);
    heights.add(Math.round(100 * Math.max(...boxes.map(box => box[2]))));
  }
  expect(heights.size).toBeGreaterThan(2);
});

it('keeps the canvas, lights and stock attached after each stall is repaired', () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = openIsland(new Sim(state));
  const tile = sim.grid.get(GROUND, 28, 15)!;
  type Part = { p: number[]; size: number[] };
  const supported = (parts: Part[]) => {
    const live = new Set(parts.filter(({ p, size }) => p[1] - size[1] / 2 <= .002));
    for (const a of live) {
      for (const b of parts) {
        if (a.p.every((v, i) => Math.abs(v - b.p[i]) <= (a.size[i] + b.size[i]) / 2 + .002)) live.add(b);
      }
    }
    return live.size === parts.length;
  };
  expect(supported([{p: [0, .51, 0], size: [1, 1, 1]}])).toBe(false);
  for (const open of [true, false]) {
    const parts: Part[] = [];
    tradingBooth({
      grey: 0,
      add(_, __, p, s) { parts.push({ p, size: typeof s === 'number' ? [s, s, s] : s }); },
      addGeo(g, x, y, z) {
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < g.pos.length; i += 4) {
          for (let j = 0; j < 3; j++) {
            lo[j] = Math.min(lo[j], g.pos[i+j]);
            hi[j] = Math.max(hi[j], g.pos[i+j]);
          }
          expect(Math.hypot(g.nrm[i/4*3], g.nrm[i/4*3+1], g.nrm[i/4*3+2])).toBeCloseTo(1, 4);
        }
        expect(hi[1] + y).toBeLessThan(1.4);
        expect(Math.max(...g.idx)).toBeLessThan(g.pos.length / 4);
        parts.push({ p: [x, y, z].map((v,i) => v + (lo[i]+hi[i])/2), size: hi.map((v,i) => v-lo[i]) });
      },
    }, tile, 0, open);
    expect(parts.length).toBeGreaterThan(20);
    expect(supported(parts)).toBe(true);
  }
});
