import type { ItemCost, Unlock } from './crafting';

/**
 * Epic #843: the decorations that hang on the house's inside walls, all in one place: what each is, how big it hangs,
 * how it is earned, and the rules every wall piece shares (where the two spots on a stretch of wall are, how many
 * pieces each level of the house holds, how many photos may hang). data/cozy lists them with the other decorations
 * (so the build menu and the backpack find them), and data/crafting makes them at the workbench.
 *
 * A wall piece hangs on one square's stretch of wall (a metre), at its low spot or its high spot, so a shelf can sit
 * above a picture. Curtains are the one piece that hangs on a window instead.
 */
export interface WallPieceDef {
  id: string;
  name: string;
  icon: string;
  /** one line for the build menu and the backpack */
  blurb: string;
  /** its size on the wall (m): across, and up */
  w: number;
  h: number;
  /** how far it stands out from the wall (m) */
  d: number;
  /** curtains: hangs on a window (round it), not on a square's stretch of wall */
  window?: true;
  /** a photo frame: shows a photo from Photo Mode, chosen as it is hung (#857) */
  photo?: true;
  /** it lights up after dark (its bulbs glow; the string lights) */
  glows?: true;
  cost: ItemCost;
  unlock: Unlock;
}

export const WALL_PIECES: WallPieceDef[] = [
  { id: 'picture', name: 'Framed picture', icon: '🖼️', blurb: 'A little painting of the park in a wooden frame.', w: 0.62, h: 0.48, d: 0.04, cost: { planks: 1, seeds: 1 }, unlock: { house: 1 } },
  { id: 'photoframe', name: 'Photo frame', icon: '📷', blurb: 'Hang one of your photos. You pick which as you hang it.', w: 0.56, h: 0.44, d: 0.04, photo: true, cost: { planks: 1 }, unlock: { house: 1 } },
  { id: 'wallshelf', name: 'Wall shelf', icon: '🗄️', blurb: 'A short shelf with a jar, a pot and two books on it.', w: 0.8, h: 0.34, d: 0.22, cost: { planks: 2 }, unlock: { house: 1 } },
  { id: 'pennant', name: 'Pennant', icon: '🚩', blurb: 'A felt pennant in the park’s colours.', w: 0.6, h: 0.4, d: 0.03, cost: { seeds: 2 }, unlock: { house: 1 } },
  { id: 'mirror', name: 'Mirror', icon: '🪞', blurb: 'A round mirror in a brass frame.', w: 0.5, h: 0.5, d: 0.04, cost: { glassPane: 1, scrap: 1 }, unlock: { house: 2 } },
  { id: 'curtains', name: 'Curtains', icon: '🎐', blurb: 'Soft curtains for a window, tied back with a band.', w: 1.2, h: 1.12, d: 0.08, window: true, cost: { seeds: 3 }, unlock: { house: 2 } },
  { id: 'hangingplant', name: 'Hanging plant', icon: '🎍', blurb: 'A trailing plant in a pot on a bracket.', w: 0.5, h: 0.46, d: 0.3, cost: { clay: 2, seeds: 1 }, unlock: { house: 2 } },
  { id: 'wallclock', name: 'Wall clock', icon: '⏰', blurb: 'A round clock that keeps the garden’s time.', w: 0.44, h: 0.44, d: 0.06, cost: { planks: 1, scrap: 1 }, unlock: { house: 3 } },
  { id: 'stringlights', name: 'String lights', icon: '🎇', blurb: 'A loop of little bulbs that glow warm after dark.', w: 0.82, h: 0.3, d: 0.05, glows: true, cost: { wire: 1, glassPane: 1 }, unlock: { house: 3 } },
];

export const WALL_PIECE: Record<string, WallPieceDef> = Object.fromEntries(WALL_PIECES.map((p) => [p.id, p]));

/** Is this decoration a wall piece? */
export const isWallPiece = (kind: string | undefined): boolean => !!kind && kind in WALL_PIECE;

export const WALL = {
  /**
   * Where a piece hangs on a stretch of wall: the middle of its low spot and its high spot (m above the floor). A
   * piece sits about that middle; the two never meet, so a shelf above a picture never touches it. The walls are
   * 2.2 m tall (HOUSE_INSIDE.wall); the joists' ends start at 1.94.
   */
  low: 1.15,
  high: 1.68,
  /** the tallest a piece may be at either spot (so the two spots never meet) */
  maxH: 0.5,
  /** wall pieces each level of the house holds (Shed, Cottage, House, Home), apart from the floor's decorations */
  limit: [8, 20, 36, 60] as readonly number[],
  /** photos from Photo Mode hanging at once (#857), and each one's small copy kept in the save */
  photos: 12,
  photoSide: 160,
  photoQuality: 0.72,
  /** the longest a photo's small copy may be in the save (characters of its data URL) */
  photoMaxChars: 16_000,
  /** curtains: how far they reach past the window each side (m), and from the sill to the rail */
  curtain: { past: 0.2, bottom: 0.86, top: 1.98 },
};

/** The middle height (m above the floor) of a spot. */
export const spotY = (high: boolean): number => (high ? WALL.high : WALL.low);
