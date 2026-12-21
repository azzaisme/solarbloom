import { onJetty } from '../core/OldCityLayout';
import { outcrop } from './WeatheredStone';
import { pathCourse } from './IslandPaths';
import { islandTones as tones } from './Palette';
import type { TileData } from '../core/types';
import { islandPatch } from '../core/IslandRelief';
import type { MeshBuilder } from './ChunkRenderer';

// Petals and blades are folded triangles in the existing chunk batch. Keep
// their roots clear of route centres, machines, walls and interaction props.
const flowers: Record<string, string> = {
  saltwind: tones.gold13,
  park: tones.rose4,
  oldMarket: tones.clay41,
  mastRow: tones.gold3,
  cistern: tones.sky6,
  terraces: tones.straw3,
  glasshouse: tones.rose1,
  clockPlaza: tones.honey14,
  spireHeights: tones.clay40,
  observatory: tones.indigo1,
};
export function islandGarden(b: MeshBuilder, t: TileData, y: number, area: string) {
  const { x, z, variant: v } = t;
  if (t.blocked || t.ramp || t.occupantId || t.prop || t.feature === 'water' || !flowers[area]) return;
  if (onJetty(x, z)) return;
  const alive = t.ground === 'restored';
  const lane = islandPatch(x, z)?.lane;
  if (area === 'saltwind' && lane && z >= 16 && z < 45 && (z < 36 || z > 37)) {
    for (let j = 0; j < 5; j++) {
      const plank = alive ? [tones.oak31, tones.oak50, tones.oak28] : [tones.oak22, tones.slate20, tones.oak19];
      b.add('box', tones.cedar12, [x + 0.5, y, z + 0.1 + j * 0.2], [0.99, 0.033, 0.193]);
      pathCourse(b, x, z, j, true, alive, false, plank[(v + j) % 3], [0, 1, 0], (k, s) => [
        x + 0.5 + s * 0.5,
        y + 0.018,
        z + k,
      ]);
    }
    return;
  }
  if (area === 'saltwind' && z >= 36 && z <= 37 && x >= -3 && x <= 9) {
    const along = 36;
    for (let j = 0; j < 5; j++) {
      const u = x + 0.1 + j * 0.2;
      b.add(
        'box',
        alive ? [tones.cedar25, tones.oak44, tones.oak62][(v + j) % 3] : [tones.slate16, tones.oak13][(v + j) % 2],
        [u, y + 0.027, z + 0.5],
        [0.19, 0.065, 0.99],
      );
      for (const end of [0.11, 0.89]) b.add('cylinder', tones.oak4, [u, y + 0.063, z + end], [0.029, 0.014, 0.029]);
    }
    if (x % 2 === 0)
      b.add(
        'cylinder',
        alive ? tones.cedar35 : tones.oak5,
        [x + 0.13, y + 0.15, z + (z === along ? 0.08 : 0.92)],
        [0.14, 0.4, 0.14],
      );
    return;
  }
  if (lane || t.feature === 'paving' || t.feature === 'road' || v % 4 !== 0) return;
  const cx = x + 0.23 + (v % 19) * 0.028,
    cz = z + 0.24 + (v % 13) * 0.039;
  const alpine = area === 'observatory';
  const cultivated = area === 'terraces' || area === 'oldMarket' || area === 'glasshouse';
  if (!alive) {
    if (area === 'saltwind') {
      // Sea oats root directly in sand. Only a few beach clumps shelter pebbles.
      const phase = x * 19 + z * 7 + v;
      if (Math.cos(phase) > 0.28) {
        outcrop(b, cx + Math.sin(phase) * 0.1, y - 0.012, cz, 0.083, 0.056, 0.062, phase, true);
        outcrop(b, cx - 0.06, y - 0.01, cz + 0.06, 0.046, 0.037, 0.032, phase + 1, true);
      }
    } else if (cultivated) {
      for (let i = -1; i <= 1; i++) outcrop(b, x + 0.5, y, z + 0.5 + i * 0.17, 0.4, 0.055, 0.097, v + i, true, 'soil');
    } else if (area === 'clockPlaza' || area === 'spireHeights' || area === 'mastRow') {
      b.add('box', tones.sand27, [x + 0.17, y + 0.018, z + 0.5], [0.05, 0.018, 0.69]);
      b.add('box', tones.cedar18, [cx, y + 0.05, cz], [0.24, 0.11, 0.13]);
    } else outcrop(b, cx, y, cz, 0.16, 0.1, 0.11, v, true);
  }
  const dune = area === 'saltwind' && !alive;
  const phase = x * 2.73 + z * 1.56 + v;
  const height = dune ? 0.26 + 0.09 * Math.cos(phase) : alpine ? 0.17 : area === 'saltwind' || area === 'mastRow' ? 0.42 : 0.29;
  for (let j = 0; j < (alive ? 14 : dune ? 9 : 6); j++) {
    const a = 2.4 * j + phase,
      dx = Math.cos(a),
      dz = Math.sin(a),
      r = 0.1 + (j % 4) * 0.038;
    const h = height * (0.5 + (j % 5) * 0.13);
    const u = cx + 0.05 * dx,
      w = cz + 0.05 * dz;
    const leaf = alive ? [tones.leaf15, tones.moss27, tones.leaf13, tones.moss22][j % 4] : tones.sand12;
    // A folded blade bends away from its root, with a raised midrib.
    const width = alive ? 0.043 : dune ? 0.013 : 0.021;
    const base: Point = [u, y - 0.014, w],
      tip: Point = [u + r * dx, y + h * 0.73, w + r * dz];
    const rib: Point = [u + 0.45 * r * dx, y + h * 0.78, w + 0.45 * r * dz];
    if (dune) {
      // The stiff stalks lean inland. A few keep their pale seed heads.
      tip[0] += 0.067;
      rib[0] += 0.029;
      tip[1] += 0.05 * Math.cos(j + phase);
      if (j % 4 === 0) {
        const mid: Point = [tip[0] + 0.01, tip[1] + 0.028, tip[2]];
        const end: Point = [mid[0] + 0.013, mid[1] + 0.034, mid[2]];
        for (const sign of [-1, 1])
          blade(b, tones.sand36, tip, [mid[0] + sign * 0.012, mid[1], mid[2] + 0.007], end);
      }
    }
    for (const side of [-1, 1]) {
      const flank: Point = [rib[0] + side * dz * width, rib[1] - 0.032, rib[2] - side * dx * width];
      const tint = side < 0 ? leaf : alive ? tones.leaf9 : tones.oak52;
      blade(b, tint, base, flank, rib);
      blade(b, tint, rib, flank, tip);
    }
  }
  if (!alive) return;
  for (let j = 0; j < 3; j++) {
    const angle = j * 2.4 + v;
    const u = cx + 0.125 * Math.cos(angle),
      w = cz + 0.125 * Math.sin(angle);
    const h = y + height * (0.84 + j * 0.14);
    b.add('cylinder', tones.leaf4, [u, (h + y) / 2, w], [0.013, h - y, 0.013]);
    const center: Point = [u, h, w];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + angle;
      const petal = (offset: number, r: number, lift: number): Point => [
        u + r * Math.cos(a + offset),
        h + lift - r * 0.45 * Math.sin(a + offset),
        w + r * Math.sin(a + offset),
      ];
      const left = petal(-0.46, 0.069, 0.011),
        right = petal(0.46, 0.069, 0.011),
        tip = petal(0, 0.106, 0.022);
      blade(b, flowers[area], center, left, right);
      blade(b, flowers[area], left, tip, right);
    }
    b.add('sphere', tones.gold2, [u, h + 0.014, w], [0.047, 0.034, 0.047]);
  }
}

type Point = [number, number, number];
function blade(b: MeshBuilder, tint: string, a: Point, c: Point, d: Point) {
  const x = c[0] - a[0],
    y = c[1] - a[1],
    z = c[2] - a[2],
    u = d[0] - a[0],
    v = d[1] - a[1],
    w = d[2] - a[2];
  const nx = y * w - z * v,
    ny = z * u - x * w,
    nz = x * v - y * u;
  const scale = (ny < 0 ? -1 : 1) / Math.hypot(nx, ny, nz);
  b.tri(tint, a, c, d, [nx * scale, ny * scale, nz * scale]);
  b.tri(tint, a, c, d, [-nx * scale, -ny * scale, -nz * scale]);
}
