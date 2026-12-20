// #984: the Keepers' voice sounds. Keepers speak in text; as each line appears its Keeper's own short sound plays
// once (docs/story/script.md, "Keepers' voice sounds"), the way Bloombot's chirps belong to Bloombot. Each Keeper has
// four: `hello` (a greeting, and the sound of any plain line), `pleased`, `thinking` and `sleepy`.
//
// They are designed sounds, played by Sfx with the game's one palette (docs/audio/AUDIO_DIRECTION.md): sine and
// triangle notes, felt-mallet knocks and shaped noise, all low-passed. No square or sawtooth waves, no samples.
// docs/story/keeper-voices.md says what each one is and why it fits its Keeper.

import type { ChirpNote } from './storyGestures';

/** One voice of a Keeper's sound: a chirp note (storyGestures), with the few extras these sounds need. */
export interface VoiceNote extends ChirpNote {
  /** a felt-mallet knock on the note's start (a bell, a tap on wood) */
  mallet?: boolean;
  /** the note's low-pass (Hz): low for something heard through water or wood */
  cutoff?: number;
  /** for a breath: how narrow the band of noise is (a crackle or a tick is narrow, air is wide) */
  q?: number;
}

export type KeeperMood = 'hello' | 'pleased' | 'thinking' | 'sleepy';
export const KEEPER_MOODS: readonly KeeperMood[] = ['hello', 'pleased', 'thinking', 'sleepy'];

export interface KeeperVoice {
  /** the script's words for it ("A crackly radio blip, a bit loud") */
  sound: string;
  /** how loud it sits beside the others (1: the middle) */
  level: number;
  moods: Record<KeeperMood, readonly VoiceNote[]>;
}

// ── small builders, so each Keeper's set reads as what it is ──

/** two notes a few Hz apart beat slowly against each other: a bell under water, a hum, a rumble */
const pair = (f: number, beat: number, n: Omit<VoiceNote, 'f'>): VoiceNote[] => [
  { f, ...n },
  { f: f + beat, ...n, vol: (n.vol ?? 1) * 0.75 },
];
/** a bubble: a short note that jumps up */
const bubble = (f: number, delay: number, vol = 1, dur = 0.06): VoiceNote => ({ f, dur, delay, glide: 1.5, vol });
/** a clock's tick: a narrow click of noise and a clipped note */
const tick = (f: number, delay: number, vol = 1): VoiceNote[] => [
  { f: f * 1.6, dur: 0.03, delay, breath: true, q: 6, attack: 0.002, vol },
  { f, dur: 0.04, delay, type: 'triangle', attack: 0.002, vol: vol * 0.65, cutoff: 5000 },
];
/** a hammer's tap: the thump of the head and the ring of what it hit */
const tap = (f: number, delay: number, vol = 1): VoiceNote[] => [
  { f: 900, dur: 0.05, delay, glide: 0.45, breath: true, q: 1.2, attack: 0.002, vol: vol * 0.8 },
  { f, dur: 0.16, delay, mallet: true, vol },
];
/** a radio's crackle: two specks of narrow noise */
const crackle = (delay: number, vol = 1): VoiceNote[] => [
  { f: 2600, dur: 0.035, delay, breath: true, q: 5, attack: 0.002, vol: vol * 0.9 },
  { f: 3100, dur: 0.03, delay: delay + 0.05, breath: true, q: 5, attack: 0.002, vol: vol * 0.7 },
];

export const KEEPER_VOICES: Record<string, KeeperVoice> = {
  // Pylon passed the mast's orders down the street for years, and is a bit loud: a radio keying on
  pylon: {
    sound: 'A crackly radio blip, a bit loud',
    level: 1.15,
    moods: {
      hello: [...crackle(0), { f: 880, dur: 0.13, delay: 0.09, type: 'triangle', vol: 1.1, cutoff: 2600 }, { f: 1175, dur: 0.16, delay: 0.22, type: 'triangle', vol: 1.1, cutoff: 2800 }, { f: 2200, dur: 0.18, delay: 0.36, breath: true, q: 2, vol: 0.3 }],
      pleased: [...crackle(0), { f: 880, dur: 0.1, delay: 0.09, type: 'triangle', cutoff: 2600 }, { f: 1175, dur: 0.1, delay: 0.19, type: 'triangle', cutoff: 2800 }, { f: 1319, dur: 0.1, delay: 0.29, type: 'triangle', cutoff: 3000 }, { f: 1760, dur: 0.2, delay: 0.39, type: 'triangle', vol: 1.1, cutoff: 3400 }],
      thinking: [{ f: 1800, dur: 0.4, glide: 1.35, breath: true, q: 2, vol: 0.45, attack: 0.05 }, { f: 784, dur: 0.2, delay: 0.1, glide: 0.94, type: 'triangle', cutoff: 2400 }, { f: 880, dur: 0.24, delay: 0.52, glide: 1.06, type: 'triangle', cutoff: 2600 }],
      sleepy: [{ f: 1500, dur: 0.55, glide: 0.7, breath: true, q: 2, vol: 0.3, attack: 0.1 }, { f: 440, dur: 0.65, delay: 0.1, glide: 0.82, type: 'triangle', attack: 0.08, vol: 0.8, cutoff: 1600 }],
    },
  },
  // Tally keeps the market's account books and counts everything: the bell on a till
  tally: {
    sound: "A till's bright ding",
    level: 1,
    moods: {
      hello: [{ f: 3000, dur: 0.025, breath: true, q: 3, attack: 0.002, vol: 0.5 }, { f: 1568, dur: 0.7, delay: 0.05, mallet: true }, { f: 3136, dur: 0.35, delay: 0.05, vol: 0.25, cutoff: 7000 }],
      pleased: [{ f: 3000, dur: 0.025, breath: true, q: 3, attack: 0.002, vol: 0.5 }, { f: 1568, dur: 0.5, delay: 0.05, mallet: true }, { f: 1976, dur: 0.5, delay: 0.19, mallet: true }, { f: 2349, dur: 0.7, delay: 0.33, mallet: true }],
      // counting on the beads, then a ding that asks
      thinking: [{ f: 1047, dur: 0.05, mallet: true, vol: 0.5 }, { f: 1047, dur: 0.05, delay: 0.09, mallet: true, vol: 0.5 }, { f: 1047, dur: 0.05, delay: 0.18, mallet: true, vol: 0.5 }, { f: 1319, dur: 0.55, delay: 0.36, glide: 1.03, mallet: true }],
      sleepy: [{ f: 784, dur: 0.95, mallet: true, attack: 0.03, vol: 0.6 }, { f: 1568, dur: 0.5, attack: 0.05, vol: 0.12 }],
    },
  },
  // Tide is slow and sits by the sea: a bell rung under water, low and muffled, with the water moving over it
  tide: {
    sound: 'A low, slow bell under water',
    level: 1.1,
    moods: {
      hello: [...pair(196, 2.2, { dur: 1.5, attack: 0.03, vol: 1.2, cutoff: 520 }), { f: 392, dur: 1, attack: 0.03, vol: 0.35, cutoff: 700 }, { f: 541, dur: 0.8, attack: 0.02, vol: 0.3, cutoff: 900 }, { f: 260, dur: 1.1, glide: 0.7, breath: true, q: 1.2, vol: 0.3, attack: 0.2 }],
      pleased: [...pair(196, 2.2, { dur: 1.1, attack: 0.03, vol: 1.1, cutoff: 520 }), ...pair(247, 2.6, { dur: 1.3, delay: 0.45, attack: 0.03, vol: 1.1, cutoff: 600 }), { f: 494, dur: 0.9, delay: 0.45, attack: 0.03, vol: 0.3, cutoff: 800 }, bubble(700, 0.95, 0.25, 0.07)],
      thinking: [...pair(165, 1.8, { dur: 1.5, attack: 0.04, glide: 1.03, vol: 1.2, cutoff: 480 }), { f: 330, dur: 1, attack: 0.04, vol: 0.3, cutoff: 650 }, bubble(620, 0.5, 0.22, 0.07), bubble(760, 0.64, 0.18, 0.07)],
      sleepy: [...pair(147, 1.4, { dur: 1.9, attack: 0.25, vol: 1.1, cutoff: 420 }), { f: 294, dur: 1.4, attack: 0.25, vol: 0.25, cutoff: 560 }, { f: 220, dur: 1.5, glide: 0.75, breath: true, q: 1.2, vol: 0.22, attack: 0.4 }],
    },
  },
  // Moss looks after the wood, says "Mm" and is in no hurry: a hum with a knock on wood in it
  moss: {
    sound: 'A soft wooden hum',
    level: 1,
    moods: {
      hello: [{ f: 392, dur: 0.07, mallet: true, vol: 0.45 }, ...pair(165, 1.6, { dur: 0.65, delay: 0.02, type: 'triangle', attack: 0.09, vol: 1.1, cutoff: 700 })],
      pleased: [{ f: 392, dur: 0.07, mallet: true, vol: 0.45 }, { f: 494, dur: 0.07, delay: 0.12, mallet: true, vol: 0.45 }, ...pair(165, 1.6, { dur: 0.7, delay: 0.2, glide: 1.19, type: 'triangle', attack: 0.08, vol: 1.1, cutoff: 800 })],
      thinking: [...pair(147, 1.3, { dur: 1.05, glide: 0.97, type: 'triangle', attack: 0.15, vol: 1.1, cutoff: 650 })],
      sleepy: [...pair(123.5, 1.1, { dur: 1.35, glide: 0.88, type: 'triangle', attack: 0.25, vol: 0.9, cutoff: 560 })],
    },
  },
  // Sluice minds the pipes, talks fast and says sorry a lot: water hurrying through a pipe
  sluice: {
    sound: 'A quick nervous gurgle',
    level: 1,
    moods: {
      hello: [bubble(520, 0), bubble(430, 0.07), bubble(610, 0.13, 1, 0.05), bubble(480, 0.19, 1, 0.07), bubble(700, 0.26, 0.7, 0.05), { f: 900, dur: 0.3, glide: 1.6, breath: true, q: 1.5, vol: 0.22 }],
      pleased: [bubble(440, 0), bubble(520, 0.06), bubble(620, 0.12), bubble(740, 0.18), bubble(880, 0.24), { f: 988, dur: 0.16, delay: 0.31, glide: 1.12 }],
      // a stammer: two bubbles, a stop, two lower, and a note that sinks
      thinking: [bubble(520, 0), bubble(460, 0.07), bubble(430, 0.3), bubble(390, 0.37), { f: 392, dur: 0.18, delay: 0.62, glide: 0.85, vol: 0.8 }],
      sleepy: [{ f: 260, dur: 0.2, glide: 1.3, attack: 0.04, vol: 0.7 }, { f: 230, dur: 0.24, delay: 0.42, glide: 1.25, attack: 0.05, vol: 0.55 }, { f: 500, dur: 0.6, glide: 0.8, breath: true, q: 1, vol: 0.14, attack: 0.15 }],
    },
  },
  // Tock still winds the stopped clock every Sunday and says little: tick, tock
  tock: {
    sound: 'Two clipped ticks',
    level: 1,
    moods: {
      hello: [...tick(1480, 0), ...tick(988, 0.24)],
      pleased: [...tick(1480, 0), ...tick(988, 0.16), ...tick(1760, 0.32)],
      // the second one late, and falling: a clock that is not sure
      thinking: [...tick(1480, 0), { f: 1500, dur: 0.03, delay: 0.52, breath: true, q: 6, attack: 0.002, vol: 0.7 }, { f: 988, dur: 0.09, delay: 0.52, glide: 0.88, type: 'triangle', attack: 0.002, vol: 0.5, cutoff: 4000 }],
      // a clock running down: one low tock, and a long while later a fainter one
      sleepy: [...tick(784, 0, 0.6), ...tick(988, 0.85, 0.3)],
    },
  },
  // Gable mends the roofs and is cheerful about it: a hammer, tap-tap
  gable: {
    sound: 'A cheerful tap of a hammer',
    level: 1,
    moods: {
      hello: [...tap(587, 0), ...tap(659, 0.17)],
      pleased: [...tap(587, 0), ...tap(659, 0.14), ...tap(880, 0.3, 1.1)],
      thinking: [...tap(587, 0), { f: 494, dur: 0.2, delay: 0.5, glide: 0.96, mallet: true, vol: 0.6 }],
      // one dull tap, and the hammer put down
      sleepy: [{ f: 392, dur: 0.22, mallet: true, vol: 0.6 }, { f: 600, dur: 0.4, delay: 0.25, glide: 0.5, breath: true, q: 1, vol: 0.18, attack: 0.08 }],
    },
  },
  // Fern keeps the seeds under glass and is quiet: the smallest chime, a pane touched with a fingernail
  fern: {
    sound: 'A tiny glass chime, quiet',
    level: 0.6,
    moods: {
      hello: [{ f: 2637, dur: 0.7, mallet: true, vol: 0.7, cutoff: 8000 }, { f: 3520, dur: 0.5, delay: 0.09, vol: 0.3, cutoff: 8000 }],
      pleased: [{ f: 2093, dur: 0.6, mallet: true, vol: 0.6, cutoff: 8000 }, { f: 2637, dur: 0.6, delay: 0.11, mallet: true, vol: 0.6, cutoff: 8000 }, { f: 3136, dur: 0.75, delay: 0.22, mallet: true, vol: 0.6, cutoff: 8000 }],
      thinking: [{ f: 2349, dur: 0.6, glide: 1.02, mallet: true, vol: 0.7, cutoff: 8000 }, { f: 2349, dur: 0.5, delay: 0.28, vol: 0.3, cutoff: 8000 }],
      sleepy: [{ f: 1760, dur: 1, attack: 0.05, vol: 0.55, cutoff: 6000 }, { f: 2637, dur: 0.6, delay: 0.2, attack: 0.05, vol: 0.15, cutoff: 8000 }],
    },
  },
  // Vega watches the sky from the hill: air and starlight, no edge to it at all
  vega: {
    sound: 'An airy shimmer',
    level: 0.9,
    moods: {
      hello: [{ f: 3200, dur: 0.7, glide: 1.7, breath: true, q: 0.8, attack: 0.18, vol: 0.5 }, { f: 1976, dur: 0.8, delay: 0.05, attack: 0.15, vol: 0.45, cutoff: 6000 }, { f: 2960, dur: 0.8, delay: 0.15, attack: 0.2, vol: 0.3, cutoff: 8000 }, { f: 2349, dur: 0.7, delay: 0.25, attack: 0.2, vol: 0.3, cutoff: 7000 }],
      pleased: [{ f: 2800, dur: 0.8, glide: 2, breath: true, q: 0.8, attack: 0.15, vol: 0.5 }, { f: 1568, dur: 0.6, attack: 0.08, vol: 0.4, cutoff: 5000 }, { f: 1976, dur: 0.6, delay: 0.08, attack: 0.08, vol: 0.4, cutoff: 6000 }, { f: 2349, dur: 0.6, delay: 0.16, attack: 0.08, vol: 0.4, cutoff: 7000 }, { f: 2960, dur: 0.8, delay: 0.24, attack: 0.08, vol: 0.4, cutoff: 8000 }],
      // the air goes up, and comes back down: a thought turned over
      thinking: [{ f: 3000, dur: 0.45, glide: 1.4, breath: true, q: 0.8, attack: 0.15, vol: 0.45 }, { f: 4200, dur: 0.5, delay: 0.45, glide: 0.62, breath: true, q: 0.8, attack: 0.1, vol: 0.4 }, { f: 1760, dur: 0.9, glide: 1.05, attack: 0.2, vol: 0.4, cutoff: 5000 }],
      sleepy: [{ f: 2600, dur: 1, glide: 0.46, breath: true, q: 0.8, attack: 0.3, vol: 0.4 }, { f: 1175, dur: 1.1, glide: 0.94, attack: 0.3, vol: 0.4, cutoff: 3500 }],
    },
  },
  // Atlas is the oldest and the biggest, and slow to say anything: stone moving, a long way down
  atlas: {
    sound: 'A deep, slow rumble',
    level: 1.1,
    moods: {
      hello: [...pair(82.4, 3.2, { dur: 1.25, attack: 0.14, vol: 1.6, cutoff: 400 }), { f: 164.8, dur: 1, type: 'triangle', attack: 0.16, vol: 0.5, cutoff: 500 }, { f: 110, dur: 1.1, glide: 0.7, breath: true, q: 1.2, attack: 0.2, vol: 0.5 }],
      pleased: [...pair(82.4, 3.2, { dur: 0.9, glide: 1.19, attack: 0.12, vol: 1.6, cutoff: 420 }), ...pair(110, 3.6, { dur: 1.1, delay: 0.55, attack: 0.12, vol: 1.5, cutoff: 460 }), { f: 220, dur: 0.9, delay: 0.55, type: 'triangle', attack: 0.14, vol: 0.45, cutoff: 600 }],
      thinking: [...pair(73.4, 2.8, { dur: 1.7, attack: 0.25, vol: 1.6, cutoff: 380 }), { f: 146.8, dur: 1.4, type: 'triangle', attack: 0.28, vol: 0.45, cutoff: 460 }],
      sleepy: [...pair(61.7, 1.9, { dur: 2, glide: 0.9, attack: 0.35, vol: 1.5, cutoff: 340 }), { f: 123.5, dur: 1.6, glide: 0.9, type: 'triangle', attack: 0.35, vol: 0.4, cutoff: 420 }, { f: 90, dur: 1.6, glide: 0.7, breath: true, q: 1.2, attack: 0.4, vol: 0.35 }],
    },
  },
};

export const KEEPER_VOICE_IDS = Object.keys(KEEPER_VOICES);

/**
 * The notes a Keeper's sound plays, in a mood. `vary` (-1..1) moves the whole sound up or down a little (3% at
 * most), so the same sound on two lines running is never quite the same. Pure, so tests can read it. A name that
 * is no Keeper's plays nothing.
 */
export function keeperVoiceNotes(keeper: string, mood: KeeperMood = 'hello', vary = 0): VoiceNote[] {
  const v = KEEPER_VOICES[keeper];
  if (!v) return [];
  const k = 1 + 0.03 * Math.max(-1, Math.min(1, vary));
  return v.moods[mood].map((n) => ({ ...n, f: n.f * k, vol: (n.vol ?? 1) * v.level }));
}

/** How long a Keeper's sound lasts (seconds). */
export function keeperVoiceLength(keeper: string, mood: KeeperMood = 'hello'): number {
  return Math.max(0, ...keeperVoiceNotes(keeper, mood).map((n) => (n.delay ?? 0) + n.dur));
}

const SLEEPY = /sleep|asleep|drows|yawn|mumbl|stir|doz|dream|half awake|waking/i;
const PLEASED = /pleased|happy|delight|proud|laugh|bright|beam|warm|cheer|glad|grin|smil/i;
const THINKING = /think|quiet|slow|to (them|it|him|her)self|unsure|worr|puzzl|wonder|frown|pause|soft|low|sorry/i;

/**
 * Which of a Keeper's four sounds a line gets, from how the script says it is said (`manner`: "sleepy", "pleased")
 * and, without one, from the line itself: a question or a line that trails in is `thinking`, one with an
 * exclamation mark is `pleased`, anything else is the plain `hello`.
 */
export function keeperMood(line: { text: string; manner?: string }): KeeperMood {
  const m = line.manner ?? '';
  if (SLEEPY.test(m)) return 'sleepy';
  if (PLEASED.test(m)) return 'pleased';
  if (THINKING.test(m)) return 'thinking';
  const t = line.text.trim();
  // a sleepy line in the script trails in and out: "…stock's low… the market's low on everything…"
  if (/^(…|\.\.\.)/.test(t) && /(…|\.\.\.)\s*\S/.test(t.slice(1))) return 'sleepy';
  if (/!/.test(t)) return 'pleased';
  if (/\?\s*$/.test(t) || /^(…|\.\.\.|Mm|Hm|Hmm|Well|Oh\b)/.test(t)) return 'thinking';
  return 'hello';
}
