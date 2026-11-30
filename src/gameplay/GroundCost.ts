import type { ItemId, MaterialId } from '../core/types';
import { MATERIALS } from '../data/salvage';
import type { BotAt } from './Inventory';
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
 * Old saves: squares laid before laying cost anything stay, at no charge. The first time such a save loads, the totals
 * then laid are kept as `state.groundFree` and left out of the count; lifting one of them lowers that free allowance
 * (it never comes back), so relaying it costs as normal and lifting never gives back more than was paid.
 *
 * Laying takes from the backpack first, then supply crates close by, then the store when near a way into it (the same
 * as building, Inventory.pay). Lifting gives back to the backpack, anything over a stack to the store.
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

/** A cost as the build tray says it: "1 Stone for every 4 squares". */
export function rateLabel(c: LayCost | undefined, what = 'squares'): string {
  if (!c || c.per <= 0) return 'Free';
  const name = MATERIALS[c.item].name;
  return c.per === 1 ? `1 ${name} a ${what.replace(/s$/, '')}` : `1 ${name} for every ${c.per} ${what}`;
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

export class GroundCost {
  constructor(private sim: Sim) {}

  /** Old-save squares of an item still counted free (see the class note). */
  free(item: ItemId): number {
    return this.sim.state.groundFree?.[item] ?? 0;
  }

  /**
   * Once per save: an old save (one laid before laying cost anything) keeps what it had laid free. `totals` are the
   * squares laid now, by the item their style costs. A new game, or a save that has already been through this,
   * changes nothing.
   */
  adoptOldSave(totals: Partial<Record<ItemId, number>>) {
    const s = this.sim.state;
    if (s.groundFree) return;
    const out: Partial<Record<ItemId, number>> = {};
    for (const [k, n] of Object.entries(totals) as [ItemId, number][]) if (n > 0) out[k] = n;
    s.groundFree = out;
  }

  /** The squares of a total that count toward paying (the old save's free ones left out). */
  private counted(item: ItemId, total: number): number {
    return Math.max(0, total - this.free(item));
  }

  /** Lifting below the free allowance uses it up: those squares were lifted, and relaying them costs as normal. */
  private shrinkFree(item: ItemId, total: number) {
    const f = this.sim.state.groundFree;
    if (!f?.[item] || total >= f[item]!) return;
    if (total > 0) f[item] = total;
    else delete f[item];
  }

  /** Items on hand here for laying (backpack, crates close by, the store when near it). */
  available(c: LayCost | undefined, at: BotAt | undefined = this.sim.bot): number {
    return c ? this.sim.inventory.available(c.item, at) : Infinity;
  }

  /** Items to pay (+) or give back (−) when the total laid at this cost goes from `before` to `after`. */
  change(c: LayCost | undefined, before: number, after: number): number {
    if (!c || c.per <= 0) return 0;
    return cost(c.item, c.per, this.counted(c.item, before), this.counted(c.item, after));
  }

  /** The most new squares, up to `want`, that can be paid for here on top of `total` laid. A drag stops there. */
  affordable(c: LayCost | undefined, total: number, want: number, at: BotAt | undefined = this.sim.bot): number {
    if (!c || c.per <= 0) return want;
    return squaresFor(c.per, this.counted(c.item, total), this.available(c, at), want);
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
    if (after < before) this.shrinkFree(c.item, after);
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
