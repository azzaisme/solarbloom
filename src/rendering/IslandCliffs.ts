import { islandTones as tones } from './Palette';
import { tileRandom } from '../core/Hash';
import { OLD_CITY } from '../data/oldcity';

type V = [number, number, number];
interface StoneMesh {
  tri(color: string, a: V, b: V, c: V, n: V): void;
  add(type: 'box', color: string, p: V, s: V): void;
}
export interface CliffEdge {
  x: number;
  z: number;
  dx: number;
  dz: number;
  top: number;
  bottom: number;
  restored: boolean;
  masonry: boolean;
  far: boolean;
  // A free end folds back into the tile. Interior samples agree even when
  // the adjoining tile is emitted later by a different chunk.
  joins: [boolean, boolean];
}

function face(b: StoneMesh, col: string, a: V, c: V, d: V, out: V) {
  const x = c[0] - a[0],
    y = c[1] - a[1],
    z = c[2] - a[2];
  const u = d[0] - a[0],
    v = d[1] - a[1],
    w = d[2] - a[2];
  const nx = y * w - z * v,
    ny = z * u - x * w,
    nz = x * v - y * u;
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-8) return;
  const scale = (nx * out[0] + ny * out[1] + nz * out[2] < 0 ? -1 : 1) / length;
  b.tri(col, a, c, d, [nx * scale, ny * scale, nz * scale]);
}
const mix = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const stone = [tones.clay25, tones.cedar29, tones.cedar46, tones.oak48, tones.oak60, tones.oak71];
const shale = [tones.slate6, tones.slate13, tones.slate19, tones.slate21, tones.oak55, tones.honey29];
const leaves = [tones.fern2, tones.leaf7, tones.moss7, tones.moss17, tones.moss29];
const blooms = [tones.honey37, tones.clay39, tones.gold4, tones.rose2, tones.orchid2];

// Depth below the lip, projection, rock tone. The two narrow shelves
// between harder beds are also the actual rooting surfaces.
const profile = [
  [0, 0, 4],
  [0.06, 0.085, 3],
  [0.26, 0.106, 1],
  [0.32, 0.053, 0],
  [0.35, 0.197, 4],
  [0.43, 0.19, 2],
  [0.62, 0.103, 1],
  [0.67, 0.055, 0],
  [0.71, 0.15, 4],
  [0.94, 0.13, 2],
  [1, 0, 1],
];
const rise = OLD_CITY.levelHeight;
const columns = 3;

export function cliffPoint(e: CliffEdge, column: number, layer: number, row: number): V {
  const { x, z, dx, dz, top } = e;
  const ax = Math.abs(dz),
    az = Math.abs(dx);
  const u = x + (dx > 0 ? 1 : 0),
    v = z + (dz > 0 ? 1 : 0);
  const rand = (salt: number) => tileRandom(82, layer, u * columns + ax * column, v * columns + az * column, salt);
  const end = column === 0 || column === columns;
  const fold = end && !e.joins[column === 0 ? 0 : 1];
  const [depth, reach] = profile[row];
  const shift = depth === 0 || depth === 1 ? 0 : (rand(3) - 0.5) * 0.64 + (rand(9) - 0.5) * 0.18 * depth;
  const along = (column + (end ? 0 : shift)) / columns;
  const warp = (rand(5) - 0.5) * 0.25 * Math.sin(Math.PI * depth);
  const out = fold ? 0 : reach * (0.69 + 0.46 * rand(1));
  return [u + ax * along + dx * out, top - (layer + depth + warp) * rise, v + az * along + dz * out];
}

export function garden(
  b: StoneMesh,
  e: Pick<CliffEdge, 'x' | 'z' | 'bottom' | 'dx' | 'dz' | 'far'>,
  root: V,
  seed: number,
) {
  const { dx, dz } = e;
  const rand = (i: number) => tileRandom(157, seed, e.x, e.z, i);
  const at = (u: number, y: number, out: number): V => [
    root[0] + dz * u + dx * out,
    root[1] + y,
    root[2] - dx * u + dz * out,
  ];
  const normal: V = [dx, 0.65, dz];
  // Folded, pointed leaves. The underside stays visible looking uphill.
  function leaf(a: V, tip: V, width: number, col: string) {
    const m = mix(a, tip, 0.46);
    const left: V = [m[0] - dz * width, m[1] + 0.018, m[2] + dx * width];
    const right: V = [m[0] + dz * width, m[1] + 0.018, m[2] - dx * width];
    if (e.far) {
      face(b, col, a, left, tip, normal);
      face(b, col, a, tip, right, normal);
      return;
    }
    const rib: V = [m[0] + dx * 0.023, m[1] + 0.032, m[2] + dz * 0.023];
    for (const [p, q] of [
      [a, left],
      [left, tip],
      [tip, right],
      [right, a],
    ]) {
      face(b, col, p, q, rib, normal);
      face(b, leaves[0], p, q, rib, [-dx, -0.65, -dz]);
    }
  }
  for (let i = 0; i < 8; i++) {
    const t = (i / 7) * 2 - 1;
    leaf(
      root,
      at(
        t * (0.14 + 0.14 * rand(i)),
        0.04 + 0.24 * (1 - Math.abs(t)) * (0.4 + rand(i + 8)),
        0.035 + rand(i + 16) * 0.1,
      ),
      0.03 + 0.025 * rand(i + 24),
      leaves[1 + Math.floor(rand(i + 32) * 4)],
    );
  }
  if (rand(41) < 0.6) {
    const count = Math.min(3 + Math.floor(rand(42) * 14), Math.floor((root[1] - e.bottom - 0.38) / 0.068));
    let stem = root;
    for (let i = 0; i < count; i++) {
      const a = Math.sin(i * 0.87) * 0.046;
      const tip = at(a, -0.068 * (i + 1), 0.055);
      leaf(stem, tip, 0.018, leaves[0]);
      leaf(stem, at(a + (i % 2 ? 1 : -1) * (0.11 - 0.004 * i), -0.068 * i - 0.115, 0.09), 0.046, leaves[1 + (i % 3)]);
      stem = tip;
    }
  }
  if (rand(44) < 0.68) {
    const col = blooms[Math.floor(rand(45) * blooms.length)];
    for (let j = 0; j < 3; j++) {
      const u = (j - 1) * 0.112,
        h = 0.12 + rand(47 + j) * 0.12;
      const mid = at(u, h, 0.095);
      leaf(root, mid, 0.009, leaves[1]);
      for (let k = 0; k < 5; k++) {
        const p = k * Math.PI * 0.4;
        const pt = (a: number, r: number, d: number) => at(u + Math.cos(a) * r, h + Math.sin(a) * r, 0.095 + d);
        face(b, col, mid, pt(p - 0.55, 0.057, 0.014), pt(p + 0.55, 0.057, 0.014), normal);
      }
      face(
        b,
        tones.honey13,
        at(u - 0.02, h - 0.012, 0.109),
        at(u + 0.02, h - 0.012, 0.109),
        at(u, h + 0.023, 0.109),
        normal,
      );
    }
  }
}

export function islandCliff(b: StoneMesh, e: CliffEdge) {
  const { x, z, dx, dz, top, bottom, masonry, restored } = e;
  const rand = (salt: number) => tileRandom(66, dx + 2 * dz, x, z, salt);
  const out: V = [dx, 0, dz];
  const box = (a: number, y: number, r: number, w: number, h: number, d: number, col: string) => {
    b.add(
      'box',
      col,
      [x + 0.5 + dx * (0.5 + r) + Math.abs(dz) * a, y, z + 0.5 + dz * (0.5 + r) + Math.abs(dx) * a],
      [dx ? d : w, h, dz ? d : w],
    );
  };
  const height = top - bottom;
  if (masonry) {
    box(0, top - height / 2, -0.012, 1, height, 0.08, tones.clay12);
    for (let i = 0; i < Math.ceil((height - 0.1) / 0.28); i++) {
      const split = i % 2 ? 0.66 : 0.34;
      for (const [a, c] of [
        [0, split],
        [split, 1],
      ]) {
        const col = shale[2 + Math.floor(rand(10 + i * 2 + (a ? 1 : 0)) * 3)];
        box((a + c - 1) / 2, top - 0.225 - i * 0.28, 0.043, c - a - 0.012, 0.265, 0.065 + rand(140 + i) * 0.023, col);
      }
    }
    box(0, top - 0.046, 0.016, 0.995, 0.105, 0.21, restored ? tones.honey32 : tones.oak66);
    box(0, top - 0.13, 0.088, 1, 0.036, 0.034, restored ? tones.honey4 : tones.cedar13);
    for (const side of [-1, 1]) {
      if (e.joins[side === -1 ? 0 : 1]) continue;
      box(0.403 * side, top - height / 2, 0.06, 0.17, height - 0.04, 0.119, restored ? tones.sand34 : tones.oak51);
      box(0.403 * side, top - 0.22, 0.123, 0.104, 0.132, 0.023, restored ? tones.sand7 : tones.clay19);
      box(0.403 * side, top - 0.22, 0.14, 0.046, 0.064, 0.022, restored ? tones.gold9 : tones.sand18);
    }
    if (restored && rand(40) < 0.7) garden(b, e, [x + 0.5 + dx * 0.587, top + 0.0065, z + 0.5 + dz * 0.587], 43);
    return;
  }
  // Keep the top exactly flush. The last bed continues below the foot
  // even when the lower tile is an inclined ramp or a sunken shoreline.
  // Stretch one formation across the whole drop. Adjacent faces with
  // different toes fold back at the seam (see ChunkRenderer.terrace).

  const depth = Math.max(1, Math.round(height / rise)) * rise;
  {
    const strips = profile.map((_, row) =>
      Array.from({ length: columns + 1 }, (_, c) => {
        const [u, y, v] = cliffPoint(e, c, 0, row);
        return [u, top - ((top - y) * depth) / rise, v] as V;
      }),
    );
    strips.push(strips.at(-1)!.map(([u, , v]): V => [u, bottom, v]));
    for (let i = 0; i < strips.length - 1; i++) {
      for (let j = 0; j < columns; j++) {
        const a = strips[i][j],
          c = strips[i][j + 1],
          d = strips[i + 1][j + 1],
          f = strips[i + 1][j];
        const tint = Math.floor(rand(11 * i + j) * 2);
        const moss = restored && (i === 3 || i === 7) && rand(201 + i + j) > 0.31;
        const rock = rand(313 + (i < 4 ? 0 : i < 8 ? 1 : 2)) > 0.57 ? stone : shale;
        const color = moss ? leaves[tint + 2] : rock[profile[i][2] + tint];
        face(b, color, a, c, d, out);
        face(b, color, a, d, f, out);
      }
    }
    if (restored || rand(72) < 0.2) {
      const shelf = strips[rand(73) < 0.75 ? 4 : 8];
      const root = mix(shelf[1], shelf[2], 0.15 + 0.7 * rand(74));
      if (restored) {
        garden(b, e, root, dx + dz * 5);
        if (rand(99) < 0.55) {
          const lip = strips[1];
          garden(b, e, mix(lip[1], lip[2], rand(100)), 55);
        }
      } else
        for (let i = 0; i < 5; i++) {
          const side = (i - 2) * 0.05;
          face(
            b,
            tones.sand13,
            root,
            [root[0] + dz * 0.022, root[1], root[2] - dx * 0.022],
            [root[0] + side * dz + 0.025 * dx, root[1] + 0.07 + 0.11 * rand(i), root[2] - side * dx + 0.025 * dz],
            out,
          );
        }
    }
    if (restored) {
      // The same coordinates on adjacent tiles give the moss one unbroken
      // fringe. Curl the bottom back into the cliff to hide the open edge.
      const mat = strips[0].map(([u, y, v], i) => {
        const lip = strips[1][i];
        const t = 0.48 + 0.28 * Math.sin(4 * u + 3 * v) + 0.18 * Math.sin(7 * v - 9 * u);
        const toe = mix(lip, strips[2][i], t);
        const offset = (p: V, d: number, h: number): V => [p[0] + dx * d, p[1] + h, p[2] + dz * d];
        return [
          offset([u, y, v], -0.12, 0.003),
          offset([u, y, v], 0.03, 0.038),
          offset(lip, 0.064, 0.03),
          offset(toe, 0.037, 0),
          offset(toe, -0.05, -0.025),
        ];
      });
      for (let i = 0; i < columns; i++)
        for (let j = 0; j < 4; j++) {
          const normal: V = [dx, j < 2 ? 1 : j === 3 ? -1 : 0, dz];
          const color = leaves[[3, 4, 2, 0][j]];
          const a = mat[i][j],
            c = mat[i + 1][j],
            d = mat[i + 1][j + 1],
            f = mat[i][j + 1];
          face(b, color, a, c, d, normal);
          face(b, color, a, d, f, normal);
        }
    }
  }
}
