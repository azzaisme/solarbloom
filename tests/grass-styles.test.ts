// #919: the grass styles for the Grass tool. Each is a catalogue entry (data/ground) with its klad looks on disk, free
// to lay, opened through play; six open at Keeper steps (request2 and settled for the last three regions' Keepers).
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { DEFAULT_STYLE, GROUND_FEATURE, stylesOfType } from '../src/data/ground';
import { Sim } from '../src/gameplay/Sim';
import { bannedIn } from '../src/ui/words';
import { addGrassTop, emptyGrassTopGeo, grassCells, grassMean, grassOpen, grassPaintsNow, grassTintBase, laidGrassStyle } from '../src/rendering/GrassTop';
import { SURFACE_FLAT, SURFACE_OPEN } from '../src/rendering/GroundSurface';
import type { TileData } from '../src/core/types';

const grass = stylesOfType('grass');

describe('grass styles (#919)', () => {
  it('eleven of them (dune grass, 16 Dec, the last), the park lawn first and there from the start', () => {
    expect(grass.length).toBe(11);
    expect(grass[grass.length - 1].id).toBe('dune-grass');
    expect(grass[0].id).toBe(DEFAULT_STYLE.grass);
    expect(grass[0].unlock).toEqual({ start: true });
  });

  it('each has five klad looks on disk, with its .klad drawing beside each; relief styles have their height and normal maps', () => {
    for (const s of grass) {
      expect(s.textures.length, s.id).toBe(5);
      for (const t of s.textures) {
        expect(existsSync(t), t).toBe(true);
        expect(existsSync(t.replace(/\.png$/, '.klad')), t).toBe(true);
      }
      for (const n of s.normals ?? []) {
        expect(existsSync(n), n).toBe(true);
        expect(existsSync(n.replace(/normal\.png$/, 'height.png')), n).toBe(true);
        expect(existsSync(n.replace(/normal\.png$/, 'height.klad')), n).toBe(true);
      }
    }
  });

  it('grass costs nothing to lay', () => {
    for (const s of grass) expect(s.cost, s.id).toBeUndefined();
  });

  it('six open at Keeper steps: request2 and settled for Fern, Vega and Atlas (the last three regions)', () => {
    const keeper = grass.flatMap((s) => ('keeper' in s.unlock ? [`${s.unlock.keeper}:${s.unlock.step}`] : []));
    expect(keeper.sort()).toEqual(['glasshouse:request2', 'glasshouse:settled', 'observatory:request2', 'observatory:settled', 'spireHeights:request2', 'spireHeights:settled']);
    // the rest by place or the house growing
    for (const s of grass.slice(1)) if (!('keeper' in s.unlock)) expect('restore' in s.unlock || 'house' in s.unlock, s.id).toBe(true);
  });

  it('names in plain words', () => {
    for (const s of grass) expect(bannedIn(s.name), s.id).toEqual([]);
  });

  it('every style lays as lawn and is locked until play opens it, with a plain reason', () => {
    const sim = new Sim(createInitialState(7));
    sim.areas.clear(PARK, true);
    const t = sim.areas.tiles(PARK).find((q) => !sim.paths.layProblem(DEFAULT_STYLE.grass, GROUND, q.x, q.z))!;
    for (const s of grass.slice(1)) {
      expect(sim.paths.isOpen(s.id), s.id).toBe(false);
      expect(sim.paths.lockText(s.id).length, s.id).toBeGreaterThan(0);
    }
    expect(sim.paths.lay(DEFAULT_STYLE.grass, GROUND, t.x, t.z)).toBeTruthy();
    expect([t.feature, t.laid, t.laidStyle]).toEqual([GROUND_FEATURE.grass, 'grass', DEFAULT_STYLE.grass]);
  });
});

describe('painted grass over laid lawn (#919)', () => {
  const style = grass.find((s) => s.id === 'clover-lawn')!;
  const sq = (x: number, z: number, o: Partial<TileData> = {}): TileData =>
    ({ id: `g:${x},${z}`, roofId: 'g', x, z, ground: 'restored', pollution: 0, variant: 0, blocked: false, growthRemainingSec: 0, bloom: 2, feature: 'lawn', laid: 'grass', laidStyle: style.id, ...o }) as TileData;

  it('only green laid grass in a painted style wears a painting (dead laid grass stays dead lawn)', () => {
    expect(laidGrassStyle(sq(0, 0))?.id).toBe(style.id);
    expect(laidGrassStyle(sq(0, 0, { ground: 'polluted', pollution: 60 }))).toBeUndefined();
    expect(laidGrassStyle(sq(0, 0, { laid: undefined, laidStyle: undefined }))).toBeUndefined();
    expect(laidGrassStyle(sq(0, 0, { laid: 'paving', laidStyle: DEFAULT_STYLE.paving }))).toBeUndefined();
  });

  it("is laid through the ground surface in the turf's colours over the painting's average, over the turf", () => {
    const tiles = new Map<string, TileData>();
    for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.set(`${x},${z}`, sq(x, z));
    const cells = grassCells((x, z) => tiles.get(`${x},${z}`));
    expect(cells.style(1, 1)?.id).toBe(style.id);
    const g = emptyGrassTopGeo();
    addGrassTop(g, style, tiles.get('1,1')!, 0.1, cells, () => [0.2, 0.4, 0.1]);
    const verts = g.geo.pos.length / 3;
    expect(verts).toBeGreaterThanOrEqual(5);
    // rgb and the side mask, a vertex
    expect(g.tint.length).toBe(verts * 4);
    for (let i = 1; i < g.geo.pos.length; i += 3) expect(g.geo.pos[i]).toBe(0.1);
    // the painting's own average is divided out: a mid-grey painting under the same turf gives the turf's tone
    const mean = grassMean(style.id);
    expect(mean.every((v) => v > 0 && v < 1)).toBe(true);
    expect(g.tint[1]).toBeCloseTo(0.4 / mean[1], 5);
    // in the middle of a patch, nothing to fade into
    for (let i = 3; i < g.tint.length; i += 4) expect(g.tint[i]).toBe(0);
  });

  it('fades into the turf where the next square is plain lawn, another grass style or another height', () => {
    const O = SURFACE_OPEN;
    const tiles = new Map<string, TileData>();
    for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) tiles.set(`${x},${z}`, sq(x, z));
    const cells = grassCells((x, z) => tiles.get(`${x},${z}`));
    expect(grassOpen(cells, style, 1, 1)).toBe(0);
    // a lone square: all four sides
    expect(grassOpen(cells, style, 3, 3) & (O.px | O.pz)).toBe(O.px | O.pz);
    tiles.set('2,1', sq(2, 1, { laid: undefined, laidStyle: undefined }));
    tiles.set('1,2', sq(1, 2, { laidStyle: 'mossy-lawn' }));
    tiles.set('0,1', sq(0, 1, { level: 1 }));
    expect(grassOpen(cells, style, 1, 1)).toBe(O.px | O.pz | O.nx);
    // a corner only where both sides carry on and the diagonal doesn't
    tiles.set('2,1', sq(2, 1));
    tiles.set('1,2', sq(1, 2));
    tiles.set('0,1', sq(0, 1));
    tiles.set('2,2', sq(2, 2, { ground: 'polluted', pollution: 50 }));
    expect(grassOpen(cells, style, 1, 1)).toBe(O.pxpz);
    // and the mask rides with every vertex of the square
    const g = emptyGrassTopGeo();
    addGrassTop(g, style, tiles.get('1,1')!, 0.1, cells, () => [0.2, 0.4, 0.1]);
    for (let i = 3; i < g.tint.length; i += 4) expect(g.tint[i]).toBe(O.pxpz);
  });

  it('wears its painting as itself only: not the look a transition takes away, and not until its ground is restored', () => {
    expect(grassPaintsNow(undefined, undefined)).toBe(true);
    expect(grassPaintsNow('from', undefined)).toBe(false);
    expect(grassPaintsNow('to', { k: 'restore', t0: 0, d: 4 })).toBe(false);
    expect(grassPaintsNow('to', { k: 'unblock', t0: 0, d: 4 })).toBe(false);
    // a bloom only deepens the lawn under it
    expect(grassPaintsNow('to', { k: 'bloom', t0: 0, d: 4, from: 1 })).toBe(true);
  });

  it('a style drawn flat (the grass array full) is tinted against its map colour, so it still shows the turf', () => {
    expect(grassTintBase(style, 0)).toEqual(grassMean(style.id));
    const flat = grassTintBase(style, SURFACE_FLAT);
    const n = parseInt(style.mapColour!.slice(1), 16);
    expect(flat[1]).toBeCloseTo(Math.pow(((n >> 8) & 255) / 255, 2.2), 6);
  });

  it("reads each style's average once", () => {
    expect(grassMean(style.id)).toBe(grassMean(style.id));
  });

  it('every painted grass style has its average measured (mean.json)', () => {
    for (const s of grass) expect(grassMean(s.id), s.id).not.toEqual([1, 1, 1]);
  });
});
