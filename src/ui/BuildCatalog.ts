import type { BuildableType, ItemId } from '../core/types';
import { DECOR_OPTION, DECOR_OPTIONS, decorSet, type DecorSet } from '../data/cozy';
import { LIGHTS, ROOM_LIGHTS } from '../data/lights';
import type { Unlock } from '../data/crafting';
import { BUILDABLE, MACHINES } from '../data/machines';
import { KEEPERS, type RegionId } from '../data/oldcity';
import { WORKS } from '../data/works';
import { WATER_NET } from '../data/water';
import { POWER } from '../data/power';
import { decorOpen } from '../gameplay/Cozy';
import { DEFAULT_STYLE, GROUND_STYLES, GROUND_TYPE_NAME, GROUND_TYPES, groundStyle, isGroundStyle, layGet, type GroundType } from '../data/ground';
import { itemDef } from '../data/items';
import { ROAD } from '../gameplay/LaidPaths';
import { groundThumb } from './GroundThumbs';
import type { Sim } from '../gameplay/Sim';
import { edgingTool, groundTool, type EdgingTool, type Tool } from './Hud';
import { Edging } from '../gameplay/Edging';
import { EDGING_MATERIALS, edgingHigh, edgingRate, edgingTitle, type EdgingHeight, type EdgingMaterial } from '../data/edging';
import { ICONS, iconize, MACHINE_ICONS } from './Icons';
import type { IconName } from './Icons';

/**
 * E23.11 (#344): what can be built, as the build menu and the build dock show it: each piece's tab, its face (icon,
 * name, the short name a dock slot has room for), one plain line about it, its recipe as have-of-need, and, while
 * it is locked, who to wake for it. Read from the real data (machines, the crafting table's recipes, the
 * decorations), so a new machine appears with no change here beyond its tab and line.
 */
export type BuildTabId = 'machines' | 'power' | 'water' | 'farm' | 'storage' | 'paths' | 'decorations';

/** The build menu's first level, the column on its left, top to bottom (the owner's order, 29 Nov 2026). */
export const BUILD_TABS: readonly { id: BuildTabId; label: string; icon: IconName }[] = [
  { id: 'power', label: 'Power', icon: 'energy' },
  { id: 'water', label: 'Water', icon: 'water' },
  { id: 'farm', label: 'Garden', icon: 'sprout' },
  { id: 'paths', label: 'Ground', icon: 'road' },
  { id: 'machines', label: 'Machines', icon: 'wrench' },
  { id: 'storage', label: 'Storage', icon: 'parcel' },
  { id: 'decorations', label: 'Decorations', icon: 'flower' },
];

/**
 * Decorations has a level more: a group, then the pieces. All holds every decoration; the others split them by what
 * they are.
 */
export type DecorGroupId = 'all' | 'furniture' | 'plants' | 'lights' | 'rugs' | 'walls' | 'outdoors';

export const DECOR_GROUPS: readonly { id: DecorGroupId; label: string; icon: IconName }[] = [
  { id: 'all', label: 'All', icon: 'sparkle' },
  { id: 'furniture', label: 'Furniture', icon: 'armchair' },
  { id: 'plants', label: 'Plants', icon: 'houseplant' },
  { id: 'lights', label: 'Lights', icon: 'bulb' },
  { id: 'rugs', label: 'Rugs', icon: 'rugRound' },
  { id: 'walls', label: 'Walls', icon: 'frame' }, // #843: the pieces that hang on the house's walls
  { id: 'outdoors', label: 'Outdoors', icon: 'bird' },
];

/** The decorations that aren't lights, by group (a light is always under Lights; anything unlisted is Outdoors). */
const DECOR_GROUP_OF: Record<string, Exclude<DecorGroupId, 'all' | 'lights' | 'walls'>> = {
  bench: 'furniture',
  catbench: 'furniture',
  cratestack: 'furniture',
  armchair: 'furniture',
  stool: 'furniture',
  diningtable: 'furniture',
  sidetable: 'furniture',
  bookshelf: 'furniture',
  coatstand: 'furniture',
  clock: 'furniture',
  pot: 'plants',
  flowerbed: 'plants',
  trough: 'plants',
  barrel: 'plants',
  topiary: 'plants',
  houseplant: 'plants',
  pottedtree: 'plants',
  rug: 'rugs',
  roundrug: 'rugs',
  hallrunner: 'rugs',
  bigrug: 'rugs',
  patternrug: 'rugs',
  cushions: 'rugs',
};
const LIGHT_IDS = new Set<string>([...LIGHTS, ...ROOM_LIGHTS].map((l) => l.id).concat('goldlantern'));

/**
 * The group a decoration sits in (never All: every decoration is in All as well as its own group). A piece that hangs
 * on a wall is under Walls, string lights too.
 */
export function decorGroup(id: string): Exclude<DecorGroupId, 'all'> {
  if (DECOR_OPTION[id]?.wall) return 'walls';
  return LIGHT_IDS.has(id) ? 'lights' : (DECOR_GROUP_OF[id] ?? 'outdoors');
}

/** Which tab each machine sits under (and the pipe, which is laid from the Water tab). */
export const BUILD_TAB: Record<BuildableType | 'pipe', BuildTabId> = {
  solar: 'power',
  battery: 'power',
  gridBattery: 'power',
  relay: 'power',
  windTurbine: 'power',
  charger: 'power',
  bioDigester: 'power',
  condenser: 'water',
  reservoir: 'water',
  pump: 'water',
  pipe: 'water',
  desalination: 'water',
  reservoirGarden: 'water',
  planter: 'farm',
  compostBin: 'farm',
  pollinator: 'farm',
  motherTree: 'farm',
  // E23.5.4: beyond planters
  beehive: 'farm',
  fishPond: 'farm',
  orchard: 'farm',
  giantTree: 'farm',
  mushroomLog: 'farm',
  wormBin: 'farm',
  butterflyGarden: 'farm',
  birdBox: 'farm',
  batBox: 'farm',
  hedgehogHouse: 'farm',
  cultivator: 'machines',
  droneHub: 'machines',
  chest: 'storage',
  crate: 'storage',
  assembler: 'machines',
};

/** One plain line about each piece (the menu's detail pane): what it does for you, no numbers. */
const LINES: Record<BuildableType | 'pipe', string> = {
  solar: 'Makes power in daylight. Place a Charger beside it to keep Bloombot going while out in the park.',
  battery: 'Saves the power your panels have spare and gives it back after dark.',
  gridBattery: 'Saves lots of spare power, enough to keep every light on through a long night.',
  relay: 'Carries power along: build a row of them to reach a machine far from your panels.',
  windTurbine: 'Turns on windy days and in storms, and catches more wind up high.',
  charger: 'Place it beside a Solar Panel. Sit at the Charger in daylight to fill Bloombot’s Charge.',
  bioDigester: 'Feed the digester Greens to power the machines joined to it, day or night, until the Greens run out.',
  condenser: 'Pulls water from the air, then waters the dry soil beside it into bloom.',
  reservoir: 'Holds water. Rain fills the tank, and so does a pond on the bank or a pipe from a pump.',
  pump: 'Stands on the bank of a pond or canal and pushes the water along the pipes it touches.',
  pipe: 'Lay pipe piece by piece to carry water from a pump or a high tank to wherever it’s needed.',
  desalination: 'Built on the shore and given power, it turns the sea into fresh water in any weather.',
  reservoirGarden: 'Condensers nearby fill the basin. Once full, the dry ground all around bursts into flower.',
  planter: 'A raised bed: plant seeds, keep the soil watered and pick the food.',
  compostBin: 'Fill it with Greens and food scraps: they rot down into compost, then fertiliser.',
  pollinator: 'Ground you restore near it spreads to the mossy ground next door.',
  motherTree: 'Every patch you turn green nearby feeds the tree, until everything around bursts into flower at once.',
  beehive: 'Bees settle once flowers or herbs grow nearby. They make honey and speed up the crops around it.',
  fishPond: 'Kept filled from water nearby or a pipe. The pond water feeds every planter within reach, so they need no fertiliser.',
  orchard: 'Flowers in spring, then fruits every day through summer and autumn: apples, pears, peaches or lemons, depending on where the tree grows. Prune the branches for Timber.',
  giantTree: 'Starts as a young tree and grows over many days into a giant you can walk under. Only in Elder Grove.',
  mushroomLog: 'Give the log compost and some shade: mushrooms come up at night and in fog.',
  wormBin: 'Feed the worms scraps and the compost bins beside it work twice as fast.',
  butterflyGarden: 'Butterflies come when flowers or herbs grow nearby.',
  birdBox: 'Songbirds move in when there are trees or tall shrubs nearby.',
  batBox: 'Bats move in near fresh water, and fly at night.',
  hedgehogHouse: 'Hedgehogs move in among shrubs, away from machines.',
  cultivator: 'A little sun-powered tiller that slowly turns the dead ground around home green, with no help at all.',
  droneHub: 'Sends out a little drone to turn the nearby ground green, as long as the hub has power.',
  chest: 'A way into the city’s shared store: open it to put things away or take them out.',
  crate: 'Courier drones carry things from crate to crate, and machines right beside the crate help themselves. Open the crate to choose where things go.',
  assembler: 'Makes one thing over and over by itself, from what is in the crates beside it, even while Bloombot is away.',
};

/** Names a 74-pixel dock slot has room for (the menu and the prompt use the full name). */
const SHORT: Partial<Record<BuildableType, string>> = {
  solar: 'Solar',
  condenser: 'Condenser',
  pollinator: 'Pollinator',
  reservoirGarden: 'Basin',
  relay: 'Relay',
  windTurbine: 'Turbine',
  desalination: 'Sea water',
  bioDigester: 'Digester',
  compostBin: 'Compost',
  chest: 'Chest',
  crate: 'Crate',
  motherTree: 'Tree',
  mushroomLog: 'Mushrooms',
  butterflyGarden: 'Butterflies',
  hedgehogHouse: 'Hedgehog',
  orchard: 'Fruit tree',
  giantTree: 'Giant tree',
};

export interface BuildCost {
  id: ItemId;
  name: string;
  have: number;
  need: number;
}

export interface BuildItem {
  tool: Tool;
  tab: BuildTabId;
  name: string;
  /** the dock slot's name */
  short: string;
  /** icon markup */
  icon: string;
  /** a short kind line under the name ("Takes one tile") */
  kind: string;
  line: string;
  locked: boolean;
  /** who or what opens it, while locked ("Wake Sluice") */
  lockText?: string;
  /** have-of-need, the store within reach counted (empty: free) */
  cost: BuildCost[];
  affordable: boolean;
  /** #847: a decoration's set (made for a room, or for the garden) */
  set?: DecorSet;
  /** #915: ground's place in the Ground tab: its type (#920: or Edging), then its group within the type (none: straight under the type) */
  ground?: { type: GroundMenuType; group?: string };
  /** a decoration's group in the build menu */
  group?: Exclude<DecorGroupId, 'all'>;
  /** #985: a Keeper waiting on this piece for its landmark's works ("Tally needs one by the drinking fountain.") */
  keeper?: string;
}

/**
 * #985: the build pieces each landmark's works wait on, and where they go, in the numbers the Keeper's card asks for
 * ("two Solar Panels side by side touching it"). `{n}` is the Keeper's name; `{w}` is the works' name.
 */
const WORKS_PIECES: Record<RegionId, Partial<Record<string, string>>> = {
  mastRow: { solar: '{n} needs one by {w}.' },
  oldMarket: { condenser: '{n} needs one by {w}.' },
  saltwind: { solar: '{n} needs two side by side, touching {w}.', windTurbine: '{n} needs one beside {w}.' },
  elderGrove: {},
  cistern: { solar: '{n} needs two or three side by side, touching {w}.', windTurbine: '{n} needs one beside {w}.' },
  clockPlaza: { droneHub: '{n} needs one near the Clock Tower.', solar: '{n} needs one beside the Drone Hub by the Clock Tower.' },
  terraces: { solar: '{n} needs four joined to {w}.' },
  glasshouse: { pump: "{n} needs one on her pond's bank.", pipe: '{n} needs Pipe from her pond to {w}.' },
  observatory: { solar: '{n} needs about six joined to {w}.' },
  spireHeights: { droneHub: '{n} needs one near the lift.' },
};

/**
 * #985 (script section 4, "The Build menu opens up"): when a Keeper's landmark is waiting on its works, the matching
 * piece in the build menu carries a small note with that Keeper's name: "Tally needs one by the drinking fountain."
 */
export function keeperNote(sim: Sim, tool: string): string | undefined {
  const notes: string[] = [];
  for (const w of WORKS) {
    const line = WORKS_PIECES[w.region]?.[tool];
    if (!line || sim.works.running(w.region)) continue;
    const k = KEEPERS.find((q) => q.region === w.region);
    if (!k || sim.keepers.step(k.id) !== 'landmark') continue;
    notes.push(line.replace('{n}', k.name).replace('{w}', w.name));
  }
  return notes.length ? notes.join(' ') : undefined;
}

/** #847: the heading over each set of decorations in the build menu. */
export const DECOR_SET_LABEL: Record<DecorSet, string> = { indoor: 'For the house', garden: 'For the garden' };

/** "Wake Sluice": who to wake (or what to do) for a locked recipe. Never names a Lucky Cat. */
export function unlockText(u: Unlock): string {
  if ('any' in u) return unlockText(u.any[0]); // #981: the way a new game gets it
  if ('keeper' in u) {
    const k = KEEPERS.find((x) => x.region === u.keeper);
    return k ? `Wake ${k.name}` : 'Wake its Keeper';
  }
  if ('tier' in u) return u.tier <= 1 ? 'Wake the fountain' : `Reach fountain step ${u.tier}`;
  if ('research' in u) return 'Research it first';
  if ('find' in u) return 'Not found yet';
  return 'Not known yet';
}

const machineIcon = (t: BuildableType) => ICONS[MACHINE_ICONS[t]] ?? iconize(MACHINES[t].icon);

function costOf(sim: Sim, cost: Partial<Record<ItemId, number>> | undefined): BuildCost[] {
  if (!cost) return [];
  return sim.inventory.describe(cost as never).map((p) => ({ id: p.id, name: p.name.replace(/\bbiomass\b/gi, 'Greens'), have: p.have, need: p.need }));
}

function machineItem(sim: Sim, t: BuildableType): BuildItem | undefined {
  const def = MACHINES[t];
  const cr = sim.crafting.machineRecipe(t);
  const locked = !sim.build.isUnlocked(t);
  // A rooftop's own piece shows once that rooftop is reachable (as the old tray did).
  if (def.roofs && locked) return undefined;
  const cost = costOf(sim, cr?.cost);
  return {
    tool: t,
    tab: BUILD_TAB[t],
    name: def.name,
    short: SHORT[t] ?? def.name,
    icon: machineIcon(t),
    kind: def.size > 1 ? `Takes a patch of ground ${def.size} squares across` : 'Takes one square of ground',
    line: LINES[t],
    locked,
    lockText: locked ? (cr ? unlockText(cr.unlock) : 'Not known yet') : undefined,
    cost,
    affordable: !locked && sim.build.affordable(t),
    keeper: locked ? undefined : keeperNote(sim, t),
  };
}

function pipeItem(sim: Sim): BuildItem {
  const locked = !sim.water.unlocked('pipe');
  const k = KEEPERS.find((q) => q.region === 'cistern');
  const cost = costOf(sim, WATER_NET.pipe.cost);
  return {
    tool: 'pipe',
    tab: 'water',
    name: 'Pipe',
    short: 'Pipe',
    icon: ICONS.pipe,
    kind: 'Laid one square at a time',
    line: LINES.pipe,
    locked,
    lockText: locked ? `Wake ${k?.name ?? 'the Keeper'}` : undefined,
    cost,
    affordable: !locked && sim.inventory.canPay(WATER_NET.pipe.cost as never),
    keeper: locked ? undefined : keeperNote(sim, 'pipe'),
  };
}

/** A wire, placed by picking two powered pieces: it costs a Wire item (made at the workbench from copper). */
function wireItem(sim: Sim): BuildItem {
  return {
    tool: 'wire',
    tab: 'power',
    name: 'Wire',
    short: 'Wire',
    icon: ICONS.wire,
    kind: `Pick one thing, then a second · reaches ${POWER.wire.reach} squares`,
    line: `Shares power between two things that don't touch, up to ${POWER.wire.reach} squares apart. Pick a panel, a battery, a relay or a machine, then pick the second.`,
    locked: false,
    cost: costOf(sim, POWER.wire.cost),
    affordable: sim.inventory.canPay(POWER.wire.cost),
  };
}

/** #915: one plain line for each type of ground (the menu's detail pane). */
const GROUND_LINE: Record<GroundType, string> = {
  paving: 'Paving for a garden walk. Hold and drag to lay a whole run at once, or turn Fill on to pave a patch.',
  sand: 'Sand or gravel underfoot. Hold and drag to lay a whole run at once, or turn Fill on to cover a patch.',
  soil: 'Dark farm soil, dug and ready. Hold and drag for a row, or turn Fill on to lay a whole bed.',
  grass: 'Turn paving and bare ground into lawn: a market floor, a plaza, a walk. Hold and drag for a strip, or turn Fill on to green a whole patch. Then pulse the new lawn to bring it to life.',
};
const ROAD_LINE = 'A smooth road across open ground. Hold and drag to lay a whole run at once, or turn Fill on to pave a patch.';

/** What laying a square costs, as a kind line ("1 Stone for 4 squares · hold and drag for a run"). */
function groundKind(cost: { item: ItemId; per: number } | undefined): string {
  if (!cost) return 'Free to lay · hold and drag for a run';
  const name = itemDef(cost.item).name;
  return `${cost.per === 1 ? `1 ${name} a square` : `1 ${name} for ${cost.per} squares`} · given back when lifted`;
}

/**
 * #915: a ground style from the catalogue (data/ground): its thumbnail, its type and group in the Ground tab, and
 * what laying it costs (#925). A locked style shows, saying how it is got.
 */
function groundItem(sim: Sim, id: string): BuildItem {
  const s = groundStyle(id);
  const locked = !sim.paths.isOpen(id);
  const cost = s.cost ? costOf(sim, { [s.cost.item]: 1 }) : [];
  return {
    tool: groundTool(id),
    tab: 'paths',
    name: s.name,
    short: s.name,
    icon: groundThumb(s),
    kind: groundKind(s.cost),
    line: GROUND_LINE[s.type],
    locked,
    lockText: locked ? sim.paths.lockText(id) : undefined,
    cost,
    // #925: paid 1 per 4 squares over all that is laid, so the next square may already be paid for (a ground style
    // can be picked even when it can't: a swap at the same cost, or the drag, shows what goes down)
    affordable: !locked && sim.groundCost.affordableStyle(id) > 0,
    ground: { type: s.type, group: s.group },
  };
}

/** A road: free, there from the start, listed with paving. */
function roadItem(): BuildItem {
  return {
    tool: ROAD,
    tab: 'paths',
    name: 'Road',
    short: 'Road',
    icon: ICONS.road,
    kind: 'Free to lay · hold and drag for a run',
    line: ROAD_LINE,
    locked: false,
    cost: [],
    affordable: true,
    ground: { type: 'paving', group: 'Roads' },
  };
}

const EDGING_LINE: Record<EdgingMaterial, string> = {
  brick: 'A low wall of bricks along the edges of squares. Edge a patch all round and fill it with farm soil for a raised bed of any shape.',
  timber: 'Timber planks with a post at each corner, along the edges of squares. Edge a patch all round and fill it with farm soil for a raised bed.',
  stone: 'Dressed stone blocks along the edges of squares. Edge a patch all round and fill it with farm soil for a raised bed of any shape.',
};

const EDGING_ICON: Record<EdgingMaterial, IconName> = { brick: 'edgingBrick', timber: 'edgingTimber', stone: 'edgingStone' };
/** #920: the heading each material's two pieces sit under in Ground's Edging level */
const EDGING_GROUP: Record<EdgingMaterial, string> = { brick: 'Brick', timber: 'Timber', stone: 'Stone' };

/**
 * #920: edging in brick, timber or stone, one or two courses high (one piece each under Ground's Edging, in a group
 * for each material). It costs its own material: one for every few lengths of a course, given back when picked up.
 */
function edgingItem(sim: Sim, mat: EdgingMaterial, h: EdgingHeight): BuildItem {
  const id = Edging.item(mat);
  const cost = costOf(sim, { [id]: 1 });
  return {
    tool: `edging:${mat}:${h}` as EdgingTool,
    tab: 'paths',
    ground: { type: 'edging', group: EDGING_GROUP[mat] },
    name: edgingTitle(mat, h),
    short: edgingHigh(mat, h).replace(/^./, (c) => c.toUpperCase()),
    icon: ICONS[EDGING_ICON[mat]],
    kind: `${edgingRate(mat, h)} · drag along the edges of squares`,
    line: `${EDGING_LINE[mat]} ${h === 2 ? 'Too high for Bloombot to step over. Lay it over low edging to raise it.' : 'Low enough for Bloombot to step over.'}`,
    locked: false,
    cost,
    affordable: sim.edging.affordable(mat) >= h,
  };
}

/** #920: every edging piece, material by material, one course then two. */
export const EDGING_TOOLS: readonly EdgingTool[] = EDGING_MATERIALS.flatMap((m) => [`edging:${m}:1`, `edging:${m}:2`] as EdgingTool[]);

/**
 * #920: Ground's second level: each type of ground, then Edging (laid along the edges of squares, not on them).
 */
export type GroundMenuType = GroundType | 'edging';
const GROUND_MENU_TYPES: readonly GroundMenuType[] = [...GROUND_TYPES, 'edging'];
/** A Ground type's name in the menu ("Farm soil", "Edging"). */
export const groundTypeName = (t: GroundMenuType): string => (t === 'edging' ? 'Edging' : GROUND_TYPE_NAME[t]);

/** #915: the Ground tab's first level: each type of ground, with how many of its styles Bloombot has. */
export function groundTypes(items: readonly BuildItem[]): { type: GroundMenuType; name: string; open: number; total: number }[] {
  return GROUND_MENU_TYPES.map((type) => {
    const of = items.filter((i) => i.ground?.type === type);
    return { type, name: groundTypeName(type), open: of.filter((i) => !i.locked).length, total: of.length };
  });
}

/** A decoration: open ones are free to place; one the table can make shows as locked with that; finds stay hidden. */
function decorItem(sim: Sim, id: string): BuildItem | undefined {
  const o = DECOR_OPTION[id];
  if (!o) return undefined;
  const open = decorOpen(sim, o);
  const r = sim.crafting.decor(id);
  const known = !!r && sim.crafting.unlocked(r.unlock);
  // A locked garden piece stays off the list until its recipe is known; #852: a piece for a room shows from the start,
  // saying how to get it (a level of the house, a Keeper's gift, or the workbench).
  if (!open && (!r || 'cat' in r.unlock || (!known && !o.indoor))) return undefined;
  return {
    tool: `decor:${id}`,
    tab: 'decorations',
    name: o.name,
    short: o.name,
    icon: iconize(o.icon),
    kind: o.wall ? 'Free to place · hangs on a wall' : o.solid ? 'Free to place · stands in the way' : 'Free to place · walk right over it',
    line: o.blurb,
    locked: !open,
    lockText: open ? undefined : known && !r!.gift ? 'Make it at the workbench' : sim.crafting.decorLock(id).replace('🔒 ', ''),
    cost: [],
    affordable: open,
    set: decorSet(o),
    group: decorGroup(id),
  };
}

/**
 * Every piece the build menu lists, in tab order then data order. #847: decorations lead with the set that suits where
 * Bloombot is (`inside` the house: the pieces made for a room; outside: the garden pieces), the other set after it.
 * Either set can be placed anywhere; this is only the order.
 */
export function buildItems(sim: Sim, inside = false): BuildItem[] {
  const out: BuildItem[] = [];
  for (const t of BUILDABLE) {
    const it = machineItem(sim, t);
    if (it) out.push(it);
    if (t === 'pump') out.push(pipeItem(sim)); // the pipe sits after the pump
    if (t === 'relay') out.push(wireItem(sim)); // the wire sits after the relay
  }
  for (const s of GROUND_STYLES) out.push(groundItem(sim, s.id));
  out.push(roadItem());
  for (const t of EDGING_TOOLS) {
    const et = edgingTool(t)!;
    out.push(edgingItem(sim, et.mat, et.h));
  }
  for (const o of DECOR_OPTIONS) {
    const it = decorItem(sim, o.id);
    if (it) out.push(it);
  }
  const order = BUILD_TABS.map((t) => t.id);
  const lead: DecorSet = inside ? 'indoor' : 'garden';
  const setRank = (i: BuildItem) => (i.set && i.set !== lead ? 1 : 0);
  return out.sort((a, b) => order.indexOf(a.tab) - order.indexOf(b.tab) || setRank(a) - setRank(b)); // stable: data order within a set
}

/** One piece by its tool (undefined: not buildable now, or not a build tool). */
export function buildItem(sim: Sim, tool: Tool | string): BuildItem | undefined {
  if (!tool) return undefined;
  if (tool === 'pipe') return pipeItem(sim);
  if (tool === 'wire') return wireItem(sim);
  if (tool === ROAD) return roadItem();
  if (tool.startsWith('ground:')) return isGroundStyle(tool.slice(7)) ? groundItem(sim, tool.slice(7)) : undefined;
  const et = edgingTool(tool);
  if (et) return edgingItem(sim, et.mat, et.h);
  if (tool.startsWith('decor:')) return decorItem(sim, tool.slice(6));
  if (tool in MACHINES && tool !== 'core') return machineItem(sim, tool as BuildableType);
  return undefined;
}

/**
 * #847: the set heading to put before each piece of one tab's list (undefined: none). With both sets of decorations
 * listed, each set opens with its heading, so the second set starts a row of its own; with one set, no headings.
 */
export function setHeads(items: readonly BuildItem[]): (DecorSet | undefined)[] {
  const both = new Set(items.map((i) => i.set).filter(Boolean)).size > 1;
  return items.map((i, n) => (both && i.set && i.set !== items[n - 1]?.set ? i.set : undefined));
}

/**
 * #915: the pieces of one ground type, as its level of the menu lists them: open styles before locked ones, styles
 * with no group first, then each group together (in catalogue order of first appearance), the road last with paving.
 */
export function groundLevel(items: readonly BuildItem[], type: GroundMenuType): BuildItem[] {
  const of = items.filter((i) => i.ground?.type === type);
  // (keyed by '' for no group: Array sort always puts undefined last, whatever the comparator says)
  const key = (i: BuildItem) => i.ground!.group ?? '';
  const rank = (g: string) => (g === '' ? 0 : g === 'Roads' ? 2 : 1);
  const groups: string[] = [];
  for (const i of of) if (!groups.includes(key(i))) groups.push(key(i));
  const order = groups.map((g, n) => ({ g, n })).sort((a, b) => rank(a.g) - rank(b.g) || a.n - b.n).map((x) => x.g);
  return of
    .map((i, n) => ({ i, n }))
    .sort((a, b) => order.indexOf(key(a.i)) - order.indexOf(key(b.i)) || +a.i.locked - +b.i.locked || a.n - b.n)
    .map((x) => x.i);
}

/** #915: the group heading to put before each piece of a ground level (undefined: none; a level of one group has none). */
export function groundHeads(level: readonly BuildItem[]): (string | undefined)[] {
  const many = new Set(level.map((i) => i.ground?.group)).size > 1;
  return level.map((i, n) => (many && i.ground?.group && i.ground.group !== level[n - 1]?.ground?.group ? i.ground.group : undefined));
}

/** The kinds that have something in them now. */
export function buildTabs(items: readonly BuildItem[]): (typeof BUILD_TABS)[number][] {
  return BUILD_TABS.filter((t) => items.some((i) => i.tab === t.id));
}

/** The decoration groups that have something in them now (All first, whenever there is any decoration). */
export function decorGroups(items: readonly BuildItem[]): (typeof DECOR_GROUPS)[number][] {
  return DECOR_GROUPS.filter((g) => items.some((i) => i.tab === 'decorations' && (g.id === 'all' || i.group === g.id)));
}

/** Where a piece sits in the menu: its kind and, for a decoration, its own group. */
export interface MenuPath {
  kind: BuildTabId;
  group?: MenuGroup;
}

/**
 * A group level between a kind and its pieces: Decorations' groups (All, Furniture…), and #915 Ground's types (Paving,
 * Sand and gravel, Farm soil, Grass, and #920 Edging). Their ids never clash.
 */
export type MenuGroup = DecorGroupId | GroundMenuType;
/** The kinds that slide in a group level before their pieces. */
export const hasGroups = (kind: BuildTabId | undefined): boolean => kind === 'decorations' || kind === 'paths';

/** The rows of a kind's group level: id, label and icon markup (a ground type shows its starting style's thumbnail). */
export function kindGroups(items: readonly BuildItem[], kind: BuildTabId): { id: MenuGroup; label: string; icon: string }[] {
  if (kind === 'decorations') return decorGroups(items).map((g) => ({ id: g.id, label: g.label, icon: ICONS[g.icon] }));
  if (kind === 'paths') return groundTypes(items).filter((t) => t.total).map((t) => ({ id: t.type, label: t.name, icon: t.type === 'edging' ? ICONS.edgingBrick : groundThumb(groundStyle(DEFAULT_STYLE[t.type])) }));
  return [];
}
export const menuPath = (i: BuildItem): MenuPath => (i.tab === 'decorations' ? { kind: i.tab, group: i.group } : i.ground ? { kind: i.tab, group: i.ground.type } : { kind: i.tab });

/** Where the build menu opens, and which level has the focus. */
export interface OpenAt extends MenuPath {
  sel?: string;
  focus: 'kind' | 'piece';
}

/**
 * Where the build menu opens: on a piece a gift just brought (#782: its kind and own group, so it is easy to find),
 * else on the piece in hand (a decoration under the group it was taken from: All stays All), else inside the house
 * (#847: where only decorations go) on Decorations' All, else on the kind last open (and its group), else the first.
 */
export function openAt(
  items: readonly BuildItem[],
  o: { gift?: string; inHand?: string; takenFrom?: DecorGroupId; inside?: boolean; lastKind?: BuildTabId; lastGroup?: MenuGroup },
): OpenAt {
  const gift = o.gift ? items.find((i) => i.tool === o.gift) : undefined;
  if (gift) return { ...menuPath(gift), sel: gift.tool, focus: 'piece' };
  const held = o.inHand ? items.find((i) => i.tool === o.inHand) : undefined;
  if (held) {
    const p = menuPath(held);
    if (p.kind === 'decorations' && (o.takenFrom === 'all' || (o.takenFrom && o.takenFrom === held.group))) p.group = o.takenFrom;
    return { ...p, sel: held.tool, focus: 'piece' };
  }
  const kinds = buildTabs(items);
  if (o.inside && kinds.some((k) => k.id === 'decorations')) return { kind: 'decorations', group: 'all', focus: 'piece' };
  const kind = kinds.some((k) => k.id === o.lastKind) ? o.lastKind! : (kinds[0]?.id ?? 'power');
  return { kind, group: hasGroups(kind) && kind === o.lastKind ? o.lastGroup : undefined, focus: 'kind' };
}

/**
 * The pieces one level of the menu lists: a kind's, or for Decorations one group's (All, or none given: every one),
 * or for Ground one type's styles (#915: grouped, open ones first: `groundLevel`).
 */
export function levelItems(items: readonly BuildItem[], kind: BuildTabId, group?: MenuGroup): BuildItem[] {
  if (kind === 'paths' && group) return groundLevel(items, group as GroundMenuType);
  return items.filter((i) => i.tab === kind && (kind !== 'decorations' || !group || group === 'all' || i.group === group));
}

/**
 * D-pad left / right in build mode: the next piece that can go in hand from the list the piece in hand was taken from
 * (its kind; for a decoration the group it was picked under, else its own), wrapping, the locked and the unaffordable
 * skipped (but never an open ground style: #925). Undefined when there is no other.
 */
export function stepPiece(items: readonly BuildItem[], from: string, dir: 1 | -1, group?: DecorGroupId): BuildItem | undefined {
  const at = items.find((i) => i.tool === from);
  if (!at) return undefined;
  const list = levelItems(items, at.tab, at.tab === 'decorations' ? (group ?? at.group) : at.ground?.type);
  const n = list.indexOf(at);
  for (let k = 1; k < list.length; k++) {
    const i = list[(((n + dir * k) % list.length) + list.length) % list.length];
    // #925: a ground style is always reachable, short or not (it can be picked: the drag shows what goes down)
    if (!i.locked && (i.affordable || i.ground)) return i;
  }
  return undefined;
}

/** "1 of 2 Copper" */
export const costWords = (c: BuildCost) => `${Math.min(c.have, c.need)} of ${c.need} ${c.name}`;

/** #925: what a ground style is short of, in plain words: "Dig some Stone first", "Make some Glass first". */
export function groundShortWords(cost: readonly BuildCost[]): string {
  const c = cost[0];
  if (!c) return '';
  return `${layGet(c.id)} some ${c.name} first`;
}

/** What a short recipe still lacks, in a plain sentence ("One more Copper.", "2 more Wire and 1 more Scrap."). */
export function shortWords(cost: readonly BuildCost[]): string {
  const miss = cost.filter((c) => c.have < c.need).map((c) => (c.need - c.have === 1 ? `One more ${c.name}` : `${c.need - c.have} more ${c.name}`));
  if (!miss.length) return '';
  const s = miss.length === 1 ? miss[0] : `${miss.slice(0, -1).join(', ')} and ${miss[miss.length - 1].replace(/^One/, 'one')}`;
  return `${s}.`;
}
