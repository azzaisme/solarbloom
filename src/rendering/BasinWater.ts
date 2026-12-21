import * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import { ISLAND_GEN } from '../core/OldCityLayout';
import type { Sim } from '../gameplay/Sim';
import { lin } from './ChunkRenderer';
import { PALETTE } from './Palette';
import { SLAB_TOP } from './SceneBuilder';

/** #982 (scene 37, the owner's pick): the shallow water that comes back over Cistern Basin's floor once it fills. */
export const BASIN_WATER = {
  /** how deep it stands over the bowl's floor at full, metres: an ankle-deep sheet Bloombot wades through */
  depth: 0.12,
  /** seconds it takes to rise from dry to full when the basin fills (the scene's beat) */
  riseSeconds: 7,
  /** strong enough to read as water over the bowl's pale dead clay, not only over green ground */
  opacity: 0.8,
  gloss: 0.88,
};

/**
 * The cells of the basin's sunken floor: in `box`, on the ground's lowest terrace (level 0), not water already (the
 * Cistern's pond, which fills by itself) and not a ramp or the cistern's island (higher terraces).
 */
export function basinFloorCells(sim: Sim, box: { x: number; z: number; w: number; d: number }): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  // the island (generation 6) has no sunken floor: its basin's water is the Cistern's own pond, which the watershed
  // fills when the Cistern wakes (its springs and the rush), so no sheet of ours goes over it
  if (sim.areas?.map.gen === ISLAND_GEN) return out;
  for (let z = box.z; z < box.z + box.d; z++)
    for (let x = box.x; x < box.x + box.w; x++) {
      const t = sim.grid.get(GROUND, x, z);
      if (t && t.level === 0 && t.feature !== 'water') out.push({ x, z });
    }
  return out;
}

/**
 * The water sheet: one flat mesh over the floor cells, raised from the floor (`level` 0, dry: hidden) to its depth
 * (`level` 1). It is only a look: the cells stay walkable ground, so Bloombot wades through it.
 */
export class BasinWater {
  readonly entity = new pc.Entity('basin-water');
  private mesh?: pc.Mesh;
  private floorY = 0;
  private from = 0;
  private to = 0;
  private t = 1;
  private dur = 0;
  /** 0 dry .. 1 full */
  level = 0;
  reducedMotion = false;

  constructor(sim: Sim, parent: pc.Entity, device: pc.GraphicsDevice, box: { x: number; z: number; w: number; d: number }) {
    const cells = basinFloorCells(sim, box);
    if (cells.length) {
      const t0 = sim.grid.get(GROUND, cells[0].x, cells[0].z)!;
      const [ox, y, oz] = sim.grid.tileWorld(t0);
      this.floorY = y + SLAB_TOP;
      const pos: number[] = [];
      const nrm: number[] = [];
      const idx: number[] = [];
      for (const c of cells) {
        const x = ox - 0.5 + (c.x - cells[0].x);
        const z = oz - 0.5 + (c.z - cells[0].z);
        const b = pos.length / 3;
        pos.push(x, 0, z, x + 1, 0, z, x + 1, 0, z + 1, x, 0, z + 1);
        nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      }
      const m = new pc.Mesh(device);
      m.setPositions(pos);
      m.setNormals(nrm);
      m.setIndices(idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      this.mesh = m;
      const mat = new pc.StandardMaterial();
      const c = lin(PALETTE.ground.shallows[0]);
      mat.diffuse = new pc.Color(c[0], c[1], c[2]);
      mat.gloss = BASIN_WATER.gloss;
      mat.useMetalness = true;
      mat.metalness = 0;
      mat.opacity = BASIN_WATER.opacity;
      mat.blendType = pc.BLEND_NORMAL;
      mat.depthWrite = false;
      mat.update();
      this.entity.addComponent('render', { meshInstances: [new pc.MeshInstance(m, mat)], castShadows: false, receiveShadows: true });
    }
    parent.addChild(this.entity);
    this.apply();
  }

  /** is there a sheet at all (not on the island, where the Cistern's own pond is the basin's water) */
  get shown(): boolean {
    return !!this.mesh;
  }

  /** Straight to dry (false) or full (true). Without a sheet it stays dry. */
  set(full: boolean) {
    this.level = this.from = this.to = full && this.mesh ? 1 : 0;
    this.t = 1;
    this.apply();
  }

  /** Rises to full over `seconds` (the basin filling), from where it is. */
  rise(seconds = BASIN_WATER.riseSeconds) {
    if (!this.mesh) return;
    this.from = this.level;
    this.to = 1;
    this.t = 0;
    this.dur = this.reducedMotion ? 0.01 : seconds;
  }

  update(dt: number) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / Math.max(0.01, this.dur));
    const k = this.t * this.t * (3 - 2 * this.t);
    this.level = this.from + (this.to - this.from) * k;
    this.apply();
  }

  private apply() {
    this.entity.enabled = !!this.mesh && this.level > 0.001;
    this.entity.setLocalPosition(0, this.floorY - 0.02 + (BASIN_WATER.depth + 0.02) * this.level, 0);
  }

  destroy() {
    this.entity.destroy();
    this.mesh?.destroy();
  }
}
