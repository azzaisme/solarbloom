import type { BuildingPlot } from '../core/Generation';
import type { MeshBuilder } from './ChunkRenderer';
import type { FoliageBuilder } from './Foliage';
import { flowerGeo, leafyShrubGeo } from './Flora';
import { lin } from './LinearColor';
import { PALETTE, mixHex } from './Palette';
import { hash01 } from './Surfaces';
import type { BankGeo } from './Shore';

type Point = [number, number, number];

/** Each facade uses local coordinates measured from the centre of its footing.
 * The plaster stops at each jamb. The glazed panels sit behind it in a dark reveal. */
export function cottageWalls(b: MeshBuilder, fb: FoliageBuilder, p: BuildingPlot, base: number,
  storey: number, wall: string, alive: boolean) {
  const m = PALETTE.house;
  const w = p.w - .25, d = p.d - .25, height = p.storeys * storey;
  const cx = p.x + p.w / 2, cz = p.z + p.d / 2;
  const wood = alive ? m.beam : PALETTE.woodDead;
  const paint = alive ? [m.door, m.doorHome, m.tileDark][p.style % 3] : m.tinDark;
  const trim = alive ? m.trim : m.stoneDark;
  const plaster: BankGeo = { pos: [], nrm: [], col: [], idx: [] };
  const pigment = lin(wall);
  const floor = lin(m.stoneDark);
  for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const span = nx ? d : w, depth = nx ? w : d;
    const at = (u: number, y: number, out: number): Point =>
      [cx + nx * (depth / 2 + out) + nz * u, base + y, cz + nz * (depth / 2 + out) - nx * u];
    const box = (tone: string, u: number, y: number, out: number, width: number, h: number, thick: number, glow = 0) =>
      b.add('box', tone, at(u, y, out), nx ? [thick, h, width] : [width, h, thick], glow);
    const bays = Math.max(1, Math.floor(span));
    const windows = nz === 1 ? [-.22 * span, .2 * span] :
      Array.from({length: bays}, (_, j) => ((j + .5) / bays - .5) * span);

    // A continuous mottled limewash, darkening just above the stone course.
    function panel(left: number, right: number, low: number, high: number) {
      const cols = Math.ceil((right - left) / .135);
      const rows = Math.ceil((high - low) / .11);
      if (!cols || !rows) return;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const u = left + (right - left) * i / cols, y = low + (high - low) * j / rows;
        const pos = at(u, y, 0);
        const k = hash01(Math.round(pos[0] * 97), Math.round(pos[2] * 97), Math.round(y * 93));
        const stain = .51 * Math.max(0, 1 - y / .21) + (.11 + .07 * Math.sin(u * 11 + y * 4)) * k;
        const index = plaster.pos.length / 3;
        plaster.pos.push(...pos);
        plaster.nrm.push(nx, 0, nz);
        for (let c = 0; c < 3; c++) plaster.col.push(pigment[c] * (1 - stain) + floor[c] * stain);
        if (i && j) {
          const a = index - cols - 2;
          plaster.idx.push(a, a + 1, index, a, index, index - 1);
        }
      }
    }

    const blocks = Math.ceil(span / .28);
    const course = (tone: string, l: number, r: number, y: number, out: number, h: number, depth: number) => {
      const segment = (a: number, b: number) => {
        if (b > a) box(tone, (a + b) / 2, y, out, b - a, h, depth);
      };
      if (nz !== 1) return segment(l, r);
      segment(l, Math.min(r, windows[0] - .14));
      segment(Math.max(l, windows[0] + .14), r);
    };
    for (let i = 0; i < blocks; i++) {
      const tone = mixHex(m.stoneDark, m.stone, hash01(p.x + nx, p.z + nz, i));
      course(tone, span * (i / blocks - .5) + .003, span * ((i + 1) / blocks - .5) - .003, .046, .008, .092, .047);
    }
    course(m.step, -span / 2, span / 2, .094, .016, .018, .05);
    box(wood, 0, height - .028, .012, span, .056, .055);
    for (const sign of [-1, 1]) box(wood, sign * (span / 2 - .023), height / 2, 0, .05, height, .05);
    for (let j = 0; j < p.storeys; j++) {
      const y = j * storey;
      let left = -span / 2;
      if (j) box(wood, 0, y, .007, span, .026, .032);
      for (const [i, u] of windows.entries()) {
        const door = nz === 1 && i === 0 && j === 0;
        const low = y + (door ? .035 : .141), high = y + .336;
        const mid = (low + high) / 2;
        panel(left, u - .12, y, y + storey);
        panel(u - .12, u + .12, y, low);
        panel(u - .12, u + .12, high, y + storey);
        left = u + .12;
        box(m.ironDark, u, mid, -.05, .25, high - low, .018);
        for (const sign of [-1, 1]) box(wood, u + sign * .122, mid, -.012, .026, high - low + .035, .082);
        box(wood, u, high + .01, .001, .31, .03, .081);
        box(trim, u, high + .026, .012, .33, .012, .087);
        if (door) {
          box(m.step, u, .025, .062, .36, .05, .19);
          // The threshold projects past the plinth. Recess the panel above it.
          for (let k = -2; k <= 2; k++) box(paint, u + .043 * k, .19, -.019, .041, .29, .02);
          box(wood, u, .25, -.004, .154, .09, .022);
          box(alive ? m.glassGlow : m.glass, u, .25, .009, .13, .064, .01);
          box(wood, u, .25, .016, .012, .065, .009);
          b.add('sphere', PALETTE.brass, at(u + .076, .15, .012), .033);
          if (alive) fb.add(leafyShrubGeo(p.style, 1, true), ...at(u - .285, 0, .115), p.style, .49);
          continue;
        }
        const glass = alive ? mixHex(m.doorHome, m.glass, .46) : PALETTE.building.glassDead;
        // Stagger the lit rooms by storey and facade. Dormant cottages stay dark.
        const lit = alive && (p.style + i + j + nx + nz) % 3 !== 0;
        box(glass, u, mid, -.034, .226, high - low, .02, lit ? .8 : 0);
        box(trim, u, mid, -.014, .013, high - low, .023);
        box(trim, u, mid + .02, -.014, .23, .012, .023);
        box(m.step, u, low - .008, .009, .314, .025, .1);
        for (const sign of [-1, 1]) {
          const sx = u + sign * .19;
          box(paint, sx, mid, .019, .093, .204, .025);
          for (const offset of [-.06, 0, .06])
            box(alive ? mixHex(paint, trim, .22) : wood, sx, mid + offset, .035, .086, .017, .014);
        }
        if (nz < 0 || nx < 0 || (j + i + p.style) % 2) continue;
        box(m.tileDark, u, low - .037, .062, .32, .059, .107);
        box(m.tile, u, low - .013, .062, .34, .021, .117);
        box(m.gardenSoil, u, low, .062, .305, .009, .087);
        if (alive) for (let k = -1; k <= 1; k++) {
          const seed = p.style + i + k + j;
          fb.add(flowerGeo(k ? 'cosmos' : 'daisy', seed, true, seed, 1),
            ...at(u + k * .101, low, .077), seed, k ? .4 : .48);
        }
      }
      panel(left, span / 2, y, y + storey);
    }
  }
  b.patch(plaster);
}
