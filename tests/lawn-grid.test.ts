// #919: lawn without the grid. A lawn's colour is a smooth function of world position: it never steps at a square's
// edge, so seen from above the lawn reads as one stretch of grass, dead or alive, and not as a chequerboard.
import { describe, expect, it } from 'vitest';
import { grassTone, lawnDrift } from '../src/rendering/Palette';
import { PALETTE } from '../src/rendering/Materials';
import { DEAD_DARK, deadTop, lawnFringe, turfAt, turfTop, type DressCtx, type SolidSink } from '../src/rendering/Surfaces';
import { TrMeshBuilder } from '../src/rendering/transitions/TrMeshBuilder';
import { chunkBuilders, TransitionRenderer, type ChunkHost, type Sink } from '../src/rendering/transitions/TransitionRenderer';
import { Sim } from '../src/gameplay/Sim';
import { createInitialState } from '../src/core/GameState';
import type { TileData } from '../src/core/types';

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const gap = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i])));

describe('lawn colour across squares (#919)', () => {
  it('grass at every stage meets itself across a square edge (no step)', () => {
    let worst = 0;
    for (let stage = 1; stage <= 4; stage++)
      for (let x = -20; x < 40; x++)
        for (let z = -20; z < 40; z += 3) {
          // just either side of the edge between square (x-1, z) and (x, z), and between (x, z-1) and (x, z)
          const fz = z + 0.37;
          worst = Math.max(worst, gap(grassTone(stage, x - 1e-4, fz), grassTone(stage, x + 1e-4, fz)));
          worst = Math.max(worst, gap(grassTone(stage, fz, x - 1e-4), grassTone(stage, fz, x + 1e-4)));
        }
    // the colours are mixed in 1/16 steps, so a point can tip into the next step: at most a couple of levels
    expect(worst).toBeLessThanOrEqual(3);
  });

  it('still varies over the lawn (gentle variety kept)', () => {
    const tones = new Set<string>();
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) tones.add(grassTone(2, x + 0.5, z + 0.5));
    expect(tones.size).toBeGreaterThan(12);
  });

  it('neighbouring squares differ only a little (no chequerboard of greens)', () => {
    // before #919 a tone was picked per square by hash: neighbours often sat a whole tone apart
    let worst = 0;
    for (let stage = 1; stage <= 4; stage++)
      for (let x = 0; x < 30; x++) for (let z = 0; z < 30; z++) worst = Math.max(worst, gap(grassTone(stage, x + 0.5, z + 0.5), grassTone(stage, x + 1.5, z + 0.5)));
    expect(worst).toBeLessThanOrEqual(14);
  });

  it('dead ground drifts in world space too (lawn, clay and leaf litter)', () => {
    for (const tones of [PALETTE.ground.dead.lawn, PALETTE.ground.dead.clay, PALETTE.ground.dead.litter]) {
      let worst = 0;
      for (let x = 0; x < 40; x++) worst = Math.max(worst, gap(lawnDrift(tones, x - 1e-4, 3.3), lawnDrift(tones, x + 1e-4, 3.3)));
      expect(worst).toBeLessThanOrEqual(2);
    }
  });
});

describe('turf tops of neighbouring squares (#919)', () => {
  const tiles = new Map<string, TileData>();
  const tile = (x: number, z: number, bloom: number, variant: number): TileData => {
    const t = { id: `g:${x},${z}`, roofId: 'g', x, z, ground: 'restored', pollution: 0, variant, blocked: false, growthRemainingSec: 0, bloom, feature: 'lawn' } as TileData;
    tiles.set(`${x},${z}`, t);
    return t;
  };
  const quads: { p: number[]; c: number[]; overlay?: boolean }[] = [];
  const b: SolidSink = { grey: 0, add() {}, addGeo() {}, quad: (p, c, overlay) => quads.push({ p, c, overlay }) };
  const ctx = { b, fb: { add() {} }, dens: 1, lod: 2, area: 'park', areaType: 'park', level: 4, peek: (x: number, z: number) => tiles.get(`${x},${z}`), areaAt: () => 'park' } as unknown as DressCtx;

  it('two squares of one stage give their shared corners the same colour, whatever their seeds', () => {
    for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) tile(x, z, 2, (x * 7 + z * 13) % 11);
    quads.length = 0;
    turfTop(ctx, tiles.get('2,2')!, 0);
    turfTop(ctx, tiles.get('3,2')!, 0);
    const [a, n] = quads;
    // square (2,2)'s corners (1,0) and (1,1) are square (3,2)'s corners (0,0) and (0,1)
    const corner = (q: { c: number[] }, i: number) => q.c.slice(i * 3, i * 3 + 3);
    expect(corner(a, 3)).toEqual(corner(n, 0));
    expect(corner(a, 2)).toEqual(corner(n, 1));
    // and the turf is not one flat colour: its corners differ
    expect(corner(a, 0)).not.toEqual(corner(a, 2));
  });

  it('a lone square of new grass among dead lawn spills over on every side, with rounded corners, above the dead top', () => {
    tiles.clear();
    for (let x = 0; x < 5; x++)
      for (let z = 0; z < 5; z++) {
        const t = tile(x, z, 1, x + z);
        if (x !== 2 || z !== 2) Object.assign(t, { ground: 'polluted', pollution: 60, bloom: 0 });
      }
    quads.length = 0;
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    // five trapezoids along each of the four sides, and four wedges round each of the four corners
    expect(quads.length).toBe(4 * 5 + 4 * 4);
    // painted dead ground lies 6 mm over the slab top: the fringe stays well clear of it
    for (const q of quads) for (let i = 1; i < 12; i += 3) expect(q.p[i]).toBeGreaterThan(0.08 + 0.02);
    // the tongue's outer line wanders: not one straight edge
    const reach = quads.slice(16).map((q) => Math.max(...[0, 3, 6, 9].map((i) => Math.max(Math.abs(q.p[i] - 2.5), Math.abs(q.p[i + 2] - 2.5)))));
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.05);
  });

  it('lawn beside paving draws no fringe of its own (the path corners round that edge)', () => {
    tiles.clear();
    for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) Object.assign(tile(x, z, 2, x * z), x === 3 && z === 3 ? { feature: 'paving' } : x >= 4 ? { feature: 'paving' } : {});
    quads.length = 0;
    for (const k of ['2,2', '3,2', '2,3']) lawnFringe(ctx, tiles.get(k)!, 0.08);
    expect(quads.length).toBe(0);
  });

  it("the fringe is an overlay (shown only where its tile's change has reached); the turf top isn't", () => {
    tiles.clear();
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) Object.assign(tile(x, z, 1, 0), x !== 2 || z !== 2 ? { ground: 'polluted', pollution: 60, bloom: 0 } : {});
    quads.length = 0;
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    expect(quads.length).toBeGreaterThan(0);
    expect(quads.every((q) => q.overlay)).toBe(true);
    quads.length = 0;
    turfTop(ctx, tiles.get('2,2')!, 0.08);
    expect(quads.map((q) => !!q.overlay)).toEqual([false]);
  });

  it('never spills over a laid square (gravel, soil, paving or a grass style lies there)', () => {
    tiles.clear();
    for (let x = 0; x < 5; x++)
      for (let z = 0; z < 5; z++) Object.assign(tile(x, z, 1, 0), x !== 2 || z !== 2 ? { ground: 'polluted', pollution: 60, bloom: 0, laid: 'sand', laidStyle: 'pea-gravel', feature: 'sand' } : {});
    quads.length = 0;
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    expect(quads.length).toBe(0);
  });

  it('rounds a corner only where the diagonal square is ground it may spill onto (not a pond, a terrace, a building or laid grass)', () => {
    for (const diag of [{ feature: 'water' }, { level: 1 }, { blocked: true, feature: 'building' }, { laid: 'grass', laidStyle: 'park-lawn' }] as Partial<TileData>[]) {
      tiles.clear();
      for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) Object.assign(tile(x, z, 1, 0), x !== 2 || z !== 2 ? { ground: 'polluted', pollution: 60, bloom: 0 } : {});
      Object.assign(tiles.get('3,3')!, diag);
      quads.length = 0;
      lawnFringe(ctx, tiles.get('2,2')!, 0.08);
      // the four sides' tongues, and three of the four corners
      expect(quads.length, JSON.stringify(diag)).toBe(4 * 5 + 3 * 4);
    }
  });

  it("works out a tile's turf corners once a build (the fringe and the painted grass ask at every point)", () => {
    tiles.clear();
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) tile(x, z, 2, 0);
    let peeks = 0;
    const memo = new Map<TileData, number[]>();
    const c = { ...ctx, turfMemo: memo, peek: (x: number, z: number) => (peeks++, tiles.get(`${x},${z}`)) } as DressCtx;
    const t = tiles.get('2,2')!;
    const first = turfAt(c, t, 2.3, 2.6);
    const after = peeks;
    for (let i = 0; i < 50; i++) turfAt(c, t, 2 + i / 50, 2.5);
    expect(peeks).toBe(after);
    expect(memo.size).toBe(1);
    expect(turfAt(c, t, 2.3, 2.6)).toEqual(first);
  });

  it('no fringe between two green squares', () => {
    tiles.clear();
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) tile(x, z, 2, x * z);
    quads.length = 0;
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    expect(quads.length).toBe(0);
  });
});

describe('living surface quads (#919)', () => {
  it('a transitioning lawn keeps its turf top: the transition builder draws quads', () => {
    const tb = new TrMeshBuilder();
    tb.pen.mode = 3;
    tb.surf = { t0: 0, d: 1, from: 0, fromPol: 0, toPol: 0, code: 27, dir: 0, feature: 0, lushAt: 0, lushUntil: 0, cell: [4, 5] };
    tb.quad([4, 0, 5, 4, 0, 6, 5, 0, 6, 5, 0, 5], [0.2, 0.4, 0.1, 0.2, 0.4, 0.1, 0.2, 0.4, 0.1, 0.2, 0.4, 0.1]);
    expect(tb.verts).toBe(4);
  });
});

describe('dead ground drifts per corner (#919)', () => {
  const tiles = new Map<string, TileData>();
  const dead = PALETTE.ground.dead.lawn;
  const put = (x: number, z: number, pollution: number) =>
    tiles.set(`${x},${z}`, { id: `g:${x},${z}`, roofId: 'g', x, z, ground: 'polluted', pollution, variant: x * 3 + z, blocked: false, growthRemainingSec: 0, bloom: 0, feature: 'lawn' } as TileData);
  const quads: { p: number[]; c: number[] }[] = [];
  const ctx = { b: { grey: 0, add() {}, addGeo() {}, quad: (p: number[], c: number[]) => quads.push({ p, c }) }, peek: (x: number, z: number) => tiles.get(`${x},${z}`) } as unknown as DressCtx;
  const same = (n: TileData) => n.ground === 'polluted';
  const corner = (q: { c: number[] }, i: number) => q.c.slice(i * 3, i * 3 + 3);

  it('neighbours share their corners exactly, and a square is not one flat shade', () => {
    tiles.clear();
    for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) put(x, z, 60);
    quads.length = 0;
    deadTop(ctx, tiles.get('2,2')!, 0.08, dead, same);
    deadTop(ctx, tiles.get('3,2')!, 0.08, dead, same);
    const [a, n] = quads;
    expect(corner(a, 3)).toEqual(corner(n, 0));
    expect(corner(a, 2)).toEqual(corner(n, 1));
    let differ = false;
    for (let x = 0; x < 5 && !differ; x++)
      for (let z = 0; z < 5 && !differ; z++) {
        quads.length = 0;
        deadTop(ctx, tiles.get(`${x},${z}`)!, 0.08, dead, same);
        differ = corner(quads[0], 0).some((v, i) => Math.abs(v - corner(quads[0], 2)[i]) > 1e-4);
      }
    expect(differ).toBe(true);
  });

  it('badly polluted ground (over 80) is darker, softening at the corners it shares', () => {
    tiles.clear();
    for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) put(x, z, 60);
    quads.length = 0;
    deadTop(ctx, tiles.get('2,2')!, 0.08, dead, same);
    const before = quads[0].c.slice();
    put(2, 2, 95);
    put(2, 3, 95);
    quads.length = 0;
    deadTop(ctx, tiles.get('2,2')!, 0.08, dead, same);
    const after = quads[0].c;
    // corner (0,1) is shared by (1,2), (2,2), (1,3) and (2,3): two of the four are badly polluted
    for (let k = 3; k < 6; k++) expect(after[k]).toBeCloseTo((before[k] * (2 + 2 * DEAD_DARK)) / 4, 6);
    // corner (1,0) is shared by (2,1), (3,1), (2,2) and (3,2): one of the four
    for (let k = 9; k < 12; k++) expect(after[k]).toBeCloseTo((before[k] * (3 + DEAD_DARK)) / 4, 6);
    expect(after.every((v, i) => v < before[i])).toBe(true);
  });
});

describe('the transition pass tells the chunk which look it draws (#919)', () => {
  const sim = new Sim(createInitialState(7));
  const trs = new TransitionRenderer(sim);
  const seen: { role?: string; bloom: number; sink: Sink }[] = [];
  const mkHost = (quads: boolean): ChunkHost => {
    const host: ChunkHost = {
      tile(sink, t, h) {
        if (quads) seen.push({ role: host.role, bloom: t.bloom, sink });
        host.slabCap?.('#5a8a40', [t.x + 0.5, h, t.z + 0.5], [1, 0.16, 1]);
        if (quads) host.quadCap?.([t.x, h + 0.1, t.z, t.x, h + 0.1, t.z + 1, t.x + 1, h + 0.1, t.z + 1, t.x + 1, h + 0.1, t.z], new Array(12).fill(0.3), true);
      },
      far(sink, t, h) {
        host.tile(sink, t, h);
      },
      setFoliage() {},
      withLevel(_l, fn) {
        fn();
      },
      edges() {},
    };
    return host;
  };
  const host = mkHost(true);
  // the same tile drawn with its slab only, to count the quads the living surface took
  const slabHost = mkHost(false);
  const lawn = (o: Partial<TileData> = {}) => ({ id: 'g:4,5', roofId: 'g', x: 4, z: 5, ground: 'restored', pollution: 0, variant: 0, blocked: false, growthRemainingSec: 0, bloom: 3, feature: 'lawn', ...o }) as TileData;
  const builders = () => ({ b: { add() {}, grey: 0 } as Sink, fb: { add() {}, grey: 0 }, ...chunkBuilders() });

  it('a settled tile draws once, as itself, and its ground quads go to the living surface', () => {
    seen.length = 0;
    const B = builders();
    trs.buildTile(host, lawn(), 0, false, B);
    expect(seen.map((s) => s.role)).toEqual([undefined]);
    expect(seen[0].sink).toBe(B.b);
    expect(B.sb.verts).toBeGreaterThan(4);
    const slabOnly = builders();
    trs.buildTile(slabHost, lawn(), 0, false, slabOnly);
    expect(B.sb.verts - slabOnly.sb.verts).toBe(4);
  });

  for (const far of [false, true])
    it(`a bloom draws the tile 'to' and the look it leaves 'from' (${far ? 'far' : 'near'}); only the tile's own quads reach the living surface`, () => {
      seen.length = 0;
      const B = builders();
      trs.buildTile(host, lawn({ tr: { k: 'bloom', t0: 0, d: 1000, from: 2 } }), 0, far, B);
      expect(seen.map((s) => [s.role, s.bloom])).toEqual([
        ['to', 3],
        ['from', 2],
      ]);
      const slabOnly = builders();
      trs.buildTile(slabHost, lawn({ tr: { k: 'bloom', t0: 0, d: 1000, from: 2 } }), 0, far, slabOnly);
      expect(B.sb.verts - slabOnly.sb.verts).toBe(4);
    });
});
