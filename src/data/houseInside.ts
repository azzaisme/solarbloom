import { hashString, tileRandom } from '../core/Hash';

/**
 * #936 (epic #843): the floors inside the house, as data, shaped like the ground's styles (data/ground.ts, epic
 * #914): each finish names its klad-painted looks, the normal map they share, how strong its relief shows and how
 * many metres one tile covers. Painted by assets/tools/klad_house_inside.py (`floor-<id>`): every look of a finish
 * has the same boards and joints in the same places, and a look's own marks (knots, wear, stains, scuffs, dust) stay
 * inside one square, so the squares can each show a different look and the boards run on across them.
 */
export interface HouseFloor {
  /** stable id: the painter's `floor-<id>` and its folder `assets/raw/textures/house/floor/floor-<id>/` */
  id: 'planks' | 'boards' | 'oak';
  /** what it is, in plain words (the review and tests) */
  name: string;
  /** the looks' files, one picked per square by `floorLookAt` */
  textures: string[];
  /** the normal map every look shares, made from the klad height map by assets/tools/klad_height_to_normal.py */
  normal: string;
  /** how strongly the relief shows (as the ground's `bump`, 0.3 soft … 0.5 strong) */
  bump: number;
  /** metres one tile covers (the painter's 512 px are 2 m: a square is a quarter of the tile) */
  scale: number;
}

const LOOKS = 5; // five: a square can always show a look none of its four neighbours shows
const floor = (id: HouseFloor['id'], name: string, bump: number): HouseFloor => ({
  id,
  name,
  textures: Array.from({ length: LOOKS }, (_, i) => `assets/raw/textures/house/floor/floor-${id}/${i}.png`),
  normal: `assets/raw/textures/house/floor/floor-${id}/normal.png`,
  bump,
  scale: 2,
});

export const HOUSE_FLOORS: Record<HouseFloor['id'], HouseFloor> = {
  planks: floor('planks', 'Worn pine planks', 0.4),
  boards: floor('boards', 'Honey pine floorboards', 0.35),
  oak: floor('oak', 'Oak boards', 0.32),
};

/** The floor of each house: planks in the Shed, floorboards in the Cottage and the House, oak in the Home. */
export function houseFloor(level: number): HouseFloor {
  return level <= 1 ? HOUSE_FLOORS.planks : level >= 4 ? HOUSE_FLOORS.oak : HOUSE_FLOORS.boards;
}

/**
 * Which look a square of the floor shows: a stable hash of its position, so it never changes after a reload, by the
 * ground's rule (data/ground variantAt on e-ground, epic #914; this can call it once #914 is in testing). Squares on
 * one colour of a checkerboard take the hash as it comes; each square on the other colour skips the looks its four
 * neighbours show. With five looks there is always one left, so no two side-by-side squares ever match.
 */
export function floorLookAt(f: HouseFloor, x: number, z: number): number {
  const n = f.textures.length;
  if (n <= 1) return 0;
  const h = hashString(`house-floor-${f.id}`);
  const raw = (px: number, pz: number) => Math.floor(tileRandom(0x6a09e667, h, px, pz, 9) * n) % n;
  if (((x + z) & 1) === 0) return raw(x, z);
  const used = new Array<number>(n).fill(0);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) used[raw(x + dx, z + dz)]++;
  const start = raw(x, z);
  let best = start;
  for (let i = 0; i < n; i++) {
    const v = (start + i) % n;
    if (used[v] === 0) return v;
    if (used[v] < used[best]) best = v;
  }
  return best;
}
