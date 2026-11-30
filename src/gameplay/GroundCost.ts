import type { ItemId, MaterialId } from '../core/types';
import { GROUND_STYLES, groundStyle, isGroundStyle, type GroundStyle } from '../data/ground';
import { MATERIALS } from '../data/salvage';
import type { BotAt } from './Inventory';
import type { LaidCost } from './LaidPaths';
import type { Sim } from './Sim';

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
/** Style ids by the cost they share. */
const STYLES_AT = new Map<string, Set<string>>();
for (const g of GROUND_STYLES) {
  if (!g.cost || g.cost.per <= 0) continue;
  const k = keyOf(g.cost);
  if (!STYLES_AT.has(k)) STYLES_AT.set(k, new Set());
  STYLES_AT.get(k)!.add(g.id);
}

export class GroundCost implements LaidCost {
  constructor(private sim: Sim) {}

  // ───────────── #915's hook (LaidPaths calls these, a square at a time) ─────────────

  /**
   * Why a square of this style can't be paid for here (undefined: it can). `replacing` is the style laying over the
   * square gives back first: one at the same cost nets out, so it always passes, even with nothing on hand.
   */
  short(style: GroundStyle, _x: number, _z: number, replacing?: GroundStyle): string | undefined {
    const c = style.cost;
    if (!c || c.per <= 0) return undefined;
    const r = replacing?.cost;
    const n = this.laidAt(c);
    // the swap's refund comes first: one square fewer at its cost
    const before = r && keyOf(r) === keyOf(c) ? n - 1 : n;
    return this.affordable(c, before, 1) < 1 ? this.shortText(c.item) : undefined;
  }

  /** A square of this style is being laid (it isn't counted yet). */
  pay(style: GroundStyle, _x: number, _z: number) {
    const c = style.cost;
    if (!c || c.per <= 0) return;
    const n = this.laidAt(c);
    this.settle(c, n, n + 1);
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
    const ids = STYLES_AT.get(keyOf(c));
    return ids ? this.sim.paths.countStyles(ids, true) : 0;
  }

  /** The most new squares of a style that can be paid for here (Infinity when it's free). */
  affordableStyle(id: string, want = Infinity): number {
    const c = this.ofStyle(id);
    return c ? this.affordable(c, this.laidAt(c), want) : want;
  }

  /** What a drag of `squares` new squares of a style shows before it is let go. */
  previewStyle(id: string, squares: number): DragCost {
    const c = this.ofStyle(id);
    return this.preview(c, c ? this.laidAt(c) : 0, squares);
  }

  /** Why there isn't enough: "Needs Stone 🪨 from the rubble at the top of Saltwind Beach…" (the build menu's words). */
  shortText(item: ItemId): string {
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
        ? `${m.icon} ${units} ${m.name}: enough for ${fits} of ${squares}. Dig or fetch more ${m.name}`
        : `${m.icon} ${units} ${m.name}`;
    return { free: false, item: c.item, squares, fits, units, have, text };
  }
}
