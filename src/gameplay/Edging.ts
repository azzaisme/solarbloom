import { GROUND } from '../core/GameState';
import { canStep } from '../core/Height';
import { onJetty } from '../core/OldCityLayout';
import type { MaterialId, TileData } from '../core/types';
import { EDGING_COST, EDGING_LOOK, EDGING_MATERIALS, EDGING_STEP, EDGING_WORD, type EdgingHeight, type EdgingMaterial } from '../data/edging';
import { MATERIALS } from '../data/salvage';
import { cost, paidFor, squaresFor } from './GroundCost';
import type { MaterialCost } from '../data/salvage';
import { KEEPERS } from '../data/oldcity';
import type { Sim } from './Sim';

/**
 * An edge between two squares, by the grid corner it starts at: `h` runs along x from corner (x, z) to (x + 1, z),
 * between square (x, z − 1) and square (x, z); `v` runs along z from corner (x, z) to (x, z + 1), between square
 * (x − 1, z) and square (x, z).
 */
export interface Edge {
  dir: 'h' | 'v';
  x: number;
  z: number;
}

/** A grid corner (where edges meet). */
export interface Corner {
  x: number;
  z: number;
}

/** What stands on one edge. */
export interface EdgingPiece {
  mat: EdgingMaterial;
  h: EdgingHeight;
}

export const edgeKey = (e: Edge) => `${e.dir}${e.x},${e.z}`;
export function parseEdge(k: string): Edge {
  const [x, z] = k.slice(1).split(',').map(Number);
  return { dir: k[0] === 'h' ? 'h' : 'v', x, z };
}
/** The two squares an edge lies between. */
export function edgeCells(e: Edge): [{ x: number; z: number }, { x: number; z: number }] {
  return e.dir === 'h' ? [{ x: e.x, z: e.z - 1 }, { x: e.x, z: e.z }] : [{ x: e.x - 1, z: e.z }, { x: e.x, z: e.z }];
}
/** The edge between two squares side by side (undefined when they don't touch along a side). */
export function edgeBetween(ax: number, az: number, bx: number, bz: number): Edge | undefined {
  if (az === bz && Math.abs(ax - bx) === 1) return { dir: 'v', x: Math.max(ax, bx), z: az };
  if (ax === bx && Math.abs(az - bz) === 1) return { dir: 'h', x: ax, z: Math.max(az, bz) };
  return undefined;
}
/** The two corners an edge runs between. */
export function edgeEnds(e: Edge): [Corner, Corner] {
  return e.dir === 'h' ? [{ x: e.x, z: e.z }, { x: e.x + 1, z: e.z }] : [{ x: e.x, z: e.z }, { x: e.x, z: e.z + 1 }];
}
/** The (up to four) edges that meet at a corner. */
export function cornerEdges(c: Corner): Edge[] {
  return [
    { dir: 'h', x: c.x - 1, z: c.z },
    { dir: 'h', x: c.x, z: c.z },
    { dir: 'v', x: c.x, z: c.z - 1 },
    { dir: 'v', x: c.x, z: c.z },
  ];
}

/**
 * The edge nearest a point on the ground (cell units): the side of its square it is closest to. A point right in the
 * middle of a square (a pad aiming at the square in front, with no cursor) takes the side nearest `toward`
 * (Bloombot), so the edge between Bloombot and that square.
 */
export function edgeNear(px: number, pz: number, toward?: { x: number; z: number }): Edge {
  const cx = Math.floor(px);
  const cz = Math.floor(pz);
  const sides: [Edge, number, number, number][] = [
    [{ dir: 'v', x: cx, z: cz }, px - cx, cx, cz + 0.5],
    [{ dir: 'v', x: cx + 1, z: cz }, cx + 1 - px, cx + 1, cz + 0.5],
    [{ dir: 'h', x: cx, z: cz }, pz - cz, cx + 0.5, cz],
    [{ dir: 'h', x: cx, z: cz + 1 }, cz + 1 - pz, cx + 0.5, cz + 1],
  ];
  let best = sides[0];
  for (const s of sides) {
    const tie = Math.abs(s[1] - best[1]) < 0.02;
    if (s[1] < best[1] - 0.02 || (tie && toward && Math.hypot(s[2] - toward.x, s[3] - toward.z) < Math.hypot(best[2] - toward.x, best[3] - toward.z))) best = s;
  }
  return best[0];
}

/** The grid corner nearest a point. */
export const cornerNear = (px: number, pz: number): Corner => ({ x: Math.round(px), z: Math.round(pz) });

/** The most edges one drag lays. */
export const EDGE_DRAG_MAX = 240;

/**
 * The edges a drag covers, between the corners it began and ended nearest to. A run (`line`): straight along a grid
 * line, or with one corner, the longer side first (as a path's run). A loop (`fill`): the whole outline of the
 * rectangle between the two corners, a closed bed (a single row or column is just the run). Both start at the first
 * corner and never repeat an edge.
 */
export function dragEdges(shape: 'line' | 'fill', a: Corner, b: Corner, max = EDGE_DRAG_MAX): Edge[] {
  const out: Edge[] = [];
  const walk = (from: Corner, to: Corner) => {
    // along x then z from one corner to the next on the same line
    const sx = Math.sign(to.x - from.x);
    const sz = Math.sign(to.z - from.z);
    for (let x = from.x; x !== to.x; x += sx) out.push({ dir: 'h', x: sx > 0 ? x : x - 1, z: from.z });
    for (let z = from.z; z !== to.z; z += sz) out.push({ dir: 'v', x: from.x, z: sz > 0 ? z : z - 1 });
  };
  const dx = Math.abs(b.x - a.x);
  const dz = Math.abs(b.z - a.z);
  if (shape === 'fill' && dx && dz) {
    walk(a, { x: b.x, z: a.z });
    walk({ x: b.x, z: a.z }, b);
    walk(b, { x: a.x, z: b.z });
    walk({ x: a.x, z: b.z }, a);
  } else if (dx >= dz) {
    walk(a, { x: b.x, z: a.z });
    walk({ x: b.x, z: a.z }, b);
  } else {
    walk(a, { x: a.x, z: b.z });
    walk({ x: a.x, z: b.z }, b);
  }
  return out.length > max ? out.slice(0, max) : out;
}

/** The most squares a raised bed may hold (a patch bigger than this isn't closed in: it is open ground). */
export const BED_MAX = 400;
/** How far the soil in a raised bed sits below the top of its edging (world units). */
export const BED_INSET = 0.025;

/** A patch of ground squares closed off from the rest (or not: `open`), and the raised-bed height of its soil. */
interface Region {
  open: boolean;
  /** the soil's height in a closed patch (just under its lowest rim edging) */
  rim: number;
  cells: Set<string>;
}

const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Edging laid on one edge, or why not: 'skip' when there's nothing to do (it's already as high). */
export type EdgeCheck = undefined | 'skip' | string;

/** A saved list's name: a material and how many courses ("brick1", "stone2"). */
export type EdgingListKey = `${EdgingMaterial}${EdgingHeight}`;

/**
 * #920: edging Bloombot lays along the edges of squares in build mode: brick, timber or stone, one or two courses
 * high. It sits on the line between two squares, not on either of them, so the squares beside it stay free for paths,
 * soil, machines and Bloombot. Laying over a course of the same material adds the second course; picking it up takes
 * the top course off.
 *
 * It costs its own material (EDGING_COST), by #925's shared rule (GroundCost `cost`): what is paid for a material is
 * always one item for every `per` course lengths of it laid, rounded up, so laying charges an item each time the total
 * passes a multiple of `per` and picking up gives one back each time it drops below one. Nothing extra is saved for
 * it, and the give-back is exact. Paying and giving back go through `sim.groundCost.settle` (all or nothing; the pack,
 * crates close by, then the store). Edging lengths are counted on their own, apart from ground squares of the same
 * item.
 *
 * Bloombot steps over one course and is stopped by two (EDGING_STEP; the Walker asks `blocks`).
 *
 * Saved sparsely as sorted edge lists by material and height (`state.edging`, absent when nothing is laid), so old
 * saves load with none and no save version change.
 */
export class Edging {
  private at = new Map<string, EdgingPiece>();
  /** edges two courses high (the ones that stop Bloombot), for a quick "none at all" */
  private walls = 0;
  /** bumped whenever edging is laid or picked up (the renderer rebuilds) */
  version = 0;

  constructor(private sim: Sim) {
    const saved = sim.state.edging ?? {};
    for (const mat of EDGING_MATERIALS)
      for (const h of [1, 2] as EdgingHeight[])
        for (const k of saved[`${mat}${h}`] ?? []) {
          this.at.set(k, { mat, h });
          if (h >= EDGING_STEP.blocksFrom) this.walls++;
        }
    // a square that closes a patch changed (a house wall built, rubble cleared, a pond filled): patches are redone
    sim.grid.touchListeners.push((t) => {
      if (t.roofId !== GROUND || !this.regions.size) return;
      const k = `${t.x},${t.z}`;
      if (this.watch.has(k) || this.regions.has(k)) {
        this.regions.clear();
        this.watch.clear();
      }
    });
    // a machine built over edging (inside its own footprint) takes it up, and its material comes back
    sim.bus.on('machine.built', ({ machine: m }) => {
      if (m.roofId !== GROUND || m.size < 2) return;
      const under: Edge[] = [];
      for (let x = m.x; x < m.x + m.size; x++)
        for (let z = m.z; z < m.z + m.size; z++) {
          if (x > m.x && this.at.has(edgeKey({ dir: 'v', x, z }))) under.push({ dir: 'v', x, z });
          if (z > m.z && this.at.has(edgeKey({ dir: 'h', x, z }))) under.push({ dir: 'h', x, z });
        }
      if (!under.length) return;
      const beds = this.bedsAround(under);
      for (const e of under) this.liftAll(e);
      this.write(under, beds);
    });
  }

  /** What stands on an edge. */
  get(e: Edge): EdgingPiece | undefined {
    return this.at.get(edgeKey(e));
  }

  /** Every edge with edging on it, with what stands there. */
  all(): [Edge, EdgingPiece][] {
    return [...this.at].map(([k, v]) => [parseEdge(k), v]);
  }

  /** How many edges have edging (of one material, or of any). */
  count(mat?: EdgingMaterial): number {
    if (!mat) return this.at.size;
    let n = 0;
    for (const v of this.at.values()) if (v.mat === mat) n++;
    return n;
  }

  /** Course lengths of one material laid (a two-course edge counts twice). */
  lengths(mat: EdgingMaterial): number {
    let n = 0;
    for (const v of this.at.values()) if (v.mat === mat) n += v.h;
    return n;
  }

  /** Items paid for `n` course lengths of a material (one per `per`, rounded up: GroundCost `paidFor`). */
  static paidFor(mat: EdgingMaterial, n: number): number {
    return paidFor(EDGING_COST[mat].per, n);
  }

  /** The item a material's edging is paid in (Clay, Timber, Stone). */
  static item(mat: EdgingMaterial): MaterialId {
    return EDGING_COST[mat].item;
  }

  /** What `courses` more course lengths of a material cost now (empty when they're already paid for). */
  costOf(mat: EdgingMaterial, courses: number): MaterialCost {
    if (courses <= 0) return {};
    const have = this.lengths(mat);
    const n = cost(EDGING_COST[mat].item, EDGING_COST[mat].per, have, have + courses);
    return n > 0 ? { [EDGING_COST[mat].item]: n } : {};
  }

  /** How many more course lengths the pack, the crates close by and the store in reach can pay for. */
  affordable(mat: EdgingMaterial): number {
    const c = EDGING_COST[mat];
    return squaresFor(c.per, this.lengths(mat), this.sim.groundCost.available(c));
  }

  /**
   * What laying `mat` `h` courses high on an edge makes of it: its new height (undefined: nothing changes). A tool only
   * lays its own height: the one-course tool over one course does nothing, and only the two-course tool raises it.
   */
  static next(was: EdgingPiece | undefined, mat: EdgingMaterial, h: EdgingHeight): EdgingHeight | undefined {
    if (!was) return h;
    if (was.mat !== mat || was.h >= h) return undefined;
    return h;
  }

  /** Why this ground square can't have edging beside it (undefined: it can). */
  private cellProblem(t: TileData | undefined, x: number, z: number): string | undefined {
    if (!t) return 'Nothing here';
    if (this.sim.areas.fog(this.sim.areas.map.areaOfCell(x, z)) === 'hidden') return 'Not under the fog';
    if (t.feature === 'water') return 'Not in the water';
    if (t.ramp) return 'Not on steps or a slope';
    if (onJetty(x, z)) return 'Not on the jetty';
    return undefined;
  }

  /** Why `mat` can't go `h` courses high on this edge, 'skip' when it's already there, or undefined when it can. */
  layProblem(mat: EdgingMaterial, h: EdgingHeight, roofId: string, e: Edge): EdgeCheck {
    if (roofId !== GROUND) return 'Edging goes on the ground';
    const was = this.get(e);
    if (was && was.mat !== mat) return `Pick up the ${EDGING_WORD[was.mat]} edging first`;
    if (was && was.h >= h) return 'skip';
    const [a, b] = edgeCells(e);
    const ta = this.sim.grid.get(GROUND, a.x, a.z);
    const tb = this.sim.grid.get(GROUND, b.x, b.z);
    const why = this.cellProblem(ta, a.x, a.z) ?? this.cellProblem(tb, b.x, b.z);
    if (why) return why;
    if (this.sim.grid.terraced(GROUND) && !canStep(a.x, a.z, b.x, b.z, this.sim.areas.map.gen)) return 'Not along the edge of a step';
    // inside one thing standing over both squares (a machine's or a decoration's own footprint)
    if (ta!.occupantId && ta!.occupantId === tb!.occupantId) return 'Something stands here';
    const solid = (t: TileData) => t.blocked || t.feature === 'building';
    if (solid(ta!) && solid(tb!)) return 'Something is in the way';
    // a wall two courses high where Bloombot or a Keeper stands would cut through them
    if (Edging.next(was, mat, h) === 2) for (const w of this.walkers()) if (Edging.crosses(e, w.x, w.z, 0.3)) return `${w.name} is standing here`;
    return undefined;
  }

  /** Does a circle at (px, pz) of radius r reach across this edge? */
  static crosses(e: Edge, px: number, pz: number, r: number): boolean {
    if (e.dir === 'h') return Math.abs(pz - e.z) < r && px > e.x - r && px < e.x + 1 + r;
    return Math.abs(px - e.x) < r && pz > e.z - r && pz < e.z + 1 + r;
  }

  /**
   * Lays `mat` on an edge, `h` courses high (or raises one course to two with the two-course tool), and pays for it.
   * False (and the reason said) when it can't go there or can't be paid for; false with no reason when it's already
   * there.
   */
  lay(mat: EdgingMaterial, h: EdgingHeight, roofId: string, e: Edge): boolean {
    const r = this.layMany(mat, h, roofId, [e]);
    if (r.why) this.sim.bus.emit('action.failed', { reason: r.why });
    return r.done.length === 1;
  }

  /**
   * Lays a whole drag at once: every edge that can go (in order, as far as the material on hand pays), paid for
   * together, saved once and its beds worked out once. Nothing is laid when the walls it puts up would shut Bloombot
   * or a Keeper in. `why` is the first reason an edge was left (undefined when none was).
   */
  layMany(mat: EdgingMaterial, h: EdgingHeight, roofId: string, edges: readonly Edge[]): { done: Edge[]; left: number; why?: string } {
    const done: Edge[] = [];
    const seen = new Set<string>();
    let left = 0;
    let why: string | undefined;
    let budget = this.affordable(mat);
    for (const e of edges) {
      const k = edgeKey(e);
      if (seen.has(k)) continue;
      seen.add(k);
      const r = this.layProblem(mat, h, roofId, e);
      if (r === 'skip') continue;
      const adds = h - (this.get(e)?.h ?? 0);
      if (r || budget < adds) {
        left++;
        why ??= r ?? `Not enough ${this.itemName(mat)}`;
        continue;
      }
      budget -= adds;
      done.push(e);
    }
    if (!done.length) return { done, left, why };
    // two courses that would close a ring round Bloombot or a Keeper: none of the drag goes down
    const walls = new Set(h >= EDGING_STEP.blocksFrom ? done.map(edgeKey) : []);
    const shut = walls.size ? this.walkers().find((w) => !this.shutIn(w.x, w.z) && this.shutIn(w.x, w.z, walls)) : undefined;
    if (shut) return { done: [], left: left + done.length, why: `That would shut ${shut.name} in` };
    const before = this.lengths(mat);
    const after = before + done.reduce((n, e) => n + h - (this.get(e)?.h ?? 0), 0);
    if (!this.sim.groundCost.settle(EDGING_COST[mat], before, after)) return { done: [], left: left + done.length, why: `Not enough ${this.itemName(mat)}` };
    const beds = this.bedsAround(done);
    for (const e of done) this.set(e, { mat, h });
    this.write(done, beds);
    return { done, left, why };
  }

  /** The item a material is paid in, by name ("Clay"). */
  itemName(mat: EdgingMaterial): string {
    return MATERIALS[EDGING_COST[mat].item].name;
  }

  /** Picks up the top course of an edge; what it was paid with comes back. True if there was edging there. */
  lift(e: Edge): boolean {
    return this.liftMany([e]).length === 1;
  }

  /** Picks up the top course of every edge given that has edging (a Remove drag): given back, saved once. */
  liftMany(edges: readonly Edge[]): Edge[] {
    const done: Edge[] = [];
    const seen = new Set<string>();
    for (const e of edges) {
      const k = edgeKey(e);
      if (seen.has(k) || !this.at.has(k)) continue;
      seen.add(k);
      done.push(e);
    }
    if (!done.length) return done;
    const beds = this.bedsAround(done);
    const before = new Map(EDGING_MATERIALS.map((m) => [m, this.lengths(m)]));
    for (const e of done) {
      const was = this.get(e)!;
      this.set(e, was.h === 2 ? { mat: was.mat, h: 1 } : undefined);
    }
    for (const m of EDGING_MATERIALS) this.refund(m, before.get(m)!);
    this.write(done, beds);
    return done;
  }

  /** Bloombot and every Keeper out in the world (on the ground), where they stand: what a wall mustn't cut or close. */
  private walkers(): { name: string; x: number; z: number }[] {
    const out: { name: string; x: number; z: number }[] = [];
    const bot = this.sim.bot;
    if (bot && bot.roofId === GROUND) out.push({ name: 'Bloombot', x: bot.x, z: bot.z });
    const ks = this.sim.keepers;
    if (ks)
      for (const k of KEEPERS) {
        if (!ks.visible(k.id)) continue;
        const p = ks.pose(k.id);
        out.push({ name: k.name, x: p.x, z: p.z });
      }
    return out;
  }

  /**
   * Is a walker at (px, pz) closed in by walls two courses high (and `extra` edges about to be), the house's walls,
   * water and rubble: a patch of at most `BED_MAX` squares it can't walk out of?
   */
  shutIn(px: number, pz: number, extra?: ReadonlySet<string>): boolean {
    if (!this.walls && !extra?.size) return false;
    const wall = (e: Edge) => {
      const k = edgeKey(e);
      if (extra?.has(k)) return true;
      const p = this.at.get(k);
      return !!p && p.h >= EDGING_STEP.blocksFrom;
    };
    return !this.flood(Math.floor(px), Math.floor(pz), wall).open;
  }

  /** Takes all of an edge up (both courses), giving its material back. Doesn't save (the caller writes). */
  private liftAll(e: Edge): boolean {
    const was = this.get(e);
    if (!was) return false;
    const before = this.lengths(was.mat);
    this.set(e, undefined);
    this.refund(was.mat, before);
    return true;
  }

  /** Gives back what `mat` was paid with beyond what is still laid (`before`: its course lengths before). */
  private refund(mat: EdgingMaterial, before: number) {
    this.sim.groundCost.settle(EDGING_COST[mat], before, this.lengths(mat));
  }

  private set(e: Edge, p: EdgingPiece | undefined) {
    const k = edgeKey(e);
    const was = this.at.get(k);
    if (was && was.h >= EDGING_STEP.blocksFrom) this.walls--;
    if (p) {
      this.at.set(k, p);
      if (p.h >= EDGING_STEP.blocksFrom) this.walls++;
    } else this.at.delete(k);
  }

  /**
   * Writes the saved lists (sorted, so saves are byte-identical; absent when nothing is laid), and says which ground
   * squares' raised-bed height changed (`edging.beds`) by comparing the beds round the changed edges with `before`.
   */
  private write(changed: readonly Edge[], before: Map<string, number>) {
    const out: Partial<Record<EdgingListKey, string[]>> = {};
    for (const [k, v] of this.at) (out[`${v.mat}${v.h}`] ??= []).push(k);
    for (const list of Object.values(out)) list.sort();
    if (Object.keys(out).length) this.sim.state.edging = out;
    else delete this.sim.state.edging;
    this.version++;
    this.regions.clear();
    this.watch.clear();
    const after = this.bedsAround(changed);
    const cells: { x: number; z: number }[] = [];
    for (const k of new Set([...before.keys(), ...after.keys()]))
      if ((before.get(k) ?? 0) !== (after.get(k) ?? 0)) {
        const [x, z] = k.split(',').map(Number);
        cells.push({ x, z });
      }
    if (cells.length) this.sim.bus.emit('edging.beds', { cells });
  }

  /**
   * The raised-bed squares (soil inside a closed bed) and their height in the patches either side of some edges: each
   * patch is flooded once, however many of the edges touch it.
   */
  private bedsAround(edges: readonly Edge[]): Map<string, number> {
    const out = new Map<string, number>();
    if (!this.at.size) return out;
    const done = new Set<Region>();
    for (const e of edges)
      for (const c of edgeCells(e)) {
        const r = this.regionAt(c.x, c.z);
        if (!r || done.has(r)) continue;
        done.add(r);
        if (r.open) continue;
        for (const q of r.cells) {
          const [x, z] = q.split(',').map(Number);
          if (this.isSoil(x, z)) out.set(q, r.rim);
        }
      }
    return out;
  }

  /** Is any edging high enough to stop Bloombot laid at all? (The Walker skips its edge checks when not.) */
  get anyWalls(): boolean {
    return this.walls > 0;
  }

  /** Is there edging Bloombot can't step over between two squares side by side? */
  blocks(ax: number, az: number, bx: number, bz: number): boolean {
    if (!this.walls) return false;
    const e = edgeBetween(ax, az, bx, bz);
    const p = e && this.get(e);
    return !!p && p.h >= EDGING_STEP.blocksFrom;
  }

  /**
   * Can Bloombot get from a square to a touching one? Side by side: no wall of edging between them. Diagonally:
   * round one of the two corners, both its steps open (as the house's walls).
   */
  connected(ax: number, az: number, bx: number, bz: number): boolean {
    if (!this.walls) return true;
    const dx = bx - ax;
    const dz = bz - az;
    if (!dx && !dz) return true;
    if (Math.abs(dx) > 1 || Math.abs(dz) > 1) return false;
    if (!dx || !dz) return !this.blocks(ax, az, bx, bz);
    const open = (px: number, pz: number, qx: number, qz: number) => !this.blocks(px, pz, qx, qz);
    return (open(ax, az, bx, az) && open(bx, az, bx, bz)) || (open(ax, az, ax, bz) && open(ax, bz, bx, bz));
  }

  /** Each square's patch (bedHeight), for the edging as it is now: cleared when edging changes, or a square of one does */
  private regions = new Map<string, Region>();
  /** squares that close a cached patch: when one of them changes (a wall built, rubble cleared), the patches are redone */
  private watch = new Set<string>();
  /** squares flooded so far (tests count the work a drag does) */
  floodSteps = 0;

  /**
   * #920 for #918: how high the soil of a raised bed stands at a ground square (world units above the ground). A bed is
   * laid farm soil inside a closed patch: a flood over squares, stopped by edging, by the house's walls, water and
   * rubble, that can't get out (at most `BED_MAX` squares, with edging on its rim). The soil stands just under the
   * lowest edging on the patch's rim (`BED_INSET` below its top), so it is level across the bed; edging with the patch
   * on both sides (a spur, or a run across it that doesn't close) doesn't count. Anything but soil, or soil that isn't
   * closed in, is 0: Bloombot walks on lawn and paving inside a ring at ground level.
   */
  bedHeight(x: number, z: number): number {
    if (!this.at.size || !this.isSoil(x, z)) return 0;
    const r = this.regionAt(x, z);
    return r && !r.open ? r.rim : 0;
  }

  /** Is this ground square laid farm soil (#918's styles of type 'soil')? */
  private isSoil(x: number, z: number): boolean {
    return this.sim.paths?.kindAt(x, z) === 'soil';
  }

  /** Does this square close a patch as a side of it (a wall of the house, water, rubble), rather than belong to it? */
  private closes(t: TileData): boolean {
    return t.feature === 'water' || t.feature === 'building' || !!t.blocked;
  }

  /** The patch a ground square is in (cached until edging or one of its squares changes); undefined on a closing square. */
  private regionAt(x: number, z: number): Region | undefined {
    const k = `${x},${z}`;
    const have = this.regions.get(k);
    if (have) return have;
    const t = this.sim.grid.peek(GROUND, x, z);
    if (!t || this.closes(t)) return undefined;
    const f = this.flood(x, z, (e) => this.at.has(edgeKey(e)));
    let rim = Infinity;
    // the rim: edging with the patch on one side only (a spur or a run inside the patch has it on both)
    for (const ek of f.edges) {
      const [a, b] = edgeCells(parseEdge(ek));
      if (f.cells.has(`${a.x},${a.z}`) && f.cells.has(`${b.x},${b.z}`)) continue;
      const p = this.at.get(ek)!;
      rim = Math.min(rim, EDGING_LOOK[p.mat].course * p.h);
    }
    const closed = !f.open && Number.isFinite(rim);
    const r: Region = { open: !closed, rim: closed ? Math.max(0, rim - BED_INSET) : 0, cells: f.cells };
    for (const q of f.cells) this.regions.set(q, r);
    for (const q of f.closers) this.watch.add(q);
    return r;
  }

  /**
   * A flood from a square over ground squares, side to side, not across an edge `stops` says is shut, nor onto a
   * closing square (kept as `closers`), nor off the loaded ground (open). Breadth first, so a patch that turns out open
   * has its nearest squares cached (the ones a long run's next edges are likely beside). Open once it passes `BED_MAX`
   * squares. `edges`: the shut edges it met.
   */
  private flood(x: number, z: number, stops: (e: Edge) => boolean): { open: boolean; cells: Set<string>; edges: Set<string>; closers: Set<string> } {
    const cells = new Set<string>([`${x},${z}`]);
    const edges = new Set<string>();
    const closers = new Set<string>();
    const todo: [number, number][] = [[x, z]];
    let open = false;
    for (let i = 0; i < todo.length && !open; i++) {
      const [cx, cz] = todo[i];
      this.floodSteps++;
      for (const [dx, dz] of DIRS) {
        const nx = cx + dx;
        const nz = cz + dz;
        const nk = `${nx},${nz}`;
        if (cells.has(nk)) continue;
        const e = edgeBetween(cx, cz, nx, nz)!;
        if (stops(e)) {
          edges.add(edgeKey(e));
          continue;
        }
        const t = this.sim.grid.peek(GROUND, nx, nz);
        if (!t) {
          open = true;
          break;
        }
        if (this.closes(t)) {
          closers.add(nk);
          continue;
        }
        if (cells.size >= BED_MAX) {
          open = true;
          break;
        }
        cells.add(nk);
        todo.push([nx, nz]);
      }
    }
    return { open, cells, edges, closers };
  }

  /**
   * How far Bloombot rises stepping over one course here (world units): the course's height right over the edge,
   * easing to nothing `EDGING_STEP.hopReach` either side. 0 away from edging.
   */
  hop(px: number, pz: number): number {
    if (!this.at.size) return 0;
    const R = EDGING_STEP.hopReach;
    const cx = Math.floor(px);
    const cz = Math.floor(pz);
    let best = 0;
    const near = (e: Edge, d: number) => {
      if (d >= R) return;
      const p = this.get(e);
      if (!p || p.h >= EDGING_STEP.blocksFrom) return;
      const k = 1 - d / R;
      best = Math.max(best, EDGING_LOOK[p.mat].course * p.h * k * k * (3 - 2 * k));
    };
    const seg = (ax: number, az: number, bx: number, bz: number) => {
      const t = Math.max(0, Math.min(1, (px - ax) * (bx - ax) + (pz - az) * (bz - az)));
      return Math.hypot(px - (ax + (bx - ax) * t), pz - (az + (bz - az) * t));
    };
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz; z <= cz + 1; z++) near({ dir: 'h', x, z }, seg(x, z, x + 1, z));
    for (let x = cx; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) near({ dir: 'v', x, z }, seg(x, z, x, z + 1));
    return best;
  }
}
