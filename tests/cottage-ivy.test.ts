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

it('winds around the cable, leaving room for the glass even on short links', () => {
  for (const pitch of [.16, .24, .33, .41]) for (const seed of [-2, 0, 5]) {
    const n = 6, length = 2 * n * pitch;
    const g = fairyIvyGeo([[0, 1, 0], [length / 2, 1, 0], [length, 1, 0]], n, seed);
    expect(g.tris).toBeLessThan(650 * n);
    expect(g.nrm.every(Number.isFinite)).toBe(true);
    let clearance = Infinity;
    for (let i = 0; i < g.pos.length; i += 4) {
      const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2];
      const bulb = Math.floor(x / pitch);
      const centre = -(bulb % 3 === 0 ? .088 : .043) - .055;
      clearance = Math.min(clearance, Math.hypot(x - (bulb + .5) * pitch, y - centre, z));
    }
    expect(clearance, [pitch, seed].join('/')).toBeGreaterThan(.04);
  }
});

it('follows a lifted wire from both poles to the same midpoint', () => {
  const path: [number, number, number][] = [[0, 1, 0], [0, 2, 1], [0, 3, 2], [0, 3, 3]];
  for (const wire of [path, [...path].reverse()]) {
    const g = fairyIvyGeo(wire, 4, 17);
    // The runner has four vertices per ring. Check its centre in world height.
    const height = (ring: number) => [0, 1, 2, 3].reduce((s, k) => s + g.pos[16 * ring + 4 * k + 1] / 4, wire[0][1]);
    expect(height(0)).toBeCloseTo(wire[0][1] + .027);
    expect(height(40)).toBeCloseTo(2.527);
  }
});

it('keeps trailing shoots lightweight and preserves the sparser dormant silhouette', () => {
  for (let v = 0; v < 6; v++) {
    const wall = (alive: boolean, detail: boolean) => cottageIvyGeo(3.75, .84, true, false, alive, v, detail);
    const near = wall(true, true), far = wall(true, false), bare = wall(false, true);
    expect(near.nrm.every(Number.isFinite)).toBe(true);
    expect(near.tris).toBeLessThan(12000);
    expect(far.tris).toBeLessThan(near.tris / 3);
    expect(bare.tris).toBeLessThan(far.tris);
  }
});

it('shortens hanging shoots where a relay cable skims a terrace', () => {
  const g = fairyIvyGeo([[0, 4.22, 0], [4, 4.22, 0]], 6, 3, () => 4);
  expect(Math.min(...g.pos.filter((_, i) => i % 4 === 1))).toBeGreaterThan(-.22);
});

it('leaves room for the larger opal globes between trailing shoots', () => {
  for (const pitch of [.8, 1, 1.2]) for (let seed = 0; seed < 6; seed++) {
    const g = fairyIvyGeo([[0, 0, 0], [pitch * 6, 0, 0]], 9, seed);
    let clearance = Infinity;
    for (let i = 0; i < g.pos.length; i += 4) {
      const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2];
      clearance = Math.min(clearance, Math.hypot(x - (Math.floor(x / pitch) + .5) * pitch, y + .148, z));
    }
    expect(clearance).toBeGreaterThan(.081);
  }
});
