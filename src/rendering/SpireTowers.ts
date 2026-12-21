import * as pc from 'playcanvas';
import { faceDir, SPIRE_TOWERS, TOWER_FLOOR, towerFloors, type TowerDef } from '../data/spireTowers';
import { PALETTE } from './Palette';
import { lin, triMesh, type V3 } from './PlazaFlower';

/**
 * #981 (scripts 49–51, the owner's pick Q1 A): Spire Heights' towers (data/spireTowers), drawn whole: concrete piers
 * and floor bands with dusty glass between, a balcony either side of a steel lift shaft on the face that looks at
 * Spire Square, a planter on each balcony, and a lift car in each shaft.
 *
 * - The planters are bare (dry earth, dead stalks) until Atlas has the 20 Clay; then they're green and in flower,
 *   growing in over a moment (`setPlanted`).
 * - The lifts sit dark at the bottom until the Solar Spire wakes; then each car runs up and down its shaft with nothing
 *   in it, its lamp lit, waiting a beat at the top and the bottom (`setRunning`). Swallows wheel round the top floors
 *   from then on, flying in from far out the first time.
 *
 * World units: a tile is 1, Bloombot stands about 0.9. Reduced motion: the cars stand still at the top, the swallows
 * hold still in their places, the planters appear planted at once.
 */
export const TOWERS_LOOK = {
  /** the floor bands' height, and how far they stand out of the glass */
  band: 0.16,
  bandOut: 0.05,
  /** the corner piers' width */
  pier: 0.24,
  /** how far a balcony stands out from the face, its width along it, and its rail's height */
  balconyOut: 0.55,
  balconyWide: 1.05,
  rail: 0.32,
  /** the lift shaft: its width along the face and how far it stands out; the car's size (across, up, out) */
  shaft: 0.86,
  shaftOut: 0.82,
  car: [0.62, 0.78, 0.56] as readonly number[],
  /** the car's speed up and down (world units a second) and its wait at each end (seconds) */
  carSpeed: 1.1,
  carWait: 2.2,
  /** swallows per tower: how far out from the tower's middle they wheel, how fast (radians a second), and how long the first ones take to fly in */
  swallows: 4,
  swallowRadius: 1.9,
  swallowSpeed: 0.85,
  swallowIn: 4.5,
  /** a swallow's size (its model is about a real swallow's, 0.34 across the wings: drawn this much bigger, to read as a bird from the street) */
  swallowSize: 2.2,
  /**
   * #981 ("The swallows have the top floors now"): a tower's swallows dipping down to wheel in front of its lift for a
   * while (`swoop`): how long they stay down, how long they take to drop and climb back, how far out from its face they
   * wheel, how wide, between which heights, and how steeply they bank there (degrees); down there their circle is
   * squashed into an oval this much longer across the face and this much shallower out from it, so they fly across the
   * street's view of the lift (head-on, a swallow is a dash)
   */
  swoop: { seconds: 14, ease: 1.4, out: 1.7, radius: 1.3, low: 1.6, high: 3.2, bank: 65, across: 1.7, deep: 0.3 },
  /** the planters growing in, seconds */
  plantSeconds: 1.6,
  /** how far down inside its planter the green starts (under the planter's rim) */
  plantSink: 0.24,
} as const;

type Tri = { p: V3; c: V3 }[];

/** scratch rotations for the swallows' turn and bank */
const YAW = new pc.Quat();
const ROLL = new pc.Quat();

/** a box from (x0, y0, z0) to (x1, y1, z1): `top` on its top, `side` on its four sides, `bottom` underneath (left out: none) */
export function boxTris(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, top: V3, side: V3, bottom?: V3): Tri[] {
  const P = (x: number, y: number, z: number, c: V3) => ({ p: [x, y, z] as V3, c });
  const q = (a: ReturnType<typeof P>, b: ReturnType<typeof P>, c: ReturnType<typeof P>, d: ReturnType<typeof P>): Tri[] => [
    [a, b, c],
    [a, c, d],
  ];
  const out: Tri[] = [
    ...q(P(x0, y1, z0, top), P(x0, y1, z1, top), P(x1, y1, z1, top), P(x1, y1, z0, top)),
    ...q(P(x0, y0, z1, side), P(x1, y0, z1, side), P(x1, y1, z1, side), P(x0, y1, z1, side)),
    ...q(P(x1, y0, z0, side), P(x0, y0, z0, side), P(x0, y1, z0, side), P(x1, y1, z0, side)),
    ...q(P(x1, y0, z1, side), P(x1, y0, z0, side), P(x1, y1, z0, side), P(x1, y1, z1, side)),
    ...q(P(x0, y0, z0, side), P(x0, y0, z1, side), P(x0, y1, z1, side), P(x0, y1, z0, side)),
  ];
  if (bottom) out.push(...q(P(x0, y0, z0, bottom), P(x1, y0, z0, bottom), P(x1, y0, z1, bottom), P(x0, y0, z1, bottom)));
  return out;
}

/** A small deterministic random in [0, 1) from integers (the same panes dark every time). */
function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) h = Math.imul(h ^ (v | 0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** In a tower's own frame (its face toward +z, its middle at the origin, its base at y 0): its width along the face and its depth. */
function frameSize(t: TowerDef): { W: number; D: number } {
  const across = t.face === 'n' || t.face === 's' ? t.w : t.d;
  const deep = t.face === 'n' || t.face === 's' ? t.d : t.w;
  return { W: across - 0.08, D: deep - 0.08 };
}

/** The balconies' spots in a tower's frame: one either side of the shaft on every floor from the second up to the one under the roof. */
export function balconies(t: TowerDef): { x: number; y: number }[] {
  const { W } = frameSize(t);
  const L = TOWERS_LOOK;
  const out: { x: number; y: number }[] = [];
  const side = (L.shaft + L.balconyWide) / 2 + 0.06;
  if (side + L.balconyWide / 2 > W / 2) return out;
  for (let f = 1; f < towerFloors(t) - 1; f++) for (const s of [-1, 1]) out.push({ x: s * side, y: f * TOWER_FLOOR });
  return out;
}

/** The lift car's height up its shaft (0 .. top) at time `t` of its running, and its top (the last floor's level). */
export function carHeight(top: number, t: number): number {
  const L = TOWERS_LOOK;
  const ride = top / L.carSpeed;
  const cycle = 2 * (ride + L.carWait);
  const u = ((t % cycle) + cycle) % cycle;
  if (u < L.carWait) return 0;
  if (u < L.carWait + ride) return (u - L.carWait) * L.carSpeed;
  if (u < 2 * L.carWait + ride) return top;
  return top - (u - 2 * L.carWait - ride) * L.carSpeed;
}

interface TowerView {
  def: TowerDef;
  root: pc.Entity;
  car: pc.Entity;
  lamp: pc.Entity;
  /** the car's top stop, and where its time runs from (each tower out of step with the next) */
  top: number;
  phase: number;
  swallows: { e: pc.Entity; wings: pc.Entity[]; r: number; y: number; a: number; speed: number; flap: number; low: number }[];
  /** its face (the lift's side), out from its middle in its own frame */
  front: number;
  /** the swallows down in front of its lift: seconds left, and how far down they are (0 up top .. 1 down) */
  swoopFor: number;
  dip: number;
}

export class SpireTowers {
  readonly root: pc.Entity;
  private views: TowerView[] = [];
  private bare: pc.Entity;
  private planted: pc.Entity;
  /** the planters' growth (0 bare .. 1 in flower) and where it's going */
  private plant = 0;
  private plantTo = 0;
  /** the lifts running (the Spire awake), and for how long */
  private running = false;
  private runFor = 0;
  /** the swallows coming in from far out (0 .. 1: in their places) */
  private arrive = 1;
  reducedMotion = false;

  /**
   * `baseY(t)`: the world height of a tower's base (the ground under it); `shown(t)`: whether it stands in this save
   * (a save that left it out: something the player made stands there)
   */
  constructor(parent: pc.Entity, device: pc.GraphicsDevice, baseY: (t: TowerDef) => number, shown: (t: TowerDef) => boolean = () => true) {
    this.root = new pc.Entity('spire-towers');
    parent.addChild(this.root);
    const P = PALETTE.spireTower;
    const L = TOWERS_LOOK;
    const vmat = (opts: { emissive?: string; gloss?: number } = {}) => {
      const m = new pc.StandardMaterial();
      m.diffuse = new pc.Color(1, 1, 1);
      m.diffuseVertexColor = true;
      m.gloss = opts.gloss ?? 0.3;
      m.useMetalness = true;
      m.metalness = 0;
      m.cull = pc.CULLFACE_NONE;
      m.twoSidedLighting = true;
      if (opts.emissive) {
        m.emissive = new pc.Color().fromString(opts.emissive);
        m.emissiveIntensity = 1.6;
      }
      m.update();
      return m;
    };
    const solid = vmat();
    const glassy = vmat({ gloss: 0.75 });
    const lampMat = vmat({ emissive: P.lamp });
    const draw = (name: string, tris: Tri[], into: pc.Entity, material = solid, shadows = true) => {
      const e = new pc.Entity(name);
      if (tris.length) e.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, tris), material)], castShadows: shadows, receiveShadows: true });
      into.addChild(e);
      return e;
    };
    const con = lin(P.concrete);
    const conS = lin(P.concreteShade);
    const grime = lin(P.grime);
    const steel = lin(P.steel);
    const bareTris: Tri[] = [];
    const plantTris: Tri[] = [];
    this.bare = new pc.Entity('planters-bare');
    this.planted = new pc.Entity('planters-planted');
    for (const def of SPIRE_TOWERS) {
      if (!shown(def)) continue;
      const { W, D } = frameSize(def);
      const H = def.height;
      const floors = towerFloors(def);
      const root = new pc.Entity(`tower-${def.id}`);
      const f = faceDir(def);
      root.setPosition(def.x + def.w / 2, baseY(def), def.z + def.d / 2);
      // its own +z turned to face out of its face
      root.setEulerAngles(0, (Math.atan2(f.x, f.z) * 180) / Math.PI, 0);
      this.root.addChild(root);
      const body: Tri[] = [];
      const glass: Tri[] = [];
      // the glass, pane by pane between the piers and the bands, on all four sides (a few gone dark, the rest dusty)
      const panes = (len: number, at: (u0: number, u1: number, y0: number, y1: number) => Tri[], seed: number) => {
        const n = Math.max(1, Math.round((len - L.pier * 2) / 0.62));
        const step = (len - L.pier * 2) / n;
        for (let fl = 0; fl < floors; fl++) {
          const y0 = fl * TOWER_FLOOR + L.band;
          const y1 = Math.min(H, (fl + 1) * TOWER_FLOOR);
          for (let i = 0; i < n; i++) {
            const r = hash(seed, fl, i);
            const c = r < 0.12 ? lin(P.glassDark) : r < 0.55 ? lin(P.glassDust) : lin(P.glass);
            const u0 = -len / 2 + L.pier + i * step + 0.03;
            const u1 = u0 + step - 0.06;
            glass.push(...at(u0, u1, y0, y1 - 0.02).map((tri) => tri.map((v) => ({ ...v, c }))));
          }
        }
      };
      const g = lin(P.glass);
      // the four sides' glass, just inside the bands
      panes(W, (u0, u1, y0, y1) => boxTris(u0, u1, y0, y1, D / 2 - 0.04, D / 2 - 0.02, g, g), 1);
      panes(W, (u0, u1, y0, y1) => boxTris(u0, u1, y0, y1, -D / 2 + 0.02, -D / 2 + 0.04, g, g), 2);
      panes(D, (u0, u1, y0, y1) => boxTris(W / 2 - 0.04, W / 2 - 0.02, y0, y1, u0, u1, g, g), 3);
      panes(D, (u0, u1, y0, y1) => boxTris(-W / 2 + 0.02, -W / 2 + 0.04, y0, y1, u0, u1, g, g), 4);
      // the inside, dark behind the glass (no seeing through to the sky)
      body.push(...boxTris(-W / 2 + 0.06, W / 2 - 0.06, 0, H - 0.05, -D / 2 + 0.06, D / 2 - 0.06, lin(P.glassDark), lin(P.glassDark)));
      // the corner piers, full height, streaked with grime low down
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const x0 = sx < 0 ? -W / 2 : W / 2 - L.pier;
          const z0 = sz < 0 ? -D / 2 : D / 2 - L.pier;
          body.push(...boxTris(x0, x0 + L.pier, 0, H, z0, z0 + L.pier, con, conS));
          body.push(...boxTris(x0 - 0.005, x0 + L.pier + 0.005, 0, 0.9, z0 - 0.005, z0 + L.pier + 0.005, grime, grime));
        }
      // the floor bands, and a parapet round the roof
      for (let fl = 0; fl <= floors; fl++) {
        const y = Math.min(H - L.band, fl * TOWER_FLOOR);
        body.push(...boxTris(-W / 2 - L.bandOut, W / 2 + L.bandOut, y, y + L.band, -D / 2 - L.bandOut, D / 2 + L.bandOut, con, conS, conS));
      }
      // (the Glass Tower's roof is walked on: its parapet sits outside the roof's squares, low)
      const lip = def.roof ? 0.12 : 0.34;
      const o = def.roof ? 0.1 : 0;
      body.push(...boxTris(-W / 2 - o - 0.08, -W / 2 - o + 0.06, H, H + lip, -D / 2 - o - 0.08, D / 2 + o + 0.08, con, conS));
      body.push(...boxTris(W / 2 + o - 0.06, W / 2 + o + 0.08, H, H + lip, -D / 2 - o - 0.08, D / 2 + o + 0.08, con, conS));
      body.push(...boxTris(-W / 2 - o - 0.08, W / 2 + o + 0.08, H, H + lip, D / 2 + o - 0.06, D / 2 + o + 0.08, con, conS));
      body.push(...boxTris(-W / 2 - o - 0.08, W / 2 + o + 0.08, H, H + lip, -D / 2 - o - 0.08, -D / 2 + o + 0.06, con, conS));
      // the lift shaft up the face: four steel posts and a cross-tie at every floor, a machine room on the roof's edge
      const sw = L.shaft;
      const so = L.shaftOut;
      const zf = D / 2;
      for (const sx of [-1, 1])
        for (const sz of [0, 1]) {
          const x = (sx * sw) / 2;
          const z = zf + sz * so;
          body.push(...boxTris(x - 0.035, x + 0.035, 0, H + 0.7, z - 0.035, z + 0.035, steel, steel));
        }
      for (let fl = 1; fl <= floors; fl++) {
        const y = Math.min(H, fl * TOWER_FLOOR) - 0.04;
        body.push(...boxTris(-sw / 2, sw / 2, y, y + 0.04, zf + so - 0.02, zf + so + 0.02, steel, steel));
      }
      body.push(...boxTris(-sw / 2 - 0.06, sw / 2 + 0.06, H, H + 0.85, zf - 0.1, zf + so + 0.06, con, conS));
      // the shaft's door at the bottom (the ground floor's band under it), brass-trimmed
      const brass = lin(P.brass);
      body.push(...boxTris(-sw / 2 + 0.05, sw / 2 - 0.05, 0, 0.05, zf, zf + so, brass, brass));
      // the balconies: a slab, three rails and a planter each; bare and planted versions of the planter's contents
      const terra = lin(P.planter);
      const terraS = lin(P.planterShade);
      for (const [i, bal] of balconies(def).entries()) {
        const x0 = bal.x - L.balconyWide / 2;
        const x1 = bal.x + L.balconyWide / 2;
        const z1 = zf + L.balconyOut;
        body.push(...boxTris(x0, x1, bal.y, bal.y + 0.08, zf, z1, con, conS, conS));
        for (const rx of [x0 + 0.03, x1 - 0.03]) body.push(...boxTris(rx - 0.02, rx + 0.02, bal.y + 0.08, bal.y + L.rail + 0.08, zf, z1, steel, steel));
        body.push(...boxTris(x0, x1, bal.y + L.rail + 0.06, bal.y + L.rail + 0.1, z1 - 0.04, z1, steel, steel));
        body.push(...boxTris(x0, x1, bal.y + 0.2, bal.y + 0.23, z1 - 0.03, z1, steel, steel));
        // the planter along the rail
        const px0 = x0 + 0.12;
        const px1 = x1 - 0.12;
        const pz0 = z1 - 0.3;
        const pz1 = z1 - 0.06;
        const py = bal.y + 0.08;
        body.push(...boxTris(px0, px1, py, py + 0.2, pz0, pz1, terraS, terra, terraS));
        // in world space for the shared bare / planted meshes: the planter's earth, its stalks, its leaves and flowers
        const toWorld = (x: number, y: number, z: number): V3 => {
          const v = new pc.Vec3();
          root.getWorldTransform().transformPoint(new pc.Vec3(x, y, z), v);
          return [v.x, v.y, v.z];
        };
        const earth = lin(P.earth);
        const quad = (corners: V3[], c: V3): Tri[] => [
          [{ p: corners[0], c }, { p: corners[1], c }, { p: corners[2], c }],
          [{ p: corners[0], c }, { p: corners[2], c }, { p: corners[3], c }],
        ];
        const soil = quad([toWorld(px0 + 0.03, py + 0.17, pz0 + 0.03), toWorld(px1 - 0.03, py + 0.17, pz0 + 0.03), toWorld(px1 - 0.03, py + 0.17, pz1 - 0.03), toWorld(px0 + 0.03, py + 0.17, pz1 - 0.03)], earth);
        bareTris.push(...soil);
        plantTris.push(...soil);
        const stalk = lin(P.stalk);
        const n = 5;
        for (let k = 0; k < n; k++) {
          const sx = px0 + 0.08 + ((px1 - px0 - 0.16) * k) / (n - 1);
          const sz = (pz0 + pz1) / 2 + (hash(i, k, 7) - 0.5) * 0.1;
          const lean = (hash(i, k, 8) - 0.5) * 0.12;
          const tall = 0.16 + hash(i, k, 9) * 0.12;
          // a dead stalk, bent over
          bareTris.push([
            { p: toWorld(sx - 0.012, py + 0.17, sz), c: stalk },
            { p: toWorld(sx + 0.012, py + 0.17, sz), c: stalk },
            { p: toWorld(sx + lean, py + 0.17 + tall, sz + 0.03), c: stalk },
          ]);
          // a leafy clump with a flower on top
          const leaf = lin(hash(i, k, 10) < 0.5 ? P.leaf : P.leafDark);
          const h = 0.14 + hash(i, k, 11) * 0.1;
          for (let a = 0; a < 3; a++) {
            const ang = (a / 3) * Math.PI * 2 + hash(i, k, a) * 0.6;
            const lx = Math.cos(ang) * 0.07;
            const lz = Math.sin(ang) * 0.07;
            plantTris.push([
              { p: toWorld(sx - 0.03, py + 0.17, sz), c: leaf },
              { p: toWorld(sx + 0.03, py + 0.17, sz), c: leaf },
              { p: toWorld(sx + lx, py + 0.17 + h, sz + lz), c: leaf },
            ]);
          }
          const bloom = lin(P.bloom[Math.floor(hash(i, k, 12) * P.bloom.length)]);
          const fy = py + 0.17 + h;
          const r = 0.045;
          for (let a = 0; a < 5; a++) {
            const a0 = (a / 5) * Math.PI * 2;
            const a1 = ((a + 1) / 5) * Math.PI * 2;
            plantTris.push([
              { p: toWorld(sx, fy + 0.01, sz), c: bloom },
              { p: toWorld(sx + Math.cos(a0) * r, fy, sz + Math.sin(a0) * r), c: bloom },
              { p: toWorld(sx + Math.cos(a1) * r, fy, sz + Math.sin(a1) * r), c: bloom },
            ]);
          }
        }
      }
      draw('body', body, root);
      draw('glass', glass, root, glassy);
      // the lift car: cream panels, a brass trim, a lamp on its roof (lit once the lifts run)
      const car = new pc.Entity('lift-car');
      const [cw, ch, cd] = L.car;
      const cz = zf + so / 2;
      car.setLocalPosition(0, 0.06, cz);
      root.addChild(car);
      draw('car-box', [
        ...boxTris(-cw / 2, cw / 2, 0, ch, -cd / 2, cd / 2, lin(P.carShade), lin(P.car), lin(P.carShade)),
        ...boxTris(-cw / 2 - 0.02, cw / 2 + 0.02, ch - 0.06, ch, -cd / 2 - 0.02, cd / 2 + 0.02, brass, brass),
        ...boxTris(-cw / 2 + 0.08, cw / 2 - 0.08, 0.12, ch - 0.12, cd / 2, cd / 2 + 0.01, lin(P.glassDark), lin(P.glassDark)),
      ], car);
      const lamp = draw('car-lamp', boxTris(-0.07, 0.07, ch, ch + 0.09, -0.07, 0.07, lin(P.lamp), lin(P.lamp)), car, lampMat, false);
      lamp.enabled = false;
      // its swallows: a dark back, swept wings, a forked tail, a pale belly
      const swallows: TowerView['swallows'] = [];
      for (let s = 0; s < L.swallows; s++) {
        const e = new pc.Entity('swallow');
        const back = lin(P.swallow);
        const belly = lin(P.swallowBelly);
        const throat = lin(P.swallowThroat);
        const bird: Tri[] = [
          // the body along +z (its head forward), a slim diamond
          [{ p: [0, 0.02, 0.09], c: back }, { p: [-0.025, 0, 0], c: back }, { p: [0.025, 0, 0], c: back }],
          [{ p: [0, -0.015, 0.09], c: throat }, { p: [0.025, 0, 0], c: belly }, { p: [-0.025, 0, 0], c: belly }],
          [{ p: [-0.025, 0, 0], c: back }, { p: [0, 0.015, -0.07], c: back }, { p: [0.025, 0, 0], c: back }],
          [{ p: [0.025, 0, 0], c: belly }, { p: [0, -0.01, -0.07], c: belly }, { p: [-0.025, 0, 0], c: belly }],
          // the forked tail
          [{ p: [-0.012, 0, -0.06], c: back }, { p: [-0.05, 0, -0.16], c: back }, { p: [0, 0, -0.08], c: back }],
          [{ p: [0.012, 0, -0.06], c: back }, { p: [0.05, 0, -0.16], c: back }, { p: [0, 0, -0.08], c: back }],
        ];
        draw('swallow-body', bird, e, solid, false);
        const wings: pc.Entity[] = [];
        for (const sd of [-1, 1]) {
          const w = new pc.Entity('wing');
          w.setLocalPosition(sd * 0.02, 0.005, 0.02);
          draw('wing-mesh', [[{ p: [0, 0, 0.03], c: back }, { p: [sd * 0.17, 0, -0.06], c: back }, { p: [0, 0, -0.03], c: back }]], w, solid, false);
          e.addChild(w);
          wings.push(w);
        }
        e.setLocalScale(L.swallowSize, L.swallowSize, L.swallowSize);
        root.addChild(e);
        e.enabled = false;
        swallows.push({ e, wings, r: L.swallowRadius + hash(s, 21) * 0.9, y: H - 1.2 + hash(s, 22) * 1.8, a: hash(s, 23) * Math.PI * 2, speed: L.swallowSpeed * (0.8 + hash(s, 24) * 0.5) * (hash(s, 25) < 0.5 ? -1 : 1), flap: hash(s, 26) * 10, low: L.swoop.low + (L.swoop.high - L.swoop.low) * (s / Math.max(1, L.swallows - 1)) });
      }
      const top = (floors - 1) * TOWER_FLOOR;
      this.views.push({ def, root, car, lamp, top, phase: hash(SPIRE_TOWERS.indexOf(def), 31) * 9, swallows, front: D / 2, swoopFor: 0, dip: 0 });
    }
    draw('bare', bareTris, this.bare, solid, false);
    draw('planted', plantTris, this.planted, solid, false);
    this.root.addChild(this.bare);
    this.root.addChild(this.planted);
    this.applyPlant();
  }

  /** whether a tower is drawn (it stands in this save) */
  has(id: string): boolean {
    return this.views.some((v) => v.def.id === id);
  }

  /** the planters' growth now (0 bare .. 1 in flower) */
  get planting(): number {
    return this.plant;
  }

  /** The planters planted (Atlas has the Clay) or bare; `grow`: they grow in now, else they are so at once. */
  setPlanted(on: boolean, grow = false) {
    this.plantTo = on ? 1 : 0;
    if (!grow || !on || this.reducedMotion) this.plant = this.plantTo;
    this.applyPlant();
  }

  /** The lifts running (the Spire awake) or still; `arrive`: the swallows fly in from far out now. */
  setRunning(on: boolean, arrive = false) {
    if (on && !this.running) this.runFor = 0;
    this.running = on;
    this.arrive = on && arrive && !this.reducedMotion ? 0 : 1;
    for (const v of this.views) {
      v.lamp.enabled = on;
      for (const s of v.swallows) s.e.enabled = on;
      if (!on) v.car.setLocalPosition(0, 0.06, v.car.getLocalPosition().z);
    }
  }

  get liftsRunning(): boolean {
    return this.running;
  }

  /** each car's height up its shaft now (for tests) */
  carHeights(): Record<string, number> {
    return Object.fromEntries(this.views.map((v) => [v.def.id, v.car.getLocalPosition().y - 0.06]));
  }

  /**
   * #981: a tower's swallows come down from its top floors and wheel in front of its lift for `seconds`, then climb back
   * up ("Ride one up if you like. The swallows have the top floors now": they're in the shot of the lift as it's said).
   */
  swoop(id: string, seconds: number = TOWERS_LOOK.swoop.seconds) {
    const v = this.views.find((q) => q.def.id === id);
    if (!v) return;
    v.swoopFor = seconds;
    if (this.reducedMotion) v.dip = 1;
  }

  /** how far down a tower's swallows are (0 up top .. 1 down in front of its lift), for tests */
  dipOf(id: string): number {
    return this.views.find((q) => q.def.id === id)?.dip ?? 0;
  }

  /** where the swallows are now, in world space (for tests) */
  swallowsAt(): pc.Vec3[] {
    return this.views.flatMap((v) => v.swallows.filter((s) => s.e.enabled).map((s) => s.e.getPosition().clone()));
  }

  /** a tower's top middle (world), for the camera */
  topOf(id: string): pc.Vec3 | undefined {
    const v = this.views.find((q) => q.def.id === id);
    if (!v) return undefined;
    const p = v.root.getPosition();
    return new pc.Vec3(p.x, p.y + v.def.height, p.z);
  }

  private applyPlant() {
    const k = this.plant;
    this.bare.enabled = k < 1;
    this.planted.enabled = k > 0;
    // the green comes up out of the earth (rising from inside the planters, the bare stalks there till it's up)
    const e = 1 - Math.pow(1 - k, 3);
    this.planted.setLocalPosition(0, -TOWERS_LOOK.plantSink * (1 - e), 0);
    this.plantShow = e;
  }

  /** how far the planting shows (0..1), for tests */
  plantShow = 0;

  update(dt: number) {
    if (this.plant !== this.plantTo) {
      const d = dt / TOWERS_LOOK.plantSeconds;
      this.plant = this.plantTo > this.plant ? Math.min(this.plantTo, this.plant + d) : Math.max(this.plantTo, this.plant - d);
      this.applyPlant();
    }
    if (!this.running) return;
    this.runFor += dt;
    this.arrive = Math.min(1, this.arrive + dt / TOWERS_LOOK.swallowIn);
    for (const v of this.views) {
      const y = this.reducedMotion ? v.top : carHeight(v.top, this.runFor + v.phase);
      const p = v.car.getLocalPosition();
      v.car.setLocalPosition(0, 0.06 + y, p.z);
      // in from far out, then round and round the top floors; or for a while, down in front of its lift (`swoop`)
      const ease = 1 - Math.pow(1 - this.arrive, 2);
      const W = TOWERS_LOOK.swoop;
      v.swoopFor = Math.max(0, v.swoopFor - dt);
      const goal = v.swoopFor > 0 ? 1 : 0;
      if (this.reducedMotion) v.dip = goal;
      else v.dip = goal > v.dip ? Math.min(goal, v.dip + dt / W.ease) : Math.max(goal, v.dip - dt / W.ease);
      const k = v.dip * v.dip * (3 - 2 * v.dip);
      for (const s of v.swallows) {
        if (!this.reducedMotion) {
          s.a += s.speed * dt;
          s.flap += dt * 14;
        }
        const r = s.r * (1 + (1 - ease) * 6);
        const y = s.y + (1 - ease) * 3 + Math.sin(s.a * 2) * 0.25;
        const lr = W.radius * (0.75 + 0.25 * Math.cos(s.a * 0.5));
        const ly = s.low + Math.sin(s.a * 2) * 0.2;
        s.e.setLocalPosition(
          Math.cos(s.a) * (r * (1 - k) + lr * W.across * k),
          y * (1 - k) + ly * k,
          Math.sin(s.a) * (r * (1 - k) + lr * W.deep * k) + (v.front + W.out) * k,
        );
        // facing along its way round (a tangent), banked into the turn: a little up top; steeply down in front of the
        // lift, in a tight turn, its wings and forked tail turned to the street (seen from the side they'd be a dash)
        const dir = Math.sign(s.speed);
        // (the roll about its own forward axis, after it turns: an Euler roll would spin it about the tower's axis instead)
        // (its way round: the circle up top, squashed in front of the lift into a long oval across the face)
        const tx = -Math.sin(s.a) * (r * (1 - k) + lr * W.across * k);
        const tz = Math.cos(s.a) * (r * (1 - k) + lr * W.deep * k);
        YAW.setFromEulerAngles(0, (Math.atan2(tx * dir, tz * dir) * 180) / Math.PI, 0);
        ROLL.setFromEulerAngles(0, 0, (18 + (W.bank - 18) * k) * dir);
        s.e.setLocalRotation(YAW.mul(ROLL));
        const beat = this.reducedMotion ? 0 : Math.sin(s.flap) * 35;
        s.wings[0].setLocalEulerAngles(0, 0, beat);
        s.wings[1].setLocalEulerAngles(0, 0, -beat);
      }
    }
  }
}
