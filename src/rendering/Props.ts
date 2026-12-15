/**
 * Look 3: hard-surface templates — bevelled boxes (3.15), cracked paving slabs (3.2), stone planters (3.9),
 * railings, balustrades and parapets (3.10) and the edge-clutter kit (3.11).
 *
 * Pure geometry in the tree template format (flex 0: these don't sway), stamped into the chunk's merged
 * vertex-coloured ground mesh (`MeshBuilder.addGeo`), so they cost no extra draw calls. Each template is built
 * once per (kind, state, variant) and cached.
 *
 * Meshy hook (docs/art/meshy-assets.md): the clutter kit and planters are the candidates for generated models.
 * When one exists, load it the way the drone does (`loadDroneModel` in DroneVisuals.ts → `assets/models/*.glb`
 * through the asset registry), flatten its meshes into a `TreeGeo` (positions, normals, baked vertex colours)
 * and return it from the cache below in place of the procedural build; placement stays the same.
 */
import { Buf, puff, tube, plate, hex, mix, scaleC, add, norm, rng, type TreeGeo, type Lod, type V, type C } from './TreeGen';
import { card } from './TreeGen';
import { PALETTE } from './Materials';

// ───────────── bevelled box (3.15) ─────────────

export interface BoxOpts {
  /** colour of faces pointing up */
  top?: C;
  /** skip the bottom face (things that sit on the ground) */
  noBottom?: boolean;
  /** chip this top corner (0..3: −x−z, +x−z, −x+z, +x+z) down by `chipD` */
  chip?: number;
  chipD?: number;
  /** small rotations in degrees (x tilt, y turn, z tilt) about the centre */
  rot?: V;
}

/**
 * A box with rounded (smooth-normal) edges: each face is a 3×3 grid whose outer ring folds into a bevel of
 * radius `r`. 108 triangles (90 without a bottom), so hero props read soft without many vertices.
 */
export function bevelBox(B: Buf, c: V, h: V, r: number, col: C, o: BoxOpts = {}) {
  r = Math.min(r, h[0] * 0.9, h[1] * 0.9, h[2] * 0.9);
  const rx = ((o.rot?.[0] ?? 0) * Math.PI) / 180, ry = ((o.rot?.[1] ?? 0) * Math.PI) / 180, rz = ((o.rot?.[2] ?? 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const turn = (v: V): V => {
    let [x, y, z] = v;
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    return [x, y, z];
  };
  const coords = (k: number) => [-h[k], -h[k] + r, h[k] - r, h[k]];
  const faces: [number, number, number, number][] = [
    // axis, sign, u axis, v axis
    [0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0],
  ];
  const cs = [-1, 1];
  for (const [ax, sg, ua, va] of faces) {
    if (o.noBottom && ax === 1 && sg < 0) continue;
    const base = B.n;
    const U = coords(ua), Vv = coords(va);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const p: V = [0, 0, 0];
        p[ax] = sg * h[ax];
        p[ua] = U[i];
        p[va] = Vv[j];
        const inner: V = [Math.max(-h[0] + r, Math.min(h[0] - r, p[0])), Math.max(-h[1] + r, Math.min(h[1] - r, p[1])), Math.max(-h[2] + r, Math.min(h[2] - r, p[2]))];
        const n = norm([p[0] - inner[0], p[1] - inner[1], p[2] - inner[2]]);
        const q: V = [inner[0] + n[0] * r, inner[1] + n[1] * r, inner[2] + n[2] * r];
        if (o.chip !== undefined && p[1] > 0) {
          const sx2 = cs[o.chip & 1], sz2 = cs[(o.chip >> 1) & 1];
          const d = Math.max(0, 1 - (Math.abs(p[0] - sx2 * h[0]) + Math.abs(p[2] - sz2 * h[2])) / (Math.min(h[0], h[2]) * 0.9));
          q[1] -= d * (o.chipD ?? h[1] * 0.8);
        }
        const tq = turn(q);
        const tn = turn(n);
        const colr = o.top && n[1] > 0.55 ? o.top : n[1] < -0.5 ? scaleC(col, 0.7) : col;
        B.v([c[0] + tq[0], c[1] + tq[1], c[2] + tq[2]], tn, colr, 0);
      }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const a = base + j * 4 + i, b = a + 1, d = a + 4, e = d + 1;
        // winding so the face points along +axis*sign
        B.tri(a, b, e);
        B.tri(a, e, d);
      }
  }
}

/** A plain box without a bottom (10 triangles): the far-detail stand-in for a bevelled one. */
export function plainBox(B: Buf, c: V, h: V, col: C, top?: C, rotY = 0) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const P = (x: number, y: number, z: number): V => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs];
  const N = (x: number, y: number, z: number): V => [x * cs + z * sn, y, -x * sn + z * cs];
  const face = (n: V, a: V, b: V, cc: V, d: V, k: C) => {
    const nn = N(...n);
    const i = B.v(P(...a), nn, k, 0), j = B.v(P(...b), nn, k, 0), l = B.v(P(...cc), nn, k, 0), m = B.v(P(...d), nn, k, 0);
    B.tri(i, j, l);
    B.tri(i, l, m);
  };
  const [x, y, z] = h;
  face([0, 1, 0], [-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z], top ?? col);
  face([0, 0, 1], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], col);
  face([0, 0, -1], [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], col);
  face([1, 0, 0], [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], col);
  face([-1, 0, 0], [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], col);
}

/** A flat strip lying on y (2 triangles), from a to b, w wide: cracks, seams, painted lines. */
export function strip(B: Buf, a: V, b: V, w: number, col: C) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const l = Math.hypot(dx, dz) || 1;
  const sx = (-dz / l) * (w / 2), sz = (dx / l) * (w / 2);
  const n: V = [0, 1, 0];
  const i = B.v([a[0] + sx, a[1], a[2] + sz], n, col, 0), j = B.v([a[0] - sx, a[1], a[2] - sz], n, col, 0);
  const k = B.v([b[0] - sx, b[1], b[2] - sz], n, col, 0), m = B.v([b[0] + sx, b[1], b[2] + sz], n, col, 0);
  B.tri(i, k, j);
  B.tri(i, m, k);
}

// ───────────── paving (3.2) ─────────────

/** Slab rectangles (x0, z0, x1, z1 in −0.5…0.5) per layout. */
const LAYOUTS: [number, number, number, number][][] = [
  [[-0.5, -0.5, 0, 0.5], [0, -0.5, 0.5, 0.5]],
  [[-0.5, -0.5, 0.5, 0], [-0.5, 0, 0.5, 0.5]],
  [[-0.5, -0.5, 0, 0], [0, -0.5, 0.5, 0], [-0.5, 0, 0, 0.5], [0, 0, 0.5, 0.5]],
  [[-0.5, -0.5, 0.5, 0], [-0.5, 0, 0, 0.5], [0, 0, 0.5, 0.5]],
  [[-0.5, -0.5, -0.12, 0.5], [-0.12, -0.5, 0.5, 0.12], [-0.12, 0.12, 0.5, 0.5]],
  [[-0.5, -0.5, 0.5, 0.5]],
];
export const PAVING_LAYOUTS = LAYOUTS.length;
/** Points along the gaps of a layout (where weeds or moss grow). */
export function pavingGaps(layout: number): [number, number][] {
  const pts: [number, number][] = [];
  for (const [x0, z0, x1, z1] of LAYOUTS[layout]) {
    if (x1 < 0.49) pts.push([x1, (z0 + z1) / 2]);
    if (z1 < 0.49) pts.push([(x0 + x1) / 2, z1]);
  }
  pts.push([0.49, 0.1], [-0.1, 0.49]); // the tile seams too
  return pts;
}

/**
 * One tile of stone paving: 1–4 bevelled slabs with gaps, height and tilt jitter, chipped corners, the odd
 * missing or broken slab (dead: more), and hairline cracks. Top of the slabs at y = 0.03 (above the tile top).
 */
export function buildPaving(layout: number, variant: number, alive: boolean, shades: string[], lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 2654 + layout * 71 + (alive ? 9 : 0));
  const gap = 0.008; // thin grout lines (owner, 18 Nov 2026: the ground should read less like a grid of tiles)
  const T = 0.05;
  for (const [x0, z0, x1, z1] of LAYOUTS[layout]) {
    const missing = R() < (alive ? 0.02 : 0.1);
    const w = (x1 - x0) / 2 - gap, d = (z1 - z0) / 2 - gap;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (missing) {
      // a hole: a few broken pieces lying in the dirt
      for (let k = 0; k < (lod > 0 ? 3 : 1); k++) plainBox(B, [cx + (R() - 0.5) * w, -0.012, cz + (R() - 0.5) * d], [0.04 + R() * 0.05, 0.015, 0.03 + R() * 0.04], hex(shades[k % shades.length]), undefined, R() * 3);
      continue;
    }
    const col = scaleC(hex(shades[Math.floor(R() * shades.length)]), 0.93 + R() * 0.12);
    const topC = mix(col, [1, 1, 1], alive ? 0.06 : 0);
    // #916: restored slabs lie flat and level (no lift or tilt per slab, which made every square read on its own)
    const jy = (R() - 0.5) * 0.012;
    const y = 0.03 - T + (alive ? 0 : jy);
    const tx = (R() - 0.5) * 3, tz = (R() - 0.5) * 3;
    const tilt: V = alive ? [0, 0, 0] : [tx, 0, tz];
    const big = w > 0.3 && d > 0.3;
    if (lod === 0) {
      // mid / far zoom: plain slabs, same layout, gaps and height jitter (10 triangles each)
      plainBox(B, [cx, y, cz], [w, T, d], col, topC);
      continue;
    }
    if (big && R() < (alive ? 0.15 : 0.35)) {
      // a broken slab: two pieces split across the middle, one sunk a little
      const along = R() < 0.5;
      const h1: V = along ? [w / 2 - gap / 2, T, d] : [w, T, d / 2 - gap / 2];
      const o1: V = along ? [-w / 2, 0, 0] : [0, 0, -d / 2];
      bevelBox(B, [cx + o1[0], y, cz + o1[2]], h1, 0.012, col, { top: topC, noBottom: true, rot: tilt });
      bevelBox(B, [cx - o1[0], y - 0.01, cz - o1[2]], h1, 0.012, scaleC(col, 0.95), { top: scaleC(topC, 0.95), noBottom: true, rot: [-tilt[0] * 2, 0, -tilt[2] * 2] });
      continue;
    }
    const chip = R() < (alive ? 0.2 : 0.45) ? Math.floor(R() * 4) : undefined;
    bevelBox(B, [cx, y, cz], [w, T, d], 0.014, col, { top: topC, noBottom: true, rot: tilt, chip, chipD: 0.03 });
    // hairline cracks (thin dark strips just above the top), more on dead stone
    if (lod > 0 && R() < (alive ? 0.25 : 0.6)) {
      let px = cx + (R() - 0.5) * w, pz = cz - d * 0.9;
      const crack = scaleC(col, 0.45);
      for (let k = 0; k < 3; k++) {
        const nx = Math.max(cx - w * 0.9, Math.min(cx + w * 0.9, px + (R() - 0.5) * w * 0.7));
        const nz = pz + d * 0.6;
        strip(B, [px, y + T + 0.002, pz], [nx, y + T + 0.002, nz], 0.007, crack);
        px = nx;
        pz = nz;
      }
    }
  }
  return B.done();
}

// ───────────── planters (3.9) ─────────────

const CREAM: C = hex(PALETTE.stoneCream);
const CREAM_TOP: C = hex(PALETTE.stoneCreamTop);
const STONE_DEAD: C = hex(PALETTE.stoneDead);
const SOIL: C = hex(PALETTE.soilDark);
const SOIL_DRY: C = hex(PALETTE.soilDry);

/** A raised stone bed `w` × `d` tiles, rim top at y ≈ 0.2; soil inside. Dead: cracked, chipped, dry soil. */
export function buildPlanter(w: number, d: number, alive: boolean, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 991 + Math.round(w * 100) + Math.round(d * 1000) + (alive ? 1 : 0));
  const H = 0.1;
  const t = 0.04;
  const col = alive ? CREAM : STONE_DEAD;
  const top = alive ? CREAM_TOP : scaleC(STONE_DEAD, 1.05);
  const r = lod > 0 ? 0.015 : 0.004;
  const walls: [V, V][] = [
    [[0, H, -d / 2 + t], [w / 2, H, t]],
    [[0, H, d / 2 - t], [w / 2, H, t]],
    [[-w / 2 + t, H, 0], [t, H, d / 2 - 2 * t]],
    [[w / 2 - t, H, 0], [t, H, d / 2 - 2 * t]],
  ];
  walls.forEach(([c, h], i) => bevelBox(B, c, h, r, col, { top, noBottom: true, chip: !alive && i === variant % 4 ? variant % 4 : undefined, chipD: 0.05 }));
  // coping: a slightly wider cap all round (alive only: dead ones lost theirs)
  if (alive && lod > 0)
    for (const [c, h] of walls) bevelBox(B, [c[0], H * 2 + 0.008, c[2]], [h[0] + 0.006, 0.014, h[2] + 0.006], 0.008, CREAM_TOP, { noBottom: true });
  bevelBox(B, [0, H * 1.65, 0], [w / 2 - t * 1.6, 0.02, d / 2 - t * 1.6], 0.01, alive ? SOIL : SOIL_DRY, { noBottom: true });
  if (!alive && lod > 0)
    for (let k = 0; k < 2; k++) {
      const x = (R() - 0.5) * w * 0.8;
      strip(B, [x, H * 2 + 0.002, -d / 2], [x + (R() - 0.5) * 0.06, H * 2 + 0.002, -d / 2 + t * 2], 0.006, scaleC(STONE_DEAD, 0.5));
    }
  return B.done();
}

// ───────────── railings (3.10) ─────────────

export type RailKind = 'pipe' | 'balustrade' | 'parapet';
const RUST: C = hex(PALETTE.railRust);
const COPPER: C = hex(PALETTE.railCopper);

/** The park's openwork sun rail. All relief fits inside the original stone
 * plinth and handrail, including at the ends of runs beside gates. */
function sunRail(B: Buf, alive: boolean, variant: number, broken: boolean, lod: Lod) {
  const stone = alive ? CREAM : STONE_DEAD;
  const light = alive ? CREAM_TOP : scaleC(stone, 1.05);
  const enamel = hex(alive ? PALETTE.railJade : PALETTE.railPatina);
  const gold = hex(alive ? PALETTE.railGold : PALETTE.goldDull);
  const glint = alive ? hex(PALETTE.lampGlow) : COPPER;
  const bronze = alive ? COPPER : RUST;
  const detail = lod > 0;
  const end = broken ? 0.6 : 1;

  // A stepped limestone sill and a rounded enamel grip with a brass reveal.
  bevelBox(B, [0.5, 0.021, 0], [0.5, 0.021, 0.06], 0.01, stone, { top: light, noBottom: true });
  plainBox(B, [0.5, 0.048, 0], [0.5, 0.006, 0.05], bronze, gold);
  plainBox(B, [end / 2, 0.291, 0], [end / 2, 0.007, 0.044], gold, bronze);
  // A continuous grip. Round only the long edges, so successive
  // sections join without seams, and close the ends exposed by a gate.
  if (detail) {
    const profile = [[-0.044, 0.297], [0.044, 0.297], [0.054, 0.307], [0.054, 0.325],
      [0.044, 0.335], [-0.044, 0.335], [-0.054, 0.325], [-0.054, 0.307]];
    const base = B.n;
    for (const [z, y] of profile) {
      const n = norm([0, (y - 0.316) / 0.019, z / 0.054]);
      const tint = scaleC(enamel, 1.05 + n[1] * 0.65);
      B.v([0, y, z], n, tint, 0);
      B.v([end, y, z], n, tint, 0);
    }
    for (let i = 0; i < profile.length; i++) {
      const j = base + 2 * i, k = base + 2 * ((i + 1) % profile.length);
      B.tri(j, j + 1, k);
      B.tri(k, j + 1, k + 1);
      if (i > 0 && i < profile.length - 1) {
        B.tri(base, j, k);
        B.tri(base + 1, k + 1, j + 1);
      }
    }
  } else plainBox(B, [end / 2, 0.316, 0], [end / 2, 0.019, 0.054], enamel);

  // Turned piers with brass collars. Keep the fractured end standing on its own.
  for (const x of [0.079, 0.921]) {
    const heights = detail ? [0.054, 0.075, 0.086, 0.115, 0.237, 0.263, 0.284] : [0.054, 0.16, 0.284];
    const radii = detail ? [0.048, 0.048, 0.038, 0.027, 0.024, 0.042, 0.042] : [0.044, 0.024, 0.042];
    tube(B, heights.map(y => [x, y, 0]), radii, detail ? 6 : 4,
      detail ? [stone, light, gold, stone, light, gold, bronze] : [stone, light, gold],
      heights.map(() => 0), broken && x > end);
  }

  // Two mirrored leaves spring from the base of the sun. Curved outer ribs
  // meet the tips of the inner ones, leaving a window through each leaf.
  for (const sign of [-1, 1]) {
    const rib = (profile: [number, number, number][], colour: C) => {
      const path: V[] = profile.map(([x, y]) => [0.5 + sign * x, y, 0]);
      tube(B, path, profile.map(p => p[2]), 4, path.map(() => colour), path.map(() => 0), false);
    };
    const tip: [number, number, number] = [0.35, broken && sign > 0 ? 0.19 : 0.286, 0.012];
    rib([[0.015, 0.05, 0.016], [0.18, 0.08, 0.016], [0.28, 0.15, 0.012], tip], enamel);
    if (!detail) continue;
    rib([[0.045, 0.06, 0.012], [0.105, 0.164, 0.012], [0.18, 0.217, 0.01], [0.26, 0.247, 0.009], tip], gold);
    rib([[0.075, 0.064, 0.009], [0.2, 0.15, 0.008], [0.26, 0.247, 0.004]], bronze);
    rib([[0.417, 0.12, 0.012], [0.35, 0.122, 0.01], [0.28, 0.15, 0.01]], enamel);
  }

  // Two-sided sun brooch. The coloured glass goes dull on unrestored spans.
  const y = 0.118;
  const core = alive ? hex(variant ? PALETTE.railAmber : PALETTE.railGold) : enamel;
  if (broken) return;
  if (!detail) {
    plate(B, [0.5, y, 0], 0.067, [0, 0, 1], gold, 0, 8);
    return;
  }
  tube(B, [[0.5, y, -0.021], [0.5, y, -0.012], [0.5, y, 0.012], [0.5, y, 0.021]],
    [0.042, 0.064, 0.064, 0.042], 12, [enamel, gold, gold, enamel], [0, 0, 0, 0], false);
  for (const s of [-1, 1]) {
    const centre = B.v([0.5, y, s * 0.035], [0, 0, s], glint, 0);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const x = Math.cos(a), dy = Math.sin(a);
      B.v([0.5 + 0.042 * x, y + 0.042 * dy, s * 0.021], norm([x, dy, s]), core, 0);
      const j = centre + i + 1, k = centre + (i + 1) % 12 + 1;
      B.tri(centre, s > 0 ? j : k, s > 0 ? k : j);
    }
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.37;
    const dir: V = [Math.sin(a), Math.cos(a), 0];
    card(B, [0.5 + dir[0] * 0.061, y + dir[1] * 0.061, 0], dir, [0, 0, 1],
      i === 0 ? 0.108 : Math.abs(i) === 1 ? 0.065 : 0.04, 0.024, gold, glint, 0, 0, 0.45, 0.35);
  }
}

/** One tile of edge treatment along +x (0…1) at z = 0, standing on y = 0. `broken` drops a section (dead edges). */
export function buildRail(kind: RailKind, alive: boolean, variant: number, broken: boolean, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 37 + (alive ? 5 : 0) + (broken ? 11 : 0) + kind.length * 101);
  const sides = lod > 0 ? 6 : 4;
  if (kind === 'pipe') {
    const col = alive ? COPPER : RUST;
    const H = 0.34;
    for (const x of [0.02, 0.98]) {
      tube(B, [[x, 0, 0], [x, H + 0.01, 0]], [0.016, 0.014], sides, [scaleC(col, 0.8), col], [0, 0], false);
      if (lod > 0) puff(B, { c: [x, H + 0.02, 0], r: [0.02, 0.016, 0.02], base: alive ? hex(PALETTE.gold) : scaleC(RUST, 0.9), light: hex(PALETTE.lampGlow), dark: scaleC(col, 0.6), flex: 0, seed: 1, detail: 0, lump: 0 });
    }
    const end = broken ? 0.45 + R() * 0.2 : 1;
    tube(B, [[0, H, 0], [end, H - (broken ? 0.02 : 0), 0]], [0.013, 0.013], sides, [col, col], [0, 0], false);
    if (broken) tube(B, [[end, H - 0.02, 0], [end + 0.12, H - 0.16, 0.06]], [0.012, 0.011], sides, [col, scaleC(col, 0.8)], [0, 0], false);
    else tube(B, [[0, H * 0.5, 0], [1, H * 0.5, 0]], [0.009, 0.009], sides, [scaleC(col, 0.9), scaleC(col, 0.9)], [0, 0], false);
  } else if (kind === 'balustrade') {
    sunRail(B, alive, variant, broken, lod);
  } else {
    const col = hex(PALETTE.parapetWall[alive ? 0 : 1]);
    const top = alive ? CREAM_TOP : hex(PALETTE.parapetWall[2]);
    bevelBox(B, [0.5, 0.12, 0], [0.5, 0.12, 0.06], 0.012, col, { top, noBottom: true, chip: broken ? 3 : undefined, chipD: 0.1 });
    bevelBox(B, [0.5, 0.25, 0], [0.51, 0.018, 0.08], 0.012, top, { chip: broken ? 1 : undefined, chipD: 0.03 });
  }
  return B.done();
}

// ───────────── edge clutter (3.11) ─────────────

export type ClutterKind = 'ac' | 'pipes' | 'crate' | 'bricks' | 'rubble' | 'vent' | 'block' | 'pot' | 'lantern' | 'niche' | 'mural';
/** Dead ground gets debris; restored ground tidier, decorative props. */
export const CLUTTER_DEAD: ClutterKind[] = ['rubble', 'bricks', 'crate', 'pot', 'ac', 'pipes', 'vent', 'block'];
export const CLUTTER_ALIVE: ClutterKind[] = ['lantern', 'pot', 'crate', 'block', 'ac', 'pipes', 'vent', 'niche'];
const WOOD: C = hex(PALETTE.woodPlank);
const TERRACOTTA: C = hex(PALETTE.terracotta);

/** One clutter prop, standing at the origin, facing +z (its "front", away from a wall at −z). */
export function buildClutter(kind: ClutterKind, alive: boolean, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 523 + kind.length * 17 + (alive ? 3 : 0));
  const r = lod > 0 ? 0.012 : 0.004;
  switch (kind) {
    case 'ac': {
      const col = hex(PALETTE.acUnit[alive ? 0 : 1]);
      bevelBox(B, [0, 0.1, 0], [0.13, 0.1, 0.08], r, col, { noBottom: true });
      plate(B, [0.04, 0.1, 0.082], 0.065, [0, 0, 1], hex(PALETTE.grille), 0, 10);
      if (lod > 0) {
        for (let k = -2; k <= 2; k++) plainBox(B, [0.04, 0.1 + k * 0.024, 0.086], [0.066 - Math.abs(k) * 0.01, 0.003, 0.003], scaleC(col, 0.8));
        for (let k = 0; k < 4; k++) plainBox(B, [-0.09, 0.05 + k * 0.035, 0.082], [0.025, 0.004, 0.004], scaleC(col, 0.7));
      }
      break;
    }
    case 'pipes': {
      const col = alive ? COPPER : RUST;
      const x = (R() - 0.5) * 0.1;
      tube(B, [[x, 0, -0.04], [x, 0.36, -0.04], [x + 0.03, 0.42, -0.04], [x + 0.16, 0.42, -0.04]], [0.022, 0.022, 0.022, 0.022], lod > 0 ? 6 : 4, [col, col, col, col], [0, 0, 0, 0], true);
      if (lod > 0) for (const y of [0.12, 0.3]) bevelBox(B, [x, y, -0.04], [0.03, 0.01, 0.03], 0.004, scaleC(col, 0.7));
      break;
    }
    case 'crate': {
      const n = alive ? 1 + Math.floor(R() * 2) : 1;
      for (let k = 0; k < n; k++) {
        const s = 0.08 + R() * 0.03;
        const c: V = [k * 0.05, s + k * 2 * s * 0.98, k * 0.02];
        const col = alive ? scaleC(WOOD, 0.95 + R() * 0.1) : hex(PALETTE.woodDead);
        bevelBox(B, c, [s, s, s], r, col, { rot: [0, (R() - 0.5) * 30, alive ? 0 : 8], noBottom: k === 0 });
        if (lod > 0) for (const dy of [-0.5, 0.5]) plainBox(B, add(c, [0, dy * s, s + 0.002]), [s * 0.98, 0.008, 0.004], scaleC(col, 0.7));
      }
      break;
    }
    case 'bricks': {
      for (let k = 0; k < (lod > 0 ? 7 : 3); k++) {
        const row = Math.floor(k / 3);
        bevelBox(B, [((k % 3) - 1) * 0.07 + row * 0.03, 0.02 + row * 0.04, (R() - 0.5) * 0.04], [0.032, 0.018, 0.016], 0.005, hex(PALETTE.bricks[k % PALETTE.bricks.length]), { rot: [0, (R() - 0.5) * 30, 0] });
      }
      break;
    }
    case 'rubble': {
      for (let k = 0; k < (lod > 0 ? 6 : 3); k++) {
        const a = R() * Math.PI * 2, d = R() * 0.1;
        puff(B, { c: [Math.cos(a) * d, 0.015, Math.sin(a) * d], r: [0.03 + R() * 0.03, 0.02 + R() * 0.02, 0.03 + R() * 0.03], base: hex(PALETTE.rubble[k % 3]), light: hex(PALETTE.rubble[3]), dark: hex(PALETTE.rubble[4]), flex: 0, seed: k, detail: 0, lump: 0.4 });
      }
      break;
    }
    case 'vent': {
      const col = hex(PALETTE.ventMetal[alive ? 0 : 1]);
      bevelBox(B, [0, 0.07, 0], [0.09, 0.07, 0.09], r, col, { noBottom: true });
      bevelBox(B, [0, 0.15, 0], [0.11, 0.012, 0.11], r, scaleC(col, 0.9));
      if (lod > 0) for (let k = -1; k <= 1; k++) plainBox(B, [0, 0.07 + k * 0.03, 0.092], [0.07, 0.004, 0.004], scaleC(col, 0.6));
      break;
    }
    case 'block': {
      const col = hex(PALETTE.stoneBlock[alive ? 0 : 1]);
      bevelBox(B, [0, 0.07, 0], [0.12, 0.07, 0.09], r * 1.5, col, { noBottom: true, rot: [0, (R() - 0.5) * 40, 0], chip: alive ? undefined : 2 });
      if (alive && lod > 0) puff(B, { c: [0.02, 0.14, 0], r: [0.1, 0.018, 0.07], base: hex(PALETTE.moss), light: hex(PALETTE.mossLight), dark: hex(PALETTE.mossDark), flex: 0, seed: 3, detail: 1, lump: 0.4 });
      break;
    }
    case 'pot': {
      const col = alive ? TERRACOTTA : hex(PALETTE.terracottaDead);
      if (alive) {
        tube(B, [[0, 0, 0], [0, 0.06, 0], [0, 0.11, 0]], [0.045, 0.055, 0.065], lod > 0 ? 8 : 5, [scaleC(col, 0.85), col, col], [0, 0, 0], false);
        plate(B, [0, 0.1, 0], 0.058, [0, 1, 0], SOIL, 0, 8);
      } else {
        // a broken pot on its side, with shards
        tube(B, [[0, 0.05, 0], [0.06, 0.05, 0.02], [0.1, 0.055, 0.03]], [0.045, 0.055, 0.06], 6, [col, col, scaleC(col, 0.8)], [0, 0, 0], false);
        for (let k = 0; k < 3; k++) plainBox(B, [0.13 + R() * 0.06, 0.006, (R() - 0.5) * 0.1], [0.02, 0.004, 0.015], col, undefined, R() * 1.5);
      }
      break;
    }
    case 'lantern': {
      const metal = hex(PALETTE.lanternMetal);
      tube(B, [[0, 0, 0], [0, 0.42, 0]], [0.012, 0.01], 5, [metal, metal], [0, 0], false);
      bevelBox(B, [0, 0.47, 0], [0.035, 0.045, 0.035], 0.006, hex(PALETTE.lampGlow));
      bevelBox(B, [0, 0.525, 0], [0.045, 0.01, 0.045], 0.005, hex(PALETTE.brass));
      bevelBox(B, [0, 0.42, 0], [0.04, 0.006, 0.04], 0.004, hex(PALETTE.brass));
      break;
    }
    case 'niche': {
      // a wall niche with a little vase of flowers (E23.12.3: never a cat, which would give the Lucky Cats away)
      const col = alive ? CREAM : STONE_DEAD;
      bevelBox(B, [0, 0.16, -0.04], [0.12, 0.16, 0.04], r, col, { noBottom: true });
      plainBox(B, [0, 0.17, 0.005], [0.08, 0.1, 0.004], scaleC(col, 0.55));
      if (alive) {
        puff(B, { c: [0, 0.12, 0.03], r: [0.03, 0.04, 0.03], base: hex(PALETTE.brass), light: [1, 1, 1], dark: scaleC(hex(PALETTE.brass), 0.7), flex: 0, seed: 1, detail: 1, lump: 0 });
        puff(B, { c: [0, 0.19, 0.03], r: [0.04, 0.03, 0.035], base: hex(PALETTE.flowers.pink), light: [1, 1, 1], dark: scaleC(hex(PALETTE.flowers.pink), 0.7), flex: 0, seed: 2, detail: 1, lump: 0.2 });
      }
      break;
    }
    case 'mural': {
      // a painted leaf mural: flat leaves just off the wall (at −z), pale greens and gold
      const cols = PALETTE.mural.map((c) => hex(c));
      for (let k = 0; k < 5; k++) {
        const a = -0.6 + k * 0.3 + (R() - 0.5) * 0.2;
        card(B, [0, 0.15, -0.075], norm([Math.sin(a), Math.cos(a), 0]), [0, 0, 1], 0.12 + R() * 0.05, 0.07, cols[k % 4], mix(cols[k % 4], [1, 1, 1], 0.2), 0, 0, 0.45, 0);
      }
      break;
    }
  }
  return B.done();
}

// ───────────── caches ─────────────

const cache = new Map<string, TreeGeo>();
/** A non-negative modulo: variants come from world coordinates, which go negative in the city. */
const pmod = (v: number, n: number) => ((Math.floor(v) % n) + n) % n;
const get = (key: string, make: () => TreeGeo) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
export const PROP_VARIANTS = 4;
export const pavingGeo = (layout: number, variant: number, alive: boolean, shades: string[], lod: Lod) =>
  get(`p|${layout}|${pmod(variant, PROP_VARIANTS)}|${alive}|${shades[0]}|${lod}`, () => buildPaving(layout, pmod(variant, PROP_VARIANTS), alive, shades, lod));
export const planterGeo = (w: number, d: number, alive: boolean, variant: number, lod: Lod) => get(`pl|${w}|${d}|${alive}|${pmod(variant, PROP_VARIANTS)}|${lod}`, () => buildPlanter(w, d, alive, pmod(variant, PROP_VARIANTS), lod));
export const railGeo = (kind: RailKind, alive: boolean, variant: number, broken: boolean, lod: Lod) => get(`r|${kind}|${alive}|${pmod(variant, 2)}|${broken}|${lod}`, () => buildRail(kind, alive, pmod(variant, 2), broken, lod));
export const clutterGeo = (kind: ClutterKind, alive: boolean, variant: number, lod: Lod) => get(`c|${kind}|${alive}|${pmod(variant, PROP_VARIANTS)}|${lod}`, () => buildClutter(kind, alive, pmod(variant, PROP_VARIANTS), lod));
