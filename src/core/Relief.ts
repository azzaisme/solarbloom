import { RELIEF_ROWS } from '../data/relief';
import { onStreet } from './Streets';

/**
 * The generation 6 island's land: smooth hills, level where something stands, and a cliff only where two neighbouring
 * squares differ by more than STEEP levels. A hill square's corners are shared with the squares it runs into, so the
 * ground is one surface; across a cliff each side keeps its own.
 */
const LO = -96;
const N = 208;
/** The most two neighbouring squares may differ and still be one slope (levels; 0.6 m each). */
export const STEEP = 0.95;
/** How far apart, in levels, the squares under one thing may be: less than a whole step of the older terraces. */
export const LEVEL_SLACK = 0.75;

/** The tallest kerb a road may have, in levels: about a foot's height. */
const KERB = 0.45;

const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
let heights: Float32Array | undefined;
let level: Uint8Array | undefined;

function read() {
  const code = new Uint8Array(128);
  for (let i = 0; i < 64; i++) code[AB.charCodeAt(i)] = i;
  heights = new Float32Array(N * N);
  level = new Uint8Array(N * N);
  RELIEF_ROWS.forEach((row, z) => {
    for (let x = 0; x < N; x++) {
      const v = code[row.charCodeAt(x * 2)] * 64 + code[row.charCodeAt(x * 2 + 1)];
      heights![z * N + x] = Math.round((v >> 1) - 400) / 100;
      level![z * N + x] = v & 1;
    }
  });
}

/** A square's own height in levels, before its corners are joined to its neighbours. */
export function landHeight(x: number, z: number): number | undefined {
  if (x < LO || z < LO || x >= LO + N || z >= LO + N) return undefined;
  if (!heights) read();
  return heights![(z - LO) * N + x - LO];
}

export function landLevelled(x: number, z: number): boolean {
  if (x < LO || z < LO || x >= LO + N || z >= LO + N) return true;
  if (!level) read();
  return level![(z - LO) * N + x - LO] === 1;
}

/**
 * One corner of a square (dx, dz: 0 or 1), given which squares are land that can join it. Of the four squares that meet
 * there, all those joined by a slope share the corner, so a cliff tapers away where it ends. Level ground stays level,
 * and a road keeps its own height right to its edge: the bank beside it does the climbing, or a low kerb where it can't.
 * Where that kerb would be taller than a step, the road gives way instead.
 */
export function landCorner(x: number, z: number, dx: number, dz: number, joins: (x: number, z: number) => boolean): number {
  const h = landHeight(x, z)!;
  if (landLevelled(x, z)) return h;
  const u = x + (dx ? 1 : -1);
  const v = z + (dz ? 1 : -1);
  const ring = [[x, z], [u, z], [u, v], [x, v]].map(([a, b]) => ({ h: landHeight(a, b), ok: joins(a, b), flat: landLevelled(a, b), road: onStreet(a, b) }));
  const meets = (i: number) => {
    const a = ring[i & 3];
    const b = ring[(i + 1) & 3];
    return a.ok && b.ok && Math.abs(a.h! - b.h!) <= STEEP;
  };
  const group = [ring[0]];
  let end = 0;
  while (end < 3 && meets(end)) group.push(ring[++end]);
  for (let i = 3; i > end && meets(i); i--) group.push(ring[i]);
  const flat = group.filter((g) => g.flat);
  const road = group.filter((g) => g.road);
  const street = road.filter((g) => g.flat);
  const mean = (list: typeof group) => list.reduce((s, g) => s + g.h!, 0) / list.length;
  const firm = flat.filter((g) => !g.road);
  if (road.length && firm.length) {
    const kept = mean(street.length ? street : road);
    const beside = mean(firm);
    return ring[0].road && Math.abs(kept - beside) <= KERB ? kept : beside;
  }
  return mean(flat.length ? flat : road.length ? road : group);
}
