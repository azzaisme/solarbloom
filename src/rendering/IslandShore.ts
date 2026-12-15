import { islandTones as tones } from './Palette';
import { tideShelf } from '../core/OldCityLayout';
import { SOLID_SINK } from '../core/Solids';
import type { MeshBuilder } from './ChunkRenderer';
import type { TileData } from '../core/types';
import { skerry } from '../core/IslandShore';

export function shoreRock(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const { x, z, variant } = t;
  const shade = [tones.slate14, tones.oak34, tones.oak53, tones.sand33];
  if (skerry(x, z)) {
    const high = skerry(x + 1, z) && skerry(x - 1, z) && skerry(x, z + 1) && skerry(x, z - 1);
    const d = (high ? 1.25 : 0.32) + 0.05 * (variant % 6);
    b.add('sphere', shade[variant % 3], [x + 0.5, h + 0.12, z + 0.5], [1.38, d, 1.32]);
    if (!far) b.add('sphere', shade[3], [x + 0.71, h + d * 0.42, z + 0.42], [0.68, d * 0.31, 0.83]);
  }
  if (tideShelf(x, z)) tideGarden(b, t, h, far);
  if (x === 11 && z === 39) grotto(b, h, t.ground === 'restored', far);
  if (z !== 39 || (x !== 4 && x !== 5)) return;
  const side = x === 4 ? -1 : 1;
  const live = t.ground === 'restored';
  // The camera follows the continuous rock surface. A blade, pebble or
  // flower at its foot should never push the camera through the arch.
  const solids = SOLID_SINK.current;
  try {
    SOLID_SINK.current = undefined;
    apron(b, 5 + side * 1.51, h, 39.5, side, live, far);
    shoal(b, 5 + side * 1.51, h, 39.5, side, live, far);
  } finally {
    SOLID_SINK.current = solids;
  }
  if (x === 5) return;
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
      const col = shoreTones[j];
      facet(b, col, a, c, d);
      facet(b, col, a, d, e);
    }
  if (far) return;
  if (live)
    for (const i of [5, 6, 7, 9, 10, 11]) {
      const [u, y, w] = rings[i][3];
      for (let j = 0; j < 3; j++) {
        const n = 4 + Math.round(3 * (1 + Math.sin(i * 7 + j * 4)));
        for (let k = 0; k < n; k++) {
          const a = u + j * 0.088 + 0.045 * Math.sin(k + i);
          const z = w + 0.04 + 0.025 * Math.cos(k);
          const sign = k % 2 ? 1 : -1;
          const top: Point = [a, y - 0.085 * k + 0.12, z],
            tip: Point = [a + sign * 0.1, top[1] - 0.15, z + 0.08];
          for (const back of [-1, 1])
            b.tri(
              k % 3 ? tones.leaf8 : tones.moss16,
              top,
              [a + sign * 0.06 + back * 0.057, top[1] - 0.06, z + 0.07],
              tip,
              [0, 0.4, 0.91],
            );
          if ((k + j * 3 + i) % 6 === 2) {
            for (let l = 0; l < 5; l++) {
              const angle = l * 1.257 + i;
              b.add(
                'sphere',
                i % 2 ? tones.coral8 : tones.gold12,
                [a + 0.04 * Math.cos(angle), top[1] + 0.04 * Math.sin(angle), z + 0.09],
                [0.064, 0.064, 0.033],
              );
            }
            b.add('sphere', tones.honey15, [a, top[1], z + 0.11], 0.041);
          }
        }
      }
    }
  for (const i of [2, 4, 6, 7, 10, 12, 14]) {
    const [px, py, pz] = rings[i][2];
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4 + i,
        r = 0.09 + 0.13 * Math.sin(j);
      const u = px + 0.1 * Math.cos(a),
        w = pz + 0.1 * Math.sin(a);
      const green = t.ground === 'restored';
      b.tri(
        green ? (j % 2 ? tones.moss9 : tones.leaf9) : tones.sand14,
        [u - 0.03, py - 0.08, w],
        [u + 0.04, py - 0.08, w],
        [u + r * Math.cos(a), py + 0.08 + 0.13 * Math.abs(r * 5), w + r * Math.sin(a)],
        [0, 1, 0.2],
      );
      if (green && j % 4 === 1) b.add('sphere', j % 3 ? tones.honey24 : tones.coral9, [u, py + 0.09, w], 0.082);
    }
  }
}
type Point = [number, number, number];
// Outer silhouette, inner silhouette, centreline and depth along the passage.
const sections = [
  [2.52, -0.21, 4.07, -0.21, 39.5, 1.6],
  [2.64, 0.38, 3.96, 0.29, 39.5, 1.57],
  [2.83, 0.82, 3.87, 0.72, 39.42, 1.44],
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
  [7.08, 1.66, 6.12, 1.38, 39.62, 1.19],
  [7.28, 0.99, 6.07, 0.86, 39.52, 1.31],
  [7.46, 0.36, 5.98, 0.37, 39.54, 1.45],
  [7.61, -0.22, 5.94, -0.22, 39.53, 1.56],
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
const shoreTones = [
  tones.cedar53,
  tones.oak67,
  tones.sand36,
  tones.oak68,
  tones.cedar54,
  tones.cedar49,
  tones.cedar43,
  tones.cedar48,
  tones.cedar52,
  tones.oak70,
  tones.oak75,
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
// A sloping tongue of windblown sand runs into the lower rock. Use the
// same irregular outline for the scree, root line and darker contact band.
function apron(b: MeshBuilder, x: number, h: number, z: number, side: number, live: boolean, far: boolean) {
  const point = (i: number, t: number): Point => {
    const a = (i * Math.PI) / 12;
    const nose = Math.cos(a);
    const end = Math.sin(a);
    const r = 0.05 * Math.sin(3 * a + side) + 0.08 * Math.sin(5 * a);
    const width = nose > 0 ? 1.06 : 0.66;
    return [
      x + side * nose * (0.31 + t * (width - 0.31 + r)),
      h + 0.083 + (1 - t) ** 2 * (0.32 + 0.1 * nose + 0.055 * Math.sin(a * 3)) + 0.009 * (1 - t),
      z + end * (1.16 + t * (0.94 + r)),
    ];
  };
  const bands = [0, 0.28, 0.52, 0.81, 1];
  for (let i = 0; i < 24; i++) {
    for (let j = 1; j < bands.length; j++) {
      const a = point(i, bands[j - 1]),
        c = point(i, bands[j]),
        d = point(i + 1, bands[j]),
        e = point(i + 1, bands[j - 1]);
      const col = ['', tones.cedar39, tones.oak52, tones.sand37, tones.honey31][j];
      b.tri(col, a, c, d, [0, 1, 0]);
      b.tri(col, a, d, e, [0, 1, 0]);
    }
    if (far) continue;
    const [u, y, w] = point(i, 0.56 + 0.18 * Math.cos(i * 2));
    if (i % 3 !== 0) {
      const size = 0.085 + 0.08 * (1 + Math.sin(i * 13));
      b.add('sphere', i % 2 ? tones.oak49 : tones.oak73, [u, y + 0.019, w], [size * 1.4, size * 0.76, size]);
      b.add('sphere', tones.sand43, [u + 0.135, y + 0.009, w + 0.068], [size * 0.59, size * 0.39, size * 0.61]);
    }
    if (i % 4 === 1) continue;
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4 + i,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const length = (0.17 + 0.19 * Math.abs(Math.sin(a * 7))) * (live ? 1 : 0.67) * Math.min(1, Math.abs(u - 5) - 0.26);
      const stem: Point = [u + 0.055 * dx, y - 0.025, w + 0.055 * dz];
      const ridge: Point = [u + 0.12 * dx, y + 0.69 * length, w + 0.12 * dz];
      const tip: Point = [u + 0.23 * dx, y + length * (j % 2 ? 1 : 0.74), w + 0.23 * dz];
      for (const sign of [-1, 1]) {
        const edge: Point = [ridge[0] + 0.028 * dz * sign, ridge[1] - 0.026, ridge[2] - 0.028 * dx * sign];
        const tone = live ? (sign > 0 ? tones.moss2 : tones.moss19) : sign > 0 ? tones.sand6 : tones.honey16;
        b.tri(tone, stem, edge, ridge, [dx * 0.55, 0.8, dz * 0.55]);
        b.tri(tone, ridge, edge, tip, [dx * 0.3, 0.94, dz * 0.3]);
      }
      if (live && j % 6 === 0) {
        for (let k = 0; k < 5; k++)
          b.add(
            'sphere',
            i % 2 ? tones.gold15 : tones.coral10,
            [tip[0] + 0.039 * Math.sin(k * 1.257), tip[1], tip[2] + 0.039 * Math.cos(k * 1.257)],
            [0.059, 0.035, 0.059],
          );
        b.add('sphere', tones.honey17, [tip[0], tip[1] + 0.016, tip[2]], 0.045);
      }
    }
  }
}

// Eroded sandstone shelves follow the two feet, with a low, open centre.
// Uneven shoulder and crown rings break the silhouette without horizontal joints.
function shoal(b: MeshBuilder, x: number, h: number, z: number, side: number, live: boolean, far: boolean) {
  const beds =
    side < 0
      ? [
          [-0.34, 1.04, 0.7, 0.94, 0.79],
          [0.04, 1.49, 0.58, 0.53, 0.46],
          [-0.91, 1.33, 0.52, 0.41, 0.31],
          [-0.17, -1.11, 0.63, 0.9, 0.57],
          [0.2, -1.59, 0.38, 0.46, 0.29],
        ]
      : [
          [0.16, 1.15, 0.54, 0.83, 0.58],
          [-0.18, 1.43, 0.45, 0.57, 0.34],
          [0.33, -0.98, 0.66, 0.93, 0.77],
          [-0.12, -1.38, 0.54, 0.58, 0.38],
        ];
  for (const [sx, sz, rx, rz, rise] of beds) {
    const phase = sx * 11 + sz;
    const ring = (i: number, t: number): Point => {
      const a = (i * Math.PI) / 4 + phase;
      const k = (1 - 0.35 * t - 0.38 * t * t) * (1 + 0.14 * Math.sin(3 * a));
      return [
        x + sx + rx * (Math.cos(a) * k - 0.2 * t * side),
        h + 0.025 + rise * t * (1 + 0.13 * Math.sin(a + 0.4)),
        z + sz + rz * (Math.sin(a) * k - 0.29 * t * Math.sign(sz)),
      ];
    };
    const peak: Point = [x + sx - 0.18 * side * rx, h + 0.025 + rise * 1.08, z + sz - 0.28 * rz * Math.sign(sz)];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      for (const [low, high, col] of [
        [0, 0.67, tones.clay36],
        [0.67, 1, tones.oak64],
      ] as const) {
        const a = ring(i, low),
          c = ring(j, low),
          d = ring(j, high),
          e = ring(i, high);
        facet(b, col, a, e, d);
        facet(b, col, a, d, c);
      }
      facet(b, live && i < 3 ? tones.straw1 : tones.oak74, ring(i, 1), peak, ring(j, 1));
    }
  }
  if (far) return;
  for (const end of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const v = i * 2.4 + side + end;
      const distance = 0.35 + i / 42;
      const u = x + side * (0.14 + 0.8 * Math.cos(v) * distance);
      const w = z + end * (1.91 + 0.64 * Math.sin(v) * distance);
      const r = (1.1 - distance) * (0.09 + 0.17 * Math.abs(Math.sin(v * 7)));
      b.add('sphere', i % 3 ? tones.oak42 : tones.sand42, [u, h + 0.091, w], [r * 1.53, r * 0.74, r]);
    }
    for (let i = 0; i < 10; i++) {
      const u = x + side * (0.72 * Math.cos(i * 2.4) + 0.1);
      const w = z + end * (1.62 + 0.41 * Math.sin(i * 2.4));
      const height = (0.37 + 0.38 * Math.abs(Math.sin(i * 8 + end))) * (live ? 1 : 0.67) * Math.min(1, Math.abs(u - 5) - 0.26);
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4 + i;
        const dx = Math.cos(a),
          dz = Math.sin(a),
          length = height * (0.52 + 0.5 * Math.abs(Math.sin(j * 4)));
        const width = live ? 0.073 : 0.026;
        const root: Point = [u, h + 0.075, w];
        const rib: Point = [u + dx * 0.17, h + length * 0.71, w + dz * 0.17];
        const tip: Point = [u + dx * length * 0.69, h + 0.08 + length * (j % 2 ? 1 : 0.52), w + dz * length * 0.69];
        for (const f of [-1, 1]) {
          const edge: Point = [rib[0] + f * width * dz, rib[1] - 0.057, rib[2] - f * width * dx];
          const tone = live ? (f < 0 ? tones.fern3 : tones.moss14) : f < 0 ? tones.oak18 : tones.honey3;
          b.tri(tone, root, rib, edge, [dx * 0.6, 0.8, dz * 0.6]);
          b.tri(tone, edge, rib, tip, [dx * 0.3, 0.95, dz * 0.3]);
        }
      }
      if (live && i % 3 !== 1) {
        const y = h + 0.12 + height * 0.86;
        b.add('cylinder', tones.leaf10, [u, (y + h) / 2, w], [0.023, y - h, 0.023]);
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3;
          b.add(
            'sphere',
            i % 2 ? tones.coral6 : tones.gold11,
            [u + 0.068 * Math.cos(a), y + 0.026 * Math.sin(a), w + 0.06 * Math.sin(a)],
            [0.1, 0.065, 0.1],
          );
        }
        b.add('sphere', tones.honey18, [u, y + 0.035, w], 0.065);
      }
    }
  }
}

// Sweep the entire ridge around a two-cell passage. Both mouths and the
// undercut share vertices so the roof casts one continuous shadow.
function grotto(b: MeshBuilder, h: number, live: boolean, far: boolean) {
  const bands: [number, number, string][] = [
    [0, -1.2, live ? tones.moss11 : tones.sand21], [0, 1.1, live ? tones.moss24 : tones.sand30],
    [.12, 1.38, live ? tones.moss1 : tones.oak43], [.29, 1.43, tones.oak65],
    [.6, 1.38, tones.cedar50], [.75, 1.33, tones.cedar51], [.92, 1.24, tones.clay32],
    [1, .96, tones.coral2], [1, 0, tones.coral1], [1, -.94, tones.clay18],
    [.88, -1.27, tones.clay35], [.43, -1.43, tones.oak57], [.13, -1.35, tones.honey6],
  ];
  let prev: Point[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = Math.PI * i / 48;
    const u = -Math.cos(a), v = Math.sin(a);
    const scallop = .08 * Math.sin(7 * a) + .045 * Math.cos(11 * a);
    const ring = bands.map(([f, depth]): Point => [
      12 + Math.sign(u) * Math.pow(Math.abs(u), .62) * (2.05 - .98 * f + scallop * (1 - f)),
      h - .12 + Math.pow(v, .74) * (4.04 - 1.21 * f + (.52 * u + scallop + .24 * Math.cos(a * 4)) * (1 - f)),
      39.5 + depth + scallop + .05 * Math.cos(4 * f + a),
    ]);
    if (i) for (let j = 0; j < bands.length; j++) {
      const k = (j + 1) % bands.length;
      const tone = bands[j][2];
      facet(b, tone, prev[j], prev[k], ring[k]);
      facet(b, tone, prev[j], ring[k], ring[j]);
    }
    if (live && !far && i > 6 && i < 42 && i % 3 === 0) {
      const [x, y, z] = ring[2];
      for (let j = 0; j < 4 + Math.round(3 * Math.cos(i)); j++) {
        const sign = j % 2 ? 1 : -1;
        const top = y + .08 - j * .09;
        const w = z + .04 + .04 * Math.min(j, 3);
        b.tri(j % 3 ? tones.moss12 : tones.leaf5, [x, top, w], [x + sign * .15, top - .15, w + .05],
          [x - sign * .025, top - .12, w + .06], [0, .4, .92]);
        if (j === 2) b.add('sphere', tones.cedar57, [x, top, w + .05], .085);
      }
    }
    prev = ring;
  }
  for (const side of [-1, 1]) {
    apron(b, 12 + side * 1.56, h, 39.5, side, live, far);
    shoal(b, 12 + side * 1.6, h, 39.5, side, live, far);
  }
}

function tideGarden(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const live = t.ground === 'restored';
  for (const [dx, dz] of [[1,0], [-1,0], [0,1]]) {
    if (tideShelf(t.x + dx, t.z + dz)) continue;
    const x = t.x + .5 + dx * .46, z = t.z + .5 + dz * .46;
    b.add('sphere', tones.cedar31, [x, h + .02, z], [dx ? .46 : 1.13, .29, dz ? .46 : 1.13]);
    if (far) continue;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + t.variant, s = Math.sin(a), c = Math.cos(a);
      const u = x + .28 * s * dz, w = z + .28 * c * dx;
      const tip: Point = [u + .14 * c, h + (live ? .5 : .21) + .12 * s, w + .14 * s];
      const tone = live ? (i % 3 ? tones.leaf16 : tones.straw2) : tones.oak37;
      for (const side of [-1, 1])
        b.tri(tone, [u - .032, h + .12, w], [u + .032, h + .12, w], tip, [0, .6, side * .8]);
      if (live && i % 5 === 1) b.add('sphere', tones.clay17, tip, [.047, .17, .047]);
    }
  }
}
