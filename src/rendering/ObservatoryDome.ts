import * as pc from 'playcanvas';
import { mat } from './Materials';
import { PALETTE } from './Palette';
import { shape } from './Shapes';

/**
 * #981 (script 47, "The Sky Observatory wakes"): "the dome rolling open. The telescope swinging down to point at the
 * island." The observatory is one solid model (assets/raw/models/final/sky-observatory.glb): a round sandstone drum,
 * a big dish on its roof at the back and a small white dome at the front. The dome's triangles are taken out of the
 * model and drawn as two halves of their own, split along the line to the island, each hung on a hinge at its foot. As
 * it wakes the halves roll back to either side, and a brass telescope rises out of the gap and swings down until it
 * points out over the island. Awake, it stays that way.
 *
 * Every number is in the model's own units (it stands 6.9 tall, 6 by 7 across; MachineVisuals draws it at half size).
 * Measured off its triangles: the drum's roof is at 3.55; the dome stands on it round (0.9, 0.5), 0.95 out from its
 * middle at its foot and up to 4.62. The dish's arm reaches in over the dome's side higher up (from 4.75), so the dome
 * is only what lies under `top`.
 */
export const DOME = {
  /** the dome's middle, the radius that takes in all of it, and the roof it stands on */
  x: 0.9,
  z: 0.5,
  radius: 0.98,
  roof: 3.55,
  top: 4.68,
  /** how far back each half rolls (degrees) */
  roll: 62,
  /** the telescope: its pier's height over the roof, the tube's length (out front and behind the pivot) and radius */
  pier: 0.55,
  ahead: 1.6,
  behind: 0.6,
  tube: 0.23,
  /** where it points before it swings down (up at the sky) and after (down over the island), degrees above level */
  up: 74,
  down: -14,
  /** seconds the whole thing takes as it wakes */
  seconds: 4.2,
} as const;

/** The share of the wake (0 … 1) at which each part moves: the halves roll, the telescope rises, then swings down. */
const STAGE = { roll: [0, 0.42], rise: [0.3, 0.55], swing: [0.52, 1] } as const;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const within = (k: number, [a, b]: readonly [number, number]) => smooth((k - a) / (b - a));

/** Is a triangle (its middle) part of the dome? */
export function inDome(x: number, y: number, z: number): boolean {
  return y > DOME.roof + 0.03 && y < DOME.top && Math.hypot(x - DOME.x, z - DOME.z) < DOME.radius;
}

/**
 * Shares the model's triangles out: the dome's (one half each side of the line through its middle along `dir`, the
 * way to the island in the model's units) and the rest.
 */
export function splitDome(positions: ArrayLike<number>, indices: ArrayLike<number>, dir: { x: number; z: number }): { rest: number[]; left: number[]; right: number[] } {
  const rest: number[] = [];
  const left: number[] = [];
  const right: number[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    const x = (positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3;
    const y = (positions[a * 3 + 1] + positions[b * 3 + 1] + positions[c * 3 + 1]) / 3;
    const z = (positions[a * 3 + 2] + positions[b * 3 + 2] + positions[c * 3 + 2]) / 3;
    if (!inDome(x, y, z)) rest.push(a, b, c);
    // (left of the line to the island: the cross of the way to it with the way to the triangle is up)
    else ((x - DOME.x) * dir.z - (z - DOME.z) * dir.x > 0 ? left : right).push(a, b, c);
  }
  return { rest, left, right };
}

export class ObservatoryDome {
  /** each half's hinge (it turns about the line along the way to the island, at the dome's foot on its side) */
  private readonly halves: { hinge: pc.Entity; side: number }[] = [];
  /** turned to face the island; the telescope's pivot under it */
  private readonly mount: pc.Entity;
  private readonly tilt: pc.Entity;
  /** how far through waking it is drawn (0 shut, 1 open and pointing at the island) */
  level = 0;
  /** split and drawn apart (false: the model's mesh couldn't be read back, so the dome stays as it is) */
  readonly ok: boolean;

  /** `model`: the observatory's model entity; `dir`: the way to the island, in its units (along the ground). */
  constructor(model: pc.Entity, dir: { x: number; z: number }) {
    const len = Math.hypot(dir.x, dir.z) || 1;
    const d = { x: dir.x / len, z: dir.z / len };
    let ok = false;
    for (const r of model.findComponents('render') as pc.RenderComponent[]) {
      for (const mi of r.meshInstances) {
        const parts = mi.mesh && mi.material ? domeMeshes(mi.mesh, d) : null;
        if (!parts) continue;
        mi.mesh = parts.rest;
        for (const [mesh, side] of [
          [parts.left, 1],
          [parts.right, -1],
        ] as const) {
          // the hinge: on the roof at the dome's foot, out to this side of the line to the island
          // (side 1: the left half, its hinge out to the left of the way to the island)
          const hx = DOME.x + d.z * side * DOME.radius * 0.88;
          const hz = DOME.z - d.x * side * DOME.radius * 0.88;
          const hinge = new pc.Entity('dome-hinge');
          hinge.setLocalPosition(hx, DOME.roof, hz);
          const half = new pc.Entity('dome-half');
          half.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mi.material!)], castShadows: true, receiveShadows: true });
          half.setLocalPosition(-hx, -DOME.roof, -hz);
          hinge.addChild(half);
          r.entity.addChild(hinge);
          this.halves.push({ hinge, side });
          ok = true;
        }
      }
    }
    this.ok = ok;
    // the telescope: a brass tube on a short pier in the dome's middle, turned to face the island
    const brass = mat(PALETTE.observatoryScope.brass, { gloss: 0.7, metal: 0.6 });
    const dark = mat(PALETTE.observatoryScope.dark, { gloss: 0.5 });
    const glass = mat(PALETTE.observatoryScope.glass, { gloss: 0.95 });
    this.mount = new pc.Entity('telescope');
    this.mount.setLocalPosition(DOME.x, DOME.roof, DOME.z);
    this.mount.setLocalEulerAngles(0, (Math.atan2(d.x, d.z) * 180) / Math.PI, 0);
    model.addChild(this.mount);
    shape(this.mount, 'cylinder', dark, { pos: [0, DOME.pier / 2, 0], scale: [0.22, DOME.pier, 0.22] });
    this.tilt = new pc.Entity('telescope-tilt');
    this.tilt.setLocalPosition(0, DOME.pier, 0);
    this.mount.addChild(this.tilt);
    // the tube lies along +z (out front, toward the island), its pivot a third of the way along
    const L = DOME.ahead + DOME.behind;
    const mid = (DOME.ahead - DOME.behind) / 2;
    shape(this.tilt, 'cylinder', brass, { pos: [0, 0, mid], rot: [90, 0, 0], scale: [DOME.tube * 2, L, DOME.tube * 2], shadow: true });
    // a dark band at each end, the big glass at the front, the eyepiece behind
    shape(this.tilt, 'cylinder', dark, { pos: [0, 0, DOME.ahead - 0.08], rot: [90, 0, 0], scale: [DOME.tube * 2.3, 0.16, DOME.tube * 2.3] });
    shape(this.tilt, 'cylinder', glass, { pos: [0, 0, DOME.ahead + 0.005], rot: [90, 0, 0], scale: [DOME.tube * 1.9, 0.02, DOME.tube * 1.9] });
    shape(this.tilt, 'cylinder', dark, { pos: [0, 0, -DOME.behind - 0.1], rot: [90, 0, 0], scale: [0.12, 0.22, 0.12] });
    // the trunnion it swings on
    shape(this.tilt, 'cylinder', dark, { rot: [0, 0, 90], scale: [0.12, DOME.tube * 2.6, 0.12] });
    this.pose(0);
  }

  /** Draws it `k` of the way through waking: 0 the dome shut (the telescope down inside), 1 open, pointing at the island. */
  pose(k: number) {
    this.level = k;
    if (this.ok) {
      const roll = within(k, STAGE.roll) * DOME.roll;
      // (turned the way that tips its top out over its own side, away from the middle)
      for (const h of this.halves) this.rollHinge(h.hinge, -h.side * roll);
    }
    // (with the dome left whole, the telescope still comes out over it)
    const rise = within(k, STAGE.rise);
    const swing = within(k, STAGE.swing);
    this.mount.enabled = rise > 0;
    this.mount.setLocalScale(1, Math.max(0.001, rise), 1);
    this.tilt.setLocalEulerAngles(-(DOME.up + (DOME.down - DOME.up) * swing), 0, 0);
  }

  /** a half turned `deg` about its hinge line (the way to the island, along the roof): rolled back to its side */
  private rollHinge(hinge: pc.Entity, deg: number) {
    const mountYaw = this.mount.getLocalEulerAngles().y;
    // about the hinge's own axis along the way to the island: yaw round to it, roll, yaw back
    const q = new pc.Quat().setFromEulerAngles(0, mountYaw, 0);
    const roll = new pc.Quat().setFromEulerAngles(0, 0, deg);
    const back = new pc.Quat().setFromEulerAngles(0, -mountYaw, 0);
    hinge.setLocalRotation(q.mul(roll).mul(back));
  }

  /** Where the telescope's big glass is now (world), for tests; undefined before it has risen. */
  get lensWorld(): pc.Vec3 | undefined {
    if (!this.mount.enabled) return undefined;
    const m = this.tilt.getWorldTransform();
    return m.transformPoint(new pc.Vec3(0, 0, DOME.ahead));
  }

  /** The way the telescope points now (world, a unit vector), for tests. */
  get pointing(): pc.Vec3 {
    return this.tilt.getWorldTransform().transformVector(new pc.Vec3(0, 0, 1)).normalize();
  }
}

const cache = new Map<pc.Mesh, { rest: pc.Mesh; left: pc.Mesh; right: pc.Mesh } | null>();

/** The model's mesh shared out into the rest and the dome's two halves (cached; null if it can't be read back). */
function domeMeshes(mesh: pc.Mesh, dir: { x: number; z: number }): { rest: pc.Mesh; left: pc.Mesh; right: pc.Mesh } | null {
  const hit = cache.get(mesh);
  if (hit !== undefined) return hit;
  let out: { rest: pc.Mesh; left: pc.Mesh; right: pc.Mesh } | null = null;
  try {
    const pos: number[] = [];
    const idx: number[] = [];
    mesh.getPositions(pos);
    mesh.getIndices(idx);
    const parts = pos.length && idx.length ? splitDome(pos, idx, dir) : undefined;
    if (parts && parts.left.length && parts.right.length) {
      const nrm: number[] = [];
      const uv: number[] = [];
      mesh.getNormals(nrm);
      mesh.getUvs(0, uv);
      const make = (tris: number[]) => {
        const m = new pc.Mesh(mesh.device);
        m.setPositions(pos);
        if (nrm.length) m.setNormals(nrm);
        if (uv.length) m.setUvs(0, uv);
        m.setIndices(tris);
        m.update();
        return m;
      };
      out = { rest: make(parts.rest), left: make(parts.left), right: make(parts.right) };
      // the cache holds them too: a view taken down (its mesh instances destroyed) must not destroy meshes the next
      // observatory drawn reuses
      for (const m of [out.rest, out.left, out.right]) m.incRefCount();
    }
  } catch {
    out = null;
  }
  cache.set(mesh, out);
  return out;
}
