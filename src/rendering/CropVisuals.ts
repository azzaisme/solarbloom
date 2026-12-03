import * as pc from 'playcanvas';
import type { CritterKind, CritterModels } from './CritterModels';
import type { MachineData, MachineType } from '../core/types';
import { COMPOST } from '../data/compost';
import { CROP_SEEDLING, cropModels, CROPS, PLANTER, type CropId } from '../data/crops';
import { MODELS } from './Models';
import { SoilCrops } from './SoilCrops';
import { soilBedCell, type Bed, type PlanterLook } from '../gameplay/FarmSystem';
import { EXTRA_TYPES, isExtra } from '../gameplay/FarmExtras';
import type { Sim } from '../gameplay/Sim';
import { mat, PALETTE } from './Materials';
import { SLAB_TOP } from './SceneBuilder';
import { group, shape } from './Shapes';
import { ORCHARD } from '../data/farmExtras';
import { foliageMaterial, treeMesh } from './Foliage';
import { orchardGeo } from './TreeGen';

/**
 * Where a bed's plants grow: the soil's height above the ground (metres) and the patch of it they fill. A planter's
 * soil sits inside the planter-bed model at its game scale; #918's farm soil square is the ground itself, the whole
 * square less a little margin, so a patch of squares reads as one bed.
 */
interface SoilGeo {
  y: number;
  w: number;
  d: number;
  cols: number;
  rows: number;
}
const PLANTER_SOIL: SoilGeo = { y: 0.37, w: 0.72, d: 0.48, cols: 3, rows: 2 };
const FIELD_SOIL: SoilGeo = { y: 0.015, w: 0.84, d: 0.84, cols: 3, rows: 3 };
const geoOf = (m: Bed): SoilGeo => (m.type === 'soil' ? FIELD_SOIL : PLANTER_SOIL);
/** How tall each stage stands (sprout … ripe). */
const HEIGHT = [0, 0.12, 0.24, 0.34, 0.4];
/** Plants per bed (while the crop models load): on the bed's grid, spread over its soil. */
function spots(g: SoilGeo): [number, number][] {
  const out: [number, number][] = [];
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) out.push([((c + 0.5) / g.cols - 0.5) * g.w * 1.08, ((r + 0.5) / g.rows - 0.5) * g.d * 1.25]);
  return out;
}

/** #785: a fruit tree's size as it grows (0 just planted … 1 grown): a sapling at a third of full size. */
export const orchardScale = (growth: number) => 0.34 + 0.66 * Math.max(0, Math.min(1, growth));

/** #785: which of the tree variants a fruit tree is (and so its ripe colour), from where it stands. */
export const orchardVariant = (m: Pick<MachineData, 'x' | 'z'>) => (((m.x * 7 + m.z * 13) % 10) + 10) % 10;

/** The farm machines whose live state is drawn here. */
const FARM_TYPES: MachineType[] = ['planter', 'compostBin', 'bioDigester', ...EXTRA_TYPES];
/** A model's size in metres (its render bounds, at scale 1). */
function modelSize(e: pc.Entity): { x: number; y: number; z: number } {
  let aabb: pc.BoundingBox | undefined;
  for (const r of e.findComponents('render') as pc.RenderComponent[])
    for (const mi of r.meshInstances) {
      if (!aabb) {
        aabb = new pc.BoundingBox();
        aabb.copy(mi.aabb);
      } else aabb.add(mi.aabb);
    }
  if (!aabb) return { x: 0.3, y: 0.3, z: 0.3 };
  const h = aabb.halfExtents;
  return { x: h.x * 2, y: h.y * 2, z: h.z * 2 };
}

interface CropView {
  root: pc.Entity;
  key: string;
}

/**
 * E23.5.2: what grows in each planter, drawn from primitives on top of the planter-bed model: sprouts, then
 * leafy plants, then flowers, then fruit in the crop's own colour. A thirsty bed droops and dulls (show, don't
 * tell); a trellis stands behind the plants, a flooded bed shows water. Rebuilt only when a bed's look changes.
 */
export class CropVisuals {
  private views = new Map<string, CropView>();
  private since = 0;
  reducedMotion = false;

  /** #785: fruit trees on screen, by machine id: the tree, and the size it is drawn at (it grows up smoothly). */
  private trees = new Map<string, { e: pc.Entity; shown: number }>();

  constructor(
    private sim: Sim,
    private parent: pc.Entity,
    /** draws the fruit trees (TreeGen meshes); without it (tests) they show only their stone ring */
    private device?: pc.GraphicsDevice,
    /** the farm's creatures' Tripo models (CritterModels); without it (tests) they keep their placeholder shapes */
    private critters?: CritterModels,
  ) {
    sim.bus.on('planter.changed', ({ machineId }) => this.refresh(machineId));
    sim.bus.on('farm.machine', ({ machineId }) => this.refresh(machineId));
    sim.bus.on('machine.removed', ({ machine }) => this.drop(machine.id));
  }

  /** #918: soil squares' plants, batched per chunk once the crop models are in (with a GPU; tests draw them per bed). */
  private soilCrops?: SoilCrops;
  private soil(): SoilCrops | undefined {
    if (this.soilCrops) return this.soilCrops.ready() ? this.soilCrops : undefined;
    if (!this.device || !MODELS) return undefined;
    this.soilCrops = new SoilCrops(this.sim, this.parent, this.device, MODELS, (b) => this.worldOf(b), FIELD_SOIL);
    return this.soilCrops.ready() ? this.soilCrops : undefined;
  }
  /** what the last update saw: the models in, and the edging's version (a raised bed rises or falls) */
  private seen = { models: false, edging: 0 };

  private worldOf(m: Bed): [number, number, number] {
    const r = this.sim.grid.roof(m.roofId)!;
    return [r.origin[0] + m.x + 0.5, r.origin[1] + r.height + SLAB_TOP + this.sim.grid.groundOffset(m.roofId, m.x, m.z) + this.raised(m), r.origin[2] + m.z + 0.5];
  }

  /**
   * #918 with #920: a soil square inside edging is a raised bed, its soil (and so its crop) `bedHeight` above the
   * ground. Read through `sim.edging` when the edging system is there (it comes with #920); 0 without it.
   */
  private raised(m: Bed): number {
    if (m.type !== 'soil') return 0;
    const edging = (this.sim as { edging?: { bedHeight(x: number, z: number): number } }).edging;
    return edging?.bedHeight(m.x, m.z) ?? 0;
  }

  private keyOf(lk: PlanterLook, m: Bed): string {
    const st = this.sim.farm.bed(m);
    const models = lk.crop && MODELS?.has(cropModels(lk.crop)[0]) ? 1 : 0; // rebuild once the crop models load
    return `${lk.crop ?? ''}|${lk.stage}|${lk.wilting ? 1 : 0}|${st.trellis ? 1 : 0}|${st.flooded ? 1 : 0}|${st.fed ? 1 : 0}|${models}|${this.raised(m)}`;
  }

  private drop(id: string) {
    this.anims.delete(id);
    this.trees.delete(id);
    this.views.get(id)?.root.destroy();
    this.views.delete(id);
  }

  /** Rebuilds one farm machine's live look (a planter's crop, a bin's heap, a digester's glow) if it changed. */
  refresh(id: string) {
    // #918: a farm soil square in use is drawn like a planter's bed (gone once it is empty). Its plants go into its
    // chunk's batch once the models are in; only its extras (fertiliser, a trellis, a flood) stay its own entity.
    if (soilBedCell(id)) {
      const bed = this.sim.farm.bedById(id)!;
      const st = this.sim.farm.bed(bed);
      const batch = this.soil();
      batch?.mark(bed.x, bed.z);
      const extras = !!(st.fed || st.trellis || st.flooded);
      if (!extras && (!st.crop || batch)) return this.drop(id);
      const lk = this.sim.farm.look(bed);
      const key = `${this.keyOf(lk, bed)}|${batch ? 'batched' : ''}`;
      if (this.views.get(id)?.key === key) return;
      this.drop(id);
      const root = group(this.parent, `crop-${id}`, this.worldOf(bed));
      this.build(root, bed, batch ? { ...lk, crop: undefined } : lk);
      this.views.set(id, { root, key });
      return;
    }
    const m = this.sim.machine(id);
    if (!m || !FARM_TYPES.includes(m.type)) return this.drop(id);
    const lk = m.type === 'planter' ? this.sim.farm.look(m) : undefined;
    const key = lk ? this.keyOf(lk, m) : this.machineKey(m);
    const v = this.views.get(id);
    if (v && v.key === key) return;
    this.drop(id);
    const root = group(this.parent, `crop-${id}`, this.worldOf(m));
    if (lk) this.build(root, m, lk);
    else if (m.type === 'compostBin') this.buildBin(root, m);
    else if (m.type === 'bioDigester') this.buildDigester(root, m);
    else this.buildExtra(root, m);
    this.views.set(id, { root, key });
  }

  /** E23.5.4: an extra's look changes with what is ready, and with its creature moving in or out (or flying). */
  private extraKey(m: MachineData): string {
    const x = this.sim.farmExtras;
    const st = x.st(m);
    if (m.type === 'beehive') return `${x.hiveSettled(m) ? 1 : 0}|${Math.min(1, Math.floor(st.ready ?? 0))}`;
    if (m.type === 'fishPond') return `${x.pondFilled(m) ? 1 : 0}`;
    if (m.type === 'orchard') return `${x.fruitOf(m)}|${x.fruitLook(m)}|${x.overgrown(m) ? 1 : 0}`;
    if (m.type === 'mushroomLog') return `${(st.ready ?? 0) >= 1 ? 2 : x.logGrowing(m) ? 1 : 0}`;
    if (m.type === 'wormBin') return `${(st.fed ?? 0) > 0 ? 1 : 0}`;
    return `${x.creatureOut(m) ? 1 : 0}`;
  }

  /** Things that move every frame (bees, fish, bats, butterflies, a hedgehog shuffling), by machine id. */
  private anims = new Map<string, { e: pc.Entity; at: (t: number) => [number, number, number, number?] }[]>();
  private time = 0;

  /**
   * A farm creature's Tripo model, once loaded, in place of its placeholder shapes (hidden then): `e` is the group the
   * animation moves, `length` its size in the world, `clip` the one it plays (flying, swimming, shuffling, idling).
   */
  private dress(e: pc.Entity, kind: CritterKind, length: number, clip: string) {
    void this.critters?.make(kind, { length, start: clip }).then((c) => {
      if (!c || !e.parent) return; // (rebuilt meanwhile)
      for (const ch of e.children) (ch as pc.Entity).enabled = false;
      const k = e.getLocalScale().x || 1; // (a placeholder group may be scaled up)
      c.holder.setLocalScale(1 / k, 1 / k, 1 / k);
      e.addChild(c.holder);
    });
  }

  private buildExtra(root: pc.Entity, m: MachineData) {
    const x = this.sim.farmExtras;
    const st = x.st(m);
    const seed = (m.x * 7 + m.z * 13) % 10;
    const list: { e: pc.Entity; at: (t: number) => [number, number, number, number?] }[] = [];
    this.anims.set(m.id, list);
    const anim = (e: pc.Entity, at: (t: number) => [number, number, number, number?]) => list.push({ e, at });
    switch (m.type) {
      case 'beehive': {
        if ((st.ready ?? 0) >= 1) shape(root, 'sphere', mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 0.2 }), { pos: [0, 0.16, 0.24], scale: [0.14, 0.08, 0.06] });
        if (x.hiveSettled(m))
          for (let i = 0; i < 4; i++) {
            const bee = group(root, 'bee');
            shape(bee, 'sphere', mat(PALETTE.gold), { scale: [0.055, 0.045, 0.07] });
            this.dress(bee, 'bumblebee', 0.09, 'move');
            anim(bee, (t) => {
              const a = t * (1.2 + i * 0.3) + i * 1.7 + seed;
              // facing along its circle (a model faces +z: a turn of −a does it)
              return [Math.cos(a) * (0.35 + i * 0.08), 0.5 + Math.sin(a * 2.3) * 0.12, Math.sin(a) * (0.35 + i * 0.08), (-a * 180) / Math.PI];
            });
          }
        return;
      }
      case 'fishPond': {
        if (!x.pondFilled(m)) return;
        shape(root, 'cylinder', mat(PALETTE.water, { gloss: 0.9, opacity: 0.8 }), { pos: [0, 0.07, 0], scale: [0.74, 0.01, 0.74] });
        for (let i = 0; i < 2; i++) {
          const fish = group(root, 'fish');
          shape(fish, 'sphere', mat(PALETTE.terracotta, { gloss: 0.6 }), { scale: [0.04, 0.03, 0.1] });
          this.dress(fish, i ? 'golden-carp' : 'koi', 0.13, 'move');
          anim(fish, (t) => {
            const a = t * 0.6 + i * Math.PI + seed;
            return [Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.22, (-a * 180) / Math.PI];
          });
        }
        return;
      }
      case 'orchard': {
        // #785: the tree itself (TreeGen's orchard tree): flowers, then fruit swelling and colouring up, bare once
        // picked; shaggy when overgrown. A young tree is scaled up as it grows (every frame, see `update`)
        if (!this.device) return;
        const geo = orchardGeo({ variant: orchardVariant(m), kind: x.fruitOf(m), blossom: x.seasonRule(m).blossom, fruit: x.fruitShown(m), overgrown: x.overgrown(m), bareUntil: ORCHARD.bareUntil, blossomUntil: ORCHARD.blossomUntil });
        const tree = new pc.Entity('fruit-tree');
        tree.addComponent('render', { meshInstances: [new pc.MeshInstance(treeMesh(this.device, geo), foliageMaterial())], castShadows: true, receiveShadows: true });
        tree.setLocalEulerAngles(0, ((m.x * 31 + m.z * 17) % 360) - 180, 0);
        root.addChild(tree);
        const k = orchardScale(x.treeGrowth(m));
        tree.setLocalScale(k, k, k);
        this.trees.set(m.id, { e: tree, shown: k });
        return;
      }
      case 'mushroomLog': {
        const up = (st.ready ?? 0) >= 1 ? 1 : x.logGrowing(m) ? 0.45 : 0;
        if (!up) return;
        for (const [px, pz] of [[-0.2, 0.08], [0.05, 0.12], [0.22, 0.06], [-0.05, -0.12]] as const) {
          shape(root, 'cylinder', mat(PALETTE.stoneCreamTop), { pos: [px, 0.28 + 0.06 * up, pz], scale: [0.04, 0.12 * up, 0.04] });
          shape(root, 'sphere', mat(PALETTE.terracotta), { pos: [px, 0.28 + 0.12 * up, pz], scale: [0.15 * up, 0.07 * up, 0.15 * up] });
        }
        return;
      }
      case 'wormBin': {
        if ((st.fed ?? 0) > 0) shape(root, 'box', mat(PALETTE.soilDark), { pos: [0, 0.445, 0.05], rot: [-12, 0, 0], scale: [0.5, 0.02, 0.3] });
        return;
      }
      case 'birdBox': {
        if (!x.creatureOut(m)) return;
        const bird = group(root, 'bird');
        bird.setLocalScale(1.4, 1.4, 1.4);
        shape(bird, 'sphere', mat(PALETTE.terracotta), { scale: [0.07, 0.06, 0.09] });
        shape(bird, 'sphere', mat(PALETTE.stoneCreamTop), { pos: [0, 0.04, 0.05], scale: 0.05 });
        shape(bird, 'cone', mat(PALETTE.gold), { pos: [0, 0.04, 0.09], rot: [90, 0, 0], scale: [0.02, 0.04, 0.02] });
        this.dress(bird, 'songbird', 0.2, 'idle');
        anim(bird, (t) => [0, 0.92 + Math.abs(Math.sin(t * 3 + seed)) * 0.02, 0.18, Math.sin(t * 0.7 + seed) * 40]);
        return;
      }
      case 'batBox': {
        if (!x.creatureOut(m)) return;
        for (let i = 0; i < 2; i++) {
          const bat = group(root, 'bat');
          shape(bat, 'sphere', mat(PALETTE.darkFace), { scale: [0.05, 0.04, 0.06] });
          for (const s of [-1, 1]) shape(bat, 'box', mat(PALETTE.darkFace), { pos: [s * 0.08, 0, 0], rot: [0, 0, s * 15], scale: [0.12, 0.01, 0.07] });
          anim(bat, (t) => {
            const a = t * (1.6 + i * 0.4) + i * 2 + seed;
            return [Math.cos(a) * 1.4, 1.6 + Math.sin(a * 1.7) * 0.25, Math.sin(a) * 1.4, (-a * 180) / Math.PI];
          });
        }
        return;
      }
      case 'hedgehogHouse': {
        if (!x.creatureOut(m)) return;
        const hog = group(root, 'hedgehog');
        hog.setLocalScale(1.3, 1.3, 1.3);
        shape(hog, 'sphere', mat(PALETTE.woodDead), { pos: [0, 0.06, 0], scale: [0.14, 0.1, 0.18] });
        shape(hog, 'cone', mat(PALETTE.stoneCreamTop), { pos: [0, 0.05, 0.11], rot: [90, 0, 0], scale: [0.05, 0.07, 0.05] });
        this.dress(hog, 'hedgehog', 0.24, 'move');
        anim(hog, (t) => {
          const a = Math.sin(t * 0.25 + seed) * 0.9;
          return [0.42 * Math.cos(a), 0, 0.42 * Math.sin(a) + 0.1, 90 - (a * 180) / Math.PI];
        });
        return;
      }
      case 'butterflyGarden': {
        if (!x.creatureOut(m)) return;
        const colours = [PALETTE.flowerCosmos[0], PALETTE.flowerSunflower[0], PALETTE.flowerLavender[0]];
        for (let i = 0; i < 3; i++) {
          const fly = group(root, 'butterfly');
          for (const s of [-1, 1]) shape(fly, 'box', mat(colours[i], { emissive: colours[i], emissiveIntensity: 0.25 }), { pos: [s * 0.05, 0, 0], rot: [0, 0, s * 25], scale: [0.09, 0.006, 0.08] });
          this.dress(fly, i === 1 ? 'swallowtail' : 'butterfly', 0.12, 'move');
          anim(fly, (t) => {
            const a = t * (0.8 + i * 0.25) + i * 2.1 + seed;
            return [Math.cos(a) * 0.35, 0.35 + Math.abs(Math.sin(t * 6 + i)) * 0.08 + Math.sin(a * 2) * 0.06, Math.sin(a * 1.3) * 0.35, (-a * 180) / Math.PI];
          });
        }
        return;
      }
    }
  }

  /** E23.5.3: a bin's look changes with how full its heap is and whether fertiliser is ready; a digester's with its mood. */
  private machineKey(m: MachineData): string {
    if (m.type === 'bioDigester') return this.sim.compost.mood(m);
    if (isExtra(m.type)) return this.extraKey(m);
    const st = this.sim.compost.bin(m);
    const heap = Math.min(4, Math.ceil(((st.feed ?? 0) + (st.compost ?? 0) * COMPOST.perCompost) / 8));
    return `${heap}|${(st.fertiliser ?? 0) >= 1 ? 1 : 0}`;
  }

  /** The heap inside a compost bin (taller the fuller), and a little sack on top once fertiliser is ready. */
  private buildBin(root: pc.Entity, m: MachineData) {
    const st = this.sim.compost.bin(m);
    const amount = (st.feed ?? 0) + (st.compost ?? 0) * COMPOST.perCompost;
    // the heap shows above the slats from the play camera even when only a little is in (show, don't tell)
    const h = Math.min(0.62, 0.3 + (amount / COMPOST.feedCapacity) * 0.32);
    if (amount > 0) {
      shape(root, 'sphere', mat(PALETTE.soilDark), { pos: [0, 0.1 + h / 2, 0], scale: [0.62, h, 0.62] });
      // fresh clippings on top
      if ((st.feed ?? 0) > 0) for (const [x, z] of [[-0.12, 0.05], [0.1, -0.08], [0.02, 0.14]] as const) shape(root, 'cone', mat(PALETTE.leafFin), { pos: [x, 0.1 + h, z], rot: [70, x * 300, 0], scale: [0.08, 0.12, 0.04] });
    }
    if ((st.fertiliser ?? 0) >= 1) {
      // a tied sack of fertiliser leaning on the front, with a gold tie
      shape(root, 'sphere', mat(PALETTE.terracotta), { pos: [0.18, 0.72, 0.18], scale: [0.2, 0.24, 0.18], shadow: true });
      shape(root, 'cylinder', mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 0.25 }), { pos: [0.18, 0.84, 0.18], scale: [0.08, 0.03, 0.08] });
    }
  }

  /** The digester's window: dark when empty, a soft green glow while it runs, dim while fed and waiting. */
  private buildDigester(root: pc.Entity, m: MachineData) {
    const mood = this.sim.compost.mood(m);
    const glow = mood === 'running' ? mat(PALETTE.leafFin, { emissive: PALETTE.leafFin, emissiveIntensity: 1.4 }) : mood === 'idle' ? mat(PALETTE.leafFin, { emissive: PALETTE.leafFin, emissiveIntensity: 0.3 }) : mat(PALETTE.darkFace, { gloss: 0.7 });
    shape(root, 'cylinder', glow, { pos: [0, 0.34, 0.33], rot: [90, 0, 0], scale: [0.18, 0.02, 0.18] });
  }

  rebuildAll() {
    for (const id of [...this.views.keys()]) this.drop(id);
    for (const type of FARM_TYPES) for (const m of this.sim.machinesOfType(type)) this.refresh(m.id);
    for (const b of this.sim.farm.soilBeds()) this.refresh(b.id);
    this.soilCrops?.markAll();
  }

  private build(root: pc.Entity, m: Bed, lk: PlanterLook) {
    const st = this.sim.farm.bed(m);
    const g = geoOf(m);
    const SOIL = g.y;
    if (st.flooded) shape(root, 'box', mat(PALETTE.water, { gloss: 0.9, opacity: 0.55 }), { pos: [0, SOIL + 0.025, 0], scale: [g.w + 0.02, 0.012, g.d + 0.02] });
    if (st.fed) shape(root, 'box', mat(PALETTE.soilDark), { pos: [0, SOIL + 0.012, 0], scale: [g.w, 0.01, g.d] });
    if (st.trellis) {
      const wood = mat(PALETTE.woodPlank);
      const back = -g.d / 2;
      for (const x of [-g.w * 0.45, g.w * 0.45]) shape(root, 'cylinder', wood, { pos: [x, SOIL + 0.25, back], scale: [0.025, 0.5, 0.025] });
      for (const y of [0.2, 0.36, 0.5]) shape(root, 'box', wood, { pos: [0, SOIL + y, back], scale: [g.w * 0.92, 0.018, 0.018] });
    }
    if (!lk.crop) return;
    if (this.buildModels(root, lk, g)) return;
    const def = CROPS[lk.crop as CropId];
    const h = HEIGHT[lk.stage] ?? 0.1;
    // a thirsty bed droops and dulls
    const leaf = mat(lk.wilting ? PALETTE.bladeTip[0] : def.leaf, { gloss: 0.3 });
    const fruit = mat(def.fruit, { gloss: 0.5 });
    const droop = lk.wilting ? 22 : 0;
    const SPOTS = spots(g);
    for (let i = 0; i < SPOTS.length; i++) {
      const [x, z] = SPOTS[i];
      const p = group(root, 'plant', [x, SOIL, z]);
      p.setLocalEulerAngles(droop * (i % 2 ? 1 : -1), i * 47, 0);
      // leaves: two crossed cones that grow with the stage
      shape(p, 'cone', leaf, { pos: [0, h / 2, 0], scale: [0.08 + h * 0.45, h, 0.06 + h * 0.3] });
      shape(p, 'cone', leaf, { pos: [0, h / 2, 0], rot: [0, 90, 0], scale: [0.08 + h * 0.45, h * 0.85, 0.06 + h * 0.3] });
      if (lk.stage >= 3) {
        // flowers, then fruit at ripe
        const r = lk.ripe ? 0.1 : 0.045;
        shape(p, 'sphere', fruit, { pos: [0.02, h * (lk.ripe ? 0.75 : 1), 0], scale: r });
      }
    }
    if (lk.ripe && PLANTER.stages > 3 && m.type === 'planter') shape(root, 'box', mat(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 0.15 }), { pos: [0, SOIL - 0.02, 0.27], scale: [0.6, 0.012, 0.01] });
  }

  /**
   * E23.10's crop models (#466), when loaded: the shared seedling at the first stage, then the crop's own plant, smaller
   * while growing with its fruit or flower heads hidden, full size with them at ripe. As many plants as the soil
   * (0.72 × 0.48 m in a planter, most of the square in #918's farm soil) holds at their real size. A thirsty bed
   * droops. Returns false until the models are in.
   */
  private buildModels(root: pc.Entity, lk: PlanterLook, g: SoilGeo): boolean {
    const names = cropModels(lk.crop as CropId);
    if (!MODELS || !names.every((n) => MODELS!.has(n)) || !MODELS.has(CROP_SEEDLING)) return false;
    const seedling = lk.stage <= 1;
    const name0 = seedling ? CROP_SEEDLING : names[0];
    const probe = MODELS.instantiate(name0);
    if (!probe) return false;
    const box = modelSize(probe);
    probe.destroy();
    const W = g.w;
    const D = g.d;
    const SOIL = g.y;
    const cols = Math.max(1, Math.min(g.cols, Math.floor(W / Math.max(0.05, box.x))));
    const rows = Math.max(1, Math.min(g.rows, Math.floor(D / Math.max(0.05, box.z))));
    const fit = Math.min(1, W / (cols * box.x), D / (rows * box.z)) * 0.95;
    // growing stages: 55% then 80% of full size; ripe: full size with fruit
    const grow = seedling ? 1 : lk.ripe ? 1 : lk.stage === 2 ? 0.55 : 0.8;
    const droop = lk.wilting ? 18 : 0;
    let i = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++, i++) {
        const e = MODELS.instantiate(seedling ? CROP_SEEDLING : names[i % names.length]);
        if (!e) continue;
        const x = (c + 0.5) * (W / cols) - W / 2;
        const z = (r + 0.5) * (D / rows) - D / 2;
        const p = group(root, 'plant', [x, SOIL, z]);
        p.addChild(e);
        const s = fit * grow;
        e.setLocalScale(s, s, s);
        p.setLocalEulerAngles(droop * (i % 2 ? 1 : -1), (i * 97) % 360, 0);
        if (!seedling && !lk.ripe) {
          const fruit = e.findByName('fruit') as pc.Entity | null;
          if (fruit) fruit.enabled = false;
        }
      }
    return true;
  }

  /** Per frame: picks up planters built or loaded since, and a bed's wilting turning on or off (checked twice a second). */
  update(dt: number) {
    // creatures and bees move every frame (still with reduced motion: they just hold their place)
    this.time += this.reducedMotion ? 0 : dt;
    for (const list of this.anims.values())
      for (const a of list) {
        const [x, y, z, yaw] = a.at(this.time);
        a.e.setLocalPosition(x, y, z);
        if (yaw !== undefined) a.e.setLocalEulerAngles(0, yaw, 0);
      }
    // #785: a young fruit tree grows up a little every frame (it eases to its size, never jumps)
    for (const [id, t] of this.trees) {
      const m = this.sim.machine(id);
      if (!m) continue;
      const want = orchardScale(this.sim.farmExtras.treeGrowth(m));
      if (Math.abs(want - t.shown) < 1e-4) continue;
      t.shown = this.reducedMotion ? want : t.shown + (want - t.shown) * Math.min(1, dt * 2);
      t.e.setLocalScale(t.shown, t.shown, t.shown);
    }
    // #918: beds (planters and soil squares) are redrawn when they change (`planter.changed`, which the farm also
    // sends when a bed starts or stops wilting), not polled; all of them once more when the crop models come in, and
    // the soil ones when the edging (a raised bed) changes
    const models = !!MODELS?.has(CROP_SEEDLING);
    const edging = (this.sim as { edging?: { version: number } }).edging?.version ?? 0;
    if (models !== this.seen.models) {
      this.seen.models = models;
      for (const m of this.sim.farm.planters()) this.refresh(m.id);
      for (const b of this.sim.farm.soilBeds()) this.refresh(b.id);
      this.soilCrops?.markAll();
    } else if (edging !== this.seen.edging) {
      for (const b of this.sim.farm.soilBeds()) this.refresh(b.id);
      this.soilCrops?.markAll();
    }
    this.seen.edging = edging;
    this.soilCrops?.update();
    this.since += dt;
    if (this.since < 0.5) return;
    this.since = 0;
    // the other farm machines (a bin's heap, a digester's glow, the extras' creatures) change with time: polled
    const seen = new Set<string>();
    for (const type of FARM_TYPES) {
      if (type === 'planter') {
        for (const m of this.sim.machinesOfType(type)) seen.add(m.id);
        continue;
      }
      for (const m of this.sim.machinesOfType(type)) {
        seen.add(m.id);
        this.refresh(m.id);
      }
    }
    for (const b of this.sim.farm.soilBeds()) seen.add(b.id);
    for (const id of [...this.views.keys()]) if (!seen.has(id)) this.drop(id);
  }

  /** #918: the soil plants' batches on screen (entities and draws), for tests and the perf notes. */
  soilStats(): { entities: number; draws: number } {
    return this.soilCrops?.stats() ?? { entities: 0, draws: 0 };
  }
}
