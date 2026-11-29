import * as pc from 'playcanvas';
import { BIRD_HEART } from '../data/birdHeart';
import { playClip, type Critter, type CritterModels } from './CritterModels';
import { HeartFlight, type HeartFrame, type V3 } from './HeartFlight';
import { PALETTE } from './Materials';
import { group } from './Shapes';

/** One bird: a root to place, and its two wings to flap (about its forward axis); its songbird model once loaded. */
export interface HeartBird {
  root: pc.Entity;
  wings: [pc.Entity, pc.Entity];
  model?: Critter;
}

/** sRGB hex as linear bytes (the vertex colours are linear, as the chunks' are). */
function linBytes(hex: string): [number, number, number] {
  const c = new pc.Color().fromString(hex);
  return [Math.round(Math.pow(c.r, 2.2) * 255), Math.round(Math.pow(c.g, 2.2) * 255), Math.round(Math.pow(c.b, 2.2) * 255)];
}

/** A flat-ish fan of triangles from (x, y, z) points with a colour each, as a mesh lit from above. */
function fanMesh(device: pc.GraphicsDevice, tris: { p: [number, number, number]; c: string }[][]): pc.Mesh {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  for (const t of tris)
    for (const v of t) {
      pos.push(...v.p);
      nrm.push(0, 1, 0);
      col.push(...linBytes(v.c), 255);
    }
  const m = new pc.Mesh(device);
  m.setPositions(pos);
  m.setNormals(nrm);
  m.setColors32(col);
  m.update();
  return m;
}

interface GullKit {
  body: pc.Mesh;
  wing: [pc.Mesh, pc.Mesh];
  mat: pc.StandardMaterial;
}
const KITS = new WeakMap<pc.GraphicsDevice, GullKit>();

/**
 * The stand-in gull, until the songbird model loads (or if it can't): a pale tapered body, and long swept wings, soft
 * grey inside and dark at the tips, with a slight bend so they read as a gull's M. One wingspan across (GULL_SPAN).
 * Lit, with a little glow of its own colour. Three meshes, all shared.
 */
function gullKit(device: pc.GraphicsDevice): GullKit {
  let k = KITS.get(device);
  if (k) return k;
  const G = PALETTE.fauna.heartGull;
  // body: an ellipse outline round a raised spine, nose at +z
  const rim: [number, number][] = [
    [0, 0.2],
    [0.05, 0.13],
    [0.07, 0.03],
    [0.055, -0.1],
    [0.03, -0.2],
    [0, -0.24],
    [-0.03, -0.2],
    [-0.055, -0.1],
    [-0.07, 0.03],
    [-0.05, 0.13],
  ];
  const body = fanMesh(
    device,
    rim.map((a, i) => {
      const b = rim[(i + 1) % rim.length];
      return [
        { p: [0, 0.04, 0], c: G.back },
        { p: [a[0], 0, a[1]], c: G.back },
        { p: [b[0], 0, b[1]], c: G.back },
      ];
    }),
  );
  // a wing from its root (x 0) out along +x: broad and swept back, bent up at the wrist, a dark tip
  const wingTris = (sd: number) => {
    const P = (x: number, y: number, z: number): [number, number, number] => [sd * x, y, z];
    const rootF = P(0, 0, 0.09);
    const rootB = P(0, 0, -0.08);
    const wristF = P(0.22, 0.045, 0.06);
    const wristB = P(0.24, 0.04, -0.07);
    const tip = P(0.47, -0.01, -0.12);
    return [
      [{ p: rootF, c: G.wing }, { p: wristF, c: G.wing }, { p: wristB, c: G.wing }],
      [{ p: rootF, c: G.wing }, { p: wristB, c: G.wing }, { p: rootB, c: G.wing }],
      [{ p: wristF, c: G.wing }, { p: tip, c: G.tip }, { p: wristB, c: G.tip }],
    ];
  };
  const mat = new pc.StandardMaterial();
  mat.diffuse = new pc.Color(1, 1, 1);
  mat.diffuseVertexColor = true;
  mat.emissive = new pc.Color(1, 1, 1);
  mat.emissiveVertexColor = true;
  mat.emissiveIntensity = BIRD_HEART.glow;
  mat.cull = pc.CULLFACE_NONE;
  mat.update();
  k = { body, wing: [fanMesh(device, wingTris(-1)), fanMesh(device, wingTris(1))], mat };
  KITS.set(device, k);
  return k;
}

function gull(parent: pc.Entity, device: pc.GraphicsDevice, models?: CritterModels): HeartBird {
  const kit = gullKit(device);
  const b = group(parent, 'heart-bird');
  b.addComponent('render', { meshInstances: [new pc.MeshInstance(kit.body, kit.mat)], castShadows: false, receiveShadows: false });
  const wings = [0, 1].map((i) => {
    const w = group(b, 'wing', [(i ? 1 : -1) * 0.05, 0.02, 0.01]);
    w.addComponent('render', { meshInstances: [new pc.MeshInstance(kit.wing[i], kit.mat)], castShadows: false, receiveShadows: false });
    return w;
  }) as [pc.Entity, pc.Entity];
  const bird: HeartBird = { root: b, wings };
  // the songbird, at the gull's wingspan: once it's in, the gull is hidden and the wings flap on its `fly` clip
  void models?.make('songbird', { length: GULL_SPAN * BIRD_HEART.length, shadows: false }).then((m) => {
    if (!m || !b.parent?.parent) return m?.holder.destroy(); // (the flight ended first)
    for (const c of b.children) (c as pc.Entity).enabled = false;
    b.addChild(m.holder);
    playClip(m, 'fly', 0);
    bird.model = m;
  });
  return bird;
}
/** The gull's wingspan at scale 1 (wing roots at ±0.05, each wing 0.47 long). */
const GULL_SPAN = 1.04;

/**
 * #689 (E27.5): the Great Bloom's heart of birds. `play` hangs the heart in the world (HeartFlight works out every
 * bird's flight there) and builds the flock; `update` places each songbird on its trail, facing the way it flies,
 * banked into its turns, flapping (slower as it glides in place), and drops a sparkle behind each one still flying.
 * They are birds in the world like any other: lit, behind what stands in front of them. When the flight ends every
 * bird is destroyed: nothing is left over between blooms. Playing again while it flies does nothing.
 */
export class BirdHeart {
  private root?: pc.Entity;
  private birds: HeartBird[] = [];
  private flight?: HeartFlight;
  private phase: number[] = [];
  private shed: number[] = [];
  private p = new pc.Vec3();
  private f = new pc.Vec3();
  private side = new pc.Vec3();
  private up = new pc.Vec3();
  private look = new pc.Vec3();
  private n = new pc.Vec3();

  private make: (parent: pc.Entity) => HeartBird;
  /** a sparkle left on the trail at a point (the game's particles) */
  onSparkle?: (at: pc.Vec3) => void;

  constructor(
    private parent: pc.Entity,
    device?: pc.GraphicsDevice,
    make?: (parent: pc.Entity) => HeartBird,
    models?: CritterModels,
  ) {
    this.make = make ?? ((p) => gull(p, device!, models));
  }

  get active(): boolean {
    return !!this.flight;
  }

  /** Starts the flight with the heart hung at `frame`. False if one is already flying. */
  play(frame: HeartFrame, calm: boolean): boolean {
    if (this.flight) return false;
    this.flight = new HeartFlight(frame, calm);
    this.root = group(this.parent, 'bird-heart');
    this.birds = this.flight.slots.map(() => this.make(this.root!));
    this.phase = this.birds.map((_, i) => i * 0.37);
    this.shed = this.birds.map((_, i) => (i % 5) * 0.013);
    for (const b of this.birds) b.root.enabled = false;
    return true;
  }

  update(dt: number) {
    const fl = this.flight;
    if (!fl) return;
    fl.step(dt);
    if (fl.done) return this.stop();
    const size = fl.span / GULL_SPAN;
    const v = (a: V3, out: pc.Vec3) => out.set(a[0], a[1], a[2]);
    const S = BIRD_HEART.sparkle;
    fl.poses.forEach((ps, i) => {
      const b = this.birds[i];
      b.root.enabled = ps.shown;
      if (!ps.shown) return;
      const P = v(ps.pos, this.p);
      v(ps.dir, this.f);
      // its back to the sky, rolled about its heading by the bank
      this.side.cross(this.f, pc.Vec3.UP).normalize();
      if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
      this.up.cross(this.side, this.f).normalize();
      const c = Math.cos(ps.bank);
      const s = Math.sin(ps.bank);
      this.n.copy(this.up).mulScalar(c).add(this.side.mulScalar(s));
      b.root.setPosition(P);
      // lookAt points −z at the target: aim it behind, so the bird's +z (its beak end) leads
      b.root.lookAt(this.look.copy(P).sub(this.f), this.n);
      b.root.setLocalScale(size * ps.scale, size * ps.scale, size * ps.scale);
      const flying = ps.flap > BIRD_HEART.flap.glide + 0.2;
      if (b.model?.entity.anim) b.model.entity.anim.speed = flying ? 1.1 : 0.45;
      else {
        this.phase[i] += dt * ps.flap * Math.PI * 2;
        const flap = Math.sin(this.phase[i]) * (flying ? 34 : 12);
        b.wings[0].setLocalEulerAngles(0, 0, -flap);
        b.wings[1].setLocalEulerAngles(0, 0, flap);
      }
      if (ps.moving && this.onSparkle && !fl.calm) {
        this.shed[i] -= dt;
        if (this.shed[i] <= 0) {
          this.shed[i] += S.every * (1 + (i % 3) * 0.5);
          this.onSparkle(P);
        }
      }
    });
  }

  /** Ends the flight now and removes every bird. */
  stop() {
    this.root?.destroy();
    this.root = undefined;
    this.birds = [];
    this.phase = [];
    this.shed = [];
    this.flight = undefined;
  }
}
