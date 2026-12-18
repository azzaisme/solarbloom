// The park goal counts "patches green": every restored square of the park's own paving (the round plaza and the four
// walks) has to read as green, not as clean slabs. Looks only: the squares stay paving for walking, building and saves.
import { describe, expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import type { TileData } from '../src/core/types';
import { parkPath } from '../src/data/city';
import { groundStyle } from '../src/data/ground';
import { Sim } from '../src/gameplay/Sim';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import type { SurfaceStyle } from '../src/rendering/GroundSurface';
import { PARK_GREEN, parkGreen, restoredGreen, WORLD_GRASS } from '../src/rendering/RestoredGround';

const simOf = (island: boolean) => {
  const state = createInitialState(7);
  if (island) state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
};
const restored = (t: TileData): TileData => ({ ...t, ground: 'restored' });
/** The park's own open paving: the plaza and the walks (not the steps at a gate: those are drawn as steps). */
const paving = (sim: Sim) => sim.areas.tiles(PARK).filter((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp);

describe.each([['the island', true], ['an older world', false]])('park paving turns green when restored (%s)', (_name, island) => {
  const sim = simOf(island as boolean);
  const tiles = paving(sim);

  it('finds the plaza and the walks', () => {
    expect(tiles.length).toBeGreaterThan(40);
    for (const t of tiles) expect(parkPath(t.x, t.z), `${t.x},${t.z}`).toBe(true);
  });

  it('gives every restored square a green look: stones set in moss, or clover', () => {
    for (const t of tiles) {
      const s = restoredGreen(restored(t));
      expect(s, `${t.x},${t.z}`).toBeDefined();
      expect([PARK_GREEN.stones, PARK_GREEN.creep], `${t.x},${t.z}`).toContain(s!.id);
    }
  });

  it('leaves dead park paving as it was', () => {
    for (const t of tiles) {
      if (t.ground === 'restored') continue;
      expect(parkGreen(t), `${t.x},${t.z}`).toBeUndefined();
      expect(parkGreen({ ...t, ground: 'polluted' }), `${t.x},${t.z}`).toBeUndefined();
    }
  });

  it('still reads as a plaza: most squares keep their stones, and clover only creeps in from the lawn', () => {
    let stones = 0, clover = 0;
    for (const t of tiles) {
      const id = parkGreen(restored(t))!.id;
      if (id === PARK_GREEN.stones) {
        stones++;
        continue;
      }
      clover++;
      // a clover square always has lawn (or a bed) beside it, and stones beside it to walk on
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [t.x + dx, t.z + dz]);
      expect(sides.some(([x, z]) => x >= 0 && z >= 0 && x < 16 && z < 16 && !parkPath(x, z)), `${t.x},${t.z} not at an edge`).toBe(true);
      expect(
        sides.some(([x, z]) => {
          const n = sim.grid.get(GROUND, x, z);
          return n && parkPath(x, z) && parkGreen(restored(n))?.id === PARK_GREEN.stones;
        }),
        `${t.x},${t.z} cut off from the stones`,
      ).toBe(true);
    }
    expect(clover).toBeGreaterThan(5);
    expect(stones).toBeGreaterThan(clover);
  });

  it('keeps the squares paving: walking, building and saves see no change', () => {
    const t = tiles.find((q) => q.ground !== 'restored')!;
    const before = { feature: t.feature, blocked: t.blocked, laid: t.laid };
    sim.restoration.complete(t, 'pulse', undefined, true);
    expect(t.ground).toBe('restored');
    expect({ feature: t.feature, blocked: t.blocked, laid: t.laid }).toEqual(before);
    expect(Object.keys(t)).not.toContain('laidStyle');
  });

  it('touches nothing outside the park, nor the park lawn', () => {
    for (const t of sim.areas.tiles(PARK)) if (t.feature !== 'paving') expect(parkGreen(restored(t))).toBeUndefined();
    const out = sim.grid.get(GROUND, 16, 8)!;
    expect(parkGreen(restored({ ...out, feature: 'paving' }))).toBeUndefined();
    expect(parkGreen(restored({ ...out, x: -1, feature: 'paving' }))).toBeUndefined();
  });
});

describe('park paving: no new textures', () => {
  it('uses one of the world’s four grass styles and a paving style from the catalogue, each with an unlock', () => {
    expect(WORLD_GRASS as readonly string[]).toContain(PARK_GREEN.creep);
    expect(groundStyle(PARK_GREEN.creep).type).toBe('grass');
    expect(groundStyle(PARK_GREEN.stones).type).toBe('paving');
    expect(groundStyle(PARK_GREEN.stones).textures.length).toBeGreaterThan(0);
    expect(groundStyle(PARK_GREEN.stones).unlock).toBeTruthy();
  });
});

describe('park paving: the renderer draws it', () => {
  type R = { styleFor(t: TileData | undefined, cached?: boolean): SurfaceStyle | undefined; green(t: TileData): boolean };
  const sim = simOf(true);
  sim.areas.fog = () => 'cleared';
  const r = new ChunkRenderer(sim, new pc.Entity(), {} as pc.GraphicsDevice) as unknown as R;

  it('draws a dead square plain, tells the pulse it will come back green, then draws it green', () => {
    const t = paving(sim).find((q) => q.ground === 'polluted')!;
    expect(r.styleFor(t, false)).toBeUndefined();
    expect(r.green(t)).toBe(true);
    sim.restoration.complete(t, 'pulse', undefined, true);
    expect([PARK_GREEN.stones, PARK_GREEN.creep]).toContain(r.styleFor(t, false)?.id);
  });

  it('keeps ground the player laid on the plaza the player’s own', () => {
    const t = paving(sim).find((q) => q.ground === 'polluted')!;
    sim.restoration.complete(t, 'pulse', undefined, true);
    expect(r.styleFor({ ...t, laid: 'paving', laidStyle: 'cobbles' } as TileData, false)?.id).toBe('cobbles');
  });
});
