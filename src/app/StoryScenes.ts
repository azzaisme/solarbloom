/**
 * Story #976: the game side of conversation scenes. Listens for the events that trigger scenes, keeps a waiting
 * scene from starting in the middle of something (the gate), frames the camera on the speakers, steps the HUD back,
 * holds the world (the game stops ticking the simulation while `holdsWorld`), and reads the keyboard, mouse and pad
 * while a scene plays. The scene logic itself is in `story/SceneRunner`, the words in `data/scenes`.
 *
 * Ends: a skip ends it where it is (counted as played) and puts the camera back behind Bloombot; a quit or a reload
 * mid-scene leaves it queued in the memory, so it plays again from the start once the gate allows. With the
 * in-memory memory (until #977's saved one), a reload forgets it.
 */
import type { Action, Bindings } from './Bindings';
import type { BotController } from './BotController';
import type { Sim } from '../gameplay/Sim';
import type { Hud, Settings } from '../ui/Hud';
import type { CameraController } from '../rendering/CameraController';
import type { SpeechBubble } from '../ui/OldCityPanel';
import { GROUND } from '../core/GameState';
import { regionOfCell } from '../core/OldCityLayout';
import { trActive } from '../gameplay/Transitions';
import { KEEPER_HELP } from '../data/keepers';
import { MATERIALS } from '../data/salvage';
import { SCENES } from '../data/scenes';
import { MemorySceneMemory, SCENE_NEAR_TILES, SceneRunner, sceneBlocker, sceneKeepers, TEXT_SPEEDS, type SceneBlocker, type SceneEnd, type SceneGateState, type TextSpeed } from '../story/SceneRunner';
import { giftWords, type ActorId, type LookAt, type SceneDef, type SceneMemory, type ScenePerformer, type SceneVars, type Speaker } from '../story/SceneTypes';
import { sceneShot, type SceneShot, type ShotPoint } from '../story/SceneCamera';
import { SceneBox } from '../ui/SceneBox';

/** How tall the speakers stand, feet to the top of the head (world units), for the scene's shot. */
export const ACTOR_HEIGHT = { bloombot: 0.9, keeper: 1.3 };
/** #981: how high over the ground a prop must stand to turn the scene camera aside (about a Keeper's knee) */
export const SCENE_KNEE = 0.35;

export interface StoryHost {
  sim: Sim;
  hud: Hud;
  bot: BotController;
  camera: CameraController;
  bindings: Bindings;
  /** the Keepers' speech bubble (a scene takes over from a wake's bubbles) */
  bubble: SpeechBubble;
  settings(): Settings;
  glyph(a: Action): string;
  /** what the game is in the middle of (all but `far` and `restoring`, which this works out) */
  gate(): Omit<SceneGateState, 'far' | 'restoring'>;
  /** the screen's width over its height */
  aspect(): number;
  /** the soft glows round goal spots clear away (the waymark's Bloom Pulse) */
  quietEffects?(): void;
  /** #981: is a world point inside something drawn solid there (props, decorations, machines, buildings)? */
  solidAt?(x: number, y: number, z: number): boolean;
  /** #981: is a region's clearing still rolling across it on screen (its landmark just woke)? */
  clearing?(region: string): boolean;
  /** the scene ended: save, so a played scene stays played */
  ended?(scene: SceneDef, how: SceneEnd): void;
}

/** Text speed setting → characters a second. */
export function textCps(s: Settings): number {
  const v: TextSpeed | undefined = s.textSpeed;
  return TEXT_SPEEDS[v && v in TEXT_SPEEDS ? v : 'normal'];
}

/**
 * #981: is what a scene talks about still changing on screen? Its Keeper's patch tiles still turning green (a patch
 * scene), or its landmark's region still clearing (`clearing`, the renderer's wave; a landmark scene).
 */
export function stillChanging(sim: Sim, s: SceneDef, clearing?: (region: string) => boolean): boolean {
  const t = s.trigger;
  if (t.on !== 'keeper.patch' && t.on !== 'landmark.woke') return false;
  const k = sim.keepers;
  if (t.on === 'landmark.woke') return !!clearing?.(k.def(t.keeper).region);
  for (const tile of k.patchTiles(t.keeper)) if (trActive(tile, sim.time)) return true;
  return false;
}

/**
 * #981: the open, level ground square nearest `at` beside a Keeper (1 to 2.6 tiles from it, on its level), where
 * Bloombot can stand for a scene: walkable, nothing built on it, nothing drawn there taller than a knee (`inside`).
 */
export function clearSpotNear(
  sim: Sim,
  walkable: (cx: number, cz: number) => boolean,
  at: { x: number; z: number },
  keeper: { x: number; z: number },
  inside: (cx: number, cz: number) => boolean = () => false,
): { x: number; z: number } | undefined {
  const kx = Math.floor(keeper.x);
  const kz = Math.floor(keeper.z);
  const level = sim.grid.peek(GROUND, kx, kz)?.level ?? 0;
  let best: { x: number; z: number } | undefined;
  let bestD = Infinity;
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      const cx = kx + dx;
      const cz = kz + dz;
      const x = cx + 0.5;
      const z = cz + 0.5;
      const fromKeeper = Math.hypot(x - keeper.x, z - keeper.z);
      if (fromKeeper < 1 || fromKeeper > 2.6) continue;
      const t = sim.grid.peek(GROUND, cx, cz);
      if (!t || t.occupantId || (t.level ?? 0) !== level || !walkable(cx, cz) || inside(cx, cz)) continue;
      const d = Math.hypot(x - at.x, z - at.z);
      if (d < bestD) {
        bestD = d;
        best = { x, z };
      }
    }
  return best;
}

export class StoryScenes {
  readonly runner: SceneRunner;
  readonly box: SceneBox;
  /** the view the player had before the scene, put back after it */
  private before?: { yaw: number; zoom: number; pitch: number };
  private nearT = 0;

  constructor(
    private host: StoryHost,
    readonly memory: SceneMemory = new MemorySceneMemory(),
    performer: ScenePerformer,
    scenes: readonly SceneDef[] = SCENES,
  ) {
    const rm = () => !!host.settings().reducedMotion;
    this.runner = new SceneRunner(scenes, {
      memory,
      performer,
      fill: (text, vars) => host.hud.keys(text.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m)),
      textSpeed: () => textCps(host.settings()),
      // #981: a line longer than the box holds is read in pages
      pages: (text) => this.box.pages(text),
      reducedMotion: rm,
      blocker: (s) => this.blocker(s),
      onStart: (s) => this.started(s),
      onEnd: (s, how, vars) => this.ended(s, how, vars),
    });
    this.box = new SceneBox(host.hud.root, {
      name: (sp) => this.name(sp),
      glyph: (a) => host.glyph(a),
      advance: () => this.runner.advance(),
      choose: (i) => this.runner.choose(i),
      focusOn: (i) => this.runner.focusOn(i),
      skip: () => this.runner.skip(),
    });
    const bus = host.sim.bus;
    bus.on('keeper.woke', ({ keeperId, gift, knack }) => {
      const vars: SceneVars = { gift: giftWords(gift, MATERIALS[gift]?.name), keeper: keeperId };
      if (knack) vars.knack = knack;
      // the meeting scene says it all: the wake's two bubbles go (the knack comes back after the scene)
      if (this.runner.trigger({ on: 'keeper.woke', keeper: keeperId }, vars).length) host.bubble.hush();
    });
    // #981: a Keeper's patch, landmark and friends scenes say what its bubble would (the beat and what comes next), so
    // that bubble goes too. The Keeper speaks it just after this event, in the same call, so it is hushed once that
    // call is over.
    const instead = (keeperId: string, on: 'keeper.patch' | 'landmark.woke' | 'keeper.friend') => {
      if (this.runner.trigger({ on, keeper: keeperId }, { keeper: keeperId }).length) queueMicrotask(() => host.bubble.hush());
    };
    bus.on('keeper.step', ({ keeperId, step }) => {
      if (step === 'landmark') instead(keeperId, 'keeper.patch');
      else if (step === 'settled') instead(keeperId, 'landmark.woke');
    });
    bus.on('keeper.friend', ({ keeperId }) => instead(keeperId, 'keeper.friend'));
    bus.on('fountain.tier', ({ tier }) => this.runner.trigger({ on: 'fountain.step', step: tier }));
    bus.on('journal.page', ({ id }) => this.runner.trigger({ on: 'page.read', page: id }));
  }

  get playing(): boolean {
    return this.runner.playing;
  }

  /** #981: is this scene playing now, or waiting to play? (What comes after it waits: Tide's photo after her meeting.) */
  busyWith(id: string): boolean {
    return this.runner.scene?.id === id || this.memory.pending().some((p) => p.id === id);
  }

  /** While a scene plays the world waits: no clock, weather or charge (the game skips its simulation ticks). */
  /** a scene is about to start, waiting only for a Bloom Pulse to finish (the waymark stays away meanwhile) */
  get waitingOnPulse(): boolean {
    return this.runner.waitingOn?.blocker === 'waking';
  }

  get holdsWorld(): boolean {
    return this.runner.playing;
  }

  /** Per frame, only while the game is not paused. */
  update(dt: number) {
    this.nearT -= dt;
    if (this.nearT <= 0 && !this.runner.playing) {
      this.nearT = 0.25;
      this.checkNear();
    }
    this.runner.update(dt);
    this.callOver();
    this.box.render(this.runner.view);
  }

  /** #981: Keepers hurrying over to Bloombot for a scene waiting on them */
  private called = new Set<string>();

  /**
   * #981: a Keeper's patch and landmark lie out past where it wanders. When one of those scenes waits only because
   * its Keeper is far off, and Bloombot is in that Keeper's region, the Keeper hurries over to Bloombot and the
   * scene plays where it happened. Once it has played (or Bloombot leaves the region) the Keeper strolls home.
   */
  private callOver() {
    const k = this.host.sim.keepers;
    const want = new Set<string>();
    const w = this.runner.waitingOn;
    // waiting on the Keeper, or on the change still showing, or on the landmark's waking cinematic (it comes over
    // meanwhile, so the scene can start soon after)
    const s = w?.blocker === 'far' || w?.blocker === 'restoring' || w?.blocker === 'cinematic' ? this.runner.def(w.id) : undefined;
    const b = this.host.bot.pose;
    if (s && (s.trigger.on === 'keeper.patch' || s.trigger.on === 'landmark.woke') && b.roofId === GROUND) {
      for (const id of sceneKeepers(s)) {
        if (!k.visible(id) || regionOfCell(Math.floor(b.x), Math.floor(b.z))?.id !== k.def(id).region) continue;
        const p = k.pose(id);
        if (Math.hypot(p.x - b.x, p.z - b.z) > KEEPER_HELP.visitReach) continue;
        want.add(id);
        k.comeTo(id, { x: b.x, z: b.z });
      }
    }
    // the scene playing keeps its Keepers where they stand; they go home after it
    const playing = this.runner.scene ? sceneKeepers(this.runner.scene) : [];
    for (const id of this.called) {
      if (want.has(id) || playing.includes(id)) continue;
      k.comeTo(id, undefined);
      this.called.delete(id);
    }
    for (const id of want) this.called.add(id);
  }

  /** The game is leaving (quit to the title): the scene stops where it is and stays queued. */
  abort() {
    this.runner.abort();
  }

  /** What is keeping a scene from starting now (undefined: nothing). */
  blocker(s: SceneDef): SceneBlocker | undefined {
    return sceneBlocker({ ...this.host.gate(), far: !this.near(s), restoring: this.restoring(s) });
  }

  /**
   * #981: is what this scene talks about still changing on screen? A patch scene waits for every tile of its Keeper's
   * patch to finish turning green, a landmark scene for its region's clearing to finish rolling out. The world runs
   * meanwhile (the Keeper hurries over in that time); the scene starts once the change is whole.
   */
  restoring(s: SceneDef): boolean {
    return stillChanging(this.host.sim, s, this.host.clearing);
  }

  /** Are all of a scene's Keepers close to Bloombot, out in the world with it? */
  private near(s: SceneDef): boolean {
    const b = this.host.bot.pose;
    const ks = sceneKeepers(s);
    if (!ks.length) return true;
    if (b.roofId !== GROUND) return false;
    return ks.every((id) => {
      if (!this.host.sim.keepers.visible(id)) return false;
      // #981: hurrying over: the scene starts once it is beside Bloombot, not as it comes into reach
      if (this.host.sim.keepers.onTheWay(id)) return false;
      const p = this.host.sim.keepers.pose(id);
      return Math.hypot(p.x - b.x, p.z - b.z) <= SCENE_NEAR_TILES;
    });
  }

  /** `near` triggers: Bloombot walked close enough. */
  private checkNear() {
    const b = this.host.bot.pose;
    const k = this.host.sim.keepers;
    for (const s of this.runner.all()) {
      const t = s.trigger;
      if (t.on !== 'near' || this.memory.hasPlayed(s.id) || this.memory.pending().some((p) => p.id === s.id)) continue;
      if (b.roofId !== GROUND) continue;
      let at: ShotPoint | undefined;
      if (t.keeper) {
        if (!k.visible(t.keeper)) continue;
        if (t.asleep && k.step(t.keeper) !== 'asleep') continue;
        at = k.pose(t.keeper);
      } else if (t.x !== undefined && t.z !== undefined) at = { x: t.x + 0.5, z: t.z + 0.5 };
      if (at && Math.hypot(at.x - b.x, at.z - b.z) <= t.tiles) this.runner.trigger(t, t.keeper ? { keeper: t.keeper } : {});
    }
  }

  name(sp: Speaker): string {
    if (sp === 'maker') return 'The maker';
    try {
      return this.host.sim.keepers.def(sp).name;
    } catch {
      return sp;
    }
  }

  /**
   * A named spot in the scene playing now, in ground cells (#978's performer looks and points at it): `landmark` is
   * the scene's Keeper's landmark. Undefined for a spot with no place yet, or with no scene playing.
   */
  spot(name: string): ShotPoint | undefined {
    const s = this.runner.scene;
    return s ? this.where({ spot: name }, s) : undefined;
  }

  // ───────── the camera ─────────

  /** A scene's actor or spot, in ground cells. */
  private where(a: ActorId | LookAt, s: SceneDef): ShotPoint | undefined {
    if (a === 'bloombot') return { x: this.host.bot.pose.x, z: this.host.bot.pose.z };
    if (typeof a === 'string') return this.host.sim.keepers.pose(a);
    if ('spot' in a) {
      // a named spot: the Keeper's landmark (other spots: no fixed place yet, so not framed)
      const keeper = sceneKeepers(s)[0];
      if (a.spot === 'landmark' && keeper) {
        const l = this.host.sim.keepers.region(keeper).landmark;
        return { x: l.x + 1, z: l.z + 1 };
      }
      // #981: the Keeper's patch (the tram stop, the market square …): its middle
      if (a.spot === 'patch' && keeper) {
        const p = this.host.sim.keepers.region(keeper).patch;
        return { x: p.x + p.w / 2, z: p.z + p.d / 2 };
      }
      return undefined;
    }
    return { x: a.x + 0.5, z: a.z + 0.5 };
  }

  /** #981: where Bloombot last stepped out to for a scene (it stood on or inside a prop); for tests */
  steppedClear?: { x: number; z: number };

  /** #981: Bloombot on or inside a prop as the scene starts: it steps to the nearest open, level square beside the Keeper. */
  private stepClear(s: SceneDef) {
    const h = this.host;
    const b = h.bot.pose;
    const id = sceneKeepers(s)[0];
    if (b.roofId !== GROUND || !id) return;
    const kp = h.sim.keepers.pose(id);
    // cells → world (the ground layer's own offset, read off Bloombot)
    const [bx, , bz] = h.bot.world();
    const ox = bx - b.x;
    const oz = bz - b.z;
    const at = h.solidAt;
    const inside = (cx: number, cz: number) => {
      if (!at) return false;
      const wx = cx + 0.5 + ox;
      const wz = cz + 0.5 + oz;
      const g = h.camera.ground?.(wx, wz);
      return g !== undefined && at(wx, g + SCENE_KNEE, wz);
    };
    const w = h.bot.walker;
    const walkable = (cx: number, cz: number) => w.walkable(GROUND, cx, cz);
    const cx = Math.floor(b.x);
    const cz = Math.floor(b.z);
    // (a flat decoration, a flower patch, is walked over: only something it stands in or on counts)
    if (walkable(cx, cz) && !inside(cx, cz)) return;
    const to = clearSpotNear(h.sim, walkable, b, kp, inside);
    if (!to) return;
    h.bot.teleport(GROUND, to.x, to.z);
    h.bot.faceToward(kp.x, kp.z);
    this.steppedClear = to;
  }

  /** the last shot the scene camera was asked for, with its target in world space (for tests and the debug panel) */
  lastShot?: SceneShot & { world: { x: number; y: number; z: number }; band: { top: number; bottom: number } };

  private started(s: SceneDef) {
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    h.bot.cancelWalk();
    // toasts wait for the scene to end, then show in the order they came
    h.hud.toasts.hold(true);
    // and the glow a Bloom Pulse left (the gate waited out its flash) clears off the speakers' faces
    h.quietEffects?.();
    if (!this.near(s)) {
      // a journal replay far from its speakers: the camera stays with Bloombot, only the box and the bars come in
      this.box.show(true, rm);
      return;
    }
    this.before = { yaw: cam.heading, zoom: cam.zoomTarget, pitch: cam.pitchGoal };
    // standing on or inside something (a planter that grew on the tile it pulsed): it steps out beside the Keeper first
    this.stepClear(s);
    h.bot.following = false;
    // the box first: the shot is sized to the room above it
    this.box.show(true, rm);
    const framed = s.frame.actors.map((a) => ({ a, p: this.where(a, s) })).filter((q): q is { a: (typeof s.frame.actors)[number]; p: ShotPoint } => !!q.p);
    const look = s.frame.look ? this.where(s.frame.look, s) : undefined;
    // cells → world (the ground layer's own offset, read off Bloombot)
    const [bx, by, bz] = h.bot.world();
    const ox = bx - h.bot.pose.x;
    const oz = bz - h.bot.pose.z;
    // what stands in the way of a camera angle (walls, buildings, hedges, a rise in the ground), over the speakers' feet
    const B = cam.blockers;
    const solid = (x: number, z: number) => Math.max(B?.solid?.(x + ox, z + oz) ?? -Infinity, cam.ground?.(x + ox, z + oz) ?? -Infinity) - by;
    // #981: and the props in front of them (a planter, a stall), not the low ones: a look below knee height is taken
    // at knee height, so a kerb or a drain never turns the shot but anything taller does
    const at = h.solidAt;
    const blocked = at
      ? (x: number, y: number, z: number) => {
          const wx = x + ox;
          const wz = z + oz;
          return at(wx, Math.max(by + y, (cam.ground?.(wx, wz) ?? by) + SCENE_KNEE), wz);
        }
      : undefined;
    // the room above the box at its tallest: a full page (#981: longer lines are read in pages), or its replies
    const band = this.box.band(s.steps.flatMap((st) => (st.kind === 'reply' ? [st.choices.map((c) => c.label)] : [])));
    const shot = sceneShot(
      framed.map((q) => q.p),
      {
        look,
        heading: cam.heading,
        aspect: h.aspect(),
        heights: framed.map((q) => (q.a === 'bloombot' ? ACTOR_HEIGHT.bloombot : ACTOR_HEIGHT.keeper)),
        band,
        minZoom: cam.minZoom,
        maxZoom: cam.maxZoom,
        solid,
        blocked,
      },
    );
    // the shot's height is over their feet
    const x = shot.x + ox;
    const y = by + shot.y;
    const z = shot.z + oz;
    this.lastShot = { ...shot, world: { x, y, z }, band };
    cam.glide(x, y, z, shot.zoom);
    cam.turnTo(shot.yaw, rm);
    cam.pitchGoal = shot.pitch;
    if (rm) {
      // reduced motion: a cut, not a move
      cam.target.set(x, y, z);
      cam.jumpZoom(shot.zoom);
    }
  }

  private ended(s: SceneDef, how: SceneEnd, vars: SceneVars) {
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    const b = this.before;
    this.before = undefined;
    this.box.show(false, rm);
    h.hud.toasts.hold(false);
    h.bot.following = true;
    if (b) {
      cam.turnTo(b.yaw, rm);
      cam.pitchGoal = b.pitch;
      const [bx, by, bz] = h.bot.world();
      cam.glide(bx, by, bz, b.zoom);
      if (rm) {
        cam.target.set(bx, by, bz);
        cam.jumpZoom(b.zoom);
      }
    }
    // the knack a waking Keeper teaches Bloombot comes after its meeting scene, in its own bubble
    if (how !== 'aborted' && vars.knack && vars.keeper) h.sim.bus.emit('keeper.said', { keeperId: vars.keeper, lines: [vars.knack] });
    h.ended?.(s, how);
  }

  // ───────── input while a scene plays ─────────

  /** A key went down during a scene: true when the scene used it (every key but the debug one is the scene's). */
  key(code: string, repeat: boolean): boolean {
    if (!this.runner.playing) return false;
    if (repeat) return true;
    const r = this.runner;
    if (code === 'Escape') return r.skip();
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (digit) return r.chooseByKey(Number(digit[1]) - 1) || true;
    if (code === 'ArrowUp' || code === 'ArrowLeft') return r.focus(-1) || true;
    if (code === 'ArrowDown' || code === 'ArrowRight') return r.focus(1) || true;
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') return r.advance();
    const a = this.host.bindings.actionForCode(code, ['world', 'any']);
    if (a === 'interact' || a === 'pulse') return r.advance();
    if (a === 'up' || a === 'left') return r.focus(-1) || true;
    if (a === 'down' || a === 'right') return r.focus(1) || true;
    if (a === 'debug') return false;
    return true;
  }

  /** A pad button during a scene: A moves on (or picks), B skips, the d-pad moves the reply. Menu is the menu's. */
  pad(i: number): boolean {
    if (!this.runner.playing) return false;
    const r = this.runner;
    if (i === 9) return false;
    if (i === 1) return r.skip();
    if (i === 12 || i === 14) return r.focus(-1) || true;
    if (i === 13 || i === 15) return r.focus(1) || true;
    const a = this.host.bindings.actionForButton(i, ['world', 'any']);
    if (i === 0 || a === 'interact' || a === 'pulse') return r.advance();
    return true;
  }
}
