import { describe, expect, it } from 'vitest';
import { cliffPoint, islandCliff, type CliffEdge } from '../src/rendering/IslandCliffs';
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
  const boxes: { center: Point; size: Point }[] = [];
  islandCliff(
    {
      tri(color, a, c, d, n) {
        triangles.push({ color, a, c, d, n });
      },
      add(_, __, center, size) {
        boxes.push({ center, size });
      },
    },
    e,
  );
  return { triangles, boxes };
}
describe('#1020 exposed terraces', () => {
  it('joins along both axes through negative and positive chunk edges, across detail and restoration changes', () => {
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const a = { ...edge, dx, dz };
      const b = { ...a, x: a.x + Math.abs(dz), z: a.z + Math.abs(dx), restored: true, far: true };
      for (let layer = 0; layer < 3; layer++)
        for (let row = 0; row <= 10; row++) expect(cliffPoint(a, 3, layer, row)).toEqual(cliffPoint(b, 0, layer, row));
    }
  });
  it('keeps the upper plot flush, closes free corners, and seals beds down below the foot', () => {
    const e: CliffEdge = { ...edge, joins: [false, false], bottom: edge.bottom - 2 * OLD_CITY.levelHeight };
    for (let col = 0; col <= 3; col++) {
      expect(cliffPoint(e, col, 0, 0)).toEqual([e.x + col / 3, e.top, e.z + 1]);
      for (let i = 0; i < 2; i++) expect(cliffPoint(e, col, i, 10)).toEqual(cliffPoint(e, col, i + 1, 0));
    }
    for (let row = 0; row <= 10; row++) for (const col of [0, 3]) expect(cliffPoint(e, col, 0, row)[2]).toBe(e.z + 1);
    const { triangles } = draw(e);
    expect(Math.min(...triangles.flatMap((t) => [t.a[1], t.c[1], t.d[1]]))).toBe(e.bottom);
    for (const t of triangles) expect(Math.hypot(...t.n)).toBeCloseTo(1, 6);
  });
  it('anchors growth on an actual shelf, keeping the same roots when distant and after rebuilding', () => {
    const live = { ...edge, restored: true };
    const near = draw(live),
      far = draw({ ...live, far: true }),
      dead = draw(edge);
    expect(draw(live)).toEqual(near);
    expect(near.triangles.length).toBeGreaterThan(far.triangles.length);
    expect(far.triangles.length).toBeGreaterThan(dead.triangles.length);
    // Each bed has ten intervals plus its submerged skirt, three quads across.
    const base = 11 * 3 * 2;
    const root = near.triangles[base].a;
    expect(far.triangles[base].a).toEqual(root);
    expect(
      [4, 8].some((row) => {
        const a = cliffPoint(edge, 1, 0, row),
          b = cliffPoint(edge, 2, 0, row);
        const t = (root[0] - a[0]) / (b[0] - a[0]);
        return t >= 0 && t <= 1 && a.every((v, i) => Math.abs(v + t * (b[i] - v) - root[i]) < 1e-8);
      }),
    ).toBe(true);
    for (let i = 0; i < base; i++) expect(near.triangles[i].a).toEqual(dead.triangles[i].a);
  });
  it('keeps the retaining wall footing and coping in place when it blooms', () => {
    const e = { ...edge, masonry: true };
    const { boxes } = draw(e);
    expect(boxes).toEqual(draw({ ...e, restored: true }).boxes);
    expect(boxes[0].size[1]).toBeCloseTo(e.top - e.bottom);
    expect(boxes.every((b) => b.size.every((v) => v > 0))).toBe(true);
  });
});

it('joins the moss fringe across adjacent tiles at mixed detail in every orientation', () => {
  for (const [dx, dz] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ]) {
    const a = { ...edge, dx, dz, restored: true };
    const b = { ...a, x: a.x + Math.abs(dz), z: a.z + Math.abs(dx), far: true };
    const seam = (tile: CliffEdge) => {
      const pts = draw(tile)
        .triangles.slice(-24)
        .flatMap((t) => [t.a, t.c, t.d]);
      return new Set(pts.filter((p) => (dz ? p[0] === b.x : p[2] === b.z)).map((p) => p.join(',')));
    };
    expect(seam(a).size).toBe(5);
    expect(seam(a)).toEqual(seam(b));
  }
});
