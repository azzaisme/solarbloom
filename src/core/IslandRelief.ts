import type { RampDef } from '../data/oldcity';

export const SUMMIT = 16;
interface Surface {
  level: number;
  ramp?: RampDef;
  lane?: boolean;
}

// The reviewed two-wide route in docs/review/island-plan/tiles.py.
// Widen the landings and grade the shoulders down to the surrounding district.
const patches = new Map<string, Surface>();
const key = (x: number, z: number) => x + ',' + z;

function run(
  x: number,
  z: number,
  east: boolean,
  length: number,
  level: number,
  changes: Record<number, number>,
  width = 2,
) {
  for (let k = 0; k <= length;) {
    const stride = changes[k];
    const n = Math.abs(stride || 1);
    const u = x + (east ? k : 0),
      v = z - (east ? 0 : k);
    const ramp: RampDef | undefined = stride
      ? {
          x: u,
          z: east ? v : v - n + 1,
          w: east ? n : width,
          d: east ? width : n,
          dir: east ? 'e' : 'n',
          from: level,
          to: level + Math.sign(stride),
          kind: n === 2 ? 'stair' : 'ramp',
        }
      : undefined;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < width; j++)
        patches.set(key(u + (east ? i : j), v + (east ? j : -i)), { level, ramp, lane: true });
    if (ramp) level = ramp.to;
    k += n;
  }
}

function buildRelief() {
  run(8, 45, false, 34, 0, { 2: 3, 10: 3, 30: 3 });
  run(10, 11, false, 59, 3, { 16: 3, 24: 3, 32: 3, 47: 3, 55: 3 });
  run(10, -48, true, 46, 8, { 6: -3, 32: 3, 39: 3, 43: 3 });
  run(56, -48, false, 15, 10, { 1: 2, 3: 2, 5: 2, 8: 2, 10: 2, 12: 2 });
  for (let z = 10; z <= 11; z++) for (let x = 8; x <= 11; x++) patches.set(key(x, z), { level: 3, lane: true });
  patches.set(key(57, -47), { level: 10, lane: true });

  function pad(x0: number, z0: number, w: number, d: number, level: number) {
    for (let z = z0; z < z0 + d; z++)
      for (let x = x0; x < x0 + w; x++) if (!patches.has(key(x, z))) patches.set(key(x, z), { level });
  }
  // The first street runs from the grove through the market to Clock Plaza.
  run(-31, 7, true, 134, 5, { 7: -3, 16: -3, 68: 3, 74: 3, 86: 3, 110: -3, 115: -3, 120: -3, 125: -3, 130: -3 });
  run(-37, 0, true, 11, 5, {});
  run(-46, 0, true, 8, 7, { 1: -3, 5: -3 });
  run(-55, -13, false, 19, 7, { 3: 3, 10: 3 });
  run(-23, -12, false, 34, 5, { 1: 3, 9: 3, 17: 3, 25: 3 });
  run(-46, -48, true, 34, 11, { 3: -3, 10: -3, 17: -3 });
  run(-52, -51, false, 20, 11, { 2: 3, 9: 3 });
  // Branch off the tram line to the mast and the core.
  run(12, -26, true, 11, 6, {});
  run(-12, -48, true, 21, 8, {});
  run(7, -30, true, 2, 6, {});
  run(12, -9, true, 15, 4, {});
  run(39, 46, false, 30, 2, { 2: 3, 8: 3 });
  run(43, 48, true, 17, 2, {});
  run(56, 44, false, 21, 2, { 2: 3, 8: 3, 14: 3 });
  run(60, 60, true, 12, 2, {});
  run(65, 0, false, 16, 6, {});
  run(58, -42, true, 16, 10, { 2: -3, 8: -3 });
  run(1, 36, true, 6, 0, { 5: 2 });
  run(4, 35, false, 7, 0, { 0: 3, 4: 3 });
  run(7, 43, false, 3, 0, { 0: 3 }, 3);
  // Broad benches meet the route at its landings. Keep authored gates and
  // interaction footprints on flat ground, leaving the grade to the approaches.
  pad(53, -69, 11, 8, SUMMIT);
  pad(27, 12, 9, 11, 3);
  pad(51, -68, 2, 6, 15);
  pad(50, -68, 1, 6, 14);
  pad(53, -77, 11, 8, 16);
  pad(54, -62, 7, 13, 10);
  pad(35, -54, 7, 15, 7);
  pad(42, -54, 7, 15, 8);
  pad(49, -54, 6, 15, 9);
  pad(55, -54, 12, 15, 10);
  pad(67, -54, 12, 19, 8);
}
/** The contour on either side of each approach follows the ramp landings.
 * Vary the edge between streets while keeping the crossings at their authored coordinates. */
function contour(x: number, z: number) {
  if (x >= 32 && z >= 16) {
    if (z >= 40) return 2;
    if (z >= 35) return 3;
    if (x < 52 || z >= 29) return 4;
    return 5;
  }
  if (z >= 16) {
    if ((x <= 6 && z >= 38) || x < 4 || x > 15) return 0;
    return z >= 42 ? 0 : z >= 34 ? 1 : 2;
  }
  if (z <= -33 && x >= 32) return x < 42 ? 7 : x < 49 ? 8 : x < 55 ? 9 : x < 65 ? 10 : 8;
  if (x < -32 && z <= -33) return z < -60 ? 13 : z < -54 ? 12 : x < -41 ? 11 : x < -34 ? 10 : 9;
  if (x < -32) return x >= -40 ? 5 : x >= -44 ? 6 : z <= -24 ? 9 : z <= -16 ? 8 : 7;
  if (z <= -33) {
    if (x < -18) return z <= -38 ? 9 : 8;
    return z <= -45 ? 8 : z <= -37 ? 7 : 6;
  }
  if (x < 0) {
    const bend = Math.round(1.7 * Math.sin((z - 7) * 0.22));
    if (x <= -15 + bend) return z <= -30 ? 8 : z <= -22 ? 7 : z <= -14 ? 6 : 5;
    return x <= -7 + bend ? 4 : 3;
  }
  if (x >= 32) {
    if (x >= 80) return Math.max(1, 5 - Math.floor((x - 80) / 5));
    return x >= 56 ? 6 : x >= 44 ? 5 : x >= 38 ? 4 : 3;
  }
  return z <= -22 ? 6 : z <= -14 ? 5 : z <= -6 ? 4 : 3;
}
export function islandPatch(x: number, z: number) {
  if (!patches.size) buildRelief();
  return patches.get(key(x, z));
}
export function islandBank(x: number, z: number) {
  if (!patches.size) buildRelief();
  return x >= -96 && x < 112 && z >= -96 && z < 112 ? contour(x, z) : undefined;
}
