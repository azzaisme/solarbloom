import type { AudioDirector } from './AudioDirector';
import { audioUrl } from './AudioAssets';

/** The maker's recorded lines (assets/audio/voice/maker/V01.ogg …, baked by tools/audio/bake.py). */
export const MAKER_VOICE = 'voice/maker/';

/** How far the music steps back under his voice (dB), and for how long after each check (seconds). */
export const NARRATION_DUCK = { db: -7, hold: 0.6 };

interface Line {
  id: string;
  el?: HTMLAudioElement;
  gain?: GainNode;
  /** seconds in, on our own clock: used while the browser won't play it (no press yet), so the words still keep time */
  clock: number;
  /** the browser refused play() (no gesture yet): our clock runs, and it is tried again on the next gesture */
  refused: boolean;
  ended: boolean;
  /** the file could not be loaded */
  failed: boolean;
}

/**
 * Story #980: the maker's voice. One line at a time, streamed like the music (never decoded whole), through the
 * voice bus (#984) so its volume is the player's Voices slider. It tells the scene runner how far through the recording it is and how
 * long the recording really is (`state`), which is what subtitles are timed by.
 *
 * - A pause (the menu) holds the line where it is and carries on after.
 * - If the browser will not play sound yet (no press on the page), the line keeps its time on a clock of its own at
 *   the recording's real length, so the subtitles are the same either way, and it joins in on the next press.
 * - A line with no file is silent; the runner then keeps a reading pace.
 */
export class Narration {
  private cur?: Line;
  private paused = false;
  /** every line started, in order, with the length its file reported (the intro's e2e reads it) */
  readonly log: { id: string; length?: number }[] = [];

  constructor(private readonly a: AudioDirector) {}

  /** The asset id of a line ("V05" → voice/maker/V05). */
  static asset(id: string): string {
    return `${MAKER_VOICE}${id}`;
  }

  /** Is there a recording of this line in the build? */
  has(id: string): boolean {
    return !!audioUrl(Narration.asset(id));
  }

  /** Fetches lines ahead of time, so each starts on its cue. */
  preload(ids: readonly string[]) {
    for (const id of ids) {
      const url = audioUrl(Narration.asset(id));
      if (!url || this.warm.has(id)) continue;
      const el = new Audio();
      el.preload = 'auto';
      el.src = url;
      this.warm.set(id, el);
    }
  }
  private warm = new Map<string, HTMLAudioElement>();

  play(id: string) {
    this.stop();
    const url = audioUrl(Narration.asset(id));
    const line: Line = { id, clock: 0, refused: false, ended: false, failed: !url };
    this.cur = line;
    const entry: { id: string; length?: number } = { id };
    this.log.push(entry);
    if (!url) {
      this.a.missing.add(Narration.asset(id));
      return;
    }
    const el = this.warm.get(id) ?? new Audio(url);
    this.warm.delete(id);
    el.preload = 'auto';
    el.loop = false;
    try {
      el.currentTime = 0;
    } catch {
      /* not seekable yet */
    }
    line.el = el;
    const known = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) entry.length = el.duration;
    };
    known();
    el.addEventListener('loadedmetadata', known);
    el.addEventListener('durationchange', known);
    el.addEventListener('ended', () => (line.ended = true));
    el.addEventListener('error', () => (line.failed = true));
    this.connect(line);
    if (!this.paused) this.start(line);
  }

  /** Into the voice bus, so the Voices slider sets him (#984; the effects bus before it), once the context exists: it is made on the first press. */
  private connect(line: Line) {
    const ctx = this.a.ctx;
    const into = this.a.bus.voice ?? this.a.bus.sfx;
    if (!ctx || !into || !line.el || line.gain) return;
    try {
      line.gain = new GainNode(ctx, { gain: 1 });
      ctx.createMediaElementSource(line.el).connect(line.gain).connect(into);
    } catch {
      line.gain = undefined; // already wired to a context: it plays straight out
    }
  }

  private start(line: Line) {
    const el = line.el;
    if (!el) return;
    line.refused = false;
    void el.play().catch(() => {
      if (this.cur !== line || line.ended) return;
      line.refused = true;
      line.clock = el.currentTime || line.clock;
    });
  }

  /** A press on the page: a line the browser refused joins in where its clock has got to. */
  gesture() {
    const line = this.cur;
    if (!line?.refused || !line.el || this.paused) return;
    this.connect(line);
    try {
      line.el.currentTime = Math.min(line.clock, Math.max(0, (line.el.duration || line.clock) - 0.05));
    } catch {
      /* not seekable: from where it is */
    }
    this.start(line);
  }

  /** The menu (or the page going away) holds his voice; it carries on from the same word. */
  pause(on: boolean) {
    if (on === this.paused) return;
    this.paused = on;
    const line = this.cur;
    if (!line?.el || line.ended) return;
    if (on) line.el.pause();
    else if (!line.refused) this.start(line);
  }

  /** Per frame (real seconds, not while paused): the clock of a line the browser won't play, and the music's duck. */
  update(dt: number) {
    const line = this.cur;
    if (!line || line.ended || this.paused) return;
    if (!line.gain) this.connect(line);
    const len = line.el && Number.isFinite(line.el.duration) ? line.el.duration : undefined;
    if (line.refused || (line.el && line.el.paused && !line.failed)) {
      line.clock += dt;
      if (len !== undefined && line.clock >= len) line.ended = true;
    }
    this.a.duck(NARRATION_DUCK.db, NARRATION_DUCK.hold);
  }

  stop() {
    const line = this.cur;
    this.cur = undefined;
    if (!line?.el) return;
    const el = line.el;
    const g = line.gain;
    const ctx = this.a.ctx;
    // a short fade, so a line cut mid-word never clicks
    if (g && ctx && !el.paused) {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      setTimeout(() => {
        el.pause();
        g.disconnect();
      }, 220);
    } else {
      el.pause();
      g?.disconnect();
    }
  }

  state(): { id: string; at: number; length?: number; ended: boolean } | undefined {
    const line = this.cur;
    if (!line || line.failed || !line.el) return undefined;
    const d = line.el.duration;
    const length = Number.isFinite(d) && d > 0 ? d : undefined;
    const playing = !line.refused && !line.el.paused;
    const at = line.ended ? (length ?? line.clock) : playing ? line.el.currentTime : Math.max(line.clock, line.el.currentTime || 0);
    return { id: line.id, at, length, ended: line.ended };
  }
}
