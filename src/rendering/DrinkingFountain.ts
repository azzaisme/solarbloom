import { PALETTE, islandTones as T } from './Palette';
import { Buf, hex, norm, plate, scaleC, tube, type TreeGeo, type V } from './TreeGen';

const { stone, metal, trim, works } = PALETTE;
const tau = 2 * Math.PI;
const cache = new Map<boolean, TreeGeo>();

// Turn a section from the bottom edge up and over the lip. The same rings
// continue inside the bowl, where the normals turn inward. A fourth value
// cuts twelve tapered flutes into the stone, fading out before the mouldings.
type Ring = [radius: number, height: number, colour: string, flute?: number];
function turn(b: Buf, rings: Ring[], sides = 48, cx = 0, cz = 0) {
  const start = b.n;
  const radius = (k: number, a: number) => rings[k][0] + (rings[k][3] ?? 0) * Math.cos(12 * a);
  for (let k = 0; k < rings.length; k++) {
    const lo = Math.max(k - 1, 0), hi = Math.min(k + 1, rings.length - 1);
    const dy = rings[hi][1] - rings[lo][1];
    const [, y, colour, flute = 0] = rings[k];
    const tint = hex(colour);
    for (let i = 0; i < sides; i++) {
      const a = tau * i / sides;
      const c = Math.cos(a), s = Math.sin(a), r = radius(k, a);
      const dr = radius(hi, a) - radius(lo, a);
      const slope = -12 * flute * Math.sin(12 * a) / r;
      const normal = norm([dy * (c + slope * s), -dr, dy * (s - slope * c)]);
      const wear = 1 + 0.055 * Math.sin(3 * a + y * 13) + 0.035 * Math.cos(7 * a - y * 9);
      b.v([cx + r * c, y, cz + r * s], normal, scaleC(tint, wear), 0);
      if (!k) continue;
      const u = start + k * sides + i, v = start + k * sides + (i + 1) % sides;
      b.tri(u - sides, u, v - sides);
      b.tri(v - sides, u, v);
    }
  }
}

/** The Old Market's limestone drinking fountain. Front faces +Z. */
export function drinkingFountain(on: boolean): TreeGeo {
  const cached = cache.get(on);
  if (cached) return cached;
  const b = new Buf();
  const brass = on ? trim.gold : trim.bronzeAged;
  const patina = on ? T.lagoon4 : T.lagoon1;
  const pale = on ? stone.bright : stone.warm;
  const bed = on ? T.lagoon3 : works.bedDry;
  turn(b, [
    [.38, 0, stone.shadow], [.4, .018, stone.dark], [.4, .067, stone.mid], [.39, .084, pale],
    [.338, .092, stone.warm], [.326, .103, stone.shadow], [.324, .133, stone.sand],
    [.31, .147, pale], [.225, .153, stone.warm], [.20, .161, stone.dark],
    [.188, .185, brass], [.17, .194, metal.bronze], [.158, .217, stone.mid, .005],
    [.13, .286, pale, .011], [.127, .338, stone.sand, .01], [.144, .373, stone.mid, .004],
    [.163, .383, metal.bronze], [.17, .398, brass], [.164, .41, stone.shadow],
    [.198, .419, stone.mid, .006], [.253, .441, stone.warm, .012], [.295, .483, pale, .007],
    [.303, .506, stone.mid], [.303, .516, patina], [.304, .532, brass],
    [.31, .545, stone.light], [.307, .567, pale], [.291, .579, stone.cream],
    [.262, .577, pale], [.248, .566, stone.mid], [.236, .539, bed],
    [.208, .512, bed], [.15, .493, bed], [.065, .482, on ? patina : works.crack],
  ]);
  plate(b, [0, .482, 0], .066, [0, 1, 0], hex(metal.drain), 0, 24);
  // Brass rosettes set in the lower step, with darkened sockets.
  for (let i = 0; i < 8; i++) {
    const angle = tau * i / 8;
    const at: V = [.274 * Math.cos(angle), .151, .274 * Math.sin(angle)];
    plate(b, at, .024, [0, 1, 0], hex(patina), 0, 12);
    plate(b, [at[0], .153, at[2]], .014, [0, 1, 0], hex(brass), 0, 8);
  }

  // A patinated swan neck with a flared socket and a rolled brass nozzle.
  const ox = -.125, oz = -.174;
  turn(b, [[.068, .487, metal.dark], [.067, .559, patina], [.061, .572, brass],
    [.049, .584, trim.gold], [.045, .615, patina], [.04, .625, brass], [.029, .628, metal.bronze]], 20, ox, oz);
  const arc: V[] = [[ox, .62, oz]];
  for (let j = 0; j <= 16; j++) {
    const a = Math.PI * j / 16, d = .125 * (1 - Math.cos(a));
    arc.push([ox + .6 * d, .772 + .125 * Math.sin(a), oz + .8 * d]);
  }
  const end = arc.at(-1)!;
  tube(b, arc, arc.map(() => .032), 14, arc.map((_, i) => hex(i === 9 ? brass : patina)), arc.map(() => 0), false);
  const [x, , z] = end;
  turn(b, [[.027, .715, metal.dark], [.042, .718, brass], [.043, .732, trim.gold],
    [.035, .74, metal.bronze], [.036, .766, patina], [.033, .784, brass]], 16, x, z);
  plate(b, [x, .715, z], .029, [0, -1, 0], hex(metal.dark), 0, 16);
  if (on) {
    turn(b, [[.244, .553, T.lagoon4], [.201, .551, works.water], [.112, .551, T.lagoon6],
      [.082, .555, works.waterHi], [.062, .551, works.water], [.031, .554, T.lagoon7]], 40);
    plate(b, [0, .554, 0], .032, [0, 1, 0], hex(works.waterHi), 0, 20);
    tube(b, [[x, .72, z], [x, .637, z], [x, .565, z], [x, .546, z]], [.018, .014, .012, .034], 10,
      [works.water, works.waterHi, works.waterHi, works.water].map(c => hex(c)), [0, 0, 0, 0], false);
  } else {
    for (let i = -1; i <= 1; i++)
      tube(b, [[-.05, .484, i * .026], [.05, .484, i * .026]], [.006, .006], 6,
        [hex(brass), hex(brass)], [0, 0], false);
  }
  const mesh = b.done();
  cache.set(on, mesh);
  return mesh;
}
