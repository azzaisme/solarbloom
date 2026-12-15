import { islandTones as tones } from './Palette';
import { RIVER, EAST } from '../core/IslandRiver';
import { levelY } from '../core/Height';
import { tileRandom } from '../core/Hash';
import { lin, type MeshBuilder } from './ChunkRenderer';
import { garden } from './IslandCliffs';
import type { FallParts } from './Terrain';
import { WATER } from './Water';
import type { LifeSpot } from './WaterLife';

type V = [number, number, number];
const stone = [tones.clay23, tones.slate17, tones.cedar34, tones.oak38, tones.oak47];
const moss = [tones.fern1, tones.leaf3, tones.leaf11, tones.moss6, tones.moss20, tones.moss28];
const wave = (x: number) => 0.51 * Math.sin(3.3 * x) + 0.27 * Math.sin(6.7 * x + 2) + 0.22 * Math.sin(11.1 * x);
// Sample tangents in surface space, including across tile boundaries.
// This keeps lighting and tint continuous even when chunks rebuild separately.
function surface(
  b: MeshBuilder,
  cols: number,
  rows: number,
  point: (u: number, v: number) => V,
  palette: string[],
  tone: (u: number, v: number) => number,
  reverse = false,
) {
  const pos: number[] = [],
    nrm: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const colors = palette.map(lin);
  for (let i = 0; i <= cols; i++)
    for (let j = 0; j <= rows; j++) {
      const u = i / cols,
        v = j / rows;
      pos.push(...point(u, v));
      const l = point(u - 0.001, v),
        r = point(u + 0.001, v);
      const a = point(u, Math.max(0, v - 0.001)),
        d = point(u, Math.min(1, v + 0.001));
      const x = d[0] - a[0],
        y = d[1] - a[1],
        z = d[2] - a[2];
      const X = r[0] - l[0],
        Y = r[1] - l[1],
        Z = r[2] - l[2];
      const nx = y * Z - z * Y,
        ny = z * X - x * Z,
        nz = x * Y - y * X;
      const length = Math.hypot(nx, ny, nz);
      const k = (reverse ? -1 : 1) / length;
      if (length < 1e-13) nrm.push(0, 1, 0);
      else nrm.push(nx * k, ny * k, nz * k);
      const t = Math.min(colors.length - 1, Math.max(0, tone(u, v)));
      const f = Math.floor(t);
      for (let c = 0; c < 3; c++) col.push(colors[f][c] + (colors[Math.ceil(t)][c] - colors[f][c]) * (t - f));
      if (i === cols || j === rows) continue;
      const p = i * (rows + 1) + j,
        q = p + rows + 1;
      if (reverse) idx.push(p, q + 1, p + 1, p, q, q + 1);
      else idx.push(p, p + 1, q + 1, p, q + 1, q);
    }
  b.patch({ pos, nrm, col, idx });
}

// Each column follows the same world-space surface on either side of a
// chunk seam. Roots are placed directly on the draped moss, even at LOD.
export function springWall(b: MeshBuilder, x: number, top: number, bottom: number, live: boolean, far: boolean) {
  const point = (u: number, t: number): V => {
    const flank = Math.min(1, Math.abs(u + 2) * 1.3);
    const shoulder = 0.38 + 0.24 * wave(u + 0.38);
    const falloff = Math.min(1, (u + 7) * 2, (3 - u) * 2);
    const out =
      falloff * (0.09 + flank * (shoulder + 0.13 * Math.sin(t * 6 + u * 1.5) + 0.22 * t * t)) * (1 - Math.exp(-18 * t));
    return [u, top - (top - bottom) * t, 16 + out];
  };
  surface(
    b,
    12,
    10,
    (u, v) => point(x + u, v),
    [tones.slate7, ...stone],
    (u, v) => {
      const w = x + u;
      return (
        Math.min(1, Math.abs(w + 2) * 1.4) * (3.1 + 1.4 * wave(w * 0.51) + 0.45 * Math.sin(w * 5 + v * 4) - v * 0.6)
      );
    },
  );
  if (!live) return;
  const mat = (s: number, k: number): V => {
    const depth = 0.18 + 0.115 * wave(s + 0.18) + 0.14 * (0.5 + 0.5 * Math.sin(1.2 * s)) + 0.028 * Math.sin(16 * s);
    const p = point(s, depth * k);
    const thickness = (0.071 + 0.032 * wave(s * 2)) * (1 - k * 0.45);
    return [s, p[1] + thickness * (1 - k), p[2] + thickness + 0.013];
  };
  const start = x === -2 ? -1.5 : x;
  const end = x === -3 ? -2.5 : x + 1;
  const world = (u: number) => start + (end - start) * u;
  const cols = (end - start) * (far ? 16 : 32);
  surface(
    b,
    cols,
    8,
    (u, v) => mat(world(u), v),
    moss,
    (u, v) => 4.7 - 4.35 * v + 0.55 * wave(world(u) * 2 + v) + 0.22 * wave(world(u) * 5 - v * 1.7),
  );
  surface(
    b,
    cols,
    2,
    (u, v) => {
      const w = world(u),
        p = mat(w, 0);
      const back = 15.64 + 0.16 * wave(w);
      return [w, top + 0.002 + (p[1] - top - 0.002) * v, back + (p[2] - back) * v];
    },
    moss,
    (u, v) => 3.6 + v * (1.1 + 0.55 * wave(world(u) * 2)),
  );
  for (let i = 0; i < 8; i++) {
    const u = x + i / 8;
    if (u < start || u >= end) continue;
    const rand = (k: number) => tileRandom(604, 2, x, i, k);
    const root = (p: V, seed: number) => garden(b, { x, z: 15, dx: 0, dz: 1, far, bottom }, p, seed);
    if (!far && rand(9) < 0.48) root(mat(u, 0.06), i + 13);
    if (Math.abs(u + 2) > 0.86 && rand(8) < 0.46) root(mat(u, 0.92), i + 27);
  }
}

// Rounded, asymmetrical boulders, with moss blending into the
// sunlit crown. The lower edge of the moss varies around its circumference.
function outcrop(
  b: MeshBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  live: boolean,
  seed: number,
  far: boolean,
) {
  const ring = (a: number, t: number, lift = 0): V => {
    const rad = (r + lift) * Math.cos(t) * (1 + 0.085 * Math.sin(3 * a + seed) * Math.cos(t));
    return [x + rad * Math.cos(a) + 0.12 * r * Math.sin(t), y + h * Math.sin(t) + lift, z + 0.84 * rad * Math.sin(a)];
  };
  const n = far ? 10 : 20;
  const angle = (u: number) => 2 * Math.PI * u;
  // Reserve a narrow transition around the wavy edge. One continuous
  // surface avoids an open rim and a second layer of hidden triangles.
  const latitude = (u: number, v: number) => {
    if (!live) return -0.93 + (Math.PI / 2 + 0.93) * v;
    const a = angle(u);
    const hem = 0.28 + 0.22 * Math.sin(seed + 3 * a) + 0.13 * Math.sin(5 * a);
    return v < 0.5 ? -0.93 + (hem + 0.93) * 2 * v : hem + (Math.PI / 2 - hem) * (2 * v - 1);
  };
  surface(
    b,
    n,
    live ? (far ? 8 : 14) : far ? 5 : 8,
    (u, v) => ring(angle(u), latitude(u, v), live ? 0.027 * Math.min(1, Math.max(0, (v - 0.4) * 7)) : 0),
    live ? [...stone.slice(0, 3), ...moss] : stone,
    (u, v) => {
      const variation = Math.sin(seed + angle(u) * 3 + v * 4) * (1 - v);
      if (!live) return 0.25 + 3 * v + 0.4 * variation;
      return v < 0.5 ? 0.3 + 3.8 * v + 0.38 * variation : 3.3 + 8.2 * (v - 0.5) + variation;
    },
  );
  // Small sprays of moss grow from the same curved surface as the
  // bank. Keep them above the patchy lower edge of the living cap.
  if (live && !far && z >= 21 && z < 23) {
    for (let i = 0; i < 64; i++) {
      const a = 2.4*i + seed;
      const lat = .42 + .87 * tileRandom(31, i, seed, 4, 8);
      const root = ring(a, lat, .022);
      const n: V = [Math.cos(a)*Math.cos(lat), Math.sin(lat), Math.sin(a)*Math.cos(lat)];
      for (let j = -1; j <= 1; j++) {
        const lean = a + j * .95;
        const length = .017 + .037 * tileRandom(61, i, seed, j, 3);
        const dx = Math.cos(lean), dz = Math.sin(lean);
        const left: V = [root[0] - .007*dz, root[1], root[2] + .007*dx];
        const right: V = [root[0] + .007*dz, root[1], root[2] - .007*dx];
        const tip: V = [root[0] + length*dx, root[1] + length, root[2] + length*dz];
        b.tri(moss[2+(i+j+3)%4], left, right, tip, n);
        b.tri(moss[1+(i+j+3)%3], right, left, tip, n);
      }
    }
  }
  if (live && !far)
    garden(b, { x: Math.floor(x), z: Math.floor(z), dx: 0, dz: 1, bottom: y - 0.7, far }, ring(0.7, 1.21, 0.019), seed);
}
export function springBank(b: MeshBuilder, x: number, z: number, h: number, live: boolean, far: boolean) {
  const y = h + 0.08 - WATER.drop;
  const bank = x < -2 ? -1 : 1;
  if (z === RIVER.mill - 1) {
    if (bank > 0) {
      outcrop(b, -1.12, y - 0.28, 22.04, 0.43, 0.51, live, 27, far);
      outcrop(b, -1.34, y - 0.08, 21.94, 0.23, 0.27, live, 11, far);
      outcrop(b, -1.02, y - 0.81, 22.21, 0.56, 0.68, live, 18, far);
    }
    return;
  }
  const width = z === 16 || z === 21 ? 1 : z === 17 || z === 20 ? 2 : 3;
  if (x !== (bank < 0 ? -2 - width : -3 + width)) return;
  const s = bank < 0 ? 1 : 7;
  for (let j = 0; j < 3; j++) {
    const seed = z * 7 + j + s,
      r = tileRandom(314, j, x, z, s);
    const radius = 0.32 + 0.31 * r;
    const cx = -2 + bank * (width - 0.04 + 0.13 * Math.sin(z * 2 + j));
    const cz = z + 0.13 + j * 0.37;
    outcrop(b, cx, y - 0.06, cz, radius, radius * (0.58 + 0.39 * Math.sin(seed)), live, seed, far);
  }
  if (z === 16 || z === 17)
    outcrop(
      b,
      -2 + bank * (z === 16 ? 1.33 : 1.89),
      y,
      z + 0.46,
      z === 16 ? (bank < 0 ? 0.85 : 0.63) : 0.61,
      z === 16 ? (bank < 0 ? 1.25 : 0.84) : 0.58,
      live,
      z + s,
      far,
    );
}

export function springFlow(
  b: MeshBuilder,
  h: number,
  supply: number,
  restored: (x: number, z: number) => boolean,
  far = false,
  front: number = RIVER.mouth,
): FallParts {
  const top = h + levelY(3) + 0.1,
    y = h + levelY(1) + 0.083 - WATER.drop,
    drop = top - y;
  const life: LifeSpot[] = [],
    rocks: FallParts['rocks'] = [];
  const width = 0.44 + 1.12 * Math.sqrt(supply);
  const spot = (
    kind: LifeSpot['kind'],
    x: number,
    z: number,
    size: number,
    phase: number,
    range = 0,
    reach = 0,
    base = y,
  ) => {
    life.push({ kind, x, y: base, z, size, phase, range, reach, yaw: -Math.PI / 2, t0: -1e6, d: 0, edge: 0 });
  };
  if (supply > 0 && front >= RIVER.spring) {
    const length = front >= RIVER.lip ? 3.13 : front + 1 - 13.1;
    spot('sheet', -2, 13.1, width * 0.66, 0, 0.014, length, top);
  }
  if (supply > 0 && front >= RIVER.lip) {
    // Independent streams overlap at the lip and separate before impact.
    for (const [offset, scale, reach] of [
      [-0.34, 0.29, 0.79],
      [-0.08, 0.49, 0.63],
      [0.24, 0.24, 0.87],
      [0.43, 0.12, 0.5],
    ]) {
      const x = -2 + offset * width;
      spot('sheet', x, 16.18, width * scale, offset * 5, drop, reach);
      spot('foam', x, 16.18 + reach, 0.46 + scale * 0.48, reach * 9);
      if (supply > 0.12) spot('spray', x, 16.24 + reach, 0.43 + scale * 0.4, reach * 5);
      rocks.push({ x, z: 16.18 + reach, r: 0.17, strength: supply * 0.45 });
    }
  }
  // The stream emerges from a shaded cleft at the head of the rill.
  outcrop(b, -2.19, top - 0.09, 13.02, 0.58, 0.44, restored(-3, 13), 17, far);
  outcrop(b, -1.58, top - 0.09, 13.11, 0.36, 0.26, restored(-2, 13), 24, far);
  // Two low ridges follow the rill. Each segment blooms with its own bank.
  for (const side of [-1, 1]) {
    const ridge = (i: number, j: number): V => {
      const z = 13 + i / 8;
      const a = (j * Math.PI) / 5;
      const r = 0.23 + 0.12 * wave(z * side);
      return [-2 + side * (0.53 + 0.07 * wave(z + side) + r * Math.cos(a)), top - 0.081 + (r + 0.04) * Math.sin(a), z];
    };
    for (let i = 0; i < 24; i++) {
      const x = side < 0 ? -3 : -2,
        z = 13 + Math.floor(i / 8);
      const live = restored(x, z);
      if (i % 8 === 0)
        surface(
          b,
          8,
          7,
          (u, v) => ridge(i + 8 * u, v * 5),
          live ? moss : stone,
          (_u, v) => (live ? 4.7 : 3.7) - Math.abs(v - 0.5) * 5,
          side < 0,
        );
      if (!far && live && tileRandom(81, side, x, z, i) < 0.19)
        garden(b, { x, z, dx: side, dz: 0, bottom: top, far: false }, ridge(i, 2), i);
    }
  }
  return { life, rocks, width, drop, foot: { x: -2, y, z: 16.91 } };
}

export function spillway(
  b: MeshBuilder,
  x: number,
  z: number,
  top: number,
  pool: number,
  live: boolean,
  supply: number,
  drop: boolean,
) {
  const life: LifeSpot[] = [];
  const trim = live ? tones.honey21 : tones.cedar19;
  const bed = top + 0.035;
  // Carry the last tile clear of the overhanging bank at the chunk seam.
  const lip = x === EAST.lip - 1 ? 0.35 : 0;
  if (lip) {
    b.add('box', trim, [x + 1.08, bed - 0.086, z + 0.5], [0.54, 0.16, 0.78]);
    for (const side of [-1, 1]) {
      b.add('box', trim, [x + 1.17, bed + 0.03, z + 0.5 + side * 0.31], [0.34, 0.12, 0.116]);
    }
    b.add('box', live ? tones.sand19 : tones.oak8, [x + 1.3, bed - 0.026, z + 0.5], [0.048, 0.064, 0.76]);
  }
  b.add('box', tones.slate5, [x + 0.5, bed, z + 0.5], [1, 0.048, 0.54]);
  for (const side of [-1, 1]) {
    const edge = z + 0.5 + side * 0.31;
    for (let i = 0; i < 3; i++) {
      const u = x + 0.17 + i / 3;
      b.add('box', trim, [u, top + 0.063, edge], [0.322, live ? 0.12 : 0.074 + 0.02 * Math.sin(x + i), 0.116]);
      if (live) b.add('sphere', tones.moss10, [u, top + 0.116, edge + side * 0.049], [0.26, 0.082, 0.16]);
    }
  }
  if (supply > 0) {
    const size = 0.49 * Math.sqrt(supply);
    const p = {
      x,
      y: bed + 0.031,
      z: z + 0.5,
      size,
      phase: 0,
      range: 0.013,
      reach: 1.01 + lip,
      yaw: 0,
      t0: -1e6,
      d: 0,
      edge: 0,
    };
    life.push({ ...p, kind: 'sheet' });
    if (drop) {
      const end = { ...p, x: x + 1 + lip, y: pool, range: 0, reach: 0 };
      life.push({ ...end, kind: 'sheet', range: p.y + 0.013 - pool, reach: 0.56 });
      life.push({ ...end, kind: 'foam', x: end.x + 0.56, size: size * 1.65 });
      if (supply > 0.2) life.push({ ...end, kind: 'spray', x: end.x + 0.56 });
    }
  }
  return life;
}

// The mill trail has two lanes. Its paved edges pull in along the slope,
// leaving room for a bank without covering the adjoining tile centres.
export function millInset(z: number, side: number) {
  const t = Math.max(0, Math.min(1, (z - 21) / 3));
  return Math.sin(t * Math.PI) * (0.245 + 0.036 * Math.sin(z * 6 + side));
}

export function millShoulder(
  b: MeshBuilder,
  z: number,
  side: number,
  a: number,
  c: number,
  floor: number,
  live: boolean,
  far: boolean,
  centre: number,
) {
  const edge = centre + side;
  const point = (u: number, v: number): V => {
    const along = z + u;
    const y = a + (c - a) * u;
    const inset = millInset(z, side) * (1 - u) + millInset(z + 1, side) * u;
    const spread = 0.45 + 0.032 * Math.sin(along * 5 + side);
    const lift = Math.min(1, Math.max(0, (y - floor) * 4));
    const s = v * v * (3 - 2 * v);
    const rough = 0.042 * wave(along * 2 + v) * Math.sin(v * Math.PI);
    return [
      edge + side * (-inset + (inset + spread) * v),
      y + (floor - 0.026 - y) * s + lift * (0.014 * (1 - v) + rough),
      along,
    ];
  };
  if (z === 22 && side === -Math.sign(centre)) {
    outcrop(b, edge + side * .25, floor + 0.62, 22.06, 0.32, 0.5, live, 17, far);
    outcrop(b, edge + side * .39, floor + 0.23, 22.17, 0.24, 0.31, live, 23, far);
  }
  const palette = live
    ? [tones.leaf1, tones.leaf6, tones.moss4, tones.moss18, tones.moss25]
    : [tones.cedar11, tones.cedar28, tones.oak46, tones.oak63, tones.sand32];
  surface(b, 12, 8, point, palette, (u, v) => 2.8 + wave((z + u) * 2 + v * 1.4) - v * 0.86, side > 0);
  for (let i = 0; i < 6; i++) {
    const rand = (k: number) => tileRandom(736, side, z, i, k);
    const u = (i + 0.25 + rand(1) * 0.5) / 6;
    const v = 0.18 + 0.68 * rand(2);
    const root = point(u, v);
    if (live && !far && rand(3) > 0.26)
      garden(
        b,
        { x: side > 0 ? centre : centre - 1, z, dx: side, dz: 0, bottom: Math.max(floor, root[1] - 0.12), far },
        root,
        12 + i,
      );
    if (i === 1 || i === 4) {
      const r = 0.083 + rand(5) * 0.095;
      outcrop(b, root[0], root[1] - 0.04, root[2], r, r * 0.95, live, 12 + z + i, far);
    }
  }
}
