import { bedLevel, canal } from './IslandRiver';
import { OLD_CITY, PARK_SET, REGIONS, type RampDef } from '../data/oldcity';
import { causewayBroken, causewayRamps, isMainlandCell, mainlandShore, mainlandWater, onCauseway } from './Mainland';
import { islandPatch, islandBank } from './IslandRelief';
import {
  ISLAND_GEN,
  inOldCity,
  inRect,
  isSeaChunk,
  moveLandAt,
  onJetty,
  regionOfChunk,
  regionWater,
  seaCell,
} from './OldCityLayout';

/**
 * E21.24 (§7 "Height"): the Old City's terraces. Every ground tile has a level 0–4 (0–16 in the island pilot),
 * a pure function of the cell and generation (never saved). One level is 1.2 tiles high.
 *
 * Tiles stay flat: a ramp (one level over 3 tiles) or a stair (one level over 2) is the only way between levels
 * on foot (ladders and perches come with E21.7). A step between two tiles is allowed when the heights of their
 * shared edge match: a flat tile's edges are all its level; a ramp's back and front edges are the heights it
 * starts and ends at, and its sides only meet the same row of the same ramp. A cliff edge blocks both ways, so
 * bloombot never falls. The simulation never reads any of this: height changes walking, building, looking only.
 */

const CHUNK = 16;

interface RampHit {
  blended?: boolean;
  ramp: RampDef;
  /** which ramp (for matching side edges) */
  key: string;
  /** index of this tile along the ramp, from its start (0) */
  i: number;
  /** tiles along the ramp */
  n: number;
}

const RAMPS: { ramp: RampDef; key: string }[] = [];
let rampsBuilt = false;
function ramps() {
  if (rampsBuilt) return RAMPS;
  rampsBuilt = true;
  PARK_SET.ramps.forEach((ramp, i) => RAMPS.push({ ramp, key: `park${i}` }));
  for (const r of regionsWithRamps()) r.ramps.forEach((ramp, i) => RAMPS.push({ ramp, key: `${r.id}${i}` }));
  causewayRamps().forEach((ramp, i) => RAMPS.push({ ramp, key: `causeway${i}` })); // E23.8.3.1
  return RAMPS;
}

function regionsWithRamps() {
  return REGIONS.filter((r) => r.ramps.length);
}

/** The ramp or stair on a cell, if any. */
export function rampAt(x: number, z: number, gen = 5): RampHit | undefined {
  if (gen === ISLAND_GEN) {
    const patch = islandPatch(x, z);
    const r = patch?.ramp;
    if (r)
      return {
        blended: r.kind === 'ramp',
        ramp: r,
        key: `island:${r.x},${r.z}`,
        i: r.dir === 'n' ? r.z + r.d - 1 - z : x - r.x,
        n: r.dir === 'n' ? r.d : r.w,
      };
    if (patch || (islandBank(x, z) !== undefined && !onCauseway(x,z))) return undefined;
  }
  for (const { ramp, key } of ramps()) {
    if (!inRect(ramp, x, z)) continue;
    const alongZ = ramp.dir === 'n' || ramp.dir === 's';
    const n = alongZ ? ramp.d : ramp.w;
    const i =
      ramp.dir === 's'
        ? z - ramp.z
        : ramp.dir === 'n'
          ? ramp.z + ramp.d - 1 - z
          : ramp.dir === 'e'
            ? x - ramp.x
            : ramp.x + ramp.w - 1 - x;
    return { ramp, key, i, n };
  }
  return undefined;
}

/** The terrace level of a ground cell (a ramp's cells report the level they are cut into). */
export function levelAt(x: number, z: number, gen = 5): number {
  if (gen === ISLAND_GEN) {
    if (canal(x,z)) return bedLevel(z);
    if (onJetty(x,z) || seaCell(x,z,gen) || regionWater(x,z)) return OLD_CITY.seaLevel;
    const patch = islandPatch(x, z);
    if (patch) return patch.level;
    const bank = islandBank(x, z);
    if (bank !== undefined && !moveLandAt(x, z) && !onCauseway(x,z)) return bank;
  }
  const cx = Math.floor(x / CHUNK);
  const cz = Math.floor(z / CHUNK);
  // E25 (#626): the sandbar, the sea stack and the ruins' roofs stand at their own level, with no ramp up
  const ml = moveLandAt(x, z);
  if (ml) return ml.level;
  // E23.8.3.1: the Long Causeway and the mainland stand at the island's base level; the causeway's broken middle is a
  // low deck at sea level (flooded until the Great Bloom), with ramps down to it
  if (causewayBroken(x, z) || mainlandWater(x, z)) return OLD_CITY.seaLevel; // and the mainland's canals and ponds
  if (onCauseway(x, z) || (isMainlandCell(x) && !mainlandShore(x, z))) return OLD_CITY.baseLevel;
  // the sea all round (E21.26), the bay, the coast, the jetty and canals are all at sea level
  if (!inOldCity(cx, cz) || isSeaChunk(cx, cz) || seaCell(x, z, gen) || onJetty(x, z) || regionWater(x, z))
    return OLD_CITY.seaLevel;
  if (cx === 0 && cz === 0) return PARK_SET.level;
  const r = regionOfChunk(cx, cz);
  if (!r) return OLD_CITY.backstreetLevel;
  let level = r.level;
  for (const s of r.stamps) if (inRect(s, x, z)) level = s.level;
  return level;
}

const DIR: Record<RampDir, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
type RampDir = RampDef['dir'];

/** A ramp tile's height (in levels) at a fraction `k` (0–1) of the way along it. */
export function rampHeight(h: RampHit, k: number): number {
  // Ease into the landings. One planar facet per cell lets the rendered
  // triangles, foot contact and pipe segments share the exact same profile.
  const ease = (t: number) => t * t * (3 - 2 * t);
  const a = h.i / h.n;
  const b = (h.i + 1) / h.n;
  const f = h.blended ? ease(a) + (ease(b) - ease(a)) * k : (h.i + k) / h.n;
  return h.ramp.from + (h.ramp.to - h.ramp.from) * f;
}

/**
 * The height (in levels) of the edge of cell (x, z) facing (dx, dz), or a token string for a ramp's side (which
 * only meets the same row of the same ramp).
 */
export function edgeHeight(x: number, z: number, dx: number, dz: number, gen = 5): number | string {
  const h = rampAt(x, z, gen);
  if (!h) return levelAt(x, z, gen);
  const [fx, fz] = DIR[h.ramp.dir];
  if (dx === fx && dz === fz) return round(rampHeight(h, 1));
  if (dx === -fx && dz === -fz) return round(rampHeight(h, 0));
  return `${h.key}:${h.i}`;
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** May bloombot step from cell a to its orthogonal neighbour b? (Same edge height, or the same ramp row.) */
export function canStep(ax: number, az: number, bx: number, bz: number, gen = 5): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.abs(dx) + Math.abs(dz) !== 1) return ax === bx && az === bz;
  return edgeOf(ax, az, dx, dz, gen) === edgeOf(bx, bz, -dx, -dz, gen);
}

/** The land never changes, so each cell's edges are worked out once: one height, or four on a ramp (e, w, s, n). */
const edges = new Map<number, Map<number, number | (number | string)[]>>();
function edgeOf(x: number, z: number, dx: number, dz: number, gen: number): number | string {
  let known = edges.get(gen);
  if (!known) edges.set(gen, (known = new Map()));
  const k = x * 65536 + z;
  let e = known.get(k);
  if (e === undefined) {
    e = rampAt(x, z, gen) ? [edgeHeight(x, z, 1, 0, gen), edgeHeight(x, z, -1, 0, gen), edgeHeight(x, z, 0, 1, gen), edgeHeight(x, z, 0, -1, gen)] : levelAt(x, z, gen);
    known.set(k, e);
  }
  return typeof e === 'number' ? e : e[dx > 0 ? 0 : dx < 0 ? 1 : dz > 0 ? 2 : 3];
}

/** Between two cells that touch (orthogonally or diagonally): a step, or a diagonal both of whose corners are steps. */
export function connected(ax: number, az: number, bx: number, bz: number, gen = 5): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  if (!dx && !dz) return true;
  if (Math.abs(dx) > 1 || Math.abs(dz) > 1) return false;
  if (!dx || !dz) return canStep(ax, az, bx, bz, gen);
  return (
    (canStep(ax, az, bx, az, gen) && canStep(bx, az, bx, bz, gen)) ||
    (canStep(ax, az, ax, bz, gen) && canStep(ax, bz, bx, bz, gen))
  );
}

/** The ground's height (in levels) under a point (continuous cell units): a ramp slopes, a terrace is flat. */
export function heightAt(px: number, pz: number, gen = 5): number {
  const x = Math.floor(px);
  const z = Math.floor(pz);
  const h = rampAt(x, z, gen);
  if (!h) return levelAt(x, z, gen);
  const fx = px - x;
  const fz = pz - z;
  const k = h.ramp.dir === 's' ? fz : h.ramp.dir === 'n' ? 1 - fz : h.ramp.dir === 'e' ? fx : 1 - fx;
  return rampHeight(h, k);
}

/** World y offset of a height in levels (level 1 is drawn at the old flat ground height). */
export function levelY(level: number): number {
  return (level - OLD_CITY.baseLevel) * OLD_CITY.levelHeight;
}

/** The mid-tile height of a cell (in levels): what TileData.level holds. */
export function tileLevel(x: number, z: number, gen = 5): number {
  const h = rampAt(x, z, gen);
  return h ? round(rampHeight(h, 0.5)) : levelAt(x, z, gen);
}

/** Keep generated footprints on a single pad and out of the through route. */
export function islandPlotFits(x: number, z: number, w: number, d: number): boolean {
  const level = levelAt(x, z, ISLAND_GEN);
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      const u = x + i,
        v = z + j;
      if (seaCell(u, v, ISLAND_GEN) || islandPatch(u, v)?.lane || rampAt(u, v, ISLAND_GEN) || levelAt(u, v, ISLAND_GEN) !== level) return false;
    }
  return true;
}
