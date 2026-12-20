import { islandTones as tones } from './Palette';
import { tideShelf } from '../core/OldCityLayout';
import { garden } from './IslandCliffs';
import { surface } from './TerrainSurface';
import { outcrop } from './WeatheredStone';
import { pointsBox, SOLID_SINK } from '../core/Solids';
import type { MeshBuilder } from './ChunkRenderer';
import type { TileData } from '../core/types';
import { skerry } from '../core/IslandShore';

export function shoreRock(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const { x, z, variant } = t;

  if (skerry(x, z)) {
    const high = skerry(x + 1, z) && skerry(x - 1, z) && skerry(x, z + 1) && skerry(x, z - 1);
    const d = (high ? 1.25 : 0.32) + 0.05 * (variant % 6);
    SOLID_SINK.current?.prim([x + 0.5, h + 0.12, z + 0.5], [1.38, d, 1.32]);
    if (!far) SOLID_SINK.current?.prim([x + 0.71, h + d * 0.42, z + 0.42], [0.68, d * 0.31, 0.83]);
    outcrop(b, x + 0.5, h - 0.11, z + 0.5, 0.74, 0.23 + d * 0.5, 0.68, variant, far);
    if (!far) outcrop(b, x + 0.82, h - 0.11, z + 0.26, 0.39, 0.18 + d * 0.42, 0.46, variant + 1, far);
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
  const controls = sections.map(([ox, oy, ix, iy, cz, d], i) =>
    profile.map(([f, l]) => {
      const r = 0.04 * Math.sin(i * 2.7 + f * 7 + l);
      return [ox + (ix - ox) * f + r, h + oy + (iy - oy) * f + r * 0.7, cz + d * l + r] as Point;
    }),
  );
  const colors = live ? [tones.moss9, tones.moss19, tones.leaf11, tones.moss6, ...shoreTones.slice(4)] : shoreTones;
  const rings = arch(b, controls, colors, far);
  if (live) crown(b, rings, far, h, 5);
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
  for (const i of [5, 6, 7, 9, 10, 11]) {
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
// Interpolate through the authored cross sections. Wrapping the samples
// around each ring keeps the lighting continuous inside both passages.
function arch(b: MeshBuilder, rings: Point[][], colors: string[], far: boolean) {
  const n = colors.length;
  const cubic = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const point = (u: number, v: number): Point => {
    const x = u * n,
      y = v * (rings.length - 1);
    const i = Math.floor(x),
      j = Math.floor(y);
    const sample = (k: number, q: number) => {
      const row = rings[Math.max(0, Math.min(rings.length - 1, k))];
      return cubic(row[(i + n - 1) % n][q], row[(i + n) % n][q], row[(i + 1) % n][q], row[(i + 2) % n][q], x - i);
    };
    const coord = (q: number) => cubic(sample(j - 1, q), sample(j, q), sample(j + 1, q), sample(j + 2, q), y - j);
    // Erode along the depth of the passage so the walking clearance and
    // the height of the opening stay fixed. Keep the seam periodic.
    const px = coord(0),
      py = coord(1),
      pz = coord(2);
    const face = Math.tanh(2 * (pz - 39.5));
    const ledge = 4.2 * py + Math.sin(2.5 * px + py) + 0.52 * Math.sin(3 * pz - py);
    const wear = 0.045 * Math.sin(ledge) + 0.012 * Math.sin(2 * ledge + 0.9 * px) + 0.034 * Math.cos(5 * px + 1.1 * py);
    return [px, py, pz + face * wear];
  };
  // Keep the original low resolution camera blockers independent of LOD.
  const sink = SOLID_SINK.current;
  if (sink)
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        const a = rings[i - 1][j],
          c = rings[i][j],
          d = rings[i][k],
          e = rings[i - 1][k];
        sink.box(pointsBox(a, c, d));
        sink.box(pointsBox(a, d, e));
      }
  // Use the same mineral seams on both mesh densities. Colour follows the eroded
  // surface in world space, so a band continues across the curved tunnel mouth.
  const stone = {
    patch(g: Parameters<MeshBuilder['patch']>[0]) {
      for (let i = 0; i < g.pos.length; i += 3) {
        const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2];
        const bed = y + 0.15 * x + 0.16 * Math.sin(x * 2 + z) + 0.057 * Math.cos(4 * z + y);
        const line = Math.pow(0.5 + 0.5 * Math.cos(15 * bed), 4);
        const grain = 0.11 * Math.sin(7 * bed) + 0.05 * Math.cos(24 * bed + x) + 0.04 * Math.sin(16 * x + y * 5);
        const fleck = Math.sin(18 * x + 31 * z + 9 * y) * Math.sin(11 * z - 15 * y);
        const light = 1.24 + 0.53 * grain - 0.13 * line + 0.08 * fleck;
        const warm = Math.max(0, g.col[i] - g.col[i + 1]);
        g.col[i] = g.col[i] * light + warm * 0.15;
        g.col[i + 1] = g.col[i + 1] * light + warm * 0.12;
        g.col[i + 2] *= light;
      }
      b.patch(g);
    },
  };
  surface(
    stone,
    n * (far ? 2 : 7),
    (rings.length - 1) * (far ? 1 : 3),
    point,
    [...colors, colors[0]],
    (u, v) => {
      const a = u * 2 * Math.PI;
      const grain = 0.38 * Math.sin(a * 4 + v * 22) + 0.22 * Math.sin(a * 7 - v * 43);
      return u * n + Math.sin(Math.PI * u) ** 2 * grain;
    },
    true,
  );
  // Anchor foliage on the displaced surface, even at a lower mesh density.
  return rings.map((row, j) => row.map((_, i) => point(i / n, j / (rings.length - 1))));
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
      const length =
        (0.17 + 0.19 * Math.abs(Math.sin(a * 7))) * (live ? 1 : 0.67) * Math.min(1, Math.abs(u - 5) - 0.26);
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
    outcrop(b, x + sx, h + 0.025, z + sz, rx, rise, rz, sx * 11 + sz, far, live ? 'moss' : 'stone');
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
      const height =
        (0.37 + 0.38 * Math.abs(Math.sin(i * 8 + end))) * (live ? 1 : 0.67) * Math.min(1, Math.abs(u - 5) - 0.26);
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
    [0.04, -1.02, live ? tones.moss11 : tones.sand21],
    [-0.05, -0.56, live ? tones.moss11 : tones.sand30],
    [-0.08, 0.04, live ? tones.moss11 : tones.sand36],
    [-0.055, 0.63, live ? tones.moss24 : tones.sand30],
    [0, 1.07, live ? tones.moss24 : tones.sand30],
    [0.12, 1.32, live ? tones.moss1 : tones.oak68],
    [0.31, 1.44, tones.oak65],
    [0.55, 1.41, tones.oak57],
    [0.75, 1.33, tones.cedar51],
    [0.92, 1.24, tones.clay32],
    [1, 0.96, tones.coral2],
    [1, 0, tones.coral1],
    [1, -0.94, tones.clay18],
    [0.88, -1.27, tones.clay35],
    [0.43, -1.43, tones.oak57],
    [0.13, -1.35, tones.honey6],
  ];
  const rings: Point[][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (Math.PI * i) / 48;
    const u = -Math.cos(a),
      v = Math.sin(a);
    const scallop = 0.08 * Math.sin(7 * a) + 0.045 * Math.cos(11 * a);
    const ring = bands.map(([f, depth]): Point => [
      12 + Math.sign(u) * Math.pow(Math.abs(u), 0.62) * (2.05 - 0.98 * f + scallop * (1 - f)),
      h - 0.12 + Math.pow(v, 0.74) * (4.04 - 1.21 * f + (0.52 * u + scallop + 0.24 * Math.cos(a * 4)) * (1 - f)),
      39.5 + depth + scallop + 0.05 * Math.cos(4 * f + a),
    ]);
    rings.push(ring);
  }
  const roots = arch(
    b,
    rings,
    bands.map(([, , color]) => color),
    far,
  );
  if (live) crown(b, roots, far, h, 12);
  for (const side of [-1, 1]) {
    apron(b, 12 + side * 1.56, h, 39.5, side, live, far);
    shoal(b, 12 + side * 1.6, h, 39.5, side, live, far);
  }
}

function tideGarden(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const live = t.ground === 'restored';
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
  ]) {
    if (tideShelf(t.x + dx, t.z + dz)) continue;
    const x = t.x + 0.5 + dx * 0.46,
      z = t.z + 0.5 + dz * 0.46;
    SOLID_SINK.current?.prim([x, h + 0.02, z], [dx ? 0.46 : 1.13, 0.29, dz ? 0.46 : 1.13]);
    outcrop(
      b,
      x,
      h + 0.015,
      z,
      dx ? 0.26 : 0.59,
      0.165,
      dz ? 0.26 : 0.59,
      t.variant + dx,
      far,
      live ? 'moss' : 'stone',
    );
    if (far) continue;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + t.variant,
        s = Math.sin(a),
        c = Math.cos(a);
      const u = x + 0.28 * s * dz,
        w = z + 0.28 * c * dx;
      const tip: Point = [u + 0.14 * c, h + (live ? 0.5 : 0.29) + 0.095 * s, w + 0.14 * s];
      const tone = live ? (i % 3 ? tones.leaf16 : tones.straw2) : tones.oak37;
      const base: Point = [u, h + 0.09, w];
      const bend: Point = [u + 0.032 * c, (h + 0.11 + tip[1]) * 0.5, w + 0.032 * s];
      for (const side of [-1, 1]) {
        const edge: Point = [bend[0] - 0.034 * s * side, bend[1] - 0.02, bend[2] + 0.034 * c * side];
        for (const sign of [-1, 1]) {
          const n: Point = [c * 0.8 * sign, 0.6 * sign, s * 0.8 * sign];
          b.tri(tone, base, bend, edge, n);
          b.tri(tone, edge, bend, tip, n);
        }
      }
      if (live && i % 5 === 1) b.add('sphere', tones.clay17, tip, [0.047, 0.17, 0.047]);
    }
  }
}

// Plant both mouths using the arch surface itself as the root line.
function crown(b: MeshBuilder, rings: Point[][], far: boolean, h: number, x: number) {
  const solids = SOLID_SINK.current;
  SOLID_SINK.current = undefined;
  try {
    const n = rings.length - 1;
    for (const dz of [-1, 1]) {
      for (let i = 0; i <= 12; i++) {
        const ring = rings[Math.round(n * (0.21 + (0.58 * i) / 12))];
        if (far && i % 2) continue;
        const front = ring.length === 11 ? 3 : 5;
        const root = ring[dz === 1 ? front : ring.length - 2];
        garden(b, { x, z: 39, dx: 0, dz, far, bottom: h + 1.87 }, root, i + dz * 31);
        if (!far && i > 1 && i < 11 && i % 2 === 0)
          garden(b, { x, z: 39, dx: 0, dz, far, bottom: h + 1.87 }, ring[dz === 1 ? 1 : 0], i + 44);
      }
    }
  } finally {
    SOLID_SINK.current = solids;
  }
}
