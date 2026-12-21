import * as pc from 'playcanvas';
import type { LayerData, TileData } from '../core/types';
import type { Sim } from '../gameplay/Sim';
import { PALETTE } from './Materials';
import { flowerAt, flowerCentre, flowerPick, grassTone } from './Palette';
import { assignBatch, group, setVColor, vertexColourMaterial, vshape as shape } from './Shapes';
import { SLAB_TOP } from './SceneBuilder';
import { railGeo } from './Props';
import type { TreeGeo } from './TreeGen';
import { ease, type Tweens } from './Tween';

class VRng {
  constructor(private s: number) {}
  next() {
    this.s = (this.s * 1664525 + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  pick<T>(a: readonly T[]) {
    return a[Math.floor(this.next() * a.length)];
  }
}

/**
 * Look 3.10 (#137): a rooftop cluster's rim as one entity: a parapet rail piece along every edge tile, merged into
 * one vertex-coloured mesh (local to the building group, which sits at the roof's centre on y = 0).
 */
function roofRail(roof: LayerData, alive: boolean): pc.Entity {
  const W = roof.width, D = roof.depth;
  const y = roof.height + SLAB_TOP;
  const inset = 0.05;
  // [x, z, rotY] of each piece's start; pieces run along +x (rot 0) or +z (rot π/2) for one tile
  const pieces: [number, number, number][] = [];
  for (let i = 0; i < W; i++) {
    pieces.push([-W / 2 + i, -D / 2 - inset, 0]);
    pieces.push([-W / 2 + i, D / 2 + inset, 0]);
  }
  for (let i = 0; i < D; i++) {
    pieces.push([-W / 2 - inset, -D / 2 + i, Math.PI / 2]);
    pieces.push([W / 2 + inset, -D / 2 + i, Math.PI / 2]);
  }
  const geos: [TreeGeo, number, number, number][] = pieces.map(([x, z, r], k) => {
    const broken = !alive && ((k * 7 + roof.origin[0] * 3 + roof.origin[2]) % 10) < 3;
    return [railGeo('parapet', alive, k, broken, 1), x, z, r];
  });
  let nv = 0, ni = 0;
  for (const [g] of geos) {
    nv += g.pos.length / 4;
    ni += g.idx.length;
  }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Uint8Array(nv * 4), I = new Uint32Array(ni);
  let v = 0, j = 0;
  for (const [g, x, z, r] of geos) {
    const c = Math.cos(r), s = Math.sin(r);
    const n = g.pos.length / 4;
    for (let i = 0; i < n; i++) {
      const px = g.pos[i * 4], pz = g.pos[i * 4 + 2];
      P[(v + i) * 3] = x + px * c - pz * s;
      P[(v + i) * 3 + 1] = y + g.pos[i * 4 + 1];
      P[(v + i) * 3 + 2] = z + px * s + pz * c;
      const nx = g.nrm[i * 3], nz = g.nrm[i * 3 + 2];
      N[(v + i) * 3] = nx * c - nz * s;
      N[(v + i) * 3 + 1] = g.nrm[i * 3 + 1];
      N[(v + i) * 3 + 2] = nx * s + nz * c;
    }
    C.set(g.col.subarray(0, n * 4), v * 4);
    for (let i = 0; i < g.idx.length; i++) I[j + i] = g.idx[i] + v;
    v += n;
    j += g.idx.length;
  }
  const mesh = new pc.Mesh(pc.Application.getApplication()!.graphicsDevice);
  mesh.setPositions(P);
  mesh.setNormals(N);
  mesh.setColors32(C);
  mesh.setIndices(I);
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  const e = new pc.Entity('roof-rail');
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, vertexColourMaterial())], castShadows: true, receiveShadows: true });
  return e;
}

function paintSlab(e: pc.Entity, hex: string) {
  setVColor(e, 'box', hex);
}

/** Per-rooftop look of unrestored ground: grey concrete, sun-baked clay, withered leaf litter. */
const DEAD_LOOK: Record<string, { base: readonly string[]; dark: string; crack: string; debris: string }> = {
  seed: { base: PALETTE.concrete, dark: PALETTE.concreteDark, crack: PALETTE.crack, debris: PALETTE.debris },
  reservoir: PALETTE.roof.reservoir,
  canopy: PALETTE.roof.canopy,
};

interface TileView {
  tile: TileData;
  root: pc.Entity;
  slab: pc.Entity;
  deco: pc.Entity;
  key: string;
  sway: pc.Entity[];
  swayPhase: number;
  /** Look 6.12: the slab colour drawn now (transitions blend from it) */
  slabHex?: string;
}

/** Look 6.12: mixes two sRGB hex colours (roof slabs blend in steps; one cached mesh per step). */
function mixHex(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * k);
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}

/** Renders tiles from TileData. Listens to state; never decides rules. */
export class GridRenderer {
  private views = new Map<string, TileView>();
  private time = 0;
  reducedMotion = false;

  /** Tiles are batched in small regions (4×2 tiles), so a change only rebuilds its own region. */
  private regionGroups = new Map<string, number>();

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    private tweens: Tweens,
    private batcher?: pc.BatchManager,
  ) {}

  private regionGroup(t: TileData): number {
    if (!this.batcher) return -1;
    const key = `${t.roofId}:${Math.floor(t.x / 4)}:${Math.floor(t.z / 2)}`;
    let id = this.regionGroups.get(key);
    if (id === undefined) {
      id = this.batcher.addGroup(`tiles-${key}`, true, 20).id;
      this.regionGroups.set(key, id);
    }
    return id;
  }

  build() {
    for (const roof of this.sim.grid.rooftops) this.addRoof(roof);
    if (!this.streaming) for (const roof of this.sim.grid.clusterRoofs) this.addRoof(roof);
  }

  /**
   * City 07 (#8): in the city, a rooftop cluster only has its tile views and building near the view. Every tile is
   * a small entity tree, so a 1,000-area city kept about 30,000 entities for rooftops nobody was looking at.
   */
  streaming = false;
  static readonly STREAM_MARGIN = 20;
  static readonly STREAM_KEEP = 44;
  private roofs = new Map<string, { tiles: pc.Entity; building?: pc.Entity }>();
  private streamKey = '';
  private streamQueue: LayerData[] = [];
  private streamed = false;

  get loadedRoofs() {
    return this.roofs.size;
  }

  /** Adds the clusters the view has reached (one per frame after the first pass) and drops those well behind it. */
  stream(view: { x0: number; x1: number; z0: number; z1: number }) {
    if (!this.streaming) return;
    const key = `${Math.floor(view.x0 / 8)}|${Math.floor(view.x1 / 8)}|${Math.floor(view.z0 / 8)}|${Math.floor(view.z1 / 8)}`;
    if (key !== this.streamKey) {
      this.streamKey = key;
      this.streamQueue = [];
      for (const roof of this.sim.grid.clusterRoofs) {
        const x0 = roof.origin[0];
        const z0 = roof.origin[2];
        const out = (m: number) => x0 + roof.width < view.x0 - m || x0 > view.x1 + m || z0 + roof.depth < view.z0 - m || z0 > view.z1 + m;
        if (this.roofs.has(roof.id)) {
          if (out(GridRenderer.STREAM_KEEP)) this.removeRoof(roof);
        } else if (!out(GridRenderer.STREAM_MARGIN)) this.streamQueue.push(roof);
      }
    }
    while (this.streamQueue.length) {
      this.addRoof(this.streamQueue.shift()!);
      if (this.streamed) break;
    }
    this.streamed = true;
  }

  private removeRoof(roof: LayerData) {
    const r = this.roofs.get(roof.id);
    if (!r) return;
    r.tiles.destroy();
    r.building?.destroy();
    this.roofs.delete(roof.id);
    for (const t of this.sim.grid.tilesOf(roof.id)) this.views.delete(t.id);
  }

  /** Tile views for one raised layer (a campaign rooftop, or a city rooftop cluster as it's revealed). */
  addRoof(roof: LayerData) {
    if (this.roofs.has(roof.id)) return;
    const g = group(this.parent, `tiles-${roof.id}`);
    this.roofs.set(roof.id, { tiles: g });
    // (#981: a tower's roof stands on its tower, which SpireTowers draws)
    if (roof.cluster && !roof.tower) this.clusterBuilding(roof);
    for (const t of this.sim.grid.tilesOf(roof.id)) {
      if (t.blocked) continue;
      const [x, y, z] = this.sim.grid.tileWorld(t);
      const root = group(g, t.id, [x, y, z]);
      const slab = shape(root, 'box', PALETTE.concrete[0], { scale: [0.96, 0.16, 0.96] });
      const deco = group(root, 'deco', [0, SLAB_TOP, 0]);
      const v: TileView = { tile: t, root, slab, deco, key: '', sway: [], swayPhase: (t.variant % 100) / 16 };
      this.views.set(t.id, v);
      this.refresh(t, false);
    }
  }

  /**
   * City 12.1: the old building holding a rooftop cluster up: walls with window bands under the roof, a parapet
   * and a stair hut. Grey and shuttered while out of reach, white once a relay reaches it.
   */
  clusterBuilding(roof: LayerData) {
    const loaded = this.roofs.get(roof.id);
    if (!loaded) return; // streamed out: built with its current look when the view comes back
    loaded.building?.destroy();
    const alive = roof.unlocked && !roof.preview;
    const b = group(this.parent, `building-${roof.id}`, [roof.origin[0] + roof.width / 2, 0, roof.origin[2] + roof.depth / 2]);
    loaded.building = b;
    const H = roof.height - 0.02;
    const wall = alive ? PALETTE.building.wallAlive : PALETTE.building.wallDead;
    shape(b, 'box', wall, { pos: [0, H / 2, 0], scale: [roof.width + 0.3, H, roof.depth + 0.3], shadow: true });
    const glass = alive ? PALETTE.building.glassAlive : PALETTE.building.glassDead;
    for (let i = 0; i < 3; i++) {
      const y = H * (0.25 + i * 0.27);
      shape(b, 'box', glass, { pos: [0, y, roof.depth / 2 + 0.16], scale: [roof.width * 0.84, H * 0.11, 0.02] });
      shape(b, 'box', glass, { pos: [roof.width / 2 + 0.16, y, 0], scale: [0.02, H * 0.11, roof.depth * 0.84] });
    }
    // Look 3.10 (#137): a continuous bevelled parapet around the roof edge, one rail piece per tile, the same
    // treatment area edges get (chipped, with broken sections, while out of reach). One merged mesh per building.
    b.addChild(roofRail(roof, alive));
    if (alive) for (let i = 0; i < 2; i++) shape(b, 'box', PALETTE.leaf.ivy, { pos: [-roof.width / 2 + 0.6 + i * (roof.width - 1.2), H * 0.5, roof.depth / 2 + 0.17], scale: [0.14, H * 0.9, 0.03] });
  }

  view(id: string) {
    return this.views.get(id);
  }

  /** Per-rooftop transformation stage (0–4). From 25% on, leftover dead ground looks cleaner and weedier. */
  readonly stages: Record<string, number> = {};
  private stageOf(t: TileData) {
    return this.stages[t.roofId] ?? 0;
  }

  /** Changes one roof's stage and refreshes only its tiles. */
  setStage(roofId: string, stage: number) {
    if (this.stages[roofId] === stage) return;
    this.stages[roofId] = stage;
    for (const v of this.views.values()) if (v.tile.roofId === roofId) this.refresh(v.tile, false);
  }

  private keyOf(t: TileData, bloom: number, wilting: boolean) {
    const occ = t.occupantId ? 'o' : '';
    const band = t.ground === 'polluted' ? (t.pollution > 80 ? 2 : t.pollution > 40 ? 1 : 0) : 0;
    const st = this.stageOf(t);
    const clean = t.ground === 'polluted' ? Math.min(2, Math.floor(st / 2) + (st >= 1 ? 1 : 0)) : 0;
    return `${t.ground}|${bloom}|${occ}|${band}|${clean}|${wilting}`;
  }

  /** Slab footprint: lawns join up seamlessly; concrete and soil keep visible paver gaps. */
  private slabSize(t: TileData) {
    return t.ground === 'restored' ? 1.0 : 0.96;
  }

  /** Rebuilds a tile's look if its visual state changed. */
  refresh(t: TileData, animate: boolean) {
    const v = this.views.get(t.id);
    if (!v) return;
    const wilting = this.sim.decay.wilting(t);
    const bloom = wilting ? 1 : t.bloom;
    const key = this.keyOf(t, bloom, wilting);
    if (key === v.key) return;
    const prevGround = v.key.split('|')[0];
    const prevBloom = Number(v.key.split('|')[1] ?? 0);
    v.key = key;
    // Retire old decoration
    const old = v.deco;
    const keepOld = animate && t.ground === 'restored' && prevGround === 'restored' && !t.occupantId;
    if (animate && !keepOld && old.children.length) {
      old.name = 'retiring';
      // Look 6.12: old props shrink away over the first part of the transition (not in a blink).
      const out = Math.max(0.3, (t.tr ? Math.max(0, t.tr.t0 + t.tr.d - this.sim.time) : 0.5) * 0.35);
      this.tweens.add(out, (k) => old.setLocalScale(1 - k, 1 - k, 1 - k), { done: () => old.destroy() });
    } else if (!keepOld) old.destroy();
    let deco: pc.Entity;
    if (keepOld) deco = old;
    else {
      deco = group(v.root, 'deco', [0, SLAB_TOP, 0]);
      v.sway = [];
    }
    v.deco = deco;
    const r = new VRng(t.variant * 7919 + 13);
    // Look 6.12: the slab colour is recorded, then blended in steps over the tile's transition (never swapped).
    const prevHex = v.slabHex;
    let slabHex = prevHex ?? PALETTE.concrete[0];
    const setVColor = (_e: pc.Entity, _p: 'box', hex: string) => {
      slabHex = hex;
    };
    const born: pc.Entity[] = [];
    const add = (e: pc.Entity) => {
      born.push(e);
      return e;
    };

    switch (t.ground) {
      case 'polluted': {
        const look = DEAD_LOOK[this.sim.grid.layer(t.roofId)?.template ?? t.roofId] ?? DEAD_LOOK.seed;
        const shade = t.pollution > 80 ? look.dark : look.base[t.variant % look.base.length];
        setVColor(v.slab, 'box', shade);
        const cracks = 1 + (t.variant % 3 === 0 ? 1 : 0) + (t.pollution > 80 ? 1 : 0);
        for (let i = 0; i < cracks; i++)
          add(shape(deco, 'box', look.crack, { pos: [r.range(-0.2, 0.2), 0.004, r.range(-0.2, 0.2)], scale: [r.range(0.35, 0.7), 0.01, 0.035], rot: [0, r.range(0, 180), 0] }));
        const st = this.stageOf(t);
        const clean = st >= 1;
        if (!clean && r.next() < 0.55)
          for (let i = 0; i < 1 + (t.variant % 2); i++) {
            const s = r.range(0.06, 0.12);
            add(shape(deco, 'box', look.debris, { pos: [r.range(-0.35, 0.35), s / 2, r.range(-0.35, 0.35)], scale: s, rot: [r.range(0, 40), r.range(0, 90), r.range(0, 40)], shadow: true }));
          }
        if (r.next() < 0.3) add(shape(deco, 'cone', PALETTE.weed, { pos: [r.range(-0.3, 0.3), 0.05, r.range(-0.3, 0.3)], scale: [0.06, 0.1, 0.06] }));
        if (clean) {
          // Life finds the cracks: weeds and the odd tiny flower.
          const n = st >= 2 ? 3 : 2;
          for (let i = 0; i < n; i++) add(shape(deco, 'cone', PALETTE.lawn.sprout, { pos: [r.range(-0.35, 0.35), 0.05, r.range(-0.35, 0.35)], scale: [0.05, 0.1, 0.05] }));
          if (st >= 2 && t.variant % 2) add(shape(deco, 'sphere', flowerPick(r.next()), { pos: [r.range(-0.3, 0.3), 0.08, r.range(-0.3, 0.3)], scale: 0.06 }));
        }
        break;
      }
      case 'prepared': {
        setVColor(v.slab, 'box', PALETTE.ground.prepared);
        if (!t.occupantId) {
          const n = 3 + (t.variant % 3);
          for (let i = 0; i < n; i++) {
            const s = r.range(0.14, 0.26);
            add(shape(deco, 'sphere', PALETTE.moss, { pos: [r.range(-0.3, 0.3), 0.005, r.range(-0.3, 0.3)], scale: [s, 0.05, s * r.range(0.7, 1)] }));
          }
          add(shape(deco, 'sphere', PALETTE.soilDark, { pos: [r.range(-0.3, 0.3), 0.01, r.range(-0.3, 0.3)], scale: [0.07, 0.05, 0.06] }));
        }
        break;
      }
      case 'growing': {
        setVColor(v.slab, 'box', PALETTE.ground.growing);
        for (let i = 0; i < 5; i++) {
          const sp = add(group(deco, 'sprout', [r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)]));
          shape(sp, 'cone', PALETTE.lawn.youngTuft[i % 3], { pos: [0, 0.06, 0], scale: [0.05, 0.12, 0.05] });
          shape(sp, 'sphere', PALETTE.lawn.youngTuftTip[2], { pos: [0.03, 0.11, 0], scale: [0.06, 0.02, 0.04] });
        }
        break;
      }
      case 'restored': {
        const turf = PALETTE.lawn.wilted;
        setVColor(v.slab, 'box', wilting ? turf[t.variant % turf.length] : grassTone(Math.max(1, bloom), t.x, t.z));
        if (t.occupantId) break;
        if (!keepOld) {
          const tufts = 8 + (t.variant % 3);
          for (let i = 0; i < tufts; i++) {
            const h = r.range(0.09, 0.2);
            add(shape(deco, 'cone', PALETTE.lawn.tuft[i % 3], { pos: [r.range(-0.44, 0.44), h / 2, r.range(-0.44, 0.44)], scale: [0.055, h, 0.055], rot: [r.range(-12, 12), 0, r.range(-12, 12)] }));
          }
          if (t.variant % 4 === 0) add(shape(deco, 'sphere', PALETTE.lawn.clover, { pos: [r.range(-0.3, 0.3), 0.02, r.range(-0.3, 0.3)], scale: [0.2, 0.05, 0.2] }));
        }
        const fr = new VRng(t.variant * 31 + 5);
        if (bloom >= 2 && (!keepOld || prevBloom < 2)) {
          const n = 3 + (t.variant % 3);
          for (let i = 0; i < n; i++) {
            const h = fr.range(0.14, 0.28);
            const f = add(group(deco, 'flower', [fr.range(-0.36, 0.36), 0, fr.range(-0.36, 0.36)]));
            shape(f, 'cylinder', PALETTE.stem, { pos: [0, h / 2, 0], scale: [0.02, h, 0.02] });
            switch ((t.variant + i) % 4) {
              case 0: { // cosmos, in the bed's drift colour
                const petal = fr.next() < 0.8 ? flowerAt(t.x, t.z, 0) : flowerPick(fr.next());
                shape(f, 'sphere', petal, { pos: [0, h, 0], scale: [0.11, 0.07, 0.11] });
                shape(f, 'sphere', flowerCentre(petal), { pos: [0, h + 0.03, 0], scale: 0.04 });
                break;
              }
              case 1: // daisy
                shape(f, 'sphere', PALETTE.flowers.white, { pos: [0, h, 0], scale: [0.13, 0.025, 0.13] });
                shape(f, 'sphere', PALETTE.flowers.sunflower, { pos: [0, h + 0.015, 0], scale: [0.05, 0.03, 0.05] });
                break;
              case 2: // lavender spike
                for (let k = 0; k < 4; k++) shape(f, 'sphere', k % 2 ? PALETTE.flowers.lavenderDeep : PALETTE.flowers.lavender, { pos: [0, h + k * 0.045, 0], scale: 0.055 - k * 0.008 });
                break;
              default: // tulip
                shape(f, 'sphere', fr.pick([PALETTE.flowers.red, PALETTE.flowers.orange, PALETTE.flowers.pink]), { pos: [0, h + 0.02, 0], scale: [0.07, 0.1, 0.07] });
                shape(f, 'sphere', PALETTE.leaf.mid, { pos: [0.03, h * 0.45, 0], scale: [0.06, 0.02, 0.03], rot: [0, 0, 40] });
            }
            v.sway.push(f);
          }
        }
        if (bloom >= 3 && (!keepOld || prevBloom < 3)) {
          const kind = t.variant % 5;
          const p: [number, number, number] = [fr.range(-0.15, 0.15), 0, fr.range(-0.15, 0.15)];
          const g = add(group(deco, 'big', p));
          if (kind === 1) {
            shape(g, 'cylinder', PALETTE.trunk, { pos: [0, 0.22, 0], scale: [0.07, 0.44, 0.07], shadow: true });
            shape(g, 'sphere', PALETTE.shrub[0], { pos: [0, 0.55, 0], scale: [0.48, 0.42, 0.48], shadow: true });
            shape(g, 'sphere', PALETTE.shrub[1], { pos: [0.12, 0.72, 0.05], scale: [0.3, 0.26, 0.3], shadow: true });
            if (t.variant % 2) shape(g, 'sphere', PALETTE.flowers.rose, { pos: [-0.16, 0.62, 0.12], scale: 0.08 });
          } else if (kind === 3) {
            // sunflowers
            for (let i = 0; i < 3; i++) {
              const h = 0.42 + i * 0.08;
              const sx = (i - 1) * 0.14;
              shape(g, 'cylinder', PALETTE.leaf.stalk, { pos: [sx, h / 2, (i % 2) * 0.08], scale: [0.03, h, 0.03], shadow: true });
              shape(g, 'sphere', PALETTE.leaf.mid, { pos: [sx + 0.05, h * 0.5, (i % 2) * 0.08], scale: [0.11, 0.025, 0.06], rot: [0, 0, 30] });
              const head = group(g, 'head', [sx, h, (i % 2) * 0.08]);
              head.setLocalEulerAngles(-35, 45, 0); // faces the camera
              shape(head, 'cylinder', PALETTE.flowers.sunflower, { scale: [0.19, 0.02, 0.19], shadow: true });
              shape(head, 'cylinder', PALETTE.flowers.sunflowerCore, { pos: [0, 0.012, 0], scale: [0.09, 0.02, 0.09] });
            }
          } else if (kind === 4) {
            // lavender bed
            for (let i = 0; i < 7; i++) {
              const sp = group(g, 'spike', [fr.range(-0.3, 0.3), 0, fr.range(-0.3, 0.3)]);
              const h = fr.range(0.2, 0.32);
              shape(sp, 'cylinder', PALETTE.flowers.stemSoft, { pos: [0, h / 2, 0], scale: [0.02, h, 0.02] });
              for (let k = 0; k < 4; k++) shape(sp, 'sphere', k % 2 ? PALETTE.flowers.purple : PALETTE.flowers.lavender, { pos: [0, h + k * 0.05, 0], scale: 0.065 - k * 0.01 });
            }
          } else {
            for (let i = 0; i < 3; i++) {
              const s = fr.range(0.24, 0.34);
              shape(g, 'sphere', PALETTE.shrub[i], { pos: [fr.range(-0.12, 0.12), s / 2.2, fr.range(-0.12, 0.12)], scale: [s, s * 0.85, s], shadow: true });
            }
            if (kind === 2) for (let i = 0; i < 4; i++) shape(g, 'sphere', flowerPick(fr.next()), { pos: [fr.range(-0.15, 0.15), 0.26 + fr.range(0, 0.06), fr.range(-0.15, 0.15)], scale: 0.07 });
          }
          v.sway.push(g);
        }
        if (bloom >= 4 && (!keepOld || prevBloom < 4)) {
          // Phase 4 E05: Radiant: luminous golden flowers and a soft glow disk.
          const g = add(group(deco, 'radiant', [0, 0, 0]));
          shape(g, 'cylinder', PALETTE.flowers.radiantDisc, { pos: [0, 0.005, 0], scale: [0.86, 0.01, 0.86] });
          for (let i = 0; i < 4; i++) {
            const h = fr.range(0.3, 0.46);
            const f = group(g, 'gold', [fr.range(-0.34, 0.34), 0, fr.range(-0.34, 0.34)]);
            shape(f, 'cylinder', PALETTE.stem, { pos: [0, h / 2, 0], scale: [0.02, h, 0.02] });
            shape(f, 'sphere', PALETTE.flowers.radiant[i % 2 ? 0 : 1], { pos: [0, h, 0], scale: [0.13, 0.1, 0.13] });
            v.sway.push(f);
          }
        }
        break;
      }
    }

    // Look 6.12: how long this change plays (the tile's transition, from the sim), and its prop windows.
    const tr = t.tr;
    const left = tr ? Math.max(0, tr.t0 + tr.d - this.sim.time) : 0;
    const dur = animate ? Math.max(0.45, left || 0.45) : 0;
    const inStart = tr?.k === 'restore' ? 0.7 : tr?.k === 'moss' ? 0.3 : 0;
    const slabFrom = animate && prevHex && prevHex !== slabHex ? prevHex : undefined;
    v.slabHex = slabHex;
    paintSlab(v.slab, slabFrom ?? slabHex);
    if (slabFrom) {
      const target = slabHex;
      let step = 0;
      this.tweens.add(dur * (tr?.k === 'restore' ? 0.9 : 0.8), (k) => {
        const st = Math.min(6, Math.floor(k * 6.999));
        if (st === step) return;
        step = st;
        paintSlab(v.slab, mixHex(slabFrom, target, st / 6));
        const g = this.regionGroup(t);
        if (g >= 0) {
          assignBatch(v.root, g);
          this.batcher!.markGroupDirty(g);
        }
      }, { ease: ease.linear, done: () => paintSlab(v.slab, target) });
    }
    const gid = this.regionGroup(t);
    if (gid >= 0) {
      assignBatch(v.root, gid); // slab material may have changed too
      this.batcher!.markGroupDirty(gid);
    }
    const size = this.slabSize(t);
    if (!animate) v.slab.setLocalScale(size, 0.16, size);
    if (animate) {
      // Slab squash-and-stretch
      this.tweens.cancel(v.slab);
      this.tweens.add(0.45, (k) => {
        const s = 1 + Math.sin(k * Math.PI) * 0.35 * (1 - k);
        v.slab.setLocalScale(size * (2 - s), 0.16 * s, size * (2 - s));
      }, { owner: v.slab, ease: ease.linear, done: () => v.slab.setLocalScale(size, 0.16, size) });
      // Look 6.12: new props grow in inside the transition's window, staggered across the tile.
      const growDur = Math.max(0.3, dur * (1 - inStart) * 0.7);
      const stagger = born.length > 1 ? (dur * (1 - inStart) * 0.3) / (born.length - 1) : 0;
      born.forEach((e, i) => {
        const base = e.getLocalScale().clone();
        e.setLocalScale(0, 0, 0);
        this.tweens.add(growDur, (k) => e.setLocalScale(base.x * k, base.y * k, base.z * k), {
          delay: dur * inStart + i * stagger,
          ease: this.reducedMotion ? ease.outCubic : t.ground === 'growing' ? ease.outCubic : ease.outBack,
        });
      });
    }
  }

  /** Gentle "no" wiggle when an action can't happen on this tile. */
  shake(t: TileData) {
    const v = this.views.get(t.id);
    if (!v) return;
    const [x, y, z] = this.sim.grid.tileWorld(t);
    this.tweens.cancel(v.root);
    this.tweens.add(0.35, (k) => {
      const a = this.reducedMotion ? 0 : Math.sin(k * Math.PI * 6) * 0.06 * (1 - k);
      v.root.setPosition(x + a, y, z - a);
    }, { owner: v.root, ease: ease.linear, done: () => v.root.setPosition(x, y, z) });
  }

  refreshAll() {
    for (const v of this.views.values()) this.refresh(v.tile, false);
  }

  update(dt: number) {
    this.time += dt;
    if (this.reducedMotion) return;
    const tm = this.time;
    for (const v of this.views.values()) {
      if (!v.sway.length) continue;
      const a = Math.sin(tm * 1.6 + v.swayPhase) * 4;
      const b = Math.cos(tm * 1.3 + v.swayPhase * 1.7) * 3;
      for (const e of v.sway) e.setLocalEulerAngles(a, 0, b);
    }
  }
}
