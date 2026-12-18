/**
 * Look 3 (#105): small plants as cached geometry templates — grass clumps (3.3), flower species (3.4), leafy and
 * flowering shrubs (3.6), ivy and vines (3.8) and banners (3.10).
 *
 * Pure geometry in the tree template format (`TreeGeo`: x, y, z, flex per vertex; linear RGBA bytes), so the chunk
 * renderer stamps them into its merged, wind-swaying foliage mesh (one draw call per chunk) and Look 6's
 * transition hooks can stamp the same templates on their own. Flex is 0 at the roots and rises toward tips and
 * cloth hems; the foliage shader's wind sways by it (Foliage.ts).
 *
 * Cards (leaves, petals, blades, cloth) are emitted with both windings, so they read from every side without a
 * second, double-sided material.
 */
import {
  Buf, puff, tube, plate, hex, mix, scaleC, add, mul, norm, cross, rng, card, leafShell, buildShrub, setShrubBuilder,
  type TreeGeo, type Lod, type V, type C,
} from './TreeGen';
import { PALETTE } from './Materials';

export { card, leafShell };

/** A thin tapered blade (one triangle each side). */
function blade(B: Buf, p: V, tipP: V, w: number, face: V, col: C, tipC: C, flex: number, rootFlex = 0) {
  const dir = norm(add(tipP, mul(p, -1)));
  const side = norm(cross(dir, face));
  const n = norm(add(mul([0, 1, 0], 0.7), mul(face, 0.3)));
  const l = add(p, mul(side, w / 2));
  const r = add(p, mul(side, -w / 2));
  const a = B.v(l, n, col, rootFlex), b = B.v(r, n, col, rootFlex), c = B.v(tipP, n, tipC, flex);
  B.tri(a, b, c);
  B.tri(a, c, b);
}

const UP: V = [0, 1, 0];

// ───────────── grass (3.3) ─────────────

/** Broad arching blades break up the straight tufts. Their tips turn out into the light. */
function arch(B: Buf, p: V, end: V, width: number, base: C, tip: C, flex: number) {
  const outward = norm([end[0] - p[0], 0, end[2] - p[2]]);
  const side = mul(cross(outward, UP), width * 0.5);
  const knee = mix(p, end, 0.3);
  knee[1] = end[1] * 0.72;
  const mid = mix(base, tip, 0.56);
  const n = norm(add(UP, mul(outward, -0.8)));
  const a = B.v(add(p, side), n, base, 0);
  const b = B.v(add(p, mul(side, -1)), n, base, 0);
  const c = B.v(add(knee, mul(side, 0.66)), n, mid, flex * 0.54);
  const d = B.v(add(knee, mul(side, -0.66)), n, mid, flex * 0.54);
  const e = B.v(end, UP, tip, flex);
  B.tri(a, b, c); B.tri(c, b, d); B.tri(c, d, e);
  B.tri(a, c, b); B.tri(c, d, b); B.tri(c, e, d);
}

/** Dry weeds poking out of dead ground (stage 0). */
export function buildGrass(stage: number, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 4099 + stage * 31 + 5);
  const dead = stage === 0;
  // Trade two straight blades for each extra bend, keeping the same triangle count.
  const arches = dead || lod === 0 ? 0 : lod === 1 ? 2 : 4;
  const n = (lod === 2 ? 16 : lod === 1 ? 11 : 5) - arches * 2;
  const tall = dead ? 0.1 : stage === 1 ? 0.08 : 0.13;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const d = R() * 0.09;
    const p: V = [Math.cos(a) * d, 0, Math.sin(a) * d];
    const h = tall * (0.55 + R() * 0.6);
    // blades lean outward from the clump's heart, a few spilling well over (edges overhang neighbours)
    const lean = 0.25 + R() * 0.5;
    const tipP: V = [p[0] + Math.cos(a) * h * lean, h, p[2] + Math.sin(a) * h * lean];
    const base = scaleC(hex(PALETTE.bladeBase[stage]), (dead ? 0.88 : 0.55) + R() * 0.24);
    const tip = mix(scaleC(hex(PALETTE.bladeTip[stage]), 0.88 + R() * 0.24), base, R() * 0.2);
    B.shoots.push({ first: B.n, root: p });
    if (i < arches) arch(B, p, tipP, 0.029 + R() * 0.012, base, tip, 0.35 + h * 3);
    else blade(B, p, tipP, 0.016 + R() * 0.01, norm([-Math.sin(a), 0, Math.cos(a)]), base, tip, 0.35 + h * 3);
  }
  return B.done();
}

// ───────────── flowers (3.4) ─────────────

export type FlowerSpecies = 'daisy' | 'cosmos' | 'lavender' | 'sunflower' | 'wild';
export const FLOWER_SPECIES: FlowerSpecies[] = ['daisy', 'cosmos', 'lavender', 'sunflower', 'wild'];
/** Petal colours per species (one per clump, Look 2.4 will own the exact values). */
export const FLOWER_COLOURS: Record<FlowerSpecies, string[]> = {
  daisy: PALETTE.flowerDaisy,
  cosmos: PALETTE.flowerCosmos,
  lavender: PALETTE.flowerLavender,
  sunflower: PALETTE.flowerSunflower,
  wild: PALETTE.flowerWild,
};
const STEM = hex(PALETTE.stem);
const STEM_DARK = hex(PALETTE.stemDark);
const LEAF = hex(PALETTE.stemLeaf);
const LEAF_LIGHT = hex(PALETTE.stemLeafLight);

/** A cupped corolla. Each pair of shoulders shares a valley with the next petal.
 * Distant flowers keep a single tip per petal. The same seed drives both sides. */
function head(B: Buf, c: V, face: V, petals: number, L: number, w: number, col: C, centre: C, cr: number, flex: number, cup: number, R: () => number, twoSided = false, detailed = false) {
  const ax = norm(Math.abs(face[1]) < 0.9 ? cross(face, UP) : cross(face, [1, 0, 0]));
  const ay = cross(face, ax);
  const off = R() * Math.PI;
  const step = 2 * Math.PI / petals;
  const tips = detailed ? [0.18, 0.5, 0.82] : [0.5];
  const radius = cr + L;
  const throat = mix(scaleC(col, 0.45), hex(PALETTE.flowerCentre), 0.26);
  const rim = mix(col, [1, 1, 1], twoSided ? 0.055 : 0.17);
  const radial = (a: number) => add(mul(ax, Math.cos(a)), mul(ay, Math.sin(a)));
  for (const side of twoSided ? [1, -1] : [1]) {
    const n = mul(face, side);
    const origin = add(c, mul(n, 0.0006));
    const ctr = B.v(origin, n, throat, flex);
    const ring: number[] = [];
    for (let i = 0; i < petals; i++) {
      const a = off + step * i;
      const d = radial(a);
      const curl = 0.5 + 0.5 * Math.sin(13 * off + i * 2.4);
      const valley = add(origin, mul(d, cr + w * 0.58));
      ring.push(B.v(valley, norm(add(n, mul(d, -cup))), scaleC(col, 0.78), flex));
      const lift = L * cup * (0.54 + curl * 0.85) + L * 0.06;
      for (const t of tips) {
        const ray = radial(a + step * t);
        const round = t === 0.5 ? 1 : 0.84;
        const point = add(add(origin, mul(ray, radius * round * (0.97 + curl * 0.1))), mul(face, lift * round));
        const normal = norm(add(add(n, mul(ray, -cup * 1.5)), mul(radial(a + Math.PI / 2), t - 0.5)));
        ring.push(B.v(point, normal, t === 0.5 ? rim : col, flex * 1.035));
      }
    }
    const fan = (center: number, edge: number[]) => {
      if (side < 0) edge.reverse();
      for (let i = 0; i < edge.length; i++) B.tri(center, edge[i], edge[(i + 1) % edge.length]);
    };
    fan(ctr, ring);

    // Rounded pollen cushion, with a honey-coloured edge around the seed head.
    const count = detailed ? (twoSided && side > 0 ? 10 : 6) : 5;
    const crown = B.v(add(origin, mul(n, cr * 0.52)), n, scaleC(centre, 1.25), flex);
    const edge: number[] = [];
    for (let i = 0; i < count; i++) {
      const ray = radial(off + i * Math.PI * 2 / count);
      const p = add(add(origin, mul(n, cr * 0.16)), mul(ray, cr * 1.18));
      const tint = twoSided ? mix(centre, col, i % 2 ? 0.16 : 0.05) : scaleC(centre, 0.72);
      edge.push(B.v(p, norm(add(n, mul(ray, 0.85))), tint, flex));
    }
    fan(crown, edge);
  }
}

/** A stem: one thin tapered blade each side (2 triangles). */
function stem(B: Buf, base: V, top: V, r: number, flex: number) {
  blade(B, base, top, r * 2.2, norm([0.6, 0, 0.8]), STEM_DARK, STEM, flex);
}

/**
 * A clump of one species in one colour. `open` false = buds (Blooming's first flowers); sizes in tiles follow the
 * reference: most flowers 0.08–0.2 tall, sunflowers and spikes up to ~0.35.
 */
export function buildFlowers(sp: FlowerSpecies, colour: number, open: boolean, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 7717 + FLOWER_SPECIES.indexOf(sp) * 131 + colour * 17 + (open ? 3 : 0));
  const pc = hex(FLOWER_COLOURS[sp][colour % FLOWER_COLOURS[sp].length]);
  const detail = lod > 0;
  // Phase 6: fewer plants a clump (there are about 2.5x the clumps, each drawn about 1.5x the size)
  const plants = sp === 'sunflower' ? 2 : sp === 'wild' ? 5 : sp === 'lavender' ? 3 : sp === 'daisy' ? 4 : 3;
  const spread = sp === 'sunflower' ? 0.07 : 0.09;
  const grow = open ? 1 : 0.7;
  // Look 3.5: each clump sits on a low mound of leaves (the reference's flowers grow out of foliage, not bare soil)
  // Phase 6: a low rosette of leaves at the foot of each clump (leaves, not a smooth green mound); the tiny lawn
  // flowers ('wild') have none.
  const mr = spread + 0.035;
  if (sp !== 'wild') {
    const nl = detail ? 5 : 4;
    for (let i = 0; i < nl; i++) {
      const a = (i / nl) * Math.PI * 2 + R() * 0.8;
      const d: V = norm([Math.cos(a), 0.3 + R() * 0.35, Math.sin(a)]);
      const Ll = mr * (0.9 + R() * 0.5);
      const root: V = [Math.cos(a) * 0.01, 0.004, Math.sin(a) * 0.01];
      B.shoots.push({ first: B.n, root });
      card(B, root, d, UP, Ll, Ll * 0.5, scaleC(LEAF, 0.8 + R() * 0.3), LEAF_LIGHT, 0.1, 0.35);
    }
  }
  for (let i = 0; i < plants; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R()) * spread;
    const base: V = [Math.cos(a) * d, 0, Math.sin(a) * d];
    const lean: V = [(R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.04];
    const H = grow * (sp === 'sunflower' ? 0.28 + R() * 0.07 : sp === 'lavender' ? 0.17 + R() * 0.13 : sp === 'cosmos' ? 0.12 + R() * 0.08 : sp === 'daisy' ? 0.07 + R() * 0.05 : 0.055 + R() * 0.035);
    const top: V = add(add(base, [0, H, 0]), lean);
    const fx = 0.5 + H * 2.2;
    B.shoots.push({ first: B.n, root: base });
    stem(B, base, top, sp === 'sunflower' ? 0.008 : 0.0035, fx);
    // leaves low on the stem
    if (detail && sp !== 'wild') {
      const nl = sp === 'sunflower' ? 2 : 1;
      for (let k = 0; k < nl; k++) {
        const la = R() * Math.PI * 2;
        const y = H * (0.15 + 0.35 * R());
        const dir = norm([Math.cos(la), 0.5 + R() * 0.4, Math.sin(la)]);
        const Ls = sp === 'sunflower' ? 0.075 : sp === 'lavender' ? 0.045 : 0.035;
        card(B, add(base, [lean[0] * (y / H), y, lean[2] * (y / H)]), dir, UP, Ls, Ls * (sp === 'lavender' ? 0.25 : 0.55), LEAF, LEAF_LIGHT, fx * y / H, fx * (y + Ls * dir[1]) / H);
      }
    }
    if (sp !== 'lavender') B.shoots[B.shoots.length - 1].bud = { first: B.n, centre: top };
    if (!open) {
      // a closed bud, green with a hint of its colour
      const bc = mix(hex(PALETTE.bud), pc, 0.45);
      if (sp === 'lavender') for (let k = 0; k < 3; k++) puff(B, { c: add(top, [0, -k * 0.018, 0]), r: [0.007, 0.012, 0.007], base: bc, light: mix(bc, pc, 0.4), dark: scaleC(bc, 0.7), flex: fx, seed: k, detail: 0, lump: 0 });
      else puff(B, { c: top, r: [0.012, 0.016, 0.012].map((v) => v * (sp === 'sunflower' ? 2 : 1)) as V, base: bc, light: mix(bc, pc, 0.5), dark: scaleC(bc, 0.7), flex: fx, seed: i, detail: 0, lump: 0 });
      continue;
    }
    switch (sp) {
      case 'daisy': {
        const face = norm([(R() - 0.5) * 0.6, 1, (R() - 0.5) * 0.6]);
        head(B, top, face, detail ? 7 : 6, 0.034, 0.012, pc, hex(PALETTE.flowerCentre), 0.01, fx, 0.22, R, false, detail);
        break;
      }
      case 'cosmos': {
        const face = norm([(R() - 0.5) * 0.8, 1, (R() - 0.5) * 0.8]);
        head(B, top, face, detail ? 6 : 5, 0.044, 0.03, pc, hex(PALETTE.flowerSunflower[0]), 0.01, fx, 0.34, R, false, detail);
        break;
      }
      case 'sunflower': {
        // a big head turned toward the sun / camera side
        const face = norm([0.45 + (R() - 0.5) * 0.3, 0.55, 0.7 + (R() - 0.5) * 0.3]);
        head(B, top, face, 8, 0.036, 0.016, pc, hex(PALETTE.sunflowerDisc), 0.03, fx, 0.14, R, true, detail);
        break;
      }
      case 'lavender': {
        // a spike of small buds round the top third of the stem
        const n = 6;
        for (let k = 0; k < n; k++) {
          const y = H * (0.62 + 0.38 * (k / n));
          const ba = k * 2.4 + R();
          const p = add(base, [lean[0] * (y / H), y, lean[2] * (y / H)]);
          const dir = norm([Math.cos(ba), 0.9, Math.sin(ba)]);
          const s = 0.016 * (1 - 0.4 * (k / n));
          const shade = scaleC(pc, 0.62 + 0.34 * R());
          const lilac = mix(pc, [1, 1, 1], 0.12 + 0.25 * k / n);
          const root = fx * y / H;
          const tip = root + fx * s / H;
          if (detail) card(B, p, dir, UP, s * 1.75, s * 1.25, shade, lilac, root, tip, 0.6);
          else blade(B, p, add(p, mul(dir, s * 1.6)), s, norm([-dir[2], 0, dir[0]]), shade, lilac, tip, root);
        }
        break;
      }
      default: {
        // filler: tiny four-petal dots
        const face = norm([(R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5]);
        const col = hex(FLOWER_COLOURS.wild[(colour + i) % FLOWER_COLOURS.wild.length]);
        head(B, top, face, 5, 0.017, 0.012, col, hex(PALETTE.flowerCore), 0.004, fx, 0.15, R);
      }
    }
  }
  return B.done();
}

// ───────────── shrubs (3.6) ─────────────

/** A leafy shrub: stems and leaves (Phase 6, see TreeGen.buildShrub); `flowering` adds bougainvillea-coloured petals. */
export function buildLeafyShrub(variant: number, lod: Lod, flowering = false): TreeGeo {
  return buildShrub(variant, lod, flowering, hex(PALETTE.bougainvillea[variant % PALETTE.bougainvillea.length]));
}

// ───────────── reeds (P7-E28) ─────────────

/**
 * P7-E28 (#714): a clump of reeds and rushes for a bank: tall narrow blades standing almost upright, a few with a
 * brown seed head. About 0.22–0.4 tall, so they read at the water's edge without walling off the path.
 */
export function buildReeds(variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 6151 + 77);
  const n = lod === 2 ? 11 : lod === 1 ? 8 : 4;
  const base = hex(PALETTE.reed[0]), tip = hex(PALETTE.reed[1]), headC = hex(PALETTE.reedHead);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const d = R() * 0.07;
    const p: V = [Math.cos(a) * d, 0, Math.sin(a) * d];
    const h = 0.22 + R() * 0.18;
    const rush = lod > 0 && i % 4 === 0;
    const lean = rush ? 0.06 + R() * 0.09 : 0.25 + R() * 0.48;
    const end: V = [p[0] + Math.cos(a) * h * lean, h, p[2] + Math.sin(a) * h * lean];
    const k = 0.88 + R() * 0.24;
    const flex = 0.3 + h * 2.5;
    if (rush) {
      // A single continuous stem and seed head. Shared rings keep the head
      // attached when a gust or restoration wave bends the stem.
      const at = (t: number) => mix(p, end, t);
      tube(B, [p, at(0.78), at(0.81), at(0.96), end], [0.007, 0.005, 0.014, 0.013, 0.005], 5,
        [base, tip, headC, scaleC(headC, 1.45), mix(headC, tip, 0.35)],
        [0, flex * 0.78, flex * 0.81, flex * 0.96, flex]);
    } else if (lod > 0) {
      arch(B, p, end, 0.029 + R() * 0.015, scaleC(base, k), mix(scaleC(tip, k), LEAF_LIGHT, 0.38), flex);
    } else {
      blade(B, p, end, 0.025, norm([-Math.sin(a), 0, Math.cos(a)]), base, tip, flex);
    }
  }
  return B.done();
}

// ───────────── vines and ivy (3.8) ─────────────

/**
 * One tile of ivy hanging from an edge: strands run down from y = 0 along the x = 0…1 edge, on the z = 0 face,
 * leaves facing +z. `stage` 0 dead (sparse, dry, short) … 4 lush with flowers; `hang` the drop in tiles.
 */
export function buildVine(stage: number, hang: number, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 6151 + stage * 97 + Math.round(hang * 10));
  const dead = stage === 0;
  const strands = dead ? 2 : stage >= 3 ? 5 : 3;
  const grow = dead ? 0.35 : [0, 0.45, 0.7, 1, 1.1][stage];
  for (let i = 0; i < strands; i++) {
    const x0 = (i + 0.2 + R() * 0.6) / strands;
    const L = hang * grow * (0.5 + R() * 0.6);
    const drift = (R() - 0.5) * 0.12;
    const pts: V[] = [[x0, 0.02, 0.03], [x0 + drift * 0.5, -L * 0.5, 0.035], [x0 + drift, -L, 0.03]];
    const vc = hex((dead ? PALETTE.vineDry : PALETTE.vine)[0]);
    tube(B, pts, [0.006, 0.005, 0.003], 3, [vc, vc, vc], [0, 0.35, 0.7], false);
    const leaves = Math.min(dead ? 5 : 14, Math.max(1, Math.round((L / 0.05) * (dead ? 0.4 : lod === 0 ? 0.35 : 1))));
    for (let k = 0; k < leaves; k++) {
      const t = (k + 0.5) / leaves;
      const p: V = [x0 + drift * t + (R() - 0.5) * 0.03, -L * t, 0.04 + R() * 0.02];
      const side = k % 2 ? 1 : -1;
      const dir = norm([side * (0.5 + R() * 0.5), -0.3 + R() * 0.5, 0.35 + R() * 0.3]);
      const s = (dead ? 0.045 : 0.065 + R() * 0.035) * (stage === 1 ? 0.75 : 1) * Math.max(1, L / (leaves * 0.05));
      const pal = dead ? PALETTE.vineDry : PALETTE.vine;
      const col = scaleC(hex(pal[1]), 0.8 + R() * 0.4);
      const tip = hex(pal[2]);
      if (!dead && lod >= 2) {
        const joint = t < .5 ? mix(pts[0], pts[1], 2 * t) : mix(pts[1], pts[2], 2 * t - 1);
        ivyBlade(B, joint, dir, s * (1.18 - .38 * t), col, tip, side * .32, .7 * t);
      } else card(B, p, dir, [0, 0, 1], s, s * 0.85, col, tip, 0.2 + t * 0.6, 0.3 + t * 0.7, 0.38, 0.12);
      if (stage >= 3 && !dead && lod > 0 && R() < 0.22) {
        const fc = hex(PALETTE.vineFlower[Math.floor(R() * PALETTE.vineFlower.length)]);
        head(B, add(p, [0, 0, 0.02]), norm([0, 0.2, 1]), 5, 0.018, 0.014, fc, hex(PALETTE.flowerCore), 0.006, 0.3 + t * 0.7, 0.2, R);
      }
    }
  }
  // a creeping run along the top edge, so the vine reads attached
  if (!dead || R() < 0.5) {
    const n = lod === 0 ? 3 : dead ? 3 : 7;
    for (let k = 0; k < n; k++) {
      const x = (k + R()) / n;
      const dir = norm([R() - 0.5, 0.6, 0.6]);
      const s = dead ? 0.04 : 0.06;
      card(B, [x, 0.01, 0.03], dir, [0, 0, 1], s, s * 0.85, scaleC(hex((dead ? PALETTE.vineDry : PALETTE.vine)[1]), 0.85 + R() * 0.3), hex((dead ? PALETTE.vineDry : PALETTE.vine)[2]), 0.1, 0.25, 0.38, 0.12);
    }
  }
  return B.done();
}

// ───────────── banners (3.10) ─────────────

const GOLD = hex(PALETTE.gold);
/**
 * A sun-emblem banner. `kind` 'pole': on a pole with a gold finial (base at the origin, cloth on +x);
 * 'rail': cloth hanging from a rail at y = 0. Dead banners are faded and torn. Cloth sways (flex grows to the hem).
 */
export function buildBanner(kind: 'pole' | 'rail' | 'pennant', alive: boolean, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const cloth = alive ? hex(PALETTE.banner[variant % PALETTE.banner.length]) : hex(PALETTE.bannerFaded);
  const emblem = alive ? hex(PALETTE.bannerEmblem) : hex(PALETTE.bannerEmblemFaded);
  const pennant = kind === 'pennant';
  const W = kind === 'pole' ? 0.2 : pennant ? 0.215 : 0.28;
  const Hc = (kind === 'pole' ? 0.36 : pennant ? 0.274 : 0.32) * (alive ? 1 : 0.8);
  let topY = 0;
  let x0 = 0;
  if (kind === 'pole') {
    const H = 0.95;
    tube(B, [[0, 0, 0], [0, H, 0]], [0.014, 0.011], 5, [hex(PALETTE.poleWood[0]), hex(PALETTE.poleWood[1])], [0, 0.05], false);
    puff(B, { c: [0, H + 0.025, 0], r: [0.024, 0.03, 0.024], base: alive ? GOLD : hex(PALETTE.goldDull), light: hex(PALETTE.lampGlow), dark: scaleC(GOLD, 0.7), flex: 0.05, seed: 1, detail: 1, lump: 0 });
    tube(B, [[0, H - 0.03, 0], [W + 0.02, H - 0.03, 0]], [0.007, 0.007], 4, [hex(PALETTE.poleWood[0]), hex(PALETTE.poleWood[0])], [0.05, 0.08], false);
    topY = H - 0.04;
    x0 = 0.02;
  } else {
    x0 = -W / 2;
    topY = -0.01;
  }
  if (pennant) {
    // Rolled hanging tabs above a tapered, embroidered hem.
    for (const x of [-0.072, 0.072]) {
      tube(B, [[x, 0.012, -0.052], [x, 0.012, 0], [x, -0.024, 0]], [0.009, 0.009, 0.009], 5, [GOLD, GOLD, GOLD], [0, 0, 0], false);
    }
  }
  // Extra samples at the edge of the pennant form a narrow embroidered border.
  const us = pennant && lod > 0 ? [0, 0.045, 0.22, 0.5, 0.78, 0.955, 1] : undefined;
  const vs = pennant && lod > 0 ? [0, 0.06, 0.22, 0.45, 0.65, 0.8, 0.95, 1] : undefined;
  const cols = us ? us.length - 1 : lod === 0 ? 1 : 3;
  const rows = vs ? vs.length - 1 : lod === 0 ? 2 : 5;
  const vtx = (front: boolean) => {
    const ids: number[] = [];
    const nz = front ? 1 : -1;
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const u = us?.[c] ?? c / cols;
        const v = vs?.[r] ?? r / rows;
        const torn = !alive && r === rows && c % 2 === 1 ? -0.05 : 0;
        const wave = Math.sin(u * 3 + v * 2) * 0.01;
        const hem = pennant ? Math.abs(u - 0.5) * 0.115 * v ** 4 : 0;
        const p: V = [x0 + u * W, topY - v * Hc - torn + hem, wave];
        const shade = 0.9 + 0.1 * Math.sin(u * 4 + v * 3);
        const fabric = us && (c === 0 || c === cols || r === rows) ? emblem : cloth;
        ids.push(B.v(p, [0, 0, nz], scaleC(fabric, front ? shade : shade * 0.8), 0.15 + v * 0.75 + (kind === 'pole' ? u * 0.25 : 0)));
      }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = ids[r * (cols + 1) + c], b = ids[r * (cols + 1) + c + 1], cc = ids[(r + 1) * (cols + 1) + c], d = ids[(r + 1) * (cols + 1) + c + 1];
        if (front) {
          B.tri(a, cc, b);
          B.tri(b, cc, d);
        } else {
          B.tri(a, b, cc);
          B.tri(b, d, cc);
        }
      }
  };
  vtx(true);
  vtx(false);
  if (lod > 0) {
    // the sun emblem on both faces: a disc and rays
    const ec: V = [x0 + W / 2, topY - Hc * 0.48, 0];
    for (const s of [1, -1]) {
      const f: V = [0, 0, s];
      plate(B, add(ec, [0, 0, 0.012 * s]), W * 0.17, f, emblem, 0.5, pennant ? 8 : 10);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const dir: V = [Math.cos(a), Math.sin(a), 0];
        card(B, add(add(ec, mul(dir, W * 0.21)), [0, 0, 0.012 * s]), dir, f, W * 0.13, W * 0.07, emblem, emblem, 0.5, 0.55, 0.3, 0);
      }
    }
  }
  return B.done();
}

// ───────────── caches ─────────────

setShrubBuilder((v, lod) => buildLeafyShrub(v, lod)); // far-zoom and planter shrubs are leafy too


const cache = new Map<string, TreeGeo>();
/** A non-negative modulo: variants come from world coordinates, which go negative in the city. */
const pmod = (v: number, n: number) => ((Math.floor(v) % n) + n) % n;
const get = (key: string, make: () => TreeGeo) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
export const FLORA_VARIANTS = 4;
/**
 * Look 3.3: an even carpet of short blades over a whole tile (−0.5…0.5, spilling a little past the edges), on a
 * jittered grid so the lawn reads as soft continuous turf rather than scattered tufts. Lighter tips, darker roots;
 * a slow wave of height across the tile so it isn't a crew cut. ~2 triangles a blade.
 */
export function buildTurf(stage: number, variant: number, lod: Lod): TreeGeo {
  const B = new Buf();
  const R = rng(variant * 7121 + stage * 59 + lod);
  const g = lod >= 2 ? 10 : 7;
  const tall = stage === 1 ? 0.078 : stage === 4 ? 0.113 : 0.096;
  const baseC = scaleC(hex(PALETTE.bladeBase[stage]), 0.55);
  const tipC = mix(hex(PALETTE.bladeTip[stage]), baseC, 0.34);
  for (let j = 0; j < g; j++)
    for (let i = 0; i < g; i++) {
      const x = -0.5 + (i + 0.15 + R() * 0.7) / g * 1.06 - 0.03;
      const z = -0.5 + (j + 0.15 + R() * 0.7) / g * 1.06 - 0.03;
      const wave = Math.sin(x * 8 + z * 5 + variant) * Math.cos(z * 7 - x * 3);
      const h = tall * (0.68 + R() * 0.58) * (0.98 + 0.31 * wave);
      const a = R() * Math.PI * 2;
      const lean = 0.23 + R() * 0.58;
      const tipP: V = [x + Math.cos(a) * h * lean, h, z + Math.sin(a) * h * lean];
      const k = 0.86 + R() * 0.28;
      B.shoots.push({ first: B.n, root: [x, 0, z] });
      blade(B, [x, 0, z], tipP, 0.012 + R() * 0.011, norm([-Math.sin(a), 0, Math.cos(a)]), scaleC(baseC, k), mix(scaleC(tipC, k), baseC, R() * 0.25), 0.3 + h * 4);
    }
  return B.done();
}

export const grassGeo = (stage: number, variant: number, lod: Lod) => get(`g|${stage}|${pmod(variant, FLORA_VARIANTS)}|${lod}`, () => buildGrass(stage, pmod(variant, FLORA_VARIANTS), lod));
export const turfGeo = (stage: number, variant: number, lod: Lod) => get(`t|${stage}|${pmod(variant, FLORA_VARIANTS)}|${lod}`, () => buildTurf(stage, pmod(variant, FLORA_VARIANTS), lod));
export const flowerGeo = (sp: FlowerSpecies, colour: number, open: boolean, variant: number, lod: Lod) =>
  get(`f|${sp}|${pmod(colour, FLOWER_COLOURS[sp].length)}|${open}|${pmod(variant, 3)}|${lod}`, () => buildFlowers(sp, pmod(colour, FLOWER_COLOURS[sp].length), open, pmod(variant, 3), lod));
export const reedGeo = (variant: number, lod: Lod) => get(`r|${pmod(variant, FLORA_VARIANTS)}|${lod}`, () => buildReeds(pmod(variant, FLORA_VARIANTS), lod));
export const leafyShrubGeo = (variant: number, lod: Lod, flowering = false) => get(`s|${pmod(variant, 6)}|${lod}|${flowering}`, () => buildLeafyShrub(pmod(variant, 6), lod, flowering));
/** A cupped ivy blade with a raised midrib, two basal lobes and two pointed shoulders.
 * Leaf vertices share the petiole's position so wind never tears the blade off its stem. */
function ivyBlade(B: Buf, root: V, dir: V, size: number, base: C, tip: C, twist: number, flex = 0) {
  const across = norm(cross([twist, .2, 1], dir));
  const normal = norm(cross(dir, across));
  const at = (x: number, y: number, lift: number) =>
    add(root, mul(add(add(mul(dir, x), mul(across, y)), mul(normal, lift)), size));
  // A heart-shaped base, curled shoulders and a long tapered tip. Vary the
  // width and the curl together so adjacent leaves catch different highlights.
  const width = .96 + twist * .32;
  const vein = mix(tip, [1, 1, .62], .22);
  const centre = B.v(at(.34, 0, .1), normal, mix(base, tip, .58), flex + .06);
  for (const s of [-1, 1]) {
    const w = width * s;
    const edgeNormal = norm(add(normal, mul(across, s * .64)));
    const edge = [
      B.v(root, normal, scaleC(base, .61), flex),
      B.v(at(-.055, .22 * w, .08), edgeNormal, base, flex + .035),
      B.v(at(.075, .42 * w, .025), edgeNormal, mix(base, tip, .27), flex + .06),
      B.v(at(.23, .34 * w, -.02), normal, base, flex + .07),
      B.v(at(.36, .49 * w, -.047 + twist * s * .09), edgeNormal, mix(base, tip, .55), flex + .1),
      B.v(at(.53, .27 * w, -.02), normal, base, flex + .12),
      B.v(at(1, 0, -.085), norm(add(normal, mul(dir, .45))), tip, flex + .2),
    ];
    for (let j = 1; j < edge.length; j++) {
      B.tri(centre, edge[j - 1], edge[j]);
      B.tri(centre, edge[j], edge[j - 1]);
    }
  }
  const a = B.v(at(.34, -.028, .105), normal, vein, flex + .06);
  const b = B.v(at(.34, .028, .105), normal, vein, flex + .06);
  const c = B.v(at(.93, 0, -.061), normal, tip, flex + .185);
  B.tri(a, b, c);
  B.tri(c, b, a);
}

/** Dress the near half of a relay cable. X follows its horizontal run, Y samples
 * the actual cable (including cliff lifts). Both halves finish atop the wire.
 * Built with the network, never cached by world coordinates. */
export function fairyIvyGeo(path: V[], bulbs: number, seed: number, surface?: (x: number, z: number) => number): TreeGeo {
  const B = new Buf(), R = rng(seed * 7919 + 1259);
  const first = path[0], last = path[path.length - 1];
  const length = Math.hypot(last[0] - first[0], last[2] - first[2]) / 2;
  const pitch = length / bulbs;
  const [stem, base, fresh] = PALETTE.vine.map(hex);
  const deep = scaleC(hex(PALETTE.leaf.forest), .45);
  const cream = mix(hex(PALETTE.vineFlower[1]), GOLD, .16);
  const onWire = (t: number): V => {
    const u = t * (path.length - 1) / 2, i = Math.floor(u);
    const y = path[i][1] + (path[i + 1][1] - path[i][1]) * (u - i);
    return [t * length, y - first[1], 0];
  };
  // One turn between each pair of pendants. The runner crosses above the
  // socket and loops below the cable in the open space between the lights.
  const runner: V[] = [];
  const steps = bulbs * 10;
  for (let j = 0; j <= steps; j++) {
    const t = j / steps;
    const phase = Math.PI * 2 * (j / 10 - .5);
    const p = onWire(t);
    const radius = Math.min(.027, pitch * .15);
    const end = Math.min(1, j / 4, (steps - j) / 4);
    runner.push(add(p, [0, radius * (1 + end * (Math.cos(phase) - 1)), radius * Math.sin(phase)]));
  }
  tube(B, runner, runner.map(() => .008), 4, runner.map(() => stem), runner.map(() => 0), false);
  const scale = Math.min(1, pitch / .31);
  for (let i = 0; i < bulbs; i++) {
    // Young, upright leaves cradle the cap. Older pairs turn out to either side.
    for (let k = 2; k <= 8; k++) {
      const p = runner[i * 10 + k];
      const side = k < 5 ? -1 : 1;
      const out = k % 2 ? 1 : -1;
      const dir = norm([side * (.36 + .54 * R()), .16 + .75 * R(), out * (.52 + R() * .46)]);
      ivyBlade(B, p, dir, scale * (.071 + R() * .065), mix(deep, base, R()), fresh, R() - .5);
    }
    if (i === 0 || pitch < .23) continue;
    // A lighter secondary stem bows between two turns. Each leaf and flower
    // shares its attachment's wind weight, even on the long hanging shoots.
    // Shorten the hanging growth where the wire skims a raised terrace.
    const t = i / (2 * bulbs);
    const floor = surface?.(first[0] + t * (last[0] - first[0]), first[2] + t * (last[2] - first[2]));
    const room = floor === undefined ? Infinity : first[1] + runner[i * 10][1] - floor;
    if (room < .145) continue;
    const sag = Math.min(scale * (.022 + R() ** 2 * .07), room - .14);
    const front = R() < .5 ? -1 : 1;
    const arc: V[] = [], flex: number[] = [];
    for (let k = 0; k <= 6; k++) {
      const bow = Math.sin(Math.PI * k / 6);
      arc.push(add(runner[10 * i - 3 + k], [0, -sag * bow, front * .046 * bow]));
      flex.push(.13 * bow);
    }
    tube(B, arc, arc.map(() => .0045), 3, arc.map(() => base), flex, false);
    // Pairs of small leaves drape over the exposed shoulders of the loop.
    for (const k of [1, 2, 4, 5]) {
      const side = k < 3 ? 1 : -1;
      const dir = norm([side * .68, -.35 - R(), k % 2 ? front : -front]);
      ivyBlade(B, arc[k], dir, (.071 + R() * .034) * scale, mix(base, fresh, R() * .43),
        mix(fresh, GOLD, .25), R() - .5, flex[k]);
    }
    const trailing = (i + seed) % 3 === 0;
    const shoot = [arc[3]], weights = [flex[3]];
    const count = Math.min(trailing ? 6 : R() < .5 ? 1 : 3, Math.floor((room - sag - .10) / .035));
    const curl = (.018 + R() * .026) * front;
    for (let k = 1; k <= count; k++) {
      const t = k / count;
      shoot.push(add(arc[3], [Math.sin(5 * t) * curl, -.035 * k * scale, front * .034 * t]));
      weights.push(.13 + .38 * t);
    }
    tube(B, shoot, shoot.map((_, k) => .004 - .003 * k / count), 3, shoot.map(() => stem), weights, false);
    for (let k = 0; k <= count; k++) {
      const side = k % 2 ? -1 : 1;
      const t = k / count;
      ivyBlade(B, shoot[k], norm([side * .82, -.36 - R(), front * .34]), scale * (.111 - .068 * t),
        mix(base, fresh, .21 + .6 * t), mix(fresh, GOLD, .28), R() - .5, weights[k]);
    }
    if ((i + seed) % 2 === 0) {
      for (const k of [2, 4]) {
        const face = norm([k === 2 ? -.26 : .26, .35, front]);
        const bud = add(arc[k], mul(face, .085));
        tube(B, [arc[k], bud], [.003, .001], 3, [stem, fresh], [flex[k], flex[k]], false);
        head(B, bud, face, 5, k === 2 ? .031 : .021, .017, cream, GOLD, .008, flex[k], .25, R, true, k === 2);
      }
    }
  }
  return B.done();
}

/** Wall-local climbing ivy. X runs along the wall, +Z faces out. The main runner and
 * all side shoots share fixed joints. Only leaf tips and flowers flutter. */
export function cottageIvyGeo(span: number, height: number, gable: boolean, right: boolean,
  alive: boolean, variant: number, detail: boolean): TreeGeo {
  const v = pmod(variant, 6);
  return get(`ivy|${span}|${height}|${gable}|${right}|${alive}|${v}|${detail}`, () => {
    const B = new Buf();
    const path = rng(7351 + v * 173);
    const R = rng(3271 + v * 191);
    const pal = alive ? PALETTE.vine : PALETTE.vineDry;
    const stem = hex(pal[0]), fresh = hex(pal[2]);
    const shade = scaleC(hex(PALETTE.leaf.forest), .35);
    const bloom = hex(PALETTE.vineFlower[v % PALETTE.vineFlower.length]);
    const corner = (x: number, y: number): V => [right ? span - x : x, y, .026 + path() * .013];
    // Use a separate seed so petals never change the shape of the climber.
    const flowers = rng(619 + v * 29);
    const cluster = (p: V, side: number) => {
      const face = norm([side * .24, .37, 1]);
      const centre = add(p, mul(face, .117));
      tube(B, [p, centre], [.004, .0025], 3, [stem, stem], [0, .07], false);
      const phase = flowers() * Math.PI;
      for (let j = 0; j < 4; j++) {
        const angle = phase + j * 2.4;
        const spread: V = [Math.cos(angle), Math.sin(angle), 0];
        const radius = j === 0 ? .036 : .016 + flowers() * .01;
        const end = add(centre, add(mul(spread, j === 0 ? 0 : .054), mul(face, j === 0 ? .032 : .014)));
        tube(B, [centre, end], [.0025, .001], 3, [stem, fresh], [.07, .1], false);
        const petals = mix(bloom, [1, .98, .79], j === 0 ? .77 : flowers() * .45);
        head(B, end, norm(add(face, mul(spread, .38))), 5, radius, radius * .64, petals,
          GOLD, radius * .28, .1, .28, flowers, false, j === 0);
      }
    };
    const run = (points: V[], width: number) => {
      let untilBloom = .09 + flowers() * .36;
      tube(B, points, points.map((_, i) => width * (1 - .72 * i / (points.length - 1))),
        3, points.map(() => stem), points.map(() => 0), false);
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const spacing = width < .006 ? .052 : .037;
        const count = Math.ceil(length / (alive ? detail ? spacing : .078 : .14));
        for (let j = 0; j < count; j++) {
          const p = mix(a, b, (j + .18 + .57 * R()) / count);
          const side = (i + j) % 2 ? 1 : -1;
          const along = (i - 1 + (j + .5) / count) / (points.length - 1);
          const young = along ** (width < .007 ? 1.6 : 2.5);
          const dir = norm([side * (.36 + R() * .72), .12 - R() * .96, .19 + R() * .44]);
          const size = alive ? (.098 + R() * .067) * (1 - .59 * young) * Math.min(1, width * 145) : .047;
          const colour = alive ? mix(shade, fresh, .015 + .55 * R() ** 3 + .42 * young) : stem;
          if (alive && detail) {
            ivyBlade(B, p, dir, size, colour, mix(colour, [1, 1, .22], .09 + .44 * young), R() - .5);
            untilBloom -= length / count;
            const room = height + (gable ? .8 * Math.min(p[0], span - p[0]) : -.08) - p[1];
            if (untilBloom <= 0 && room > (gable ? .18 : .14) && width >= .007 && young < .55) {
              cluster(p, side);
              untilBloom = .39 + flowers() * .32;
            }
          } else card(B, p, dir, [0, .28, 1], size, size * .84, colour, fresh, 0, .18, .34, .16);
        }
      }
    };

    // Keep the lower shoots in the solid strip between the corner and the first window.
    const reach = Math.min(.35, span * .14);
    const eave = height - .19;
    const main: V[] = [];
    for (let j = 0; j <= 6; j++)
      main.push(corner(reach * (.37 + .16 * Math.sin(j * 1.5 + v) + path() * .28), eave * j / 6));
    if (gable) {
      // Follow the rake, stopping short of the attic louvres.
      const end = Math.min(1.32, span * .41) * (.71 + .16 * path());
      for (let j = 1; j <= 7; j++) {
        const x = reach * .55 + (end - reach * .55) * j / 7;
        main.push(corner(x, eave + .8 * x - path() * .14 - .12 * Math.sin(j * .81) ** 2));
      }
    } else {
      main.push(corner(reach * .94, eave - .04), corner(reach * 1.21, eave - .01));
    }
    run(main, .014);
    run([main[1], corner(.068, eave * .41), corner(.055, eave * (.58 + .28 * path()))], .008);
    run([main[2], corner(reach * .91, eave * .48), corner(reach, eave * (.66 + .22 * path()))], .008);
    if (gable) {
      run([main[9], corner(reach * .75, eave + .19), corner(.135, eave + .085)], .007);
      // Smaller shoots curl back down under the rake and break up its straight silhouette.
      run([main[12], corner(.36 * span, height + .12), corner(.32 * span, height + .05)], .006);
      if (height > .6) {
        run([main[6], corner(.12, height - .32), corner(.06, height - .49), corner(.14, height - .57)], .006);
        run([main[4], corner(reach, .32), corner(reach * 1.31, .37), corner(reach * 1.52, .32)], .006);
      }
      // A lateral shoot arches over the first window and trails back down the wall.
      const bay = span / Math.floor(span);
      const x = Math.min(span * .46, bay * (.76 + .16 * path()));
      const fork = corner(x, height + .045);
      run([main[11], corner(x * .72, height + .135), fork,
        corner(x - .065, height - .085), corner(x + .02, height - .21 - path() * .12)], .008);
      run([fork, corner(x + .125, height + .11), corner(x + .24, height + .064)], .005);
    }
    // A second, younger plant across the wall, with a different silhouette.
    const y = eave * (.35 + path() * .56);
    const sprout = corner(span - reach * .8, y * .71);
    run([corner(span - .12, 0), corner(span - .075, y * .39), sprout,
      corner(span - reach * .64, y)], .009);
    if (gable && v % 3 !== 0)
      run([sprout, corner(span - reach, eave), corner(span - reach * 1.26, height + .044),
        corner(span - reach * 1.85, height + .12), corner(span - reach * 2.22, height + .08)], .007);
    if (alive && gable && span > 2) {
      // Trace the timber above the windows. The rising shoot stops below the
      // vent, leaving a patch of exposed plaster between the two climbers.
      const beam = corner(span * .51, height + .048);
      run([main[11], corner(span * .37, height + .118), beam,
        corner(span * .59, height + .094), corner(span * .69, height + .062)], .009);
      // A few thin offshoots hang away from the wall and loop back at the tips.
      const trail = (from: V, drop: number, drift: number) => {
        const points = [from];
        for (let k = 1; k <= 6; k++) {
          const t = k / 6;
          points.push(add(from, [drift * Math.sin(4 * t), -drop * t, .074 * Math.sin(t * 2)]));
        }
        run(points, .0045);
      };
      trail(beam, Math.min(height - .04, .37 + .16 * path()), .035);
      trail(main[10], .16 + path() * .1, -.045);
      if (height > .6) trail(main[4], .265, .053);
      const branch = corner(span - .21, eave + .055);
      run([sprout, corner(span - .109, eave * .87), branch,
        corner(span - .37, height + .035), corner(span - .48, height + .13)], .008);
      run([branch, corner(span - .1, eave), corner(span - .062, eave - .13)], .004);
      trail(branch, Math.min(.28, eave), -.07);
    }
    if (!gable && span > 2 && height > .6) {
      // A low runner crosses the plinth and takes hold between door and window.
      const mid = span * .49;
      run([main[0], corner(mid * .5, .068), corner(mid * .83, .037), corner(mid, .17),
        corner(mid - .08, .32), corner(mid + .04, .47), corner(mid, eave)], .009);
    }

    return B.done();
  });
}

export const vineGeo = (stage: number, hang: number, variant: number, lod: Lod) => {
  const hq = Math.max(1, Math.min(6, Math.round(hang * 4))) / 4; // hang in quarter tiles
  return get(`v|${stage}|${hq}|${pmod(variant, FLORA_VARIANTS)}|${lod}`, () => buildVine(stage, hq, pmod(variant, FLORA_VARIANTS), lod));
};
export const bannerGeo = (kind: 'pole' | 'rail' | 'pennant', alive: boolean, variant: number, lod: Lod) => get(`b|${kind}|${alive}|${pmod(variant, 3)}|${lod}`, () => buildBanner(kind, alive, pmod(variant, 3), lod));

/** Flowering runners spill over the two ends of the handrail, leaving the
 * openwork visible. Both faces get leaves, with the roots fixed to the rail. */
export function railGarlandGeo(stage: number, variant: number): TreeGeo {
  const v = pmod(variant, FLORA_VARIANTS);
  return get(`garland|${stage}|${v}`, () => {
    const B = new Buf();
    const R = rng(5791 * v + 71);
    const green = hex(PALETTE.vine[0]);
    const fresh = hex(PALETTE.vine[2]);
    const bloom = hex(PALETTE.vineFlower[v]);
    for (const sign of [-1, 1]) {
      const x = sign < 0 ? 0.12 : 0.88;
      const length = 0.14 + R() * 0.14;
      // Interpolate along the actual stem so the leaf bases ride with it.
      const stem: V[] = [[x - sign * 0.22, 0.012, 0], [x, 0.018, 0.018],
        [x + sign * 0.02, -0.035, 0.069], [x - sign * 0.046, -length, 0.076]];
      const flex = [0, 0.04, 0.12, 0.56];
      tube(B, stem, [0.004, 0.006, 0.005, 0.002], 3, stem.map(() => green), flex, false);
      for (let k = 0; k < 16; k++) {
        const segment = k < 6 ? 0 : k < 9 ? 1 : 2;
        const t = segment === 0 ? k / 6 : segment === 1 ? (k - 6) / 3 : (k - 9) / 7;
        const p = mix(stem[segment], stem[segment + 1], t);
        const f = flex[segment] + (flex[segment + 1] - flex[segment]) * t;
        const side = k % 2 ? 1 : -1;
        const dir = segment === 0 ? norm([sign * 0.5, R() * 0.7, side]) : norm([side, -R(), 0.35]);
        const size = (0.046 + R() * 0.038) * (k > 13 ? 0.72 : 1);
        const col = mix(green, fresh, R() * 0.48);
        card(B, p, dir, [0, 0.55, 1], size, size * 0.68, col, fresh, f, f + 0.14, 0.37, 0.26);
        if (k === 3 || k === 7 || (stage === 4 && k === 11)) {
          const face = norm([side * 0.24, segment === 0 ? 1 : 0.36, 1]);
          head(B, add(p, mul(face, 0.023)), face, 6, 0.025, 0.014, bloom, GOLD, 0.008, f, 0.32, R, false, true);
        }
      }
    }
    return B.done();
  });
}

/** Everything the ground uses at normal detail, so the caches fill ahead of need (a slice per frame). */
export function* warmFlora(): Generator<void> {
  for (let st = 0; st <= 4; st++) for (let v = 0; v < FLORA_VARIANTS; v++) (grassGeo(st, v, 1), grassGeo(st, v, 2));
  yield;
  for (let st = 1; st <= 4; st++) for (let v = 0; v < FLORA_VARIANTS; v++) (turfGeo(st, v, 1), turfGeo(st, v, 2));
  yield;
  for (const sp of FLOWER_SPECIES)
    for (let c = 0; c < FLOWER_COLOURS[sp].length; c++)
      for (let v = 0; v < 3; v++) {
        flowerGeo(sp, c, true, v, 1);
        flowerGeo(sp, c, false, v, 1);
        yield;
      }
  for (let v = 0; v < FLORA_VARIANTS; v++) reedGeo(v, 1);
  yield;
  for (let v = 0; v < 6; v++) {
    leafyShrubGeo(v, 1);
    leafyShrubGeo(v, 1, true);
    yield;
  }
}


const tinted = new WeakMap<TreeGeo, Map<string, TreeGeo>>();
/**
 * E23.2.2.2: a flower template with its petals recoloured (stems and leaves, the green vertices, keep theirs):
 * each region's rare plant blooms in its own colour. Cached per template and colour.
 */
export function tintGeo(g: TreeGeo, hex: string): TreeGeo {
  let byHex = tinted.get(g);
  if (!byHex) tinted.set(g, (byHex = new Map()));
  const hit = byHex.get(hex);
  if (hit) return hit;
  const lin = (c: number) => Math.round(Math.pow(c / 255, 2.2) * 255);
  const tr = lin(parseInt(hex.slice(1, 3), 16)), tg = lin(parseInt(hex.slice(3, 5), 16)), tb = lin(parseInt(hex.slice(5, 7), 16));
  const col = new Uint8Array(g.col);
  for (let i = 0; i < col.length; i += 4) {
    const r = col[i], gr = col[i + 1], b = col[i + 2];
    if (gr > r * 1.05 && gr > b * 1.05) continue; // green: a stem or a leaf
    const shade = (r + gr + b) / 3 / 255 + 0.35; // keep the petal's light and dark
    col[i] = Math.min(255, Math.round(tr * shade));
    col[i + 1] = Math.min(255, Math.round(tg * shade));
    col[i + 2] = Math.min(255, Math.round(tb * shade));
  }
  const out: TreeGeo = { ...g, col };
  byHex.set(hex, out);
  return out;
}

/** A pendant raceme. Each whorl narrows and lightens towards the swinging tip. */
export function wisteriaGeo(variant: number): TreeGeo {
  const v = pmod(variant, FLORA_VARIANTS);
  return get(`wisteria|${v}`, () => {
    const B = new Buf();
    const R = rng(3877 + 131 * v);
    const purple = hex(PALETTE.flowerLavender[v % 3]);
    const pink = hex(PALETTE.flowerCosmos[2]);
    for (let j = -1; j <= 1; j++) {
      const length = (j ? 0.24 : 0.43) + R() * 0.12;
      const root: V = [j * 0.088, 0, 0];
      const end: V = [root[0] + R() * 0.06 - 0.03, -length, 0.04 + R() * 0.04];
      tube(B, [root, end], [0.005, 0.001], 3, [LEAF, LEAF_LIGHT], [0, 0.78], false);
      for (let i = 0; i < 18; i++) {
        const t = i / 18;
        const a = i * 2.4 + j;
        const dir = norm([Math.cos(a), -0.46 - t, Math.sin(a)]);
        const size = 0.075 - 0.046 * t;
        const col = mix(purple, pink, t * 0.62 + R() * 0.25);
        card(B, mix(root, end, t), dir, UP, size, size * 0.84, scaleC(col, 0.55),
          mix(col, [1, 1, 1], 0.22), t * 0.78, t * 0.78 + 0.07, 0.65, 0.32);
      }
    }
    return B.done();
  });
}

/** Low, wind-swept rosette with flowers at staggered heights. Also fits between pergola rafters. */
export function gardenSprayGeo(variant: number): TreeGeo {
  const v = pmod(variant, 8);
  return get(`gardenSpray|${v}`, () => {
    const B = new Buf();
    const R = rng(577 + v * 131);
    const shade = hex(PALETTE.vine[0]);
    const tip = hex(PALETTE.vine[2]);
    const petal = hex(v % 2 ? PALETTE.flowerDaisy[v === 5 ? 1 : 0] : PALETTE.flowerCosmos[v / 2]);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const d: V = [Math.cos(a), 0, Math.sin(a)];
      const root = mul(d, R() * 0.1);
      const dir = norm(add(d, [0, 0.14 + R() * 0.86, 0]));
      const normal = norm(add(UP, mul(d, 0.65)));
      B.shoots.push({ first: B.n, root });
      card(B, root, dir, UP, 0.09 + R() * 0.092, 0.034 + R() * 0.042, shade, mix(LEAF, tip, R()), 0, 0.31, 0.39, 0.14, normal);
      if (i >= 6) continue;
      const p = add(mul(d, 0.05 + R() * 0.11), [0, 0.12 + R() * 0.105, 0]);
      B.shoots.push({ first: B.n, root });
      stem(B, root, p, 0.004, 0.4);
      B.shoots[B.shoots.length - 1].bud = { first: B.n, centre: p };
      head(B, p, norm(add(UP, mul(d, 0.4 + R()))), 7, 0.026 + R() * 0.016, 0.016,
        i === 5 ? hex(PALETTE.flowerDaisy[0]) : petal, GOLD, 0.012, 0.4, 0.32, R, false, true);
    }
    return B.done();
  });
}

/** A folded blade with a broad shoulder, a fine tip and a raised central rib.
 * Both faces use the same soft normals so a twisting leaf stays translucent in shade. */
function climbingLeaf(B: Buf, root: V, dir: V, length: number, colour: C, flex: number, R: () => number) {
  const side = norm(cross(dir, [R() * 0.6 - 0.3, 0.7, 1]));
  const face = norm(cross(side, dir));
  const normal = norm(add(face, [0, 0.46, 0]));
  const tip = mix(colour, LEAF_LIGHT, 0.38);
  const width = length * (0.26 + R() * 0.13);
  const start = B.v(root, normal, scaleC(colour, 0.45), flex);
  const mid = B.v(add(root, mul(dir, length * 0.41)), normal, mix(colour, tip, 0.72), flex + 0.04);
  const end = B.v(add(add(root, mul(dir, length)), [0, -length * 0.14, 0]), normal, tip, flex + 0.1);
  for (const sign of [-1, 1]) {
    const wing = add(mul(side, sign * width), mul(face, -width * 0.32));
    const n = norm(add(normal, mul(side, sign * 0.34)));
    const a = B.v(add(add(root, mul(dir, length * 0.26)), wing), n, scaleC(colour, 0.72), flex + 0.026);
    const b = B.v(add(add(root, mul(dir, length * 0.63)), mul(wing, 0.76)), n, colour, flex + 0.063);
    B.tri(start, a, mid); B.tri(mid, a, b); B.tri(mid, b, end);
    B.tri(mid, a, start); B.tri(b, a, mid); B.tri(end, b, mid);
  }
}

/** Two runners spilling over a ledge toward local +Z. Leaf roots share the stem's wind weights. */
export function trailingLeavesGeo(variant: number): TreeGeo {
  const v = pmod(variant, 12);
  return get(`trailingLeaves|${v}`, () => {
    const B = new Buf();
    const R = rng(4523 + v * 229);
    const dark = hex(PALETTE.vine[0]);
    const fresh = hex(PALETTE.vine[2]);
    for (const sign of [-1, 1]) {
      const drop = 0.25 + R() * 0.29;
      const phase = R() * 6.28;
      const points: V[] = [];
      const weights: number[] = [];
      for (let i = 0; i <= 5; ++i) {
        const t = i / 5;
        points.push([sign * (0.06 + 0.1 * t) + 0.042 * Math.sin(phase + t * 5), t * (0.1 - (drop + 0.1) * t), 0.18 * (1 - (1 - t) ** 3)]);
        weights.push(t * 0.44);
      }
      tube(B, points, points.map((_, i) => 0.007 - i * 0.001), 3, points.map(() => dark), weights, false);
      for (let i = 0; i <= 10; i++) {
        const j = Math.min(4, Math.floor(i / 2));
        const f = i * 0.5 - j;
        const t = i / 10;
        const d = norm([(i % 2 ? -1 : 1) * (0.55 + R() * 0.6), 0.6 - t * 1.54 + R() * 0.36, 0.1 + R() * 0.72]);
        const colour = mix(dark, fresh, 0.11 + R() * 0.52 + 0.28 * t);
        climbingLeaf(B, mix(points[j], points[j + 1], f), d, (0.12 + R() * 0.065) * (1 - t * 0.39), colour, t * 0.44, R);
      }
    }
    return B.done();
  });
}

/** Six sprays rooted in the hedge. The interior is a weave of darker leaves,
 * so gaps between the outer tips reveal the woody stems beneath. */
export function brambleGeo(variant: number): TreeGeo {
  const v = pmod(variant, 8);
  return get(`bramble|${v}`, () => {
    const B = new Buf();
    const R = rng(611 + v * 1709);
    const base = hex(PALETTE.vine[v % 2]);
    const light = hex(PALETTE.vine[2]);
    const dark = scaleC(base, 0.36);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const root: V = [(i - 2.5) * 0.149, 0, 0];
      const bend = add(root, [R() * 0.12 - 0.06, 0.13 + R() * 0.09, side * 0.045]);
      const tip = add(bend, [R() * 0.16 - 0.08, R() * 0.14, side * (0.08 + R() * 0.08)]);
      tube(B, [root, bend, tip], [0.012, 0.007, 0.002], 3, [STEM_DARK, dark, base], [0, 0.09, 0.2], false);
      for (let j = 0; j < 13; j++) {
        const t = j / 12;
        const p = t < 0.5 ? mix(root, bend, 2 * t) : mix(bend, tip, 2 * t - 1);
        const a = j * 2.4 + i * 1.72 + R() * 0.42;
        const d = norm([Math.cos(a), R() * 0.95 - 0.28, Math.sin(a) + side * 0.27]);
        const normal = norm([0.45 * d[0], 0.48 + t, d[2] * 0.72]);
        const colour = mix(dark, base, 0.22 + t * 0.64);
        const length = (0.16 + R() * 0.094) * (1 - t * 0.34);
        const flex = t <= 0.5 ? 0.18 * t : 0.09 + (t - 0.5) * 0.22;
        card(B, p, d, UP, length, length * 0.68, colour, mix(colour, light, 0.15 + t * R() * 0.67),
          flex, flex + 0.14, 0.34 + R() * 0.15, 0.18, normal);
      }
    }
    return B.done();
  });
}

/** Petals caught in a breeze and settled on a flat walk, all inside its central square. */
export function petalDriftGeo(variant: number): TreeGeo {
  const v = pmod(variant, 8);
  return get(`petalDrift|${v}`, () => {
    const B = new Buf();
    const R = rng(991 + v * 137);
    for (let i = 0; i < 15; i++) {
      const a = R() * Math.PI * 2;
      const x = R() * 0.72 - 0.36;
      const col = hex(i % 3 ? PALETTE.flowerCosmos[2] : PALETTE.flowerLavender[0]);
      const p: V = [x, R() * 0.002, x * 0.3 + (R() - 0.5) * 0.42];
      card(B, p, norm([Math.cos(a), 0.075, Math.sin(a)]), UP, 0.023 + R() * 0.034,
        0.017 + R() * 0.016, col, mix(col, [1, 1, 1], 0.57), 0, 0, 0.66, 0.045);
    }
    return B.done();
  });
}

/** A weather-split snag with exposed roots and a fallen, forked bough. */
export const snagGeo = (variant: number) => get(`snag|${pmod(variant, 5)}`, () => {
  const B = new Buf();
  const R = rng(912 + pmod(variant, 5));
  const bark = hex(PALETTE.wood.deep), wood = hex(PALETTE.wood.mid), split = hex(PALETTE.wood.light);
  const limb = (a: V, bend: V, end: V, radius: number, tip: number) =>
    tube(B, [a, bend, end], [radius, radius * 0.61, tip], 6, [bark, wood, split], [0, 0, 0]);
  const h = 0.38 + R() * 0.55;
  const fork: V = [-0.05, h * 0.62, 0.04];
  limb([0, -0.025, 0], fork, [0.05, h, 0], 0.14, 0.046);
  limb(fork, [-0.23, h * 0.83, 0.06], [-0.28, h * 1.16, 0.1], 0.053, 0.012);
  limb([0, h * 0.85, 0], [0.16, h, -0.06], [0.23, h * 1.18, -0.13], 0.035, 0.006);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + R() * 0.45;
    const d: V = [Math.cos(a), 0, Math.sin(a)];
    limb([0, 0.11, 0], add(mul(d, 0.14), [0, 0.04, 0]), mul(d, 0.26 + R() * 0.13), 0.066, 0.009);
  }
  limb([-0.28, 0.05, -0.18], [0, 0.035, -0.24], [0.25, 0.023, -0.18], 0.052, 0.013);
  return B.done();
});
