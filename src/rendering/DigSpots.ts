import type { DigKind } from '../data/salvage';
import { PALETTE } from './Palette';
import type { Sink } from './transitions/TransitionRenderer';

/** A stable 0–1 hash of a cell and a salt (the same spot always looks the same). */
function h(x: number, z: number, salt: number): number {
  let n = (x * 374761393 + z * 668265263 + salt * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const STONES = [PALETTE.stone.grey, PALETTE.stone.dark, PALETTE.stone.shadow, PALETTE.stone.mid, PALETTE.stone.dark];
const EARTH = '#8a6a4c';
const EARTH_DARK = '#6e533b';
const SAND = '#e3cf9a';
const SAND_DARK = '#cdb57e';
const HANDLE = '#8a6440';
const BLADE = '#9aa4ad';

/**
 * #925: a dig spot for Stone or Sand, drawn on its tile. Unlike a salvage pile it never goes away: the part you dig
 * (the loose heap) shrinks as it is dug and grows back as it fills, while what it comes from (a quarry face, a
 * spoil mound's base, the slabs) stays, so the spot still reads as a place to dig when it is dug out.
 * `k` is how full it is, 0 to 1. (x, y, z) is the tile's centre on its ground.
 */
export function drawDigSpot(b: Sink, kind: DigKind, tx: number, tz: number, x: number, y: number, z: number, k: number) {
  const heap = 0.25 + 0.75 * k;
  const loose = (n: number, r: number, size: number, salt: number, tones = STONES) => {
    const count = Math.max(1, Math.round(n * k));
    for (let i = 0; i < count; i++) {
      const a = h(tx, tz, salt + i) * Math.PI * 2;
      const d = r * Math.sqrt(h(tx, tz, salt + 40 + i));
      const s = size * (0.6 + 0.6 * h(tx, tz, salt + 80 + i));
      const tone = tones[Math.floor(h(tx, tz, salt + 120 + i) * tones.length)];
      // stones sit on the heap's slope: higher toward the middle while the heap is full
      const lift = Math.max(0, 1 - d / Math.max(r, 0.01)) * 0.25 * k;
      b.add(i % 3 ? 'sphere' : 'box', tone, [x + Math.cos(a) * d, y + s * 0.4 + lift, z + Math.sin(a) * d], [s * 1.2, s * 0.8, s]);
    }
  };
  switch (kind) {
    case 'rubble': {
      // fallen stonework: the stub of a broken column and two big blocks stay; the heap of broken stone on them is
      // what is dug
      b.add('cylinder', PALETTE.stone.warm, [x - 0.3, y + 0.2, z - 0.28], [0.3, 0.4, 0.3]);
      b.add('cylinder', PALETTE.stone.light, [x - 0.3, y + 0.42, z - 0.28], [0.34, 0.05, 0.34]);
      b.add('box', PALETTE.stone.mid, [x + 0.34, y + 0.11, z - 0.3], [0.34, 0.22, 0.26]);
      b.add('box', PALETTE.stone.warm, [x - 0.34, y + 0.09, z + 0.32], [0.28, 0.18, 0.32]);
      // a pile of broken blocks in layers: the top layers go first as it is dug
      const layers: [number, number, number][] = [[8, 0.36, 0], [5, 0.22, 0.15], [3, 0.1, 0.29], [1, 0, 0.42]];
      const total = layers.reduce((a, l) => a + l[0], 0);
      let left = Math.round(total * k);
      layers.forEach(([n, r, ly], li) => {
        for (let i = 0; i < n && left > 0; i++, left--) {
          const a = (i / n) * Math.PI * 2 + h(tx, tz, 300 + li * 10 + i) * 0.8;
          const s = 0.17 + 0.12 * h(tx, tz, 340 + li * 10 + i);
          const tone = [PALETTE.stone.mid, PALETTE.stone.grey, PALETTE.stone.warm, PALETTE.stone.dark][(i + li) % 4];
          b.add('box', tone, [x + 0.05 + Math.cos(a) * r, y + ly + s * 0.35, z + 0.05 + Math.sin(a) * r], [s * 1.3, s * 0.7, s]);
        }
      });
      // grit round its foot
      b.add('sphere', PALETTE.stone.pebble, [x + 0.05, y + 0.01, z + 0.05], [1.0, 0.03, 0.9]);
      break;
    }
    case 'quarry': {
      // an old cut rock face, stepped where blocks were taken out, with the loose stone at its foot
      // uneven columns of rock at the back, lighter where blocks were cut out in steps toward the front
      const back = z - 0.3;
      const cols = [PALETTE.stone.mid, PALETTE.stone.warm, PALETTE.stone.sand, PALETTE.stone.mid, PALETTE.stone.warm];
      for (let i = 0; i < 5; i++) {
        const ht = 0.8 + 0.5 * h(tx, tz, 200 + i);
        b.add('box', cols[i], [x - 0.4 + i * 0.2, y + ht / 2, back - 0.08 + (h(tx, tz, 210 + i) - 0.5) * 0.06], [0.21, ht, 0.34]);
        b.add('box', PALETTE.stone.shadow, [x - 0.4 + i * 0.2, y + ht * 0.62, back + 0.095], [0.16, 0.025, 0.01]);
      }
      // the cut steps: fresh pale stone
      b.add('box', PALETTE.stone.light, [x - 0.2, y + 0.24, back + 0.2], [0.56, 0.48, 0.22]);
      b.add('box', PALETTE.stone.cream, [x + 0.26, y + 0.12, back + 0.22], [0.42, 0.24, 0.26]);
      // a pick leaning on the face
      b.add('cylinder', HANDLE, [x + 0.36, y + 0.32, back + 0.18], [0.035, 0.64, 0.035]);
      b.add('box', BLADE, [x + 0.36, y + 0.64, back + 0.18], [0.32, 0.05, 0.05]);
      loose(8, 0.3, 0.17, 23, [PALETTE.stone.light, PALETTE.stone.mid, PALETTE.stone.warm, PALETTE.stone.grey]);
      break;
    }
    case 'paving': {
      // lifted slabs: a stack leaning on what is left of the old paving, and broken pieces round it
      b.add('box', PALETTE.paving.swept, [x, y + 0.015, z], [0.95, 0.03, 0.95]);
      b.add('box', PALETTE.paving.crack, [x + 0.1, y + 0.032, z], [0.03, 0.006, 0.9]);
      b.add('box', PALETTE.paving.crack, [x, y + 0.032, z - 0.15], [0.9, 0.006, 0.03]);
      const SLABS = [PALETTE.stone.light, PALETTE.stone.warm, PALETTE.stone.cream, PALETTE.stone.sand];
      const slabs = Math.max(1, Math.round(7 * k));
      for (let i = 0; i < slabs; i++) {
        const ox = (h(tx, tz, 31 + i) - 0.5) * 0.12;
        const oz = (h(tx, tz, 51 + i) - 0.5) * 0.12;
        b.add('box', SLABS[i % SLABS.length], [x - 0.1 + ox, y + 0.07 + i * 0.085, z + 0.08 + oz], [0.62, 0.08, 0.52]);
        b.add('box', PALETTE.paving.grout, [x - 0.1 + ox, y + 0.07 + i * 0.085 - 0.042, z + 0.08 + oz], [0.6, 0.006, 0.5]);
      }
      // a slab stood on its end against the stack, and one cracked in two on the ground
      b.add('box', PALETTE.stone.warm, [x + 0.3, y + 0.27, z - 0.25], [0.08, 0.54, 0.46]);
      b.add('box', PALETTE.stone.light, [x + 0.28, y + 0.03, z + 0.32], [0.26, 0.05, 0.3]);
      b.add('box', PALETTE.stone.cream, [x + 0.05, y + 0.03, z + 0.36], [0.2, 0.05, 0.26]);
      loose(5, 0.4, 0.12, 71, SLABS);
      break;
    }
    case 'spoil': {
      // a heap of dug earth and stones, with a spade left in it
      b.add('sphere', EARTH_DARK, [x, y + 0.03, z], [1.0, 0.12, 0.95]);
      b.add('sphere', EARTH, [x, y + 0.12 * heap, z], [0.86 * heap + 0.1, 0.5 * heap, 0.8 * heap + 0.1]);
      loose(8, 0.3, 0.14, 91);
      spade(b, x + 0.22, y + 0.2 * heap, z - 0.12);
      break;
    }
    case 'shore': {
      // soft sand heaped up where the tide leaves it, a spade in it; dug out it is a shallow scoop
      b.add('sphere', SAND_DARK, [x, y + 0.01, z], [1.0, 0.04, 0.9]);
      b.add('sphere', SAND, [x, y + 0.08 * heap, z], [0.9 * heap + 0.1, 0.36 * heap, 0.82 * heap + 0.1]);
      for (let i = 0; i < 3; i++) b.add('sphere', '#efe2b8', [x + (h(tx, tz, 101 + i) - 0.5) * 0.6, y + 0.02, z + (h(tx, tz, 111 + i) - 0.5) * 0.6], [0.06, 0.03, 0.05]);
      spade(b, x - 0.2, y + 0.15 * heap, z + 0.1);
      break;
    }
  }
}

/** A small spade standing upright in the heap. */
function spade(b: Sink, x: number, y: number, z: number) {
  b.add('box', BLADE, [x, y + 0.06, z], [0.14, 0.16, 0.025]);
  b.add('cylinder', HANDLE, [x, y + 0.3, z], [0.035, 0.36, 0.035]);
  b.add('box', HANDLE, [x, y + 0.5, z], [0.12, 0.03, 0.03]);
}
