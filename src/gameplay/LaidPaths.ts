import { GROUND } from '../core/GameState';
import { CHUNK, generateTile } from '../core/Generation';
import { chunkKey, type Chunk } from '../core/Grid';
import { onJetty, regionPond } from '../core/OldCityLayout';
import type { KeeperStep, LaidKind, TileData } from '../core/types';
import { AREA_TYPES, type AreaType, type TileFeature } from '../data/city';
import { KEEPERS, REGIONS } from '../data/oldcity';
import { DEFAULT_STYLE, GROUND_FEATURE, groundStyle, isGroundStyle, type GroundStyle } from '../data/ground';
import { restoredGreen } from '../rendering/RestoredGround';
import type { Sim } from './Sim';

/** A Keeper's story in order (data/ground keeper unlocks open at a step and stay open after it). */
const KEEPER_ORDER: readonly KeeperStep[] = ['asleep', 'request1', 'request2', 'landmark', 'settled'];

export const laidKey = (x: number, z: number) => `${x},${z}`;
const parse = (k: string) => k.split(',').map(Number) as [number, number];

/**
 * What can be laid: a ground style's id (data/ground GROUND_STYLES), or `road`. Roads aren't in the catalogue: they
 * stay the one smooth road they always were.
 */
export type Laid = string;
export const ROAD = 'road';

/** The kind a laid thing is: its style's type, or a road. */
export const laidKindOf = (what: Laid): LaidKind => (what === ROAD ? 'road' : groundStyle(what).type);
/** What each kind turns the ground into (the renderer, the walker and the map read the tile's feature as ever). */
export const LAID_FEATURE: Record<LaidKind, TileFeature> = { ...GROUND_FEATURE, road: 'road' };
/** Its name in the build menu and in tips: the style's name, or Road. */
export const laidName = (what: Laid): string => (what === ROAD ? 'Road' : groundStyle(what).name);

/** The keys old saves (before #915) kept, and the style each becomes. */
const OLD_KEYS: Record<string, string> = { footpath: DEFAULT_STYLE.paving, grass: DEFAULT_STYLE.grass };

/**
 * Old saves (before #915) kept `footpath`, `road` and `grass` lists. A footpath becomes the default paving and grass
 * the default lawn; roads stay. Any other key stays as it is: a style this build doesn't know (a save from a newer
 * build) keeps its squares and its id, and only draws as the default of its kind (data/ground groundStyle).
 */
export function migrateLaidKey(key: string): Laid {
  return OLD_KEYS[key] ?? key;
}

/** Which way a laid square's rows run (tilled soil, brick courses): along x (the default) or along z. */
export type RowDir = 'x' | 'z';

/** Ground a path, sand, soil or a road may be laid over: open, natural ground (what the seed made it). */
const NATURAL = new Set<TileFeature>(['lawn', 'clay', 'litter', 'sand']);
/** Ground grass may be laid over: the city's paving (a market, a plaza, a walk) and bare ground. Its roads stay. */
const GRASSABLE = new Set<TileFeature>(['paving', 'clay', 'litter', 'sand']);

/**
 * #915 (#925 fills it): what laying ground costs, square by square. `short` says why the square at x, z can't be paid
 * for (undefined: it can); `replacing` is the style laid there now that laying would give back first (undefined when
 * the square is bare, a road, or one that was never paid for), so a swap is checked against what it costs net. `pay`
 * takes it when a square is laid, `refund` gives it back when one is lifted or laid over. Roads, squares never paid
 * for (`state.laidFree`) and styles this build doesn't know are never refunded. The default charges nothing.
 */
export interface LaidCost {
  short(style: GroundStyle, x: number, z: number, replacing?: GroundStyle): string | undefined;
  /** #925: false when it can't be paid after all (lay then refuses and changes nothing) */
  pay(style: GroundStyle, x: number, z: number): boolean | void;
  refund(style: GroundStyle, x: number, z: number): void;
}
export const FREE_LAYING: LaidCost = { short: () => undefined, pay: () => {}, refund: () => {} };

/**
 * Ground Bloombot lays in build mode, square by square (a drag lays a run or fills a patch: see core/BuildShape):
 * paving, sand and gravel, farm soil and grass, each in a style from the catalogue (data/ground), and roads. A laid
 * square is the ground itself, not something standing on it: it turns the tile's `feature` (paving, sand, clay or
 * lawn), so it draws, walks and maps like the park's own ground, and Bloombot, machines and decorations go on top as
 * before. Its style (`tile.laidStyle`) is only the look. Grass turns the city's paving or bare ground into lawn,
 * which is dead or green as the square was, and is pulsed and planted like any lawn. Lifting gives back the ground
 * the seed made.
 *
 * Saved sparsely (`state.laid`: sorted `x,z` lists by style id, roads under `road`), and stamped onto tiles as their
 * chunks load, as machines' occupancy is. The tile's `laid`, `laidStyle` and overridden `feature` are never packed
 * with the tile.
 *
 * `onPath` is what BotController's sprint asks (E23.6.7: sprinting along a laid path costs less charge).
 */
export class LaidPaths {
  /** style id (or `road`) by `x,z` */
  private at = new Map<string, Laid>();
  /** laid squares by ground chunk, for stamping a chunk as it loads */
  private byChunk = new Map<string, string[]>();
  /** bumped whenever a square is laid or lifted */
  version = 0;
  /** #925: what laying costs (free until then) */
  cost: LaidCost = FREE_LAYING;
  /** squares whose rows run along z (state.laidDir) */
  private turned = new Set<string>();
  /** squares never paid for (state.laidFree) */
  private free = new Set<string>();

  constructor(private sim: Sim) {
    const saved = sim.state.laid;
    for (const k of sim.state.laidDir ?? []) this.turned.add(k);
    for (const k of sim.state.laidFree ?? []) this.free.add(k);
    if (saved) {
      for (const key of Object.keys(saved))
        for (const k of saved[key] ?? []) {
          this.index(k, migrateLaidKey(key));
          if (key in OLD_KEYS) this.free.add(k); // laid before laying cost anything: never paid for
        }
    }
    // keep only what is laid (a hand-edited save could list others)
    for (const k of [...this.turned]) if (!this.at.has(k)) this.turned.delete(k);
    for (const k of [...this.free]) if (!this.at.has(k)) this.free.delete(k);
    if (saved || this.turned.size || this.free.size) {
      this.write(); // an old save's lists are rewritten in the new form at once
      this.version = 0;
    }
    // chunks that loaded before this system existed
    for (const c of sim.grid.loadedChunks(GROUND)) this.stampChunk(c);
  }

  private ck(k: string): string {
    const [x, z] = parse(k);
    return chunkKey(GROUND, Math.floor(x / CHUNK), Math.floor(z / CHUNK));
  }

  private index(k: string, what: Laid) {
    this.at.set(k, what);
    const ck = this.ck(k);
    const list = this.byChunk.get(ck);
    if (!list) this.byChunk.set(ck, [k]);
    else if (!list.includes(k)) list.push(k);
  }

  private unindex(k: string) {
    this.at.delete(k);
    const ck = this.ck(k);
    const next = (this.byChunk.get(ck) ?? []).filter((q) => q !== k);
    if (next.length) this.byChunk.set(ck, next);
    else this.byChunk.delete(ck);
  }

  /** A chunk just loaded: its laid squares take their feature. */
  stampChunk(c: Chunk) {
    if (c.layer !== GROUND) return;
    for (const k of this.byChunk.get(c.key) ?? []) {
      const [x, z] = parse(k);
      const t = c.tiles[(z - c.cz * CHUNK) * CHUNK + (x - c.cx * CHUNK)];
      if (t) this.stamp(t, this.at.get(k)!);
    }
  }

  private stamp(t: TileData, what: Laid) {
    const kind = laidKindOf(what);
    t.laid = kind;
    t.feature = LAID_FEATURE[kind];
    t.laidStyle = what === ROAD ? undefined : what;
  }

  /** Writes the saved lists from the index (sorted, so saves are byte-identical; absent when nothing is laid). */
  private write() {
    const s = this.sim.state;
    const lists = new Map<Laid, string[]>();
    for (const [k, v] of this.at) {
      const l = lists.get(v);
      if (l) l.push(k);
      else lists.set(v, [k]);
    }
    const out: Record<string, string[]> = {};
    for (const key of [...lists.keys()].sort()) out[key] = lists.get(key)!.sort();
    if (lists.size) s.laid = out;
    else delete s.laid;
    if (this.turned.size) s.laidDir = [...this.turned].sort();
    else delete s.laidDir;
    if (this.free.size) s.laidFree = [...this.free].sort();
    else delete s.laidFree;
    this.version++;
  }

  /** Which way the rows of a laid square run: 'z' where it was laid turned, else 'x' (also on bare ground). */
  dirAt(x: number, z: number): RowDir {
    return this.turned.has(laidKey(x, z)) ? 'z' : 'x';
  }

  /** Was this laid square never paid for (an old save's footpath or grass)? */
  isFree(x: number, z: number): boolean {
    return this.free.has(laidKey(x, z));
  }

  /** The style whose cost lifting this square gives back (none for a road, a free square or an unknown style). */
  private refundable(k: string, was: Laid | undefined): GroundStyle | undefined {
    return was && was !== ROAD && !this.free.has(k) && isGroundStyle(was) ? groundStyle(was) : undefined;
  }

  /** A square stops being what it was: its refund, its row direction, its free mark, and soil's crop (#918). */
  private clear(k: string, was: Laid, x: number, z: number, next: Laid | undefined, refund = true) {
    const back = refund ? this.refundable(k, was) : undefined;
    if (back) this.cost.refund(back, x, z);
    this.free.delete(k);
    this.turned.delete(k);
    if (laidKindOf(was) === 'soil' && (!next || laidKindOf(next) !== 'soil')) this.sim.bus.emit('ground.soilGone', { x, z });
  }

  /** What kind is laid on a ground square (its style's type, or a road). */
  kindAt(x: number, z: number): LaidKind | undefined {
    const what = this.at.get(laidKey(x, z));
    return what ? laidKindOf(what) : undefined;
  }

  /** The ground style laid on a square (data/ground id), or undefined (nothing laid, or a road). */
  styleAt(x: number, z: number): string | undefined {
    const what = this.at.get(laidKey(x, z));
    return what && what !== ROAD ? what : undefined;
  }

  /** What is laid on a square: a style id, `road`, or undefined. */
  laidAt(x: number, z: number): Laid | undefined {
    return this.at.get(laidKey(x, z));
  }

  /**
   * #925: how many squares of these styles are laid (GroundCost counts what is laid at one cost); with `paidOnly`,
   * leaving out the squares never paid for (state.laidFree).
   */
  countStyles(ids: ReadonlySet<string>, paidOnly = false): number {
    let n = 0;
    for (const [k, v] of this.at) if (ids.has(v) && !(paidOnly && this.free.has(k))) n++;
    return n;
  }

  /** How many squares are laid (of one kind, or of all). */
  count(kind?: LaidKind): number {
    if (!kind) return this.at.size;
    let n = 0;
    for (const v of this.at.values()) if (laidKindOf(v) === kind) n++;
    return n;
  }

  /** E23.6.7: is this point (ground cell units) on a laid path (paving, sand and gravel, or a road)? */
  onPath(px: number, pz: number): boolean {
    const what = this.at.get(laidKey(Math.floor(px), Math.floor(pz)));
    if (!what) return false;
    const kind = laidKindOf(what);
    return kind === 'paving' || kind === 'sand' || kind === 'road';
  }

  /** Has Bloombot got this style yet? (One basic style per type is there from the start; roads always are.) */
  isOpen(what: Laid): boolean {
    if (what === ROAD) return true;
    const u = groundStyle(what).unlock;
    if ('start' in u) return true;
    if ('restore' in u) return this.sim.state.areas[u.restore]?.fog === 'cleared' || (this.sim.areas.clearedByType()[u.restore] ?? 0) > 0;
    if ('keeper' in u) {
      // read live, so a style opens the moment its Keeper reaches the step (the menu builds its list as it opens)
      const k = KEEPERS.find((q) => q.region === u.keeper);
      if (!k) return false;
      if (u.step === 'friend') return this.sim.keepers.isFriend(k.id);
      return KEEPER_ORDER.indexOf(this.sim.keepers.step(k.id)) >= KEEPER_ORDER.indexOf(u.step);
    }
    return this.sim.crafting.unlocked({ house: u.house });
  }

  /**
   * How a locked style is got, in plain words ("Finish restoring Old Market", "Wake Tock in Clock Plaza"); '' when
   * open. A restore unlock opens once the place is fully clear, not when its first squares turn (#921: they already
   * show the style), so it says "finish".
   */
  lockText(what: Laid): string {
    if (this.isOpen(what)) return '';
    const u = groundStyle(what).unlock;
    if ('restore' in u) {
      const region = REGIONS.find((r) => r.id === u.restore);
      if (region) return `Finish restoring ${region.name.replace(/^The /, 'the ')}`;
      const name = AREA_TYPES[u.restore as AreaType]?.name.toLowerCase() ?? u.restore;
      return `Finish restoring ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
    }
    if ('start' in u) return '';
    if ('keeper' in u) {
      const k = KEEPERS.find((q) => q.region === u.keeper);
      const r = REGIONS.find((q) => q.id === u.keeper);
      const name = k?.name ?? 'the Keeper';
      if (u.step === 'request1') return `Wake ${name} in ${r?.name ?? 'its home'}`;
      if (u.step === 'request2') return `Bring ${name} what it asks for`;
      if (u.step === 'landmark') return `Turn ${r?.patch.name.replace(/^The /, 'the ') ?? 'its patch'} green for ${name}`;
      if (u.step === 'settled') return `Wake the ${r?.landmark.name.replace(/^The /, '') ?? 'landmark'} with ${name}`;
      return `Become friends with ${name}`;
    }
    return this.sim.crafting.unlockLabel({ house: u.house }).replace('🔒 ', '');
  }

  /** Why this can't be laid here (undefined: it can). */
  layProblem(what: Laid, roofId: string, x: number, z: number): string | undefined {
    const s = this.sim;
    if (what !== ROAD && !isGroundStyle(what)) return 'That can’t be laid'; // (an unknown id never falls back to paving here)
    const kind = laidKindOf(what);
    const green = kind === 'grass';
    if (roofId !== GROUND) return 'Only on the ground';
    if (!this.isOpen(what)) return `${this.lockText(what)} first`;
    const t = s.grid.get(GROUND, x, z);
    if (!t) return 'Nothing here';
    const here = t.laid ? this.at.get(laidKey(x, z)) : undefined;
    if (here === what) return 'Already laid here';
    // grass over a laid path, or a path over laid grass: lifting it gives that ground back
    if (here && (laidKindOf(here) === 'grass') !== green) return `Lift the ${laidName(here).toLowerCase()} first`;
    // what the seed made this square (a laid square shows what was laid, not what is under it)
    const f = (t.laid ? generateTile(s.grid.seed, s.grid.layer(GROUND)!, x, z)?.feature : t.feature) ?? 'lawn';
    if (f === 'water') return 'Not in the water';
    // a restored Keeper patch, courtyard or wall verge is drawn as grass over its paving or road (RestoredGround owns
    // the rules): the words follow what is on screen, not the tile under it. Only restored ground is drawn green
    // (courtyard() does not check the ground itself; a dead court is drawn as parking or a dead orchard)
    const grassy = t.ground === 'restored' && (f === 'paving' || f === 'road') && restoredGreen(t, (px, pz) => s.grid.peek(GROUND, px, pz))?.type === 'grass';
    // The island with hand-drawn streets is planted square by square, so what a square was no longer says what is seen
    // there. Once it is restored the player may lay anything on it.
    const anything = !!s.state.streets && t.ground === 'restored';
    if (anything) {
      if (onJetty(x, z)) return 'Not on the jetty';
      if (t.blocked) return 'Something is in the way';
    } else if (green) {
      if (f === 'lawn') return 'Grass already grows here';
      if (f === 'road') return grassy ? 'Grass already grows here' : 'The city’s roads stay';
      if (onJetty(x, z)) return 'Not on the jetty';
      if (t.blocked || !GRASSABLE.has(f)) return 'Something is in the way';
    } else {
      if (grassy) return 'This grass stays';
      if (f === 'paving' || f === 'road') return 'This ground is already paved';
      if (t.blocked || !NATURAL.has(f)) return 'Something is in the way';
    }
    if (t.ramp) return 'Not on steps or a slope';
    if (regionPond(x, z, s.state.layers.find((l) => l.kind === 'ground')?.dryPonds)) return 'That’s a Keeper’s pond';
    if (s.areas.fog(s.areas.map.areaOfCell(x, z)) === 'hidden') return 'Not under the fog';
    if (t.occupantId) return 'Something stands here';
    if (what !== ROAD) return this.cost.short(groundStyle(what), x, z, here ? this.refundable(laidKey(x, z), here) : undefined);
    return undefined;
  }

  /**
   * Lays one square, its rows running along `dir` (a drag passes its axis, a fill the patch's longer side; 'x' when
   * unsaid). Laying another style (or a road) over a laid path swaps it, and the old one is refunded.
   */
  lay(what: Laid, roofId: string, x: number, z: number, dir: RowDir = 'x'): boolean {
    const why = this.layProblem(what, roofId, x, z);
    if (why) {
      this.sim.bus.emit('action.failed', { reason: why });
      return false;
    }
    const t = this.sim.grid.get(GROUND, x, z)!;
    const k = laidKey(x, z);
    const was = this.at.get(k);
    // #925: the old square's refund comes first (a swap at the same cost pays for itself). If the new square still
    // can't be paid for, the refund is taken back and the old square stays: nothing changes.
    if (was) this.unindex(k);
    const back = this.refundable(k, was);
    if (back) this.cost.refund(back, x, z);
    if (what !== ROAD && this.cost.pay(groundStyle(what), x, z) === false) {
      if (back) this.cost.pay(back, x, z);
      if (was) this.index(k, was);
      this.sim.bus.emit('action.failed', { reason: this.cost.short(groundStyle(what), x, z, back) ?? 'Not enough to lay that' });
      return false;
    }
    if (was) this.clear(k, was, x, z, what, false);
    if (dir === 'z') this.turned.add(k);
    this.index(k, what);
    this.stamp(t, what);
    this.write();
    // #918: a square that just became farm soil (a Keeper nearby may ask for its garden crop)
    if (laidKindOf(what) === 'soil' && (!was || laidKindOf(was) !== 'soil')) this.sim.bus.emit('ground.soilLaid', { x, z });
    return true;
  }

  /** Lifts one laid square: the ground the seed made comes back, as green or as dead as it was, and its cost is refunded. */
  lift(x: number, z: number): boolean {
    const k = laidKey(x, z);
    const was = this.at.get(k);
    if (!was) return false;
    this.unindex(k);
    this.clear(k, was, x, z, undefined);
    const t = this.sim.grid.peek(GROUND, x, z);
    if (t) {
      const layer = this.sim.grid.layer(GROUND)!;
      t.laid = undefined;
      t.laidStyle = undefined;
      t.feature = generateTile(this.sim.grid.seed, layer, x, z)?.feature;
    }
    this.write();
    return true;
  }
}
