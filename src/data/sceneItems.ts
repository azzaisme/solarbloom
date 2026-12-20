import { KEEPSAKES } from './oldcity';

/**
 * #971: a thing handed over in a story scene, drawn with its own model in the hands of whoever holds it (StoryActors,
 * rendering/HeldItem). A scene names it on a gesture (`holdOut`, `hug`, `holdUp` with `item: 'ks-mast'`): the Keeper
 * holds it out as it speaks, Bloombot takes it and holds it, then puts it away. Only items with a model of their own
 * are drawn: the keepsakes, and (#981) the Heart Seed's tin, made in code (PROCEDURAL_ITEMS); the rest (a page) are
 * acted out with empty hands as before.
 */
export const HELD_ITEM = {
  /** how tall it is drawn in someone's hands (world units: its model scaled to this) */
  tall: 0.62,
  /**
   * where it is held, as a share of its height up from its foot: the tram sign by the top of its post, just under the
   * face, so a hug holds the face against Bloombot's chest, under its visor, and the foot hangs below
   */
  grip: 0.6,
  /** how far in front of the hands its middle sits (world units), so a hug holds it against the chest, not in it */
  ahead: 0.07,
  /** the same in Bloombot's arms: its big head leans out over its hands, so a hug holds the thing out under its chin */
  botAhead: 0.22,
  /** seconds it takes to pass from one pair of hands to the other (reduced motion: at once) */
  pass: 0.45,
  /** seconds it takes to come into the hands, and to be put away (reduced motion: at once) */
  grow: 0.25,
};

/**
 * #971: the scene camera's close look at the thing as it is handed over: from in front of whoever holds it, this far
 * round to one side, so its face and theirs both show; level with it, the lens kept so the frame is `view` tall at the
 * thing whatever the boom, and the thing a little over the middle of the frame (above the conversation box).
 */
export const ITEM_SHOT = {
  /** degrees round from straight in front of the holder */
  off: 38,
  /**
   * how far back the camera stands (world units): close, so the speaker the keepsake is held out to, standing in front
   * of the holder, is off to the side of the view, and nothing much can stand in between
   */
  boom: 2.6,
  /** degrees down: a little over the thing, so a Keeper's face shows over it, not behind it */
  pitch: 14,
  /** degrees down when Bloombot holds it: about level, since its big head leans out over what it hugs */
  botPitch: 3,
  /** but the camera stays at least this high over the ground under it (world units; the chase camera's own is 0.35) */
  clearance: 0.5,
  /** how tall the frame is at the thing (world units): the holder's head and the thing both in it */
  view: 1.8,
  /** how far over the frame's middle the thing sits, as a share of the frame's height */
  above: 0.06,
  /** #981: room kept over the holder's head (world units; the frame grows taller for a thing held low) */
  headRoom: 0.3,
  /** how quickly the lens narrows onto it as the camera swings in (per second: about a second to get there) */
  lensRate: 3,
};

/**
 * #981: how tall the close shot of a keepsake is at it: ITEM_SHOT.view, or taller when the holder's head (`head`: the
 * top of it, world y) would be cut off above it, with ITEM_SHOT.headRoom over the head (the thing sits ITEM_SHOT.above
 * over the frame's middle).
 */
export function itemView(at: number, head?: number): number {
  if (head === undefined) return ITEM_SHOT.view;
  return Math.max(ITEM_SHOT.view, (head - at + ITEM_SHOT.headRoom) / (0.5 - ITEM_SHOT.above));
}

/**
 * #981: items drawn with a model made in code, not from a file (always there): the Heart Seed is a small round tin
 * (script 43: "Fern brings out a small round tin with both hands"; rendering/HeartSeedTin), and the Star Lens a round glass
 * lens in a brass ring, wrapped in cloth (script 47; rendering/StarLens).
 */
export const PROCEDURAL_ITEMS: Readonly<Record<string, string>> = { heartSeed: 'heart-seed-tin', starLens: 'star-lens' };

/** #981: how tall an item is drawn in someone's hands (world units), where not HELD_ITEM.tall: the tin is small. */
export const HELD_TALL: Readonly<Record<string, number>> = { 'heart-seed-tin': 0.15, 'star-lens': 0.24 };

/**
 * #981 (script 44, the owner's pick C1): a keepsake whose roof comes off as a lid, and the height (model units) the lid
 * starts at: the terrarium's roof sits on a ledge at 0.38 to 0.41 of its 0.6, with nothing of its glass between 0.41
 * and 0.5 (measured off its model), so whatever lies over 0.375 is the lid (rendering/LidSplit).
 */
export const HELD_LID: Readonly<Record<string, number>> = { 'keepsake-terrarium': 0.375 };

/**
 * #981 (script 48, "Give it a spin"): a keepsake whose top turns on its base, and the height (model units) the top
 * starts at: the orrery's drum and its white plate stand to 0.33 of its 0.6, with only the sun's thin stem between 0.34
 * and 0.38 (measured off its model), so whatever lies over 0.345 is the ring of planets and the sun, and spins round
 * the model's upright middle (rendering/HeldItem).
 */
export const HELD_SPIN: Readonly<Record<string, number>> = { 'keepsake-orrery': 0.345 };

/** The model a scene's item is drawn with: a keepsake's own (undefined: an item with none, or not loaded: `has`). */
export function heldItemModel(item: string | undefined, has: (model: string) => boolean = () => true): string | undefined {
  if (!item) return undefined;
  if (PROCEDURAL_ITEMS[item]) return PROCEDURAL_ITEMS[item];
  const model = KEEPSAKES.find((k) => k.id === item)?.model;
  return model && has(model) ? model : undefined;
}
