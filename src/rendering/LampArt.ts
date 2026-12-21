import { LIGHT, PARK_LAMP_LIGHT, type LightDef } from '../data/lights';
import { PALETTE as P } from './Palette';
import { Buf, card, hex, norm, scaleC, tube, type TreeGeo, type V } from './TreeGen';

const brass = P.brass,
  iron = P.metal.dark,
  jade = P.furnish.rugTeal,
  porcelain = P.furnish.potWhite;
const tau = Math.PI * 2;
type Profile = [radius: number, y: number][];
const cache = new Map<string, TreeGeo>();

/** Positions are relative to the optical centre. The stems and their lights use the same sockets. */
export const podSockets: V[] = Array.from({ length: 5 }, (_, i) => {
  const a = (i * tau) / 5;
  return [0.122 * Math.cos(a), [0.025, -0.046, 0.074, -0.025, 0.004][i], 0.122 * Math.sin(a)];
});

export function lampOffset(id: string): V {
  const def = lampDef(id);
  const [x, z] = def.bulbAt ?? (id === 'porchlight' ? [0, -0.1] : id === 'tablelight' ? [0.08, 0.04] : [0, 0]);
  return [x, def.bulbY, z];
}

/**
 * #1086: a lamp's light by id: the buildable ones (LIGHT) and the park's old lamp posts (PARK_LAMP_LIGHT, not
 * something to build, so not in LIGHT). Without the park's, its lamps built no light and cast no pool at night.
 */
export function lampDef(id: string): LightDef {
  return LIGHT[id] ?? (id === PARK_LAMP_LIGHT.id ? PARK_LAMP_LIGHT : LIGHT[id]);
}

/** the art a lamp's shade is turned from: the park's old posts have a lamp post's lantern */
const artOf = (id: string) => (id === PARK_LAMP_LIGHT.id ? 'lamppost' : id);

/** A turned part, with optional alternating flutes. Vertex tint keeps folds and
 * the edges of the glass visible even when the surface emits its own light. */
function turn(b: Buf, [x, y, z]: V, colour: string, profile: Profile, sides = 16, flute = 0, lit = false) {
  const base = b.n,
    tint = hex(colour);
  profile.forEach(([r, h], j) => {
    const a = profile[Math.max(0, j - 1)],
      c = profile[Math.min(profile.length - 1, j + 1)];
    const dr = c[0] - a[0],
      dy = c[1] - a[1];
    const edge = Math.sin((Math.PI * j) / (profile.length - 1));
    for (let i = 0; i < sides; i++) {
      const u = Math.cos((i * tau) / sides),
        v = Math.sin((i * tau) / sides);
      const fold = i % 2 ? flute : 0;
      const radius = r * (1 - fold);
      const normal = norm([dy * u, -dr, dy * v]);
      const value = (lit ? 0.35 + 0.65 * edge : 1) * (1 - 2.6 * fold);
      b.v([x + radius * u, y + h, z + radius * v], normal, scaleC(tint, value), 0);
      if (j === 0) continue;
      const k = base + j * sides + i,
        next = base + j * sides + ((i + 1) % sides);
      if (a[0]) b.tri(k - sides, k, next - sides);
      if (r) b.tri(next - sides, k, next);
    }
  });
}

const shades: Record<string, Profile> = {
  lamppost: [
    [0, -0.12],
    [0.078, -0.12],
    [0.093, -0.085],
    [0.13, 0.105],
    [0.127, 0.125],
    [0, 0.125],
  ],
  solarlamppost: [
    [0, -0.115],
    [0.065, -0.109],
    [0.113, -0.065],
    [0.133, 0],
    [0.12, 0.058],
    [0.075, 0.1],
    [0, 0.1],
  ],
  pathlight: [
    [0, -0.064],
    [0.077, -0.064],
    [0.082, -0.046],
    [0.082, 0.046],
    [0.077, 0.064],
    [0, 0.064],
  ],
  lantern: [
    [0, -0.111],
    [0.082, -0.105],
    [0.1, -0.07],
    [0.104, 0.056],
    [0.079, 0.102],
    [0, 0.102],
  ],
  solarstake: [
    [0, -0.074],
    [0.032, -0.063],
    [0.056, -0.031],
    [0.072, 0.026],
    [0.07, 0.046],
    [0, 0.046],
  ],
  uplight: [
    [0, -0.012],
    [0.105, -0.012],
    [0.095, 0.001],
    [0.066, 0.013],
    [0, 0.017],
  ],
  porchlight: [
    [0, -0.1],
    [0.042, -0.084],
    [0.078, -0.043],
    [0.086, 0.016],
    [0.068, 0.069],
    [0.04, 0.08],
    [0, 0.08],
  ],
  tablelight: [
    [0, -0.065],
    [0.061, -0.06],
    [0.103, -0.037],
    [0.119, -0.012],
    [0.108, 0.034],
    [0.067, 0.068],
    [0, 0.075],
  ],
  glowpod: [
    [0, -0.052],
    [0.031, -0.034],
    [0.042, -0.002],
    [0.033, 0.032],
    [0.014, 0.058],
    [0, 0.073],
  ],
  floorlamp: [
    [0, -0.123],
    [0.18, -0.123],
    [0.176, -0.107],
    [0.113, 0.111],
    [0.11, 0.123],
    [0, 0.123],
  ],
  tablelamp: [
    [0, -0.084],
    [0.12, -0.084],
    [0.115, -0.061],
    [0.094, 0.061],
    [0.089, 0.084],
    [0, 0.084],
  ],
  glasslanterns: [
    [0, -0.096],
    [0.048, -0.096],
    [0.081, -0.05],
    [0.085, 0.047],
    [0.053, 0.088],
    [0, 0.088],
  ],
  paperlanterns: [
    [0, -0.117],
    [0.055, -0.112],
    [0.096, -0.08],
    [0.116, -0.042],
    [0.12, 0],
    [0.116, 0.042],
    [0.096, 0.08],
    [0.055, 0.112],
    [0, 0.117],
  ],
};

function shade(b: Buf, lamp: string, at: V, lit: boolean) {
  const id = artOf(lamp);
  const pleats = id === 'floorlamp' || id === 'tablelamp';
  const sides = pleats ? 40 : id === 'lamppost' ? 6 : id === 'glasslanterns' ? 8 : 20;
  const tint = id === 'glowpod' ? P.leaf.lime : id === 'paperlanterns' ? P.furnish.fabric : P.furnish.shade;
  turn(b, at, lit ? P.pure.white : tint, shades[id], sides, pleats ? 0.063 : id === 'glowpod' ? 0.12 : 0, lit);
}

export function lampShade(id: string) {
  const key = 'shade-' + id;
  if (!cache.has(key)) {
    const b = new Buf();
    shade(b, id, [0, 0, 0], true);
    cache.set(key, b.done());
  }
  return cache.get(key)!;
}

/** Static hardware shares the chunk mesh. Profiles are local to the lamp so
 * a rotated bracket or an off-centre reading light keeps its fittings. */
export function lampBody(id: string): TreeGeo {
  const cached = cache.get(id);
  if (cached) return cached;
  const b = new Buf();
  const [x, y, z] = id === 'goldlantern' ? [0, 0.225, 0] : lampOffset(id);
  const shell = (colour: string, profile: Profile, sides = 16, flute = 0) => turn(b, [x, 0, z], colour, profile, sides, flute);
  const band = (h: number, r: number, w = 0.014, colour = brass, sides = 16) =>
    shell(
      colour,
      [
        [0, h - w / 2],
        [r, h - w / 2],
        [r, h + w / 2],
        [0, h + w / 2],
      ],
      sides,
    );
  const rod = (colour: string, r: number, points: V[]) => {
    const col = hex(colour);
    tube(
      b,
      points.map(([u, h, v]) => [x + u, h, z + v]),
      points.map(() => r),
      6,
      points.map(() => col),
      points.map(() => 0),
    );
  };
  const radial = (count: number, fn: (u: number, v: number) => void) => {
    for (let i = 0; i < count; i++) fn(Math.cos((i * tau) / count), Math.sin((i * tau) / count));
  };
  if (id !== 'goldlantern' && id !== 'glowpod' && !lampDef(id).line) shade(b, id, [x, y, z], false);
  switch (id) {
    case 'goldlantern':
      // A sleeping cat in a glazed pedestal, its tail curling about the base.
      shell(jade, [
        [0.14, 0.048],
        [0.14, 0.067],
        [0.106, 0.082],
        [0.099, 0.121],
        [0, 0.129],
      ]);
      band(0.074, 0.133);
      band(0.115, 0.109);
      shell(brass, [
        [0, 0.32],
        [0.108, 0.32],
        [0.129, 0.341],
        [0.111, 0.367],
        [0.071, 0.388],
        [0, 0.398],
      ]);
      band(0.335, 0.135, 0.012, jade);
      for (const side of [-1, 1]) {
        turn(
          b,
          [side * 0.083, 0.361, 0],
          brass,
          [
            [0.056, 0],
            [0.041, 0.058],
            [0, 0.11],
          ],
          6,
        );
        card(b, [side * 0.083, 0.373, 0.049], norm([0, 1, -0.49]), [0, 0, 1], 0.078, 0.048, hex(P.furnish.fabric), hex(P.furnish.cushion), 0, 0);
        rod(iron, 0.005, [
          [side * 0.025, 0.237, 0.122],
          [side * 0.044, 0.226, 0.117],
          [side * 0.069, 0.235, 0.104],
        ]);
        for (const h of [0.201, 0.217])
          rod(brass, 0.004, [
            [side * 0.066, h, 0.105],
            [side * 0.137, h + (h - 0.21) * 0.85, 0.076],
          ]);
      }
      turn(
        b,
        [0, 0.213, 0.123],
        iron,
        [
          [0, -0.011],
          [0.012, 0.005],
          [0, 0.009],
        ],
        8,
      );
      rod(brass, 0.014, [
        [0.066, 0.085, -0.072],
        [0.147, 0.09, -0.035],
        [0.174, 0.162, 0],
        [0.164, 0.199, 0.01],
        [0.14, 0.205, 0.01],
      ]);
      break;
    case 'paperlanterns': {
      // Bamboo hoops follow each fold of the paper. A silk knot and a split tassel below.
      for (const [r, h] of shades[id]) if (r) band(h, r + 0.005, 0.006, P.furnish.clothEdge, 32);
      for (const s of [-1, 1]) band(s * 0.116, 0.057, 0.016, iron);
      band(0.142, 0.009, 0.047);
      band(-0.137, 0.015, 0.027);
      radial(5, (u, v) =>
        rod(P.furnish.rugRed, 0.005, [
          [u * 0.006, -0.144, v * 0.006],
          [u * 0.017, -0.201, v * 0.017],
        ]),
      );
      break;
    }
    case 'glasslanterns':
      shell(
        iron,
        [
          [0, 0.083],
          [0.1, 0.083],
          [0.097, 0.098],
          [0.046, 0.121],
          [0.03, 0.145],
          [0.01, 0.15],
          [0.01, 0.169],
          [0, 0.169],
        ],
        8,
      );
      band(0.084, 0.103, 0.009);
      band(-0.097, 0.061, 0.019);
      shell(
        jade,
        [
          [0, -0.14],
          [0.027, -0.116],
          [0.054, -0.107],
          [0, -0.106],
        ],
        8,
      );
      radial(4, (u, v) =>
        rod(brass, 0.005, [
          [u * 0.05, -0.1, v * 0.05],
          [u * 0.09, -0.05, v * 0.09],
          [u * 0.093, 0.049, v * 0.093],
          [u * 0.064, 0.09, v * 0.064],
        ]),
      );
      break;
    case 'lamppost':
    case 'solarlamppost': {
      const solar = id === 'solarlamppost';
      const metal = solar ? jade : iron;
      shell(
        metal,
        [
          [0.119, 0.026],
          [0.112, 0.072],
          [0.081, 0.104],
          [0.063, 0.23],
          [0.042, 0.26],
          [0.032, 0.8],
          [0.048, 0.84],
          [0.084, 0.875],
          [0.093, 0.906],
          [0, 0.906],
        ],
        16,
        0.075,
      );
      band(0.082, 0.104);
      band(0.244, 0.065);
      band(0.806, 0.054);
      band(0.902, 0.098);
      if (solar) {
        radial(5, (u, v) =>
          rod(brass, 0.007, [
            [u * 0.055, 0.862, v * 0.055],
            [u * 0.15, 0.97, v * 0.15],
            [u * 0.133, 1.06, v * 0.133],
            [u * 0.067, 1.124, v * 0.067],
          ]),
        );
        shell(metal, [
          [0, 1.112],
          [0.135, 1.112],
          [0.128, 1.13],
          [0.064, 1.158],
          [0.046, 1.205],
          [0, 1.205],
        ]);
        band(1.132, 0.128);
      } else {
        radial(6, (u, v) =>
          rod(iron, 0.008, [
            [u * 0.082, 0.904, v * 0.082],
            [u * 0.136, 1.145, v * 0.136],
          ]),
        );
        shell(
          iron,
          [
            [0, 1.142],
            [0.164, 1.142],
            [0.157, 1.163],
            [0.087, 1.187],
            [0.032, 1.235],
            [0, 1.24],
          ],
          6,
        );
        band(1.148, 0.17, 0.012, brass, 6);
        shell(
          brass,
          [
            [0, 1.225],
            [0.028, 1.246],
            [0, 1.3],
          ],
          8,
        );
        for (const s of [-1, 1])
          rod(brass, 0.008, [
            [s * 0.033, 0.762, 0],
            [s * 0.087, 0.829, 0],
            [s * 0.126, 0.832, 0],
            [s * 0.128, 0.794, 0],
            [s * 0.103, 0.792, 0],
          ]);
      }
      break;
    }
    case 'pathlight':
      shell(
        jade,
        [
          [0.097, 0.027],
          [0.086, 0.077],
          [0.066, 0.261],
          [0.09, 0.29],
          [0, 0.3],
        ],
        16,
        0.1,
      );
      band(0.063, 0.094);
      band(0.296, 0.094);
      band(0.36, 0.088, 0.008);
      shell(iron, [
        [0, 0.42],
        [0.109, 0.42],
        [0.107, 0.435],
        [0.078, 0.455],
        [0, 0.458],
      ]);
      band(0.427, 0.111, 0.01);
      radial(4, (u, v) =>
        rod(iron, 0.009, [
          [u * 0.085, 0.3, v * 0.085],
          [u * 0.085, 0.425, v * 0.085],
        ]),
      );
      break;
    case 'lantern':
      shell(
        iron,
        [
          [0.136, 0.038],
          [0.12, 0.06],
          [0.08, 0.088],
          [0.096, 0.116],
          [0, 0.116],
        ],
        8,
      );
      band(0.105, 0.104);
      band(0.322, 0.113);
      shell(
        jade,
        [
          [0, 0.322],
          [0.148, 0.322],
          [0.139, 0.341],
          [0.077, 0.38],
          [0, 0.38],
        ],
        8,
      );
      radial(4, (u, v) =>
        rod(brass, 0.008, [
          [u * 0.091, 0.107, v * 0.091],
          [u * 0.118, 0.2, v * 0.118],
          [u * 0.106, 0.324, v * 0.106],
        ]),
      );
      rod(
        iron,
        0.007,
        Array.from({ length: 13 }, (_, i) => [0.13 * Math.cos((i * Math.PI) / 12), 0.323 + 0.173 * Math.sin((i * Math.PI) / 12), 0]),
      );
      break;
    case 'solarstake':
      shell(iron, [
        [0.022, 0],
        [0.016, 0.192],
        [0.033, 0.231],
        [0, 0.234],
      ]);
      band(0.222, 0.035);
      radial(5, (u, v) => card(b, [0, 0.202, 0], norm([u, 0.91, v]), [0, 1, 0], 0.115, 0.046, hex(jade), hex(brass), 0, 0));
      band(0.348, 0.09);
      break;
    case 'uplight':
      shell(
        iron,
        [
          [0.161, 0.026],
          [0.145, 0.068],
          [0.105, 0.084],
          [0.092, 0.08],
        ],
        24,
      );
      band(0.069, 0.139, 0.009);
      radial(8, (u, v) =>
        turn(
          b,
          [u * 0.121, 0.077, v * 0.121],
          brass,
          [
            [0.009, 0],
            [0.008, 0.006],
            [0, 0.006],
          ],
          6,
        ),
      );
      break;
    case 'porchlight':
      // A brass stem and paired leaves inlaid into the limestone.
      rod(brass, 0.004, [
        [0, 0.261, -0.117],
        [0, 0.837, -0.117],
      ]);
      for (const side of [-1, 1]) {
        for (const h of [0.37, 0.69]) card(b, [0, h, -0.115], norm([side * 0.5, 0.85, 0]), [0, 0, 1], 0.091, 0.033, hex(P.furnish.brass), hex(P.gold), 0, 0);
      }
      rod(iron, 0.019, [
        [0, 1.047, -0.22],
        [0, 1.199, -0.22],
        [0, 1.241, -0.185],
        [0, 1.241, -0.026],
        [0, 1.2, 0],
        [0, 1.13, 0],
      ]);
      rod(brass, 0.009, [
        [0, 1.113, -0.22],
        [0, 1.173, -0.092],
        [0, 1.235, -0.065],
      ]);
      shell(
        jade,
        [
          [0, 1.105],
          [0.146, 1.105],
          [0.132, 1.124],
          [0.074, 1.142],
          [0.035, 1.18],
          [0, 1.18],
        ],
        20,
        0.07,
      );
      band(1.108, 0.148, 0.009);
      band(0.958, 0.048);
      radial(4, (u, v) =>
        rod(brass, 0.005, [
          [u * 0.036, 0.95, v * 0.036],
          [u * 0.094, 1.04, v * 0.094],
          [u * 0.082, 1.113, v * 0.082],
        ]),
      );
      break;
    case 'tablelight':
      turn(
        b,
        [0, 0, 0],
        P.wood.mid,
        [
          [0, 0.396],
          [0.284, 0.396],
          [0.302, 0.409],
          [0.302, 0.431],
          [0.292, 0.44],
          [0, 0.44],
        ],
        32,
      );
      turn(
        b,
        [0, 0, 0],
        brass,
        [
          [0.302, 0.41],
          [0.304, 0.41],
          [0.304, 0.417],
          [0.302, 0.417],
        ],
        32,
      );
      turn(
        b,
        [0, 0, 0],
        jade,
        [
          [0.143, 0.03],
          [0.135, 0.053],
          [0.067, 0.085],
          [0.026, 0.162],
          [0.026, 0.315],
          [0.098, 0.392],
          [0, 0.402],
        ],
        16,
      );
      shell(jade, [
        [0, 0.435],
        [0.086, 0.435],
        [0.08, 0.451],
        [0.037, 0.477],
        [0.024, 0.537],
        [0.064, 0.557],
        [0, 0.558],
      ]);
      band(0.449, 0.082);
      band(0.563, 0.074);
      band(0.607, 0.123, 0.009);
      shell(
        P.furnish.fabric,
        [
          [0, 0.647],
          [0.137, 0.647],
          [0.124, 0.669],
          [0.063, 0.704],
          [0, 0.717],
        ],
        20,
        0.075,
      );
      band(0.649, 0.139, 0.009);
      band(0.714, 0.022, 0.023);
      break;
    case 'floorlamp':
      shell(jade, [
        [0.139, 0.027],
        [0.114, 0.056],
        [0.043, 0.083],
        [0.023, 0.169],
        [0.015, 0.89],
        [0.063, 0.954],
        [0, 0.967],
      ]);
      band(0.066, 0.091);
      band(0.174, 0.029);
      band(0.913, 0.043);
      band(0.959, 0.184);
      band(1.202, 0.116);
      rod(brass, 0.004, [
        [0, 0.967, 0],
        [0.104, 0.967, 0],
        [0.104, 0.822, 0],
      ]);
      turn(
        b,
        [0.104, 0.82, 0],
        brass,
        [
          [0, -0.022],
          [0.014, 0],
          [0, 0.019],
        ],
        8,
      );
      break;
    case 'tablelamp':
      turn(
        b,
        [0, 0, 0],
        P.house.desk,
        [
          [0, 0.335],
          [0.205, 0.335],
          [0.217, 0.366],
          [0.206, 0.385],
          [0, 0.385],
        ],
        24,
      );
      turn(
        b,
        [0, 0, 0],
        P.wood.dark,
        [
          [0.115, 0.032],
          [0.087, 0.066],
          [0.034, 0.095],
          [0.036, 0.28],
          [0.11, 0.34],
        ],
        16,
      );
      shell(porcelain, [
        [0.059, 0.384],
        [0.046, 0.407],
        [0.089, 0.451],
        [0.082, 0.498],
        [0.04, 0.527],
        [0.029, 0.566],
        [0, 0.582],
      ]);
      band(0.397, 0.059);
      band(0.478, 0.09, 0.012, jade);
      band(0.553, 0.038);
      band(0.578, 0.122, 0.011, P.furnish.rugTeal);
      band(0.744, 0.094);
      break;
    case 'glowpod':
      radial(13, (u, v) => card(b, [u * 0.024, 0.041, v * 0.024], norm([u, 0.72 + 0.41 * u, v]), [0, 1, 0], 0.228, 0.094, hex(P.leaf.dusk), hex(P.leaf.lime), 0, 0));
      for (const [u, h, v] of podSockets) {
        rod(P.leaf.stalk, 0.009, [
          [u * 0.15, 0.033, v * 0.15],
          [u * 0.83, 0.12 + h * 0.5, v * 0.83],
          [u, y + h - 0.044, v],
        ]);
        shade(b, id, [u, y + h, v], false);
        radial(5, (a, c) => card(b, [u, y + h - 0.052, v], norm([a, 0.88, c]), [0, 1, 0], 0.087, 0.044, hex(P.leaf.deep), hex(P.leaf.teal), 0, 0));
      }
      break;
  }
  const geo = b.done();
  cache.set(id, geo);
  return geo;
}
