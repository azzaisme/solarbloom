// E23.2.4 (#374): wildlife visits by diversity. All data, no rules: starting values for tuning.
// While bloombot sits (a bench or a charger), animals come over: the more diverse the area, the more come and the
// closer they get. Animals are wild: visits alone never tame one (friendship is E23.2.5). No visitor is ever a cat.

export type DiversityTier = 'bare' | 'variety' | 'lively' | 'thriving' | 'rare';
export const TIERS: readonly DiversityTier[] = ['bare', 'variety', 'lively', 'thriving', 'rare'];
export const TIER_NAMES: Record<DiversityTier, string> = { bare: 'Bare', variety: 'Some variety', lively: 'Lively', thriving: 'Thriving', rare: 'Rare mix' };

/** E23.2.4.1: the area diversity score's weights, and the score each tier starts at. */
export const DIVERSITY = {
  /**
   * each kind of plant growing in the area: grass, wildflowers, shrubs, a wildflower meadow, the region's rare
   * plant, a grove, each tree species in bloom, water plants
   */
  perKind: 6,
  /** the share of the area's restored ground in bloom (flowers or more), times this */
  bloom: 30,
  /** each kind of fauna that has arrived on the island (butterflies, songbirds, koi, robots) */
  perFauna: 4,
  /** each wildlife home built in the area (E23.5.4.5) */
  perHome: 8,
  /** pollinators drawn by what loaded pulses grew in the area: this much per 10 */
  perTenPollinators: 3,
  /** a tier starts at this score ("rare mix" also needs the kinds below) */
  tiers: { bare: 0, variety: 12, lively: 30, thriving: 52, rare: 52 } as Record<DiversityTier, number>,
  /** "rare mix": thriving, with at least this many kinds of plant, a rare plant among them */
  rareKinds: 7,
  /** restored tiles an area needs before it counts as anything but bare */
  minRestored: 6,
  /** machine types that count as wildlife homes (E23.5.4.5 builds them) */
  homeTypes: ['birdBox', 'bugHotel', 'hedgehogHouse', 'batBox', 'beehive', 'wildlifeHome', 'fishPond'] as readonly string[],
};

/**
 * Where on (or beside) bloombot a visitor settles. The ones on bloombot follow its rig (VISIT_POINTS): head and
 * nest on the head, the shoulders (of its big round head: its own are under it), the lap (the hips, forward),
 * landOn on a forearm (#981: landOnR on the other one, so a scene's animals can sit apart). #1058: airNear and
 * airFar, in the air in front of it toward whoever it faces, where a scene's two-shot always sees a butterfly.
 */
export type Perch = 'passBy' | 'landOn' | 'landOnR' | 'airNear' | 'airFar' | 'perchNear' | 'sniff' | 'head' | 'shoulderL' | 'shoulderR' | 'beside' | 'lap' | 'nest';

/** E23.2.4.2: the lowest tier each way of visiting happens at (the table in #374). */
export const PERCH_FROM: Record<Perch, DiversityTier> = {
  passBy: 'bare', // nothing, or a butterfly passes
  landOn: 'variety', // a butterfly lands on bloombot
  landOnR: 'variety', // #981: on its other arm (only a story scene puts one there; no animal lists it)
  airNear: 'variety', // #1058: in the air before it (only a story scene: Tally's butterflies)
  airFar: 'variety',
  perchNear: 'variety', // a bird perches nearby
  head: 'lively', // birds on head and shoulders
  shoulderL: 'lively',
  shoulderR: 'lively',
  sniff: 'lively', // a hedgehog or squirrel sniffs
  beside: 'thriving', // a fox curls up beside it
  lap: 'thriving', // a frog in its lap
  nest: 'thriving', // birds nest on its head
};

/** Perches that take one visitor at a time (the rest have room for a few, spaced out). */
export const SINGLE_PERCHES: readonly Perch[] = ['head', 'nest', 'shoulderL', 'shoulderR', 'lap', 'landOn', 'landOnR', 'beside'];
/** Perches on bloombot itself (climbing on it). */
export const ON_BOT: readonly Perch[] = ['landOn', 'landOnR', 'head', 'shoulderL', 'shoulderR', 'lap', 'nest'];

export interface VisitorDef {
  id: string;
  name: string;
  icon: string;
  /** the lowest tier it comes at */
  from: DiversityTier;
  /** how it likes to visit, best first: it takes the first perch the tier allows and nobody holds */
  perches: Perch[];
  /** flies in (else walks or hops) */
  flies?: boolean;
  /** only at night (else any time) */
  night?: boolean;
  /** only found in the most diverse places (marked in the log) */
  rare?: boolean;
  /** how big it is (its radius in world units at gameplay scale), for keeping clear of bloombot's body */
  size: number;
}

/** E23.2.4.2: who comes, from which tier, and how. Butterflies, bees and birds first: they come to bare ground too. */
export const VISITORS: VisitorDef[] = [
  { id: 'butterfly', name: 'Butterfly', icon: '🦋', from: 'bare', perches: ['landOn', 'passBy'], flies: true, size: 0.05 },
  { id: 'songbird', name: 'Songbird', icon: '🐦', from: 'variety', perches: ['nest', 'head', 'shoulderL', 'shoulderR', 'perchNear'], flies: true, size: 0.07 },
  { id: 'bumblebee', name: 'Bumblebee', icon: '🐝', from: 'variety', perches: ['landOn', 'passBy'], flies: true, size: 0.035 },
  { id: 'hedgehog', name: 'Hedgehog', icon: '🦔', from: 'lively', perches: ['sniff', 'beside'], size: 0.09 },
  { id: 'squirrel', name: 'Squirrel', icon: '🐿️', from: 'lively', perches: ['shoulderR', 'sniff', 'beside'], size: 0.08 },
  { id: 'magpie', name: 'Magpie', icon: '🐦‍⬛', from: 'lively', perches: ['shoulderL', 'perchNear'], flies: true, size: 0.09 },
  { id: 'fox', name: 'Fox', icon: '🦊', from: 'thriving', perches: ['beside', 'sniff'], size: 0.16 },
  { id: 'frog', name: 'Frog', icon: '🐸', from: 'thriving', perches: ['lap', 'sniff'], size: 0.06 },
  { id: 'owl', name: 'Owl', icon: '🦉', from: 'thriving', perches: ['head', 'perchNear'], flies: true, night: true, size: 0.1 },
  { id: 'otter', name: 'Otter', icon: '🦦', from: 'thriving', perches: ['beside', 'sniff'], size: 0.13 },
  { id: 'kingfisher', name: 'Kingfisher', icon: '🐦', from: 'rare', perches: ['shoulderR', 'perchNear'], flies: true, rare: true, size: 0.06 },
  { id: 'badger', name: 'Badger', icon: '🦡', from: 'rare', perches: ['beside', 'sniff'], rare: true, size: 0.15 },
  { id: 'heron', name: 'Grey heron', icon: '🪶', from: 'rare', perches: ['perchNear'], flies: true, rare: true, size: 0.2 },
  { id: 'fawn', name: 'Red deer fawn', icon: '🦌', from: 'rare', perches: ['beside', 'perchNear'], rare: true, size: 0.2 },
  { id: 'swallowtail', name: 'Swallowtail', icon: '🦋', from: 'rare', perches: ['nest', 'landOn', 'passBy'], flies: true, rare: true, size: 0.06 },
];

/**
 * E23.10 batch B4: visitors drawn with their placeholder on purpose (no model of their own). Every other visitor has
 * its model at assets/raw/models/visitors/<id>.glb (tests/visitor-models.test.ts holds both to that). The batch's
 * koi is for the ponds, not a visitor, so it is not shipped here.
 */
export const PLACEHOLDER_ONLY: readonly string[] = [];

/**
 * E23.10 (batch B4): how each visitor's own model is drawn (assets/raw/models/visitors/<id>.glb; the primitive
 * placeholder stands in for any kind without one). `length`: its longest side in world units (the model is scaled
 * to it, centred over its feet); `turn`: degrees to turn it so it faces +z like the placeholders; `lift`: raised by
 * this (world units), for one that should hover over its perch.
 */
export const VISITOR_LOOK: Record<string, { length: number; turn?: number; lift?: number }> = {
  butterfly: { length: 0.14 },
  songbird: { length: 0.24 },
  bumblebee: { length: 0.12 },
  hedgehog: { length: 0.28 },
  squirrel: { length: 0.31 },
  magpie: { length: 0.27 },
  fox: { length: 0.38 },
  frog: { length: 0.13 },
  owl: { length: 0.28 },
  otter: { length: 0.38 },
  kingfisher: { length: 0.22 },
  badger: { length: 0.36 },
  heron: { length: 0.6 },
  fawn: { length: 0.38 },
  swallowtail: { length: 0.2 },
};

/** E23.2.4.2: how many come over while bloombot sits, and their timing. */
export const VISIT = {
  /** how many visit, by tier (one after another, a few seconds apart) */
  count: { bare: 1, variety: 2, lively: 4, thriving: 6, rare: 7 } as Record<DiversityTier, number>,
  /** a bare area: a butterfly passes only this share of the times bloombot sits */
  bareChance: 0.6,
  /** seconds before the first arrives, then between arrivals */
  first: 2,
  every: 3.5,
  /** seconds to fly or walk in, and to leave once bloombot stands */
  approach: 2.4,
  leave: 1.6,
  /** the climb up onto a perch on bloombot (a B4 model's `climb` clip) plays over at most this many seconds at the end of the way in */
  climbMax: 0.9,
  /** how far away they come from (world units) */
  from: 5,
  /** a passer-by is gone again after this many seconds */
  passSeconds: 4,
  /** a visitor stays near bloombot this far apart from the next one at a shared perch (world units) */
  spacing: 0.32,
};

/**
 * Where each perch is, relative to bloombot. `bone`: the rig bone it rides (head, shoulders, hips, forearm); the
 * offset is in bloombot's own space (x to its left, y up, z forward), in world units. Without the rig (the
 * stand-in) the `fallback` offset from bloombot's feet is used. For the perches on bloombot this is only where an
 * animal starts looking: it rests on bloombot's real surface there (Visitors, SkinSurface.restOn), so it neither
 * floats above it nor sinks into it (tests/e2e/wildlife-e23.mjs measures it, at every tier, on a bench and a pad).
 */
export const VISIT_POINTS: Record<Perch, { bone?: string; offset: [number, number, number]; fallback: [number, number, number] }> = {
  head: { bone: 'head_end', offset: [0, 0.03, -0.02], fallback: [0, 0.78, 0] },
  nest: { bone: 'head_end', offset: [0, 0.03, 0.02], fallback: [0, 0.8, 0] },
  // bloombot's big round head overhangs its own shoulders (no room under it), so a bird sits on the shoulders of its
  // head instead, either side of the sprout, where it shows from the front
  shoulderL: { bone: 'head_end', offset: [0.13, -0.06, 0.02], fallback: [0.13, 0.72, 0.02] },
  shoulderR: { bone: 'head_end', offset: [-0.13, -0.06, 0.02], fallback: [-0.13, 0.72, 0.02] },
  lap: { bone: 'Hips', offset: [0, 0.07, 0.15], fallback: [0, 0.32, 0.16] },
  landOn: { bone: 'LeftForeArm', offset: [0, 0.05, 0], fallback: [0.2, 0.38, 0.06] },
  landOnR: { bone: 'RightForeArm', offset: [0, 0.05, 0], fallback: [-0.2, 0.38, 0.06] },
  // #1058: hovering in front of it, toward whoever it faces in a scene (one higher and nearer, one lower and further),
  // where the scene's two-shot sees them side by side between the two speakers
  airNear: { offset: [0.12, 0.85, 0.5], fallback: [0.12, 0.85, 0.5] },
  airFar: { offset: [-0.12, 0.5, 0.9], fallback: [-0.12, 0.5, 0.9] },
  // on the ground at bloombot's right, in front of where it sits (on a bench with room, the seat's free end instead:
  // Resting.benchSpot); kept off a charger's pad
  beside: { offset: [-0.42, 0, 0.25], fallback: [-0.42, 0, 0.25] },
  sniff: { offset: [0.12, 0, 0.5], fallback: [0.12, 0, 0.5] },
  perchNear: { offset: [-0.9, 0, 0.6], fallback: [-0.9, 0, 0.6] },
  passBy: { offset: [0, 0.6, 0.7], fallback: [0, 0.6, 0.7] },
};
