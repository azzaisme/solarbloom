import { GROUND, machinesStamp } from '../core/GameState';
import { openTowerRoof } from './TowerRoof';
import { SPIRE_TOWERS } from '../data/spireTowers';
import { decorCellsOf, decorOccupant } from '../core/Decor';
import { EventBus } from '../app/EventBus';
import { Grid } from '../core/Grid';
import { DIG_SPOTS, REGIONS } from '../data/oldcity';
import { pileById } from '../core/OldCityLayout';
import { hasGrowth, unpackChunk } from '../core/TilePack';
import { Rng } from '../core/Rng';
import type { GameState, MachineData, TileData } from '../core/types';
import { BloomChainSystem } from './BloomChainSystem';
import { BuildSystem } from './BuildSystem';
import { RelaySystem } from './RelaySystem';
import { PowerGrid } from './PowerGrid';
import { PowerWires } from './PowerWires';
import { ChargerSystem } from './ChargerSystem';
import { Lights } from './Lights';
import { DroneSystem } from './DroneSystem';
import { DroneRoles } from './DroneRoles';
import { Advisor } from './Advisor';
import { LuckyCatSystem } from './LuckyCatSystem';
import { AreaSystem } from './AreaSystem';
import { DebugLog } from './DebugLog';
import { Metrics } from './Metrics';
import { EcosystemSystem } from './Ecosystem';
import { ProductionSystem } from './ProductionSystem';
import { ProgressionSystem } from './ProgressionSystem';
import { RestorationSystem } from './RestorationSystem';
import { UpgradeSystem } from './UpgradeSystem';
import { TUNING } from '../data/tuning';
import { Transitions } from './Transitions';
import { CultivatorSystem } from './CultivatorSystem';
import { Inventory, type BotAt } from './Inventory';
import { playerCells, SalvageSystem } from './SalvageSystem';
import { GateSystem } from './GateSystem';
import { MoveSpots } from './MoveSpots';
import { FountainSystem } from './FountainSystem';
import { HouseSystem } from './HouseSystem';
import { JournalSystem } from './JournalSystem';
import { KeeperSystem } from './KeeperSystem';
import { Cooking } from './Cooking';
import { MainlandSystem } from './MainlandSystem';
import { ParkLamps } from './ParkLamps';
import { RegionWorks } from './RegionWorks';
import { LandmarkSystem } from './LandmarkSystem';
import { WaterSystem } from './WaterSystem';
import { Crafting } from './Crafting';
import { Research } from './Research';
import { ParkGrowth } from './ParkGrowth';
import { Knacks } from './Knacks';
import { ChargeSystem } from './Charge';
import { Automation } from './Automation';
import { PulseLoad } from './PulseLoad';
import { RestSystem } from './Rest';
import { WildlifeSystem } from './Wildlife';
import { BuriedSystem } from './Buried';
import { DroneFuel } from './DroneFuel';
import { Clock } from './Clock';
import { TreeGrowth, stampGiants } from './TreeGrowth';
import { CraftBench, stampBench } from './CraftBench';
import { NightFinds } from './NightFinds';
import { GatherSystem } from './GatherSystem';
import { PlotWork } from './PlotWork';
import { FarmSystem } from './FarmSystem';
import { CompostSystem } from './CompostSystem';
import { FarmExtras } from './FarmExtras';
import { Weather } from './Weather';
import { Seasons } from './Seasons';
import { DecaySystem } from './DecaySystem';
import { LaidPaths } from './LaidPaths';
import { StoryLog } from './StoryLog';
import { Edging } from './Edging';
import { GroundCost } from './GroundCost';

/**
 * Headless, deterministic game simulation. Owns no rendering.
 * Everything that changes the game goes through here; the renderer only listens to `bus`.
 */
export class Sim {
  readonly grid: Grid;
  readonly rng: Rng;
  readonly upgrades: UpgradeSystem;
  readonly production: ProductionSystem;
  readonly restoration: RestorationSystem;
  readonly decay: DecaySystem;
  readonly chains: BloomChainSystem;
  readonly build: BuildSystem;
  readonly drones: DroneSystem;
  /** E18: drone roles (unlocks, refits, each role's jobs). */
  readonly roles: DroneRoles;
  readonly cat: LuckyCatSystem;
  readonly advisor: Advisor;
  readonly progression: ProgressionSystem;
  readonly metrics: Metrics;
  readonly log: DebugLog;
  readonly areas: AreaSystem;
  readonly relays: RelaySystem;
  /** E23.3: the power grid (networks of poles, sources, batteries and consumers). */
  readonly power: PowerGrid;
  /** wires the player placed by hand between two pieces on the grid */
  readonly wires: PowerWires;
  /** E23.3.3: chargers (bloombot recharges on a powered pad). */
  readonly chargers: ChargerSystem;
  /** E23.3.5: night lights (decorations on the grid, solar or glow-pods). */
  readonly lights: Lights;
  /** Phase 5 E16: biodiversity and fauna unlocks (cosmetic). */
  readonly ecosystem: EcosystemSystem;
  /** Look 6: living transitions (what each tile is visibly turning into). */
  readonly transitions: Transitions;
  /** Look 6.8: Cultivators (solar tillers). */
  readonly cultivators: CultivatorSystem;
  /** E21.1: the backpack and the store. */
  readonly inventory: Inventory;
  /** E21.2 / E23.7.4: salvage piles, refilling over game days and in storms. */
  readonly salvage: SalvageSystem;
  /** E21.5: gates. */
  readonly gates: GateSystem;
  /** E25 (#626): the vaults, stashes and trips the level II moves are for. */
  readonly moves: MoveSpots;
  /** E21.6: the fountain's tiers and deliveries. */
  readonly fountain: FountainSystem;
  /** #782: the house's levels (the ruined shed → the Home) and their deliveries. */
  readonly house: HouseSystem;
  /** E21.8: the Keepers and their requests. */
  readonly keepers: KeeperSystem;
  /** #874: cooking meals at the house's stove. */
  readonly cooking: Cooking;
  /** E23.8.3: the causeway and the endless mainland. */
  readonly mainland: MainlandSystem;
  /** #982: the park's old lamp posts round the plaza */
  readonly parkLamps: ParkLamps;
  /** E23.9.1: the maker's journal (pages on posts, his last page at the Great Bloom). */
  readonly journal: JournalSystem;
  /** #977: the story's memory: scenes played, replies picked. */
  readonly storyLog: StoryLog;
  /** E21.9: waking landmarks and their lasting rewards. */
  readonly landmarks: LandmarkSystem;
  /** #787: each region's works (power, water or drones) its landmark waits on. */
  readonly works: RegionWorks;
  /** Footpaths and roads Bloombot laid (build mode's drag and fill). */
  readonly paths: LaidPaths;
  /** #920: brick, timber and stone edging Bloombot laid along the edges of squares. */
  readonly edging: Edging;
  /** #925: what laying ground and edging costs, and what lifting gives back */
  readonly groundCost: GroundCost;
  /** E23.4.1: water levels of ponds, canals and reservoirs (`sim.water`). */
  readonly water: WaterSystem;
  /** E23.6.1: the crafting table (components; machine and decoration recipes). */
  readonly crafting: Crafting;
  /** E23.6.2: the research station (projects, and the upgrades they open). */
  readonly research: Research;
  /** #622: what greening the park has grown Bloombot into */
  readonly parkGrowth: ParkGrowth;
  /** #625: what the Keepers taught Bloombot */
  readonly knacks: Knacks;
  /** E23.2.1: bloombot's charge, the only meter. */
  readonly charge: ChargeSystem;
  /** E23.6.4 / E23.6.5: supply crates, courier routes and jobs done by hand, the Assembler. */
  readonly automation: Automation;
  /** E23.2.2: what the pulse is loaded with, and its reveal ripple. */
  readonly pulseLoad: PulseLoad;
  /** E23.2.3: benches and meditating at chargers. */
  readonly rest: RestSystem;
  /** E23.2.4: wildlife visits by diversity, and the visitor log */
  readonly wildlife: WildlifeSystem;
  /** E23.2.2.3: seeds and salvage buried in open ground (the ripple reveals them). */
  readonly buried: BuriedSystem;
  /** E23.6.3: what drones run on (power, water, biomass by role). */
  readonly droneFuel: DroneFuel;
  /** E23.7.1: the game-day clock (timers) and the light clock (sky, light, solar). See gameplay/Clock. */
  readonly clock: Clock;
  /** Trees grow over game days (owner, 26 Nov 2026), and world giants stand in the woodland. */
  readonly trees: TreeGrowth;
  /** E23.7.1.3: finds that are out only at night. */
  readonly nightFinds: NightFinds;
  /** E23.7.2: the weather: one kind a game day, each with its effects (data/weather). See gameplay/Weather. */
  readonly weather: Weather;
  /** #830: the seasons (spring, summer, autumn, winter) on the game clock. See gameplay/Seasons. */
  readonly seasons: Seasons;
  /** E23.5.1: gathering biomass from restored ground. */
  readonly gather: GatherSystem;
  /** E27.2 (#680): gathering from and pruning the plant plots */
  readonly plotWork: PlotWork;
  /** #783: the workbench beside the house, where Bloombot crafts. */
  readonly bench: CraftBench;
  /** E23.5.2: planters and crops. */
  readonly farm: FarmSystem;
  /** E23.5.3: compost bins and Bio Digesters (old-city rules). */
  readonly compost: CompostSystem;
  /** E23.5.4: hives, ponds, orchards, logs, worm bins, wildlife homes and Keeper gardens (old-city rules). */
  readonly farmExtras: FarmExtras;
  /**
   * E21.1: where bloombot stands right now (the game sets it every frame; bots and tests set it themselves).
   * Never saved. Rules that depend on bloombot's position (paying from the store within reach) read it.
   */
  bot?: BotAt;

  constructor(
    readonly state: GameState,
    readonly bus: EventBus = new EventBus(),
  ) {
    settleMovedPiles(state); // before the pond check marks this save as checked
    dryOccupiedPonds(state); // before any tile is generated
    skipOccupiedDigSpots(state); // #925: likewise
    skipOccupiedTowers(state); // #981: likewise
    holdDigSpots(state); // and none stand while the fountain sleeps
    this.grid = new Grid(state.seed, state.layers);
    this.transitions = new Transitions(this);
    // Saved tile deltas are applied as each chunk is generated; occupancy is rebuilt from the machines.
    this.grid.pending = { ...(state.tiles ?? {}) };
    delete state.tiles;
    for (const m of state.machines) this.grid.indexMachine(m);
    // E19.2: decorations occupy their tile as machines do (the game writes them; the sim only stamps occupancy).
    for (const [k, v] of Object.entries(state.cozy?.decor ?? {})) this.grid.indexDecor(k, v);
    this.grid.onChunkCreated = (c) => {
      const p = this.grid.pending[c.key];
      delete this.grid.pending[c.key];
      if (p) unpackChunk(c, p);
      c.packed = p ?? '';
      if (p && this.transitions) for (const t of c.tiles) if (t?.tr) this.transitions.adopt(t);
      for (const m of this.grid.machinesInChunk(c.key)) for (const t of this.grid.footprint(m.roofId, m.x, m.z, m.size)) if (t) t.occupantId = m.id;
      // #849: every square of a big piece, whichever of its chunks this is
      for (const k of this.grid.decorInChunk(c.key)) {
        for (const at of decorCellsOf(k, this.state.cozy?.decor?.[k] ?? '')) {
          const t = this.grid.peek(at.roofId, at.x, at.z);
          if (t && !t.occupantId) t.occupantId = decorOccupant(k);
        }
      }
      // #783: the workbench's square, then world giants: their trunk cells are solid, as a decoration's tile
      if (c.layer === GROUND) stampBench(this.state, c.tiles);
      if (c.layer === GROUND) stampGiants(this, c.tiles);
      if (c.layer === GROUND) this.parkLamps?.settle(); // #982: a new post gives way to what an older save has there
      // Late-loaded chunks bypass touch(). Register saved growth after stamping.
      if (p) for (const t of c.tiles) if (t) {
        this.decay?.track(t);
        if (t.treeAt !== undefined) this.trees?.track(t);
      }
      this.paths?.stampChunk(c); // laid footpaths and roads are the ground itself
    };
    // The world travels with the state (for saving) but is never part of its JSON.
    Object.defineProperty(state, 'world', { value: this.grid, enumerable: false, configurable: true, writable: true });
    for (const l of this.grid.rooftops) this.grid.tilesOf(l.id);
    // Saved chunks load lazily when first touched (production estimates them meanwhile), except chunks
    // with growth in progress, which must keep growing.
    for (const [key, p] of Object.entries(this.grid.pending)) {
      if (!hasGrowth(p)) continue;
      const [layer, cx, cz] = key.split('|');
      this.grid.chunkAt(layer, Number(cx), Number(cz));
    }
    this.inventory = new Inventory(this);
    this.groundCost = new GroundCost(this);
    this.paths = new LaidPaths(this);
    this.edging = new Edging(this);
    // #925: laying costs (#915's hook; an old save's squares, laid when they were free, stay free: state.laidFree)
    this.paths.cost = this.groundCost;
    this.charge = new ChargeSystem(this);
    this.pulseLoad = new PulseLoad(this);
    this.rest = new RestSystem(this);
    this.wildlife = new WildlifeSystem(this);
    this.buried = new BuriedSystem(this);
    this.landmarks = new LandmarkSystem(this);
    openTowerRoof(this); // #981: a save that woke the Solar Spire before its tower roof came gets it now
    this.clock = new Clock(this);
    this.trees = new TreeGrowth(this);
    this.nightFinds = new NightFinds(this);
    this.seasons = new Seasons(this);
    this.weather = new Weather(this);
    this.salvage = new SalvageSystem(this);
    this.gates = new GateSystem(this);
    this.moves = new MoveSpots(this);
    this.fountain = new FountainSystem(this);
    this.house = new HouseSystem(this);
    this.house.sync(); // #782: the inside of a house already mended (its room and furniture)
    this.keepers = new KeeperSystem(this);
    this.cooking = new Cooking(this);
    this.crafting = new Crafting(this);
    this.research = new Research(this);
    this.parkGrowth = new ParkGrowth(this);
    this.knacks = new Knacks(this);
    this.droneFuel = new DroneFuel(this);
    this.mainland = new MainlandSystem(this);
    this.journal = new JournalSystem(this);
    this.storyLog = new StoryLog(this);
    this.gather = new GatherSystem(this);
    this.plotWork = new PlotWork(this);
    this.farm = new FarmSystem(this);
    this.compost = new CompostSystem(this);
    this.farmExtras = new FarmExtras(this);
    this.rng = new Rng(state.rngState);
    this.upgrades = new UpgradeSystem(this);
    this.production = new ProductionSystem(this);
    this.restoration = new RestorationSystem(this);
    this.water = new WaterSystem(this);
    this.decay = new DecaySystem(this);
    this.relays = new RelaySystem(this);
    this.power = new PowerGrid(this);
    this.wires = new PowerWires(this);
    this.automation = new Automation(this); // E23.6.4: after the grid (the Assembler is a consumer)
    this.chargers = new ChargerSystem(this);
    this.lights = new Lights(this);
    this.works = new RegionWorks(this); // #787: after the grid and the water (a works piece is a load on the power lines)
    this.chains = new BloomChainSystem(this);
    this.build = new BuildSystem(this);
    this.drones = new DroneSystem(this);
    this.roles = new DroneRoles(this);
    this.cultivators = new CultivatorSystem(this);
    this.cat = new LuckyCatSystem(this);
    this.advisor = new Advisor(this);
    this.progression = new ProgressionSystem(this);
    this.areas = new AreaSystem(this);
    this.ecosystem = new EcosystemSystem(this);
    this.metrics = new Metrics(this);
    this.log = new DebugLog(this);
    this.restoration.adoptGrowing();
    for (const c of this.grid.loadedChunks()) for (const t of c.tiles) if (t) {
      if (t.tr) this.transitions.adopt(t);
      this.decay.track(t);
      if (t.treeAt !== undefined) this.trees.track(t);
    }
    this.mainland.wire(); // E23.8.3.2: after every system (the grid and water network) is built
    // #982: the park's new lamp posts give way to whatever an older save already has on their squares
    this.parkLamps = new ParkLamps(this);
    this.parkLamps.settle();
    // #783: the workbench beside the house (a new game, or an older save's first load), once machines, decorations
    // and pipes are all in place so it only takes a free square
    this.bench = new CraftBench(this);
    this.bench.ensure();
    this.gates.syncCausewayApproach();
  }

  get time() {
    return this.state.time;
  }

  newId(prefix: string) {
    return `${prefix}${this.state.nextId++}`;
  }

  private machineMap = new Map<string, MachineData>();
  private machineCount = -1;
  /** O(1) machine lookup (the index rebuilds when machines are added). */
  machine(id: string | undefined): MachineData | undefined {
    if (!id) return undefined;
    const ms = this.state.machines;
    if (this.machineCount !== machinesStamp(ms)) {
      this.machineMap.clear();
      for (const m of ms) this.machineMap.set(m.id, m);
      this.machineCount = machinesStamp(ms);
    }
    return this.machineMap.get(id);
  }

  /** Test switch: every per-tick machine lookup scans the whole machine list (the active-region equivalence test). */
  fullScan = false;
  private byType = new Map<string, MachineData[]>();
  private byTypeCount = -1;
  /** Machines of one type, in build order (the index rebuilds whenever machines are added or removed). */
  machinesOfType(type: MachineData['type']): MachineData[] {
    const ms = this.state.machines;
    if (this.fullScan) return ms.filter((m) => m.type === type);
    if (this.byTypeCount !== machinesStamp(ms)) {
      this.byType.clear();
      for (const m of ms) {
        let list = this.byType.get(m.type);
        if (!list) this.byType.set(m.type, (list = []));
        list.push(m);
      }
      this.byTypeCount = machinesStamp(ms);
    }
    return this.byType.get(type) ?? [];
  }

  /**
   * City 06.1: the chunks where anything happens on its own this tick: growing tiles, charging machines
   * (condensers, filling basins), drones and their hubs, and queued chain events. Everything else is at rest:
   * no system visits it per tick (diagnostic; the systems keep these sets themselves).
   */
  activeChunks(): Set<string> {
    const out = new Set<string>();
    const key = (layer: string, x: number, z: number) => `${layer}|${Math.floor(x / 16)}|${Math.floor(z / 16)}`;
    for (const t of this.restoration.growingTiles()) out.add(key(t.roofId, t.x, t.z));
    for (const type of ['condenser', 'reservoirGarden', 'droneHub'] as const) for (const m of this.machinesOfType(type)) out.add(key(m.roofId, m.x, m.z));
    for (const d of this.state.drones) {
      const hub = this.machine(d.hubId);
      if (hub) out.add(key(hub.roofId, d.px ?? hub.x, d.pz ?? hub.z));
    }
    for (const id of this.chains.queuedTargets()) {
      const t = this.grid.byTileId(id) ?? this.machine(id);
      if (t) out.add(key(t.roofId, t.x, t.z));
    }
    return out;
  }

  occupant(t: TileData): MachineData | undefined {
    return this.machine(t.occupantId);
  }

  isCoreTile(t: TileData) {
    return this.occupant(t)?.type === 'core';
  }

  /** One fixed simulation step. */
  tick(dt: number = TUNING.simStep) {
    const s = this.state;
    s.time += dt;
    // Time passes on the island while sitting, but taking a break never counts as neglect.
    if (this.rest.sitting) {
      const rest = (s.rest ??= { mended: [] });
      rest.seatedSeconds = (rest.seatedSeconds ?? 0) + dt;
    }
    s.buffs = s.buffs.filter((b) => b.until > s.time);
    this.lights.tick(dt);
    this.power.tick(dt);
    this.chargers.tick(dt);
    this.production.tick(dt);
    this.restoration.tick(dt);
    this.transitions.tick();
    this.chains.tick();
    this.drones.tick(dt);
    this.cultivators.tick(dt);
    this.salvage.tick(dt);
    this.water.tick(dt);
    this.rest.tick(dt);
    this.wildlife.tick();
    this.crafting.tick(dt);
    this.automation.tick(dt);
    this.research.tick(dt);
    this.parkGrowth.tick(dt);
    this.charge.tick(dt);
    this.clock.tick();
    this.seasons.tick();
    this.weather.tick();
    this.farm.tick(dt);
    this.compost.tick(dt);
    this.farmExtras.tick(dt);
    this.works.tick(dt); // #787
    this.keepers.tick(dt); // E23.9.2: settled Keepers tend their regions
    this.decay.tick();
    this.cat.tick();
    this.progression.tick();
    this.fountain.tick();
    this.trees.tick();
    this.ecosystem.tick();
    this.metrics.tick(dt);
    s.rngState = this.rng.state;
  }

  /** Runs `seconds` of simulated time in fixed steps (tests, catch-up). */
  advance(seconds: number) {
    const steps = Math.round(seconds / TUNING.simStep);
    for (let i = 0; i < steps; i++) this.tick(TUNING.simStep);
  }
}

/**
 * #925: the dig spots for Stone and Sand came after some games began. On a save's first load since then (never again),
 * a spot whose cell already holds something the player built, placed or laid (a machine, a decoration, a laid square)
 * is left out of that save (`digSkip` on the ground layer): its cell stays the ground it was, and lifting a square there
 * gives that ground back. Nothing the player made ends up under a heap of rubble. A new game has none to leave out.
 */
export function skipOccupiedDigSpots(state: GameState) {
  const ground = state.layers.find((l) => l.kind === 'ground');
  if (!ground || ground.digChecked) return;
  ground.digChecked = true;
  const taken = playerCells(state, ground.id);
  const skip = DIG_SPOTS.filter((p) => taken.has(`${p.x},${p.z}`)).map((p) => p.id);
  if (skip.length) ground.digSkip = [...new Set([...(ground.digSkip ?? []), ...skip])]; // (a moved pile may be listed already)
}

/**
 * #981: Spire Heights' towers (data/spireTowers) came after some games began. On a save's first load since then (never
 * again), a tower whose squares already hold something the player made (a machine, a decoration, a laid square) is left
 * out of that save (`towerSkip`), so nothing they made ends up inside a tower.
 */
export function skipOccupiedTowers(state: GameState) {
  const ground = state.layers.find((l) => l.kind === 'ground');
  if (!ground || ground.towersChecked) return;
  ground.towersChecked = true;
  const taken = playerCells(state, ground.id);
  const skip = SPIRE_TOWERS.filter((t) => {
    for (let dz = 0; dz < t.d; dz++) for (let dx = 0; dx < t.w; dx++) if (taken.has(`${t.x + dx},${t.z + dz}`)) return true;
    return false;
  }).map((t) => t.id);
  if (skip.length) ground.towerSkip = skip;
}

/**
 * Owner, 9 Dec 2026: no dig spot stands while the fountain sleeps (a Sand mound beside the first Scrap piles drew new
 * players off the card). Each load of a save whose fountain sleeps holds them all back (`digLater`); once it wakes,
 * SalvageSystem stands each one as its cell comes free.
 */
export function holdDigSpots(state: GameState) {
  const ground = state.layers.find((l) => l.kind === 'ground');
  if (!ground || !state.salvage || state.salvage.tier >= 1) return;
  const later = DIG_SPOTS.filter((p) => !ground.digSkip?.includes(p.id)).map((p) => p.id);
  if (later.length) ground.digLater = later;
}

/**
 * E23.5.4.6: the Keeper ponds came after some games began. On a save's first load since then (never again), a pond
 * whose spot already holds something the player built (a machine, a decoration, a laid square or a pipe) stays dry land in that save (`dryPonds` on the ground layer), and its Keeper's garden is
 * watered by rain or pipes as any other. Nothing the player made ends up under water.
 */
/**
 * The Keeper ponds' layout version (data/oldcity `ponds`), stored in the ground layer's `pondsChecked` once a save has
 * been checked against it. Bump it when a pond moves or a region gets one, and list those regions under the new version.
 */
export const PONDS_LAYOUT = 4;
/**
 * Regions whose pond moved or is new in each layout version (#763: Tide's rock pool left the foot of the park's beach
 * steps; 3: Moss's little pond by the Elder Tree, which Moss's line at the waking tree speaks of).
 */
export const PONDS_MOVED: Record<number, string[]> = { 2: ['saltwind'], 3: ['elderGrove'] };
/**
 * Salvage piles that moved with a pond layout version (3: the broken pots on the bank of Moss's pond, eg-e5, went to
 * the grove's north-west corner, so nothing stands between the Elder Tree and the water).
 */
export const PILES_MOVED: Record<number, string[]> = {
  3: ['eg-e5'],
  4: ['dg-rubble1', 'dg-sand1'], // Saltwind's dig sites moved to level ground beside the steps.
};

/**
 * On a save's first load since a pile moved (the same once-only check as the ponds, so call it before
 * `dryOccupiedPonds`): a moved pile whose new cell already holds something the player built, placed, laid or piped is
 * left out of that save (`digSkip`, as a dig spot would be), so nothing they made ends up under it. One the save had
 * emptied at its old spot stands full at its new one (an empty pile has no tile of its own to wait on there).
 */
export function settleMovedPiles(state: GameState) {
  const ground = state.layers.find((l) => l.kind === 'ground');
  if (!ground) return;
  const done = ground.pondsChecked === true ? 1 : (ground.pondsChecked || 0);
  const ids: string[] = [];
  for (let v = done + 1; v <= PONDS_LAYOUT; v++) ids.push(...(PILES_MOVED[v] ?? []));
  if (!ids.length) return;
  const taken = playerCells(state, ground.id);
  for (const k of state.water?.pipes ?? []) taken.add(k);
  const sv = state.salvage;
  for (const id of ids) {
    const p = pileById(id);
    if (!p) continue;
    const skip = taken.has(`${p.x},${p.z}`);
    if (skip && !ground.digSkip?.includes(id)) (ground.digSkip ??= []).push(id);
    if (skip && ground.digLater) ground.digLater = ground.digLater.filter((later) => later !== id);
    if (sv && (skip || (!p.dig && (sv.piles[id] ?? 1) <= 0))) {
      delete sv.piles[id];
      if (sv.since) delete sv.since[id];
      if (sv.since && !Object.keys(sv.since).length) delete sv.since;
    }
  }
}

export function dryOccupiedPonds(state: GameState) {
  const ground = state.layers.find((l) => l.kind === 'ground');
  if (!ground) return;
  // Once per pond layout: later builds can't stand on a pond (BuildSystem). `true` is a save checked against layout 1.
  const done = ground.pondsChecked === true ? 1 : (ground.pondsChecked || 0);
  if (done >= PONDS_LAYOUT) return;
  ground.pondsChecked = PONDS_LAYOUT;
  // a region whose pond moved (or came) since this save was checked is judged afresh at its new spot (its old spot is
  // plain land now); every other region keeps what the earlier check found
  const again = new Set<string>();
  if (done) {
    for (let v = done + 1; v <= PONDS_LAYOUT; v++) for (const id of PONDS_MOVED[v] ?? []) again.add(id);
    ground.dryPonds = ground.dryPonds?.filter((r) => !again.has(r));
    if (ground.dryPonds && !ground.dryPonds.length) delete ground.dryPonds;
  }
  // what the player built, placed or laid (machines, decorations, laid squares), and the pipes they ran
  const taken = playerCells(state, ground.id);
  for (const k of state.water?.pipes ?? []) taken.add(k);
  const built = (q: { x: number; z: number; w: number; d: number }) => {
    for (let x = q.x; x < q.x + q.w; x++) for (let z = q.z; z < q.z + q.d; z++) if (taken.has(`${x},${z}`)) return true;
    return false;
  };
  for (const r of REGIONS) {
    if (ground.dryPonds?.includes(r.id) || (done && !again.has(r.id))) continue;
    if (r.ponds?.some(built)) (ground.dryPonds ??= []).push(r.id);
  }
}
