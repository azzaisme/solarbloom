import { islandTones as tones } from './Palette';
import { tileRandom } from '../core/Hash';
import type { MeshBuilder } from './ChunkRenderer';

type V = [number, number, number];

// The local coordinates follow the actual ramp, including its pitch.
// Worn corners, bevels and fasteners all sit on the same walking plane.
export function pathCourse(
  b: MeshBuilder,
  x: number,
  z: number,
  row: number,
  timber: boolean,
  live: boolean,
  far: boolean,
  tone: string,
  normal: V,
  corner: (k: number, side: number) => V,
  count = timber ? 5 : 3,
) {
  const random = (i: number) => tileRandom(758, x, z, row, i);

  const p = (t: number, s: number, lift = 0): V => {
    const pt = corner((row + t) / count, s);
    pt[1] += lift;
    return pt;
  };
  function slab(left: number, right: number, color: string) {
    const bevel = timber ? 0.024 : 0.055;
    const cut = bevel * (1 + random(3));
    const ring = [
      [0.027, left + cut],
      [0.027, right - bevel],
      [0.11, right],
      [0.89, right],
      [0.975, right - cut],
      [0.975, left + bevel],
      [0.9, left],
      [0.16, left],
    ];
    const middle = (left + right) / 2;
    const center = p(0.5, middle, 0.013);
    const points = ring.map(([t, s]) => p(t, s));
    const inner = ring.map(([t, s]) => p(0.5 + (t - 0.5) * 0.89, middle + (s - middle) * 0.956, 0.01));
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      b.tri(color, center, inner[i], inner[j], normal);
      const edge = i < 3 ? (timber ? tones.oak63 : tones.sand35) : timber ? tones.oak17 : tones.oak47;
      b.tri(edge, points[i], points[j], inner[j], normal);
      b.tri(edge, points[i], inner[j], inner[i], normal);
    }
  }
  const l = -0.99 + 0.042 * random(1),
    r = 0.99 - 0.042 * random(2);
  if (!timber && (row + x + z) % 2 === 0) {
    const split = random(5) * 0.76 - 0.38;
    slab(l, split - 0.014, tone);
    slab(split + 0.014, r, live ? tones.sand36 : tones.cedar42);
  } else slab(l, r, tone);
  if (far) return;
  if (timber) {
    for (const side of [-0.8, 0.8]) {
      const a = p(0.5, side, 0.016);
      for (let i = 0; i < 6; i++) {
        const rim = (j: number) =>
          p(0.5 + 0.1 * Math.sin((j * Math.PI) / 3), side + 0.039 * Math.cos((j * Math.PI) / 3), 0.016);
        b.tri(live ? tones.honey9 : tones.slate9, a, rim(i), rim(i + 1), normal);
      }
    }
    for (let i = 0; i < 3; i++) {
      const t = 0.2 + 0.6 * random(6 + i),
        s = -0.7 + random(i + 9);
      b.tri(tones.oak21, p(t, s, 0.015), p(t + 0.023, s + 0.11, 0.015), p(t - 0.027, s + 0.37, 0.015), normal);
    }
  }
}
