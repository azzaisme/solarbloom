// #916 review: how the chunk builder feeds the ground surface. Which squares wear a surface (judged by each square's
// own state and fog, never by a stale memo), what a restore transition draws, the tint of fills and lips, and which
// chunks rebuild when a square on a chunk edge changes.
import * as pc from 'playcanvas';
import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { CHUNK } from '../src/core/Hash';
import { chunkKey } from '../src/core/Grid';
import type { TileData } from '../src/core/types';
import { DEFAULT_STYLE } from '../src/data/ground';
import { Sim } from '../src/gameplay/Sim';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import type { SurfaceBuild, SurfaceCells, SurfaceStyle } from '../src/rendering/GroundSurface';

type R = {
  propFloor(t: TileData): TileData | undefined;
  paintedGround(t: TileData): string | undefined;
  styleFor(t: TileData | undefined, cached?: boolean): SurfaceStyle | undefined;
  surfaceCells(): SurfaceCells;
  surfaceCell(surf: SurfaceBuild, t: TileData, th: number, b: { grey: number }, fb: { grey: number }, dress: undefined, dens: number): void;
  markTile(t: TileData): void;
  surfMemo: WeakMap<TileData, SurfaceStyle | null>;
  views: Map<string, { dirty?: boolean; fogDirty?: boolean; key: string }>;
  transitions?: { fadeWindow(t: TileData): [number, number] | undefined; liveByChunk: Map<string, unknown> };
};

function setup() {
  const sim = new Sim(createInitialState(7));
  sim.areas.fog = () => 'cleared';
  const r = new ChunkRenderer(sim, new pc.Entity('root', new pc.AppBase({ id: 'ground-surface-chunks' } as HTMLCanvasElement)), {} as pc.GraphicsDevice) as unknown as R;
  // an open square of the cleared park's lawn: nothing on it, not a pond, not a slope
  sim.areas.clear(PARK, true);
  // #925: laying paving costs Stone (what it costs isn't what these tests are about)
  sim.inventory.add('stone', 50);
  sim.inventory.addToStore('stone', 50);
  const t = sim.areas.tiles(PARK).find((c) => !sim.paths.layProblem(DEFAULT_STYLE.paving, GROUND, c.x, c.z));
  return { sim, r, t: t! };
}

describe('which squares wear a surface (#916 review)', () => {
  it('judges each tile object by its own state: a transition’s old copy is not served the live tile’s memo', () => {
    const { r, t } = setup();
    Object.assign(t, { feature: 'paving', ground: 'restored' });
    r.surfMemo = new WeakMap();
    expect(r.styleFor(t)?.type).toBe('paving');
    // the dead tile the transition draws fading out: a copy, judged on its own
    const old = { ...t, ground: 'polluted' } as TileData;
    expect(r.styleFor(old)).toBeUndefined();
    expect(r.styleFor(t)?.type).toBe('paving');
  });

  it('leaves restored paving out of the static surface while its transition plays; a laid path stays in', () => {
    const fading = (t: TileData) => ({ fadeWindow: (q: TileData) => (q.x === t.x && q.z === t.z ? ([0, 1] as [number, number]) : undefined), liveByChunk: new Map() });
    const city = setup();
    Object.assign(city.t, { feature: 'paving', ground: 'restored' });
    city.r.surfMemo = new WeakMap();
    city.r.transitions = fading(city.t);
    expect(city.r.surfaceCells().style(city.t.x, city.t.z)).toBeUndefined();
    city.r.transitions = undefined;
    expect(city.r.surfaceCells().style(city.t.x, city.t.z)?.type).toBe('paving');
    // a laid path under a transition (a pulse over it): there throughout
    const laid = setup();
    expect(laid.sim.paths.lay(DEFAULT_STYLE.paving, GROUND, laid.t.x, laid.t.z)).toBe(true);
    laid.r.surfMemo = new WeakMap();
    laid.r.transitions = fading(laid.t);
    expect(laid.r.surfaceCells().style(laid.t.x, laid.t.z)?.id).toBe(DEFAULT_STYLE.paving);
  });

  it('uses each square’s own area fog, not the chunk built last', () => {
    const { r, t, sim } = setup();
    expect(sim.paths.lay(DEFAULT_STYLE.paving, GROUND, t.x, t.z)).toBe(true);
    const id = sim.areas.map.areaOfCell(t.x, t.z);
    sim.areas.fog = (a: string) => (a === id ? 'hidden' : 'cleared');
    expect(r.styleFor(t, false)).toBeUndefined();
    sim.areas.fog = () => 'cleared';
    expect(r.styleFor(t, false)?.id).toBe(DEFAULT_STYLE.paving);
  });

  it('the preview reads squares live: laying after a build is seen at once', () => {
    const { r, t, sim } = setup();
    r.surfMemo = new WeakMap();
    expect(r.styleFor(t)).toBeUndefined(); // a build looked at it before it was laid
    expect(sim.paths.lay(DEFAULT_STYLE.paving, GROUND, t.x, t.z)).toBe(true);
    expect(r.styleFor(t, false)?.id).toBe(DEFAULT_STYLE.paving);
  });
});

describe('fills and lips take the laid square’s colour (#916 review)', () => {
  it('draws a surface cell with full colour, whatever the grey of the open cell it is drawn from', () => {
    const { r, t } = setup();
    const seen: { k: number; grey: number; fgrey: number }[] = [];
    const b = { grey: 0.35 };
    const fb = { grey: 0.35 };
    const surf = { cell: (_x: number, _z: number, _y: number, k: number) => seen.push({ k, grey: b.grey, fgrey: fb.grey }) } as unknown as SurfaceBuild;
    r.surfaceCell(surf, t, 0, b, fb, undefined, 1);
    expect(seen).toEqual([{ k: 255, grey: 0, fgrey: 0 }]);
    // and the open cell's own grey is back for whatever it draws next
    expect([b.grey, fb.grey]).toEqual([0.35, 0.35]);
  });
});

describe('a square on a chunk edge rebuilds the chunks round it (#916 review)', () => {
  it('marks the 3×3 chunks that touch a laid or paved square on an edge', () => {
    const { r, sim } = setup();
    const cx = 0;
    const cz = 2;
    r.views = new Map();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) r.views.set(chunkKey(GROUND, cx + dx, cz + dz), { key: chunkKey(GROUND, cx + dx, cz + dz) });
    // the chunk's corner square
    const x = cx * CHUNK;
    const z = cz * CHUNK;
    const t = { ...sim.grid.get(GROUND, x, z)!, roofId: GROUND, x, z, laid: 'paving', laidStyle: DEFAULT_STYLE.paving } as TileData;
    r.markTile(t);
    const dirty = [...r.views.values()].filter((v) => v.dirty).map((v) => v.key);
    expect(dirty).toContain(chunkKey(GROUND, cx - 1, cz - 1));
    expect(dirty).toContain(chunkKey(GROUND, cx - 1, cz));
    expect(dirty).toContain(chunkKey(GROUND, cx, cz - 1));
    expect(dirty).toContain(chunkKey(GROUND, cx, cz));
  });

  it('a square inside a chunk rebuilds only its own', () => {
    const { r, sim } = setup();
    r.views = new Map();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) r.views.set(chunkKey(GROUND, dx, 2 + dz), { key: chunkKey(GROUND, dx, 2 + dz) });
    const x = 3;
    const z = 2 * CHUNK + 3;
    const t = { ...sim.grid.get(GROUND, x, z)!, roofId: GROUND, x, z, laid: 'paving', laidStyle: DEFAULT_STYLE.paving } as TileData;
    r.markTile(t);
    expect([...r.views.values()].filter((v) => v.dirty).map((v) => v.key)).toEqual([chunkKey(GROUND, 0, 2)]);
  });
});

describe('ground beneath blocked props', () => {
  function driftwood() {
    const { sim, r } = setup();
    const pile = sim.grid.get(GROUND, 3, 43)!;
    Object.assign(pile, { blocked: true, prop: 'pile:sw-t2', feature: 'obstacle', ground: 'polluted', level: 0 });
    const neighbours = [[4, 43], [2, 43], [3, 42], [3, 44]].map(([x, z]) =>
      Object.assign(sim.grid.get(GROUND, x, z)!, { blocked: false, level: 0, feature: 'sand', ground: 'polluted' }));
    return { r, pile, neighbours };
  }

  it('continues restored sand without repainting the dead overlay or changing the salvage tile', () => {
    const { r, pile, neighbours } = driftwood();
    const original = { ...pile };
    neighbours[0].ground = 'restored';
    expect(r.propFloor(pile)).toMatchObject({ ground: 'restored', feature: 'sand', blocked: false });
    expect(r.paintedGround(pile)).toBeUndefined();
    expect(pile).toEqual(original);
  });

  it('keeps a dead beach until adjacent land at the same height blooms', () => {
    const { r, pile, neighbours } = driftwood();
    Object.assign(neighbours[1], { ground: 'restored', level: 1 });
    Object.assign(neighbours[2], { ground: 'restored', feature: 'water' });
    expect(r.propFloor(pile)).toBeUndefined();
    expect(r.paintedGround(pile)).toBe('sand');
  });

  it('refreshes a blocked prop across a chunk boundary when its neighbouring lawn changes', () => {
    const { sim, r } = setup();
    const key = chunkKey(GROUND, 1, 0);
    r.views.set(key, { key });
    Object.assign(sim.grid.get(GROUND, CHUNK, 5)!, { blocked: true, prop: 'stall' });
    r.markTile({ ...sim.grid.get(GROUND, CHUNK - 1, 5)!, feature: 'lawn', laid: undefined });
    expect(r.views.get(key)?.dirty).toBe(true);
  });
});
