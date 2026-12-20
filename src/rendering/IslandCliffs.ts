import { OLD_CITY } from '../data/oldcity';
import { LOOK } from '../data/look';
import { SLAB_TOP } from '../core/Picking';
import { islandTones as tones } from './Palette';
import { tileRandom } from '../core/Hash';
import { surface } from './TerrainSurface';
import type { BankGeo } from './Shore';

type V = [number, number, number];
interface StoneMesh {
  patch(g: BankGeo): void;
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
  adjacent?: [Pick<CliffEdge, 'top' | 'bottom'> | undefined, Pick<CliffEdge, 'top' | 'bottom'> | undefined];
  returnDepth?: [number?, number?];
  /** +1 for an exposed nose, -1 for a sheltered inlet. */
  turns?: [-1 | 0 | 1, -1 | 0 | 1];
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
const shale = [tones.slate6, tones.slate13, tones.slate19, tones.slate21, tones.oak55, tones.honey29];
const leaves = [tones.fern2, tones.leaf7, tones.moss7, tones.moss17, tones.moss29];
const blooms = [tones.honey37, tones.clay39, tones.gold4, tones.rose2, tones.orchid2];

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

const { sin, cos } = Math;
const drift = (s: number, d: number) => s + 0.13 * sin(2.4 * d + s) + 0.11 * d;
// Rounded buttresses with recessed joints and a splayed foot.
const sandstone = (s: number, d: number, v: number) => {
  const a = drift(s, d);
  const joint = 0.5 + 0.5 * cos(5 * a + 0.8 * sin(3 * a));
  return (
    0.14 +
    0.055 * sin(2 * a) +
    0.065 * joint -
    0.046 * (1 - joint) ** 3 +
    0.014 * sin(10 * a + 1.3 * d) +
    0.017 * sin(6 * d + 2 * sin(s * 2.1)) +
    0.095 * v ** 4
  );
};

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
  // The rock runs in world space, even across chunk boundaries. Measure
  // erosion in metres so high drops don't stretch out the grain.
  const origin = dx ? z : x;
  const reverse = dx > 0 || dz < 0;
  const across = (u: number) => origin + u;
  const at = (u: number, depth: number, reach: number): V => [
    x + (dx > 0 ? 1 : 0) + Math.abs(dz) * u + dx * reach,
    top - depth,
    z + (dz > 0 ? 1 : 0) + Math.abs(dx) * u + dz * reach,
  ];
  const skirt = LOOK.wall.footSink + SLAB_TOP;
  // Fade into a common surface in the last half tile. At a change of
  // elevation the exposed end still closes against its perpendicular wall.
  const gate = (v: number) => {
    const a = Math.max(0, Math.min(1, v / 0.55));
    return a * a * (3 - 2 * a);
  };
  const overlap = (u: number, d: number) => {
    const other = e.adjacent?.[u < 0.5 ? 0 : 1];
    if (!other) return;
    const t = Math.min(1, Math.abs(2 * u - 1));
    const w = t * t * (3 - 2 * t);
    const ceiling = Math.min(top, other.top);
    const floor = Math.max(bottom, other.bottom);
    const depth = ceiling - (top - d);
    const upper = other.top === top ? 1 : gate(depth);
    const lower = other.bottom === bottom ? 1 : gate(ceiling - floor - depth - skirt);
    return { w, depth: Math.max(0, Math.min(ceiling - floor, depth)), span: ceiling - floor, open: upper * lower };
  };
  const fade = (u: number) => {
    const f = Math.max(
      0,
      Math.min(
        1,
        e.joins[0] || e.adjacent?.[0]?.top === top || e.turns?.[0] ? 1 : 3 * u,
        e.joins[1] || e.adjacent?.[1]?.top === top || e.turns?.[1] ? 1 : 3 * (1 - u),
      ),
    );
    return f * f * (3 - 2 * f);
  };

  const relief = (s: number, d: number) => sandstone(s, d, d / height);
  // Split each bend at its diagonal. Both tiles derive the same endpoint
  // and tangent from the world corner, even across chunk and LOD boundaries.
  const cornerSeed = (u: number) => {
    const corner = at(u, 0, 0);
    return corner[0] * 1.73 + corner[2] * 2.41;
  };
  const seeds = [cornerSeed(0), cornerSeed(1)];
  const bend = (u: number) => {
    const side = u < 0.5 ? -1 : 1;
    const turn = e.turns?.[side < 0 ? 0 : 1] ?? 0;
    const t = turn ? Math.abs(2 * u - 1) : 0;
    const w = t * t * (3 - 2 * t);
    const seed = seeds[side < 0 ? 0 : 1];
    return { side, turn, t, w, seed };
  };
  const contour = (u: number, d: number, extra = 0): V => {
    const { side, turn, t, w, seed } = bend(u);
    const s = across(u);
    const r = (1 - Math.exp(-22 * d)) * relief(s, d);
    const rim = 0.125 + 0.056 * sin(2.31 * s) + 0.034 * sin(4.5 * s);
    const straight = fade(u) * (rim + r + extra);
    const limit = e.returnDepth?.[side < 0 ? 0 : 1];
    const arc = limit === undefined ? 1 : gate(limit - d);
    const shared = overlap(u, d);
    let base = straight;
    if (shared) {
      const { depth, span, w, open } = shared;
      const common = rim + (1 - Math.exp(-22 * depth)) * sandstone(s, depth, depth / span);
      const local = rim + r + extra;
      base = (1 - w) * local + w * open * (common + extra);
    } else if (limit !== undefined) base = straight * (1 - w);
    if (!turn || arc === 0) return at(u, d, base);
    const k =
      turn > 0
        ? 0.065 + 0.022 * sin(seed) + 0.078 * (1 - Math.exp(-15 * d)) + 0.028 * sin(seed + 3 * d)
        : 0.295 + 0.032 * sin(seed + d * 2);
    // Cubic Hermite interpolation. The last tangent points along the
    // 45-degree bisector of the two face tangents.
    const tangent = turn > 0 ? 0.44 : 0.15;
    const end = t * t * (t - 1);
    const shift = turn * k * w + (tangent - 0.5) * end;
    const reach = straight * (1 - w) + k * w - turn * tangent * end;
    const curved = at(u + side * (shift + turn * extra * w * Math.SQRT1_2), d, reach + extra * w * Math.SQRT1_2);
    return arc === 1 ? curved : mix(at(u, d, base), curved, arc);
  };
  // Align samples by elevation, including across independently built chunks.
  const cols = e.far ? 5 : 10;
  const rise = height - skirt;
  const levels = Math.max(1, Math.round(rise / OLD_CITY.levelHeight));
  const mainRows = levels * 6,
    rows = mainRows + 2;
  const depthAt = (v: number) =>
    v * rows <= mainRows ? (rise * v * rows) / mainRows : rise + (skirt * (v * rows - mainRows)) / 2;
  const rock = (u: number, v: number) => contour(u, depthAt(v));
  const vertices = surface(
    b,
    cols,
    rows,
    rock,
    stone,
    (u, v) => {
      const s = across(u),
        d = depthAt(v);
      const { w: bendWeight, seed, side } = bend(u);
      const limit = e.returnDepth?.[side < 0 ? 0 : 1];
      const arc = limit === undefined ? 1 : gate(limit - d);
      const w = bendWeight * arc;
      const shared = overlap(u, d);
      const tint = (d: number, v: number) => {
        const grain = 9 * d + 1.3 * sin(2 * s) + 0.5 * sin(5 * s + d);
        return (
          w * (2.6 + 0.6 * sin(seed + 3 * d) - 1.5 * (limit === undefined ? v : d / (limit + skirt)) ** 4) +
          (1 - w) *
            (2.8 +
              7 * (sandstone(s, d, v) - 0.17) +
              0.54 * sin(3 * drift(s, d)) +
              0.36 * sin(grain) -
              0.72 * Math.max(0, cos(grain + 0.38 * sin(4 * s))) ** 5 +
              0.13 * cos(15 * s + grain) -
              2.1 * v ** 4 -
              0.68 * Math.exp(-12 * d))
        );
      };
      const color = tint(d, d / height);
      const blend = shared ? shared.w * (1 - w) : 0;
      return shared ? color * (1 - blend) + blend * tint(shared.depth, shared.depth / shared.span) : color;
    },
    reverse,
    // Sample the same fraction of a row on both sides of a height change.
    [0.0001, 0.001 / rows],
  );

  // Follow the actual indexed triangles, including their diagonal. Fine
  // details on the analytic surface alone can disappear into the rock.
  function skin(u: number, d: number, offset: number): V {
    d = Math.max(0, Math.min(height - 0.0001, d));
    const row = d <= rise ? (d / rise) * mainRows : mainRows + ((d - rise) / skirt) * 2;
    const i = Math.floor(u * cols),
      j = Math.floor(row);
    const a = u * cols - i,
      t = row - j;
    const p = 3 * (i * (rows + 1) + j),
      q = p + 3 * (rows + 1);
    const reach = (k: number) =>
      vertices[p + k] * (1 - Math.max(a, t)) +
      vertices[q + 3 + k] * Math.min(a, t) +
      vertices[(a > t ? q : p + 3) + k] * Math.abs(a - t);
    return [reach(0) + dx * offset, top - d, reach(2) + dz * offset];
  }
  // The hidden edge sinks just inside the slab. Vary its setback so the
  // transition from lawn or dry soil doesn't trace the underlying grid.
  const apron = (u: number, v: number): V => {
    const { side, turn, w, seed, t } = bend(u);
    const s = across(u);
    const inset =
      fade(u) *
      (restored ? 1 : 0.58) *
      (0.215 + 0.09 * ((1 - w) * sin(5 * s) + w * sin(seed)) + 0.061 * (1 - w) * cos(11 * s));
    const p = mix(at(u - side * turn * inset * w, 0, -inset - 0.5 * turn * t * t * (t - 1)), rock(u, 0), v);
    p[1] += fade(u) * ((restored ? 0.056 : 0.032) * sin(Math.PI * v) - 0.015 * (1 - v));
    return p;
  };
  surface(
    b,
    cols,
    4,
    apron,
    restored ? moss : stone,
    (u, v) => {
      const { w, seed } = bend(u);
      return 2.4 + 1.53 * v + 0.37 * ((1 - w) * sin(across(u) * 5) + w * cos(seed));
    },
    reverse,
  );
  if (!restored) {
    if (rand(72) < 0.2) {
      const root = rock(0.4, Math.round(rows * 0.45) / rows);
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
    return;
  }

  // Roll a cushion of moss over the rim, then tuck its irregular hem
  // into the stone. Free ends taper beside stair piers and at corners.
  const mat = (u: number, v: number): V => {
    const { w, seed } = bend(u);
    const s = across(u);
    const fringe =
      (1 - w) * (0.31 + 0.123 * sin(3.4 * s) + 0.078 * cos(7 * s) + 0.05 * sin(16 * s)) + w * (0.28 + 0.11 * sin(seed));
    const f = fade(u);
    const d = Math.min(0.53 * height, fringe) * v * v;
    const thick = 0.072 + 0.018 * ((1 - w) * cos(12 * s + v * 4) + w * cos(seed + v * 4));
    const r = v < 0.25 ? -0.115 + v * 4 * (0.115 + thick) : thick - 0.126 * v ** 9;
    const p = contour(u, d, r);
    p[1] += f * thick * sin(Math.PI * Math.min(1, v * 1.55));
    return p;
  };
  surface(
    b,
    cols,
    8,
    mat,
    moss,
    (u, v) => {
      const { w, seed } = bend(u);
      return (
        4.25 -
        4.1 * v ** 2 +
        (1 - w) * (0.58 * sin(8 * across(u) + 3 * v) + 0.34 * cos(18 * across(u) - v * 4)) +
        w * 0.42 * sin(seed + 3 * v)
      );
    },
    reverse,
  );
  if (!e.far && rand(502) > 0.32) {
    // Alternating folded ivy leaves taper away from the moss hem.
    const start = 0.25 + 0.5 * rand(501);
    const count = Math.min(Math.floor((height - 0.48) / 0.056), 6 + Math.floor(rand(503) * 13));
    let stem = mat(start, 0.625);
    for (let i = 0; i < count; i++) {
      const u = start + 0.052 * sin(0.58 * i + z + x);
      const d = 0.14 + i * 0.056;
      const w = (i % 2 ? -1 : 1) * (0.1 - (0.042 * i) / count);
      const base = skin(u, d, 0.07);
      const side = skin(u + 0.014, d, 0.07);
      face(b, leaves[0], stem, base, side, out);
      const mid = skin(u + w * 0.56, d + 0.045, 0.108);
      const tip = skin(u + w, d + 0.102, 0.084);
      const a = skin(u + w * 0.8, d + 0.012, 0.088);
      const c = skin(u + w * 0.1, d + 0.086, 0.083);
      for (const [l, r, col] of [
        [base, a, 3],
        [a, tip, 2],
        [tip, c, 1],
        [c, base, 1],
      ] as const)
        face(b, leaves[col], l, r, mid, out);
      stem = base;
    }
  }
  const root = rock(rand(74) < 0.5 ? 0.4 : 0.6, Math.round(rows * (0.32 + rand(73) * 0.35)) / rows);
  garden(b, e, root, dx + dz * 5);
  if (!e.far && rand(559) < 0.52) {
    const tuft = apron(rand(560) < 0.5 ? 0.3 : 0.7, 0.5);
    garden(b, { ...e, bottom: tuft[1] }, tuft, 89);
  }
  if (rand(99) < 0.78) garden(b, e, mat(rand(100) < 0.5 ? 0.2 : 0.8, 0.625), 55);
}
const stone = [tones.slate6, tones.slate13, tones.slate17, tones.oak38, tones.oak55, tones.oak71];
const moss = [tones.fern1, tones.leaf3, tones.leaf11, tones.moss6, tones.moss20, tones.moss28];

// Follow the grade through flights and intermediate landings. The tread
// boxes remain the collision surface. Only their exposed flank is dressed.
export function stairBank(
  b: StoneMesh,
  e: Omit<CliffEdge, 'masonry' | 'turns' | 'top'> & {
    grade: [number, number];
    slopes?: [number | undefined, number | undefined];
  },
) {
  const { x, z, dx, dz, bottom, grade, restored, far } = e;

  const reverse = dx > 0 || dz < 0;
  const cols = far ? 12 : 18;
  const s = (u: number) => (dx ? z : x) + u;
  // Extrapolate tangent samples onto the adjoining flight at landings.
  const top = (u: number) => {
    if (u < 0 && e.slopes?.[0] !== undefined) return grade[0] + u * e.slopes[0];
    if (u > 1 && e.slopes?.[1] !== undefined) return grade[1] + (u - 1) * e.slopes[1];
    return grade[0] + u * (grade[1] - grade[0]);
  };
  const fade = (u: number) => {
    const t = Math.max(0, Math.min(1, e.joins[0] ? 1 : u * 3, e.joins[1] ? 1 : (1 - u) * 3));
    return t * t * (3 - 2 * t);
  };
  const point = (u: number, y: number, r: number): V => [
    x + (dx > 0 ? 1 : 0) + Math.abs(dz) * u + dx * r * fade(u),
    y,
    z + (dz > 0 ? 1 : 0) + Math.abs(dx) * u + dz * r * fade(u),
  ];
  // Skew the flutes through the drop and flare gently into the soil.
  const width = (w: number, y: number, v: number) => 0.123 + 0.048 * sin(2.31 * w) + sandstone(w, -y, v);
  const wallHeight = (u: number, v: number) => top(u) - 0.13 - (top(u) - 0.13 - bottom) * v;
  const wall = (u: number, v: number): V => {
    const y = wallHeight(u, v);
    return point(u, y, width(s(u), y, v));
  };
  // Both patches have duplicate vertices on the rim. Weld their lighting
  // before the chunk builder copies either patch into its upload buffer.
  const patches: BankGeo[] = [];
  const stoneSink = {
    patch(g: BankGeo) {
      patches.push(g);
    },
  };
  const wallRows = 48,
    shoulderRows = 8;
  surface(
    stoneSink,
    cols,
    wallRows,
    wall,
    stone,
    (u, v) => {
      const w = s(u),
        y = wallHeight(u, v);
      const grain = -9 * y + 1.3 * sin(2 * w) + 0.5 * sin(5 * w - y);
      return (
        2.8 +
        6 * (sandstone(w, -y, v) - 0.17) +
        0.48 * sin(3 * drift(w, -y)) +
        0.36 * sin(grain) +
        0.12 * cos(15 * w + grain) -
        2.1 * v ** 4 -
        0.63 * Math.exp(-24 * v)
      );
    },
    reverse,
    [0.13, 0.022],
  );
  // A rolled shoulder hides the sawtooth joint under the stone steps.
  const shoulder = (u: number, v: number): V => {
    const w = s(u),
      y = top(u) - 0.13;
    const r = width(w, y, 0);
    const h = (0.105 + 0.033 * sin(6 * w)) * sin(Math.PI * v);
    return point(u, y - 0.04 * (1 - v) + h * fade(u), r * sin(v * Math.PI * 0.5));
  };
  surface(
    stoneSink,
    cols,
    shoulderRows,
    shoulder,
    stone,
    (u, v) => 3.2 + 0.7 * sin(v * Math.PI) + 0.4 * sin(5 * s(u)),
    reverse,
    [0.13, 0.08],
  );
  const [face, lip] = patches;
  for (let i = 0; i <= cols; i++) {
    const a = 3 * i * (wallRows + 1),
      c = 3 * (i * (shoulderRows + 1) + shoulderRows);
    const n = face.nrm.slice(a, a + 3).map((v, j) => v + lip.nrm[c + j]);
    const len = Math.hypot(...n);
    for (let j = 0; j < 3; j++) {
      face.nrm[a + j] = lip.nrm[c + j] = len > 1e-8 ? n[j] / len : face.nrm[a + j];
      face.col[a + j] = lip.col[c + j] = (face.col[a + j] + lip.col[c + j]) * 0.5;
    }
  }
  b.patch(face);
  b.patch(lip);
  if (!restored) return;
  // Moss wraps over the shoulder and follows the same stone underneath.
  const mat = (u: number, v: number): V => {
    const w = s(u);
    if (v <= 0.5) {
      const p = shoulder(u, 2 * v);
      p[1] += fade(u) * (0.085 * sin(v * Math.PI * 2) - 0.008 * (1 - 2 * v));
      const r = 0.057 * fade(u) * 2 * v;
      return [p[0] + dx * r, p[1], p[2] + dz * r];
    }
    const t = 2 * v - 1;
    const depth = (0.28 + 0.112 * cos(4 * w) + 0.047 * sin(9 * w)) * t;
    const f = Math.min(0.93, depth / (top(u) - 0.13 - bottom));
    const y = wallHeight(u, f);
    return point(u, y, width(w, y, f) + 0.057 - 0.12 * t ** 6);
  };
  surface(
    b,
    cols,
    16,
    mat,
    moss,
    (u, v) => 4.1 + 0.55 * sin(8 * s(u) + v) + 0.34 * cos(16 * s(u)) - 3.8 * v ** 3,
    reverse,
    [0.09, 0.066],
  );
  const rand = (n: number) => tileRandom(239, dx + dz * 2, x, z, n);
  garden(b, e, mat(rand(3) < 0.5 ? 1 / 3 : 2 / 3, 0.5), 72);
  if (!far) garden(b, e, mat(rand(4) < 0.5 ? 1 / 6 : 5 / 6, 5 / 16), 73);
  if (Math.min(...grade) - bottom > 1.5 && rand(6) < 0.82) {
    // A shallow pocket grows out of the rock. Tuck both ends and the
    // lower hem inside the face so it reads as a rooted patch of moss.
    const center = 0.4 + 0.2 * rand(8);
    const radius = 0.24 + 0.14 * rand(9);
    const base = wallHeight(center, (7 + Math.floor(rand(5) * 15)) / 32);
    const shelf = (a: number, v: number): V => {
      const u = center + (2 * a - 1) * radius;
      const f = sin(Math.PI * a);
      const y = base + 0.055 * sin(5 * a + z) + f * (0.075 * sin(2 * Math.PI * v) - 0.29 * v * v);
      const depth = (top(u) - 0.13 - y) / (top(u) - 0.13 - bottom);
      return point(u, y, width(s(u), y, depth) - 0.085 + f * 0.26 * sin(Math.PI * v));
    };
    surface(b, far ? 6 : 12, 8, shelf, moss, (u, v) => 4.36 - 4 * v + 0.52 * cos(10 * u), reverse);
    garden(b, e, shelf(0.5, 0.375), 74);
    if (!far) garden(b, e, shelf(0.25, 0.375), 75);
  }
}
