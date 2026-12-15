import { expect, it } from 'vitest';
import { paintDeadPaving, PAVING_SIZE } from '../src/rendering/GroundTex';

it('keeps chipped bricks, recessed joints and their relief aligned across the running bond', () => {
  const size = PAVING_SIZE;
  const colour = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  paintDeadPaving(colour, height);
  const w = size / 8, h = size / 16;
  let intact = 0, broken = 0, chips = 0;
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const x = (col + (row % 2) / 2) * w;
      const at = (dx: number, dy: number) => (row * h + dy) * size + ((x + dx) % size);
      const centre = at(w / 2, h / 2);
      const joint = at(0, h / 2);
      expect(height[joint]).toBeLessThan(0.4);
      expect(height[at(w / 2, 0)]).toBeLessThan(0.4);
      if (height[at(6, 6)] < 0.4 && height[centre] > 0.7) chips++;
      if (height[centre] < 0.4) broken++;
      if (height[centre] > 0.7 && colour[centre * 4] > colour[joint * 4]) intact++;
    }
  }
  expect(intact).toBeGreaterThan(80);
  expect(broken).toBeGreaterThan(0);
  expect(chips).toBeGreaterThan(5);
  expect(height.every(Number.isFinite)).toBe(true);
});
