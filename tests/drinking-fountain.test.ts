import { expect, it } from 'vitest';
import { drinkingFountain } from '../src/rendering/DrinkingFountain';
import { geoBounds } from '../src/core/Solids';
import { cross, dot, sub, type V } from '../src/rendering/TreeGen';

for (const on of [false, true]) {
  it(`keeps the ${on ? 'flowing' : 'dry'} drinking fountain smooth, grounded and inside its plinth`, () => {
    const g = drinkingFountain(on);
    expect(drinkingFountain(on)).toBe(g);
    const bounds = geoBounds(g.pos, 4);
    expect(bounds.r).toBeCloseTo(.4, 5);
    expect(bounds.y0).toBe(0);
    expect(bounds.y1).toBeCloseTo(.93, 2);
    expect(g.tris).toBeLessThan(5000);
    const point = (i: number): V => [g.pos[i*4], g.pos[i*4+1], g.pos[i*4+2]];
    for (let k = 0; k < g.idx.length; k += 3) {
      const [a, b, c] = g.idx.subarray(k, k + 3);
      const face = cross(sub(point(b), point(a)), sub(point(c), point(a)));
      const normals = [0, 1, 2].map(j => g.nrm[a*3+j] + g.nrm[b*3+j] + g.nrm[c*3+j]) as V;
      if (!(dot(face, normals) > 0)) throw Error('Degenerate or inverted face ' + k / 3);
    }
    // A narrow stream crosses the bowl centre only after the water returns.
    const stream = g.pos.some((y, i, p) => i % 4 === 1 && y > .62 && y < .70 && Math.hypot(p[i - 1], p[i + 1]) < .06);
    expect(stream).toBe(on);
  });
}
