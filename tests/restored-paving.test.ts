import { describe, expect, it } from 'vitest';
import { PARK, areaMapFor } from '../src/core/Areas';
import { GROUND, OLD_CITY_GEN, createInitialState, groundLayer } from '../src/core/GameState';
import { CHUNK, generateTile } from '../src/core/Generation';
import { onJetty } from '../src/core/OldCityLayout';
import { pavingPlace, pavingStyleAt, placeStyle, restoredPavingStyle, type PavingPlace } from '../src/core/WorldPaving';
import type { TileData } from '../src/core/types';
import { AREA_TYPES } from '../src/data/city';
import { OLD_CITY, REGIONS } from '../src/data/oldcity';
import { DEFAULT_STYLE, GROUND_STYLES, groundStyle } from '../src/data/ground';
import { RESTORED_PAVING } from '../src/data/restoredPaving';
import { Sim } from '../src/gameplay/Sim';
import * as pc from 'playcanvas';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import type { SurfaceStyle } from '../src/rendering/GroundSurface';
import { restoredSurface, setRestoredPaving } from '../src/rendering/SurfaceStyles';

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

  it('suits the place: the market gets slabs, the plaza setts, the park and backstreets the start style', () => {
    const market = REGIONS.find((r) => r.id === 'oldMarket')!;
    const plaza = REGIONS.find((r) => r.id === 'clockPlaza')!;
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, market.landmark.x + 3, market.landmark.z + 3)).toBe('market-slabs');
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, plaza.landmark.x + 3, plaza.landmark.z + 3)).toBe('granite-setts');
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, 8, 1)).toBe(DEFAULT_STYLE.paving); // the north walk
    expect(restoredPavingStyle(SEED, OLD_CITY_GEN, 9, 9)).toBe(DEFAULT_STYLE.paving); // beside the fountain
    const back = tiles.find(({ place }) => place.kind === 'backstreets')!;
    expect(placeStyle(back.place)).toBe(DEFAULT_STYLE.paving);
  });

  it('gives each region a style of its own', () => {
    const styles = REGIONS.map((r) => RESTORED_PAVING.regions[r.id]);
    expect(new Set(styles).size).toBe(REGIONS.length);
    expect(styles).not.toContain(DEFAULT_STYLE.paving);
  });

  it('shows no style the player cannot get: the mainland and the old generator keep the start style for now', () => {
    for (const [type, id] of Object.entries(RESTORED_PAVING.types)) expect(id, type).toBe(DEFAULT_STYLE.paving);
    expect(RESTORED_PAVING.lanes).toBe(DEFAULT_STYLE.paving);
  });

  it('names only paving styles in the catalogue', () => {
    const ids = new Set(GROUND_STYLES.map((s) => s.id));
    const all = [RESTORED_PAVING.parkPlaza, RESTORED_PAVING.parkWalks, RESTORED_PAVING.backstreets, RESTORED_PAVING.lanes, ...Object.values(RESTORED_PAVING.regions), ...Object.values(RESTORED_PAVING.types)];
    for (const id of all) {
      expect(ids.has(id), `${id} is in GROUND_STYLES`).toBe(true);
      expect(groundStyle(id).type, id).toBe('paving');
    }
  });

  it('agrees with the unlocks: a region turns to the start style or the style its own restoration unlocks', () => {
    for (const r of REGIONS) {
      // looked up directly: groundStyle() falls back to the start style for an unknown id, which would pass here
      const id = RESTORED_PAVING.regions[r.id];
      const s = GROUND_STYLES.find((g) => g.id === id);
      expect(s, `${r.id} → ${id} is in GROUND_STYLES`).toBeDefined();
      if (!s || s.id === DEFAULT_STYLE.paving) continue;
      expect(s.unlock, `${r.id} → ${s.id}`).toEqual({ restore: r.id });
    }
    // and every style a region's restoration unlocks is the one that region turns to
    for (const s of GROUND_STYLES) {
      const u = s.unlock as { restore?: string };
      const region = REGIONS.find((r) => r.id === u.restore);
      if (region && s.type === 'paving') expect(RESTORED_PAVING.regions[region.id], s.id).toBe(s.id);
    }
    for (const k of ['parkPlaza', 'parkWalks', 'backstreets'] as const) expect(groundStyle(RESTORED_PAVING[k]).unlock).toEqual({ start: true });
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
    expect(pavingStyleAt(run[0], sim.grid.seed, gen)).toBe('market-slabs');
    // its neighbours were only softened by the restore next door: still worn
    for (const t of run.slice(1)) if (t.ground !== 'restored') expect(pavingStyleAt(t, sim.grid.seed, gen)).toBeUndefined();
    for (const t of run) sim.restoration.complete(t, 'pulse');
    for (const t of run) expect(pavingStyleAt(t, sim.grid.seed, gen)).toBe('market-slabs');
  });

  it('leaves lawn, roads, blocked and laid squares alone (the renderer draws a laid square from its own style)', () => {
    const lawn = { ...squares()[0], feature: 'lawn' as const };
    expect(pavingStyleAt(lawn, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...lawn, feature: 'road' }, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...squares()[0], blocked: true }, sim.grid.seed, gen)).toBeUndefined();
    expect(pavingStyleAt({ ...squares()[0], laid: 'paving', laidStyle: 'cobbles' } as TileData, sim.grid.seed, gen)).toBeUndefined();
  });

  it('feeds the shared surface renderer: a restored market square wears market slabs, as the game wires it', () => {
    setRestoredPaving((t) => pavingStyleAt(t, sim.grid.seed, gen));
    const t = squares()[0];
    expect(t.ground).toBe('restored');
    expect(restoredSurface(t).id).toBe('market-slabs');
    setRestoredPaving(() => undefined);
  });

  it('keeps the jetty as its wooden deck', () => {
    const t = sim.grid.get(GROUND, 8, 46)!;
    expect(onJetty(8, 46)).toBe(true);
    expect(pavingStyleAt({ ...t, ground: 'restored' }, sim.grid.seed, gen)).toBeUndefined();
  });
});

describe('#921 restored paving in the renderer', () => {
  type R = { styleFor(t: TileData | undefined, cached?: boolean): SurfaceStyle | undefined };
  const sim = new Sim(createInitialState(SEED));
  const gen = sim.grid.layer(GROUND)!.gen ?? 1;
  sim.areas.fog = () => 'cleared';
  const r = new ChunkRenderer(sim, new pc.Entity('root', new pc.AppBase({ id: 'restored-paving' } as HTMLCanvasElement)), {} as pc.GraphicsDevice) as unknown as R;
  const market = REGIONS.find((x) => x.id === 'oldMarket')!;
  const open = (): TileData[] => {
    const out: TileData[] = [];
    for (let z = market.landmark.z - 6; z < market.landmark.z + 8; z++)
      for (let x = market.landmark.x - 6; x < market.landmark.x + 8; x++) {
        const t = sim.grid.get(GROUND, x, z);
        if (t && t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp && pavingPlace(sim.grid.seed, gen, x, z).kind === 'region') out.push(t);
      }
    return out;
  };

  it('draws restored market paving in market slabs, dead paving in its worn look, and a laid square in the player’s style', () => {
    setRestoredPaving((t) => pavingStyleAt(t, sim.grid.seed, gen));
    try {
      const [dead, restored, grassed] = open();
      expect(r.styleFor(dead, false)).toBeUndefined();
      sim.restoration.complete(restored, 'pulse');
      expect(r.styleFor(restored, false)?.id).toBe('market-slabs');
      // paving the player lays on open ground in a region whose own paving turns to another style (Elder Grove's
      // turns to stepping stones) wears the player's style
      sim.inventory.add('stone', 10); // laying paving costs Stone (#925)
      const grove = sim.areas.tiles('elderGrove').filter((t) => t.feature !== 'paving' && !t.blocked && sim.areas.areaOf(t) === 'elderGrove');
      const ground = grove.find((t) => !sim.paths.layProblem(DEFAULT_STYLE.paving, GROUND, t.x, t.z));
      expect(ground, `open ground in Elder Grove (${grove.length} squares; first refusal: ${grove[0] && sim.paths.layProblem(DEFAULT_STYLE.paving, GROUND, grove[0].x, grove[0].z)})`).toBeDefined();
      sim.restoration.complete(ground!, 'pulse');
      expect(sim.paths.lay(DEFAULT_STYLE.paving, GROUND, ground!.x, ground!.z)).toBe(true);
      expect([ground!.feature, ground!.ground]).toEqual(['paving', 'restored']);
      expect(restoredPavingStyle(sim.grid.seed, gen, ground!.x, ground!.z)).toBe('stepping-stones');
      expect(r.styleFor(ground!, false)?.id).toBe(DEFAULT_STYLE.paving);
      // grass laid over the market's restored paving is lawn, not market slabs; lifted, the slabs come back
      sim.restoration.complete(grassed, 'pulse');
      expect(sim.paths.lay(DEFAULT_STYLE.grass, GROUND, grassed.x, grassed.z), sim.paths.layProblem(DEFAULT_STYLE.grass, GROUND, grassed.x, grassed.z)).toBe(true);
      expect(r.styleFor(grassed, false)?.id).not.toBe('market-slabs');
      expect(sim.paths.lift(grassed.x, grassed.z)).toBe(true);
      expect(r.styleFor(grassed, false)?.id).toBe('market-slabs');
    } finally {
      setRestoredPaving(() => undefined);
    }
  });
});
