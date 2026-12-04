/**
 * #956: the follow camera's swing in behind a walking bloombot.
 *
 * Steering is camera-relative, so a swing that chases bloombot's facing turns "left" and "right" with it: holding A
 * or D (or the stick sideways) would walk a circle. The swing therefore only acts while bloombot walks roughly away
 * from the camera, at full strength near straight ahead and fading out to nothing at `cone` degrees either side.
 * Strafing, backing up and running at the camera leave the view where the player put it.
 */
export const RECENTRE = {
  /** degrees either side of straight ahead (away from the camera) past which the camera never swings */
  cone: 60,
  /** within this many degrees of straight ahead the swing runs at full strength */
  full: 15,
};

/** Shortest signed turn (degrees, −180..180) from `from` to `to`. */
export function angleDiff(to: number, from: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** How strongly the swing acts (0..1) when the camera sits `off` degrees round from straight behind bloombot. */
export function recentreWeight(off: number, cone = RECENTRE.cone, full = RECENTRE.full): number {
  const a = Math.abs(off);
  if (a >= cone) return 0;
  if (a <= full) return 1;
  const t = (cone - a) / (cone - full);
  return t * t; // eased: W with a little D turns it gently, W+D at 45° only a little
}

/**
 * One frame of the swing. `facing` is bloombot's facing (radians, atan2(x, z)), `heading` the camera's heading
 * (degrees), `speed` bloombot's ground speed, `maxRate` the most it turns (degrees a second). Returns the new
 * heading, or undefined when the camera should stay where it is.
 */
export function recentreStep(facing: number, heading: number, speed: number, dt: number, maxRate: number): number | undefined {
  const behind = (facing * 180) / Math.PI + 180;
  const diff = angleDiff(behind, heading);
  if (Math.abs(diff) <= 0.5) return undefined;
  const w = recentreWeight(diff);
  if (w <= 0) return undefined;
  const rate = maxRate * w * Math.min(1, Math.abs(diff) / 45) * Math.min(1, speed / 2);
  if (rate <= 0) return undefined;
  return heading + Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
}
