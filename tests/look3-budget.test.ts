import { describe, expect, it } from 'vitest';
import { treeGeo, SPECIES, type TreeGeo } from '../src/rendering/TreeGen';
import { trailingLeavesGeo, petalDriftGeo, brambleGeo, gardenSprayGeo, wisteriaGeo, railGarlandGeo, bannerGeo, flowerGeo, FLOWER_SPECIES, grassGeo, turfGeo, vineGeo } from '../src/rendering/Flora';
import { shrubGeo } from '../src/rendering/TreeGen';
import { clutterGeo, pavingGeo, railGeo, PAVING_LAYOUTS } from '../src/rendering/Props';
import { areaEdges, flowerDrifts, grassTufts, paving, thrivingExtras, type DressCtx } from '../src/rendering/Surfaces';
import { parkFenceGap } from '../src/core/ParkFence';
import { CHUNK } from '../src/core/Hash';
import type { TileData } from '../src/core/types';


/**
 * Look 3.17 (#144): triangle budgets for the new detail, checked without a browser. Each template is pure
 * geometry, so its cost is exact; a tile's cost is what the surface builders stamp for it. The chunk budget in
 * test:perf:browser (heaviest chunk ≤ 450k, the desktop target) is roughly 256 tiles × these per-tile numbers plus trees.
 */
const tile = (x: number, z: number, bloom: number, feature = 'lawn'): TileData =>
  ({ id: `0:${x}:${z}`, roofId: '0', x, z, ground: 'restored', bloom, variant: x * 31 + z * 17, blocked: false, pollution: 0, feature }) as unknown as TileData;

function dress(lod: 0 | 1 | 2, dens: number) {
  let tris = 0;
  const geo = (g: TreeGeo) => (tris += g.tris);
  const c: DressCtx = {
    b: { grey: 0, add: () => (tris += 12), addGeo: geo, quad: () => (tris += 2) },
    fb: { add: geo },
    dens,
    lod,
    area: 'park',
    areaType: 'park',
    level: 4,
    // neighbours: paving to the east, so one edge carries a drift
    peek: (x, z) => tile(x, z, 3, x % 3 === 0 ? 'paving' : 'lawn'),
    areaAt: () => 'park',
  };
  return { c, count: () => tris };
}

describe('Look 3 detail budget', () => {
  it('trees: a few big leaves far, branches and leaves at normal zoom, more leaves close up', () => {
    console.log('shrub triangles', [0, 1, 2].map((l) => shrubGeo(1, l as 0).tris).join(' '));
    for (const sp of SPECIES) {
      const far = treeGeo(sp, 3, 1, 0).tris;
      const normal = treeGeo(sp, 3, 1, 1).tris;
      const near = treeGeo(sp, 3, 1, 2).tris;
      const close = treeGeo(sp, 3, 1, 3).tris;
      console.log(sp, 'triangles', far, normal, near, close);
      expect(far, `${sp} far`).toBeLessThanOrEqual(260);
      // Phase 6 (desktop target): real leaves on twigs cost more than lumpy clumps did (3200 / 5000 / 8000 before)
      expect(normal, `${sp} normal`).toBeLessThanOrEqual(4500);
      expect(near, `${sp} near`).toBeLessThanOrEqual(8500);
      expect(close, `${sp} super close`).toBeLessThanOrEqual(11000);
    }
  });

  it('keeps wind weights separate from leaf flags at every flower and grass detail level', () => {
    for (const lod of [0, 1, 2] as const) {
      for (let variant = 0; variant < 4; variant++) {
        const plants = FLOWER_SPECIES.map((sp) => flowerGeo(sp, variant, true, variant, lod));
        const grass = grassGeo(3, variant, lod);
        expect(grass.tris).toBe([10, 22, 32][lod]);
        for (const g of [...plants, grass]) {
          expect(g.nrm.every(Number.isFinite)).toBe(true);
          expect(g.pos.every((v, i) => Number.isFinite(v) && (i % 4 !== 3 || (v >= 0 && v < 1.99)))).toBe(true);
          expect(g.idx.every((i) => i < g.pos.length / 4)).toBe(true);
        }
      }
    }
  });

  it('keeps the park sun rail inside its footprint at both distances, even when broken', () => {
    for (const lod of [0, 1] as const) for (const variant of [-1, 0]) {
      for (const [alive, broken] of [[true, false], [false, false], [false, true]]) {
        const g = railGeo('balustrade', alive, variant, broken, lod);
        expect(g.tris).toBeLessThanOrEqual(lod ? 600 : 240);
        expect(g.nrm.every(Number.isFinite)).toBe(true);
        expect(g.idx.every(i => i < g.pos.length / 4)).toBe(true);
        expect(g.pos.every((v, i) => {
          switch (i % 4) {
            case 0: return v >= 0 && v <= 1;
            case 1: return v >= 0 && v <= 0.335001;
            case 2: return Math.abs(v) <= 0.060001;
            default: return v === 0;
          }
        })).toBe(true);
      }
      expect(railGarlandGeo(4, variant).tris).toBeLessThanOrEqual(700);
    }
  });

  it('leaves all park gates and the beach stairs free of railings and their dressing', () => {
    let gaps = 0;
    for (let i = 0; i < CHUNK; i++) {
      for (const [x, z, nx, nz] of [[0, i, -1, i], [CHUNK - 1, i, CHUNK, i], [i, 0, i, -1], [i, CHUNK - 1, i, CHUNK]]) {
        const { c, count } = dress(2, 1);
        c.areaAt = (a, b) => a === nx && b === nz ? 'outside' : 'park';
        areaEdges(c, tile(x, z, 3), 0);
        const gap = parkFenceGap(nx, nz);
        if (gap) gaps++;
        expect(count() === 0).toBe(gap);
      }
    }
    expect(gaps).toBeGreaterThan(0);
  });

  it('small templates stay small', () => {
    for (const sp of FLOWER_SPECIES) expect(flowerGeo(sp, 0, true, 0, 1).tris, sp).toBeLessThanOrEqual(420);
    expect(grassGeo(3, 0, 2).tris).toBeLessThanOrEqual(40);
    expect(turfGeo(3, 0, 2).tris).toBeLessThanOrEqual(200);
    expect(turfGeo(3, 0, 1).tris).toBeLessThanOrEqual(110);
    expect(vineGeo(4, 1.5, 0, 1).tris).toBeLessThanOrEqual(700);
    expect(bannerGeo('pole', true, 0, 1).tris).toBeLessThanOrEqual(280);
    for (let l = 0; l < PAVING_LAYOUTS; l++) {
      expect(pavingGeo(l, 0, false, ['#999999'], 1).tris).toBeLessThanOrEqual(420);
      expect(pavingGeo(l, 0, false, ['#999999'], 0).tris).toBeLessThanOrEqual(60);
    }
    expect(railGeo('balustrade', true, 0, false, 1).tris).toBeLessThanOrEqual(600);
    expect(clutterGeo('ac', true, 0, 1).tris).toBeLessThanOrEqual(700);
  });

  it('a lush lawn tile (no tree) stays within budget at near and mid zoom, High tier', () => {
    const run = (lod: 0 | 1 | 2, dens: number) => {
      const { c, count } = dress(lod, dens);
      let worst = 0;
      let sum = 0;
      for (let i = 0; i < 40; i++) {
        const before = count();
        const t = tile(i * 7 + 1, i * 3 + 2, 3);
        grassTufts(c, t, 3, t.x + 0.5, t.z + 0.5, 0.08);
        flowerDrifts(c, t, 3, t.x + 0.5, t.z + 0.5, 0.08);
        thrivingExtras(c, t, t.x + 0.5, t.z + 0.5, 0.08);
        worst = Math.max(worst, count() - before);
        sum += count() - before;
      }
      return { worst, mean: sum / 40 };
    };
    const near = run(2, 1);
    const mid = run(1, 0.6);
    console.log('lush lawn tile triangles', JSON.stringify({ near, mid }));
    // near zoom shows only a few chunks; flower clumps on leafy mounds (owner review, Look 3.5) raised these
    // Phase 6 (desktop target, phones no longer a gate): dense mixed flower beds and stem-and-leaf shrubs raised
    // these from 3000 / 1950 / 900 / 650. Medium and Low thin them out through `dens`.
    expect(near.worst, 'near worst').toBeLessThanOrEqual(4400);
    expect(near.mean, 'near mean').toBeLessThanOrEqual(2800);
    expect(mid.worst, 'mid worst').toBeLessThanOrEqual(1500); // a tile between two paths carries two solid beds
    expect(mid.mean, 'mid mean').toBeLessThanOrEqual(900);
  });

  it('paving tiles at negative city coordinates build (variants from world coordinates go negative)', () => {
    const { c, count } = dress(2, 1);
    paving(c, tile(-37, -5, 3, 'paving'), true, -36.5, -4.5, 0);
    // dead paving too, every variant (palette lists differ in length since Look 2 took them over)
    const seen: string[] = [];
    const probe: DressCtx = { ...c, lod: 0, b: { ...c.b, add: (_t, hex) => void seen.push(hex) } };
    for (let v = -7; v < 7; v++) paving(probe, { ...tile(-3, v, 0, 'paving'), ground: 'polluted', variant: v } as TileData, false, -2.5, v + 0.5, 0);
    expect(seen.every((h) => typeof h === 'string')).toBe(true);
    expect(count()).toBeGreaterThan(0);
    expect(bannerGeo('pole', true, -41, 1).tris).toBeGreaterThan(0);
    expect(railGeo('pipe', false, -3, true, 1).tris).toBeGreaterThan(0);
    expect(vineGeo(0, 0.3, -7, 1).tris).toBeGreaterThan(0);
  });
});

it('keeps the park sprays low and the hanging flowers anchored to the beams', () => {
  for (let v = 0; v < 8; v++) {
    const spray = gardenSprayGeo(v);
    const vine = wisteriaGeo(v);
    expect(spray.tris).toBeLessThan(350);
    expect(vine.tris).toBeLessThan(250);
    expect(brambleGeo(v).tris).toBeLessThan(400);
    expect(gardenSprayGeo(v - 8)).toBe(spray);
    expect(wisteriaGeo(v - 4)).toBe(vine);
    expect(spray.height).toBeLessThan(0.3);
    const ys = vine.pos.filter((_, i) => i % 4 === 1);
    expect(Math.max(...ys)).toBeLessThan(0.01);
    expect(Math.min(...ys)).toBeLessThan(-0.4);
    expect(Math.min(...ys)).toBeGreaterThan(-0.6);
    expect(vine.pos[3]).toBe(0);
  }
});

it('keeps fallen petals inside the walk and still in the wind', () => {
  for (let i = 0; i < 8; i++) {
    const { pos, tris } = petalDriftGeo(i);
    expect(tris).toBeLessThanOrEqual(60);
    for (let j = 0; j < pos.length; j += 4) {
      expect(Math.max(Math.abs(pos[j]), Math.abs(pos[j + 2]))).toBeLessThan(0.45);
      expect(pos[j + 3]).toBe(0);
    }
  }
});

it('keeps leafy runners attached, double sided and within the park foliage budget', () => {
  for (let v = 0; v < 12; v++) {
    const g = trailingLeavesGeo(v);
    expect(trailingLeavesGeo(v - 12)).toBe(g);
    expect(g.tris).toBeLessThanOrEqual(330);
    expect(g.nrm.every(Number.isFinite)).toBe(true);
    const ys = g.pos.filter((_, i) => i % 4 === 1);
    const flex = g.pos.filter((_, i) => i % 4 === 3);
    expect(Math.min(...ys)).toBeLessThan(-0.24);
    expect(Math.min(...ys)).toBeGreaterThan(-0.7);
    expect(Math.max(...ys)).toBeLessThan(0.2);
    expect(Math.min(...flex)).toBe(0);
    expect(Math.max(...flex)).toBeGreaterThan(0.4);
    const faces = new Set<string>();
    let pairs = 0;
    for (let i = 0; i < g.idx.length; i += 3) {
      const [a, b, c] = g.idx.subarray(i, i + 3);
      if (faces.has([c, b, a].join())) pairs++;
      faces.add([a, b, c].join());
    }
    expect(pairs).toBeGreaterThanOrEqual(22 * 6);
  }
});

it('builds open brambles from leafy stems and varies blade height across the turf', () => {
  for (let v = 0; v < 8; v++) {
    const hedge = brambleGeo(v);
    expect(hedge.nrm.every(Number.isFinite)).toBe(true);
    expect(hedge.pos.filter((f, i) => i % 4 === 3 && f === 0).length).toBeGreaterThanOrEqual(6);
    expect(hedge.height).toBeGreaterThan(0.24);
    for (let stage = 1; stage <= 4; stage++) {
      const turf = turfGeo(stage, v, 2);
      const tips = turf.pos.filter((_, i) => i % 4 === 1 && turf.pos[i + 2] > 0);
      expect(tips.length).toBe(100);
      expect(Math.max(...tips)).toBeGreaterThan(2 * Math.min(...tips));
      expect(Math.max(...tips)).toBeLessThan(0.2);
    }
  }
});
