import { hasRestored } from '../core/TilePack';
import type { TileData } from '../core/types';
import type { Sim } from './Sim';

const CHECK_SECONDS = 5;
const WILT_SECONDS = 120;
const DEATH_SECONDS = 240;

/** Upkeep for restored ground. Keep checking for rain and water even while the upkeep clock is still. */
export class DecaySystem {
  private restored = new Map<string, TileData>();
  private initialized = false;
  private lastCheck = 0;
  private lastUpkeep = 0;

  private get upkeepTime() {
    return this.sim.time - (this.sim.state.rest?.seatedSeconds ?? 0);
  }
  private cozy = false;
  /** Different front ends can pace a dry spell to the distance the player
   * travels. Keep the original cadence unless one opts in. */
  pace = { thirsty: 0, wilt: WILT_SECONDS, death: DEATH_SECONDS };
  caretaker?: (t: TileData) => boolean;

  constructor(private sim: Sim) {
    sim.grid.touchListeners.push((t) => this.track(t));
  }

  track(t: TileData) {
    if (t.ground === 'restored' && t.feature !== 'water' && !t.blocked) this.restored.set(t.id, t);
    else this.restored.delete(t.id);
  }

  private trackSaved() {
    const grid = this.sim.grid;
    // Untouched chunks stay lazy. Only chunks with restored tiles need to participate in upkeep.
    for (const [key, packed] of Object.entries(grid.pending)) {
      if (!hasRestored(packed)) continue;
      const [layer, cx, cz] = key.split('|');
      grid.chunkAt(layer, Number(cx), Number(cz));
    }
    this.initialized = true;
  }

  /** Cozy Mode (the setting): plants never wilt, and (#785) an unpruned fruit tree only looks shaggy. */
  get cozyMode(): boolean {
    return this.cozy;
  }

  setCozyMode(on: boolean) {
    if (on === this.cozy) return;
    this.cozy = on;
    if (!on) return;
    if (!this.initialized) this.trackSaved();
    for (const t of this.restored.values()) this.tend(t);
  }

  thirsty(t: TileData): boolean {
    return !this.cozy && this.dryFor(t, this.pace.thirsty);
  }

  wilting(t: TileData): boolean {
    return !this.cozy && this.dryFor(t, this.pace.wilt);
  }

  private dryFor(t: TileData, seconds: number): boolean {
    return t.drySince !== undefined && this.upkeepTime - t.drySince >= seconds;
  }

  irrigate(t: TileData): boolean {
    return this.dryFor(t, WILT_SECONDS / 2) && this.tend(t);
  }

  tend(t: TileData): boolean {
    if (t.drySince === undefined) return false;
    const changedLook = this.dryFor(t, this.pace.wilt);
    t.drySince = undefined;
    this.sim.grid.touch(t);
    if (changedLook) this.sim.bus.emit('tile.decayChanged', { tile: t });
    return true;
  }

  tick() {
    const { sim } = this;
    if (this.cozy || sim.fountain.tier === 0 || sim.time - this.lastCheck < CHECK_SECONDS) return;
    if (!this.initialized) this.trackSaved();
    const previous = this.lastUpkeep;
    const now = this.upkeepTime;
    this.lastUpkeep = now;
    this.lastCheck = sim.time;
    const raining = sim.weather.rain() > 0;
    for (const t of this.restored.values()) {
      if (!sim.grid.isPlayable(t.roofId) || t.occupantId || raining || this.caretaker?.(t) || sim.water.isWatered(t)) {
        this.tend(t);
        continue;
      }
      if (sim.rest.sitting) continue;
      if (t.drySince === undefined) {
        t.drySince = now;
        sim.grid.touch(t);
        continue;
      }
      if (now - t.drySince >= this.pace.death) {
        t.ground = 'polluted';
        t.pollution = 25;
        t.bloom = 0;
        t.plant = undefined;
        sim.trees?.lost(t);
        t.tr = undefined;
        t.lushUntil = undefined;
        t.lushAt = undefined;
        this.tend(t);
      } else if ((previous - t.drySince < this.pace.wilt && this.wilting(t))
        || (this.pace.thirsty > 0 && previous - t.drySince < this.pace.thirsty && this.thirsty(t))) {
        sim.bus.emit('tile.decayChanged', { tile: t });
      }
    }
  }
}
