import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { MaterialId } from '../src/core/types';
import { bannedIn } from '../src/ui/words';
import { TIERS } from '../src/data/salvage';
import { FOUNTAIN_REACH, footprintGap } from '../src/gameplay/FountainSystem';
import { Sim } from '../src/gameplay/Sim';
import { fountainHtml } from '../src/ui/OldCityPanel';

/** A fresh Old City game, with Bloombot standing well away from the fountain. */
function fresh() {
  const sim = new Sim(createInitialState(7));
  const f = sim.areas.landmark(PARK)!;
  sim.bot = { roofId: GROUND, x: f.x - 20, z: f.z - 20 };
  return { sim, f };
}

/** Turns n park squares green. */
function greenPark(sim: Sim, n: number) {
  let k = sim.areas.counts(PARK).restored;
  for (const t of sim.areas.tiles(PARK)) {
    if (k >= n) break;
    if (t.blocked || t.occupantId || t.ground === 'restored') continue;
    t.ground = 'restored';
    t.bloom = 1;
    t.pollution = 0;
    sim.grid.touch(t);
    k++;
  }
}

describe('#958: the fountain prompt reaches all round it', () => {
  it('measures straight to the footprint edge, 0 inside', () => {
    const f = { x: 10, z: 10, size: 2 };
    expect(footprintGap(11, 11, f)).toBe(0);
    expect(footprintGap(9, 11, f)).toBe(1);
    expect(footprintGap(13.5, 11, f)).toBe(1.5);
    expect(footprintGap(11, 8.5, f)).toBe(1.5);
    expect(footprintGap(9, 9, f)).toBeCloseTo(Math.SQRT2);
    expect(footprintGap(13, 13, f)).toBeCloseTo(Math.SQRT2);
  });

  it('offers the fountain from every side and corner within reach, whatever the facing, and not from further off', () => {
    const { sim, f } = fresh();
    const mid = f.size / 2;
    // the middle of each side, one square out (a cell centre next to the footprint is half a square from its edge)
    const sides = [
      [f.x - 0.5, f.z + mid],
      [f.x + f.size + 0.5, f.z + mid],
      [f.x + mid, f.z - 0.5],
      [f.x + mid, f.z + f.size + 0.5],
      [f.x - 1.4, f.z + 0.5], // a step further back on the left
      [f.x + f.size + 1, f.z + f.size + 1], // a corner, off the diagonal
    ];
    for (const [x, z] of sides) {
      const near = sim.fountain.near({ roofId: GROUND, x, z });
      expect(near?.machine.id, `${x},${z}`).toBe(f.id);
      expect(near!.distance).toBeLessThanOrEqual(FOUNTAIN_REACH);
    }
    expect(sim.fountain.near({ roofId: GROUND, x: f.x - FOUNTAIN_REACH - 0.1, z: f.z + mid })).toBeUndefined();
    expect(sim.fountain.near({ roofId: GROUND, x: f.x + f.size + 1.2, z: f.z + f.size + 1.2 })).toBeUndefined();
    expect(sim.fountain.near({ roofId: 'roof:1', x: f.x - 0.5, z: f.z + mid })).toBeUndefined();
  });

  it('the reach is about a square and a half', () => {
    expect(FOUNTAIN_REACH).toBe(1.5);
  });
});

describe('#958: the marker shows while Bloombot carries something the fountain still wants', () => {
  it('no marker with an empty backpack', () => {
    const { sim } = fresh();
    expect(sim.fountain.wantedInPack()).toEqual([]);
    expect(sim.fountain.marked()).toBe(false);
  });

  it('Scrap or Seeds in the backpack mark it while it still wants them, and the mark goes once it does not', () => {
    const { sim, f } = fresh();
    sim.inventory.add('scrap', 3);
    expect(sim.fountain.wantedInPack()).toEqual(['scrap']);
    expect(sim.fountain.marked()).toBe(true);
    sim.inventory.add('seeds', 2);
    expect(sim.fountain.wantedInPack().sort()).toEqual(['scrap', 'seeds']);
    // hand it all in from beside the fountain: the backpack is empty and the mark goes
    sim.bot = { roofId: GROUND, x: f.x - 0.5, z: f.z + 1 };
    sim.fountain.giveAll();
    expect(sim.inventory.count('scrap')).toBe(0);
    expect(sim.inventory.count('seeds')).toBe(0);
    expect(sim.fountain.marked()).toBe(false);
    // all the Scrap it wants handed in: more Scrap in the backpack is no reason to mark it
    const need = TIERS[0].delivery.scrap!;
    sim.state.salvage!.delivered.scrap = need;
    sim.inventory.add('scrap', 5);
    expect(sim.fountain.marked()).toBe(false);
    // …but Seeds it still wants are
    sim.inventory.add('seeds', 1);
    expect(sim.fountain.wantedInPack()).toEqual(['seeds']);
    expect(sim.fountain.marked()).toBe(true);
  });

  it('things in the store, or things it no longer wants, never mark it', () => {
    const { sim } = fresh();
    sim.inventory.addToStore('scrap', 10);
    expect(sim.fountain.marked()).toBe(false);
    for (const m of Object.keys(TIERS[0].delivery) as MaterialId[]) if (m !== ('biomass' as MaterialId)) sim.state.salvage!.delivered[m] = 999;
    sim.inventory.add('scrap', 4);
    expect(sim.fountain.marked()).toBe(false);
  });

  it('no marker once every step of the fountain is done', () => {
    const { sim } = fresh();
    sim.state.salvage!.tier = TIERS.length;
    sim.inventory.add('scrap', 4);
    expect(sim.fountain.marked()).toBe(false);
  });
});

describe('#958: with nothing it wants, the fountain says so in plain words', () => {
  it('a fresh game: nothing to give, so its panel says what it wants and where to find it', () => {
    const { sim, f } = fresh();
    sim.bot = { roofId: GROUND, x: f.x - 0.5, z: f.z + 1 };
    expect(sim.fountain.canGive()).toBe(false);
    const line = sim.fountain.nothingToGive()!;
    expect(line).toBe(`You have nothing the fountain needs yet. It still wants ${TIERS[0].delivery.scrap} Scrap and ${TIERS[0].delivery.seeds} Seeds. Dig in the glinting piles to find them.`);
    expect(bannedIn(line)).toEqual([]);
    const html = fountainHtml(sim);
    expect(html).toContain('class="oc-nothing"');
    expect(html).toContain('data-act="giveAll" disabled');
  });

  it('with something to give there is no such line, and the store at the fountain counts', () => {
    const { sim, f } = fresh();
    sim.bot = { roofId: GROUND, x: f.x - 0.5, z: f.z + 1 };
    sim.inventory.addToStore('seeds', 2);
    expect(sim.fountain.canGive()).toBe(true);
    expect(sim.fountain.nothingToGive()).toBeUndefined();
    expect(fountainHtml(sim)).not.toContain('oc-nothing');
  });

  it('once every material is in, it says what else it waits for: the park round it', () => {
    const { sim, f } = fresh();
    sim.bot = { roofId: GROUND, x: f.x - 0.5, z: f.z + 1 };
    for (const [m, n] of Object.entries(TIERS[0].delivery)) sim.state.salvage!.delivered[m as MaterialId] = n!;
    greenPark(sim, 10);
    const line = sim.fountain.nothingToGive()!;
    expect(line).toContain(`Now turn more of the park green round it: 10 of ${TIERS[0].needs.parkTiles}.`);
    expect(bannedIn(line)).toEqual([]);
  });

  it('the landmark steps say so too, in plain words', () => {
    const { sim, f } = fresh();
    sim.bot = { roofId: GROUND, x: f.x - 0.5, z: f.z + 1 };
    const i = TIERS.findIndex((t) => t.needs.landmarks !== undefined);
    sim.state.salvage!.tier = i;
    for (const [m, n] of Object.entries(TIERS[i].delivery)) sim.state.salvage!.delivered[m as MaterialId] = n!;
    sim.state.salvage!.items = [...(TIERS[i].items ?? [])];
    const line = sim.fountain.nothingToGive()!;
    expect(line).toContain('Now wake more landmarks out in the city');
    expect(bannedIn(line)).toEqual([]);
  });
});
