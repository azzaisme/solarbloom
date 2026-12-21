import { PARK } from '../core/Areas';
import { GROUND } from '../core/GameState';
import { WATER_NET } from '../data/water';
import { pileById, regionOfCell } from '../core/OldCityLayout';
import { ARRIVAL_PAGES, REGIONS } from '../data/oldcity';
import type { MachineData, MachineType, PlanterState } from '../core/types';
import { groundStyle, isGroundStyle } from '../data/ground';
import type { WeatherKind } from '../data/weather';
import { CROP_HOMES, CROP_IDS, CROPS, CROSS, crossKey, crossParents, PLANTER, SEED_FINDS, STARTING_CROPS, type CropId, type Like } from '../data/crops';
import { DAY_SECONDS } from '../data/time';
import { machineStrengthAt } from '../core/RegionStrengths';
import type { Sim } from './Sim';

/**
 * Water is E23.4.1's real levels (`sim.water`): a bed drinks from the canal or pond within reach, wilts while that
 * runs dry and grows on once it fills again; rain waters every bed. Weather is E23.7.2's (`sim.weather`), day and
 * night E23.7.1's game clock (`sim.clock`). Watercress wants running water: E23.4.2's pipes, or fresh water beside it.
 */

/** Why a planter is (or isn't) growing right now, for tests, tooltips and the crop visuals. */
export interface PlanterLook {
  crop?: CropId;
  /** 0..1 of the way to ripe */
  progress: number;
  /** 0 empty, 1 sprout … PLANTER.stages ripe */
  stage: number;
  ripe: boolean;
  /** no water: growth paused, leaves droop (never dies) */
  wilting: boolean;
  /** a hard need unmet (no night, no running water, no flooded bed): resting, not wilting */
  resting: boolean;
  /** growth per game day right now (0 = paused) */
  rate: number;
  /** soft likes met and unmet */
  met: Like[];
  unmet: Like[];
}

/**
 * Something food grows in: a planter (a machine), or (#918) a square of laid farm soil. A soil square isn't a
 * machine; it is the ground itself, with an id of its own (`soil:x,z`), type 'soil' and size 1, so every rule below
 * (water, weather, likes, fertiliser, beans and herbs next door, crosses, Keeper gardens) treats both alike.
 */
export type Bed = Pick<MachineData, 'id' | 'roofId' | 'x' | 'z' | 'size'> & { type: MachineType | 'soil' };

/** #918: a soil square's bed id. */
/** The index's block size, in squares (bigger than any farm reach, so a lookup touches at most four blocks). */
const NEAR_CELL = 8;
export const soilBedId = (x: number, z: number) => `soil:${x},${z}`;
/** #918: the square a soil bed id names (undefined: not a soil bed). */
export function soilBedCell(id: string): [number, number] | undefined {
  if (!id.startsWith('soil:')) return undefined;
  const [x, z] = id.slice(5).split(',').map(Number);
  return Number.isInteger(x) && Number.isInteger(z) ? [x, z] : undefined;
}

/**
 * E23.5.2 (#387, #426–#428): planter boxes. A planter is a machine; what grows in it lives in the save's
 * `salvage.planters`. A planted crop grows in game days while watered, at full rate when everything it likes is
 * met, slower when not; with no water it wilts and simply waits (crops never die). A ripe crop is harvested into
 * the backpack (food, biomass from the spent plants, seeds) and the bed is empty again. Seeds for new crops are
 * found by exploring: gathering a region's restored ground, emptying its piles, reading its journal page and night or
 * fog plant finds turn up that region's packets.
 * Old-city rules only.
 */
export class FarmSystem {
  constructor(private sim: Sim) {
    sim.bus.on('biomass.gathered', (e) => this.onGathered(e.x, e.z));
    sim.bus.on('pile.salvaged', (e) => {
      if (e.left <= 0 && !pileById(e.pileId)?.dig) this.findIn(this.regionAt(e.x, e.z)); // #925: a dig spot empties every few minutes
    });
    sim.bus.on('machine.removed', ({ machine }) => this.forget(machine.id));
    // #918: something built over a farm soil square in use covers its bed: what grew there comes back
    sim.bus.on('machine.built', ({ machine: m }) => {
      if (m.roofId !== GROUND) return;
      for (let dx = 0; dx < m.size; dx++) for (let dz = 0; dz < m.size; dz++) this.soilGone(m.x + dx, m.z + dz);
    });
    // #918: a soil square lifted, or laid over with ground that isn't soil, gives back what grew in it
    sim.bus.on('ground.soilGone', ({ x, z }) => this.soilGone(x, z));
    // E21.10's caches: whoever opens them emits this (nothing on integration opens a cache yet)
    sim.bus.on('cache.opened', (e) => this.onCache(e.x, e.z));
    // exploring today: a journal page post is found once, like a cache, and holds its region's packet (or Seeds)
    sim.bus.on('journal.page', (e) => this.onPage(e.id));
    // a glowing plant or dewcap found at night or in fog may carry its region's next packet (they come back daily,
    // so they never fall back to plain Seeds)
    sim.bus.on('night.found', (e) => {
      if (e.material === 'seeds') this.findIn(this.regionAt(e.x, e.z));
    });
  }

  get on(): boolean {
    return !!this.sim.state.salvage;
  }

  /** E23.6.2: the farm reads research's Kind soil and Crossbreeds, so the station may offer them. */
  get researchReady(): boolean {
    return this.on;
  }

  // ───────────── state ─────────────

  bed(m: Bed | string): PlanterState {
    const id = typeof m === 'string' ? m : m.id;
    return this.sim.state.salvage?.planters?.[id] ?? {};
  }

  private write(m: Bed, st: PlanterState) {
    const sv = this.sim.state.salvage!;
    const clean = Object.fromEntries(Object.entries(st).filter(([, v]) => v !== undefined && v !== false && v !== 0)) as PlanterState;
    const had = !!sv.planters?.[m.id];
    if (Object.keys(clean).length) (sv.planters ??= {})[m.id] = clean;
    else if (sv.planters) delete sv.planters[m.id];
    if (m.type === 'soil' && had !== !!sv.planters?.[m.id]) this.soilVersion++;
  }

  // ───────────── #918: what is near a bed (one index, rebuilt only when beds or machines come or go) ─────────────

  /** whether each planted bed was wilting at the last tick (a change redraws it) */
  private wilted = new Map<string, boolean>();
  /** bumped when a soil square starts or stops holding something (the index's soil part) */
  private soilVersion = 0;
  private idx?: { machines: MachineData[]; n: number; soil: number; list: Bed[]; cells: Map<string, (MachineData | Bed)[]> };
  /** how many times the index was built (tests read it) */
  indexBuilds = 0;

  /** The index of machines and soil beds in use, by 8 × 8 block, as things stand (rebuilt only when they changed). */
  private index() {
    const ms = this.sim.state.machines;
    const i = this.idx;
    if (i && i.machines === ms && i.n === ms.length && i.soil === this.soilVersion) return i;
    const list: Bed[] = [];
    for (const id of Object.keys(this.sim.state.salvage?.planters ?? {})) {
      const c = soilBedCell(id);
      if (c) list.push({ id, type: 'soil', roofId: GROUND, x: c[0], z: c[1], size: 1 });
    }
    const cells = new Map<string, (MachineData | Bed)[]>();
    const add = (o: MachineData | Bed) => {
      const k = `${o.roofId}|${Math.floor(o.x / NEAR_CELL)},${Math.floor(o.z / NEAR_CELL)}`;
      const at = cells.get(k);
      if (at) at.push(o);
      else cells.set(k, [o]);
    };
    for (const m of ms) add(m);
    for (const b of list) add(b);
    this.indexBuilds++;
    return (this.idx = { machines: ms, n: ms.length, soil: this.soilVersion, list, cells });
  }

  /**
   * Machines and soil beds in use whose square (their corner, for a big machine) is within `reach` squares of
   * (x, z) on a roof, by the larger of the two distances. Callers apply their own test; this only narrows the search.
   */
  around(roofId: string, x: number, z: number, reach: number): (MachineData | Bed)[] {
    const { cells } = this.index();
    const out: (MachineData | Bed)[] = [];
    for (let cx = Math.floor((x - reach) / NEAR_CELL); cx <= Math.floor((x + reach) / NEAR_CELL); cx++)
      for (let cz = Math.floor((z - reach) / NEAR_CELL); cz <= Math.floor((z + reach) / NEAR_CELL); cz++)
        for (const o of cells.get(`${roofId}|${cx},${cz}`) ?? []) if (Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) <= reach) out.push(o);
    return out;
  }

  planters(): MachineData[] {
    return this.sim.machinesOfType('planter');
  }

  // ───────────── #918: farm soil squares ─────────────

  /** Is this ground square laid farm soil (a #914 ground style of the soil type)? */
  isSoil(x: number, z: number): boolean {
    const id = this.sim.paths?.styleAt(x, z);
    if (!id) return false;
    // a style this build doesn't know (a save from a newer one) reads as the default paving: when a soil bed was saved
    // on its square, it was soil, and its crop stays
    if (!isGroundStyle(id)) return !!this.sim.state.salvage?.planters?.[soilBedId(x, z)];
    return groundStyle(id).type === 'soil';
  }

  /** The soil bed on a ground square: laid farm soil with nothing built on it (undefined: none). */
  soilBed(x: number, z: number): Bed | undefined {
    if (!this.on || !this.isSoil(x, z)) return undefined;
    if (this.sim.grid.peek(GROUND, x, z)?.occupantId) return undefined;
    return { id: soilBedId(x, z), type: 'soil', roofId: GROUND, x, z, size: 1 };
  }

  /** Soil squares with something in them (a crop, fertiliser, an extra): they are what grows, saves and draws. */
  soilBeds(): readonly Bed[] {
    return this.index().list;
  }

  /** Every bed with something in it or able to hold it: the planters and the soil squares in use. */
  beds(): Bed[] {
    return [...this.planters(), ...this.soilBeds()];
  }

  /** A bed by its id: a planter (machine id) or a soil square (`soil:x,z`). */
  bedById(id: string): Bed | undefined {
    const c = soilBedCell(id);
    if (c) return { id, type: 'soil', roofId: GROUND, x: c[0], z: c[1], size: 1 };
    const m = this.sim.machine(id);
    return m?.type === 'planter' ? m : undefined;
  }

  /**
   * A soil square was lifted, swapped for other ground or built over: what grew there comes back to Bloombot. A
   * ripe crop is picked into the backpack; a growing one gives its Seed back (and fertiliser not yet used, its
   * Fertiliser). The extras built onto it come back too. Then the bed is gone.
   */
  soilGone(x: number, z: number) {
    const id = soilBedId(x, z);
    const st = this.sim.state.salvage?.planters?.[id];
    if (!st) return;
    const bed: Bed = { id, type: 'soil', roofId: GROUND, x, z, size: 1 };
    const inv = this.sim.inventory;
    const give = (k: Parameters<typeof inv.add>[0], n: number) => n > 0 && inv.addToStore(k, inv.add(k, n));
    if (st.crop && this.look(bed).ripe) this.harvest(bed);
    else if (st.crop) give('seeds', PLANTER.seedCost);
    const now = this.bed(bed);
    if (now.fed) give('fertiliser', PLANTER.feedCost);
    for (const extra of ['trellis', 'flooded'] as const)
      if (now[extra]) for (const [k, n] of Object.entries(PLANTER.extras[extra])) give(k as Parameters<typeof inv.add>[0], n ?? 0);
    this.forget(id);
    this.sim.bus.emit('planter.changed', { machineId: id });
  }

  /** Crops whose seeds bloombot has found (the starting ones included). */
  known(): CropId[] {
    const found = (this.sim.state.salvage?.crops ?? []) as CropId[];
    return [...STARTING_CROPS, ...found.filter((c) => !STARTING_CROPS.includes(c))];
  }

  knows(c: CropId): boolean {
    return this.known().includes(c);
  }

  /** E23.6.2: crossbreeds found, as their two parents (the first is the one each grows like). */
  crosses(): [CropId, CropId][] {
    return (this.sim.state.salvage?.crosses ?? []).flatMap((k) => {
      const p = crossParents(k);
      return p ? [p] : [];
    });
  }

  knowsCross(a: CropId, b: CropId): boolean {
    return !!this.sim.state.salvage?.crosses?.includes(crossKey(a, b));
  }

  // ───────────── the world around a planter ─────────────

  isWatered(m: Bed): boolean {
    if (this.sky().rain > 0) return true; // rain and storms water every planter
    const t = this.sim.grid.get(m.roofId, m.x, m.z);
    return !!t && this.sim.water.isWatered(t);
  }

  /** Why a dry bed is dry, for its panel: no water within reach at all, or its water has run low. */
  thirst(m: Bed): 'none' | 'low' | undefined {
    if (this.isWatered(m)) return undefined;
    const t = this.sim.grid.get(m.roofId, m.x, m.z);
    return t && this.sim.water.bodyNear(t) ? 'low' : 'none';
  }

  /**
   * Night on the GAME clock (E23.7.1: 32 minutes of day, then 16 of night). Growth reads this, never the sky, so a
   * night-only or sun-loving crop takes the same play time in both clock modes ("follow my clock" moves only the sky).
   */
  isNight(): boolean {
    return this.sim.clock.gameIsNight();
  }

  /** E23.7.2's weather today (sunny, cloudy, rain, wind, storm, fog). */
  weather(): WeatherKind {
    return this.sim.weather.kind();
  }

  /** E23.7.2's effects today (rain, planterDrying, ...). */
  private sky() {
    return this.sim.weather.effects();
  }

  /** Water drunk but not yet drawn from the network, per planter (fractions of a unit; not saved). */
  private drunk = new Map<string, number>();

  /** E23.4: a growing bed drinks from the water near it (the sky waters it in rain: planterDrying 0). */
  private drink(m: Bed, days: number) {
    const t = this.sim.grid.get(m.roofId, m.x, m.z);
    if (!t) return;
    const drying = this.sky().planterDrying;
    const want = (this.drunk.get(m.id) ?? 0) + PLANTER.waterPerDay * drying * days;
    const whole = Math.floor(want);
    if (whole > 0) this.sim.water.drawNear(t, whole);
    this.drunk.set(m.id, want - whole);
  }

  /** Is something tall beside the planter (a machine, a building, a blocked tile)? */
  private shaded(m: Bed): boolean {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const t = this.sim.grid.peek(m.roofId, m.x + dx, m.z + dz);
        if (!t) continue;
        const occ = this.sim.occupant(t);
        if (t.blocked || (occ && occ.type !== 'planter')) return true;
      }
    return false;
  }

  /**
   * Water flowing beside the planter (watercress): a pipe carrying water on one of its sides (E23.4.2), or fresh water
   * beside it that still holds some (a canal or a restored pond). A dead silted bed, a drained pond, the sea and the
   * surf never count.
   */
  runningWater(m: Bed): boolean {
    if (m.roofId !== GROUND) return false;
    const w = this.sim.water;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (w.pipes.carries(m.x + dx, m.z + dz)) return true;
      const b = w.bodyAt(this.sim.grid.peek(GROUND, m.x + dx, m.z + dz));
      if (b && w.levelOf(b.id) > WATER_NET.dryBelow) return true;
    }
    return false;
  }

  private near(m: Bed, reach: number, ok: (o: Bed) => boolean): boolean {
    // machines (a Pollinator Garden, other planters) and the soil squares in use alike
    for (const o of this.around(m.roofId, m.x, m.z, reach)) if (o.id !== m.id && ok(o)) return true;
    return false;
  }

  /** Fed with fertiliser, beans growing next door, or water from a fish pond (E23.5.4.2). */
  fertilised(m: Bed): boolean {
    if (this.bed(m).fed) return true;
    if (this.sim.farmExtras.pondFeeds(m)) return true;
    return this.near(m, PLANTER.beansReach, (o) => isBed(o) && this.bed(o).crop === 'beans');
  }

  /** Pollinators within reach: a lavender and mint bed, or a Pollinator Garden. */
  pollinated(m: Bed): boolean {
    return this.near(m, PLANTER.pollinatorReach, (o) => o.type === 'pollinator' || (isBed(o) && this.bed(o).crop === 'herbs'));
  }

  /** Is one like met at this planter right now? */
  likeMet(m: Bed, like: Like): boolean {
    const st = this.bed(m);
    const w = this.weather();
    switch (like) {
      case 'sun':
        return !this.isNight() && (w === 'sunny' || w === 'wind');
      case 'rain':
        return w === 'rain' || w === 'storm'; // a storm rains as well as blows
      case 'wind':
        return w === 'wind' || w === 'storm';
      case 'shade':
        return this.shaded(m);
      case 'trellis':
        return !!st.trellis;
      case 'flooded':
        return !!st.flooded;
      case 'fertiliser':
        return this.fertilised(m);
      case 'runningWater':
        return this.runningWater(m);
      case 'night':
        return this.isNight();
      case 'saltAir':
        return this.regionAt(m.x, m.z) === 'saltwind';
    }
  }

  /** Everything about a planter now: its stage, whether it wilts or rests, how fast it grows and why. */
  look(m: Bed): PlanterLook {
    const st = this.bed(m);
    const crop = st.crop as CropId | undefined;
    if (!crop || !CROPS[crop]) return { progress: 0, stage: 0, ripe: false, wilting: false, resting: false, rate: 0, met: [], unmet: [] };
    const def = CROPS[crop];
    // E23.6.2: a crossbreed carries both parents' likes and needs only what both need
    const other = st.cross ? CROPS[st.cross as CropId] : undefined;
    const needs = other ? def.needs.filter((n) => other.needs.includes(n)) : def.needs;
    const likes = other ? [...new Set([...def.likes, ...other.likes])] : def.likes;
    // growth is saved to nine decimals: within a millionth of a day of ripe counts as ripe
    const progress = (st.grown ?? 0) >= def.days - 1e-6 ? 1 : (st.grown ?? 0) / def.days;
    const ripe = progress >= 1;
    const stage = ripe ? PLANTER.stages : 1 + Math.min(PLANTER.stages - 2, Math.floor(progress * (PLANTER.stages - 1)));
    const wilting = !ripe && !this.isWatered(m);
    const resting = !ripe && needs.some((n) => !this.likeMet(m, n));
    const met = likes.filter((l) => this.likeMet(m, l));
    // a cross is as happy as its happier parent
    const unmetOf = (d: { likes: Like[] }) => d.likes.filter((l) => !met.includes(l));
    const unmet = other && unmetOf(other).length < unmetOf(def).length ? unmetOf(other) : unmetOf(def);
    let rate = 0;
    if (!ripe && !wilting && !resting) {
      rate = PLANTER.unmetLike ** unmet.length;
      // a crop that likes fertiliser (data/crops) gets it through that like, not the general boost as well
      if (!def.likes.includes('fertiliser') && this.fertilised(m)) rate *= PLANTER.fertilisedBoost;
      if (this.pollinated(m)) rate *= PLANTER.pollinatorBoost;
      rate *= this.sim.farmExtras.cropBoost(m); // E23.5.4.1: settled beehives in reach
      rate *= machineStrengthAt('planter', m.x, m.z, this.sim.areas.map.gen); // E23.8.1: fertile soil (Elder Grove) grows faster
      rate *= 1 + (this.sim.research?.effect('cropGrowth') ?? 0); // E23.6.2: Kind soil (research)
      rate *= this.sim.knacks?.crops ?? 1; // #625 Warm hands (Fern)
    }
    return { crop, progress, stage, ripe, wilting, resting, rate, met, unmet };
  }

  // ───────────── growing ─────────────

  /** Per sim step: every planted bed grows by its rate (in game days). */
  tick(dt: number) {
    if (!this.on) return;
    const list = this.beds();
    if (!list.length) return;
    const days = dt / DAY_SECONDS;
    for (const m of list) {
      // #918: a soil bed whose square is no longer soil (lifted, swapped, built over) gives back what grew there
      if (m.type === 'soil' && !this.soilBed(m.x, m.z)) {
        this.soilGone(m.x, m.z);
        continue;
      }
      const st = this.bed(m);
      if (!st.crop) {
        this.wilted.delete(m.id);
        continue;
      }
      const lk = this.look(m);
      // #918: a bed that starts or stops wilting is redrawn (its leaves droop), so the renderer needn't poll every bed
      if (lk.wilting !== (this.wilted.get(m.id) ?? false)) {
        this.wilted.set(m.id, lk.wilting);
        this.sim.bus.emit('planter.changed', { machineId: m.id });
      }
      if (lk.rate <= 0) continue;
      this.drink(m, days);
      const def = CROPS[st.crop as CropId];
      const was = lk.stage;
      const grown = Math.min(def.days, (st.grown ?? 0) + lk.rate * days);
      this.write(m, { ...st, grown: Math.round(grown * 1e9) / 1e9 });
      const now = this.look(m);
      if (now.stage !== was) this.sim.bus.emit('planter.changed', { machineId: m.id });
      if (now.ripe && !lk.ripe) this.sim.bus.emit('planter.ripe', { machineId: m.id, crop: st.crop });
    }
  }

  /**
   * E23.12.2 (#529): a Lucky Cat's "Ripe all around": a growing crop ripens at once (wilting or resting too: the cat
   * doesn't mind). True when it ripened (false: nothing growing, or ripe already).
   */
  ripenNow(m: Bed): boolean {
    const st = this.bed(m);
    const crop = st.crop as CropId | undefined;
    if (!crop || !CROPS[crop] || this.look(m).ripe) return false;
    this.write(m, { ...st, grown: CROPS[crop].days });
    this.sim.bus.emit('planter.changed', { machineId: m.id });
    this.sim.bus.emit('planter.ripe', { machineId: m.id, crop });
    return true;
  }

  // ───────────── what bloombot does at a planter ─────────────

  /** Why a crop can't be planted here now (undefined: it can). */
  plantProblem(m: Bed, crop: CropId, cross?: CropId): string | undefined {
    if (!this.on || !isBed(m)) return 'Not a planter';
    // #918: a soil square read a moment ago may have been lifted or built over since (a panel left open)
    if (m.type === 'soil' && !this.soilBed(m.x, m.z)) return 'This isn’t farm soil any more';
    if (this.bed(m).crop) return 'Something is already growing here';
    if (cross ? !this.knowsCross(crop, cross) : !this.knows(crop)) return 'No seeds for that yet';
    if (!this.sim.inventory.canPay({ seeds: PLANTER.seedCost })) return 'Needs Seeds';
    return undefined;
  }

  /** Plants a crop, or (E23.6.2) a crossbreed of `crop` and `cross`, for one plain Seed. */
  plant(m: Bed, crop: CropId, cross?: CropId): boolean {
    const why = this.plantProblem(m, crop, cross);
    if (why) {
      this.sim.bus.emit('action.failed', { reason: why });
      return false;
    }
    this.sim.inventory.pay({ seeds: PLANTER.seedCost });
    this.write(m, { ...this.bed(m), crop, cross, grown: 0 });
    this.sim.bus.emit('planter.changed', { machineId: m.id });
    return true;
  }

  /** Harvests a ripe bed into the backpack (anything over a stack goes to the store). Returns what it gave. */
  harvest(m: Bed): { food: number; biomass: number; seeds: number } | undefined {
    const lk = this.look(m);
    if (!lk.ripe || !lk.crop) {
      this.sim.bus.emit('action.failed', { reason: lk.crop ? 'Not ripe yet' : 'Nothing growing here' });
      return undefined;
    }
    const got = CROPS[lk.crop].harvest;
    const inv = this.sim.inventory;
    for (const k of ['food', 'biomass', 'seeds'] as const) if (got[k] > 0) inv.addToStore(k, inv.add(k, got[k]));
    const st = this.bed(m);
    this.write(m, { trellis: st.trellis, flooded: st.flooded });
    this.sim.bus.emit('planter.harvested', { machineId: m.id, crop: lk.crop, ...got });
    this.sim.bus.emit('planter.changed', { machineId: m.id });
    // E23.6.2: after the harvest's own news, so a cross found is the last word (the calm HUD shows one toast)
    this.findCross(m, lk.crop, st.cross as CropId | undefined);
    return got;
  }

  /**
   * E23.6.2: with the Crossbreeds research, a ripe crop harvested beside a planter growing a different crop gives a
   * cross seed of the two, the first time that pair meets.
   */
  private findCross(m: Bed, crop: CropId, cross?: CropId) {
    if ((this.sim.research?.level('crossbreed') ?? 0) < 1) return;
    const sv = this.sim.state.salvage!;
    for (const o of this.beds()) {
      if (o.id === m.id || o.roofId !== m.roofId || Math.max(Math.abs(o.x - m.x), Math.abs(o.z - m.z)) > CROSS.reach) continue;
      const other = this.bed(o).crop as CropId | undefined;
      if (!other || !CROPS[other] || other === crop || other === cross) continue;
      const key = crossKey(crop, other);
      if (sv.crosses?.includes(key)) continue;
      (sv.crosses ??= []).push(key);
      const [a, b] = crossParents(key)!;
      this.sim.bus.emit('cross.found', { key, a, b });
    }
  }

  /** Feeds a bed one fertiliser (it lasts until the next harvest). */
  feed(m: Bed): boolean {
    const st = this.bed(m);
    if (st.fed) return false;
    if (m.type === 'soil' && !this.soilBed(m.x, m.z)) {
      this.sim.bus.emit('action.failed', { reason: 'This isn’t farm soil any more' });
      return false;
    }
    if (!this.sim.inventory.pay({ fertiliser: PLANTER.feedCost })) {
      this.sim.bus.emit('action.failed', { reason: 'Needs Fertiliser' });
      return false;
    }
    this.write(m, { ...st, fed: true });
    this.sim.bus.emit('planter.changed', { machineId: m.id });
    return true;
  }

  /** Builds an extra onto a planter: a trellis (Timber) or a flooded bed (Clay). */
  addExtra(m: Bed, extra: 'trellis' | 'flooded'): boolean {
    const st = this.bed(m);
    if (st[extra]) return false;
    if (m.type === 'soil' && !this.soilBed(m.x, m.z)) {
      this.sim.bus.emit('action.failed', { reason: 'This isn’t farm soil any more' });
      return false;
    }
    if (!this.sim.inventory.pay(PLANTER.extras[extra])) {
      this.sim.bus.emit('action.failed', { reason: extra === 'trellis' ? 'Needs Timber' : 'Needs Clay' });
      return false;
    }
    this.write(m, { ...st, [extra]: true });
    this.sim.bus.emit('planter.changed', { machineId: m.id });
    return true;
  }

  /** A removed planter takes its bed with it. */
  forget(id: string) {
    const p = this.sim.state.salvage?.planters;
    if (p?.[id] && soilBedCell(id)) this.soilVersion++;
    if (p) delete p[id];
  }

  // ───────────── seeds from exploring (E23.5.2.3) ─────────────

  /** The region a cell belongs to ('park' for the park), if any. */
  regionAt(x: number, z: number): string | undefined {
    const r = regionOfCell(x, z, this.sim.areas.map.gen);
    if (r) return r.id;
    return this.sim.areas?.map?.areaOfCell(x, z) === PARK ? 'park' : undefined;
  }

  /** The next seed packet a region still holds (undefined: none left). */
  nextIn(region: string | undefined): CropId | undefined {
    if (!region) return undefined;
    return (CROP_HOMES[region] ?? []).find((c) => !this.knows(c));
  }

  /** Finds a region's next seed packet. Returns the crop found, if any. */
  findIn(region: string | undefined): CropId | undefined {
    const c = this.nextIn(region);
    if (!c || !this.on) return undefined;
    (this.sim.state.salvage!.crops ??= []).push(c);
    this.sim.bus.emit('seeds.found', { crop: c, region: region! });
    return c;
  }

  /** A cache holds its region's next seed packet, or plain Seeds once that region's packets are all found. */
  private onCache(x: number, z: number) {
    if (!this.on) return;
    if (this.findIn(this.regionAt(x, z))) return;
    const inv = this.sim.inventory;
    inv.addToStore('seeds', inv.add('seeds', SEED_FINDS.cacheSeeds));
  }

  /** A journal page read for the first time: its post's region holds a packet, like a cache. */
  private onPage(id: string) {
    if (!this.on) return;
    const region = ARRIVAL_PAGES.some((p) => p.id === id) ? 'park' : REGIONS.find((r) => r.pages.some((p) => p.id === id))?.id;
    if (!region) return; // the last page comes with the Great Bloom, not from a post
    if (this.findIn(region)) return;
    const inv = this.sim.inventory;
    inv.addToStore('seeds', inv.add('seeds', SEED_FINDS.cacheSeeds));
  }

  private onGathered(x: number, z: number) {
    const region = this.regionAt(x, z);
    if (!region || !this.nextIn(region)) return;
    const sv = this.sim.state.salvage!;
    const n = ((sv.seedFinds ??= {})[region] ?? 0) + 1;
    if (n >= SEED_FINDS.gathersPerPacket) {
      delete sv.seedFinds[region];
      this.findIn(region);
    } else sv.seedFinds[region] = n;
  }

  /** Every crop, known or not (the picker greys out the unknown). */
  all(): CropId[] {
    return CROP_IDS;
  }
}

export const isPlanter = (m: MachineData | undefined): m is MachineData => m?.type === 'planter';
/** #918: a planter or a farm soil square. */
export const isBed = (m: Bed | undefined): m is Bed => m?.type === 'planter' || m?.type === 'soil';
