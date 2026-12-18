import { describe, expect, it } from 'vitest';
import { LOOK } from '../src/data/look';
import { CameraController } from '../src/rendering/CameraController';
import { polyDist } from '../src/core/Picking';

// Look 4.11 (#155): chunk streaming keeps chunks near the view's ground trapezoid, not its bounding box.
describe('polyDist (view footprint)', () => {
  // A trapezoid like a low perspective view: narrow near the camera, wide toward the horizon.
  const trap: [number, number][] = [
    [-40, 60],
    [40, 60],
    [8, 0],
    [-8, 0],
  ];
  it('is zero inside', () => {
    expect(polyDist(trap, 0, 30)).toBe(0);
    expect(polyDist(trap, 30, 55)).toBe(0);
  });
  it('measures to the nearest edge outside', () => {
    expect(polyDist(trap, 0, -5)).toBeCloseTo(5);
    expect(polyDist(trap, 0, 70)).toBeCloseTo(10);
  });
  it('excludes the bounding-box corners beside the narrow end', () => {
    // (−36, 4) is inside the bounding box but well outside the trapezoid.
    expect(polyDist(trap, -36, 4)).toBeGreaterThan(20);
  });
  it('works for either winding', () => {
    const rev = [...trap].reverse();
    expect(polyDist(rev, 0, 30)).toBe(0);
    expect(polyDist(rev, 0, -5)).toBeCloseTo(5);
  });
});

describe('follow camera shadow reach', () => {
  it('keeps the shadow boundary beyond the runner as the camera boom moves', () => {
    const camera = Object.create(CameraController.prototype) as CameraController;
    camera.viewHeight = 4;
    for (const reach of [...Object.values(LOOK.shadowReach), LOOK.reducedShadowReach]) {
      for (const dist of [1, 4, 12]) {
        camera.dist = dist;
        const end = camera.shadowDistance(reach);
        expect(end - dist).toBe(reach);
        expect(end * (1 - LOOK.shadowFade) - dist).toBeGreaterThan(16);
        expect(end * LOOK.shadowFade).toBeGreaterThan(5);
      }
    }
  });
});
