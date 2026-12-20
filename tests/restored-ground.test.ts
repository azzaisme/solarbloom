// Restored ground by place (owner, 16 Dec): Keeper patches, courtyards and verges turn green, streets keep their
// region's stone, and the tiles under it all stay what they were (paving, road, sand) for walking, routes and saves.
import { describe, expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN, inRect, onJetty, regionOfCell } from '../src/core/OldCityLayout';
import type { TileData } from '../src/core/types';
import { GROUND_STYLES, groundStyle } from '../src/data/ground';
import { RESTORED_PAVING } from '../src/data/restoredPaving';
import { REGIONS, type RegionId } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import type { SurfaceStyle } from '../src/rendering/GroundSurface';
import { STUMP_RING } from '../src/rendering/PatchDressing';
import { PATCH_GREEN, PATH_GREEN, patchGreen, restoredGreen, VERGE_GREEN, vergeGreen, WORLD_GRASS } from '../src/rendering/RestoredGround';
import { SURFACE_ARRAY_CAP } from '../src/rendering/GroundSurface';
import { courtyard } from '../src/rendering/Courtyards';

const islandSim = () => {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
};
const restored = (t: TileData): TileData => ({ ...t, ground: 'restored' });

describe('restored ground: every Keeper patch turns green', () => {
  const sim = islandSim();
  const peek = (x: number, z: number) => sim.grid.peek(GROUND, x, z);

  it('turns every open tile of every patch green once restored (paving and roads as grass, natural ground as turf)', () => {
    for (const r of REGIONS) {
      const p = r.patch;
      let green = 0, total = 0;
      for (let z = p.z; z < p.z + p.d; z++)
        for (let x = p.x; x < p.x + p.w; x++) {
          const t = sim.grid.get(GROUND, x, z)!;
          if (t.blocked || t.feature === 'water') continue;
          // the jetty keeps its wooden deck and ramps their steps (Saltwind's patch runs onto both)
          if (onJetty(x, z) || t.ramp) continue;
          total++;
          // natural ground (grove litter, cistern clay, the glasshouse beds) restores to turf and its planting
          const natural = ['lawn', 'litter', 'clay'].includes(t.feature ?? 'lawn');
          const s = restoredGreen(restored(t), peek);
          // Saltwind's boardwalk planks are drawn over its patch's green
          if (natural || (s && (s.type === 'grass' || s.id === PATH_GREEN[r.id as RegionId]))) green++;
        }
      expect(total, r.id).toBeGreaterThan(0);
      expect(green, `${r.id}: ${green} of ${total} green`).toBe(total);
    }
  });

  it('keeps dead patches as they were: nothing green before it is restored', () => {
    for (const r of REGIONS) {
      const t = sim.grid.get(GROUND, r.patch.x + 1, r.patch.z + 1)!;
      expect(patchGreen({ ...t, ground: 'polluted' }), r.id).toBeUndefined();
    }
  });

  it("turns the tram stop's road to long grass but keeps it a road: routes, guidance and the minimap still read it", () => {
    const mast = REGIONS.find((r) => r.id === 'mastRow')!;
    const roads = sim.areas.tiles('mastRow').filter((t) => t.feature === 'road' && inRect(mast.patch, t.x, t.z));
    expect(roads.length).toBeGreaterThan(2);
    for (const t of roads) {
      expect(patchGreen(restored(t))?.id).toBe('long-lawn');
      sim.restoration.complete(t, 'pulse', undefined, true);
      expect(t.feature).toBe('road');
      expect(t.blocked).toBeFalsy();
    }
  });

  it('greens the sand beside Saltwind’s boardwalk as dune grass', () => {
    const salt = REGIONS.find((r) => r.id === 'saltwind')!;
    const sand: TileData[] = [];
    for (let x = salt.patch.x; x < salt.patch.x + salt.patch.w; x++)
      for (const z of [salt.patch.z - 1, salt.patch.z + salt.patch.d]) {
        const t = sim.grid.get(GROUND, x, z)!;
        if (t.feature === 'sand' && !t.blocked) sand.push(t);
      }
    expect(sand.length).toBeGreaterThan(0);
    for (const t of sand) expect(patchGreen(restored(t))?.id).toBe('dune-grass');
  });

  it('crosses Spire Square with a stepping-stone path', () => {
    const r = REGIONS.find((q) => q.id === 'spireHeights')!;
    const z = r.patch.z + Math.floor(r.patch.d / 2);
    const t = sim.grid.get(GROUND, r.patch.x, z)!;
    expect(patchGreen(restored(t))?.id).toBe('stones-in-grass');
  });
});

describe('restored ground: streets keep their stone, walls get a planted strip', () => {
  const sim = islandSim();
  const peek = (x: number, z: number) => sim.grid.peek(GROUND, x, z);

  it('plants verges at the foot of walls in every paved region, never on its roads, and never narrows a path away', () => {
    const paved: RegionId[] = ['mastRow', 'oldMarket', 'clockPlaza', 'terraces', 'observatory', 'spireHeights'];
    for (const id of paved) {
      const r = REGIONS.find((q) => q.id === id)!;
      let verges = 0, stone = 0;
      for (const t of sim.areas.tiles(id)) {
        if (t.feature !== 'paving' || t.blocked) continue;
        const v = vergeGreen(restored(t), peek);
        if (!v) {
          if (!restoredGreen(restored(t), peek)) stone++;
          continue;
        }
        verges++;
        expect(r.roads.some((q) => inRect(q, t.x, t.z)), `${id} ${t.x},${t.z} on a road`).toBe(false);
        // the paving beside it, across from the wall, stays paved for walking
        const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => peek(t.x + dx, t.z + dz));
        expect(sides.some((n) => n && n.feature === 'paving' && !n.blocked), `${id} ${t.x},${t.z}`).toBe(true);
        // the region's own verge mix; a tile of the area that sits in a back street between regions takes clover
        const own = regionOfCell(t.x, t.z);
        expect(v.id).toBe(own ? VERGE_GREEN[own.id as RegionId] : 'clover-lawn');
      }
      expect(verges, id).toBeGreaterThan(5);
      // most of a paved region is still its own stone
      expect(stone, id).toBeGreaterThan(verges);
    }
  });

  it('keeps the street paving its region’s stone (with the softened Terraces and Observatory)', () => {
    expect(RESTORED_PAVING.regions.terraces).toBe('rose-flagstones');
    expect(RESTORED_PAVING.regions.observatory).toBe('blue-flagstones');
    expect(groundStyle('terracotta-tiles').unlock).toEqual({ keeper: 'terraces', step: 'landmark' });
    expect(groundStyle('basketweave-brick').unlock).toEqual({ keeper: 'cistern', step: 'request1' });
  });
});

describe('restored ground: the renderer draws it', () => {
  type R = { styleFor(t: TileData | undefined, cached?: boolean): SurfaceStyle | undefined; green(t: TileData): boolean };
  const sim = islandSim();
  sim.areas.fog = () => 'cleared';
  const r = new ChunkRenderer(sim, new pc.Entity('root', new pc.AppBase({ id: 'restored-ground' } as HTMLCanvasElement)), {} as pc.GraphicsDevice) as unknown as R;

  it('draws the restored tram stop in long grass and its dead tiles plain', () => {
    const mast = REGIONS.find((q) => q.id === 'mastRow')!;
    const t = sim.grid.get(GROUND, mast.patch.x + 3, mast.patch.z + 1)!;
    expect(t.feature).toBe('paving');
    expect(r.styleFor(t, false)).toBeUndefined();
    expect(r.green(t)).toBe(true);
    sim.restoration.complete(t, 'pulse', undefined, true);
    expect(r.styleFor(t, false)?.id).toBe('long-lawn');
  });

  it('keeps laid ground the player’s own, even in a patch', () => {
    const market = REGIONS.find((q) => q.id === 'oldMarket')!;
    const t = sim.grid.get(GROUND, market.patch.x + 2, market.patch.z + 1)!;
    sim.restoration.complete(t, 'pulse', undefined, true);
    expect(r.styleFor(t, false)?.id).toBe('clover-lawn');
    expect(r.styleFor({ ...t, laid: 'paving', laidStyle: 'cobbles' } as TileData, false)?.id).toBe('cobbles');
  });
});

describe('restored ground: the ring of stumps', () => {
  const sim = islandSim();
  const grove = REGIONS.find((q) => q.id === 'elderGrove')!;

  it('stands eight stumps inside Elder Grove’s patch, on open ground, so the patch stays walkable', () => {
    expect(STUMP_RING.length).toBe(8);
    for (const [x, z] of STUMP_RING) {
      expect(inRect(grove.patch, Math.floor(x), Math.floor(z)), `${x},${z}`).toBe(true);
      const t = sim.grid.get(GROUND, Math.floor(x), Math.floor(z))!;
      expect(t.blocked, `${x},${z}`).toBeFalsy();
    }
  });
});

describe('restored ground: every green the world shows is one the player can get', () => {
  it('names only grass (or a stones-in-grass path) from the catalogue, each with an unlock', () => {
    const ids = new Set(GROUND_STYLES.map((s) => s.id));
    for (const id of [...Object.values(PATCH_GREEN), ...Object.values(VERGE_GREEN), ...Object.values(PATH_GREEN)]) {
      expect(ids.has(id!), id).toBe(true);
      expect(groundStyle(id!).unlock, id).toBeTruthy();
    }
    expect(groundStyle('dune-grass').unlock).toEqual({ restore: 'saltwind' });
  });

  it('keeps to four grass styles in all, so every one fits the grass texture array and none draws flat', () => {
    const shown = new Set<string>([...Object.values(PATCH_GREEN), ...Object.values(VERGE_GREEN)] as string[]);
    const sim = islandSim();
    for (const t of REGIONS.flatMap((q) => sim.areas.tiles(q.id))) {
      const c = courtyard(restored(t));
      if (c) shown.add(c.id);
    }
    for (const id of shown) expect(WORLD_GRASS as readonly string[], id).toContain(id);
    const looks = WORLD_GRASS.reduce((n, id) => n + groundStyle(id).textures.length, 0);
    expect(looks).toBeLessThanOrEqual(SURFACE_ARRAY_CAP.colour.grass);
  });

  it('leaves courtyards as they were and still finds them on the island', () => {
    const sim = islandSim();
    let n = 0;
    for (const t of sim.areas.tiles('clockPlaza')) if (courtyard(restored(t)) && regionOfCell(t.x, t.z)) n++;
    expect(n).toBeGreaterThan(100);
  });
});
