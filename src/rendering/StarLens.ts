import * as pc from 'playcanvas';
import { PALETTE } from './Palette';
import { lin, triMesh, type V3 } from './PlazaFlower';

/**
 * #981 (script 47): the Star Lens. "Vega lifts a lens out of the telescope's side, wrapped in cloth": a round lens of
 * ground glass, thick in the middle, in a brass ring, stood on its edge with its face to the front (+z), and the lower
 * half of it wrapped in a soft cream cloth, its ends hanging down below. Bloombot holds it up to squint through, and in
 * the last scene holds it up to the morning sun (scenesMain). Built in its own units, standing on y 0; HeldItem scales
 * it to its held size (data/sceneItems HELD_TALL).
 */
export const LENS = { radius: 0.5, ring: 0.07, depth: 0.14, bulge: 0.06, middle: 0.62, sides: 28, cloth: 0.56 };

type Tri = { p: V3; c: V3 }[];

/** a point on the lens's round, at angle `a` (0: straight up) and radius `r`, `z` out of its face */
const at = (a: number, r: number, z: number, y0: number): V3 => [Math.sin(a) * r, y0 + Math.cos(a) * r, z];

/** The lens's triangles: the glass (both faces bulging), its brass ring, and the cloth round its lower half. */
export function lensTris(): Tri[] {
  const L = LENS;
  const P = PALETTE.starLens;
  const glass = lin(P.glass);
  const glint = lin(P.glint);
  const brass = lin(P.brass);
  const dark = lin(P.brassDark);
  const cloth = lin(P.cloth);
  const fold = lin(P.clothFold);
  const n = L.sides;
  const y0 = L.middle;
  const r = L.radius;
  const tris: Tri[] = [];
  const v = (p: V3, c: V3) => ({ p, c });
  // the glass: a shallow dome on each face, from the ring's inner edge to its middle (a streak of light across the front)
  for (const side of [1, -1]) {
    const mid = v([0, y0, side * (L.depth / 2 + L.bulge)], glass);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const c = side > 0 && i % n >= n * 0.08 && i % n <= n * 0.16 ? glint : glass;
      const pa = v(at(a, r - L.ring, side * (L.depth / 2), y0), c);
      const pb = v(at(b, r - L.ring, side * (L.depth / 2), y0), c);
      tris.push(side > 0 ? [mid, pa, pb] : [mid, pb, pa]);
    }
  }
  // the brass ring: its outer rim and its two faces
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const c = Math.cos(a) < -0.5 ? dark : brass;
    const z = L.depth / 2;
    tris.push([v(at(a, r, -z, y0), c), v(at(b, r, -z, y0), c), v(at(b, r, z, y0), c)], [v(at(a, r, -z, y0), c), v(at(b, r, z, y0), c), v(at(a, r, z, y0), c)]);
    for (const s of [1, -1]) {
      const o = (ang: number) => v(at(ang, r, s * z, y0), c);
      const iN = (ang: number) => v(at(ang, r - L.ring, s * z, y0), c);
      tris.push(s > 0 ? [o(a), iN(a), iN(b)] : [o(a), iN(b), iN(a)], s > 0 ? [o(a), iN(b), o(b)] : [o(a), o(b), iN(b)]);
    }
  }
  // the cloth: wrapped round the lower half (a loose band a little out from the ring, bunched in folds), its two
  // ends hanging down beneath it to the foot
  const wrap = 0.04;
  const half = Math.PI * 0.62;
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const a = Math.PI - half + ((2 * half) * i) / steps;
    const b = Math.PI - half + ((2 * half) * (i + 1)) / steps;
    const c = i % 3 === 1 ? fold : cloth;
    const ra = r + wrap + (i % 2 ? 0.02 : 0);
    const rb = r + wrap + ((i + 1) % 2 ? 0.02 : 0);
    const zo = L.depth / 2 + 0.05;
    // round the edge, then down each face a hand's width
    tris.push([v(at(a, ra, -zo, y0), c), v(at(b, rb, -zo, y0), c), v(at(b, rb, zo, y0), c)], [v(at(a, ra, -zo, y0), c), v(at(b, rb, zo, y0), c), v(at(a, ra, zo, y0), c)]);
    for (const s of [1, -1]) {
      const o = (ang: number, rr: number) => v(at(ang, rr, s * zo, y0), c);
      const iN = (ang: number) => v(at(ang, r - L.cloth * 0.42, s * (zo - 0.02), y0), c);
      tris.push(s > 0 ? [o(a, ra), iN(a), iN(b)] : [o(a, ra), iN(b), iN(a)], s > 0 ? [o(a, ra), iN(b), o(b, rb)] : [o(a, ra), o(b, rb), iN(b)]);
    }
  }
  // the two ends, gathered under it and hanging to the foot
  for (const s of [-1, 1]) {
    const x = s * 0.12;
    const top = y0 - r - wrap;
    const t0 = v([x - 0.09, top + 0.02, 0.05], cloth);
    const t1 = v([x + 0.09, top + 0.02, 0.05], cloth);
    const b0 = v([x - 0.12 + s * 0.04, 0, 0.07], fold);
    const b1 = v([x + 0.12 + s * 0.04, 0, 0.07], fold);
    tris.push([t0, b0, b1], [t0, b1, t1]);
  }
  return tris;
}

/** The lens, ready to hold: its entity and its height range (its own units). */
export function starLens(device: pc.GraphicsDevice): { entity: pc.Entity; bounds: { y0: number; y1: number } } {
  const m = new pc.StandardMaterial();
  m.diffuse = new pc.Color(1, 1, 1);
  m.diffuseVertexColor = true;
  m.useMetalness = true;
  m.metalness = 0.35;
  m.gloss = 0.78;
  m.cull = pc.CULLFACE_NONE;
  m.twoSidedLighting = true;
  m.update();
  const entity = new pc.Entity('star-lens');
  entity.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, lensTris()), m)], castShadows: true, receiveShadows: true });
  return { entity, bounds: { y0: 0, y1: LENS.middle + LENS.radius } };
}
