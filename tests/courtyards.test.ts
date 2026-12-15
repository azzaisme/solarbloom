import { expect, it } from 'vitest';
import { CHUNK } from '../src/core/Hash';
import { OLD_CITY } from '../src/data/oldcity';
import { headlessApp } from './helpers';
import { createInitialState, GROUND } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { courtyard, derelictCourt } from '../src/rendering/Courtyards';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import { fromTile } from '../src/rendering/transitions/EndStates';
import { snagGeo } from '../src/rendering/Flora';

it('keeps dead beds until restored, including in a fully revealed district', ({ onTestFinished }) => {
  const sim = new Sim(createInitialState(7));
  sim.areas.fog = () => 'cleared';
  const { root, device, destroy } = headlessApp();
  onTestFinished(destroy);
  const renderer = new ChunkRenderer(sim, root, device);
  for (const [area, kind, style] of [
    ['oldMarket', 'orchard', 'wildflower-meadow'],
    ['spireHeights', 'parking', 'clover-lawn'],
  ] as const) {
    const t = sim.areas.tiles(area).find(q => derelictCourt(q) === kind)!;
    expect(t, area).toBeDefined();
    expect(renderer.styleFor(t, false)).toBeUndefined();
    sim.restoration.beginGrowth(t, 'pulse', 0.8);
    expect(derelictCourt(fromTile(t, t.tr!)!)).toBe(kind);
    sim.restoration.tick(1);
    expect(t.feature).toBe('paving');
    expect(derelictCourt(t)).toBeUndefined();
    expect(renderer.styleFor(t, false)?.id).toBe(style);
    const laid = { ...t, laid: 'paving' as const, laidStyle: 'cobbles' };
    expect(renderer.styleFor(laid, false)?.id).toBe('cobbles');
    for (const override of [{ blocked: true }, { ramp: true }, { occupantId: 'machine' }, { feature: 'road' as const }, { level: undefined }])
      expect(courtyard({ ...t, ...override })).toBeUndefined();
  }
});

it('keeps park walks and landmark plazas intact and plants across backstreet chunk boundaries', () => {
  const sim = new Sim(createInitialState(7));
  const at = (x: number, z: number) => courtyard(sim.grid.get(GROUND, x, z)!);
  for (const t of sim.areas.tiles('park')) expect(courtyard(t)).toBeUndefined();
  expect(at(35, 17)).toBeUndefined();
  expect(at(67, 7)).toBeUndefined();
  let joins = 0;
  for (let z = 20; z < 44; z++) if (at(-49, z) && at(-49, z)?.id === at(-48, z)?.id) joins++;
  expect(joins).toBeGreaterThan(0);
});

it('builds finite, cached dead wood meshes', () => {
  for (let i = 0; i < 5; i++) {
    const g = snagGeo(i);
    expect(g).toBe(snagGeo(i + 5));
    expect(g.pos.every(Number.isFinite) && g.nrm.every(Number.isFinite)).toBe(true);
    expect(g.height).toBeGreaterThan(0.3);
  }
});

it('breaks up large expanses of paving without losing the majority of the hardscape', () => {
  const sim = new Sim(createInitialState(7));
  let paved = 0, parking = 0, orchard = 0;
  const first = OLD_CITY.min * CHUNK, end = (OLD_CITY.max + 1) * CHUNK;
  for (let z = first; z < end; z++) for (let x = first; x < end; x++) {
    const t = sim.grid.get(GROUND, x, z)!;
    if (t.feature !== 'paving' || t.blocked || t.occupantId) continue;
    paved++;
    const bed = derelictCourt(t);
    if (bed === 'orchard') orchard++;
    if (bed === 'parking') parking++;
  }
  console.log({ paved, parking, orchard });
  expect(Math.min(parking, orchard)).toBeGreaterThan(paved * 0.1);
  expect(parking + orchard).toBeLessThan(paved * 0.5);
});
