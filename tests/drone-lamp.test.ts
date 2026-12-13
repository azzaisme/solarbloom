import { describe, expect, it } from 'vitest';
import { pickTarget, SLEEPING_DRONE_KIND, type Candidate } from '../src/app/Interact';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND, isRestorable } from '../src/core/GameState';
import { WAYMARK } from '../src/data/waymark';
import { OLD_LAMP_REACH } from '../src/gameplay/DroneSystem';
import { FOUNTAIN_REACH } from '../src/gameplay/FountainSystem';
import { Sim } from '../src/gameplay/Sim';
import { trailRoute } from '../src/gameplay/TrailRoute';
import { spawnPose, Walker } from '../src/gameplay/Walker';
import { goalSpot } from '../src/ui/GoalSpot';
import { objectiveSentence } from '../src/ui/ObjectiveCard';

/**
 * #989: the goal card sends the player to the old drone asleep on the lamp by the fountain. Wherever Show me where's
 * trail ends beside the lamp, the prompt is the drone's and Interact wakes it; the fountain still opens from round its
 * basin. The candidates are built as Game.interactCandidates builds them (the fountain a landmark, the drone
 * SLEEPING_DRONE_KIND), each measured from the edge of its footprint.
 */

/** The park as the audit had it: the fountain has what it asked for, a few patches are green, the drone sleeps. */
function parkWithSleepingDrone() {
  const sim = new Sim(createInitialState(7));
  sim.state.salvage!.delivered = { scrap: 20, seeds: 6 };
  const tiles = sim.areas.tiles(PARK).filter((t) => isRestorable(t, sim.state.machines) && t.ground !== 'restored');
  for (const t of tiles.slice(0, 6)) {
    t.ground = 'restored';
    t.bloom = 1;
    t.pollution = 0;
    sim.grid.touch(t);
  }
  return sim;
}

/** What Interact picks with Bloombot standing at (x, z), any way it faces. */
function pickAt(sim: Sim, x: number, z: number) {
  const at = { roofId: GROUND, x, z };
  const out: Candidate[] = [];
  const lamp = sim.drones.nearSleepingLamp(at);
  if (lamp) out.push({ kind: SLEEPING_DRONE_KIND, id: `m:${lamp.machine.id}`, verb: 'Wake', name: 'the old drone', distance: lamp.distance });
  const f = sim.fountain.near(at);
  if (f) out.push({ kind: 'landmark', id: `fountain:${f.machine.id}`, verb: 'Look at', name: 'the fountain', distance: f.distance });
  return pickTarget(out);
}

describe('#989: Interact at the old drone\'s lamp wakes the drone', () => {
  it('the goal card points at the lamp, and the lamp stands close enough to the fountain for both prompts to reach', () => {
    const sim = parkWithSleepingDrone();
    expect(sim.drones.oldAsleep).toBe(true);
    const o = objectiveSentence(sim);
    expect(`${o.text} ${o.next ?? ''}`).toMatch(/old drone is fast asleep on the lamp by the fountain/);
    const lamp = sim.machine(sim.drones.oldHomeId())!;
    const spot = goalSpot(sim, o)!;
    expect(spot.cell).toEqual({ x: lamp.x, z: lamp.z });
    // the trail counts as there within its reach of the lamp's middle: never further than OLD_LAMP_REACH from its edge
    expect(WAYMARK.trail.reach - lamp.size / 2).toBeLessThanOrEqual(OLD_LAMP_REACH);
    expect(OLD_LAMP_REACH).toBeLessThanOrEqual(FOUNTAIN_REACH);
  });

  it('following Show me where from where Bloombot lands, the prompt at the end of the trail is the drone\'s', () => {
    const sim = parkWithSleepingDrone();
    const walker = new Walker(sim);
    const spot = goalSpot(sim)!;
    for (const from of [spawnPose(sim, walker), { roofId: GROUND, x: 9.5, z: 10.5, facing: 0 }, { roofId: GROUND, x: 10.5, z: 6.5, facing: 0 }, { roofId: GROUND, x: 6.5, z: 10.5, facing: 0 }]) {
      const r = trailRoute(sim, walker, from, spot);
      expect(r.reached, JSON.stringify(from)).toBe(true);
      const end = r.points[r.points.length - 1];
      const t = pickAt(sim, end.x, end.z);
      expect(t?.name, `trail end ${end.x},${end.z}`).toBe('the old drone');
      expect(t?.verb).toBe('Wake');
    }
  });

  it('every cell the trail can end on beside the lamp picks the drone, the ones the fountain also reaches included', () => {
    const sim = parkWithSleepingDrone();
    const walker = new Walker(sim);
    const lamp = sim.machine(sim.drones.oldHomeId())!;
    let shared = 0;
    for (let x = lamp.x - 3; x <= lamp.x + 3; x++)
      for (let z = lamp.z - 3; z <= lamp.z + 3; z++) {
        if (!walker.walkable(GROUND, x, z)) continue;
        if (Math.hypot(x - lamp.x, z - lamp.z) > WAYMARK.trail.reach) continue; // the trail ends at cell centres this close
        if (sim.fountain.near({ roofId: GROUND, x: x + 0.5, z: z + 0.5 })) shared++;
        expect(pickAt(sim, x + 0.5, z + 0.5)?.name, `${x},${z}`).toBe('the old drone');
      }
    expect(shared).toBeGreaterThan(0); // the case the audit met: the fountain's prompt reaches there too
  });

  it('the fountain still opens from round its basin', () => {
    const sim = parkWithSleepingDrone();
    const f = sim.areas.landmark(PARK)!;
    const mid = f.size / 2;
    // the middle of each side, a step out from the basin's edge
    const sides = [
      [f.x - 0.5, f.z + mid],
      [f.x + f.size + 0.5, f.z + mid],
      [f.x + mid, f.z - 0.5],
      [f.x + mid, f.z + f.size + 0.5],
    ];
    for (const [x, z] of sides) expect(pickAt(sim, x, z)?.name, `${x},${z}`).toBe('the fountain');
    // and from every cell round it that the lamp's prompt doesn't reach
    let round = 0;
    for (let x = f.x - 2; x < f.x + f.size + 2; x++)
      for (let z = f.z - 2; z < f.z + f.size + 2; z++) {
        const at = { roofId: GROUND, x: x + 0.5, z: z + 0.5 };
        if (!sim.fountain.near(at) || sim.drones.nearSleepingLamp(at)) continue;
        round++;
        expect(pickAt(sim, at.x, at.z)?.name, `${x},${z}`).toBe('the fountain');
      }
    expect(round).toBeGreaterThan(12);
  });

  it('once the drone is awake the lamp has no prompt, and the fountain opens from right beside it too', () => {
    const sim = parkWithSleepingDrone();
    const lamp = sim.machine(sim.drones.oldHomeId())!;
    expect(sim.drones.wakeOld()).toBe(true);
    expect(sim.drones.nearSleepingLamp({ roofId: GROUND, x: lamp.x + 1.5, z: lamp.z + 0.5 })).toBeUndefined();
    expect(pickAt(sim, lamp.x + 1.5, lamp.z + 1.5)?.name).toBe('the fountain');
  });
});
