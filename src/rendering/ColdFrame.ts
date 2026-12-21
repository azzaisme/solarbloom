import * as pc from 'playcanvas';
import type { Critter, CritterModels } from './CritterModels';
import { playClip } from './CritterModels';
import { PALETTE } from './Palette';
import { lin, petalTris, triMesh, type V3 } from './PlazaFlower';

/**
 * #981 (scripts 41 and 42, the owner's pick A1): Fern's cold frame, the little glass box beside Fern where the
 * tomatoes grow. One pane of its lid is cracked, a corner of it gone: Bloombot taps it when they meet ("Careful! That
 * pane's... broken already"), and when the nursery beds come back green a bumblebee flies in through that gap and the
 * tomatoes set fruit ("A bee got in! Through the broken pane. And now look, the tomatoes have set."). The bee stays,
 * using the gap as its door (Fern's chatter after: "The bee uses the crack as its door").
 *
 * World units (a tile is 1; Bloombot stands about 0.9): a white-painted timber box, higher at the back, with a sloping
 * lid of two panes over three tomato plants. Its front faces +z.
 */
export const COLD_FRAME = {
  /** across (x) and front to back (z) */
  length: 0.95,
  depth: 0.6,
  /**
   * the back's and the front's height (the lid slopes down to the front). #981: the front kept low, under the
   * tomatoes, so from a scene's eye-level camera they show through the glass, not hidden behind the front board
   */
  back: 0.4,
  front: 0.12,
  /** the timber's thickness, and the lid's bars' width */
  wall: 0.035,
  bar: 0.035,
  /** the gap in the right pane's front corner, the bee's door: how far it runs along the front and up the side */
  gapAlong: 0.22,
  gapUp: 0.17,
  /** the plants: where they stand across, how tall */
  plants: [-0.29, 0, 0.29] as readonly number[],
  stem: 0.27,
  /** a tomato's radius when ripe */
  fruit: 0.056,
  /** seconds the bee takes to fly in from outside to above the gap, and then through it */
  beeIn: 2.4,
  beeThrough: 0.7,
  /** seconds the fruit takes to swell and ripen, from the bee getting in */
  fruitSeconds: 3.4,
} as const;

/** The tomatoes `k` of the way to set (0: only yellow flowers .. 1: fruit, ripe red): each fruit's size and colour, the flowers' size. */
export function tomatoPose(k: number): { fruit: number; red: number; flowers: number } {
  const t = Math.min(1, Math.max(0, k));
  const s = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  return { fruit: s(0, 0.6), red: s(0.35, 1), flowers: 1 - s(0, 0.5) };
}

type Tri = { p: V3; c: V3 }[];

/** a box from (x0, y0, z0) to (x1, y1, z1), one colour on top and another on its sides */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, top: V3, side: V3): Tri[] {
  const P = (x: number, y: number, z: number, c: V3) => ({ p: [x, y, z] as V3, c });
  const q = (a: ReturnType<typeof P>, b: ReturnType<typeof P>, c: ReturnType<typeof P>, d: ReturnType<typeof P>): Tri[] => [
    [a, b, c],
    [a, c, d],
  ];
  return [
    ...q(P(x0, y1, z0, top), P(x0, y1, z1, top), P(x1, y1, z1, top), P(x1, y1, z0, top)),
    ...q(P(x0, y0, z1, side), P(x1, y0, z1, side), P(x1, y1, z1, side), P(x0, y1, z1, side)),
    ...q(P(x1, y0, z0, side), P(x0, y0, z0, side), P(x0, y1, z0, side), P(x1, y1, z0, side)),
    ...q(P(x1, y0, z1, side), P(x1, y0, z0, side), P(x1, y1, z0, side), P(x1, y1, z1, side)),
    ...q(P(x0, y0, z0, side), P(x0, y0, z1, side), P(x0, y1, z1, side), P(x0, y1, z0, side)),
  ];
}

/** a side wall: from x0 to x1, its top sloping from `back` (z -d/2) down to `front` (z d/2) */
function sideWall(x0: number, x1: number, d: number, back: number, front: number, top: V3, side: V3): Tri[] {
  const z0 = -d / 2;
  const z1 = d / 2;
  const P = (x: number, y: number, z: number, c: V3) => ({ p: [x, y, z] as V3, c });
  return [
    // the outer and inner faces
    [P(x0, 0, z0, side), P(x0, 0, z1, side), P(x0, front, z1, side)],
    [P(x0, 0, z0, side), P(x0, front, z1, side), P(x0, back, z0, side)],
    [P(x1, 0, z1, side), P(x1, 0, z0, side), P(x1, back, z0, side)],
    [P(x1, 0, z1, side), P(x1, back, z0, side), P(x1, front, z1, side)],
    // the sloping top
    [P(x0, back, z0, top), P(x0, front, z1, top), P(x1, front, z1, top)],
    [P(x0, back, z0, top), P(x1, front, z1, top), P(x1, back, z0, top)],
  ];
}

/**
 * The cold frame: its box, its lid (two panes, the right one with its front corner broken out and cracks running
 * from the gap), three tomato plants inside, and the fruit (hidden until they set). `set(k)` shows the fruit `k` of
 * the way set at once; `beeIn()` plays the bee flying in through the gap and the fruit setting after it.
 */
export class ColdFrame {
  readonly entity = new pc.Entity('cold-frame');
  private readonly lid = new pc.Entity('lid');
  private readonly fruits: pc.Entity[] = [];
  private readonly flowers: pc.Entity[] = [];
  private readonly fruitMat = new pc.StandardMaterial();
  private readonly green = new pc.Color();
  private readonly red = new pc.Color();
  /** the gap in the lid (the frame's own space): where the bee goes through */
  readonly gap = new pc.Vec3();
  /** 0 only flowers .. 1 ripe fruit */
  level = 0;
  private from = 0;
  private t = 1;
  /** the bee: none (not come yet), flying in (its clock), or living inside */
  private bee?: { critter?: Critter; holder: pc.Entity; t: number; inside: boolean };
  private critters?: CritterModels;
  reducedMotion = false;

  constructor(parent: pc.Entity, device: pc.GraphicsDevice, at: { x: number; y: number; z: number }, critters?: CritterModels) {
    this.critters = critters;
    const C = COLD_FRAME;
    const P = PALETTE.coldFrame;
    const vmat = (opts: { opacity?: number; gloss?: number } = {}) => {
      const m = new pc.StandardMaterial();
      m.diffuse = new pc.Color(1, 1, 1);
      m.diffuseVertexColor = true;
      m.gloss = opts.gloss ?? 0.3;
      m.useMetalness = true;
      m.metalness = 0;
      m.cull = pc.CULLFACE_NONE;
      m.twoSidedLighting = true;
      if (opts.opacity !== undefined) {
        m.opacity = opts.opacity;
        m.blendType = pc.BLEND_NORMAL;
        m.depthWrite = false;
      }
      m.update();
      return m;
    };
    const solid = vmat();
    const glass = vmat({ opacity: 0.12, gloss: 0.92 });
    const draw = (name: string, tris: Tri[], into: pc.Entity, material = solid, shadows = true) => {
      const e = new pc.Entity(name);
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, tris), material)], castShadows: shadows, receiveShadows: true });
      into.addChild(e);
      return e;
    };
    const wood = lin(P.wood);
    const shade = lin(P.woodShade);
    const L = C.length;
    const D = C.depth;
    const w = C.wall;
    // the box: front, back, two sides, and the soil inside
    draw('box', [
      ...box(-L / 2, L / 2, 0, C.front, D / 2 - w, D / 2, wood, shade),
      ...box(-L / 2, L / 2, 0, C.back, -D / 2, -D / 2 + w, wood, shade),
      ...sideWall(-L / 2, -L / 2 + w, D, C.back, C.front, wood, shade),
      ...sideWall(L / 2 - w, L / 2, D, C.back, C.front, wood, shade),
      ...box(-L / 2 + w, L / 2 - w, 0, 0.07, -D / 2 + w, D / 2 - w, lin(P.soil), lin(P.soil, 0, 0.8)),
    ], this.entity);
    // the lid, hinged along the back's top and sloping down to the front: in its own space x across, z down the slope
    const drop = C.back - C.front;
    const S = Math.hypot(D, drop);
    this.lid.setLocalPosition(0, C.back, -D / 2);
    this.lid.setLocalEulerAngles((Math.atan2(drop, D) * 180) / Math.PI, 0, 0);
    this.entity.addChild(this.lid);
    const b = C.bar;
    draw('lid-frame', [
      ...box(-L / 2, -L / 2 + b, 0, 0.03, 0, S, wood, shade),
      ...box(L / 2 - b, L / 2, 0, 0.03, 0, S, wood, shade),
      ...box(-b / 2, b / 2, 0, 0.03, 0, S, wood, shade),
      ...box(-L / 2, L / 2, 0, 0.03, 0, b, wood, shade),
      ...box(-L / 2, L / 2, 0, 0.03, S - b, S, wood, shade),
    ], this.lid);
    const g = lin(P.glass);
    const gp = (x: number, z: number) => ({ p: [x, 0.016, z] as V3, c: g });
    const x1 = b / 2;
    const x2 = L / 2 - b;
    const z1 = b;
    const z2 = S - b;
    // the left pane whole; the right one with its front corner broken out (a jagged edge), fanned from its back corner
    const right = [gp(x1, z1), gp(x2, z1), gp(x2, z2 - C.gapUp), gp(x2 - C.gapAlong * 0.4, z2 - C.gapUp * 0.42), gp(x2 - C.gapAlong, z2), gp(x1, z2)];
    const fan: Tri[] = [];
    for (let i = 1; i < right.length - 1; i++) fan.push([right[0], right[i], right[i + 1]]);
    draw('glass', [[gp(-L / 2 + b, z1), gp(-b / 2, z1), gp(-b / 2, z2)], [gp(-L / 2 + b, z1), gp(-b / 2, z2), gp(-L / 2 + b, z2)], ...fan], this.lid, glass, false);
    // dark cracks running back across the right pane from the gap
    const crack = lin(P.crack);
    const glint = lin(P.glass, 0.6);
    const line = (ax: number, az: number, bx: number, bz: number, wdt = 0.011): Tri[] => {
      const dx = bx - ax;
      const dz = bz - az;
      const l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * wdt;
      const nz = (dx / l) * wdt;
      const c = (x: number, z: number, col: V3 = crack) => ({ p: [x, 0.018, z] as V3, c: col });
      // the dark crack, and a pale glint along one side of it
      return [
        [c(ax - nx, az - nz), c(bx - nx, bz - nz), c(bx + nx, bz + nz)],
        [c(ax - nx, az - nz), c(bx + nx, bz + nz), c(ax + nx, az + nz)],
        [c(ax + nx, az + nz, glint), c(bx + nx, bz + nz, glint), c(bx + nx * 2.4, bz + nz * 2.4, glint)],
        [c(ax + nx, az + nz, glint), c(bx + nx * 2.4, bz + nz * 2.4, glint), c(ax + nx * 2.4, az + nz * 2.4, glint)],
      ];
    };
    const tipX = x2 - C.gapAlong * 0.4;
    const tipZ = z2 - C.gapUp * 0.42;
    draw('cracks', [
      ...line(tipX, tipZ, tipX - 0.13, tipZ - 0.18),
      ...line(tipX - 0.13, tipZ - 0.18, tipX - 0.18, tipZ - 0.32, 0.008),
      ...line(tipX, tipZ, tipX + 0.06, tipZ - 0.24),
      ...line(tipX, tipZ, tipX - 0.2, tipZ - 0.03, 0.009),
    ], this.lid, solid, false);
    this.lid.syncHierarchy();
    // the gap's middle, in the frame's own space (the lid's local point, through its pose)
    const gl = new pc.Vec3(x2 - C.gapAlong * 0.3, 0.02, z2 - C.gapUp * 0.3);
    const lidM = new pc.Mat4().setTRS(this.lid.getLocalPosition(), this.lid.getLocalRotation(), pc.Vec3.ONE);
    lidM.transformPoint(gl, this.gap);
    // three tomato plants: a stem, leaves up it, little yellow flowers, and the fruit (hidden until set)
    const stem = lin(P.stem);
    const leafD = lin(P.leaf);
    const leafL = lin(P.leafLight);
    const flower = lin(P.flower);
    this.green.fromString(P.fruitGreen);
    this.red.fromString(P.fruitRed);
    this.fruitMat.diffuse.copy(this.green);
    this.fruitMat.gloss = 0.62;
    this.fruitMat.useMetalness = true;
    this.fruitMat.metalness = 0;
    this.fruitMat.update();
    C.plants.forEach((px, i) => {
      const plant = new pc.Entity('tomato');
      plant.setLocalPosition(px, 0.07, 0.02 + (i % 2 ? -0.04 : 0.03));
      plant.setLocalEulerAngles(0, i * 67, 0);
      this.entity.addChild(plant);
      draw('stem', box(-0.008, 0.008, 0, C.stem, -0.008, 0.008, stem, stem), plant, solid, false);
      for (let j = 0; j < 5; j++) {
        const pivot = new pc.Entity('leaf');
        pivot.setLocalPosition(0, 0.05 + j * 0.045, 0);
        pivot.setLocalEulerAngles(0, j * 137, 0);
        plant.addChild(pivot);
        const leaf = draw('blade', petalTris(0.15 - j * 0.015, 0.08, 0.012, leafD, leafL, leafL), pivot, solid, false);
        leaf.setLocalEulerAngles(-58 - j * 4, 0, 0);
      }
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2 + i;
        const pos: V3 = [Math.cos(a) * 0.065, 0.11 + (j % 2) * 0.05 + j * 0.012, Math.sin(a) * 0.065];
        const fl = draw('flower', [[{ p: [-0.02, 0, 0], c: flower }, { p: [0.02, 0, 0], c: flower }, { p: [0, 0.02, 0.02], c: flower }], [{ p: [0, 0, -0.02], c: flower }, { p: [0, 0.02, 0.02], c: flower }, { p: [0.02, 0, 0], c: flower }]], plant, solid, false);
        fl.setLocalPosition(pos[0], pos[1] + 0.02, pos[2]);
        this.flowers.push(fl);
        const fr = new pc.Entity('tomato-fruit');
        fr.addComponent('render', { type: 'sphere', material: this.fruitMat, castShadows: false, receiveShadows: true });
        fr.setLocalPosition(pos[0], pos[1], pos[2]);
        plant.addChild(fr);
        this.fruits.push(fr);
      }
    });
    this.entity.setLocalPosition(at.x, at.y, at.z);
    parent.addChild(this.entity);
    this.apply();
  }

  /** The fruit `k` of the way set, at once (and the bee living inside once they have set). */
  set(k: number) {
    this.level = this.from = Math.min(1, Math.max(0, k));
    this.t = 1;
    if (this.level > 0) this.moveIn();
    else this.beeGone();
    this.apply();
  }

  /** The bee flies in through the gap, and the fruit sets after it (reduced motion: the bee is inside, the fruit set). */
  beeIn() {
    this.beeGone();
    this.level = this.from = 0;
    if (this.reducedMotion) return this.set(1);
    this.t = 0;
    this.startBee(false);
    this.apply();
  }

  /** the bee on its way in, or the fruit still setting (it finishes by itself) */
  get setting(): boolean {
    return this.t < 1;
  }

  /** the bee flying in now, or living inside (for tests and the e2e) */
  get beeState(): 'none' | 'flying' | 'inside' {
    if (!this.bee) return 'none';
    return this.bee.inside ? 'inside' : 'flying';
  }

  /** the bee's place in the world (undefined: no bee) */
  beeWorld(): pc.Vec3 | undefined {
    return this.bee ? this.bee.holder.getPosition() : undefined;
  }

  private moveIn() {
    if (!this.bee) this.startBee(true);
    else this.bee.inside = true;
  }

  private beeGone() {
    this.bee?.holder.destroy();
    this.bee = undefined;
  }

  private startBee(inside: boolean) {
    const holder = new pc.Entity('cold-frame-bee');
    this.entity.addChild(holder);
    const bee: NonNullable<ColdFrame['bee']> = { holder, t: 0, inside };
    this.bee = bee;
    // a small stand-in body until the bumblebee's model loads (and if it never does)
    const body = new pc.Entity('bee-body');
    const m = new pc.StandardMaterial();
    m.diffuse.fromString(PALETTE.coldFrame.flower);
    m.update();
    body.addComponent('render', { type: 'sphere', material: m, castShadows: false });
    body.setLocalScale(0.05, 0.044, 0.075);
    holder.addChild(body);
    void this.critters?.make('bumblebee', { length: 0.15, start: 'move', shadows: false }).then((c) => {
      if (!c || this.bee !== bee || !holder.parent) return c?.holder.destroy();
      body.enabled = false;
      holder.addChild(c.holder);
      playClip(c, 'move', 0);
      bee.critter = c;
    });
    this.placeBee(0);
  }

  /** where the bee is `t` seconds after setting off (the frame's own space), and which way it heads */
  private beeAt(t: number, out: pc.Vec3): number {
    const C = COLD_FRAME;
    const g = this.gap;
    const b = this.bee!;
    if (b.inside || t >= C.beeIn + C.beeThrough) {
      // living inside: a slow loop round the middle plant, under the glass
      const s = b.inside ? t : t - C.beeIn - C.beeThrough;
      const a = s * 1.3;
      out.set(Math.sin(a) * 0.26, 0.17 + 0.03 * Math.sin(s * 2.7), Math.cos(a * 0.8) * 0.1 + 0.02);
      return a + Math.PI / 2;
    }
    if (t < C.beeIn) {
      // flying in: from out front and off to the right, curving round to just over the gap
      const k = t / C.beeIn;
      const e = k * k * (3 - 2 * k);
      const sx = g.x + 0.9;
      const sy = g.y + 0.45;
      const sz = g.z + 1.0;
      const cx = g.x + 0.75;
      const cz = g.z + 0.15;
      const u = 1 - e;
      out.set(u * u * sx + 2 * u * e * cx + e * e * g.x, u * sy + e * (g.y + 0.1) + 0.05 * Math.sin(t * 9), u * u * sz + 2 * u * e * cz + e * e * g.z);
      return Math.atan2(g.x - out.x, g.z - out.z);
    }
    // through the gap: down under the glass
    const k = (t - C.beeIn) / C.beeThrough;
    out.set(g.x - 0.05 * k, g.y + 0.1 - 0.2 * k, g.z - 0.06 * k);
    return Math.PI;
  }

  private placeBee(dt: number) {
    const b = this.bee;
    if (!b) return;
    b.t += dt;
    const p = new pc.Vec3();
    const yaw = this.beeAt(b.t, p);
    b.holder.setLocalPosition(p);
    b.holder.setLocalEulerAngles(0, (yaw * 180) / Math.PI, 0);
    if (!b.inside && b.t >= COLD_FRAME.beeIn + COLD_FRAME.beeThrough) {
      b.inside = true;
      b.t = 0;
    }
  }

  update(dt: number) {
    if (this.bee) this.placeBee(this.reducedMotion ? 0 : dt);
    if (this.t >= 1) return;
    // the fruit sets once the bee is through the gap
    if (this.bee && !this.bee.inside) return;
    this.t = Math.min(1, this.t + dt / COLD_FRAME.fruitSeconds);
    this.level = this.from + (1 - this.from) * this.t;
    this.apply();
  }

  private apply() {
    const p = tomatoPose(this.level);
    const r = COLD_FRAME.fruit * (0.35 + 0.65 * p.fruit);
    for (const f of this.fruits) {
      f.enabled = this.level > 0.01;
      f.setLocalScale(r * 2, r * 2, r * 2);
    }
    for (const fl of this.flowers) {
      const s = Math.max(0.001, p.flowers);
      fl.setLocalScale(s, s, s);
    }
    this.fruitMat.diffuse.lerp(this.green, this.red, p.red);
    this.fruitMat.update();
  }

  destroy() {
    this.entity.destroy();
  }
}
