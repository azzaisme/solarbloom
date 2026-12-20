import { expect, it } from 'vitest';
import { PARK_LAYOUT } from '../src/data/city';
import { REGIONS } from '../src/data/oldcity';
import { POND_STEPS, pondAt, pondClearance, pondDistance, pondStrip } from '../src/rendering/PondBanks';
import type { BankColours, BankGeo } from '../src/rendering/Shore';

const pools = [pondAt(...PARK_LAYOUT.pond[0])!, ...REGIONS.flatMap(r => (r.ponds ?? []).map(q => pondAt(q.x, q.z)!))];

it('keeps every selectable tile centre inside water and every rim inside its pool', () => {
  for (const p of pools) {
    for (let x = p.x; x < p.x + p.w; x++) for (let z = p.z; z < p.z + p.d; z++) {
      expect(pondAt(x, z)).toBe(p);
      expect(pondDistance(p, x + 0.5, z + 0.5), `${x},${z}`).toBeGreaterThan(0.02);
    }
    for (let j = 0; j <= 100; j++) {
      const x = p.x + p.w * j / 100, z = p.z + p.d * j / 100;
      const edge = Math.max(pondDistance(p, x, p.z), pondDistance(p, x, p.z + p.d),
        pondDistance(p, p.x, z), pondDistance(p, p.x + p.w, z));
      expect(edge, `${p.x},${p.z} at ${j}`).toBeLessThan(-0.035);
    }
  }
});

it('gives every garden its own profile and leaves the large masked basin alone', () => {
  const shapes = pools.map(p => [pondDistance(p, p.x, p.z + 0.7), pondDistance(p, p.x + 0.8, p.z)].map(v => v.toFixed(3)).join());
  expect(new Set(shapes).size).toBe(pools.length);
  expect(pondAt(67, 43)).toBeUndefined();
});

it('joins bank strips across corners and tile seams with upward-facing triangles', () => {
  const colours: BankColours = { top: [1, 1, 1], bank: [1, 0, 0], wet: [0, 1, 0], under: [0, 0, 1] };
  for (const p of pools) {
    const ends = new Map<string, number>();
    for (let x = p.x; x < p.x + p.w; x++) for (let z = p.z; z < p.z + p.d; z++) {
      for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        if (pondAt(x + dx, z + dz) === p) continue;
        const geo: BankGeo = { pos: [], nrm: [], col: [], idx: [] };
        pondStrip(geo, p, x, z, dx, dz, 0.127, 0, colours, POND_STEPS);
        const { pos, idx } = geo;
        const stride = pos.length / (POND_STEPS + 1);
        for (const start of [0, pos.length - stride]) {
          const key = pos.slice(start, start + stride).join();
          ends.set(key, (ends.get(key) ?? 0) + 1);
        }
        for (let i = 0; i < idx.length; i += 3) {
          const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2];
          const area = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]);
          if (!(area > 0)) throw new Error(`Folded bank at ${x},${z}`);
        }
      }
    }
    expect([...ends.values()].every(n => n === 2)).toBe(true);
  }
});

it('measures clearance to the closest bank even where the lobes narrow', () => {
  for (const p of pools) {
    const z = p.z + p.d / 2;
    let previous = 0;
    for (let i = 0; i <= 100; i++) {
      const x = p.x + i * p.w / 100;
      const d = pondClearance(p, x, z);
      expect(Math.abs(d - previous)).toBeLessThanOrEqual(p.w / 100 + 0.001);
      if (i === 50) expect(d).toBeGreaterThan(0.4);
      previous = d;
    }
  }
});
