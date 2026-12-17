import type { BuildableType, SalvageState } from '../core/types';
import { COMPONENT_RECIPES, CRAFT, DECOR_RECIPES, MACHINE_RECIPES, MATERIAL_RECIPES, type ComponentRecipe, type ItemCost, type DecorRecipe, type MachineRecipe, type Unlock } from '../data/crafting';
import { HOUSE, KEEPERS, REGIONS } from '../data/oldcity';
import { itemDef } from '../data/items';
import { MACHINES } from '../data/machines';
import { MAINLAND } from '../data/mainland';
import { HAND_JOBS } from '../data/automation';
import { TIERS } from '../data/salvage';
import type { Sim } from './Sim';

/**
 * E23.6.1 (#390): the crafting table. Components are made here: a craft pays its recipe from the backpack, then
 * the store (the table is in the house, within reach of it), and takes a few seconds. Crafts queue; the one in
 * hand counts down in game time (the table's panel also runs it while the game is paused for the panel). What a
 * craft makes goes to the backpack, anything over a stack to the store. Machines are paid for where they are
 * built (build mode reads `machineRecipe`), and removing one gives everything back.
 *
 * Unlocks: from the start (`home`), when a region's Keeper wakes, from research (E23.6.2), from a cache, or (E23.12.2)
 * a cat-only decoration a Lucky Cat left.
 */
/** Island release: a mainland-only machine's recipe is hidden until the mainland opens (data/mainland `MAINLAND.open`). */
export function islandRecipe(r: MachineRecipe): boolean {
  return MAINLAND.open || !r.builds || !MACHINES[r.builds].mainlandOnly;
}

/** #610: a lock that waits on the fountain, in the fountain panel's words ("Reach fountain step 2: The pump turns"). */
export function fountainLock(tier: number): string {
  if (tier <= 1) return '🔒 Wake the fountain first';
  const t = TIERS.find((x) => x.tier === tier);
  return t ? `🔒 Reach fountain step ${tier}: ${t.name}` : `🔒 Reach fountain step ${tier}`;
}

/**
 * #852: what growing the house to a level takes, as the player would say it: "mend the old shed", "grow the shed into
 * a cottage", "grow the cottage into a house", "grow the house into a home". Lower case, to go inside a sentence.
 */
export function houseStep(level: number): string {
  if (level <= 1) return 'mend the old shed';
  const from = HOUSE[level - 2]?.name.toLowerCase() ?? 'house';
  const to = HOUSE[level - 1]?.name.toLowerCase() ?? 'home';
  return `grow the ${from} into a ${to}`;
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

export class Crafting {
  constructor(private sim: Sim) {}

  private get sv(): SalvageState | undefined {
    return this.sim.state.salvage;
  }

  /** Is a recipe's unlock met? */
  unlocked(u: Unlock): boolean {
    const sv = this.sv;
    if (!sv) return false;
    if ('home' in u) return true;
    if ('keeper' in u) {
      const k = KEEPERS.find((x) => x.region === u.keeper);
      const st = k && sv.keepers[k.id];
      return !!st && st.step !== 'asleep';
    }
    if ('research' in u) return this.sim.research.done(u.research);
    if ('tier' in u) return sv.tier >= u.tier;
    if ('gift' in u) return !!sv.recipes?.includes(u.gift); // E23.5.4.6: a Keeper's garden handed it over
    if ('cat' in u) return !!sv.decorMade?.includes(u.cat); // E23.12.2: a Lucky Cat left it
    if ('hand' in u) return !!this.sim.automation?.handDone(u.hand);
    if ('all' in u) return u.all.every((x) => this.unlocked(x));
    if ('any' in u) return u.any.some((x) => this.unlocked(x));
    if ('kept' in u) return !!sv.kept?.includes(u.kept);
    if ('house' in u) return (sv.house ?? 0) >= u.house; // #852: Bloombot's house grown that far
    return sv.caches.includes(u.find);
  }

  /** Words for where a locked recipe comes from (for the table and the build menu). */
  unlockLabel(u: Unlock): string {
    if ('home' in u) return '';
    if ('keeper' in u) {
      const k = KEEPERS.find((x) => x.region === u.keeper);
      const r = REGIONS.find((x) => x.id === u.keeper);
      return `🔒 Wake ${k?.name ?? 'the Keeper'} in ${r?.name ?? u.keeper}`;
    }
    if ('research' in u) return '🔒 Research it at the workbench';
    if ('tier' in u) return fountainLock(u.tier);
    if ('gift' in u) return '🔒 A Keeper hands it over: grow what one asks for in their garden';
    if ('hand' in u) {
      const job = HAND_JOBS[u.hand];
      return `🔒 ${job.name} (${this.sim.automation?.handCount(u.hand) ?? 0} of ${job.times})`;
    }
    if ('all' in u) return this.unlockLabel(u.all.find((x) => !this.unlocked(x)) ?? u.all[0]);
    if ('any' in u) return this.unlockLabel(u.any[0]); // (the way a new game gets it)
    if ('house' in u) return `🔒 ${cap(houseStep(u.house))}`;
    return '🔒 Still to be found';
  }

  /**
   * #852: words for where a locked decoration comes from. A gift says so ("A gift when you wake Tock in Clock Plaza",
   * "A gift when you grow the shed into a cottage"); any other recipe reads as its unlock does.
   */
  decorLock(id: string): string {
    const r = this.decor(id);
    if (!r) return '🔒 Still to be found';
    if (!r.gift) return this.unlockLabel(r.unlock);
    const u = r.unlock;
    if ('house' in u) return `🔒 A gift when you ${houseStep(u.house)}`;
    if ('keeper' in u) return `🔒 A gift when you ${this.unlockLabel(u).replace('🔒 Wake', 'wake')}`;
    return this.unlockLabel(u);
  }

  /** A recipe made at the table: a component, or (#925) a material such as Glass. */
  component(id: string): ComponentRecipe | undefined {
    return COMPONENT_RECIPES.find((r) => r.id === id) ?? MATERIAL_RECIPES.find((r) => r.id === id);
  }

  /** The table's recipes known now, in table order: the components, then (#925) the materials made from others. */
  components(): ComponentRecipe[] {
    return [...COMPONENT_RECIPES, ...MATERIAL_RECIPES].filter((r) => this.unlocked(r.unlock));
  }

  /**
   * E23.6.5: every recipe known now that makes an item (what an Assembler can make). Today those are the
   * components: a machine recipe builds a machine in the world and a decoration is made once, so neither is an item.
   */
  itemRecipes(): ComponentRecipe[] {
    return this.components();
  }

  /** E23.6.1: the recipe that builds a machine type (undefined: it keeps its E21.3 recipe). */
  machineRecipe(type: BuildableType): MachineRecipe | undefined {
    return MACHINE_RECIPES.find((r) => r.builds === type && islandRecipe(r));
  }

  /** Every machine recipe known now (including the ones waiting for their machine to exist). */
  machines(): MachineRecipe[] {
    return MACHINE_RECIPES.filter((r) => islandRecipe(r) && this.unlocked(r.unlock));
  }

  decor(id: string): DecorRecipe | undefined {
    return DECOR_RECIPES.find((r) => r.id === id);
  }

  /** Decorations whose recipe is known now (made or not). #852: a gift is never made here, so it isn't listed. */
  decorations(): DecorRecipe[] {
    return DECOR_RECIPES.filter((r) => !r.gift && this.unlocked(r.unlock));
  }

  /** Has a decoration been made at the table? (Then placing copies of it is free.) */
  decorMade(id: string): boolean {
    return !!this.sv?.decorMade?.includes(id);
  }

  /** Why a decoration can't be made now, if it can't. */
  decorProblem(id: string): string | undefined {
    const r = this.decor(id);
    if (!r || !this.sv) return 'Unknown recipe';
    if (this.decorMade(id)) return 'Already made: place it from the build menu';
    if (r.gift) return this.decorLock(id); // #852: it arrives made, never made here
    if (!this.unlocked(r.unlock)) return this.unlockLabel(r.unlock);
    const short = this.sim.inventory.shortfall(r.cost);
    if (short) return `Needs ${itemDef(short).name}`;
    return undefined;
  }

  /**
   * E23.12.2 (#529): a Lucky Cat leaves a decoration made (nothing paid): it is bloombot's for good, free to place,
   * and its recipe reads as made on the table. False when it was made already.
   */
  giveDecor(id: string): boolean {
    const sv = this.sv;
    if (!sv || !this.decor(id) || this.decorMade(id)) return false;
    sv.decorMade = [...(sv.decorMade ?? []), id].sort();
    return true;
  }

  /** Makes a decoration once (pays its recipe); it is bloombot's for good. True when made. */
  makeDecor(id: string): boolean {
    if (this.decorProblem(id)) return false;
    if (!this.sim.inventory.pay(this.decor(id)!.cost)) return false;
    const sv = this.sv!;
    sv.decorMade = [...(sv.decorMade ?? []), id].sort();
    return true;
  }

  /** The craft queue (read-only view). */
  queue(): readonly { id: string; n: number; left: number }[] {
    return this.sv?.craft ?? [];
  }

  /** How many crafts are queued in all. */
  queued(): number {
    return this.queue().reduce((a, j) => a + j.n, 0);
  }

  /** Why a component can't be crafted now, if it can't. */
  problem(id: string): string | undefined {
    const r = this.component(id);
    if (!r || !this.sv) return 'Unknown recipe';
    if (!this.unlocked(r.unlock)) return this.unlockLabel(r.unlock);
    if (this.queued() >= CRAFT.queue) return 'The table is busy';
    const short = this.sim.inventory.shortfall(r.cost);
    if (short) return `Needs ${itemDef(short).name}`;
    return undefined;
  }

  /**
   * Queues up to `times` crafts of a component, paying each now. Returns how many were queued (0 with a problem).
   */
  craft(id: string, times = 1): number {
    const r = this.component(id);
    if (!r) return 0;
    const sv = this.sv!;
    let n = 0;
    while (n < times && !this.problem(id)) {
      if (!this.sim.inventory.pay(r.cost)) break;
      const q = (sv.craft ??= []);
      const last = q[q.length - 1];
      if (last && last.id === id) last.n++;
      else q.push({ id, n: 1, left: r.seconds });
      n++;
    }
    if (n) this.sim.bus.emit('craft.queued', { id, n });
    return n;
  }

  /** Cancels a queued job: every craft not yet made is given back. */
  cancel(index: number): boolean {
    const q = this.sv?.craft;
    const j = q?.[index];
    const r = j && this.component(j.id);
    if (!q || !j || !r) return false;
    for (let i = 0; i < j.n; i++) this.sim.inventory.refund(r.cost);
    q.splice(index, 1);
    if (!q.length) delete this.sv!.craft;
    this.sim.bus.emit('craft.queued', { id: j.id, n: -j.n });
    return true;
  }

  /** Progress of the craft in hand (0..1), or undefined when the table is idle. */
  progress(): number | undefined {
    const j = this.queue()[0];
    const r = j && this.component(j.id);
    return r ? 1 - j.left / r.seconds : undefined;
  }

  /** Runs the table for `dt` seconds (the sim tick, and the panel while the game is paused for it). */
  work(dt: number) {
    const sv = this.sv;
    const q = sv?.craft;
    if (!q?.length) return;
    let t = dt;
    while (t > 0 && q.length) {
      const j = q[0];
      const r = this.component(j.id);
      if (!r) {
        q.shift();
        continue;
      }
      const step = Math.min(t, j.left);
      j.left -= step;
      t -= step;
      if (j.left > 1e-9) break;
      this.sim.inventory.refund({ [r.id]: r.makes } as ItemCost);
      this.sim.bus.emit('craft.done', { id: r.id, made: r.makes });
      j.n--;
      if (j.n > 0) j.left = r.seconds;
      else q.shift();
    }
    if (!q.length) delete sv!.craft;
  }

  tick(dt: number) {
    this.work(dt);
  }
}
