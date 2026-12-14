import { levelY } from '../core/Height';
import { tileRandom } from '../core/Hash';
import type { MeshBuilder } from './ChunkRenderer';
import { garden } from './IslandCliffs';
import type { FallParts } from './Terrain';
import { WATER } from './Water';
import type { LifeSpot } from './WaterLife';

type V = [number, number, number];
const stone = ['#786058', '#856e64', '#907462', '#9c816b', '#a8896d'];
const moss = ['#35552f', '#456c34', '#5c8435', '#74963a', '#91af42', '#b3c94d'];
const wave = (x: number) => 0.51 * Math.sin(3.3 * x) + 0.27 * Math.sin(6.7 * x + 2) + 0.22 * Math.sin(11.1 * x);
function face(b: MeshBuilder, tone: string, a: V, c: V, d: V) {
  const [x, y, z] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [u, v, w] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const nx = y * w - z * v,
    ny = z * u - x * w,
    nz = x * v - y * u;
  const len = Math.hypot(nx, ny, nz);
  if (len > 0.00001) b.tri(tone, a, c, d, [nx / len, ny / len, nz / len]);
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
  const n = 8;
  const root = (p: V, seed: number) => garden(b, { x, z: 15, dx: 0, dz: 1, far, bottom }, p, seed);
  for (let i = 0; i < n; i++) {
    const u = x + i / n,
      v = u + 1 / n;
    const rand = (k: number) => tileRandom(604, 2, x, i, k);
    const stoneTone = Math.min(4, Math.max(0, Math.floor(2.5 + 1.8 * wave(u * 0.51))));
    for (let j = 0; j < 8; j++) {
      const a = point(u, j / 8),
        c = point(v, j / 8),
        d = point(v, (j + 1) / 8),
        e = point(u, (j + 1) / 8);
      const tone = Math.abs(u + 2) < 0.61 ? '#524e48' : stone[stoneTone];
      face(b, tone, a, e, d);
      face(b, tone, a, d, c);
    }
    if (!live || Math.abs((u + v) / 2 + 2) < 0.5) continue;
    // Cushion at the rim, scalloped curtain down the face, shadow under the fringe.
    const mat = (s: number, k: number): V => {
      const depth = 0.18 + 0.115 * wave(s + 0.18) + 0.14 * (0.5 + 0.5 * Math.sin(1.2 * s)) + 0.04 * Math.sin(19 * s);
      const p = point(s, depth * k);
      const thickness = (0.071 + 0.032 * wave(s * 2)) * (1 - k * 0.45);
      return [s, p[1] + thickness * (1 - k), p[2] + thickness + 0.013];
    };
    for (let j = 0; j < 6; j++) {
      const a = mat(u, j / 6),
        c = mat(v, j / 6),
        d = mat(v, (j + 1) / 6),
        e = mat(u, (j + 1) / 6);
      const tone = moss[Math.min(5, Math.floor(4.7 - j * 0.65 + rand(j)))];
      face(b, tone, a, e, d);
      face(b, tone, a, d, c);
    }
    const a = mat(u, 0),
      c = mat(v, 0);
    const back = (s: number): V => [s, top + 0.002, 15.64 + 0.16 * wave(s)];
    face(b, moss[4], back(u), a, c);
    face(b, moss[4], back(u), c, back(v));
    if (!far && rand(9) < 0.48) root(mat(u, 0.06), i + 13);
    if (Math.abs(u + 2) > 0.86 && rand(8) < 0.46) root(mat(u, 0.92), i + 27);
  }
}

// Rounded, asymmetrical boulders, each with a second skin covering the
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
    const rad = r * Math.cos(t) * (1 + 0.085 * Math.sin(3 * a + seed)) + lift;
    return [x + rad * Math.cos(a) + 0.12 * r * Math.sin(t), y + h * Math.sin(t) + lift, z + 0.84 * rad * Math.sin(a)];
  };
  const n = far ? 7 : 12;
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n,
      c = (2 * Math.PI * (i + 1)) / n;
    const patch = (lo: number, hi: number, green: boolean, color: string) => {
      const at = (angle: number, f: number) =>
        ring(
          angle,
          green ? f + (0.28 + 0.22 * Math.sin(seed + angle * 3) + 0.13 * Math.sin(5 * angle)) * (1 - f / 1.571) : f,
          green ? 0.027 : 0,
        );
      const p = at(a, lo),
        q = at(c, lo),
        s = at(a, hi),
        t = at(c, hi);
      face(b, color, p, s, t);
      face(b, color, p, t, q);
    };
    for (let j = 0; j < 5; j++) patch(-0.93 + j * 0.5, -0.93 + (j + 1) * 0.5, false, stone[(seed + j) % 3]);
    if (live) for (let j = 0; j < 4; j++) patch(j * 0.393, (j + 1) * 0.393, true, moss[1 + j]);
  }
  if (live && !far)
    garden(b, { x: Math.floor(x), z: Math.floor(z), dx: 0, dz: 1, bottom: y - 0.7, far }, ring(0.7, 1.21, 0.019), seed);
}
export function springBank(b: MeshBuilder, x: number, z: number, h: number, live: boolean, far: boolean) {
  const y = h + 0.08 - WATER.drop;
  const bank = x < -2 ? -1 : 1;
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
  if (supply > 0) {
    spot('sheet', -2, 13.1, width * 0.66, 0, 0.014, 3.13, top);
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
      for (let j = 0; j < 5; j++) {
        const a = ridge(i, j),
          c = ridge(i + 1, j),
          d = ridge(i + 1, j + 1),
          e = ridge(i, j + 1);
        const tone = live ? moss[5 - Math.abs(j - 2)] : stone[4 - Math.abs(j - 2)];
        face(b, tone, a, side > 0 ? d : c, side > 0 ? c : d);
        face(b, tone, a, side > 0 ? e : d, side > 0 ? d : e);
      }
      if (!far && live && tileRandom(81, side, x, z, i) < 0.19)
        garden(b, { x, z, dx: side, dz: 0, bottom: top, far: false }, ridge(i, 2), i);
    }
  }
  return { life, rocks, width, drop, foot: { x: -2, y, z: 16.91 } };
}
