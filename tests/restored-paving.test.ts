import { describe, expect, it } from 'vitest';
import { PARK, areaMapFor } from '../src/core/Areas';
import { GROUND, OLD_CITY_GEN, createInitialState, groundLayer } from '../src/core/GameState';
import { CHUNK, generateTile } from '../src/core/Generation';
import { onJetty } from '../src/core/OldCityLayout';
import { pavingPlace, pavingStyleAt, placeStyle, restoredPavingStyle, type PavingPlace } from '../src/core/WorldPaving';
import type { TileData } from '../src/core/types';
import { AREA_TYPES } from '../src/data/city';
import { OLD_CITY, REGIONS } from '../src/data/oldcity';
import { RESTORED_PAVING } from '../src/data/restoredPaving';
import { Sim } from '../src/gameplay/Sim';

const SEED = 7;
const placeKey = (p: PavingPlace) => (p.kind === 'region' ? `region:${p.region}` : p.kind === 'type' ? `type:${p.type}` : p.kind);

/** Every open paving tile of the Old City (generation 5), and the place each belongs to. */
function oldCityPaving(): { t: TileData; place: PavingPlace }[] {
  const layer = groundLayer(true, OLD_CITY_GEN);
  const out: { t: TileData; place: PavingPlace }[] = [];
  for (let z = OLD_CITY.min * CHUNK; z < (OLD_CITY.max + 1) * CHUNK; z++)
    for (let x = OLD_CITY.min * CHUNK; x < (OLD_CITY.max + 1) * CHUNK; x++) {
      const t = generateTile(SEED, layer, x, z)!;
      if (t.feature !== 'paving' || t.blocked || onJetty(x, z)) continue;
      out.push({ t, place: pavingPlace(SEED, OLD_CITY_GEN, x, z) });
    }
  return out;
}

describe('#921 restored paving: every place has a style', () => {
  const tiles = oldCityPaving();
  const places = new Map<string, number>();
  for (const { place } of tiles) places.set(placeKey(place), (places.get(placeKey(place)) ?? 0) + 1);

  it('finds the park plaza, the park walks, the backstreets and every paved region', () => {
    expect(places.get('parkPlaza')).toBeGreaterThan(10);
    expect(places.get('parkWalks')).toBeGreaterThan(10);
    expect(places.get('backstreets')).toBeGreaterThan(100);
    for (const r of REGIONS.filter((r) => AREA_TYPES[r.type].ground === 'paving')) expect(places.get(`region:${r.id}`), r.id).toBeGreaterThan(20);
  });

  it('gives every paving tile in the Old City a style', () => {
    for (const { t, place } of tiles) {
      const s = placeStyle(place);
      expect(typeof s === 'string' && s.length > 0, `${t.x},${t.z} ${placeKey(place)}`).toBe(true);
    }
  });

  it('has a style for every region, area type and named place in the table', () => {
    for (const r of REGIONS) expect(RESTORED_PAVING.regions[r.id], r.id).toBeTruthy();
    for (const type of Object.keys(AREA_TYPES)) expect(RESTORED_PAVING.types[type as keyof typeof AREA_TYPES], type).toBeTruthy();
    for (const k of ['parkPlaza', 'parkWalks', 'backstreets', 'lanes'] as const) expect(RESTORED_PAVING[k]).toBeTruthy();
  });

  it('suits the place: the market gets slabs, plazas get setts, the park walks get sandstone', () => {
    const market = REGIONS.find((r) => r.id === 'oldMarket')!;
    const plaza = REGIONS.find((r) => r.id === 'clockPlaza')!;
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, market.landmark.x + 3, market.landmark.z + 3)).toBe('sandstone-slabs');
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, plaza.landmark.x + 3, plaza.landmark.z + 3)).toBe('granite-setts');
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, 8, 1)).toBe('sandstone-slabs'); // the north walk
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, 9, 9)).toBe('granite-setts'); // beside the fountain
  });

  it('reads the old generator too: its lanes and its paved areas', () => {
    const map = areaMapFor(SEED, 4);
    const layer = groundLayer(true, 4);
    const seen = new Set<string>();
    for (let cz = -4; cz <= 4; cz++)
      for (let cx = -4; cx <= 4; cx++) {
        if (map.areaOfChunk(cx, cz) === PARK) continue;
        for (let z = cz * CHUNK; z < cz * CHUNK + CHUNK; z++)
          for (let x = cx * CHUNK; x < cx * CHUNK + CHUNK; x++) {
            const t = generateTile(SEED, layer, x, z)!;
            if (t.feature !== 'paving' || t.blocked) continue;
            const p = pavingPlace(SEED, 4, x, z);
            expect(placeStyle(p)).toBeTruthy();
            seen.add(p.kind);
          }
      }
    expect(seen.has('type')).toBe(true);
  });
});

describe('#921 restored paving: the swap follows the restoration', () => {
  const sim = new Sim(createInitialState(SEED));
  const gen = sim.grid.layer(GROUND)!.gen ?? OLD_CITY_GEN;
  const market = REGIONS.find((r) => r.id === 'oldMarket')!;
  /** A run of open market paving squares. */
  const squares = (): TileData[] => {
    const out: TileData[] = [];
    for (let z = market.landmark.z - 6; z < market.landmark.z + 8 && out.length < 6; z++)
      for (let x = market.landmark.x - 6; x < market.landmark.x + 8 && out.length < 6; x++) {
        const t = sim.grid.get(GROUND, x, z);
        if (t && t.feature === 'paving' && !t.blocked && !t.occupantId && pavingPlace(sim.grid.seed, gen, x, z).kind === 'region') out.push(t);
      }
    return out;
  };

  it('keeps dead market paving in its worn look (no clean style)', () => {
    const run = squares();
    expect(run.length).toBe(6);
    for (const t of run) {
      expect(t.ground).not.toBe('restored');
      expect(pavingStyleAt(t, sim.grid.seed, gen)).toBeUndefined();
    }
  });

  it('turns each market square to clean slabs as it is restored, one square at a time', () => {
    const run = squares();
    sim.restoration.complete(run[0], 'pulse');
    expect(pavingStyleAt(run[0], sim.grid.seed, gen)).toBe('sandstone-slabs');
    // its neighbours were only softened by the restore next door: still worn
    for (const t of run.slice(1)) if (t.ground !== 'restored') expect(pavingStyleAt(t, sim.grid.seed, gen)).toBeUndefined();
    for (const t of run) sim.restoration.complete(t, 'pulse');
    for (const t of run) expect(pavingStyleAt(t, sim.grid.seed, gen)).toBe('sandstone-slabs');
  });

  it('leaves lawn, roads and blocked squares alone, and a laid square keeps its own style', () => {
    const lawn = { ...squares()[0], feature: 'lawn' as const };
    expect(pavingStyleAt(lawn, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...lawn, feature: 'road' }, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...squares()[0], blocked: true }, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...squares()[0], laid: 'footpath', laidStyle: 'cobbles' } as TileData, sim.grid.seed, gen)).toBe('cobbles');
  });

  it('keeps the jetty as its wooden deck', () => {
    const t = sim.grid.get(GROUND, 8, 46)!;
    expect(onJetty(8, 46)).toBe(true);
    expect(pavingStyleAt({ ...t, ground: 'restored' }, sim.grid.seed, gen)).toBeUndefined();
  });
});
