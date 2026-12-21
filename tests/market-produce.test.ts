import { it, expect } from 'vitest';
import { marketProduce, produceColours } from '../src/rendering/MarketProduce';

it('keeps the fruit on the slats and the stems below the lamp for each harvest', () => {
  const crops = produceColours.map((_, i) => marketProduce(i));
  expect(new Set(crops).size).toBe(produceColours.length);
  crops.forEach((g, kind) => {
    expect(marketProduce(kind)).toBe(g);
    expect(g.nrm.every(Number.isFinite)).toBe(true);
    expect(g.pos.every(Number.isFinite)).toBe(true);
    const xyz = [0, 1, 2].map(axis => g.pos.filter((_, i) => i % 4 === axis));
    expect(Math.max(...xyz[0].map(Math.abs))).toBeLessThan(.132);
    expect(Math.max(...xyz[2].map(Math.abs))).toBeLessThan(.196);
    expect(Math.min(...xyz[1])).toBeCloseTo(.036, 2);
    expect(Math.max(...xyz[1])).toBeLessThan(.4);
    expect(g.tris).toBeLessThan(900);
  });
});
