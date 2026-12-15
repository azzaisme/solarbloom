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
  expect(sim.water.flow!.depth(-3, RIVER.mill)).toBe(0);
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
  const estuary = sim.water.flow!.depth(-3, 39);
  sim.water.draw(body.id, body.capacity);
  expect(sim.water.flow!.depth(-3, 22)).toBe(0);
  expect(sim.water.flow!.depth(-3, 39)).toBe(estuary);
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
  expect(s.water.flow!.depth(EAST.lip, EAST.z)).toBe(0);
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
  expect(sim.water.fill(MILL.intake,2*full)).toBeCloseTo(sim.water.body(MILL.intake)!.capacity);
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

it('keeps the estuary dry if the lower basin is emptied independently', () => {
  const sim = openIsland(island());
  sim.state.time += 45;
  sim.water.tick(45);
  const lower = sim.water.body('-3,38')!;
  const upper = sim.water.amountOf('-3,16');
  const taken = sim.water.draw(lower.id, lower.capacity);
  expect(taken).toBeGreaterThan(0);
  expect(riverFront(sim)).toBe(RIVER.lockExit - 1);
  const save = new SaveService(undefined);
  const reload = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(riverFront(reload)).toBe(RIVER.lockExit - 1);
  expect(reload.water.fill(lower.id, taken)).toBeCloseTo(taken);
  expect(riverFront(reload)).toBe(RIVER.mouth);
  expect(reload.water.amountOf('-3,16')).toBeCloseTo(upper);
});

it('fills the rill before the drop and retains both cascades in the same view', async () => {
  const { springFlow } = await import('../src/rendering/IslandFalls');
  const { millFall } = await import('../src/rendering/IslandMill');
  const { nearestLife, setWaterLife } = await import('../src/rendering/WaterLife');
  const { LOOK } = await import('../src/data/look');
  const mesh = { tri() {}, patch() {} } as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder;
  const spring = (z: number) => springFlow(mesh, 0, 1, () => true, false, z).life;
  expect(spring(-1)).toHaveLength(0);
  for (let z = RIVER.spring; z < RIVER.lip; z++) {
    const life = spring(z);
    expect(life).toHaveLength(1);
    expect(life[0].z + life[0].reach!).toBeCloseTo(z + 1);
  }
  const all = [...spring(RIVER.mouth), ...millFall(levelAt(-3, 22, ISLAND_GEN), 1, true)];
  setWaterLife('both-falls', all);
  try {
    const { radius, max } = LOOK.waterLife;
    for (const z of [14, 22, 27]) {
      const visible = nearestLife(-2, z, radius, max);
      for (const kind of ['sheet', 'foam', 'spray'] as const)
        expect(visible.get(kind)).toEqual(expect.arrayContaining(all.filter(s => s.kind === kind)));
    }
  } finally {
    setWaterLife('both-falls', []);
  }
});

it('drives the paddles downstream only under supply and shuts off spray at low flow', async () => {
  const { millFall, hub, wheelTurn } = await import('../src/rendering/IslandMill');
  expect(millFall(0, 0, true)).toEqual([]);
  const low = millFall(0, .04, true);
  const full = millFall(0, 1, true);
  expect(low.some(s => s.kind === 'spray')).toBe(false);
  expect(low[0].size).toBeLessThan(full[0].size);
  expect(full.some(s => s.kind === 'spray')).toBe(true);
  const feeds = (s: typeof low[number]) => s.kind === 'sheet' && s.x === hub.x && s.y > hub.y;
  expect(full.some(feeds)).toBe(true);
  expect(low.some(feeds)).toBe(false);
  expect(millFall(0, 1, false).some(feeds)).toBe(false);
  expect(wheelTurn(35, 10, 0)).toBe(35);
  expect(wheelTurn(0, 1, 1)).toBeGreaterThan(0);
  expect(wheelTurn(0, 1, .5)).toBeCloseTo(wheelTurn(0, .5, 1));
});

it('brings the eastern flume past the rim and lands its spray inside the deep pond', async () => {
  const { spillway } = await import('../src/rendering/IslandFalls');
  const mesh = { add() {} } as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder;
  const sim = openIsland(island());
  const x = EAST.lip - 1;
  const emit = (flow: number) => spillway(mesh, x, EAST.z, 2.4, 0, true, flow, true);
  expect(emit(0)).toHaveLength(0);
  expect(emit(.1).some(s => s.kind === 'spray')).toBe(false);
  const [race, drop, foam, spray] = emit(1);
  expect(drop.x).toBeGreaterThan(EAST.lip);
  expect(race.x + race.reach!).toBeCloseTo(drop.x, 1);
  expect(drop.x + drop.reach!).toBeCloseTo(foam.x);
  expect(spray.x).toBe(foam.x);
  const tile = sim.grid.get(GROUND, Math.floor(foam.x), Math.floor(foam.z));
  expect(sim.water.bodyAt(tile)?.id).toBe(EAST.pond);
});

it('connects the moving water to both pool elevations and the wheel chute', async () => {
  const { millFall, hub } = await import('../src/rendering/IslandMill');
  const { WATER } = await import('../src/rendering/Water');
  const { levelY } = await import('../src/core/Height');
  const { cascadeGeo } = await import('../src/rendering/Cascade');
  const geo = cascadeGeo();
  expect(Math.max(...geo.idx)).toBeLessThan(geo.pos.length / 3);
  for (let i = 0; i < geo.pos.length; i += 3) {
    const t = geo.pos[i];
    expect(geo.pos[i + 1]).toBeCloseTo(1 - t * t);
    expect(Math.hypot(...geo.nrm.slice(i, i + 3))).toBeCloseTo(1);
  }
  const pool = levelY(1) + .083 - WATER.drop;
  for (const flow of [.1, .4, 1]) {
    const sheets = millFall(levelY(0), flow, true).filter(s => s.kind === 'sheet');
    const main = sheets.filter(s => s.x !== hub.x);
    expect(main).toHaveLength(4);
    for (const s of main) {
      expect(s.y + s.range).toBeCloseTo(pool);
      expect(s.y).toBeCloseTo(levelY(0) + .083 - WATER.drop);
      expect(s.z).toBeLessThanOrEqual(RIVER.mill);
      expect(s.z + s.reach!).toBeGreaterThan(RIVER.mill);
    }
    const [race, feed] = sheets.filter(s => s.x === hub.x);
    expect(race.y + race.range).toBeCloseTo(pool);
    expect(race.z + race.reach!).toBeCloseTo(feed.z);
    expect(race.y).toBeCloseTo(feed.y + feed.range);
  }
});

it('joins both mill verges across tile seams and leaves adjacent tile centres clear', async () => {
  const { millShoulder } = await import('../src/rendering/IslandFalls');
  for (const centre of [-6, 2]) for (const side of [-1, 1]) {
    let previous: number[] = [];
    for (let z = 21; z < 24; z++) {
      const patches: number[][] = [];
      const mesh = { tri() {}, patch: (g: {pos:number[]}) => patches.push(g.pos) };
      millShoulder(mesh as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder,
        z, side, 24-z, 23-z, 0, true, false, centre);
      const slope = patches.find(points => points.includes(z) && points.includes(z + 1))!;
      const edge = (at:number) => slope.filter((_, i, all) => all[i-i%3+2] === at);
      if (previous.length) expect(edge(z)).toEqual(previous);
      previous = edge(z+1);
      for (let i = 0; i < slope.length; i += 3)
        expect(Math.abs(slope[i] - centre)).toBeLessThan(1.5);
    }
  }
});

it('holds a pool above the sleeping Sea Lock, then releases it into the estuary', () => {
  const sim = openIsland(island());
  sim.state.areas.saltwind.fog = 'frontier';
  sim.state.time += 45;
  sim.water.tick(45);
  const flow = sim.water.flow!;
  expect(flow.front).toBe(RIVER.lock - 1);
  expect(flow.depth(-3, RIVER.lock - 1)).toBeGreaterThan(.9);
  expect(flow.total(1)).toBe(0);
  sim.areas.clear('saltwind', true);
  sim.state.time += 6;
  sim.water.tick(6);
  expect(flow.total(1)).toBeGreaterThan(0);
  expect(flow.depth(-3, RIVER.lock - 1)).toBeLessThan(.95);
});

it('diverts around a snag until Bloombot restores the bank and respects local pump reach', () => {
  const sim = openIsland(island());
  const bank = sim.grid.get(GROUND, -4, 26)!;
  const source = sim.water.body('-3,16')!;
  sim.state.time += 8;
  sim.water.tick(8);
  expect(sim.water.amountOf(source.id)).toBeGreaterThan(0);
  expect(sim.water.available(bank, source, 1)).toBe(false);
  expect(sim.water.drawNear(bank, 1)).toBe(0);
  sim.state.time += 15;
  sim.water.tick(15);
  const flow = sim.water.flow!;
  expect(sim.water.available(bank, source, 1)).toBe(true);
  expect(flow.at(-3, 26)!.discharge).toBe(0);
  expect(flow.at(-2, 26)!.discharge).toBeGreaterThan(0);
  sim.restoration.complete(bank, 'pulse', undefined, true);
  sim.state.time++;
  sim.water.tick(1);
  expect(flow.at(-3, 26)!.discharge).toBeGreaterThan(0);
  expect(sim.water.drawNear(bank, 1)).toBe(1);
});

it('accounts for every unit entering, leaving and backing up across both channels', () => {
  const flow = openIsland(island()).water.flow!;
  const stored = () => flow.snapshot().reduce((sum, v) => sum + v, 0);
  for (let i = 0; i < 100; i++) {
    const before = stored();
    const west = i < 65 ? 42 : 0;
    flow.advance(1, west, 50, i < 38, i % 3 === 0);
    expect(stored() + flow.sea + flow.overflow).toBeCloseTo(before + west + 50, 7);
    for (const [g, b] of flow.bodies.entries()) {
      expect(flow.total(g)).toBeLessThanOrEqual(b.capacity + 1e-8);
      expect(flow.total(g)).toBeGreaterThanOrEqual(0);
    }
  }
});

it('preserves the uneven water surface through save and reload', () => {
  const save = new SaveService(undefined);
  const sim = openIsland(island());
  sim.state.time += 18;
  sim.water.tick(18);
  const reload = new Sim(save.deserialize(save.serialize(sim.state))!);
  expect(reload.water.flow!.snapshot()).toEqual(sim.water.flow!.snapshot());
  expect(openIsland(new Sim(createInitialState(7))).water.flow).toBeUndefined();
});
