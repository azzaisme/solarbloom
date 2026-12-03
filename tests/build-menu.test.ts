import { describe, expect, it } from 'vitest';
import { BUILDABLE } from '../src/data/machines';
import { KEEPERS } from '../src/data/oldcity';
import { DEFAULT_STYLE, GROUND_STYLES, stylesOfType, type GroundStyle } from '../src/data/ground';
import { DECOR_OPTIONS } from '../src/data/cozy';
import { LIGHTS, ROOM_LIGHTS } from '../src/data/lights';
import { WALL_PIECES } from '../src/data/wallDecor';
import {
  BUILD_TAB,
  BUILD_TABS,
  buildItem,
  buildItems,
  buildTabs,
  groundHeads,
  groundTypes,
  hasGroups,
  kindGroups,
  costWords,
  DECOR_GROUPS,
  decorGroup,
  decorGroups,
  type DecorGroupId,
  levelItems,
  menuPath,
  openAt,
  shortWords,
  groundShortWords,
  stepPiece,
  unlockText,
} from '../src/ui/BuildCatalog';
import { bannedIn } from '../src/ui/words';
import { makeSim, unlockAll } from './helpers';
import { createInitialState, GROUND } from '../src/core/GameState';
import { PARK } from '../src/core/Areas';
import { FREE_LAYING } from '../src/gameplay/LaidPaths';
import { Sim } from '../src/gameplay/Sim';

/** E23.11 (#344): the build menu's catalogue, read from the real data. */
describe('E23.11: the build menu catalogue', () => {
  it('puts every buildable machine (and the pipe) under a tab', () => {
    for (const t of BUILDABLE) expect(BUILD_TABS.map((x) => x.id), t).toContain(BUILD_TAB[t]);
    expect(BUILD_TAB.pipe).toBe('water');
  });

  it('lists the kinds down the left in the owner\'s order, only those with something in them', () => {
    const sim = makeSim();
    unlockAll(sim);
    const items = buildItems(sim);
    const tabs = buildTabs(items).map((t) => t.label);
    expect(tabs).toEqual(['Power', 'Water', 'Garden', 'Ground', 'Machines', 'Storage', 'Decorations']);
    // a tab with nothing in it is left out
    expect(buildTabs(items.filter((i) => i.tab !== 'storage')).map((t) => t.id)).not.toContain('storage');
  });

  it('a locked piece says which Keeper to wake; an open one has its recipe as have-of-need', () => {
    const sim = makeSim();
    // the Wind turbine's recipe comes from Saltwind's Keeper (the Solar Panel is open from home since data/crafting
    // gave it `home: true`)
    const turbine = buildItem(sim, 'windTurbine')!;
    expect(turbine.locked).toBe(true);
    const k = KEEPERS.find((q) => q.region === 'saltwind')!;
    expect(turbine.lockText).toBe(`Wake ${k.name}`);
    unlockAll(sim, 1);
    const open = buildItem(sim, 'windTurbine')!;
    expect(open.locked).toBe(false);
    expect(open.cost.length).toBeGreaterThan(0);
    for (const c of open.cost) expect(costWords(c)).toMatch(/^\d+ of \d+ \S/);
  });

  it('each type’s starting style and the road are under Ground: open from the start; #925: paving and gravel cost Stone; soil, grass and the road are free', () => {
    const sim = makeSim(); // a new game: nothing unlocked
    const items = buildItems(sim);
    expect(buildTabs(items).map((t) => t.label)).toContain('Ground');
    const tools = [...Object.values(DEFAULT_STYLE).map((id) => `ground:${id}`), 'road'];
    for (const tool of tools) {
      const i = buildItem(sim, tool)!;
      expect([i.tab, i.locked], tool).toEqual(['paths', false]);
      // #925: option C, 1 for every 4 squares
      const paid = { 'ground:garden-slabs': 'Stone', 'ground:park-gravel': 'Stone' }[tool];
      expect(i.cost.map((c) => c.name), tool).toEqual(paid ? [paid] : []);
      expect(i.kind, tool).toMatch(paid ? new RegExp(`^1 ${paid} for 4 squares · given back when lifted`) : /^Free to lay/);
      expect(items.some((q) => q.tool === tool)).toBe(true);
    }
    // the Ground tab's first level: the four types, each with its styles, then #920's Edging
    const types = groundTypes(items);
    expect(types.map((t) => t.name)).toEqual(['Paving', 'Sand and gravel', 'Farm soil', 'Grass', 'Edging']);
    for (const t of types) expect(t.open).toBeGreaterThanOrEqual(1);
    expect(buildItem(sim, 'ground:no-such-style')).toBeUndefined();
  });

  it('#915: Ground slides in its types, then a type’s styles: grouped under headings, open ones first, many of them', () => {
    const sim = makeSim();
    const added: GroundStyle[] = [];
    const add = (id: string, group: string | undefined, unlock: GroundStyle['unlock'] = { start: true }) => {
      const s: GroundStyle = { id, type: 'paving', name: id.replace(/-/g, ' '), group, textures: [], scale: 2, edge: 'kerb', mapColour: '#a0a0a0', unlock };
      GROUND_STYLES.push(s);
      added.push(s);
    };
    try {
      // a long list: 30 brick and stone styles, some still locked
      for (let n = 0; n < 15; n++) add(`test-brick-${n}`, 'Brick', n % 3 ? { start: true } : { house: 4 });
      for (let n = 0; n < 15; n++) add(`test-stone-${n}`, 'Stone');
      const items = buildItems(sim);
      expect(kindGroups(items, 'paths').map((g) => g.label)).toEqual(['Paving', 'Sand and gravel', 'Farm soil', 'Grass', 'Edging']);
      // each type shows a thumbnail (#920: Edging, laid along edges rather than on squares, shows its icon)
      for (const g of kindGroups(items, 'paths')) if (g.id !== 'edging') expect(g.icon).toContain('bm-thumb');
      expect(hasGroups('paths') && hasGroups('decorations') && !hasGroups('power')).toBe(true);
      const level = levelItems(items, 'paths', 'paving');
      // every paving style (the catalogue's, #916's and #923's among them, and the 30 test styles), then the road
      const paving = stylesOfType('paving');
      expect(level.length).toBe(paving.length + 1);
      // no group first, then each group in the order the catalogue first names it, and the road last
      const want = [...(paving.some((s) => !s.group) ? [''] : []), ...new Set(paving.filter((s) => s.group).map((s) => s.group!)), 'Roads'];
      expect(want).toEqual(expect.arrayContaining(['Brick', 'Stone', 'Roads']));
      expect(level[0].tool).toBe(`ground:${DEFAULT_STYLE.paving}`); // the start style leads its group, the first
      expect(level[level.length - 1].tool).toBe('road');
      const groups = level.map((i) => i.ground!.group ?? '');
      expect([...new Set(groups)]).toEqual(want);
      // within a group, open styles before locked ones
      const brick = level.filter((i) => i.ground!.group === 'Brick');
      expect(brick.findIndex((i) => i.locked)).toBe(brick.filter((i) => !i.locked).length);
      expect(brick.filter((i) => i.locked).every((i) => !!i.lockText)).toBe(true);
      // each group opens with its heading
      expect(groundHeads(level).filter(Boolean)).toEqual(want.filter(Boolean));
      // every style has a thumbnail of its own
      for (const i of level.slice(0, -1)) expect(i.icon).toContain(`data-style="${i.tool.slice(7)}"`);
      // a style's place: Ground, its type; in hand, the menu opens on it
      expect(menuPath(buildItem(sim, 'ground:test-stone-3')!)).toEqual({ kind: 'paths', group: 'paving' });
      expect(openAt(items, { inHand: 'ground:test-stone-3' })).toEqual({ kind: 'paths', group: 'paving', sel: 'ground:test-stone-3', focus: 'piece' });
      expect(openAt(items, { lastKind: 'paths', lastGroup: 'soil' })).toEqual({ kind: 'paths', group: 'soil', focus: 'kind' });
      // #918: the farm soil styles, the start style first
      const soil = levelItems(items, 'paths', 'soil').map((i) => i.tool);
      expect(soil[0]).toBe(`ground:${DEFAULT_STYLE.soil}`);
      expect([...soil].sort()).toEqual(stylesOfType('soil').map((s) => `ground:${s.id}`).sort());
    } finally {
      for (const s of added) GROUND_STYLES.splice(GROUND_STYLES.indexOf(s), 1);
    }
  });


  it('says what is short in plain words, never with a slash', () => {
    const cost = [
      { id: 'copper' as const, name: 'Copper', have: 1, need: 2 },
      { id: 'scrap' as const, name: 'Scrap', have: 4, need: 4 },
    ];
    expect(costWords(cost[0])).toBe('1 of 2 Copper');
    expect(shortWords(cost)).toBe('One more Copper.');
    expect(shortWords([{ id: 'wire' as const, name: 'Wire', have: 0, need: 2 }, cost[0]])).toBe('2 more Wire and one more Copper.');
    expect(shortWords([cost[1]])).toBe('');
  });

  it('every line, name and lock reads plainly (no banned words, no Lucky Cat hints)', () => {
    const sim = makeSim();
    unlockAll(sim);
    for (const i of buildItems(sim)) {
      const text = `${i.name} ${i.short} ${i.kind} ${i.line} ${i.lockText ?? ''} ${i.cost.map(costWords).join(' ')}`;
      expect(bannedIn(text), i.tool).toEqual([]);
      expect(text, i.tool).not.toMatch(/\//);
    }
    for (const u of [{ tier: 2 }, { research: 'x' }, { find: 'x' }, { home: true }] as const) expect(bannedIn(unlockText(u as never))).toEqual([]);
    // a decoration a Lucky Cat leaves is never listed before it is given
    expect(buildItems(makeSim()).some((i) => i.tool === 'decor:catstatue')).toBe(false);
  });

  it('a group\'s and a level\'s names read plainly too', () => {
    for (const t of [...BUILD_TABS, ...DECOR_GROUPS]) expect(bannedIn(t.label), t.id).toEqual([]);
  });
});

describe('the build menu\'s levels: a kind, then (Decorations) a group, then the pieces', () => {
  it('every decoration has a group, and every light is under Lights', () => {
    const ids = new Set([...LIGHTS, ...ROOM_LIGHTS].map((l) => l.id));
    for (const o of DECOR_OPTIONS) {
      const g = decorGroup(o.id);
      expect(DECOR_GROUPS.map((x) => x.id), o.id).toContain(g);
      expect(g, o.id).not.toBe('all');
      if (ids.has(o.id)) expect(g, o.id).toBe('lights');
    }
    // the furniture made for a room is under Furniture, its rugs under Rugs, its plants under Plants
    expect(['armchair', 'bookshelf', 'diningtable'].map(decorGroup)).toEqual(['furniture', 'furniture', 'furniture']);
    expect(['roundrug', 'bigrug', 'cushions'].map(decorGroup)).toEqual(['rugs', 'rugs', 'rugs']);
    expect(['pot', 'houseplant', 'pottedtree'].map(decorGroup)).toEqual(['plants', 'plants', 'plants']);
  });

  it('#843: every piece that hangs on a wall is under Walls, string lights too, and nothing else is', () => {
    const hung = new Set(WALL_PIECES.map((p) => p.id));
    expect(hung.size).toBeGreaterThanOrEqual(8);
    for (const id of hung) expect(decorGroup(id), id).toBe('walls');
    expect(decorGroup('stringlights')).toBe('walls');
    for (const o of DECOR_OPTIONS) if (!hung.has(o.id)) expect(decorGroup(o.id), o.id).not.toBe('walls');
    expect(DECOR_GROUPS.find((g) => g.id === 'walls')).toEqual({ id: 'walls', label: 'Walls', icon: 'frame' });
    const sim = makeSim();
    for (const id of hung) expect(buildItem(sim, `decor:${id}`)?.kind, id).toBe('Free to place · hangs on a wall');
  });

  it('Decorations opens on its groups, All first; All lists every decoration and each group only its own', () => {
    const sim = makeSim();
    unlockAll(sim);
    const items = buildItems(sim);
    const decor = items.filter((i) => i.tab === 'decorations');
    const groups = decorGroups(items).map((g) => g.label);
    expect(groups).toEqual(['All', 'Furniture', 'Plants', 'Lights', 'Rugs', 'Walls', 'Outdoors']);
    expect(levelItems(items, 'decorations', 'all')).toEqual(decor);
    let total = 0;
    for (const g of DECOR_GROUPS.filter((x) => x.id !== 'all')) {
      const list = levelItems(items, 'decorations', g.id);
      expect(list.length, g.id).toBeGreaterThan(0);
      for (const i of list) expect(i.group, i.tool).toBe(g.id);
      total += list.length;
    }
    expect(total).toBe(decor.length); // each decoration in exactly one group
    // a group with nothing in it is left out
    expect(decorGroups(items.filter((i) => i.group !== 'rugs')).map((g) => g.id)).not.toContain('rugs');
  });

  it('a machine\'s place in the menu is its kind; a decoration\'s, Decorations and its group', () => {
    const sim = makeSim();
    unlockAll(sim);
    expect(menuPath(buildItem(sim, 'solar')!)).toEqual({ kind: 'power' });
    expect(menuPath(buildItem(sim, 'pipe')!)).toEqual({ kind: 'water' });
    expect(menuPath(buildItem(sim, 'decor:bench')!)).toEqual({ kind: 'decorations', group: 'furniture' });
    // choosing Power slides in exactly the Power pieces
    for (const i of levelItems(buildItems(sim), 'power')) expect(i.tab).toBe('power');
  });

  it('#782: a gift opens the menu on itself, in its own group, whatever is in hand', () => {
    const sim = makeSim();
    unlockAll(sim);
    const items = buildItems(sim);
    expect(openAt(items, { gift: 'decor:pot', inHand: 'solar', takenFrom: 'all' })).toEqual({ kind: 'decorations', group: 'plants', sel: 'decor:pot', focus: 'piece' });
    // a gift the menu can't show yet falls back to the piece in hand
    expect(openAt(items, { gift: 'decor:nothing', inHand: 'solar' })).toEqual({ kind: 'power', sel: 'solar', focus: 'piece' });
  });

  it('opens on the piece in hand (under the group it came from), inside the house on All, else the kind last open', () => {
    const sim = makeSim();
    unlockAll(sim);
    const items = buildItems(sim);
    expect(openAt(items, { inHand: 'decor:bench', takenFrom: 'all' })).toMatchObject({ kind: 'decorations', group: 'all', sel: 'decor:bench' });
    expect(openAt(items, { inHand: 'decor:bench', takenFrom: 'furniture' })).toMatchObject({ group: 'furniture' });
    expect(openAt(items, { inHand: 'decor:bench', takenFrom: 'plants' })).toMatchObject({ group: 'furniture' }); // not where it is
    expect(openAt(items, { inside: true })).toEqual({ kind: 'decorations', group: 'all', focus: 'piece' });
    expect(openAt(items, { lastKind: 'water' })).toEqual({ kind: 'water', group: undefined, focus: 'kind' });
    expect(openAt(items, {})).toEqual({ kind: 'power', group: undefined, focus: 'kind' });
  });

  it('d-pad left / right swap the piece in hand for the next one in its list, skipping locked ones, wrapping', () => {
    const sim = makeSim(); // a new game: Ground is open, most machines locked
    const fresh = buildItems(sim);
    // ground walks its own type: paving's garden slabs, then the road listed with it, then round again
    const slabs = `ground:${DEFAULT_STYLE.paving}`;
    expect(stepPiece(fresh, slabs, 1)?.tool).toBe('road');
    expect(stepPiece(fresh, 'road', 1)?.tool).toBe(slabs); // wraps
    // #925: the slabs cost Stone and a new game has none: dimmed, but the d-pad still reaches them
    expect(fresh.find((i) => i.tool === slabs)!.affordable).toBe(false);
    // #917: golden sand is open from the start beside park gravel, and the two swap round
    expect(stepPiece(fresh, `ground:${DEFAULT_STYLE.sand}`, 1)?.tool).toBe('ground:golden-sand');
    expect(stepPiece(fresh, 'ground:golden-sand', 1)?.tool).toBe(`ground:${DEFAULT_STYLE.sand}`);
    unlockAll(sim);
    sim.state.salvage!.decorMade = DECOR_OPTIONS.filter((o) => !('cat' in o.unlock)).map((o) => o.id); // every decoration made
    const items = buildItems(sim);
    const power = levelItems(items, 'power').filter((i) => !i.locked);
    expect(stepPiece(items, power[0].tool, 1)?.tool).toBe(power[1].tool);
    for (let k = 0, at = power[0].tool; k < 20; k++) {
      at = stepPiece(items, at, 1)!.tool;
      expect(buildItem(sim, at)!.tab).toBe('power'); // never leaves its kind
    }
    // a decoration taken from a group walks that group; taken from All, every decoration
    const open = (g: DecorGroupId) => levelItems(items, 'decorations', g).filter((i) => !i.locked);
    const gid = DECOR_GROUPS.map((x) => x.id).find((g) => g !== 'all' && open(g).length > 1)!;
    expect(gid, 'a group with two open pieces').toBeDefined();
    const furn = open(gid);
    const next = stepPiece(items, furn[furn.length - 1].tool, 1, gid)!;
    expect(next.group).toBe(gid);
    expect(next.tool).toBe(furn[0].tool); // wraps within the group
    const all = open('all');
    const i = all.findIndex((x) => x.tool === furn[furn.length - 1].tool);
    expect(stepPiece(items, all[i].tool, 1, 'all')?.tool).toBe(all[(i + 1) % all.length].tool);
    expect(stepPiece(items, 'not-a-piece', 1)).toBeUndefined();
  });
});

describe('#925: a ground style in the build menu, with what it costs', () => {
  it('can be had when the next square is already paid for, though none is on hand; says plainly what to fetch when not', () => {
    const sim = new Sim(createInitialState(7));
    sim.areas.clear(PARK, true);
    sim.bot = { roofId: GROUND, x: 200, z: 200 }; // far from the store: only the backpack pays
    const tool = `ground:${DEFAULT_STYLE.paving}`;
    // nothing on hand, nothing laid: short, and the words say to dig some Stone
    let it = buildItem(sim, tool)!;
    expect(it.affordable).toBe(false);
    expect(groundShortWords(it.cost)).toBe('Dig some Stone first');
    // 1 Stone lays a slab (it pays for 4): none on hand now, yet 3 more are paid for
    sim.inventory.add('stone', 1);
    sim.paths.cost = FREE_LAYING;
    const open = sim.areas.tiles(PARK).find((t) => !sim.paths.layProblem(DEFAULT_STYLE.paving, GROUND, t.x, t.z))!;
    sim.paths.cost = sim.groundCost;
    expect(sim.paths.lay(DEFAULT_STYLE.paving, GROUND, open.x, open.z)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    it = buildItem(sim, tool)!;
    expect(it.affordable).toBe(true);
    // the others' words: Sand dug (#917's soft sands), Clay dug up while digging, Glass made from Sand, Timber found
    expect(groundShortWords([{ id: 'sand', name: 'Sand', have: 0, need: 1 }])).toBe('Dig some Sand first');
    expect(groundShortWords([{ id: 'clay', name: 'Clay', have: 0, need: 1 }])).toBe('Dig some Clay first');
    expect(groundShortWords([{ id: 'glass', name: 'Glass', have: 0, need: 1 }])).toBe('Make some Glass first');
    expect(groundShortWords([{ id: 'timber', name: 'Timber', have: 0, need: 1 }])).toBe('Find some Timber first');
    for (const w of ['Dig some Stone first', 'Make some Glass first', 'Dig some Sand first', 'Find some Timber first']) expect(bannedIn(w), w).toEqual([]);
  });
});
