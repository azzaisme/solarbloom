import * as pc from 'playcanvas';
import { CHUNK } from '../core/Hash';
import { GROUND } from '../core/GameState';
import { CROP_SEEDLING, cropModels, type CropId } from '../data/crops';
import type { Bed, PlanterLook } from '../gameplay/FarmSystem';
import type { Sim } from '../gameplay/Sim';
import type { ModelLibrary, ModelPart } from './Models';

/**
 * #918: the plants in farm soil squares, drawn per ground chunk with hardware instancing: one entity per chunk, one
 * instanced draw per model part in use (a crop's plant, its fruit while ripe), however many squares are sown. A 10 by
 * 10 field of one crop is one entity and two draws (plant and fruit), not 900 entities.
 *
 * A chunk is rebuilt only when it is marked: a bed in it changed (CropVisuals hears `planter.changed`, which the farm
 * also sends when a bed starts or stops wilting), or the edging moved a raised bed. The placement of each plant is
 * the same as a planter's model plants (CropVisuals.buildModels): as many as the square holds at their real size,
 * smaller while growing, drooping when thirsty. Until the crop models load, CropVisuals draws soil plants itself.
 */

/** One plant: which model, with its fruit shown or not, and its world matrix (16 numbers, column-major). */
export interface SoilPlant {
  model: string;
  fruit: boolean;
  m: number[];
}
/** What a soil square's soil is: its patch (metres, centred on the square) and grid. */
export interface SoilPatch {
  y: number;
  w: number;
  d: number;
  cols: number;
  rows: number;
}

const place = new pc.Mat4();
const q = new pc.Quat();
const v = new pc.Vec3();
const s3 = new pc.Vec3();

/**
 * The plants one sown soil square shows (pure but for PlayCanvas's maths): `origin` is the square's centre on its
 * soil (world), `size(name)` a model's width and depth at scale 1.
 */
export function soilPlants(lk: PlanterLook, origin: [number, number, number], g: SoilPatch, size: (name: string) => { x: number; z: number }): SoilPlant[] {
  if (!lk.crop) return [];
  const names = cropModels(lk.crop as CropId);
  const seedling = lk.stage <= 1;
  const box = size(seedling ? CROP_SEEDLING : names[0]);
  const cols = Math.max(1, Math.min(g.cols, Math.floor(g.w / Math.max(0.05, box.x))));
  const rows = Math.max(1, Math.min(g.rows, Math.floor(g.d / Math.max(0.05, box.z))));
  const fit = Math.min(1, g.w / (cols * box.x), g.d / (rows * box.z)) * 0.95;
  // growing stages: 55% then 80% of full size; ripe: full size with fruit
  const grow = seedling ? 1 : lk.ripe ? 1 : lk.stage === 2 ? 0.55 : 0.8;
  const droop = lk.wilting ? 18 : 0;
  const out: SoilPlant[] = [];
  let i = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++, i++) {
      const model = seedling ? CROP_SEEDLING : names[i % names.length];
      const x = (c + 0.5) * (g.w / cols) - g.w / 2;
      const z = (r + 0.5) * (g.d / rows) - g.d / 2;
      q.setFromEulerAngles(droop * (i % 2 ? 1 : -1), (i * 97) % 360, 0);
      const sc = fit * grow;
      place.setTRS(v.set(origin[0] + x, origin[1] + g.y, origin[2] + z), q, s3.set(sc, sc, sc));
      out.push({ model, fruit: seedling || lk.ripe, m: Array.from(place.data) });
    }
  return out;
}

/** The instanced groups a chunk draws: one per model and fruit shown, with every copy's matrix. */
export function soilGroups(plants: readonly SoilPlant[]): Map<string, { model: string; fruit: boolean; mats: number[] }> {
  const out = new Map<string, { model: string; fruit: boolean; mats: number[] }>();
  for (const p of plants) {
    const k = `${p.model}|${p.fruit ? 1 : 0}`;
    let gr = out.get(k);
    if (!gr) out.set(k, (gr = { model: p.model, fruit: p.fruit, mats: [] }));
    gr.mats.push(...p.m);
  }
  return out;
}

/** The parts of a model one group draws: all of them, or all but the fruit while it is hidden. */
export const groupParts = (parts: readonly ModelPart[], fruit: boolean): ModelPart[] => parts.filter((p) => fruit || p.node !== 'fruit');

const chunkOf = (x: number, z: number) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;

interface ChunkView {
  entity?: pc.Entity;
  buffers: pc.VertexBuffer[];
  draws: number;
}

export class SoilCrops {
  private dirty = new Set<string>();
  private views = new Map<string, ChunkView>();
  private boxes = new Map<string, { x: number; z: number }>();
  private tmp = new pc.Mat4();
  private one = new pc.Mat4();

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    private device: pc.GraphicsDevice,
    private lib: ModelLibrary,
    /** a soil square's soil centre in the world (CropVisuals: its ground, raised bed and all) */
    private origin: (b: Bed) => [number, number, number],
    private patch: SoilPatch,
  ) {}

  /** Can the plants be drawn batched yet (the seedling model is in)? */
  ready(): boolean {
    return this.lib.has(CROP_SEEDLING);
  }

  /** A soil square changed: its chunk is rebuilt on the next update. */
  mark(x: number, z: number) {
    this.dirty.add(chunkOf(x, z));
  }

  /** Every chunk with soil plants (the edging changed, or the models came in). */
  markAll() {
    for (const k of this.views.keys()) this.dirty.add(k);
    for (const b of this.sim.farm.soilBeds()) this.dirty.add(chunkOf(b.x, b.z));
  }

  /** Rebuilds the marked chunks. */
  update() {
    if (!this.dirty.size || !this.ready()) return;
    for (const k of this.dirty) this.build(k);
    this.dirty.clear();
  }

  /** Entities and draws on screen now (tests and the perf notes read it). */
  stats(): { entities: number; draws: number } {
    let entities = 0;
    let draws = 0;
    for (const v of this.views.values()) {
      if (v.entity) entities++;
      draws += v.draws;
    }
    return { entities, draws };
  }

  private size(name: string): { x: number; z: number } {
    const have = this.boxes.get(name);
    if (have) return have;
    const box = new pc.BoundingBox();
    const t = new pc.BoundingBox();
    let first = true;
    for (const p of this.lib.parts(name)) {
      t.setFromTransformedAabb(p.mesh.aabb, p.local);
      if (first) box.copy(t);
      else box.add(t);
      first = false;
    }
    const got = first ? { x: 0.3, z: 0.3 } : { x: box.halfExtents.x * 2, z: box.halfExtents.z * 2 };
    this.boxes.set(name, got);
    return got;
  }

  /** The plants of one chunk's sown soil squares. */
  plantsIn(key: string): SoilPlant[] {
    const [cx, cz] = key.split(',').map(Number);
    const farm = this.sim.farm;
    const out: SoilPlant[] = [];
    const half = CHUNK / 2;
    for (const o of farm.around(GROUND, cx * CHUNK + half, cz * CHUNK + half, half)) {
      if (o.type !== 'soil' || chunkOf(o.x, o.z) !== key) continue;
      const b = o as Bed;
      const lk = farm.look(b);
      if (lk.crop) out.push(...soilPlants(lk, this.origin(b), this.patch, (n) => this.size(n)));
    }
    return out;
  }

  private build(key: string) {
    this.drop(key);
    const groups = soilGroups(this.plantsIn(key));
    if (!groups.size) return;
    const fmt = pc.VertexFormat.getDefaultInstancingFormat(this.device);
    const buffers: pc.VertexBuffer[] = [];
    const mis: pc.MeshInstance[] = [];
    const [cx, cz] = key.split(',').map(Number);
    const bounds = new pc.BoundingBox(new pc.Vec3((cx + 0.5) * CHUNK, 0, (cz + 0.5) * CHUNK), new pc.Vec3(CHUNK / 2 + 1, 50, CHUNK / 2 + 1));
    for (const g of groups.values()) {
      const n = g.mats.length / 16;
      for (const part of groupParts(this.lib.parts(g.model), g.fruit)) {
        // each copy's matrix = its placement × the part's own place in the model
        const data = new Float32Array(g.mats.length);
        for (let k = 0; k < n; k++) {
          for (let i = 0; i < 16; i++) this.one.data[i] = g.mats[k * 16 + i];
          this.tmp.mul2(this.one, part.local);
          data.set(this.tmp.data, k * 16);
        }
        const vb = new pc.VertexBuffer(this.device, fmt, n, { data });
        buffers.push(vb);
        const mi = new pc.MeshInstance(part.mesh, part.material);
        mi.setInstancing(vb);
        mi.instancingCount = n;
        mi.setCustomAabb(bounds);
        mis.push(mi);
      }
    }
    const entity = new pc.Entity(`soil-crops-${key}`);
    entity.addComponent('render', { meshInstances: mis, castShadows: true, receiveShadows: true });
    this.parent.addChild(entity);
    this.views.set(key, { entity, buffers, draws: mis.length });
  }

  private drop(key: string) {
    const v = this.views.get(key);
    if (!v) return;
    v.entity?.destroy();
    for (const b of v.buffers) b.destroy();
    this.views.delete(key);
  }

  destroy() {
    for (const k of [...this.views.keys()]) this.drop(k);
  }
}
