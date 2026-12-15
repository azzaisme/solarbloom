import { TUNING } from '../src/data/tuning';
import { SaveService } from '../src/app/SaveService';
import { canStep, rampAt } from '../src/core/Height';
import { it, expect } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { REGIONS, KEEPERS } from '../src/data/oldcity';
import { ISLAND_GEN, setPieceAt, seaCell } from '../src/core/OldCityLayout';
import { openIsland } from './helpers';

function island() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
}

it('keeps authored shore locations and both cave entrances reachable before upgrades', () => {
  const s = island(),
    w = new Walker(s);
  for (let x = -96; x < 112; x++)
    for (let z = -96; z < 112; z++) if (setPieceAt(x, z)) expect(seaCell(x, z, ISLAND_GEN), [x, z].join()).toBe(false);
  for (const [x, z] of [
    [8, 12],
    [4, 38],
    [5, 41],
    [10, 20],
    [9, 44],
  ])
    expect(w.pathOrNearest(GROUND, 8.5, 45.5, (u, v) => u === x && z === v, { x, z }).reached, [x, z].join()).toBe(
      true,
    );
  expect(w.walkable(GROUND, 3, 39)).toBe(false);
  expect(s.build.footprintProblem(GROUND, 4, 39, 1, ['polluted'])).toContain('cave');
  expect(w.pathOrNearest(GROUND, 8.5, 45.5, (x, z) => x === -6 && z === 39, { x: -6, z: 39 }).reached).toBe(false);
});
it('reaches every landmark, Keeper, seam and gate with reversible steps after unlocking', () => {
  const s = openIsland(island()),
    w = new Walker(s);
  for (const r of REGIONS) {
    const [x, z] = r.gate.cells[0];
    for (const p of [r.landmark, KEEPERS.find((k) => k.id === r.keeper)!, r.seam, { x, z }]) {
      const result = w.pathOrNearest(GROUND, 9.5, 45.5, (u, v) => Math.hypot(u - p.x, v - p.z) <= 1.5, p, 22000);
      expect(result.reached, r.id + ' ' + [p.x, p.z]).toBe(true);
      let u = 9,
        v = 45;
      for (const step of result.path) {
        const a = Math.floor(step.x),
          b = Math.floor(step.z);
        expect(w.stepOk(GROUND, a, b, u, v)).toBe(true);
        u = a;
        v = b;
      }
    }
  }
}, 30000);

it('approaches each sealed border from the open side and returns after the gate lifts', () => {
  const s = island();
  const w = new Walker(s);
  s.areas.clear('park', true);
  for (const r of REGIONS) {
    const { x, z } = r.landmark;
    const approach = () =>
      w.pathOrNearest(GROUND, 9.5, 45.5, (a, b) => Math.hypot(a - x, b - z) <= 1.5, { x, z }, 22000);
    expect(approach().reached, r.id).toBe(false);
    const [u, v] = r.gate.cells[0];
    const edge = w.pathOrNearest(
      GROUND,
      9.5,
      45.5,
      (a, b) => r.gate.cells.some(([i, j]) => Math.hypot(i - a, j - b) <= (r.gate.kind === 'cliff' ? 2.5 : 1.5)),
      { x: u, z: v },
      22000,
    );
    expect(edge.reached, r.id).toBe(true);
    // Bypass the material/ability cost only. Walker still uses live fog,
    // fence, footprint and terrace checks on both sides of this gate.
    expect(s.gates.open(r.gate.id, true)).toBe(true);
    const p = approach().path.at(-1)!;
    expect(Math.hypot(Math.floor(p.x) - x, Math.floor(p.z) - z), r.id).toBeLessThanOrEqual(1.5);
    expect(w.pathOrNearest(GROUND, p.x, p.z, (a, b) => a === 9 && b === 45, { x: 9, z: 45 }, 22000).reached, r.id).toBe(
      true,
    );
    s.areas.clear(r.id, true);
  }
}, 30000);
it('keeps both ends of every grade connected and every set piece off the slope', () => {
  for (let z = -96; z <= 111; z++)
    for (let x = -96; x <= 111; x++) {
      const h = rampAt(x, z, ISLAND_GEN);
      if (!h) continue;
      const dx = h.ramp.dir === 'e' ? 1 : 0,
        dz = dx - 1;
      expect(setPieceAt(x, z), [x, z].join()).toBeUndefined();
      for (const d of [-1, 1]) expect(canStep(x, z, x + d * dx, z + d * dz, ISLAND_GEN), [x, z].join()).toBe(true);
    }
});

it('recovers the same buddy at the market landing, gate, grove bridge and summit after travel and reload', () => {
  const save = new SaveService(undefined);
  let sim = openIsland(island());
  sim.advance(0.3);
  sim.drones.wakeOld();
  const id = sim.state.drones.find((d) => d.old)!.id;
  for (const [x, z] of [
    [16, 7],
    [24, 11],
    [-19, 8],
    [57, -63],
    [9, 45],
    [11, 39], [12, 47],
  ]) {
    const bot = { roofId: GROUND, x: x + 0.5, z: z + 0.5, facing: 0 };
    sim.state.bot = sim.bot = bot;
    sim.tick();
    for (const pass of [0, 1]) {
      if (pass) {
        sim = new Sim(save.deserialize(save.serialize(sim.state))!);
        sim.bot = sim.state.bot!;
        sim.tick();
      }
      expect(sim.state.bot).toEqual(bot);
      expect(new Walker(sim).fits(GROUND, bot.x, bot.z), [x, z].join()).toBe(true);
      const buddies = sim.state.drones.filter((d) => d.old);
      expect(buddies.map((d) => d.id)).toEqual([id]);
      const distance = () => Math.hypot(buddies[0].px - bot.x, buddies[0].pz - bot.z);
      const { workNearBot, catchupDistance, followSpeed } = TUNING.drone.old;
      for (let i = 0; distance() > workNearBot && i < Math.ceil(catchupDistance / followSpeed / TUNING.simStep); i++)
        sim.tick();
      expect(distance()).toBeLessThanOrEqual(workNearBot);
    }
  }
});

it('returns through both sandstone passages and off every shelf cell before and after the rush', () => {
  const sim = island();
  const walker = new Walker(sim);
  for (const wet of [false, true]) {
    if (wet) {
      sim.areas.clear('cistern', true);
      sim.advance(45);
    }
    for (const [x, z] of [[4, 39], [5, 40], [11, 38], [12, 40], [11, 45], [12, 45], [11, 46], [12, 46], [13, 46], [12, 47], [13, 47]]) {
      const path = walker.pathOrNearest(GROUND, 8.5, 45.5, (u,v) => u === x && v === z, {x,z});
      expect(path.reached, [x,z,wet].join()).toBe(true);
      expect(walker.pathOrNearest(GROUND, x+.5, z+.5, (u,v) => u === 8 && v === 45, {x:8,z:45}).reached).toBe(true);
    }
    for (const x of [3,6,10,13]) for (let z = 38; z <= 40; z++) expect(walker.walkable(GROUND,x,z)).toBe(false);
    expect(sim.build.footprintProblem(GROUND, 11, 39, 1, ['polluted'])).toContain('cave');
    expect(walker.walkable(GROUND, 13, 48)).toBe(false);
  }
});

it('keeps gate markings, open bridges and uphill bearings consistent with the route', async () => {
  const { islandRoutes, uphill } = await import('../src/ui/IslandRoutes');
  const sim = island();
  for (const {x,z} of islandRoutes(sim))
    expect(sim.areas.fog(sim.areas.map.areaOfCell(Math.floor(x),Math.floor(z)))).not.toBe('hidden');
  const marks = islandRoutes(openIsland(sim));
  expect(marks.filter(m => m.bridge)).toHaveLength(4);
  expect(marks.some(m => m.text.includes('closed'))).toBe(false);
  for (const [x,z,bearing] of [[24,13,0],[-15,7,3],[37,7,1],[8,42,0]]) {
    const r = rampAt(x,z,ISLAND_GEN)!.ramp;
    expect(uphill(r)).toBe(bearing);
    expect(marks.some(m => m.x === r.x+r.w/2 && m.z === r.z+r.d/2)).toBe(true);
  }
});

it('lets visiting Keepers traverse both bridge approaches and stops when a tending tile is blocked', () => {
  const sim = openIsland(island());
  const w = new Walker(sim);
  for (const [x,z,u,v] of [[-19,12,-19,3],[-19,3,-19,12],[11,41,11,37],[11,37,11,41]]) {
    const path = sim.keepers.pathTo('pylon',{x:x+.5,z:z+.5},{x:u+.5,z:v+.5});
    expect(path?.length, [x,z].join()).toBeGreaterThan(0);
    let a = x, b = z;
    for (const step of path!) {
      const i = Math.floor(step.x), j = Math.floor(step.z);
      expect(w.stepOk(GROUND,a,b,i,j)).toBe(true);
      a=i; b=j;
    }
  }
  const id = 'pylon', start = sim.keepers.pose(id);
  const tile = sim.grid.get(GROUND,11,39)!;
  sim.state.salvage!.keepers[id] = {step:'request1', tending:{x:tile.x,z:tile.z}};
  sim.keepers.tick(.1);
  expect(start.to).toBeUndefined();
  expect(sim.keepers.tendingAt(id)).toBeUndefined();
});

it('opens the island approach with Clock Plaza, repairs older saves and stops before the mainland', async () => {
  const { islandRoutes } = await import('../src/ui/IslandRoutes');
  const sim = island();
  const strip = sim.areas.map.areaOfCell(103, 7);
  expect(sim.areas.fog(strip)).toBe('hidden');
  openIsland(sim);
  expect(sim.areas.fog(strip)).not.toBe('hidden');
  expect(islandRoutes(sim).some(m => m.text.includes('Long Causeway'))).toBe(true);
  const w = new Walker(sim);
  for (const z of [7, 8]) {
    expect(w.pathOrNearest(GROUND, 57.5, -62.5, (x, v) => x === 103 && v === z, { x: 103, z }, 22000).reached).toBe(true);
    expect(w.pathOrNearest(GROUND, 103.5, z + 0.5, (x, v) => x === 9 && v === 45, { x: 9, z: 45 }, 22000).reached).toBe(true);
    expect(w.walkable(GROUND, 104, z)).toBe(false);
  }
  delete sim.state.areas[strip];
  const save = new SaveService(undefined);
  const loaded = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(loaded.areas.fog(strip)).toBe('frontier');
  expect(new Walker(loaded).walkable(GROUND, 103, 7)).toBe(true);
});

it('guides around a cliff even when the goal is one tile across the drop', async () => {
  const { trailRoute } = await import('../src/gameplay/TrailRoute');
  const sim = openIsland(island());
  const walker = new Walker(sim);
  const route = trailRoute(sim, walker, { roofId: GROUND, x: 57.5, z: -58.5, facing: 0 },
    { roofId: GROUND, x: 58.5, z: -58.5, cell: { x: 58, z: -59 }, kind: 'spot', name: 'Lower terrace' });
  expect(route.reached).toBe(true);
  expect(route.points.length).toBeGreaterThan(10);
});

it('connects every Keeper request patch to the trails, including the ring of stumps', () => {
  const s = openIsland(island());
  const reachable = new Walker(s).costsFrom(GROUND, 9.5, 45.5, 40000, 500);
  for (const region of REGIONS) {
    const tiles = [...s.keepers.patchTiles(region.keeper)];
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles)
      expect(reachable.has(tile.x + ',' + tile.z), region.id + ' ' + tile.id).toBe(true);
  }
});
