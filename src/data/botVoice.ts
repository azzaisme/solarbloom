/**
 * Bloombot's voice: its little chirps and noises through the whole game (the owner, 21 Dec 2026: "Bloombot needs
 * happy little chirps and noises throughout the game"). The sounds are recorded takes (ElevenLabs sound effects,
 * tools/audio/bloombot_voice.py), several of each kind, played with a little pitch and level of their own each time,
 * never the same take twice running (AudioMath TakeBag).
 *
 * Two ways it speaks:
 *   - it reacts: something happens (a tile comes back to life, it finds the Lucky Cat, it bumps into a wall) and it
 *     says something about it, now and then rather than every time, and never on top of itself;
 *   - it potters: while you play it chirps to itself every so often, more when it is busy and happy, a sleepy murmur
 *     when its charge runs low, a content coo when it sits, all of it softer at night; quiet while a scene plays or the game is paused.
 */
import type { ChirpId } from './storyGestures';

/** The kinds of sound it has (one folder of takes each: assets/audio/voice/bloombot/<set>-NN.ogg). */
export const VOICE_SETS = ['happy', 'trill', 'question', 'hello', 'effort', 'gasp', 'coo', 'sleepy', 'worried', 'giggle', 'chatter'] as const;
export type VoiceSet = (typeof VOICE_SETS)[number];

/** The story scenes' chirps (storyGestures CHIRPS), said with the recorded takes. */
export const CHIRP_SET: Record<ChirpId, VoiceSet> = {
  hello: 'hello',
  question: 'question',
  trill: 'trill',
  coo: 'coo',
  warble: 'worried',
  sleepy: 'sleepy',
  determined: 'effort',
  gasp: 'gasp',
  puff: 'effort',
};

/** What happens in the game that Bloombot can say something about. */
export type VoiceOccasion =
  | 'restored'
  | 'bloom'
  | 'grown'
  | 'delivered'
  | 'milestone'
  | 'catFound'
  | 'droneWoke'
  | 'cantDo'
  | 'bump'
  | 'landed'
  | 'pulse'
  | 'sat'
  | 'splash'
  | 'found';

export interface OccasionRule {
  /** the sets it picks from (in turn, at random) */
  sets: readonly VoiceSet[];
  /** how likely it is to say anything at all (0 to 1): the common things only sometimes */
  chance: number;
  /** seconds before this occasion can make it speak again */
  again: number;
}

export const OCCASIONS: Record<VoiceOccasion, OccasionRule> = {
  // a tile comes back: the commonest thing in the game, so only now and then
  restored: { sets: ['happy', 'chatter'], chance: 0.22, again: 6 },
  // a chain of tiles blooms together
  bloom: { sets: ['trill', 'happy'], chance: 0.7, again: 5 },
  // a planted thing grows a stage
  grown: { sets: ['happy', 'coo'], chance: 0.25, again: 10 },
  // a request handed in
  delivered: { sets: ['happy', 'trill'], chance: 0.8, again: 4 },
  // something big: an area opens, a Keeper wakes, a level up
  milestone: { sets: ['trill'], chance: 1, again: 2 },
  catFound: { sets: ['gasp', 'giggle'], chance: 1, again: 2 },
  droneWoke: { sets: ['hello'], chance: 0.9, again: 4 },
  // it tried and couldn't (not enough, not here)
  cantDo: { sets: ['question', 'worried'], chance: 0.6, again: 5 },
  bump: { sets: ['gasp'], chance: 0.7, again: 3 },
  // down from a hop, a glide or a climb
  landed: { sets: ['effort', 'happy'], chance: 0.5, again: 3 },
  pulse: { sets: ['effort'], chance: 0.12, again: 8 },
  sat: { sets: ['coo'], chance: 0.8, again: 12 },
  splash: { sets: ['giggle'], chance: 0.6, again: 8 },
  found: { sets: ['gasp', 'question'], chance: 0.8, again: 4 },
};

/**
 * Pottering about: seconds between chirps to itself (a range, picked at random each time), by how it is. Busy is
 * moving or working; idle is standing about; it sits; it is tired (its charge is low).
 */
export const POTTER = {
  busy: { every: [11, 24] as const, sets: ['chatter', 'chatter', 'happy', 'question'] as readonly VoiceSet[] },
  idle: { every: [16, 34] as const, sets: ['chatter', 'coo', 'question', 'happy'] as readonly VoiceSet[] },
  seated: { every: [14, 30] as const, sets: ['coo', 'coo', 'chatter'] as readonly VoiceSet[] },
  tired: { every: [22, 45] as const, sets: ['sleepy', 'worried', 'coo'] as readonly VoiceSet[] },
  /** the charge share below which it is tired (the battery mood's amber, data/botMood) */
  tiredBelow: 0.2,
};

/** Nothing closer together than this (seconds), whatever asks: it never talks over itself. */
export const VOICE_GAP = 1.6;
/** After a story scene's own chirp, or a line of the maker's, it keeps quiet this long (seconds). */
export const VOICE_HUSH = 4;
/** How loud its takes play (on the voice bus), and the most its pitch strays each time (a share either way). */
export const VOICE_LEVEL = { normal: 0.55, quiet: 0.32, pitch: 0.07 };
