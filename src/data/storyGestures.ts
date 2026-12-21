import type { ActChannel, ActId } from './botActs';

/**
 * #978: how Bloombot takes part in a story scene. It never speaks words (owner, 7 Dec 2026): it answers with a chirp
 * and a gesture, and the Keepers carry the words. The script (docs/story/script.md, "How to read a scene") names one
 * small set of sounds and gestures that every scene draws from; this file is that set, as data:
 *
 *   CHIRPS          Bloombot's sounds (hello, question, happy trill, soft coo, worried warble, sleepy beep, and the
 *                   few extra sounds the scenes ask for: a determined "hup", a tiny gasp, a puff of effort)
 *   GESTURES        Bloombot's gestures, as keyframed poses drawn over its idle clip (the same channels as its acts,
 *                   src/data/botActs.ts), each with the visor face and chirp that go with it
 *   KEEPER_POSES    the Keepers' few scene poses (they share Bloombot's rig, so the same channels drive them)
 *   SCRIPT_WORDS    the script's words for each gesture and sound, so scene data written from the script maps to ids
 *   REPLY_CUES      every reply choice in the script, acted out
 *
 * A gesture eases in from the clip and back out to it. A held one (sit, step back, crouch, a look that holds) stays
 * at its last key until the next gesture or the scene's end. Reduced motion keeps the meaning without the motion:
 * the gesture's still pose (its pose at `still`, eased in gently and held) with its face and its chirp.
 */

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ chirps â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type ChirpId = 'hello' | 'question' | 'trill' | 'coo' | 'warble' | 'sleepy' | 'determined' | 'gasp' | 'puff';

/** One note of a chirp: a designed voice in Sfx (frequency in Hz, seconds, glide as a ratio over its length). */
export interface ChirpNote {
  f: number;
  dur: number;
  delay?: number;
  glide?: number;
  vol?: number;
  type?: OscillatorType;
  attack?: number;
  /** a breath of shaped noise instead of a note: band from `f` to `f Ã— glide` */
  breath?: boolean;
}

export interface ChirpDef {
  /** what it means, in the script's words */
  meaning: string;
  /** the mood it reads as (the four the issue asks for, and the rest) */
  mood: 'happy' | 'curious' | 'sad' | 'determined' | 'calm' | 'sleepy' | 'surprised' | 'effort';
  notes: readonly ChirpNote[];
}

/**
 * Bloombot's voice: bright little sine and triangle notes with glides, low-passed like every designed sound in the
 * game (nothing shrill). Its middle sits around 600â€“900 Hz, above the Keepers' voice sounds and the music's melody.
 */
export const CHIRPS: Record<ChirpId, ChirpDef> = {
  // two quick notes going up
  hello: { meaning: 'greeting, pleased', mood: 'happy', notes: [{ f: 660, dur: 0.1, glide: 1.04 }, { f: 880, dur: 0.14, delay: 0.11, glide: 1.06 }] },
  // one note that bends up at the end
  question: { meaning: 'a question, curious', mood: 'curious', notes: [{ f: 560, dur: 0.32, glide: 1.55, type: 'triangle' }] },
  // a quick run of notes, for delight or pride
  trill: {
    meaning: 'delight or pride',
    mood: 'happy',
    notes: [
      { f: 660, dur: 0.07 },
      { f: 784, dur: 0.07, delay: 0.06 },
      { f: 880, dur: 0.07, delay: 0.12 },
      { f: 1047, dur: 0.07, delay: 0.18 },
      { f: 1175, dur: 0.16, delay: 0.24, glide: 1.05 },
    ],
  },
  // low and round: comfort, sympathy, "I'm here"
  coo: { meaning: "comfort, sympathy, I'm here", mood: 'calm', notes: [{ f: 330, dur: 0.5, glide: 0.9, attack: 0.07 }, { f: 165, dur: 0.45, vol: 0.4, attack: 0.08 }] },
  // a wobble down: unsure, sorry, a bit scared
  warble: {
    meaning: 'unsure, sorry, a bit scared',
    mood: 'sad',
    notes: [
      { f: 720, dur: 0.13, glide: 0.9, type: 'triangle' },
      { f: 640, dur: 0.13, delay: 0.11, glide: 0.88, type: 'triangle' },
      { f: 540, dur: 0.24, delay: 0.22, glide: 0.82, type: 'triangle' },
    ],
  },
  // one slow low note, eyes half shut
  sleepy: { meaning: 'sleepy', mood: 'sleepy', notes: [{ f: 260, dur: 0.75, glide: 0.86, attack: 0.1 }] },
  // two firm level notes and a lift: "hup, hup!", ready to try
  determined: {
    meaning: 'ready, set on it',
    mood: 'determined',
    notes: [
      { f: 494, dur: 0.09, type: 'triangle' },
      { f: 494, dur: 0.09, delay: 0.12, type: 'triangle' },
      { f: 659, dur: 0.16, delay: 0.24, glide: 1.03, type: 'triangle' },
    ],
  },
  // a tiny gasp of a beep (peeking over the edge)
  gasp: { meaning: 'a tiny gasp', mood: 'surprised', notes: [{ f: 990, dur: 0.07, glide: 1.3, vol: 0.7 }] },
  // a puff of effort (heaving at a block it can't budge)
  puff: { meaning: 'a puff of effort', mood: 'effort', notes: [{ f: 900, dur: 0.32, glide: 0.45, breath: true, vol: 0.8 }, { f: 220, dur: 0.22, glide: 0.75, vol: 0.5, delay: 0.04 }] },
};

export const CHIRP_IDS = Object.keys(CHIRPS) as ChirpId[];

/** How a chirp can be said: quietly, softly (slower and lower), twice in a row, or long (the Great Bloom's trill). */
export interface ChirpHow {
  quiet?: boolean;
  soft?: boolean;
  twice?: boolean;
  long?: boolean;
}

/** The notes a chirp plays, said `how`: pure, so tests can read them. */
export function chirpNotes(id: ChirpId, how: ChirpHow = {}): ChirpNote[] {
  let notes = CHIRPS[id].notes.map((n) => ({ ...n }));
  if (how.long) {
    // the run goes on up and comes back down, three times as long
    const run = notes.slice(0, -1);
    const end = notes[notes.length - 1];
    const span = (end.delay ?? 0) + 0.06;
    notes = [...run, ...run.map((n) => ({ ...n, f: n.f * 1.122, delay: (n.delay ?? 0) + span })), ...run.map((n) => ({ ...n, f: n.f * 1.26, delay: (n.delay ?? 0) + span * 2 })), { ...end, f: end.f * 1.26, dur: end.dur * 2.4, delay: span * 3 }];
  }
  if (how.soft) notes = notes.map((n) => ({ ...n, f: n.f * 0.89, dur: n.dur * 1.25, delay: (n.delay ?? 0) * 1.25, attack: Math.max(n.attack ?? 0.006, 0.04) }));
  if (how.twice) {
    const len = Math.max(...notes.map((n) => (n.delay ?? 0) + n.dur));
    notes = [...notes, ...notes.map((n) => ({ ...n, f: n.f * 1.06, delay: (n.delay ?? 0) + len + 0.06 }))];
  }
  const vol = how.quiet ? 0.45 : how.soft ? 0.75 : 1;
  return notes.map((n) => ({ ...n, vol: (n.vol ?? 1) * vol }));
}

/** How long a chirp lasts, said `how` (seconds). */
export function chirpLength(id: ChirpId, how: ChirpHow = {}): number {
  return Math.max(...chirpNotes(id, how).map((n) => (n.delay ?? 0) + n.dur));
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ gestures â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/** The visor faces a gesture can show (BloombotVisuals FACES): happy is the eyes curved up, tired drooping. */
export type GestureFace = 'happy' | 'surprised' | 'wink' | 'content' | 'tired' | 'sad';

export type GestureId =
  | 'nod'
  | 'shake'
  | 'tilt'
  | 'look'
  | 'point'
  | 'wave'
  | 'hop'
  | 'clamber'
  | 'shrug'
  | 'sit'
  | 'pat'
  | 'holdOut'
  | 'offerHand'
  | 'leanIn'
  | 'stepBack'
  | 'bow'
  | 'crouch'
  | 'holdUp'
  | 'hug'
  | 'heave'
  | 'tap'
  | 'peek'
  | 'pushAway'
  | 'takeHands'
  | 'freeze'
  | 'lookSelf'
  | 'droop'
  | 'lidOff'
  | 'spin';

/**
 * A pose in time: the channels (degrees; botActs.ts says which way each turns) and, for a few gestures, `lift` (the
 * model up off its feet, world units: a hop) and `back` (moved back from where it stands: a step back).
 */
export type GesturePose = Partial<Record<ActChannel | 'lift' | 'back' | 'aim', number>>;
export const GESTURE_CHANNELS = ['lean', 'twist', 'knee', 'headPitch', 'headYaw', 'headRoll', 'lRaise', 'lOut', 'lElbow', 'rRaise', 'rOut', 'rElbow', 'lift', 'back', 'aim'] as const;
export type GestureChannel = (typeof GESTURE_CHANNELS)[number];

export interface GestureKey {
  t: number;
  pose: GesturePose;
}

export interface GestureDef {
  /** what it is, in the script's words */
  says: string;
  /**
   * The keys, in time order, from t 0. The first and (for one that isn't held) the last are the clip's own pose (no
   * channels): it eases in from what the body was doing and back out to it. Between keys it eases (smoothstep).
   */
  keys: readonly GestureKey[];
  /** stays at its last key until the next gesture or the scene's end */
  hold?: boolean;
  /** loops between these two times while it runs (a Keeper talking) */
  loop?: readonly [number, number];
  /** the moment whose pose is the still pose (reduced motion): the one that says what it means */
  still: number;
  /** its visor face while it runs */
  face?: GestureFace;
  /** the chirp it says by itself, and when (seconds in) */
  chirp?: { id: ChirpId; at: number };
  /**
   * Turned toward a target: 'head' (the head turns and tips toward it; the body turns too when it is well off to one
   * side) or 'point' (the body turns to it, the head follows and the right arm points: up or down as it lies)
   */
  aim?: 'head' | 'point';
  /** sits: on the ground (cross-legged) or on a seat the scene gives (BloombotVisuals.setPose) */
  sit?: boolean;
}

/**
 * #981: when, in Bloombot's `lidOff` gesture, the right hand takes the lid off the thing it holds, and lets go of it
 * over the ground beside it (seconds in); `drop` the seconds the lid takes to settle (rendering/HeldItem).
 */
export const LID_OFF = { pick: 0.75, set: 1.9, drop: 0.35, lift: 0.3, out: 0.48 } as const;
/**
 * #981 (script 48): in Bloombot's `spin` gesture, when the right hand's finger flicks the thing's top round (seconds
 * in), how fast it then turns (turns a second) and how long it takes to run down to a stop (rendering/HeldItem).
 */
export const SPIN = { flick: 0.7, turns: 0.9, slow: 4.5 } as const;
const LID_OFF_KEYS = LID_OFF;
/** both hands out in front, holding a thing to look at (the lid's gesture starts and ends here) */
const HOLD_FRONT: GesturePose = { lRaise: 66, rRaise: 66, lElbow: 34, rElbow: 34, lOut: 4, rOut: 4, lean: 4, headPitch: 14 };

/** Keys from a list of [t, pose] pairs. */
const k = (...ks: [number, GesturePose][]): GestureKey[] => ks.map(([t, pose]) => ({ t, pose }));
const REST: GesturePose = {};

export const GESTURES: Record<GestureId, GestureDef> = {
  // the head dips twice, the second smaller
  nod: { says: 'nod', keys: k([0, REST], [0.18, { headPitch: 26, lean: 6 }], [0.36, { headPitch: -4 }], [0.54, { headPitch: 19, lean: 4 }], [0.8, REST]), still: 0.18 },
  // the head turns side to side, smaller each time
  shake: {
    says: 'shake of the head',
    keys: k([0, REST], [0.16, { headYaw: 30, headPitch: 5, twist: 4 }], [0.38, { headYaw: -30, headPitch: 5, twist: -4 }], [0.6, { headYaw: 22, headPitch: 4, twist: 3 }], [0.8, { headYaw: -14, headPitch: 3 }], [1.0, REST]),
    still: 0.16,
  },
  // the head tips over to one side and stays a moment
  tilt: { says: 'head tilt', keys: k([0, REST], [0.3, { headRoll: 26, headPitch: -4, lean: -2 }], [1.4, { headRoll: 26, headPitch: -4, lean: -2 }], [1.75, REST]), still: 0.5 },
  // turns to look at something (the speaker, a named thing, up at the sky, down at the ground); holds while it looks
  look: { says: 'look (at a named thing)', keys: k([0, { aim: 0 }], [0.35, { aim: 1 }], [1.8, { aim: 1 }], [2.15, { aim: 0 }]), still: 0.5, aim: 'head' },
  // arm out and the head turned the same way
  point: {
    says: 'point (arm out, head turned the same way)',
    keys: k([0, { aim: 0 }], [0.35, { aim: 1, rRaise: 84, rOut: 6, rElbow: 4, lean: 4 }], [1.7, { aim: 1, rRaise: 84, rOut: 6, rElbow: 4, lean: 4 }], [2.05, { aim: 0 }]),
    still: 0.6,
    aim: 'point',
  },
  // the hand up and out, waving from the elbow
  wave: {
    says: 'wave',
    keys: k(
      [0, REST],
      [0.25, { rOut: 140, rRaise: 24, rElbow: 20, headRoll: 8, headPitch: -6 }],
      [0.42, { rOut: 140, rRaise: 24, rElbow: 52, headRoll: 10, headPitch: -6 }],
      [0.59, { rOut: 140, rRaise: 24, rElbow: 14, headRoll: 6, headPitch: -6 }],
      [0.76, { rOut: 140, rRaise: 24, rElbow: 52, headRoll: 10, headPitch: -6 }],
      [0.93, { rOut: 140, rRaise: 24, rElbow: 18, headRoll: 8, headPitch: -6 }],
      [1.3, REST],
    ),
    still: 0.25,
    face: 'happy',
  },
  // a crouch, up off its feet with its arms up, and down again
  hop: {
    says: 'hop',
    keys: k(
      [0, REST],
      [0.14, { knee: 26, lean: 10, lRaise: 10, rRaise: 10 }],
      [0.32, { lift: 0.24, knee: 4, lean: -4, lRaise: 60, rRaise: 60, lOut: 30, rOut: 30 }],
      [0.5, { lift: 0, knee: 22, lean: 8, lRaise: 30, rRaise: 30, lOut: 20, rOut: 20 }],
      [0.8, REST],
    ),
    still: 0.32,
    face: 'happy',
  },
  // the intro: a small robot getting over the side of a boat onto the jetty, the hard way (IntroWorld INTRO_CLIMB has
  // the same beats and moves it along its path): hands up on the rim; a heave, legs tucked; it slides back down; a
  // shake of the head; a harder heave, twisting, up and over; it teeters on the rim, arms out; tips onto the planks,
  // lands in a crouch and stands up, arms out: made it
  clamber: {
    says: 'clambers out',
    keys: k(
      [0, REST],
      [0.45, { lRaise: 120, rRaise: 120, lElbow: 30, rElbow: 30, lean: 10, knee: 10, headPitch: -10 }],
      [0.95, { lRaise: 95, rRaise: 95, lElbow: 70, rElbow: 70, lean: 24, knee: 46, headPitch: -4 }],
      [1.2, { lRaise: 125, rRaise: 125, lElbow: 15, rElbow: 15, lean: 6, knee: 8, headPitch: 8 }],
      [1.35, { lRaise: 120, rRaise: 120, lElbow: 20, rElbow: 20, lean: 6, knee: 10, headRoll: 14 }],
      [1.48, { lRaise: 120, rRaise: 120, lElbow: 20, rElbow: 20, lean: 6, knee: 10, headRoll: -14 }],
      [1.6, { lRaise: 122, rRaise: 122, lElbow: 24, rElbow: 24, lean: 8, knee: 20, headPitch: -10 }],
      [2.2, { lRaise: 70, rRaise: 70, lElbow: 85, rElbow: 85, lean: 34, knee: 60, twist: 12, headPitch: -2 }],
      [2.45, { lRaise: 40, rRaise: 40, lOut: 50, rOut: 50, lean: 40, knee: 50, twist: -8 }],
      [2.6, { lRaise: 40, rRaise: 40, lOut: 62, rOut: 34, lean: 36, knee: 50, twist: 8 }],
      [2.9, { lRaise: 60, rRaise: 60, lOut: 40, rOut: 40, lean: 20, knee: 30 }],
      [3.05, { lRaise: 20, rRaise: 20, lOut: 30, rOut: 30, lean: 18, knee: 48 }],
      [3.4, { lRaise: 50, rRaise: 50, lOut: 34, rOut: 34, knee: 4, headPitch: -6 }],
      [3.8, REST],
    ),
    still: 1.2,
  },
  // the shoulders up, palms turned up and out, the head on one side
  shrug: {
    says: 'shrug',
    keys: k([0, REST], [0.3, { lOut: 34, rOut: 34, lRaise: 26, rRaise: 26, lElbow: 70, rElbow: 70, headRoll: 12, lean: -3 }], [0.9, { lOut: 34, rOut: 34, lRaise: 26, rRaise: 26, lElbow: 70, rElbow: 70, headRoll: 12, lean: -3 }], [1.25, REST]),
    still: 0.5,
  },
  // sits down (on the ground, cross-legged, or on the seat the scene gives) and stays sitting
  sit: { says: 'sit', keys: k([0, REST], [0.5, { headPitch: 6 }]), hold: true, still: 0.5, sit: true },
  // reaches up and pats, three little pats
  pat: {
    says: 'pat',
    keys: k(
      [0, REST],
      [0.3, { rRaise: 96, rElbow: 14, rOut: 4, lean: 8, headPitch: -4 }],
      [0.44, { rRaise: 86, rElbow: 34, rOut: 4, lean: 8, headPitch: -4 }],
      [0.58, { rRaise: 96, rElbow: 14, rOut: 4, lean: 8, headPitch: -4 }],
      [0.72, { rRaise: 86, rElbow: 34, rOut: 4, lean: 8, headPitch: -4 }],
      [0.86, { rRaise: 96, rElbow: 14, rOut: 4, lean: 8, headPitch: -4 }],
      [1.0, { rRaise: 86, rElbow: 34, rOut: 4, lean: 8, headPitch: -4 }],
      [1.35, REST],
    ),
    still: 0.3,
  },
  // both arms out in front, holding something out (or out to take it)
  holdOut: {
    says: 'hold out (an item)',
    keys: k([0, REST], [0.35, { lRaise: 74, rRaise: 74, lElbow: 18, rElbow: 18, lOut: 6, rOut: 6, lean: 6, headPitch: 10 }], [1.5, { lRaise: 74, rRaise: 74, lElbow: 18, rElbow: 18, lOut: 6, rOut: 6, lean: 6, headPitch: 10 }], [1.85, REST]),
    still: 0.6,
  },
  // one hand held out (to shake, or palm up to catch the rain)
  offerHand: {
    says: 'holds out a hand',
    keys: k([0, REST], [0.35, { rRaise: 70, rElbow: 14, rOut: 2, lean: 5, headPitch: 6 }], [1.4, { rRaise: 70, rElbow: 14, rOut: 2, lean: 5, headPitch: 6 }], [1.75, REST]),
    still: 0.6,
  },
  // leans in to listen, the head a little on one side
  leanIn: { says: 'lean in', keys: k([0, REST], [0.4, { lean: 20, knee: 6, headPitch: 6, headRoll: -12 }], [1.9, { lean: 20, knee: 6, headPitch: 6, headRoll: -12 }], [2.3, REST]), still: 0.6 },
  // a little step back, arms coming up a touch; stays back
  stepBack: { says: 'step back', keys: k([0, REST], [0.2, { back: 0.12, knee: 10, lean: -6, lOut: 12, rOut: 12 }], [0.45, { back: 0.3, knee: 4, lean: -4, lOut: 8, rOut: 8 }], [0.7, { back: 0.32 }]), hold: true, still: 0.45 },
  // bows low from the waist, head down, and comes back up slowly
  bow: { says: 'bow', keys: k([0, REST], [0.45, { lean: 42, headPitch: 22, knee: 6, lRaise: 8, rRaise: 8 }], [1.2, { lean: 42, headPitch: 22, knee: 6, lRaise: 8, rRaise: 8 }], [1.8, REST]), still: 0.6 },
  // down on its heels, nose to the ground; stays down
  crouch: { says: 'crouch', keys: k([0, REST], [0.45, { knee: 58, lean: 32, headPitch: 28, lRaise: 34, rRaise: 34, lElbow: 30, rElbow: 30 }]), hold: true, still: 0.45 },
  // holds something up in both hands to look at it
  holdUp: {
    says: 'holds it up',
    keys: k([0, REST], [0.4, { lRaise: 128, rRaise: 128, lElbow: 34, rElbow: 34, lOut: -4, rOut: -4, headPitch: -18, lean: -4 }], [1.6, { lRaise: 128, rRaise: 128, lElbow: 34, rElbow: 34, lOut: -4, rOut: -4, headPitch: -18, lean: -4 }], [2.0, REST]),
    still: 0.6,
  },
  // holds something to its chest (the page, a keepsake)
  hug: {
    says: 'holds it to its chest',
    keys: k([0, REST], [0.4, { lRaise: 48, rRaise: 48, lElbow: 112, rElbow: 112, lOut: -12, rOut: -12, headPitch: 16, lean: 4 }], [1.9, { lRaise: 48, rRaise: 48, lElbow: 112, rElbow: 112, lOut: -12, rOut: -12, headPitch: 16, lean: 4 }], [2.3, REST]),
    still: 0.6,
  },
  // grabs a block and heaves, can't budge it, and gives up with a puff
  heave: {
    says: 'heaves',
    keys: k(
      [0, REST],
      [0.35, { knee: 44, lean: 34, lRaise: 40, rRaise: 40, lElbow: 10, rElbow: 10, headPitch: 8 }],
      [0.6, { knee: 30, lean: 18, lRaise: 46, rRaise: 46, lElbow: 14, rElbow: 14, headPitch: -6 }],
      [0.8, { knee: 40, lean: 30, lRaise: 40, rRaise: 40, lElbow: 10, rElbow: 10, headPitch: 6 }],
      [1.0, { knee: 30, lean: 18, lRaise: 46, rRaise: 46, lElbow: 14, rElbow: 14, headPitch: -8 }],
      [1.35, { knee: 6, lean: 10, lRaise: 4, rRaise: 4, headPitch: 18 }],
      [1.9, REST],
    ),
    still: 0.6,
    chirp: { id: 'puff', at: 1.3 },
  },
  // taps something with one finger, twice
  tap: {
    says: 'taps',
    keys: k([0, REST], [0.3, { rRaise: 82, rElbow: 8, lean: 8, headPitch: 6 }], [0.42, { rRaise: 76, rElbow: 30, lean: 8, headPitch: 6 }], [0.54, { rRaise: 82, rElbow: 8, lean: 8, headPitch: 6 }], [0.66, { rRaise: 76, rElbow: 30, lean: 8, headPitch: 6 }], [1.0, REST]),
    still: 0.3,
  },
  // leans right over and looks down
  peek: { says: 'leans over and looks down', keys: k([0, REST], [0.45, { lean: 34, knee: 8, headPitch: 40, lRaise: 14, rRaise: 14, lOut: 20, rOut: 20 }], [1.6, { lean: 34, knee: 8, headPitch: 40, lRaise: 14, rRaise: 14, lOut: 20, rOut: 20 }], [2.0, REST]), still: 0.6, face: 'surprised' },
  // both hands push the idea away, twice
  pushAway: {
    says: 'pushes the idea away with both hands',
    keys: k(
      [0, REST],
      [0.25, { lRaise: 70, rRaise: 70, lElbow: 70, rElbow: 70, lean: -4 }],
      [0.45, { lRaise: 80, rRaise: 80, lElbow: 8, rElbow: 8, lean: -6, headYaw: 10 }],
      [0.65, { lRaise: 70, rRaise: 70, lElbow: 70, rElbow: 70, lean: -4 }],
      [0.85, { lRaise: 80, rRaise: 80, lElbow: 8, rElbow: 8, lean: -6, headYaw: -10 }],
      [1.25, REST],
    ),
    still: 0.45,
  },
  // takes one of the Keeper's hands in both of its own
  takeHands: { says: "takes a hand in both of its own", keys: k([0, REST], [0.45, { lRaise: 62, rRaise: 62, lElbow: 24, rElbow: 24, lOut: -16, rOut: -16, lean: 10, headPitch: 8 }], [2.0, { lRaise: 62, rRaise: 62, lElbow: 24, rElbow: 24, lOut: -16, rOut: -16, lean: 10, headPitch: 8 }], [2.4, REST]), still: 0.6 },
  // stops dead, arms a little out (something has landed on it), and stays very still
  freeze: { says: 'freezes', keys: k([0, REST], [0.15, { lOut: 24, rOut: 24, lRaise: 16, rRaise: 16, lElbow: 10, rElbow: 10, headPitch: -8 }], [2.4, { lOut: 24, rOut: 24, lRaise: 16, rRaise: 16, lElbow: 10, rElbow: 10, headPitch: -8 }], [2.8, REST]), still: 0.15 },
  // looks down at its own hands, then up at the top of its own head
  lookSelf: {
    says: 'looks down at its own hands, then up at the top of its own head',
    keys: k(
      [0, REST],
      [0.4, { lRaise: 56, rRaise: 56, lElbow: 56, rElbow: 56, headPitch: 36, lean: 6 }],
      [1.2, { lRaise: 56, rRaise: 56, lElbow: 56, rElbow: 56, headPitch: 36, lean: 6 }],
      [1.7, { headPitch: -36, lean: -6 }],
      [2.4, { headPitch: -36, lean: -6 }],
      [2.8, REST],
    ),
    still: 0.4,
  },
  // eyes droop, the head and shoulders sag (a yawn)
  droop: { says: 'eyes droop', keys: k([0, REST], [0.5, { headPitch: 16, lean: 8, lOut: -4, rOut: -4 }], [1.6, { headPitch: 18, lean: 9, lOut: -4, rOut: -4 }], [2.0, REST]), still: 0.6, face: 'tired' },
  // #981 (script 44): holding a thing out in front, the right hand lifts its lid off, carries it out to the side and
  // down, sets it on the ground (bending to reach) and comes back to the thing; the lid's beats are LID_OFF
  lidOff: {
    says: 'lifts the lid off and sets it aside',
    keys: k(
      [0, REST],
      [0.4, { ...HOLD_FRONT }],
      [LID_OFF_KEYS.pick, { ...HOLD_FRONT }],
      [1.15, { ...HOLD_FRONT, rRaise: 112, rElbow: 26, rOut: 8, headPitch: -6 }],
      [1.6, { ...HOLD_FRONT, rRaise: 52, rElbow: 8, rOut: 74, knee: 14, lean: 8, headYaw: -24 }],
      [LID_OFF_KEYS.set, { ...HOLD_FRONT, rRaise: 26, rElbow: 4, rOut: 78, knee: 26, lean: 16, headYaw: -30, headPitch: 22 }],
      [2.35, { ...HOLD_FRONT }],
      [2.65, { ...HOLD_FRONT }],
      [2.95, REST],
    ),
    still: 2.35,
  },
  // #981 (script 48): holding a thing out in front, the right hand comes over its top and flicks it round, then both
  // hands hold it still while the head leans in to watch it turn; the top's beat is SPIN
  spin: {
    says: 'sets it spinning and watches it',
    keys: k(
      [0, REST],
      [0.4, { ...HOLD_FRONT }],
      [0.58, { ...HOLD_FRONT, rRaise: 84, rElbow: 52, rOut: 26, headPitch: 18 }],
      [SPIN.flick, { ...HOLD_FRONT, rRaise: 80, rElbow: 46, rOut: -6, headPitch: 18 }],
      [1.0, { ...HOLD_FRONT, headPitch: 20, lean: 8 }],
      [1.8, { ...HOLD_FRONT, headPitch: 20, lean: 8, headRoll: 10 }],
      [2.4, { ...HOLD_FRONT, headPitch: 18, lean: 6, headRoll: -8 }],
      [2.9, { ...HOLD_FRONT, headPitch: 18, lean: 6 }],
    ),
    hold: true,
    still: 1.0,
    face: 'happy',
  },
};

export const GESTURE_IDS = Object.keys(GESTURES) as GestureId[];

/** How long a gesture runs before it eases out (a held one: until it is let go), at `speed` (1: as keyed). */
export function gestureLength(id: GestureId, speed = 1): number {
  const ks = GESTURES[id].keys;
  return ks[ks.length - 1].t / speed;
}

/** how long reduced motion takes to settle into a still pose, and to leave it (seconds; a gentle fade, no swing) */
export const STILL_EASE = 0.25;

const ease = (x: number) => x * x * (3 - 2 * x);

/**
 * The pose `t` seconds into a set of keys (eased between them; held at the last key past the end; looping between
 * `loop`'s two times if given). Pure, for tests and for both Bloombot and the Keepers.
 */
export function posesAt(keys: readonly GestureKey[], t: number, loop?: readonly [number, number], out: Record<string, number> = {}): Record<string, number> {
  for (const c of GESTURE_CHANNELS) out[c] = 0;
  if (loop && t > loop[1]) t = loop[0] + ((t - loop[0]) % (loop[1] - loop[0]));
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const s = b === a || b.t <= a.t ? 1 : ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  for (const c of GESTURE_CHANNELS) {
    const va = a.pose[c] ?? 0;
    const vb = b.pose[c] ?? 0;
    out[c] = va + (vb - va) * s;
  }
  return out;
}

/**
 * A gesture's pose `t` seconds in (at `speed`). Reduced motion: its still pose, faded in over STILL_EASE and held for
 * the gesture's length, then faded out (a held one stays).
 */
export function gesturePose(id: GestureId, t: number, reduced: boolean, speed = 1, out: Record<string, number> = {}): Record<string, number> {
  const d = GESTURES[id];
  if (!reduced) return posesAt(d.keys, t * speed, d.loop, out);
  posesAt(d.keys, d.still, undefined, out);
  const len = gestureLength(id, speed);
  const w = Math.min(1, t / STILL_EASE, d.hold || d.loop ? 1 : Math.max(0, (len - t) / STILL_EASE));
  for (const c of GESTURE_CHANNELS) out[c] *= c === 'aim' ? Math.min(1, t / STILL_EASE) : w;
  // still: no hop, no step (a lift or a step is motion; the pose keeps the meaning)
  out.lift = 0;
  out.back = 0;
  return out;
}

/**
 * Where to look: the target's bearing from the body's facing (radians, + toward its left) and how far up it is
 * (radians, + up), into head yaw and pitch (degrees) and how far the body itself should turn (radians, + left). The
 * head takes up to LOOK.headYaw each way; past LOOK.turnPast the body turns to face it and the head takes the rest.
 */
export const LOOK = { headYaw: 55, headPitchUp: 38, headPitchDown: 34, turnPast: 0.75 };

export function lookAngles(bearing: number, up: number): { yaw: number; pitch: number; turn: number } {
  const b = Math.atan2(Math.sin(bearing), Math.cos(bearing));
  const turn = Math.abs(b) > LOOK.turnPast ? b : 0;
  const yawDeg = ((b - turn) * 180) / Math.PI;
  const yaw = Math.max(-LOOK.headYaw, Math.min(LOOK.headYaw, yawDeg));
  // headPitch is + down
  const upDeg = (up * 180) / Math.PI;
  const pitch = upDeg >= 0 ? -Math.min(LOOK.headPitchUp, upDeg) : Math.min(LOOK.headPitchDown, -upDeg);
  return { yaw, pitch, turn };
}

/** A point's bearing (radians, + toward its left) and rise (radians) seen from a body at (x, y, z) facing `facing`. */
export function bearingTo(from: { x: number; y: number; z: number }, facing: number, to: { x: number; y: number; z: number }): { bearing: number; up: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const ang = Math.atan2(dx, dz);
  const bearing = Math.atan2(Math.sin(ang - facing), Math.cos(ang - facing));
  return { bearing, up: Math.atan2(to.y - from.y, Math.hypot(dx, dz)) };
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ the Keepers' poses â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type KeeperPoseId = 'talk' | 'nod' | 'shake' | 'tilt' | 'point' | 'lookUp' | 'shrug' | 'give' | 'wave' | 'count' | 'bend';

/**
 * The Keepers' scene poses. A Keeper turns to face Bloombot as the scene starts and talks with a small gesture while
 * its line shows ('talk' loops); the others are one-offs the scene data can call. They share Bloombot's channels.
 */
export const KEEPER_POSES: Record<KeeperPoseId, GestureDef> = {
  // talking: a hand comes up and turns as it speaks, the head bobbing a little; loops while its line shows
  talk: {
    says: 'talks',
    keys: k(
      [0, REST],
      [0.35, { rRaise: 38, rElbow: 58, rOut: 14, headPitch: -4, lean: 2 }],
      [0.85, { rRaise: 46, rElbow: 44, rOut: 22, headPitch: 2, headRoll: 5, lean: 3 }],
      [1.35, { rRaise: 34, rElbow: 64, rOut: 10, headPitch: -5, headRoll: -3, lean: 2 }],
      [1.85, { rRaise: 38, rElbow: 58, rOut: 14, headPitch: -4, lean: 2 }],
    ),
    loop: [0.35, 1.85],
    still: 0.85,
  },
  nod: { says: 'nods', keys: k([0, REST], [0.22, { headPitch: 18, lean: 3 }], [0.44, { headPitch: -2 }], [0.66, { headPitch: 14 }], [0.95, REST]), still: 0.22 },
  shake: { says: 'shakes its head', keys: k([0, REST], [0.2, { headYaw: 22 }], [0.45, { headYaw: -22 }], [0.7, { headYaw: 14 }], [1.0, REST]), still: 0.2 },
  tilt: { says: 'tilts its head', keys: k([0, REST], [0.35, { headRoll: 20, headPitch: -4 }], [1.5, { headRoll: 20, headPitch: -4 }], [1.85, REST]), still: 0.5 },
  point: { says: 'points', keys: k([0, { aim: 0 }], [0.4, { aim: 1, rRaise: 86, rOut: 8, rElbow: 4 }], [1.8, { aim: 1, rRaise: 86, rOut: 8, rElbow: 4 }], [2.2, { aim: 0 }]), still: 0.6, aim: 'point' },
  // the head tipped right back (Pylon at the foot of the mast)
  lookUp: { says: 'head tipped back', keys: k([0, REST], [0.45, { headPitch: -36, lean: -8, lRaise: 8, rRaise: 8, lOut: 14, rOut: 14 }], [2.4, { headPitch: -36, lean: -8, lRaise: 8, rRaise: 8, lOut: 14, rOut: 14 }], [2.9, REST]), still: 0.6 },
  shrug: { says: 'shrugs', keys: k([0, REST], [0.3, { lOut: 30, rOut: 30, lRaise: 24, rRaise: 24, lElbow: 66, rElbow: 66, headRoll: 10 }], [1.0, { lOut: 30, rOut: 30, lRaise: 24, rRaise: 24, lElbow: 66, rElbow: 66, headRoll: 10 }], [1.35, REST]), still: 0.5 },
  // holds something out to Bloombot (a gift, the plans)
  give: { says: 'holds it out', keys: k([0, REST], [0.4, { lRaise: 70, rRaise: 70, lElbow: 20, rElbow: 20, lOut: 4, rOut: 4, lean: 8, headPitch: 12 }], [1.8, { lRaise: 70, rRaise: 70, lElbow: 20, rElbow: 20, lOut: 4, rOut: 4, lean: 8, headPitch: 12 }], [2.2, REST]), still: 0.6 },
  wave: {
    says: 'waves',
    keys: k([0, REST], [0.25, { rOut: 140, rRaise: 24, rElbow: 20 }], [0.45, { rOut: 140, rRaise: 24, rElbow: 50 }], [0.65, { rOut: 140, rRaise: 24, rElbow: 16 }], [0.85, { rOut: 140, rRaise: 24, rElbow: 50 }], [1.25, REST]),
    still: 0.25,
  },
  // #981: bent right over something on the ground, hands on its knees, looking down at it (Tock over the plaza's flower);
  // held until its next pose (the whole line it says bent over it)
  bend: {
    says: 'bends over it',
    keys: k([0, REST], [0.6, { lean: 34, knee: 8, headPitch: 26, lRaise: 18, rRaise: 18, lElbow: 34, rElbow: 34, lOut: 10, rOut: 10 }], [1.6, { lean: 36, knee: 8, headPitch: 30, headRoll: 6, lRaise: 18, rRaise: 18, lElbow: 34, rElbow: 34, lOut: 10, rOut: 10 }]),
    hold: true,
    still: 1.2,
  },
  // one finger up, counting (Tally and the butterflies), the head following
  count: {
    says: 'counts with one finger',
    keys: k(
      [0, REST],
      [0.35, { rRaise: 112, rElbow: 64, rOut: 18, headPitch: -16, headYaw: -8 }],
      [0.85, { rRaise: 118, rElbow: 60, rOut: 26, headPitch: -20, headYaw: 6 }],
      [1.35, { rRaise: 112, rElbow: 64, rOut: 14, headPitch: -14, headYaw: -10 }],
      [1.85, { rRaise: 112, rElbow: 64, rOut: 18, headPitch: -16, headYaw: -8 }],
    ),
    loop: [0.35, 1.85],
    still: 0.85,
  },
};

export const KEEPER_POSE_IDS = Object.keys(KEEPER_POSES) as KeeperPoseId[];

/** A Keeper's pose `t` seconds in (reduced motion: its still pose, as gesturePose). */
export function keeperPose(id: KeeperPoseId, t: number, reduced: boolean, out: Record<string, number> = {}): Record<string, number> {
  const d = KEEPER_POSES[id];
  if (!reduced) return posesAt(d.keys, t, d.loop, out);
  posesAt(d.keys, d.still, undefined, out);
  const len = d.keys[d.keys.length - 1].t;
  const w = Math.min(1, t / STILL_EASE, d.loop ? 1 : Math.max(0, (len - t) / STILL_EASE));
  for (const c of GESTURE_CHANNELS) out[c] *= w;
  out.lift = 0;
  out.back = 0;
  return out;
}

/** How fast a Keeper turns to face Bloombot in a scene, and back after (radians a second; reduced motion: at once). */
export const KEEPER_TURN = { rate: 3.2, ease: 0.35 };

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ cues: what scene data calls â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Something to look or point at. 'speaker' is whoever is talking (or the Keeper in the scene); 'up' and 'down' are
 * the sky and the ground in front; 'away' is level, back past Bloombot's shoulder, away from the speaker (the street
 * behind it, the sea at its back); 'bloombot' (for a Keeper); a Keeper by id; or a place in the world (x, z in cells,
 * y in world units: a named thing such as the mast's top or the steps, which the scene data gives).
 */
export type LookTarget = 'speaker' | 'up' | 'down' | 'away' | 'bloombot' | { keeper: string } | { x: number; z: number; y?: number };

/**
 * One beat of Bloombot's part: a gesture (or one of its Interact acts, for reading and reaching), a chirp, a face, in
 * any mix. A chirp plays with the gesture (at the gesture's own chirp time, or straight away). `then` beats follow.
 */
export interface Cue {
  gesture?: GestureId;
  /** one of Bloombot's Interact acts (src/data/botActs.ts): read, reach, listen, lookâ€¦ */
  act?: ActId;
  at?: LookTarget;
  chirp?: ChirpId;
  how?: ChirpHow;
  face?: GestureFace;
  /** 1 as keyed; under 1 slower ("a slow nod", "a slow, small wave") */
  speed?: number;
  /** keep the gesture's pose until the next cue or the scene's end */
  hold?: boolean;
  /** sit on a seat this high (world units) rather than the ground */
  seat?: number;
  /** #971: the model of what it takes into its hands for this gesture (a keepsake: data/sceneItems), put away after */
  item?: string;
  /** #981: only waits this many seconds (nothing to do: the walk over plays meanwhile, then the cues after it) */
  wait?: number;
}

/** A Keeper's beat: a pose (or just turning to face something) while its line shows. */
export interface KeeperCue {
  pose?: KeeperPoseId;
  at?: LookTarget;
  /** #971: the model of what it holds in its hands (a keepsake it gives), the pose kept until Bloombot takes it */
  item?: string;
}

/**
 * The script's words for Bloombot's gestures and sounds, as they appear in its italic lines, and what each is. Scene
 * data written from the script uses these ids; tests check every Bloombot line in the script names at least one.
 */
export const SCRIPT_WORDS: readonly { words: RegExp; gesture?: GestureId; act?: ActId; chirp?: ChirpId; face?: GestureFace }[] = [
  { words: /\bnods?\b|\bslow nod\b/i, gesture: 'nod' },
  { words: /\bshakes? (?:its )?head\b|shake of the head/i, gesture: 'shake' },
  { words: /\bhead tilt\b/i, gesture: 'tilt' },
  { words: /\blooks?\b(?! for)|\bwatch(?:es)?\b|\bpeers?\b|\bsquints?\b|\btips its head right back\b/i, gesture: 'look' },
  { words: /\bpoints?\b/i, gesture: 'point' },
  { words: /\bwaves?\b/i, gesture: 'wave' },
  { words: /\bhops?\b/i, gesture: 'hop' },
  { words: /\bshrugs?\b/i, gesture: 'shrug' },
  { words: /\bsits?\b/i, gesture: 'sit' },
  { words: /\bpats?\b/i, gesture: 'pat' },
  { words: /\bholds out (?!a hand)|\bhold out\b|\btakes the\b/i, gesture: 'holdOut' },
  { words: /\bholds out a hand\b|\bhand to shake\b|\bcatch raindrops\b/i, gesture: 'offerHand' },
  { words: /\bleans in\b|\blean in\b/i, gesture: 'leanIn' },
  { words: /\bsteps? back\b/i, gesture: 'stepBack' },
  { words: /\bbows?\b/i, gesture: 'bow' },
  { words: /\bcrouch(?:es)?\b|\bdips the jug\b/i, gesture: 'crouch' },
  { words: /\bholds? (?:the |it |them |up |the \w+ up|\w+ up)|\bholds the (?:lens|clock|weathercock|pipe plans|tin|scales)\b|\bholds up\b|\bheld it up\b|\bturns the lid over\b|\brings the\b/i, gesture: 'holdUp' },
  { words: /\bsets the orrery spinning\b/i, gesture: 'spin' },
  { words: /\blifts the lid off\b/i, gesture: 'lidOff' },
  { words: /\bto (?:its|the) chest\b|\bhugs?\b/i, gesture: 'hug' },
  { words: /\bheaves?\b|\bgrabs\b/i, gesture: 'heave' },
  { words: /\btaps?\b/i, gesture: 'tap' },
  { words: /\bleans over and looks down\b|\bpeek\b/i, gesture: 'peek' },
  { words: /\bpushes the idea away\b/i, gesture: 'pushAway' },
  { words: /\btakes one of \w+'s hands\b/i, gesture: 'takeHands' },
  { words: /\bfreezes\b|\bstands very still\b|\bstops\b/i, gesture: 'freeze' },
  { words: /\bits own hands\b/i, gesture: 'lookSelf' },
  { words: /\beyes droop\b/i, gesture: 'droop' },
  { words: /\bturns\b/i, gesture: 'look' },
  { words: /\bunfolds\b|\bcloses the page\b/i, act: 'read' },
  { words: /\bdrifts\b/i, act: 'reach' },
  { words: /\bhello chirp\b/i, chirp: 'hello' },
  { words: /\bquestion chirp\b/i, chirp: 'question' },
  { words: /\bhappy trill\b/i, chirp: 'trill' },
  { words: /\bsoft coo\b/i, chirp: 'coo' },
  { words: /\bworried warble\b/i, chirp: 'warble' },
  { words: /\bsleepy beep\b/i, chirp: 'sleepy' },
  { words: /\bgasp\b/i, chirp: 'gasp' },
  { words: /\bpuffs?\b/i, chirp: 'puff' },
  { words: /\btwo quick chirps\b/i, chirp: 'hello' },
  { words: /\beyes curv/i, face: 'happy' },
];

/** The script's list of gestures ("How to read a scene") and the id each is. */
export const SCRIPT_GESTURE_LIST: Record<string, GestureId> = {
  nod: 'nod',
  'shake of the head': 'shake',
  'head tilt': 'tilt',
  'look (at a named thing)': 'look',
  'point (arm out, head turned the same way)': 'point',
  wave: 'wave',
  hop: 'hop',
  shrug: 'shrug',
  sit: 'sit',
  pat: 'pat',
  'hold out (an item)': 'holdOut',
  'lean in': 'leanIn',
  'step back': 'stepBack',
  bow: 'bow',
};

/** The script's list of sounds ("Bloombot's sounds") and the id each is. */
export const SCRIPT_SOUND_LIST: Record<string, ChirpId> = {
  'hello chirp': 'hello',
  'question chirp': 'question',
  'happy trill': 'trill',
  'soft coo': 'coo',
  'worried warble': 'warble',
  'sleepy beep': 'sleepy',
};

/**
 * Every reply in the script, acted out: keyed by the Keeper and the choice's words as the script has them. A picked
 * reply plays its cues in order (#976's scene runner: StoryActors.reply). Where the reply looks at a named thing
 * (the mast, the street, the sea, the sky), the scene data gives that thing's place; without one Bloombot looks the
 * way the line says ('up', 'down', or out past the Keeper).
 */
export const REPLY_CUES: Record<string, readonly Cue[]> = {
  // Pylon (scene 7)
  'pylon:Ask why': [{ gesture: 'tilt', chirp: 'question' }, { gesture: 'look', at: 'up' }],
  "pylon:Pat Pylon's arm": [{ gesture: 'pat', at: 'speaker', chirp: 'coo' }],
  'pylon:Listen to the street': [{ gesture: 'look', at: 'away', hold: true }, { gesture: 'freeze' }],
  // Tally (scene 11)
  'tally:No charge': [{ gesture: 'shake', chirp: 'hello', how: { twice: true } }, { gesture: 'pushAway' }],
  'tally:Shake on it': [{ gesture: 'offerHand', at: 'speaker' }, { gesture: 'nod' }],
  // Tide (scene 15)
  'tide:Sit beside Tide': [{ gesture: 'sit', at: 'speaker' }],
  'tide:Point at the sea': [{ gesture: 'point', at: 'away', chirp: 'question' }],
  // Moss (scene 19)
  'moss:Yawn with Moss': [{ gesture: 'droop', chirp: 'sleepy', face: 'tired' }],
  'moss:Show Moss the green': [{ gesture: 'hop', face: 'happy' }, { gesture: 'point', at: 'away' }],
  // Sluice (scene 25)
  'sluice:Nod: you were told to': [{ gesture: 'nod', speed: 0.6, chirp: 'coo' }],
  'sluice:Look up for rain': [{ gesture: 'look', at: 'up', chirp: 'question' }],
  "sluice:Hold Sluice's hand": [{ gesture: 'takeHands', at: 'speaker' }],
  // Tock (scene 29)
  'tock:Say sorry for being late': [{ gesture: 'bow', chirp: 'warble', face: 'sad' }],
  "tock:What's the hurry?": [{ gesture: 'shrug', chirp: 'hello' }],
  // Gable (scene 33)
  'gable:Peek over the edge': [{ gesture: 'peek', chirp: 'gasp' }],
  'gable:Step back from the edge': [{ gesture: 'stepBack' }, { gesture: 'nod' }],
  // Fern (scene 41)
  'fern:Wave, slowly': [{ gesture: 'wave', speed: 0.6, chirp: 'hello', how: { soft: true } }],
  'fern:Tap the broken glass': [{ gesture: 'tap', chirp: 'question' }],
  // Vega (scene 45)
  'vega:Look up with Vega': [{ gesture: 'look', at: 'up', chirp: 'trill', face: 'happy' }],
  'vega:Look down at the grass': [{ gesture: 'look', at: 'down' }, { gesture: 'tilt' }],
  // Atlas (scene 49)
  'atlas:Try to lift a stone': [{ gesture: 'heave' }],
  'atlas:Sit down, and make room': [{ gesture: 'sit' }, { gesture: 'pat' }],
};

/** The cues for a reply (the Keeper's id and the choice's words), or undefined if the script has no such reply. */
export function replyCues(keeper: string, choice: string): readonly Cue[] | undefined {
  return REPLY_CUES[`${keeper}:${choice}`];
}
