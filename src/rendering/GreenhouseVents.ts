import * as pc from 'playcanvas';
import { mat, PALETTE } from './Materials';
import { lin, petalTris, triMesh, type V3 } from './PlazaFlower';
import { shape } from './Shapes';

/**
 * #981 (script 43, the owner's pick B1): the Great Greenhouse's side panes, on hinges. Fern says "I opened every pane
 * this morning", so the panes in the glass walls of its four wings swing open as it wakes and stay open; bees fly in
 * through them (StoryWorld). The greenhouse is one solid model (assets/raw/models/final/great-greenhouse.glb), so the
 * panes are drawn over its walls: each a cream frame round pale glass, hung on a hinge at one side, with the shady,
 * leafy inside showing through the gap once it opens (an opening, not a lit block: insideTris).
 *
 * Every number here is in the model's own units (the model stands 6.5 tall, 8 by 6.2 across; MachineVisuals draws it
 * at half size). Its walls (measured off the model's triangles): the wings' glass runs from the stone sill at 1.03 up
 * to the eaves at 2.0; the east and west wings end at x ±3.82 (z -1 to 1) and their long sides run at z ±1.55 (x 1.6
 * to 3.3 either way); the north and south wings' long sides run at x ±1.53 (z 1.55 to 2.28 either way). The north and
 * south wings' ends hold the doors, so they keep their glass shut.
 */
export const VENT = {
  /** the pane's foot and height (inside the wall's glass, clear of the sill and the eaves) */
  y0: 1.12,
  height: 0.78,
  /** the gap left between panes along a wall, and at each end */
  gap: 0.07,
  /** how far out from the wall's glass the closed pane hangs (clear of the model's own glazing bars) */
  out: 0.07,
  /** degrees a pane swings out on its hinge, open */
  swing: 72,
  /** the frame's bar width and depth */
  bar: 0.05,
  depth: 0.035,
  /** seconds the panes take to swing open as it wakes: the first starts at once, each next one a little after */
  seconds: 2.8,
  /** each pane's own swing, as a share of the whole (the rest is the stagger round the building) */
  each: 0.45,
} as const;

/** One run of wall: from `a` to `b` (x, z), with this many panes along it. */
interface WallRun {
  a: [number, number];
  b: [number, number];
  panes: number;
}

/** The glass walls of the four wings, as measured off the model (see VENT); each listed once, either way round. */
const WALLS: readonly WallRun[] = [
  // the east and west wings' ends
  { a: [3.82, -0.98], b: [3.82, 0.98], panes: 3 },
  { a: [-3.82, -0.98], b: [-3.82, 0.98], panes: 3 },
  // the east and west wings' long sides
  { a: [1.62, 1.55], b: [3.28, 1.55], panes: 3 },
  { a: [-3.28, 1.55], b: [-1.62, 1.55], panes: 3 },
  { a: [1.62, -1.55], b: [3.28, -1.55], panes: 3 },
  { a: [-3.28, -1.55], b: [-1.62, -1.55], panes: 3 },
  // the north and south wings' long sides
  { a: [1.53, 1.58], b: [1.53, 2.26], panes: 1 },
  { a: [-1.53, 1.58], b: [-1.53, 2.26], panes: 1 },
  { a: [1.53, -2.26], b: [1.53, -1.58], panes: 1 },
  { a: [-1.53, -2.26], b: [-1.53, -1.58], panes: 1 },
];

/** One pane: its hinge (x, z at the wall's glass), the way along the wall it reaches, the way out, its width. */
export interface VentPane {
  hinge: [number, number];
  along: [number, number];
  out: [number, number];
  width: number;
}

/**
 * Every pane, in the model's units. Along each wall the panes share it out evenly; each hangs on the hinge at its
 * start, so it swings out with its free edge leading. `out` points away from the building's middle.
 */
export function ventPanes(): VentPane[] {
  const out: VentPane[] = [];
  for (const w of WALLS) {
    let [a, b] = [w.a, w.b];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let along: [number, number] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // facing out: (-along.z, along.x) must point away from the middle (else walk the wall the other way)
    let n: [number, number] = [-along[1], along[0]];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (n[0] * mid[0] + n[1] * mid[1] < 0) {
      [a, b] = [b, a];
      along = [-along[0], -along[1]];
      n = [-along[1], along[0]];
    }
    const slot = (len - VENT.gap) / w.panes;
    for (let i = 0; i < w.panes; i++) {
      const s = VENT.gap + i * slot;
      out.push({ hinge: [a[0] + along[0] * s, a[1] + along[1] * s], along, out: n, width: slot - VENT.gap });
    }
  }
  return out;
}

/** How open pane `i` of `n` is (0 shut .. 1 open) when the whole building is `k` of the way through opening. */
export function paneOpen(k: number, i: number, n: number): number {
  const kk = Math.min(1, Math.max(0, k));
  if (kk >= 1) return 1;
  const start = n > 1 ? (i / (n - 1)) * (1 - VENT.each) : 0;
  const t = Math.min(1, Math.max(0, (kk - start) / VENT.each));
  return t * t * (3 - 2 * t);
}

type Tri = { p: V3; c: V3 }[];

/**
 * What is seen through an open pane, on a 1 × 1 panel (x across, y up, facing +z): the greenhouse's shady inside, darker
 * up under the glass roof, and the leaves of the plants growing up behind the glass, lighter at their tips.
 */
export function insideTris(): Tri[] {
  const P = PALETTE.greenhouseVent;
  const top = lin(P.insideTop);
  const foot = lin(P.insideFoot);
  const tris: Tri[] = [
    [{ p: [0, 0, 0], c: foot }, { p: [1, 0, 0], c: foot }, { p: [1, 1, 0], c: top }],
    [{ p: [0, 0, 0], c: foot }, { p: [1, 1, 0], c: top }, { p: [0, 1, 0], c: top }],
  ];
  // leaves from the foot, fanned and leaning, a little in front of the panel
  const leaves: [number, number, number, number][] = [
    // x, length, width, lean (radians)
    [0.12, 0.62, 0.2, 0.35],
    [0.3, 0.8, 0.22, 0.12],
    [0.5, 0.55, 0.2, -0.25],
    [0.66, 0.74, 0.22, 0.2],
    [0.86, 0.6, 0.2, -0.38],
    [0.42, 0.42, 0.18, 0.6],
  ];
  // (kept to the panel: a leaf leaning out past its side or top is squared off at its edge)
  const cut = (v: number) => Math.min(1, Math.max(0, v));
  const dark = lin(P.leaf);
  const light = lin(P.leafLight);
  leaves.forEach(([x, len, w, lean], i) => {
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    for (const t of petalTris(len, w, 0, dark, dark, light))
      tris.push(t.map((q) => ({ p: [cut(x + q.p[0] * c - q.p[1] * s), cut(q.p[0] * s + q.p[1] * c), 0.004 + i * 0.0005] as V3, c: q.c })));
  });
  return tris;
}

let insideMesh: pc.Mesh | undefined;

/** The panes' world openings (for the bees): each gap's middle, and the way out of it. */
export interface VentOpening {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
}

/**
 * The panes, drawn over the model (a child of its entity, so in its units). `pose(k)` swings them: 0 all shut, 1
 * all open; in between, one after another round the building.
 */
export class GreenhouseVents {
  readonly root = new pc.Entity('greenhouse-vents');
  private readonly panes = ventPanes();
  private readonly pivots: pc.Entity[] = [];
  /** the shady inside, seen through each gap once its pane opens */
  private readonly insides: pc.Entity[] = [];
  /** how far through opening they all are (0 shut .. 1 open) */
  level = 0;

  constructor(model: pc.Entity) {
    const frame = mat(PALETTE.greenhouseVent.frame, { gloss: 0.5 });
    const glass = mat(PALETTE.greenhouseVent.glass, { gloss: 0.92, opacity: 0.55, doubleSided: true });
    const device = pc.Application.getApplication()?.graphicsDevice;
    insideMesh ??= device ? triMesh(device, insideTris()) : undefined;
    const shade = new pc.StandardMaterial();
    shade.diffuseVertexColor = true;
    shade.gloss = 0.15;
    shade.useMetalness = true;
    shade.metalness = 0;
    shade.update();
    const V = VENT;
    for (const p of this.panes) {
      // the wall's own frame: x along the wall from the hinge, z out of it, y up
      const wall = new pc.Entity('vent');
      const yaw = (Math.atan2(-p.along[1], p.along[0]) * 180) / Math.PI;
      wall.setLocalPosition(p.hinge[0], 0, p.hinge[1]);
      wall.setLocalEulerAngles(0, yaw, 0);
      this.root.addChild(wall);
      // the shady, leafy inside, just in front of the wall's glass (behind the shut pane)
      const inside = new pc.Entity('inside');
      if (insideMesh) inside.addComponent('render', { meshInstances: [new pc.MeshInstance(insideMesh, shade)], castShadows: false, receiveShadows: true });
      inside.setLocalPosition(0.01, V.y0 + 0.01, V.out * 0.35);
      inside.setLocalScale(p.width - 0.02, V.height - 0.02, 1);
      wall.addChild(inside);
      inside.enabled = false;
      this.insides.push(inside);
      // the pane on its hinge
      const pivot = new pc.Entity('pane');
      pivot.setLocalPosition(0, 0, V.out);
      wall.addChild(pivot);
      const w = p.width;
      const h = V.height;
      const y = V.y0;
      shape(pivot, 'box', glass, { pos: [w / 2, y + h / 2, 0], scale: [w - V.bar, h - V.bar, 0.01], name: 'glass' });
      shape(pivot, 'box', frame, { pos: [w / 2, y + V.bar / 2, 0], scale: [w, V.bar, V.depth], name: 'bar' });
      shape(pivot, 'box', frame, { pos: [w / 2, y + h - V.bar / 2, 0], scale: [w, V.bar, V.depth], name: 'bar' });
      shape(pivot, 'box', frame, { pos: [V.bar / 2, y + h / 2, 0], scale: [V.bar, h, V.depth], name: 'bar' });
      shape(pivot, 'box', frame, { pos: [w - V.bar / 2, y + h / 2, 0], scale: [V.bar, h, V.depth], name: 'bar' });
      // a glazing bar across the middle, as the model's own windows have
      shape(pivot, 'box', frame, { pos: [w / 2, y + h * 0.55, 0], scale: [w, V.bar * 0.6, V.depth * 0.8], name: 'bar' });
      this.pivots.push(pivot);
    }
    model.addChild(this.root);
    this.pose(0);
  }

  /** Every pane `k` of the way through opening (0 shut .. 1 open: one after another round the building). */
  pose(k: number) {
    this.level = Math.min(1, Math.max(0, k));
    const n = this.pivots.length;
    for (let i = 0; i < n; i++) {
      const o = paneOpen(this.level, i, n);
      // turning by -swing about y takes the pane's free edge (+x) out of the wall (+z)
      this.pivots[i].setLocalEulerAngles(0, -VENT.swing * o, 0);
      this.insides[i].enabled = o > 0.02;
    }
  }

  /** Where each gap is (world) and the way out of it, once the panes are open (none while they are shut). */
  openings(): VentOpening[] {
    if (this.level < 0.9) return [];
    const out: VentOpening[] = [];
    const tmp = new pc.Vec3();
    const tip = new pc.Vec3();
    for (let i = 0; i < this.panes.length; i++) {
      const p = this.panes[i];
      const wall = this.pivots[i].parent as pc.Entity;
      wall.getWorldTransform().transformPoint(new pc.Vec3(p.width / 2, VENT.y0 + VENT.height / 2, 0), tmp);
      wall.getWorldTransform().transformPoint(new pc.Vec3(p.width / 2, VENT.y0 + VENT.height / 2, 1), tip);
      const nx = tip.x - tmp.x;
      const nz = tip.z - tmp.z;
      const l = Math.hypot(nx, nz) || 1;
      out.push({ x: tmp.x, y: tmp.y, z: tmp.z, nx: nx / l, nz: nz / l });
    }
    return out;
  }
}
