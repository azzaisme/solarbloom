import { islandTones as tones } from './Palette';
import type { TileData } from '../core/types';
import { islandPatch } from '../core/IslandRelief';
import type { MeshBuilder } from './ChunkRenderer';
import type { FoliageBuilder } from './Foliage';
import { flowerGeo, grassGeo, leafyShrubGeo, snagGeo, turfGeo } from './Flora';

type Point = [number, number, number];
type Batch = Pick<MeshBuilder, 'add' | 'tri'>;

// Half-buried buttresses. Each cross section rolls over a crooked spine,
// tapering into the soil before it reaches the neighbouring tile.
function root(b: Batch, x: number, y: number, z: number, angle: number, size: number, alive: boolean) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const colours = alive ? [tones.oak3, tones.cedar9, tones.sand4, tones.moss3] : [tones.clay5, tones.cedar12, tones.oak32, tones.sand26];
  let previous: Point[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, d = t * size, w = 0.105 * (1 - t) + 0.012;
    const kink = Math.sin(6 * t + angle) * 0.054 * Math.sin(Math.PI * t);
    const h = (0.25 * (1 - t) ** 3 + 0.066 * Math.sin(t * Math.PI)) * size * 2;
    const section: Point[] = [];
    for (let j = 0; j <= 6; j++) {
      const a = j * Math.PI / 6, u = kink + w * Math.cos(a);
      const p: Point = [x + d * dx - u * dz, y - 0.018 + h * Math.sin(a), z + d * dz + u * dx];
      section.push(p);
      if (!i || !j) continue;
      const mid = a - Math.PI / 12;
      const n: Point = [-dz * Math.cos(mid), Math.sin(mid), dx * Math.cos(mid)];
      const colour = colours[j === 3 && i < 4 ? 3 : Math.min(j - 1, 6 - j)];
      b.tri(colour, previous[j - 1], previous[j], p, n);
      b.tri(colour, previous[j - 1], p, section[j - 1], n);
    }
    previous = section;
  }
}

// A winding line of worn sleepers leads off the bridge up to the Elder Tree.
// The two approach stairs stay open on both sides of the junction.
function crossing(b: Batch, x: number, y: number, z: number, alive: boolean, v: number) {
  const wood = alive ? [tones.clay20, tones.cedar26, tones.oak36, tones.cedar22] : [tones.oak16, tones.slate11, tones.oak26, tones.cedar16];
  const side = z === 7 ? -1 : 1;
  const edge = z + 0.5 + side * 0.45;
  for (let i = 0; i < 5; i++) {
    const u = x + 0.1 + i * 0.2;
    b.add('box', wood[(v + i + x * x) % 4], [u, y + 0.025, z + 0.5], [0.192, 0.062, 0.996]);
    b.add('cylinder', tones.oak2, [u, y + 0.058, edge - side * 0.08], [0.032, 0.013, 0.032]);
    b.add('box', wood[(v + i + 1) % 4], [u + 0.038, y + 0.057, z + 0.36 + i * 0.07], [0.008, 0.003, 0.36]);
  }
  if (x === -19 || x === -18) return;
  b.add('box', wood[1], [x + 0.5, y + 0.091, edge], [1, 0.084, 0.09]);
  // Only low foot guards at the rims. No waist-high rail across a walkable edge.
  if (x !== -21 && x !== -17) return;
  const u = x + (x === -21 ? 0.14 : 0.86);
  b.add('cylinder', wood[0], [u, y + 0.22, edge], [0.142, 0.46, 0.142]);
  for (let j = 0; j < 3; j++)
    b.add('cylinder', tones.sand23, [u, y + 0.27 + j * 0.027, edge], [0.16, 0.024, 0.16]);
  // Moss's acorn markers light one bank at a time.
  b.add('sphere', alive ? tones.honey27 : tones.oak14, [u, y + 0.53, edge], [0.16, 0.2, 0.16], alive ? 0.6 : 0);
  b.add('sphere', alive ? tones.leaf2 : tones.oak1, [u, y + 0.603, edge], [0.204, 0.098, 0.204]);
  b.add('cylinder', wood[1], [u, y + 0.66, edge], [0.028, 0.062, 0.028]);
}

export function elderGrove(b: Batch, fb: Pick<FoliageBuilder, 'add'>, t: TileData, y: number, treeScale: number) {
  const { x, z, variant: v } = t;
  if (t.blocked || t.ramp || t.occupantId || t.prop || t.laid || t.feature === 'water') return;
  const cx = x + 0.5, cz = z + 0.5;
  const alive = t.ground === 'restored';
  if (x >= -21 && x <= -17 && (z === 7 || z === 8)) {
    crossing(b, x, y, z, alive, v);
    return;
  }
  if ((x === -19 || x === -18) && (z === 3 || z === 6 || z === 9 || z === 12)) {
    for (let i = 0; i < 5; i++)
      b.add('box', alive ? [tones.cedar23, tones.oak41][i % 2] : [tones.cedar17, tones.slate18][i % 2],
        [cx, y + 0.018, z + i * 0.2 + 0.1], [0.997, 0.052, 0.192]);
    return;
  }
  if (islandPatch(x, z)?.lane || t.feature === 'road') return;
  const bend = -19 + 1.2 * Math.sin(z * 0.76);
  if (!treeScale && z >= -2 && z <= 3 && Math.abs(cx - bend) <= 0.8) {
    for (let j = 0; j < 3; j++) {
      const u = cx + 0.1 * Math.sin(z + j);
      b.add('sphere', alive ? tones.honey5 : tones.slate15, [u, y + 0.008, z + 0.17 + j / 3], [0.68 - j * 0.07, 0.077, 0.32]);
    }
    return;
  }

  const angle = v * 2.4 + x * 0.61 + z * 0.73;
  if (treeScale) {
    if (!alive) fb.add(snagGeo(v), cx, y, cz, angle, Math.min(2.2, treeScale * 1.2));
    for (let i = 0; i < 5; i++) root(b, cx, y, cz, angle + i * 1.257, 0.46 - (i % 3) * 0.038, alive);
  }
  const bank = Math.abs(x + 19) <= 4 && Math.abs(z - 7) <= 5;
  if (!bank && !treeScale && v % 3 !== 0) return;
  const u = cx + 0.24 * Math.cos(angle), w = cz + 0.24 * Math.sin(angle);
  if (v % 3 !== 1) {
    const r = 0.24 + (v % 5) * 0.039;
    b.add('sphere', alive ? tones.slate10 : tones.oak17, [u, y + 0.019, w], [r, r * 0.7, r * 0.83]);
    if (alive) {
      b.add('sphere', tones.leaf14, [u, y + r * 0.24, w], [r * 0.95, r * 0.43, r * 0.75]);
      b.add('sphere', tones.moss23, [u + r * 0.18, y + r * 0.35, w], [r * 0.54, r * 0.25, r * 0.42]);
    }
  }
  if (!alive) {
    if (bank) fb.add(grassGeo(0, v, 1), 2 * cx - u, y, 2 * cz - w, angle, 0.93);
    return;
  }
  fb.add(turfGeo(2, v, 1), cx, y, cz, angle, 1.08);
  fb.add(leafyShrubGeo(v, 1, false), 2 * cx - u, y, 2 * cz - w, angle, bank ? 0.68 : 0.51);
  if (v % 2 === 0 || bank)
    fb.add(flowerGeo(v % 3 ? 'lavender' : 'daisy', v, true, v, 1), cx + cz - w, y, cz + u - cx, angle, 1.15);
}
