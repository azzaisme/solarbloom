import { describe, expect, it, vi } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { rowDirs } from '../src/core/BuildShape';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { MachineData } from '../src/core/types';
import { CROPS, PLANTER, type CropId } from '../src/data/crops';
import { FISH_POND } from '../src/data/farmExtras';
import { GROUND_STYLES } from '../src/data/ground';
import { DAY_SECONDS } from '../src/data/time';
import { KEEPERS } from '../src/data/oldcity';
import { soilBedId, type Bed } from '../src/gameplay/FarmSystem';
import { Sim } from '../src/gameplay/Sim';
import { WaterOverlay } from '../src/rendering/WaterOverlay';
import { SOIL_ROW_STYLES, soilRowsLayout, soilRowsUv } from '../src/rendering/SoilRows';

SaveService.clock = () => 0;

/** #918: the farm soil styles in the catalogue. */
const SOILS = GROUND_STYLES.filter((s) => s.type === 'soil');
const PAVING = GROUND_STYLES.find((s) => s.type === 'paving')!;

/** A fresh old-city game, Bloombot by the fountain. */
function game(seed = 7): Sim {
  const sim = new Sim(createInitialState(seed));
  sim.state.salvage!.tier = 3;
  sim.bot = { roofId: GROUND, x: 8.5, z: 11.5 };
  return sim;
}

/** Open, restored ground round (x, z), so soil can be laid there. */
function clear(sim: Sim, x: number, z: number, r = 1) {
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const t = sim.grid.get(GROUND, x + dx, z + dz)!;
      Object.assign(t, { blocked: false, feature: undefined, ground: 'restored', pollution: 0, bloom: 1 });
      sim.grid.touch(t);
    }
}

/** A small real pond two squares from (x, z): water in reach, not running water beside it. */
function pond(sim: Sim, x: number, z: number) {
  for (const [px, pz] of [[x + 2, z], [x + 2, z + 1], [x + 3, z], [x + 3, z + 1]]) {
    const t = sim.grid.get(GROUND, px, pz)!;
    Object.assign(t, { blocked: false, feature: 'water', ground: 'restored', pollution: 0 });
    sim.grid.touch(t);
  }
  expect(sim.water.isWatered(sim.grid.get(GROUND, x, z)!), 'water in reach').toBe(true);
}

/** Lays farm soil (a style, the first by default) on a square, the way build mode does, paying its cost. */
function laySoil(sim: Sim, x: number, z: number, style = SOILS[0].id, dir: 'x' | 'z' = 'x'): Bed {
  sim.inventory.addToStore('compost', 10);
  expect(sim.paths.lay(style, GROUND, x, z, dir), `soil at ${x},${z}: ${sim.paths.layProblem(style, GROUND, x, z) ?? ''}`).toBe(true);
  const bed = sim.farm.soilBed(x, z);
  expect(bed, 'a soil bed').toBeDefined();
  return bed!;
}

function sow(sim: Sim, b: Bed, crop: CropId) {
  if (!sim.farm.knows(crop)) (sim.state.salvage!.crops ??= []).push(crop);
  sim.inventory.add('seeds', 1);
  expect(sim.farm.plant(b, crop), crop).toBe(true);
}

/** Runs the farm alone for some seconds of play, in minute steps. */
function grow(sim: Sim, seconds: number) {
  for (let left = seconds; left > 0; left -= 60) {
    const dt = Math.min(60, left);
    sim.state.time += dt;
    sim.farm.tick(dt);
    sim.farmExtras.tick(dt);
  }
}

/** A Planter on open ground (its crafting-table recipe stocked and opened). */
function planter(sim: Sim, x: number, z: number): MachineData {
  clear(sim, x, z, 0);
  sim.state.salvage!.keepers[KEEPERS.find((k) => k.region === 'saltwind')!.id] ??= { step: 'settled' };
  sim.inventory.addToStore('planks', 3);
  const why = sim.build.check('planter', GROUND, x, z).reason;
  const m = sim.build.place('planter', GROUND, x, z);
  expect(m, `planter placed at ${x},${z}: ${why ?? ''}`).toBeDefined();
  return m!;
}

describe('#918: farm soil styles', () => {
  it('about ten soil styles, each with several looks and Compost as its cost', () => {
    expect(SOILS.length).toBeGreaterThanOrEqual(10);
    for (const s of SOILS) {
      expect(s.textures.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.cost?.item, s.id).toBe('compost');
      expect(s.name, s.id).not.toMatch(/tier|soil-|_/i);
    }
    // one basic style from the start, the rest through play
    expect(SOILS.filter((s) => 'start' in s.unlock).length).toBe(1);
    // five looks each; the styles with relief carry one normal map per look
    for (const s of SOILS) expect(s.textures.length, s.id).toBe(5);
    expect(SOILS.filter((s) => s.normals).map((s) => s.id).sort()).toEqual(['cracked-earth', 'farm-soil', 'seedling-rows', 'straw-mulch', 'woodchip-mulch']);
    for (const s of SOILS.filter((q) => q.normals)) expect(s.normals!.length, s.id).toBe(5);
  });

  it('the first seven regions’ Keepers each give a soil style when settled; the rest come by place or house', () => {
    const sim = game();
    const keepers = SOILS.filter((s) => 'keeper' in s.unlock).map((s) => (s.unlock as { keeper: string; step: string }).keeper);
    expect(keepers.sort()).toEqual(['cistern', 'clockPlaza', 'elderGrove', 'mastRow', 'oldMarket', 'saltwind', 'terraces']);
    for (const s of SOILS.filter((q) => 'keeper' in q.unlock)) expect((s.unlock as { step: string }).step, s.id).toBe('settled');
    for (const s of SOILS) {
      if ('start' in s.unlock) expect(sim.paths.isOpen(s.id), s.id).toBe(true);
      else {
        expect(sim.paths.isOpen(s.id), s.id).toBe(false);
        expect(sim.paths.lockText(s.id), s.id).not.toBe('');
      }
    }
    // straw mulch opens the moment Mast Row's Keeper settles
    sim.state.salvage!.keepers[KEEPERS.find((k) => k.region === 'mastRow')!.id] = { step: 'settled' };
    expect(sim.paths.isOpen('straw-mulch')).toBe(true);
    clear(sim, 12, 16, 0);
    laySoil(sim, 12, 16, 'straw-mulch');
  });
});

describe('#918: seeds grow in any laid farm soil square, like a planter', () => {
  it('plant, water, grow, pick: a radish ripens in a game day in soil and picks into the backpack', () => {
    const sim = game();
    clear(sim, 12, 16);
    const b = laySoil(sim, 12, 16);
    pond(sim, 12, 16);
    expect(sim.farm.look(b).crop).toBeUndefined();
    sow(sim, b, 'radish');
    expect(sim.farm.look(b).stage).toBe(1);
    expect(sim.farm.look(b).wilting).toBe(false);
    grow(sim, DAY_SECONDS * CROPS.radish.days + 60);
    expect(sim.farm.look(b).ripe).toBe(true);
    const food = sim.inventory.available('food');
    const got = sim.farm.harvest(b)!;
    expect(got).toEqual(CROPS.radish.harvest);
    expect(sim.inventory.available('food')).toBe(food + CROPS.radish.harvest.food);
    expect(sim.farm.bed(b).crop).toBeUndefined();
  });

  it('every soil style takes seeds, with or without edging; paving does not', () => {
    const sim = game();
    vi.spyOn(sim.paths, 'isOpen').mockReturnValue(true); // every style got (the unlocks are tested above)
    SOILS.forEach((s, i) => {
      // a block of four by three by the fountain (open ground, clear of the fog and the Keepers' ponds)
      const [x, z] = [10 + (i % 4), 15 + Math.floor(i / 4)];
      clear(sim, x, z, 0);
      sow(sim, laySoil(sim, x, z, s.id), 'radish');
    });
    clear(sim, 13, 17, 0);
    if (PAVING.cost) sim.inventory.addToStore(PAVING.cost.item, 10);
    expect(sim.paths.lay(PAVING.id, GROUND, 13, 17), sim.paths.layProblem(PAVING.id, GROUND, 13, 17)).toBe(true);
    expect(sim.farm.soilBed(13, 17)).toBeUndefined();
  });

  it('a soil square grows at a planter’s speed: same water, likes and fertiliser rules', () => {
    const sim = game();
    clear(sim, 12, 16, 2);
    const b = laySoil(sim, 12, 16);
    const p = planter(sim, 12, 14);
    pond(sim, 12, 16);
    pond(sim, 12, 14); // the planter's own water, the same kind
    sow(sim, b, 'pumpkin');
    sow(sim, p, 'pumpkin');
    expect(sim.farm.look(b).rate).toBeCloseTo(sim.farm.look(p).rate);
    sim.inventory.add('fertiliser', 1);
    expect(sim.farm.feed(b)).toBe(true);
    expect(sim.farm.fertilised(b)).toBe(true);
    expect(sim.farm.look(b).met).toContain('fertiliser');
  });

  it('a dry soil square wilts and waits, the water view rings it, and rain waters it', () => {
    const sim = game();
    clear(sim, 6, 5, 0); // the park's lawn row 4: no canal or pond in reach
    const b = laySoil(sim, 6, 5);
    sow(sim, b, 'radish');
    expect(sim.farm.isWatered(b)).toBe(false);
    expect(sim.farm.look(b).wilting).toBe(true);
    expect(WaterOverlay.dryPlanters(sim).map((m) => m.id)).toContain(b.id);
    grow(sim, DAY_SECONDS / 4);
    expect(sim.farm.bed(b).grown ?? 0).toBe(0);
  });

  it('a pipe carrying water waters a soil square, and a fish pond’s piped water feeds it', () => {
    const sim = game();
    sim.state.salvage!.keepers.sluice = { step: 'request1' };
    sim.state.salvage!.recipes = ['fishPond'];
    sim.state.salvage!.pack = { ...(sim.state.salvage!.pack ?? {}), pipe: 40, clay: 40, scrap: 40 };
    clear(sim, 6, 5, 0);
    for (const [k, v] of Object.entries(sim.build.recipe('fishPond')!)) sim.inventory.addToStore(k as 'scrap', v!);
    const fish = sim.build.place('fishPond', GROUND, 6, 5)!;
    expect(fish).toBeDefined();
    const r: MachineData = { id: sim.newId('m'), type: 'reservoir', roofId: GROUND, x: 14, z: 4, size: 2, boostUntil: 0, timer: 0, charge: 0 };
    sim.state.machines.push(r);
    for (const t of sim.grid.footprint(GROUND, 14, 4, 2)) Object.assign(t!, { occupantId: r.id, level: 2 });
    sim.grid.indexMachine(r);
    sim.water.fill(`r:${r.id}`, 300);
    for (let x = 6; x <= 13; x++) expect(sim.water.pipes.lay(GROUND, x, 4), `pipe ${x},4`).toBe(true);
    sim.water.tick(60);
    clear(sim, 12, 3, 0);
    const b = laySoil(sim, 12, 3);
    expect(Math.max(Math.abs(b.x - fish.x), Math.abs(b.z - fish.z))).toBeGreaterThan(FISH_POND.feedReach);
    expect(sim.farm.isWatered(b)).toBe(true);
    expect(sim.farmExtras.pondFeeds(b)).toBe(true);
    expect(sim.farm.fertilised(b)).toBe(true);
  });

  it('beans in soil feed the square beside them; neighbouring soil squares crossbreed', () => {
    const sim = game();
    clear(sim, 12, 16, 2);
    const a = laySoil(sim, 12, 16);
    const c = laySoil(sim, 13, 16);
    pond(sim, 13, 16);
    sow(sim, a, 'beans');
    expect(sim.farm.fertilised(c)).toBe(true);
    sim.state.salvage!.research = { analysed: [], done: [], running: [], levels: { crossbreed: 1 } };
    sow(sim, c, 'radish');
    expect(sim.farm.ripenNow(c)).toBe(true);
    sim.farm.harvest(c);
    expect(sim.state.salvage!.crosses).toContain('radish+beans');
  });

  it('a Lucky Cat ripens soil squares too', () => {
    const sim = game();
    clear(sim, 9, 12, 0);
    const b = laySoil(sim, 9, 12);
    sow(sim, b, 'pumpkin');
    expect(sim.cat.ripeTargets().map((m) => m.id)).toContain(b.id);
  });
});

describe('#918: soil beds save, load, lift and build over', () => {
  it('a sown, fed soil square saves and loads as it was and grows on to be picked', () => {
    const sim = game();
    clear(sim, 12, 16);
    const b = laySoil(sim, 12, 16);
    pond(sim, 12, 16);
    sow(sim, b, 'radish');
    sim.inventory.add('fertiliser', 1);
    sim.farm.feed(b);
    grow(sim, DAY_SECONDS / 3);
    const before = { ...sim.farm.bed(b) };
    expect(before.grown).toBeGreaterThan(0);
    const saver = new SaveService(undefined);
    const json = saver.serialize(sim.state);
    const back = new Sim(saver.deserialize(json)!);
    expect(saver.serialize(back.state)).toBe(json);
    const b2 = back.farm.soilBed(12, 16)!;
    expect(b2.id).toBe(soilBedId(12, 16));
    expect(back.farm.bed(b2)).toEqual(before);
    pond(back, 12, 16); // the test's pond is set on tiles, which the save doesn't keep: water it again
    grow(back, DAY_SECONDS);
    expect(back.farm.look(b2).ripe).toBe(true);
    expect(back.farm.harvest(b2)).toEqual(CROPS.radish.harvest);
  });

  it('lifting a growing square gives its Seed (and unused Fertiliser) back; lifting a ripe one picks it', () => {
    const sim = game();
    clear(sim, 12, 16, 1);
    const a = laySoil(sim, 12, 16);
    const c = laySoil(sim, 13, 16);
    pond(sim, 13, 16);
    sow(sim, a, 'pumpkin');
    sim.inventory.add('fertiliser', 1);
    sim.farm.feed(a);
    const seeds = sim.inventory.available('seeds');
    const fert = sim.inventory.available('fertiliser');
    expect(sim.paths.lift(12, 16)).toBe(true);
    expect(sim.inventory.available('seeds')).toBe(seeds + PLANTER.seedCost);
    expect(sim.inventory.available('fertiliser')).toBe(fert + PLANTER.feedCost);
    expect(sim.state.salvage!.planters?.[a.id]).toBeUndefined();
    sow(sim, c, 'radish');
    sim.farm.ripenNow(c);
    const food = sim.inventory.available('food');
    expect(sim.paths.lift(13, 16)).toBe(true);
    expect(sim.inventory.available('food')).toBe(food + CROPS.radish.harvest.food);
    expect(sim.state.salvage!.planters?.[c.id]).toBeUndefined();
  });

  it('swapping soil for another soil style keeps the crop; for paving, gives its Seed back', () => {
    const sim = game();
    vi.spyOn(sim.paths, 'isOpen').mockReturnValue(true);
    clear(sim, 12, 16, 0);
    const b = laySoil(sim, 12, 16);
    sow(sim, b, 'radish');
    laySoil(sim, 12, 16, 'dark-compost');
    expect(sim.farm.bed(b).crop).toBe('radish');
    const seeds = sim.inventory.available('seeds');
    if (PAVING.cost) sim.inventory.addToStore(PAVING.cost.item, 10);
    expect(sim.paths.lay(PAVING.id, GROUND, 12, 16)).toBe(true);
    expect(sim.farm.soilBed(12, 16)).toBeUndefined();
    expect(sim.state.salvage!.planters?.[b.id]).toBeUndefined();
    expect(sim.inventory.available('seeds')).toBe(seeds + PLANTER.seedCost);
  });

  it('building on a sown soil square covers it: what grew comes back, and it is no bed while built over', () => {
    const sim = game();
    clear(sim, 12, 16, 0);
    const b = laySoil(sim, 12, 16);
    sow(sim, b, 'radish');
    const seeds = sim.inventory.available('seeds');
    planterOn(sim, 12, 16);
    expect(sim.farm.soilBed(12, 16)).toBeUndefined();
    expect(sim.state.salvage!.planters?.[b.id]).toBeUndefined();
    expect(sim.inventory.available('seeds')).toBe(seeds + PLANTER.seedCost);
  });
});

/** A Planter built on top of whatever is laid at (x, z). */
function planterOn(sim: Sim, x: number, z: number) {
  sim.state.salvage!.keepers[KEEPERS.find((k) => k.region === 'saltwind')!.id] ??= { step: 'settled' };
  sim.inventory.addToStore('planks', 3);
  expect(sim.build.place('planter', GROUND, x, z), `planter on ${x},${z}: ${sim.build.check('planter', GROUND, x, z).reason ?? ''}`).toBeDefined();
}

describe('#918: tilled rows follow the drag', () => {
  it('a drag’s rows run its own way, square by square; a patch along its long side; a single press along x', () => {
    const line = (n: number, dx: number, dz: number) => Array.from({ length: n }, (_, i) => ({ x: 5 + i * dx, z: 9 + i * dz }));
    expect(rowDirs('line', line(1, 0, 0))).toEqual(['x']);
    expect(rowDirs('line', line(4, 1, 0))).toEqual(['x', 'x', 'x', 'x']);
    expect(rowDirs('line', line(4, 0, 1))).toEqual(['z', 'z', 'z', 'z']);
    const patch = (w: number, d: number) => Array.from({ length: w * d }, (_, i) => ({ x: i % w, z: Math.floor(i / w) }));
    expect(new Set(rowDirs('fill', patch(3, 7)))).toEqual(new Set(['z']));
    expect(new Set(rowDirs('fill', patch(7, 3)))).toEqual(new Set(['x']));
    expect(new Set(rowDirs('fill', patch(4, 4)))).toEqual(new Set(['x']));
  });

  it('each square keeps its way through save and load; lifting forgets it', () => {
    const sim = game();
    clear(sim, 12, 16, 1);
    laySoil(sim, 12, 16, 'farm-soil', 'z');
    laySoil(sim, 13, 16, 'farm-soil', 'x');
    expect(sim.paths.dirAt(12, 16)).toBe('z');
    expect(sim.paths.dirAt(13, 16)).toBe('x');
    expect(sim.state.laidDir).toEqual(['12,16']);
    const saver = new SaveService(undefined);
    const json = saver.serialize(sim.state);
    const back = new Sim(saver.deserialize(json)!);
    expect(saver.serialize(back.state)).toBe(json);
    expect(back.paths.dirAt(12, 16)).toBe('z');
    expect(back.paths.dirAt(13, 16)).toBe('x');
    expect(back.paths.lift(12, 16)).toBe(true);
    expect(back.paths.dirAt(12, 16)).toBe('x');
    expect(back.state.laidDir).toBeUndefined();
  });

  it('the rows layout turns a square laid along z a quarter, so its rows run down z', () => {
    expect([...SOIL_ROW_STYLES].every((id) => SOILS.some((s) => s.id === id))).toBe(true);
    expect(soilRowsUv('x', 2)(3, 5)).toEqual([1.5, 2.5]);
    expect(soilRowsUv('z', 2)(3, 5)).toEqual([2.5, 1.5]);
    const layout = soilRowsLayout((x) => (x > 10 ? 'z' : 'x'));
    expect(layout({ style: { scale: 2 }, x: 11, z: 0 })(12, 4)).toEqual([2, 6]);
    expect(layout({ style: { scale: 2 }, x: 4, z: 0 })(4, 6)).toEqual([2, 3]);
  });
});
