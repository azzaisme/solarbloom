/**
 * Story epic #971, #976: plays conversation scenes (data in `src/data/scenes.ts`, shapes in `SceneTypes`).
 *
 * Pure: no DOM, no engine. The game feeds it time (`update`), the player's presses (`advance`, `focus`, `choose`,
 * `skip`) and a gate that says whether a scene may start now. The scene UI reads `view` each frame.
 *
 * - A trigger queues a scene in the memory (so a quit or reload before it ends plays it again).
 * - It starts only when the gate allows: never in the middle of building, a panel, photo mode, resting, a held
 *   dig, the menu, another cinematic, and never with its speakers far from Bloombot. Until then it waits.
 * - Lines come one at a time, the words appearing at the player's text speed. A press shows the whole line, the
 *   next press moves on. Bloombot's beats have no words: they last as long as the gesture, or until a press.
 * - A reply waits for a pick. The pick is remembered at once, Bloombot acts it out, the Keeper answers.
 * - Skip ends it at once: marked as played, nothing more said. A scene cut off any other way (`abort`: the game
 *   leaving, a reload) stays queued and plays again from its start.
 */
import { GUIDE, type Act, type ActorId, type BeatShot, type Gesture, type LookAt, type ReplyChoice, type ReplyStep, type SayStep, type SceneDef, type SceneMemory, type ScenePerformer, type SceneStep, type SceneTrigger, type SceneVars, type SceneVoice, type Speaker } from './SceneTypes';
import { lettersAtShare, shareOfWords, speechSeconds, subtitleAt } from './SpeechTiming';

// ───────────────────────── the gate ─────────────────────────

/**
 * What the game is in the middle of, as the gate sees it. Each one keeps a waiting scene from starting (the order
 * is the order they are reported in, most important first).
 */
export interface SceneGateState {
  /** the loading screen is still up */
  loading: boolean;
  /** the menu is open, the page is hidden, the pad was lost (any pause) */
  paused: boolean;
  /** a full-screen panel, the backpack, Settings, a Keeper's or the fountain's panel */
  panel: boolean;
  /** a confirm box or any other modal */
  modal: boolean;
  /** build mode */
  building: boolean;
  /** photo mode, or the picture just taken */
  photo: boolean;
  /** sitting on a bench, a charger or by the fire */
  resting: boolean;
  /** another cinematic (the fountain waking, a vista) */
  cinematic: boolean;
  /** a held dig, prune or pry, or Bloombot busy putting something together */
  holding: boolean;
  /** the map (the overview) */
  map: boolean;
  /** a journal page is open on screen */
  page: boolean;
  /** a Bloom Pulse (the waymark's gold lotus when a goal is done, as a Keeper wakes) is still flashing over them */
  waking: boolean;
  /** a Keeper's speech bubble is still up */
  talking: boolean;
  /** Bloombot is inside the house */
  indoors: boolean;
  /** #981: a scene that plays at dusk (Vega's glow-worms) while it is still daylight */
  daylight: boolean;
  /** the scene's speakers are not all close to Bloombot (or not in the world) */
  far: boolean;
  /**
   * #981: what the scene talks about is still changing on screen: its Keeper's patch still turning green, its
   * landmark's region still clearing. A scene holds the world, and those changes run on the world's clock, so they
   * would stop half done under the first line ("the tram stop's all green again!" over dead ground).
   */
  restoring: boolean;
}

export type SceneBlocker = keyof SceneGateState;

export const GATE_ORDER: readonly SceneBlocker[] = ['loading', 'paused', 'panel', 'modal', 'building', 'photo', 'resting', 'cinematic', 'holding', 'map', 'page', 'waking', 'talking', 'indoors', 'daylight', 'far', 'restoring'];

/** The first thing keeping a scene from starting now, or undefined when it may start. */
export function sceneBlocker(s: Partial<SceneGateState>): SceneBlocker | undefined {
  return GATE_ORDER.find((k) => !!s[k]);
}

/** How close (tiles) every Keeper in a scene's frame has to be to Bloombot for it to start. */
export const SCENE_NEAR_TILES = 6;

// ───────────────────────── the memory (#977 swaps in the saved one) ─────────────────────────

export interface SceneMemorySnapshot {
  played: string[];
  replies: Record<string, string>;
  pending: { id: string; vars: SceneVars }[];
}

/** An in-memory `SceneMemory` (#977 replaces it with one kept in the save). `snapshot`/`restore` round-trip it. */
export class MemorySceneMemory implements SceneMemory {
  private played = new Set<string>();
  private replies = new Map<string, string>();
  private waiting: { id: string; vars: SceneVars }[] = [];

  hasPlayed(id: string): boolean {
    return this.played.has(id);
  }
  markPlayed(id: string) {
    this.played.add(id);
  }
  recordReply(sceneId: string, replyId: string, choiceId: string) {
    this.replies.set(`${sceneId}/${replyId}`, choiceId);
  }
  reply(sceneId: string, replyId: string): string | undefined {
    return this.replies.get(`${sceneId}/${replyId}`);
  }
  queue(id: string, vars: SceneVars) {
    if (!this.waiting.some((p) => p.id === id)) this.waiting.push({ id, vars: { ...vars } });
  }
  pending() {
    return this.waiting.map((p) => ({ id: p.id, vars: { ...p.vars } }));
  }
  dequeue(id: string) {
    this.waiting = this.waiting.filter((p) => p.id !== id);
  }
  snapshot(): SceneMemorySnapshot {
    return { played: [...this.played], replies: Object.fromEntries(this.replies), pending: this.pending() };
  }
  restore(s: Partial<SceneMemorySnapshot> | undefined) {
    this.played = new Set(s?.played ?? []);
    this.replies = new Map(Object.entries(s?.replies ?? {}));
    this.waiting = (s?.pending ?? []).map((p) => ({ id: p.id, vars: { ...p.vars } }));
  }
}

/** A performer that does nothing but give each beat a readable length (#978 replaces it). */
export class QuietPerformer implements ScenePerformer {
  perform(_actor: ActorId, act: Act): number {
    return actSeconds(act);
  }
}

/** How long a beat of acting lasts when nothing better is known: a little for each chirp and gesture. */
export function actSeconds(act: Act): number {
  const n = (act.chirp ? Math.max(1, act.times ?? 1) : 0) + (act.gestures?.length ?? 0);
  return Math.min(3, Math.max(SCENE_TIMING.actMin, 0.6 * n));
}

// ───────────────────────── timing ─────────────────────────

/** Text speed setting (characters a second); 0 shows a whole line at once. */
export const TEXT_SPEEDS = { slow: 25, normal: 50, fast: 100, instant: 0 } as const;
export type TextSpeed = keyof typeof TEXT_SPEEDS;

export const SCENE_TIMING = {
  /**
   * #981: seconds an act holds on past its length while Bloombot is still walking there (then it moves on anyway; a
   * walk that is stuck gives up by itself well before)
   */
  walkMore: 15,
  /** a press within this long of a scene starting is ignored (the press that woke the Keeper never skips a line) */
  startGuard: 0.3,
  /**
   * a press (keys, pad, a click off the replies) within this long of the replies appearing picks nothing: a quick
   * tap meant for the line before never answers for the player. A click on a reply itself goes straight through.
   */
  replyGuard: 0.5,
  /** the shortest a beat of acting lasts */
  actMin: 0.5,
  /** #982: the shortest a beat with its own camera shot lasts: the camera gets there and the player takes it in */
  shotMin: 3,
  /** the longest the camera takes to frame the speakers before the first line (a cut with reduced motion) */
  frameSeconds: 0.8,
  /** #980: the breath after a narrated line's recording ends before the next line starts */
  narrationTail: 0.45,
  /** #980: how long a narrated line waits for its recording to say how long it is before it goes on without it */
  voiceWait: 3,
  /** #980: how far ahead of his voice the words of a page he reads aloud show, seconds */
  voiceLead: 0.7,
};

// ───────────────────────── the runner ─────────────────────────

/** What the scene UI shows now. */
export type SceneView =
  | { kind: 'none' }
  /** the camera is moving in; nothing to read yet */
  | { kind: 'framing' }
  /**
   * a line, or one page of a line too long for the box (`more`: another page of it follows). `title`: the heading on
   * the maker's page (his lines show as his page, never with a name)
   */
  | { kind: 'line'; speaker: Speaker; text: string; manner?: string; title?: string; page?: string; shown: number; done: boolean; more?: boolean }
  /**
   * #980: narration over the picture: the subtitle on screen now (`index` of `count`), the painted panel behind it if
   * any, and how far through the line he is (0 to 1; the panel's slow drift follows it)
   */
  | { kind: 'narration'; text: string; index: number; count: number; panel?: number; voice?: string; progress: number }
  /** Bloombot (or a Keeper) acting: no words */
  /** `place`: the beat's camera shows a place (a wide or lone shot): the box steps out of the way */
  | { kind: 'act'; actor: ActorId; place?: boolean }
  | { kind: 'reply'; choices: { id: string; label: string }[]; focus: number };

export type SceneEnd = 'done' | 'skipped' | 'aborted';

export interface SceneRunnerHost {
  memory: SceneMemory;
  performer: ScenePerformer;
  /** fills in the player's keys (`{interact}`) and the scene's words (`{gift}`) */
  fill(text: string, vars: SceneVars): string;
  /** characters a second (0: a whole line at once) */
  textSpeed(): number;
  /** #981: a line too long for the box, split into the pages it is read in (left out: every line is one page) */
  pages?(text: string): string[];
  /** reduced motion: the camera cuts, no framing wait */
  reducedMotion(): boolean;
  /** the first thing keeping this scene from starting now (undefined: it may start) */
  blocker(scene: SceneDef): SceneBlocker | undefined;
  /** the scene starts: frame the camera, step the HUD back, hold the world */
  onStart?(scene: SceneDef, replay?: boolean): void;
  /** it ends, however it ends: the camera, the HUD and the world go back */
  onEnd?(scene: SceneDef, how: SceneEnd, vars: SceneVars, replay?: boolean): void;
  /** #982: each beat starts: the beat's camera shot, or undefined (back to the scene's frame) */
  onShot?(shot: BeatShot | undefined, scene: SceneDef): void;
  /** #982: an act beat's world cue starts (the basin fills); `replay` when watched again from the journal */
  onCue?(cue: string, scene: SceneDef, replay: boolean): void;
  /** #982: words a scene fills in when it triggers (its guide), added to the trigger's own */
  cast?(scene: SceneDef): SceneVars;
  /** #980: the maker's recorded lines (left out: every line is silent, and a narrated one keeps a reading pace) */
  voice?: SceneVoice;
  /** #980: a narrated line as the subtitles it is read in (left out: the whole line is one) */
  subtitles?(text: string): string[];
}

type Beat = { kind: 'say'; step: SayStep } | { kind: 'act'; actor: ActorId; act: Act; shot?: BeatShot; cue?: string; seconds?: number } | { kind: 'reply'; step: ReplyStep };

interface Playing {
  scene: SceneDef;
  vars: SceneVars;
  /** a journal replay: nothing is remembered */
  replay: boolean;
  /** next step index in scene.steps */
  next: number;
  /** beats waiting before the next step (a reply's act and answer) */
  queue: Beat[];
  beat?: Beat;
  /** the current page of the current line's filled-in text */
  text: string;
  /** the current line's pages (one, unless it is too long for the box), and which is showing */
  pages: string[];
  page: number;
  /** seconds into the current beat */
  t: number;
  /** how long the current act lasts */
  dur: number;
  /** seconds since the scene started */
  age: number;
  framing: number;
  focus: number;
  /** the current line was asked for whole (a press while it was still appearing) */
  revealed?: boolean;
  /** #980: a narrated line: how many of its cues have played, and how long since its recording ended */
  cued: number;
  tail: number;
}

export class SceneRunner {
  private scenes = new Map<string, SceneDef>();
  private now?: Playing;
  /** the scene the gate is holding back, and why (for tests and the debug view) */
  waitingOn?: { id: string; blocker: SceneBlocker };

  constructor(
    scenes: readonly SceneDef[],
    private host: SceneRunnerHost,
  ) {
    for (const s of scenes) this.scenes.set(s.id, s);
  }

  get playing(): boolean {
    return !!this.now;
  }
  get scene(): SceneDef | undefined {
    return this.now?.scene;
  }
  /** the words the scene playing now fills in (`{gift}`) */
  get vars(): SceneVars | undefined {
    return this.now?.vars;
  }
  def(id: string): SceneDef | undefined {
    return this.scenes.get(id);
  }
  all(): SceneDef[] {
    return [...this.scenes.values()];
  }

  /** Scenes a game event triggers (that haven't played). */
  matching(ev: SceneTrigger): SceneDef[] {
    return this.all().filter((s) => sameTrigger(s.trigger, ev) && !this.host.memory.hasPlayed(s.id));
  }

  /** A game event happened: queue the scenes it triggers. Returns the ids queued. */
  trigger(ev: SceneTrigger, vars: SceneVars = {}): string[] {
    const hit = this.matching(ev);
    for (const s of hit) this.host.memory.queue(s.id, { ...vars, ...this.host.cast?.(s) });
    return hit.map((s) => s.id);
  }

  /** Queues one scene by id (a `manual` trigger, or a test). False when it is unknown or already played. */
  queue(id: string, vars: SceneVars = {}): boolean {
    const s = this.scenes.get(id);
    if (!s || this.host.memory.hasPlayed(id)) return false;
    this.host.memory.queue(id, { ...vars, ...this.host.cast?.(s) });
    return true;
  }

  /**
   * #977's journal replay: plays a scene again now, whatever has played (the gate still has to allow it). Nothing
   * is remembered: no played mark, no reply. A reply picked the first time plays by itself (no choices shown, the
   * owner's call); one never picked (the scene was skipped) shows its choices, and the pick is not kept.
   * `anywhere`: plays even with its speakers far from Bloombot (the journal's Watch again).
   */
  replay(id: string, vars: SceneVars = {}, o: { anywhere?: boolean } = {}): boolean {
    const def = this.scenes.get(id);
    if (!def || this.now) return false;
    // a scene watched again keeps the guide it had (saved with its words); one never played picks it now
    const s = castScene(def, { ...(def.guide && !vars.guide ? this.host.cast?.(def) : {}), ...vars });
    const b = this.host.blocker(s);
    // `anywhere` (Watch again in the journal): the speakers may be far away ("far" is the gate's last check, so any
    // other blocker still comes first); it then plays as a memory beside them (StoryScenes.toMemory)
    if (b && !(o.anywhere && b === 'far')) return false;
    this.start(s, vars, true);
    return true;
  }

  /** Is a scene waiting to play? */
  get waiting(): boolean {
    return this.host.memory.pending().some((p) => this.scenes.has(p.id) && !this.host.memory.hasPlayed(p.id));
  }

  /** Per frame (only while the game isn't paused): starts a waiting scene when the gate allows, runs the one playing. */
  update(dt: number) {
    if (!this.now) return this.tryStart();
    const p = this.now;
    p.age += dt;
    if (p.framing > 0) {
      p.framing = Math.max(0, p.framing - dt);
      if (p.framing === 0) this.nextBeat();
      return;
    }
    p.t += dt;
    const b = p.beat;
    if (b?.kind === 'act' && p.t >= p.dur && (p.t >= p.dur + SCENE_TIMING.walkMore || !this.host.performer.moving?.())) this.nextBeat();
    else if (b?.kind === 'say' && b.step.narrated) this.narrate(p, b.step, dt);
  }

  /**
   * #980: where a narrated line is: seconds in and how long it is. The recording's own clock and length while it
   * plays; a reading pace for a line with no recording (or one that never loaded).
   */
  private lineClock(p: Playing, step: SayStep): { at: number; length: number } {
    const full = p.pages.join(' ');
    const v = step.voice ? this.host.voice?.state() : undefined;
    if (v && v.id === step.voice) {
      if (v.length !== undefined) return { at: v.ended ? v.length : Math.min(v.at, v.length), length: v.length };
      // still loading: the first subtitle waits for it a little while
      if (p.t < SCENE_TIMING.voiceWait) return { at: 0, length: speechSeconds(full) };
    }
    return { at: p.t, length: speechSeconds(full) };
  }

  /** #980: a narrated line plays: its cues as he reaches their words, then on to the next line when he has finished. */
  private narrate(p: Playing, step: SayStep, dt: number) {
    const { at, length } = this.lineClock(p, step);
    const share = length > 0 ? at / length : 1;
    const full = p.pages.join(' ');
    const cues = step.cues ?? [];
    while (p.cued < cues.length && shareOfWords(full, cues[p.cued].at) <= share + 1e-6) this.host.onCue?.(cues[p.cued++].cue, p.scene, p.replay);
    if (at < length) return;
    p.tail += dt;
    if (p.tail >= SCENE_TIMING.narrationTail) this.nextBeat();
  }

  /** #980: the cues a narrated line has not reached yet all play now (the line is moved on from, or skipped) */
  private flushCues(p: Playing) {
    const b = p.beat;
    if (b?.kind !== 'say' || !b.step.narrated) return;
    const cues = b.step.cues ?? [];
    while (p.cued < cues.length) this.host.onCue?.(cues[p.cued++].cue, p.scene, p.replay);
  }

  private tryStart() {
    this.waitingOn = undefined;
    const mem = this.host.memory;
    for (const w of mem.pending()) {
      const def = this.scenes.get(w.id);
      if (!def || mem.hasPlayed(w.id)) {
        mem.dequeue(w.id); // unknown (an older build's scene) or already played: drop it
        continue;
      }
      const s = castScene(def, w.vars);
      const blocker = this.host.blocker(s);
      if (blocker) {
        this.waitingOn = { id: s.id, blocker };
        return; // oldest first: the next waits its turn
      }
      this.start(s, w.vars, false);
      return;
    }
  }

  private start(scene: SceneDef, vars: SceneVars, replay: boolean) {
    const rm = this.host.reducedMotion();
    // (the intro's camera is its shots' own: nothing to frame first)
    this.now = { scene, vars, replay, next: 0, queue: [], text: '', pages: [], page: 0, t: 0, dur: 0, age: 0, framing: rm || scene.intro ? 0 : SCENE_TIMING.frameSeconds, focus: 0, cued: 0, tail: 0 };
    this.host.performer.begin?.(scene);
    this.host.onStart?.(scene, replay);
    if (this.now && this.now.framing === 0) this.nextBeat();
  }

  /** Moves to the next beat (or ends the scene when there is none). */
  private nextBeat() {
    const p = this.now;
    if (!p) return;
    // #984: the line before this beat is over: its voice stops before the next thing sounds
    this.host.performer.hush?.();
    let b = p.queue.shift();
    while (!b && p.next < p.scene.steps.length) b = this.beatOf(p.scene.steps[p.next++], p);
    if (!b) return this.finish('done');
    // the line before is over: his voice stops with it
    this.host.voice?.stop();
    p.beat = b;
    p.t = 0;
    p.dur = 0;
    p.revealed = false;
    p.cued = 0;
    p.tail = 0;
    this.host.onShot?.(b.kind === 'act' ? b.shot : b.kind === 'say' ? b.step.shot : undefined, p.scene);
    if (b.kind === 'act' && b.cue) this.host.onCue?.(b.cue, p.scene, p.replay);
    if (b.kind === 'say' && b.step.cue) this.host.onCue?.(b.step.cue, p.scene, p.replay);
    if (b.kind === 'say') {
      const full = this.host.fill(b.step.text, p.vars);
      // #982: the maker's words are his whole page, never split (the page box holds them all); #980: narration is
      // read as subtitles
      const pages = b.step.narrated ? this.host.subtitles?.(full) : b.step.speaker === 'maker' ? undefined : this.host.pages?.(full);
      p.pages = pages?.length ? pages : [full];
      p.page = 0;
      p.text = p.pages[0];
      // #980: his recording plays as the line shows; a narrated line's first cues play with its first word
      if (b.step.voice) this.host.voice?.play(b.step.voice);
      if (b.step.narrated) this.narrate(p, b.step, 0);
      this.host.performer.said?.(b.step.speaker, { ...b.step, text: full });
      if (b.step.act && b.step.speaker !== 'maker') this.host.performer.perform(b.step.speaker, b.step.act);
    } else if (b.kind === 'act') {
      p.dur = Math.max(SCENE_TIMING.actMin, this.host.performer.perform(b.actor, b.act));
      if (b.shot) p.dur = Math.max(p.dur, b.shot.seconds ?? SCENE_TIMING.shotMin);
      if (b.seconds) p.dur = Math.max(p.dur, b.seconds);
    } else {
      p.focus = 0;
      // a replay plays the reply picked the first time by itself: no choices, Bloombot acts out the old pick
      const picked = p.replay ? this.host.memory.reply(p.scene.id, b.step.id) : undefined;
      const i = picked ? b.step.choices.findIndex((c) => c.id === picked) : -1;
      if (i >= 0) this.choose(i);
    }
  }

  private beatOf(step: SceneStep, p: Playing): Beat | undefined {
    switch (step.kind) {
      case 'say':
        return { kind: 'say', step };
      case 'act':
        return { kind: 'act', actor: step.actor, act: step.act, shot: step.shot, cue: step.cue, seconds: step.seconds };
      case 'reply':
        return { kind: 'reply', step };
      case 'callback': {
        const choice = this.pickedChoice(step.from.scene, step.from.reply);
        const later = choice?.later;
        if (!later || later.scene !== p.scene.id) return undefined;
        return { kind: 'say', step: { kind: 'say', id: step.id, speaker: later.speaker, text: later.text, ...(later.act ? { act: later.act } : {}) } };
      }
    }
  }

  /** The choice the player picked at a reply in some scene (undefined: none picked, or the scene is unknown). */
  pickedChoice(sceneId: string, replyId: string): ReplyChoice | undefined {
    const id = this.host.memory.reply(sceneId, replyId);
    if (!id) return undefined;
    const r = this.scenes.get(sceneId)?.steps.find((s): s is ReplyStep => s.kind === 'reply' && s.id === replyId);
    return r?.choices.find((c) => c.id === id);
  }

  /** What the UI shows now. */
  get view(): SceneView {
    const p = this.now;
    if (!p) return { kind: 'none' };
    if (p.framing > 0 || !p.beat) return { kind: 'framing' };
    const b = p.beat;
    if (b.kind === 'act') return b.shot && (b.shot.wide || b.shot.alone) ? { kind: 'act', actor: b.actor, place: true } : { kind: 'act', actor: b.actor };
    if (b.kind === 'reply') return { kind: 'reply', choices: b.step.choices.map((c) => ({ id: c.id, label: this.host.fill(c.label, p.vars) })), focus: p.focus };
    if (b.step.narrated) {
      const { at, length } = this.lineClock(p, b.step);
      const progress = length > 0 ? Math.min(1, at / length) : 1;
      const index = subtitleAt(p.pages, progress);
      return { kind: 'narration', text: p.pages[index], index, count: p.pages.length, panel: b.step.panel, voice: b.step.voice, progress };
    }
    const shown = this.shownChars(p);
    return { kind: 'line', speaker: b.step.speaker, text: p.text, manner: b.step.manner, title: b.step.title, page: b.step.page, shown, done: shown >= p.text.length, more: p.page < p.pages.length - 1 };
  }

  private shownChars(p: Playing): number {
    const cps = this.host.textSpeed();
    // #1086 (the owner's pick, 21 Dec 2026): with reduced motion on, each line appears whole, at once
    if (!(cps > 0) || p.revealed || this.host.reducedMotion()) return p.text.length;
    // #980: a line he reads aloud (his page) shows as he reads it, a few words ahead of his voice
    const b = p.beat;
    const v = b?.kind === 'say' && b.step.voice && p.pages.length <= 1 ? this.host.voice?.state() : undefined;
    if (v && b?.kind === 'say' && v.id === b.step.voice) {
      if (v.length) return v.ended ? p.text.length : lettersAtShare(p.text, (v.at + SCENE_TIMING.voiceLead) / v.length);
      if (p.t < SCENE_TIMING.voiceWait) return 0;
    }
    return Math.min(p.text.length, Math.floor(p.t * cps));
  }

  /**
   * The player moves on (Interact, Pulse, a click, A): a line (or page) still appearing shows whole; a shown page
   * goes on to the line's next page; a shown line, an act or the camera moving in goes on to the next; at a reply it picks the one in focus. True when it was used.
   */
  advance(): boolean {
    const p = this.now;
    if (!p) return false;
    if (p.age < SCENE_TIMING.startGuard) return true;
    if (p.framing > 0) {
      p.framing = 0;
      this.nextBeat();
      return true;
    }
    const b = p.beat;
    if (b?.kind === 'reply') return this.replyGuarded(p) || this.choose(p.focus);
    // #981: Bloombot still walking over for an act (to the cold frame, onto the lawn): a press waits for it to get
    // there (as the act itself does, up to SCENE_TIMING.walkMore past its length), so the line is said once it is there
    if (b?.kind === 'act' && p.t < p.dur + SCENE_TIMING.walkMore && this.host.performer.moving?.()) return true;
    if (b?.kind === 'say' && b.step.narrated) {
      // #980: on to the next narrated line at once; what this one had still to show in the world shows now
      this.flushCues(p);
      this.nextBeat();
      return true;
    }
    if (b?.kind === 'say' && this.shownChars(p) < p.text.length) {
      p.revealed = true;
      return true;
    }
    if (b?.kind === 'say' && p.page < p.pages.length - 1) {
      // the next page of a long line, typed out like a line of its own
      p.text = p.pages[++p.page];
      p.t = 0;
      p.revealed = false;
      return true;
    }
    this.nextBeat();
    return true;
  }

  /** A reply's number key (1, 2, 3...): picks it, unless the replies have only just appeared. */
  chooseByKey(i: number): boolean {
    const p = this.now;
    if (p?.beat?.kind !== 'reply') return false;
    return this.replyGuarded(p) || this.choose(i);
  }

  /** The replies have only just appeared: a press now was meant for the line before, so it picks nothing. */
  private replyGuarded(p: Playing): boolean {
    return p.beat?.kind === 'reply' && p.t < SCENE_TIMING.replyGuard;
  }

  /** Moves the reply focus (d-pad, arrows, the stick). */
  focus(delta: number): boolean {
    const p = this.now;
    if (p?.beat?.kind !== 'reply') return false;
    const n = p.beat.step.choices.length;
    p.focus = (((p.focus + delta) % n) + n) % n;
    return true;
  }

  /** Puts the focus on a reply (the mouse is over it). */
  focusOn(i: number) {
    const p = this.now;
    if (p?.beat?.kind === 'reply' && i >= 0 && i < p.beat.step.choices.length) p.focus = i;
  }

  /** Picks a reply (a click on it, or a guarded press): remembered at once (never in a replay), acted out, answered. */
  choose(i: number): boolean {
    const p = this.now;
    if (p?.beat?.kind !== 'reply') return false;
    const r = p.beat.step;
    const c = r.choices[i];
    if (!c) return false;
    if (!p.replay) this.host.memory.recordReply(p.scene.id, r.id, c.id);
    p.queue.unshift({ kind: 'act', actor: 'bloombot', act: c.act }, ...c.answer.map((a): Beat => ({ kind: 'say', step: a })));
    this.nextBeat();
    return true;
  }

  /** Skip: the scene ends now and counts as played (a reply not yet picked stays unpicked). */
  skip(): boolean {
    if (!this.now) return false;
    this.finish('skipped');
    return true;
  }

  /**
   * The scene is cut off without the player choosing to (the game is leaving, the speakers are gone). It stays
   * queued, so it plays again from the start once the gate allows. The camera, HUD and world go back.
   */
  abort() {
    if (this.now) this.finish('aborted');
  }

  private finish(how: SceneEnd) {
    const p = this.now;
    if (!p) return;
    this.host.voice?.stop();
    this.now = undefined;
    const mem = this.host.memory;
    if (how !== 'aborted' && !p.replay) {
      mem.markPlayed(p.scene.id);
      mem.dequeue(p.scene.id);
    }
    this.host.performer.hush?.();
    if (how !== 'done') this.host.performer.stop?.();
    this.host.performer.end?.(p.scene);
    this.host.onEnd?.(p.scene, how, p.vars, p.replay);
    // #982: a scene that plays straight after this one ("straight after scene 27") waits its turn now
    if (how !== 'aborted' && !p.replay) this.trigger({ on: 'scene.ended', scene: p.scene.id });
  }
}

/** Does a scene's trigger match a game event? (`near` matches on the Keeper or the cell; the game checks the distance) */
export function sameTrigger(t: SceneTrigger, ev: SceneTrigger): boolean {
  if (t.on !== ev.on) return false;
  switch (t.on) {
    case 'keeper.woke':
    case 'keeper.patch':
    case 'landmark.woke':
    case 'keeper.friend':
      return t.keeper === (ev as { keeper: string }).keeper;
    case 'fountain.step':
      return t.step === (ev as { step: number }).step;
    case 'page.read':
      return t.page === (ev as { page: string }).page;
    case 'scene.ended':
      return t.scene === (ev as { scene: string }).scene;
    case 'near': {
      const e = ev as typeof t;
      return t.keeper !== undefined ? t.keeper === e.keeper : t.x === e.x && t.z === e.z;
    }
    case 'manual':
      return false;
  }
}

/** Every actor a scene frames, and every Keeper who speaks in it (for the gate's "far" check). */
export function sceneKeepers(s: SceneDef): string[] {
  const out = new Set<string>();
  for (const a of s.frame.actors) if (a !== 'bloombot') out.add(a);
  return [...out];
}

/**
 * #982: a scene as it plays with its guide: `guide` in the frame, the acts, the looks and the speakers becomes the
 * Keeper in `vars.guide`, and lines and acts kept `for` another Keeper drop out. A scene with no guide and no `for`
 * comes back as it is (the same object).
 */
export function castScene(s: SceneDef, vars: SceneVars): SceneDef {
  if (!s.guide && !s.steps.some((st) => st.for)) return s;
  const g = vars.guide;
  const who = <T extends string>(a: T): T => (a === GUIDE && g ? (g as T) : a);
  const at = (l: LookAt | undefined): LookAt | undefined => (typeof l === 'string' ? who(l) : l);
  const act = (a: Act): Act => (a.gestures ? { ...a, gestures: a.gestures.map((x): Gesture => (x.at !== undefined ? { ...x, at: at(x.at) } : x)) } : a);
  const say = (st: SayStep): SayStep => ({ ...st, speaker: who(st.speaker), ...(st.act ? { act: act(st.act) } : {}) });
  const steps: SceneStep[] = [];
  for (const st of s.steps) {
    if (st.for && st.for !== g) continue;
    if (st.kind === 'say') steps.push(say(st));
    else if (st.kind === 'act') steps.push({ ...st, actor: who(st.actor), act: act(st.act), ...(st.shot ? { shot: { ...st.shot, look: at(st.shot.look)! } } : {}) });
    else if (st.kind === 'reply') steps.push({ ...st, choices: st.choices.map((c) => ({ ...c, act: act(c.act), answer: c.answer.map(say) })) });
    else steps.push(st);
  }
  // a guide nobody could name (no Keeper of the list awake) is left out of the frame
  const actors = s.frame.actors.map(who).filter((a) => a !== GUIDE);
  return { ...s, frame: { ...s.frame, actors, ...(s.frame.look ? { look: at(s.frame.look) } : {}) }, steps };
}
