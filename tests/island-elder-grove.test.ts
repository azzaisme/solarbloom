import { describe, expect, it } from 'vitest';
import type { TileData } from '../src/core/types';
import { elderGrove } from '../src/rendering/ElderGrove';

function draw(overrides: Partial<TileData>, scale = 0) {
  const tile = { x: -21, z: 7, variant: 3, ground: 'polluted', ...overrides } as TileData;
  const before = { ...tile };
  const glow: number[] = [];
  let triangles = 0;
  let foliage = 0;
  elderGrove({
    add(_type, _colour, _pos, _size, intensity = 0) { glow.push(intensity); },
    tri() { triangles++; },
  }, { add() { foliage++; } }, tile, 2, scale);
  expect(tile).toEqual(before);
  return { glow, triangles, foliage };
}

describe('Elder Grove local restoration', () => {
  it('lights only restored end posts and leaves the stair intersection open', () => {
    for (const z of [7, 8]) {
      for (let x = -21; x <= -17; x++) {
        expect(draw({ x, z }).glow.every(n => n === 0)).toBe(true);
        const live = draw({ x, z, ground: 'restored' });
        expect(live.glow.filter(n => n > 0)).toHaveLength(x === -21 || x === -17 ? 1 : 0);
      }
    }
  });

  it('keeps the same roots when a dead snag gives way to living foliage', () => {
    const dead = draw({ x: -22, z: 5 }, 1.3);
    const live = draw({ x: -22, z: 5, ground: 'restored' }, 1.3);
    expect(dead.triangles).toBeGreaterThan(0);
    expect(live.triangles).toBe(dead.triangles);
    expect(live.foliage).toBeGreaterThan(dead.foliage);
  });

  it('respects occupied, paved, blocked and water tiles', () => {
    for (const tile of [{ occupantId: 'farm' }, { blocked: true }, { feature: 'water' }, { laid: 'grass' }] as Partial<TileData>[])
      expect(draw(tile, 1)).toEqual({ glow: [], triangles: 0, foliage: 0 });
  });
});
