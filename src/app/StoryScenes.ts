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
import { EXPLORE, type CameraController } from '../rendering/CameraController';
import type { SpeechBubble } from '../ui/OldCityPanel';
import { GROUND } from '../core/GameState';
import { regionOfCell } from '../core/OldCityLayout';
import { trActive } from '../gameplay/Transitions';
import { KEEPER_CARDS, KEEPER_HELP } from '../data/keepers';
import { MATERIALS } from '../data/salvage';
import { ATLAS_YARD, FERN_FRAME, FERN_LAWN, GABLE_OVERLOOK, SCENES, TIDE_WATER, TOCK_FLOWER } from '../data/scenes';
import { faceDir, liftDoor, ROOF_TOWER } from '../data/spireTowers';
import { MAIN_SCENE_HINTS } from '../data/scenesMain';
import { PAGES } from '../data/journal';
import { pagePicture } from '../ui/pagePictures';
import { MemorySceneMemory, SCENE_NEAR_TILES, SceneRunner, sceneBlocker, sceneKeepers, TEXT_SPEEDS, type SceneBlocker, type SceneEnd, type SceneGateState, type TextSpeed } from '../story/SceneRunner';
import { castScene } from '../story/SceneRunner';
import { giftWords, type ActorId, type BeatShot, type LookAt, type SceneDef, type SceneMemory, type ScenePerformer, type SceneVars, type SceneVoice, type Speaker } from '../story/SceneTypes';
import { INTRO_PANELS_ID, INTRO_WORLD_ID } from '../data/scenesIntro';
import { FIRST_PAGE } from '../data/journal';
import { IntroScreen } from '../ui/IntroScreen';
import { FOUNTAIN_MID, gatherSpots, nearBy, pickGuide } from '../story/SceneCast';
import { nearestTurn, sceneShot, type SceneShot, type ShotOptions, type ShotPoint } from '../story/SceneCamera';
import { ITEM_SHOT, itemView } from '../data/sceneItems';

/** #981: is a look the scene's landmark (kept in frame up its height)? */
function isLandmarkLook(l: unknown): boolean {
  return !!l && typeof l === 'object' && 'spot' in l && (l as { spot: unknown }).spot === 'landmark';
}

/** #981: how high up a scene's landmark the camera keeps in frame where an angle allows (world units: the Clock Tower's face) */
export const LANDMARK_SHOWN_UP = 2.6;

/** #981: how near a Keeper comes to the square it waits on beside a scene's meeting spot (the plaza's flower) */
export const MEET_STOP_TILES = 0.4;

/**
 * #981: how far from a scene's meeting spot Bloombot may be for the scene to start (it walks over as its first beat):
 * the far side of the nursery beds is about 10 squares from Fern's cold frame
 */
export const MEET_REACH_TILES = 12;

/** #981: a Keeper is at a scene's meeting spot within this many tiles of it (on a square beside it) */
export const MEET_BESIDE_TILES = 2;

/** #982: how steeply a beat's wide shot looks down (degrees): over a whole basin; and a look at a spot alone */
export const SCENE_WIDE_PITCH = 34;
export const SCENE_ALONE_PITCH = 14;
/** #981: how near its landmark a Keeper's pond is to be the one a line means ("the little pond over there"), in tiles */
export const POND_NEAR = 14;
import { SceneBox } from '../ui/SceneBox';

/** How tall the speakers stand, feet to the top of the head (world units), for the scene's shot. */
export const ACTOR_HEIGHT = { bloombot: 0.9, keeper: 1.3 };
/** #981: how high over the ground a prop must stand to turn the scene camera aside (about a Keeper's knee) */
export const SCENE_KNEE = 0.35;
/**
 * #980: the intro's hold to skip: a key, a button or the mouse held this long (seconds) skips the whole intro; the
 * pill starts to fill after `after`, so a tap never flashes it.
 */
export const INTRO_HOLD = { seconds: 1.1, after: 0.2 };
/** #980: after the intro, how long the HUD stays away for the first page's scene to start (seconds) */
export const INTRO_HUD_WAIT = 4;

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
  gate(): Omit<SceneGateState, 'far' | 'restoring' | 'daylight'>;
  /** the screen's width over its height */
  aspect(): number;
  /**
   * #1058 review: a box is drawn round this ground square (a street tree's raised planter, an orchard box on the
   * market square): walkable, but not a place to stand for a scene
   */
  boxedAt?(cx: number, cz: number): boolean;
  /** the soft glows round goal spots clear away (the waymark's Bloom Pulse) */
  quietEffects?(): void;
  /** #981: is a world point inside something drawn solid there (props, decorations, machines, buildings)? */
  solidAt?(x: number, y: number, z: number): boolean;
  /** #981: is a region's clearing still rolling across it on screen (its landmark just woke)? */
  clearing?(region: string): boolean;
  /** the scene ended: save, so a played scene stays played */
  ended?(scene: SceneDef, how: SceneEnd): void;
  /** #982: a scene's world cue (the basin filling, ivy up the lamp posts): the game shows it happening */
  cue?(cue: string, scene: SceneDef, replay: boolean): void;
  /** #982: a scene with world cues ended (however it ended): the game snaps the world to how it should be now */
  settle?(scene: SceneDef): void;
  /**
   * #971: a keepsake in someone's hands as it is handed over (StoryActors.heldItem): where it is (world), who holds it
   * and the way they face. The camera comes in close on it.
   */
  heldItem?(): { holder: string; at: { x: number; y: number; z: number }; rest: { x: number; y: number; z: number }; front: { x: number; z: number }; head?: { x: number; y: number; z: number } } | undefined;
  /** #980: the maker's recorded lines */
  voice?: SceneVoice;
  /** #980: the intro is over (played to its end or skipped, not a replay): Bloombot reads the first page */
  introOver?(): void;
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
      // (#981: on its level, half a level either way: a Keeper on a ramp, Gable on the Terraces, has the levels round it)
      if (!t || t.occupantId || Math.abs((t.level ?? 0) - level) > 0.5 || !walkable(cx, cz) || inside(cx, cz)) continue;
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
  /** #980: the intro's panels, subtitles and hold to skip */
  readonly intro: IntroScreen;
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
      onStart: (s, replay) => this.started(s, !!replay),
      onEnd: (s, how, vars, replay) => this.ended(s, how, vars, !!replay),
      onShot: (shot, s) => this.shotFor(shot, s),
      onCue: (cue, s, replay) => this.host.cue?.(cue, s, replay),
      cast: (s) => this.cast(s),
      voice: host.voice,
      subtitles: (text) => this.intro.subtitles(text),
    });
    this.intro = new IntroScreen(host.hud.root, {
      advance: () => this.runner.scene?.intro && this.runner.advance(),
      press: (down) => (this.mouseHeld = down && !!this.runner.scene?.intro),
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouseHeld = false;
    });
    this.box = new SceneBox(host.hud.root, {
      name: (sp) => this.name(sp),
      picture: (page) => (PAGES[page]?.picture ? pagePicture(PAGES[page].picture!) : undefined),
      pageOpen: (page) => host.hud.backpack.pageShown === page,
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

  /**
   * #982: does reading this journal page play a scene (waiting to start, or playing now)? Then the scene shows the
   * page, and the journal doesn't open over it.
   */
  pageScene(page: string): boolean {
    const hit = (id: string) => {
      const t = this.runner.def(id)?.trigger;
      return t?.on === 'page.read' && t.page === page;
    };
    if (this.runner.scene && hit(this.runner.scene.id)) return true;
    return this.memory.pending().some((p) => hit(p.id) && !this.memory.hasPlayed(p.id));
  }

  /** #982: is this scene still to play (waiting for its turn, or playing now)? */
  due(id: string): boolean {
    return this.runner.scene?.id === id || this.memory.pending().some((p) => p.id === id && !this.memory.hasPlayed(id));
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
      this.gather();
    }
    this.runner.update(dt);
    this.updateIntro(dt);
    this.keepOnMover();
    this.frameItem(dt);
    this.callOver();
    this.box.render(this.runner.view);
    this.intro.render(this.runner.view);
  }

  /** #981: Keepers hurrying over to Bloombot for a scene waiting on them */
  private called = new Set<string>();

  /**
   * #981: a Keeper's patch and landmark lie out past where it wanders. When one of those scenes waits only because
   * its Keeper is far off, and Bloombot is in that Keeper's region, the Keeper hurries over to Bloombot and the
   * scene plays where it happened. Once it has played (or Bloombot leaves the region) the Keeper strolls home. Any
   * scene that meets at a spot (Fern's friends scene, by the cold frame at the beds) calls its Keeper over there too.
   */
  private callOver() {
    const k = this.host.sim.keepers;
    const want = new Set<string>();
    const w = this.runner.waitingOn;
    // waiting on the Keeper, or on the change still showing, or on the landmark's waking cinematic (it comes over
    // meanwhile, so the scene can start soon after)
    const s = w?.blocker === 'far' || w?.blocker === 'restoring' || w?.blocker === 'cinematic' ? this.runner.def(w.id) : undefined;
    const b = this.host.bot.pose;
    if (s && (s.trigger.on === 'keeper.patch' || s.trigger.on === 'landmark.woke' || !!s.frame.meet) && b.roofId === GROUND) {
      for (const id of sceneKeepers(s)) {
        if (!k.visible(id) || regionOfCell(Math.floor(b.x), Math.floor(b.z))?.id !== k.def(id).region) continue;
        const p = k.pose(id);
        if (Math.hypot(p.x - b.x, p.z - b.z) > KEEPER_HELP.visitReach) continue;
        want.add(id);
        const meet = this.meetAt(s);
        // (meeting at a spot: on the square the scene names, else beside it across from Bloombot, so it stands between
        // them in the shot)
        const named = meet && s.frame.meetKeeper ? this.where(s.frame.meetKeeper, s) : undefined;
        const side = named ?? (meet && this.meetSide(meet, b));
        if (side) k.comeTo(id, side, MEET_STOP_TILES);
        else k.comeTo(id, { x: b.x, z: b.z });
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

  /** #981: the spot a scene meets at (its frame's `meet`: the plaza's flower), if it names one and it can be placed */
  meetAt(s: SceneDef): ShotPoint | undefined {
    return s.frame.meet ? this.where(s.frame.meet, s) : undefined;
  }

  /**
   * #981: the square beside a meeting spot a Keeper waits on (its middle): of the four beside it that are open and on its
   * level, the one furthest from Bloombot (it walks up on the near side, the spot between them)
   */
  meetSide(m: ShotPoint, b: { x: number; z: number }): ShotPoint | undefined {
    const g = this.host.sim.grid;
    const mx = Math.floor(m.x);
    const mz = Math.floor(m.z);
    const level = g.peek(GROUND, mx, mz)?.level ?? 0;
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dz]) => ({ x: mx + dx + 0.5, z: mz + dz + 0.5 }))
      .filter((c) => {
        const t = g.peek(GROUND, Math.floor(c.x), Math.floor(c.z));
        return !!t && this.host.bot.walker.walkable(GROUND, Math.floor(c.x), Math.floor(c.z)) && Math.abs((t.level ?? 0) - level) <= 0.5;
      })
      .sort((p, q) => Math.hypot(q.x - b.x, q.z - b.z) - Math.hypot(p.x - b.x, p.z - b.z));
    return sides[0];
  }

  /** The game is leaving (quit to the title): the scene stops where it is and stays queued. */
  abort() {
    this.runner.abort();
  }

  /** What is keeping a scene from starting now (undefined: nothing). */
  blocker(s: SceneDef): SceneBlocker | undefined {
    return sceneBlocker({ ...this.host.gate(), daylight: this.daylight(s), far: !this.near(s) || !this.gatheredFor(s), restoring: this.restoring(s) });
  }

  /**
   * #981: a scene that plays at dusk (Vega's glow-worms, script 46) waits through the day: from the start of dusk to
   * dawn it may play (Clock.dusky). The Keeper waits at home meanwhile (it only hurries over for a scene kept back by
   * nothing but distance).
   */
  daylight(s: SceneDef): boolean {
    return !!s.frame.dusk && !this.host.sim.clock.dusky();
  }

  /** #982: a gathering scene's Keepers have all got to their spots by the fountain (a replay doesn't wait for them) */
  private gatheredFor(s: SceneDef): boolean {
    if (!s.gather || this.memory.hasPlayed(s.id)) return true;
    const k = this.host.sim.keepers;
    return sceneKeepers(s).every((id) => k.step(id) === 'asleep' || k.arrived(id));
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
    // #982: a ring round the fountain is near when Bloombot is at the fountain (its far side is wider than near)
    const ring = s.gather === 'ring';
    if (ring && Math.hypot(FOUNTAIN_MID.x - b.x, FOUNTAIN_MID.z - b.z) > SCENE_NEAR_TILES) return false;
    // #981: a scene that meets at a spot (Fern's cold frame, a few squares off the beds Bloombot has just pulsed): the
    // Keeper waits there, and Bloombot walks over as the scene's first beat, so it need only be in walking reach of it
    const meet = this.meetAt(s);
    if (meet && Math.hypot(meet.x - b.x, meet.z - b.z) > MEET_REACH_TILES) return false;
    return ks.every((id) => {
      if (!this.host.sim.keepers.visible(id)) return false;
      // #981: hurrying over: the scene starts once it is beside Bloombot, not as it comes into reach
      if (this.host.sim.keepers.onTheWay(id)) return false;
      const p = this.host.sim.keepers.pose(id);
      // (meeting at a spot: there beside it, not only near it: it was called over from home)
      if (meet) return Math.hypot(p.x - meet.x, p.z - meet.z) <= MEET_BESIDE_TILES;
      const from = ring ? FOUNTAIN_MID : b;
      return Math.hypot(p.x - from.x, p.z - from.z) <= SCENE_NEAR_TILES;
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
      if (at && nearBy(t, at, b)) this.runner.trigger(t, t.keeper ? { keeper: t.keeper } : {});
    }
  }

  /**
   * #982: the words a scene fills in when it triggers: its guide, the first of its `guide` Keepers Bloombot woke (in
   * the order their meeting scenes played; an older save's order is the list's own). No guide awake: none.
   */
  cast(s: SceneDef): SceneVars {
    if (!s.guide) return {};
    const k = this.host.sim.keepers;
    const mem = this.memory as SceneMemory & { played?(): readonly string[] };
    const g = pickGuide(s.guide, (id) => k.step(id) !== 'asleep', mem.played?.() ?? []);
    return g ? { guide: g } : {};
  }

  /** the Keepers walking to the fountain for a scene waiting to play (or the one playing), by scene id */
  private gathered = new Map<string, string[]>();

  /**
   * #982: a scene that brings its Keepers to the fountain (`gather`): while it waits to play, they walk there (the
   * guide from the edge of the park on its side) or stand round it; once it has played (or was skipped) they walk
   * home. Not saved: after a reload a waiting scene sends them again.
   */
  private gather() {
    const k = this.host.sim.keepers;
    const live = new Set<string>();
    const now = this.runner.scene;
    const waiting = this.memory.pending().filter((p) => !this.memory.hasPlayed(p.id));
    for (const w of [...waiting, ...(now ? [{ id: now.id, vars: {} as SceneVars }] : [])]) {
      const def = this.runner.def(w.id);
      if (!def?.gather) continue;
      live.add(w.id);
      if (this.gathered.has(w.id)) continue;
      const s = now?.id === w.id ? now : castScene(def, w.vars);
      const ids = s.frame.actors.filter((a) => a !== 'bloombot' && k.step(a) !== 'asleep');
      const spots = gatherSpots(def.gather, ids, (id) => k.def(id).region, (id) => k.def(id));
      // the guide walks in through its gap; the ring is already standing round the fountain (the panel was open)
      for (const sp of spots) k.visit(sp.id, sp.stand, def.gather === 'walkUp' ? sp.from : sp.stand, sp.from);
      this.gathered.set(w.id, ids);
    }
    for (const [id, ids] of this.gathered) {
      if (live.has(id)) continue;
      this.gathered.delete(id);
      for (const kid of ids) k.leave(kid);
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
      // #981: the flower in the middle of Clock Plaza (Tock's, scenes 30 and 32): its cell's middle
      if (a.spot === 'flower' && keeper === TOCK_FLOWER.keeper) return { x: TOCK_FLOWER.x + 0.5, z: TOCK_FLOWER.z + 0.5 };
      // #985: the channel beside the Sea Lock's gates, where the sea comes in (Tide's "The water can do what it likes now")
      if (a.spot === 'lockWater' && keeper === TIDE_WATER.keeper) return { x: TIDE_WATER.x + 0.5, z: TIDE_WATER.z + 0.5 };
      if (a.spot === 'overlook' && keeper === GABLE_OVERLOOK.keeper) return { x: GABLE_OVERLOOK.x + 0.5, z: GABLE_OVERLOOK.z + 0.5 };
      // #981: Fern's cold frame, beside them (the pane Bloombot taps, where the bee gets in): its square's middle
      if (a.spot === 'coldframe' && keeper === FERN_FRAME.keeper) return { x: FERN_FRAME.x + 0.5, z: FERN_FRAME.z + 0.5 };
      // (and the bed square on its far side, west, where Fern stands in their friends scene: the beds round them)
      if (a.spot === 'bedside' && keeper === FERN_FRAME.keeper) return { x: FERN_FRAME.x - 0.5, z: FERN_FRAME.z + 0.5 };
      // (and on its east side, where Bloombot stands to lift the terrarium's lid: nothing between it and the camera)
      if (a.spot === 'frameEast' && keeper === FERN_FRAME.keeper) return { x: FERN_FRAME.x + 1.5, z: FERN_FRAME.z + 0.5 };
      // #981: the lawn below the Great Greenhouse, where its scene plays (on the plinth at its door Fern is half hidden)
      if (a.spot === 'lawn' && keeper === FERN_LAWN.keeper) return { x: FERN_LAWN.x + 0.5, z: FERN_LAWN.z + 0.5 };
      if (a.spot === 'lawnFern' && keeper === FERN_LAWN.keeper) return { x: FERN_LAWN.fern[0] + 0.5, z: FERN_LAWN.fern[1] + 0.5 };
      if (a.spot === 'lawnBloombot' && keeper === FERN_LAWN.keeper) return { x: FERN_LAWN.bloombot[0] + 0.5, z: FERN_LAWN.bloombot[1] + 0.5 };
      // #981: the square of the Keeper's patch nearest them (the grass Vega bends to, the glow-worms in it)
      if (a.spot === 'grass' && keeper) {
        const p = this.host.sim.keepers.region(keeper).patch;
        const kp = this.host.sim.keepers.pose(keeper);
        const x = Math.min(p.x + p.w - 1, Math.max(p.x, Math.floor(kp.x)));
        const z = Math.min(p.z + p.d - 1, Math.max(p.z, Math.floor(kp.z)));
        return { x: x + 0.5, z: z + 0.5 };
      }
      // #981: the ground at the Keeper's feet, on Bloombot's side of them (Vega's "Look down at the grass")
      if (a.spot === 'feet' && keeper) {
        const kp = this.host.sim.keepers.pose(keeper);
        const b = this.host.bot.pose;
        return { x: kp.x + (b.x - kp.x) * 0.3 - 0.5, z: kp.z + (b.z - kp.z) * 0.3 - 0.5 };
      }
      // #981: the Keeper's pond nearest its landmark, within POND_NEAR tiles (Moss's "little pond over there", where the
      // shears went): its middle; none that near, no spot (the look stays on the speaker)
      if (a.spot === 'pond' && keeper) {
        const r = this.host.sim.keepers.region(keeper);
        const l = r.landmark;
        const mid = (p: { x: number; z: number; w: number; d: number }) => ({ x: p.x + p.w / 2, z: p.z + p.d / 2 });
        const near = (r.ponds ?? []).map(mid).sort((p, q) => Math.hypot(p.x - l.x, p.z - l.z) - Math.hypot(q.x - l.x, q.z - l.z))[0];
        return near && Math.hypot(near.x - l.x, near.z - l.z) <= POND_NEAR ? near : undefined;
      }
      // #981: the Keeper's garden pond, the one nearest its home (Fern's, by their garden): its middle
      if (a.spot === 'garden' && keeper) {
        const r = this.host.sim.keepers.region(keeper);
        const d = this.host.sim.keepers.def(keeper);
        const mid = (p: { x: number; z: number; w: number; d: number }) => ({ x: p.x + p.w / 2, z: p.z + p.d / 2 });
        return (r.ponds ?? []).map(mid).sort((p, q) => Math.hypot(p.x - d.x, p.z - d.z) - Math.hypot(q.x - d.x, q.z - d.z))[0];
      }
      // #981: Atlas's yard on the avenue (data/scenes ATLAS_YARD): the fallen block, the kerb and the old bench
      if (keeper === ATLAS_YARD.keeper) {
        const Y = ATLAS_YARD;
        const mid = (c: { x: number; z: number }) => ({ x: c.x + 0.5, z: c.z + 0.5 });
        if (a.spot === 'block') return mid(Y.block);
        if (a.spot === 'kerb') return { ...Y.kerb.seat };
        if (a.spot === 'kerbFront') return mid(Y.kerb.front);
        if (a.spot === 'bench') return { x: Y.bench.x + 0.5, z: (Y.bench.z0 + Y.bench.z1 + 1) / 2 };
        if (a.spot === 'benchAtlas') return mid(Y.bench.atlasFront);
        if (a.spot === 'benchAtlasSeat') return { ...Y.bench.atlas };
        if (a.spot === 'benchBot') return { ...Y.bench.bot };
        if (a.spot === 'benchBotFront') return mid(Y.bench.botFront);
        // Spire Heights' towers (data/spireTowers): the Glass Tower, the one Bloombot can ride up; and its lift's door
        if (a.spot === 'towers') return { x: ROOF_TOWER.x + ROOF_TOWER.w / 2, z: ROOF_TOWER.z + ROOF_TOWER.d / 2 };
        if (a.spot === 'lift') {
          const door = liftDoor(ROOF_TOWER);
          const f = faceDir(ROOF_TOWER);
          // (just out from its door: the foot of the shaft, where the car comes down)
          return { x: door.x + f.x * 0.3, z: door.z + f.z * 0.3 };
        }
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
    // (#1058 review: a street tree's or an orchard box's square is walkable, but a box is drawn round it: never a scene spot)
    const walkable = (cx: number, cz: number) => w.walkable(GROUND, cx, cz) && !h.boxedAt?.(cx, cz);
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
  lastShot?: SceneShot & { world: { x: number; y: number; z: number }; band: { top: number; bottom: number }; trace?: ShotOptions['trace'] };

  private started(s: SceneDef, replay = false) {
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    this.replaying = replay;
    this.holdT = 0;
    if (s.intro) {
      // #980: the intro: its own screen and its shots' own camera; the HUD stays away
      h.bot.cancelWalk();
      h.hud.toasts.hold(true);
      h.quietEffects?.();
      this.introHud(true);
      this.intro.show(true, rm);
      return;
    }
    // (the first page's scene takes over from the intro: the HUD is the scene's now)
    this.introHud(false);
    h.bot.cancelWalk();
    // toasts wait for the scene to end, then show in the order they came
    h.hud.toasts.hold(true);
    // and the glow a Bloom Pulse left (the gate waited out its flash) clears off the speakers' faces
    h.quietEffects?.();
    // a journal replay far from its speakers plays as a memory: Bloombot is shown with them where it played
    if (replay && !this.near(s)) this.toMemory(s);
    if (!this.near(s)) {
      // a journal replay whose speakers can't be shown (one not about): the camera stays with Bloombot, only the box
      // and the bars come in
      this.box.show(true, rm);
      return;
    }
    this.before = { yaw: cam.heading, zoom: cam.zoomTarget, pitch: cam.pitchGoal };
    // standing on or inside something (a planter that grew on the tile it pulsed): it steps out beside the Keeper first
    this.stepClear(s);
    h.bot.following = false;
    // the box first: the shot is sized to the room above it
    this.box.show(true, rm);
    this.frameShot(s);
  }

  /**
   * #1086 (the owner's pick, 21 Dec 2026): Watch again far from the scene's speakers plays it as a memory. Bloombot
   * is framed beside them where the scene first played, then put back where it was when the scene ends. Where it
   * stood before, while the memory plays.
   */
  memoryFrom?: { roofId: string; x: number; z: number; facing: number };
  private toMemory(s: SceneDef) {
    const h = this.host;
    const ks = sceneKeepers(s);
    if (!ks.length || !ks.every((id) => h.sim.keepers.visible(id))) return;
    const kp = h.sim.keepers.pose(ks[0]);
    // where it played: round the fountain (a gathering), at its meeting spot, or beside its Keeper
    const at = s.gather === 'ring' ? FOUNTAIN_MID : (this.meetAt(s) ?? kp);
    const w = h.bot.walker;
    const walkable = (cx: number, cz: number) => w.walkable(GROUND, cx, cz) && !h.boxedAt?.(cx, cz);
    const to = clearSpotNear(h.sim, walkable, at, at);
    if (!to) return;
    const b = h.bot.pose;
    this.memoryFrom = { roofId: b.roofId, x: b.x, z: b.z, facing: b.facing };
    h.bot.teleport(GROUND, to.x, to.z);
    h.bot.turner.snap(Math.atan2(kp.x - to.x, kp.z - to.z));
    // a cut there, not a glide across the island: the camera behind Bloombot, looking past it at the Keeper, as if it
    // had walked up to them (the heading a live scene starts from), so the scene's shot finds the Keeper's face
    const [x, y, z] = h.bot.world();
    h.camera.target.set(x, y, z);
    h.camera.turnTo(nearestTurn(h.camera.heading, (Math.atan2(to.x - kp.x, to.z - kp.z) * 180) / Math.PI), true);
    if (!this.near(s)) this.backFromMemory();
  }

  /** the memory is over: Bloombot back where it stood, facing the way it faced, and the camera with it at once */
  private backFromMemory() {
    const m = this.memoryFrom;
    if (!m) return;
    this.memoryFrom = undefined;
    const h = this.host;
    h.bot.teleport(m.roofId, m.x, m.z);
    h.bot.turner.snap(m.facing);
    const [x, y, z] = h.bot.world();
    h.camera.target.set(x, y, z);
  }

  /** whether the scene playing took the camera (its speakers were near when it started) */
  private get framing(): boolean {
    return !!this.before;
  }

  /** #982: a beat's camera: the beat's own shot, or back to the scene's frame after one */
  private beatShot?: BeatShot;
  private shotFor(shot: BeatShot | undefined, s: SceneDef) {
    if (shot === this.beatShot) return;
    const had = this.beatShot;
    this.beatShot = shot;
    this.lens(shot?.close?.lens);
    const place = !!shot && (!!shot.wide || !!shot.alone);
    if (!this.framing) {
      // a replay far from its speakers keeps the camera on Bloombot, but a shot of a place (the basin, the causeway)
      // shows wherever Bloombot is: the camera goes there for the beat, then back to Bloombot
      if (!place) return;
      this.before = { yaw: this.host.camera.heading, zoom: this.host.camera.zoomTarget, pitch: this.host.camera.pitchGoal };
      this.host.bot.following = false;
      this.shotOnly = true;
      this.wideShot(shot!, s);
      return;
    }
    if (shot && (place || !this.shotOnly)) this.wideShot(shot, s);
    else if (had && this.shotOnly) this.giveBack();
    else if (had) this.frameShot(s);
  }

  /** the camera was taken only for a beat's shot of a place: back to following Bloombot as it was */
  private shotOnly = false;

  /** The camera goes back to how it was before the scene took it (or the beat's shot did). */
  private giveBack() {
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    const b = this.before;
    this.before = undefined;
    this.shotOnly = false;
    h.bot.following = true;
    if (!b) return;
    cam.turnTo(b.yaw, rm);
    cam.pitchGoal = b.pitch;
    const [bx, by, bz] = h.bot.world();
    cam.glide(bx, by, bz, b.zoom);
    if (rm) {
      cam.target.set(bx, by, bz);
      cam.jumpZoom(b.zoom);
    }
  }

  /** #982: the lens a close shot put on (undefined: none), and the one it took off, to give back */
  private lensOn?: number;
  private lensBefore?: number;
  private lens(fov: number | undefined) {
    const cam = this.host.camera;
    if (fov === this.lensOn) return;
    if (this.lensOn === undefined) this.lensBefore = cam.fovOverride;
    this.lensOn = fov;
    cam.fovOverride = fov ?? this.lensBefore;
  }

  /**
   * #982: the floor a place shot frames from: the ground at the spot it frames (#981), or for a shot of Bloombot, the
   * height it stood at when the shot began (it follows it across, not up and down)
   */
  private floorY = 0;

  /** #982: a close shot that follows Bloombot keeps it in the middle as it moves (a frame behind, like a hand-held camera) */
  private keepOnMover() {
    // a walk or a move (a climb, a hop) sets the camera following Bloombot again (from the bot's own update, after
    // this one): while a scene has the camera, it takes it back and puts its shot back
    const s = this.runner.scene;
    if (this.before && this.host.bot.following && s) {
      this.host.bot.following = false;
      if (this.beatShot) this.wideShot(this.beatShot, s, true);
      else if (!this.shotOnly) this.frameShot(s);
    }
    const c = this.beatShot?.close;
    if (!c?.follow || !this.before) return;
    const [bx, , bz] = this.host.bot.world();
    this.host.camera.glide(bx, this.floorY + c.height - EXPLORE.pivot, bz);
  }

  /** #982: a beat's shot: `look` behind the speakers, or pulled well back over it (`wide`), or it alone (`alone`) */
  private wideShot(shot: BeatShot, s: SceneDef, again = false) {
    const look = this.where(shot.look, s);
    if (!look) return;
    if (!shot.wide && !shot.alone) {
      this.frameShot(s, look, isLandmarkLook(shot.look));
      return;
    }
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    const b = h.bot.pose;
    const [bx, by, bz] = h.bot.world();
    const ox = bx - b.x;
    const oz = bz - b.z;
    // the camera stands behind Bloombot (or behind where it stands, for a look at the spot alone), looking out at it
    const yaw = shot.alone && shot.from !== undefined ? shot.from : (Math.atan2(b.x - look.x, b.z - look.z) * 180) / Math.PI;
    const tx = shot.alone ? look.x : (look.x + b.x) / 2;
    const tz = shot.alone ? look.z : (look.z + b.z) / 2;
    const zoom = shot.wide ? cam.minZoom : Math.min(cam.maxZoom, cam.minZoom * (shot.closer ?? 1.6));
    // a close shot looks at a height over where Bloombot stands (the boom's pivot already lifts the look point)
    const c = shot.alone ? shot.close : undefined;
    // the height it frames from: the ground at what it frames (#981: a spot on another level than Bloombot, the
    // Glass Tower's lift below the Spire's terrace, is framed on its own ground, not Bloombot's); a shot of Bloombot
    // itself keeps the floor it stood on (put back mid-move, a climb or a glide is framed from where it began)
    if (!again) this.floorY = shot.look === 'bloombot' ? by : (cam.ground?.(tx + ox, tz + oz) ?? by);
    const ty = this.floorY + (c ? c.height - EXPLORE.pivot : 0);
    cam.glide(tx + ox, ty, tz + oz, zoom);
    cam.turnTo(nearestTurn(cam.heading, yaw), rm);
    cam.pitchGoal = c ? c.pitch : shot.wide ? SCENE_WIDE_PITCH : SCENE_ALONE_PITCH;
    if (rm) {
      cam.target.set(tx + ox, ty, tz + oz);
      cam.jumpZoom(zoom);
    }
  }

  /** #971: who holds the keepsake the camera came in on (undefined: no close look at one) */
  private itemOn?: string;

  /** #981: is the camera on a beat's own shot of a place (Fern's open panes), not on the speakers (tests) */
  get placeShotOn(): boolean {
    return !!this.beatShot && (!!this.beatShot.wide || !!this.beatShot.alone);
  }

  /** #971: is the camera in close on a keepsake being handed over (tests and review shots)? */
  get itemShotOn(): boolean {
    return this.itemOn !== undefined;
  }

  /**
   * #971: a keepsake handed over (the tram sign Pylon gives): while it is in someone's hands the camera comes in close
   * on it from in front of them, and swings round to the new holder as it is passed over; once it is put away the
   * camera goes back to the beat's shot. The lens narrows as the camera gets there (reduced motion: at once) until the
   * frame is ITEM_SHOT.view tall at the keepsake, however far the boom ended up (walls pull it in), so its face reads
   * the same either way.
   */
  private frameItem(dt: number) {
    const s = this.runner.scene;
    // (#981: a beat's own shot of a place or of one actor (Bloombot lifting the terrarium's lid, the greenhouse up
    // behind) is what that beat shows: the close look at the keepsake waits until it is over)
    const placeShot = !!this.beatShot && (!!this.beatShot.wide || !!this.beatShot.alone);
    const it = s && this.framing && !this.shotOnly && !placeShot ? this.host.heldItem?.() : undefined;
    if (!it) {
      if (this.itemOn === undefined) return;
      this.itemOn = undefined;
      this.zoomCap(undefined);
      this.lens(this.beatShot?.close?.lens);
      if (s && this.framing) {
        if (this.beatShot) this.wideShot(this.beatShot, s, true);
        else this.frameShot(s);
      }
      return;
    }
    const cam = this.host.camera;
    const rm = !!this.host.settings().reducedMotion;
    if (it.holder !== this.itemOn) {
      this.itemOn = it.holder;
      this.itemShot(it, rm);
    }
    // the camera keeps the keepsake a little over the frame's middle (above the conversation box) as the hands move
    // and as it is passed across (it looks at its target raised by the pivot)
    // #981: the frame tall enough that the holder's head shows too, over a thing held low (Fern's little tin)
    const view = itemView(it.at.y, it.head?.y);
    const x = it.at.x;
    const y = it.at.y - view * ITEM_SHOT.above - EXPLORE.pivot;
    const z = it.at.z;
    cam.glide(x, y, z, this.itemZoom);
    if (rm) cam.target.set(x, y, z);
    const c = cam.entity.getPosition();
    const d = Math.max(0.3, Math.hypot(c.x - it.at.x, c.y - it.at.y, c.z - it.at.z));
    const want = (2 * Math.atan(view / 2 / d) * 180) / Math.PI;
    const now = this.lensOn ?? cam.fovOverride ?? EXPLORE.fov;
    const k = rm ? 1 : 1 - Math.exp(-dt * ITEM_SHOT.lensRate);
    this.lens(now + (want - now) * k);
  }

  /** #971: the chase camera's zoom for a close look at a keepsake (a boom ITEM_SHOT.boom long) */
  private get itemZoom(): number {
    return ((3.2 * 3.2) / ITEM_SHOT.boom) * EXPLORE.boom;
  }

  /** #971: the camera's closest zoom before a close look at a keepsake raised it (put back after) */
  private zoomCapBefore?: number;

  /**
   * #971: lets the chase camera's boom come in to `zoom` for a close look at a keepsake (its usual closest is a long
   * way out for a scene), or (undefined) puts its closest zoom back.
   */
  private zoomCap(zoom: number | undefined) {
    const cam = this.host.camera;
    if (zoom === undefined) {
      if (this.zoomCapBefore !== undefined) cam.maxZoom = this.zoomCapBefore;
      if (this.footingBefore !== undefined) cam.clearFooting = this.footingBefore;
      this.zoomCapBefore = this.footingBefore = undefined;
      return;
    }
    this.zoomCapBefore ??= cam.maxZoom;
    cam.maxZoom = Math.max(this.zoomCapBefore, zoom);
    // the camera looks at the keepsake, not at Bloombot's feet: it doesn't tilt down to keep them in view
    this.footingBefore ??= cam.clearFooting;
    cam.clearFooting = false;
  }
  private footingBefore?: boolean;

  /**
   * #971: the close look at a keepsake in someone's hands (see frameItem): the side the camera looks from, worked out
   * from where the keepsake ends up in the holder's hands (`rest`: it may still be on its way across from the giver's).
   */
  private itemShot(it: { holder: string; rest: { x: number; y: number; z: number }; front: { x: number; z: number } }, rm: boolean) {
    const h = this.host;
    const cam = h.camera;
    const face = (Math.atan2(it.front.x, it.front.z) * 180) / Math.PI;
    // a short boom (the other speaker, standing in front of the holder, is then off to the side of the view)
    const boom = ITEM_SHOT.boom;
    const zoom = this.itemZoom;
    this.zoomCap(zoom);
    const pitch = it.holder === 'bloombot' ? ITEM_SHOT.botPitch : ITEM_SHOT.pitch;
    const p = (pitch * Math.PI) / 180;
    // nothing between the camera and the keepsake: no wall, rise or building, and no prop taller than a knee
    const at = h.solidAt;
    const o = it.rest;
    const clear = (yaw: number) => {
      const y = (yaw * Math.PI) / 180;
      for (let k = 0.2; k <= 1.001; k += 0.05) {
        const x = o.x + Math.sin(y) * Math.cos(p) * boom * k;
        const z = o.z + Math.cos(y) * Math.cos(p) * boom * k;
        const cy = o.y + Math.sin(p) * boom * k;
        const top = Math.max(cam.blockers?.solid?.(x, z) ?? -Infinity, cam.ground?.(x, z) ?? -Infinity);
        if (top > cy - 0.2) return false;
        if (at && at(x, Math.max(cy, (cam.ground?.(x, z) ?? cy) + SCENE_KNEE), z)) return false;
      }
      return true;
    };
    // from in front of the holder, round to one side: the side nearer the view now first (the shorter swing); then the
    // other side, then further round, if something stands in the way
    const tries: number[] = [];
    for (const off of [ITEM_SHOT.off, ITEM_SHOT.off + 15, ITEM_SHOT.off - 15, ITEM_SHOT.off + 30]) {
      const pair = [face + off, face - off].sort((a, b) => Math.abs(nearestTurn(cam.heading, a) - cam.heading) - Math.abs(nearestTurn(cam.heading, b) - cam.heading));
      tries.push(...pair);
    }
    const yaw = tries.find(clear) ?? tries[0];
    // and never so low the camera would be in the ground (it would pull its boom right in): a keepsake held low, in
    // Bloombot's arms, is looked at from a little higher
    const yr = (yaw * Math.PI) / 180;
    const lookY = o.y - ITEM_SHOT.view * ITEM_SHOT.above;
    let deg = pitch;
    for (; deg < 30; deg++) {
      const pr = (deg * Math.PI) / 180;
      const gx = o.x + Math.sin(yr) * Math.cos(pr) * boom;
      const gz = o.z + Math.cos(yr) * Math.cos(pr) * boom;
      if (lookY + Math.sin(pr) * boom >= (cam.ground?.(gx, gz) ?? -Infinity) + ITEM_SHOT.clearance) break;
    }
    // (frameItem moves the camera's target onto the keepsake, every frame)
    cam.turnTo(nearestTurn(cam.heading, yaw), rm);
    cam.pitchGoal = deg;
    if (rm) cam.jumpZoom(zoom);
  }

  /** The scene's two-shot of its speakers (`lookOverride`: a beat's spot kept behind them instead of the scene's). */
  private frameShot(s: SceneDef, lookOverride?: ShotPoint, overrideIsLandmark = false) {
    const h = this.host;
    const cam = h.camera;
    const rm = !!h.settings().reducedMotion;
    const framed = s.frame.actors.map((a) => ({ a, p: this.where(a, s) })).filter((q): q is { a: (typeof s.frame.actors)[number]; p: ShotPoint } => !!q.p);
    const at0 = lookOverride ?? (s.frame.look ? this.where(s.frame.look, s) : undefined);
    // cells → world (the ground layer's own offset, read off Bloombot)
    const [bx, by, bz] = h.bot.world();
    const ox = bx - h.bot.pose.x;
    const oz = bz - h.bot.pose.z;
    // what stands in the way of a camera angle (walls, buildings, hedges, a rise in the ground), over the speakers' feet
    // #981: a landmark is kept in the frame up its height where an angle allows (the Clock Tower's face, whole)
    const isLandmark = lookOverride ? overrideIsLandmark : isLandmarkLook(s.frame.look);
    const look = at0 && isLandmark ? { ...at0, y: (cam.ground?.(at0.x + ox, at0.z + oz) ?? by) - by + LANDMARK_SHOWN_UP } : at0;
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
    // each speaker's feet over Bloombot's (#981: a Keeper beside it but up a ramp or a step, its head higher in the frame)
    const feet = (q: { a: (typeof s.frame.actors)[number]; p: ShotPoint }): ShotPoint =>
      q.a === 'bloombot' ? q.p : { ...q.p, y: (cam.ground?.(q.p.x + ox, q.p.z + oz) ?? by) - by };
    const trace: NonNullable<Parameters<typeof sceneShot>[1]['trace']> = [];
    const shot = sceneShot(
      framed.map(feet),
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
        trace,
      },
    );
    // the shot's height is over their feet
    const x = shot.x + ox;
    const y = by + shot.y;
    const z = shot.z + oz;
    this.lastShot = { ...shot, world: { x, y, z }, band, trace };
    cam.glide(x, y, z, shot.zoom);
    cam.turnTo(shot.yaw, rm);
    cam.pitchGoal = shot.pitch;
    if (rm) {
      // reduced motion: a cut, not a move
      cam.target.set(x, y, z);
      cam.jumpZoom(shot.zoom);
    }
  }

  private ended(s: SceneDef, how: SceneEnd, vars: SceneVars, replay = false) {
    const h = this.host;
    const rm = !!h.settings().reducedMotion;
    if (s.intro) return this.introEnded(s, how, replay);
    this.beatShot = undefined;
    // #971: out of any close look at a keepsake (the camera's closest zoom back first: the view put back is in range)
    this.itemOn = undefined;
    this.zoomCap(undefined);
    this.lens(undefined);
    this.box.show(false, rm);
    h.hud.toasts.hold(false);
    this.backFromMemory();
    this.giveBack();
    if (s.steps.some((st) => (st.kind === 'act' || st.kind === 'say') && st.cue)) h.settle?.(s);
    // the knack a waking Keeper teaches Bloombot comes after its meeting scene, in its own bubble
    if (how !== 'aborted' && vars.knack && vars.keeper) h.sim.bus.emit('keeper.said', { keeperId: vars.keeper, lines: [vars.knack] });
    // #982: the script's "hint, once" after a main scene (the toasts were held till now, so it comes after them)
    const hint = MAIN_SCENE_HINTS[s.id];
    if (hint && how !== 'aborted' && !replay) h.hud.toast(hint.body ? `${hint.title}<small>${hint.body}</small>` : hint.title, hint.gold ? 'gold' : '', hint.seconds ?? 8);
    // #985: a Keeper's landmark scene ends on its card, the script's word for word: what the landmark's waking gave
    const woke = s.trigger.on === 'landmark.woke' && s.trigger.keeper ? KEEPER_CARDS[s.trigger.keeper]?.awake : undefined;
    if (woke && how !== 'aborted' && !replay) h.hud.toast(woke, 'gold', 8);
    h.ended?.(s, how);
  }

  // ───────── input while a scene plays ─────────

  /** A key went down during a scene: true when the scene used it (every key but the debug one is the scene's). */
  key(code: string, repeat: boolean): boolean {
    if (!this.runner.playing) return false;
    if (this.runner.scene?.intro) return this.introKey(code, repeat);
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
    // #980: in the intro A moves on; any button held skips it (updateIntro reads the pad)
    if (r.scene?.intro) return (i === 0 && r.advance()) || true;
    if (i === 1) return r.skip();
    if (i === 12 || i === 14) return r.focus(-1) || true;
    if (i === 13 || i === 15) return r.focus(1) || true;
    const a = this.host.bindings.actionForButton(i, ['world', 'any']);
    if (i === 0 || a === 'interact' || a === 'pulse') return r.advance();
    return true;
  }

  // ───────── #980: the intro ─────────

  /** whether the scene playing is a replay from the journal */
  private replaying = false;
  /** the keys held down in the intro, and the mouse */
  private held = new Set<string>();
  private mouseHeld = false;
  /** how long a press has been held, seconds */
  private holdT = 0;
  /** the HUD is away for the intro; `hudWait`: seconds it stays away after it, for the first page's scene */
  private hudAway = false;
  private hudWait = 0;

  private introHud(away: boolean) {
    this.hudWait = 0;
    if (away === this.hudAway) return;
    this.hudAway = away;
    this.host.hud.root.classList.toggle('intro-on', away);
  }

  /**
   * A new garden's intro is about to play: the first panel covers the screen from now (under the loading screen),
   * so the world never shows before it.
   */
  coverIntro() {
    this.introHud(true);
    this.intro.show(true, !!this.host.settings().reducedMotion, true);
  }

  /** Is the intro on, or about to be (its scenes playing or waiting)? */
  get introOn(): boolean {
    const s = this.runner.scene;
    return !!s?.intro || this.due(INTRO_PANELS_ID) || this.due(INTRO_WORLD_ID);
  }

  private introEnded(s: SceneDef, how: SceneEnd, replay: boolean) {
    const h = this.host;
    const rm = !!h.settings().reducedMotion;
    this.held.clear();
    this.mouseHeld = false;
    this.holdT = 0;
    this.intro.hold(0);
    h.hud.toasts.hold(false);
    // the panels played out: the world's shots follow at once, and the screen stays the intro's
    const more = !replay && how === 'done' && s.id === INTRO_PANELS_ID && !this.memory.hasPlayed(INTRO_WORLD_ID);
    if (more) return void h.ended?.(s, how);
    this.intro.show(false, rm);
    h.settle?.(s);
    h.ended?.(s, how);
    if (replay || how === 'aborted') return this.introHud(false);
    // Bloombot reads the page it carried; the HUD stays away until that scene starts
    h.introOver?.();
    this.hudWait = INTRO_HUD_WAIT;
  }

  /** Skips the whole intro from wherever it is (a held press): both scenes count as played. */
  skipIntro(): boolean {
    const s = this.runner.scene;
    if (!s?.intro) return false;
    if (!this.replaying && s.id === INTRO_PANELS_ID) {
      this.memory.markPlayed(INTRO_WORLD_ID);
      this.memory.dequeue(INTRO_WORLD_ID);
    }
    return this.runner.skip();
  }

  /** how far the hold to skip has got (0 to 1), for tests */
  get holdShare(): number {
    return Math.max(0, Math.min(1, (this.holdT - INTRO_HOLD.after) / (INTRO_HOLD.seconds - INTRO_HOLD.after)));
  }

  /** when the hold was last counted (real time: a slow frame must not make the hold longer) */
  private holdSeen = 0;

  private updateIntro(dt: number) {
    // the hold runs on the wall clock, a frame's worth at most half a second (the menu was open, the tab was away)
    const clock = performance.now();
    const real = Math.min(0.5, Math.max(dt, (clock - this.holdSeen) / 1000));
    this.holdSeen = clock;
    if (this.hudAway && !this.runner.playing && this.hudWait > 0) {
      // after the intro: the HUD comes back if the first page's scene isn't coming (it was read before)
      this.hudWait -= dt;
      if (this.hudWait <= 0 || !(this.pageScene(FIRST_PAGE) || this.introOn)) this.introHud(false);
    }
    if (!this.runner.scene?.intro) {
      this.holdT = 0;
      return;
    }
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = false;
    for (const p of pads) if (p?.connected && p.buttons.some((b, i) => i !== 9 && b.pressed)) pad = true;
    if (pad) this.intro.words('pad');
    else if (this.held.size || this.mouseHeld) this.intro.words('keys');
    this.holdT = pad || this.held.size || this.mouseHeld ? this.holdT + real : 0;
    this.intro.hold(this.holdShare);
    if (this.holdT >= INTRO_HOLD.seconds) this.skipIntro();
  }

  /**
   * A key in the intro: Enter, Space or the use key moves on a line; any key held skips. Esc is the game's, as
   * everywhere (it opens the menu, which holds the intro and his voice), and so is the debug key.
   */
  private introKey(code: string, repeat: boolean): boolean {
    const a = this.host.bindings.actionForCode(code, ['world', 'any']);
    if (a === 'debug' || code === 'Escape') return false;
    if (repeat) return true;
    this.held.add(code);
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || a === 'interact' || a === 'pulse') this.runner.advance();
    return true;
  }
}
