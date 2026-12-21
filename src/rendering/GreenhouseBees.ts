import * as pc from 'playcanvas';
import type { Critter, CritterModels } from './CritterModels';
import { playClip } from './CritterModels';
import type { VentOpening } from './GreenhouseVents';
import { PALETTE } from './Palette';

/**
 * #981 (script 43, the owner's pick B1): bees going in at the Great Greenhouse's open side panes, once it is awake.
 * Each bee comes in from the garden outside, curving up to an open pane, slips in through the gap and is gone a
 * moment, then the next comes (another pane each time). Only near the camera (it never runs far off).
 */
export const GREENHOUSE_BEES = {
  count: 6,
  /** a trip goes to one of this many open panes, the nearest of those facing the camera (the bees seen going in) */
  facing: 6,
  /** seconds to fly up to the pane from outside, to slip in, and gone inside before the next trip */
  approach: 3.2,
  enter: 0.7,
  inside: 1.6,
  /** how far out from the pane a trip starts (world units), and how high above it */
  from: 1.6,
  rise: 0.35,
  /** the bees run while the camera is this close to the greenhouse */
  near: 40,
} as const;

interface Bee {
  holder: pc.Entity;
  critter?: Critter;
  t: number;
  /** the pane it is going in at, and where it set off from */
  pane: number;
  start: pc.Vec3;
}

/** Where a trip is `t` seconds in (world), and which way it heads; `undefined` once it is inside. */
export function beeTrip(t: number, start: { x: number; y: number; z: number }, o: VentOpening): { x: number; y: number; z: number; yaw: number } | undefined {
  const B = GREENHOUSE_BEES;
  if (t < B.approach) {
    const k = t / B.approach;
    const e = k * k * (3 - 2 * k);
    // curving in: through a point out in front of the pane, so it arrives head on
    const cx = o.x + o.nx * 0.6;
    const cz = o.z + o.nz * 0.6;
    const u = 1 - e;
    const x = u * u * start.x + 2 * u * e * cx + e * e * o.x;
    const z = u * u * start.z + 2 * u * e * cz + e * e * o.z;
    const y = u * start.y + e * o.y + 0.06 * Math.sin(t * 7);
    return { x, y, z, yaw: Math.atan2(o.x - start.x, o.z - start.z) * (1 - e) + Math.atan2(-o.nx, -o.nz) * e };
  }
  if (t < B.approach + B.enter) {
    const k = (t - B.approach) / B.enter;
    return { x: o.x - o.nx * 0.35 * k, y: o.y, z: o.z - o.nz * 0.35 * k, yaw: Math.atan2(-o.nx, -o.nz) };
  }
  return undefined;
}

export class GreenhouseBees {
  private bees: Bee[] = [];
  private trips = 0;
  reducedMotion = false;

  constructor(
    private parent: pc.Entity,
    private critters?: CritterModels,
  ) {}

  /** how many bees are on their way in now (for tests) */
  get flying(): number {
    return this.bees.filter((b) => b.holder.enabled).length;
  }

  private make(i: number): Bee {
    const holder = new pc.Entity('greenhouse-bee');
    const body = new pc.Entity('bee-body');
    const m = new pc.StandardMaterial();
    m.diffuse.fromString(PALETTE.coldFrame.flower);
    m.update();
    body.addComponent('render', { type: 'sphere', material: m, castShadows: false });
    body.setLocalScale(0.035, 0.03, 0.05);
    holder.addChild(body);
    holder.enabled = false;
    this.parent.addChild(holder);
    const bee: Bee = { holder, t: -i * 0.9, pane: 0, start: new pc.Vec3() };
    void this.critters?.make('bumblebee', { length: 0.14, start: 'move', shadows: false }).then((c) => {
      if (!c || !holder.parent) return c?.holder.destroy();
      body.enabled = false;
      holder.addChild(c.holder);
      playClip(c, 'move', 0);
      bee.critter = c;
    });
    return bee;
  }

  /** where each bee on its way in is now (world; for tests and review) */
  positions(): pc.Vec3[] {
    return this.bees.filter((b) => b.holder.enabled).map((b) => b.holder.getPosition().clone());
  }

  /**
   * A new trip for the bee, from out in the garden in front of a pane: one of the panes facing the camera (`eye`), the
   * nearest few in turn, so the bees going in are the ones seen; any pane round when none faces it.
   */
  private setOff(b: Bee, open: VentOpening[], eye: pc.Vec3) {
    const B = GREENHOUSE_BEES;
    const toward = open
      .map((o, i) => ({ i, d: Math.hypot(eye.x - o.x, eye.z - o.z), faces: (eye.x - o.x) * o.nx + (eye.z - o.z) * o.nz > 0 }))
      .filter((p) => p.faces)
      .sort((p, q) => p.d - q.d)
      .slice(0, B.facing);
    b.pane = toward.length ? toward[this.trips % toward.length].i : (this.trips * 7 + 3) % open.length;
    this.trips++;
    const o = open[b.pane];
    const side = ((this.trips * 37) % 11) / 11 - 0.5;
    b.start.set(o.x + o.nx * B.from - o.nz * side * 1.4, o.y + B.rise + 0.25 * side, o.z + o.nz * B.from + o.nx * side * 1.4);
    b.t = 0;
  }

  /** Every frame: `open` the greenhouse's open panes (none: no bees), `eye` the camera. */
  update(dt: number, open: VentOpening[], eye: pc.Vec3 | undefined) {
    const B = GREENHOUSE_BEES;
    const near = !!open.length && !!eye && Math.hypot(eye.x - open[0].x, eye.z - open[0].z) < B.near;
    if (!near || this.reducedMotion) {
      for (const b of this.bees) b.holder.enabled = false;
      return;
    }
    while (this.bees.length < B.count) this.bees.push(this.make(this.bees.length));
    for (const b of this.bees) {
      b.t += dt;
      if (b.t < 0) continue;
      if (b.t > B.approach + B.enter + B.inside || b.pane >= open.length || b.start.lengthSq() === 0) this.setOff(b, open, eye!);
      const at = beeTrip(b.t, b.start, open[b.pane]);
      b.holder.enabled = !!at;
      if (!at) continue;
      b.holder.setPosition(at.x, at.y, at.z);
      // heading the way it is going (a little ahead along the trip)
      const ahead = beeTrip(b.t + 0.05, b.start, open[b.pane]);
      const yaw = ahead && Math.hypot(ahead.x - at.x, ahead.z - at.z) > 1e-4 ? Math.atan2(ahead.x - at.x, ahead.z - at.z) : at.yaw;
      b.holder.setEulerAngles(0, (yaw * 180) / Math.PI, 0);
    }
  }

  destroy() {
    for (const b of this.bees) b.holder.destroy();
    this.bees = [];
  }
}
