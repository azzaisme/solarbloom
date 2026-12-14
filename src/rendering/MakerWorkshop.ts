import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import type { Sim } from '../gameplay/Sim';
import { MAKER_WORKSHOP as W } from '../data/makerWorkshop';
import { HouseTexBuilder, houseTexMaterial, type HouseTexName } from './HouseTex';
import { lin } from './ChunkRenderer';
import { WATER } from './Water';

type V3 = [number, number, number];

/**
 * #982 (script scene 53): the maker's workshop and its slipway, out in the bay where the causeway reaches the
 * mainland (data/makerWorkshop). Built from the house's textures, painted by hand in klad (assets/raw/textures/house):
 * the footing in the hearth's stone, the walls in plaster tinted a weathered grey, the roof in dark slate tiles (matte:
 * the timber's sheen caught the dawn sky like brass), doors and slipway in dark timber. The window is dark glass: nobody is home. Static; drawn once.
 */
export class MakerWorkshop {
  readonly entity = new pc.Entity('maker-workshop');
  private meshes: pc.Mesh[] = [];

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private device: pc.GraphicsDevice,
  ) {
    this.build();
    parent.addChild(this.entity);
  }

  /** the sea's surface by the workshop, in world metres */
  private seaY(): number {
    const t = this.sim.grid.get(GROUND, W.footing.x, W.footing.z);
    const y = t ? this.sim.grid.tileWorld(t)[1] : 0;
    return y - WATER.drop + 0.06;
  }

  /** a group of textured boxes as one child, placed at `at` and turned by `euler` (degrees) */
  private part(name: string, at: V3, euler: V3, boxes: (b: HouseTexBuilder) => void) {
    const b = new HouseTexBuilder();
    boxes(b);
    const e = new pc.Entity(name);
    const mis: pc.MeshInstance[] = [];
    for (const { name: key, mesh } of b.build(this.device)) {
      this.meshes.push(mesh);
      mis.push(new pc.MeshInstance(mesh, houseTexMaterial(this.device, key)));
    }
    e.addComponent('render', { meshInstances: mis, castShadows: true, receiveShadows: true });
    e.setLocalPosition(at[0], at[1], at[2]);
    e.setLocalEulerAngles(euler[0], euler[1], euler[2]);
    this.entity.addChild(e);
  }

  private plain(name: string, hex: string, at: V3, size: V3, gloss = 0.2) {
    const m = new pc.StandardMaterial();
    const c = lin(hex);
    m.diffuse = new pc.Color(c[0], c[1], c[2]);
    m.gloss = gloss;
    m.useMetalness = true;
    m.metalness = 0;
    m.update();
    const e = new pc.Entity(name);
    e.addComponent('render', { type: 'box', material: m, castShadows: false });
    e.setLocalPosition(at[0], at[1], at[2]);
    e.setLocalScale(size[0], size[1], size[2]);
    this.entity.addChild(e);
  }

  private build() {
    const C = W.colours;
    const sea = this.seaY();
    const top = sea + W.footingTop;
    const box = (b: HouseTexBuilder, n: HouseTexName, hex: string, p: V3, s: V3) => b.box(n, hex, p, s);

    // the footing: a block of old stone rising out of the water, a ragged course on top
    const f = W.footing;
    this.part('footing', [0, 0, 0], [0, 0, 0], (b) => {
      const deep = 0.9;
      box(b, 'hearth', C.stone, [f.x + f.w / 2, top - (W.footingTop + deep) / 2, f.z + f.d / 2], [f.w, W.footingTop + deep, f.d]);
      for (let i = 0; i < 5; i++) {
        const x = f.x + 0.5 + i * ((f.w - 1) / 4);
        box(b, 'hearth', C.stone, [x, top + 0.05, f.z + 0.25 + (i % 2) * 0.2], [0.7, 0.1, 0.4]);
      }
    });

    // the workshop: plaster walls, timber corners and sill, the gables stepped up under the roof
    const h = W.house;
    const cx = h.x + h.w / 2;
    const cz = h.z + h.d / 2;
    this.part('walls', [0, 0, 0], [0, 0, 0], (b) => {
      box(b, 'plaster', C.wall, [cx, top + W.wall / 2, cz], [h.w, W.wall, h.d]);
      const steps = 7;
      for (let i = 0; i < steps; i++) {
        const k = 1 - (i + 0.5) / steps;
        const sh = W.ridge / steps;
        box(b, 'plaster', C.wall, [cx, top + W.wall + sh * (i + 0.5), cz], [h.w, sh, h.d * k]);
      }
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]])
        box(b, 'wood', C.trim, [h.x + dx * h.w + (dx ? -0.06 : 0.06), top + W.wall / 2, h.z + dz * h.d + (dz ? -0.06 : 0.06)], [0.16, W.wall + 0.02, 0.16]);
      box(b, 'wood', C.trim, [cx, top + W.wall, cz], [h.w + 0.04, 0.1, h.d + 0.04]);
      // the boat doors at the foot of the west gable, shut, and their lintel
      const dw = 1.5;
      box(b, 'wood', C.trim, [h.x - 0.04, top + 0.62, cz], [0.08, 1.24, dw]);
      box(b, 'wood', C.trim, [h.x - 0.07, top + 1.28, cz], [0.1, 0.12, dw + 0.2]);
      box(b, 'wood', C.trim, [h.x - 0.08, top + 0.62, cz], [0.04, 1.2, 0.05]);
    });

    // the roof: two dark timber slopes meeting at a ridge running east to west, eaves over every wall
    const half = h.d / 2 + 0.22;
    const pitch = Math.atan2(W.ridge, h.d / 2);
    const len = half / Math.cos(pitch);
    const deg = (pitch * 180) / Math.PI;
    for (const side of [-1, 1]) {
      const z = cz + side * (len * Math.cos(pitch)) / 2;
      const y = top + W.wall + W.ridge - (len * Math.sin(pitch)) / 2 + 0.06;
      this.part(`roof-${side}`, [cx, y, z], [side * deg, 0, 0], (b) => box(b, 'tiles', C.roof, [0, 0, 0], [h.w + 0.5, 0.12, len]));
    }
    this.part('ridge', [0, 0, 0], [0, 0, 0], (b) => box(b, 'wood', C.trim, [cx, top + W.wall + W.ridge + 0.1, cz], [h.w + 0.56, 0.12, 0.16]));

    // the window high in the west gable over the doors, looking out across the bay: dark now
    const win = W.window;
    const wy = top + win.sill + win.h / 2;
    this.plain('window', C.glass, [h.x - 0.03, wy, cz], [0.04, win.h, win.w], 0.85);
    this.part('window-frame', [0, 0, 0], [0, 0, 0], (b) => {
      box(b, 'wood', C.frame, [h.x - 0.06, wy - win.h / 2 - 0.05, cz], [0.14, 0.1, win.w + 0.2]);
      box(b, 'wood', C.frame, [h.x - 0.05, wy + win.h / 2 + 0.04, cz], [0.1, 0.08, win.w + 0.16]);
      for (const s of [-1, 0, 1]) box(b, 'wood', C.frame, [h.x - 0.05, wy, cz + (s * win.w) / 2], [0.1, win.h, s ? 0.08 : 0.05]);
      box(b, 'wood', C.frame, [h.x - 0.05, wy, cz], [0.1, 0.05, win.w]);
    });

    // the slipway: two timber rails on cross planks running from the doors down into the sea
    const sl = W.slip;
    const run = sl.from - sl.to;
    const slope = Math.atan2(sl.drop, run);
    const slen = run / Math.cos(slope);
    const sx = (sl.from + sl.to) / 2;
    const sy = top - sl.drop / 2 - 0.02;
    const sz = sl.z + sl.d / 2;
    this.part('slipway', [sx, sy, sz], [0, 0, (slope * 180) / Math.PI], (b) => {
      for (const s of [-1, 1]) box(b, 'wood', C.slip, [0, 0.06, (s * sl.d) / 2.6], [slen, 0.1, 0.14]);
      const n = Math.round(slen / 0.42);
      for (let i = 0; i < n; i++) box(b, 'wood', C.trim, [-slen / 2 + (i + 0.5) * (slen / n), -0.02, 0], [0.16, 0.06, sl.d]);
    });
  }

  destroy() {
    this.entity.destroy();
    for (const m of this.meshes) m.destroy();
    this.meshes = [];
  }
}
