import { PARK_LAYOUT } from '../data/city';
import { REGIONS, type CellRect } from '../data/oldcity';
import { bankColour, type BankColours, type BankGeo } from './Shore';

export interface Pond extends CellRect {
  radii: readonly number[];
  flipX: number;
  flipZ: number;
}

const ponds = new Map<string, Pond>();
const xs = PARK_LAYOUT.pond.map(([x]) => x);
const zs = PARK_LAYOUT.pond.map(([, z]) => z);
const park = {
  x: Math.min(...xs), z: Math.min(...zs),
  w: Math.max(...xs) - Math.min(...xs) + 1, d: Math.max(...zs) - Math.min(...zs) + 1,
};

// Distance from the centre in half-widths and half-depths, starting at
// the east bank and advancing clockwise in 22.5 degree steps. The gaps
// between tile centres are where a headland can reach deepest into a pool.
const parkLobes = [0.56, 0.79, 1.07, 0.96, 0.86, 0.98, 1.09, 0.94, 0.71, 0.84, 1.06, 0.93, 0.89, 0.97, 1.06, 0.78];
const profiles = [
  // A tapered teardrop with a cove in its eastern flank.
  [0.56, 0.78, 1.02, 0.98, 0.9, 0.94, 0.94, 0.8, 0.82, 0.98, 1.04, 0.89, 0.71, 0.89, 0.98, 0.89],
  // Twin bays separated by a rocky spit.
  [0.87, 0.98, 1.03, 0.87, 0.56, 0.93, 1.03, 0.82, 0.62, 0.84, 0.98, 0.95, 0.91, 0.84, 0.92, 0.76],
  // A narrow neck between two round pools.
  [0.63, 0.91, 1.02, 0.94, 0.87, 0.94, 1.03, 0.84, 0.55, 0.78, 0.99, 0.96, 0.91, 0.91, 0.95, 0.86],
];

// Only authored, shallow pools. The Cistern's masked basin, channels and sea
// have their own shore geometry. The same outline holds silt and fresh water.
// Pools that came after the first nine take the last places, so every earlier pool keeps the outline it has
// always had; from the tenth on a pool is mirrored both ways, which no earlier one is.
const LATER = ['elderGrove'];
const gardens = [...REGIONS.filter(r => !LATER.includes(r.id)), ...LATER.flatMap(id => REGIONS.filter(r => r.id === id))].flatMap(r => r.ponds ?? []);
for (const [i, rect] of [park, ...gardens].entries()) {
  const pond = {
    ...rect, radii: i ? profiles[(i - 1) % profiles.length] : parkLobes,
    flipX: (i > 3 && i <= 6) || i > 9 ? -1 : 1, flipZ: i > 6 ? -1 : 1,
  };
  for (let x = rect.x; x < rect.x + rect.w; x++)
    for (let z = rect.z; z < rect.z + rect.d; z++) ponds.set(`${x},${z}`, pond);
}

export function pondAt(x: number, z: number) {
  return ponds.get(`${x},${z}`);
}

/** Periodic Catmull-Rom interpolation keeps a continuous tangent at each sample. */
function radius(p: Pond, u: number, v: number) {
  const r = p.radii;
  const angle = Math.atan2(v * p.flipZ, u * p.flipX);
  const index = (1 + angle / (2 * Math.PI)) * r.length;
  const i = Math.floor(index), t = index - i;
  const a = r[(i - 1) % r.length], b = r[i % r.length];
  const c = r[(i + 1) % r.length], d = r[(i + 2) % r.length];
  return b + t * 0.5 * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** Signed radial clearance in world units, positive on the water side. */
export function pondDistance(p: Pond, x: number, z: number) {
  const dx = x - (p.x + p.w / 2), dz = z - (p.z + p.d / 2);
  const u = dx * 2 / p.w, v = dz * 2 / p.d;
  const r = Math.hypot(u, v);
  if (!r) return Math.min(p.w, p.d) * 0.4;
  return (radius(p, u, v) / r - 1) * Math.hypot(dx, dz);
}

// A fish near an inlet can be much closer to the opposite lip than a
// radial measurement suggests. Cache the contour for foam and aquatic life.
type Point = [number, number];
const outlines = new Map<Pond, Point[]>();
export const POND_STEPS = 16;

export function pondClearance(p: Pond, x: number, z: number) {
  if (pondDistance(p, x, z) <= 0) return 0;
  let rim = outlines.get(p);
  if (!rim) {
    rim = [];
    const cx = p.x + p.w / 2, cz = p.z + p.d / 2;
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const length = dx ? p.d : p.w;
      for (let i = 0; i < length * POND_STEPS; i++) {
        const along = i / POND_STEPS - length / 2;
        const vx = dx * p.w / 2 - dz * along, vz = dz * p.d / 2 + dx * along;
        const k = 1 + pondDistance(p, cx + vx, cz + vz) / Math.hypot(vx, vz);
        rim.push([cx + vx * k, cz + vz * k]);
      }
    }
    outlines.set(p, rim);
  }
  let best = Infinity;
  let a = rim[rim.length - 1];
  for (const b of rim) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const px = x - a[0], pz = z - a[1];
    const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, (px - t * dx) ** 2 + (pz - t * dz) ** 2);
    a = b;
  }
  return Math.sqrt(best);
}

// Fraction of the distance to the waterline, height above water as a share of the drop.
const profile = [[0, 1], [0.32, 0.98], [0.58, 0.84], [0.82, 0.44], [1, 0], [1.08, -0.25]];

/** One tile of perimeter, parameterised clockwise in x/z. Matching endpoints
 * on adjoining strips keep the bank closed, even across chunk boundaries. */
export function pondStrip(geo: BankGeo, p: Pond, x: number, z: number, dx: number, dz: number,
  top: number, water: number, colours: BankColours, steps: number,
  edgeColour?: (x: number, z: number) => number[]) {
  const cx = p.x + p.w / 2, cz = p.z + p.d / 2;
  const count = profile.length;
  const outer: Point[] = [], lip: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = x + 0.5 + dx * 0.5 - dz * (i / steps - 0.5);
    const b = z + 0.5 + dz * 0.5 + dx * (i / steps - 0.5);
    const length = Math.hypot(cx - a, cz - b);
    const nx = (cx - a) / length, nz = (cz - b) / length;
    const width = -pondDistance(p, a, b);
    outer.push([a, b]);
    lip.push([a + nx * width * 0.44, b + nz * width * 0.44]);
    const edge = edgeColour?.(a, b) ?? colours.top;
    const base = geo.pos.length / 3;
    for (const [j, [u, height]] of profile.entries()) {
      geo.pos.push(a + nx * u * width, water + height * (top - water), b + nz * u * width);
      const slope = (top - water) * Math.min(1.9, j * 0.52) / width;
      const norm = Math.hypot(slope, 1);
      geo.nrm.push(nx * slope / norm, 1 / norm, nz * slope / norm);
      const rgb = bankColour(colours, u / 1.08, 1 / 1.08, 0.56);
      const blend = Math.max(0, 1 - u * 1.6);
      for (let k = 0; k < 3; k++) geo.col.push(rgb[k] + (edge[k] - rgb[k]) * blend);
      if (i && j) {
        const k = base + j;
        geo.idx.push(k - count - 1, k - count, k, k - count - 1, k, k - 1);
      }
    }
  }
  return { outer, lip };
}
