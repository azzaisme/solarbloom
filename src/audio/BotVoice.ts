/**
 * Bloombot's voice, deciding when it speaks (data/botVoice): reacting to what happens, and chirping to itself as you
 * play. It only decides; `say` is given a set and plays one of its takes (Sfx.botVoice at Bloombot's position).
 * Pure apart from that, so tests drive it with a fake clock and a fixed random.
 */
import { OCCASIONS, POTTER, VOICE_GAP, VOICE_HUSH, type VoiceOccasion, type VoiceSet } from '../data/botVoice';

/** How Bloombot is this frame. */
export interface VoiceState {
  /** walking, running or working */
  moving: boolean;
  /** sitting on a bench or a charger */
  seated: boolean;
  /** its charge, 0 to 1 */
  charge: number;
  /** night: it chirps more softly */
  night: boolean;
  /** a scene, a cinematic, a menu or the pause: it keeps quiet */
  hushed: boolean;
}

export class BotVoice {
  private clock = 0;
  /** when it last said anything */
  private last = -Infinity;
  /** quiet until then (a scene's chirp, the maker speaking) */
  private hushUntil = 0;
  /** when each occasion last made it speak */
  private lastFor: Partial<Record<VoiceOccasion, number>> = {};
  /** seconds to the next chirp to itself */
  private nextPotter: number;
  private turn: Record<string, number> = {};
  /** what it said lately, and when (tests and the debug HUD read it) */
  said: { set: VoiceSet; at: number }[] = [];

  constructor(
    private play: (set: VoiceSet, o: { quiet?: boolean }) => boolean,
    private random: () => number = Math.random,
  ) {
    this.nextPotter = this.between(POTTER.idle.every);
  }

  private between([a, b]: readonly [number, number]): number {
    return a + (b - a) * this.random();
  }
  private pick(key: string, sets: readonly VoiceSet[]): VoiceSet {
    // round the list from a random start, so the same occasion doesn't always open with the same kind
    const i = (this.turn[key] ??= Math.floor(this.random() * sets.length));
    this.turn[key] = i + 1;
    return sets[i % sets.length];
  }
  private speak(set: VoiceSet, quiet = false): boolean {
    if (this.clock - this.last < VOICE_GAP || this.clock < this.hushUntil) return false;
    if (!this.play(set, { quiet })) return false;
    this.last = this.clock;
    this.said.push({ set, at: this.clock });
    if (this.said.length > 40) this.said.shift();
    return true;
  }

  /** Something happened: it may say something about it. True if it did. */
  react(o: VoiceOccasion): boolean {
    const r = OCCASIONS[o];
    const was = this.lastFor[o];
    if (was !== undefined && this.clock - was < r.again) return false;
    if (this.random() >= r.chance) return false;
    if (!this.speak(this.pick(o, r.sets))) return false;
    this.lastFor[o] = this.clock;
    // a reaction counts as its chatter for a while
    this.nextPotter = Math.max(this.nextPotter, 6);
    return true;
  }

  /** Something else is speaking (a scene's chirp, the maker): quiet for a little while. */
  hush(seconds = VOICE_HUSH) {
    this.hushUntil = Math.max(this.hushUntil, this.clock + seconds);
  }

  /** Per frame: chirps to itself now and then, by how it is. */
  update(dt: number, s: VoiceState) {
    this.clock += dt;
    if (s.hushed) {
      // after a scene it waits a little before its first chirp
      this.hushUntil = Math.max(this.hushUntil, this.clock + 2);
      return;
    }
    this.nextPotter -= dt;
    if (this.nextPotter > 0) return;
    const tired = s.charge < POTTER.tiredBelow;
    const way = tired ? 'tired' : s.seated ? 'seated' : s.moving ? 'busy' : 'idle';
    const P = POTTER[way];
    // tired, or at night, it murmurs quietly
    this.speak(this.pick(way, P.sets), tired || s.night);
    this.nextPotter = this.between(P.every);
  }
}
