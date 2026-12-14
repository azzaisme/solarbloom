import type { MeshBuilder } from './ChunkRenderer';
import type { TileData } from '../core/types';
import { skerry, underArch } from '../core/IslandShore';

export function shoreRock(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const { x, z, variant } = t;
  const shade = ['#75665e', '#96806c', '#b49778', '#c8ad88'];
  if (skerry(x, z)) {
    const high = skerry(x + 1, z) && skerry(x - 1, z) && skerry(x, z + 1) && skerry(x, z - 1);
    const d = (high ? 1.25 : 0.32) + 0.05 * (variant % 6);
    b.add('sphere', shade[variant % 3], [x + 0.5, h + 0.12, z + 0.5], [1.38, d, 1.32]);
    if (!far) b.add('sphere', shade[3], [x + 0.71, h + d * 0.42, z + 0.42], [0.68, d * 0.31, 0.83]);
  }
  if (!underArch(x, z) || x !== 4 || z !== 39) return;
  const rings = sections.map(([ox, oy, ix, iy, cz, d], i) =>
    profile.map(([f, l]) => {
      const r = 0.04 * Math.sin(i * 2.7 + f * 7 + l);
      return [ox + (ix - ox) * f + r, h + oy + (iy - oy) * f + r * 0.7, cz + d * l + r] as Point;
    }),
  );
  // Sweep a single chamfered section around the opening. The longer
  // western shoulder meets a narrower, more deeply undercut eastern foot.
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < profile.length; j++) {
      const k = (j + 1) % profile.length;
      const a = rings[i - 1][j],
        c = rings[i - 1][k],
        d = rings[i][k],
        e = rings[i][j];
      const col = tones[j];
      facet(b, col, a, c, d);
      facet(b, col, a, d, e);
    }
  if (far) return;
  for (const i of [2, 4, 6, 7, 10, 12, 14]) {
    const [px, py, pz] = rings[i][2];
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4 + i,
        r = 0.09 + 0.13 * Math.sin(j);
      const u = px + 0.1 * Math.cos(a),
        w = pz + 0.1 * Math.sin(a);
      const green = t.ground === 'restored';
      b.tri(
        green ? (j % 2 ? '#89a338' : '#597838') : '#ba8a4c',
        [u - 0.03, py - 0.08, w],
        [u + 0.04, py - 0.08, w],
        [u + r * Math.cos(a), py + 0.08 + 0.13 * Math.abs(r * 5), w + r * Math.sin(a)],
        [0, 1, 0.2],
      );
      if (green && j % 4 === 1) b.add('sphere', j % 3 ? '#ffca52' : '#ff947a', [u, py + 0.09, w], 0.082);
    }
  }
}
type Point = [number, number, number];
// Outer silhouette, inner silhouette, centreline and depth along the passage.
const sections = [
  [2.96, -0.21, 4.07, -0.21, 39.5, 1.6],
  [2.89, 0.38, 3.96, 0.29, 39.5, 1.57],
  [2.98, 0.82, 3.87, 0.72, 39.42, 1.44],
  [3.09, 1.57, 3.9, 1.37, 39.35, 1.32],
  [3.05, 2.29, 3.98, 1.86, 39.45, 1.37],
  [3.18, 2.91, 4.14, 2.23, 39.55, 1.43],
  [3.49, 3.54, 4.49, 2.56, 39.6, 1.29],
  [3.87, 3.78, 4.81, 2.7, 39.55, 1.24],
  [4.55, 3.75, 5.07, 2.76, 39.56, 1.19],
  [5.33, 3.54, 5.41, 2.69, 39.56, 1.16],
  [6.13, 3.43, 5.73, 2.46, 39.47, 1.23],
  [6.6, 3.16, 5.94, 2.13, 39.49, 1.26],
  [6.91, 2.42, 6.03, 1.79, 39.55, 1.28],
  [6.79, 1.66, 6.12, 1.38, 39.62, 1.19],
  [6.84, 0.99, 6.07, 0.86, 39.52, 1.31],
  [7.06, 0.36, 5.98, 0.37, 39.54, 1.45],
  [7.12, -0.22, 5.94, -0.22, 39.53, 1.56],
];
const profile = [
  [0, -0.56],
  [-0.025, 0.12],
  [0.03, 0.71],
  [0.21, 0.96],
  [0.64, 1],
  [0.89, 0.87],
  [1, 0.57],
  [1.04, -0.15],
  [0.96, -0.74],
  [0.72, -1],
  [0.27, -0.96],
];
const tones = [
  '#c3926e',
  '#d3a079',
  '#dfb585',
  '#d3a37b',
  '#c59472',
  '#b58464',
  '#a4775c',
  '#ad7c61',
  '#bf8d6a',
  '#d3a67e',
  '#dcb088',
];
function facet(b: MeshBuilder, col: string, a: Point, c: Point, d: Point) {
  const x = c[0] - a[0],
    y = c[1] - a[1],
    z = c[2] - a[2],
    u = d[0] - a[0],
    v = d[1] - a[1],
    w = d[2] - a[2];
  const nx = y * w - z * v,
    ny = z * u - x * w,
    nz = x * v - y * u;
  const len = Math.hypot(nx, ny, nz);
  b.tri(col, a, c, d, [nx / len, ny / len, nz / len]);
}
