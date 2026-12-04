/**
 * #957: what the follow camera's boom keeps out of besides giant-tree trunks: walls, the dead laid hedges, the green
 * forcefields, buildings and tall rubble. Each is a column standing on the ground with a top (world y); the boom is
 * marched from bloombot to the camera in short steps against those tops, so it costs a few dozen lookups a frame,
 * never a raycast against meshes.
 */

/** A solid column: the box x0..x1, z0..z1 (world units), from the ground up to `top` (world y). */
export interface SolidBox {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  top: number;
}

/** A height field of solid boxes, bucketed by whole cell so a lookup only reads the boxes over that cell. */
export class SolidField {
  private cells = new Map<number, SolidBox[]>();

  /** How many boxes it holds. */
  size = 0;

  clear() {
    this.cells.clear();
    this.size = 0;
  }

  add(b: SolidBox) {
    const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1);
    const z0 = Math.min(b.z0, b.z1), z1 = Math.max(b.z0, b.z1);
    const box = { x0, z0, x1, z1, top: b.top };
    for (let cx = Math.floor(x0); cx <= Math.floor(x1); cx++)
      for (let cz = Math.floor(z0); cz <= Math.floor(z1); cz++) {
        const k = key(cx, cz);
        const list = this.cells.get(k);
        if (list) list.push(box);
        else this.cells.set(k, [box]);
      }
    this.size++;
  }

  /** The highest solid top over (x, z) (world y), or −Infinity where nothing stands. */
  top(x: number, z: number): number {
    const list = this.cells.get(key(Math.floor(x), Math.floor(z)));
    if (!list) return -Infinity;
    let t = -Infinity;
    for (const b of list) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > t) t = b.top;
    return t;
  }
}

const key = (cx: number, cz: number) => (cx + 32768) * 65536 + (cz + 32768);

export const BOOM_SOLID = {
  /** the line counts as blocked where a solid's top comes within this far under it (world units) */
  over: 0.3,
  /** the march's step along the ground (world units): finer than the thinnest wall the camera must not slip through */
  step: 0.1,
  /** the boom's first stretch is bloombot itself: a wall it presses against there doesn't count */
  start: 0.3,
};

/**
 * Where solids cross the boom from the pivot `p` to the camera `c`: the first and last blocked share of its length
 * (0 at the pivot, 1 at the camera), or undefined when it is clear. `top(x, z)` is the solid top there (world y).
 */
export function boomSolid(
  p: { x: number; y: number; z: number },
  c: { x: number; y: number; z: number },
  top: (x: number, z: number) => number,
  o = BOOM_SOLID,
): { first: number; last: number } | undefined {
  const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z;
  const L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return undefined;
  const n = Math.max(4, Math.ceil(Math.hypot(dx, dz) / o.step));
  let first = -1;
  let last = -1;
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    if (f * L < o.start) continue;
    if (top(p.x + dx * f, p.z + dz * f) > p.y + dy * f - o.over) {
      if (first < 0) first = f;
      last = f;
    }
  }
  return first < 0 ? undefined : { first, last };
}

/**
 * The share of the boom to keep so the camera stays `gap` (world units) short of the first solid in `span`, for a boom
 * `L` long, never under `min`; 1 when nothing is in the way.
 */
export function solidBoom(span: { first: number } | undefined, L: number, gap: number, min: number): number {
  if (!span || L < 1e-6) return 1;
  return Math.max(min, Math.min(1, (span.first * L - gap) / L));
}

/**
 * When even the shortest boom leaves a solid between the camera and bloombot (or the camera inside it), the near clip
 * plane moves out past it so its inside never shows: the distance to put it at, or undefined when nothing needs
 * hiding. `k` is the share of the boom in use, `L` the boom's full length; it never clips closer than `keep` to the
 * pivot (bloombot stays drawn).
 */
export function solidClip(span: { first: number } | undefined, k: number, L: number, keep = BOOM_SOLID.start, near = 0.12): number | undefined {
  if (!span || span.first >= k) return undefined;
  const want = (k - span.first) * L + 0.08;
  const most = k * L - keep;
  if (most <= near) return undefined;
  return Math.max(near, Math.min(want, most));
}
