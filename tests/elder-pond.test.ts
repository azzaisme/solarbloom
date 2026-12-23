// Moss says, as the Elder Tree wakes: "I've thrown my old cutting shears in the little pond over there". So Elder
// Grove has a little pond beside the Elder Tree, on both layouts: a silted hollow while its ground is dead, water once
// it is restored, and water at the latest when the tree wakes. Older saves get it too, unless something the player
// made already stands on its spot.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newGarden } from '../src/app/NewGarden';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND, OLD_CITY_GEN } from '../src/core/GameState';
import { islandPatch } from '../src/core/IslandRelief';
import { ISLAND_GEN, inRect, regionPond } from '../src/core/OldCityLayout';
import type { GameState, MaterialId } from '../src/core/types';
import { DIG_SPOTS, KEEPERS, REGIONS } from '../src/data/oldcity';
import { WATER_NET } from '../src/data/water';
import { PILES_MOVED, PONDS_LAYOUT, PONDS_MOVED, Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { pondAt } from '../src/rendering/PondBanks';

SaveService.clock = () => 0;
const saver = new SaveService(undefined);
const GROVE = REGIONS.find((r) => r.id === 'elderGrove')!;
const MOSS = KEEPERS.find((k) => k.id === 'moss')!;
const POND = GROVE.ponds![0];
const TREE = { x: GROVE.landmark.x, z: GROVE.landmark.z, w: 2, d: 2 };
const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

function cells(q: { x: number; z: number; w: number; d: number }, grow = 0) {
  const out: { x: number; z: number }[] = [];
  for (let x = q.x - grow; x < q.x + q.w + grow; x++) for (let z = q.z - grow; z < q.z + q.d + grow; z++) out.push({ x, z });
  return out;
}
const pondTiles = (sim: Sim) => cells(POND).map((c) => sim.grid.get(GROUND, c.x, c.z)!);
const groundOf = (s: GameState) => s.layers.find((l) => l.kind === 'ground')!;

function garden(gen: number): Sim {
  const state = gen === ISLAND_GEN ? newGarden(7) : createInitialState(7);
  expect(state.layers[0].gen ?? OLD_CITY_GEN).toBe(gen);
  return new Sim(state);
}

/** Opens Elder Grove the way a player has by then: the park clear, the hedge pruned, Moss met. */
function open(sim: Sim) {
  const sv = sim.state.salvage!;
  sv.tier = Math.max(sv.tier, 1);
  if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
  sim.areas.clear('park', true);
  sim.gates.open(GROVE.gate.id, true);
  if (sim.areas.fog(GROVE.id) === 'hidden') sim.areas.reveal(GROVE.id);
}

/**
 * Wakes the Elder Tree by the game's own rule: half the grove green (never the pond's own bed, so the waking has to
 * bring it back), Moss ready, the delivery handed over at the tree.
 */
function wakeTree(sim: Sim) {
  open(sim);
  sim.state.salvage!.keepers.moss = { step: 'landmark' };
  for (const t of sim.areas.tiles(GROVE.id)) {
    if (sim.areas.counts(GROVE.id).restored >= sim.areas.need(GROVE.id)) break;
    if (inRect(POND, t.x, t.z) || !sim.restoration.isEligible(t)) continue;
    sim.restoration.complete(t, 'pulse');
  }
  for (const [m, n] of Object.entries(MOSS.landmark)) sim.inventory.add(m as MaterialId, n as number);
  if (sim.works.gated(GROVE.id)) sim.works.start(GROVE.id);
  expect(sim.landmarks.problem(GROVE.id)).toBeUndefined();
  expect(sim.landmarks.interact(GROVE.id)).toBe('woke');
}

describe.each([
  ['the island', ISLAND_GEN],
  ['the older layout', OLD_CITY_GEN],
])('Moss’s little pond by the Elder Tree, on %s', (_, gen) => {
  it('lies at the foot of the Elder Tree, on level ground at the tree’s own height', () => {
    const sim = garden(gen);
    // at its foot: its nearest cell within three tiles of the trunk, and never under it
    const dx = Math.max(POND.x - (TREE.x + TREE.w - 1), 0, TREE.x - (POND.x + POND.w - 1));
    const dz = Math.max(POND.z - (TREE.z + TREE.d - 1), 0, TREE.z - (POND.z + POND.d - 1));
    expect(Math.max(dx, dz)).toBeGreaterThan(0);
    expect(Math.max(dx, dz)).toBeLessThanOrEqual(3);
    // level: the pond and the tree's foot share one height, with no step or slope in it or beside it. Nothing round it
    // stands higher (no bank looms over it); on the island the tree's terrace ends at the pond's east bank, so the
    // ground beyond that bank lies a step lower, and its other three sides are level with it
    const level = sim.grid.get(GROUND, TREE.x, TREE.z)!.level;
    for (const c of cells(POND)) expect(sim.grid.get(GROUND, c.x, c.z)!.level, `${c.x},${c.z}`).toBe(level);
    for (const c of cells(POND, 1)) {
      const t = sim.grid.get(GROUND, c.x, c.z)!;
      expect(!!t.ramp, `${c.x},${c.z}`).toBe(false);
      expect(t.level, `${c.x},${c.z}`).toBeLessThanOrEqual(level!);
      if (gen !== ISLAND_GEN || c.x < POND.x + POND.w) expect(t.level, `${c.x},${c.z}`).toBe(level);
    }
    for (const c of cells(TREE)) expect(sim.grid.get(GROUND, c.x, c.z)!.level).toBe(level);
  });

  it('is a walkable pond bed that covers nothing else: no path, patch, pile, page, find, dig spot or Keeper', () => {
    const sim = garden(gen);
    const things = [
      ...GROVE.piles,
      ...GROVE.pages,
      ...GROVE.caches,
      GROVE.lookout,
      MOSS,
      ...DIG_SPOTS,
      ...GROVE.gate.cells.map(([x, z]) => ({ x, z })),
    ];
    const rects = [GROVE.patch, TREE, { ...GROVE.seam, w: 2, d: 2 }, ...GROVE.roads, ...GROVE.ramps];
    for (const c of cells(POND)) {
      const at = `${c.x},${c.z}`;
      const t = sim.grid.get(GROUND, c.x, c.z)!;
      expect(regionPond(c.x, c.z), at).toBe(true);
      expect(t.feature, at).toBe('water');
      expect(t.blocked, at).toBe(false);
      expect(t.prop, at).toBeUndefined();
      expect(t.occupantId, at).toBeUndefined();
      expect(pondAt(c.x, c.z), at).toBeDefined(); // drawn with a bank, as the other Keepers' ponds are
      if (gen === ISLAND_GEN) expect(islandPatch(c.x, c.z)?.lane, at).toBeFalsy(); // none of the island's laid routes
      for (const p of things) expect(p.x === c.x && p.z === c.z, `${at} on ${'id' in p ? p.id : 'a gate'}`).toBe(false);
      for (const q of rects) expect(inRect(q, c.x, c.z), at).toBe(false);
    }
    // nothing stands on its bank either (no pile, nothing solid), nor anywhere between the tree and the water, so from
    // beside the tree the pond shows past the trunk and nothing hides it
    const between = { x: TREE.x, z: Math.min(TREE.z, POND.z) - 1, w: POND.x + POND.w + 1 - TREE.x, d: Math.max(TREE.z + TREE.d, POND.z + POND.d) + 2 - Math.min(TREE.z, POND.z) };
    for (const c of [...cells(POND, 1), ...cells(between)]) {
      const at = `${c.x},${c.z}`;
      const t = sim.grid.get(GROUND, c.x, c.z)!;
      if (!inRect(TREE, c.x, c.z)) expect(t.blocked, at).toBe(false);
      for (const p of [...GROVE.piles, ...GROVE.pages, ...GROVE.caches, GROVE.lookout, MOSS]) expect(p.x === c.x && p.z === c.z, `${at} ${'id' in p ? p.id : ''}`).toBe(false);
    }
    // the winding sleepers up from the bridge to the tree (rendering/ElderGrove: within 0.8 of the bend, z −2 to 3) stay dry
    for (const c of cells(POND)) expect(c.z >= -2 && c.z <= 3 && Math.abs(c.x + 0.5 - (-19 + 1.2 * Math.sin(c.z * 0.76))) <= 0.8, `${c.x},${c.z}`).toBe(false);
  });

  it('leaves the ways through the grove open: Bloombot wades it, and walks from the gate to the tree and on round it', () => {
    const sim = garden(gen);
    open(sim);
    const w = new Walker(sim);
    for (const c of cells(POND)) expect(w.fits(GROUND, c.x + 0.5, c.z + 0.5), `${c.x},${c.z}`).toBe(true);
    // from just inside the hedge to the foot of the tree, and from there to the ground north of the pond
    const [gx, gz] = GROVE.gate.cells[0];
    const beside = (q: { x: number; z: number; w: number; d: number }) => (x: number, z: number) =>
      x >= q.x - 1 && x <= q.x + q.w && z >= q.z - 1 && z <= q.z + q.d && !inRect(q, x, z);
    const toTree = w.path(GROUND, gx - 1.5, gz + 0.5, beside(TREE), TREE);
    expect(toTree?.length).toBeGreaterThan(0);
    const far = { x: POND.x, z: POND.z - 2 };
    const round = w.path(GROUND, TREE.x + 0.5, TREE.z + TREE.d + 0.5, (x, z) => x === far.x && z === far.z, far);
    expect(round?.length).toBeGreaterThan(0);
    // and Moss can come over from where it lives
    const moss = w.path(GROUND, MOSS.x + 0.5, MOSS.z + 0.5, beside(TREE), TREE);
    expect(moss?.length).toBeGreaterThan(0);
  });

  it('is a silted hollow while the grove is dead, and water once Bloombot restores it', () => {
    const sim = garden(gen);
    open(sim);
    for (const t of pondTiles(sim)) {
      expect(t.ground).not.toBe('restored');
      expect(sim.water.bodyAt(t)).toBeUndefined();
    }
    for (const t of pondTiles(sim)) sim.restoration.complete(t, 'pulse');
    const body = sim.water.bodyAt(pondTiles(sim)[0])!;
    expect(body).toBeDefined();
    for (const t of pondTiles(sim)) expect(sim.water.bodyAt(t)).toBe(body);
    expect(sim.water.dormant(body)).toBe(false);
    expect(sim.water.levelOf(body.id)).toBeGreaterThan(WATER_NET.dryBelow);
  });

  it('holds water when the Elder Tree wakes, even if Bloombot never touched it, and after a reload', () => {
    const sim = garden(gen);
    wakeTree(sim);
    expect(sim.areas.fog(GROVE.id)).toBe('cleared');
    const check = (s: Sim) => {
      const body = s.water.bodyAt(pondTiles(s)[0])!;
      expect(body).toBeDefined();
      for (const t of pondTiles(s)) {
        expect(t.ground, `${t.x},${t.z}`).toBe('restored');
        expect(s.water.bodyAt(t)).toBe(body);
      }
      expect(s.water.dormant(body)).toBe(false);
      expect(s.water.levelOf(body.id)).toBeGreaterThan(WATER_NET.dryBelow);
    };
    check(sim);
    check(new Sim(saver.deserialize(saver.serialize(sim.state))!));
  });

  it('nothing can be built or laid in it', () => {
    const sim = garden(gen);
    wakeTree(sim);
    sim.state.salvage!.keepers.tide ??= { step: 'request1' }; // planters open with Timber (Tide)
    for (const [k, v] of Object.entries(sim.build.recipe('planter') ?? {})) sim.inventory.addToStore(k as 'scrap', v!);
    expect(sim.build.check('planter', GROUND, POND.x, POND.z).reason).toMatch(/Keeper’s pond/);
    expect(sim.build.footprintProblem(GROUND, POND.x, POND.z + 1, 1, ['restored'])).toMatch(/Keeper’s pond/);
  });
});

describe('Moss’s pond in older saves', () => {
  /** A saved game as JSON, with its ground layer, to edit before loading. */
  const edited = (raw: string, edit: (layer: Record<string, unknown>, json: Record<string, unknown>) => void) => {
    const json = JSON.parse(raw);
    edit(json.layers.find((l: { kind: string }) => l.kind === 'ground'), json);
    return new Sim(saver.deserialize(JSON.stringify(json))!);
  };

  it('the pond layout moved on for it, so saves checked before are checked once more for Elder Grove alone', () => {
    expect(PONDS_LAYOUT).toBeGreaterThanOrEqual(3);
    expect(PONDS_MOVED[3]).toEqual(['elderGrove']);
  });

  it.each([
    ['pre-story/c-ring-one.json', 'Moss met, the tree asleep'],
    ['pre-story/e-great-bloom.json', 'the whole island woken'],
    ['layout/late.json', 'the grove’s fog lifted'],
  ])('%s (%s): the pond is there, a hollow where the ground is dead and water where it is green', (name) => {
    const raw = fixture(name);
    const before = JSON.parse(raw) as GameState;
    expect(groundOf(before).pondsChecked).toBe(2); // checked against the layout before this pond
    const sim = new Sim(saver.deserialize(raw)!);
    const ground = groundOf(sim.state);
    expect(ground.pondsChecked).toBe(PONDS_LAYOUT);
    expect(ground.dryPonds ?? []).toEqual(groundOf(before).dryPonds ?? []);
    expect(sim.state.machines).toEqual(before.machines);
    const level = sim.grid.get(GROUND, TREE.x, TREE.z)!.level;
    for (const t of pondTiles(sim)) {
      expect(t.feature, `${t.x},${t.z}`).toBe('water');
      expect(t.blocked).toBe(false);
      expect(t.level).toBe(level);
      // its ground is what the save left it: green ground is water at once, dead ground a hollow to pulse
      expect(!!sim.water.bodyAt(t)).toBe(t.ground === 'restored');
    }
    // every other Keeper's pond is where it was
    for (const r of REGIONS) for (const q of r.ponds ?? []) expect(sim.grid.get(GROUND, q.x, q.z)!.feature, r.id).toBe('water');
    // restoring it fills it, as any Keeper's pond
    for (const t of pondTiles(sim)) sim.restoration.complete(t, 'pulse');
    expect(sim.water.bodyAt(pondTiles(sim)[0])).toBeDefined();
    // and the save settles: the next load finds the same pond and is not checked again
    const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(groundOf(again.state).pondsChecked).toBe(PONDS_LAYOUT);
    expect(groundOf(again.state).dryPonds ?? []).toEqual(ground.dryPonds ?? []);
    for (const t of pondTiles(again)) expect(again.water.bodyAt(t)).toBeDefined();
  });

  it('an older save that wakes the Elder Tree afterwards gets the pond full for Moss’s line', () => {
    const sim = new Sim(saver.deserialize(fixture('pre-story/c-ring-one.json'))!);
    wakeTree(sim);
    for (const t of pondTiles(sim)) expect(sim.water.bodyAt(t), `${t.x},${t.z}`).toBeDefined();
  });

  it.each([
    ['a decoration', (_: Record<string, unknown>, json: Record<string, unknown>) => {
      json.cozy = { ...((json.cozy as object) ?? {}), decor: { [`${GROUND}|${POND.x}|${POND.z + 1}`]: 'bench' } };
    }],
    ['a laid square', (_: Record<string, unknown>, json: Record<string, unknown>) => {
      json.laid = { ...((json.laid as object) ?? {}), footpath: [`${POND.x + 1},${POND.z}`] };
    }],
    ['a pipe', (_: Record<string, unknown>, json: Record<string, unknown>) => {
      const water = (json.water as { levels: Record<string, number>; pipes?: string[] }) ?? { levels: {} };
      json.water = { ...water, pipes: [...(water.pipes ?? []), `${POND.x},${POND.z + 2}`].sort() };
    }],
  ] as const)('with %s already on its spot the pond stays dry land there, and waking the tree floods nothing', (_, put) => {
    const base = saver.serialize(garden(ISLAND_GEN).state);
    const sim = edited(base, (layer, json) => {
      layer.pondsChecked = 2;
      delete layer.dryPonds;
      put(layer, json);
    });
    const ground = groundOf(sim.state);
    expect(ground.pondsChecked).toBe(PONDS_LAYOUT);
    expect(ground.dryPonds).toEqual(['elderGrove']);
    for (const t of pondTiles(sim)) expect(t.feature, `${t.x},${t.z}`).not.toBe('water');
    wakeTree(sim);
    for (const t of pondTiles(sim)) {
      expect(t.feature).not.toBe('water');
      expect(sim.water.bodyAt(t)).toBeUndefined();
    }
    // it stays so through the next save and load
    const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(groundOf(again.state).dryPonds).toEqual(['elderGrove']);
    expect(again.grid.get(GROUND, POND.x, POND.z)!.feature).not.toBe('water');
  });

  it('checking for the new pond leaves every other region’s pond as the earlier check found it', () => {
    const tide = REGIONS.find((r) => r.id === 'saltwind')!.ponds![0];
    const base = saver.serialize(garden(ISLAND_GEN).state);
    // checked before, Tock's pond dried then; a bench written onto Tide's pool since must not dry it now
    const sim = edited(base, (layer, json) => {
      layer.pondsChecked = 2;
      layer.dryPonds = ['clockPlaza'];
      json.cozy = { ...((json.cozy as object) ?? {}), decor: { [`${GROUND}|${tide.x}|${tide.z}`]: 'bench' } };
    });
    expect(groundOf(sim.state).dryPonds).toEqual(['clockPlaza']);
    expect(sim.grid.get(GROUND, tide.x, tide.z + 1)!.feature).toBe('water');
    expect(sim.grid.get(GROUND, POND.x, POND.z)!.feature).toBe('water');
  });

  describe('the broken pots that stood on its bank (eg-e5)', () => {
    const E5 = GROVE.piles.find((p) => p.id === 'eg-e5')!;
    const OLD = { x: -19, z: -1 };

    it('moved off the bank with this layout, onto open, level grove ground on both layouts', () => {
      expect(PILES_MOVED[3]).toEqual(['eg-e5']);
      for (const gen of [ISLAND_GEN, OLD_CITY_GEN]) {
        const sim = garden(gen);
        const t = sim.grid.get(GROUND, E5.x, E5.z)!;
        expect(t.prop).toBe('pile:eg-e5');
        expect(Math.abs(t.level! - sim.grid.get(GROUND, E5.x + 1, E5.z)!.level!)).toBeLessThan(0.3);
        expect(sim.grid.get(GROUND, OLD.x, OLD.z)!.blocked).toBe(false);
        expect(sim.grid.get(GROUND, OLD.x, OLD.z)!.prop).toBeUndefined();
      }
    });

    it.each([
      ['untouched', undefined],
      ['half salvaged', 2],
      ['emptied', 0],
    ] as const)('an older save with it %s finds it at its new spot, never a pile with nothing in it', (_, left) => {
      const base = saver.serialize(garden(ISLAND_GEN).state);
      const sim = edited(base, (layer, json) => {
        layer.pondsChecked = 2;
        const sv = json.salvage as { piles: Record<string, number>; since?: Record<string, number> };
        if (left !== undefined) {
          sv.piles['eg-e5'] = left;
          sv.since = { ...(sv.since ?? {}), 'eg-e5': 0 };
        }
      });
      const t = sim.grid.get(GROUND, E5.x, E5.z)!;
      expect(t.blocked).toBe(true);
      expect(t.prop).toBe('pile:eg-e5');
      expect(sim.salvage.left('eg-e5')).toBe(left === 2 ? 2 : sim.salvage.size(E5));
      expect(sim.salvage.pileAt(E5.x, E5.z)?.id).toBe('eg-e5');
      expect(sim.salvage.pileAt(OLD.x, OLD.z)).toBeUndefined();
      expect(sim.grid.get(GROUND, OLD.x, OLD.z)!.blocked).toBe(false);
    });

    it.each([
      ['a decoration', (json: Record<string, unknown>) => {
        json.cozy = { ...((json.cozy as object) ?? {}), decor: { [`${GROUND}|${E5.x}|${E5.z}`]: 'bench' } };
      }],
      ['a laid square', (json: Record<string, unknown>) => {
        json.laid = { ...((json.laid as object) ?? {}), footpath: [`${E5.x},${E5.z}`] };
      }],
      ['a pipe', (json: Record<string, unknown>) => {
        const water = (json.water as { levels: Record<string, number>; pipes?: string[] }) ?? { levels: {} };
        json.water = { ...water, pipes: [...(water.pipes ?? []), `${E5.x},${E5.z}`].sort() };
      }],
    ] as const)('with %s on its new spot in an older save, it is left out there, for good', (_, put) => {
      const base = saver.serialize(garden(ISLAND_GEN).state);
      for (const digChecked of [true, false]) {
        const sim = edited(base, (layer, json) => {
          layer.pondsChecked = 2;
          if (!digChecked) {
            delete layer.digChecked;
            delete layer.digSkip;
          }
          (json.salvage as { piles: Record<string, number> }).piles['eg-e5'] = 0;
          put(json);
        });
        const ground = groundOf(sim.state);
        expect(ground.digSkip).toContain('eg-e5');
        const t = sim.grid.get(GROUND, E5.x, E5.z)!;
        expect(t.prop).toBeUndefined();
        expect(sim.salvage.left('eg-e5')).toBe(0);
        expect(sim.salvage.pileAt(E5.x, E5.z)).toBeUndefined();
        expect(sim.state.salvage!.piles['eg-e5']).toBeUndefined();
        // time passing never stands it back over what the player made
        sim.advance(600);
        expect(sim.grid.get(GROUND, E5.x, E5.z)!.prop).toBeUndefined();
        const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
        expect(groundOf(again.state).digSkip).toContain('eg-e5');
        expect(again.grid.get(GROUND, E5.x, E5.z)!.prop).toBeUndefined();
      }
    });

    it('a new game and a save checked for it leave it be', () => {
      const sim = garden(ISLAND_GEN);
      expect(groundOf(sim.state).digSkip ?? []).not.toContain('eg-e5');
      const base = saver.serialize(sim.state);
      const later = edited(base, (layer, json) => {
        layer.pondsChecked = PONDS_LAYOUT;
        json.cozy = { ...((json.cozy as object) ?? {}), decor: { [`${GROUND}|${E5.x + 1}|${E5.z}`]: 'bench' } };
      });
      expect(groundOf(later.state).digSkip ?? []).not.toContain('eg-e5');
      expect(later.grid.get(GROUND, E5.x, E5.z)!.prop).toBe('pile:eg-e5');
    });
  });

  it('a save already checked for it is never checked again', () => {
    const base = saver.serialize(garden(ISLAND_GEN).state);
    const sim = edited(base, (layer, json) => {
      layer.pondsChecked = PONDS_LAYOUT;
      json.cozy = { ...((json.cozy as object) ?? {}), decor: { [`${GROUND}|${POND.x}|${POND.z}`]: 'bench' } };
    });
    expect(groundOf(sim.state).dryPonds ?? []).toEqual([]);
    expect(sim.grid.get(GROUND, POND.x, POND.z + 1)!.feature).toBe('water');
  });
});
