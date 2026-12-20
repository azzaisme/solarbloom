import type { TreeGeo } from './TreeGen';
import { lin } from './LinearColor';
import { islandTones as tones } from './Palette';

const awnings = new Map<string, TreeGeo>();

/** A pitched linen canopy with a rolled edge, a woven hem and a scallop per panel.
 * The cloth is one continuous profile. Each face has its own normals underneath. */
export function marketCanvas(stripe: string, weathered: boolean): TreeGeo {
  const key = stripe + (weathered ? '-worn' : '');
  const old = awnings.get(key);
  if (old) return old;
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [];
  const count = weathered ? 7 : 9;
  const width = .96 / count;
  // Depth, height above the rail, y/z components of the normal, hem depth, shade.
  const profile = [
    [-.412, -.09, 0, -1, 1, .79],
    [-.412, -.076, 0, -1, 1, 1.1],
    [-.412, -.064, 0, -1, 1, .78],
    [-.412, .007, .25, -.97, 0, .94],
    [-.404, .023, .8, -.6, 0, .99],
    [-.38, .03, .99, -.14, 0, 1],
    [-.23, .05, .98, -.2, 0, .96],
    [-.065, .098, .96, -.28, 0, 1],
    [0, .113, 1, 0, 0, 1.05],
    [.065, .098, .96, .28, 0, 1],
    [.23, .05, .98, .2, 0, .96],
    [.38, .03, .99, .14, 0, 1],
    [.404, .023, .8, .6, 0, .99],
    [.412, .007, .25, .97, 0, .94],
    [.412, -.064, 0, 1, 1, .78],
    [.412, -.076, 0, 1, 1, 1.1],
    [.412, -.09, 0, 1, 1, .79],
  ];
  for (let i = 0; i < count; ++i) {
    const cream = weathered ? tones.sand34 : tones.honey36;
    const rgb = lin(i % 2 ? cream : stripe);
    // A missing corner and uneven hem mark the cloth before restoration.
    if (weathered && i === count - 1) continue;
    for (const face of [1, -1]) {
      for (let k = 0; k <= 4; ++k) {
        const u = k / 4;
        const x = (i + u) * width - .48;
        const scallop = Math.sqrt(1 - (2 * u - 1) ** 2) * .046;
        const fold = Math.sin(Math.PI * u);
        for (const [j, [z, h, ny, nz, hem, light]] of profile.entries()) {
          const wear = weathered ? .042 * Math.sin(i * 9 + u) : 0;
          const y = h - hem * (scallop + wear) + .007 * fold - .009 * (1 - (x / .48) ** 2);
          const nx = -.14 * Math.cos(Math.PI * u);
          const inv = face / Math.hypot(nx, ny, nz);
          const v = pos.length / 4;
          pos.push(x, y, z, 0);
          nrm.push(nx * inv, ny * inv, nz * inv);
          const gain = light * (.88 + fold * .12) * (face === 1 ? 1 : .77);
          for (const c of rgb) col.push(Math.min(255, Math.round(c * 255 * gain)));
          col.push(255);
          if (k && j) {
            const a = v - 1 - profile.length, b = v - profile.length;
            if (face === 1) idx.push(a, b, v, a, v, v - 1);
            else idx.push(a, v, b, a, v - 1, v);
          }
        }
      }
    }
  }
  const geo = { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Uint8Array(col),
    idx: new Uint32Array(idx), tris: idx.length / 3, height: .12 };
  awnings.set(key, geo);
  return geo;
}
