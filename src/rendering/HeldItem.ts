import * as pc from 'playcanvas';
import { HELD_ITEM, HELD_LID, HELD_SPIN, HELD_TALL, PROCEDURAL_ITEMS } from '../data/sceneItems';
import { LID_OFF, SPIN } from '../data/storyGestures';
import { heartSeedTin } from './HeartSeedTin';
import { starLens } from './StarLens';
import { lidMeshes } from './LidSplit';
import type { ModelLibrary } from './Models';

/** #981: the models made in code (the Heart Seed's tin), by name */
const MADE: Record<string, (device: pc.GraphicsDevice) => { entity: pc.Entity; bounds: { y0: number; y1: number } }> = { 'heart-seed-tin': heartSeedTin, 'star-lens': starLens };

/** #981: is this one of the items whose model is made in code (always there)? */
export function madeInCode(model: string): boolean {
  return model in MADE && Object.values(PROCEDURAL_ITEMS).includes(model);
}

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
 *
 * #981 (the owner's pick C1): a keepsake with a lid (data/sceneItems HELD_LID, the terrarium) has it drawn apart. In
 * Bloombot's `lidOff` gesture the body stays in its left hand while its right hand lifts the lid off, carries it out to
 * the side and sets it down on the ground (data/storyGestures LID_OFF), where it stays until the keepsake is put away.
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
  /** #981: the lid's parts (drawn apart from the body), if it has one */
  private readonly lids: pc.Entity[] = [];
  /** the lid's height (model units) */
  private readonly seam: number = 0;
  /** seconds into lifting the lid off (unset: it sits on) */
  private lidT?: number;
  /** while the lid is off: the body's grip from the left hand; where each lid part sat on it, and the right hand's side */
  private readonly anchor = new pc.Vec3();
  private lidStart: pc.Vec3[] = [];
  private readonly side = new pc.Vec3();
  /** where each lid part was let go of, and where it comes to rest on the ground */
  private lidFrom: pc.Vec3[] = [];
  private lidRest: pc.Vec3[] = [];
  private lidRot = new pc.Quat();
  /** #981: the top that spins on its base (the orrery's planets), if it has one */
  private readonly tops: pc.Entity[] = [];
  /** seconds into Bloombot's `spin` gesture (unset: not spun yet); the top's turn so far (degrees) */
  private spinT?: number;
  private spinDeg = 0;

  private constructor(
    readonly model: string,
    public holder: string,
    entity: pc.Entity,
    bounds: { y0: number; y1: number },
    parent: pc.Entity,
  ) {
    const tall = Math.max(0.01, bounds.y1 - bounds.y0);
    this.size = (HELD_TALL[model] ?? HELD_ITEM.tall) / tall;
    // #981: the lid drawn apart from the body (each part of the model split at the lid's height)
    const seam = HELD_LID[model];
    if (seam !== undefined) {
      this.seam = seam;
      for (const r of entity.findComponents('render') as pc.RenderComponent[]) {
        for (const mi of r.meshInstances) {
          const parts = mi.mesh && mi.material ? lidMeshes(mi.mesh, seam) : null;
          if (!parts) continue;
          mi.mesh = parts.body;
          const lid = new pc.Entity('lid');
          lid.addComponent('render', { meshInstances: [new pc.MeshInstance(parts.lid, mi.material!)], castShadows: true, receiveShadows: true });
          r.entity.addChild(lid);
          this.lids.push(lid);
        }
      }
    }
    // #981: the top drawn apart from its base, so it can be set spinning (the orrery's planets)
    const top = HELD_SPIN[model];
    if (top !== undefined) {
      for (const r of entity.findComponents('render') as pc.RenderComponent[]) {
        for (const mi of r.meshInstances) {
          const parts = mi.mesh && mi.material ? lidMeshes(mi.mesh, top) : null;
          if (!parts) continue;
          mi.mesh = parts.body;
          const t = new pc.Entity('top');
          t.addComponent('render', { meshInstances: [new pc.MeshInstance(parts.lid, mi.material!)], castShadows: true, receiveShadows: true });
          r.entity.addChild(t);
          this.tops.push(t);
        }
      }
    }
    this.root = new pc.Entity(`held-${model}`);
    // the model hangs from the grip: its foot `grip` of its height below the hands
    entity.setLocalPosition(0, -bounds.y0 - HELD_ITEM.grip * tall, 0);
    this.root.addChild(entity);
    this.root.setLocalScale(0.001, 0.001, 0.001);
    this.root.enabled = false;
    parent.addChild(this.root);
  }

  /** The keepsake's model, ready to be held (undefined until its model has loaded). */
  static make(lib: ModelLibrary | undefined, model: string, holder: string, parent: pc.Entity): HeldItem | undefined {
    if (madeInCode(model)) {
      const device = pc.Application.getApplication()?.graphicsDevice;
      if (!device) return undefined;
      const m = MADE[model](device);
      return new HeldItem(model, holder, m.entity, m.bounds, parent);
    }
    if (!lib) return undefined;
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

  /** #981: has it a lid that comes off? */
  get hasLid(): boolean {
    return this.lids.length > 0;
  }

  /** #981: the lid off (or coming off), for tests: where it is now (world), once it has left the body */
  get lidAt(): pc.Vec3 | undefined {
    const lid = this.lidT !== undefined && this.lidT >= LID_OFF.pick && !this.gone ? this.lids[0] : undefined;
    // (its foot: the part sits on the lid's seam in the model, so its own origin is the seam's height below that)
    return lid && lid.getPosition().clone().add(new pc.Vec3(0, this.seam * lid.getLocalScale().y, 0));
  }

  /** #981: the lid comes off now, in time with Bloombot's `lidOff` gesture (false: it has none). */
  liftLid(): boolean {
    if (!this.lids.length || this.lidT !== undefined) return false;
    this.lidT = 0;
    return true;
  }

  /** #981: has it a top that spins? */
  get hasTop(): boolean {
    return this.tops.length > 0;
  }

  /** #981: how far its top has turned (degrees), for tests (undefined: it has none) */
  get spun(): number | undefined {
    return this.tops.length ? this.spinDeg : undefined;
  }

  /** #981: set spinning now, in time with Bloombot's `spin` gesture (false: it has no top). */
  setSpinning(): boolean {
    if (!this.tops.length || this.spinT !== undefined) return false;
    this.spinT = 0;
    return true;
  }

  /**
   * #981: how fast the top turns `t` seconds into the spin (turns a second): still until the finger flicks it, then
   * running down from SPIN.turns to a stop over SPIN.slow seconds.
   */
  static spinSpeed(t: number): number {
    if (t < SPIN.flick) return 0;
    const k = Math.min(1, (t - SPIN.flick) / SPIN.slow);
    return SPIN.turns * (1 - k) * (1 - k);
  }

  /** Put away: it shrinks into the hands and goes (reduced motion: at once). */
  putAway(reduced: boolean) {
    this.going = true;
    if (reduced || !this.placed) this.destroy();
  }

  /** Every frame: in its holder's hands (undefined: they can't be found, so it is put away). */
  update(dt: number, hands: Hands | undefined, reduced: boolean, floor?: number) {
    if (this.gone) return;
    if (!hands) return this.putAway(true);
    const { l, r, front } = hands;
    const face = Math.atan2(front.x, front.z);
    this.pos.copy(l).add(r).mulScalar(0.5);
    const ahead = this.holder === 'bloombot' ? HELD_ITEM.botAhead : HELD_ITEM.ahead;
    this.pos.x += Math.sin(face) * ahead;
    this.pos.z += Math.cos(face) * ahead;
    // #981: the lid coming off: from the moment the right hand takes it, the body stays with the left hand
    const was = this.lidT;
    if (this.lidT !== undefined) this.lidT = reduced ? LID_OFF.set + LID_OFF.drop : this.lidT + dt;
    if (this.lidT !== undefined && was !== undefined && was < LID_OFF.pick && this.lidT >= LID_OFF.pick) this.anchor.copy(this.pos).sub(l);
    if (this.lidT !== undefined && this.lidT >= LID_OFF.pick) this.pos.copy(l).add(this.anchor);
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
    if (this.lidT !== undefined && was !== undefined) this.moveLid(was, l, r, floor, s);
    // #981: the top running down after its flick (reduced motion: a quarter turn, then still)
    if (this.spinT !== undefined) {
      if (reduced) this.spinDeg = 90;
      else {
        this.spinDeg += HeldItem.spinSpeed(this.spinT) * 360 * dt;
        this.spinT += dt;
      }
      for (const t of this.tops) t.setLocalEulerAngles(0, this.spinDeg, 0);
    }
  }

  /**
   * #981: the lid in the right hand: lifted up off the body, carried out to that side in an arc, let go and settling
   * on the ground. Its path is its own (up, out, down), the gesture's arm going the same way, so it always clears the
   * body however the arm's bones lie.
   */
  private moveLid(was: number, l: pc.Vec3, r: pc.Vec3, floor: number | undefined, s: number) {
    const t = this.lidT!;
    const L = LID_OFF;
    if (t < L.pick) return;
    if (was < L.pick) {
      // the right hand takes it: off the body and into the world, kept just where it was
      this.root.syncHierarchy();
      const world = this.root.parent as pc.Entity;
      this.lidRot.copy(this.root.getRotation());
      // the right hand's side, along the ground
      this.side.set(r.x - l.x, 0, r.z - l.z);
      if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
      this.side.normalize();
      this.lidStart = this.lids.map((lid) => {
        const p = lid.getPosition().clone();
        lid.reparent(world);
        lid.setPosition(p);
        lid.setRotation(this.lidRot);
        return p;
      });
    }
    if (t < L.set) {
      const k = (t - L.pick) / (L.set - L.pick);
      const out = smooth(k) * LID_OFF.out;
      const up = Math.sin(Math.PI * Math.min(1, k * 1.25)) * LID_OFF.lift;
      this.lids.forEach((lid, i) => {
        const p = this.lidStart[i];
        lid.setPosition(p.x + this.side.x * out, p.y + Math.max(0, up), p.z + this.side.z * out);
      });
    } else {
      if (was < L.set) {
        // let go: it comes down onto the ground under where it was (its foot at the lid's height in the model)
        this.lidFrom = this.lids.map((lid) => lid.getPosition().clone());
        this.lidRest = this.lidFrom.map((p) => new pc.Vec3(p.x, (floor ?? p.y + this.seam * s) - this.seam * this.size + 0.004, p.z));
      }
      const k = smooth((t - L.set) / L.drop);
      this.lids.forEach((lid, i) => lid.setPosition(new pc.Vec3().lerp(this.lidFrom[i], this.lidRest[i], k)));
    }
    for (const lid of this.lids) lid.setLocalScale(s, s, s);
  }

  destroy() {
    if (this.gone) return;
    this.gone = true;
    // (a lid set down on the ground is in the world, not under the item)
    for (const lid of this.lids) if (!lid.isDescendantOf(this.root)) lid.destroy();
    this.root.destroy();
  }
}
