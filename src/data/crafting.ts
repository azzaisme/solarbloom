// E23.6.1 (#390): the crafting table. Components, machine and decoration recipes, and where each is unlocked.
// All data, no rules: the numbers are the epic's starting values (azzaisme/solarbloom#390). The chain stays two
// steps: material → component → machine. Machines are paid for where they are built (build mode), components are
// made at the table. A machine recipe may name a machine another sub-epic hasn't built yet (`builds` unset): it is
// listed and checked here, and becomes buildable once its machine type exists.

import { WALL_PIECES } from './wallDecor';
import type { BuildableType, ComponentId, ItemId, MaterialId } from '../core/types';
import type { RegionId } from './oldcity';
import { LIGHTS, type LightDef } from './lights';

/** A cost in items (biomass is a backpack item like any other, E23.5.1). */
export type ItemCost = Partial<Record<ItemId, number>>;

/**
 * Where a recipe is unlocked:
 * - `home`: known from the start (#783: the workbench stands beside the house from the first day)
 * - `keeper`: handed over when that region's Keeper wakes (one region at a time)
 * - `research`: a finished research project (E23.6.2), by project id
 * - `find`: a cache opened, by cache id (data/oldcity caches)
 * - `tier`: a step of the fountain (E21.6), for the Old City's own machines
 * - `gift`: handed over by a Keeper's garden (E23.5.4.6), by machine id (`salvage.recipes`)
 * - `cat`: E23.12.2 (#529), a cat-only decoration, known once a Lucky Cat has left it (it comes made)
 * - `hand`: a job done by hand enough times (E23.6.4's automation; data/automation HAND_JOBS)
 * - `all`: every one of several (the Assembler: its Keeper, and crafting by hand)
 * - `house`: #852, Bloombot's house grown to that level (1 Shed, 2 Cottage, 3 House, 4 Home)
 * - `any`: #981, one of several (a recipe whose unlock moved: its new unlock, or an older save that knew it)
 * - `kept`: #981, a recipe an older save already knew before its unlock moved (`salvage.kept`)
 */
export type Unlock =
  | { home: true }
  | { keeper: RegionId }
  | { research: string }
  | { find: string }
  | { tier: number }
  | { cat: string }
  | { hand: import('./automation').HandJob }
  | { gift: string }
  | { all: Unlock[] }
  | { house: number }
  | { any: Unlock[] }
  | { kept: string }

export interface ComponentDef {
  id: ComponentId;
  name: string;
  /** short icon for text (not a key or button) */
  icon: string;
  colour: string;
}

export const COMPONENTS: Record<ComponentId, ComponentDef> = {
  wire: { id: 'wire', name: 'Wire', icon: '➰', colour: '#c87a4a' },
  planks: { id: 'planks', name: 'Planks', icon: '🪵', colour: '#b98a5a' },
  glassPane: { id: 'glassPane', name: 'Glass pane', icon: '🔲', colour: '#9fd8e0' },
  pipe: { id: 'pipe', name: 'Pipe', icon: '🚰', colour: '#a07a62' },
  motor: { id: 'motor', name: 'Motor', icon: '🌀', colour: '#b8a26a' },
  batteryCell: { id: 'batteryCell', name: 'Battery cell', icon: '🔋', colour: '#7fae6a' },
  sunCell: { id: 'sunCell', name: 'Sun cell', icon: '🌞', colour: '#f2c84a' },
};

export const COMPONENT_IDS = Object.keys(COMPONENTS) as ComponentId[];

export interface ComponentRecipe {
  /** recipe id (the component it makes; #925: or the material, for MATERIAL_RECIPES) */
  id: ComponentId | MaterialId;
  cost: ItemCost;
  /** how many one craft makes */
  makes: number;
  /** seconds at the table, per craft */
  seconds: number;
  unlock: Unlock;
}

/** §components: Wire (2 Copper → 2), Planks (1 Timber → 2), Glass pane (2 Glass), Pipe (1 Copper, 2 Clay → 4). */
export const COMPONENT_RECIPES: ComponentRecipe[] = [
  { id: 'wire', cost: { copper: 2 }, makes: 2, seconds: 2, unlock: { home: true } },
  { id: 'planks', cost: { timber: 1 }, makes: 2, seconds: 2, unlock: { home: true } },
  { id: 'glassPane', cost: { glass: 2 }, makes: 1, seconds: 3, unlock: { home: true } },
  { id: 'pipe', cost: { copper: 1, clay: 2 }, makes: 4, seconds: 3, unlock: { home: true } },
  { id: 'motor', cost: { gears: 2, wire: 1 }, makes: 1, seconds: 4, unlock: { home: true } },
  { id: 'batteryCell', cost: { scrap: 2, wire: 2 }, makes: 1, seconds: 4, unlock: { home: true } },
  { id: 'sunCell', cost: { sunstone: 1, glassPane: 1 }, makes: 1, seconds: 5, unlock: { home: true } },
];

/**
 * #925 (owner, 2 Dec): materials made at the table, so every material laying ground costs has a source that never
 * runs out. Glass from Sand (dug at the beach's sand spots): 2 Sand makes 1 Glass, the same 2 to 1 as a Glass pane
 * from Glass. Listed after the components on the table, and an Assembler can make them too.
 */
export const MATERIAL_RECIPES: ComponentRecipe[] = [{ id: 'glass', cost: { sand: 2 }, makes: 1, seconds: 3, unlock: { home: true } }];

export interface MachineRecipe {
  /** machine id (a MachineType once that machine exists) */
  id: string;
  name: string;
  cost: ItemCost;
  unlock: Unlock;
  /** the machine type it builds, once one exists in the game (unset: data only, waiting for its sub-epic) */
  builds?: BuildableType;
  /** the sub-epic that builds the machine (for the data test and the PR notes) */
  owner?: string;
}

/** §machines, in the order they are unlocked. */
export const MACHINE_RECIPES: MachineRecipe[] = [
  { id: 'solar', name: 'Solar panel', cost: { scrap: 3 }, unlock: { home: true }, builds: 'solar' },
  { id: 'charger', name: 'Charger', cost: { scrap: 3 }, unlock: { home: true }, builds: 'charger' },
  // the owner's call: planter boxes open when Timber does (Tide, Saltwind Beach); until then the farm is gathering
  { id: 'planterBox', name: 'Planter box', cost: { planks: 3 }, unlock: { keeper: 'saltwind' }, builds: 'planter' },
  { id: 'compostBin', name: 'Compost bin', cost: { planks: 4, scrap: 2 }, unlock: { home: true }, builds: 'compostBin' },
  // E23.3 (#422): Bloom Relays are the grid's poles, so the power pole builds one
  { id: 'powerPole', name: 'Power pole', cost: { planks: 1, wire: 1 }, unlock: { keeper: 'mastRow' }, builds: 'relay' },
  { id: 'windTurbine', name: 'Wind turbine', cost: { planks: 6, scrap: 4, wire: 2 }, unlock: { keeper: 'saltwind' }, builds: 'windTurbine' },
  { id: 'chest', name: 'Storage chest', cost: { planks: 4, scrap: 2 }, unlock: { keeper: 'saltwind' }, builds: 'chest' },
  { id: 'beehive', name: 'Beehive', cost: { planks: 4, seeds: 2 }, unlock: { keeper: 'elderGrove' }, builds: 'beehive' },
  // E23.5.4: beyond planters. Elder Grove hands over the fruit tree, the Glasshouse the mushroom log, and Saltwind
  // (Timber) the bird box and hedgehog house; Keeper gardens hand over the worm bin, fish pond, butterfly garden
  // and bat box (`gift`).
  { id: 'orchard', name: 'Fruit tree', cost: { seeds: 4, biomass: 6 }, unlock: { keeper: 'elderGrove' }, builds: 'orchard' },
  // giant trees (owner, 26 Nov 2026): the woodland is where they grow, and where planting them is learnt
  { id: 'giantTree', name: 'Giant tree', cost: { seeds: 12, biomass: 30, fertiliser: 2 }, unlock: { keeper: 'elderGrove' }, builds: 'giantTree' },
  { id: 'mushroomLog', name: 'Mushroom log', cost: { planks: 3, compost: 1 }, unlock: { keeper: 'glasshouse' }, builds: 'mushroomLog' },
  { id: 'birdBox', name: 'Bird box', cost: { planks: 2 }, unlock: { keeper: 'saltwind' }, builds: 'birdBox' },
  { id: 'hedgehogHouse', name: 'Hedgehog house', cost: { planks: 3, biomass: 2 }, unlock: { keeper: 'saltwind' }, builds: 'hedgehogHouse' },
  { id: 'wormBin', name: 'Worm bin', cost: { planks: 3, scrap: 2 }, unlock: { gift: 'wormBin' }, builds: 'wormBin' },
  { id: 'fishPond', name: 'Fish pond', cost: { clay: 8, scrap: 4 }, unlock: { gift: 'fishPond' }, builds: 'fishPond' },
  { id: 'butterflyGarden', name: 'Butterfly garden', cost: { seeds: 4, biomass: 4 }, unlock: { gift: 'butterflyGarden' }, builds: 'butterflyGarden' },
  { id: 'batBox', name: 'Bat box', cost: { planks: 2, scrap: 1 }, unlock: { gift: 'batBox' }, builds: 'batBox' },
  { id: 'reservoir', name: 'Reservoir', cost: { clay: 10, scrap: 4 }, unlock: { keeper: 'cistern' }, builds: 'reservoir', owner: 'E23.4' },
  { id: 'pump', name: 'Pump', cost: { scrap: 6, wire: 2, clay: 2 }, unlock: { keeper: 'cistern' }, builds: 'pump', owner: 'E23.4' },
  { id: 'desalination', name: 'Desalination plant', cost: { scrap: 10, pipe: 4, glassPane: 4, wire: 2 }, unlock: { keeper: 'cistern' }, builds: 'desalination', owner: 'E23.4' },
  { id: 'battery', name: 'Battery', cost: { batteryCell: 4 }, unlock: { keeper: 'clockPlaza' }, builds: 'battery' },
  { id: 'bioDigester', name: 'Bio Digester', cost: { scrap: 10, motor: 2, clay: 4 }, unlock: { keeper: 'clockPlaza' }, builds: 'bioDigester' },
  { id: 'drone', name: 'Drone', cost: { motor: 1, wire: 2, glassPane: 1 }, unlock: { keeper: 'clockPlaza' }, owner: 'E23.6.3' },
  { id: 'largeSolar', name: 'Large solar array', cost: { sunCell: 4, scrap: 6, wire: 2 }, unlock: { keeper: 'observatory' }, owner: 'unassigned: no sub-epic builds it yet (raised with the coordinator)' },
  { id: 'assembler', name: 'Assembler', cost: { motor: 4, gears: 10, glassPane: 6 }, unlock: { all: [{ keeper: 'spireHeights' }, { hand: 'craft' }] }, builds: 'assembler' },
  // E23.6.4: a box for automation, once things have been carried to and from the store by hand a few times
  { id: 'crate', name: 'Supply crate', cost: { planks: 3, wire: 1 }, unlock: { hand: 'carry' }, builds: 'crate' },
  // The Old City's own machines (E21.3), on the table too: one way to build everything. They keep the fountain step
  // that opened them, and their recipes move onto components where one fits.
  // no Pipe: Pipe needs Clay (tier 2), and the condenser opens at tier 1, so it is buildable the day it opens
  { id: 'condenser', name: 'Water Condenser', cost: { scrap: 12, copper: 6, wire: 2 }, unlock: { tier: 1 }, builds: 'condenser' },
  { id: 'pollinator', name: 'Pollinator Garden', cost: { seeds: 10, planks: 3, biomass: 20 }, unlock: { tier: 2 }, builds: 'pollinator' },
  { id: 'droneHub', name: 'Drone Hub', cost: { scrap: 12, motor: 1, wire: 4, glassPane: 2 }, unlock: { tier: 2 }, builds: 'droneHub' },
  { id: 'reservoirGarden', name: 'Reservoir Garden', cost: { clay: 15, seeds: 10, biomass: 30 }, unlock: { tier: 3 }, builds: 'reservoirGarden' },
  // E23.5.3: a landmark tree wants fertiliser
  { id: 'motherTree', name: 'Mother Tree', cost: { seeds: 30, clay: 20, biomass: 100, fertiliser: 4 }, unlock: { tier: 3 }, builds: 'motherTree' },
  { id: 'cultivator', name: 'Cultivator', cost: { scrap: 20, motor: 2, gears: 10, planks: 4 }, unlock: { tier: 4 }, builds: 'cultivator' },
  // E23.8.3.2: the mainland's machines, after the Great Bloom, built mostly from steel (data/mainland MAINLAND_MACHINES).
  // A grid battery is a stack of battery cells.
  { id: 'gridBattery', name: 'Big Battery', cost: { steel: 30, batteryCell: 6, gears: 10 }, unlock: { tier: 5 }, builds: 'gridBattery' },
];

export interface DecorRecipe {
  /** decoration id (data/cozy DECOR_OPTIONS) */
  id: string;
  cost: ItemCost;
  unlock: Unlock;
  /** #852: never made at the table: it arrives made, once, the moment its unlock is met (a house level, a Keeper) */
  gift?: true;
}

/**
 * Decorations are made once at the crafting table: its recipe paid once, the decoration is bloombot's for good and
 * every copy placed after that is free (decorating stays a sandbox; exploring finds new ones). The everyday ones
 * are known from the start, the rest found in caches round the city (old things, mended) or researched.
 */
export const DECOR_RECIPES: DecorRecipe[] = [
  { id: 'bench', cost: { planks: 2 }, unlock: { home: true } },
  { id: 'pot', cost: { clay: 2 }, unlock: { home: true } },
  { id: 'flowerbed', cost: { seeds: 2 }, unlock: { home: true } },
  { id: 'stones', cost: { scrap: 3 }, unlock: { home: true } },
  { id: 'trough', cost: { clay: 3, seeds: 1 }, unlock: { find: 'c-elderGrove-1' } },
  { id: 'birdbath', cost: { clay: 4 }, unlock: { research: 'dc-birdbath' } },
  { id: 'bunting', cost: { planks: 1, seeds: 1 }, unlock: { find: 'c-oldMarket-1' } },
  { id: 'cratestack', cost: { planks: 3 }, unlock: { find: 'c-saltwind-1' } },
  { id: 'barrel', cost: { planks: 2, seeds: 1 }, unlock: { find: 'c-saltwind-2' } },
  { id: 'rug', cost: { seeds: 2 }, unlock: { find: 'c-oldMarket-2' } },
  { id: 'topiary', cost: { seeds: 3, clay: 1 }, unlock: { research: 'dc-topiary' } },
  // E23.12.2 (#529): the cat-only decorations. A Lucky Cat leaves each one made (free to place); from then on its
  // recipe is on the table like any other (made once, so it reads as made).
  { id: 'catstatue', cost: { clay: 4, scrap: 2 }, unlock: { cat: 'catstatue' } },
  { id: 'catbench', cost: { planks: 3, scrap: 1 }, unlock: { cat: 'catbench' } },
  { id: 'pawstones', cost: { scrap: 3, clay: 1 }, unlock: { cat: 'pawstones' } },
  { id: 'catfountain', cost: { clay: 5, pipe: 1 }, unlock: { cat: 'catfountain' } },
  { id: 'goldlantern', cost: { scrap: 2, glassPane: 1 }, unlock: { cat: 'goldlantern' } },
  { id: 'rainbowbunting', cost: { planks: 1, seeds: 3 }, unlock: { cat: 'rainbowbunting' } },
  // E23.3.5: every night light (data/lights) is made here too, at its own cost, known where its data says
  ...LIGHTS.map((l) => ({ id: l.id, cost: l.cost, unlock: lightUnlock(l) })),
  // #852: the pieces made for a room. Each level of the house brings one, made; most are made here once the house
  // is big enough for them; three are Keepers' gifts, handed over made when each wakes. Costs agreed with the owner.
  { id: 'armchair', cost: {}, unlock: { house: 1 }, gift: true },
  { id: 'stool', cost: { planks: 1 }, unlock: { house: 1 } },
  { id: 'sidetable', cost: { planks: 2 }, unlock: { house: 1 } },
  { id: 'cushions', cost: { seeds: 2 }, unlock: { house: 1 } },
  { id: 'roundrug', cost: {}, unlock: { house: 2 }, gift: true },
  { id: 'bookshelf', cost: { planks: 3 }, unlock: { house: 2 } },
  { id: 'coatstand', cost: { planks: 1, scrap: 1 }, unlock: { house: 2 } },
  { id: 'hallrunner', cost: { seeds: 3 }, unlock: { house: 2 } },
  { id: 'floorlamp', cost: {}, unlock: { house: 3 }, gift: true },
  { id: 'diningtable', cost: { planks: 4 }, unlock: { house: 3 } },
  { id: 'tablelamp', cost: { planks: 1, glassPane: 1, wire: 1 }, unlock: { house: 3 } },
  { id: 'houseplant', cost: { clay: 2, seeds: 1 }, unlock: { house: 3 } },
  { id: 'bigrug', cost: {}, unlock: { house: 4 }, gift: true },
  { id: 'clock', cost: {}, unlock: { keeper: 'clockPlaza' }, gift: true }, // Tock
  { id: 'pottedtree', cost: {}, unlock: { keeper: 'elderGrove' }, gift: true }, // Moss
  { id: 'patternrug', cost: {}, unlock: { keeper: 'oldMarket' }, gift: true }, // Tally
  // #843: the pieces for the walls, each made at the workbench as its data says (data/wallDecor)
  ...WALL_PIECES.map((p) => ({ id: p.id, cost: p.cost, unlock: p.unlock })),
];

/**
 * Where a light's recipe is known: the starting set from home, a cache find, a Keeper waking, or Decor research.
 * #981: a find or a Keeper also counts for a save that knew the light before its unlock moved (`salvage.kept`).
 */
function lightUnlock(l: LightDef): Unlock {
  const u = l.unlock;
  if ('start' in u) return { home: true };
  if ('find' in u) return { any: [{ find: u.find }, { kept: l.id }] };
  if ('keeper' in u) return { any: [{ keeper: u.keeper }, { kept: l.id }] };
  if ('research' in u) return { research: u.research };
  throw new Error(`light ${l.id}: a light is known from the start, a find, a Keeper or research`);
}

export const CRAFT = {
  /** the most crafts the table queues at once */
  queue: 20,
};
