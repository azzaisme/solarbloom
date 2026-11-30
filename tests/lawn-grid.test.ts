// #919: lawn without the grid. A lawn's colour is a smooth function of world position: it never steps at a square's
// edge, so seen from above the lawn reads as one stretch of grass, dead or alive, and not as a chequerboard.
import { describe, expect, it } from 'vitest';
import { grassTone, lawnDrift } from '../src/rendering/Palette';
import { PALETTE } from '../src/rendering/Materials';
import { lawnFringe, PAVE_CREEP_LIFT, turfTop, type DressCtx, type SolidSink } from '../src/rendering/Surfaces';
import { TrMeshBuilder } from '../src/rendering/transitions/TrMeshBuilder';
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
  const quads: { p: number[]; c: number[] }[] = [];
  const b: SolidSink = { grey: 0, add() {}, addGeo() {}, quad: (p, c) => quads.push({ p, c }) };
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

  it('lawn meeting the paving creeps over the kerb in a wandering line, above the stones', () => {
    tiles.clear();
    // lawn west of x = 3, the plaza's paving from x = 3 on
    for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) Object.assign(tile(x, z, 2, x + z), x >= 3 ? { feature: 'paving' } : {});
    quads.length = 0;
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    // five pieces along the one side that meets paving, nothing else (no corners: lawn north and south of it)
    expect(quads.length).toBe(5);
    for (const q of quads) for (let i = 1; i < 12; i += 3) expect(q.p[i]).toBeCloseTo(0.08 + PAVE_CREEP_LIFT, 5);
    const reach = quads.map((q) => Math.max(...[0, 3, 6, 9].map((i) => q.p[i])) - 3);
    for (const r of reach) expect(r).toBeGreaterThan(0.02);
    for (const r of reach) expect(r).toBeLessThan(0.2);
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.01);
  });

  it("a plaza's corner wrapped in lawn is filled in a curve, so its outline doesn't step", () => {
    tiles.clear();
    // one paving square at (3,3), lawn all round it
    for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) Object.assign(tile(x, z, 2, x * z), x === 3 && z === 3 ? { feature: 'paving' } : {});
    quads.length = 0;
    // the lawn square diagonal to it, south-west: lawn on both its sides toward the paving
    lawnFringe(ctx, tiles.get('2,2')!, 0.08);
    // a fan of five pieces, all inside the paving square's corner and lifted over it
    expect(quads.length).toBe(5);
    for (const q of quads)
      for (let i = 0; i < 12; i += 3) {
        expect(q.p[i]).toBeGreaterThanOrEqual(3 - 1e-6);
        expect(q.p[i + 2]).toBeGreaterThanOrEqual(3 - 1e-6);
        expect(q.p[i]).toBeLessThan(3.5);
        expect(q.p[i + 1]).toBeCloseTo(0.08 + PAVE_CREEP_LIFT, 5);
      }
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
