import { describe, expect, it } from 'vitest';
import { BUILDABLE } from '../src/data/machines';
import { KEEPERS } from '../src/data/oldcity';
import { DECOR_OPTIONS } from '../src/data/cozy';
import { LIGHTS, ROOM_LIGHTS } from '../src/data/lights';
import { WALL_PIECES } from '../src/data/wallDecor';
import {
  BUILD_TAB,
  BUILD_TABS,
  buildItem,
  buildItems,
  buildTabs,
  costWords,
  DECOR_GROUPS,
  decorGroup,
  decorGroups,
  type DecorGroupId,
  levelItems,
  menuPath,
  openAt,
  shortWords,
  stepPiece,
  unlockText,
} from '../src/ui/BuildCatalog';
import { bannedIn } from '../src/ui/words';
import { makeSim, unlockAll } from './helpers';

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

  it('footpaths, roads and grass are under Ground: open from the start and free, and Ground lists just them', () => {
    const sim = makeSim(); // a new game: nothing unlocked
    const items = buildItems(sim);
    expect(buildTabs(items).map((t) => t.label)).toContain('Ground');
    for (const tool of ['footpath', 'road', 'grass'] as const) {
      const i = buildItem(sim, tool)!;
      expect([i.tab, i.locked, i.cost], tool).toEqual(['paths', false, []]);
      expect(items.some((q) => q.tool === tool)).toBe(true);
    }
    // choosing Ground slides in its pieces, every one ready to go in hand
    expect(levelItems(items, 'paths').map((i) => i.tool)).toEqual(['footpath', 'road', 'grass']);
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
    expect(stepPiece(fresh, 'footpath', 1)?.tool).toBe('road');
    expect(stepPiece(fresh, 'grass', 1)?.tool).toBe('footpath'); // wraps
    expect(stepPiece(fresh, 'footpath', -1)?.tool).toBe('grass');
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
