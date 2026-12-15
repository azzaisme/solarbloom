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
  const alive = t.ground === 'restored';
  const lane = islandPatch(x, z)?.lane;
  if (area === 'saltwind' && lane && z >= 16 && z < 45 && (z < 36 || z > 37)) {
    for (let j = 0; j < 5; j++) {
      const plank = alive ? [tones.oak31, tones.oak50, tones.oak28] : [tones.oak22, tones.slate20, tones.oak19];
      b.add('box', plank[(v + j) % 3], [x + 0.5, y + 0.005, z + 0.1 + j * 0.2], [0.99, 0.04, 0.193]);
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
  if (lane || t.feature === 'road' || v % 4 !== 0) return;
  const cx = x + 0.23 + (v % 19) * 0.028,
    cz = z + 0.24 + (v % 13) * 0.039;
  const alpine = area === 'observatory';
  const cultivated = area === 'terraces' || area === 'oldMarket' || area === 'glasshouse';
  if (!alive) {
    if (area === 'saltwind') {
      b.add('box', tones.oak24, [cx, y + 0.044, cz], [0.46, 0.083, 0.09]);
      b.add('box', tones.cedar8, [cx + 0.12, y + 0.047, cz - 0.08], [0.06, 0.078, 0.22]);
    } else if (cultivated) {
      for (let i = -1; i <= 1; i++)
        b.add('box', tones.cedar15, [x + 0.5, y + 0.021, z + 0.5 + i * 0.17], [0.79, 0.044, 0.11]);
    } else if (area === 'clockPlaza' || area === 'spireHeights' || area === 'mastRow') {
      b.add('box', tones.sand27, [x + 0.17, y + 0.018, z + 0.5], [0.05, 0.018, 0.69]);
      b.add('box', tones.cedar18, [cx, y + 0.05, cz], [0.24, 0.11, 0.13]);
    } else b.add('sphere', tones.oak33, [cx, y + 0.02, cz], [0.32, 0.16, 0.22]);
  }
  const height = alpine ? 0.17 : area === 'saltwind' || area === 'mastRow' ? 0.42 : 0.29;
  for (let j = 0; j < (alive ? 14 : 6); j++) {
    const a = 2.4 * j + v,
      dx = Math.cos(a),
      dz = Math.sin(a),
      r = 0.1 + (j % 4) * 0.038;
    const h = height * (0.5 + (j % 5) * 0.13);
    const u = cx + 0.05 * dx,
      w = cz + 0.05 * dz;
    const leaf = alive ? [tones.leaf15, tones.moss27, tones.leaf13, tones.moss22][j % 4] : tones.sand12;
    b.tri(
      leaf,
      [u - 0.03 * dz, y, w + 0.03 * dx],
      [u + 0.03 * dz, y, w - 0.03 * dx],
      [u + r * dx, y + h, w + r * dz],
      [0, 1, 0],
    );
  }
  if (!alive) return;
  for (let j = 0; j < 3; j++) {
    const u = cx + 0.1 * Math.cos(j * 2),
      w = cz + 0.1 * Math.sin(j * 2),
      h = y + height + j * 0.035;
    b.add('cylinder', tones.leaf4, [u, (h + y) / 2, w], [0.015, h - y, 0.015]);
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 0.4;
      b.add('sphere', flowers[area], [u + 0.047 * Math.cos(a), h, w + 0.047 * Math.sin(a)], [0.069, 0.039, 0.069]);
    }
    b.add('sphere', tones.gold2, [u, h + 0.015, w], 0.049);
  }
}
