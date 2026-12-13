/**
 * #982: who stands where for the main story's scenes at the fountain. Pure: no DOM, no engine, no sim.
 *
 * - The guide (scenes 23, 38, 39): the first ring 1 Keeper Bloombot woke walks up from the gap in the park's hedge on
 *   its own side and stands beside the fountain, on that side.
 * - The ring (scene 53): every Keeper stands round the fountain, spaced evenly, each on the side nearest its home.
 * Each Keeper leaves the way it came: back out through its gap (the ring: the gap nearest its home), then home.
 */

/** The fountain: two cells square from (7, 7), in the middle of the park. */
export const FOUNTAIN = { x: 7, z: 7, size: 2 };
/** the middle of the fountain, in cells */
export const FOUNTAIN_MID = { x: FOUNTAIN.x + FOUNTAIN.size / 2, z: FOUNTAIN.z + FOUNTAIN.size / 2 };

/**
 * The four ways into the park through its hedge (data/oldcity's hedge gates and the beach steps), and where a guide
 * coming in that way stands, two cells off the fountain's rim on that side, facing it.
 */
export const PARK_WAYS: Record<string, { gap: { x: number; z: number }; stand: { x: number; z: number } }> = {
  /** north, to Mast Row */
  mastRow: { gap: { x: 7, z: 0 }, stand: { x: 8, z: 5 } },
  /** east, to the Old Market */
  oldMarket: { gap: { x: 15, z: 8 }, stand: { x: 10, z: 8 } },
  /** west, to Elder Grove */
  elderGrove: { gap: { x: 0, z: 7 }, stand: { x: 5, z: 7 } },
  /** south, the beach steps down to Saltwind Beach */
  saltwind: { gap: { x: 7, z: 13 }, stand: { x: 7, z: 10 } },
};

/** how far from the fountain's middle the ring of Keepers stands (cells) */
export const RING_RADIUS = 3.2;

/**
 * The scene's guide: of `list` (in the script's order), the awake Keeper whose meeting scene played first. A Keeper
 * met in a save from before scenes has no meeting in `played`: it comes after the ones that do, in the list's order.
 */
export function pickGuide(list: readonly string[], awake: (id: string) => boolean, played: readonly string[]): string | undefined {
  const order = (id: string) => {
    const i = played.indexOf(`meet-${id}`);
    return i < 0 ? played.length + list.indexOf(id) : i;
  };
  return list.filter(awake).sort((a, b) => order(a) - order(b))[0];
}

/** The way into the park nearest a cell (the ring's Keepers from outside ring 1 leave by it). */
function nearestWay(x: number, z: number): { gap: { x: number; z: number }; stand: { x: number; z: number } } {
  return Object.values(PARK_WAYS).sort((a, b) => Math.hypot(a.gap.x - x, a.gap.z - z) - Math.hypot(b.gap.x - x, b.gap.z - z))[0];
}

export interface GatherSpot {
  id: string;
  /** where it stands for the scene (a cell) */
  stand: { x: number; z: number };
  /** where it comes in from and leaves by (a gap in the hedge) */
  from: { x: number; z: number };
}

/**
 * Where each Keeper stands for a gathering scene. `walkUp`: the first Keeper (the guide) beside the fountain on its
 * region's side. `ring`: all of them round it, each on the side nearest its home (`home`), spaced evenly.
 */
export function gatherSpots(how: 'walkUp' | 'ring', ids: readonly string[], regionOf: (id: string) => string, home: (id: string) => { x: number; z: number }): GatherSpot[] {
  if (!ids.length) return [];
  if (how === 'walkUp') {
    const id = ids[0];
    const h = home(id);
    const w = PARK_WAYS[regionOf(id)] ?? nearestWay(h.x, h.z);
    return [{ id, stand: w.stand, from: w.gap }];
  }
  // the ring: each Keeper's angle toward its home, then spread evenly in that order round the circle
  const ang = (id: string) => {
    const h = home(id);
    return Math.atan2(h.z - FOUNTAIN_MID.z, h.x - FOUNTAIN_MID.x);
  };
  const sorted = [...ids].sort((a, b) => ang(a) - ang(b));
  const start = ang(sorted[0]);
  const n = sorted.length;
  return sorted.map((id, i) => {
    const a = start + (i * 2 * Math.PI) / n;
    const stand = { x: Math.floor(FOUNTAIN_MID.x + Math.cos(a) * RING_RADIUS), z: Math.floor(FOUNTAIN_MID.z + Math.sin(a) * RING_RADIUS) };
    const h = home(id);
    const w = PARK_WAYS[regionOf(id)] ?? nearestWay(h.x, h.z);
    return { id, stand, from: w.gap };
  });
}

/**
 * #982: a `near` trigger's reach: within `tiles` of the point (a Keeper, a cell's middle), or, given `w` and `d`, of
 * the box from the cell (`at` less the half cell) that wide and deep, measured from its edge (inside it counts).
 */
export function nearBy(t: { w?: number; d?: number; tiles: number }, at: { x: number; z: number }, b: { x: number; z: number }): boolean {
  if (t.w === undefined || t.d === undefined) return Math.hypot(at.x - b.x, at.z - b.z) <= t.tiles;
  const x0 = at.x - 0.5;
  const z0 = at.z - 0.5;
  const dx = Math.max(x0 - b.x, 0, b.x - (x0 + t.w));
  const dz = Math.max(z0 - b.z, 0, b.z - (z0 + t.d));
  return Math.hypot(dx, dz) <= t.tiles;
}
