import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { areaMapFor, PARK } from '../src/core/Areas';
import { createInitialState, GROUND, groundLayer, isRestorable, OLD_CITY_GEN } from '../src/core/GameState';
import { buildingPlots, generateTile } from '../src/core/Generation';
import { ISLAND_GEN, regionOfCell, setPieceAt } from '../src/core/OldCityLayout';
import { plotsInChunk } from '../src/core/Plots';
import { REGIONS, KEEPERS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';

function island() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
}

describe('#1018 district ownership', () => {
  it('covers the island once, with the same four-way neighbours and all authored anchors', () => {
    const map = areaMapFor(7, ISLAND_GEN);
    const old = areaMapFor(7, OLD_CITY_GEN);
    const other = areaMapFor(3, ISLAND_GEN);
    const cells = new Map<string, Set<number>>();
    const neighbours = new Map<string, Set<string>>();
    let changed = 0;
    for (let cz = -6; cz <= 6; cz++)
      for (let cx = -6; cx <= 6; cx++) {
        const ids = new Set<string>();
        for (let z = cz * 16; z < cz * 16 + 16; z++)
          for (let x = cx * 16; x < cx * 16 + 16; x++) {
            const id = map.areaOfCell(x, z);
            if (!id || other.areaOfCell(x, z) !== id) throw new Error(`Unstable owner at ${x},${z}`);
            ids.add(id);
            if (!cells.has(id)) cells.set(id, new Set());
            cells.get(id)!.add(z * 512 + x);
            if (old.areaOfCell(x, z) !== id) {
              changed++;
              expect(setPieceAt(x, z)).toBeUndefined();
              expect(regionOfCell(x, z, ISLAND_GEN)?.id).toBe(id);
            }
            if (!neighbours.has(id)) neighbours.set(id, new Set());
            for (const n of [
              map.areaOfCell(x - 1, z),
              map.areaOfCell(x + 1, z),
              map.areaOfCell(x, z - 1),
              map.areaOfCell(x, z + 1),
            ])
              if (n !== id) neighbours.get(id)!.add(n);
          }
        expect(map.areasInChunk(cx, cz)).toEqual([...ids].sort());
        for (const id of ids) expect(map.info(id).chunks).toContainEqual([cx, cz]);
      }
    expect(changed).toBe(144);
    expect([...cells.values()].reduce((n, c) => n + c.size, 0)).toBe(208 * 208);
    for (const [id, group] of cells) {
      expect(map.info(id).neighbours).toEqual([...neighbours.get(id)!].sort());
      expect(map.info(id).neighbours).toEqual(old.info(id).neighbours);
      const stack = [[...group][0]];
      group.delete(stack[0]);
      while (stack.length) {
        const p = stack.pop()!;
        for (const n of [p - 512, p + 512, p - 1, p + 1]) if (group.delete(n)) stack.push(n);
      }
      expect(group.size, id).toBe(0);
    }
    for (const id of [PARK, ...REGIONS.map((r) => r.id)]) {
      const [x, z] = map.info(id).landmark;
      for (const dx of [0, 1]) for (const dz of [0, 1]) expect(map.areaOfCell(x + dx, z + dz)).toBe(id);
    }
    for (const { id, patch: p } of REGIONS) {
      for (let x = p.x; x < p.x + p.w; x++) for (let z = p.z; z < p.z + p.d; z++) expect(map.areaOfCell(x, z)).toBe(id);
    }
  });

  it('handles negative chunks, a one-cell tip and a seam that crosses chunk rows', () => {
    const map = areaMapFor(7, ISLAND_GEN);
    expect(map.areasInChunk(-2, -1)).toEqual(['elderGrove', 'glasshouse']);
    expect(map.areaOfCell(-31.1, -14)).toBe('glasshouse');
    expect(map.areaOfCell(-31, -14)).toBe('elderGrove');
    expect(map.areaOfCell(51, 13)).toBe('oldMarket');
    for (const [x, z] of [
      [51, 12],
      [51, 14],
      [52, 13],
    ])
      expect(map.areaOfCell(x, z)).toBe('clockPlaza');
    for (const z of [15, 16]) expect(map.areaOfCell(48, z)).toBe('oldMarket');
    expect(areaMapFor(7, OLD_CITY_GEN).areaOfCell(48, 15)).toBe('clockPlaza');
    for (let cz = -6; cz <= 6; cz++)
      for (let cx = -6; cx <= 6; cx++) {
        if (map.areasInChunk(cx, cz).length === 1) continue;
        for (const p of buildingPlots(7, cx, cz, ISLAND_GEN))
          for (let x = p.x; x < p.x + p.w; x++)
            for (let z = p.z; z < p.z + p.d; z++) expect(map.areaOfCell(x, z)).toBe(map.areaOfCell(p.x, p.z));
        for (const p of plotsInChunk(7, cx, cz, ISLAND_GEN)) expect(map.areaOfCell(p.x, p.z)).toBe(p.areaId);
      }
  });

  it('generates the new owner’s terrain without changing a legacy save at the same address', () => {
    const tile = (gen: number) => generateTile(7, groundLayer(true, gen), -61, -32)!;
    const before = tile(OLD_CITY_GEN);
    const after = tile(ISLAND_GEN);
    expect(after.id).toBe(before.id);
    expect([before.feature, after.feature]).toEqual(['litter', 'paving']);
    expect(tile(OLD_CITY_GEN)).toEqual(before);
    const save = new SaveService(undefined);
    const state = createInitialState(7);
    const back = new Sim(save.deserialize(save.serialize(state))!);
    expect(back.areas.map.gen).toBe(OLD_CITY_GEN);
    expect(back.areas.map.areaOfCell(-61, -32)).toBe('glasshouse');
    expect(island().areas.map.areaOfCell(-61, -32)).toBe('spireHeights');
  });

  it('keeps fog, pulse credit, quest patches and area totals separate on reload', () => {
    const save = new SaveService(undefined);
    let s = island();
    const reload = () => new Sim(save.deserialize(save.serialize(s.state))!);
    const ids = ['oldMarket', 'clockPlaza'];
    const pair = ids.map((id) =>
      s.areas.tiles(id).find((t) => t.x >= 48 && t.x < 64 && t.z >= 10 && t.z <= 15 && !t.blocked && !t.occupantId)!,
    );
    expect(pair[0].x).toBeLessThan(52);
    for (const [i, id] of ids.entries()) {
      s.state.areas[id] = { fog: 'frontier', revealedAt: 0 };
      s.areas.afterUnseal(id);
      const tile = s.grid.get(GROUND, pair[i].x, pair[i].z)!;
      expect(s.areas.canTouch(tile)).toBe(true);
      if (!i) expect(s.areas.canTouch(pair[1])).toBe(false);
      const before = s.areas.counts(id);
      s.restoration.complete(tile, 'pulse', undefined, true);
      s = reload();
      expect(s.areas.map.gen).toBe(ISLAND_GEN);
      expect(s.areas.fog(id)).toBe('thinning');
      expect(s.areas.landmark(id)).toBeDefined();
      expect(s.areas.counts(id).restored).toBe(before.restored + 1);
      if (!i) expect(s.areas.canTouch(pair[1])).toBe(false);
      const keeper = KEEPERS.find((k) => k.region === id)!;
      s.state.salvage!.keepers[keeper.id] = { step: 'request2' };
      for (const t of s.keepers.patchTiles(keeper.id)) s.restoration.complete(t, 'pulse', undefined, true);
      s = reload();
      expect(s.keepers.step(keeper.id)).toBe('landmark');
    }
    for (const id of ids) {
      const tiles = s.areas.tiles(id);
      expect(tiles.every((t) => s.areas.areaOf(t) === id)).toBe(true);
      const totals = s.areas.counts(id);
      expect(totals.restorable).toBe(tiles.filter((t) => isRestorable(t, s.state.machines)).length);
      const keeper = KEEPERS.find((k) => k.region === id)!;
      expect(s.state.areas[id].byBot).toBe(1 + s.keepers.patch(keeper.id).total);
      expect(totals.restored).toBe(s.state.areas[id].byBot);
    }
  });
});
