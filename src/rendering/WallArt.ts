import { spotY, WALL, WALL_PIECE } from '../data/wallDecor';
import type { WallSide } from '../core/WallDecor';
import { INNER_WALL } from './HouseArt';
import type { HouseTexName } from './HouseTex';
import { PALETTE } from './Palette';
import type { VPrim } from './Shapes';

type V3 = [number, number, number];

/**
 * Epic #843: how each wall piece looks (data/wallDecor WALL_PIECES), hung flat against its wall: frames and shelves
 * in the house's painted wood, curtains in painted linen, the pennant in painted felt, paintings and photos as
 * pictures. Drawn about a spot on a face of a wall, into whatever sink the caller has (the room, or a hologram).
 */
export interface WallSink {
  add(type: VPrim, hex: string, p: V3, s: V3 | number, glow?: number): void;
  /** a box in one of the house's painted textures (HouseTex), tinted `hex` */
  tex?(name: HouseTexName, hex: string, p: V3, s: V3): void;
  /**
   * a flat picture: image `img` (a painted texture by name, or a photo's data URL), its middle `p`, `w` × `h`, facing
   * `normal` with its right edge toward `right`; `pennant`: a felt triangle, its point to the right
   */
  pic?(img: string, p: V3, w: number, h: number, right: V3, normal: V3, shape?: 'quad' | 'pennant'): void;
  /** a bulb that glows after dark (the string lights) */
  bulb?(p: V3, r: number): void;
  /** a clock's hands, turning with the garden's time: the face's middle, which way it looks, its radius */
  hands?(p: V3, normal: V3, right: V3, r: number): void;
}

/** Where a piece hangs: the face of its wall, the middle of its stretch along it (cells), and its spot. */
export interface WallPlace {
  side: WallSide;
  /** the line the wall stands on (z for n/s, x for e/w; cells) */
  line: number;
  /** the middle of the piece along the wall (cells) */
  along: number;
  high: boolean;
  /** an inner wall (its faces stand half its thickness off the line) */
  inner: boolean;
  /** curtains: where their hem hangs (m above the floor; higher over furniture under the window) */
  bottom?: number;
}

/** The painted pictures a framed picture shows (one per spot, by `seed`), and a photo frame's own when empty. */
export const PAINTINGS = ['painting-hills', 'painting-flowers', 'painting-sea'] as const;
export const PHOTO_DEFAULT = 'painting-house';

const W = PALETTE.walls;

/** A piece's own frame: from its offsets (across to the right, up, out from the wall) to the world, and sizes. */
export function wallFrame(o: V3, pl: WallPlace) {
  const off = pl.inner ? INNER_WALL.thick / 2 : 0;
  const n: V3 = pl.side === 'n' ? [0, 0, 1] : pl.side === 's' ? [0, 0, -1] : pl.side === 'w' ? [1, 0, 0] : [-1, 0, 0];
  // a viewer facing the wall sees its right edge this way
  const r: V3 = pl.side === 'n' ? [1, 0, 0] : pl.side === 's' ? [-1, 0, 0] : pl.side === 'w' ? [0, 0, -1] : [0, 0, 1];
  const ns = pl.side === 'n' || pl.side === 's';
  const face = pl.side === 'n' || pl.side === 'w' ? pl.line + off : pl.line - off;
  const base: V3 = ns ? [o[0] + pl.along, o[1], o[2] + face] : [o[0] + face, o[1], o[2] + pl.along];
  return {
    normal: n,
    right: r,
    /** u across (m, to the right), y above the floor, d out from the wall face */
    at: (u: number, y: number, d: number): V3 => [base[0] + r[0] * u + n[0] * d, base[1] + y, base[2] + r[2] * u + n[2] * d],
    size: (su: number, sy: number, sd: number): V3 => (ns ? [su, sy, sd] : [sd, sy, su]),
  };
}

/**
 * Draws a piece. `seed` picks a framed picture's painting; `photo` is a photo frame's photo (its data URL; none shows
 * the frame's own picture). Curtains are drawn round the window at `along` (their stretch's window's middle).
 */
export function drawWallPiece(b: WallSink, kind: string, o: V3, pl: WallPlace, seed = 0, photo?: string) {
  const def = WALL_PIECE[kind];
  if (!def) return;
  const f = wallFrame(o, pl);
  const y = def.window ? 0 : spotY(pl.high);
  const box = (hex: string, u: number, yy: number, d: number, su: number, sy: number, sd: number, glow?: number) => b.add('box', hex, f.at(u, yy, d), f.size(su, sy, sd), glow);
  const wood = (hex: string, u: number, yy: number, d: number, su: number, sy: number, sd: number) => (b.tex ? b.tex('wood', hex, f.at(u, yy, d), f.size(su, sy, sd)) : box(hex, u, yy, d, su, sy, sd));
  const picture = (img: string, u: number, yy: number, d: number, w: number, h: number, shape?: 'quad' | 'pennant') => {
    if (b.pic) b.pic(img, f.at(u, yy, d), w, h, f.right, f.normal, shape);
    else box(W.mount, u, yy, d, w, h, 0.01);
  };
  /** a frame of four wooden sides round a picture `w` × `h` */
  const frame = (hex: string, w: number, h: number, t: number, d: number) => {
    wood(hex, 0, y + h / 2 - t / 2, d / 2, w, t, d);
    wood(hex, 0, y - h / 2 + t / 2, d / 2, w, t, d);
    for (const s of [-1, 1]) wood(hex, s * (w / 2 - t / 2), y, d / 2, t, h - 2 * t, d);
  };
  switch (kind) {
    case 'picture': {
      frame(W.frame, def.w, def.h, 0.06, def.d);
      picture(PAINTINGS[Math.abs(seed) % PAINTINGS.length], 0, y, 0.012, def.w - 0.1, def.h - 0.1);
      return;
    }
    case 'photoframe': {
      frame(W.frameDark, def.w, def.h, 0.035, def.d);
      box(W.mount, 0, y, 0.008, def.w - 0.06, def.h - 0.06, 0.012); // a thin cream mount round the photo
      picture(photo ?? PHOTO_DEFAULT, 0, y, 0.016, def.w - 0.1, def.h - 0.1); // the photo as big as the mount lets it be
      return;
    }
    case 'wallshelf': {
      // the board a little below the spot's middle, so the brackets under it and the things on it both stay inside the
      // shelf's own height
      const top = y - 0.035;
      wood(W.shelf, 0, top, def.d / 2, def.w, 0.04, def.d);
      for (const s of [-1, 1]) wood(W.frameDark, s * (def.w / 2 - 0.1), top - 0.075, 0.07, 0.035, 0.12, 0.13); // the brackets
      // on it: a jar, a little pot of green, two books leaning
      b.add('cylinder', W.jar, f.at(-0.24, top + 0.1, 0.11), [0.09, 0.16, 0.09]);
      b.add('cylinder', W.pot, f.at(0.02, top + 0.07, 0.11), [0.11, 0.1, 0.11]);
      for (let i = 0; i < 3; i++) b.add('sphere', W.leaf[i], f.at(0.02 + (i - 1) * 0.035, top + 0.15 + (i % 2) * 0.03, 0.11), 0.05);
      box(W.book[0], 0.22, top + 0.1, 0.11, 0.04, 0.17, 0.13);
      box(W.book[1], 0.27, top + 0.09, 0.11, 0.04, 0.15, 0.12);
      return;
    }
    case 'pennant': {
      // the cord it hangs by, the stick and the felt under it, all inside the pennant's own height
      b.add('box', W.cord, f.at(0, y + def.h / 2 - 0.02, 0.01), f.size(0.01, 0.04, 0.01));
      wood(W.stick, 0, y + def.h / 2 - 0.055, 0.02, def.w + 0.06, 0.03, 0.03); // the stick it hangs from
      picture('pennant', 0, y - 0.025, 0.025, def.w, def.h - 0.09, 'pennant');
      return;
    }
    case 'mirror': {
      b.add('sphere', W.brass, f.at(0, y, 0.015), f.size(def.w, def.h, 0.03));
      b.add('sphere', W.mirror, f.at(0, y, 0.026), f.size(def.w - 0.07, def.h - 0.07, 0.03), 0.25);
      b.add('sphere', W.mirrorShine, f.at(-0.08, y + 0.09, 0.04), f.size(0.07, 0.12, 0.01), 0.4); // a gleam
      return;
    }
    case 'wallclock': {
      b.add('sphere', W.clockRim, f.at(0, y, 0.025), f.size(def.w, def.h, 0.05));
      b.add('sphere', W.clockFace, f.at(0, y, 0.04), f.size(def.w - 0.06, def.h - 0.06, 0.04));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = (def.w - 0.12) / 2;
        box(W.clockHand, Math.sin(a) * r, y + Math.cos(a) * r, 0.062, i % 3 ? 0.012 : 0.022, i % 3 ? 0.012 : 0.03, 0.005);
      }
      if (b.hands) b.hands(f.at(0, y, 0.068), f.normal, f.right, def.w / 2 - 0.05);
      else {
        box(W.clockHand, 0, y + 0.06, 0.066, 0.016, 0.12, 0.006);
        box(W.clockHand, 0.07, y, 0.068, 0.14, 0.012, 0.006);
      }
      return;
    }
    case 'hangingplant': {
      wood(W.frameDark, 0, y + 0.2, def.d / 2, 0.04, 0.04, def.d); // the bracket out from the wall
      wood(W.frameDark, 0, y + 0.1, 0.02, 0.04, 0.2, 0.03);
      for (const s of [-1, 1]) b.add('box', W.cord, f.at(s * 0.06, y + 0.07, def.d - 0.06), f.size(0.01, 0.26, 0.01));
      b.add('cylinder', W.pot, f.at(0, y - 0.1, def.d - 0.06), [0.2, 0.15, 0.2]);
      b.add('cylinder', W.soil, f.at(0, y - 0.03, def.d - 0.06), [0.17, 0.01, 0.17]);
      // leaves heaped on top, and trailing over the rim
      let s = 843 + seed;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 9; i++) b.add('sphere', W.leaf[i % 3], f.at((rnd() - 0.5) * 0.24, y + (rnd() * 0.08 - 0.01), def.d - 0.06 + (rnd() - 0.5) * 0.16), 0.055 + rnd() * 0.03);
      // trailing down no lower than the piece's own height, so a piece hung low below it stays clear
      for (const side of [-1, 1])
        for (let k = 0; k < 4; k++) b.add('sphere', W.leaf[(k + (side > 0 ? 1 : 0)) % 3], f.at(side * (0.1 + 0.015 * k), y - 0.08 - k * 0.045, def.d - 0.06 + 0.06), 0.035);
      return;
    }
    case 'stringlights': {
      // a loop of wire from two hooks, dipping in the middle, a bulb every so often along it
      const n = 9;
      const sag = 0.12;
      const pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([(t - 0.5) * def.w, y + def.h / 2 - 0.04 - sag * 4 * t * (1 - t)]);
      }
      for (const s of [-1, 1]) box(W.brass, s * (def.w / 2), y + def.h / 2 - 0.03, 0.01, 0.025, 0.025, 0.02); // the hooks
      for (let i = 0; i < n; i++) {
        const [u0, y0] = pts[i];
        const [u1, y1] = pts[i + 1];
        const len = Math.hypot(u1 - u0, y1 - y0);
        box(W.wire, (u0 + u1) / 2, (y0 + y1) / 2, 0.02, len, 0.008 + Math.abs(y1 - y0) * 0.9, 0.008);
      }
      for (let i = 1; i < n; i++) {
        const [u, yy] = pts[i];
        const drop = i % 2 ? .035 : .068;
        const r = i % 2 ? .026 : .034;
        box(W.wire, u, yy - drop/2, .023, .009, drop, .009);
        b.add('cylinder', W.brass, f.at(u, yy - drop + .009, .023), [.037,.021,.037]);
        const p = f.at(u, yy - drop - r + .003, .023);
        if (b.bulb) b.bulb(p, r);
        else b.add('sphere', W.bulb, p, 2*r);
      }
      return;
    }
    case 'curtains': {
      // a brass rail over the window, a gathered panel each side, tied back with a band
      const half = 0.44 + WALL.curtain.past;
      const top = WALL.curtain.top;
      box(W.brass, 0, top - 0.04, 0.07, half * 2 + 0.1, 0.03, 0.03);
      for (const s of [-1, 1]) b.add('sphere', W.brass, f.at(s * (half + 0.06), top - 0.04, 0.07), 0.05);
      const panel = 0.26;
      const bottom = pl.bottom ?? WALL.curtain.bottom;
      for (const s of [-1, 1]) {
        const cu = s * (half - panel / 2);
        // folds: narrow strips standing out a little more and a little less
        for (let k = 0; k < 4; k++) {
          const u = cu + (k - 1.5) * (panel / 4);
          const d = 0.05 + (k % 2) * 0.025;
          const strip = (hex: string, uu: number, yy: number, dd: number, su: number, sy: number, sd: number) =>
            b.tex ? b.tex('linen', hex, f.at(uu, yy, dd), f.size(su, sy, sd)) : box(hex, uu, yy, dd, su, sy, sd);
          strip(W.curtain, u, (top - 0.06 + bottom) / 2, d, panel / 4 + 0.01, top - 0.06 - bottom, 0.02);
        }
        box(W.curtainBand, cu, bottom + (top - bottom) * 0.38, 0.09, panel + 0.03, 0.05, 0.03); // the tie-back
      }
      return;
    }
  }
}
