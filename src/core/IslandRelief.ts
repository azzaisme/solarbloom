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

function run(x: number, z: number, east: boolean, length: number, level: number, changes: Record<number, number>) {
  for (let k = 0; k <= length;) {
    const stride = changes[k];
    const n = Math.abs(stride || 1);
    const u = x + (east ? k : 0),
      v = z - (east ? 0 : k);
    const ramp: RampDef | undefined = stride
      ? {
          x: u,
          z: east ? v : v - n + 1,
          w: east ? n : 2,
          d: east ? 2 : n,
          dir: east ? 'e' : 'n',
          from: level,
          to: level + Math.sign(stride),
          kind: n === 2 ? 'stair' : 'ramp',
        }
      : undefined;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++)
        patches.set(key(u + (east ? i : j), v + (east ? j : -i)), { level, ramp, lane: true });
    if (ramp) level = ramp.to;
    k += n;
  }
}
const banks = new Map<string, number>();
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
  pad(0, 0, 16, 13, 3);
  pad(53, -69, 11, 7, SUMMIT);
  pad(6, -52, 2, 2, 5); // Rooftop Core

  // A bounded falloff keeps the pilot local. Use the highest overlapping
  // shoulder so bends in the route never cut a trench through a landing.
  for (const [cell, { level }] of patches) {
    const [x, z] = cell.split(',').map(Number);
    for (let dz = -level; dz <= level; dz++)
      for (let dx = -level; dx <= level; dx++) {
        const value = level - Math.max(0, Math.ceil(Math.hypot(dx, dz)) - 2);
        if (value <= 1) continue;
        const id = key(x + dx, z + dz);
        if (value > (banks.get(id) ?? 0)) banks.set(id, value);
      }
  }
}
export function islandPatch(x: number, z: number) {
  if (!patches.size) buildRelief();
  return patches.get(key(x, z));
}
export function islandBank(x: number, z: number) {
  if (!patches.size) buildRelief();
  return banks.get(key(x, z));
}
