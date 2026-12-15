import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { levelAt } from '../src/core/Height';
import { ISLAND_GEN, seaCell } from '../src/core/OldCityLayout';
import { EAST, eastFront, canal, downstream, riverFront, RIVER } from '../src/core/IslandRiver';
import { Sim } from '../src/gameplay/Sim';
import { SaveService } from '../src/app/SaveService';
import { openIsland } from './helpers';
function island() {
  const state = createInitialState(7);
  state.layers[0].gen = ISLAND_GEN;
  return new Sim(state);
}
it('drains every channel tile to the sea without rising or cycling', () => {
  for (let z = RIVER.spring; z < RIVER.mouth; z++)
    for (let x = -5; x <= 1; x++) {
      if (!canal(x, z) && !(x === -3 && z < 16)) continue;
      let cell = { x, z };
      const seen = new Set<string>();
      while (cell.z < RIVER.mouth) {
        const id = cell.x + ',' + cell.z;
        expect(seen.has(id)).toBe(false);
        seen.add(id);
        const next = downstream(cell.x, cell.z);
        expect(next.z < 16 || canal(next.x, next.z) || seaCell(next.x, next.z, ISLAND_GEN)).toBe(true);
        expect(levelAt(next.x, next.z, ISLAND_GEN)).toBeLessThanOrEqual(levelAt(cell.x, cell.z, ISLAND_GEN));
        cell = next;
      }
      expect(seaCell(cell.x, cell.z, ISLAND_GEN)).toBe(true);
    }
});
it('holds both sides of the bridge dry then resumes the one-time rush after a reload', () => {
  let sim = island();
  const save = new SaveService(undefined);
  function advance(seconds: number) {
    sim.state.time += seconds;
    sim.water.tick(seconds);
  }
  advance(45);
  expect(riverFront(sim)).toBe(-1);
  for (const z of [16, 38]) expect(sim.water.levelOf('-3,' + z)).toBe(0);
  openIsland(sim);
  advance(8);
  expect(riverFront(sim)).toBeGreaterThanOrEqual(RIVER.lip);
  expect(riverFront(sim)).toBeLessThan(RIVER.mill);
  expect(riverFront(sim, true)).toBe(RIVER.mouth);
  const shore = sim.grid.get(GROUND, -4, 22)!;
  expect(shore.ground).toBe('polluted');
  advance(9);
  const at = riverFront(sim);
  expect(at).toBeGreaterThan(RIVER.mill);
  const again = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(riverFront(again)).toBe(at);
  advance(28);
  again.state.time += 28;
  again.water.tick(28);
  expect(riverFront(again)).toBe(RIVER.mouth);
  expect(again.water.levelOf('-3,16')).toBeCloseTo(sim.water.levelOf('-3,16'));
  const body = sim.water.body('-3,16')!;
  sim.water.draw(body.id, body.capacity);
  expect(riverFront(sim)).toBe(-1);
  expect(sim.water.fill(body.id, body.capacity * 2)).toBeCloseTo(body.capacity);
  expect(riverFront(sim)).toBe(RIVER.mouth);
  expect(shore.ground).toBe('polluted');
});

it('keeps a dry spring free of water effects and spreads the restored fall across the pool', async () => {
  const { springFlow } = await import('../src/rendering/IslandFalls');
  const mesh = { tri() {}, patch() {} } as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder;
  const dry = springFlow(mesh, 0, 0, () => false);
  expect(dry.life).toHaveLength(0);
  expect(dry.rocks).toHaveLength(0);
  const wet = springFlow(mesh, 0, 1, () => true);
  const drops = wet.life.filter((s) => s.kind === 'sheet' && s.range > 1);
  expect(new Set(drops.map((d) => d.reach)).size).toBeGreaterThan(1);
  for (const d of drops) {
    const z = d.z + d.reach!;
    expect(canal(Math.floor(d.x), Math.floor(z))).toBe(true);
    expect(wet.life.some((s) => s.kind === 'foam' && s.x === d.x && s.z === z)).toBe(true);
  }
});

it('joins the spring wall and moss with continuous shading across detail levels', async () => {
  const { springWall } = await import('../src/rendering/IslandFalls');
  function edge(x: number, far: boolean) {
    const patches: import('../src/rendering/Shore').BankGeo[] = [];
    const sink = {
      tri() {},
      patch(g: import('../src/rendering/Shore').BankGeo) {
        patches.push(g);
      },
    };
    springWall(sink as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder, x, 3, 0, true, far);
    return patches.map(({ pos, nrm, col, idx }) => {
      expect(Math.max(...idx)).toBeLessThan(pos.length / 3);
      expect(idx.length).toBeGreaterThan(pos.length);
      const seam: number[][] = [];
      for (let i = 0; i < pos.length; i += 3) {
        const n = nrm.slice(i, i + 3);
        expect(Math.hypot(...n)).toBeCloseTo(1, 6);
        if (pos[i] === -4) seam.push([...pos.slice(i, i + 3), ...n, ...col.slice(i, i + 3)]);
      }
      expect(seam.length).toBeGreaterThan(1);
      return seam;
    });
  }
  expect(edge(-5, false)).toEqual(edge(-4, true));
});

it('runs the eastern flume downhill to the existing pond only while supplied', () => {
  const s = island();
  expect(eastFront(s)).toBe(-1);
  openIsland(s);
  s.state.time += 3;
  s.water.tick(3);
  expect(eastFront(s)).toBeGreaterThanOrEqual(EAST.first);
  expect(eastFront(s)).toBeLessThan(EAST.lip);
  expect(eastFront(s, true)).toBe(EAST.lip);
  for (let x = EAST.first; x < EAST.lip; x++) {
    expect(levelAt(x, EAST.z, ISLAND_GEN)).toBeGreaterThanOrEqual(levelAt(x + 1, EAST.z, ISLAND_GEN));
  }
  const body = s.water.body(EAST.pond)!;
  expect(body.tiles.has(s.grid.get(GROUND, EAST.lip, EAST.z)!.id)).toBe(true);
  s.state.time += 40;
  s.water.tick(40);
  expect(eastFront(s)).toBe(EAST.lip);
  s.water.draw(body.id, body.capacity);
  expect(eastFront(s)).toBe(-1);
});

it('diverts a finite canal supply to the repaired mill beds through interruption and reload', async () => {
  const { MILL, millSupply, millBed } = await import('../src/core/IslandRiver');
  const save = new SaveService(undefined);
  let sim = openIsland(island());
  const garden = () => sim.grid.get(GROUND, MILL.end, MILL.bend)!;
  const bank = () => sim.grid.get(GROUND, MILL.repairX, RIVER.mill)!;
  const amount = () => sim.water.amountOf(MILL.intake);
  const restore = (tile: ReturnType<typeof garden>) => {
    sim.restoration.complete(tile,'pulse',undefined,true);
  };
  restore(garden());
  sim.state.time += 45;
  sim.water.tick(45);
  expect(sim.water.isWatered(garden())).toBe(false);
  expect(sim.water.drawNear(garden(),1)).toBe(0);
  restore(bank());
  expect(millSupply(sim)).toBeGreaterThan(0);
  expect(sim.water.isWatered(garden())).toBe(true);
  expect(sim.water.wetness(garden())).toBe(0);
  const full = amount();
  expect(sim.water.drawNear(garden(),2)).toBe(2);
  expect(amount()).toBeCloseTo(full-2);
  sim = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(sim.water.isWatered(garden())).toBe(true);
  expect(amount()).toBeCloseTo(full-2);
  expect(sim.water.drawNear(garden(),full*2)).toBeCloseTo(full-2);
  expect(sim.water.isWatered(garden())).toBe(false);
  expect(sim.water.drawNear(garden(),1)).toBe(0);
  expect(sim.water.fill(MILL.intake,2*full)).toBeCloseTo(full);
  expect(sim.water.isWatered(garden())).toBe(true);
  for (let x=MILL.end;x<=MILL.repairX;x++) {
    expect(levelAt(x,MILL.bend,ISLAND_GEN)).toBe(0);
    expect(millBed(x,MILL.bend)).toBe(x <= MILL.end+1);
  }
  for (let z=RIVER.mill;z<=MILL.bend;z++) expect(levelAt(MILL.repairX,z,ISLAND_GEN)).toBe(0);
});

it('shelters the mill beds from decay only while the wheel has water or Cozy Mode is on', async () => {
  const {MILL} = await import('../src/core/IslandRiver');
  const sim = openIsland(island());
  sim.state.salvage!.tier = 1;
  sim.weather.forceForTest('sunny', Infinity);
  const bed = sim.grid.get(GROUND, MILL.end, MILL.bend)!;
  const bank = sim.grid.get(GROUND, MILL.repairX, RIVER.mill)!;
  for (const t of [bed,bank]) sim.restoration.complete(t,'pulse',undefined,true);
  sim.state.time += 45;
  sim.water.tick(45);
  const check = (seconds:number) => {
    sim.state.time += seconds;
    sim.decay.tick();
  };
  check(300);
  expect(bed.drySince).toBeUndefined();
  sim.water.draw(MILL.intake,sim.water.amountOf(MILL.intake));
  check(5);
  check(125);
  expect(sim.decay.wilting(bed)).toBe(true);
  sim.decay.setCozyMode(true);
  check(300);
  expect(bed.ground).toBe('restored');
  sim.decay.setCozyMode(false);
  check(5);
  check(245);
  expect(bed.ground).toBe('polluted');
});
