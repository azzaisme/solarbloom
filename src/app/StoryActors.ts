import * as pc from 'playcanvas';
import type { BotController } from './BotController';
import type { KeeperVisuals } from '../rendering/KeeperVisuals';
import type { Sfx } from '../audio/Sfx';
import type { Sim } from '../gameplay/Sim';
import { ACTS } from '../data/botActs';
import { HeldItem, madeInCode } from '../rendering/HeldItem';
import { MODELS } from '../rendering/Models';
import {
  bearingTo,
  chirpLength,
  GESTURES,
  KEEPER_POSES,
  LOOK,
  lookAngles,
  replyCues,
  REPLY_CUES,
  CHIRPS,
  type ChirpHow,
  type ChirpId,
  type Cue,
  type GestureId,
  type KeeperCue,
  type KeeperPoseId,
  type LookTarget,
} from '../data/storyGestures';

/** What the actors need from the game. */
export interface ActorsHost {
  sim: Sim;
  bot: BotController;
  keepers: KeeperVisuals;
  sfx: Sfx;
  reducedMotion: () => boolean;
}

export type Actor = 'bloombot' | string;

type V = { x: number; y: number; z: number };

/** how far off a named point a look aims when the target is a direction ('up', 'down', 'away'), in metres */
const AIM = { upAhead: 4, upHigh: 7, downAhead: 1.1, awayDist: 6 };
/** a world point's default height above Bloombot's feet (a named thing at about eye level) */
const LEVEL = 0.6;
/** when a gesture with no chirp time of its own says its cue's chirp (seconds in) */
const CHIRP_AT = 0.12;
/** #981: how long a Keeper takes to sit down on a bench in a scene (its sitting-down clip) */
const KEEPER_SIT_SECONDS = 1.2;

interface Playing {
  cue: Cue;
  /** seconds into it */
  t: number;
  /** how long it runs before the next cue starts */
  len: number;
  chirpAt?: number;
  chirped: boolean;
  /** what it aims at, resolved when it started (a point in the world) */
  aim?: V;
  /** it turned the body to its target (so the body turns back to the speaker after) */
  turned: boolean;
}

/**
 * #978: the actors in a story scene, and the one way scene data makes them act. The scene runner (#976) calls:
 *
 *   begin(keepers, speaker?)     the Keepers stop what they're doing and turn to face Bloombot; Bloombot faces the speaker
 *   speak(keeper) / quiet(keeper) a Keeper talks (its 'talk' pose loops, Bloombot looks at it) and stops
 *   perform(actor, cue)          one gesture, chirp or pose now: Bloombot (a Cue or a GestureId) or a Keeper (a
 *                                KeeperCue or a KeeperPoseId). Returns how long it runs, in seconds
 *   play(cues)                   Bloombot's part of a beat, one cue after another (returns the total seconds)
 *   reply(keeper, choice)        a picked reply, acted out (REPLY_CUES)
 *   chirp(id, how)               a chirp by itself
 *   end()                        everyone goes back to what they were doing
 *
 * and update(dt) every frame. Nothing here moves Bloombot from where it stands, takes input or touches the save.
 */
export class StoryActors {
  private keepersIn = new Set<string>();
  /** a Keeper told to look at something else (until it next speaks or is told again) */
  private keeperLooks = new Map<string, V>();
  /** where a Keeper's pointing pose points (until its next pose) */
  private keeperPoints = new Map<string, V>();
  private speaker?: string;
  private queue: Cue[] = [];
  private now?: Playing;
  private botHead = new pc.Vec3();
  private tmp = new pc.Vec3();

  constructor(private h: ActorsHost) {}

  /** The whole set, for the scene runner's checks and the review shots: gestures, Keeper poses, replies, chirps. */
  get catalogue() {
    return { gestures: GESTURES, keeperPoses: KEEPER_POSES, replies: REPLY_CUES, chirps: CHIRPS };
  }

  /** Is a scene on? */
  get active(): boolean {
    return this.keepersIn.size > 0 || !!this.now || this.queue.length > 0 || this.inScene;
  }
  private inScene = false;

  /** Is Bloombot still acting (a cue playing or waiting)? A held cue counts as done once it is in its pose. */
  get busy(): boolean {
    return !!this.now || this.queue.length > 0;
  }

  /** The Keeper speaking now, if any. */
  get speaking(): string | undefined {
    return this.speaker;
  }

  /**
   * A scene starts with these Keepers (awake ones turn to face Bloombot and stop what they were doing; a sleeping one
   * stays asleep). Bloombot turns to the speaker (or the first Keeper).
   */
  begin(keepers: readonly string[], speaker?: string) {
    this.inScene = true;
    const head = this.head();
    for (const id of keepers) {
      this.keepersIn.add(id);
      this.h.keepers.sceneJoin(id, head);
    }
    this.speaker = speaker ?? keepers[0];
    this.faceSpeaker();
  }

  /** A Keeper joins a scene already on (a second Keeper walks into the Great Bloom). */
  join(keeper: string) {
    this.begin([keeper], this.speaker ?? keeper);
  }

  /** A Keeper speaks a line: it talks (its 'talk' pose loops until quiet), and Bloombot turns to it. */
  speak(keeper: string, pose: KeeperPoseId = 'talk') {
    if (!this.keepersIn.has(keeper)) this.begin([keeper], keeper);
    if (this.speaker && this.speaker !== keeper) this.quiet(this.speaker);
    this.speaker = keeper;
    // it talks to Bloombot
    this.keeperLooks.delete(keeper);
    this.keeperPoints.delete(keeper);
    this.h.keepers.scenePose(keeper, pose);
    // Bloombot turns to the new speaker unless it is busy looking somewhere else
    if (!this.now?.aim) this.faceSpeaker();
  }

  /** A Keeper stops talking (its line has gone). */
  quiet(keeper: string) {
    if (this.h.keepers.scenePoseOf(keeper) === 'talk') this.h.keepers.sceneQuiet(keeper);
  }

  /**
   * One gesture now. Bloombot: a Cue (or just a gesture's id), which cuts in over whatever it was doing (play()
   * queues instead). A Keeper: a KeeperCue (or a pose's id). Returns how long it runs (seconds).
   */
  perform(actor: Actor, cue: Cue | GestureId | KeeperCue | KeeperPoseId): number {
    if (actor === 'bloombot') {
      const c: Cue = typeof cue === 'string' ? { gesture: cue as GestureId } : (cue as Cue);
      this.queue.length = 0;
      return this.start(c);
    }
    const kc: KeeperCue = typeof cue === 'string' ? { pose: cue as KeeperPoseId } : (cue as KeeperCue);
    if (!this.keepersIn.has(actor)) this.begin([actor], this.speaker ?? actor);
    // #971: holding out a keepsake: it is in its hands, and the pose stays until Bloombot takes it
    const holding = !!kc.item && !!kc.pose && this.hold(actor, kc.item);
    const at = kc.at ? this.resolve(kc.at, actor) : undefined;
    // no pose: it turns to look at the thing (until it next speaks); a pose with a place points there
    if (kc.at === 'bloombot' && !kc.pose) this.keeperLooks.delete(actor);
    else if (at && !kc.pose) this.keeperLooks.set(actor, at);
    if (kc.pose) {
      if (at) this.keeperPoints.set(actor, at);
      else this.keeperPoints.delete(actor);
    }
    // #981: it turns its head (or points) at the thing; its body stays facing Bloombot
    this.h.keepers.sceneLook(actor, this.keeperLooks.get(actor) ?? this.head(), this.keeperPoints.get(actor), this.head());
    // (a pose that holds, bent over the flower, stays until its next pose)
    return kc.pose ? this.h.keepers.scenePose(actor, kc.pose, holding || !!KEEPER_POSES[kc.pose].hold) : 0;
  }

  // ───────── #971: a keepsake handed over ─────────

  /** the keepsake in someone's hands in this scene (rendering/HeldItem), if any */
  private item?: HeldItem;

  /**
   * #971: `who` takes the keepsake drawn with `model` into its hands: from whoever holds it now (a Keeper holding it
   * out lets go of its pose), or out of nowhere for the first holder. False when its model isn't there (nothing drawn).
   */
  /** #981: Bloombot takes a keepsake into its hands by itself (the lift dial, as it sits down with it in its lap) */
  holdItem(model: string): boolean {
    return this.hold('bloombot', model);
  }

  private hold(who: Actor, model: string): boolean {
    const rm = this.h.reducedMotion();
    const it = this.item;
    if (it && !it.away && it.model === model) {
      const was = it.holder;
      it.handTo(who, rm);
      if (was !== who && was !== 'bloombot') this.h.keepers.sceneQuiet(was);
      return true;
    }
    it?.putAway(true);
    const parent = this.h.bot.visuals.root.parent as pc.Entity | null;
    // (#981: the Heart Seed's tin is made in code, always there)
    this.item = parent && (MODELS?.has(model) || madeInCode(model)) ? HeldItem.make(MODELS ?? undefined, model, who, parent) : undefined;
    return !!this.item;
  }

  /** #971: the keepsake is put away (Bloombot is done holding it; the scene is over). */
  private putAway() {
    this.item?.putAway(this.h.reducedMotion());
  }

  /**
   * #971: the keepsake in someone's hands now (the scene camera comes in on it): who holds it, where it is (`at`; on its
   * way across while it is handed over), where it ends up in their hands (`rest`), and the way they face.
   */
  get heldItem(): { holder: Actor; model: string; at: V; rest: V; front: { x: number; z: number }; head?: V; lid?: V; spun?: number } | undefined {
    const it = this.item;
    const at = it && !it.away ? it.at : undefined;
    if (!it || !at) return undefined;
    const hands = this.handsOf(it.holder);
    if (!hands) return undefined;
    const rest = hands.l.clone().add(hands.r).mulScalar(0.5);
    // #981: its lid, once lifted off (the terrarium)
    const lid = it.lidAt;
    // #981: a Keeper's head (the top of it), for the close shot to keep in frame over what it holds
    const head = it.holder === 'bloombot' ? undefined : this.h.keepers.headWorld(it.holder);
    return { holder: it.holder, model: it.model, at: { x: at.x, y: at.y, z: at.z }, rest: { x: rest.x, y: rest.y, z: rest.z }, front: { x: hands.front.x, z: hands.front.z }, ...(head ? { head: { x: head.x, y: head.y, z: head.z } } : {}), ...(lid ? { lid: { x: lid.x, y: lid.y, z: lid.z } } : {}), ...(it.spun !== undefined ? { spun: it.spun } : {}) };
  }

  private handsOf(who: Actor) {
    return who === 'bloombot' ? this.h.bot.visuals.handsWorld() : this.h.keepers.handsWorld(who);
  }

  /** #971: the keepsake follows its holder's hands (after everyone's pose is drawn this frame). */
  private updateItem(dt: number) {
    const it = this.item;
    if (!it) return;
    // (#981: a lid set down comes to rest on the ground at Bloombot's feet)
    const floor = it.holder === 'bloombot' ? this.h.bot.visuals.root.getPosition().y : undefined;
    it.update(dt, this.handsOf(it.holder), this.h.reducedMotion(), floor);
    if (it.gone) this.item = undefined;
  }

  /** Bloombot's part, one cue after another (after whatever it is doing now). Returns the total seconds from now. */
  play(cues: readonly Cue[]): number {
    let total = this.now ? Math.max(0, this.now.len - this.now.t) : 0;
    for (const c of this.queue) total += this.lengthOf(c);
    for (const c of cues) {
      this.queue.push(c);
      total += this.lengthOf(c);
    }
    if (!this.now) this.next();
    return total;
  }

  /** A picked reply, acted out (REPLY_CUES). Returns its seconds, or 0 if the script has no such reply. */
  reply(keeper: string, choice: string): number {
    const cues = replyCues(keeper, choice);
    if (!cues) return 0;
    this.queue.length = 0;
    if (this.now) this.finish(true);
    return this.play(cues);
  }

  /** A chirp by itself, from Bloombot. */
  chirp(id: ChirpId, how: ChirpHow = {}): number {
    const p = this.h.bot.visuals.root.getPosition();
    this.h.sfx.at({ x: p.x, y: p.y + 0.6, z: p.z }, (s) => s.chirp(id, how));
    return chirpLength(id, how);
  }

  /** A skip: Bloombot stops what it is doing and what it was about to do (the scene itself goes on). */
  stop() {
    this.queue.length = 0;
    if (this.now) this.finish(true);
    this.h.bot.visuals.endGesture();
  }

  /** #981: the Keeper sat on a seat in this scene (Atlas on the old bench), and Bloombot sat on one (the kerb, the bench) */
  private keeperSat?: string;
  private botSat = false;

  /** #981: Bloombot sat down on a seat for the scene (StoryMoves' sitOn): it gets up as the scene ends. */
  satBot() {
    this.botSat = true;
  }

  /**
   * #981: a Keeper sits on a bench seat at `at` (world x, z), facing away from it toward where it stands now (it walked
   * up to the bench's front first): KeeperVisuals' bench sitting, as a friend sits beside Bloombot (E23.2.3).
   */
  sitKeeper(keeper: string, at: { x: number; z: number }, seat: number): number {
    const k = this.h.sim.keepers.pose(keeper);
    const facing = Math.atan2(k.x - at.x, k.z - at.z);
    const y = (this.h.keepers.headWorld(keeper)?.y ?? 1.15) - 1.15;
    this.h.keepers.beside = { id: keeper, x: at.x, y, z: at.z, facing, seat };
    this.keeperSat = keeper;
    return KEEPER_SIT_SECONDS;
  }

  /** The scene ends: Bloombot lets go of any held pose, the Keepers turn back and carry on. */
  end() {
    this.queue.length = 0;
    if (this.now) this.finish(true);
    // #971: a keepsake still in someone's hands is put away (it never stays floating after the scene)
    this.putAway();
    this.h.bot.visuals.endGesture();
    for (const id of this.keepersIn) this.h.keepers.sceneLeave(id);
    this.keepersIn.clear();
    // #981: whoever sat down in the scene (Atlas on the bench, Bloombot on the kerb or the bench) gets up as it ends
    if (this.keeperSat && this.h.keepers.beside?.id === this.keeperSat) this.h.keepers.beside = undefined;
    this.keeperSat = undefined;
    if (this.botSat && this.h.bot.seat) {
      this.h.bot.leaveSeat();
      this.h.bot.visuals.setPose(undefined);
    }
    this.botSat = false;
    this.keeperLooks.clear();
    this.keeperPoints.clear();
    this.speaker = undefined;
    this.inScene = false;
  }

  /** Every frame: the Keepers keep their eyes on Bloombot, Bloombot's cues run and aim, chirps sound on time. */
  update(dt: number) {
    if (!this.inScene && !this.now && !this.queue.length) return this.updateItem(dt);
    const head = this.head();
    for (const id of this.keepersIn) this.h.keepers.sceneLook(id, this.keeperLooks.get(id) ?? head, this.keeperPoints.get(id), head);
    const n = this.now;
    if (n) {
      n.t += dt;
      if (!n.chirped && n.cue.chirp && n.chirpAt !== undefined && n.t >= n.chirpAt) {
        n.chirped = true;
        this.chirp(n.cue.chirp, n.cue.how);
      }
      this.aimAt(n);
      if (n.t >= n.len) this.next();
    }
    this.updateItem(dt);
  }

  /** The cue's length before the next one starts (a held gesture: once it is in its pose). */
  private lengthOf(c: Cue): number {
    const speed = c.speed ?? 1;
    let len = 0;
    if (c.gesture) {
      const d = GESTURES[c.gesture];
      const ks = d.keys;
      // a held one is done once it reaches its last key (it stays there)
      len = ks[ks.length - 1].t / speed;
    } else if (c.act) len = ACTS[c.act].once;
    // #981: a wait (Bloombot's walk over, before what it does there)
    if (c.wait) len = Math.max(len, c.wait);
    if (c.chirp) len = Math.max(len, this.chirpTime(c) + chirpLength(c.chirp, c.how));
    return len;
  }

  private chirpTime(c: Cue): number {
    const own = c.gesture ? GESTURES[c.gesture].chirp : undefined;
    return own && own.id === c.chirp ? own.at / (c.speed ?? 1) : c.gesture || c.act ? CHIRP_AT : 0;
  }

  private next() {
    if (this.now) this.finish(false);
    const c = this.queue.shift();
    if (c) this.start(c);
  }

  /** Starts a cue now. */
  private start(c: Cue): number {
    const v = this.h.bot.visuals;
    if (this.now) this.finish(true);
    const len = this.lengthOf(c);
    const n: Playing = { cue: c, t: 0, len, chirped: false, turned: false };
    if (c.chirp) n.chirpAt = this.chirpTime(c);
    const d = c.gesture ? GESTURES[c.gesture] : undefined;
    // its own chirp, when the cue doesn't name one (heaving puffs as it gives up)
    if (d?.chirp && !c.chirp) {
      n.cue = { ...c, chirp: d.chirp.id };
      n.chirpAt = d.chirp.at / (c.speed ?? 1);
    }
    if (c.gesture) {
      const target = c.at ?? (d?.aim ? 'speaker' : undefined);
      if (target && (d?.aim || c.at)) n.aim = this.resolve(target);
      v.gesture(c.gesture, { speed: c.speed, hold: c.hold, seat: c.seat, face: c.face });
      // #971: it takes the keepsake into its hands for this gesture (from the Keeper holding it out)
      if (c.item) this.hold('bloombot', c.item);
      // #981: lifting the lid off the thing it holds (the terrarium), in time with the gesture
      if (c.gesture === 'lidOff') this.item?.liftLid();
      // (and setting its top spinning: the orrery)
      if (c.gesture === 'spin') this.item?.setSpinning();
      // a sit or a pat beside someone: turn to them first
      if (n.aim && !d?.aim) this.faceTo(n.aim, n);
    } else if (c.act) {
      v.endGesture();
      v.startAct(c.act);
      if (c.at) this.faceTo(this.resolve(c.at), n);
      if (c.face) v.setFace(c.face, len);
    } else if (c.face) v.setFace(c.face, Math.max(0.6, len));
    this.now = n;
    if (n.chirpAt === 0 && n.cue.chirp) {
      n.chirped = true;
      this.chirp(n.cue.chirp, n.cue.how);
    }
    this.aimAt(n);
    return len;
  }

  /** A cue ends (or is cut short): a gesture that isn't held eases out; the body turns back to the speaker. */
  private finish(cut: boolean) {
    const n = this.now;
    this.now = undefined;
    if (!n) return;
    const g = n.cue.gesture ? GESTURES[n.cue.gesture] : undefined;
    // #971: done holding the keepsake: it puts it away
    if (n.cue.item && this.item?.holder === 'bloombot') this.putAway();
    if (cut && g && !(n.cue.hold || g.hold)) this.h.bot.visuals.endGesture();
    if (n.turned && !(n.cue.hold || g?.hold)) this.faceSpeaker();
    const v = this.h.bot.visuals;
    if (!n.cue.hold && !g?.hold) {
      v.gestureAim.yaw = 0;
      v.gestureAim.pitch = 0;
    }
  }

  /** Turns the head (and the body, when it is well off to one side) toward what the cue aims at. */
  private aimAt(n: Playing) {
    const v = this.h.bot.visuals;
    if (!n.aim) return;
    const p = this.h.bot.pose;
    const eye = v.eyeWorld(this.tmp);
    const b = bearingTo(eye, p.facing, n.aim);
    const a = lookAngles(b.bearing, b.up);
    // pointing: the body faces it (the arm goes out in front); looking: only past LOOK.turnPast
    const pointing = n.cue.gesture ? GESTURES[n.cue.gesture].aim === 'point' : false;
    if ((a.turn || (pointing && Math.abs(b.bearing) > 0.2)) && !n.turned) this.faceTo(n.aim, n);
    v.gestureAim.yaw = pointing ? Math.max(-25, Math.min(25, a.yaw)) : a.yaw;
    v.gestureAim.pitch = a.pitch;
  }

  private faceTo(at: V, n: Playing) {
    this.h.bot.faceToward(at.x, at.z);
    n.turned = true;
  }

  private faceSpeaker() {
    const s = this.speaker;
    if (!s) return;
    const k = this.h.sim.keepers.pose(s);
    this.h.bot.faceToward(k.x, k.z);
  }

  /** Bloombot's head (world). */
  private head(): V {
    const e = this.h.bot.visuals.eyeWorld(this.botHead);
    return { x: e.x, y: e.y, z: e.z };
  }

  /** A target as a point in the world, as seen by `by` (Bloombot unless a Keeper's id). */
  private resolve(t: LookTarget, by: Actor = 'bloombot'): V {
    const feet = by === 'bloombot' ? this.h.bot.visuals.root.getPosition() : (this.h.keepers.headWorld(by) ?? this.h.bot.visuals.root.getPosition());
    const base = { x: feet.x, y: by === 'bloombot' ? feet.y : feet.y - 1.15, z: feet.z };
    const facing = by === 'bloombot' ? this.h.bot.pose.facing : (this.h.keepers.facingOf(by) ?? 0);
    const ahead = (d: number, y: number): V => ({ x: base.x + Math.sin(facing) * d, y: base.y + y, z: base.z + Math.cos(facing) * d });
    if (t === 'up') return ahead(AIM.upAhead, AIM.upHigh);
    if (t === 'down') return ahead(AIM.downAhead, 0);
    if (t === 'bloombot') return this.head();
    if (t === 'speaker' || t === 'away') {
      const s = this.speaker ?? [...this.keepersIn][0];
      const kh = s ? this.h.keepers.headWorld(s) : undefined;
      if (t === 'speaker') return kh ? { x: kh.x, y: kh.y - 0.2, z: kh.z } : ahead(2, LEVEL);
      // away: level, on past Bloombot from the speaker (or behind it)
      const dx = kh ? base.x - kh.x : -Math.sin(facing);
      const dz = kh ? base.z - kh.z : -Math.cos(facing);
      const l = Math.hypot(dx, dz) || 1;
      return { x: base.x + (dx / l) * AIM.awayDist, y: base.y + LEVEL, z: base.z + (dz / l) * AIM.awayDist };
    }
    if ('keeper' in t) {
      const kh = this.h.keepers.headWorld(t.keeper);
      return kh ? { x: kh.x, y: kh.y - 0.2, z: kh.z } : ahead(2, LEVEL);
    }
    return { x: t.x, y: base.y + (t.y ?? LEVEL), z: t.z };
  }
}

/** The Keeper poses and Bloombot gestures scene data may name (for the scene runner's checks). */
export const SCENE_POSES = { bloombot: Object.keys(GESTURES) as GestureId[], keepers: Object.keys(KEEPER_POSES) as KeeperPoseId[], look: LOOK };
