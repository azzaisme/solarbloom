/**
 * Story #980: the intro's shots in the real world (script part 2, shots A to E), and the boat they leave at the jetty.
 *
 * The boat is the world's own: Bloombot came in it, so it lies moored on the jetty's west side in every garden, its
 * lantern out. In the intro it sails in from the south-west with Bloombot asleep in it and the lantern lit. Each shot
 * is a cue from the scene (data/scenesIntro INTRO_CUES): the camera rides a rail for it (CameraController.setRail),
 * and the boat, the lantern, Bloombot and the sparrow do their part. However the scene ends (played out, skipped at
 * any point, cut off by a quit), `settle` leaves the world as it is after it: the boat moored and dark, Bloombot
 * standing on the jetty beside it, the camera behind it.
 *
 * A replay from the journal borrows Bloombot from wherever it stands and puts it back afterwards.
 *
 * Reduced motion: every shot is one still frame (a cut to it, no camera move). The boat still sails in, and Bloombot
 * steps across to the jetty in one cut.
 */
import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import { INTRO_CUES, INTRO_SPOTS } from '../data/scenesIntro';
import { LANDING } from '../data/oldcity';
import type { Sim } from '../gameplay/Sim';
import type { CameraController } from '../rendering/CameraController';
import { playClip, type Critter, type CritterModels } from '../rendering/CritterModels';
import type { BotController, Seat } from './BotController';
import { INTRO_LIFE, IntroLife } from './IntroLife';
import type { ChirpId } from '../data/storyGestures';
import { jettyDeck, jettyLandEnd } from '../rendering/Bridges';

export interface IntroWorldHost {
  sim: Sim;
  parent: pc.Entity;
  /** for the lantern glow's texture */
  device: pc.GraphicsDevice;
  bot: BotController;
  camera: CameraController;
  critters: CritterModels;
  /** a copy of a world model (the boat), once the models are in */
  model(name: string): pc.Entity | undefined;
  /** the sea's surface, world height (undefined until the sea is drawn) */
  seaY(): number | undefined;
  reducedMotion(): boolean;
  /** the boat touches the jetty: a soft knock */
  knock?(): void;
  /** Bloombot says something (its recorded voice), as it climbs out */
  chirp?(id: ChirpId): void;
}

type Vec = { x: number; y: number; z: number };
type Cell = { x: number; z: number };
type Shot = 'none' | 'sea' | 'park' | 'jetty' | 'close' | 'rise' | 'climb' | 'page';

/** The boat: half size (so it suits Bloombot, like the jetty), and where things are in it. */
export const INTRO_BOAT = {
  model: 'boat',
  scale: 0.5,
  /** moored: beside the jetty's west edge, bow to the beach (cells) */
  moored: { x: 6.12, z: 47.0 },
  /** the way in: from out in the bay, round the sandbar that lies due south of the jetty (cells; a smooth curve) */
  path: [
    { x: 0.6, z: 66 },
    { x: 3.4, z: 55.5 },
    { x: 6.12, z: 47.0 },
  ],
  /** how far along the way in it is when each shot starts */
  at: { sea: 0, park: 0.5, jetty: 0.74 },
  /** shot A: seconds it takes to sail its share (it keeps going, slower, if the shot runs on) */
  seaSeconds: 7,
  /** shot C: seconds to come alongside */
  landSeconds: 3.2,
  /** how deep the hull sits in the water (the model's keel is at its origin), metres */
  sink: 0.16,
  /**
   * where Bloombot's feet ride against the waterline (metres), and how far astern of the middle they are: seated, its
   * body sits back about 0.4 m behind its feet, so its feet go a little forward of the middle (the body then rides
   * between the canopy's posts, well inside the stern; at +0.3 its back hung out over the water). It rides high, as
   * if on a bench: the rim (`rim`, above the keel) must cross it at the hips, never at the neck. Bloombot's neck is
   * 0.41 m above its feet; at the old -0.04 the rim met it there and its head looked set on the boat's edge, cut off.
   */
  deck: 0.1,
  /** the top of the hull's sides above the keel (metres: boat.glb's wall top, 1.1, at the 0.5 scale) */
  rim: 0.55,
  astern: -0.22,
  /**
   * the lantern hanging from the canopy's bow post: the middle of its glass in the model's own metres (bow at −x),
   * measured from boat.glb's vertices (its cage runs y 1.45–2.0 round x −0.82, z −0.47), and the glass's half-width
   */
  lantern: { x: -0.815, y: 1.57, z: -0.465, glass: 0.11 },
  /** its bulb inside the glass and the soft glow round it: radii as shares of the glass, and the glow's flicker */
  bulb: { r: 0.6, halo: 5, toward: 1.1 },
  /** how it rides the swell: metres up and down, degrees of roll */
  bob: 0.035,
  roll: 1.6,
};

/** The sparrow at the dry fountain (shot B): when it lands and leaves, seconds into the shot. */
export const INTRO_SPARROW = { arrive: 1.6, land: 3.4, leave: 5.6, gone: 7.4, size: 0.3 };
/** Shot B's length (the rise over the beach and up the steps), seconds. */
export const INTRO_PARK_SECONDS = 7.2;
/** Shot D: how long after the cut Bloombot's eyes start to flicker, and the flicker (seconds shut, open, shut, open). */
export const INTRO_FLICKER = { after: 0.5, steps: [0.09, 0.12, 0.08, 0.2] };
/**
 * Bloombot climbing out of the boat onto the jetty, the hard way: the rim is at its hips. Seconds from the cue for each
 * beat (data/storyGestures 'clamber' keeps the same beats): it turns to the jetty side and reaches up onto the rim
 * (`reach`); heaves (`try1`), gets `first` metres up and slides back down (`slip`, the boat dips); shakes its head and
 * heaves again (`again`), up `top` metres, over the rim (`over`, a share `rim` of the way from its seat to the
 * planks); teeters there; tips over (`drop`) onto the edge of the planks (`land`, a share `landAt` of the way); stands
 * and turns to the camera, arms out (`stand`); walks along the planks to where it belongs (`walk`, start and end); turns
 * to look up the beach (`done`). While it climbs it faces the jetty turned `toCamera` of the way to the camera, so its
 * face stays in the shot. The
 * boat dips under each heave and rocks away as it leaves (`kick`: metres down, degrees of roll, seconds to settle).
 */
export const INTRO_CLIMB = {
  try1: 0.55,
  slip: 1.0,
  again: 1.45,
  over: 2.25,
  drop: 2.65,
  land: 3.0,
  stand: 3.6,
  walk: [3.7, 5.1] as const,
  done: 5.4,
  first: 0.14,
  top: 0.32,
  // the boat's side is 0.4 m from its seat and the planks begin about 0.7 m along, of the 2.4 m to its spot ashore
  rim: 0.17,
  landAt: 0.3,
  toCamera: 0.4,
  // it climbs out this far astern of its seat (metres), clear of the bow lantern, which hangs on the jetty side of
  // its post just ahead of the seat; it shuffles back as it first steps to the side, and the walk ashore takes it in
  aft: 0.22,
  kick: { down: 0.05, roll: 7, seconds: 1.6 },
};

/**
 * The eye for the close shots on Bloombot in the boat (world), `back` metres eased back. Off its port bow for the
 * close and the rise, so its face shows as it wakes; the climb cuts round to off the stern, over the open water it
 * sailed in on. The bow lantern hangs on the jetty side of its post, a little ahead of where Bloombot climbs out, so
 * from the bow side Bloombot climbed out right behind it (the dark lantern hung in front of its face); from the stern
 * the lantern is behind Bloombot.
 */
export function introCloseEye(moor: { x: number; z: number }, sea: number, back: number, climb: boolean): Vec {
  const side = climb ? 1 : -1;
  return { x: moor.x - 1.9 - back, y: sea + 0.72 + back * 0.35, z: moor.z + side * (1.3 + back * 0.4) };
}

/** Where the climb has got to `t` seconds in: `u` the share of the way from its seat to the planks, `h` metres up. */
/** How far astern of its seat the climb has taken it `t` seconds in (metres, see INTRO_CLIMB.aft). */
export function climbAft(t: number): number {
  const C = INTRO_CLIMB;
  const walked = Math.max(0, Math.min(1, (t - C.walk[0]) / (C.walk[1] - C.walk[0])));
  return C.aft * ease(Math.min(1, t / C.try1)) * (1 - ease(walked));
}

export function climbPath(t: number): { u: number; h: number } {
  const C = INTRO_CLIMB;
  const at = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  if (t < C.try1) return { u: 0.12 * ease(t / C.try1), h: 0 };
  if (t < C.slip) {
    const k = at(C.try1, C.slip);
    return { u: 0.12 + 0.06 * ease(k), h: C.first * easeOut(k) };
  }
  if (t < C.again) {
    // it slides back down the side (faster at first)
    const k = easeOut(at(C.slip, C.slip + 0.3));
    return { u: 0.18 - 0.06 * k, h: C.first * (1 - k) };
  }
  if (t < C.over) {
    // the second heave: slow, a struggle (it sticks twice on the way up)
    const k = at(C.again, C.over);
    const up = ease(k) - Math.sin(k * Math.PI * 4) * 0.04 * (1 - k);
    return { u: 0.12 + (C.rim - 0.12) * ease(k), h: C.top * Math.max(0, up) };
  }
  if (t < C.drop) {
    // on the rim, teetering
    const k = at(C.over, C.drop);
    return { u: C.rim + 0.05 * k, h: C.top + Math.sin(k * Math.PI * 3) * 0.02 };
  }
  if (t < C.land) {
    // tips over and drops onto the planks
    const k = at(C.drop, C.land);
    return { u: C.rim + 0.05 + (C.landAt - C.rim - 0.05) * ease(k), h: C.top * (1 - k * k) };
  }
  // stands up where it landed, then walks along the planks at an even pace
  const k = at(C.walk[0], C.walk[1]);
  return { u: C.landAt + (1 - C.landAt) * k, h: 0 };
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) * (1 - t));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** the shortest turn from one heading to another (radians) */
const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A point on the way in (0 out in the bay, 1 moored), and the way the boat heads there (a unit vector). */
export function boatPath(u: number): { x: number; z: number; hx: number; hz: number } {
  const [a, b, c] = INTRO_BOAT.path;
  const k = Math.max(0, Math.min(1, u));
  const x = (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * b.x + k * k * c.x;
  const z = (1 - k) * (1 - k) * a.z + 2 * (1 - k) * k * b.z + k * k * c.z;
  // (at the mooring it keeps the heading it came in on, turned to lie along the jetty: north)
  const tx = mix(2 * (1 - k) * (b.x - a.x) + 2 * k * (c.x - b.x), 0, ease((k - 0.8) / 0.2));
  const tz = 2 * (1 - k) * (b.z - a.z) + 2 * k * (c.z - b.z);
  const l = Math.hypot(tx, tz) || 1;
  return { x, z, hx: tx / l, hz: tz / l };
}

/**
 * A soft round falloff for the lantern's glow, made once: bright in the middle, easing to black (nothing, added) well
 * before the edge, so the card never shows its square and has no flat disc in it.
 */
let glowTex: pc.Texture | undefined;
function glowTexture(device: pc.GraphicsDevice): pc.Texture {
  if (glowTex) return glowTex;
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, v] of [[0, 1], [0.15, 0.7], [0.35, 0.3], [0.6, 0.08], [0.85, 0.01], [1, 0]]) r.addColorStop(at, `rgb(${Math.round(255 * v)},${Math.round(255 * v)},${Math.round(255 * v)})`);
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  glowTex = new pc.Texture(device, { width: n, height: n, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
  glowTex.setSource(c);
  return glowTex;
}

export class IntroWorld {
  private boat?: pc.Entity;
  /** the lantern's bulb, and its glow (a camera-facing card, in the world, not on the boat) */
  private bulb?: pc.Entity;
  private bulbMat?: pc.StandardMaterial;
  private glow?: pc.Entity;
  private glowMat?: pc.StandardMaterial;
  private light?: pc.Entity;
  private bird?: Critter;
  private birdRoot = new pc.Entity('intro-sparrow');
  private birdAsked = false;

  /** the shot on screen (none: the intro isn't playing in the world) */
  private shot: Shot = 'none';
  /** seconds into the shot */
  private t = 0;
  /** the intro has Bloombot (in the boat, or stepping out of it) */
  private has = false;
  /** a replay: where Bloombot stood, to put it back */
  private lent?: { roofId: string; x: number; z: number; facing: number };
  /** how far along the way in the boat is (1: moored) */
  private u = 1;
  /** the lantern: 1 lit, 0 out */
  private lit = 0;
  private litGoal = 0;
  private clock = 0;
  /** the knock against the jetty: seconds since (a small shove that dies away) */
  private knocked = Infinity;
  private seat: Seat = { x: 0, y: 0, z: 0, facing: 0 };
  /** how far through its step to the jetty Bloombot is, seconds (under 0: not stepping) */
  private hop = -1;
  /** where the climb started (the seat as it began) */
  private hopFrom?: { x: number; y: number; z: number; facing: number };
  /** the push on the boat as Bloombot heaves itself out: seconds since (the boat dips and rocks away) */
  private kicked = Infinity;
  private flickered = false;
  /** the gulls, fish, mist, leaves and the rest round the shots */
  private life: IntroLife;
  /** the camera's hand-held sway this frame */
  private sway = { eye: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };

  constructor(private host: IntroWorldHost) {
    host.parent.addChild(this.birdRoot);
    this.birdRoot.enabled = false;
    const o = () => this.off();
    this.life = new IntroLife(
      {
        parent: host.parent,
        critters: host.critters,
        reducedMotion: () => host.reducedMotion(),
        sea: () => this.sea(),
        groundAt: (x, z) => this.groundY(x - o().x, z - o().z),
        openWater: (x, z) => {
          const cx = x - o().x;
          const cz = z - o().z;
          const j = jettyDeck(true);
          const m = INTRO_LIFE.fish.clear;
          if (cx > j.x0 - m && cx < j.x1 + m && cz > j.z0 - m && cz < j.z1 + m) return false;
          // and seaward of the jetty's land end, clear of the beach (the ground here is one flat field: no height tells
          // the sea from the sand)
          const e = jettyLandEnd(true);
          return (cx - e.x0) * e.nx + (cz - e.z0) * e.nz < -m;
        },
        fountain: () => {
          const f = this.fountain();
          return this.at(f, this.groundY(f.x, f.z) + INTRO_RIM.up);
        },
        ashore: () => {
          const a = this.ashore();
          return this.at(a, this.groundY(a.x, a.z));
        },
        camera: () => host.camera.entity.getPosition(),
        cameraForward: () => host.camera.entity.forward,
      },
      host.device,
    );
  }

  /** how many things are moving round the shot now (tests and the review shots) */
  get lifeMoving(): number {
    return this.life.moving;
  }

  /** Is the intro using the world now (a shot is on, or it waits under the panels)? */
  get active(): boolean {
    return this.has || this.shot !== 'none';
  }
  /** the shot on screen, for tests and the review shots */
  get showing(): Shot {
    return this.shot;
  }
  /** the boat, for tests: how far in it is, whether its lantern is lit, and whether its model is in the world */
  get boatState(): { u: number; lit: boolean; drawn: boolean; x: number; z: number } {
    const p = boatPath(this.u);
    return { u: this.u, lit: this.litGoal > 0, drawn: !!this.boat, x: p.x, z: p.z };
  }

  /** where the boat is in the world (its knock is heard from there) */
  get boatWorld(): Vec {
    return this.boatAt().p;
  }

  // ───────── cells and world ─────────

  /** ground cells → world (the ground layer's own offset, read off a tile) */
  private off(): { x: number; z: number } {
    const g = this.host.sim.grid;
    const t = g.get(GROUND, LANDING.jetty.x, LANDING.jetty.z);
    if (!t) return { x: 0, z: 0 };
    const w = g.tileWorld(t);
    return { x: w[0] - (LANDING.jetty.x + 0.5), z: w[2] - (LANDING.jetty.z + 0.5) };
  }
  private sea(): number {
    return this.host.seaY() ?? -1.2;
  }
  /** the ground's top at a cell point (world height); the sea's where there is none */
  private groundY(x: number, z: number): number {
    return this.host.sim.grid.surfaceY(GROUND, x, z) ?? this.sea();
  }
  private at(c: Cell, y: number): Vec {
    const o = this.off();
    return { x: c.x + o.x, y, z: c.z + o.z };
  }
  /** where Bloombot stands once it is out of the boat (cells, the middle of its square) */
  private ashore(): Cell {
    return { x: INTRO_SPOTS.ashore.x + 0.5, z: INTRO_SPOTS.ashore.z + 0.5 };
  }

  // ───────── the boat ─────────

  private makeBoat() {
    if (this.boat) return;
    const e = this.host.model(INTRO_BOAT.model);
    if (!e) return;
    const root = new pc.Entity('intro-boat');
    e.setLocalScale(INTRO_BOAT.scale, INTRO_BOAT.scale, INTRO_BOAT.scale);
    root.addChild(e);
    const L = INTRO_BOAT.lantern;
    const sc = INTRO_BOAT.scale;
    const at = new pc.Vec3(L.x * sc, L.y * sc, L.z * sc);
    const glass = L.glass * sc;
    // the lantern's bulb: a small warm sphere in the middle of the glass, lit and shaded like the rest of the boat but
    // glowing from inside
    const bulb = new pc.Entity('intro-lantern-bulb');
    const bm = new pc.StandardMaterial();
    bm.diffuse = new pc.Color(1, 0.88, 0.66);
    bm.emissive = new pc.Color(1, 0.66, 0.3);
    bm.emissiveIntensity = 0;
    bm.update();
    bulb.addComponent('render', { type: 'sphere', material: bm, castShadows: false, receiveShadows: false });
    const d = 2 * glass * INTRO_BOAT.bulb.r;
    bulb.setLocalScale(d, d, d);
    bulb.setLocalPosition(at);
    root.addChild(bulb);
    // a soft glow round it: a small round light-falloff, always turned to the camera and added over what's behind,
    // drawn a little on the camera's side of the glass so the glass reads as lit from inside
    const halo = new pc.Entity('intro-lantern-glow');
    const hm = new pc.StandardMaterial();
    hm.diffuse = new pc.Color(0, 0, 0);
    hm.emissive = new pc.Color(1, 0.7, 0.36);
    hm.emissiveMap = glowTexture(this.host.device);
    hm.useLighting = false;
    // nothing but its own glow: no sky reflection or shine on the card (they would show its square)
    hm.useSkybox = false;
    hm.specular = new pc.Color(0, 0, 0);
    hm.blendType = pc.BLEND_ADDITIVE;
    hm.depthWrite = false;
    hm.cull = pc.CULLFACE_NONE;
    // fog would add its own colour over the whole card, black corners too, and show its square
    hm.useFog = false;
    hm.update();
    const face = new pc.Entity('face');
    // (a plane lies flat facing +y; stood up it faces +z, which lookAt turns from the camera: both sides draw)
    face.setLocalEulerAngles(90, 0, 0);
    face.addComponent('render', { type: 'plane', material: hm, castShadows: false, receiveShadows: false });
    halo.addChild(face);
    this.host.parent.addChild(halo);
    const light = new pc.Entity('intro-lantern-light');
    light.addComponent('light', { type: 'omni', color: new pc.Color(1, 0.72, 0.38), intensity: 0, range: 5.5, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
    light.setLocalPosition(at.x, at.y - glass, at.z);
    root.addChild(light);
    this.host.parent.addChild(root);
    this.boat = root;
    this.bulb = bulb;
    this.bulbMat = bm;
    this.glow = halo;
    this.glowMat = hm;
    this.light = light;
  }

  /** the boat's middle at the waterline (world), and its heading */
  private boatAt(): { p: Vec; hx: number; hz: number; bob: number; roll: number } {
    const b = boatPath(this.u);
    const rm = this.host.reducedMotion();
    const bob = rm ? 0 : Math.sin(this.clock * 1.7) * INTRO_BOAT.bob;
    let roll = rm ? 0 : Math.sin(this.clock * 1.15 + 0.6) * INTRO_BOAT.roll;
    // the knock: a shove back off the jetty and a rock, gone in a second
    let shove = 0;
    if (this.knocked < 1.2 && !rm) {
      const k = this.knocked / 1.2;
      shove = Math.sin(k * Math.PI * 3) * (1 - k) * 0.05;
      roll += Math.sin(k * Math.PI * 4) * (1 - k) * 4;
    }
    // the push as Bloombot heaves itself over the side: the boat dips and rocks away from the jetty, and settles
    let dip = 0;
    const K = INTRO_CLIMB.kick;
    if (this.kicked < K.seconds && !rm) {
      const k = this.kicked / K.seconds;
      const die = (1 - k) * (1 - k);
      dip = Math.max(0, Math.sin(k * Math.PI * 3)) * K.down * die;
      roll += Math.sin(k * Math.PI * 5) * K.roll * die;
      shove -= Math.sin(Math.min(1, k * 2) * Math.PI) * 0.06 * die;
    }
    const p = this.at({ x: b.x - shove, z: b.z + shove * 0.5 }, this.sea() + bob - dip);
    return { p, hx: b.hx, hz: b.hz, bob, roll };
  }

  private placeBoat() {
    this.makeBoat();
    const { p, hx, hz, roll } = this.boatAt();
    if (this.boat) {
      this.boat.setPosition(p.x, p.y - INTRO_BOAT.sink, p.z);
      // the bow (the model's −x) along the heading
      this.boat.setEulerAngles(roll, (Math.atan2(hz, -hx) * 180) / Math.PI, 0);
    }
    const lit = this.lit;
    const flick = this.host.reducedMotion() ? 1 : 0.92 + 0.08 * Math.sin(this.clock * 9.3) * Math.sin(this.clock * 4.1);
    if (this.bulbMat) {
      // out, the bulb is just dull glass-warm; lit, it glows
      this.bulbMat.emissiveIntensity = 3.2 * lit * flick;
      this.bulbMat.update();
    }
    if (this.glow && this.bulb) {
      const on = lit > 0.02 && !!this.boat?.enabled;
      this.glow.enabled = on;
      if (on) {
        const cam = this.host.camera.entity.getPosition();
        const b = this.bulb.getPosition();
        const tx = cam.x - b.x, ty = cam.y - b.y, tz = cam.z - b.z;
        const l = Math.hypot(tx, ty, tz) || 1;
        const g = INTRO_BOAT.lantern.glass * INTRO_BOAT.scale;
        const k = (g * INTRO_BOAT.bulb.toward) / l;
        this.glow.setPosition(b.x + tx * k, b.y + ty * k, b.z + tz * k);
        this.glow.lookAt(cam);
        const size = 2 * g * INTRO_BOAT.bulb.halo * (0.75 + 0.25 * lit) * flick;
        this.glow.setLocalScale(size, size, size);
        if (this.glowMat) {
          this.glowMat.emissiveIntensity = 2.4 * lit;
          this.glowMat.update();
        }
      }
    }
    if (this.light?.light) {
      this.light.enabled = lit > 0.02;
      this.light.light.intensity = 2.4 * lit * flick;
    }
    // Bloombot rides in it, under the canopy, facing the way it goes
    const s = this.seat;
    s.x = p.x - hx * INTRO_BOAT.astern;
    s.z = p.z - hz * INTRO_BOAT.astern;
    s.y = p.y + INTRO_BOAT.deck;
    s.facing = Math.atan2(hx, hz);
  }

  // ───────── Bloombot ─────────

  /** Bloombot into the boat, asleep. */
  private board(replay: boolean) {
    if (this.has) return;
    const b = this.host.bot;
    this.has = true;
    this.hop = -1;
    this.flickered = false;
    if (replay) this.lent = { roofId: b.pose.roofId, x: b.pose.x, z: b.pose.z, facing: b.pose.facing };
    else {
      // where it will stand once it is out: on the jetty beside the boat, looking up the beach
      const a = this.ashore();
      b.teleport(GROUND, a.x, a.z);
      b.turnTo(LANDING.facing);
    }
    b.cancelWalk();
    b.following = false;
    this.placeBoat();
    b.seat = this.seat;
    b.visuals.setPose('sit', 0);
    b.visuals.setFace('blink', 1e9);
  }

  /** Bloombot out of the boat for good, standing where it belongs. */
  private land() {
    if (!this.has) return;
    const b = this.host.bot;
    this.has = false;
    this.hop = -1;
    if (b.seat === this.seat) b.seat = undefined;
    b.visuals.setPose(undefined);
    b.visuals.clearFace();
    const l = this.lent;
    this.lent = undefined;
    if (l) {
      b.teleport(l.roofId, l.x, l.z);
      b.turnTo(l.facing);
    } else {
      const a = this.ashore();
      b.teleport(GROUND, a.x, a.z);
      b.turnTo(LANDING.facing);
    }
  }

  // ───────── the scene's cues ─────────

  /**
   * The intro is about to play from its start (the panels are up): the world waits behind them as shot A begins,
   * so nothing is still arriving when the last panel dissolves.
   */
  prepare() {
    this.u = INTRO_BOAT.at.sea;
    this.lit = this.litGoal = 1;
    this.knocked = Infinity;
    this.board(false);
    this.shot = 'none';
    this.t = 0;
    this.rail('sea', true);
  }

  cue(cue: string, replay: boolean) {
    const C = INTRO_CUES;
    if (cue === C.sea) {
      this.u = INTRO_BOAT.at.sea;
      this.lit = this.litGoal = 1;
      this.knocked = Infinity;
      this.board(replay);
      this.go('sea');
    } else if (cue === C.park) {
      this.u = Math.max(this.u, INTRO_BOAT.at.park);
      this.go('park');
    } else if (cue === C.jetty) {
      this.u = Math.max(this.u, INTRO_BOAT.at.jetty);
      this.hideBird();
      this.go('jetty');
    } else if (cue === C.bump) this.knock();
    else if (cue === C.close) {
      this.knock();
      this.go('close');
    } else if (cue === C.rise) {
      this.knock();
      this.wake();
      this.go('rise');
      // it gets to its feet in the boat (the act's own gestures look round from there)
      this.host.bot.visuals.setPose(undefined);
    } else if (cue === C.climb) {
      this.knock();
      this.wake();
      this.host.bot.visuals.setPose(undefined);
      this.go('climb');
      this.hop = 0;
      this.hopFrom = undefined;
    } else if (cue === C.page) {
      this.knock();
      this.stepOut();
      this.go('page');
    }
  }

  private go(shot: Shot) {
    this.shot = shot;
    this.t = 0;
    this.rail(shot, true);
  }

  /** The boat is against the jetty and its lantern goes out (once). */
  private knock() {
    if (this.u >= 1 && this.litGoal === 0) return;
    this.u = 1;
    this.litGoal = 0;
    if (this.host.reducedMotion()) this.lit = 0;
    this.knocked = 0;
    this.host.knock?.();
    this.life.knock(this.boatAt().p);
  }

  /** Bloombot's eyes are on (the flicker is over, or was passed by). */
  private wake() {
    if (this.flickered) return;
    this.flickered = true;
    this.host.bot.visuals.setFace('tired', 2.5);
  }

  /** Bloombot is on the jetty (the hop is over, or was passed by). */
  private stepOut() {
    const b = this.host.bot;
    this.wake();
    this.hop = -1;
    this.hopFrom = undefined;
    if (b.seat !== this.seat) return;
    b.seat = undefined;
    b.visuals.setPose(undefined);
    if (!this.lent) {
      const a = this.ashore();
      b.teleport(GROUND, a.x, a.z);
      b.turnTo(LANDING.facing);
    }
  }

  /** The scene is over, however it ended: the world as it is after the intro. */
  settle() {
    const was = this.active;
    this.u = 1;
    this.lit = this.litGoal = 0;
    this.knocked = Infinity;
    this.shot = 'none';
    this.hideBird();
    this.life.clear();
    this.kicked = Infinity;
    this.hopFrom = undefined;
    this.land();
    this.placeBoat();
    if (!was) return;
    // the camera back behind Bloombot, as a garden opens
    const cam = this.host.camera;
    const b = this.host.bot;
    cam.setRail();
    const [x, y, z] = b.world();
    cam.target.set(x, y, z);
    cam.glide(x, y, z);
    if (!this.lentCamera) cam.turnTo(LANDING.cameraYaw, true);
    this.lentCamera = false;
    b.following = true;
  }
  private lentCamera = false;

  // ───────── the camera ─────────

  /** A shot's camera now: where it stands, what it looks at, its lens (degrees). `k`: how far through its move. */
  private frame(shot: Shot, k: number): { eye: Vec; look: Vec; fov: number } | undefined {
    const sea = this.sea();
    const { p, hx, hz } = this.boatAt();
    const o = this.off();
    if (shot === 'sea') {
      // low over the water behind the boat, a little to starboard, the island ahead over its lantern
      const rx = -hz;
      const rz = hx;
      const back = 4.6;
      return {
        eye: { x: p.x - hx * back + rx * 1.1, y: sea + 1.25, z: p.z - hz * back + rz * 1.1 },
        look: { x: p.x + hx * 12, y: sea + 1.5, z: p.z + hz * 12 },
        fov: 46,
      };
    }
    if (shot === 'park') {
      // inside the park, looking down the whole way: from over the top of the stone steps, across the bare red earth
      // and the worn paving, down to the dry fountain. (Looking down keeps the sea, the sky and the hedge's living
      // side out of the picture: what he says here is "dry and dead", and this is the part that is.)
      const f = this.fountain();
      const top = this.groundY(f.x, f.z);
      const c = this.at(f, top);
      const e = ease(k);
      return {
        eye: { x: c.x + mix(0.7, 0.9, e), y: c.y + mix(3.0, 3.3, e), z: c.z + mix(8.2, 3.6, e) },
        look: { x: c.x + mix(0.2, 0, e), y: c.y + mix(0, 0.35, e), z: c.z + mix(3.8, 0, e) },
        fov: 44,
      };
    }
    const m = boatPath(1);
    const moor: Vec = { x: m.x + o.x, y: sea, z: m.z + o.z };
    if (shot === 'jetty') {
      // from the beach, looking back down at the jetty as the boat comes alongside; a slow push in
      const e = ease(k);
      const eye = this.at({ x: 11.6 - e * 0.5, z: 43.4 + e * 0.25 }, this.groundY(11.6, 43.4) + 1.35);
      return { eye, look: { x: moor.x + 0.5, y: sea + 0.55, z: moor.z + 0.6 }, fov: 40 };
    }
    const s = this.seat;
    if (shot === 'close' || shot === 'rise' || shot === 'climb') {
      // close on Bloombot in the boat, from low over the water off its port bow (the jetty and the beach behind
      // it); it eases back a little as it gets up
      const back = shot === 'close' ? 0 : shot === 'rise' ? ease(k) * 0.5 : 0.5 + ease(k) * 0.35;
      const a = this.ashore();
      const eye = introCloseEye(moor, sea, back, shot === 'climb');
      const follow = shot === 'climb' ? ease(k) : 0;
      const lx = mix(s.x, mix(moor.x, a.x + o.x, 0.6), follow * 0.6);
      return { eye, look: { x: lx, y: sea + INTRO_BOAT.deck + 0.5 + follow * 0.25, z: mix(s.z, moor.z - 0.3, follow) }, fov: shot === 'close' ? 30 : 34 };
    }
    if (shot === 'page') {
      // over Bloombot's right shoulder, the beach and the steps beyond it (it stands in the jetty's middle, between the
      // two rope rails, and the camera stays between them too)
      const [bx, by, bz] = this.host.bot.world();
      const e = ease(k);
      return {
        eye: { x: bx + 0.5 - e * 0.06, y: by + 1.5, z: bz + 1.8 - e * 0.2 },
        look: { x: bx + 0.12, y: by + 0.65, z: bz - 2.2 },
        fov: 40,
      };
    }
    return undefined;
  }

  /** the middle of the dry fountain (cells) */
  private fountain(): Cell {
    return { x: INTRO_SPOTS.fountain.x + 1, z: INTRO_SPOTS.fountain.z + 1 };
  }

  /** how far through a shot's camera move it is (reduced motion: its last frame, still) */
  private moved(shot: Shot): number {
    const len: Record<Shot, number> = { none: 1, sea: 1, park: INTRO_PARK_SECONDS, jetty: INTRO_BOAT.landSeconds + 2, close: 1, rise: 4, climb: INTRO_CLIMB.done + 0.4, page: 2.6 };
    if (this.host.reducedMotion()) return shot === 'park' ? 1 : shot === 'climb' ? 1 : 0;
    return Math.min(1, this.t / len[shot]);
  }

  private rail(shot: Shot, cut = false) {
    const f = this.frame(shot, this.moved(shot));
    if (!f) return;
    const cam = this.host.camera;
    if (cut && this.lent && !cam.onRail) this.lentCamera = true;
    // held by hand: it breathes a little (nothing with reduced motion: IntroLife gives no sway then)
    const w = this.sway;
    cam.setRail({ x: f.eye.x + w.eye.x, y: f.eye.y + w.eye.y, z: f.eye.z + w.eye.z }, { x: f.look.x + w.look.x, y: f.look.y + w.look.y, z: f.look.z + w.look.z }, f.fov);
  }

  // ───────── the sparrow ─────────

  private hideBird() {
    this.birdRoot.enabled = false;
  }

  private sparrow() {
    if (!this.birdAsked) {
      this.birdAsked = true;
      void this.host.critters.make('songbird', { length: INTRO_SPARROW.size, start: 'move' }).then((c) => {
        if (!c) return;
        this.bird = c;
        this.birdRoot.addChild(c.holder);
      });
    }
    const S = INTRO_SPARROW;
    const t = this.t;
    if (this.host.reducedMotion()) {
      // one still frame: the sparrow on the rim
      if (!this.bird) return;
      const rim = this.rim();
      this.birdRoot.enabled = true;
      this.birdRoot.setPosition(rim.x, rim.y, rim.z);
      this.birdRoot.setEulerAngles(0, 200, 0);
      playClip(this.bird, 'idle', 0);
      return;
    }
    if (!this.bird || t < S.arrive || t > S.gone) return this.hideBird();
    const rim = this.rim();
    const from: Vec = { x: rim.x + 5.5, y: rim.y + 3.4, z: rim.z - 2.5 };
    const to: Vec = { x: rim.x - 6, y: rim.y + 4.2, z: rim.z - 4.5 };
    this.birdRoot.enabled = true;
    let p: Vec;
    let yaw: number;
    if (t < S.land) {
      const k = easeOut((t - S.arrive) / (S.land - S.arrive));
      p = { x: mix(from.x, rim.x, k), y: mix(from.y, rim.y, k) + Math.sin(k * Math.PI) * 0.5, z: mix(from.z, rim.z, k) };
      yaw = Math.atan2(rim.x - from.x, rim.z - from.z);
      playClip(this.bird, 'move');
    } else if (t < S.leave) {
      // on the rim: it looks down into the dry bowl, this way and that, and finds nothing
      p = rim;
      const look = Math.sin((t - S.land) * 3.1) * 0.5;
      yaw = Math.PI + 0.5 + look;
      playClip(this.bird, 'idle');
    } else {
      const q = (t - S.leave) / (S.gone - S.leave);
      const k = q * q;
      p = { x: mix(rim.x, to.x, k), y: mix(rim.y, to.y, Math.sqrt(q)), z: mix(rim.z, to.z, k) };
      yaw = Math.atan2(to.x - rim.x, to.z - rim.z);
      playClip(this.bird, 'move');
    }
    this.birdRoot.setPosition(p.x, p.y, p.z);
    this.birdRoot.setEulerAngles(0, (yaw * 180) / Math.PI, 0);
  }

  /** where the sparrow lands: the near edge of the fountain's rim (world) */
  private rim(): Vec {
    const f = this.fountain();
    return this.at({ x: f.x + 0.25, z: f.z + INTRO_RIM.out }, this.groundY(f.x, f.z) + INTRO_RIM.up);
  }

  /**
   * Shot D's end: Bloombot climbs out over the boat's side onto the jetty (INTRO_CLIMB, climbPath), two tries and a
   * tumble, saying so (its recorded effort, gasp and trill), and stands up on the planks facing the camera.
   */
  private climb(dt: number, rm: boolean) {
    const b = this.host.bot;
    const C = INTRO_CLIMB;
    const s = this.seat;
    if (rm) {
      this.stepOut();
      return;
    }
    const a = this.ashore();
    const to = this.at(a, this.groundY(a.x, a.z));
    if (!this.hopFrom) this.hopFrom = { x: s.x, y: s.y, z: s.z, facing: s.facing };
    const f = this.hopFrom;
    const was = this.hop;
    this.hop += dt;
    const t = this.hop;
    const crossed = (beat: number) => was < beat && t >= beat;
    if (was === 0) {
      b.visuals.gesture('clamber');
      b.visuals.setFace('content', C.slip);
    }
    if (crossed(C.try1)) {
      this.host.chirp?.('determined');
      this.kicked = 0.9; // a small dip under the first heave (the late, gentle part of the kick)
    }
    if (crossed(C.slip)) {
      this.host.chirp?.('gasp');
      b.visuals.setFace('surprised', 0.5);
    }
    if (crossed(C.again)) {
      this.host.chirp?.('determined');
      this.kicked = 0;
    }
    if (crossed(C.drop)) {
      this.host.chirp?.('puff');
      this.kicked = 0;
      this.life.splash(this.boatAt().p, 1.0, 0.8);
    }
    if (crossed(C.land + 0.35)) {
      this.host.chirp?.('trill');
      b.visuals.setFace('happy', 2.5);
    }
    // its path: from the seat over the rim to the planks, up and down as climbPath says
    const { u, h } = climbPath(t);
    const { hx, hz } = this.boatAt();
    const aft = climbAft(t);
    s.x = mix(f.x, to.x, u) - hx * aft;
    s.z = mix(f.z, to.z, u) - hz * aft;
    s.y = mix(f.y, to.y, u) + h;
    // facing: the jetty, turned toward the camera so its face is in the shot; once down, it turns to the camera itself
    const cam = this.host.camera.entity.getPosition();
    const toJetty = Math.atan2(to.x - f.x, to.z - f.z);
    const toCam = Math.atan2(cam.x - s.x, cam.z - s.z);
    const climbing = toJetty + angleTo(toJetty, toCam) * C.toCamera;
    const walking = t >= C.walk[0] && t < C.walk[1];
    let want = climbing;
    if (t >= C.land && t < C.walk[0]) want = climbing + angleTo(climbing, toCam) * ease((t - C.land) / (C.stand - C.land));
    else if (walking) want = toJetty;
    else if (t >= C.walk[1]) want = LANDING.facing;
    s.facing = s.facing + angleTo(s.facing, want) * Math.min(1, dt * 8);
    // its legs walk while the seat carries it along the planks
    s.pace = walking ? (Math.hypot(to.x - f.x, to.z - f.z) * (1 - C.landAt)) / (C.walk[1] - C.walk[0]) : 0;
    if (t >= C.done) {
      s.pace = 0;
      this.stepOut();
    }
  }

  // ───────── per frame ─────────

  update(dt: number) {
    this.clock += dt;
    this.t += dt;
    this.knocked += dt;
    const rm = this.host.reducedMotion();
    // the lantern goes out with a gutter, not a switch
    if (this.lit !== this.litGoal) this.lit = this.litGoal > this.lit ? this.litGoal : Math.max(this.litGoal, this.lit - dt / 0.45);
    // the boat on its way in
    const B = INTRO_BOAT;
    if (this.shot === 'sea') this.u = Math.min(B.at.park, this.u + (dt * (B.at.park - B.at.sea)) / B.seaSeconds);
    else if (this.shot === 'park') this.u = Math.min(B.at.jetty, this.u + (dt * (B.at.jetty - B.at.park)) / INTRO_PARK_SECONDS);
    else if (this.shot === 'jetty') {
      // it slows as it comes alongside
      const k = easeOut(this.t / B.landSeconds);
      this.u = Math.max(this.u, mix(B.at.jetty, 1, k));
      if (k >= 1) this.knock();
    }
    this.placeBoat();
    if (this.shot === 'none') return;
    const b = this.host.bot;
    if (this.shot === 'park') this.sparrow();
    if (this.shot === 'close' && !this.flickered) {
      // its eyes flicker on: shut, open, shut, open
      let at = this.t - INTRO_FLICKER.after;
      if (rm && at >= 0) this.wake();
      else if (at >= 0) {
        let open = false;
        for (const s of INTRO_FLICKER.steps) {
          if (at < s) break;
          at -= s;
          open = !open;
        }
        const done = this.t - INTRO_FLICKER.after >= INTRO_FLICKER.steps.reduce((a, s) => a + s, 0);
        if (done) this.wake();
        else if (open) b.visuals.setFace('tired', 1e9);
        else b.visuals.setFace('blink', 1e9);
      }
    }
    if (this.shot === 'climb' && this.hop >= 0 && b.seat === this.seat) this.climb(dt, rm);
    if (this.kicked < 10) this.kicked += dt;
    const bp = this.boatAt();
    this.sway = this.life.update(dt, this.shot, { ...bp.p, hx: bp.hx, hz: bp.hz });
    // the intro keeps the camera (a walk or a move would set it following again)
    if (this.has || this.host.camera.onRail) b.following = false;
    this.rail(this.shot);
  }
}

/** Where on the fountain the sparrow lands: how far out from its middle (cells, toward the steps) and how high its rim is (metres). */
export const INTRO_RIM = { out: 0.92, up: 0.5 };
