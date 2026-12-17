import type { BankGeo } from '../src/rendering/Shore';
import { describe, expect, it } from 'vitest';
import { islandCliff, type CliffEdge } from '../src/rendering/IslandCliffs';
import { OLD_CITY } from '../src/data/oldcity';
import { LOOK } from '../src/data/look';
import { SLAB_TOP } from '../src/core/Picking';

const edge: CliffEdge = {
  x: 47,
  z: -65,
  dx: 0,
  dz: 1,
  top: 14 + SLAB_TOP,
  bottom: 14 - OLD_CITY.levelHeight - LOOK.wall.footSink,
  joins: [true, true],
  restored: false,
  masonry: false,
  far: false,
};
type Point = [number, number, number];
function draw(e: CliffEdge) {
  const triangles: { color: string; a: Point; c: Point; d: Point; n: Point }[] = [];
  const patches: BankGeo[] = [];
  const boxes: { center: Point; size: Point }[] = [];
  islandCliff(
    {
      patch(g) {
        patches.push(g);
      },
      tri(color, a, c, d, n) {
        triangles.push({ color, a, c, d, n });
      },
      add(_, __, center, size) {
        boxes.push({ center, size });
      },
    },
    e,
  );
  return { triangles, boxes, patches };
}
describe('#1020 exposed terraces', () => {
  it('matches positions, lighting and colour across chunk and detail boundaries', () => {
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const a = { ...edge, dx, dz, restored: true };
      const b = { ...a, x: a.x + Math.abs(dz), z: a.z + Math.abs(dx), far: true };
      const near = draw(a),
        far = draw(b);
      for (const [index, rows] of [13, 9].entries()) {
        for (const key of ['pos', 'nrm', 'col'] as const) {
          const left = near.patches[index][key].slice(-3 * rows);
          const right = far.patches[index][key].slice(0, 3 * rows);
          left.forEach((value, i) => expect(value).toBeCloseTo(right[i], 6));
        }
      }
      expect(draw({ ...a, restored: false }).patches[0]).toEqual(near.patches[0]);
    }
  });
  it('seals free ends and reaches the exact foot on tall drops', () => {
    const e: CliffEdge = {
      ...edge,
      bottom: edge.bottom - 2 * OLD_CITY.levelHeight,
      joins: [false, false],
      restored: true,
    };
    const {
      patches: [rock, mat],
    } = draw(e);
    for (const patch of [rock, mat]) {
      const rows = patch.pos.length / 33;
      for (let i = 0; i < patch.pos.length; i += 3) {
        const [x, y, z] = patch.pos.slice(i, i + 3);
        if (x === e.x || x === e.x + 1) expect(z).toBe(e.z + 1);
        if (patch === rock && (i / 3) % rows === 0) expect([y, z]).toEqual([e.top, e.z + 1]);
        if (patch === rock && (i / 3) % rows === rows - 1) expect(y).toBeCloseTo(e.bottom, 8);
        expect(Math.hypot(...patch.nrm.slice(i, i + 3))).toBeCloseTo(1, 6);
      }
      expect(patch.idx.every((i) => i >= 0 && i < patch.pos.length / 3)).toBe(true);
    }
  });
  it('keeps roots on rock vertices at both detail levels and leaves dead stone bare', () => {
    const live = { ...edge, restored: true };
    const near = draw(live),
      far = draw({ ...live, far: true });
    expect(draw(live)).toEqual(near);
    expect(near.triangles.length).toBeGreaterThan(far.triangles.length);
    expect(draw(edge).patches).toHaveLength(1);
    const root = far.triangles[0].a;
    expect(near.triangles.some((t) => t.a.every((v, i) => v === root[i]))).toBe(true);
    for (const mesh of [near, far]) {
      const p = mesh.patches[0].pos;
      expect(p.some((_, i) => i % 3 === 0 && root.every((v, j) => p[i + j] === v))).toBe(true);
    }
  });
  it('emits finite detail geometry across orientations and seeds', () => {
    for (let x = -32; x < 32; x++) {
      const { triangles } = draw({ ...edge, x, dx: x % 2 ? 1 : 0, dz: x % 2 ? 0 : -1, restored: x % 3 !== 0 });
      expect(triangles.every((t) => [...t.a, ...t.c, ...t.d, ...t.n].every(Number.isFinite))).toBe(true);
    }
  });
  it('keeps the retaining wall footing and coping in place when it blooms', () => {
    const e = { ...edge, masonry: true };
    const { boxes } = draw(e);
    expect(boxes).toEqual(draw({ ...e, restored: true }).boxes);
    expect(boxes[0].size[1]).toBeCloseTo(e.top - e.bottom);
    expect(boxes.every((b) => b.size.every((v) => v > 0))).toBe(true);
  });
});
