import { expect, it } from 'vitest';
import { cottageIvyGeo, fairyIvyGeo } from '../src/rendering/Flora';

it('roots ivy at the wall and keeps leaves below both roof profiles', () => {
  for (const span of [1.75, 2.75, 3.75]) for (const h of [.42, .84])
    for (const gable of [true, false]) for (const alive of [true, false])
      for (const detail of [true, false]) for (const right of [true, false]) for (let v = 0; v < 6; v++) {
        const ivy = cottageIvyGeo(span, h, gable, right, alive, v, detail);
        let clearance = Infinity, root = Infinity;
        for (let i = 0; i < ivy.pos.length; i += 4) {
          const x = ivy.pos[i], y = ivy.pos[i + 1];
          const roof = h + (gable ? .8 * Math.min(x, span - x) : -.08);
          clearance = Math.min(clearance, roof - y);
          if (ivy.pos[i + 3] === 0) root = Math.min(root, y);
        }
        expect(clearance, [span, h, gable, alive, detail, right, v].join('/')).toBeGreaterThan(0);
        expect(root).toBeLessThan(.01);
      }
});

it('keeps the four reusable fairy sprigs anchored and clear of the glass', () => {
  for (let v = 0; v < 4; v++) {
    const g = fairyIvyGeo(v);
    expect(fairyIvyGeo(v - 4)).toBe(g);
    expect(g.tris).toBeLessThan(200);
    expect(g.nrm.every(Number.isFinite)).toBe(true);
    let root = Infinity;
    for (let i = 0; i < g.pos.length; i += 4) {
      const [x, y, z] = g.pos.subarray(i, i + 3);
      root = Math.min(root, Math.hypot(x, y, z));
      if (y < -.043) expect(Math.hypot(x, z)).toBeGreaterThan(.04);
    }
    expect(root).toBeLessThan(.006);
  }
});
