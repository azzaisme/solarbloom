import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { canStep, heightAt, levelY, edgeHeight, rampAt } from '../src/core/Height';
import { ISLAND_GEN as gen } from '../src/core/OldCityLayout';
import { SUMMIT } from '../src/core/IslandRelief';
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
  top: SUMMIT,
  levelHeight: OLD_CITY.levelHeight,
  heightOf: (x: number, z: number) => heightAt(x, z, gen),
};
const down = { x: 0, y: -1, z: 0 };
describe('#1019 high island route', () => {
  it('walks both ways with authored obstacles and gates open, including after chunk regeneration', () => {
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
      // ramp row, crest, flat cliff lip, ramp flank, stair and the saddle crossing
      for (const [x, z, u, v, ok] of [
        [10, -6, 11, -6, true],
        [10, -7, 10, -8, true],
        [51, -64, 50, -64, false],
        [10, -6, 9, -6, false],
        [57, -50, 57, -51, true],
        [38, -47, 39, -47, true],
      ] as const) {
        expect(w.stepOk(GROUND, x, z, u, v)).toBe(ok);
        expect(w.stepOk(GROUND, u, v, x, z)).toBe(ok);
        expect(canStep(x, z, u, v, gen)).toBe(ok);
      }
      const old = sim.grid.get(GROUND, 57, -51);
      sim = new Sim(save.deserialize(save.serialize(sim.state))!);
      expect(sim.grid.get(GROUND, 57, -51)).not.toBe(old);
    }
  });
  it('agrees at the summit, crests, stairs, slopes and saddle before and after loading tiles', () => {
    const sim = pilot(),
      l = sim.grid.layer(GROUND)!;
    expect(heightAt(57, -63, gen) - heightAt(9, 45, gen)).toBe(16);
    expect(heightAt(8, 8)).toBe(1);
    expect(heightAt(8, 8, gen)).toBe(3);
    for (const [x, z] of [
      [57, -63],
      [10, -6],
      [10, -7],
      [57, -51],
      [38, -47],
      [17, -48],
      [24, 10], [24, 11], [24, 12], [31, 13], [31, 14],
      [9, 45],
    ]) {
      for (const f of [0.01, 0.5, 0.99]) {
        const px = x + f,
          pz = z + f;
        const y = sim.grid.surfaceY(GROUND, px, pz);
        const hit = pickLayers([l], { x: px, y: 40, z: pz }, down, terrain)!;
        expect(40 - hit.t).toBeCloseTo(y, 5);
        expect(y).toBeCloseTo(l.origin[1] + l.height + SLAB_TOP + levelY(heightAt(px, pz, gen)), 5);
        const t = sim.grid.get(GROUND, x, z)!;
        if (f === 0.5) expect(sim.grid.tileWorld(t)[1] + SLAB_TOP).toBeCloseTo(y, 5);
        expect(!!t.ramp).toBe(!!rampAt(x, z, gen));
      }
    }
    expect(sim.build.footprintProblem(GROUND, 54, -63, 2, ['polluted'])).toBeUndefined();
    for (const [x, z] of [
      [10, -6],
      [57, -51],
      [10, -8],
    ])
      expect(sim.build.footprintProblem(GROUND, x, z, 2, ['polluted'])).toBe('Needs level ground');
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
            expect(heightAt(x + i + 0.5, z + j + 0.5, gen)).toBe(level);
            expect(rampAt(x + i, z + j, gen)).toBeUndefined();
          }
      }
  });
  it('matches shared edges across chunk boundaries and rejects a bare drop in both directions', () => {
    expect(edgeHeight(10, -16, 0, -1, gen)).toBe(edgeHeight(10, -17, 0, 1, gen));
    expect(canStep(10, -16, 10, -17, gen)).toBe(true);
    expect(canStep(10, -17, 10, -16, gen)).toBe(true);
    expect(canStep(51, -64, 50, -64, gen)).toBe(false);
    expect(canStep(50, -64, 51, -64, gen)).toBe(false);
  });
});
