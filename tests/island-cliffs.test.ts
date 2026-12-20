import type { BankGeo } from '../src/rendering/Shore';
import { describe, expect, it } from 'vitest';
import { islandCliff, stairBank, type CliffEdge } from '../src/rendering/IslandCliffs';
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
      for (const [index, rows] of [9, 5, 9].entries()) {
        for (const key of ['pos', 'nrm', 'col'] as const) {
          const left = near.patches[index][key].slice(-3 * rows);
          const right = far.patches[index][key].slice(0, 3 * rows);
          left.forEach((value, i) => expect(value).toBeCloseTo(right[i], 6));
        }
      }
      expect(draw({ ...a, restored: false }).patches[0]).toEqual(near.patches[0]);
    }
  });
  it('joins the rock, shoulder and moss on both halves of each bend', () => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        for (const turn of [-1, 1] as const) {
          const outside = turn === 1;
          const a: CliffEdge = {
            ...edge,
            dz: sz,
            restored: true,
            joins: [false, false],
            turns: sx > 0 ? [0, turn] : [turn, 0],
          };
          const b: CliffEdge = {
            ...edge,
            x: edge.x + (outside ? 0 : sx),
            z: edge.z + (outside ? 0 : sz),
            dx: sx * turn,
            dz: 0,
            restored: true,
            far: true,
            joins: [false, false],
            turns: sz * turn > 0 ? [0, turn] : [turn, 0],
          };
          const left = draw(a),
            right = draw(b);
          for (const [index, rows] of [9, 5, 9].entries()) {
            const end = (p: number[], side: number) => (side > 0 ? p.slice(-3 * rows) : p.slice(0, 3 * rows));
            for (const key of ['pos', 'col', 'nrm'] as const) {
              const first = end(left.patches[index][key], sx);
              const second = end(right.patches[index][key], sz * turn);
              first.forEach((v, i) => expect(v).toBeCloseTo(second[i], key === 'nrm' ? 3 : 6));
            }
          }
          const x = left.patches[0].pos.at(sx > 0 ? -27 : 0)!;
          expect((x - edge.x - (sx > 0 ? 1 : 0)) * sx * turn).toBeGreaterThan(0);
        }
  });
  it('joins the shared drop below a one-level step and wraps the upper ledge', () => {
    const rise = OLD_CITY.levelHeight;
    const low: CliffEdge = { ...edge, joins: [true, false], restored: true, bottom: edge.bottom - 4 * rise };
    const high: CliffEdge = {
      ...low,
      x: low.x + 1,
      top: low.top + rise,
      far: true,
      joins: [false, true],
      turns: [1, 0],
      returnDepth: [rise],
    };
    const end: CliffEdge = {
      ...high,
      dx: -1,
      dz: 0,
      bottom: low.top - SLAB_TOP - LOOK.wall.footSink,
      joins: [true, false],
      turns: [0, 1],
      returnDepth: [undefined, rise],
    };
    const a = draw({ ...low, adjacent: [undefined, high] }).patches;
    const b = draw({ ...high, adjacent: [low, undefined] }).patches;
    const c = draw(end).patches;
    const count = a[0].pos.length / 11;
    for (const key of ['pos', 'col', 'nrm'] as const) {
      const left = a[0][key].slice(-count);
      const right = b[0][key].slice(6 * 3, 6 * 3 + count);
      left.forEach((v, i) => expect(v).toBeCloseTo(right[i], key === 'nrm' ? 3 : 6));
    }
    expect(b[0].pos[3 * 15 + 2]).toBeGreaterThan(low.z + 1.1);
    for (const i of [1, 2]) {
      const length = c[i].pos.length / 6;
      c[i].pos.slice(-length).forEach((v, k) => expect(v).toBeCloseTo(b[i].pos[k], 6));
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
      patches: [rock, apron, mat],
    } = draw(e);
    for (const patch of [rock, apron, mat]) {
      const rows = patch.pos.length / 33;
      for (let i = 0; i < patch.pos.length; i += 3) {
        const [x, y, z] = patch.pos.slice(i, i + 3);
        if (x === e.x || x === e.x + 1) expect(z).toBe(e.z + 1);
        if (patch === rock && (i / 3) % rows === 0) {
          expect(y).toBe(e.top);
          const lip = ((i / 3 / rows) * 5 + 4) * 3;
          expect(apron.pos.slice(lip, lip + 3)).toEqual([x, y, z]);
        }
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
    expect(draw(edge).patches).toHaveLength(2);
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

describe('island stair flanks', () => {
  function bank(e: CliffEdge, grade: [number, number], slopes?: [number, number]) {
    const patches: BankGeo[] = [];
    stairBank(
      {
        patch(g) {
          patches.push(g);
        },
        tri() {},
        add() {
          throw Error('Unexpected masonry on a stair flank');
        },
      },
      { ...e, grade, slopes },
    );
    return patches;
  }
  it('continues through flat landings and detail changes in every direction', () => {
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const a = { ...edge, dx, dz, bottom: 12, restored: true };
      const b = { ...a, x: a.x + Math.abs(dz), z: a.z + Math.abs(dx), far: true };
      const left = bank(a, [18.6, 18], [-0.6, 0]),
        right = bank(b, [18, 18], [-0.6, 0]);
      for (const i of [0, 1, 2]) {
        const stride = left[i].pos.length / 19;
        for (const key of ['pos', 'col', 'nrm'] as const) {
          const end = left[i][key].slice(-stride);
          const start = right[i][key].slice(0, stride);
          end.forEach((v, k) => expect(v).toBeCloseTo(start[k], 6));
        }
      }
      for (const patch of [...left, ...right])
        expect([...patch.pos, ...patch.nrm, ...patch.col].every(Number.isFinite)).toBe(true);
    }
  });
  it('shares unit normals and colour where the shoulder rolls into the face', () => {
    for (const far of [true, false]) {
      const [wall, rim] = bank({ ...edge, far, bottom: 12 }, [18.6, 18]);
      const columns = far ? 13 : 19;
      for (let i = 0; i < columns; i++) {
        const a = (i * wall.pos.length) / columns,
          c = ((i + 1) * rim.pos.length) / columns - 3;
        for (const key of ['pos', 'col', 'nrm'] as const)
          for (let k = 0; k < 3; k++) expect(wall[key][a + k]).toBeCloseTo(rim[key][c + k], 6);
        expect(Math.hypot(...wall.nrm.slice(a, a + 3))).toBeCloseTo(1, 6);
      }
    }
  });
  it('keeps the bare support unchanged when the moss returns and closes the free ends', () => {
    const e: CliffEdge = { ...edge, joins: [false, false], bottom: 12 };
    const dead = bank(e, [18.6, 18]);
    const live = bank({ ...e, restored: true }, [18.6, 18]);
    expect(dead).toHaveLength(2);
    expect(live.slice(0, 2)).toEqual(dead);
    expect(live.length).toBeGreaterThan(2);
    const wall = dead[0].pos;
    for (let i = 0; i < wall.length; i += 3) {
      if (wall[i] === e.x || wall[i] === e.x + 1) expect(wall[i + 2]).toBe(e.z + 1);
      if ((i + 3) % (wall.length / 19) === 0) expect(wall[i + 1]).toBeCloseTo(e.bottom);
    }
  });
});
