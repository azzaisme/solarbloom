import { islandTones as tones } from './Palette';
import { bevelBox } from './Props';
import { puff, plate, Buf, add, cross, hex, mul, norm, scaleC, sub, tube, type TreeGeo, type V } from './TreeGen';

// Broken hardware in local tile space. Stamp the whole heap into the existing
// solid batch, including during depletion. No loose entities or physics bodies.
const iron = tones.slate8,
  edge = tones.slate25,
  copper = tones.clay33,
  brass = tones.sand22,
  dark = tones.slate1;
const up: V = [0, 1, 0];
const tau = 2 * Math.PI;
const radial = (a: number): V => [Math.cos(a), 0, Math.sin(a)];

function rod(b: Buf, p: V, q: V, radius: number, colour: string, sides = 10) {
  const c = hex(colour);
  tube(b, [p, q], [radius, radius], sides, [scaleC(c, 0.63), c], [0, 0], false);
}

// Closed, hollow sections with rolled lips. Keeping the bore open makes
// pipes, washers and gear hubs legible at walking height.
function sleeve(b: Buf, p: V, q: V, r: number, bore: number, colour: string, sides = 16) {
  const axis = norm(sub(q, p)),
    u = norm(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : up)),
    v = cross(axis, u);
  const c = hex(colour),
    lip = Math.min((r - bore) * 0.28, 0.008);
  const section: [V, number, number, number, number][] = [
    [p, bore, 0, -1, 0.48],
    [p, r - lip, 0, -1, 0.85],
    [add(p, mul(axis, lip)), r, 1, 0, 0.72],
    [add(q, mul(axis, -lip)), r, 1, 0, 1],
    [q, r - lip, 0, 1, 1.35],
    [q, bore, 0, 1, 1.05],
    [add(q, mul(axis, -lip)), bore, -1, 0, 0.18],
    [p, bore, -1, 0, 0.16],
  ];
  const base = b.n;
  for (const [center, radius, out, end, shade] of section) {
    for (let i = 0; i < sides; i++) {
      const a = (i * tau) / sides,
        d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
      b.v(add(center, mul(d, radius)), add(mul(d, out), mul(axis, end)), scaleC(c, shade), 0);
    }
  }
  for (let j = 0; j < section.length - 1; j++)
    for (let i = 0; i < sides; i++) {
      const a = base + j * sides + i,
        next = base + j * sides + ((i + 1) % sides);
      b.tri(a, next, a + sides);
      b.tri(next, next + sides, a + sides);
    }
}

// Worn angle-cut ends and a lighter bevel along the top edge.
function bar(b: Buf, p: V, q: V, width: number, height: number, colour: string) {
  const along = norm(sub(q, p)),
    side = norm(cross(along, up)),
    top = cross(side, along);
  const c = hex(colour),
    w = width / 2,
    h = height / 2,
    k = Math.min(w, h) * 0.35;
  const points = [
    [-w, -h],
    [w, -h],
    [w, h - k],
    [w - k, h],
    [-w + k, h],
    [-w, h - k],
  ];
  const corners = points.map(([x, y]) => add(mul(side, x), mul(top, y)));
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i],
      d = corners[(i + 1) % corners.length];
    const n = norm(cross(along, sub(d, a)));
    const j = b.n;
    for (const point of [add(p, a), add(p, d), add(q, d), add(q, a)])
      b.v(point, n, scaleC(c, i === 2 || i === 4 ? 1.35 : i === 3 ? 1 : 0.67), 0);
    b.tri(j, j + 2, j + 1);
    b.tri(j, j + 3, j + 2);
  }
  for (const sign of [-1, 1]) {
    const j = b.n;
    for (const offset of corners) b.v(add(sign === 1 ? q : p, offset), mul(along, sign), scaleC(c, 0.83), 0);
    for (let i = 1; i < corners.length - 1; i++) b.tri(j, j + i + (sign === -1 ? 0 : 1), j + i + (sign === -1 ? 1 : 0));
  }
}

function gear(b: Buf, p: V, r: number, colour: string) {
  const ring = (outer: number, inner: number, h: number) =>
    sleeve(b, p, add(p, [0, h * r, 0]), outer * r, inner * r, colour, 24);
  ring(0.87, 0.65, 0.22);
  ring(0.32, 0.15, 0.34);
  for (let i = 0; i < 12; i++) {
    const dir = radial((i * tau) / 12);
    const at = (d: number) => add(p, add(mul(dir, d * r), [0, 0.11 * r, 0]));
    bar(b, at(0.8), at(1), 0.22 * r, 0.2 * r, colour);
    if (i % 2 === 0) bar(b, at(0.29), at(0.7), 0.14 * r, 0.15 * r, colour);
  }
}

function scrap(b: Buf) {
  // A cracked motor casing on bent runners, stripped of its armature.
  for (const s of [-1, 1]) {
    bar(b, [-0.31, 0.044, s * 0.135], [0.24, 0.051, s * 0.154], 0.11, 0.08, iron);
    bar(b, [-0.31, 0.085, s * 0.135], [0.24, 0.092, s * 0.154], 0.063, 0.02, edge);
  }
  const axis = norm([0.34, 0.1, 1]),
    hub: V = [-0.054, 0.213, -0.065];
  const at = (t: number) => add(hub, mul(axis, t));
  sleeve(b, at(-0.135), at(0.142), 0.154, 0.108, tones.lagoon4, 24);
  for (let i = 0; i < 5; i++) {
    const t = -0.128 + 0.047 * i;
    sleeve(b, at(t), at(t + 0.021), 0.163, 0.149, i === 1 ? copper : iron, 20);
  }
  sleeve(b, at(0.102), at(0.15), 0.175, 0.111, copper, 24);
  sleeve(b, at(0.12), at(0.158), 0.12, 0.098, brass);
  sleeve(b, at(-0.08), at(0.167), 0.054, 0.031, iron);
  sleeve(b, at(0.018), at(0.047), 0.114, 0.049, dark);
  sleeve(b, at(0.155), at(0.18), 0.042, 0.025, edge, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const offset = add(
      mul(norm(cross(up, axis)), 0.144 * Math.cos(a)),
      mul(norm(cross(axis, cross(up, axis))), 0.144 * Math.sin(a)),
    );
    sleeve(b, add(at(0.143), offset), add(at(0.163), offset), 0.014, 0.006, edge, 6);
  }
  // Torn coils still attached to the back, with bare copper tips.
  for (let i = 0; i < 3; i++) {
    const pts: V[] = [];
    for (let j = 0; j <= 12; j++) {
      const a = (j * Math.PI) / 12;
      pts.push([
        -0.088 + 0.117 * Math.cos(a),
        0.245 + (0.154 + i * 0.024) * Math.sin(a),
        -0.11 + 0.042 * i + 0.043 * Math.sin(a * 2),
      ]);
    }
    tube(
      b,
      pts,
      pts.map(() => 0.014),
      7,
      pts.map(() => hex(i === 1 ? dark : copper)),
      pts.map(() => 0),
    );
  }
  sleeve(b, [0.099, 0.063, -0.28], [0.303, 0.076, 0.103], 0.064, 0.042, copper);
  sleeve(b, [0.286, 0.075, 0.069], [0.311, 0.076, 0.12], 0.074, 0.045, brass);
  sleeve(b, [-0.32, 0.049, -0.15], [-0.19, 0.052, 0.202], 0.048, 0.032, iron);
  rod(b, [-0.275, 0.028, -0.22], [-0.35, 0.028, 0.038], 0.025, copper);
  // A torn vent leans against the casing. Its bent louvres still hold a few rivets.
  for (let i = 0; i < 5; i++) {
    const x = -0.333 + i * 0.035;
    bar(b, [x, 0.031, 0.166], [x + 0.014, 0.236 - i * 0.019, -0.088], 0.037, 0.018, i % 2 ? tones.slate12 : tones.slate24);
  }
  bar(b, [-0.347, 0.06, 0.15], [-0.18, 0.06, 0.15], 0.031, 0.021, copper);
  bar(b, [0.203, 0.042, -0.214], [0.116, 0.255, -0.128], 0.138, 0.04, tones.clay28);
  bar(b, [0.133, 0.232, -0.14], [0.06, 0.317, -0.103], 0.138, 0.023, tones.cedar47);
  gear(b, [0.059, 0.003, 0.249], 0.128, brass);
  bar(b, [-0.28, 0.035, 0.205], [-0.13, 0.035, 0.298], 0.112, 0.067, tones.clay24);
  for (const [x, z] of [
    [0.257, 0.166],
    [-0.092, 0.268],
    [0.29, -0.117],
    [-0.317, 0.106],
  ]) {
    sleeve(b, [x, 0.002, z], [x, 0.032, z], 0.034, 0.016, iron, 6);
  }
}

const cache = new Map<string, TreeGeo>();
/** All the resource silhouettes survive low-model mode and asset loading.
 * Authored meshes take precedence except for the old floating rubble. */
export function salvageGeo(model: string): TreeGeo {
  const hit = cache.get(model);
  if (hit) return hit;
  const b = new Buf();
  switch (model) {
    case 'salvage-gears':
      gear(b, [-0.135, 0.002, 0.055], 0.215, brass);
      gear(b, [0.172, 0.002, -0.103], 0.143, copper);
      sleeve(b, [0.17, 0.002, 0.18], [0.17, 0.07, 0.18], 0.095, 0.055, iron, 8);
      break;
    case 'salvage-copper':
      for (const [x, y] of [
        [-0.098, 0.09],
        [0.098, 0.09],
        [0, 0.235],
      ]) {
        sleeve(b, [x, y, -0.29], [x, y, 0.29], 0.09, 0.068, copper);
        for (const z of [-0.26, 0.227]) sleeve(b, [x, y, z], [x, y, z + 0.035], 0.098, 0.087, brass);
      }
      break;
    case 'salvage-glass':
      for (let i = 0; i < 4; i++) {
        bevelBox(b, [0, 0.022 + 0.044 * i, 0], [0.263, 0.022, 0.19], 0.009, hex(i % 2 ? tones.lagoon8 : tones.lagoon9), {
          rot: [0, i * 12, 0],
          top: hex(tones.jade3),
          chip: i,
          chipD: 0.056,
        });
      }
      bar(b, [-0.27, 0.188, 0.06], [0.28, 0.188, 0.06], 0.04, 0.025, brass);
      break;
    case 'salvage-driftwood':
      for (const [x, y] of [
        [-0.12, 0.102],
        [0.1, 0.102],
        [-0.025, 0.256],
      ]) {
        const start: V = [x, y, -0.31],
          end: V = [x + 0.025, y, 0.28 + x * 0.53];
        rod(b, start, end, 0.103, tones.clay26);
        for (const [p, dir] of [
          [start, -1],
          [end, 1],
        ] as const) {
          const n = mul(norm(sub(end, start)), dir);
          plate(b, p, 0.101, n, hex(tones.oak56), 0, 12);
          plate(b, add(p, mul(n, 0.002)), 0.056, n, hex(tones.oak29), 0, 12);
        }
      }
      break;
    case 'stump':
    case 'broken-pot':
    case 'salvage-clay': {
      const timber = model === 'stump';
      sleeve(b, [0, 0, 0], [0, 0.204, 0], 0.19, 0.15, timber ? tones.cedar7 : tones.clay29);
      sleeve(b, [0, 0.19, 0], [0, 0.24, 0], 0.213, 0.149, timber ? tones.sand17 : tones.cedar55);
      plate(b, [0, 0.178, 0], 0.155, up, hex(timber ? tones.oak27 : tones.clay3), 0, 16);
      if (model === 'salvage-clay') {
        for (let i = 0; i < 4; i++)
          bevelBox(b, [i * 0.082 - 0.12, 0.205, 0.015], [0.042, 0.04, 0.08], 0.02, hex(tones.clay37), { chip: i });
        bar(b, [-0.19, 0.04, 0.19], [0.11, 0.04, 0.258], 0.093, 0.08, tones.clay31);
      } else {
        for (let i = 0; i < 7; i++) {
          const end = add(mul(radial(i * 2.4), 0.09), [0, 0.24 + 0.06 * (i % 2), 0]);
          rod(b, [0, 0.17, 0], end, 0.012, tones.leaf12, 6);
          plate(b, end, 0.045, up, hex(tones.moss26), 0, 8);
        }
      }
      break;
    }
    case 'salvage-sunstone':
      for (let i = -1; i <= 1; i++) {
        const end: V = [0.196 * i, 0.4 - Math.abs(i) * 0.19, i === 0 ? -0.04 : 0.06];
        tube(
          b,
          [[0.124 * i, 0, 0], end, add(end, [0.032 * i, 0.128, 0])],
          [0.107, 0.09, 0.002],
          6,
          [hex(tones.clay30), hex(tones.honey8), hex(tones.straw4)],
          [0, 0, 0],
        );
      }
      break;
    case 'crate':
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.089;
        bar(b, [x, 0.15, -0.17], [x, 0.15, 0.17], 0.086, 0.3, i % 2 ? tones.cedar41 : tones.clay22);
      }
      for (const x of [-0.15, 0.15]) {
        bar(b, [x, 0.302, -0.18], [x, 0.302, 0.18], 0.035, 0.023, iron);
        for (const z of [-0.179, 0.179]) bar(b, [x - 0.018, 0.15, z], [x + 0.018, 0.15, z], 0.018, 0.3, iron);
      }
      break;
    case 'stone-block':
      bevelBox(b, [0, 0.118, 0], [0.25, 0.118, 0.182], 0.018, hex(tones.slate23), { chip: 2, chipD: 0.09 });
      sleeve(b, [0.09, 0.1, 0], [0.14, 0.35, 0], 0.038, 0.02, copper);
      sleeve(b, [-0.08, 0.1, 0], [-0.16, 0.31, 0], 0.038, 0.02, iron);
      break;
    default:
      scrap(b);
  }
  const mesh = b.done();
  cache.set(model, mesh);
  return mesh;
}

// A single loose part, modelled around its tumbling pivot.
export function loosePart(kind: string, colour: string): TreeGeo {
  const b = new Buf();
  const blob = (c: V, r: V, tint: string, lump = 0.04) => {
    const base = hex(tint);
    puff(b, { c, r, base, light: scaleC(base, 1.22), dark: scaleC(base, 0.62), seed: 42, detail: 2, lump, flex: 0 });
  };
  switch (kind) {
    case 'gears':
      gear(b, [0, -0.026, 0], 0.15, tones.honey20);
      break;
    case 'wire':
      for (let i = -2; i <= 2; i++) {
        const y = i * 0.021;
        sleeve(b, [0, y, 0], [0, y + 0.02, 0], 0.108, 0.074, i % 2 ? copper : tones.oak59, 24);
      }
      for (const x of [-0.09, 0.09]) bevelBox(b, [x, 0.01, 0], [0.024, 0.061, 0.016], 0.005, hex(dark));
      break;
    case 'batteryCell':
      sleeve(b, [0, -0.119, 0], [0, 0.119, 0], 0.074, 0.03, colour);
      for (const y of [-0.127, 0.113]) sleeve(b, [0, y, 0], [0, y + 0.015, 0], 0.079, 0.023, brass);
      rod(b, [0, -0.127, 0], [0, 0.14, 0], 0.024, iron);
      break;
    case 'motor':
      sleeve(b, [-0.098, 0, 0], [0.098, 0, 0], 0.095, 0.033, iron);
      rod(b, [-0.116, 0, 0], [0.145, 0, 0], 0.033, edge);
      for (const x of [-0.088, 0.061]) sleeve(b, [x, 0, 0], [x + 0.027, 0, 0], 0.102, 0.094, copper);
      break;
    case 'sunCell':
      bevelBox(b, [0, 0, 0], [0.141, 0.025, 0.098], 0.01, hex(brass));
      for (const x of [-0.086, 0, 0.086])
        for (const z of [-0.043, 0.043]) bevelBox(b, [x, 0.025, z], [0.04, 0.005, 0.04], 0.003, hex(tones.sky3));
      break;
    case 'pipe':
    case 'copper':
      sleeve(b, [-0.132, 0, 0], [0.132, 0, 0], 0.059, 0.043, tones.clay38);
      for (const s of [-1, 1]) sleeve(b, [s * 0.106 - 0.018, 0, 0], [s * 0.106 + 0.018, 0, 0], 0.074, 0.058, tones.honey30);
      break;
    case 'steel':
      sleeve(b, [0, -0.055, 0], [0, 0.055, 0], 0.132, 0.052, tones.sky7, 6);
      sleeve(b, [0, 0.054, 0], [0, 0.066, 0], 0.084, 0.052, brass);
      break;
    case 'planks':
    case 'timber':
      for (const z of [-0.049, 0.049]) bar(b, [-0.15, 0, z], [0.15, 0, z], 0.095, 0.092, colour);
      for (const x of [-0.085, 0.085]) bevelBox(b, [x, 0, 0], [0.014, 0.054, 0.105], 0.006, hex(iron));
      break;
    case 'glassPane':
    case 'glass':
    case 'sunstone':
      bevelBox(b, [0, 0, 0], [0.114, 0.065, 0.083], 0.042, hex(colour));
      break;
    case 'biomass':
    case 'seeds':
      for (const s of [-1, 1]) blob([s * 0.05, 0.04, s * 0.027], [0.084, 0.027, 0.044], tones.leaf17);
      blob([0, 0, 0], [0.064, 0.061, 0.1], colour);
      break;
    case 'apple':
    case 'peach':
    case 'pear':
    case 'food':
    case 'lemon':
      blob([0, 0, 0], [0.108, 0.1, 0.105], colour);
      rod(b, [0, 0.07, 0], [0.018, 0.15, 0], 0.009, dark);
      blob([0.055, 0.13, 0], [0.057, 0.016, 0.03], tones.moss8);
      break;
    default:
      blob([0, 0, 0], [0.121, 0.086, 0.102], colour, 0.24);
  }
  return b.done();
}
