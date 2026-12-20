import * as pc from 'playcanvas';
import { PALETTE } from './Palette';
import { lin, triMesh, type V3 } from './PlazaFlower';

/**
 * #981 (script 43): the Heart Seed's tin. "Fern brings out a small round tin with both hands", the tin of seeds the
 * maker and Fern saved, one from everything the island ever grew. Old brass, a painted green band round it, a pale
 * leaf painted on the lid. Built in its own units, standing on y 0, its front (+z) the way it faces; HeldItem scales it
 * to its held size (data/sceneItems HELD_TALL).
 */
export const TIN = { radius: 0.5, height: 0.5, lid: 0.53, lidHeight: 0.13, band: [0.16, 0.36] as const, sides: 24 };

type Tri = { p: V3; c: V3 }[];

/** a ring of wall from y0 to y1 at radius r (outward faces), one colour */
function wall(r: number, y0: number, y1: number, col: V3, dark: V3, n: number): Tri[] {
  const out: Tri[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    // a little darker round the back, as the old brass would be
    const c = Math.cos(a) < -0.6 ? dark : col;
    const p = (ang: number, y: number) => ({ p: [Math.sin(ang) * r, y, Math.cos(ang) * r] as V3, c });
    out.push([p(a, y0), p(b, y0), p(b, y1)], [p(a, y0), p(b, y1), p(a, y1)]);
  }
  return out;
}

/** a flat disc at height y, radius r, facing up (or down) */
function disc(r: number, y: number, col: V3, n: number, up = true): Tri[] {
  const out: Tri[] = [];
  const mid = { p: [0, y, 0] as V3, c: col };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const p = (ang: number) => ({ p: [Math.sin(ang) * r, y, Math.cos(ang) * r] as V3, c: col });
    out.push(up ? [mid, p(a), p(b)] : [mid, p(b), p(a)]);
  }
  return out;
}

/** The tin's triangles: its body, the band, the lid with its rim, and the leaf on top. */
export function tinTris(): Tri[] {
  const T = TIN;
  const P = PALETTE.heartSeedTin;
  const brass = lin(P.brass);
  const dark = lin(P.brassDark);
  const band = lin(P.band);
  const leaf = lin(P.leaf);
  const n = T.sides;
  const tris: Tri[] = [
    ...disc(T.radius, 0, dark, n, false),
    ...wall(T.radius, 0, T.band[0], brass, dark, n),
    ...wall(T.radius + 0.005, T.band[0], T.band[1], band, band, n),
    ...wall(T.radius, T.band[1], T.height, brass, dark, n),
    // the lid: a rim standing a little proud of the body, and its top
    ...disc(T.lid, T.height, dark, n, false),
    ...wall(T.lid, T.height, T.height + T.lidHeight, brass, dark, n),
    ...disc(T.lid, T.height + T.lidHeight, brass, n),
  ];
  // a leaf painted on the lid: two curved halves round a middle vein, just over the top
  const y = T.height + T.lidHeight + 0.004;
  const L = 0.34;
  const W = 0.15;
  const pt = (x: number, z: number) => ({ p: [x, y, z] as V3, c: leaf });
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const z0 = -L + (2 * L * i) / steps;
    const z1 = -L + (2 * L * (i + 1)) / steps;
    const w0 = W * Math.sin((Math.PI * i) / steps);
    const w1 = W * Math.sin((Math.PI * (i + 1)) / steps);
    tris.push([pt(0, z0), pt(w1, z1), pt(w0, z0)], [pt(0, z0), pt(0, z1), pt(w1, z1)]);
    tris.push([pt(0, z0), pt(-w0, z0), pt(-w1, z1)], [pt(0, z0), pt(-w1, z1), pt(0, z1)]);
  }
  return tris;
}

/** The tin, ready to hold: its entity and its height range (its own units). */
export function heartSeedTin(device: pc.GraphicsDevice): { entity: pc.Entity; bounds: { y0: number; y1: number } } {
  const m = new pc.StandardMaterial();
  m.diffuse = new pc.Color(1, 1, 1);
  m.diffuseVertexColor = true;
  m.useMetalness = true;
  m.metalness = 0.55;
  m.gloss = 0.62;
  m.cull = pc.CULLFACE_NONE;
  m.twoSidedLighting = true;
  m.update();
  const entity = new pc.Entity('heart-seed-tin');
  entity.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, tinTris()), m)], castShadows: true, receiveShadows: true });
  return { entity, bounds: { y0: 0, y1: TIN.height + TIN.lidHeight } };
}
