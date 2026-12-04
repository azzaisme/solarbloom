import { describe, expect, it } from 'vitest';
import { EXPLORE } from '../src/rendering/CameraController';
import { angleDiff, RECENTRE, recentreStep, recentreWeight } from '../src/rendering/Recentre';

/** Bloombot's facing (radians) for camera-relative input (ix right, iy away), as BotController steers it. */
function facingFor(headingDeg: number, ix: number, iy: number): number {
  const yr = (headingDeg * Math.PI) / 180;
  const dirX = Math.cos(yr) * ix - Math.sin(yr) * iy;
  const dirZ = -Math.sin(yr) * ix - Math.cos(yr) * iy;
  return Math.atan2(dirX, dirZ);
}

/** Holds the input for `secs` with the swing running every frame; returns how far the camera turned (degrees). */
function hold(ix: number, iy: number, secs: number, start = 45, speed = 2.5): number {
  let heading = start;
  const dt = 1 / 60;
  for (let t = 0; t < secs; t += dt) {
    const next = recentreStep(facingFor(heading, ix, iy), heading, speed, dt, EXPLORE.recentreSpeed);
    if (next !== undefined) heading = next;
  }
  return heading - start;
}

describe('#956 camera swing-in', () => {
  it('reads W as straight away from the camera (no swing needed)', () => {
    for (const h of [0, 45, 170, -120]) expect(Math.abs(angleDiff((facingFor(h, 0, 1) * 180) / Math.PI + 180, h))).toBeLessThan(1e-9);
  });

  it('never turns the camera while strafing with A or D, or the stick held sideways', () => {
    expect(hold(1, 0, 10)).toBe(0);
    expect(hold(-1, 0, 10)).toBe(0);
    // a stick a little off sideways, either way
    expect(hold(0.95, 0.3, 10)).toBe(0);
    expect(hold(-0.95, -0.3, 10)).toBe(0);
  });

  it('leaves the camera alone backing up or running at it', () => {
    expect(hold(0, -1, 10)).toBe(0);
    expect(hold(0.6, -0.8, 10)).toBe(0);
    expect(recentreStep(0, 0, 2.5, 1 / 60, 90)).toBeUndefined(); // facing straight at the camera
  });

  it('turns only a little with W+D', () => {
    const turned = hold(1, 1, 1);
    expect(turned).not.toBe(0);
    expect(Math.abs(turned)).toBeLessThan(15); // a gentle drift, not the full 90°/s
  });

  it('still eases in behind bloombot when it walks away from the camera', () => {
    // bloombot walks on away 30° off the camera's line (a click-walk, so its facing holds): the camera comes round
    const facing = (200 * Math.PI) / 180; // behind = 380 = 20°
    let heading = -10;
    for (let i = 0; i < 240; i++) heading = recentreStep(facing, heading, 2.5, 1 / 60, EXPLORE.recentreSpeed) ?? heading;
    expect(Math.abs(angleDiff(20, heading))).toBeLessThan(1);
  });

  it('fades the strength out to nothing at the edge of the cone', () => {
    expect(recentreWeight(0)).toBe(1);
    expect(recentreWeight(RECENTRE.full)).toBe(1);
    expect(recentreWeight(-RECENTRE.full)).toBe(1);
    expect(recentreWeight(RECENTRE.cone)).toBe(0);
    expect(recentreWeight(90)).toBe(0);
    expect(recentreWeight(180)).toBe(0);
    let last = 1;
    for (let a = RECENTRE.full; a <= RECENTRE.cone; a += 1) {
      const w = recentreWeight(a);
      expect(w).toBeLessThanOrEqual(last);
      last = w;
    }
  });

  it('following a clicked path, it still swings in from side-on, but never flips round from in front', () => {
    // the path's way doesn't turn with the camera: from 90° off, the camera comes round behind
    const facing = Math.PI; // behind = 0°
    let heading = 90;
    expect(recentreStep(facing, heading, 2.5, 1 / 60, EXPLORE.recentreSpeed)).toBeUndefined(); // steered: stays put
    for (let i = 0; i < 300; i++) heading = recentreStep(facing, heading, 2.5, 1 / 60, EXPLORE.recentreSpeed, true) ?? heading;
    expect(Math.abs(angleDiff(0, heading))).toBeLessThan(1);
    // walking straight at the camera along a path: it stays
    expect(recentreStep(facing, 175, 2.5, 1 / 60, EXPLORE.recentreSpeed, true)).toBeUndefined();
    expect(RECENTRE.pathCone).toBeGreaterThan(RECENTRE.cone);
  });

  it('never steps past straight behind, and does nothing standing still', () => {
    const facing = Math.PI; // behind = 360 = 0°
    const next = recentreStep(facing, 1, 2.5, 1, 90)!;
    expect(next).toBeCloseTo(0, 9);
    expect(recentreStep(facing, 10, 0, 1 / 60, 90)).toBeUndefined();
  });
});
