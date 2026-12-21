import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { MachineData } from '../src/core/types';
import { CROP_HOMES, CROP_IDS, CROPS, PLANTER, SEED_FINDS, STARTING_CROPS, type CropId, type Like } from '../src/data/crops';
import { DAY, DAY_SECONDS, NIGHT_FINDS } from '../src/data/time';
import { ARRIVAL_PAGES, KEEPERS, REGIONS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';

SaveService.clock = () => 0;

/** A fresh old-city game at fountain tier 1, with stock for building. */
function farm(seed = 7): Sim {
  const sim = new Sim(createInitialState(seed));
  sim.state.salvage!.tier = 1;
  sim.bot = { roofId: GROUND, x: 8.5, z: 11.5 }; // by the fountain (a way into the store)
  pond(sim); // E23.4.1: real water, in reach of every bed these tests build
  return sim;
}

/** A real little pond (restored shallow water, so a fresh body for sim.water) within reach of the beds used here. */
const POND = [[15, 15], [16, 15], [15, 16], [16, 16], [15, 17], [16, 17]] as const;
function pond(sim: Sim) {
  for (const [x, z] of POND) {
    const t = sim.grid.get(GROUND, x, z)!;
    t.blocked = false;
    t.feature = 'water';
    t.ground = 'restored';
    t.pollution = 0;
    sim.grid.touch(t);
  }
}
const pondBody = (sim: Sim) => sim.water.bodyAt(sim.grid.get(GROUND, POND[0][0], POND[0][1]))!;
/**
 * Digs a small real pond two tiles from a bed (outside the ground its planter cleared, and not beside it, so it is
 * not running water), for beds built away from the pond above. Tries each side until the bed is really watered.
 */
function wet(sim: Sim, m: MachineData) {
  const bed = sim.grid.get(GROUND, m.x, m.z)!;
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    if (sim.water.isWatered(bed)) return;
    for (const k of [0, 1]) {
      const t = sim.grid.get(GROUND, m.x + dx + (dz ? k : 0), m.z + dz + (dx ? k : 0));
      if (!t || t.occupantId) continue;
      Object.assign(t, { blocked: false, feature: 'water', ground: 'restored', pollution: 0 });
      sim.grid.touch(t);
    }
  }
  expect(sim.water.isWatered(bed), `real water by the bed at ${m.x},${m.z}`).toBe(true);
}
/** Empties the pond (the real level), or fills it back up. */
const drain = (sim: Sim) => sim.water.draw(pondBody(sim).id, pondBody(sim).capacity);
const refill = (sim: Sim) => sim.water.fill(pondBody(sim).id, pondBody(sim).capacity);

/** Restored open ground, then a planter on it. */
function planter(sim: Sim, x: number, z: number): MachineData {
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const t = sim.grid.get(GROUND, x + dx, z + dz)!;
      if ((dx || dz) && POND.some(([px, pz]) => px === t.x && pz === t.z)) continue; // the pond stays
      t.blocked = false;
      t.feature = undefined;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = 1;
      sim.grid.touch(t);
    }
  // the Planter box is on the crafting table (3 Planks), open once Tide wakes on Saltwind Beach (Timber)
  sim.state.salvage!.keepers[KEEPERS.find((k) => k.region === 'saltwind')!.id] ??= { step: 'settled' };
  sim.inventory.addToStore('planks', 3);
  const m = sim.build.place('planter', GROUND, x, z);
  expect(m, 'planter placed').toBeDefined();
  return m!;
}

/** Plants a crop (knowing its seeds) in a planter. */
function sow(sim: Sim, m: MachineData, crop: CropId) {
  if (!sim.farm.knows(crop)) (sim.state.salvage!.crops ??= []).push(crop);
  sim.inventory.add('seeds', 1);
  expect(sim.farm.plant(m, crop), crop).toBe(true);
}

/** Moves sim time to a point of the GAME day (0 dawn … 2/3 dusk … 1), on E23.7.1's game clock. */
function at(sim: Sim, fraction: number) {
  sim.state.time = 0;
  const f0 = sim.clock.gameDayFraction();
  sim.state.time = (((fraction - f0) % 1) + 1) % 1 * DAY_SECONDS;
}

/** Runs the farm for some seconds of play (in minute steps: the farm alone, so a game day stays quick). */
function grow(sim: Sim, seconds: number) {
  for (let left = seconds; left > 0; left -= 60) {
    const dt = Math.min(60, left);
    sim.state.time += dt;
    sim.farm.tick(dt);
  }
}

/** Game days of growth this crop gets in one game day where it stands. */
function dayOfGrowth(sim: Sim, m: MachineData): number {
  const before = sim.farm.bed(m).grown ?? 0;
  grow(sim, DAY_SECONDS / 8); // an eighth of a day keeps the clock out of the picture
  return ((sim.farm.bed(m).grown ?? 0) - before) * 8;
}

describe('E23.5.2.1: planter growth', () => {
  it('a planted radish ripens in one game day and harvests into the backpack', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    expect(sim.farm.look(m).stage).toBe(1);
    grow(sim, DAY_SECONDS / 2);
    const mid = sim.farm.look(m);
    expect(mid.ripe).toBe(false);
    expect(mid.progress).toBeCloseTo(0.5, 2);
    expect(mid.stage).toBeGreaterThan(1);
    grow(sim, DAY_SECONDS / 2 + 1);
    expect(sim.farm.look(m).ripe).toBe(true);
    const got = sim.farm.harvest(m)!;
    expect(got).toEqual(CROPS.radish.harvest);
    expect(sim.inventory.count('food')).toBe(CROPS.radish.harvest.food);
    expect(sim.farm.bed(m).crop).toBeUndefined();
  });

  it('a bed drinks from the real water near it: when that runs dry it wilts gently (never dies), and perks up once refilled', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    sim.weather.forceForTest('sunny', 1e9); // dry days for certain (rain would water the bed)
    expect(sim.farm.isWatered(m)).toBe(true);
    expect(sim.farm.thirst(m)).toBeUndefined();
    grow(sim, DAY_SECONDS / 4);
    const grown = sim.farm.bed(m).grown!;
    expect(grown).toBeGreaterThan(0);
    // the pond runs dry (its real level): the bed wilts, waits, and keeps its crop and its progress
    drain(sim);
    expect(sim.water.levelOf(pondBody(sim).id)).toBe(0);
    expect(sim.farm.look(m).wilting).toBe(true);
    expect(sim.farm.look(m).rate).toBe(0);
    expect(sim.farm.thirst(m)).toBe('low');
    grow(sim, DAY_SECONDS * 3); // three dry days
    expect(sim.farm.bed(m).grown).toBe(grown);
    expect(sim.farm.bed(m).crop).toBe('radish');
    // filled again: it grows on from where it stopped, and ripens
    refill(sim);
    expect(sim.farm.look(m).wilting).toBe(false);
    grow(sim, DAY_SECONDS);
    expect(sim.farm.look(m).ripe).toBe(true);
  });

  it('after a pond drains, wild ground can die while planter crops wilt and wait for water', () => {
    const sim = farm();
    const beds = [planter(sim, 12, 16), planter(sim, 13, 16), planter(sim, 14, 19)];
    for (const m of beds) sow(sim, m, 'radish');
    sim.weather.forceForTest('sunny', 1e9);
    sim.advance(60); // settle, with every system ticking
    // the land within four tiles of the pond (its water's reach and a margin)
    const land = () => {
      const out = [];
      for (let x = 11; x <= 20; x++) for (let z = 11; z <= 21; z++) {
        const t = sim.grid.get(GROUND, x, z);
        if (t && t.feature !== 'water') out.push(t);
      }
      return out;
    };
    const restoredBefore = land().filter((t) => t.ground === 'restored').map((t) => t.id);
    expect(restoredBefore.length).toBeGreaterThan(20);
    drain(sim);
    const grown = beds.map((m) => sim.farm.bed(m).grown);
    sim.advance(DAY_SECONDS / 4); // a quarter of a dry game day with the whole sim running
    expect(sim.water.levelOf(pondBody(sim).id)).toBeLessThan(0.08);
    // Wild ground loses its cover, while every planter and crop is still there, waiting.
    const after = new Map(land().map((t) => [t.id, t.ground]));
    expect(restoredBefore.some((id) => after.get(id) === 'polluted')).toBe(true);
    beds.forEach((m, i) => {
      expect(sim.state.machines).toContain(m);
      expect(sim.farm.bed(m).crop).toBe('radish');
      expect(sim.farm.bed(m).grown).toBe(grown[i]);
      expect(sim.farm.look(m).wilting).toBe(true);
    });
    // refilled, they grow on
    refill(sim);
    sim.advance(120);
    beds.forEach((m, i) => expect(sim.farm.bed(m).grown!).toBeGreaterThan(grown[i]!));
  });

  it('a bed with no water within reach is thirsty, and its panel says why', () => {
    const sim = farm();
    const m = planter(sim, 12, 25); // eight tiles from the pond
    sow(sim, m, 'radish');
    sim.weather.forceForTest('sunny', 1e9);
    expect(sim.farm.look(m).wilting).toBe(true);
    expect(sim.farm.thirst(m)).toBe('none');
  });

  it('a growing bed draws its water from the real pond near it, and none when the sky waters it', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    const id = pondBody(sim).id;
    sim.weather.forceForTest('sunny', 1e9);
    expect(sim.weather.effects().planterDrying).toBeGreaterThan(0);
    let before = sim.water.amountOf(id);
    grow(sim, DAY_SECONDS / 2);
    // whole units only (a fraction carries over), so half a day draws about half a day's drink
    const want = (PLANTER.waterPerDay * sim.weather.effects().planterDrying) / 2;
    const drawn = before - sim.water.amountOf(id);
    expect(drawn).toBeGreaterThanOrEqual(want - 1);
    expect(drawn).toBeLessThanOrEqual(want + 1e-9);
    sim.weather.forceForTest('rain', 1e9); // the sky waters it (planterDrying 0)
    expect(sim.weather.effects().planterDrying).toBe(0);
    before = sim.water.amountOf(id);
    grow(sim, DAY_SECONDS / 4);
    expect(sim.water.amountOf(id)).toBe(before);
  });

  it('reads E23.7’s weather: storms rain and blow, fog is neither sunny nor wet', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    drain(sim); // only the sky can water it
    at(sim, 0.2); // morning
    sim.weather.forceForTest('storm', 1e9);
    expect(sim.farm.weather()).toBe('storm');
    expect(sim.farm.likeMet(m, 'rain')).toBe(true);
    expect(sim.farm.likeMet(m, 'wind')).toBe(true);
    expect(sim.farm.look(m).wilting).toBe(false);
    sim.weather.forceForTest('fog', 1e9);
    expect(sim.farm.likeMet(m, 'sun')).toBe(false);
    expect(sim.farm.likeMet(m, 'rain')).toBe(false);
    expect(sim.farm.look(m).wilting).toBe(true);
    sim.weather.forceForTest('sunny', 1e9);
    expect(sim.farm.likeMet(m, 'sun')).toBe(true);
    expect(sim.farm.likeMet(m, 'rain')).toBe(false);
  });

  it('rain waters every planter', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    drain(sim);
    expect(sim.farm.look(m).wilting).toBe(true);
    sim.weather.forceForTest('rain', 1e12);
    expect(sim.farm.look(m).wilting).toBe(false);
  });

  it('planting takes plain Seeds and a known crop; beds survive a save, and removing the planter forgets its bed', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    expect(sim.farm.plantProblem(m, 'radish')).toMatch(/Seeds/);
    expect(sim.farm.plantProblem(m, 'tomato')).toMatch(/No seeds/);
    sim.inventory.add('seeds', 1);
    expect(sim.farm.plant(m, 'radish')).toBe(true);
    expect(sim.inventory.count('seeds')).toBe(0);
    grow(sim, 60);
    const saver = new SaveService(undefined);
    const json = saver.serialize(sim.state);
    const back = new Sim(saver.deserialize(json)!);
    expect(back.farm.bed(m.id)).toEqual(sim.farm.bed(m));
    expect(saver.serialize(back.state)).toBe(json);
    expect(sim.build.remove(m.id)).toBe(true);
    expect(sim.state.salvage!.planters?.[m.id]).toBeUndefined();
  });
});

describe('E23.5.2.2: running water (watercress) is real fresh water', () => {
  it('a dead silted bed, a drained pond and the sea are not running water; a restored pond with water in it is', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    const side = sim.grid.get(GROUND, 12, 17)!;
    // a silted bed beside it: water on the map, but dead
    Object.assign(side, { feature: 'water', ground: 'polluted', pollution: 60, blocked: false });
    sim.grid.touch(side);
    expect(sim.water.isFresh(side)).toBe(false);
    expect(sim.farm.runningWater(m)).toBe(false);
    // restored: fresh water, and it holds some
    Object.assign(side, { ground: 'restored', pollution: 0 });
    sim.grid.touch(side);
    expect(sim.farm.runningWater(m)).toBe(true);
    // drained dry: no longer running
    const b = sim.water.bodyAt(side)!;
    sim.water.draw(b.id, b.capacity);
    expect(sim.farm.runningWater(m)).toBe(false);
    sim.water.fill(b.id, b.capacity);
    expect(sim.farm.runningWater(m)).toBe(true);
  });

  it('the sea and the surf beside a bed are not running water', () => {
    const sim = farm();
    // a land tile on the beach with the sea or the surf on one side
    let spot: { x: number; z: number } | undefined;
    const beach = regionCell(sim, 'saltwind'); // Saltwind Beach meets the surf
    for (let z = beach.z - 24; z <= beach.z + 24 && !spot; z++)
      for (let x = beach.x - 24; x <= beach.x + 24 && !spot; x++) {
        const t = sim.grid.get(GROUND, x, z);
        if (!t || t.feature === 'water' || t.blocked) continue;
        const sea = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
          const o = sim.grid.get(GROUND, x + dx, z + dz);
          return o?.feature === 'water' && !sim.water.isFresh(o);
        });
        const fresh = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => sim.water.isFresh(sim.grid.get(GROUND, x + dx, z + dz)));
        if (sea && !fresh) spot = { x, z };
      }
    expect(spot, 'a shore tile').toBeDefined();
    const bed = { id: 'probe', type: 'planter', roofId: GROUND, x: spot!.x, z: spot!.z, size: 1 } as unknown as MachineData;
    expect(sim.farm.runningWater(bed)).toBe(false);
  });
});

describe('E23.5.2.2: every crop’s likes change its growth', () => {
  /** Puts a planter in each condition for a like (true = met). */
  const set: Record<Like, (sim: Sim, m: MachineData, on: boolean) => void> = {
    sun: (sim, _m, on) => {
      sim.weather.forceForTest(on ? 'sunny' : 'cloudy', 1e9);
      at(sim, 0.2); // morning
    },
    rain: (sim, _m, on) => void (sim.weather.forceForTest(on ? 'rain' : 'sunny', 1e9)),
    wind: (sim, _m, on) => void (sim.weather.forceForTest(on ? 'wind' : 'cloudy', 1e9)),
    shade: (sim, m, on) => {
      const t = sim.grid.get(GROUND, m.x + 1, m.z)!;
      t.blocked = on;
      sim.grid.touch(t);
    },
    trellis: (sim, m, on) => void (on && (sim.inventory.add('timber', 2), sim.farm.addExtra(m, 'trellis'))),
    flooded: (sim, m, on) => void (on && (sim.inventory.add('clay', 2), sim.farm.addExtra(m, 'flooded'))),
    fertiliser: (sim, m, on) => void (on && (sim.inventory.add('fertiliser', 1), sim.farm.feed(m))),
    runningWater: (sim, m, on) => {
      const t = sim.grid.get(GROUND, m.x, m.z + 1)!;
      t.feature = on ? 'water' : undefined; // a little restored pool beside the bed: fresh water
      if (on) Object.assign(t, { ground: 'restored', pollution: 0, blocked: false });
      sim.grid.touch(t);
    },
    night: (sim, _m, on) => at(sim, on ? 0.85 : 0.2),
    saltAir: () => {},
  };

  /** One crop's growth over an eighth of a day with one like met or not (all its others met). */
  function growth(crop: CropId, like: Like, on: boolean, at?: { x: number; z: number }): number {
    const sim = farm();
    const m = planter(sim, at?.x ?? 12, at?.z ?? 16);
    if (at) wet(sim, m);
    const def = CROPS[crop];
    sow(sim, m, crop);
    for (const l of [...def.likes, ...def.needs]) if (l !== like) set[l](sim, m, true);
    set[like](sim, m, on);
    const lk = sim.farm.look(m);
    expect(lk.wilting).toBe(false);
    return lk.rate;
  }

  /** A spot on Saltwind Beach that takes a planter. */
  const beachSpot = () => regionCell(farm(), 'saltwind');

  it.each(CROP_IDS)('%s', (crop) => {
    const def = CROPS[crop];
    if (!def.likes.length && !def.needs.length) {
      // radish (anything), herbs and flowers grow at full rate wherever they are
      expect(growth(crop, 'rain', false)).toBe(1);
      expect(growth(crop, 'rain', true)).toBe(1);
      return;
    }
    for (const like of def.likes) {
      if (like === 'saltAir') {
        expect(growth(crop, like, true, beachSpot()), `${crop} by the sea`).toBe(1);
        expect(growth(crop, like, false, regionCell(farm(), 'mastRow')), `${crop} inland`).toBe(PLANTER.unmetLike);
        continue;
      }
      const yes = growth(crop, like, true);
      const no = growth(crop, like, false);
      expect(yes, `${crop} with ${like}`).toBeGreaterThan(no);
      expect(no, `${crop} without ${like}`).toBeGreaterThan(0);
    }
    for (const need of def.needs) {
      expect(growth(crop, need, true), `${crop} with ${need}`).toBeGreaterThan(0);
      expect(growth(crop, need, false), `${crop} without ${need}`).toBe(0);
    }
  });

  it('beans feed the planters beside them; lavender and mint bring pollinators', () => {
    const sim = farm();
    const a = planter(sim, 12, 16);
    const b = planter(sim, 13, 16);
    sow(sim, a, 'pumpkin');
    expect(sim.farm.look(a).unmet).toContain('fertiliser');
    sow(sim, b, 'beans');
    expect(sim.farm.look(a).unmet).not.toContain('fertiliser');
    const c = planter(sim, 12, 22); // #763: clear of Tide's rock pool (12–13, 18–20)
    sow(sim, c, 'radish');
    const before = sim.farm.look(c).rate;
    const d = planter(sim, 14, 22);
    sow(sim, d, 'herbs');
    expect(sim.farm.look(c).rate).toBeCloseTo(before * PLANTER.pollinatorBoost);
  });

  it('fertiliser speeds any crop by the general boost, except a crop that likes it (data), which gets it through the like', () => {
    const sim = farm();
    const r = planter(sim, 12, 16);
    const p = planter(sim, 12, 22); // #763: clear of Tide's rock pool
    sow(sim, r, 'radish');
    sow(sim, p, 'pumpkin');
    expect(CROPS.pumpkin.likes).toContain('fertiliser');
    expect(CROPS.radish.likes).not.toContain('fertiliser');
    const r0 = sim.farm.look(r).rate;
    const p0 = sim.farm.look(p).rate;
    sim.inventory.add('fertiliser', 2);
    sim.farm.feed(r);
    sim.farm.feed(p);
    expect(sim.farm.look(r).rate).toBeCloseTo(r0 * PLANTER.fertilisedBoost);
    expect(sim.farm.look(p).rate).toBeCloseTo(p0 / PLANTER.unmetLike); // the like met, no second boost
  });

  it('the Planter box is built from the crafting table (3 Planks) and opens when Tide wakes (Timber)', () => {
    const sim = farm();
    expect(sim.build.recipe('planter')).toEqual({ planks: 3 });
    expect(sim.build.isUnlocked('planter')).toBe(false); // the farm starts as gathering
    sim.state.salvage!.keepers[KEEPERS.find((k) => k.region === 'saltwind')!.id] = { step: 'settled' };
    expect(sim.build.isUnlocked('planter')).toBe(true);
  });

  it('E23.8.1: a planter in Elder Grove (fertile soil) grows 1.5× as fast', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'radish');
    const here = sim.farm.look(m).rate;
    const grove = regionCell(sim, 'elderGrove');
    const g = planter(sim, grove.x, grove.z);
    wet(sim, g);
    sow(sim, g, 'radish');
    expect(sim.farm.look(g).rate).toBeCloseTo(here * 1.5);
  });

  it('a crop grows over its days in game time with every like met', () => {
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'potato');
    set.shade(sim, m, true);
    expect(dayOfGrowth(sim, m)).toBeCloseTo(1, 1);
  });
});

describe('E23.5.2.2 × E23.7.1: growth follows the game clock', () => {
  it('the day is 32 minutes of light and 16 of night, and a moonflower takes two whole nights', () => {
    expect(DAY.dayShare).toBeCloseTo(2 / 3);
    const sim = farm();
    const m = planter(sim, 12, 16);
    sow(sim, m, 'moonflower');
    at(sim, 0); // dawn: a whole day before its first night
    let nights = 0;
    let wasNight = sim.clock.gameIsNight();
    while (!sim.farm.look(m).ripe && sim.time < DAY_SECONDS * 5) {
      grow(sim, 60);
      const night = sim.clock.gameIsNight();
      if (night && !wasNight) nights++;
      wasNight = night;
    }
    expect(sim.farm.look(m).ripe).toBe(true);
    expect(nights).toBe(2);
    // ripe at the end of the second night, give or take one of this test's minute steps (night is read at the end of
    // each step, so the step that ends at dusk counts): it grew only in the dark
    const f = sim.clock.gameDayFraction();
    const step = 60 / DAY_SECONDS;
    expect(f > 1 - step - 1e-9 || f < step + 1e-9, `ripe at ${f}`).toBe(true);
  });

  it('a night crop and a sun crop take the same play time in both clock modes, whatever the real clock says', () => {
    const playTime = (crop: CropId, real: boolean, hour: number): number => {
      const sim = farm();
      sim.clock.now = () => new Date(2026, 10, 18, hour, 0, 0);
      sim.clock.real = real;
      sim.weather.forceForTest('sunny', 1e12);
      const m = planter(sim, 12, 16);
      sow(sim, m, crop);
      const t0 = sim.time;
      while (!sim.farm.look(m).ripe && sim.time - t0 < DAY_SECONDS * 8) grow(sim, 60);
      return sim.time - t0;
    };
    for (const crop of ['moonflower', 'tomato'] as CropId[]) {
      const game = playTime(crop, false, 14);
      expect(playTime(crop, true, 14), `${crop}: follow my clock at 14:00`).toBe(game);
      expect(playTime(crop, true, 2), `${crop}: follow my clock at 02:00`).toBe(game);
    }
  });
});

describe('E23.5.2.3: seeds from exploring', () => {
  it('every crop’s seeds are found somewhere reachable, and each region has a crop of its own', () => {
    const homes = new Map<CropId, string[]>();
    for (const [region, crops] of Object.entries(CROP_HOMES)) for (const c of crops) homes.set(c, [...(homes.get(c) ?? []), region]);
    for (const c of CROP_IDS) expect(homes.get(c)?.length ?? STARTING_CROPS.includes(c) ? 1 : 0, c).toBeGreaterThan(0);
    for (const r of REGIONS) expect(CROP_HOMES[r.id]?.some((c) => homes.get(c)!.length === 1), r.id).toBe(true);
    expect(homes.get('seaKale')).toEqual(['saltwind']);
  });

  it('reachability: gathering each region’s own restored ground finds every crop’s seeds', () => {
    const sim = farm();
    const found: string[] = [];
    sim.bus.on('seeds.found', (e) => found.push(e.crop));
    for (const region of Object.keys(CROP_HOMES)) {
      // an open ground tile of the region (generated walkable ground, not sea or a building), restored to flowers
      const t = openTile(sim, region);
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = 2;
      sim.grid.touch(t);
      for (let i = 0; i < SEED_FINDS.gathersPerPacket * CROP_HOMES[region].length; i++) {
        expect(sim.gather.gather(t), `${region} gather ${i}`).toBeGreaterThan(0);
        sim.inventory.deposit('biomass');
        sim.state.time += 2000; // past the regrow
      }
      for (const c of CROP_HOMES[region]) expect(sim.farm.knows(c), `${c} from ${region}`).toBe(true);
    }
    for (const c of CROP_IDS) expect(sim.farm.knows(c), c).toBe(true);
    expect(found.length).toBe(CROP_IDS.length - STARTING_CROPS.length);
  });

  it('a cache holds its region’s seed packet, then plain Seeds once that region’s packets are found', () => {
    const sim = farm();
    const c = REGIONS.find((r) => r.id === 'saltwind')!.caches;
    sim.bus.emit('cache.opened', { cacheId: c[0].id, x: c[0].x, z: c[0].z });
    expect(sim.farm.knows('seaKale')).toBe(true);
    const before = sim.inventory.count('seeds') + sim.inventory.stored('seeds');
    sim.bus.emit('cache.opened', { cacheId: c[1].id, x: c[1].x, z: c[1].z });
    expect(sim.inventory.count('seeds') + sim.inventory.stored('seeds')).toBe(before + SEED_FINDS.cacheSeeds);
    // every region's caches stand in that region, so each holds its own region's packets
    for (const r of REGIONS) for (const k of r.caches) expect(sim.farm.regionAt(k.x, k.z), k.id).toBe(r.id);
  });

  it('emptying a pile (the real salvage) finds the region’s next packet at once', () => {
    const sim = farm();
    sim.areas.fog = () => 'cleared'; // the way there is open
    // a region that still has its own piles (E23.7.4 moved most piles out of the region data)
    const region = REGIONS.find((r) => r.piles.length > 0 && (CROP_HOMES[r.id] ?? []).length > 0)!;
    expect(region, 'a region with piles').toBeDefined();
    const pile = region.piles[0];
    const crop = CROP_HOMES[region.id][0];
    let takes = 0;
    while (sim.salvage.left(pile.id) > 0 && takes++ < 50) {
      expect(sim.farm.knows(crop)).toBe(false); // not until it's empty
      sim.inventory.depositAll(); // room in the backpack
      expect(sim.salvage.salvage(pile.id)).toBeGreaterThan(0);
    }
    expect(sim.salvage.left(pile.id)).toBe(0);
    expect(sim.farm.knows(crop)).toBe(true);
  });

  it('reading a journal page post for the first time is a find like a cache: its region’s packet, then plain Seeds', () => {
    const sim = farm();
    const salt = REGIONS.find((r) => r.id === 'saltwind')!.pages[0];
    expect(sim.journal.read(salt.id)).toBe(true);
    expect(sim.farm.knows('seaKale')).toBe(true);
    // a page read again gives nothing more
    const seeds = () => sim.inventory.count('seeds') + sim.inventory.stored('seeds');
    const before = seeds();
    expect(sim.journal.read(salt.id)).toBe(false);
    expect(seeds()).toBe(before);
    // a region whose packets are all found: its page holds plain Seeds
    sim.farm.findIn('oldMarket');
    const market = REGIONS.find((r) => r.id === 'oldMarket')!.pages[0];
    expect(sim.journal.read(market.id)).toBe(true);
    expect(seeds()).toBe(before + SEED_FINDS.cacheSeeds);
    // the first page (at the jetty, an arrival page) holds a park packet
    expect(sim.journal.read(ARRIVAL_PAGES[0].id)).toBe(true);
    expect(sim.farm.knows('lettuce')).toBe(true);
  });

  it('a glowing plant found at night (the real night find) carries its region’s next packet; glinting salvage doesn’t', () => {
    const sim = farm();
    sim.clock.isNight = () => true;
    const glow = NIGHT_FINDS.find((f) => f.kind === 'glowplant')!;
    const region = sim.farm.regionAt(glow.x, glow.z)!;
    const next = sim.farm.nextIn(region)!;
    expect(next).toBeTruthy();
    const scrap = NIGHT_FINDS.find((f) => f.kind === 'salvage')!;
    expect(sim.nightFinds.take(scrap.id)).toBeGreaterThan(0);
    expect(sim.farm.knows(next)).toBe(false);
    expect(sim.nightFinds.take(glow.id)).toBeGreaterThan(0);
    expect(sim.farm.knows(next)).toBe(true);
  });
});

/** An open, generated ground tile inside a region (park: by the fountain). */
function openTile(sim: Sim, region: string) {
  for (let cx = -8; cx <= 8; cx++)
    for (let cz = -8; cz <= 8; cz++)
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 16; j++) {
          const x = cx * 16 + i;
          const z = cz * 16 + j;
          if (sim.farm.regionAt(x, z) !== region) continue;
          const t = sim.grid.get(GROUND, x, z);
          if (t && !t.blocked && !t.occupantId && t.feature !== 'water') return t;
        }
  throw new Error(`no open tile in ${region}`);
}

/** A cell inside a region (searching its chunks). */
function regionCell(sim: Sim, region: string): { x: number; z: number } {
  for (let cx = -8; cx <= 8; cx++)
    for (let cz = -8; cz <= 8; cz++) {
      const x = cx * 16 + 8;
      const z = cz * 16 + 8;
      if (sim.farm.regionAt(x, z) === region) return { x, z };
    }
  throw new Error(`no cell in ${region}`);
}
