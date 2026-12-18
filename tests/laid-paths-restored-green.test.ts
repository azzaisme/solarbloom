// Build-view tips follow what is drawn: a restored Keeper patch, courtyard or wall verge shows grass over its paving
// or road (RestoredGround, #1055), so aiming a style there talks about the grass, not the tile under it.
import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { CHUNK } from '../src/core/Hash';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import type { TileData } from '../src/core/types';
import { DEFAULT_STYLE } from '../src/data/ground';
import { OLD_CITY, REGIONS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { courtyard } from '../src/rendering/Courtyards';
import { parkGreen, patchGreen, restoredGreen } from '../src/rendering/RestoredGround';
import { bannedIn } from '../src/ui/words';

const SLABS = DEFAULT_STYLE.paving;
const LAWN = DEFAULT_STYLE.grass;

function island() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  const sim = new Sim(state);
  const peek = (x: number, z: number) => sim.grid.peek(GROUND, x, z);
  /** The open tiles of a region's Keeper patch with this feature. */
  const patch = (id: string, feature: string): TileData[] => {
    const p = REGIONS.find((r) => r.id === id)!.patch;
    const out: TileData[] = [];
    for (let z = p.z; z < p.z + p.d; z++)
      for (let x = p.x; x < p.x + p.w; x++) {
        const t = sim.grid.get(GROUND, x, z);
        if (t && t.feature === feature && !t.blocked && !t.ramp && !t.occupantId) out.push(t);
      }
    return out;
  };
  return { sim, peek, patch };
}

describe('laying ground on restored green', () => {
  it('a path style aimed at a restored patch says the grass stays; before it is restored it is still paving', () => {
    const { sim, peek, patch } = island();
    const t = patch('oldMarket', 'paving')[0];
    expect(t, 'the market square has paving').toBeDefined();
    const why = (what: string) => sim.paths.layProblem(what, GROUND, t.x, t.z);
    t.ground = 'polluted';
    expect(restoredGreen(t, peek)).toBeUndefined();
    expect(why(SLABS)).toBe('This ground is already paved');
    expect(why('road')).toBe('This ground is already paved');
    t.ground = 'restored';
    expect(restoredGreen(t, peek)?.type).toBe('grass');
    expect(why(SLABS)).toBe('This grass stays');
    expect(why('road')).toBe('This grass stays');
    expect(t.feature).toBe('paving'); // only the words changed: the tile is what it was
  });

  it('a road drawn as long grass in a restored patch: a path style says the grass stays, a grass style that grass grows', () => {
    const { sim, peek, patch } = island();
    const t = patch('mastRow', 'road')[0];
    expect(t, 'the tram stop has road tiles').toBeDefined();
    t.ground = 'polluted';
    expect(sim.paths.layProblem(LAWN, GROUND, t.x, t.z)).toBe('The city’s roads stay');
    expect(sim.paths.layProblem(SLABS, GROUND, t.x, t.z)).toBe('This ground is already paved');
    t.ground = 'restored';
    expect(restoredGreen(t, peek)?.type).toBe('grass');
    expect(sim.paths.layProblem(LAWN, GROUND, t.x, t.z)).toBe('Grass already grows here');
    expect(sim.paths.layProblem(SLABS, GROUND, t.x, t.z)).toBe('This grass stays');
  });

  it('a courtyard is only grass once restored: a dead court (drawn as parking or a dead orchard) keeps the paved words', () => {
    const { sim, peek } = island();
    // courtyard() does not look at the ground, so find one by its layout and set the ground by hand
    let court: TileData | undefined;
    const lo = OLD_CITY.min * CHUNK, hi = (OLD_CITY.max + 1) * CHUNK;
    for (let z = lo; z < hi && !court; z++)
      for (let x = lo; x < hi && !court; x++) {
        const t = sim.grid.get(GROUND, x, z);
        if (!t || t.feature !== 'paving' || t.blocked || t.ramp || t.occupantId) continue;
        if (courtyard(t)?.type !== 'grass') continue;
        t.ground = 'restored';
        if (patchGreen(t) || parkGreen(t)) { t.ground = 'polluted'; continue; } // a pure courtyard, not a patch or park
        court = t;
      }
    expect(court, 'a courtyard square on the island').toBeDefined();
    const t = court!;
    for (const g of ['polluted', 'prepared', 'growing'] as const) {
      t.ground = g;
      expect(courtyard(t)?.type, 'courtyard() itself ignores the ground').toBe('grass');
      expect(sim.paths.layProblem(SLABS, GROUND, t.x, t.z), g).toBe('This ground is already paved');
    }
    t.ground = 'restored';
    expect(restoredGreen(t, peek)?.type).toBe('grass');
    expect(sim.paths.layProblem(SLABS, GROUND, t.x, t.z)).toBe('This grass stays');
  });

  it('restored ground that stays stone keeps the paved words, and so does the stepping-stone path through Spire Square', () => {
    const { sim, peek, patch } = island();
    // a restored street square outside every patch, courtyard and verge
    let stone: TileData | undefined;
    const r = REGIONS.find((q) => q.id === 'oldMarket')!;
    for (const road of r.roads) {
      for (let z = road.z; z < road.z + road.d && !stone; z++)
        for (let x = road.x; x < road.x + road.w && !stone; x++) {
          const t = sim.grid.get(GROUND, x, z);
          if (!t || t.blocked || t.ramp || (t.feature !== 'paving' && t.feature !== 'road')) continue;
          t.ground = 'restored';
          if (!restoredGreen(t, peek)) stone = t;
        }
    }
    expect(stone, 'a restored street square that stays paved').toBeDefined();
    expect(sim.paths.layProblem(SLABS, GROUND, stone!.x, stone!.z)).toBe('This ground is already paved');
    const sq = REGIONS.find((q) => q.id === 'spireHeights')!.patch;
    const mid = patch('spireHeights', 'paving').find((t) => t.z === sq.z + Math.floor(sq.d / 2));
    if (mid) {
      mid.ground = 'restored';
      expect(restoredGreen(mid, peek)?.type).toBe('paving');
      expect(sim.paths.layProblem(SLABS, GROUND, mid.x, mid.z)).toBe('This ground is already paved');
    }
  });

  it('nothing is stored for it: a loaded game works the words out from its tiles, and they are plain', () => {
    const { sim, patch } = island();
    const at = patch('oldMarket', 'paving')[0];
    const back = new Sim(JSON.parse(JSON.stringify(sim.state)));
    const t = back.grid.get(GROUND, at.x, at.z)!;
    t.ground = 'restored';
    expect(back.paths.layProblem(SLABS, GROUND, t.x, t.z)).toBe('This grass stays');
    expect(back.state.laid).toBeUndefined();
    for (const s of ['This grass stays', 'Grass already grows here']) expect(bannedIn(s), s).toEqual([]);
  });

  it('the hint after the fountain wakes talks about patches you wake, not green ones (streets can come back as stone)', () => {
    const { sim } = island();
    const hint = sim.advisor.restoreStep();
    if (hint) {
      expect(hint.text).toMatch(/each patch you wake pushes the fog back\.$/);
      expect(hint.text).not.toMatch(/green patch/);
    }
  });
});
