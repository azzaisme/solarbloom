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

export interface IntroWorldHost {
  sim: Sim;
  parent: pc.Entity;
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
  /** the hull's floor against the waterline, where Bloombot sits (metres), and how far astern of the middle */
  deck: -0.04,
  astern: 0.3,
  /** the lantern hanging at the bow: forward of the middle, up from the keel and to the side (metres) */
  lantern: { ahead: 0.56, up: 0.82, side: 0.1 },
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
/** Bloombot's step from the boat to the jetty: seconds, and how high the hop goes (metres). */
export const INTRO_HOP = { seconds: 1, up: 0.62, after: 0.5 };

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) * (1 - t));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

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

export class IntroWorld {
  private boat?: pc.Entity;
  private glow?: pc.Entity;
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
  private flickered = false;

  constructor(private host: IntroWorldHost) {
    host.parent.addChild(this.birdRoot);
    this.birdRoot.enabled = false;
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
    // the lantern's flame: a small warm bulb and the light it throws on the deck and the water
    const glow = new pc.Entity('intro-lantern-glow');
    const m = new pc.StandardMaterial();
    m.diffuse = new pc.Color(0, 0, 0);
    m.emissive = new pc.Color(1, 0.74, 0.36);
    m.emissiveIntensity = 1.6;
    m.useLighting = false;
    // a soft warm halo round the lantern's glass, added over what is behind it
    m.blendType = pc.BLEND_ADDITIVE;
    m.opacity = 0.55;
    m.depthWrite = false;
    m.update();
    glow.addComponent('render', { type: 'sphere', material: m, castShadows: false, receiveShadows: false });
    // (the model's bow is its −x)
    glow.setLocalPosition(-INTRO_BOAT.lantern.ahead, INTRO_BOAT.lantern.up, INTRO_BOAT.lantern.side);
    root.addChild(glow);
    const light = new pc.Entity('intro-lantern-light');
    light.addComponent('light', { type: 'omni', color: new pc.Color(1, 0.72, 0.38), intensity: 0, range: 5.5, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
    light.setLocalPosition(-INTRO_BOAT.lantern.ahead, INTRO_BOAT.lantern.up - 0.12, INTRO_BOAT.lantern.side);
    root.addChild(light);
    this.host.parent.addChild(root);
    this.boat = root;
    this.glow = glow;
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
    const p = this.at({ x: b.x - shove, z: b.z + shove * 0.5 }, this.sea() + bob);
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
    if (this.glow) {
      const s = 0.17 * lit;
      this.glow.enabled = lit > 0.02;
      this.glow.setLocalScale(s, s * 1.2, s);
    }
    if (this.light?.light) {
      this.light.enabled = lit > 0.02;
      const flick = this.host.reducedMotion() ? 1 : 0.92 + 0.08 * Math.sin(this.clock * 9.3) * Math.sin(this.clock * 4.1);
      this.light.light.intensity = 2.4 * lit * flick;
    }
    // Bloombot rides in it, a little astern of the middle, facing the way it goes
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
      const eye: Vec = { x: moor.x - 1.9 - back, y: sea + 0.72 + back * 0.35, z: moor.z - 1.3 - back * 0.4 };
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
    const len: Record<Shot, number> = { none: 1, sea: 1, park: INTRO_PARK_SECONDS, jetty: INTRO_BOAT.landSeconds + 2, close: 1, rise: 4, climb: INTRO_HOP.seconds + 0.6, page: 2.6 };
    if (this.host.reducedMotion()) return shot === 'park' ? 1 : shot === 'climb' ? 1 : 0;
    return Math.min(1, this.t / len[shot]);
  }

  private rail(shot: Shot, cut = false) {
    const f = this.frame(shot, this.moved(shot));
    if (!f) return;
    const cam = this.host.camera;
    if (cut && this.lent && !cam.onRail) this.lentCamera = true;
    cam.setRail(f.eye, f.look, f.fov);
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
    if (this.shot === 'climb' && this.hop >= 0 && b.seat === this.seat) {
      // one hop from the boat's floor up onto the planks
      this.hop += dt;
      const k = rm ? 1 : Math.min(1, Math.max(0, (this.hop - 0.25) / INTRO_HOP.seconds));
      const a = this.ashore();
      const to = this.at(a, this.groundY(a.x, a.z));
      const s = this.seat;
      const e = ease(k);
      s.x = mix(s.x, to.x, e);
      s.z = mix(s.z, to.z, e);
      s.y = mix(s.y, to.y, e) + Math.sin(k * Math.PI) * INTRO_HOP.up;
      s.facing = mix(s.facing, LANDING.facing, e);
      if (k >= 1) {
        this.stepOut();
        if (!rm) b.visuals.land(1);
      }
    }
    // the intro keeps the camera (a walk or a move would set it following again)
    if (this.has || this.host.camera.onRail) b.following = false;
    this.rail(this.shot);
  }
}

/** Where on the fountain the sparrow lands: how far out from its middle (cells, toward the steps) and how high its rim is (metres). */
export const INTRO_RIM = { out: 0.92, up: 0.5 };
