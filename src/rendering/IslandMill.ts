import { islandTones as tones } from './Palette';
import type { MeshBuilder } from './ChunkRenderer';
import type { LifeSpot } from './WaterLife';
import { WATER } from './Water';
import { levelY } from '../core/Height';
import { WATER_NET } from '../data/water';

type V = [number, number, number];
export const hub = { x: -2.65, y: 0.62, z: 22.77 };

// Local X is the axle. A positive turn carries the upstream paddles
// down into the race and the bottom paddles downstream.
export function wheelTurn(angle: number, seconds: number, flow: number) {
  return (angle + 65 * seconds * flow) % 360;
}

export function millWheel(b: MeshBuilder, repaired: boolean) {
  const wood = repaired ? tones.clay13 : tones.cedar6;
  const edge = repaired ? tones.cedar44 : tones.oak23;
  const iron = repaired ? tones.lagoon1 : tones.oak7;
  const brass = repaired ? tones.honey28 : tones.oak25;
  const pitch = Math.PI / 6;
  // A panel between radial sections. Compute the normal from the local
  // axes so both the inner faces of the rims and blade edges catch light.
  function panel(color: string, a: V, b1: V, c: V, d: V, n: V) {
    b.tri(color, a, b1, c, n);
    b.tri(color, a, c, d, n);
  }
  function section(
    angle: number,
    span: number,
    x: number,
    halfWidth: number,
    inner: number,
    outer: number,
    color: string,
    cap: string,
    ends = true,
  ) {
    const point = (s: number, r: number, t: number): V => [
      x + s * halfWidth,
      r * Math.cos(angle + t * span),
      r * Math.sin(angle + t * span),
    ];
    for (const s of [-1, 1]) {
      panel(color, point(s, inner, -1), point(s, outer, -1), point(s, outer, 1), point(s, inner, 1), [s, 0, 0]);
      const r = s === 1 ? outer : inner;
      panel(cap, point(-1, r, -1), point(1, r, -1), point(1, r, 1), point(-1, r, 1), [
        0,
        s * Math.cos(angle),
        s * Math.sin(angle),
      ]);
      if (ends)
        panel(cap, point(-1, inner, s), point(1, inner, s), point(1, outer, s), point(-1, outer, s), [
          0,
          -s * Math.sin(angle + s * span),
          s * Math.cos(angle + s * span),
        ]);
    }
  }
  function hoop(x: number, w: number, r: number, R: number, color: string, cap: string, broken = false) {
    const arc = pitch / 8;
    for (let i = 0; i < 48; i++) {
      if (broken && !repaired && i >= 3 && i < 16) continue;
      section((2 * i + 1) * arc, arc, x, w, r, R, color, cap, broken && !repaired && (i === 2 || i === 16));
    }
  }
  hoop(0, 0.29, 0.001, 0.115, iron, wood);
  for (const s of [-1, 1]) {
    hoop(s * 0.198, 0.034, 0.49, 0.59, wood, edge, true);
    hoop(s * 0.235, 0.006, 0.55, 0.569, brass, brass, true);
    hoop(s * 0.259, 0.03, 0.015, 0.13, brass, iron);
    b.add('sphere', iron, [s * 0.304, 0, 0], [0.1, 0.16, 0.16]);
  }
  for (let i = 0; i < 12; i++) {
    if (!repaired && i >= 1 && i <= 4) continue;
    const a = i * pitch;
    section(a, 0.042, 0, 0.187, 0.51, 0.676, wood, edge);
    section(a, 0.048, 0, 0.19, 0.65, 0.681, iron, iron);
    for (const s of [-1, 1]) {
      section(a, 0.065, s * 0.198, 0.026, 0.105, 0.51, edge, wood);
      b.add('sphere', brass, [s * 0.239, 0.522 * Math.cos(a), 0.522 * Math.sin(a)], 0.041);
    }
  }
}

// Split the bypass into strands. The repaired sluice diverts a narrower
// stream onto the upstream shoulder of the wheel and back into the pool.
export function millFall(h: number, flow: number, repaired: boolean) {
  const life: LifeSpot[] = [];
  if (flow <= 0) return life;
  const y = h + 0.083 - WATER.drop;
  const width = Math.sqrt(flow);
  const crest = y + levelY(1) - levelY(0);
  function pour(x: number, z: number, size: number, reach: number, range: number, base = y) {
    const spot = { x, z, y: base, size, reach, range, yaw: -Math.PI / 2, phase: x * 17, t0: -1e6, d: 0, edge: 0 };
    life.push({ ...spot, kind: 'sheet' });
    if (base !== y) return;
    const hit = { ...spot, z: z + reach, range: 0, size: size * 1.22 };
    life.push({ ...hit, kind: 'foam' });
    if (flow > 0.22) life.push({ ...hit, kind: 'spray', size: size * 0.85 });
  }
  // One unbroken nappe wraps the lip. Overlapping narrow faster
  // currents break into separate ribbons at the foot of the drop.
  const throwZ = 0.54 * (0.55 + 0.45 * width);
  pour(-1.83, 21.98, 1.24 * width, throwZ, crest - y);
  for (const [offset, size, reach] of [
    [-0.38, 0.22, 0.86],
    [-0.13, 0.31, 1.23],
    [0.31, 0.24, 1.09],
  ])
    pour(-1.83 + offset * width, 21.98, size * width, reach * throwZ, crest - y);
  if (repaired && flow > WATER_NET.dryBelow) {
    const surface = crest - 0.014;
    pour(hub.x, 20.96, 0.42 * width, 1.3, crest - surface, surface);
    pour(hub.x, 22.26, 0.39 * width, 0.15, surface - (h + 1.08), h + 1.08);
    pour(hub.x, 22.2, 0.29 * width, 0.39, h + 0.48 - y);
  }
  return life;
}

// Fallen, split branches wedged against the west bank. Tapered bark
// facets surround the lighter exposed wood of each snapped end.
export function driftwood(b: MeshBuilder, x: number, y: number, z: number) {
  function limb(a: V, end: V, radius: number) {
    const dz = end[2] - a[2], dx = end[0] - a[0];
    const len = Math.hypot(dx, dz);
    const ring = (i: number): V => {
      const angle = i * Math.PI / 5;
      return [-dz / len * Math.sin(angle), Math.cos(angle), dx / len * Math.sin(angle)];
    };
    const point = (v: V, n: V, r: number): V =>
      [x + v[0] + n[0] * r, y + v[1] + n[1] * r, z + v[2] + n[2] * r];
    for (let i = 0; i < 10; i++) {
      const u = ring(i), v = ring(i + 1);
      const p = point(a, u, radius), q = point(a, v, radius);
      const r = point(end, u, radius * .69), s = point(end, v, radius * .69);
      const bark = [tones.clay8, tones.cedar14, tones.clay4][i % 3];
      b.tri(bark, p, q, s, ring(i + .5));
      b.tri(bark, p, s, r, ring(i + .5));
      b.tri(tones.oak58, point(end, v, 0), r, s, [dx / len, 0, dz / len]);
    }
  }
  limb([-.29,.12,.63],[.96,.03,1.02],.105);
  limb([-.18,.16,1.08],[.84,.12,.53],.078);
  limb([.31,.09,.8],[.6,.34,.92],.055);
  limb([.27,.15,.84],[.42,.21,.49],.036);
  limb([-.15,.18,.76],[.7,.17,1.11],.043);
}
