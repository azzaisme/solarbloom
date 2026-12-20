import { islandTones as tones } from './Palette';
import { Buf, card, hex, norm, puff, rng, scaleC, tube, type TreeGeo, type V } from './TreeGen';

export const produceColours = [tones.coral4, tones.moss15, tones.honey10, tones.orchid1];
const trays: TreeGeo[] = [];

/** One reusable tray per crop. The extra pair sits in the hollows
 * between the lower fruit, with the stems tilted away from the slats. */
export function marketProduce(kind: number): TreeGeo {
  if (trays[kind]) return trays[kind];
  const b = new Buf();
  const random = rng(716 + kind);
  const skin = hex(produceColours[kind]);
  const stem = hex(tones.cedar11);
  for (let i = 0; i < 8; i++) {
    const upper = i >= 6;
    const x = upper ? (random() - .5) * .02 : (i % 2 - .5) * .108;
    const z = upper ? (i - 6.5) * .121 : (Math.floor(i / 2) - 1) * .119;
    const r = .052 + random() * .005;
    const h = kind === 1 ? .071 : .055;
    const y = .033 + h + (upper ? .077 : 0);
    const base = scaleC(skin, .85 + random() * .33);
    puff(b, { c: [x, y, z], r: [r, h, r], base, light: scaleC(base, 1.26), dark: scaleC(base, .53),
      detail: 1, seed: 81 * kind + i, flex: 0, lump: .05, leafy: false });
    if (!upper && i % 3 !== 0) continue;
    const a = random() * Math.PI * 2;
    const tip: V = [x + .009 * Math.cos(a), y + h + .018, z + .009 * Math.sin(a)];
    tube(b, [[x, y + h - .014, z], tip], [.005, .003], 5, [stem, stem], [0, 0]);
    card(b, [tip[0], tip[1] - .007, tip[2]], norm([Math.cos(a), .23, Math.sin(a)]), [0, 1, 0],
      .052, .032, hex(tones.moss15), hex(tones.jade1), 0, 0);
  }
  return trays[kind] = b.done();
}
