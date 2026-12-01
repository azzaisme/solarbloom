import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { MachineData } from '../src/core/types';
import { POWER } from '../src/data/power';
import type { PowerSky } from '../src/gameplay/PowerEnv';
import { Sim } from '../src/gameplay/Sim';

const DAY: PowerSky = { sun: 1, solar: 1, cloudy: false, wind: 0, dark: 0 };

/** A sim with a 10 W generator and a 3 W pump type, and some Wire in the backpack. */
function world(wires = 5) {
  const sim = new Sim(createInitialState(7));
  sim.power.skyOverride = () => DAY;
  sim.power.register('gen', { source: () => 10 });
  sim.power.register('pump', { consumer: { shed: 'pump', draw: 3 } });
  sim.inventory.add('wire', wires);
  const put = (type: string, x: number, z: number, size = 1): MachineData => {
    const m = { id: sim.newId('m'), type, roofId: GROUND, x, z, size, boostUntil: 0, timer: 0, charge: 0 } as unknown as MachineData;
    sim.state.machines.push(m);
    return m;
  };
  return { sim, put };
}

describe('power wires placed by hand', () => {
  it('a wire joins two pieces that stand apart, on top of touching and relay range, and costs one Wire', () => {
    const { sim, put } = world(3);
    const g = put('gen', 0, 0);
    const p = put('pump', 8, 0); // not touching, no relay
    expect(sim.power.networkOf(p)).not.toBe(sim.power.networkOf(g));
    expect(sim.power.isPowered(p)).toBe(false);
    expect(sim.wires.connect(g, p)).toEqual({ done: 'joined' });
    expect(sim.inventory.count('wire')).toBe(2);
    const net = sim.power.networkOf(g)!;
    expect(sim.power.networkOf(p)).toBe(net);
    expect(sim.power.isPowered(p)).toBe(true);
    expect(net.wires.map(([a, b]) => [a.id, b.id])).toEqual([[g.id, p.id]]);
    // the old joining still works beside it: a pump touching the generator shares the network with no wire
    const touching = put('pump', 1, 0);
    const now = sim.power.networkOf(g)!; // (a new piece rebuilds the networks)
    expect(sim.power.networkOf(touching)).toBe(now);
    expect(sim.power.networkOf(p)).toBe(now);
    // the wire runs between them, so the Power view can find the network from a point along it
    expect(sim.power.networkNear(GROUND, 4.5, 0.6, 0.3)).toBe(now);
  });

  it('wires chain: a panel, a far relay and a far machine all share one network', () => {
    const { sim, put } = world();
    const g = put('gen', 0, 0);
    const r = put('relay', 0, 10);
    const p = put('pump', 0, 20);
    sim.wires.connect(g, r);
    sim.wires.connect(r, p);
    expect(sim.power.networkOf(p)).toBe(sim.power.networkOf(g));
  });

  it('a wire reaches 12 squares, centre to centre, and no further', () => {
    const { sim, put } = world();
    const g = put('gen', 0, 0);
    const ok = put('pump', POWER.wire.reach, 0);
    const far = put('pump', 0, POWER.wire.reach + 1);
    expect(POWER.wire.reach).toBe(12);
    expect(sim.wires.problem(g, ok)).toBeUndefined();
    const r = sim.wires.connect(g, far);
    expect(r).toEqual({ problem: expect.stringContaining('Too far') });
    expect(sim.wires.all()).toEqual([]);
    expect(sim.inventory.count('wire')).toBe(5); // nothing paid
    expect(sim.power.networkOf(far)).not.toBe(sim.power.networkOf(g));
  });

  it('only pieces on the grid take a wire; a piece cannot be wired to itself; no Wire, no wire', () => {
    const { sim, put } = world(0);
    const g = put('gen', 0, 0);
    const p = put('pump', 4, 0);
    const chest = put('chest', 2, 0);
    expect(sim.wires.wireable(chest)).toBe(false);
    expect(sim.wires.problem(g, chest)).toMatch(/power/);
    expect(sim.wires.problem(g, g)).toMatch(/second/);
    expect(sim.wires.connect(g, p)).toEqual({ problem: expect.stringContaining('Wire') });
    sim.inventory.add('wire', 1);
    expect(sim.wires.connect(g, p)).toEqual({ done: 'joined' });
  });

  it('picking the same two again takes the wire down and gives the Wire back; so does Remove aimed at it', () => {
    const { sim, put } = world(2);
    const g = put('gen', 0, 0);
    const p = put('pump', 8, 0);
    sim.wires.connect(g, p);
    expect(sim.inventory.count('wire')).toBe(1);
    expect(sim.wires.connect(p, g)).toEqual({ done: 'removed' }); // either way round
    expect(sim.wires.all()).toEqual([]);
    expect(sim.inventory.count('wire')).toBe(2);
    expect(sim.power.networkOf(p)).not.toBe(sim.power.networkOf(g));
    // Remove mode: the wire nearest the square aimed at, within reach of its line
    sim.wires.connect(g, p);
    expect(sim.wires.near(GROUND, 4.5, 2, 0.6)).toBeUndefined(); // off the line
    const w = sim.wires.near(GROUND, 4.5, 0.8, 0.6)!;
    expect(w).toEqual([g.id, p.id]);
    expect(sim.wires.remove(w)).toBe(true);
    expect(sim.inventory.count('wire')).toBe(2);
    expect(sim.state.power?.wires).toBeUndefined(); // nothing left: the save stays as it was
  });

  it('taking a piece down takes its wires with it and gives them back', () => {
    const { sim } = world(0);
    sim.inventory.add('wire', 4);
    // real buildable pieces this time, so BuildSystem.remove runs
    const a = sim.state.machines.find((m) => m.type === 'solar')!; // the starter panel (never removed)
    const b = { id: sim.newId('m'), type: 'battery', roofId: GROUND, x: a.x + 6, z: a.z, size: 1, boostUntil: 0, timer: 0, charge: 0 } as MachineData;
    sim.state.machines.push(b);
    sim.grid.indexMachine(b);
    expect(sim.wires.connect(a, b)).toEqual({ done: 'joined' });
    expect(sim.inventory.count('wire')).toBe(3);
    expect(sim.build.remove(b.id)).toBe(true);
    expect(sim.wires.all()).toEqual([]);
    expect(sim.inventory.count('wire')).toBeGreaterThanOrEqual(4);
  });

  it('a tripped relay at one end carries nothing until it is reset', () => {
    const { sim, put } = world();
    const g = put('gen', 0, 0);
    const r = put('relay', 0, 10); // further than a relay feeds a machine by itself (POWER.pole.attachReach)
    const pump = put('pump', 10, 10);
    expect(POWER.pole.attachReach).toBeLessThan(10);
    sim.wires.connect(g, r);
    sim.wires.connect(r, pump);
    expect(sim.power.isPowered(pump)).toBe(true);
    r.tripped = true;
    sim.power.invalidate();
    expect(sim.power.isPowered(pump)).toBe(false);
    expect(sim.power.reset(r)).toBe(true);
    expect(sim.power.isPowered(pump)).toBe(true);
  });

  it('wires go into the save and come back; an old save with none loads with none', () => {
    const saver = new SaveService(undefined);
    const { sim, put } = world();
    const g = put('gen', 0, 0);
    const p = put('pump', 8, 0);
    sim.wires.connect(g, p);
    const copy = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    copy.power.register('gen', { source: () => 10 });
    copy.power.register('pump', { consumer: { shed: 'pump', draw: 3 } });
    expect(copy.wires.all()).toEqual([[g.id, p.id]]);
    expect(copy.power.networkOf(copy.machine(p.id))).toBe(copy.power.networkOf(copy.machine(g.id)));
    const old = new Sim(createInitialState(9));
    expect(old.wires.all()).toEqual([]);
    expect(old.state.power?.wires).toBeUndefined();
  });
});
