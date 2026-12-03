import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { GameState, TileData } from '../src/core/types';
import { DEFAULT_STYLE, GROUND_STYLES, groundStyle, groundTextures, KEEPER_UNLOCK_STEPS, variantAt, type GroundStyle } from '../src/data/ground';
import { buildItem, buildItems } from '../src/ui/BuildCatalog';
import { THUMB_FILES } from '../src/ui/GroundThumbs';
import { FRIENDSHIP } from '../src/data/keepers';
import { AREA_TYPES } from '../src/data/city';
import { KEEPERS, REGIONS } from '../src/data/oldcity';
import { rowDirs } from '../src/core/BuildShape';
import { laidName, migrateLaidKey, type LaidCost } from '../src/gameplay/LaidPaths';
import { Sim } from '../src/gameplay/Sim';
import { treeSpot, treeWorldOf } from '../src/rendering/TreePlacement';
import { bannedIn } from '../src/ui/words';
import { PAD, makeSim } from './helpers';

const SLABS = DEFAULT_STYLE.paving;
const LAWN = DEFAULT_STYLE.grass;
const GRAVEL = DEFAULT_STYLE.sand;
const SOIL = DEFAULT_STYLE.soil;

/** The park, cleared; and its open lawn squares (nothing on them, not a pond, not a slope). */
function park() {
  const sim = new Sim(createInitialState(7));
  sim.areas.clear(PARK, true);
  // #925: paving and gravel cost Stone, farm soil Compost (1 for every 4 squares)
  sim.inventory.add('stone', 40);
  sim.inventory.add('sand', 40);
  sim.inventory.add('compost', 40);
  const lawn = sim.areas.tiles(PARK).filter((t) => !sim.paths.layProblem(SLABS, GROUND, t.x, t.z));
  return { sim, lawn };
}
const feature = (t: TileData) => t.feature ?? 'lawn';

/** A second paving style, added for a test and taken out again. */
function withStyle<T>(s: GroundStyle, fn: () => T): T {
  GROUND_STYLES.push(s);
  try {
    return fn();
  } finally {
    GROUND_STYLES.splice(GROUND_STYLES.indexOf(s), 1);
  }
}
const cobbles: GroundStyle = { id: 'test-cobbles', type: 'paving', name: 'Test cobbles', textures: [], scale: 2, edge: 'kerb', mapColour: '#777777', unlock: { start: true } };

/** Ground Bloombot lays in build mode (gameplay/LaidPaths): each type in its styles, and roads. */
describe('laid ground', () => {
  it('each type turns open ground into its own feature and carries its style; a road is a road; #925: what they cost', () => {
    const { sim, lawn } = park();
    expect(lawn.length).toBeGreaterThan(10);
    const [a, b, c, d] = lawn;
    const pack = JSON.stringify(sim.state.salvage!.pack);
    expect(sim.paths.lay(SLABS, GROUND, a.x, a.z)).toBe(true);
    expect(sim.paths.lay('road', GROUND, b.x, b.z)).toBe(true);
    expect(sim.paths.lay(GRAVEL, GROUND, c.x, c.z)).toBe(true);
    expect(sim.paths.lay(SOIL, GROUND, d.x, d.z)).toBe(true);
    expect([a.feature, a.laid, a.laidStyle]).toEqual(['paving', 'paving', SLABS]);
    expect([b.feature, b.laid, b.laidStyle]).toEqual(['road', 'road', undefined]);
    expect([c.feature, c.laid, c.laidStyle]).toEqual(['sand', 'sand', GRAVEL]);
    expect([d.feature, d.laid, d.laidStyle]).toEqual(['clay', 'soil', SOIL]);
    expect([sim.paths.kindAt(a.x, a.z), sim.paths.kindAt(b.x, b.z)]).toEqual(['paving', 'road']);
    expect([sim.paths.styleAt(a.x, a.z), sim.paths.styleAt(b.x, b.z), sim.paths.styleAt(c.x, c.z)]).toEqual([SLABS, undefined, GRAVEL]);
    expect([sim.paths.count(), sim.paths.count('road'), sim.paths.count('soil')]).toEqual([4, 1, 1]);
    // slabs and gravel share one Stone total (2 squares: 1 Stone); soil took 1 Compost; the road nothing
    expect(['stone', 'sand', 'compost'].map((m) => sim.inventory.count(m as 'stone'))).toEqual([39, 40, 39]);
    expect(Object.keys(sim.state.salvage!.pack).sort()).toEqual(Object.keys(JSON.parse(pack)).sort());
  });

  it('laying another style or a road over a laid path swaps it; the same style again is refused', () => {
    const { sim, lawn } = park();
    const t = lawn[0];
    sim.paths.lay(SLABS, GROUND, t.x, t.z);
    expect(sim.paths.layProblem(SLABS, GROUND, t.x, t.z)).toBe('Already laid here');
    expect(sim.paths.lay(GRAVEL, GROUND, t.x, t.z)).toBe(true);
    expect([t.feature, t.laidStyle]).toEqual(['sand', GRAVEL]);
    expect(sim.paths.lay('road', GROUND, t.x, t.z)).toBe(true);
    expect([t.feature, sim.paths.count('paving'), sim.paths.count('sand'), sim.paths.count('road'), t.laidStyle]).toEqual(['road', 0, 0, 1, undefined]);
    expect(sim.state.laid).toEqual({ road: [`${t.x},${t.z}`] });
    withStyle(cobbles, () => {
      expect(sim.paths.lay(cobbles.id, GROUND, t.x, t.z)).toBe(true);
      expect([t.feature, t.laid, t.laidStyle]).toEqual(['paving', 'paving', cobbles.id]);
    });
  });

  it('lifting gives back the ground the seed made, and an empty list leaves the save', () => {
    const { sim, lawn } = park();
    const t = lawn[3];
    const was = feature(t);
    sim.paths.lay(SOIL, GROUND, t.x, t.z);
    expect(sim.paths.lift(t.x, t.z)).toBe(true);
    expect([feature(t), t.laid, t.laidStyle]).toEqual([was, undefined, undefined]);
    expect(sim.state.laid).toBeUndefined();
    expect(sim.paths.lift(t.x, t.z)).toBe(false);
  });

  it('says why it cannot go somewhere, in plain words', () => {
    const { sim, lawn } = park();
    const tiles = sim.areas.tiles(PARK);
    const water = tiles.find((t) => t.feature === 'water')!;
    const paved = tiles.find((t) => (t.feature === 'paving' || t.feature === 'road') && !t.blocked)!;
    const blocked = tiles.find((t) => t.blocked && t.feature !== 'water' && t.feature !== 'paving' && t.feature !== 'road')!;
    const why = (t: TileData) => sim.paths.layProblem('road', GROUND, t.x, t.z);
    expect(why(water)).toBe('Not in the water');
    expect(why(paved)).toBe('This ground is already paved');
    expect(sim.paths.layProblem(GRAVEL, GROUND, paved.x, paved.z)).toBe('This ground is already paved');
    expect(why(blocked)).toBe('Something is in the way');
    const busy = lawn[5];
    busy.occupantId = 'm1';
    expect(why(busy)).toBe('Something stands here');
    busy.occupantId = undefined;
    // roofs and rooms keep their floors
    const roof = makeSim();
    expect(roof.paths.layProblem(SLABS, PAD, 4, 4)).toBe('Only on the ground');
    const said = [why(water), why(paved), why(blocked), 'Something stands here', 'Only on the ground', 'Already laid here', 'Not on steps or a slope', 'That’s a Keeper’s pond', 'Not under the fog', ...GROUND_STYLES.map((s) => laidName(s.id))];
    for (const s of said) expect(bannedIn(s!), s).toEqual([]);
    // a refused lay changes nothing and tells the player
    let heard = '';
    sim.bus.on('action.failed', (e) => (heard = e.reason));
    expect(sim.paths.lay('road', GROUND, water.x, water.z)).toBe(false);
    expect(heard).toBe('Not in the water');
    expect(sim.paths.count()).toBe(0);
    // an id that isn't in the catalogue is refused, never laid as the paving it would fall back to
    for (const old of ['footpath', 'grass', 'no-such-style']) expect(sim.paths.layProblem(old, GROUND, lawn[1].x, lawn[1].z)).toBe('That can’t be laid');
    expect(bannedIn('That can’t be laid')).toEqual([]);
  });

  it('is saved by style, sparsely and sorted, and a loaded game has its ground back', () => {
    const { sim, lawn } = park();
    const [a, b, c, d] = lawn;
    sim.paths.lay(SLABS, GROUND, b.x, b.z);
    sim.paths.lay(SLABS, GROUND, a.x, a.z);
    sim.paths.lay('road', GROUND, c.x, c.z);
    sim.paths.lay(SOIL, GROUND, d.x, d.z);
    const saved = JSON.parse(JSON.stringify(sim.state)) as GameState;
    expect(Object.keys(saved.laid!)).toEqual([SOIL, SLABS, 'road'].sort());
    expect(saved.laid![SLABS]).toEqual([`${a.x},${a.z}`, `${b.x},${b.z}`].sort());
    const back = new Sim(saved);
    expect(back.paths.count()).toBe(4);
    expect(back.grid.get(GROUND, a.x, a.z)!.feature).toBe('paving');
    expect(back.grid.get(GROUND, a.x, a.z)!.laidStyle).toBe(SLABS);
    expect(back.grid.get(GROUND, d.x, d.z)!.laid).toBe('soil');
    expect(back.grid.get(GROUND, c.x, c.z)!.laid).toBe('road');
    expect(JSON.stringify(back.state.laid)).toBe(JSON.stringify(saved.laid));
    // lifted after loading: still the seed's ground
    back.paths.lift(c.x, c.z);
    expect(feature(back.grid.get(GROUND, c.x, c.z)!)).toBe(feature(new Sim(createInitialState(7)).grid.get(GROUND, c.x, c.z)!));
  });

  it('no tree grows through laid paving, and one may again once it is lifted', () => {
    const { sim } = park();
    const w = treeWorldOf(sim);
    const t = sim.areas.tiles(PARK).find((q) => treeSpot(q, 'park', w) && !sim.paths.layProblem(SLABS, GROUND, q.x, q.z));
    if (!t) return; // (every tree spot in this park is taken by something else)
    sim.paths.lay(SLABS, GROUND, t.x, t.z);
    expect(treeSpot(t, 'park', w)).toBeUndefined();
    sim.paths.lift(t.x, t.z);
    expect(treeSpot(t, 'park', w)).toBeDefined();
  });

  it('grass turns paving into lawn (a market floor, a plaza), and lifting it brings the paving back', () => {
    const { sim, lawn } = park();
    const tiles = sim.areas.tiles(PARK);
    const paved = tiles.find((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp)!;
    const why = (t: TileData) => sim.paths.layProblem(LAWN, GROUND, t.x, t.z);
    expect(why(paved)).toBeUndefined();
    expect(why(lawn[0])).toBe('Grass already grows here');
    const road = tiles.find((t) => t.feature === 'road' && !t.blocked);
    if (road) expect(why(road)).toBe('The city’s roads stay');
    expect(sim.paths.lay(LAWN, GROUND, paved.x, paved.z)).toBe(true);
    expect([paved.feature, paved.laid, paved.laidStyle]).toEqual(['lawn', 'grass', LAWN]);
    expect(sim.paths.onPath(paved.x + 0.5, paved.z + 0.5)).toBe(false); // grass is no path to sprint along
    // it is lawn like any other: a dead square can be pulsed green
    paved.ground = 'polluted';
    expect(sim.restoration.isEligible(paved)).toBe(true);
    // a path over it, or grass over a laid path: lift first (the text follows the styles' names, so it survives renames)
    const liftLawn = `Lift the ${groundStyle(LAWN).name.toLowerCase()} first`;
    const liftSlabs = `Lift the ${groundStyle(SLABS).name.toLowerCase()} first`;
    expect(sim.paths.layProblem(SLABS, GROUND, paved.x, paved.z)).toBe(liftLawn);
    sim.paths.lay(SLABS, GROUND, lawn[0].x, lawn[0].z);
    expect(why(lawn[0])).toBe(liftSlabs);
    // saved and loaded
    const back = new Sim(JSON.parse(JSON.stringify(sim.state)) as GameState);
    expect(back.state.laid![LAWN]).toEqual([`${paved.x},${paved.z}`]);
    expect(back.grid.get(GROUND, paved.x, paved.z)!.feature).toBe('lawn');
    expect(sim.paths.lift(paved.x, paved.z)).toBe(true);
    expect([paved.feature, paved.laid]).toEqual(['paving', undefined]);
    for (const s of ['Grass already grows here', 'The city’s roads stay', 'Not on the jetty', liftLawn, liftSlabs]) expect(bannedIn(s), s).toEqual([]);
  });

  it('knows when Bloombot stands on a path (paving, gravel or a road: sprinting there costs less charge)', () => {
    const { sim, lawn } = park();
    const [t, u, v] = lawn;
    expect(sim.paths.onPath(t.x + 0.5, t.z + 0.5)).toBe(false);
    sim.paths.lay(SLABS, GROUND, t.x, t.z);
    sim.paths.lay(GRAVEL, GROUND, u.x, u.z);
    sim.paths.lay(SOIL, GROUND, v.x, v.z);
    expect(sim.paths.onPath(t.x + 0.2, t.z + 0.9)).toBe(true);
    expect(sim.paths.onPath(u.x + 0.5, u.z + 0.5)).toBe(true);
    expect(sim.paths.onPath(v.x + 0.5, v.z + 0.5)).toBe(false); // farm soil is no path
  });
});

/** #915: saves from before ground styles. */
describe('old saves', () => {
  it('a footpath becomes the default paving, grass the default lawn; roads stay', () => {
    expect([migrateLaidKey('footpath'), migrateLaidKey('grass'), migrateLaidKey('road')]).toEqual([SLABS, LAWN, 'road']);
    expect(migrateLaidKey(GRAVEL)).toBe(GRAVEL);
    // a style this build doesn't know (a save from a newer build) keeps its id
    expect(migrateLaidKey('a-style-from-a-newer-build')).toBe('a-style-from-a-newer-build');
  });

  it('a style this build does not know keeps its squares in the save, draws as paving, and is never laid anew', () => {
    const { sim, lawn } = park();
    const [a, b] = lawn;
    const old = JSON.parse(JSON.stringify(sim.state)) as GameState;
    old.laid = { 'a-style-from-a-newer-build': [`${a.x},${a.z}`] };
    const back = new Sim(old);
    expect(back.state.laid).toEqual({ 'a-style-from-a-newer-build': [`${a.x},${a.z}`] });
    const t = back.grid.get(GROUND, a.x, a.z)!;
    expect([t.feature, t.laid, back.paths.styleAt(a.x, a.z)]).toEqual(['paving', 'paving', 'a-style-from-a-newer-build']);
    expect(back.paths.layProblem('a-style-from-a-newer-build', GROUND, b.x, b.z)).toBe('That can’t be laid');
    // saved again, it is still there
    back.paths.lay(SLABS, GROUND, b.x, b.z);
    expect(back.state.laid!['a-style-from-a-newer-build']).toEqual([`${a.x},${a.z}`]);
    // lifting it gives nothing back (this build can't know what it cost)
    const log: string[] = [];
    back.paths.cost = { short: () => undefined, pay: () => {}, refund: (st) => log.push(st.id) };
    back.paths.lift(a.x, a.z);
    expect(log).toEqual([]);
  });

  it('an old save’s squares were never paid for: lifting them all, or laying over them, gives nothing back', () => {
    const { sim, lawn } = park();
    const paved = sim.areas.tiles(PARK).find((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp)!;
    const squares = lawn.slice(0, 6);
    const old = JSON.parse(JSON.stringify(sim.state)) as GameState;
    old.laid = { footpath: squares.slice(0, 5).map((t) => `${t.x},${t.z}`).sort(), grass: [`${paved.x},${paved.z}`] };
    const back = new Sim(old);
    expect(back.state.laidFree).toEqual([...squares.slice(0, 5), paved].map((t) => `${t.x},${t.z}`).sort());
    expect(back.paths.isFree(squares[0].x, squares[0].z)).toBe(true);
    expect([back.paths.countStyles(new Set([SLABS])), back.paths.countStyles(new Set([SLABS]), true)]).toEqual([5, 0]);
    let stock = 0;
    const seen: string[] = [];
    back.paths.cost = {
      short: (st, _x, _z, replacing) => (stock + (replacing ? 1 : 0) < 1 ? `Not enough for ${st.id}` : undefined),
      pay: () => {
        stock--;
      },
      refund: (st, x, z) => {
        stock++;
        seen.push(`${st.id} ${x},${z}`);
      },
    };
    // reloaded, it is still free (the list is in the save)
    const again = new Sim(JSON.parse(JSON.stringify(back.state)) as GameState);
    expect(again.paths.isFree(squares[1].x, squares[1].z)).toBe(true);
    // laying over a free square refunds nothing, so it costs in full (here: refused with nothing in stock)
    expect(back.paths.layProblem(GRAVEL, GROUND, squares[0].x, squares[0].z)).toBe(`Not enough for ${GRAVEL}`);
    stock = 1;
    expect(back.paths.lay(GRAVEL, GROUND, squares[0].x, squares[0].z)).toBe(true);
    expect([stock, seen, back.paths.isFree(squares[0].x, squares[0].z)]).toEqual([0, [], false]);
    // lift every old square: nothing comes back
    for (const t of [...squares.slice(1, 5), paved]) expect(back.paths.lift(t.x, t.z)).toBe(true);
    expect([stock, seen]).toEqual([0, []]);
    expect(back.state.laidFree).toBeUndefined();
    // the gravel laid over one was paid for: lifting it gives that back
    back.paths.lift(squares[0].x, squares[0].z);
    expect([stock, seen]).toEqual([1, [`${GRAVEL} ${squares[0].x},${squares[0].z}`]]);
    // and a new game has nothing free
    expect(park().sim.state.laidFree).toBeUndefined();
  });

  it('loads an old save with its footpaths, grass and roads on the ground in the default styles, and saves it anew', () => {
    const { sim, lawn } = park();
    const paved = sim.areas.tiles(PARK).find((t) => t.feature === 'paving' && !t.blocked && !t.occupantId && !t.ramp)!;
    const [a, b, c] = lawn;
    const old = JSON.parse(JSON.stringify(sim.state)) as GameState;
    // the shape a save had before #915
    old.laid = { footpath: [`${a.x},${a.z}`, `${b.x},${b.z}`].sort(), road: [`${c.x},${c.z}`], grass: [`${paved.x},${paved.z}`] };
    const back = new Sim(old);
    const at = (t: TileData) => back.grid.get(GROUND, t.x, t.z)!;
    expect([at(a).feature, at(a).laid, at(a).laidStyle]).toEqual(['paving', 'paving', SLABS]);
    expect([at(b).laidStyle, back.paths.styleAt(b.x, b.z)]).toEqual([SLABS, SLABS]);
    expect([at(c).feature, at(c).laid, at(c).laidStyle]).toEqual(['road', 'road', undefined]);
    expect([at(paved).feature, at(paved).laid, at(paved).laidStyle]).toEqual(['lawn', 'grass', LAWN]);
    expect(back.paths.count()).toBe(4);
    // the save is written in the new form at once
    expect(back.state.laid).toEqual({ [SLABS]: [`${a.x},${a.z}`, `${b.x},${b.z}`].sort(), road: [`${c.x},${c.z}`], [LAWN]: [`${paved.x},${paved.z}`] });
    // and lifts as ever
    expect(back.paths.lift(a.x, a.z)).toBe(true);
    expect(back.paths.lift(paved.x, paved.z)).toBe(true);
    expect(at(paved).feature).toBe('paving');
  });
});

/** #915: unlocks per style, and the cost hook #925 fills. */
describe('style unlocks and the laying cost hook', () => {
  it('a style that unlocks by restoring an area is refused until one of that type is restored, and says how to get it', () => {
    const market: GroundStyle = { id: 'test-market-slabs', type: 'paving', name: 'Test market slabs', textures: [], scale: 2, edge: 'kerb', mapColour: '#aaaaaa', unlock: { restore: 'market' } };
    withStyle(market, () => {
      const { sim, lawn } = park();
      const t = lawn[0];
      expect(sim.paths.isOpen(market.id)).toBe(false);
      expect(sim.paths.lockText(market.id)).toBe('Finish restoring a market');
      expect(sim.paths.layProblem(market.id, GROUND, t.x, t.z)).toBe('Finish restoring a market first');
      expect(sim.paths.lay(market.id, GROUND, t.x, t.z)).toBe(false);
      sim.areas.clearedByType()['market'] = 1; // as if a market were restored (the count is cached per clear)
      expect(sim.paths.isOpen(market.id)).toBe(true);
      expect(sim.paths.lockText(market.id)).toBe('');
      expect(sim.paths.lay(market.id, GROUND, t.x, t.z)).toBe(true);
    });
  });

  it('a style that unlocks by restoring one Old City region opens once that region is clear, and names it', () => {
    const plaza: GroundStyle = { id: 'test-plaza-setts', type: 'paving', name: 'Test setts', textures: [], scale: 2, edge: 'kerb', mapColour: '#999999', unlock: { restore: 'clockPlaza' } };
    withStyle(plaza, () => {
      const { sim } = park();
      expect(sim.paths.isOpen(plaza.id)).toBe(false);
      expect(sim.paths.lockText(plaza.id)).toBe('Finish restoring Clock Plaza');
      sim.state.areas['clockPlaza'] = { ...(sim.state.areas['clockPlaza'] ?? {}), fog: 'cleared' } as never;
      expect(sim.paths.isOpen(plaza.id)).toBe(true);
      expect(bannedIn('Finish restoring Clock Plaza'), 'plain words').toEqual([]);
    });
  });

  it('a Keeper-step style opens when its Keeper reaches that step (and stays open after), and says what to do', () => {
    const k = KEEPERS.find((q) => q.region === 'clockPlaza')!;
    const said: string[] = [];
    for (const step of KEEPER_UNLOCK_STEPS) {
      const style: GroundStyle = { id: `test-keeper-${step}`, type: 'paving', name: `Test ${step}`, textures: [], scale: 2, edge: 'kerb', mapColour: '#999999', unlock: { keeper: 'clockPlaza', step } };
      withStyle(style, () => {
        const { sim } = park();
        const keepers = sim.state.salvage!.keepers;
        const at = (s: string, hearts = 0) => (keepers[k.id] = { step: s, hearts } as never);
        at('asleep');
        expect(sim.paths.isOpen(style.id), step).toBe(false);
        const text = sim.paths.lockText(style.id);
        said.push(text);
        expect(text).toContain(k.name);
        const order = ['request1', 'request2', 'landmark', 'settled'];
        if (step === 'friend') {
          at('settled');
          expect(sim.paths.isOpen(style.id)).toBe(false);
          at('settled', FRIENDSHIP.giftsToFriend);
          expect(sim.paths.isOpen(style.id)).toBe(true);
          return;
        }
        const n = order.indexOf(step);
        if (n > 0) {
          at(order[n - 1]);
          expect(sim.paths.isOpen(style.id), `${step} before it`).toBe(false);
        }
        for (const later of order.slice(n)) {
          at(later);
          expect(sim.paths.isOpen(style.id), `${step} at ${later}`).toBe(true);
        }
      });
    }
    expect(new Set(said).size).toBe(5); // each step says its own thing
    expect(said[0]).toBe(`Wake ${k.name} in Clock Plaza`);
    for (const t of said) expect(bannedIn(t), t).toEqual([]);
  });

  it('a landmark named "The …" reads naturally: "Wake the Sea Lock with Tide", not "Wake the The Sea Lock"', () => {
    const k = KEEPERS.find((q) => q.region === 'saltwind')!;
    const style: GroundStyle = { id: 'test-sealock', type: 'paving', name: 'Test sea lock', textures: [], scale: 2, edge: 'kerb', mapColour: '#999999', unlock: { keeper: 'saltwind', step: 'settled' } };
    withStyle(style, () => {
      const { sim } = park();
      sim.state.salvage!.keepers[k.id] = { step: 'asleep', hearts: 0 } as never;
      expect(sim.paths.lockText(style.id)).toBe(`Wake the Sea Lock with ${k.name}`);
    });
  });

  it('a house-level style opens with the house; defaults and roads are always open', () => {
    const porch: GroundStyle = { id: 'test-porch', type: 'paving', name: 'Test porch tiles', textures: [], scale: 1, edge: 'none', mapColour: '#bbbbbb', unlock: { house: 2 } };
    withStyle(porch, () => {
      const { sim } = park();
      expect(sim.paths.isOpen(porch.id)).toBe(false);
      expect(sim.paths.lockText(porch.id)).not.toBe('');
      expect(bannedIn(sim.paths.lockText(porch.id))).toEqual([]);
      sim.state.salvage!.house = 2;
      expect(sim.paths.isOpen(porch.id)).toBe(true);
      for (const id of Object.values(DEFAULT_STYLE)) expect(sim.paths.isOpen(id)).toBe(true);
      expect(sim.paths.isOpen('road')).toBe(true);
    });
  });

  it('laying pays through the hook and lifting or laying over refunds; a short hook stops the square (roads skip it)', () => {
    const { sim, lawn } = park();
    const [a, b] = lawn;
    const log: string[] = [];
    let short: string | undefined;
    const hook: LaidCost = {
      short: (s) => short && `${short} ${s.id}`,
      pay: (s, x, z) => {
        log.push(`pay ${s.id} ${x},${z}`);
      },
      refund: (s, x, z) => log.push(`refund ${s.id} ${x},${z}`),
    };
    sim.paths.cost = hook;
    sim.paths.lay(SLABS, GROUND, a.x, a.z);
    sim.paths.lay(GRAVEL, GROUND, a.x, a.z);
    sim.paths.lift(a.x, a.z);
    sim.paths.lay('road', GROUND, b.x, b.z);
    sim.paths.lift(b.x, b.z);
    expect(log).toEqual([`pay ${SLABS} ${a.x},${a.z}`, `refund ${SLABS} ${a.x},${a.z}`, `pay ${GRAVEL} ${a.x},${a.z}`, `refund ${GRAVEL} ${a.x},${a.z}`]);
    short = 'Not enough for';
    expect(sim.paths.layProblem(SOIL, GROUND, a.x, a.z)).toBe(`Not enough for ${SOIL}`);
    expect(sim.paths.lay(SOIL, GROUND, a.x, a.z)).toBe(false);
    expect(sim.paths.lay('road', GROUND, a.x, a.z)).toBe(true);
  });

  it('a swap is checked against its net cost: Stone for Stone with no Stone left is fine', () => {
    const slate: GroundStyle = { id: 'test-slate', type: 'paving', name: 'Test slate', textures: [], scale: 2, edge: 'kerb', mapColour: '#555555', cost: { item: 'scrap', per: 1 }, unlock: { start: true } };
    const slabs: GroundStyle = { ...slate, id: 'test-slabs2', name: 'Test slabs' };
    withStyle(slate, () =>
      withStyle(slabs, () => {
        const { sim, lawn } = park();
        const [a, b] = lawn;
        let stock = 1;
        // charges 1 of the style's item a square; what laying over gives back first counts toward it
        sim.paths.cost = {
          short: (st, _x, _z, replacing) => (stock + (replacing?.cost?.item === st.cost?.item ? 1 : 0) < 1 ? 'Not enough Stone' : undefined),
          pay: () => {
            stock--;
          },
          refund: () => stock++,
        };
        expect(sim.paths.lay(slate.id, GROUND, a.x, a.z)).toBe(true);
        expect(stock).toBe(0);
        expect(sim.paths.layProblem(slabs.id, GROUND, b.x, b.z)).toBe('Not enough Stone'); // bare ground: the full cost
        expect(sim.paths.layProblem(slabs.id, GROUND, a.x, a.z)).toBeUndefined(); // over slate: it pays for itself
        expect(sim.paths.lay(slabs.id, GROUND, a.x, a.z)).toBe(true);
        expect([stock, sim.paths.styleAt(a.x, a.z)]).toEqual([0, slabs.id]);
      }),
    );
  });
});

/** #915 (#918): which way a laid square's rows run, and soil's crop when soil goes. */
describe('row direction and soil going', () => {
  it('lay takes a row direction; only the turned squares are kept, and dirAt reads x everywhere else', () => {
    const { sim, lawn } = park();
    const [a, b, c] = lawn;
    sim.paths.lay(SOIL, GROUND, a.x, a.z, 'z');
    sim.paths.lay(SOIL, GROUND, b.x, b.z, 'x');
    sim.paths.lay(SLABS, GROUND, c.x, c.z);
    expect([sim.paths.dirAt(a.x, a.z), sim.paths.dirAt(b.x, b.z), sim.paths.dirAt(c.x, c.z)]).toEqual(['z', 'x', 'x']);
    expect(sim.paths.dirAt(9999, 9999)).toBe('x');
    expect(sim.state.laidDir).toEqual([`${a.x},${a.z}`]);
    // saved and loaded
    const back = new Sim(JSON.parse(JSON.stringify(sim.state)) as GameState);
    expect(back.paths.dirAt(a.x, a.z)).toBe('z');
    // laid over along x, it runs along x again; lifted, it is gone from the save
    sim.paths.lay(GRAVEL, GROUND, a.x, a.z, 'x');
    expect([sim.paths.dirAt(a.x, a.z), sim.state.laidDir]).toEqual(['x', undefined]);
    sim.paths.lay(GRAVEL, GROUND, b.x, b.z, 'z');
    sim.paths.lift(b.x, b.z);
    expect([sim.paths.dirAt(b.x, b.z), sim.state.laidDir]).toEqual(['x', undefined]);
  });

  it('a drag gives each square its direction: a run follows itself, a patch its longer side', () => {
    expect(rowDirs('line', [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 1 }, { x: 2, z: 2 }])).toEqual(['x', 'x', 'x', 'z', 'z']);
    expect(rowDirs('line', [{ x: 4, z: 0 }, { x: 4, z: -1 }])).toEqual(['z', 'z']);
    expect(rowDirs('line', [{ x: 4, z: 0 }])).toEqual(['x']);
    const patch = (w: number, d: number) => [...Array(w * d)].map((_, i) => ({ x: i % w, z: Math.floor(i / w) }));
    expect(new Set(rowDirs('fill', patch(2, 5)))).toEqual(new Set(['z']));
    expect(new Set(rowDirs('fill', patch(5, 2)))).toEqual(new Set(['x']));
    expect(new Set(rowDirs('fill', patch(3, 3)))).toEqual(new Set(['x']));
  });

  it('soilGone fires when farm soil is lifted or laid over with something else, not when it stays soil', () => {
    const soil2: GroundStyle = { id: 'test-loam', type: 'soil', name: 'Test loam', textures: [], scale: 2, edge: 'soft', mapColour: '#443322', unlock: { start: true } };
    withStyle(soil2, () => {
      const { sim, lawn } = park();
      const [a, b, c] = lawn;
      const gone: string[] = [];
      sim.bus.on('ground.soilGone', ({ x, z }) => gone.push(`${x},${z}`));
      sim.paths.lay(SOIL, GROUND, a.x, a.z);
      sim.paths.lay(SOIL, GROUND, b.x, b.z);
      sim.paths.lay(SLABS, GROUND, c.x, c.z);
      sim.paths.lay(soil2.id, GROUND, a.x, a.z); // soil to soil: what grows stays
      expect(gone).toEqual([]);
      sim.paths.lift(a.x, a.z);
      sim.paths.lay(GRAVEL, GROUND, b.x, b.z);
      sim.paths.lift(c.x, c.z); // slabs were never soil
      expect(gone).toEqual([`${a.x},${a.z}`, `${b.x},${b.z}`]);
    });
  });
});

/** #915: the catalogue's unlocks must point at real places and Keepers (50 Keeper-step entries depend on it). */
describe('the catalogue’s unlocks', () => {
  it('each Keeper level opens at most one style: every level is a reward of its own', () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const s of GROUND_STYLES) {
      if (!('keeper' in s.unlock)) continue;
      const key = `${s.unlock.keeper} ${s.unlock.step}`;
      const first = seen.get(key);
      if (first) twice.push(`${key}: ${first} and ${s.id}`);
      else seen.set(key, s.id);
    }
    expect(twice).toEqual([]);
  });

  it('every restore names a real region or area type, every keeper a real region with a step, every house a level', () => {
    const regions = new Set<string>(REGIONS.map((r) => r.id));
    const types = new Set<string>(Object.keys(AREA_TYPES));
    const keeperRegions = new Set<string>(KEEPERS.map((k) => k.region));
    for (const s of GROUND_STYLES) {
      const u = s.unlock;
      if ('restore' in u) expect(regions.has(u.restore) || types.has(u.restore), `${s.id}: restore ${u.restore}`).toBe(true);
      else if ('keeper' in u) {
        expect(regions.has(u.keeper) && keeperRegions.has(u.keeper), `${s.id}: keeper ${u.keeper}`).toBe(true);
        expect(KEEPER_UNLOCK_STEPS, `${s.id}: step ${u.step}`).toContain(u.step);
      } else if ('house' in u) expect(Number.isInteger(u.house) && u.house >= 1, `${s.id}: house ${u.house}`).toBe(true);
      else expect(u, s.id).toEqual({ start: true });
    }
  });
});

/** #915: the build menu's thumbnails take a style's first look; nothing else of its folder may ship with them. */
describe('ground thumbnails', () => {
  it('bundle only look files, never a klad height map or a normal map', () => {
    expect(THUMB_FILES.filter((f) => /(height|normal)\.png$/.test(f))).toEqual([]);
    expect(THUMB_FILES.every((f) => /^[^/]+\/\d+\.png$/.test(f)), THUMB_FILES.join(', ')).toBe(true);
  });
});

/** #915: the owner wants a big catalogue, so a new style must need nothing but its entry. */
describe('a new style from data alone', () => {
  it('one catalogue entry is enough to lay it, drag it, save it, load it, list it and lift it', () => {
    const shells: GroundStyle = { id: 'test-shell-sand', type: 'sand', name: 'Shell sand', group: 'Beach', textures: groundTextures('test-shell-sand', 5), scale: 3, edge: 'soft', mapColour: '#e8dcc0', unlock: { start: true } };
    withStyle(shells, () => {
      const { sim, lawn } = park();
      const run = lawn.slice(0, 4);
      for (const t of run) expect(sim.paths.lay(shells.id, GROUND, t.x, t.z)).toBe(true);
      expect(run.map((t) => [t.feature, t.laid, t.laidStyle])).toEqual(run.map(() => ['sand', 'sand', shells.id]));
      expect(new Set(run.map((t) => variantAt(shells, t.x, t.z))).size).toBeGreaterThan(1);
      const back = new Sim(JSON.parse(JSON.stringify(sim.state)) as GameState);
      expect(back.paths.styleAt(run[0].x, run[0].z)).toBe(shells.id);
      const item = buildItem(back, `ground:${shells.id}`)!;
      expect([item.name, item.tab, item.locked, item.ground]).toEqual(['Shell sand', 'paths', false, { type: 'sand', group: 'Beach' }]);
      expect(item.icon).toContain(shells.mapColour);
      expect(buildItems(back).some((i) => i.tool === `ground:${shells.id}`)).toBe(true);
      for (const t of run) expect(back.paths.lift(t.x, t.z)).toBe(true);
      expect(back.state.laid).toBeUndefined();
    });
    // the build catalogue is imported inside the test, which alone can take over 5 s on a busy machine
  }, 30_000);
});
