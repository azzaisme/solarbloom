import { GROUND } from '../core/GameState';
import { bedLevel, canal, EAST, RIVER, WET } from '../core/IslandRiver';
import type { Sim } from './Sim';
import type { WaterBody } from './WaterSystem';

// Storage is in the same units as a pump draw. A body owns a fixed volume
// budget, including water in transit over its sill and under its bridge.
type Cell = {
  x: number;
  z: number;
  bed: number;
  capacity: number;
  volume: number;
  next?: Cell;
  right?: Cell;
  group: number;
  discharge: number;
};
export const JAM = { x: -3, z: 26, bank: -4 };
const key = (x: number, z: number) => z * 128 + x;
export const FLOW_STEP = 0.25;
const band = (c: Cell) => (c.volume <= WET * c.capacity ? 0 : 1 + Math.round((c.volume / c.capacity) * 5));

export class IslandFlow {
  private cells = new Map<number, Cell>();
  private rows: Cell[][] = [];
  private groups: Cell[][] = [[], [], []];
  private east: Cell[] = [];
  private published = [0, 0, 0];
  private source: Cell;
  private spill: Cell;
  revision = 0;
  /** Volumes from the most recent update, for conservation checks. */
  sea = 0;
  overflow = 0;
  constructor(
    readonly bodies: WaterBody[],
    levels: number[],
    saved?: number[],
  ) {
    const add = (x: number, z: number, group: number, bed: number, weight = 1) => {
      const cell: Cell = { x, z, group, bed, capacity: weight, volume: 0, discharge: 0 };
      this.groups[group].push(cell);
      this.cells.set(key(x, z), cell);
      return cell;
    };
    for (let z = RIVER.spring; z < RIVER.mouth; z++) {
      const row: Cell[] = [];
      for (let x = -5; x <= 1; x++) {
        if (z < RIVER.lip ? x !== -3 : !canal(x, z)) continue;
        // The broad tidal shallows below the freshwater outlet hold
        // only a thin film. They draw from the same lower basin.
        const c = add(x, z, z < RIVER.lockExit ? 0 : 1, bedLevel(z), z >= 44 ? 0.24 : 1);
        const north = this.at(x, z - 1),
          west = this.at(x - 1, z);
        if (north) north.next = c;
        if (west) west.right = c;
        row.push(c);
      }
      this.rows.push(row);
    }
    this.source = this.rows[0][0];
    // One terminal storage node represents the entire eastern pond.
    for (let x = EAST.first; x <= EAST.lip; x++)
      this.east.push(add(x, EAST.z, 2, x === EAST.lip ? 0 : 2, x === EAST.lip ? 36 : 1));
    this.spill = this.east[0];
    // Reject a truncated snapshot as a whole. Body levels are also
    // stored, and provide the migration path for older island saves.
    if (saved?.length !== this.cells.size) saved = undefined;
    let index = 0;
    for (const [g, group] of this.groups.entries()) {
      const scale = bodies[g].capacity / group.reduce((n, c) => n + c.capacity, 0);
      for (const c of group) {
        c.capacity *= scale;
        const amount = saved?.[index++];
        c.volume =
          amount !== undefined && Number.isFinite(amount)
            ? Math.max(0, Math.min(c.capacity, amount))
            : levels[g] * c.capacity;
      }
      this.published[g] = this.total(g) / bodies[g].capacity;
      this.sync(g, levels[g]);
    }
  }
  at(x: number, z: number) {
    if (x < -5 || x > EAST.lip) return;
    return this.cells.get(key(x, z));
  }
  depth(x: number, z: number) {
    const c = this.at(x, z);
    return c ? c.volume / c.capacity : 0;
  }
  total(group: number) {
    return this.groups[group].reduce((n, c) => n + c.volume, 0);
  }
  snapshot() {
    return this.groups.flatMap((group) => group.map((c) => c.volume));
  }
  // Pump withdrawals preserve relative depths. A direct refill occupies
  // free space proportionally. Neither operation adds another source.
  sync(g: number, level: number) {
    const old = this.published[g];
    if (Math.abs(old - level) < 1e-10) return;
    for (const c of this.groups[g]) {
      if (level <= old) c.volume *= level / old;
      else c.volume += ((c.capacity - c.volume) * (level - old)) / (1 - old);
    }
    this.published[g] = level;
    this.revision++;
  }
  get front() {
    for (let i = this.rows.length - 1; i >= 0; i--) {
      const row = this.rows[i];
      if (row.some((c) => c.volume > WET * c.capacity))
        return i === this.rows.length - 1 ? RIVER.mouth : i + RIVER.spring;
    }
    return -1;
  }
  get springFront() {
    for (let z = RIVER.spring; z <= RIVER.lip; z++)
      if (this.depth(-3, z) <= WET) return z - 1;
    return RIVER.lip;
  }
  get eastFront() {
    for (let i = this.east.length - 1; i >= 0; i--)
      if (this.east[i].volume > WET * this.east[i].capacity) return EAST.first + i;
    return -1;
  }
  // A weir retains a pool behind the crest. Below the crest only a
  // neighbour with a lower surface can take water sideways.
  private transfer(a: Cell, b: Cell, amount: number) {
    const moved = Math.min(a.volume, Math.max(0, amount));
    a.volume -= moved;
    b.volume += moved;
    return moved;
  }
  private pour(a: Cell, b: Cell) {
    if (b.bed > a.bed) return;
    const head = a.volume / a.capacity;
    const threshold = a.bed > b.bed ? 0.61 : Math.max(0.72, b.volume / b.capacity - 0.16);
    const q = Math.max(0, head - threshold) * a.capacity;
    a.discharge += this.transfer(a, b, q);
  }
  private balance(a: Cell, b: Cell) {
    const diff = a.volume / a.capacity - b.volume / b.capacity;
    const amount = 0.48 * Math.abs(diff) * Math.min(a.capacity, b.capacity);
    if (diff > 0) this.transfer(a, b, amount);
    else this.transfer(b, a, amount);
  }
  private cap(c: Cell) {
    const excess = Math.max(0, c.volume - c.capacity);
    c.volume -= excess;
    return excess;
  }
  // Solve downstream faces in reverse order so a wave can travel at
  // most one row per step. Excess above a full cell displaces water
  // forward; at a closed lock it backs up into available upstream space.
  private step(west: number, east: number, locked: boolean, jam: boolean) {
    this.source.volume += west;
    this.spill.volume += east;
    for (let i = this.east.length - 2; i >= 0; i--) this.pour(this.east[i], this.east[i + 1]);
    for (let i = 0; i < this.east.length - 1; i++) this.east[i + 1].volume += this.cap(this.east[i]);
    this.overflow += this.cap(this.east[this.east.length - 1]);
    const stop = (c: Cell) => (locked && c.z === RIVER.lock - 1) || (jam && c.x === JAM.x && c.z === JAM.z);
    for (let i = this.rows.length - 1; i >= 0; i--) {
      const row = this.rows[i];
      for (const c of row) if (c.right) this.balance(c, c.right);
      for (const c of row) if (c.next && !stop(c)) this.pour(c, c.next);
    }
    let backup = 0;
    for (const row of this.rows) {
      for (const c of row) {
        const excess = this.cap(c);
        if (!excess) continue;
        if (c.z === RIVER.mouth - 1) {
          this.sea += excess;
          continue;
        }
        const exit = c.next && !stop(c) ? c : row.find((other) => other.next && !stop(other));
        if (exit?.next) {
          exit.next.volume += excess;
          exit.discharge += excess;
        } else backup += excess;
      }
    }
    if (backup > 0) {
      for (const row of this.rows)
        for (const c of row) {
          if (c.z >= RIVER.lock) break;
          const put = Math.min(backup, c.capacity - c.volume);
          c.volume += put;
          backup -= put;
        }
      this.overflow += backup;
    }
  }
  advance(seconds: number, west: number, east: number, locked: boolean, jam: boolean) {
    if (seconds <= 0) return this.published;
    this.sea = this.overflow = 0;
    const previous = this.groups.flatMap((group) => group.map((c) => band(c)));
    for (const c of this.cells.values()) c.discharge = 0;
    // Limit catch-up work to a minute of substeps. Longer offline
    // updates still route the entire budget, with coarser timing.
    const steps = Math.max(1, Math.min(240, Math.ceil(seconds / FLOW_STEP)));
    for (let i = 0; i < steps; i++) this.step(west / steps, east / steps, locked, jam);
    let i = 0,
      changed = false;
    for (const [g, group] of this.groups.entries()) {
      for (const c of group) {
        if (previous[i++] !== band(c)) changed = true;
        c.discharge /= seconds;
      }
      this.published[g] = this.total(g) / this.bodies[g].capacity;
    }
    if (changed) this.revision++;
    return this.published;
  }
}

export function jammed(sim: Sim) {
  return sim.grid.get(GROUND, JAM.bank, JAM.z)?.ground !== 'restored';
}
