import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { canStep, heightAt, hillCorners, levelY, onHill, rampAt } from '../src/core/Height';
import { ISLAND_GEN as gen } from '../src/core/OldCityLayout';
import { pickLayers, SLAB_TOP } from '../src/core/Picking';
import type { LayerData } from '../src/core/types';
import { REGIONS, OLD_CITY } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { openIsland } from './helpers';

function pilot() {
  const state = createInitialState(7);
  state.layers[0].gen = gen;
  return openIsland(new Sim(state));
}
const terrain = {
  top: 16,
  levelHeight: OLD_CITY.levelHeight,
  heightOf: (x: number, z: number) => heightAt(x, z, gen),
};
const down = { x: 0, y: -1, z: 0 };
/** every pair of neighbouring hill squares, eastward and southward */
function pairs(visit: (x: number, z: number, u: number, v: number) => void) {
  for (let z = -90; z < 105; z++)
    for (let x = -90; x < 100; x++)
      for (const [u, v] of [
        [x + 1, z],
        [x, z + 1],
      ])
        if (onHill(x, z, gen) && onHill(u, v, gen)) visit(x, z, u, v);
}
describe('the island is hills, with a few cliffs', () => {
  it('walks from the landing to the observatory and back, including after chunk regeneration', () => {
    let sim = pilot();
    const save = new SaveService(undefined);
    for (let pass = 0; pass < 2; pass++) {
      const w = new Walker(sim);
      for (const [x, z, u, v] of [
        [9, 45, 57, -63],
        [57, -63, 9, 45],
      ]) {
        const result = w.pathOrNearest(GROUND, x + 0.5, z + 0.5, (a, b) => a === u && b === v, { x: u, z: v }, 20000);
        expect(result.reached).toBe(true);
        for (const p of result.path) expect(w.fits(GROUND, p.x, p.z)).toBe(true);
      }
      // up a slope, then a cliff from both sides
      for (const [x, z, u, v, ok] of [
        [10, -20, 10, -21, true],
        [61, -39, 62, -39, false],
        [4, -35, 5, -35, false],
      ] as const) {
        expect(w.stepOk(GROUND, x, z, u, v)).toBe(ok);
        expect(w.stepOk(GROUND, u, v, x, z)).toBe(ok);
        expect(canStep(x, z, u, v, gen)).toBe(ok);
      }
      const old = sim.grid.get(GROUND, 57, -51);
      sim = new Sim(save.deserialize(save.serialize(sim.state))!);
      expect(sim.grid.get(GROUND, 57, -51)).not.toBe(old);
    }
  }, 20000);
  it('picks, walks and builds on one and the same surface', () => {
    const sim = pilot(),
      l = sim.grid.layer(GROUND)!;
    expect(heightAt(57, -63, gen) - heightAt(9, 45, gen)).toBeGreaterThan(9.5);
    expect(heightAt(8, 8)).toBe(1);
    expect(heightAt(8, 8, gen)).toBe(3);
    for (const [x, z] of [
      [57, -63],
      [10, -6],
      [10, -20],
      [57, -51],
      [38, -47],
      [-50, 13],
      [24, 11],
      [31, 14],
      [9, 45],
    ])
      for (const f of [0.01, 0.5, 0.99]) {
        const px = x + f,
          pz = z + f;
        const y = sim.grid.surfaceY(GROUND, px, pz);
        const hit = pickLayers([l], { x: px, y: 40, z: pz }, down, terrain)!;
        expect(40 - hit.t).toBeCloseTo(y, 5);
        expect(y).toBeCloseTo(l.origin[1] + l.height + SLAB_TOP + levelY(heightAt(px, pz, gen)), 5);
        const t = sim.grid.get(GROUND, x, z)!;
        if (f === 0.5) expect(sim.grid.tileWorld(t)[1] + SLAB_TOP).toBeCloseTo(y, 5);
        expect(t.ramp).toBeUndefined();
      }
    expect(sim.build.footprintProblem(GROUND, 4, -35, 2, ['polluted'])).toBe('Needs level ground');
  });
  it('picks the nearest surface above and below a bounded deck and above an occluded roof', () => {
    const sim = pilot(),
      l = sim.grid.layer(GROUND)!;
    const deck: LayerData = {
      ...l,
      kind: 'raised',
      id: 'deck',
      origin: [38, 0, -48],
      width: 2,
      depth: 2,
      height: sim.grid.surfaceY(GROUND, 38, -48) + 3,
    };
    const pick = (y: number) => pickLayers([l, deck], { x: 38.5, y, z: -47.5 }, down, terrain)?.layerId;
    expect(pick(40)).toBe('deck');
    expect(pick(deck.height - 1)).toBe(GROUND);
    deck.height -= 5;
    expect(pick(40)).toBe(GROUND);
  });
  it('keeps every landmark and seam on a flat pad', () => {
    for (const r of REGIONS)
      for (const { x, z } of [r.landmark, r.seam]) {
        const level = heightAt(x + 0.5, z + 0.5, gen);
        for (const i of [0, 1])
          for (const j of [0, 1]) {
            expect(heightAt(x + i + 0.5, z + j + 0.5, gen)).toBeCloseTo(level, 5);
            expect(rampAt(x + i, z + j, gen)).toBeUndefined();
          }
      }
  });
  it('has no step between squares that can be walked, and lets nothing up or down a cliff', () => {
    let slopes = 0,
      cliffs = 0;
    pairs((x, z, u, v) => {
      const a = hillCorners(x, z),
        b = hillCorners(u, v);
      const walk = canStep(x, z, u, v, gen);
      expect(canStep(u, v, x, z, gen)).toBe(walk);
      // corners run north-west, north-east, south-east, south-west
      const gap = u > x ? [a[1] - b[0], a[2] - b[3]] : [a[3] - b[0], a[2] - b[1]];
      if (walk) {
        // level ground meets a slope with a kerb of less than half a level at the very most
        if (Math.max(...gap.map(Math.abs)) > 0.96) throw new Error(`a step at ${x},${z} -> ${u},${v}: ${gap}`);
        slopes++;
      } else cliffs++;
    });
    expect(slopes).toBeGreaterThan(45000);
    expect(cliffs).toBeGreaterThan(80);
    expect(cliffs).toBeLessThan(900);
  });
});
