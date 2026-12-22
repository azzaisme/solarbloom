import { PARK } from '../core/Areas';
import type { MachineData, MaterialId, TileData } from '../core/types';
import { PARK_SET, REGIONS, gateThing, type PileDef } from '../data/oldcity';
import { allPiles } from '../core/OldCityLayout';
import { WAKE_GIFT } from './KeeperSystem';
import { MATERIALS } from '../data/salvage';
import { parseDecorKey, parseDecorValue } from '../core/Decor';
import { AREA_TYPES, PARK_LAYOUT } from '../data/city';
import { machineName } from '../data/machines';
import { GROUND } from '../core/GameState';
import type { Sim } from './Sim';
import { cellKey, Flood, Walker, type Steps } from './Walker';
import { WORDS } from '../ui/words';

/** "Scrap", "Scrap and Seeds", "Scrap, Copper and Seeds" */
const listNames = (ms: MaterialId[]) => {
  const n = ms.map((m) => MATERIALS[m].name);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : (n[0] ?? '');
};

/** What the suggestion's button does. */
export type SuggestionAction =
  | { kind: 'wake'; machineId: string }
  | { kind: 'focus'; x: number; z: number; /** a raised layer (a city rooftop); the ground when absent */ layer?: string }
  | { kind: 'wait'; seconds: number };

/**
 * #605 / #609 (E24): what a suggestion points at, so the card, the gold arrow, the beam and the minimap can all name
 * it ("the fountain", "Tally", "the way into Mast Row"). See ui/GoalSpot.ts.
 */
export type GoalKind = 'rest' | 'pile' | 'park' | 'fountain' | 'gate' | 'keeper' | 'landmark' | 'machine' | 'spot';
export interface Place {
  kind: GoalKind;
  /** short, for a label or a screen reader: "the fountain", "a Scrap pile", "Tally" */
  name: string;
}

/** Which part of the loop a hint is about (E23.1.5: every hint belongs to one). */
export type HintTopic = 'charge' | 'grid' | 'water' | 'farm' | 'keeper' | 'restore';

export interface Suggestion {
  /** One line: what to do next and why. */
  text: string;
  /** Button label. */
  label: string;
  action: SuggestionAction;
  topic: HintTopic;
  /** what the action points at (a focus or a wake) */
  place?: Place;
}

export interface Frontier {
  areaId: string;
  name: string;
  /** blocks (chunks) from the park */
  distance: number;
  share: number;
}

/**
 * The handles other E23 sub-epics add to Sim (E23.2 charge, E23.3 power, E23.4 water). Read structurally and
 * optionally, so the advisor runs before they land and picks each one up once it does.
 */
interface LoopHandles {
  /** E23.2.1 (ChargeSystem): `low` is true below CHARGE.lowShare; `share` is 0 (empty) … 1 (full). */
  charge?: { readonly low: boolean; readonly share?: number };
  /** E23.3.1: is this machine getting power right now? */
  power?: { isPowered(m: MachineData): boolean };
  /** E23.4.1: is this area short of water (its land fading)? */
  water?: { isLow(areaId: string): boolean };
}

/**
 * #644: the last flood from bloombot, per sim: started again when bloombot moves to another cell. The steps it may
 * take carry over from one flood to the next until something is built, cleared or opened.
 */
const reachCache = new WeakMap<Sim, { ways: string; walker: Walker; steps: Steps; from: string; flood: Flood }>();

/** Where bloombot is (its cell), or the fountain with no bot yet. */
function botCell(sim: Sim): { x: number; z: number } {
  const [fx, fz] = sim.areas.info(PARK).landmark;
  return { x: Math.floor(sim.bot?.x ?? sim.state.bot?.x ?? fx), z: Math.floor(sim.bot?.z ?? sim.state.bot?.z ?? fz) };
}

/**
 * #644: how far bloombot would walk to stand beside a footprint (`size` cells from x, z): on one of the cells round
 * it, or on it when it can be stood on. Undefined when there's no way there on foot (deep water, rubble, a cliff)
 * within the goal search. Show me where uses this so it never picks a goal across the canal while one on this side
 * would do.
 */
export function walkCost(sim: Sim, x: number, z: number, size = 1): number | undefined {
  return soonest(sim, [{ x, z, size }])?.cost;
}

/** The flood from where bloombot stands now (none off the ground layer). */
function floodFrom(sim: Sim): { walker: Walker; flood: Flood } | undefined {
  if ((sim.bot?.roofId ?? sim.state.bot?.roofId ?? GROUND) !== GROUND) return undefined;
  const b = botCell(sim);
  const sv = sim.state.salvage;
  const ways = `${sv?.opened.length ?? 0}|${sv?.abilities.length ?? 0}|${Object.values(sim.state.areas).filter((a) => !a.sealed).length}|${sim.edging?.version ?? 0}|${sim.grid.footprintVersion}`;
  const from = `${b.x},${b.z}`;
  let c = reachCache.get(sim);
  if (!c || c.ways !== ways) {
    const walker = new Walker(sim);
    const steps = walker.steps(GROUND);
    c = { ways, walker, steps, from, flood: new Flood(steps, b.x, b.z) };
    reachCache.set(sim, c);
  } else if (c.from !== from) {
    c.from = from;
    c.flood = new Flood(c.steps, b.x, b.z);
  }
  return c;
}

/**
 * Can a one-cell goal be reached from the cell beside it? A goal just across a drop needs the long way round. Count
 * adjacent approaches on its own terrace, including for solid piles. The gates themselves must still be approachable
 * from the locked side.
 */
const reaches = (sim: Sim, walker: Walker, cx: number, cz: number, x: number, z: number) => !!sim.gates.gateAt(x, z) || walker.stepOk(GROUND, cx, cz, x, z);

/** The first of these footprints bloombot would reach on foot, and how far that is. */
function soonest(sim: Sim, spots: readonly { x: number; z: number; size?: number }[]): { i: number; cost: number } | undefined {
  const c = spots.length ? floodFrom(sim) : undefined;
  if (!c) return undefined;
  const { walker, flood } = c;
  let at = -1;
  let least = Infinity;
  const arrive = (i: number, cx: number, cz: number, cost: number) => {
    if (cost > least || (cost === least && i >= at)) return;
    const { x, z, size = 1 } = spots[i];
    if (size === 1 && !reaches(sim, walker, cx, cz, x, z)) return;
    at = i;
    least = cost;
  };
  const around = (visit: (i: number, cx: number, cz: number) => void) =>
    spots.forEach(({ x, z, size = 1 }, i) => {
      for (let cz = z - 1; cz <= z + size; cz++) for (let cx = x - 1; cx <= x + size; cx++) visit(i, cx, cz);
    });
  // the ground the flood has covered already
  around((i, cx, cz) => {
    const cost = flood.at(cx, cz);
    if (cost !== undefined) arrive(i, cx, cz, cost);
  });
  if (flood.reach <= least) {
    // Cells come nearest first, so after the first arrival nothing can be nearer (one just as near may stand earlier in the list).
    const beside = new Map<number, number[]>();
    around((i, cx, cz) => {
      const k = cellKey(cx, cz);
      const list = beside.get(k);
      if (list) list.push(i);
      else beside.set(k, [i]);
    });
    while (flood.reach <= least) {
      const n = flood.next();
      if (!n) break;
      const list = beside.get(cellKey(n.x, n.z));
      if (list) for (const i of list) arrive(i, n.x, n.z, n.cost);
    }
  }
  return at < 0 ? undefined : { i: at, cost: least };
}

/**
 * The tile of these areas that bloombot would reach first on foot, of those `wanted` accepts (the earliest in
 * `areas.tiles` order when two are just as near). It looks outward from bloombot, so a whole region is never listed.
 */
function soonestTile(sim: Sim, ids: readonly string[], wanted: (t: TileData) => boolean): TileData | undefined {
  const c = floodFrom(sim);
  if (!c) return undefined;
  const rank = ids.map((id) => sim.areas.order(id));
  // each tile near the way: where it comes in the list, or null when it isn’t wanted
  const asked = new Map<number, { place: number; tile?: TileData } | null>();
  let best: TileData | undefined;
  let least = Infinity;
  let first = Infinity;
  c.flood.each((cx, cz, cost) => {
    if (cost > least) return true;
    for (let z = cz - 1; z <= cz + 1; z++)
      for (let x = cx - 1; x <= cx + 1; x++) {
        const k = cellKey(x, z);
        let near = asked.get(k);
        if (near === null) continue;
        if (!near) {
          for (let i = 0; i < rank.length && !near; i++) {
            const at = rank[i](x, z);
            if (at >= 0) near = { place: i * 1e7 + at };
          }
          const tile = near && sim.grid.get(GROUND, x, z);
          if (!near || !tile || !wanted(tile)) {
            asked.set(k, null);
            continue;
          }
          near.tile = tile;
          asked.set(k, near);
        }
        if ((cost === least && near.place >= first) || !reaches(sim, c.walker, cx, cz, x, z)) continue;
        [best, least, first] = [near.tile, cost, near.place];
      }
    return false;
  });
  return best;
}

/**
 * #644: of these, the one bloombot can walk to soonest; only when none can be reached, the one nearest in a straight
 * line (Show me where then leads as far as it can and says why it stops).
 */
export function nearestByFoot<T>(sim: Sim, list: readonly T[], at: (t: T) => { x: number; z: number; size?: number }): T | undefined {
  const near = soonest(sim, list.map(at));
  if (near) return list[near.i];
  const b = botCell(sim);
  let best: T | undefined;
  let bd = Infinity;
  for (const t of list) {
    const p = at(t);
    const d = Math.abs(p.x - b.x) + Math.abs(p.z - b.z);
    if (d < bd) [best, bd] = [t, d];
  }
  return best;
}

/** Farm machines (E23.5) whose neighbours the farm hint looks at. */
const FARM = new Set<string>(['planter', 'compostBin', 'bioDigester', 'soil']);

/**
 * E23.1.5: the advisor. One achievable next step, always about the new loop: bloombot's charge, the grid, water,
 * the farm, and the next Keeper (or restoring towards it). Nothing is ever bought or saved up for. Headless, so
 * tests can check it never comes up empty and every hint names its part of the loop.
 */
export class Advisor {
  constructor(private sim: Sim) {
    // Emptying a crate can open a shorter path before Bloombot takes a
    // single step. A refill can close that path while it is still standing.
    sim.bus.on('pile.salvaged', ({ left }) => {
      if (left === 0) reachCache.delete(sim);
    });
    sim.bus.on('pile.refilled', () => reachCache.delete(sim));
  }

  private get loop(): LoopHandles {
    return this.sim as unknown as LoopHandles;
  }

  /** The open (revealed, not cleared) area closest to the park. */
  nearestFrontier(): Frontier | undefined {
    const s = this.sim;
    const open = s.areas.revealed().filter((id) => id !== PARK && s.areas.fog(id) !== 'cleared');
    if (!open.length) return undefined;
    const id = open.sort((a, b) => s.areas.info(a).distance - s.areas.info(b).distance || (a < b ? -1 : 1))[0];
    const a = s.areas.info(id);
    return { areaId: id, name: AREA_TYPES[a.type].name, distance: a.distance, share: s.areas.share(id) };
  }

  suggest(): Suggestion {
    return this.chargeStep() ?? this.wakeStep() ?? this.gridStep() ?? this.waterStep() ?? this.farmStep() ?? this.keeperStep() ?? this.restoreStep() ?? this.explore();
  }

  /**
   * E23.2: low on charge → the nearest place to rest: a powered charger or bench, or home (standing still by the
   * fountain or the house always charges). #613: the line names the place, and Show me where leads there.
   */
  chargeStep(): Suggestion | undefined {
    if (!this.loop.charge?.low) return undefined;
    const rest = this.restSpot();
    const text = rest.machine ? `Bloombot is running low. Rest at ${rest.name} to charge up.` : `Bloombot is running low. Stand still by ${rest.name} for a while to charge up.`;
    return { topic: 'charge', text, label: '⚡ Show me where', action: { kind: 'focus', x: rest.x, z: rest.z }, place: { kind: 'rest', name: rest.name } };
  }

  /**
   * #613: the resting place nearest bloombot: a powered charger or bench, else home. Home is the fountain or the
   * house (Charge.atHome): the spot named is a cell just in front of it, inside its resting reach.
   */
  restSpot(): { x: number; z: number; name: string; machine: boolean } {
    const s = this.sim;
    const [fx, fz] = s.areas.info(PARK).landmark;
    const bx = s.bot?.x ?? s.state.bot?.x ?? fx;
    const bz = s.bot?.z ?? s.state.bot?.z ?? fz;
    const dist = (x: number, z: number) => Math.hypot(x + 0.5 - bx, z + 0.5 - bz);
    const f = s.state.machines.find((m) => m.type === 'core' && s.areas.areaOf(m) === PARK);
    const shed = PARK_SET.shed;
    // a cell bloombot can stand on beside it (benches and props crowd the fountain), nearest bloombot
    const walker = new Walker(s);
    const beside = (x0: number, z0: number, size: number) => {
      let best: { x: number; z: number } | undefined;
      for (let r = 1; r <= 2 && !best; r++)
        for (let z = z0 - r; z < z0 + size + r; z++)
          for (let x = x0 - r; x < x0 + size + r; x++) {
            if (x >= x0 && x < x0 + size && z >= z0 && z < z0 + size) continue;
            if (!walker.walkable(GROUND, x, z)) continue;
            if (!best || dist(x, z) < dist(best.x, best.z)) best = { x, z };
          }
      return best ?? { x: x0, z: z0 + size };
    };
    const homes = [
      { ...beside(f?.x ?? fx, f?.z ?? fz, f?.size ?? 2), name: 'the fountain', machine: false },
      { ...beside(shed.x, shed.z, shed.size), name: 'the house', machine: false },
    ];
    const pads = s.state.machines
      .filter((m) => m.type === 'charger' && this.powered(m) && m.roofId === GROUND)
      .map((m) => ({ x: m.x, z: m.z, name: `the ${machineName(m).toLowerCase()}`, machine: true }));
    // Benches are props or player decorations. They never appear in the
    // machine list. Only a repaired park bench can charge a visitor.
    for (const { at: [x, z], prop } of PARK_LAYOUT.props) {
      if (prop !== 'bench' || !s.state.rest?.mended.length) continue;
      const bench = s.rest.benchAt(x, z);
      if (bench && s.rest.usable(bench)) pads.push({ x, z, name: 'the bench', machine: true });
    }
    for (const [key, value] of Object.entries(s.state.cozy?.decor ?? {})) {
      if (parseDecorValue(value).kind !== 'bench') continue;
      const at = parseDecorKey(key);
      if (at?.roofId === GROUND) pads.push({ x: at.x, z: at.z, name: 'the bench', machine: true });
    }
    // A bench across the canal is no help when a reachable one is further inland.
    return nearestByFoot(s, [...pads, ...homes], p => p)!;
  }

  /** A region's landmark ready to wake. */
  wakeStep(): Suggestion | undefined {
    const s = this.sim;
    for (const id of s.areas.revealed()) {
      if (id === PARK || s.areas.fog(id) === 'cleared' || !s.areas.ready(id)) continue;
      const lm = s.areas.landmark(id);
      const name = s.areas.info(id).landmarkName;
      if (lm) return { topic: 'keeper', text: `Press {interact} at ${name} to hand over supplies.`, label: `✨ Wake the ${name}`, action: { kind: 'wake', machineId: lm.id }, place: { kind: 'landmark', name: `the ${name}` } };
    }
    return undefined;
  }

  /** E23.3: a machine that has gone dark (off the grid, or the grid is short). */
  gridStep(): Suggestion | undefined {
    const p = this.loop.power;
    if (!p) return undefined;
    const dark = this.nearest(this.sim.state.machines.filter((m) => !m.starter && m.type !== 'core' && !p.isPowered(m)));
    if (!dark) return undefined;
    return { topic: 'grid', text: 'A machine has gone dark. Join it to a Solar Panel or a Wind Turbine with power poles.', label: '⚡ Show me where', action: { kind: 'focus', x: dark.x, z: dark.z }, place: { kind: 'machine', name: `the ${machineName(dark).toLowerCase()}` } };
  }

  /** E23.4: an open area whose water is low (its land fading). */
  waterStep(): Suggestion | undefined {
    const w = this.loop.water;
    if (!w) return undefined;
    const s = this.sim;
    const id = s.areas.revealed().find((a) => !s.areas.sealed(a) && w.isLow(a));
    if (!id) return undefined;
    const [x, z] = s.areas.info(id).landmark;
    return { topic: 'water', text: 'The ground here is drying out. Build a pump, a pipe or a reservoir nearby to water it.', label: '💧 Show me where', action: { kind: 'focus', x, z }, place: { kind: 'spot', name: `the ${AREA_TYPES[s.areas.info(id).type].name.toLowerCase()}` } };
  }

  /** E23.5: a farm machine with dead ground beside it. */
  farmStep(): Suggestion | undefined {
    const s = this.sim;
    // #918: the farm soil squares in use are farm too
    for (const m of [...s.state.machines, ...s.farm.soilBeds()]) {
      if (!FARM.has(m.type)) continue;
      const t = s.grid.tilesNear(m, 1).find((n) => n.ground !== 'restored' && s.restoration.checkPulse(n).ok);
      if (t) return { topic: 'farm', text: 'Your farm needs green ground nearby. Press {pulse} on the bare soil next to it.', label: '🌱 Show me where', action: { kind: 'focus', x: t.x, z: t.z }, place: { kind: 'spot', name: 'the ground by your farm' } };
    }
    return undefined;
  }

  /** Once a way is open, direct the player through it before suggesting another gate. */
  sleepingKeeper(): Suggestion | undefined {
    const s = this.sim;
    if (!s.fountain.tier) return;
    const asleep = REGIONS.filter(r => s.gates.isOpen(r.gate.id) && s.keepers.visible(r.keeper)
      && s.keepers.step(r.keeper) === 'asleep').map(r => s.keepers.def(r.keeper));
    const k = nearestByFoot(s, asleep, k => k);
    if (!k) return;
    if (s.keepers.state(k.id).pulsed && !s.keepers.giftMaterial()) {
      const pile = this.nearestPile(['scrap', 'seeds']);
      if (pile && walkCost(s, pile.x, pile.z) !== undefined) {
        const n = WAKE_GIFT - s.inventory.count(pile.material);
        return this.supplyStep(pile, n, k.name);
      }
    }
    return { topic: 'keeper', text: s.keepers.hint(k.id), label: `Find ${k.name}`,
      action: { kind: 'focus', x: k.x, z: k.z }, place: { kind: 'keeper', name: k.name } };
  }

  private supplyStep(p: PileDef, n: number, forWhom: string): Suggestion {
    const name = MATERIALS[p.material].name;
    return { topic: 'keeper', text: `Hold {interact} to gather ${n} more ${name} for ${forWhom}.`,
      label: 'Show me where', action: { kind: 'focus', x: p.x, z: p.z },
      place: { kind: 'pile', name: p.model === 'crate' ? 'the glowing crate' : `a ${name} pile` } };
  }

  /** The named patch is only part of a region. Once its works run, finish the
   * region quota before collecting supplies. Deliver at the landmark itself. */
  deliveryStep(id: string): Suggestion | undefined {
    const s = this.sim;
    const k = s.keepers.def(id);
    const r = s.keepers.region(id);
    const landmark = s.keepers.step(id) === 'landmark';
    if (s.areas.fog(r.id) === 'hidden' || (!landmark && s.keepers.step(id) !== 'request1')) return;
    if (landmark) {
      const left = s.areas.need(r.id) - s.areas.counts(r.id).restored;
      if (left > 0) {
        const tile = soonestTile(s, [r.id], t => s.restoration.isEligible(t) && s.restoration.checkPulse(t).ok);
        if (tile)
          return { topic: 'keeper', text: `Press {pulse} to restore ${r.name} · ${left} ${left === 1 ? 'tile' : 'tiles'} left`,
            label: 'Show me where', action: { kind: 'focus', x: tile.x, z: tile.z }, place: { kind: 'spot', name: r.name } };
      }
    }
    const wants = s.keepers.wants(id) ?? {};
    const missing = (Object.keys(wants) as MaterialId[]).filter(m => s.inventory.count(m) < wants[m]!);
    const pile = this.nearestPile(missing);
    if (pile && walkCost(s, pile.x, pile.z) !== undefined)
      return this.supplyStep(pile, wants[pile.material]! - s.inventory.count(pile.material), landmark ? r.landmark.name : k.name);
    if (missing.includes('biomass')) {
      const t = soonestTile(s, [r.id, PARK], t => s.gather.canGather(t));
      if (t)
        return { topic: 'keeper', text: `Hold {interact} to gather Greens for ${r.landmark.name}.`,
          label: 'Show me where', action: { kind: 'focus', x: t.x, z: t.z }, place: { kind: 'spot', name: 'flowering ground' } };
    }
    // A material may first appear in a neighbouring region. Only lead to
    // gates that can actually be opened from this side.
    if (missing.length) {
      for (const q of REGIONS) {
        if (s.gates.problem(q.gate)) continue;
        const [x, z] = q.gate.cells[0];
        if (walkCost(s, x, z) === undefined) continue;
        const source = q.piles.find(p => missing.includes(p.material) && s.salvage.left(p.id) > 0);
        if (source)
          return { topic: 'keeper', text: `Open the way to ${q.name} for ${MATERIALS[source.material].name}.`,
            label: 'Show me where', action: { kind: 'focus', x, z }, place: { kind: 'gate', name: `the way into ${q.name}` } };
      }
    }
    const lm = landmark && s.areas.landmark(r.id);
    if (lm) return { topic: 'keeper', text: s.keepers.hint(id), label: 'Show me where',
      action: { kind: 'wake', machineId: lm.id }, place: { kind: 'landmark', name: r.landmark.name } };
    return undefined;
  }

  /**
   * The next Keeper: the pinned request; else a shut region bloombot can open now; else the fountain's next tier
   * (which gives the abilities gates need); else the nearest shut region and what it still waits for.
   */
  keeperStep(): Suggestion | undefined {
    const s = this.sim;
    const pinned = s.keepers.pinned();
    if (pinned) {
      const k = s.keepers.def(pinned.id);
      // #787: its landmark waits on the region's works: lead to the dark piece and say what to build there
      const w = s.keepers.step(pinned.id) === 'landmark' ? s.works.def(k.region) : undefined;
      if (w && !s.works.running(k.region)) return { topic: 'keeper', text: pinned.text, label: '🔧 Show me where', action: { kind: 'focus', x: w.x, z: w.z }, place: { kind: 'machine', name: w.name } };
      const delivery = this.deliveryStep(k.id);
      if (delivery) return delivery;
      return { topic: 'keeper', text: pinned.text, label: `🤖 Find ${k.name}`, action: { kind: 'focus', x: k.x, z: k.z }, place: { kind: 'keeper', name: k.name } };
    }
    const sleeping = this.sleepingKeeper();
    if (sleeping) return sleeping;
    const shut = REGIONS.filter((q) => q.gate.opensRegion !== false && !s.gates.isOpen(q.gate.id));
    const gate = (r: (typeof REGIONS)[number], text: string): Suggestion => {
      const [x, z] = r.gate.cells[0];
      return { topic: 'keeper', text, label: '🤖 Show me the way', action: { kind: 'focus', x, z }, place: { kind: 'gate', name: `the way past ${gateThing(r.gate)}` } };
    };
    // #644: of the ways bloombot can open now, the one it can walk up to soonest
    const open = nearestByFoot(s, shut.filter((q) => !s.gates.problem(q.gate)), (q) => ({ x: q.gate.cells[0][0], z: q.gate.cells[0][1] }));
    if (open) return gate(open, `A robot sleeps past ${gateThing(open.gate)}. You can get through now: walk up to it.`);
    const f = this.fountainStep();
    if (f) return f;
    if (shut[0]) return gate(shut[0], `A robot sleeps past ${gateThing(shut[0].gate)}. ${s.gates.wayText(shut[0].gate)}`);
    return undefined;
  }

  /**
   * The fountain's next tier, one step at a time: bring what bloombot carries for it; else salvage the nearest pile
   * of what it still wants; else what its own condition asks (park ground to restore; landmarks wake through the
   * Keepers above). Its tiers give the abilities the gates need.
   */
  fountainStep(): Suggestion | undefined {
    const s = this.sim;
    const t = s.fountain.next();
    if (!t) return undefined;
    const [fx, fz] = s.areas.info(PARK).landmark;
    const wanted = (Object.keys(t.delivery) as string[]).filter((k) => k !== 'biomass' && s.fountain.remaining(k as MaterialId) > 0) as MaterialId[];
    const carried = wanted.filter((m) => s.inventory.available(m) > 0);
    // carrying enough of something (or as much as the piles in reach give): take it to the fountain
    const missing = wanted.filter((m) => s.inventory.available(m) < s.fountain.remaining(m));
    const enough = wanted.some((m) => s.inventory.available(m) >= s.fountain.remaining(m));
    const pile = this.nearestPile(missing);
    const them = carried.length > 1 ? 'them' : 'it';
    const take = (): Suggestion => ({ topic: 'keeper', text: `Take the ${listNames(carried)} to the fountain and press {interact} to hand ${them} over.`, label: '⛲ Show me', action: { kind: 'focus', x: fx, z: fz }, place: { kind: 'fountain', name: 'the fountain' } });
    if (carried.length && (enough || !pile)) return take();
    if (pile) {
      const material = MATERIALS[pile.material];
      const crate = pile.model === 'crate';
      const text = crate ? `Hold {interact} to salvage the glowing crate.`
        : pile.dig ? `Hold {interact} to dig for ${material.name}.`
        : `Hold {interact} to salvage ${material.name} from a glinting pile.`;
      return { topic: 'keeper', text, label: `${material.icon} Show me where`, action: { kind: 'focus', x: pile.x, z: pile.z }, place: { kind: 'pile', name: crate ? 'the glowing crate' : `a ${material.name} pile` } };
    }
    // #609: what it still wants lies only past a way bloombot can open now: open it
    if (missing.length && !pile) {
      const r = REGIONS.find((q) => {
        if (s.gates.isOpen(q.gate.id) || s.gates.problem(q.gate)) return false;
        const area = s.areas.areaOf({ roofId: GROUND, x: q.patch.x, z: q.patch.z });
        return allPiles().some((p) => missing.includes(p.material) && s.salvage.left(p.id) > 0 && s.areas.areaOf({ roofId: GROUND, x: p.x, z: p.z }) === area);
      });
      if (r) {
        const [x, z] = r.gate.cells[0];
        const what = missing.map((m) => MATERIALS[m].name).join(' and ');
        return { topic: 'keeper', text: `There's more ${what} past ${gateThing(r.gate)}. You can get through now: walk up to it.`, label: '🤖 Show me the way', action: { kind: 'focus', x, z }, place: { kind: 'gate', name: `the way past ${gateThing(r.gate)}` } };
      }
    }
    if (carried.length) return take();
    const c = s.fountain.condition(t);
    if (!c.done && t.needs.parkTiles !== undefined) {
      // the old drone sleeps on its lamp: once a few patches are green, point the player to it (a helper for the park)
      const lamp = s.drones.oldAsleep && c.have >= 4 ? s.machine(s.drones.oldHomeId()) : undefined;
      if (lamp)
        return {
          topic: 'restore',
          text: 'An old drone is fast asleep on the lamp by the fountain. Walk up to the lamp and press {interact} to wake it, and the drone will follow you and help turn the park green.',
          label: '🛸 Show me where',
          action: { kind: 'focus', x: lamp.x, z: lamp.z },
          place: { kind: 'machine', name: 'the old lamp' },
        };
      const tile = this.parkTile();
      if (tile) return { topic: 'restore', text: WORDS.objective.greenPark(Math.min(c.have, c.need), c.need), label: '🌱 Show me where', action: { kind: 'focus', x: tile.x, z: tile.z }, place: { kind: 'park', name: 'the park' } };
    }
    return undefined;
  }

  /**
   * The nearest pile with something left of one of these materials that bloombot can salvage now. #644: nearest on
   * foot (a pile across the canal loses to one on this side); one it can't reach only when it can reach none.
   */
  nearestPile(materials: MaterialId[]): PileDef | undefined {
    if (!materials.length) return undefined;
    const s = this.sim;
    const ok = allPiles().filter((p) => materials.includes(p.material) && s.salvage.left(p.id) > 0 && !s.salvage.problem(p.id));
    return nearestByFoot(s, ok, (p) => ({ x: p.x, z: p.z }));
  }

  /** Restoring towards the current goal: a tile at its edge, or in the park. */
  restoreStep(): Suggestion | undefined {
    const s = this.sim;
    const goal = s.state.progression.coreActivated ? s.areas.nextGoal() : undefined;
    const edge = (goal ? s.areas.entryTiles(goal).find((t) => s.restoration.checkPulse(t).ok) : undefined) ?? this.parkTile();
    if (!edge) return undefined;
    const where = goal && s.areas.areaOf(edge) === goal ? `the ${AREA_TYPES[s.areas.info(goal).type].name.toLowerCase()}` : 'the park';
    return { topic: 'restore', text: `Press {pulse} on the bare ground in ${where}: each patch you wake pushes the fog back.`, label: '🌱 Show me where', action: { kind: 'focus', x: edge.x, z: edge.z }, place: { kind: where === 'the park' ? 'park' : 'spot', name: where } };
  }

  private explore(): Suggestion {
    return { topic: 'restore', text: 'Head out past the park. There\'s more to find and bring back to life.', label: '🌿 Explore', action: { kind: 'wait', seconds: 5 } };
  }

  private powered(m: MachineData): boolean {
    return this.loop.power?.isPowered(m) ?? true;
  }

  /** The machine nearest bloombot (or the park's fountain, with no bot). */
  private nearest(list: MachineData[]): MachineData | undefined {
    const s = this.sim;
    const [fx, fz] = s.areas.info(PARK).landmark;
    const bx = s.state.bot?.x ?? fx;
    const bz = s.state.bot?.z ?? fz;
    let best: MachineData | undefined;
    let bd = Infinity;
    for (const m of list) {
      const d = Math.abs(m.x - bx) + Math.abs(m.z - bz);
      if (d < bd) [best, bd] = [m, d];
    }
    return best;
  }

  /** Before the fountain: a dead tile in the park that a pulse can restore, nearest the fountain. */
  private parkTile(): TileData | undefined {
    const s = this.sim;
    if (s.state.progression.coreActivated) return undefined;
    const [fx, fz] = s.areas.info(PARK).landmark;
    let best: TileData | undefined;
    let bd = Infinity;
    for (const t of s.areas.tiles(PARK)) {
      const d = Math.abs(t.x - fx) + Math.abs(t.z - fz);
      if (d >= bd || !s.restoration.isEligible(t) || !s.restoration.checkPulse(t).ok) continue;
      best = t;
      bd = d;
    }
    return best;
  }
}
