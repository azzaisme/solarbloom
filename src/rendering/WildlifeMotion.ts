/** Radians, measured from +Z as in the walker. Always take the short turn across north. */
export function turnDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Integral of a trapezoidal velocity curve. A short push-off, steady stride, then braking. */
export function travel(t: number, ramp = .13): number {
  if (t < ramp) return t * t / (2 * ramp * (1 - ramp));
  if (t > 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * (1 - ramp));
  return (t - .5 * ramp) / (1 - ramp);
}

/** Ease through whole strides so a bound ends on a planted pose, even on a short wander. */
export function stridePlan(duration: number, loop: number) {
  if (loop <= 0) return { duration, rate: 1 };
  const cycles = Math.max(1, Math.round(duration / loop));
  const rate = Math.max(.78, Math.min(1.25, cycles * loop / duration));
  return { duration: cycles * loop / rate, rate };
}

/** A flock turns along a shared bend. Trailing birds follow it later, adjusting their own spacing. */
export function flockPose(t: number, phase: number, trail: number) {
  const s = (t + trail / 3.2) * .76;
  const dart = t * 1.63 + phase;
  const x = 1.23 * Math.sin(s) + .16 * Math.sin(dart);
  const y = .34 * Math.sin(s * 1.32) + .12 * Math.sin(dart * 1.32);
  const z = .28 * Math.sin(dart * .64);
  const forward = 3.2 + .28 * 1.63 * .64 * Math.cos(dart * .64);
  const lateral = 1.23 * .76 * Math.cos(s) + .16 * 1.63 * Math.cos(dart);
  const rise = .34 * .76 * 1.32 * Math.cos(s * 1.32) + .12 * 1.63 * 1.32 * Math.cos(dart * 1.32);
  const bend = -1.23 * .76 ** 2 * Math.sin(s) - .16 * 1.63 ** 2 * Math.sin(dart);
  const deg = 180 / Math.PI;
  return { x, y, z, pitch: -Math.atan2(rise, forward) * deg, yaw: Math.atan2(lateral, forward) * deg, roll: -Math.atan2(bend, 4) * deg };
}

/** Curved approach in a vertical plane with lateral drift and a coordinated bank.
 * 'progress' is distance along the path from the outer end towards the perch.
 * The squared sine gives zero lateral velocity at both ends. */
export function approachArc(progress: number, kind: string, side: number) {
  const insect = kind === 'bumblebee' || kind === 'butterfly' || kind === 'swallowtail';
  const amplitude = kind === 'heron' ? .64 : kind === 'kingfisher' ? .26 : .43;
  const wave = Math.sin(Math.PI * progress);
  const bend = insect ? progress * Math.PI * 3 : 0;
  return {
    lift: wave * (kind === 'kingfisher' ? .24 : .42) + (insect ? .085 * Math.sin(bend * 2) * wave : 0),
    lateral: amplitude * side * wave * wave * Math.cos(bend),
    slope: amplitude * side * Math.PI * (Math.sin(2 * Math.PI * progress) * Math.cos(bend) - (insect ? 3 * wave * wave * Math.sin(bend) : 0)),
    bank: side * wave * (insect ? 16 * Math.cos(bend) : 13),
  };
}
