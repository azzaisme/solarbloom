import { hitsParkFence } from '../core/ParkFence';
import { decorKeyOf, parseDecorValue } from '../core/Decor';
import { GROUND } from '../core/GameState';
import { DECOR_OPTION } from '../data/cozy';
import { LANDING } from '../data/oldcity';
import { canStep, connected } from '../core/Height';
import { mainlandClosedAt } from '../core/Mainland';
import { Cozy } from './Cozy';
import type { Sim } from './Sim';

/**
 * Bloombot (#234, G.2): where bloombot may stand and how it moves. Pure rules, no rendering, so tests can
 * drive it. Positions are in a layer's cell units (cell x covers [x, x + 1)); `facing` is radians with
 * 0 = +z and π/2 = +x, so the direction is (sin f, cos f).
 *
 * Nothing here changes the simulation: bloombot's pose is presentation plus a save field, and every action
 * it takes goes through the same Sim calls the cursor used (docs/BLOOMBOT_EPIC.md §9).
 */
export interface BotPose {
  roofId: string;
  x: number;
  z: number;
  facing: number;
}

export const BOT = {
  /** collision radius, cells */
  radius: 0.26,
  /** speeds, cells per second */
  walk: 2.6,
  sprint: 4.6,
  /** speed factor in water (canals, ponds) */
  wade: 0.6,
  /** how fast facing turns toward the move direction (per second, exponential) */
  turn: 16,
  /** A* gives up after expanding this many cells */
  maxSearch: 9000,
  /**
   * #644: how far the goal card looks for somewhere bloombot can walk to (Show me where): it floods out from bloombot
   * over at most this many cells, and no further than this many tiles of walking
   */
  goalSearch: 9000,
  goalCost: 220,
} as const;

/** The 8 neighbour steps, cardinal first. */
const STEPS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export class Walker {
  constructor(private sim: Sim) {
    // The same plot rules apply to the player, Keeper paths and guide searches,
    // including saved poses checked before the game has created any visuals.
    const cozy = new Cozy(sim);
    this.solid = (layer, x, z) => cozy.solidAt(layer, x, z);
  }

  /** E19 (#235): extra solid cells the game knows about (a chosen solid plot option). */
  solid?: (roofId: string, cx: number, cz: number) => boolean;

  /** Can bloombot stand in this cell? Revealed ground, dead or restored; not fog, obstacles, machines or landmarks. */
  walkable(roofId: string, cx: number, cz: number): boolean {
    const g = this.sim.grid;
    if (roofId === GROUND) {
      // island release: the causeway and the mainland wait for a future update (bloombot turns back, see BotController)
      if (mainlandClosedAt(cx, cz)) return false;
      if (this.sim.areas.fog(this.sim.areas.map.areaOfCell(cx, cz)) === 'hidden') return false;
    } else if (!g.isPlayable(roofId) || !g.inBounds(roofId, cx, cz)) return false;
    const t = g.get(roofId, cx, cz);
    if (!t || t.blocked) return false;
    // E21.5: a deep-water gate (a canal, the basin's moat) is only crossed with Hover
    if (t.feature === 'water' && t.prop?.startsWith('gate:') && !this.sim.state.salvage?.abilities.includes('hover') && !this.sim.gates.isOpen(t.prop.slice(5))) return false;
    // E19.2: a flat decoration (a flower patch, stepping stones) occupies its tile but can be walked over.
    if (t.occupantId && !this.flatDecor(t.occupantId)) return false;
    if (this.solid?.(roofId, cx, cz)) return false;
    // An obstacle cleared to open a way in keeps its 'obstacle' feature but is no longer blocked.
    return t.feature !== 'building';
  }

  private flatDecor(occupantId: string): boolean {
    const key = decorKeyOf(occupantId);
    const v = key && this.sim.state.cozy?.decor?.[key];
    return !!v && DECOR_OPTION[parseDecorValue(v).kind]?.solid === false;
  }

  /** Does a bloombot-sized circle at (x, z) touch only walkable cells (E21.24: on its own terrace)? */
  fits(roofId: string, x: number, z: number, r: number = BOT.radius): boolean {
    if (roofId === GROUND && hitsParkFence(x, z, r)) return false;
    const terraced = this.sim.grid.terraced(roofId);
    const house = this.walled(roofId);
    const edged = this.edged(roofId);
    const ox = Math.floor(x);
    const oz = Math.floor(z);
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++)
      for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) {
        if (!this.walkable(roofId, cx, cz)) return false;
        if (terraced && !connected(ox, oz, cx, cz, this.sim.areas.map.gen)) return false;
        if (house && !this.sim.house.connected(ox, oz, cx, cz)) return false;
        // #920: edging two courses high is a wall Bloombot can't reach across (one course it steps over)
        if (edged && !this.sim.edging.connected(ox, oz, cx, cz)) return false;
      }
    return true;
  }

  /** #860: is this layer the house's inside, with walls between its rooms? */
  private walled(roofId: string): boolean {
    return roofId !== GROUND && !!this.sim.house?.isInside(roofId) && this.sim.house.walls().length > 0;
  }

  /** #920: is there edging on this layer that Bloombot can't step over (two courses high)? */
  private edged(roofId: string): boolean {
    return roofId === GROUND && !!this.sim.edging?.anyWalls;
  }

  /**
   * E21.24: may bloombot move from one cell to a touching one (a cliff edge blocks both ways; #860: so does a wall;
   * #920: so does edging two courses high)?
   */
  stepOk(roofId: string, ax: number, az: number, bx: number, bz: number): boolean {
    if (this.walled(roofId) && !this.sim.house.connected(ax, az, bx, bz)) return false;
    if (this.edged(roofId) && !this.sim.edging.connected(ax, az, bx, bz)) return false;
    return !this.sim.grid.terraced(roofId) || connected(ax, az, bx, bz, this.sim.areas.map.gen);
  }

  /** One cardinal edge in a route search. A renderer with additional
   * walkable levels can apply the same restrictions as its movement code.
   * It may only depend on the land, because `land` remembers the answer. */
  protected terraceStep(ax: number, az: number, bx: number, bz: number): boolean {
    return canStep(ax, az, bx, bz, this.sim.areas.map.gen);
  }

  /**
   * What the land itself allows out of a ground cell, one bit each: the four side steps over cliff edges, then all
   * eight steps past the park's fence. The land never changes, so each kind of walker works a cell out once.
   */
  private land(x: number, z: number): number {
    const k = cellKey(x, z);
    const known = landOf(this.constructor, this.sim.areas.map.gen);
    let bits = known.get(k);
    if (bits === undefined) {
      bits = 0;
      for (let i = 0; i < 8; i++) {
        const [dx, dz] = STEPS[i];
        if (i < 4 && this.terraceStep(x, z, x + dx, z + dz)) bits |= 1 << i;
        if (!hitsParkFence(x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5, BOT.radius)) bits |= 16 << i;
      }
      known.set(k, bits);
    }
    return bits;
  }

  /**
   * The steps a search may take out of a cell, one bit per entry of STEPS: onto walkable cells, over cliff edges'
   * steps on a terrace (#860: and never through the house's walls), a diagonal only when all four of its side steps
   * are open. It asks about each cell once and remembers the answer, so it is only good until something is built,
   * cleared or opened.
   */
  steps(roofId: string): Steps {
    const ground = roofId === GROUND;
    const terraced = this.sim.grid.terraced(roofId);
    const house = this.walled(roofId);
    const edged = this.edged(roofId);
    const seen = new Map<number, boolean>();
    const known = new Map<number, number>();
    const stand = (x: number, z: number) => {
      const k = cellKey(x, z);
      let ok = seen.get(k);
      if (ok === undefined) seen.set(k, (ok = this.walkable(roofId, x, z)));
      return ok;
    };
    const side = (x: number, z: number, i: number) => {
      if (terraced && !(this.land(x, z) & (1 << i))) return false;
      if (!house && !edged) return true;
      const [dx, dz] = STEPS[i];
      return (!house || !this.sim.house.wallBetween(x, z, x + dx, z + dz)) && (!edged || !this.sim.edging.blocks(x, z, x + dx, z + dz));
    };
    return (x, z) => {
      const k = cellKey(x, z);
      const before = known.get(k);
      if (before !== undefined) return before;
      const land = ground ? this.land(x, z) : 0xfff;
      let near = 0;
      if (stand(x + 1, z) && side(x, z, 0)) near |= 1;
      if (stand(x - 1, z) && side(x, z, 1)) near |= 2;
      if (stand(x, z + 1) && side(x, z, 2)) near |= 4;
      if (stand(x, z - 1) && side(x, z, 3)) near |= 8;
      let open = near;
      for (let i = 4; i < 8; i++) {
        const a = i < 6 ? 0 : 1;
        const b = i & 1 ? 3 : 2;
        if (!(near & (1 << a)) || !(near & (1 << b))) continue;
        const [dx, dz] = STEPS[i];
        if (stand(x + dx, z + dz) && side(x + dx, z, b) && side(x, z + dz, a)) open |= 1 << i;
      }
      open &= land >> 4;
      known.set(k, open);
      return open;
    };
  }

  /** In water (bloombot wades: slower, with a splash)? */
  wading(p: BotPose): boolean {
    return this.sim.grid.get(p.roofId, Math.floor(p.x), Math.floor(p.z))?.feature === 'water';
  }

  /**
   * Moves by (dx, dz), sliding along walls: the whole step if it fits, else each axis on its own. Steps longer
   * than a third of a cell are split so a fast frame can't tunnel through a one-cell obstacle. Returns the
   * distance actually moved.
   */
  move(p: BotPose, dx: number, dz: number): number {
    const len = Math.hypot(dx, dz);
    if (len < 1e-9) return 0;
    const n = Math.ceil(len / 0.3);
    const sx = dx / n;
    const sz = dz / n;
    const x0 = p.x;
    const z0 = p.z;
    const ok = (x: number, z: number) => this.fits(p.roofId, x, z) && this.stepOk(p.roofId, Math.floor(p.x), Math.floor(p.z), Math.floor(x), Math.floor(z));
    // Keep the clear part of a blocked step. Dropping it entirely leaves a
    // frame-rate-dependent gap of up to 0.3 cells, even on a straight approach.
    const slide = (x: number, z: number) => {
      if (!x && !z) return;
      let free = 1;
      if (!ok(p.x + x, p.z + z)) {
        free = 0;
        let blocked = 1;
        for (let j = 0; j < 8; j++) {
          const mid = (free + blocked) / 2;
          if (ok(p.x + x * mid, p.z + z * mid)) free = mid;
          else blocked = mid;
        }
      }
      p.x += x * free;
      p.z += z * free;
    };
    for (let i = 0; i < n; i++) {
      if (ok(p.x + sx, p.z + sz)) {
        p.x += sx;
        p.z += sz;
      } else {
        const px = p.x, pz = p.z;
        slide(sx, 0);
        slide(0, sz);
        if (px === p.x && pz === p.z) break;
      }
    }
    return Math.hypot(p.x - x0, p.z - z0);
  }

  /**
   * The cell bloombot acts on (Interact, Pulse): the first cell a ray from where bloombot really stands, along its
   * facing, enters. Depth decides, not the facing rounded to 8 ways: standing near a cell's edge, the cell right in
   * front of bloombot's face wins over a diagonal one further off. When the ray leaves through (nearly) a corner,
   * within `Walker.CORNER` tiles of travel, it's the diagonal cell.
   */
  front(p: BotPose): { x: number; z: number } {
    const s = Math.sin(p.facing);
    const c = Math.cos(p.facing);
    const cx = Math.floor(p.x);
    const cz = Math.floor(p.z);
    // how far along the ray it crosses into the next column (x) and the next row (z)
    const tx = Math.abs(s) < 1e-9 ? Infinity : (s > 0 ? cx + 1 - p.x : p.x - cx) / Math.abs(s);
    const tz = Math.abs(c) < 1e-9 ? Infinity : (c > 0 ? cz + 1 - p.z : p.z - cz) / Math.abs(c);
    const dx = Math.sign(s);
    const dz = Math.sign(c);
    if (Math.abs(tx - tz) <= Walker.CORNER) return { x: cx + dx, z: cz + dz };
    return tx < tz ? { x: cx + dx, z: cz } : { x: cx, z: cz + dz };
  }

  /** Ray crossings this close together (in tiles) count as leaving through the corner: the diagonal cell. */
  static CORNER = 0.12;

  /**
   * Puts bloombot somewhere legal: where it is if that fits, else the nearest walkable cell centre (searching
   * outward ring by ring). Returns false only when nothing within `maxR` is walkable.
   */
  settle(p: BotPose, maxR = 40): boolean {
    if (this.fits(p.roofId, p.x, p.z)) return true;
    const cx = Math.floor(p.x);
    const cz = Math.floor(p.z);
    for (let r = 0; r <= maxR; r++) {
      let best: [number, number] | undefined;
      let bestD = Infinity;
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (!this.walkable(p.roofId, cx + dx, cz + dz)) continue;
          const d = Math.hypot(cx + dx + 0.5 - p.x, cz + dz + 0.5 - p.z);
          if (d < bestD) {
            bestD = d;
            best = [cx + dx, cz + dz];
          }
        }
      if (best) {
        p.x = best[0] + 0.5;
        p.z = best[1] + 0.5;
        return true;
      }
    }
    return false;
  }

  /**
   * A* over walkable cells from bloombot's cell to the nearest cell that `goal` accepts. Diagonals don't cut
   * corners. Returns cell centres to walk through (excluding the start), [] when already there, or undefined
   * when no path exists within the search budget.
   */
  path(roofId: string, fx: number, fz: number, goal: (x: number, z: number) => boolean, hint: { x: number; z: number }): { x: number; z: number }[] | undefined {
    const r = this.search(roofId, fx, fz, goal, hint, BOT.maxSearch);
    return r.reached ? r.path : undefined;
  }

  /**
   * #632: like `path`, but when there is no way to a goal cell (or the budget runs out) it still returns the way to
   * the cell it reached that lies closest to `hint`, with `reached` false. Show me where's trail leads there.
   */
  pathOrNearest(roofId: string, fx: number, fz: number, goal: (x: number, z: number) => boolean, hint: { x: number; z: number }, budget: number = BOT.maxSearch): { path: { x: number; z: number }[]; reached: boolean } {
    return this.search(roofId, fx, fz, goal, hint, budget);
  }

  /**
   * #644: how far bloombot would walk to each cell it can reach from (fx, fz): a flood over walkable cells, with the
   * same steps as `path` (no corner cutting, no cliff edges). Stops after `budget` cells or past `maxCost` tiles.
   * Keys are `x,z`.
   */
  costsFrom(roofId: string, fx: number, fz: number, budget: number = BOT.goalSearch, maxCost: number = BOT.goalCost): Map<string, number> {
    const flood = new Flood(this.steps(roofId), Math.floor(fx), Math.floor(fz), budget, maxCost);
    const out = new Map<string, number>();
    for (let c = flood.next(); c; c = flood.next()) out.set(`${c.x},${c.z}`, c.cost);
    return out;
  }

  private search(roofId: string, fx: number, fz: number, goal: (x: number, z: number) => boolean, hint: { x: number; z: number }, budget: number): { path: { x: number; z: number }[]; reached: boolean } {
    const sx = Math.floor(fx);
    const sz = Math.floor(fz);
    if (goal(sx, sz)) return { path: [], reached: true };
    const start = cellKey(sx, sz);
    const h = (x: number, z: number) => {
      const ax = Math.abs(x - hint.x);
      const az = Math.abs(z - hint.z);
      return Math.max(ax, az) + (Math.SQRT2 - 1) * Math.min(ax, az);
    };
    const g = new Map<number, number>([[start, 0]]);
    const from = new Map<number, number>();
    const heap = new MinHeap<number>();
    heap.push(h(sx, sz), start);
    const closed = new Set<number>();
    const steps = this.steps(roofId);
    const back = (end: number) => {
      const out: { x: number; z: number }[] = [];
      let c: number | undefined = end;
      while (c !== undefined && c !== start) {
        out.push({ x: cellX(c) + 0.5, z: cellZ(c) + 0.5 });
        c = from.get(c);
      }
      return out.reverse();
    };
    // the closest cell to the hint seen so far (straight-line distance), for when the goal can't be reached
    let best = start;
    let bestD = Math.hypot(sx - hint.x, sz - hint.z);
    let expanded = 0;
    while (heap.size) {
      const k = heap.pop()!;
      if (closed.has(k)) continue;
      closed.add(k);
      const x = cellX(k);
      const z = cellZ(k);
      if (goal(x, z)) return { path: back(k), reached: true };
      const d = Math.hypot(x - hint.x, z - hint.z);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
      if (++expanded > budget) break;
      const gk = g.get(k)!;
      const open = steps(x, z);
      for (let i = 0; i < 8; i++) {
        if (!(open & (1 << i))) continue;
        const [dx, dz] = STEPS[i];
        const nx = x + dx;
        const nz = z + dz;
        const nk = cellKey(nx, nz);
        const ng = gk + (dx && dz ? Math.SQRT2 : 1);
        if (ng >= (g.get(nk) ?? Infinity)) continue;
        g.set(nk, ng);
        from.set(nk, k);
        heap.push(ng + h(nx, nz), nk);
      }
    }
    return { path: back(best), reached: false };
  }
}

/** Which of STEPS are open out of a cell, one bit each. */
export type Steps = (x: number, z: number) => number;

/** How far each cell lies from where bloombot stands, nearest first, worked out only as far as it's asked. */
export class Flood {
  private costs = new Map<number, number>();
  private done = new Map<number, number>();
  private heap = new MinHeap<number>();
  constructor(private steps: Steps, x: number, z: number, private budget: number = BOT.goalSearch, private maxCost: number = BOT.goalCost) {
    this.costs.set(cellKey(x, z), 0);
    this.heap.push(0, cellKey(x, z));
  }

  /** The distance to a cell the flood has already reached. */
  at(x: number, z: number): number | undefined {
    return this.done.get(cellKey(x, z));
  }

  /** Goes through the cells nearest first, until `visit` says that's enough. */
  each(visit: (x: number, z: number, cost: number) => boolean): void {
    for (const [k, cost] of this.done) if (visit(cellX(k), cellZ(k), cost)) return;
    for (let n = this.next(); n; n = this.next()) if (visit(n.x, n.z, n.cost)) return;
  }

  /** How far the nearest cell still to come lies, at least. */
  get reach(): number {
    return this.heap.least;
  }

  /** The next nearest cell, or undefined when there's nowhere left to go. */
  next(): { x: number; z: number; cost: number } | undefined {
    const { costs, done, heap } = this;
    while (heap.size && done.size < this.budget) {
      const k = heap.pop()!;
      if (done.has(k)) continue;
      const cost = costs.get(k)!;
      const x = cellX(k);
      const z = cellZ(k);
      done.set(k, cost);
      const open = this.steps(x, z);
      for (let i = 0; i < 8; i++) {
        if (!(open & (1 << i))) continue;
        const nk = cellKey(x + STEPS[i][0], z + STEPS[i][1]);
        const ng = cost + (i > 3 ? Math.SQRT2 : 1);
        if (ng > this.maxCost || ng >= (costs.get(nk) ?? Infinity)) continue;
        costs.set(nk, ng);
        heap.push(ng, nk);
      }
      return { x, z, cost };
    }
    return undefined;
  }
}

/** A cell as one whole number (the island and the mainland lie well inside 2048 cells of the park). */
export const cellKey = (x: number, z: number) => ((x + 2048) << 12) | (z + 2048);
const cellX = (k: number) => (k >> 12) - 2048;
const cellZ = (k: number) => (k & 4095) - 2048;

const lands = new Map<unknown, Map<number | undefined, Map<number, number>>>();
function landOf(kind: unknown, gen: number | undefined): Map<number, number> {
  let byGen = lands.get(kind);
  if (!byGen) lands.set(kind, (byGen = new Map()));
  let cells = byGen.get(gen);
  if (!cells) byGen.set(gen, (cells = new Map()));
  return cells;
}

/** A small binary min-heap keyed by number. */
class MinHeap<T> {
  private keys: number[] = [];
  private vals: T[] = [];
  get size() {
    return this.keys.length;
  }
  /** The smallest key waiting. */
  get least() {
    return this.keys[0] ?? Infinity;
  }
  push(k: number, v: T) {
    const ks = this.keys;
    const vs = this.vals;
    let i = ks.length;
    ks.push(k);
    vs.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (ks[p] <= k) break;
      ks[i] = ks[p];
      vs[i] = vs[p];
      i = p;
    }
    ks[i] = k;
    vs[i] = v;
  }
  pop(): T | undefined {
    const ks = this.keys;
    const vs = this.vals;
    if (!ks.length) return undefined;
    const top = vs[0];
    const k = ks.pop()!;
    const v = vs.pop()!;
    if (ks.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= ks.length) break;
        const c = l + 1 < ks.length && ks[l + 1] < ks[l] ? l + 1 : l;
        if (ks[c] >= k) break;
        ks[i] = ks[c];
        vs[i] = vs[c];
        i = c;
      }
      ks[i] = k;
      vs[i] = v;
    }
    return top;
  }
}

/** Where a new game puts bloombot: the Landing (E21.26). */
export function spawnPose(sim: Sim, walker: Walker): BotPose {
  // E21.26: a new game starts at the Landing, the jetty on Saltwind Beach below the park's south steps
  void sim;
  const q: BotPose = { roofId: GROUND, x: LANDING.spawn[0], z: LANDING.spawn[1], facing: LANDING.facing };
  walker.settle(q);
  return q;
}
