import { KEEPSAKES } from './oldcity';

/**
 * #971: a thing handed over in a story scene, drawn with its own model in the hands of whoever holds it (StoryActors,
 * rendering/HeldItem). A scene names it on a gesture (`holdOut`, `hug`, `holdUp` with `item: 'ks-mast'`): the Keeper
 * holds it out as it speaks, Bloombot takes it and holds it, then puts it away. Only items with a model of their own
 * are drawn (the keepsakes); the rest (a page, the Heart Seed) are acted out with empty hands as before.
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
  /** how quickly the lens narrows onto it as the camera swings in (per second: about a second to get there) */
  lensRate: 3,
};

/** The model a scene's item is drawn with: a keepsake's own (undefined: an item with none, or not loaded: `has`). */
export function heldItemModel(item: string | undefined, has: (model: string) => boolean = () => true): string | undefined {
  if (!item) return undefined;
  const model = KEEPSAKES.find((k) => k.id === item)?.model;
  return model && has(model) ? model : undefined;
}
