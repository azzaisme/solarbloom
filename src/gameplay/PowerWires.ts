import type { MachineData } from '../core/types';
import { POWER } from '../data/power';
import type { Sim } from './Sim';

/** A wire the player strung between two pieces on the grid: their machine ids, lower id first. */
export type Wire = readonly [string, string];

const idNum = (id: string) => Number(id.replace(/^\D+/, '')) || 0;
const ordered = (a: string, b: string): Wire => (idNum(a) < idNum(b) || (idNum(a) === idNum(b) && a < b) ? [a, b] : [b, a]);

/**
 * Wires placed by hand: pick one powered piece, then a second, and a wire runs between them. They come on top of the
 * grid's own joining (touching footprints, relay range): a wire is one more link, so two pieces it joins share a
 * network wherever they stand, up to `POWER.wire.reach` apart. Each costs `POWER.wire.cost` and gives it back when it
 * comes down, by hand or with either end. Saved in `state.power.wires` (optional: old saves load with none).
 */
export class PowerWires {
  constructor(private sim: Sim) {
    // a piece taken down takes its wires with it, and their cost comes back
    sim.bus.on('machine.removed', ({ machine }) => {
      const gone = this.of(machine.id);
      if (!gone.length) return;
      for (const w of gone) this.drop(w);
      sim.power.invalidate();
    });
  }

  /** Every wire, as stored. */
  all(): readonly Wire[] {
    return (this.sim.state.power?.wires ?? []) as Wire[];
  }

  /** The wires with one end on this piece. */
  of(id: string): Wire[] {
    return this.all().filter((w) => w[0] === id || w[1] === id);
  }

  /** The wire between two pieces, if there is one. */
  between(a: string, b: string): Wire | undefined {
    const [x, y] = ordered(a, b);
    return this.all().find((w) => w[0] === x && w[1] === y);
  }

  /** Can a wire end on this machine (it is on the grid: a panel, a battery, a relay, a charger, a machine that runs on power)? */
  wireable(m: MachineData | undefined): m is MachineData {
    if (!m || !this.sim.grid.isPlayable(m.roofId)) return false;
    const role = this.sim.power.roleOf(m);
    return !!role && !role.standalone && !role.poleOnly;
  }

  /** World-space distance between two pieces' centres (tiles), so a wire can reach a raised roof too. */
  distance(a: MachineData, b: MachineData): number {
    const c = (m: MachineData) => {
      const o = this.sim.grid.layer(m.roofId)?.origin ?? [0, 0, 0];
      return [o[0] + m.x + m.size / 2, o[2] + m.z + m.size / 2];
    };
    const [ax, az] = c(a);
    const [bx, bz] = c(b);
    return Math.hypot(ax - bx, az - bz);
  }

  /** Why a new wire from `a` to `b` can't go up (plain words for the player), or undefined when it can. */
  problem(a: MachineData | undefined, b: MachineData | undefined): string | undefined {
    if (!this.wireable(a) || !this.wireable(b)) return 'A wire joins things that make, store or use power';
    if (a.id === b.id) return 'Pick a second thing to join it to';
    if (this.distance(a, b) > POWER.wire.reach + 1e-9) return `Too far for one wire: it reaches ${POWER.wire.reach} squares`;
    if (!this.sim.inventory.canPay(POWER.wire.cost)) return 'You need a Wire: make one at the workbench from copper';
    return undefined;
  }

  /**
   * Picks the second end: a new wire between `a` and `b`, or, if they are wired already, that wire comes down.
   * Returns what happened, or a problem in plain words.
   */
  connect(a: MachineData, b: MachineData): { done: 'joined' | 'removed' } | { problem: string } {
    const was = this.between(a.id, b.id);
    if (was) {
      this.remove(was);
      return { done: 'removed' };
    }
    const why = this.problem(a, b);
    if (why) return { problem: why };
    this.sim.inventory.pay(POWER.wire.cost);
    const p = (this.sim.state.power ??= {});
    const list = (p.wires ??= []);
    list.push([...ordered(a.id, b.id)]);
    list.sort((x, y) => idNum(x[0]) - idNum(y[0]) || idNum(x[1]) - idNum(y[1]));
    this.sim.power.invalidate();
    return { done: 'joined' };
  }

  /** Takes a wire down; its cost comes back. True if it was there. */
  remove(w: Wire): boolean {
    if (!this.drop(w)) return false;
    this.sim.power.invalidate();
    return true;
  }

  /**
   * The wire nearest a point on a layer (tile coordinates), if one passes within `reach` tiles of it: what Remove aims
   * at between two pieces. Both ends must stand on that layer.
   */
  near(roofId: string, x: number, z: number, reach: number): Wire | undefined {
    let best: Wire | undefined;
    let bestD = reach;
    for (const w of this.all()) {
      const a = this.sim.machine(w[0]);
      const b = this.sim.machine(w[1]);
      if (!a || !b || a.roofId !== roofId || b.roofId !== roofId) continue;
      const ax = a.x + a.size / 2;
      const az = a.z + a.size / 2;
      const dx = b.x + b.size / 2 - ax;
      const dz = b.z + b.size / 2 - az;
      const L = dx * dx + dz * dz;
      const t = L > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
      if (d <= bestD) [best, bestD] = [w, d];
    }
    return best;
  }

  private drop(w: Wire): boolean {
    const list = this.sim.state.power?.wires;
    const i = list?.findIndex((q) => q[0] === w[0] && q[1] === w[1]) ?? -1;
    if (!list || i < 0) return false;
    list.splice(i, 1);
    if (!list.length) delete this.sim.state.power!.wires;
    this.sim.inventory.refund(POWER.wire.cost);
    return true;
  }
}
