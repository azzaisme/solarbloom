import * as pc from 'playcanvas';
import { ATLAS_YARD } from '../data/scenes';
import { REST } from '../data/rest';
import { PALETTE } from './Palette';
import { lin, triMesh, type V3 } from './PlazaFlower';
import { boxTris } from './SpireTowers';

/**
 * #981 (scripts 49 and 52, the owner's pick Q2 A): Atlas's yard on the avenue into Spire Heights (data/scenes
 * ATLAS_YARD), where Atlas sleeps under the fallen skybridge:
 *
 * - a worn granite kerb along the avenue's west side: Bloombot sits on it beside Atlas ("Sit down, and make room"), and
 *   Atlas sits on it every day after;
 * - the fallen block across the avenue, a squared stone come down with the skybridge, its broken face pale: the one
 *   Bloombot tries to lift ("Leave that block there"), still lying there after ("It's still there");
 * - an old bench by the kerb, weathered slats on iron ends, facing the avenue: where Atlas and Bloombot sit as friends,
 *   and where the lift dial was screwed to its arm.
 *
 * The block and the bench are solid (StoryWorld.solidAt); the kerb is low enough to step over.
 */
export const YARD_LOOK = {
  /** the kerb's width (x) */
  kerbWide: 0.3,
  /** the block: its size (x, y, z) and its tilt (degrees about x and z, as it came to rest) */
  block: [0.72, 0.5, 0.6] as readonly number[],
  blockTilt: [6, -9] as readonly number[],
  /** the bench: its seat's depth, the back's height over the seat, the slats' thickness */
  seatDeep: 0.42,
  back: 0.36,
  slat: 0.045,
} as const;

type Tri = { p: V3; c: V3 }[];

export class AtlasYard {
  readonly root: pc.Entity;
  readonly block: pc.Entity;
  readonly bench: pc.Entity;
  readonly kerb: pc.Entity;

  /** `groundAt(x, z)`: the ground's top at a world point */
  constructor(parent: pc.Entity, device: pc.GraphicsDevice, groundAt: (x: number, z: number) => number) {
    this.root = new pc.Entity('atlas-yard');
    parent.addChild(this.root);
    const P = PALETTE.atlasYard;
    const L = YARD_LOOK;
    const m = new pc.StandardMaterial();
    m.diffuse = new pc.Color(1, 1, 1);
    m.diffuseVertexColor = true;
    m.gloss = 0.25;
    m.useMetalness = true;
    m.metalness = 0;
    m.cull = pc.CULLFACE_NONE;
    m.twoSidedLighting = true;
    m.update();
    const draw = (name: string, tris: Tri[], into: pc.Entity) => {
      const e = new pc.Entity(name);
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(triMesh(device, tris), m)], castShadows: true, receiveShadows: true });
      into.addChild(e);
      return e;
    };
    // the kerb: one stone per square, each on its own square's ground, a little worn and uneven
    const K = ATLAS_YARD.kerb;
    this.kerb = new pc.Entity('kerb');
    this.root.addChild(this.kerb);
    const kerb: Tri[] = [];
    for (let z = K.z0; z <= K.z1; z++) {
      const y = groundAt(K.x - 0.1, z + 0.5);
      const h = K.height - (z % 2 === 0 ? 0 : 0.015);
      kerb.push(...boxTris(K.x - L.kerbWide + 0.02, K.x + 0.02, y, y + h, z + 0.02, z + 0.98, lin(P.kerb), lin(P.kerbShade)));
    }
    draw('kerb-stones', kerb, this.kerb);
    // the fallen block, on its square, tipped as it landed
    const B = ATLAS_YARD.block;
    this.block = new pc.Entity('fallen-block');
    this.block.setPosition(B.x + 0.5, groundAt(B.x + 0.5, B.z + 0.5), B.z + 0.5);
    this.block.setEulerAngles(L.blockTilt[0], 23, L.blockTilt[1]);
    this.root.addChild(this.block);
    const [bx, by, bz] = L.block;
    draw('block-stone', [
      ...boxTris(-bx / 2, bx / 2, -0.06, by, -bz / 2, bz / 2, lin(P.block), lin(P.blockShade), lin(P.blockShade)),
      // its broken face, pale where it sheared off the bridge
      ...boxTris(bx / 2, bx / 2 + 0.01, 0.04, by - 0.08, -bz / 2 + 0.06, bz / 2 - 0.1, lin(P.blockBroken), lin(P.blockBroken)),
    ], this.block);
    // the bench: two iron ends, the seat's slats along z, a back of two slats on its west side; facing east
    const Bn = ATLAS_YARD.bench;
    this.bench = new pc.Entity('old-bench');
    const z0 = Bn.z0 + 0.06;
    const z1 = Bn.z1 + 0.94;
    const cx = Bn.atlas.x;
    this.bench.setPosition(cx, groundAt(cx, (z0 + z1) / 2), 0);
    this.root.addChild(this.bench);
    const seat = REST.benchSeat;
    const iron = lin(P.iron);
    const slat = lin(P.slat);
    const slatS = lin(P.slatShade);
    const d = L.seatDeep;
    const bench: Tri[] = [];
    for (const z of [z0 + 0.12, z1 - 0.12]) {
      bench.push(...boxTris(-d / 2, -d / 2 + 0.05, 0, seat + L.back, z - 0.025, z + 0.025, iron, iron));
      bench.push(...boxTris(d / 2 - 0.05, d / 2, 0, seat, z - 0.025, z + 0.025, iron, iron));
      bench.push(...boxTris(-d / 2, d / 2, seat - 0.05, seat - 0.02, z - 0.025, z + 0.025, iron, iron));
      // the arm, where the lift dial was screwed on
      bench.push(...boxTris(-d / 2, d / 2 - 0.04, seat + 0.17, seat + 0.2, z - 0.03, z + 0.03, iron, iron));
    }
    for (let i = 0; i < 4; i++) {
      const x0 = -d / 2 + 0.03 + i * (d / 4);
      bench.push(...boxTris(x0, x0 + d / 4 - 0.02, seat - 0.02, seat - 0.02 + L.slat, z0, z1, slat, slatS));
    }
    for (const y of [seat + 0.12, seat + 0.27]) bench.push(...boxTris(-d / 2 - 0.02, -d / 2 + 0.025, y, y + 0.08, z0, z1, slat, slatS));
    draw('bench-frame', bench, this.bench);
  }
}

/** Is this ground square solid with the yard's block or bench? */
export function yardSolid(cx: number, cz: number): boolean {
  const B = ATLAS_YARD.block;
  const Bn = ATLAS_YARD.bench;
  return (cx === B.x && cz === B.z) || (cx === Bn.x && cz >= Bn.z0 && cz <= Bn.z1);
}
