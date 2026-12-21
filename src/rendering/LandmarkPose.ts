/**
 * Poses of the landmark models' moving parts, as plain numbers (no engine), so the story's lines can be checked
 * against them: the Clock Tower's hands and its broken glass, and the Sea Lock's two doors.
 */

import type { KeeperStep } from '../core/types';
import { KEEPERS, REGIONS } from '../data/oldcity';
/** The time the Clock Tower stopped at: twenty past four (Tock's lines and the journal say so). */
export const STOPPED_CLOCK = { hour: 4, minute: 20 } as const;

/** Seconds the hands take to run from twenty past four to the real time when the tower wakes. */
export const CLOCK_WAKE_SECONDS = 2.6;

export interface DialTime {
  /** 0..12, with the minutes as a fraction (4:20 is 4.333) */
  hours: number;
  /** 0..60 */
  minutes: number;
}

/**
 * What the Clock Tower's faces show. Asleep (`wake` 0): twenty past four. Awake (`wake` 1): the game clock. In
 * between, the hands run forward from one to the other (never backward).
 */
export function dialTime(wake: number, hour: number, minute: number): DialTime {
  const stopped = STOPPED_CLOCK.hour * 60 + STOPPED_CLOCK.minute;
  const k = Math.min(1, Math.max(0, wake));
  const now = (((hour % 12) * 60 + minute) % 720 + 720) % 720;
  const ahead = (now - stopped + 720) % 720;
  const total = (stopped + ahead * k) % 720;
  return { hours: total / 60, minutes: total % 60 };
}

/**
 * How far to turn a hand of the clock-tower model about its face's outward normal, in degrees. The model's hands
 * are built at ten past ten (assets/tools/prop_models_landmarks.py: hour at 305 degrees, minute at 60), so the turn
 * is measured from there.
 */
export function handTurn(minuteHand: boolean, time: DialTime): number {
  return minuteHand ? 60 - time.minutes * 6 : -55 - time.hours * 30;
}

/** Where a hand points on the face, in degrees clockwise from twelve (0..360). */
export function handBearing(minuteHand: boolean, time: DialTime): number {
  const built = minuteHand ? 60 : 305;
  return (((built - handTurn(minuteHand, time)) % 360) + 360) % 360;
}

/** How far each door of the Sea Lock swings when open, in degrees (just short of flat against the stone piers). */
export const LOCK_OPEN_DEG = 80;

/** Seconds the Sea Lock's doors take to swing open as it wakes. */
export const LOCK_OPEN_SECONDS = 2.2;

/** Only the Sea Lock's doors open; the park lock is a basin that fills (its model leaves when it wakes). */
export function lockOpens(landmarkKind: string): boolean {
  return landmarkKind === 'sealock';
}

/**
 * How open the lock's doors are (0 shut, 1 open) for a landmark state: open exactly when it is awake. The state
 * comes from the save (a cleared area's landmark is set awake on load), so a reload keeps the doors open.
 */
export function lockOpenFor(state: 'dormant' | 'ready' | 'awake'): number {
  return state === 'awake' ? 1 : 0;
}

/**
 * A door's turn about its hinge (the model's leaf_left / leaf_right nodes pivot at the hinge, Y up), for `open`
 * 0..1. Both swing the same way, out to the front of the model (+Z: the cross beam sits behind the doors and
 * would be in their way), each folding back against its own pier.
 */
export function lockLeafAngle(side: 'left' | 'right', open: number): number {
  const k = Math.min(1, Math.max(0, open));
  return (side === 'left' ? -1 : 1) * LOCK_OPEN_DEG * k;
}

/**
 * The Keeper who asks for Glass to mend the Clock Tower's face (Tock): the Keeper of the region whose landmark is
 * the clock.
 */
export const CLOCK_KEEPER: string | undefined = KEEPERS.find((k) => REGIONS.find((r) => r.id === k.region)?.landmark?.kind === 'clock')?.id;

/**
 * Whether the Clock Tower's glass is broken: Tock says "The clock face is shattered" and asks for 12 Glass to mend
 * it, so the glass over every face lies smashed, with its bits on the ground at the tower's foot, until that Glass
 * is handed over (Tock moves on from the first request). A tower that is awake is always mended. Worked out from
 * the save each time, so an old save shows whichever is true for it.
 */
export function clockGlassBroken(step: KeeperStep | undefined, state: 'dormant' | 'ready' | 'awake'): boolean {
  if (state === 'awake') return false;
  return step === undefined || step === 'asleep' || step === 'request1';
}

/** A point on a clock face: `u` to the right, `v` up, from the face's centre, in model units. */
export type FacePoint = [number, number];

/** What is left of the glass over one clock face, in that face's own plane. */
export interface BrokenGlass {
  /** pieces still caught in the rim, as triangles (three points each) */
  shards: FacePoint[][];
  /** dark crack lines across and along the pieces (polylines) */
  cracks: FacePoint[][];
}

/** The clock-tower model's faces: the gold ring the glass sits in, and how far the glass stands out from the tower's middle. */
export const CLOCK_FACE = { centreY: 2.2, ringRadius: 0.42, glassOut: 0.905, crackOut: 0.908 } as const;

/** A small repeatable random sequence, so every face breaks the same way on every load. */
function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/**
 * The broken glass over clock face `face` (0..3): jagged pieces still held in the rim round a hole where the
 * middle fell out, a gap or two where whole pieces went, and dark cracks between the pieces and along the broken
 * edge. The hands show through the hole.
 */
export function brokenGlass(face: number): BrokenGlass {
  const rnd = seeded(face + 7);
  const R = CLOCK_FACE.ringRadius;
  const n = 11;
  const at = (a: number, r: number): FacePoint => [Math.sin(a) * r, Math.cos(a) * r];
  const missing = new Set([Math.floor(rnd() * n), Math.floor(rnd() * n)]);
  const shards: FacePoint[][] = [];
  const cracks: FacePoint[][] = [];
  const turn = (2 * Math.PI) / n;
  for (let i = 0; i < n; i++) {
    if (missing.has(i)) continue;
    const a0 = i * turn + (rnd() - 0.5) * 0.12;
    const a1 = (i + 1) * turn + (rnd() - 0.5) * 0.12;
    const am = (a0 + a1) / 2 + (rnd() - 0.5) * 0.2;
    // the broken inner edge: deeper at one end than the other, with a sharp point between
    const r0 = 0.2 + rnd() * 0.14;
    const r1 = 0.2 + rnd() * 0.14;
    const rm = Math.min(r0, r1) - 0.04 - rnd() * 0.08;
    const o0 = at(a0, R), om = at((a0 + a1) / 2, R), o1 = at(a1, R);
    const i0 = at(a0, r0), im = at(am, Math.max(0.1, rm)), i1 = at(a1, r1);
    shards.push([o0, om, im], [o0, im, i0], [om, o1, i1], [om, i1, im]);
    cracks.push([i0, im, i1]);
    // the crack between this piece and the last, kinked part way out
    const kink = r0 + (R - r0) * (0.4 + rnd() * 0.3);
    cracks.push([i0, at(a0 + (rnd() - 0.5) * 0.1, kink), o0]);
    // now and then a crack across the piece itself
    if (rnd() < 0.5) cracks.push([im, at(am + (rnd() - 0.5) * 0.15, (rm + R) / 2), at(am + (rnd() - 0.5) * 0.2, R)]);
  }
  return { shards, cracks };
}

/**
 * The bits of glass lying round the tower's foot, as flat triangles on the ground ([x, z] model units, three
 * points each), scattered on the ground just off the plinth (which reaches 1.0 from the tower's middle), most of
 * them in front of the front face.
 */
export function fallenGlass(): [number, number][][] {
  const rnd = seeded(3);
  const out: [number, number][][] = [];
  const sides: [number, number, number][] = [[0, 1, 16], [1, 0, 6], [0, -1, 5], [-1, 0, 6]];
  for (const [nx, nz, count] of sides) {
    for (let k = 0; k < count; k++) {
      const out1 = 1.04 + rnd() * (nz === 1 ? 0.5 : 0.3);
      const across = (rnd() - 0.5) * 1.5;
      const cx = nx * out1 + nz * across;
      const cz = nz * out1 - nx * across;
      const size = 0.05 + rnd() * 0.08;
      const spin = rnd() * Math.PI * 2;
      const tri: [number, number][] = [];
      for (let j = 0; j < 3; j++) {
        const a = spin + j * 2.1 + (rnd() - 0.5) * 0.7;
        const r = size * (0.5 + rnd() * 0.7);
        tri.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]);
      }
      out.push(tri);
    }
  }
  return out;
}
