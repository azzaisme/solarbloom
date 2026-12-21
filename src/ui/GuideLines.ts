import type { Action } from '../app/Bindings';
import type { MaterialId } from '../core/types';
import { PARK } from '../core/Areas';
import { REGIONS } from '../data/oldcity';
import { WORKS } from '../data/works';
import { MATERIALS } from '../data/salvage';
import type { Sim } from '../gameplay/Sim';

/**
 * #607 (E24): the guide's lines, each shown once, when its idea first comes up. Show, don't tell: one line
 * introduces something new, then the world carries it. A line is never shown for something the player already
 * does (a returning save, or a step they found by themselves): it is marked as known without a word.
 *
 * Each idea has `comes` (it has come up: now is the moment to say it) and `known` (the player has done it, so it
 * never needs saying). Ideas come in the order a new game meets them; one is shown at a time.
 */
export type IdeaId = 'salvage' | 'pulse' | 'park' | 'fountain' | 'parkDone' | 'build' | 'prune' | 'keepers' | 'works';

/** What the key function gives for an action on the mouse's left button: the line names "the left mouse button" instead. */
export const CLICK = 'Click';

/** #620: kept in the same list: the first Bloombot moment has pointed at its page (later ones don't). */
export const BLOOMBOT_PAGE = 'bloombotPage';

export interface Idea {
  id: IdeaId;
  /**
   * the line (HTML), naming the player's own key or button: `key` gives its glyph, or CLICK for the mouse's left
   * button (and, for some, what the game holds now)
   */
  text: (key: (a: Action) => string, sim: Sim, holdToAct?: boolean) => string;
  /** the idea has come up now */
  comes: (sim: Sim) => boolean;
  /** the player already knows it (has done it) */
  known: (sim: Sim) => boolean;
}

const sv = (sim: Sim) => sim.state.salvage;
const salvaged = (sim: Sim) => Object.keys(sv(sim)?.piles ?? {}).length > 0;
const handedIn = (sim: Sim) => Object.values(sv(sim)?.delivered ?? {}).some((n) => (n ?? 0) > 0) || (sv(sim)?.tier ?? 0) >= 1;
/** A hedge pruned through (the first one ends the fountain's minute). */
export const pruned = (sim: Sim) => REGIONS.some((r) => r.gate.needs.ability === 'prune' && sv(sim)?.opened.includes(r.gate.id));
/**
 * #985 (script, "The fountain wakes"): from the fountain's waking until the first hedge is pruned, the build menu line,
 * the gift toast, the shed and the "Nimble hands" toast wait (the hedge is the one thing to do in that minute).
 */
export const hedgeFirst = (sim: Sim) => (sv(sim)?.tier ?? 0) >= 1 && !pruned(sim);
const keeperAwake = (sim: Sim) => Object.values(sv(sim)?.keepers ?? {}).some((k) => (k?.step ?? 'asleep') !== 'asleep');
const built = (sim: Sim) => sim.state.machines.some((m) => !m.starter && m.type !== 'core');
/**
 * Bloombot carries all the fountain still wants of something: the moment the card itself says to take it there
 * (a first handful while the card still says dig would pull two ways).
 */
const carriesForFountain = (sim: Sim) => {
  const t = sim.fountain.next();
  return !!t && (Object.keys(t.delivery) as string[]).some((k) => k !== 'biomass' && sim.fountain.remaining(k as MaterialId) > 0 && sim.inventory.available(k as MaterialId) >= sim.fountain.remaining(k as MaterialId));
};
/** Bloombot is in the park, where the card's Park count grows (a line about it anywhere else points the wrong way). */
const inPark = (sim: Sim) => !!sim.bot && sim.areas.areaOf(sim.bot) === PARK;

/** #608: what the fountain's step still wants that bloombot doesn't carry (by name). */
export function stillWanted(sim: Sim): string[] {
  const t = sim.fountain.next();
  if (!t) return [];
  return (Object.keys(t.delivery) as string[])
    .filter((k) => k !== 'biomass' && sim.fountain.remaining(k as MaterialId) > sim.inventory.available(k as MaterialId))
    .map((k) => MATERIALS[k as MaterialId].name);
}

/** The key to press, in words: the mouse's left button by name (never "click"), else its glyph. */
const btn = (k: (a: Action) => string, a: Action) => (k(a) === CLICK ? 'the left mouse button' : k(a));

const listWords = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);

export const IDEAS: readonly Idea[] = [
  {
    id: 'salvage',
    text: (k, sim) => sim.advisor.nearestPile(['scrap', 'seeds'])?.model === 'crate'
      ? 'Fill the ring around the button.'
      : `Hold ${btn(k, 'interact')} beside a glinting pile to dig out what the fountain needs.`,
    comes: () => true,
    known: salvaged,
  },
  {
    id: 'pulse',
    // #985: the script's line (section 4), with the owner's "dead ground" (17 Dec) for "bare"
    text: (k) => `Press ${btn(k, 'pulse')} to wake the dead ground around Bloombot. Birds and bees only stop where the ground is green.`,
    comes: (sim) => salvaged(sim) && inPark(sim),
    known: (sim) => (sim.state.stats.pulses ?? 0) > 0,
  },
  {
    id: 'park',
    text: (k) => `Keep pressing ${btn(k, 'pulse')} around the fountain. Every green patch adds to Park on the card at the top.`,
    // after the player's own first pulse (a drone's tile at the start is not the moment)
    comes: (sim) => (sim.state.stats.pulses ?? 0) > 0 && inPark(sim),
    known: (sim) => (sv(sim)?.tier ?? 0) >= 1 || sim.areas.counts(PARK).restored >= (sim.fountain.next()?.needs.parkTiles ?? Infinity),
  },
  {
    id: 'fountain',
    text: (k) => `Take what you find to the fountain in the middle. Press ${btn(k, 'interact')} there to hand it in.`,
    comes: carriesForFountain,
    known: handedIn,
  },
  {
    // #608: the park's part of the first step is done: say so, and what is left (the piles glint)
    id: 'parkDone',
    text: (k, sim, hold = true) => {
      const short = stillWanted(sim);
      return short.length
        ? `The fountain still needs ${listWords(short)}. ${hold ? 'Hold' : 'Press'} ${btn(k, 'interact')} by the glinting piles to find them.`
        : `The fountain has everything now. Walk up and press ${btn(k, 'interact')} to wake it.`;
    },
    comes: (sim) => {
      const t = sim.fountain.next();
      return !!t && t.needs.parkTiles !== undefined && sim.fountain.condition(t).done;
    },
    known: (sim) => (sv(sim)?.tier ?? 0) >= 1,
  },
  {
    id: 'build',
    // #985 (script section 4): after the first hedge is pruned, not in the fountain's minute, and with the reason
    text: (k) => `The fountain's running, so there's water for new things. Press ${btn(k, 'buildMenu')} to see what you can build.`,
    comes: (sim) => (sv(sim)?.tier ?? 0) >= 1 && pruned(sim),
    known: built,
  },
  {
    id: 'prune',
    text: (k, _sim, hold = true) => `You can prune through the dead hedges now. ${hold ? 'Hold' : 'Press'} ${btn(k, 'interact')} at the green glow in a hedge round the park.`,
    comes: (sim) => !!sv(sim)?.abilities.includes('prune'),
    known: pruned,
  },
  {
    id: 'keepers',
    text: (k) => `A robot sleeps past the hedge. Stand close and press ${btn(k, 'pulse')} to stir them, then press ${btn(k, 'interact')} to say hello.`,
    comes: pruned,
    known: keeperAwake,
  },
  {
    // #787: the first time a region's landmark waits on its works (its Keeper is awake there): building is needed now
    id: 'works',
    text: (k) => `Some landmarks need building first. Press ${btn(k, 'interact')} beside the dark machine or dry channel near one to see what it needs.`,
    // (after the fountain's first step, so the opening minutes stay about the park)
    comes: (sim) => (sv(sim)?.tier ?? 0) >= 1 && WORKS.some((w) => !sim.works.running(w.region) && sim.areas.fog(w.region) !== 'hidden' && (sv(sim)?.keepers[regionKeeper(w.region)]?.step ?? 'asleep') !== 'asleep'),
    known: (sim) => (sv(sim)?.works?.length ?? 0) > 0,
  },
];

const regionKeeper = (region: string) => REGIONS.find((r) => r.id === region)?.keeper ?? '';

/**
 * Starts the list for a game. A new game starts empty. A save from before E24 has no list: everything that has
 * already come up in it counts as known (a returning player is never told what they've been doing).
 */
export function startIdeas(sim: Sim): void {
  const p = sim.state.progression;
  if (p.ideas) return;
  // the player's own progress (a drone restores a tile in a brand-new game, so restored tiles alone don't count)
  const played = p.tutorialStep > 0 || (sim.state.stats.pulses ?? 0) > 0 || salvaged(sim) || (sv(sim)?.tier ?? 0) > 0;
  p.ideas = played ? IDEAS.filter((i) => i.comes(sim) || i.known(sim)).map((i) => i.id) : [];
}

/** The ideas already shown or known (saved with the game). */
function seen(sim: Sim): string[] {
  const p = sim.state.progression;
  return (p.ideas ??= []);
}

/**
 * Marks as known, without a word, every idea the player has already done (a returning save, or something found
 * before its moment). Call it when a game starts and before each `due`.
 */
export function markKnown(sim: Sim): void {
  const s = seen(sim);
  for (const i of IDEAS) if (!s.includes(i.id) && i.known(sim)) s.push(i.id);
}

/** The next idea to say, if one has come up and hasn't been said (nothing is marked by asking). */
export function dueIdea(sim: Sim): Idea | undefined {
  markKnown(sim);
  const s = seen(sim);
  return IDEAS.find((i) => !s.includes(i.id) && i.comes(sim));
}

/** Records that an idea's line was shown (it never shows again). */
export function markShown(sim: Sim, id: IdeaId): void {
  const s = seen(sim);
  if (!s.includes(id)) s.push(id);
}
