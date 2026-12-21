import { GESTURE_CHANNELS, GESTURES, KEEPER_POSES, STILL_EASE, gesturePose, keeperPose, type GestureDef, type GestureId, type KeeperPoseId } from '../data/storyGestures';
import { emptyPose, type ActPose } from './BotActs';

/**
 * #978: one gesture as it plays, for Bloombot (src/data/storyGestures.ts GESTURES) or a Keeper (KEEPER_POSES). It
 * runs the keys, blends in from whatever pose was showing (so one gesture flows into the next), holds a held one
 * until let go, and eases out. Its output is the channels at weight 1 plus the aim (0..1); the owner adds the head's
 * turn toward the target and draws it with applyActPose (BotActs).
 */
const BLEND_IN = 0.2;
const EASE_OUT = 0.3;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export class GesturePlayer {
  readonly def: GestureDef;
  t = 0;
  /** when it began to ease out (seconds in), if it has */
  ending?: number;
  private from?: Record<string, number>;
  private now: Record<string, number> = {};
  private poseOut: Record<string, number> = {};

  constructor(
    readonly id: GestureId | KeeperPoseId,
    readonly keeper: boolean,
    readonly speed = 1,
    readonly hold = false,
    /** the pose showing when it started (the gesture before it), blended out over the first moment */
    from?: Record<string, number>,
  ) {
    this.def = keeper ? KEEPER_POSES[id as KeeperPoseId] : GESTURES[id as GestureId];
    if (from && GESTURE_CHANNELS.some((c) => Math.abs(from[c] ?? 0) > 1e-3)) this.from = { ...from };
  }

  /** seconds it runs before it eases out by itself (a held or looping one: never) */
  get length(): number {
    const ks = this.def.keys;
    return ks[ks.length - 1].t / this.speed;
  }

  get held(): boolean {
    return this.hold || !!this.def.hold || !!this.def.loop;
  }

  /** It has eased all the way out. */
  get done(): boolean {
    return this.ending !== undefined && this.t - this.ending >= EASE_OUT;
  }

  /** Let go (a held one), or cut short: it eases out from where it is. */
  release() {
    if (this.ending === undefined) this.ending = this.t;
  }

  /** Runs it on by `dt` and returns its channels now (degrees; lift and back in world units; aim 0..1). */
  update(dt: number, reduced: boolean): Record<string, number> {
    this.t += dt;
    const len = this.length;
    if (!this.held && this.ending === undefined && this.t >= len) this.ending = len;
    // past its last key it stays there (gesturePose holds the last key) until it eases out; reduced motion keeps the
    // still pose held for as long as the motion would have taken
    const at = this.ending === undefined ? this.t : this.ending;
    const p = this.keeper ? keeperPose(this.id as KeeperPoseId, at, reduced, this.poseOut) : gesturePose(this.id as GestureId, at, reduced, this.speed, this.poseOut);
    // a held reduced-motion still pose stays at full weight; one that isn't fades by itself in gesturePose
    const out = this.ending === undefined ? 1 : 1 - smooth((this.t - this.ending) / (reduced ? STILL_EASE : EASE_OUT));
    const blend = this.from ? smooth(this.t / BLEND_IN) : 1;
    if (this.from && blend >= 1) this.from = undefined;
    for (const c of GESTURE_CHANNELS) {
      const v = (p[c] ?? 0) * out;
      this.now[c] = this.from ? (this.from[c] ?? 0) * (1 - blend) + v * blend : v;
    }
    return this.now;
  }

  /** its channels as last drawn */
  get pose(): Readonly<Record<string, number>> {
    return this.now;
  }
}

/**
 * The channels into a pose for applyActPose, with the head turned `aim` of the way toward the target (`yaw`, `pitch`
 * in degrees, as lookAngles gives them) and, pointing, the right arm raised or lowered to it. `seated`: only the head
 * and arms (the seat pose keeps the body).
 */
export function gestureActPose(ch: Readonly<Record<string, number>>, yaw: number, pitch: number, pointing: boolean, seated: boolean, out: ActPose = emptyPose()): ActPose {
  const aim = ch.aim ?? 0;
  out.lean = seated ? 0 : ch.lean ?? 0;
  out.twist = seated ? 0 : ch.twist ?? 0;
  out.knee = seated ? 0 : ch.knee ?? 0;
  out.headPitch = (ch.headPitch ?? 0) + aim * pitch;
  out.headYaw = (ch.headYaw ?? 0) + aim * yaw;
  out.headRoll = ch.headRoll ?? 0;
  out.lRaise = ch.lRaise ?? 0;
  out.lOut = ch.lOut ?? 0;
  out.lElbow = ch.lElbow ?? 0;
  // pointing: the arm follows the head up (pitch is + down) and round (the head's yaw, the arm swung out)
  out.rRaise = (ch.rRaise ?? 0) + (pointing ? -aim * pitch : 0);
  out.rOut = (ch.rOut ?? 0) + (pointing ? -aim * Math.max(-40, Math.min(40, yaw)) : 0);
  out.rElbow = ch.rElbow ?? 0;
  return out;
}
