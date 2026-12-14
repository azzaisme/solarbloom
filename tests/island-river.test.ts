import { expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { levelAt } from '../src/core/Height';
import { ISLAND_GEN, seaCell } from '../src/core/OldCityLayout';
import { canal, downstream, riverFront, RIVER } from '../src/core/IslandRiver';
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
  const mesh = { tri() {} } as unknown as import('../src/rendering/ChunkRenderer').MeshBuilder;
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
