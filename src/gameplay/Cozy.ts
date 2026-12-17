import { decoration, decorKey, decorKeyOf, decorOccupant, decorValue, type Decoration } from '../core/Decor';
import { GROUND } from '../core/GameState';
import { plotAt, plotById, plotSpots, type PlotSpot } from '../core/Plots';
import type { CozyState } from '../core/types';
import { decorAnchor, decorCells, DECOR_GEN, DECOR_OPTION, DECOR_OPTIONS, FIRST_DECOR, PLOT_OPTION, plotOptionsFor, type CozyUnlock, type DecorOption, type PlotOption } from '../data/cozy';
import { KEEPERS, PARK_SET } from '../data/oldcity';
import type { Sim } from './Sim';
import { DECOR_RECIPES, type DecorRecipe } from '../data/crafting';
import { furnitureAt as furnitureMoved, type HouseFurniture } from '../data/oldcity';
import { slotPoint, sortedRecord, wallKey, wallPiece, wallProblem, wallSlots, wallValue, type WallPiece, type WallRoom, type WallSlot } from '../core/WallDecor';
import { isWallPiece, WALL, WALL_PIECE } from '../data/wallDecor';

/** E23.6.1: a decoration's crafting recipe (made once at the table, then free to place). */
export function decorRecipe(sim: Sim, id: string): DecorRecipe | undefined {
  return sim.crafting.decor(id);
}

/** Is a decoration open to place? Old-city decorations with a recipe once made at the table; the rest keep E19.2's. */
export function decorOpen(sim: Sim, o: DecorOption): boolean {
  const r = decorRecipe(sim, o.id);
  if (r) return sim.crafting.decorMade(o.id);
  return 'start' in o.unlock || !!sim.state.cozy?.decorUnlocked?.includes(o.id);
}

export interface DecorChoice {
  option: DecorOption;
  unlocked: boolean;
  /** what it waits for, when locked */
  hint?: string;
}

/** #852: a decoration that arrived made: what it is, and who it is from (a house level, or a Keeper by name). */
export interface DecorGift {
  option: DecorOption;
  /** the house level that brought it (1 Shed … 4 Home) */
  level?: number;
  /** the Keeper who handed it over */
  keeper?: string;
}

export interface PlotChoice {
  option: PlotOption;
  unlocked: boolean;
  /** unlocked since the picker last showed it */
  fresh: boolean;
  /** what it waits for, when locked */
  hint?: string;
}

/**
 * E19.1 (#246): the player's plot choices and the options they've earned. Owned by the game, not the sim: nothing
 * in the simulation reads it, so production, chains, milestones, pacing and the biodiversity score are the same
 * whatever is chosen (tests/cozy.test.ts). It writes only `state.cozy`, and only when the player does something,
 * so a game that never chooses saves exactly as before.
 */
export class Cozy {
  constructor(private sim: Sim) {}

  /** E19.2: decorations go on the city's ground only (rooftops draw no decoration art yet); tests on a pad lift it. */
  groundOnly = true;

  private get gen(): number {
    return this.sim.grid.layer(GROUND)?.gen ?? 1;
  }

  private get st(): CozyState | undefined {
    return this.sim.state.cozy;
  }

  private write(): CozyState {
    return (this.sim.state.cozy ??= {});
  }

  /** The plot spots of an area (pure, from the seed). */
  spots(areaId: string): PlotSpot[] {
    return plotSpots(this.sim.grid.seed, areaId, this.gen);
  }

  spot(id: string): PlotSpot | undefined {
    return plotById(this.sim.grid.seed, id, this.gen);
  }

  /** The plot covering a cell (ground only). */
  spotAt(roofId: string, x: number, z: number): PlotSpot | undefined {
    if (roofId !== GROUND) return undefined;
    return plotAt(this.sim.grid.seed, x, z, this.gen);
  }

  /** The option chosen for a plot, if any. */
  choice(id: string): PlotOption | undefined {
    const o = this.st?.plots?.[id];
    return o ? PLOT_OPTION[o] : undefined;
  }

  /**
   * Is the plot open to choose: its area revealed, every tile restored and nothing standing on it? A plot whose
   * tiles a machine took before it was chosen simply waits.
   */
  ready(p: PlotSpot): boolean {
    if (this.sim.areas.fog(p.areaId) === 'hidden') return false;
    for (let j = 0; j < p.size; j++)
      for (let i = 0; i < p.size; i++) {
        const t = this.sim.grid.peek(GROUND, p.x + i, p.z + j); // never loads a chunk: the sim decides that
        if (!t || t.ground !== 'restored' || t.occupantId || t.blocked) return false;
      }
    return true;
  }

  /** Is the plot's art drawn (a choice made and its tiles still free)? */
  shown(p: PlotSpot): PlotOption | undefined {
    const o = this.choice(p.id);
    if (!o) return undefined;
    for (let j = 0; j < p.size; j++)
      for (let i = 0; i < p.size; i++) {
        const t = this.sim.grid.peek(GROUND, p.x + i, p.z + j);
        if (t?.occupantId) return undefined;
      }
    return o;
  }

  /** Bloombot (#235): a chosen solid option blocks walking like a machine; flat ones can be walked over. */
  solidAt(roofId: string, x: number, z: number): boolean {
    if (!this.st?.plots) return false;
    const p = this.spotAt(roofId, x, z);
    return !!p && !!this.shown(p)?.solid;
  }

  /** A chosen plot under a footprint (building there waits until the plot is cleared). */
  plotUnder(roofId: string, x: number, z: number, size: number): PlotSpot | undefined {
    if (!this.st?.plots || roofId !== GROUND) return undefined;
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const p = this.spotAt(roofId, x + i, z + j);
        if (p && this.choice(p.id)) return p;
      }
    return undefined;
  }

  // ───────────── unlocks (E19.1.4) ─────────────

  /** Has this unlock rule been met (the park's look stage, areas cleared, a find or research)? */
  private met(u: CozyUnlock): boolean {
    if ('start' in u) return true;
    if ('parkStage' in u) return this.sim.progression.parkStage() >= u.parkStage;
    if ('cat' in u) return false; // E23.12.2: only a Lucky Cat gives these (data/crafting's `{ cat }` recipes)
    if ('house' in u) return false; // #852: earned by its recipe (data/crafting), never by a cozy milestone
    if ('keeper' in u) return false; // #981: the same: a Keeper's plans, made at the workbench
    if ('find' in u) return !!this.sim.state.salvage?.caches.includes(u.find);
    // E23.6.2's research (`sim.research`); until it lands, research-only styles stay locked
    if ('research' in u) return !!(this.sim as unknown as { research?: { done?: (id: string) => boolean } }).research?.done?.(u.research);
    return this.sim.areas.clearedCount() >= u.areas;
  }

  isUnlocked(o: PlotOption): boolean {
    return 'start' in o.unlock || !!this.st?.unlocked?.includes(o.id);
  }

  /** Words for what a locked option waits for. */
  hint(u: CozyUnlock): string {
    if ('start' in u) return '';
    if ('cat' in u) return 'it turns up somewhere'; // never names what leaves it (epic rule 8)
    if ('house' in u) return 'the house grows';
    if ('keeper' in u) return 'you wake its Keeper';
    if ('parkStage' in u) return ['', 'the park’s paths are swept', 'the park’s benches are mended', 'the park’s lamps are lit', 'the fountain wakes'][u.parkStage] ?? 'the park grows';
    if ('find' in u) return 'you dig it out of a buried box';
    if ('research' in u) return 'you work it out at the workbench beside the house';
    return `the fog lifts from ${u.areas} place${u.areas === 1 ? '' : 's'}`;
  }

  /**
   * Unlocks every option whose milestone has been met and wasn't unlocked before. Returns the new ones (each
   * exactly once: they're saved, so a reload never repeats a toast).
   */
  checkUnlocks(): PlotOption[] {
    const out: PlotOption[] = [];
    for (const o of Object.values(PLOT_OPTION)) {
      if (this.isUnlocked(o) || !this.met(o.unlock)) continue;
      const s = this.write();
      (s.unlocked ??= []).push(o.id);
      (s.fresh ??= []).push(o.id);
      out.push(o);
    }
    return out;
  }

  /** The picker's list for a plot: every option its area type offers, unlocked first. */
  choices(p: PlotSpot): PlotChoice[] {
    const type = this.sim.areas.info(p.areaId).type;
    const fresh = new Set(this.st?.fresh ?? []);
    return plotOptionsFor(type)
      .filter((o) => !o.nearWater || p.water)
      .map((o) => ({ option: o, unlocked: this.isUnlocked(o), fresh: fresh.has(o.id), hint: this.isUnlocked(o) ? undefined : this.hint(o.unlock) }))
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }

  /** The picker showed these: their "new" markers go. */
  seen(ids: string[]) {
    const s = this.st;
    if (!s?.fresh) return;
    s.fresh = s.fresh.filter((id) => !ids.includes(id));
    if (!s.fresh.length) delete s.fresh;
  }

  // ───────────── choosing (E19.1.2) ─────────────

  /**
   * Sets (or, with undefined, clears) a plot's option. Free, any time. Refused for a plot that isn't open yet, an
   * option its area doesn't offer or hasn't unlocked. Returns why it was refused, or undefined.
   */
  choose(id: string, optionId: string | undefined): string | undefined {
    const p = this.spot(id);
    if (!p) return 'There is no plot here';
    if (optionId === undefined) {
      const s = this.st;
      if (s?.plots?.[id]) {
        delete s.plots[id];
        if (!Object.keys(s.plots).length) delete s.plots;
      }
      return undefined;
    }
    const c = this.choices(p).find((q) => q.option.id === optionId);
    if (!c) return 'That doesn’t suit this plot';
    if (!c.unlocked) return `Unlocks when ${c.hint}`;
    if (!this.ready(p) && !this.choice(id)) return 'Restore every square in this plot first';
    const s = this.write();
    // Sparse and in a stable order (sorted ids), so save → load → save is byte-identical.
    const plots = { ...(s.plots ?? {}), [id]: optionId };
    s.plots = Object.fromEntries(Object.keys(plots).sort().map((k) => [k, plots[k]]));
    return undefined;
  }

  /** How many plots carry a choice. */
  count(): number {
    return Object.keys(this.st?.plots ?? {}).length;
  }

  // ───────────── decorations (E19.2) ─────────────

  /** The decoration on a tile, if any (#849: a big piece on any of its squares). */
  decorAt(roofId: string, x: number, z: number): Decoration | undefined {
    const d = this.st?.decor;
    if (!d) return undefined;
    const key = decorKey(roofId, x, z);
    const v = d[key];
    if (v) return decoration(key, v);
    return this.decorOf(this.sim.grid.peek(roofId, x, z)?.occupantId);
  }

  /** A decoration by its key (`<layer>|<x>|<z>`). */
  decorByKey(key: string): Decoration | undefined {
    const v = this.st?.decor?.[key];
    return v ? decoration(key, v) : undefined;
  }

  /** The decoration behind a tile's occupant id (undefined for machines and free tiles). */
  decorOf(occupantId: string | undefined): Decoration | undefined {
    const key = decorKeyOf(occupantId);
    const v = key && this.st?.decor?.[key];
    return v ? decoration(key!, v) : undefined;
  }

  /** Every decoration placed, in key order. */
  decorations(): Decoration[] {
    return Object.entries(this.st?.decor ?? {}).flatMap(([k, v]) => decoration(k, v) ?? []);
  }

  decorCount(): number {
    return Object.keys(this.st?.decor ?? {}).length;
  }

  isDecorUnlocked(o: DecorOption): boolean {
    return decorOpen(this.sim, o);
  }

  /** What a locked decoration waits for. */
  private decorHint(o: DecorOption): string {
    const r = decorRecipe(this.sim, o.id);
    if (r && this.sim.crafting.unlocked(r.unlock)) return 'it is made at the workbench';
    return r ? this.sim.crafting.decorLock(o.id).replace('🔒 ', '') : this.hint(o.unlock);
  }

  /** The tray's list: every decoration, unlocked or with what it waits for. */
  decorChoices(): DecorChoice[] {
    return DECOR_OPTIONS.map((o) => ({ option: o, unlocked: this.isDecorUnlocked(o), hint: this.isDecorUnlocked(o) ? undefined : this.decorHint(o) }));
  }

  /**
   * #782: the first decoration, a gift once the fountain reaches its first step. A save already past that step gets
   * it too, once. It comes made (free to place, as often as you like) and counts as announced, so its own toast is
   * the only one. If bloombot has made every gift already, the step is still remembered and nothing is given.
   * Returns the gift when one was given now.
   */
  giveFirstDecor(): DecorOption | undefined {
    const sv = this.sim.state.salvage;
    if (!sv || sv.decorGift || sv.tier < FIRST_DECOR.step) return undefined;
    const id = FIRST_DECOR.gifts.find((g) => !!decorRecipe(this.sim, g) && !this.sim.crafting.decorMade(g));
    sv.decorGift = id ?? FIRST_DECOR.gifts[0];
    if (!id) return undefined;
    this.sim.crafting.giveDecor(id);
    const s = this.write();
    if (!(s.decorUnlocked ??= []).includes(id)) s.decorUnlocked.push(id);
    return DECOR_OPTION[id];
  }

  /**
   * #852: hands over every gift decoration whose unlock is met and that Bloombot doesn't have yet: a piece for the room
   * with each level of the house, and a Keeper's piece as that Keeper wakes. Each comes made (free to place, as often
   * as you like), once: a save already past a level or a Keeper gets it the first time this runs. It counts as
   * announced, so the caller's toast is its only one. Returns what was given now, in data order.
   */
  giveEarnedDecor(): DecorGift[] {
    const c = this.sim.crafting;
    const out: DecorGift[] = [];
    for (const r of DECOR_RECIPES) {
      if (!r.gift || c.decorMade(r.id) || !c.unlocked(r.unlock) || !c.giveDecor(r.id)) continue;
      const s = this.write();
      if (!(s.decorUnlocked ??= []).includes(r.id)) s.decorUnlocked.push(r.id);
      const u = r.unlock;
      const keeper = 'keeper' in u ? KEEPERS.find((k) => k.region === u.keeper)?.name : undefined;
      out.push({ option: DECOR_OPTION[r.id], level: 'house' in u ? u.house : undefined, keeper });
    }
    return out;
  }

  /** Unlocks every decoration whose milestone has been met, once each (saved). Returns the new ones. */
  checkDecorUnlocks(): DecorOption[] {
    const out: DecorOption[] = [];
    for (const o of DECOR_OPTIONS) {
      const r = decorRecipe(this.sim, o.id);
      if (r) {
        // E23.6.1: made at the table: announced once (the build menu has it now)
        if (!this.sim.crafting.decorMade(o.id) || this.st?.decorUnlocked?.includes(o.id)) continue;
      } else if (this.isDecorUnlocked(o) || !this.met(o.unlock)) continue;
      (this.write().decorUnlocked ??= []).push(o.id);
      out.push(o);
    }
    return out;
  }

  /**
   * Why a decoration can't go on this tile, or undefined when it can. The tile rules are a machine's (restored,
   * clear of fog, nothing standing there, no drone about to work it, not growing), plus: the city's ground only
   * (rooftops come later), not in water, and not on a plot whose look has been chosen.
   */
  canDecorate(kind: string, roofId: string, x: number, z: number, rot = 0): string | undefined {
    const o = DECOR_OPTION[kind];
    if (!o) return 'There is no such decoration';
    if (o.wall) return 'Hangs on a wall: aim at one';
    if (!this.isDecorUnlocked(o)) return decorRecipe(this.sim, o.id) ? `Not made yet: ${this.decorHint(o)}` : `Unlocks when ${this.hint(o.unlock)}`;
    const inside = this.sim.house.isInside(roofId);
    if (this.groundOnly && roofId !== GROUND && !inside) return 'Decorations go on the city’s ground for now';
    if (this.decorCount() >= DECOR_GEN.max) return `The city holds ${DECOR_GEN.max} decorations at most: remove one first`;
    if (inside) {
      // #782: the house holds as many as its level allows
      const h = this.sim.house;
      if (!h.hasInside()) return 'The house has no inside yet';
      if (this.insideCount() >= h.decorMax()) return `The ${h.current()!.name.toLowerCase()} holds ${h.decorMax()} decorations: pick one up first, or grow the house`;
    }
    // #849: every square it covers follows the one-square rules
    const cells = decorCells(kind, rot, x, z);
    const big = cells.length > 1;
    for (const c of cells) {
      const why = this.cellProblem(roofId, c.x, c.z, inside);
      if (why) return big && why === 'Nothing to stand it on here' ? 'Not enough room here' : why;
    }
    if (inside) return this.roomProblem(kind, cells);
    return undefined;
  }

  /**
   * #860: inside the house, a piece never stands across a wall, and a solid one never shuts Bloombot out of a room or
   * away from a piece of furniture (it can always walk from the door to every room and every piece).
   */
  private roomProblem(kind: string, cells: { x: number; z: number }[]): string | undefined {
    const h = this.sim.house;
    for (const a of cells) for (const b of cells) if (h.wallBetween(a.x, a.z, b.x, b.z)) return 'A wall is in the way';
    if (DECOR_OPTION[kind]?.solid === false) return undefined;
    const set = new Set(cells.map((c) => `${c.x},${c.z}`));
    if (this.opening) {
      // #862: while ways are being opened, a piece moved aside may not close off any floor Bloombot reaches now
      const r0 = h.reach();
      const r1 = h.reach(set);
      if (r1.size < r0.size - [...set].filter((k) => r0.has(k)).length) return 'That would block the way';
    }
    const lost = h.cutOff(set);
    if (!lost || lost.id === h.cutOff()?.id) return undefined;
    return 'verb' in lost ? `That would block the way to ${lost.name}` : `That would block the way into ${lost.name}`;
  }

  /** Why one square can't take (part of) a decoration, or undefined. */
  private cellProblem(roofId: string, x: number, z: number, inside: boolean): string | undefined {
    if (inside) {
      // #782: the door and the furniture stay clear
      const h = this.sim.house;
      const [dx, dz] = h.doorInside();
      if (x === dx && z === dz) return 'Keep the door of the house clear';
      const f = h.furnitureAt(x, z);
      if (f) return `${f.name[0].toUpperCase()}${f.name.slice(1)} stands here`;
    }
    const t = this.sim.grid.peek(roofId, x, z); // never loads a chunk (the sim decides that)
    if (!t) return 'Nothing to stand it on here';
    if (t.feature === 'water' && !t.blocked) return 'Not in the water';
    const why = this.sim.build.footprintProblem(roofId, x, z, 1, ['restored']);
    if (why) return why === 'Needs green or mossy ground: press {pulse} on it first' ? 'Press {pulse} to turn the ground here green first' : why;
    if (this.plotUnder(roofId, x, z, 1)) return 'A plot is chosen here: clear it first';
    if (this.atHouseDoor(roofId, x, z)) return 'Keep the door of the house clear';
    // #782 × #783: the square in front of the workbench is where Bloombot stands to use it
    const bf = roofId === GROUND ? this.sim.bench?.front() : undefined;
    if (bf && bf.x === x && bf.z === z) return 'Keep the space in front of the workbench clear';
    return undefined;
  }

  /** #782: decorations inside the house. */
  insideCount(): number {
    const id = this.sim.house.layerId;
    return this.decorations().filter((d) => d.roofId === id).length;
  }

  /**
   * #782: the house grew and its furniture took these cells: a decoration standing on one moves to the nearest free
   * floor (nothing placed is lost), or, with no free floor left, back into the build menu (it stays made).
   */
  clearCells(cells: { roofId: string; x: number; z: number }[], notBack: { x: number; z: number }[] = []): Decoration[] {
    const back: Decoration[] = [];
    for (const c of cells) {
      const d = this.decorAt(c.roofId, c.x, c.z);
      if (!d) continue;
      this.removeDecor(c.roofId, c.x, c.z);
      const free = this.sim.grid
        .tilesOf(c.roofId)
        .filter((t) => !t.blocked && !t.occupantId)
        .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
      // #849: a big piece tries each free square as its middle, in both of its turns
      const turns = [d.rot, (d.rot + 1) & 3];
      let placed = false;
      place: for (const t of free) {
        if (notBack.some((n) => n.x === t.x && n.z === t.z)) continue; // #862: not straight back where it was in the way
        for (const r of turns) {
          const [ax, az] = decorAnchor(d.kind, r, t.x, t.z);
          if (decorCells(d.kind, r, ax, az).some((q) => notBack.some((n) => n.x === q.x && n.z === q.z))) continue;
          if (!this.placeDecor(d.kind, r, c.roofId, ax, az)) {
            placed = true;
            break place;
          }
        }
      }
      if (!placed) back.push(d);
    }
    return back;
  }

  /**
   * #860 / #862: makes the inside match the house's level (HouseSystem.sync) and moves every decoration now in the
   * way: on a square a piece of furniture took, standing across one of the new inner walls, or shutting Bloombot off
   * from a room or a piece of furniture. Each goes to the nearest free floor, as clearCells does. Run when the house
   * grows, when Bloombot goes in, and when a game loads (an older save into the new rooms). Returns the decorations
   * with nowhere left to go: they are back in the build menu (they stay made), for the caller to say so.
   */
  settleHouse(): Decoration[] {
    const h = this.sim.house;
    const taken: { roofId: string; x: number; z: number }[] = h.sync();
    if (!h.hasInside()) return [];
    for (const d of this.decorations()) {
      if (d.roofId !== h.layerId) continue;
      const cells = decorCells(d.kind, d.rot, d.x, d.z);
      if (cells.some((a) => cells.some((b) => h.wallBetween(a.x, a.z, b.x, b.z)))) taken.push({ roofId: d.roofId, x: d.x, z: d.z });
    }
    const back = [...this.clearCells(taken), ...this.openWays()];
    // #843: and the pieces on the walls (a stretch of wall that moved as the room grew, a new window or piece of furniture)
    for (const p of this.settleWalls()) back.push({ roofId: p.roofId, x: p.x, z: p.z, key: p.key, kind: p.kind, rot: 0 });
    return back;
  }

  /**
   * #862: while a room or a piece of furniture is out of Bloombot's reach from the door, moves the solid decoration in
   * the way: of those at the edge of where it can walk, the one whose moving opens the most floor. It goes to the
   * nearest square where it shuts nothing off, or back to the build menu. Returns those sent back.
   */
  private opening = false;
  private openWays(): Decoration[] {
    this.opening = true;
    try {
      return this.openWaysNow();
    } finally {
      this.opening = false;
    }
  }

  private openWaysNow(): Decoration[] {
    const h = this.sim.house;
    const id = h.layerId;
    const back: Decoration[] = [];
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const moved = new Set<string>(); // where pieces moved to: each moves once, so two pieces never trade places for ever
    for (let guard = 0; guard < 400; guard++) {
      const shut = h.cutOff();
      if (!shut) break;
      const room = h.rooms().find((r) => r.id === shut.id);
      // whether Bloombot could get to what is shut off, walking on `reach`
      const gets = (reach: Set<string>) =>
        room
          ? [...reach].some((k) => h.roomAt(...(k.split(',').map(Number) as [number, number]))?.id === room.id)
          : Array.from({ length: shut.w * shut.d }, (_, i) => [shut.x + (i % shut.w), shut.z + Math.floor(i / shut.w)]).some(([x, z]) =>
              sides.some(([sx, sz]) => reach.has(`${x + sx},${z + sz}`) && !h.wallBetween(x, z, x + sx, z + sz)),
            );
      const reach = h.reach();
      const edge = this.decorations().filter(
        (d) =>
          d.roofId === id &&
          !moved.has(d.key) &&
          DECOR_OPTION[d.kind]?.solid !== false &&
          decorCells(d.kind, d.rot, d.x, d.z).some((c) => sides.some(([sx, sz]) => reach.has(`${c.x + sx},${c.z + sz}`) && !h.wallBetween(c.x, c.z, c.x + sx, c.z + sz))),
      );
      // first a piece whose moving lets Bloombot get there; else the one that opens the most floor
      let best: Decoration | undefined;
      let most = reach.size;
      for (const d of edge) {
        const open = h.reach(undefined, new Set(decorCells(d.kind, d.rot, d.x, d.z).map((c) => `${c.x},${c.z}`)));
        const score = (gets(open) ? 1e6 : 0) + open.size;
        if (score > most) {
          most = score;
          best = d;
        }
      }
      if (!best) break;
      const before = new Set(this.decorations().map((d) => d.key));
      back.push(...this.clearCells([best], decorCells(best.kind, best.rot, best.x, best.z)));
      for (const d of this.decorations()) if (!before.has(d.key)) moved.add(d.key);
    }
    return back;
  }

  /** #782: the ground at the house's door (where the house stands): decorations go round it, never in the way in. */
  private atHouseDoor(roofId: string, x: number, z: number): boolean {
    const sh = PARK_SET.shed;
    return roofId === GROUND && x === sh.door[0] && z === sh.door[1] && this.sim.grid.peek(GROUND, sh.x, sh.z)?.prop === 'shed';
  }

  /**
   * Places a decoration (free). It occupies its tile as a machine does. Returns why it was refused, or undefined.
   * The only sim-side effects are a machine's: the tile's occupant, production's dirty marks, and a Lucky Cat
   * hiding on the tile hopping to another nook.
   */
  placeDecor(kind: string, rot: number, roofId: string, x: number, z: number): string | undefined {
    const why = this.canDecorate(kind, roofId, x, z, rot);
    if (why) return why;
    const s = this.write();
    const key = decorKey(roofId, x, z);
    const value = decorValue(kind, rot);
    const decor = { ...(s.decor ?? {}), [key]: value };
    s.decor = Object.fromEntries(Object.keys(decor).sort().map((k) => [k, decor[k]])); // sorted: byte-identical saves
    this.sim.grid.indexDecor(key, value);
    for (const c of decorCells(kind, rot, x, z)) this.sim.grid.peek(roofId, c.x, c.z)!.occupantId = decorOccupant(key);
    this.sim.cat.relocateIfBlocked();
    return undefined;
  }

  /**
   * Removes the decoration on a tile (free and instant; the tile stays restored). #849: any square of a big piece
   * takes the whole piece away. Returns what was removed.
   */
  removeDecor(roofId: string, x: number, z: number): Decoration | undefined {
    const d = this.decorAt(roofId, x, z);
    const s = this.st;
    if (!d || !s?.decor) return undefined;
    delete s.decor[d.key];
    if (!Object.keys(s.decor).length) delete s.decor;
    this.sim.grid.unindexDecor(d.key);
    for (const c of decorCells(d.kind, d.rot, d.x, d.z)) {
      const t = this.sim.grid.peek(d.roofId, c.x, c.z);
      if (t && t.occupantId === decorOccupant(d.key)) t.occupantId = undefined;
    }
    return d;
  }

  // ───────────── #843: pieces on the house's walls ─────────────

  /** The room's walls now (what a wall piece must keep clear of). */
  wallRoom(): WallRoom {
    const h = this.sim.house;
    return { level: h.level, room: h.room(), furniture: h.furniture(), walls: h.walls(), rooms: h.rooms() };
  }

  /** Every piece hung on a wall, in key order. */
  wallPieces(): WallPiece[] {
    return Object.entries(this.st?.wall ?? {}).flatMap(([k, v]) => wallPiece(k, v) ?? []);
  }

  wallByKey(key: string): WallPiece | undefined {
    const v = this.st?.wall?.[key];
    return v ? wallPiece(key, v) : undefined;
  }

  /** The piece hung at a spot, if any. */
  wallAt(s: WallSlot): WallPiece | undefined {
    return this.wallByKey(wallKey(s));
  }

  /** How many pieces hang on the walls of the house now. */
  wallCount(): number {
    const id = this.sim.house.layerId;
    return this.wallPieces().filter((p) => p.roofId === id).length;
  }

  /** How many the walls hold at the house's level (apart from the floor's decorations). */
  wallMax(): number {
    return WALL.limit[this.sim.house.level - 1] ?? 0;
  }

  /** #857: photo frames hanging now. */
  photoFrames(): number {
    return this.wallPieces().filter((p) => WALL_PIECE[p.kind]?.photo).length;
  }

  /** #857: a photo's small copy, by id. */
  photo(id: string | undefined): string | undefined {
    return id ? this.st?.photos?.[id] : undefined;
  }

  /**
   * Why a wall piece can't hang at a spot, or undefined when it can: made (or earned) first, inside the house only,
   * within the walls' own limit for the house's level (and twelve photo frames at most), and the wall's own rules
   * (core/WallDecor wallProblem). Curtains always hang at the low spot (round the window). `moving`: the key of a
   * piece being moved (it doesn't count against itself).
   */
  canHang(kind: string, s: WallSlot, moving?: string): string | undefined {
    const o = DECOR_OPTION[kind];
    if (!o || !isWallPiece(kind)) return 'That doesn’t hang on a wall';
    if (!this.isDecorUnlocked(o)) return decorRecipe(this.sim, o.id) ? `Not made yet: ${this.decorHint(o)}` : `Unlocks when ${this.hint(o.unlock)}`;
    const h = this.sim.house;
    if (!h.isInside(s.roofId)) return 'Hangs on a wall inside the house';
    if (!h.hasInside()) return 'The house has no inside yet';
    const others = this.wallPieces().filter((p) => p.key !== moving && p.roofId === s.roofId);
    const at = WALL_PIECE[kind].window ? { ...s, high: false } : s;
    const why = wallProblem(this.wallRoom(), kind, at, others);
    if (why) return why;
    if (others.length >= this.wallMax()) return `The ${h.current()!.name.toLowerCase()}’s walls hold ${this.wallMax()} pieces: take one down first, or grow the house`;
    if (WALL_PIECE[kind].photo && others.filter((p) => WALL_PIECE[p.kind]?.photo).length >= WALL.photos) return `${WALL.photos} photo frames hang already: take one down first`;
    return undefined;
  }

  /**
   * Hangs a piece (free). A photo frame may show a photo: `photo` its id and `data` its small copy (a JPEG data URL,
   * WALL.photoMaxChars at most), kept once in the save. Returns why it was refused, or undefined.
   */
  hang(kind: string, s: WallSlot, photo?: { id: string; data: string }): string | undefined {
    const why = this.canHang(kind, s);
    if (why) return why;
    const at: WallSlot = WALL_PIECE[kind].window ? { ...s, high: false } : s;
    if (photo && !WALL_PIECE[kind].photo) return 'Only a photo frame shows a photo';
    if (photo && (!/^data:image\/(jpeg|png|webp);base64,/.test(photo.data) || photo.data.length > WALL.photoMaxChars)) return 'That photo is too big to keep';
    const st = this.write();
    if (photo) st.photos = sortedRecord({ ...(st.photos ?? {}), [photo.id]: photo.data });
    st.wall = sortedRecord({ ...(st.wall ?? {}), [wallKey(at)]: wallValue(kind, photo?.id) });
    return undefined;
  }

  /** Takes a piece down (free; it stays made). Returns what came down. */
  takeDown(key: string): WallPiece | undefined {
    const p = this.wallByKey(key);
    const st = this.st;
    if (!p || !st?.wall) return undefined;
    delete st.wall[key];
    if (!Object.keys(st.wall).length) delete st.wall;
    this.dropUnusedPhotos();
    return p;
  }

  /** #857: forgets the small copy of any photo no frame shows any more. */
  private dropUnusedPhotos() {
    const st = this.st;
    if (!st?.photos) return;
    const used = new Set(this.wallPieces().map((p) => p.photo));
    for (const id of Object.keys(st.photos)) if (!used.has(id)) delete st.photos[id];
    if (!Object.keys(st.photos).length) delete st.photos;
  }

  /**
   * #843: keeps every piece on the walls where it can hang as the house changes (it grows, a new wall or window, a
   * piece of furniture moved against it). One that no longer can goes to the nearest spot where it can: first the
   * same place on the east wall when the room has widened, then the nearest along any wall (its own height and its
   * own side first). With nowhere left, it comes down (it stays made). Returns those that came down.
   */
  settleWalls(): WallPiece[] {
    const h = this.sim.house;
    if (!this.st?.wall || !h.hasInside()) return [];
    const r = this.wallRoom();
    const id = h.layerId;
    const back: WallPiece[] = [];
    const norm = (kind: string, s: WallSlot): WallSlot => (WALL_PIECE[kind]?.window ? { ...s, high: false } : s);
    for (const p of this.wallPieces()) {
      if (p.roofId !== id) continue;
      const others = () => this.wallPieces().filter((o) => o.key !== p.key && o.roofId === id);
      const fits = (s: WallSlot) => !wallProblem(r, p.kind, norm(p.kind, s), others());
      if (fits(p)) continue;
      const st = this.st!;
      delete st.wall![p.key];
      const [px, pz] = slotPoint(p);
      const cost = (a: WallSlot) => {
        const [ax, az] = slotPoint(a);
        return Math.hypot(ax - px, az - pz) + (a.high !== p.high ? 0.25 : 0) + (a.side !== p.side ? 0.5 : 0);
      };
      const tries: WallSlot[] = [];
      if (p.side === 'e') tries.push({ ...p, x: r.room - 1 });
      tries.push(...wallSlots(r, id).sort((a, b) => cost(a) - cost(b)));
      const to = tries.find((s) => !this.wallByKey(wallKey(norm(p.kind, s))) && fits(s));
      if (to) st.wall = sortedRecord({ ...st.wall!, [wallKey(norm(p.kind, to))]: wallValue(p.kind, p.photo) });
      else back.push(p);
    }
    const st = this.st;
    if (st?.wall && !Object.keys(st.wall).length) delete st.wall;
    this.dropUnusedPhotos();
    return back;
  }

  /**
   * #843: the piece on a wall that a piece of furniture moved to `to` would stand in front of (so it can't go there
   * until that piece is taken down), or undefined.
   */
  wallPieceBehind(to: HouseFurniture): WallPiece | undefined {
    if (!this.st?.wall) return undefined;
    const r = this.wallRoom();
    const moved: WallRoom = { ...r, furniture: r.furniture.map((f) => (f.id === to.id ? furnitureMoved(f, to.x, to.z, to.rot) : f)) };
    const name = to.name[0].toUpperCase() + to.name.slice(1);
    const pieces = this.wallPieces().filter((p) => p.roofId === this.sim.house.layerId);
    return pieces.find((p) => {
      const others = pieces.filter((o) => o.key !== p.key);
      return wallProblem(moved, p.kind, p, others) === `${name} is in the way`;
    });
  }

  /** Bloombot (#235): is a solid decoration on this cell? (The Walker reads occupancy itself; this is for tests.) */
  decorSolid(roofId: string, x: number, z: number): boolean {
    const d = this.decorAt(roofId, x, z);
    return !!d && DECOR_OPTION[d.kind]?.solid !== false;
  }
}
