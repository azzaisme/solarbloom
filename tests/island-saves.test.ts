import { heightAt } from '../src/core/Height';
import { newGarden } from '../src/app/NewGarden';
import { describe, expect, it } from 'vitest';
import { SaveService, slotKey, prevKey, headerKey, type StorageLike } from '../src/app/SaveService';
import { createInitialState, GROUND, OLD_CITY_GEN } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import type { GameState } from '../src/core/types';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import early from './fixtures/layout/early.json?raw';
import mid from './fixtures/layout/mid.json?raw';
import late from './fixtures/layout/late.json?raw';

function slot(raw: string) {
  const data = new Map([[slotKey(2), raw]]);
  const storage: StorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  const save = new SaveService(storage, 2);
  save.now = () => 1730000000000;
  return { data, save };
}

// Frozen snapshots from bae0559d, before layoutKey. Exercise the real loader
// with a cold grid on every pass, including both packed and pending chunks.
describe('#1021 settlement compatibility', () => {
  it.each([
    ['landing to fountain', early, 7, 7, 2],
    ['park to Pylon', mid, 10, -4, 1],
    ['Vega to observatory', late, 60, -66, 2],
  ] as const)('%s', async (_, raw, x, z, size) => {
    const original = JSON.parse(raw) as GameState;
    const { data, save } = slot(raw);
    expect(original.layoutKey).toBeUndefined();
    let stable: string | undefined;
    for (let pass = 0; pass < 3; pass++) {
      const result = await save.loadResultAsync();
      expect(result.fromPrevious).toBeUndefined();
      if (!pass) expect(data.get(slotKey(2))).toBe(raw);
      const sim = new Sim(result.state!);
      const s = sim.state;
      expect(sim.areas.map.gen).toBe(OLD_CITY_GEN);
      expect(sim.grid.get(GROUND, 8, 8)!.level).toBe(1);
      expect(s.bot).toEqual(original.bot);
      const w = new Walker(sim),
        bot = s.bot!;
      expect(w.fits(bot.roofId, bot.x, bot.z)).toBe(true);
      const route = w.path(
        GROUND,
        bot.x,
        bot.z,
        (u, v) =>
          u >= x - 1 &&
          u <= x + size &&
          v >= z - 1 &&
          v <= z + size &&
          !(u >= x && u < x + size && v >= z && v < z + size),
        { x, z },
      );
      expect(route?.length).toBeGreaterThan(0);
      expect(s.machines).toEqual(original.machines);
      for (const m of s.machines) {
        for (const t of sim.grid.footprint(m.roofId, m.x, m.z, m.size)) expect(t?.occupantId).toBe(m.id);
      }
      expect(s.drones).toEqual(original.drones);
      // #981: the one change a load makes: the street lamps moved to Tally, and these frozen saves keep what they knew
      const { kept, lampsMoved, ...salvage } = s.salvage!;
      expect(salvage).toEqual(original.salvage);
      expect(lampsMoved).toBe(true);
      expect(kept).toEqual(['festoon', ...(original.salvage!.caches.includes('c-mastRow-1') ? ['lamppost', 'solarlamppost'] : [])]);
      expect(s.cat.claimed).toEqual(original.cat.claimed);
      expect(sim.fountain.check()).toBe(false);
      for (const id of original.salvage.opened) {
        expect(sim.gates.isOpen(id)).toBe(true);
        expect(sim.gates.open(id, true)).toBe(false);
      }
      if (original.salvage.tier) {
        expect(sim.paths.kindAt(0, 0)).toBe('paving');
        expect(s.laid).toEqual(original.laid);
        for (let u = 5; u <= 8; u++) expect(sim.water.pipes.has(u, 4)).toBe(true);
        expect(s.water).toEqual(original.water);
        expect(s.power).toEqual(original.power);
        const [a, b] = original.power!.wires![0].map((id) => s.machines.find((m) => m.id === id)!);
        expect(sim.wires.between(a.id, b.id)).toBeDefined();
        expect(sim.power.networkOf(a)).toBeDefined();
        expect(sim.power.networkOf(a)).toBe(sim.power.networkOf(b));
      }
      if (raw === late) {
        expect(sim.grid.get(GROUND, 55, -62)?.ground).toBe('restored');
        expect(s.machines).toContainEqual(expect.objectContaining({ type: 'reservoir', x: 56, z: -61, size: 2 }));
        expect(sim.grid.footprint(GROUND, 56, -61, 2).map((t) => t?.level)).toEqual([4, 4, 4, 4]);
      }
      expect(save.packTiles(s)).toEqual(original.tiles);
      const json = save.serialize(s);
      if (stable) expect(json === stable).toBe(true);
      stable = json;
      expect(pass === 0 ? await save.saveCompressed(s) : save.save(s)).toBe(true);
      expect(await SaveService.decode(data.get(slotKey(2))!)).toBe(json);
    }
  });
  it('preserves a pre-key island save without opting other gardens into the prototype', async () => {
    const state = createInitialState(7);
    expect(state.layers[0].gen).toBe(OLD_CITY_GEN);
    state.layers[0].gen = ISLAND_GEN;
    const { save } = slot(JSON.stringify(state));
    const s = new Sim(save.load()!);
    expect(s.grid.get(GROUND, 8, 8)?.level).toBe(3);
    expect(await save.saveCompressed(s.state)).toBe(true);
    const again = new Sim((await save.loadResultAsync()).state!);
    expect(again.areas.map.gen).toBe(ISLAND_GEN);
    expect(again.grid.get(GROUND, 57, -63)?.level).toBeCloseTo(heightAt(57.5, -62.5, ISLAND_GEN), 5);
    // A thing may not stand half on and half off a drop.
    expect(again.build.footprintProblem(GROUND, 4, -35, 2, ['restored'])).toBe('Needs level ground');
  });
  it('rejects changing the seed or generator of a running world before packing any chunks', async () => {
    const { save, data } = slot(mid);
    const s = new Sim(save.load()!);
    s.state.layers[0].gen = ISLAND_GEN;
    expect(save.save(s.state)).toBe(false);
    expect(await save.saveCompressed(s.state)).toBe(false);
    s.state.layers[0].gen = OLD_CITY_GEN;
    s.state.seed++;
    expect(save.save(s.state)).toBe(false);
    expect(data.get(slotKey(2))).toBe(mid);
    const fresh = new Sim(createInitialState(19));
    fresh.state.layers[0].gen = ISLAND_GEN;
    expect(save.save(fresh.state)).toBe(false);
  });
  it('keeps unsupported and mismatched layouts intact even with a readable previous save', async () => {
    for (const change of [
      (s: GameState) => {
        s.layers[0].gen = 91;
      },
      (s: GameState) => {
        delete s.layers[0].gen;
      },
      (s: GameState) => {
        s.layers.push(s.layers[0]);
      },
      (s: GameState) => {
        s.layers = [];
      },
      (s: GameState) => {
        s.layoutKey = 'ground/6/7';
      },
      (s: GameState) => {
        s.layoutKey = 'ground/5/12';
      },
    ]) {
      const state = JSON.parse(mid) as GameState;
      change(state);
      const raw = JSON.stringify(state);
      const { save, data } = slot(raw);
      data.set(prevKey(2), early);
      const before = new Map(data);
      expect(save.deserialize(raw)).toBeUndefined();
      expect(save.loadResult()).toEqual({ layoutBlocked: true });
      expect(await save.loadResultAsync()).toEqual({ layoutBlocked: true });
      expect((await save.slots())[1]?.layoutBlocked).toBe(true);
      expect(data).toEqual(before);
    }
  });
  it('never mistakes a compressed snapshot for a corrupt primary during a sync read', async () => {
    const { save, data } = slot(early);
    save.keepPrevious();
    expect(await save.saveCompressed(save.deserialize(mid)!)).toBe(true);
    const before = new Map(data);
    expect(save.loadResult().state).toBeUndefined();
    expect(data).toEqual(before);
    expect((await save.loadResultAsync()).state?.salvage.tier).toBe(2);
  });
  it('leaves recovery to the async reader when the previous generation is compressed', async () => {
    const { save, data } = slot(early);
    expect(await save.saveCompressed(save.deserialize(late)!)).toBe(true);
    save.keepPrevious();
    data.set(slotKey(2), 'truncated');
    const before = new Map(data);
    expect(save.loadResult()).toEqual({ layoutBlocked: true });
    expect(data).toEqual(before);
    expect((await save.loadResultAsync()).fromPrevious).toBe(true);
    expect((await save.loadResultAsync()).state?.machines).toEqual(JSON.parse(late).machines);
  });
  it('keeps a protected previous snapshot when the primary is corrupt', async () => {
    const { save, data } = slot('truncated');
    data.set(prevKey(2), JSON.stringify({ ...JSON.parse(mid), layoutKey: 'ground/6/7' }));
    const before = new Map(data);
    expect(await save.loadResultAsync()).toEqual({ layoutBlocked: true });
    expect(data).toEqual(before);
  });
  it('recovers an intact legacy snapshot from a truncated write without moving its buildings', async () => {
    const { save, data } = slot(late);
    save.keepPrevious();
    const broken = late.slice(0, 100);
    data.set(slotKey(2), broken);
    const r = await save.loadResultAsync();
    expect(r.fromPrevious).toBe(true);
    expect(data.get(r.backedUpAs!)).toBe(broken);
    expect(data.get(slotKey(2))).toBe(late);
    expect(r.state?.machines).toEqual(JSON.parse(late).machines);
    expect(r.state?.layers[0].gen).toBe(OLD_CITY_GEN);
    expect(data.has(headerKey(2))).toBe(false);
  });
});

it('starts new gardens on the redesigned island without flags and keeps it after reload', () => {
  const sim = new Sim(newGarden(7));
  expect(sim.areas.map.gen).toBe(ISLAND_GEN);
  const saves = new SaveService();
  const resumed = new Sim(saves.deserialize(saves.serialize(sim.state))!);
  expect(resumed.areas.map.gen).toBe(ISLAND_GEN);
});
