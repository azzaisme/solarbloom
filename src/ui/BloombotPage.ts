import type { AbilityId } from '../core/types';
import { UPGRADE_PART, type PartId } from '../data/botParts';
import { GROUND } from '../core/GameState';
import { PARK } from '../core/Areas';
import { KNACKS, PARK_GROWTH } from '../data/bloombot';
import { keeperById, regionById } from '../core/OldCityLayout';
import { WAKE_GIFT } from '../gameplay/KeeperSystem';
import { itemDef } from '../data/items';
import { PARK_SET } from '../data/oldcity';
import { PROJECTS, RESEARCH_UPGRADES, type ProjectDef } from '../data/research';
import { TIERS } from '../data/salvage';
import { MOVE_LEVEL_TWO, VAULTS } from '../data/moveSpots';
import type { ItemCost } from '../data/crafting';
import type { Sim } from '../gameplay/Sim';

/**
 * #620 (E24): Bloombot's page in the backpack. Everything it can grow into, in one place: the moves the fountain
 * teaches (Prune, Hover, Climb, Glide) and the five workshop upgrades with their levels, each with what it does, where
 * it stands and how to get the next one. Pure reads (tests check the words without a page); Backpack draws it.
 *
 * E25 (#626) adds each move's second level, from the workshop, with where it's used.
 * E25 (#629) grows this page: a turntable of Bloombot beside the list, the part each row changes lit up. Each row's
 * `part` names that part (BloombotVisuals' growth pieces) so the view can find it.
 */
export type BloombotRowKind = 'move' | 'move2' | 'park' | 'knack' | 'upgrade';
/** have: learned or at its top level; next: the one to work on now; later: not yet. */
export type BloombotRowState = 'have' | 'next' | 'later';

export interface BloombotRow {
  id: string;
  kind: BloombotRowKind;
  name: string;
  /** what it does, one short line */
  does: string;
  state: BloombotRowState;
  /** upgrades: the level now and the most it goes to */
  level?: number;
  max?: number;
  /** what the next level adds (upgrades below their top level) */
  next?: string;
  /** #624: what it comes to now, with everything that stacks on it (the hold rows: how long digging takes) */
  now?: string;
  /** how to get it, or its next level, in plain words */
  how: string;
  /** where Show me where leads (a cell on the ground), when there is somewhere to go */
  where?: { roofId: string; x: number; z: number; name: string };
  /** the part of Bloombot it changes (#629's turntable lights it) */
  part: PartId;
}

const MOVES: Record<AbilityId, { name: string; does: string }> = {
  prune: { name: 'Prune', does: 'Prunes a way through the dead hedges round the park.' },
  hover: { name: 'Hover', does: 'Floats over water too deep to wade.' },
  climb: { name: 'Climb', does: 'Climbs up onto the roofs.' },
  glide: { name: 'Glide', does: 'Glides down from the edge of a roof.' },
};

/** What each upgrade's levels do for Bloombot, and why that helps (the workshop's own line is shorter). */
const UPGRADE_DOES: Record<string, string> = {
  chargeCells: 'Bloombot holds more charge and can keep going longer before resting.',
  chargeEfficiency: 'Pulses and moves use less charge, so a full charge lasts longer.',
  sprint: 'Running uses less charge and goes a little faster.',
  pulseRadius: 'Each pulse brings back more ground at once.',
  backpack: 'Bloombot can carry 20 more of each thing.',
  // #624
  quickHands: 'Bloombot prunes through hedges and pries old vault doors open faster.',
  keenEye: 'Each pulse lights up piles and hidden things from further away. At level 3 they show on the map too.',
  sunSoak: 'Standing still in the sun slowly charges Bloombot, so it can top up anywhere by day.',
  lantern: 'Bloombot carries its own light at night, so dark streets are easier to see.',
  luckyPulse: 'Now and then a pulse on bare red ground turns up a few Seeds or Scrap.',
};


const listWords = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const costWords = (cost: ItemCost) => listWords(Object.entries(cost).map(([id, n]) => `${n} ${itemDef(id as never)?.name ?? id}`));

/** The fountain, as somewhere to go (a cell just in front of it). */
function fountainSpot(sim: Sim) {
  const [x, z] = sim.areas.info(PARK).landmark;
  return { roofId: GROUND, x, z: z + 2, name: 'the fountain' };
}

/** #783: the workbench beside the house, where research and upgrades are made (the square in front of it). */
function benchSpot(sim: Sim) {
  const f = sim.bench.front() ?? { x: PARK_SET.shed.door[0], z: PARK_SET.shed.door[1] };
  return { roofId: GROUND, x: f.x, z: f.z, name: 'the workbench' };
}

/** The four moves, in the order the fountain teaches them. */
export function moveRows(sim: Sim): BloombotRow[] {
  const have = sim.state.salvage?.abilities ?? [];
  const steps = TIERS.filter((t) => t.ability);
  const next = steps.find((t) => !have.includes(t.ability!));
  const now = sim.state.salvage?.tier ?? 0;
  const times = ['', 'once more', 'twice more', 'three more times', 'four more times'];
  return steps.map((t) => {
    const a = t.ability!;
    const m = MOVES[a];
    const learned = have.includes(a);
    const isNext = !learned && t === next;
    // what the player does is bring the fountain what it asks for; the step's name isn't something they know
    const left = Math.max(1, t.tier - now);
    const how = learned
      ? 'The fountain taught Bloombot this.'
      : left === 1
        ? 'The fountain teaches this once you bring everything on its list. The goal card at the top left shows what’s needed.'
        : `The fountain teaches this once you've brought everything it asks for ${times[left] ?? `${left} more times`}.`;
    return { id: a, kind: 'move', name: m.name, does: m.does, state: learned ? 'have' : isNext ? 'next' : 'later', how, where: learned ? undefined : fountainSpot(sim), part: 'marks' };
  });
}

/** How to open an upgrade that research hasn't opened yet. */
function openHow(sim: Sim, p: ProjectDef | undefined, move = false): string {
  const r = sim.research;
  if (!p) return 'Research at the workbench beside the house opens it.';
  const name = `“${p.name}”`;
  if (!r.on) return `The workbench beside the house can work out how to ${move ? 'do' : 'make'} this, once you wake another robot out in the city.`;
  if (r.running(p.id)) return `The workbench beside the house is working out ${name} now. ${move ? 'Bloombot learns the move' : 'You can make this'} once the work’s done.`;
  if (r.isOpen(p)) return `Go to the workbench beside the house and start ${name} in the Research tab. Then ${move ? 'Bloombot learns the move' : 'you can make this'}.`;
  if ('project' in p.opens) {
    const before = r.project(p.opens.project);
    return `The workbench beside the house has to work out “${before?.name ?? p.opens.project}” first, then ${name}.`;
  }
  return `Take a close look at ${r.findName(p.opens)} at the workbench beside the house. That opens ${name} in the Research tab.`;
}

/** E25 (#626): where each second level is used, while something there is still shut (a cell to stand on). */
function moveTwoSpot(sim: Sim, a: AbilityId): BloombotRow['where'] {
  const shut = (id: string) => !sim.state.salvage?.caches.includes(id);
  const at = (x: number, z: number, name: string) => ({ roofId: GROUND, x, z, name });
  if (a === 'prune') {
    const v = VAULTS.find((q) => shut(q.id));
    return v ? at(v.x, v.z + 1, 'an old vault') : undefined;
  }
  if (a === 'hover') return shut('s-sandbar') ? at(8, 47, 'the end of the jetty') : undefined;
  if (a === 'glide') return shut('s-oldPier') ? at(22, 47, 'the cliff east of the beach') : undefined;
  if (shut('s-marketRoof')) return at(29, 21, 'an old roof in the Old Market');
  return shut('s-boathouseRoof') ? at(-8, 27, 'the boathouse roof in Saltwind') : undefined;
}

/**
 * E25 (#626): each move's second level, worked out at the crafting table once the move itself is learned (Glide II
 * after Climb II). Learned, it says where it's used.
 */
export function moveTwoRows(sim: Sim): BloombotRow[] {
  const r = sim.research;
  return TIERS.filter((t) => t.ability).map((t) => {
    const a = t.ability!;
    const two = MOVE_LEVEL_TWO[a];
    const p = r.moveProject(a);
    const level = r.moveLevel(a);
    const have = level >= 2;
    const ready = level === 1 && !!p && (r.running(p.id) || r.isOpen(p));
    // the move that opens it at the workshop: the next one the fountain teaches (Glide II: Glide, then Climb II)
    const gate = p && 'move' in p.opens ? p.opens.move : a;
    // #663: Glide II waits on Climb II too, so say both steps
    const before = p && 'project' in p.opens ? r.project(p.opens.project) : undefined;
    const how = have
      ? two.where
      : !r.moveLevel(gate)
        ? before
          ? `Bloombot has to learn ${MOVES[gate].name} at the fountain first, and the workbench beside the house has to work out “${before.name}”. Then it can work out “${two.name}”.`
          : `Bloombot has to learn ${MOVES[gate].name} at the fountain first. Then the workbench beside the house can work out “${two.name}”.`
        : openHow(sim, p, true);
    const where = have ? moveTwoSpot(sim, a) : !r.moveLevel(gate) ? fountainSpot(sim) : benchSpot(sim);
    return { id: `${a}2`, kind: 'move2', name: two.name, does: two.does, state: have ? 'have' : ready ? 'next' : 'later', how, where, part: 'marks' }; // #629: the move's own mark lights up
  });
}

/** The workshop upgrades for Bloombot (#620 and #624), in data order. */
export function bloombotUpgradeRows(sim: Sim): BloombotRow[] {
  const r = sim.research;
  const open = r.upgrades();
  return RESEARCH_UPGRADES.filter((u) => u.branch === 'bloombot').map((u) => {
    const level = r.level(u.id);
    const max = u.levels.length;
    const project = PROJECTS.find((p) => 'upgrade' in p.gives && (p.gives as { upgrade: string }).upgrade === u.id);
    const isOpen = open.includes(u);
    const top = level >= max;
    const how = top
      ? 'As far as it goes.'
      : !isOpen
        ? openHow(sim, project)
        : `Go to the workbench beside the house and make level ${level + 1} in the Upgrade tab. You’ll need ${costWords(u.levels[level].cost)}.`;
    return {
      id: u.id,
      kind: 'upgrade',
      name: u.name,
      does: UPGRADE_DOES[u.id] ?? u.each,
      state: top ? 'have' : isOpen ? 'next' : 'later',
      level,
      max,
      next: top ? undefined : u.each,
      now: u.id === 'quickHands' ? pruneNow(sim) : undefined,
      how,
      where: top ? undefined : benchSpot(sim),
      part: UPGRADE_PART[u.id] ?? 'core',
    };
  });
}

/**
 * #622: what greening the park grows Bloombot into, in the order it comes. The count is the goal card's Park count
 * (the park's ground brought back to life), so the player can see it climb.
 */
export function parkRows(sim: Sim): BloombotRow[] {
  const g = sim.parkGrowth;
  const n = g.tiles();
  const next = g.next();
  return PARK_GROWTH.map((d) => {
    const have = g.step >= d.step;
    const isNext = d === next;
    const how = have
      ? 'Bloombot grew into this as the park came back to life.'
      : isNext
        ? `Keep bringing the park back to life around the fountain. This grows at ${d.tiles} on the goal card's Park count, and it's at ${Math.min(n, d.tiles)} now.`
        : `Keep bringing the park back to life. This grows at ${d.tiles} on the goal card's Park count.`;
    return { id: d.id, kind: 'park', name: d.name, does: d.does, state: have ? 'have' : isNext ? 'next' : 'later', level: Math.min(n, d.tiles), max: d.tiles, now: d.id === 'quick' ? digNow(sim) : undefined, how, where: have ? undefined : fountainSpot(sim), part: d.part };
  });
}

/**
 * #625: what the Keepers teach, one each, in map order. A Keeper teaches its knack as it wakes, so the way to one is
 * waking its Keeper: the ones Bloombot can reach now are next (Show me where goes to the sleeping Keeper), the ones
 * still out of reach are later.
 */
export function knackRows(sim: Sim): BloombotRow[] {
  return KNACKS.map((k) => {
    const d = keeperById(k.keeper)!;
    const place = regionById(d.region)?.name ?? 'the city';
    const have = sim.knacks.has(k.keeper);
    const reach = sim.keepers.visible(k.keeper);
    const stirred = !!sim.state.salvage?.keepers?.[k.keeper]?.pulsed;
    const how = have
      ? `${d.name} taught Bloombot this when it woke in ${place}.`
      : !reach
        ? `${d.name}, a robot asleep in ${place}, teaches this when it wakes. Find the way into ${place} first.`
        : stirred
          ? `${d.name} is stirring in ${place}. Bring ${WAKE_GIFT} of anything and say hello: ${d.name} wakes up and teaches this.`
          : `${d.name} is a robot asleep in ${place}. Pulse beside ${d.name}, then bring ${WAKE_GIFT} of anything. ${d.name} wakes up and teaches this.`;
    const where = have || !reach ? undefined : { roofId: GROUND, x: d.x, z: d.z + 1, name: d.name };
    return { id: `knack-${k.keeper}`, kind: 'knack', name: k.name, does: k.does, state: have ? 'have' : reach ? 'next' : 'later', how, where, part: 'knacks' };
  });
}

/** The whole page: moves, their second levels, what the park grew, the Keepers' knacks, then upgrades. */
export function bloombotRows(sim: Sim): BloombotRow[] {
  return [...moveRows(sim), ...moveTwoRows(sim), ...parkRows(sim), ...knackRows(sim), ...bloombotUpgradeRows(sim)];
}

/** The page's groups, in order, each with the count beside its title. */
export const BLOOMBOT_GROUPS: readonly { kind: BloombotRowKind; title: string; note: (rows: BloombotRow[]) => string }[] = [
  { kind: 'move', title: 'Moves', note: (rs) => `${rs.filter((r) => r.state === 'have').length} of ${rs.length} learned` },
  { kind: 'move2', title: 'Stronger moves', note: (rs) => `${rs.filter((r) => r.state === 'have').length} of ${rs.length} learned` },
  { kind: 'park', title: 'Grown with the park', note: (rs) => `${rs.filter((r) => r.state === 'have').length} of ${rs.length}` },
  { kind: 'knack', title: 'Knacks from the Keepers', note: (rs) => `${rs.filter((r) => r.state === 'have').length} of ${rs.length} learned` },
  {
    kind: 'upgrade',
    title: 'Upgrades',
    note: (rs) => `${rs.reduce((a, r) => a + (r.level ?? 0), 0)} of ${rs.reduce((a, r) => a + (r.max ?? 0), 0)} levels`,
  },
];

/** The heading over a row's "how" in the detail. */
export function howHeading(r: BloombotRow): string {
  if (r.kind === 'move2' && r.state === 'have') return 'Where to use it';
  if (r.kind === 'move' || r.kind === 'move2') return r.state === 'have' ? 'Learned' : 'How to learn it';
  if (r.kind === 'park') return r.state === 'have' ? 'Grown' : 'How it grows';
  if (r.kind === 'knack') return r.state === 'have' ? 'Learned' : 'How to learn it';
  return r.state === 'have' ? 'At its top level' : r.level ? 'The next level' : 'How to get it';
}

/** "Level 2 of 3" as pips (filled for each level). */
export const pips = (level: number, max: number) => '●'.repeat(Math.min(level, max)) + '○'.repeat(Math.max(0, max - level));

/** What a row's state reads as, for its chip. */
export function stateWords(r: BloombotRow): string {
  if (r.kind === 'move' || r.kind === 'move2' || r.kind === 'knack') return r.state === 'have' ? 'Learned' : r.state === 'next' ? 'Next' : 'Later';
  if (r.kind === 'park') return r.state === 'have' ? 'Grown' : r.state === 'next' ? `${r.level} of ${r.max}` : 'Later';
  if (r.state === 'have') return 'Top level';
  return `Level ${r.level} of ${r.max}`;
}

/** Seconds, as the page says them: "0.42 seconds", "1.4 seconds", "2 seconds". */
const secs = (n: number) => `${+n.toFixed(2)} second${n === 1 ? '' : 's'}`;

/** Nimble hands (the park): how long digging out a pile takes now. */
export function digNow(sim: Sim): string {
  return `Right now digging out a pile takes ${secs(sim.upgrades.salvageHold)}.`;
}

/** Quick hands: how long pruning through a hedge takes now (and a vault door, once Bloombot has the pry bar). */
export function pruneNow(sim: Sim): string {
  const vault = sim.research.moveLevel('prune') >= 2 ? `, and prying an old vault door ${secs(sim.upgrades.vaultHold)}` : '';
  return `Right now pruning through a hedge takes ${secs(sim.upgrades.pruneHold)}${vault}.`;
}
