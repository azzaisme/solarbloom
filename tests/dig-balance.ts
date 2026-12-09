// #925 balance check: in a fresh game, just after the park is restored, how long does digging take to pay for a
// path? Played headless on the real map and the real dig rules: Bloombot walks from the fountain (real walking
// distances, at walking pace, never sprinting) to the nearest Stone spot with something in it, holds Interact until
// it is dug out or the backpack is full, walks on (or back to the fountain to put things away), while every spot
// fills again at its real rate. Laying itself isn't counted.
import { createInitialState, GROUND } from '../src/core/GameState';
import { DIG_SPOTS, REGIONS } from '../src/data/oldcity';
import { SALVAGE, TIERS } from '../src/data/salvage';
import { STORE } from '../src/data/salvage';
import { Sim } from '../src/gameplay/Sim';
import { BOT, Walker } from '../src/gameplay/Walker';
import type { MaterialId } from '../src/core/types';

/** Seconds from one dig finishing to the next starting while Interact stays held (the hold restarts). */
export const REPRESS = 0.2;

export interface DigRun {
  seconds: number;
  digs: number;
  walked: number;
  trips: number;
}

/** The game just after the park is restored: the fountain's first step done, the hedges pruned open, the first regions seen. */
export function afterPark(seed = 7): Sim {
  const sim = new Sim(createInitialState(seed));
  const sv = sim.state.salvage!;
  sv.tier = 1;
  sv.abilities = [TIERS[0].ability!];
  sim.salvage.standDigSpots(); // the dig spots stand once the fountain wakes
  for (const r of REGIONS) {
    if (r.gate.kind !== 'hedge' || r.ring !== 1) continue;
    sim.state.areas[r.id] = { fog: 'thinning', revealedAt: 0 };
    for (const [x, z] of r.gate.cells) Object.assign(sim.grid.get(GROUND, x, z)!, { blocked: false, unblocked: true });
  }
  return sim;
}

/**
 * Digs `need` of a material (backpack and store together), from the fountain. #925: `opts.want` digs for something a
 * dig turns up as well (Clay) instead, at the spots of every material in `opts.spots`.
 */
export function digFor(sim: Sim, material: MaterialId, need: number, opts: { want?: MaterialId; spots?: MaterialId[] } = {}): DigRun {
  const want = opts.want ?? material;
  const mats = opts.spots ?? [material];
  const w = new Walker(sim);
  const core = sim.machinesOfType('core')[0];
  const home = { x: core.x + Math.floor(core.size / 2), z: core.z + core.size + 1 };
  // the spots Bloombot may dig (not under the fog); one dug out for now still counts, it is filling again, and so does
  // one whose material the backpack is full of (a trip to the store makes room)
  const spots = DIG_SPOTS.filter((p) => mats.includes(p.material) && (sim.salvage.left(p.id) <= 0 || sim.inventory.room(p.material) <= 0 || !sim.salvage.problem(p.id)));
  // where Bloombot stands to dig each spot (the reachable cell beside it nearest the fountain)
  const fromHome = w.costsFrom(GROUND, home.x, home.z, 40000, 400);
  const stand = new Map(
    spots.map((p) => {
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => ({ x: p.x + dx, z: p.z + dz })).filter((c) => fromHome.has(`${c.x},${c.z}`));
      sides.sort((a, b) => fromHome.get(`${a.x},${a.z}`)! - fromHome.get(`${b.x},${b.z}`)!);
      return [p.id, sides[0]];
    }),
  );
  const reachable = spots.filter((p) => stand.get(p.id));
  const costs = new Map<string, Map<string, number>>();
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => {
    const k = `${a.x},${a.z}`;
    if (!costs.has(k)) costs.set(k, w.costsFrom(GROUND, a.x, a.z, 40000, 400));
    return costs.get(k)!.get(`${b.x},${b.z}`) ?? Infinity;
  };
  // a spot's dig cell is within reach of the store when it is within STORE.reach of the fountain
  const nearStore = (c: { x: number; z: number }) => Math.max(Math.abs(c.x - home.x), Math.abs(c.z - home.z)) <= STORE.reach;
  const run: DigRun = { seconds: 0, digs: 0, walked: 0, trips: 0 };
  const pass = (s: number) => {
    // time passes for the sim: spots fill again
    let left = s;
    while (left > 0) {
      const dt = Math.min(SALVAGE.refillCheckSeconds, left);
      sim.state.time += dt;
      sim.salvage.tick(dt);
      left -= dt;
    }
    run.seconds += s;
  };
  const walk = (from: { x: number; z: number }, to: { x: number; z: number }) => {
    const d = dist(from, to);
    run.walked += d;
    pass(d / BOT.walk);
    return to;
  };
  const have = () => sim.inventory.count(want) + sim.inventory.stored(want);
  const room = (m: MaterialId) => sim.inventory.room(m) > 0 && sim.inventory.room(want) > 0;
  let at = home;
  const hold = sim.upgrades.salvageHold;
  for (let guard = 0; have() < need && guard < 2000; guard++) {
    if (!mats.some(room)) {
      // put it away at the fountain (unless the dig spot is already within reach of the store)
      if (!nearStore(at)) at = walk(at, home);
      for (const m of new Set([...mats, want])) sim.inventory.deposit(m);
      run.trips++;
      continue;
    }
    // the spot that gives soonest: walking there plus waiting for a dig's worth to come back
    let best: { id: string; t: number } | undefined;
    for (const p of reachable) {
      if (!room(p.material)) continue;
      const t = dist(at, stand.get(p.id)!) / BOT.walk;
      const left = sim.salvage.left(p.id);
      const wait = left > 0 ? 0 : Math.max(0, sim.salvage.perUnit(p) - t);
      if (!best || t + wait < best.t) best = { id: p.id, t: t + wait };
    }
    if (!best) throw new Error(`no ${mats.join('/')} spot to dig`);
    at = walk(at, stand.get(best.id)!);
    while (sim.salvage.left(best.id) <= 0) pass(1);
    const dug = DIG_SPOTS.find((p) => p.id === best!.id)!.material;
    while (sim.salvage.left(best.id) > 0 && room(dug) && have() < need) {
      pass(hold);
      sim.salvage.salvage(best.id);
      run.digs++;
      pass(REPRESS);
    }
  }
  return run;
}
