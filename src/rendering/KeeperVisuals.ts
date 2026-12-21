import { keeperMotion } from './KeeperMotion';
import { finishKeeper } from './KeeperFinish';
import * as pc from 'playcanvas';
import { benchClip, benchMode, benchOffset, SEAT_CLIPS } from './KeeperSeat';
import { foldLegs, hipsAbove, hipsAt, SEAT_HIPS } from './SeatPose';
import { GROUND } from '../core/GameState';
import { KEEPER_HELP } from '../data/keepers';
import { KEEPERS, MODEL_NAMES, type KeeperDef } from '../data/oldcity';
import type { Sim } from '../gameplay/Sim';
import { MODELS, oldCityModel } from './Models';
import { SLAB_TOP } from './SceneBuilder';
import { color } from './Materials';
import { applyActPose, boneOf, emptyPose } from './BotActs';
import { GesturePlayer, gestureActPose } from './Gestures';
import type { Hands } from './HeldItem';
import { bearingTo, KEEPER_TURN, lookAngles, type KeeperPoseId } from '../data/storyGestures';

/** The Keepers' own rigged models (assets/raw/models/final/keeper-<id>.glb: clips idle, wave, sleep, and B5's
 * sit-down, sit and stand-up). Fetched here only, when a Keeper is first shown (ModelLibrary leaves them out). */
const KEEPER_URLS = import.meta.glob('../../assets/raw/models/final/keeper-*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** STAND-IN until a Keeper's model lands: bloombot's rig, tinted, with the Keeper's prop. Not the finished art. */
const STAND_IN_URL = new URL('../../assets/raw/bloombot/bloombot.glb', import.meta.url).href;
const STAND_IN_SCALE = 0.95; // bloombot's own holder scale (its rig root carries a 0.01 centimetre scale)
/** The Keepers' own models share bloombot's rig layout (an Armature at 0.01) and stand 1.0 m (bloombot 0.85 m). */
const MODEL_SCALE = 0.95;
/**
 * #981: Keepers asleep with their prop across their shoulders (KeeperVisuals.propAcross): its model's length (its own
 * units, up its height), and how far behind the neck and above it it lies
 */
const PROP_ACROSS: Record<string, { length: number; back: number; up: number }> = { atlas: { length: 2.6, back: 0.07, up: -0.03 } };
/**
 * The sleep clip lowers into a seated doze with nothing underneath: a dozing Keeper sits on a stone block `height`
 * tall (the Keeper is lifted that much). `scale` is the block's width; its height is fitted to `height`.
 */
const SEAT = { model: 'stone-block', scale: 0.42, height: 0.32 };
const INV = new pc.Mat4();
/** #978: a Keeper's head height (world units above its feet), where it looks from in a scene */
const KEEPER_HEAD = 0.95;
/**
 * #981: how far a Keeper's head turns from its body in a scene (degrees). Its body faces Bloombot, so this keeps its
 * face on Bloombot (and the shot) within 45° even as it glances at its patch or landmark.
 */
export const KEEPER_SCENE_HEAD_YAW = 40;

/** #978: a Keeper in a story scene: where it faces and looks, the pose it is in, and whether it is going back. */
interface SceneHold {
  /** where it looks (world: x, y, z), normally Bloombot's head; its head turns to it */
  look: { x: number; y: number; z: number };
  /**
   * #981: where its body faces (world): Bloombot's head, all scene long. A Keeper talks to Bloombot, so a look or a
   * point somewhere else (its patch, its landmark) turns the head and the arm, never its back to Bloombot and the shot.
   */
  face: { x: number; y: number; z: number };
  /** where a pointing pose points (world), if not where it looks */
  pointAt?: { x: number; y: number; z: number };
  /** the angle it is drawn facing now (radians), turned toward `face` a little each frame */
  facing?: number;
  /** #981: the head's turn from the body as last drawn (radians, + toward its left: bearingTo's sign) */
  headTurn?: number;
  /** how far its head is turned to `look` (0..1, eased) */
  lookW: number;
  player?: GesturePlayer;
  /** left the scene: it turns back to the sim's facing, then the hold ends */
  leaving: boolean;
}
const HIP = new pc.Vec3();

interface KeeperView {
  def: KeeperDef;
  root: pc.Entity;
  body: pc.Entity;
  rig?: pc.Entity;
  standIn: boolean;
  /** the Keeper's prop (set down while it sits beside bloombot) */
  prop?: pc.Entity;
  /** where it is drawn: the sim's pose (KeeperSystem.pose) */
  x: number;
  z: number;
  facing: number;
  waveUntil: number;
  clip?: string;
  /** its model's clips and their lengths (seconds) */
  lens: Map<string, number>;
  /** dozing on its stone block: how far the body is lifted, and where the block stands (root-local), eased */
  doze?: { lift: number; x: number; z: number };
  /** on a bench beside bloombot (E23.2.3): where, since when, and when it began to get up */
  bench?: { x: number; y: number; z: number; facing: number; seat: number; since: number; upAt?: number };
}

/**
 * E21.8: the Keepers on screen. Each loads its own rigged model by name (`keeper-<id>`, clips idle, wave and
 * sleep, played through PlayCanvas' anim component as bloombot's are, G.10) and, until that file lands, a clearly
 * marked stand-in: bloombot's rig tinted in the Keeper's colour, holding its prop. A sleeping Keeper is slumped
 * with its visor dark; an awake one idles and waves when it speaks; a settled one wanders its region's restored
 * ground and dozes at night. A Keeper is only drawn once its region is open (never in fog).
 */
export class KeeperVisuals {
  private views = new Map<string, KeeperView>();
  private root: pc.Entity;
  private clock = 0;
  reducedMotion = false;
  /** #978: Keepers in a story scene (StoryActors) */
  private scene = new Map<string, SceneHold>();
  private scenePoseNow = emptyPose();

  /**
   * #978: a Keeper joins a story scene: it stops what it is doing (KeeperSystem.holdForScene), turns to face `look`
   * (Bloombot's head; keep it current with sceneLook) and looks at it until sceneLeave.
   */
  sceneJoin(id: string, look: { x: number; y: number; z: number }) {
    this.sim.keepers.holdForScene(id, true);
    const h = this.scene.get(id);
    if (h) {
      h.leaving = false;
      h.look = { ...look };
      h.face = { ...look };
    } else this.scene.set(id, { look: { ...look }, face: { ...look }, lookW: 0, leaving: false });
  }

  /**
   * #978: where a Keeper in a scene looks (world), where it points if pointing somewhere else, and (#981) where its
   * body faces: Bloombot's head (`face`; left out, where it looks).
   */
  sceneLook(id: string, look: { x: number; y: number; z: number }, pointAt?: { x: number; y: number; z: number }, face?: { x: number; y: number; z: number }) {
    const h = this.scene.get(id);
    if (!h || h.leaving) return;
    h.look = { ...look };
    h.face = { ...(face ?? look) };
    h.pointAt = pointAt ? { ...pointAt } : undefined;
  }

  /**
   * #978: a scene pose (storyGestures KEEPER_POSES): 'talk' loops while its line shows (until sceneQuiet), the
   * others play once (`hold` keeps them). Returns how long it runs (0 when the Keeper isn't in a scene).
   */
  scenePose(id: string, pose: KeeperPoseId, hold = false): number {
    const h = this.scene.get(id);
    if (!h || h.leaving) return 0;
    h.player = new GesturePlayer(pose, true, 1, hold, h.player?.pose);
    return h.player.length;
  }

  /** #978: ends a looping or held scene pose (it eases back to standing). */
  sceneQuiet(id: string) {
    this.scene.get(id)?.player?.release();
  }

  /** #978: the scene pose playing now (tests and review shots). */
  scenePoseOf(id: string): KeeperPoseId | undefined {
    const p = this.scene.get(id)?.player;
    return p && !p.done ? (p.id as KeeperPoseId) : undefined;
  }

  /** #978: the angle a Keeper is drawn facing now (radians; tests). */
  facingOf(id: string): number | undefined {
    const v = this.views.get(id);
    if (!v) return undefined;
    // from its front (local +z; the root's forward is -z), not its Euler angles (which flip past ±90°)
    const f = v.root.forward;
    return Math.atan2(-f.x, -f.z);
  }

  /**
   * #981: where a Keeper in a scene has its face pointed (radians, the same angle as facingOf): its body's facing
   * plus its head's turn. Undefined out of a scene. For tests: a Keeper talks to Bloombot's face.
   */
  faceOf(id: string): number | undefined {
    const h = this.scene.get(id);
    const f = this.facingOf(id);
    if (!h || f === undefined) return undefined;
    return f + (h.headTurn ?? 0);
  }

  /** #978: is the Keeper still held by a scene (in it, or turning back after)? */
  inScene(id: string): boolean {
    return this.scene.has(id);
  }

  /** #978: the Keeper leaves the scene: it turns back and goes on with what it was doing. */
  sceneLeave(id: string) {
    const h = this.scene.get(id);
    if (!h) return;
    h.leaving = true;
    h.player?.release();
    this.sim.keepers.holdForScene(id, false);
  }

  /**
   * #978: draws a Keeper in a scene: turned toward what it looks at (reduced motion: at once), its head on it, and
   * its pose over the clip. `simFacing` is where the sim has it facing (it turns back to that as it leaves). Returns
   * the facing to draw. Ends the hold once it is back.
   */
  private drawScene(id: string, v: KeeperView, h: SceneHold, simFacing: number, dt: number): number {
    const p = v.root.getPosition();
    const goal = h.leaving ? simFacing : Math.atan2(h.face.x - p.x, h.face.z - p.z);
    let f = h.facing ?? simFacing;
    const d = Math.atan2(Math.sin(goal - f), Math.cos(goal - f));
    if (this.reducedMotion) f = goal;
    else {
      const step = KEEPER_TURN.rate * dt * Math.min(1, Math.abs(d) / KEEPER_TURN.ease + 0.25);
      f = Math.abs(d) <= step ? goal : f + Math.sign(d) * step;
    }
    h.facing = f;
    h.lookW = Math.max(0, Math.min(1, h.lookW + (h.leaving ? -dt : dt) / 0.4));
    const pl = h.player;
    pl?.update(dt, this.reducedMotion);
    if (pl?.done) h.player = undefined;
    const back = Math.abs(Math.atan2(Math.sin(simFacing - f), Math.cos(simFacing - f))) < 0.02;
    if (h.leaving && back && !h.player && h.lookW <= 0) {
      this.scene.delete(id);
      return simFacing;
    }
    return f;
  }

  /** #978: the head on what it looks at and the pose over the clip (after the root is placed and turned). */
  private poseScene(v: KeeperView, h: SceneHold) {
    if (!v.rig) return;
    const ch: Record<string, number> = { ...(h.player?.pose ?? {}) };
    const pointing = h.player?.def.aim === 'point' && !h.player.done;
    const target = pointing && h.pointAt ? h.pointAt : h.look;
    const from = v.root.getPosition();
    const b = bearingTo({ x: from.x, y: from.y + KEEPER_HEAD, z: from.z }, h.facing ?? 0, target);
    const a0 = lookAngles(b.bearing, b.up);
    const a = { ...a0, yaw: Math.max(-KEEPER_SCENE_HEAD_YAW, Math.min(KEEPER_SCENE_HEAD_YAW, a0.yaw)) };
    h.headTurn = ((a.yaw * Math.PI) / 180) * Math.max(ch.aim ?? 0, h.lookW);
    // the head stays on what it looks at (eased in as it joins, out as it leaves); pointing, the pose's own aim
    ch.aim = Math.max(ch.aim ?? 0, h.lookW);
    applyActPose(v.rig, v.root, gestureActPose(ch, a.yaw, a.pitch, pointing, false, this.scenePoseNow), 1);
  }

  /** E23.2.3: a Keeper who is a friend sits beside bloombot on a bench (world position, facing) */
  beside?: { id: string; x: number; y: number; z: number; facing: number; seat: number };

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private app: pc.AppBase,
  ) {
    this.root = new pc.Entity('keepers');
    parent.addChild(this.root);
    sim.bus.on('keeper.said', ({ keeperId }) => {
      const v = this.views.get(keeperId);
      if (v) v.waveUntil = this.clock + 2.2;
    });
  }

  /**
   * #981 (script 49): a Keeper asleep with its prop laid across its shoulders (Atlas, the lamp post: "asleep under the
   * fallen skybridge with a lamp post across their shoulders"), centred on its neck, a little behind it; awake, the
   * prop is back at its side.
   */
  private propAcross(v: KeeperView, id: string, asleep: boolean) {
    const p = v.prop;
    if (!p || !PROP_ACROSS[id]) return;
    const neck = asleep && v.rig ? boneOf(v.rig, 'neck') : undefined;
    if (!neck) {
      if (p.getLocalEulerAngles().z !== 0) {
        p.setLocalPosition(0.32, 0, 0.1);
        p.setLocalEulerAngles(0, 0, 0);
      }
      return;
    }
    const n = neck.getPosition();
    const right = v.root.right;
    const back = v.root.forward;
    const len = PROP_ACROSS[id].length * p.getScale().y;
    const A = PROP_ACROSS[id];
    p.setPosition(n.x + (right.x * len) / 2 + back.x * A.back, n.y + A.up, n.z + (right.z * len) / 2 + back.z * A.back);
    const q = new pc.Quat().setFromEulerAngles(0, 0, 90);
    p.setRotation(v.root.getRotation().clone().mul(q));
  }

  /** World position of a Keeper's head (for its speech bubble). */
  headWorld(id: string): pc.Vec3 | undefined {
    const v = this.views.get(id);
    if (!v) return undefined;
    const p = v.root.getPosition();
    return new pc.Vec3(p.x, p.y + 1.15, p.z);
  }

  /** #971: where a Keeper's hands are (world) and the way it faces, for what it holds in a scene (undefined: no rig yet). */
  handsWorld(id: string): Hands | undefined {
    const v = this.views.get(id);
    if (!v?.rig) return undefined;
    const l = boneOf(v.rig, 'LeftHand');
    const r = boneOf(v.rig, 'RightHand');
    if (!l || !r) return undefined;
    // its front is local +z (the root's forward is -z)
    const f = v.root.forward;
    return { l: l.getPosition().clone(), r: r.getPosition().clone(), front: new pc.Vec3(-f.x, 0, -f.z) };
  }

  private y(x: number, z: number): number {
    const l = this.sim.grid.layer(GROUND)!;
    return l.origin[1] + l.height + SLAB_TOP + this.sim.grid.groundOffset(GROUND, Math.floor(x), Math.floor(z));
  }

  /**
   * The stone block a Keeper with its own model dozes on (the real sleep clip sits down; the stand-in only slumps).
   * Made the first time its model is there: a Keeper near bloombot is built while the game is still loading, before
   * the block's model has arrived, and without the block it must not be lifted onto it (it would float).
   */
  private seatOf(v: KeeperView): pc.Entity | null {
    if (v.standIn) return null;
    const have = v.root.findByName('seat') as pc.Entity | null;
    if (have) return have;
    const block = MODELS?.instantiateMerged(SEAT.model);
    if (!block) return null;
    // the block, SEAT.height tall whatever shape its model has, standing on the ground inside a holder that
    // update() moves under the sleeping Keeper's hips
    const b = MODELS?.bounds(SEAT.model);
    const tall = b ? b.y1 - b.y0 : 0;
    const sy = tall > 0.01 ? SEAT.height / tall : SEAT.scale;
    block.setLocalScale(SEAT.scale, sy, SEAT.scale);
    block.setLocalPosition(0, b ? -b.y0 * sy : 0, 0);
    const seat = new pc.Entity('seat');
    seat.addChild(block);
    seat.setLocalPosition(0, 0, -0.12);
    seat.enabled = false;
    v.root.addChild(seat);
    return seat;
  }

  /**
   * Dozing on its block: the sleep clip sits down with nothing under it, so the body is lifted until the hips rest
   * SEAT_HIPS.sit above the block's top, and the block stands under the hips. Both are measured from the pose each
   * frame (the clip breathes) and eased, so nothing jitters.
   */
  private dozeOn(v: KeeperView, seat: pc.Entity, dt: number) {
    const h = v.rig ? hipsAt(v.rig) : undefined;
    const lift = v.body.getLocalPosition().y; // the lift the measured pose was drawn with
    if (!h) {
      v.body.setLocalPosition(0, SEAT.height, 0);
      return;
    }
    const above = h.y - v.root.getPosition().y - lift; // the hips above the feet in this pose
    const local = INV.copy(v.root.getWorldTransform()).invert().transformPoint(h, HIP);
    const want = { lift: Math.max(0, SEAT.height + SEAT_HIPS.sit - above), x: local.x, z: local.z };
    const d = v.doze;
    const k = d ? Math.min(1, dt * 4) : 1;
    v.doze = d ? { lift: d.lift + (want.lift - d.lift) * k, x: d.x + (want.x - d.x) * k, z: d.z + (want.z - d.z) * k } : want;
    v.body.setLocalPosition(0, v.doze.lift, 0);
    seat.setLocalPosition(v.doze.x, 0, v.doze.z);
  }

  private make(def: KeeperDef): KeeperView {
    const root = new pc.Entity(`keeper-${def.id}`);
    const body = new pc.Entity('body');
    root.addChild(body);
    this.root.addChild(root);
    const v: KeeperView = { def, root, body, standIn: true, x: def.x + 0.5, z: def.z + 0.5, facing: Math.PI, waveUntil: 0, lens: new Map() };
    const own = KEEPER_URLS[`../../assets/raw/models/final/keeper-${def.id}.glb`];
    v.standIn = !own;
    // in the map before loading: a model already in the cache calls back at once, before make() returns
    this.views.set(def.id, v);
    this.app.assets.loadFromUrl(own ?? STAND_IN_URL, 'container', (err, asset) => {
      if (err || !asset || !this.views.has(def.id)) return;
      const res = asset.resource as pc.ContainerResource;
      const holder = new pc.Entity('rig-holder');
      const sc = own ? MODEL_SCALE : STAND_IN_SCALE;
      holder.setLocalScale(sc, sc, sc);
      const e = res.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
      holder.addChild(e);
      body.addChild(holder);
      if (!own) this.tint(e, def.tint);
      else finishKeeper(e, this.app.graphicsDevice);
      e.addComponent('anim', { activate: true });
      let idle: pc.AnimTrack | undefined;
      for (const a of res.animations) {
        const track = a.resource as pc.AnimTrack;
        if (track.name === 'idle') idle = track;
        const loop = track.name === 'idle' || track.name === 'sleep' || track.name === 'walk' || track.name === SEAT_CLIPS.sit;
        e.anim!.assignAnimation(track.name, track, undefined, 1, loop);
        v.lens.set(track.name, track.duration);
      }
      if (own && idle && (!v.lens.has('walk') || !v.lens.has('interact'))) {
        for (const track of keeperMotion(idle, sc)) {
          if (v.lens.has(track.name)) continue;
          e.anim!.assignAnimation(track.name, track, undefined, 1, true);
          v.lens.set(track.name, track.duration);
        }
      }
      v.rig = e;
      // The asynchronous loader can complete between update and the first draw.
      this.play(v, this.sim.keepers.step(def.id) === 'asleep' ? 'sleep' : 'idle');
    });
    // its stone block to doze on is added by seatOf() once the block's model has loaded
    // the Keeper's prop (its own model once it lands; stand-in models until then)
    const prop = oldCityModel(def.prop) ?? (MODELS?.has(def.prop) ? def.prop : undefined);
    const p = prop ? MODELS?.instantiateMerged(prop) : undefined;
    if (p) {
      p.setLocalScale(0.32, 0.32, 0.32);
      p.setLocalPosition(0.32, 0, 0.1);
      body.addChild(p);
      v.prop = p;
    }
    return v;
  }

  /** STAND-IN only: bloombot's materials tinted toward the Keeper's colour. */
  private tint(e: pc.Entity, hex: string) {
    const c = color(hex);
    for (const r of e.findComponents('render') as pc.RenderComponent[])
      for (const mi of r.meshInstances) {
        const m = mi.material;
        if (!(m instanceof pc.StandardMaterial) || m.name === 'bloombot_visor') continue;
        const t = m.clone();
        t.diffuse = new pc.Color(m.diffuse.r * 0.45 + c.r * 0.55, m.diffuse.g * 0.45 + c.g * 0.55, m.diffuse.b * 0.45 + c.b * 0.55);
        t.update();
        mi.material = t;
      }
  }

  private play(v: KeeperView, clip: string, fallback = 'idle') {
    const anim = v.rig?.anim;
    if (!anim) return;
    const want = anim.baseLayer?.states.includes(clip) ? clip : fallback;
    if (v.clip === want) return;
    anim.baseLayer?.transition(want, v.clip ? 0.25 : 0);
    v.clip = want;
  }

  /** Per frame. `night`: settled Keepers doze (E21.20's day and night tells the game when). */
  update(dt: number, night = false) {
    this.clock += dt;
    const k = this.sim.keepers;
    for (const def of KEEPERS) {
      const shown = k.visible(def.id);
      let v = this.views.get(def.id);
      if (!shown) {
        if (v) v.root.enabled = false;
        continue;
      }
      if (!v) v = this.make(def);
      v.root.enabled = true;
      const step = k.step(def.id);
      const seat = this.seatOf(v);
      // #978: a settled Keeper in a story scene is up for it, even at night; so is one talking with Bloombot
      const sleeping = night && k.speaker !== def.id && !this.scene.has(def.id);
      const dozing = step === 'asleep' || (step === 'settled' && sleeping);
      if (seat) seat.enabled = false;
      // E23.2.3: on a bench beside bloombot (handled first, so its own clip choice below doesn't fight the sitting)
      const b = this.beside?.id === def.id ? this.beside : undefined;
      if (b) {
        // sat down (or sat again while still getting up): a new sitting begins; else it follows the bench spot
        if (!v.bench || v.bench.upAt !== undefined) v.bench = { ...b, since: this.clock };
        else Object.assign(v.bench, b);
      } else if (v.bench && v.bench.upAt === undefined) v.bench.upAt = this.clock;
      const bench = v.bench;
      if (bench && v.rig && !v.standIn && benchMode(def.id, v.lens.keys()) === 'clips') {
        // B5: its own sitting clips (bloombot's, retargeted onto its rig): sit-down once, sit while bloombot sits,
        // stand-up once when bloombot gets up, then back to where it was
        const sitting = bench.upAt === undefined;
        const { clip, phase } = benchClip(sitting, this.clock - (sitting ? bench.since : bench.upAt!), {
          down: v.lens.get(SEAT_CLIPS.down)!,
          up: v.lens.get(SEAT_CLIPS.up)!,
        });
        if (phase !== 'done') {
          this.play(v, clip);
          v.root.setPosition(bench.x, bench.y, bench.z);
          v.root.setEulerAngles(0, (bench.facing * 180) / Math.PI, 0);
          v.body.setLocalEulerAngles(0, 0, 0);
          const at = benchOffset(def.id, bench.seat, MODEL_SCALE, SEAT_HIPS.sit);
          v.body.setLocalPosition(0, at.y, at.z);
          if (v.prop) v.prop.enabled = false;
          continue;
        }
        v.bench = undefined;
      } else if (b) {
        // no sitting clips (the stand-in, or a model without them): the legs bent by hand (SeatPose: the Keepers
        // share bloombot's rig), the hips down on the seat; its prop set down while it sits
        this.play(v, 'idle');
        v.root.setPosition(b.x, b.y, b.z);
        v.root.setEulerAngles(0, (b.facing * 180) / Math.PI, 0);
        v.body.setLocalEulerAngles(0, 0, 0);
        v.body.setLocalPosition(0, 0, 0); // measured from standing height each frame (this runs before the reset below)
        if (v.rig && foldLegs(v.rig, v.root, 'sit')) v.body.setLocalPosition(0, b.seat + SEAT_HIPS.sit - hipsAbove(v.rig, v.root), -0.08);
        if (v.prop) v.prop.enabled = false;
        continue;
      } else v.bench = undefined;
      // Sleeping blocks belong at home, never underneath a friend on a shared bench.
      if (seat) seat.enabled = dozing && !v.standIn;
      if (step === 'asleep') {
        // the real model dozes on its seat; the stand-in slumps forward, visor dark
        if (v.standIn) v.body.setLocalEulerAngles(28, 0, 8);
        else if (seat) this.dozeOn(v, seat, dt);
        else v.body.setLocalPosition(0, 0, 0); // no block yet: it dozes on the ground
        this.play(v, 'sleep');
      } else {
        v.body.setLocalEulerAngles(0, 0, 0);
        if (dozing && seat) this.dozeOn(v, seat, dt);
        else {
          v.body.setLocalPosition(0, 0, 0);
          v.doze = undefined;
        }
        const waving = this.clock < v.waveUntil && !this.reducedMotion;
        // E23.9.2: where it is and what it is doing come from the sim (KeeperSystem.pose: it wanders its region,
        // walks home when bloombot is near, walks to a tile and works it), so it is talked to where it is drawn
        const p = k.pose(def.id);
        v.x = p.x;
        v.z = p.z;
        v.facing = p.facing;
        const held = this.scene.get(def.id);
        if (held) this.play(v, 'idle');
        else if (!waving && !(step === 'settled' && sleeping)) {
          if (p.doing === 'walk') this.play(v, 'walk');
          else if (p.doing === 'tend') {
            // tending: leaning over its tile, working the soil (a bob on top of whatever clip it has)
            this.play(v, this.reducedMotion ? 'idle' : 'interact');
            if (!this.reducedMotion) v.body.setLocalEulerAngles(KEEPER_HELP.tendLean + Math.sin(this.clock * 6) * KEEPER_HELP.tendBob, 0, 0);
          } else this.play(v, 'idle');
        } else if (step === 'settled' && sleeping && !waving) this.play(v, 'sleep');
        else this.play(v, waving ? 'wave' : 'idle', waving ? 'interact' : 'idle');
      }
      if (v.prop) v.prop.enabled = true;
      v.root.setPosition(v.x, this.y(v.x, v.z), v.z);
      this.propAcross(v, def.id, step === 'asleep' && !v.standIn);
      // #978: in a story scene (awake): turned to Bloombot, looking at it, in its scene pose
      const sh = step !== 'asleep' ? this.scene.get(def.id) : undefined;
      if (sh) {
        const f = this.drawScene(def.id, v, sh, v.facing, dt);
        v.root.setEulerAngles(0, (f * 180) / Math.PI, 0);
        if (this.scene.has(def.id)) this.poseScene(v, sh);
        continue;
      }
      v.root.setEulerAngles(0, (v.facing * 180) / Math.PI, 0);
    }
  }
}

/** Every Keeper's model name (for the model list). */
export const KEEPER_MODELS = KEEPERS.map((k) => `keeper-${k.id}`).filter((n) => !!MODEL_NAMES[n]);
