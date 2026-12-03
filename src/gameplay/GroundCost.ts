import type { ItemId, MaterialId } from '../core/types';
import { GROUND_STYLES, groundStyle, isGroundStyle, layGet, type GroundStyle } from '../data/ground';
import { MATERIALS } from '../data/salvage';
import type { BotAt } from './Inventory';
import { FREE_LAYING, ROAD, type LaidCost } from './LaidPaths';
import type { Sim } from './Sim';

/** #925: the end of a run that stops short: "Dig or fetch more Stone", "Make or fetch more Glass", "Find or fetch more Timber". */
export const getMore = (item: MaterialId) => `${layGet(item)} or fetch more ${MATERIALS[item].name}`;

/**
 * #925: what laying ground and edging costs, and what lifting gives back. A ground style (data/ground
 * `GroundStyle.cost`) or an edging material (#920) costs 1 `item` per `per` squares (edging: per `per` lengths of one
 * course).
 *
 * The rule shared with #920: what has been paid for a material is always ceil(total laid ÷ per), worked out from what
 * is laid (the save), with no running counter. So a whole drag is counted together and a single square isn't rounded
 * up each time: laying pays 1 only when the total passes a multiple of `per`, and lifting gives 1 back when it drops
 * below one. Refunds come out exact and can't be gamed. `cost(item, per, before, after)` is that rule.
 *
 * Old saves: squares laid before laying cost anything stay, at no charge. #915 keeps them in `state.laidFree`; they
 * are left out of the count (`countStyles(ids, true)`) and LaidPaths never asks for a refund on them, so lifting
 * never gives back more than was paid and relaying one costs as normal.
 *
 * Laying takes from the backpack first, then supply crates close by, then the store when near a way into it (the same
 * as building, Inventory.pay). Lifting gives back to the backpack, anything over a stack to the store.
 *
 * It is #915's `LaidCost` hook (`sim.paths.cost`): LaidPaths asks `short` before laying a square, `pay` as it lays one
 * and `refund` as it lifts one (or lays over one). Every style at the same cost (say Stone, 1 per 4) counts toward
 * one total, so a run that mixes slabs and gravel is still counted together.
 */
export interface LayCost {
  item: MaterialId;
  per: number;
}

/** Items paid for `n` laid squares (or lengths) at 1 per `per`. */
export function paidFor(per: number, n: number): number {
  return per > 0 && n > 0 ? Math.ceil(n / per) : 0;
}

/**
 * The shared rule (#920 edging, #925 ground): items to pay (+) or give back (−) when the total laid of one material
 * goes from `before` to `after` squares (or lengths), at 1 item per `per`. `_item` is there so both tickets call the
 * same signature; the rule is the same for every item.
 */
export function cost(_item: ItemId, per: number, before: number, after: number): number {
  return paidFor(per, after) - paidFor(per, before);
}

/** The most squares, up to `want`, that can be added to `total` laid with `available` items to pay with. */
export function squaresFor(per: number, total: number, available: number, want = Infinity): number {
  if (per <= 0) return want;
  // ceil((total + n) / per) − ceil(total / per) ≤ available  ⇔  total + n ≤ (ceil(total / per) + available) × per
  const room = (paidFor(per, total) + available) * per - total;
  return Math.max(0, Math.min(want, room));
}

/** A cost in the words the build menu uses (#915): "1 Stone for 4 squares". */
export function rateLabel(c: LayCost | undefined, what = 'squares'): string {
  if (!c || c.per <= 0) return 'Free';
  const name = MATERIALS[c.item].name;
  return c.per === 1 ? `1 ${name} a ${what.replace(/s$/, '')}` : `1 ${name} for ${c.per} ${what}`;
}

/** A drag of ground planned square by square (GroundCost.planDrag): which go down, and the line under the cursor. */
export interface DragPlan {
  /** for each square asked about, in order: does it go down? */
  ok: boolean[];
  /** how many go down */
  fits: number;
  /** items it takes net (a swap's refund counted against it) */
  units: number;
  /** the line under the cursor ('' for free ground) */
  text: string;
}

/** A drag's cost, for the preview under the cursor. */
export interface DragCost {
  free: boolean;
  item?: MaterialId;
  /** the new squares the drag covers */
  squares: number;
  /** how many of them can be paid for (the drag stops at this many) */
  fits: number;
  /** items it takes for the squares that fit */
  units: number;
  /** items on hand here */
  have: number;
  /** the line under the cursor ('' for nothing) */
  text: string;
}

/** A cost's key: the styles that share it count toward one total. */
const keyOf = (c: LayCost) => `${c.item}/${c.per}`;
/** Style ids by the cost they share (rebuilt when the catalogue grows, as a test's added style does). */
let stylesAt = new Map<string, Set<string>>();
let builtFor = -1;
function stylesAtCost(): Map<string, Set<string>> {
  if (builtFor === GROUND_STYLES.length) return stylesAt;
  stylesAt = new Map();
  for (const g of GROUND_STYLES) {
    if (!g.cost || g.cost.per <= 0) continue;
    const k = keyOf(g.cost);
    if (!stylesAt.has(k)) stylesAt.set(k, new Set());
    stylesAt.get(k)!.add(g.id);
  }
  builtFor = GROUND_STYLES.length;
  return stylesAt;
}

export class GroundCost implements LaidCost {
  constructor(private sim: Sim) {}

  // ───────────── #915's hook (LaidPaths calls these, a square at a time) ─────────────

  /**
   * Why a square of this style can't be paid for here (undefined: it can). `replacing` is the style laying over the
   * square gives back first, and its refund counts toward paying: a swap at the same cost always passes, even with
   * nothing on hand.
   */
  short(style: GroundStyle, _x: number, _z: number, replacing?: GroundStyle): string | undefined {
    const c = style.cost;
    if (!c || c.per <= 0) return undefined;
    return this.run().step(style, replacing) === false ? this.shortText(c.item) : undefined;
  }

  /** A square of this style is being laid (it isn't counted yet). False, and nothing taken, when it can't be paid. */
  pay(style: GroundStyle, _x: number, _z: number): boolean {
    const c = style.cost;
    if (!c || c.per <= 0) return true;
    const n = this.laidAt(c);
    return this.settle(c, n, n + 1);
  }

  /** A square of this style has been lifted, or laid over (it is no longer counted). */
  refund(style: GroundStyle, _x: number, _z: number) {
    const c = style.cost;
    if (!c || c.per <= 0) return;
    const n = this.laidAt(c);
    this.settle(c, n + 1, n);
  }

  // ───────────── by style, for the build menu, the tip and a drag ─────────────

  /** What a style costs (undefined: free; roads and grass are). */
  ofStyle(id: string): LayCost | undefined {
    if (!isGroundStyle(id)) return undefined;
    const c = groundStyle(id).cost;
    return c && c.per > 0 ? c : undefined;
  }

  /** Squares laid now and paid for at this cost (every style that shares it; an old save's free squares left out). */
  laidAt(c: LayCost): number {
    const ids = stylesAtCost().get(keyOf(c));
    return ids ? this.sim.paths.countStyles(ids, true) : 0;
  }

  /**
   * Squares laid one after another from what is laid and on hand now, worked out the way LaidPaths lays them: a
   * swap's refund first (it counts toward paying), then the new square's cost. `step` lays one in the reckoning and
   * says what it took net of its item (negative: it gave some back), or false when it can't be paid (nothing changes).
   * The drag preview and `short` both use it, so what a drag shows is what letting go lays.
   */
  run() {
    const counts = new Map<string, number>();
    const have = new Map<ItemId, number>();
    const count = (c: LayCost) => counts.get(keyOf(c)) ?? this.laidAt(c);
    const onHand = (item: ItemId) => have.get(item) ?? this.sim.inventory.available(item, this.sim.bot);
    const step = (style: GroundStyle | undefined, replacing?: GroundStyle): number | false => {
      const r = replacing?.cost && replacing.cost.per > 0 ? replacing.cost : undefined;
      const c = style?.cost && style.cost.per > 0 ? style.cost : undefined;
      // worked out on copies first, kept only when the new square can be paid
      const nextCounts = new Map<string, number>();
      const nextHave = new Map<ItemId, number>();
      const cnt = (q: LayCost) => nextCounts.get(keyOf(q)) ?? count(q);
      const hand = (item: ItemId) => nextHave.get(item) ?? onHand(item);
      let net = 0;
      if (r) {
        const n = cnt(r);
        const back = paidFor(r.per, n) - paidFor(r.per, n - 1);
        nextCounts.set(keyOf(r), n - 1);
        nextHave.set(r.item, hand(r.item) + back);
        if (c && r.item === c.item) net -= back;
      }
      if (c) {
        const n = cnt(c);
        const d = paidFor(c.per, n + 1) - paidFor(c.per, n);
        if (d > hand(c.item)) return false;
        nextCounts.set(keyOf(c), n + 1);
        nextHave.set(c.item, hand(c.item) - d);
        net += d;
      }
      for (const [k, v] of nextCounts) counts.set(k, v);
      for (const [k, v] of nextHave) have.set(k, v);
      return net;
    };
    return { step };
  }

  /**
   * #925: a drag of a style over these squares (each already fine to lay but for its cost), in the order letting go
   * lays them: which can be paid for. Worked out as `run` does, so a swap at the same cost nets out and what the
   * preview shows is what letting go lays.
   */
  planDrag(id: string, cells: readonly { x: number; z: number }[]): DragPlan {
    const style = isGroundStyle(id) ? groundStyle(id) : undefined;
    const c = this.ofStyle(id);
    if (!style || !c) return { ok: cells.map(() => true), fits: cells.length, units: 0, text: '' };
    const r = this.run();
    let units = 0;
    const ok = cells.map((q) => {
      const got = r.step(style, this.refundAt(q.x, q.z));
      if (got === false) return false;
      units += got;
      return true;
    });
    const fits = ok.filter(Boolean).length;
    const m = MATERIALS[c.item];
    const paid = units > 0 ? `${m.icon} ${units} ${m.name}` : 'Already paid for';
    const text = !cells.length ? '' : fits < cells.length ? `${paid}: enough for ${fits} of ${cells.length}. ${getMore(c.item)}` : paid;
    return { ok, fits, units, text };
  }

  /** The style laying over this square would give back first (as LaidPaths reckons it: never a road, a free square or an unknown style). */
  private refundAt(x: number, z: number): GroundStyle | undefined {
    const here = this.sim.paths.laidAt(x, z);
    return here && here !== ROAD && !this.sim.paths.isFree(x, z) && isGroundStyle(here) ? groundStyle(here) : undefined;
  }

  /** Runs `fn` as if laying were free (a drag asks each square's other rules first, then plans the cost over the run). */
  withoutCost<T>(fn: () => T): T {
    const was = this.sim.paths.cost;
    this.sim.paths.cost = FREE_LAYING;
    try {
      return fn();
    } finally {
      this.sim.paths.cost = was;
    }
  }

  /** The most new squares of a style that can be paid for here (Infinity when it's free). */
  affordableStyle(id: string, want = Infinity): number {
    const c = this.ofStyle(id);
    return c ? this.affordable(c, this.laidAt(c), want) : want;
  }

  /** Why there isn't enough: "Needs Stone 🪨 from the rubble at the top of Saltwind Beach…" (the build menu's words). */
  shortText(item: ItemId): string {
    // #925: Clay and Glass have a way that never runs out, which their salvage homes don't say
    if (item === 'clay') return `Needs ${MATERIALS.clay.name} ${MATERIALS.clay.icon}: it turns up now and then while you dig Stone or Sand`;
    if (item === 'glass') return `Needs ${MATERIALS.glass.name} ${MATERIALS.glass.icon}: make it from Sand at the workbench`;
    return this.sim.build.missingLabelFor(item);
  }


  /** Items on hand here for laying (backpack, crates close by, the store when near it). */
  available(c: LayCost | undefined, at: BotAt | undefined = this.sim.bot): number {
    return c ? this.sim.inventory.available(c.item, at) : Infinity;
  }

  /** Items to pay (+) or give back (−) when the total laid at this cost goes from `before` to `after`. */
  change(c: LayCost | undefined, before: number, after: number): number {
    if (!c || c.per <= 0) return 0;
    return cost(c.item, c.per, before, after);
  }

  /** The most new squares, up to `want`, that can be paid for here on top of `total` laid. A drag stops there. */
  affordable(c: LayCost | undefined, total: number, want: number, at: BotAt | undefined = this.sim.bot): number {
    if (!c || c.per <= 0) return want;
    return squaresFor(c.per, total, this.available(c, at), want);
  }

  /**
   * Settles a change in what is laid at this cost: pays when it grows (all or nothing: false, and nothing taken, when
   * it can't be paid here), gives back when it shrinks. Free ground always succeeds.
   */
  settle(c: LayCost | undefined, before: number, after: number, at: BotAt | undefined = this.sim.bot): boolean {
    if (!c || c.per <= 0 || before === after) return true;
    const d = this.change(c, before, after);
    if (d > 0) {
      if (!this.sim.inventory.pay({ [c.item]: d }, at)) return false;
      this.sim.bus.emit('ground.paid', { item: c.item, units: d, squares: after - before });
    } else if (d < 0) {
      this.sim.inventory.refund({ [c.item]: -d });
      this.sim.bus.emit('ground.refunded', { item: c.item, units: -d, squares: before - after });
    }
    return true;
  }

  /**
   * What a drag shows before it is let go: what its new squares cost, and how many of them can be paid for here
   * (the drag stops there). `total` is what is laid at this cost now.
   */
  preview(c: LayCost | undefined, total: number, squares: number, at: BotAt | undefined = this.sim.bot): DragCost {
    if (!c || c.per <= 0) return { free: true, squares, fits: squares, units: 0, have: 0, text: squares ? 'Free' : '' };
    const m = MATERIALS[c.item];
    const have = this.available(c, at);
    const fits = this.affordable(c, total, squares, at);
    const units = this.change(c, total, total + fits);
    const text = !squares
      ? ''
      : fits < squares
        ? `${m.icon} ${units} ${m.name}: enough for ${fits} of ${squares}. ${getMore(c.item)}`
        : `${m.icon} ${units} ${m.name}`;
    return { free: false, item: c.item, squares, fits, units, have, text };
  }
}
