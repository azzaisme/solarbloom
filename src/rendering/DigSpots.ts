import type { DigKind } from '../data/salvage';
import { PALETTE } from './Palette';
import type { Sink } from './transitions/TransitionRenderer';

/** A stable 0–1 hash of a cell and a salt (the same spot always looks the same). */
function h(x: number, z: number, salt: number): number {
  let n = (x * 374761393 + z * 668265263 + salt * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const STONES = [PALETTE.stone.mid, PALETTE.stone.grey, PALETTE.stone.sand, PALETTE.stone.dark, PALETTE.stone.pebble];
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
      b.add(i % 3 ? 'sphere' : 'box', tone, [x + Math.cos(a) * d, y + s * 0.4, z + Math.sin(a) * d], [s * 1.2, s * 0.8, s]);
    }
  };
  switch (kind) {
    case 'rubble': {
      // fallen stonework: a low heap of broken blocks and a couple of big pieces lying apart
      b.add('sphere', PALETTE.stone.grey, [x, y + 0.05, z], [0.9 * heap, 0.22 * heap, 0.8 * heap]);
      loose(9, 0.32, 0.2, 11);
      b.add('box', PALETTE.stone.warm, [x + 0.34, y + 0.09, z - 0.3], [0.32, 0.18, 0.22]);
      b.add('box', PALETTE.stone.mid, [x - 0.36, y + 0.07, z + 0.3], [0.24, 0.14, 0.3]);
      break;
    }
    case 'quarry': {
      // an old cut rock face, stepped where blocks were taken out, with the loose stone at its foot
      const back = z - 0.28;
      b.add('box', PALETTE.stone.dark, [x, y + 0.6, back - 0.12], [1.0, 1.2, 0.36]);
      b.add('box', PALETTE.stone.grey, [x - 0.24, y + 0.38, back + 0.12], [0.52, 0.76, 0.24]);
      b.add('box', PALETTE.stone.mid, [x + 0.28, y + 0.22, back + 0.14], [0.44, 0.44, 0.24]);
      b.add('box', PALETTE.stone.shadow, [x + 0.05, y + 1.0, back + 0.06], [0.7, 0.04, 0.02]);
      b.add('box', PALETTE.stone.shadow, [x - 0.2, y + 0.64, back + 0.25], [0.4, 0.03, 0.02]);
      loose(7, 0.28, 0.17, 23);
      break;
    }
    case 'paving': {
      // lifted slabs: a stack leaning on what is left of the old paving, and broken pieces round it
      b.add('box', PALETTE.paving.swept, [x, y + 0.015, z], [0.95, 0.03, 0.95]);
      b.add('box', PALETTE.paving.crack, [x + 0.1, y + 0.032, z], [0.03, 0.006, 0.9]);
      b.add('box', PALETTE.paving.crack, [x, y + 0.032, z - 0.15], [0.9, 0.006, 0.03]);
      const slabs = Math.max(1, Math.round(5 * k));
      for (let i = 0; i < slabs; i++) {
        const tone = PALETTE.paving.slabs[i % PALETTE.paving.slabs.length];
        const ox = (h(tx, tz, 31 + i) - 0.5) * 0.12;
        const oz = (h(tx, tz, 51 + i) - 0.5) * 0.12;
        b.add('box', tone, [x - 0.12 + ox, y + 0.06 + i * 0.075, z + 0.08 + oz], [0.52, 0.07, 0.44]);
      }
      loose(5, 0.36, 0.12, 71, PALETTE.paving.slabs);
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
