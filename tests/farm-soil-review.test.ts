import * as pc from 'playcanvas';
import { describe, expect, it, vi } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { MachineData, TileData } from '../src/core/types';
import { CROPS } from '../src/data/crops';
import { groundTextures, SOIL_ROWS_LAYOUT } from '../src/data/ground';
import { GARDEN_REQUESTS } from '../src/data/farmExtras';
import { keeperById } from '../src/core/OldCityLayout';
import { soilBedId, type Bed } from '../src/gameplay/FarmSystem';
import { Sim } from '../src/gameplay/Sim';
import { CropVisuals } from '../src/rendering/CropVisuals';
import { layoutUv, type SurfaceCells } from '../src/rendering/GroundSurface';
import type { ModelLibrary, ModelPart } from '../src/rendering/Models';
import { registerSoilRows } from '../src/rendering/SoilRows';
import { groupParts, SoilCrops, soilGroups, soilPlants } from '../src/rendering/SoilCrops';
import { laidSurface } from '../src/rendering/SurfaceStyles';
import { headlessApp } from './helpers';

/** #918 review: the farm's index, soil through the surface renderer, raised beds, batched plants, and edge cases. */

function game(seed = 7): Sim {
  const sim = new Sim(createInitialState(seed));
  sim.state.salvage!.tier = 3;
  sim.bot = { roofId: GROUND, x: 8.5, z: 11.5 };
  return sim;
}

function clear(sim: Sim, x: number, z: number, r = 1) {
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const t = sim.grid.get(GROUND, x + dx, z + dz)!;
      Object.assign(t, { blocked: false, feature: undefined, ground: 'restored', pollution: 0, bloom: 1 });
      sim.grid.touch(t);
    }
}

function laySoil(sim: Sim, x: number, z: number, style = 'farm-soil', dir: 'x' | 'z' = 'x'): Bed {
  sim.inventory.addToStore('compost', 10);
  expect(sim.paths.lay(style, GROUND, x, z, dir), `soil at ${x},${z}: ${sim.paths.layProblem(style, GROUND, x, z) ?? ''}`).toBe(true);
  return sim.farm.soilBed(x, z)!;
}

/** A field of sown soil squares (w by d from x0, z0), every square counted as soil (the laying itself is tested elsewhere). */
function field(sim: Sim, x0: number, z0: number, w: number, d: number, ripe = false): Bed[] {
  vi.spyOn(sim.farm, 'isSoil').mockReturnValue(true);
  sim.inventory.add('seeds', w * d);
  const out: Bed[] = [];
  for (let z = z0; z < z0 + d; z++)
    for (let x = x0; x < x0 + w; x++) {
      const t = sim.grid.get(GROUND, x, z)!;
      t.occupantId = undefined;
      const b = sim.farm.soilBed(x, z)!;
      sim.inventory.add('seeds', 1);
      expect(sim.farm.plant(b, 'radish'), `${x},${z}`).toBe(true);
      if (ripe) sim.farm.ripenNow(b);
      out.push(b);
    }
  return out;
}

describe('#918 review 1: the farm looks round a bed through one index, not a scan of everything', () => {
  it('400 sown soil squares and 100 machines: a farm tick builds the index once and stays quick', () => {
    const sim = game();
    field(sim, 20, 20, 20, 20);
    // a hundred machines besides (planters as far as the farm is concerned: what counts is how many there are)
    for (let i = 0; i < 100; i++) sim.state.machines.push({ id: `test-m${i}`, type: 'beehive', roofId: GROUND, x: 20 + (i % 20), z: 45 + Math.floor(i / 20), size: 1 } as MachineData);
    const builds = sim.farm.indexBuilds;
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) {
      sim.state.time += 60;
      sim.farm.tick(60);
    }
    const ms = (performance.now() - t0) / 5;
    // built once for the new machines; growing (not starting or ending a bed) never rebuilds it
    expect(sim.farm.indexBuilds - builds).toBeLessThanOrEqual(1);
    // the old scan: ~1.2M checks and ~1,500 arrays a tick at this size; the index: a few thousand checks
    expect(ms, `${ms.toFixed(1)} ms a tick`).toBeLessThan(250);
  });

  it('the index follows beds and machines as they come and go', () => {
    const sim = game();
    const [a] = field(sim, 12, 16, 1, 1);
    expect(sim.farm.around(GROUND, 12, 16, 0).map((o) => o.id)).toEqual([a.id]);
    sim.state.machines.push({ id: 'test-hive', type: 'beehive', roofId: GROUND, x: 13, z: 16, size: 1 } as MachineData);
    expect(sim.farm.around(GROUND, 12, 16, 1).map((o) => o.id).sort()).toEqual([a.id, 'test-hive'].sort());
    sim.farm.soilGone(12, 16);
    expect(sim.farm.around(GROUND, 12, 16, 1).map((o) => o.id)).toEqual(['test-hive']);
  });
});

describe('#918 review 2: soil goes through #916’s surface in its own textures, its rows turned by dirAt', () => {
  it('a laid soil square wears its style (its five klad looks, the rows layout) and turns where it was laid along z', () => {
    const sim = game();
    clear(sim, 12, 16, 1);
    laySoil(sim, 12, 16, 'farm-soil', 'z');
    laySoil(sim, 13, 16, 'farm-soil', 'x');
    const t = sim.grid.get(GROUND, 12, 16)! as TileData;
    const s = laidSurface(t)!;
    expect(s.id).toBe('farm-soil');
    expect(s.textures).toEqual(groundTextures('farm-soil', 5));
    expect(s.layout).toBe(SOIL_ROWS_LAYOUT);
    registerSoilRows((x, z) => sim.paths.dirAt(x, z));
    const cells: SurfaceCells = { style: (x, z) => laidSurface(sim.grid.get(GROUND, x, z)!), open: () => true, level: () => 0 };
    expect(layoutUv(cells, s, 12, 16).turned).toBe(true);
    expect(layoutUv(cells, s, 12, 16)(12.5, 16.25)).toEqual([16.25 / s.scale, 12.5 / s.scale]);
    expect(layoutUv(cells, s, 13, 16).turned).toBeFalsy();
    expect(layoutUv(cells, s, 13, 16)(13.5, 16.25)).toEqual([13.5 / s.scale, 16.25 / s.scale]);
  });
});

describe('#918 review 3: a raised bed’s crops stand at #920’s bed height, once', () => {
  it('crops on a soil square in a raised bed rise by bedHeight, and come down when the edging goes', () => {
    const { root, destroy } = headlessApp();
    try {
      const sim = game();
      const [b] = field(sim, 12, 16, 1, 1);
      // #920's API: sim.edging.bedHeight(x, z) in world units above the ground, version bumped on every change
      const edging = { version: 0, h: 0, bedHeight: (x: number, z: number) => (x === 12 && z === 16 ? edging.h : 0) };
      (sim as unknown as { edging: typeof edging }).edging = edging;
      const v = new CropVisuals(sim, root);
      v.refresh(b.id);
      const y0 = root.findByName(`crop-${b.id}`)!.getLocalPosition().y;
      edging.h = 0.11;
      edging.version++;
      v.update(0.1);
      const y1 = root.findByName(`crop-${b.id}`)!.getLocalPosition().y;
      // exactly the bed height: #920 doesn't raise the ground's own offset, so nothing lifts it twice
      expect(y1 - y0).toBeCloseTo(0.11, 6);
      expect(sim.grid.groundOffset(GROUND, 12, 16)).toBe(sim.grid.groundOffset(GROUND, 13, 16));
      edging.h = 0;
      edging.version++;
      v.update(0.1);
      expect(root.findByName(`crop-${b.id}`)!.getLocalPosition().y).toBeCloseTo(y0, 6);
    } finally {
      destroy();
    }
  });
});

describe('#918 review 4: soil plants are batched per chunk and redrawn only when they change', () => {
  /** A stand-in model library: every crop model a plant part and a fruit part, 0.2 m across. */
  function library(device: pc.GraphicsDevice): ModelLibrary {
    const mesh = new pc.Mesh(device);
    mesh.setPositions([-0.1, 0, -0.1, 0.1, 0, -0.1, 0, 0.3, 0.1]);
    mesh.setIndices([0, 1, 2]);
    mesh.update();
    const material = new pc.StandardMaterial();
    const parts: ModelPart[] = [
      { mesh, material, local: new pc.Mat4(), node: 'plant' },
      { mesh, material, local: new pc.Mat4(), node: 'fruit' },
    ];
    return { has: () => true, parts: () => parts } as unknown as ModelLibrary;
  }

  it('a 10 by 10 field of ripe radishes is one entity and two draws (plant and fruit), not hundreds of entities', () => {
    const { device, root, destroy } = headlessApp();
    try {
      const sim = game();
      field(sim, 16, 16, 10, 10, true);
      const lib = library(device);
      const sc = new SoilCrops(sim, root, device, lib, (b) => [b.x + 0.5, 0, b.z + 0.5], { y: 0.015, w: 0.84, d: 0.84, cols: 3, rows: 3 });
      for (let x = 16; x < 26; x++) sc.mark(x, 16);
      sc.update();
      expect(sc.stats()).toEqual({ entities: 1, draws: 2 });
      const plants = sc.plantsIn('1,1');
      expect(plants.length).toBe(100 * 9);
      const groups = soilGroups(plants);
      expect(groups.size).toBe(1);
      expect([...groups.values()][0].mats.length).toBe(900 * 16);
      // one entity under the root for the whole field
      expect(root.children.filter((c) => c.name.startsWith('soil-crops-')).length).toBe(1);
    } finally {
      destroy();
    }
  });

  it('growing plants hide their fruit; the seedling stage uses the shared seedling; thirsty plants droop', () => {
    const lk = (o: object) => ({ crop: 'radish' as const, progress: 0.5, stage: 2, ripe: false, wilting: false, resting: false, rate: 1, met: [], unmet: [], ...o }) as Parameters<typeof soilPlants>[0];
    const g = { y: 0.015, w: 0.84, d: 0.84, cols: 3, rows: 3 };
    const size = () => ({ x: 0.2, z: 0.2 });
    expect(soilPlants(lk({}), [0, 0, 0], g, size).every((p) => p.model === 'crop-radish' && !p.fruit)).toBe(true);
    expect(soilPlants(lk({ stage: 1 }), [0, 0, 0], g, size).every((p) => p.model === 'crop-seedling')).toBe(true);
    expect(soilPlants(lk({ ripe: true, stage: 4 }), [0, 0, 0], g, size).every((p) => p.fruit)).toBe(true);
    const upright = soilPlants(lk({}), [0, 0, 0], g, size)[0].m;
    const droop = soilPlants(lk({ wilting: true }), [0, 0, 0], g, size)[0].m;
    expect(droop).not.toEqual(upright);
    const parts = [{ node: 'plant' }, { node: 'fruit' }] as ModelPart[];
    expect(groupParts(parts, false).map((p) => p.node)).toEqual(['plant']);
    expect(groupParts(parts, true).map((p) => p.node)).toEqual(['plant', 'fruit']);
  });

  it('the crops view no longer asks every bed how it looks twice a second; it redraws a bed when it changes', () => {
    const { root, destroy } = headlessApp();
    try {
      const sim = game();
      const [b] = field(sim, 12, 16, 3, 3);
      const v = new CropVisuals(sim, root);
      v.rebuildAll();
      const look = vi.spyOn(sim.farm, 'look');
      for (let i = 0; i < 6; i++) v.update(0.5);
      expect(look).not.toHaveBeenCalled();
      // a change is drawn: the bed ripens
      sim.farm.ripenNow(b);
      expect(look).toHaveBeenCalled();
    } finally {
      destroy();
    }
  });

  it('a bed that starts wilting tells the view (the leaves droop) without the view polling it', () => {
    const sim = game();
    const [b] = field(sim, 12, 16, 1, 1);
    void sim.weather.forceForTest('sunny', 1e9);
    const changed: string[] = [];
    sim.bus.on('planter.changed', (e) => changed.push(e.machineId));
    expect(sim.farm.look(b).wilting).toBe(true); // no water here
    sim.farm.tick(1);
    expect(changed).toContain(b.id);
    changed.length = 0;
    sim.farm.tick(1);
    expect(changed).not.toContain(b.id); // only when it changes
  });
});

describe('#918 review 5: a soil style this build doesn’t know keeps its crops', () => {
  it('a square saved under an unknown style id with a soil bed on it is still soil; without a bed it is not', () => {
    const state = createInitialState(7);
    state.salvage!.tier = 3;
    state.laid = { 'soil-from-a-newer-build': ['12,16'], 'paving-from-a-newer-build': ['14,16'] };
    state.salvage!.planters = { [soilBedId(12, 16)]: { crop: 'radish', grown: CROPS.radish.days } };
    const sim = new Sim(state);
    expect(sim.farm.isSoil(12, 16)).toBe(true);
    expect(sim.farm.isSoil(14, 16)).toBe(false);
    sim.farm.tick(60);
    const b = sim.farm.soilBed(12, 16)!;
    expect(sim.farm.bed(b).crop).toBe('radish');
    expect(sim.farm.look(b).ripe).toBe(true);
    expect(sim.farm.harvest(b)).toEqual(CROPS.radish.harvest);
  });
});

describe('#918 review 6: laying soil can start a Keeper’s garden', () => {
  it('a square that becomes soil says so once (soil over soil does not), and a Keeper’s garden includes it', () => {
    const sim = game();
    clear(sim, 12, 16, 1);
    const laid: string[] = [];
    sim.bus.on('ground.soilLaid', ({ x, z }) => laid.push(`${x},${z}`));
    laySoil(sim, 12, 16);
    vi.spyOn(sim.paths, 'isOpen').mockReturnValue(true);
    laySoil(sim, 12, 16, 'dark-compost');
    expect(laid).toEqual(['12,16']);
    // a woken Keeper with a garden: a soil square beside it is in that garden, as a planter there would be
    const id = Object.keys(GARDEN_REQUESTS)[0];
    const k = keeperById(id)!;
    sim.state.salvage!.keepers[id] = { step: 'request1' };
    const near: Bed = { id: soilBedId(k.x + 1, k.z), type: 'soil', roofId: GROUND, x: k.x + 1, z: k.z, size: 1 };
    expect(sim.farmExtras.gardenOf(near)).toBe(id);
    expect(sim.farmExtras.gardenOf({ ...near, id: 'test-planter', type: 'planter' })).toBe(id);
  });
});

describe('#918 review 8: planting checks the square is still soil', () => {
  it('a soil bed read before its square was lifted takes no seed, fertiliser or extra', () => {
    const sim = game();
    clear(sim, 12, 16, 0);
    const b = laySoil(sim, 12, 16);
    expect(sim.paths.lift(12, 16)).toBe(true);
    sim.inventory.add('seeds', 1);
    sim.inventory.add('fertiliser', 1);
    sim.inventory.add('timber', 5);
    const seeds = sim.inventory.available('seeds');
    expect(sim.farm.plantProblem(b, 'radish')).toBe('This isn’t farm soil any more');
    expect(sim.farm.plant(b, 'radish')).toBe(false);
    expect(sim.farm.feed(b)).toBe(false);
    expect(sim.farm.addExtra(b, 'trellis')).toBe(false);
    expect(sim.inventory.available('seeds')).toBe(seeds);
    expect(sim.state.salvage!.planters?.[b.id]).toBeUndefined();
  });
});

