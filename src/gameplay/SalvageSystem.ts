import { GROUND } from '../core/GameState';
import { decorCellsOf } from '../core/Decor';
import { stampOldCity } from '../core/Generation';
import { allPiles, pileById, regionById, regionOfCell, setPieceAt } from '../core/OldCityLayout';
import type { GameState, MaterialId, TileData } from '../core/types';
import { gameDays } from '../data/time';
import { SALVAGE_FIELDS } from '../data/mainland';

/** A mainland salvage-field pile (`ml:<x>:<z>`, E23.8.3). */
const isMainlandPile = (p: PileDef) => p.id.startsWith('ml:');
import { DIG_SPOTS, PARK_SET, gateText, type PileDef, type RegionDef } from '../data/oldcity';
import { DIG, MATERIALS, SALVAGE } from '../data/salvage';
import type { Sim } from './Sim';

/**
 * E21.2 (§3): salvage piles and seams. A pile is a real thing in the simulation, placed from data/oldcity: it
 * blocks its tile (generation stamps it) and only what is `left` is saved. Salvaging takes up to 3 units into the
 * backpack; an empty pile's tile is open ground, ready to restore.
 *
 * E23.7.4 (#398): piles come back. A pile refills slowly over a few game days of play, and a storm blows every pile
 * full at once, so finished regions stay worth visiting. (E21's Reclaimers and their offline income are gone.)
 */
export class SalvageSystem {
  constructor(private sim: Sim) {
    sim.bus.on('weather.storm', () => this.blowIn());
  }


  /** Units a pile starts with (#925: a dig spot holds DIG.units). */
  size(p: PileDef): number {
    return p.dig ? DIG.units : SALVAGE.units[p.size];
  }

  /** Units left in a pile. */
  left(id: string): number {
    const p = pileById(id);
    if (!p || (!p.dig && this.skipped(p))) return 0; // a moved pile this save left out has nothing in it
    return this.sim.state.salvage!.piles[id] ?? this.size(p);
  }

  /** The pile standing on a ground cell (with something left), if any. #925: a dig spot always stands, dug out or not. */
  pileAt(x: number, z: number): PileDef | undefined {
    const sp = setPieceAt(x, z);
    if (sp?.kind !== 'pile' || this.skipped(sp.pile)) return undefined;
    return sp.pile.dig || this.left(sp.pile.id) > 0 ? sp.pile : undefined;
  }

  /**
   * #925: a dig spot this save left out (something the player made already stood on its cell when dig spots came),
   * or one still to come (none stand while the fountain sleeps: `digLater`). Also a salvage pile that moved onto
   * something the player made (Sim.settleMovedPiles), which is left out the same way.
   */
  skipped(p: PileDef): boolean {
    const g = this.sim.state.layers.find((l) => l.kind === 'ground');
    return !!(g?.digSkip?.includes(p.id) || (p.dig && g?.digLater?.includes(p.id)));
  }

  /**
   * Once the fountain wakes, the dig spots still to come stand, each as soon as its cell is free: not while Bloombot
   * stands on it. A cell the player built, placed or laid on keeps what they made, and that spot is left out for good,
   * as on an old save.
   */
  standDigSpots() {
    const s = this.sim;
    const g = s.state.layers.find((l) => l.kind === 'ground');
    if (!g?.digLater?.length || (s.state.salvage?.tier ?? 0) < 1) return;
    const taken = playerCells(s.state, g.id);
    const b = s.bot;
    for (const id of [...g.digLater]) {
      const p = pileById(id);
      const t = p && s.grid.get(GROUND, p.x, p.z);
      if (p && b && b.roofId === GROUND && Math.floor(b.x) === p.x && Math.floor(b.z) === p.z) continue; // waits for Bloombot to step off
      g.digLater = g.digLater.filter((q) => q !== id);
      if (!p || !t) continue;
      if (taken.has(`${p.x},${p.z}`) || t.occupantId) {
        (g.digSkip ??= []).push(id);
        continue;
      }
      stampOldCity(t, g);
      delete t.unblocked;
      delete t.tr;
      s.grid.touch(t);
      s.bus.emit('pile.refilled', { pileId: id, left: this.left(id), x: p.x, z: p.z, storm: false });
    }
    if (!g.digLater.length) delete g.digLater;
  }

  /** #925: the dig spots in this game (DIG_SPOTS, less any this save left out). */
  digSpots(): PileDef[] {
    return DIG_SPOTS.filter((p) => !this.skipped(p));
  }

  /** Why a pile can't be salvaged now (undefined: it can). */
  problem(id: string): string | undefined {
    const p = pileById(id);
    if (!p || this.skipped(p)) return 'Nothing to salvage here';
    if (this.left(id) <= 0) return p.dig ? `Dug out for now. More ${MATERIALS[p.material].name} turns up here in a few minutes` : 'Nothing left here';
    const area = this.sim.areas.map.areaOfCell(p.x, p.z);
    if (this.sim.areas.fog(area) === 'hidden') return 'Hidden in the fog. Turn the ground next to it green to push the fog back';
    if (this.sim.inventory.room(p.material) <= 0) return `Bloombot can't carry any more ${MATERIALS[p.material].name}. Leave some at the fountain or in a chest`;
    return undefined;
  }

  /** Units one salvage of this pile gives (Elder Grove's reward doubles Seeds). */
  private yieldOf(p: PileDef, take: number): number {
    return p.material === 'seeds' && this.rewardOn('seedsDouble') ? take * SALVAGE.seedsBonus : take;
  }

  private rewardOn(id: string): boolean {
    return !!this.sim.state.salvage?.rewards?.includes(id);
  }

  /**
   * Salvages a pile once: up to 3 units into the backpack. A full stack refuses with a reason and leaves the pile
   * untouched. At 0 the pile is removed and its tile becomes ordinary dead ground. Returns the units taken.
   */
  salvage(id: string): number {
    const s = this.sim;
    const why = this.problem(id);
    if (why) {
      s.bus.emit('action.failed', { reason: why });
      return 0;
    }
    const p = pileById(id)!;
    const left = this.left(id);
    const take = Math.min(p.dig ? DIG.perTake : SALVAGE.perTake, left);
    const give = this.yieldOf(p, take);
    const room = s.inventory.room(p.material);
    // take only what fits (a nearly full stack takes less from the pile)
    const fit = Math.min(give, room);
    const used = give === take ? fit : Math.ceil(fit / SALVAGE.seedsBonus);
    s.inventory.add(p.material, fit);
    // #625 Eye for value (Tally): every fourth dig turns up one extra piece (if it fits)
    const extra = fit > 0 ? Math.min(s.knacks.extraDig(), s.inventory.room(p.material)) : 0;
    if (extra) s.inventory.add(p.material, extra);
    // #925: digging sometimes turns up Clay too (if it fits)
    const clay = p.dig && fit > 0 && s.rng.next() < DIG.clay.chance ? Math.min(DIG.clay.n, s.inventory.room('clay')) : 0;
    if (clay) s.inventory.add('clay', clay);
    const now = left - used;
    s.state.salvage!.piles[id] = now;
    // E23.7.4: the refill clock starts (or keeps running) from the first take
    const sv = s.state.salvage!;
    if (!sv.since?.[id]) (sv.since ??= {})[id] = s.state.time;
    if (now <= 0 && !p.dig) this.clearTile(p); // #925: a dig spot stays where it is
    s.bus.emit('pile.salvaged', { pileId: id, material: p.material, got: fit + extra, left: now, x: p.x, z: p.z, ...(clay ? { clay } : {}) });
    return fit + extra;
  }

  /** An emptied pile's tile: open ground (it takes the pile back when it refills, E23.7.4). */
  private clearTile(p: PileDef) {
    const t = this.sim.grid.get(GROUND, p.x, p.z);
    if (!t) return;
    t.blocked = false;
    t.unblocked = true;
    this.sim.transitions.unblock(t);
    this.sim.grid.touch(t);
  }

  /** Loose units still lying in piles of a material, optionally only in one region ('park' for the park). */
  looseLeft(material: MaterialId, where?: string): number {
    let n = 0;
    for (const p of allPilesOf(where)) if (p.material === material) n += this.left(p.id);
    return n;
  }

  /** Is a region's landmark awake (its area cleared)? */
  woken(r: RegionDef): boolean {
    return this.sim.areas.fog(r.id) === 'cleared';
  }

  // ───────────── E23.7.4: piles refill ─────────────

  /**
   * Sim seconds for one unit to come back to a pile. A whole island pile refills over `SALVAGE.refillDays` game days;
   * a mainland pile (E23.8.3, the endless sandbox) over `SALVAGE_FIELDS.respawnDays`.
   */
  perUnit(p: PileDef): number {
    const lore = this.sim.state.salvage?.blueprints.includes('salvageLore') ? SALVAGE.loreRefill : 1; // Terraces' blueprint
    const days = p.dig ? DIG.refillDays : isMainlandPile(p) ? SALVAGE_FIELDS.respawnDays : SALVAGE.refillDays; // #925: dig spots fill in minutes
    return gameDays(days) / lore / this.sim.knacks.refill / this.size(p); // #625 Beachcomber (Tide)
  }

  /**
   * Can a pile stand on its tile again? Not under a machine or a decoration, and not on top of bloombot. (Restored
   * ground is fine: the pile sits on it and the ground stays restored.)
   */
  private canStand(p: PileDef): boolean {
    const t = this.sim.grid.get(GROUND, p.x, p.z);
    if (!t || t.occupantId) return false;
    const b = this.sim.bot;
    return !(b && b.roofId === GROUND && Math.floor(b.x) === p.x && Math.floor(b.z) === p.z);
  }

  /** An emptied pile's tile takes the pile back (it blocks its tile again, as a pile always has). */
  private standTile(p: PileDef) {
    const t = this.sim.grid.get(GROUND, p.x, p.z);
    if (!t || t.blocked) return;
    t.blocked = true;
    delete t.unblocked;
    delete t.tr;
    this.sim.grid.touch(t);
  }

  /**
   * Per sim step (checked every few seconds): piles bloombot has taken from refill a unit at a time, a whole pile
   * over `SALVAGE.refillDays` game days of play. An emptied pile comes back once its tile is free.
   */
  tick(_dt: number) {
    const s = this.sim;
    if (s.state.time < this.checkAt) return;
    this.checkAt = s.state.time + SALVAGE.refillCheckSeconds;
    this.standDigSpots();
    const sv = s.state.salvage!;
    for (const id of Object.keys(sv.piles)) {
      const p = pileById(id);
      if (!p) continue;
      const since = (sv.since ??= {})[id] ?? (sv.since[id] = s.state.time);
      const per = this.perUnit(p);
      const gained = Math.floor((s.state.time - since) / per + 1e-9);
      if (gained <= 0) continue;
      const left = sv.piles[id];
      if (left <= 0 && !this.canStand(p)) continue; // waits for its tile (keeps its time: it comes back at once)
      const now = Math.min(this.size(p), left + gained);
      if (left <= 0) this.standTile(p);
      this.setLeft(p, now, since + gained * per);
      s.bus.emit('pile.refilled', { pileId: id, left: now, x: p.x, z: p.z, storm: false });
    }
  }

  private checkAt = 0;

  /** Records a pile's units (a full pile drops out of the save: untouched piles are full). */
  private setLeft(p: PileDef, left: number, since: number) {
    const sv = this.sim.state.salvage!;
    if (left >= this.size(p)) {
      delete sv.piles[p.id];
      if (sv.since) delete sv.since[p.id];
      if (sv.since && !Object.keys(sv.since).length) delete sv.since;
    } else {
      sv.piles[p.id] = left;
      (sv.since ??= {})[p.id] = since;
    }
  }

  /** E23.7.2.3 / E23.7.4: a storm blows fresh salvage in: every pile that can stand is full at once. */
  blowIn(): number {
    const s = this.sim;
    let n = 0;
    for (const id of Object.keys(s.state.salvage!.piles)) {
      const p = pileById(id);
      if (!p) continue;
      if (s.state.salvage!.piles[id] <= 0) {
        if (!this.canStand(p)) continue;
        this.standTile(p);
      }
      this.setLeft(p, this.size(p), s.state.time);
      s.bus.emit('pile.refilled', { pileId: id, left: this.size(p), x: p.x, z: p.z, storm: true });
      n++;
    }
    return n;
  }

  /** E21.24: records something seen once (a lookout's view, a beacon spotted). Returns true the first time. */
  see(key: string): boolean {
    const sv = this.sim.state.salvage;
    if (!sv || sv.seen?.includes(key)) return false;
    (sv.seen ??= []).push(key);
    return true;
  }

  /** The material a tile's region gives (Lucky Cat rewards, prompts). */
  regionMaterial(t: Pick<TileData, 'x' | 'z'>): MaterialId {
    return regionOfCell(t.x, t.z, this.sim.areas.map.gen)?.material ?? 'scrap';
  }

  regionById = regionById;

  /**
   * E21: what an Old City set piece on a tile is, for tooltips and refused pulses (undefined: not a set piece).
   * Names actions, never keys (E22 owns prompts).
   */
  describe(t: TileData): { title: string; detail: string } | undefined {
    if (t.roofId !== GROUND) return undefined;
    const sp = setPieceAt(t.x, t.z);
    if (t.blocked && t.feature === 'water' && !sp) return { title: 'The sea', detail: 'Open water: nothing crosses it.' };
    // #783: the workbench beside the house
    if (this.sim.bench?.isAt(GROUND, t.x, t.z)) return { title: '🛠 Workbench', detail: "Bloombot's workbench, tools laid out and ready. Walk up and press {interact} to make things." };
    if (!sp) return undefined;
    if (sp.kind === 'pile' && sp.pile.dig) {
      const m = MATERIALS[sp.pile.material];
      const left = this.left(sp.pile.id);
      return { title: `${m.icon} ${DIG.names[sp.pile.dig]}`, detail: left > 0 ? `${m.name} to dig: ${left} here now. Hold {interact} to dig, ${DIG.perTake} at a time.` : `Dug out for now. More ${m.name} turns up here in a few minutes.` };
    }
    if (sp.kind === 'pile' && this.left(sp.pile.id) > 0) {
      const m = MATERIALS[sp.pile.material];
      if (sp.pile.model === 'crate') return { title: `${m.icon} Salvage crate`, detail: `${this.left(sp.pile.id)} ${m.name} left. Hold {interact} to salvage the crate.` };
      return { title: `${m.icon} ${m.name} pile`, detail: `${this.left(sp.pile.id)} ${m.name} left. Hold {interact} to dig it out, 3 at a time.` };
    }
    if (sp.kind === 'gate' && !this.sim.gates.isOpen(sp.gate.id)) return { title: 'In the way', detail: gateText(sp.gate) };
    if (sp.kind === 'keeper') return { title: `🤖 ${sp.keeper.name}`, detail: this.sim.keepers.hint(sp.keeper.id) };
    if (sp.kind === 'page') return { title: 'A page on a post', detail: this.sim.journal.found(sp.id) ? "A page of the maker's journal. You have read this one." : "A page in the maker's handwriting." };
    if (sp.kind === 'shed') return { title: 'A ruined shed', detail: 'Bloombot\'s house, one day.' };
    if (sp.kind === 'lookout') return { title: 'A lookout', detail: 'A bench and an old telescope. Press {interact} to look out over the city.' };
    return undefined;
  }
}

function allPilesOf(where?: string): PileDef[] {
  if (!where) return allPiles();
  if (where === 'park') return PARK_SET.piles;
  return regionById(where)?.piles ?? [];
}

/** Ground cells on a layer that hold something the player built, placed or laid (a machine, a decoration, a laid square). */
export function playerCells(state: GameState, roofId: string): Set<string> {
  const taken = new Set<string>();
  for (const m of state.machines) if (m.roofId === roofId) for (let dx = 0; dx < m.size; dx++) for (let dz = 0; dz < m.size; dz++) taken.add(`${m.x + dx},${m.z + dz}`);
  for (const [k, v] of Object.entries(state.cozy?.decor ?? {})) for (const at of decorCellsOf(k, v)) if (at.roofId === roofId) taken.add(`${at.x},${at.z}`);
  for (const list of Object.values(state.laid ?? {})) for (const k of list ?? []) taken.add(k);
  return taken;
}
