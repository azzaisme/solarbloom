import { describe, expect, it } from 'vitest';
import { hillCorners, onHill } from '../src/core/Height';
import { onStreet } from '../src/core/Streets';
import { ROADS } from '../src/data/streets';

describe('the island’s roads', () => {
  it('are level from side to side', () => {
    const tips = new Map<string, number>();
    for (const { line } of ROADS)
      for (let k = 1; k < line.length - 1; k++) {
        const [a, b, c] = [line[k - 1], line[k], line[k + 1]];
        const alongX = a[1] === b[1] && b[1] === c[1];
        const alongZ = a[0] === b[0] && b[0] === c[0];
        if ((!alongX && !alongZ) || !Number.isInteger(b[0]) || !Number.isInteger(b[1])) continue;
        for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
          const [x, z] = [b[0] + i, b[1] + j];
          if (!onStreet(x, z) || !onHill(x, z, 6)) continue;
          const q = hillCorners(x, z);
          const tip = alongX ? Math.max(Math.abs(q[0] - q[3]), Math.abs(q[1] - q[2])) : Math.max(Math.abs(q[0] - q[1]), Math.abs(q[3] - q[2]));
          const key = `${x},${z}`;
          tips.set(key, Math.min(tip, tips.get(key) ?? Infinity));
        }
      }
    const all = [...tips.values()].sort((a, b) => a - b);
    expect(all.length).toBeGreaterThan(1500);
    // Levels are 0.6 m. A few junctions meet something level at an angle.
    expect(all[Math.floor(all.length * 0.98)] * 0.6).toBeLessThan(0.05);
  });
});
