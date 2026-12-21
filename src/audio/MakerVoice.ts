import { audioUrl } from './AudioAssets';
import { type AudioDirector } from './AudioDirector';
import { makerClips } from '../data/makerVoice';

/** A short breath before he starts, so the page is on screen first (seconds). */
export const VOICE_LEAD = 0.35;
/** A stopped line fades out over this long, never a click (seconds). */
export const VOICE_FADE = 0.12;

/**
 * #984: the maker reading aloud. One line at a time: starting a line stops the one before it, so nothing ever plays
 * over itself when a line is skipped or another page is opened. Each recording is fetched when it is asked for and
 * let go when it ends (a minute of speech decoded is some megabytes: none is kept). While he reads, the score and
 * the world's sound step back under him (AudioDirector.setUnderVoice).
 *
 * A line with no recording in the build, or asked for before the first press unlocked sound, is silent: the words
 * are always on screen.
 */
export class MakerVoice {
  /** the line being read now (its recording number, V08…), or loading to be read */
  current?: string;
  /** every line that has started to sound, oldest first (the debug HUD and tests read it) */
  readonly started: string[] = [];
  /** lines asked for that had no recording in the build */
  readonly missing = new Set<string>();
  private token = 0;
  private sources: AudioBufferSourceNode[] = [];
  private gain?: GainNode;

  constructor(private readonly a: AudioDirector) {}

  get speaking(): boolean {
    return !!this.current;
  }

  /** Has this line a recording in the build? */
  has(line: string): boolean {
    return makerClips(line).clips.every((c) => !!audioUrl(c));
  }

  /**
   * Reads a line. Returns whether it will sound (false: no recording, or sound is still locked). `onEnd` is called
   * once, when the line has been read to its end or was stopped. `lead`: the breath before he starts (seconds).
   */
  play(line: string, onEnd?: (how: 'done' | 'stopped') => void, lead = VOICE_LEAD): boolean {
    this.stop();
    const ctx = this.a.ctx;
    const out = this.a.bus.voice;
    const { clips, gap } = makerClips(line);
    const urls = clips.map((c) => audioUrl(c));
    if (urls.some((u) => !u)) {
      this.missing.add(line);
      return false;
    }
    if (!ctx || !out) return false;
    const token = ++this.token;
    this.current = line;
    this.onEnd = onEnd;
    this.a.setUnderVoice(true);
    void Promise.all(urls.map((u) => fetch(u!).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))))
      .then((buffers) => {
        if (token !== this.token) return; // stopped, or another line asked for, while it loaded
        const gain = new GainNode(ctx, { gain: 1 });
        gain.connect(out);
        this.gain = gain;
        let t = ctx.currentTime + Math.max(0, lead);
        buffers.forEach((buffer, i) => {
          const src = new AudioBufferSourceNode(ctx, { buffer });
          src.connect(gain);
          src.start(t);
          t += buffer.duration + gap;
          this.sources.push(src);
          if (i === buffers.length - 1) src.onended = () => token === this.token && this.finish('done');
        });
        this.started.push(line);
        if (this.started.length > 40) this.started.shift();
      })
      .catch(() => {
        if (token !== this.token) return;
        this.missing.add(line);
        this.finish('stopped');
      });
    return true;
  }

  /** Stops the line being read (a skip, the page closed, another line starting). Safe to call when nothing plays. */
  stop() {
    if (!this.current) return;
    const ctx = this.a.ctx;
    const gain = this.gain;
    const sources = this.sources;
    if (ctx && gain) {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + VOICE_FADE);
      for (const s of sources) {
        s.onended = null;
        try {
          s.stop(t + VOICE_FADE + 0.02);
        } catch {
          /* not started yet */
        }
      }
      setTimeout(() => gain.disconnect(), (VOICE_FADE + 0.1) * 1000);
    }
    this.finish('stopped');
  }

  private onEnd?: (how: 'done' | 'stopped') => void;
  private finish(how: 'done' | 'stopped') {
    if (how === 'done') this.gain?.disconnect();
    this.token++;
    this.current = undefined;
    this.sources = [];
    this.gain = undefined;
    this.a.setUnderVoice(false);
    const cb = this.onEnd;
    this.onEnd = undefined;
    cb?.(how);
  }
}
