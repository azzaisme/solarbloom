import * as pc from 'playcanvas';
import { HELD_ITEM } from '../data/sceneItems';
import type { ModelLibrary } from './Models';

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

const TO_POS = new pc.Vec3();
const TO_ROT = new pc.Quat();

/** Where someone's hands are this frame (world), and which way they face (along the ground). */
export interface Hands {
  l: pc.Vec3;
  r: pc.Vec3;
  front: pc.Vec3;
}

/**
 * #971: a keepsake handed over in a story scene (data/sceneItems), drawn with its own model in whoever's hands hold
 * it: between them, its face (the model's front, +z) turned the way they face. It comes into the hands, passes from
 * one pair to the other, and is put away (shrinking into the hands); with reduced motion each of those is a cut.
 */
export class HeldItem {
  /** at the grip (between the hands), scaled as it comes and goes */
  private readonly root: pc.Entity;
  /** world units per model unit */
  private readonly size: number;
  private k = 0;
  private going = false;
  /** 0 … 1 through a hand-over; 1 when it sits in its holder's hands */
  private passT = 1;
  private readonly fromPos = new pc.Vec3();
  private readonly fromRot = new pc.Quat();
  private placed = false;
  /** put away and gone */
  gone = false;
  private readonly pos = new pc.Vec3();
  private readonly rot = new pc.Quat();

  private constructor(
    readonly model: string,
    public holder: string,
    entity: pc.Entity,
    bounds: { y0: number; y1: number },
    parent: pc.Entity,
  ) {
    const tall = Math.max(0.01, bounds.y1 - bounds.y0);
    this.size = HELD_ITEM.tall / tall;
    this.root = new pc.Entity(`held-${model}`);
    // the model hangs from the grip: its foot `grip` of its height below the hands
    entity.setLocalPosition(0, -bounds.y0 - HELD_ITEM.grip * tall, 0);
    this.root.addChild(entity);
    this.root.setLocalScale(0.001, 0.001, 0.001);
    this.root.enabled = false;
    parent.addChild(this.root);
  }

  /** The keepsake's model, ready to be held (undefined until its model has loaded). */
  static make(lib: ModelLibrary, model: string, holder: string, parent: pc.Entity): HeldItem | undefined {
    const b = lib.bounds(model);
    const e = b ? lib.instantiate(model, false, true) : undefined;
    return e && b ? new HeldItem(model, holder, e, b, parent) : undefined;
  }

  /** Is it being put away (or gone)? */
  get away(): boolean {
    return this.going || this.gone;
  }

  /** Where it is (world), once it has been placed in someone's hands. */
  get at(): pc.Vec3 | undefined {
    return this.placed && !this.gone ? this.root.getPosition() : undefined;
  }

  /** Into someone else's hands: it travels from where it is to theirs. */
  handTo(holder: string, reduced: boolean) {
    if (holder === this.holder) return;
    this.holder = holder;
    if (!this.placed || reduced) return;
    this.fromPos.copy(this.root.getPosition());
    this.fromRot.copy(this.root.getRotation());
    this.passT = 0;
  }

  /** Put away: it shrinks into the hands and goes (reduced motion: at once). */
  putAway(reduced: boolean) {
    this.going = true;
    if (reduced || !this.placed) this.destroy();
  }

  /** Every frame: in its holder's hands (undefined: they can't be found, so it is put away). */
  update(dt: number, hands: Hands | undefined, reduced: boolean) {
    if (this.gone) return;
    if (!hands) return this.putAway(true);
    const { l, r, front } = hands;
    const face = Math.atan2(front.x, front.z);
    this.pos.copy(l).add(r).mulScalar(0.5);
    const ahead = this.holder === 'bloombot' ? HELD_ITEM.botAhead : HELD_ITEM.ahead;
    this.pos.x += Math.sin(face) * ahead;
    this.pos.z += Math.cos(face) * ahead;
    this.rot.setFromEulerAngles(0, (face * 180) / Math.PI, 0);
    if (this.passT < 1) {
      this.passT = reduced ? 1 : Math.min(1, this.passT + dt / HELD_ITEM.pass);
      const w = smooth(this.passT);
      this.pos.lerp(this.fromPos, TO_POS.copy(this.pos), w);
      this.rot.slerp(this.fromRot, TO_ROT.copy(this.rot), w);
    }
    this.root.setPosition(this.pos);
    this.root.setRotation(this.rot);
    const step = reduced ? 1 : dt / HELD_ITEM.grow;
    this.k = this.going ? Math.max(0, this.k - step) : Math.min(1, this.k + step);
    if (this.going && this.k <= 0) return this.destroy();
    const s = this.size * Math.max(0.001, smooth(this.k));
    this.root.setLocalScale(s, s, s);
    this.root.enabled = true;
    this.placed = true;
  }

  destroy() {
    if (this.gone) return;
    this.gone = true;
    this.root.destroy();
  }
}
