import { islandTones as tones } from './Palette';
import type { TileData } from '../core/types';
import type { Sink, GeoSink } from './transitions/TransitionRenderer';
import { flowerGeo, leafyShrubGeo, snagGeo } from './Flora';
import { islandPatch } from '../core/IslandRelief';

// Obstacles cannot be pulsed. Repair the canopy from an adjacent apron on
// the same shelf. A neighbour above a retaining wall belongs to another row.
export function activeApron(t: TileData, get: (x: number, z: number) => TileData | undefined) {
  return [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].some(([dx, dz]) => {
    const n = get(t.x + dx, t.z + dz);
    return n && !n.blocked && !n.ramp && n.level === t.level && n.ground === 'restored';
  });
}

export function tradingBooth(b: Sink, t: TileData, y: number, open: boolean) {
  const x = t.x + 0.5,
    z = t.z + 0.5,
    v = t.variant;
  const oak = open ? tones.clay14 : tones.cedar2,
    trim = open ? tones.sand24 : tones.cedar27;
  const stripe = open ? [tones.coral3, tones.jade1, tones.sand15, tones.sky4][v % 4] : tones.cedar21;
  const back = t.z < 14 ? 1 : -1;
  // Recessed panels with a brass-edged serving counter.
  b.add('box', oak, [x, y + 0.26, z], [0.84, 0.46, 0.57]);
  for (let j = -2; j <= 2; j++) b.add('box', open ? stripe : trim, [x + j * 0.152, y + 0.27, z], [0.144, 0.32, 0.59]);
  b.add('box', trim, [x, y + 0.5, z], [0.96, 0.065, 0.72]);
  for (const side of [-1, 1]) {
    const u = x + side * 0.409;
    b.add('box', oak, [u, y + 0.66, z - back * 0.23], [0.069, 1.31, 0.069]);
    b.add('sphere', trim, [u, y + 1.33, z - back * 0.23], 0.097);
    b.add('box', trim, [u, y + 0.26, z + back * 0.29], [0.051, 0.48, 0.055]);
  }
  b.add('box', oak, [x, y + 1.22, z - back * 0.23], [0.92, 0.075, 0.086]);
  for (let i = -4; i <= 4; i++) {
    const u = x + i * 0.109;
    const cloth = i % 2 ? stripe : open ? tones.honey36 : tones.sand29;
    const torn = !open && (i + v) % 3 === 0;
    const h = y + 1.22 - (open ? 0 : 0.009 * (i + 4));
    b.add('box', cloth, [u, h, z - back * (torn ? 0.19 : 0.03)], [0.11, 0.044, torn ? 0.38 : 0.7]);
    if (torn) continue;
    b.add('box', cloth, [u, h - 0.046, z + back * 0.35], [0.11, 0.106, 0.106]);
    b.add('sphere', cloth, [u, h - 0.092, z + back * 0.35], [0.11, 0.102, 0.1]);
  }
  if (!open) {
    for (let i = -1; i <= 1; i++)
      b.add('box', oak, [x + i * 0.06, y + 0.56 + i * 0.032, z + i * 0.09], [0.63, 0.033, 0.092]);
    return;
  }
  b.add('cylinder', tones.gold8, [x, y + 1.088, z], [0.11, 0.19, 0.11], 0.58);
  b.add('cylinder', trim, [x, y + 0.99, z], [0.132, 0.037, 0.132]);
  for (let j = -1; j <= 1; j++) {
    const u = x + j * 0.29;
    b.add('box', oak, [u, y + 0.567, z], [0.27, 0.076, 0.42]);
    for (let i = 0; i < 6; i++)
      b.add(
        'sphere',
        [tones.coral4, tones.moss15, tones.honey10, tones.orchid1][(v + j + 1) % 4],
        [u + ((i % 2) - 0.5) * 0.114, y + 0.63, z + (Math.floor(i / 2) - 1) * 0.123],
        0.122,
      );
  }
}

// Low terracotta orchard boxes frame the hall and the square. Leave the
// central restoration patch, loading lanes and player structures clear.
/** #1058 review: an orchard box stands on this Old Market tile (walkable, but a box round a tree: no place to stand). */
export function orchardBox(t: TileData): boolean {
  const { x, z } = t;
  if (t.blocked || t.occupantId || t.ramp || t.laid || t.prop || t.feature !== 'paving' || islandPatch(x, z)?.lane) return false;
  return ((x === 27 || x === 34) && z >= 14 && z <= 17) || ((z === 22 || z === 13) && x >= 26 && x <= 35 && x !== 30 && x !== 31);
}

export function orchard(b: Sink, fb: GeoSink, t: TileData, y: number) {
  const { x, z, variant: v } = t;
  if (!orchardBox(t)) return;
  const u = x + 0.5,
    w = z + 0.5,
    alive = t.ground === 'restored';
  b.add('cylinder', alive ? tones.clay34 : tones.clay21, [u, y + 0.106, w], [0.55, 0.21, 0.55]);
  b.add('cylinder', alive ? tones.cedar56 : tones.cedar33, [u, y + 0.2, w], [0.61, 0.065, 0.61]);
  b.add('cylinder', tones.clay1, [u, y + 0.237, w], [0.54, 0.022, 0.54]);
  if (!alive) fb.add(snagGeo(v), u, y + 0.24, w, v, 0.59);
  else {
    fb.add(leafyShrubGeo(v, 1, true), u, y + 0.23, w, v, 1.25 + 0.18 * Math.sin(v));
    for (const s of [-1, 1]) {
      fb.add(leafyShrubGeo(v + s + 2, 0, false), u + s * 0.16, y + 0.22, w + s * 0.08, v + s, 0.73);
    }
    for (let j = 0; j < 3; j++)
      fb.add(
        flowerGeo(j ? 'daisy' : 'lavender', v, true, v, 1),
        u + 0.16 * Math.cos(j * 2.1),
        y + 0.24,
        w + 0.16 * Math.sin(j * 2.1),
        j,
        1.26,
      );
  }
}
