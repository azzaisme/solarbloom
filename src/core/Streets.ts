import { HOUSES, ROAD_ROWS } from '../data/streets';

/** Looks up the island's hand-drawn plan by square (data/streets). */
const at = (x: number, z: number) => x * 65536 + z;
let streets: Set<number> | undefined;
let houses: Map<number, number> | undefined;

export function onStreet(x: number, z: number): boolean {
  if (!streets) {
    streets = new Set();
    for (const [rz, runs] of ROAD_ROWS) for (const [rx, n] of runs) for (let i = 0; i < n; i++) streets.add(at(rx + i, rz));
  }
  return streets.has(at(x, z));
}

/** The index in HOUSES of the building on a square, if there is one. */
export function houseAt(x: number, z: number): number | undefined {
  if (!houses) {
    houses = new Map();
    HOUSES.forEach(([hx, hz, w, d], k) => {
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) houses!.set(at(hx + i, hz + j), k);
    });
  }
  return houses.get(at(x, z));
}
