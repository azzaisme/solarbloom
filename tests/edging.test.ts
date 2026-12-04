import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import type { GameState } from '../src/core/types';
import { dragsAsRun } from '../src/app/BuildDrag';
import { EDGING_LOOK, EDGING_MATERIALS, EDGING_NAME } from '../src/data/edging';
import { GROUND_STYLES } from '../src/data/ground';
import { BED_INSET, cornerNear, dragEdges, EDGE_DRAG_MAX, Edging, edgeBetween, edgeCells, edgeKey, edgeNear, type Edge } from '../src/gameplay/Edging';
import { KEEPERS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { BOT, Walker } from '../src/gameplay/Walker';
import { edgingBoxes, type EdgingBox } from '../src/rendering/EdgingVisuals';
import { buildItem, buildItems, EDGING_TOOLS, groundHeads, groundTypeName, kindGroups, levelItems, menuPath, stepPiece } from '../src/ui/BuildCatalog';
import { edgingTool } from '../src/ui/Hud';
import { bannedIn } from '../src/ui/words';
import { makeSim, PAD } from './helpers';

/**
 * The park, cleared, and an open block of lawn `n` squares across where edging can go anywhere inside or round it
 * (every square open and walkable, no slope, nothing standing). Bloombot is kept well away.
 */
function park(n = 6) {
  const sim = new Sim(createInitialState(7));
  sim.areas.clear(PARK, true);
  const w = new Walker(sim);
  const tiles = sim.areas.tiles(PARK);
  const inPark = new Set(tiles.map((t) => `${t.x},${t.z}`));
  // the park block with the most open lawn already (flat, dry, in the park), then cleared of what stands on it
  let at: { x: number; z: number } | undefined;
  let best = -1;
  for (const t of tiles) {
    let n0 = 0;
    let ok = true;
    for (let dx = -1; dx <= n && ok; dx++)
      for (let dz = -1; dz <= n && ok; dz++) {
        const q = sim.grid.get(GROUND, t.x + dx, t.z + dz);
        ok = inPark.has(`${t.x + dx},${t.z + dz}`) && !!q && !q.ramp && q.feature !== 'water';
        if (ok && w.walkable(GROUND, q!.x, q!.z)) n0++;
      }
    if (ok && n0 > best) [best, at] = [n0, { x: t.x, z: t.z }];
  }
  if (!at) throw new Error('no block of park ground for edging');
  for (let dx = -1; dx <= n; dx++)
    for (let dz = -1; dz <= n; dz++) {
      const q = sim.grid.get(GROUND, at.x + dx, at.z + dz)!;
      q.blocked = false;
      q.occupantId = undefined;
      q.prop = undefined;
      if (q.feature !== 'lawn') q.feature = 'lawn';
    }
  w.solid = () => false;
  for (let dx = -1; dx <= n; dx++) for (let dz = -1; dz <= n; dz++) if (!w.walkable(GROUND, at.x + dx, at.z + dz)) throw new Error(`not walkable ${at.x + dx},${at.z + dz}`);
  sim.bot = { roofId: GROUND, x: at.x - 40, z: at.z - 40 };
  return { sim, w, at };
}

const h = (x: number, z: number): Edge => ({ dir: 'h', x, z });
const v = (x: number, z: number): Edge => ({ dir: 'v', x, z });

describe('edges between squares (#920)', () => {
  it('an edge lies between the two squares it names, and back', () => {
    expect(edgeCells(h(3, 5))).toEqual([{ x: 3, z: 4 }, { x: 3, z: 5 }]);
    expect(edgeCells(v(3, 5))).toEqual([{ x: 2, z: 5 }, { x: 3, z: 5 }]);
    expect(edgeBetween(3, 4, 3, 5)).toEqual(h(3, 5));
    expect(edgeBetween(3, 5, 2, 5)).toEqual(v(3, 5));
    expect(edgeBetween(3, 5, 4, 6)).toBeUndefined();
  });

  it('aiming picks the side of the square nearest the aim, or Bloombot’s side from the middle', () => {
    expect(edgeNear(3.1, 5.5)).toEqual(v(3, 5));
    expect(edgeNear(3.9, 5.5)).toEqual(v(4, 5));
    expect(edgeNear(3.5, 5.05)).toEqual(h(3, 5));
    expect(edgeNear(3.5, 5.95)).toEqual(h(3, 6));
    // a pad's aim, right in the middle: the side facing Bloombot
    expect(edgeNear(3.5, 5.5, { x: 3.5, z: 4.4 })).toEqual(h(3, 5));
    expect(edgeNear(3.5, 5.5, { x: 5.2, z: 5.5 })).toEqual(v(4, 5));
    expect(cornerNear(3.4, 5.6)).toEqual({ x: 3, z: 6 });
  });

  it('a drag lays a straight run, an L with one corner, or (Fill) a whole closed loop', () => {
    const run = dragEdges('line', { x: 0, z: 0 }, { x: 3, z: 0 });
    expect(run.map(edgeKey)).toEqual(['h0,0', 'h1,0', 'h2,0']);
    expect(dragEdges('line', { x: 3, z: 0 }, { x: 0, z: 0 }).map(edgeKey)).toEqual(['h2,0', 'h1,0', 'h0,0']);
    const L = dragEdges('line', { x: 0, z: 0 }, { x: 3, z: 2 });
    expect(L.map(edgeKey)).toEqual(['h0,0', 'h1,0', 'h2,0', 'v3,0', 'v3,1']);
    const loop = dragEdges('fill', { x: 0, z: 0 }, { x: 3, z: 2 });
    expect(loop.length).toBe(10);
    expect(new Set(loop.map(edgeKey)).size).toBe(10);
    // every corner of a closed loop has exactly two edges at it
    const at = new Map<string, number>();
    for (const e of loop)
      for (const c of e.dir === 'h' ? [[e.x, e.z], [e.x + 1, e.z]] : [[e.x, e.z], [e.x, e.z + 1]]) at.set(String(c), (at.get(String(c)) ?? 0) + 1);
    expect([...at.values()].every((n) => n === 2)).toBe(true);
    // a fill one row high is just the run
    expect(dragEdges('fill', { x: 0, z: 0 }, { x: 3, z: 0 }).map(edgeKey)).toEqual(run.map(edgeKey));
    expect(dragEdges('line', { x: 1, z: 1 }, { x: 1, z: 1 })).toEqual([]);
  });
});

describe('laying and picking up edging (#920)', () => {
  it('lays all three materials one or two courses high; only the two-high tool raises low edging', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 10);
    sim.inventory.add('timber', 10);
    sim.inventory.add('stone', 10);
    for (const [i, mat] of EDGING_MATERIALS.entries()) {
      expect(sim.edging.lay(mat, 1, GROUND, h(at.x + i, at.z))).toBe(true);
      expect(sim.edging.lay(mat, 2, GROUND, h(at.x + i, at.z + 2))).toBe(true);
      expect(sim.edging.get(h(at.x + i, at.z))).toEqual({ mat, h: 1 });
      expect(sim.edging.get(h(at.x + i, at.z + 2))).toEqual({ mat, h: 2 });
    }
    // a tool lays only its own height: one high over one high does nothing, the two-high tool raises it
    expect(sim.edging.layProblem('brick', 1, GROUND, h(at.x, at.z))).toBe('skip');
    expect(sim.edging.lay('brick', 1, GROUND, h(at.x, at.z))).toBe(false);
    expect(sim.edging.get(h(at.x, at.z))).toEqual({ mat: 'brick', h: 1 });
    expect(sim.edging.lay('brick', 2, GROUND, h(at.x, at.z))).toBe(true);
    expect(sim.edging.get(h(at.x, at.z))).toEqual({ mat: 'brick', h: 2 });
    // and nothing lowers it
    expect(sim.edging.layProblem('brick', 1, GROUND, h(at.x, at.z))).toBe('skip');
    expect(sim.edging.layProblem('brick', 2, GROUND, h(at.x, at.z))).toBe('skip');
    // a drag of the one-high tool over a run that is partly one high lays only the bare edges
    const r = sim.edging.layMany('brick', 1, GROUND, [h(at.x, at.z + 4), h(at.x + 1, at.z + 4), h(at.x, at.z + 4)]);
    expect(r.done.length).toBe(2);
    expect(sim.edging.layMany('brick', 1, GROUND, [h(at.x, at.z + 4), h(at.x + 1, at.z + 4), h(at.x + 2, at.z + 4)]).done).toEqual([h(at.x + 2, at.z + 4)]);
    // another material on top is refused, in plain words
    expect(sim.edging.layProblem('stone', 1, GROUND, h(at.x + 1, at.z))).toBe('Pick up the timber edging first');
    expect(sim.edging.count()).toBe(9);
  });

  it('costs Clay, Timber or Stone, one for every 4 lengths of a course, and gives it back exactly when picked up', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 3);
    const clay = () => sim.inventory.count('clay');
    // the first length takes a Clay, the next three are already paid for
    expect(sim.edging.lay('brick', 1, GROUND, h(at.x, at.z))).toBe(true);
    expect(clay()).toBe(2);
    for (let i = 1; i < 4; i++) sim.edging.lay('brick', 1, GROUND, h(at.x + i, at.z));
    expect(clay()).toBe(2);
    // the fifth course length (the first edge raised to two high) takes another
    sim.edging.lay('brick', 2, GROUND, h(at.x, at.z));
    expect([clay(), sim.edging.lengths('brick')]).toEqual([1, 5]);
    // two courses at once on a fresh edge: 7 lengths, still 2 Clay
    sim.edging.lay('brick', 2, GROUND, v(at.x, at.z));
    expect([clay(), sim.edging.lengths('brick')]).toEqual([1, 7]);
    // picking up: back below 4 lengths gives one back, nothing laid gives all back
    sim.edging.lift(v(at.x, at.z));
    expect(clay()).toBe(1);
    sim.edging.lift(v(at.x, at.z));
    sim.edging.lift(h(at.x, at.z));
    expect([clay(), sim.edging.lengths('brick')]).toEqual([2, 4]);
    for (let i = 0; i < 4; i++) sim.edging.lift(h(at.x + i, at.z));
    expect([clay(), sim.edging.count()]).toEqual([3, 0]);
    // with nothing to pay with, it isn't laid
    sim.inventory.take('clay', 3);
    let heard = '';
    sim.bus.on('action.failed', (e) => (heard = e.reason));
    expect(sim.edging.lay('brick', 1, GROUND, h(at.x, at.z))).toBe(false);
    expect(heard).toBe('Not enough Clay');
    expect(sim.edging.count()).toBe(0);
    // timber is paid in Timber, stone in Stone
    expect(sim.edging.costOf('timber', 1)).toEqual({ timber: 1 });
    expect(sim.edging.costOf('stone', 1)).toEqual({ stone: 1 });
    expect(Edging.paidFor('stone', 9)).toBe(3);
  });

  it('stone edging is paid in Stone by the shared rule, counted apart from paving laid in Stone', () => {
    const { sim, at } = park();
    // a square of stone paving: edging Stone is a count of its own
    const paving = GROUND_STYLES.find((s) => s.cost?.item === 'stone' && sim.paths.isOpen(s.id))!;
    sim.inventory.add('stone', 1);
    expect(sim.paths.lay(paving.id, GROUND, at.x + 2, at.z + 2)).toBe(true);
    expect(sim.inventory.count('stone')).toBe(0);
    sim.inventory.add('stone', 2);
    const stone = () => sim.inventory.count('stone');
    const heard: number[] = [];
    sim.bus.on('ground.paid', (e) => heard.push(e.units));
    sim.bus.on('ground.refunded', (e) => heard.push(-e.units));
    expect(sim.edging.affordable('stone')).toBe(8);
    expect(sim.edging.lay('stone', 2, GROUND, h(at.x, at.z))).toBe(true);
    expect(stone()).toBe(1);
    for (let i = 1; i < 4; i++) sim.edging.lay('stone', 2, GROUND, h(at.x + i, at.z));
    expect([stone(), sim.edging.lengths('stone'), sim.edging.affordable('stone')]).toEqual([0, 8, 0]);
    expect(sim.edging.lay('stone', 1, GROUND, h(at.x + 4, at.z))).toBe(false);
    for (let i = 0; i < 4; i++) sim.edging.lift(h(at.x + i, at.z));
    expect([stone(), sim.edging.lengths('stone')]).toEqual([1, 4]);
    for (let i = 0; i < 4; i++) sim.edging.lift(h(at.x + i, at.z));
    expect(stone()).toBe(2);
    expect(heard).toEqual([1, 1, -1, -1]);
    expect(sim.paths.styleAt(at.x + 2, at.z + 2)).toBe(paving.id);
  });

  it('picking up takes the top course off first', () => {
    const { sim, at } = park();
    sim.inventory.add('timber', 5);
    sim.edging.lay('timber', 2, GROUND, h(at.x, at.z));
    expect(sim.edging.lift(h(at.x, at.z))).toBe(true);
    expect(sim.edging.get(h(at.x, at.z))).toEqual({ mat: 'timber', h: 1 });
    expect(sim.edging.lift(h(at.x, at.z))).toBe(true);
    expect(sim.edging.get(h(at.x, at.z))).toBeUndefined();
    expect(sim.edging.lift(h(at.x, at.z))).toBe(false);
    expect(sim.state.edging).toBeUndefined();
  });

  it('is saved sparsely, and a loaded game has its edging back', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 10);
    sim.inventory.add('timber', 10);
    for (const e of dragEdges('fill', { x: at.x, z: at.z }, { x: at.x + 3, z: at.z + 2 })) sim.edging.lay('brick', 1, GROUND, e);
    sim.edging.lay('timber', 2, GROUND, v(at.x + 5, at.z));
    const saved = JSON.parse(JSON.stringify(sim.state)) as GameState;
    expect(Object.keys(saved.edging!).sort()).toEqual(['brick1', 'timber2']);
    expect(saved.edging!.brick1!.length).toBe(10);
    expect(saved.edging!.brick1).toEqual([...saved.edging!.brick1!].sort());
    expect(saved.edging!.timber2).toEqual([`v${at.x + 5},${at.z}`]);
    const back = new Sim(saved);
    expect(back.edging.count()).toBe(11);
    expect(back.edging.get(v(at.x + 5, at.z))).toEqual({ mat: 'timber', h: 2 });
    expect(back.edging.lengths('brick')).toBe(10);
    // an old save has none
    const old = new Sim(createInitialState(7));
    expect([old.edging.count(), old.state.edging]).toEqual([0, undefined]);
  });

  it('says why it can’t go somewhere, in plain words', () => {
    const { sim, at } = park();
    const tiles = sim.areas.tiles(PARK);
    const water = tiles.find((t) => t.feature === 'water' && tiles.some((q) => q.x === t.x + 1 && q.z === t.z && q.feature === 'water'))!;
    expect(sim.edging.layProblem('stone', 1, GROUND, v(water.x + 1, water.z))).toBe('Not in the water');
    const roof = makeSim();
    expect(roof.edging.layProblem('brick', 1, PAD, h(4, 4))).toBe('Edging goes on the ground');
    // inside one machine's footprint
    const a = sim.grid.get(GROUND, at.x, at.z)!;
    const b = sim.grid.get(GROUND, at.x + 1, at.z)!;
    a.occupantId = b.occupantId = 'm9';
    expect(sim.edging.layProblem('brick', 1, GROUND, v(at.x + 1, at.z))).toBe('Something stands here');
    a.occupantId = b.occupantId = undefined;
    // beside a machine is fine
    a.occupantId = 'm9';
    expect(sim.edging.layProblem('brick', 1, GROUND, v(at.x + 1, at.z))).toBeUndefined();
    a.occupantId = undefined;
    // a wall two courses high can't go where Bloombot stands across it
    sim.bot = { roofId: GROUND, x: at.x + 1.1, z: at.z + 0.5 };
    expect(sim.edging.layProblem('brick', 2, GROUND, v(at.x + 1, at.z))).toBe('Bloombot is standing here');
    expect(sim.edging.layProblem('brick', 1, GROUND, v(at.x + 1, at.z))).toBeUndefined();
    const said = ['Not in the water', 'Edging goes on the ground', 'Something stands here', 'Bloombot is standing here', 'That would shut Bloombot in', 'Pick up the timber edging first', 'Not along the edge of a step', 'Not on steps or a slope', 'Not on the jetty', 'Not under the fog', 'Not enough Clay', ...Object.values(EDGING_NAME)];
    for (const s of said) expect(bannedIn(s), s).toEqual([]);
  });

  it('a machine built over edging takes it up, and gives its material back', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 5);
    sim.edging.lay('brick', 1, GROUND, v(at.x + 1, at.z));
    sim.edging.lay('brick', 1, GROUND, h(at.x + 4, at.z));
    sim.bus.emit('machine.built', { machine: { id: 'm77', type: 'reservoir', roofId: GROUND, x: at.x, z: at.z, size: 2 } as never });
    expect(sim.edging.get(v(at.x + 1, at.z))).toBeUndefined();
    expect(sim.edging.get(h(at.x + 4, at.z))).toEqual({ mat: 'brick', h: 1 });
    expect(sim.inventory.count('clay')).toBe(4);
  });
});

describe('Bloombot and edging (#920: steps over one course, stopped by two)', () => {
  it('walks straight over one course, rising over it', () => {
    const { sim, w, at } = park();
    sim.inventory.add('clay', 10);
    const z = at.z + 2;
    for (let dz = 0; dz < 5; dz++) sim.edging.lay('brick', 1, GROUND, v(at.x + 2, at.z + dz));
    const pose = { roofId: GROUND, x: at.x + 1.5, z: z + 0.5, facing: Math.PI / 2 };
    for (let i = 0; i < 40; i++) w.move(pose, 0.05, 0);
    expect(pose.x).toBeGreaterThan(at.x + 3);
    expect(sim.edging.hop(at.x + 2, z + 0.5)).toBeCloseTo(EDGING_LOOK.brick.course, 5);
    expect(sim.edging.hop(at.x + 2.5, z + 0.5)).toBe(0);
    expect(w.path(GROUND, at.x + 1.5, z + 0.5, (x) => x === at.x + 3, { x: at.x + 3, z })!.length).toBe(2);
  });

  it('is stopped by two courses, and walks round a wall with a gap', () => {
    const { sim, w, at } = park();
    sim.inventory.add('clay', 20);
    const z = at.z + 2;
    // a wall two high from at.z to at.z + 5 along x = at.x + 2
    for (let dz = 0; dz < 5; dz++) sim.edging.lay('brick', 2, GROUND, v(at.x + 2, at.z + dz));
    const pose = { roofId: GROUND, x: at.x + 1.5, z: z + 0.5, facing: Math.PI / 2 };
    for (let i = 0; i < 40; i++) w.move(pose, 0.05, 0);
    expect(pose.x).toBeLessThan(at.x + 2 - BOT.radius + 1e-6);
    expect(sim.edging.hop(at.x + 2, z + 0.5)).toBe(0);
    expect(w.stepOk(GROUND, at.x + 1, z, at.x + 2, z)).toBe(false);
    // its way round goes past the wall's end (it can't cut through, or cut the corner diagonally)
    const path = w.path(GROUND, at.x + 1.5, z + 0.5, (x, zz) => x === at.x + 2 && zz === z, { x: at.x + 2, z })!;
    expect(path.length).toBeGreaterThan(4);
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      expect(sim.edging.connected(Math.floor(a.x), Math.floor(a.z), Math.floor(b.x), Math.floor(b.z))).toBe(true);
    }
    // a closed bed two high: the inside can't be walked to from outside
    const { sim: s2, w: w2, at: a2 } = park(6);
    s2.inventory.add('clay', 20);
    for (const e of dragEdges('fill', { x: a2.x + 1, z: a2.z + 1 }, { x: a2.x + 4, z: a2.z + 4 })) s2.edging.lay('brick', 2, GROUND, e);
    expect(w2.path(GROUND, a2.x + 0.5, a2.z + 0.5, (x, zz) => x === a2.x + 2 && zz === a2.z + 2, { x: a2.x + 2, z: a2.z + 2 })).toBeUndefined();
    // and one course high it can
    const { sim: s3, w: w3, at: a3 } = park(6);
    s3.inventory.add('clay', 20);
    for (const e of dragEdges('fill', { x: a3.x + 1, z: a3.z + 1 }, { x: a3.x + 4, z: a3.z + 4 })) s3.edging.lay('brick', 1, GROUND, e);
    expect(w3.path(GROUND, a3.x + 0.5, a3.z + 0.5, (x, zz) => x === a3.x + 2 && zz === a3.z + 2, { x: a3.x + 2, z: a3.z + 2 })).toBeDefined();
  });
});

describe('edging’s shapes (#920)', () => {
  const flat = () => 0;
  const pieces = (bs: EdgingBox[]) => bs.filter((b) => !b.backing);
  const top = (b: EdgingBox) => b.p[1] + b.s[1] / 2;
  const span = (b: EdgingBox, k: 0 | 2) => [b.p[k] - b.s[k] / 2, b.p[k] + b.s[k] / 2];

  it('builds one course or two, as high as the look says', () => {
    for (const mat of EDGING_MATERIALS)
      for (const hh of [1, 2] as const) {
        const bs = edgingBoxes([[h(0, 0), { mat, h: hh }]], flat);
        const hi = Math.max(...pieces(bs).map(top));
        expect(hi, `${mat} ${hh}`).toBeCloseTo(EDGING_LOOK[mat].course * hh + EDGING_LOOK[mat].postRise, 5);
      }
  });

  it('a straight run carries on through its corners with no post and no gap', () => {
    const run = [0, 1, 2].map((x) => [h(x, 0), { mat: 'stone' as const, h: 1 as const }] as [Edge, { mat: 'stone'; h: 1 }]);
    const bs = edgingBoxes(run, flat);
    // posts only at the two ends
    const posts = bs.filter((b) => b.s[0] === b.s[2] && !b.backing);
    expect(posts.map((b) => b.p[0]).sort()).toEqual([0, 3]);
    // the backing covers x = 0 + w/2 .. 3 − w/2 with no gap at x = 1 or 2
    const back = bs.filter((b) => b.backing && b.s[0] > b.s[2]).map((b) => span(b, 0)).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < back.length; i++) expect(back[i][0]).toBeCloseTo(back[i - 1][1], 6);
  });

  it('an L, a T and a closed loop meet at posts: every edge stops at its corner post’s face', () => {
    for (const mat of EDGING_MATERIALS) {
      const shapes: Edge[][] = [
        [h(0, 0), v(0, 0)], // an L
        [h(0, 1), h(1, 1), v(1, 1)], // a T
        dragEdges('fill', { x: 0, z: 0 }, { x: 2, z: 2 }), // a loop
      ];
      for (const edges of shapes) {
        const bs = edgingBoxes(edges.map((e) => [e, { mat, h: 2 }]), flat);
        const w = EDGING_LOOK[mat].width;
        const straight = (c: string) => {
          const [x, z] = c.split(',').map(Number);
          const has = (q: Edge) => edges.some((e) => edgeKey(e) === edgeKey(q));
          return (has(h(x - 1, z)) && has(h(x, z)) && !has(v(x, z - 1)) && !has(v(x, z))) || (has(v(x, z - 1)) && has(v(x, z)) && !has(h(x - 1, z)) && !has(h(x, z)));
        };
        for (const e of edges) {
          // the pieces along this edge reach from post face to post face (or to a through corner)
          const along = e.dir === 'h' ? 0 : 2;
          const mine = pieces(bs).filter((b) => (e.dir === 'h' ? Math.abs(b.p[2] - e.z) < 1e-6 && b.s[0] !== b.s[2] : Math.abs(b.p[0] - e.x) < 1e-6 && b.s[0] !== b.s[2]) && span(b, along)[0] >= (e.dir === 'h' ? e.x : e.z) - 1e-6 && span(b, along)[1] <= (e.dir === 'h' ? e.x : e.z) + 1 + 1e-6);
          expect(mine.length, `${mat} ${edgeKey(e)}`).toBeGreaterThan(0);
          const lo = Math.min(...mine.map((b) => span(b, along)[0]));
          const hi = Math.max(...mine.map((b) => span(b, along)[1]));
          const s = e.dir === 'h' ? e.x : e.z;
          // a post's face at each end, or the corner itself where the line runs straight on through
          const [c0, c1] = e.dir === 'h' ? [`${e.x},${e.z}`, `${e.x + 1},${e.z}`] : [`${e.x},${e.z}`, `${e.x},${e.z + 1}`];
          expect(lo, `${mat} ${edgeKey(e)} start`).toBeCloseTo(straight(c0) ? s : s + w / 2, 6);
          expect(hi, `${mat} ${edgeKey(e)} end`).toBeCloseTo(straight(c1) ? s + 1 : s + 1 - w / 2, 6);
        }
        // a post at every corner of the shape (none of these corners runs straight through)
        const corners = new Set(edges.flatMap((e) => (e.dir === 'h' ? [`${e.x},${e.z}`, `${e.x + 1},${e.z}`] : [`${e.x},${e.z}`, `${e.x},${e.z + 1}`])));
        for (const c of corners) {
          const [x, z] = c.split(',').map(Number);
          const post = pieces(bs).some((b) => Math.abs(b.p[0] - x) < 1e-6 && Math.abs(b.p[2] - z) < 1e-6);
          expect(post, `${mat} corner ${c}`).toBe(!straight(c));
        }
      }
    }
  });

  it('bricks and stone are staggered course over course; timber has a post a little proud', () => {
    const joints = (bs: EdgingBox[], y: number) =>
      pieces(bs)
        .filter((b) => Math.abs(b.p[1] - y) < 0.03 && b.s[0] > b.s[2])
        .map((b) => +(b.p[0] - b.s[0] / 2).toFixed(3))
        .sort();
    const brick = edgingBoxes([[h(0, 0), { mat: 'brick', h: 2 }], [h(1, 0), { mat: 'brick', h: 2 }]], flat);
    const c = EDGING_LOOK.brick.course;
    expect(joints(brick, c * 0.5)).not.toEqual(joints(brick, c * 1.5));
    const timber = edgingBoxes([[h(0, 0), { mat: 'timber', h: 1 }]], flat);
    const posts = pieces(timber).filter((b) => b.s[0] === b.s[2]);
    expect(posts.length).toBe(2);
    for (const p of posts) expect(top(p)).toBeCloseTo(EDGING_LOOK.timber.course + EDGING_LOOK.timber.postRise, 5);
  });
});

describe('edging in the build menu (#920)', () => {
  it('has a piece for each material, one course and two, under Ground in its own Edging level', () => {
    const { sim } = park();
    expect(EDGING_TOOLS.length).toBe(6);
    sim.inventory.add('clay', 1);
    const all = buildItems(sim);
    const items = all.filter((i) => edgingTool(i.tool));
    expect(items.map((i) => i.tool)).toEqual([...EDGING_TOOLS]);
    for (const i of items) {
      expect([i.tab, i.ground?.type, i.locked]).toEqual(['paths', 'edging', false]);
      expect(menuPath(i)).toEqual({ kind: 'paths', group: 'edging' });
      expect(bannedIn(`${i.name} ${i.kind} ${i.line}`), i.name).toEqual([]);
      expect(dragsAsRun(i.tool, 0)).toBe(true);
    }
    expect(buildItem(sim, 'edging:timber:2')?.name).toBe('Timber edging, two planks high');
    expect(buildItem(sim, 'edging:brick:1')).toMatchObject({ name: 'Brick edging, one brick high', short: 'One brick high' });
    expect(buildItem(sim, 'edging:stone:2')).toMatchObject({ name: 'Stone edging, two stones high', short: 'Two stones high' });
    expect(buildItem(sim, 'edging:brick:1')?.kind).toMatch(/^1 Clay for 4 edges/);
    expect(buildItem(sim, 'edging:brick:2')?.kind).toMatch(/^1 Clay for 2 edges/);
    // plain words: no "course", "length" or "lay over it again"
    for (const i of items) expect(`${i.name} ${i.short} ${i.kind} ${i.line}`, i.tool).not.toMatch(/course|length|again for a second/i);
    expect(buildItem(sim, 'edging:brick:1')?.cost.map((c) => c.id)).toEqual(['clay']);
    expect(edgingTool('edging:stone:2')).toEqual({ mat: 'stone', h: 2 });
    expect(edgingTool('edging:glass:1')).toBeUndefined();
    // Ground's second level has Edging after the ground types, with the brick icon; its level lists each material's
    // two pieces under the material's heading
    const rows = kindGroups(all, 'paths');
    expect(rows.at(-1)).toMatchObject({ id: 'edging', label: 'Edging' });
    expect(rows.slice(0, -1).map((r) => r.id)).not.toContain('edging');
    const level = levelItems(all, 'paths', 'edging');
    expect(level.map((i) => i.tool)).toEqual([...EDGING_TOOLS]);
    expect(groundHeads(level)).toEqual(['Brick', undefined, 'Timber', undefined, 'Stone', undefined]);
    expect(groundTypeName('edging')).toBe('Edging');
    // stepping through pieces in hand stays inside Edging
    expect(stepPiece(all, 'edging:stone:2', 1)?.tool).toBe('edging:brick:1');
  });
});

describe('raised beds (#920 for #918)', () => {
  /** Lays farm soil on squares (#918's soil style), paid for. */
  const soil = (sim: Sim, cells: [number, number][]) => {
    const style = GROUND_STYLES.find((q) => q.type === 'soil' && sim.paths.isOpen(q.id))!;
    if (style.cost) sim.inventory.add(style.cost.item, cells.length);
    for (const [x, z] of cells) expect(sim.paths.lay(style.id, GROUND, x, z), `soil ${x},${z}`).toBe(true);
  };
  const block = (x0: number, z0: number, x1: number, z1: number) => {
    const out: [number, number][] = [];
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) out.push([x, z]);
    return out;
  };
  const ring = (sim: Sim, mat: 'brick' | 'stone', hh: 1 | 2, x0: number, z0: number, x1: number, z1: number) =>
    sim.edging.layMany(mat, hh, GROUND, dragEdges('fill', { x: x0, z: z0 }, { x: x1, z: z1 }));

  it('only farm soil inside a closed ring is a bed; lawn and paving inside it stay at ground level', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    ring(sim, 'brick', 2, at.x + 1, at.z + 1, at.x + 4, at.z + 3);
    // lawn inside the ring: no bed (Bloombot doesn't float over it)
    expect(sim.edging.bedHeight(at.x + 2, at.z + 2)).toBe(0);
    // paving inside it: none either
    const paving = GROUND_STYLES.find((q) => q.type === 'paving' && sim.paths.isOpen(q.id))!;
    if (paving.cost) sim.inventory.add(paving.cost.item, 1);
    expect(sim.paths.lay(paving.id, GROUND, at.x + 3, at.z + 2)).toBe(true);
    expect(sim.edging.bedHeight(at.x + 3, at.z + 2)).toBe(0);
    // soil inside it: the bed, just under the top of the edging
    soil(sim, [[at.x + 1, at.z + 1], [at.x + 2, at.z + 1]]);
    const top = EDGING_LOOK.brick.course * 2 - BED_INSET;
    expect(sim.edging.bedHeight(at.x + 1, at.z + 1)).toBeCloseTo(top, 6);
    expect(sim.edging.bedHeight(at.x + 2, at.z + 1)).toBeCloseTo(top, 6);
    // soil outside any ring: none
    soil(sim, [[at.x + 6, at.z + 1]]);
    expect(sim.edging.bedHeight(at.x + 6, at.z + 1)).toBe(0);
    // a gap opens the ring
    sim.edging.lift(h(at.x + 1, at.z + 1));
    sim.edging.lift(h(at.x + 1, at.z + 1));
    expect(sim.edging.bedHeight(at.x + 1, at.z + 1)).toBe(0);
  });

  it('a ring bed and the hole in its middle are each their own patch', () => {
    const { sim, at } = park(8);
    sim.inventory.add('clay', 40);
    ring(sim, 'brick', 2, at.x, at.z, at.x + 5, at.z + 5); // the outer ring
    ring(sim, 'brick', 1, at.x + 2, at.z + 2, at.x + 3, at.z + 3); // round the middle square
    soil(sim, [[at.x + 1, at.z + 1], [at.x + 2, at.z + 2]]);
    // the ring of soil between them: its rim is both rings, the lower one inside
    expect(sim.edging.bedHeight(at.x + 1, at.z + 1)).toBeCloseTo(EDGING_LOOK.brick.course - BED_INSET, 6);
    // the middle: closed in by the inner ring alone
    expect(sim.edging.bedHeight(at.x + 2, at.z + 2)).toBeCloseTo(EDGING_LOOK.brick.course - BED_INSET, 6);
    // lawn in the middle hole would be 0 (only soil is a bed)
    sim.paths.lift(at.x + 2, at.z + 2);
    expect(sim.edging.bedHeight(at.x + 2, at.z + 2)).toBe(0);
  });

  it('a wall of the house, water or rubble can be a side of a bed', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    // three sides edged, the fourth (along x = at.x + 1) against squares that close it
    const side = [0, 1, 2].map((d) => sim.grid.get(GROUND, at.x, at.z + 1 + d)!);
    const edges = dragEdges('line', { x: at.x + 1, z: at.z + 1 }, { x: at.x + 3, z: at.z + 1 })
      .concat(dragEdges('line', { x: at.x + 3, z: at.z + 1 }, { x: at.x + 3, z: at.z + 4 }))
      .concat(dragEdges('line', { x: at.x + 3, z: at.z + 4 }, { x: at.x + 1, z: at.z + 4 }));
    sim.edging.layMany('brick', 2, GROUND, edges);
    soil(sim, [[at.x + 1, at.z + 2]]);
    expect(sim.edging.bedHeight(at.x + 1, at.z + 2)).toBe(0); // open on the fourth side
    for (const [i, f] of (['building', 'water', 'rubble'] as const).entries()) {
      for (const t of side) {
        if (f === 'rubble') t.blocked = true;
        else t.feature = f;
        sim.grid.touch(t);
      }
      expect(sim.edging.bedHeight(at.x + 1, at.z + 2), f).toBeCloseTo(EDGING_LOOK.brick.course * 2 - BED_INSET, 6);
      for (const t of side) {
        t.blocked = false;
        t.feature = 'lawn';
        sim.grid.touch(t);
      }
      expect(sim.edging.bedHeight(at.x + 1, at.z + 2), `${f} gone ${i}`).toBe(0);
    }
  });

  it('the rim sets the height: a low spur inside a tall bed doesn’t drop it', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    ring(sim, 'brick', 2, at.x + 1, at.z + 1, at.x + 5, at.z + 4);
    sim.edging.layMany('brick', 1, GROUND, [v(at.x + 3, at.z + 1)]); // a short spur from the rim, inside the bed
    soil(sim, [[at.x + 2, at.z + 2]]);
    expect(sim.edging.bedHeight(at.x + 2, at.z + 2)).toBeCloseTo(EDGING_LOOK.brick.course * 2 - BED_INSET, 6);
    // one length of the rim one high: the soil is level with that lowest side, all across the bed
    sim.edging.lift(h(at.x + 4, at.z + 4));
    expect(sim.edging.bedHeight(at.x + 2, at.z + 2)).toBeCloseTo(EDGING_LOOK.brick.course - BED_INSET, 6);
  });

  it('says which soil squares changed bed height (their chunks redraw), and only those', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    soil(sim, block(at.x + 1, at.z + 1, at.x + 3, at.z + 3));
    const heard: string[][] = [];
    sim.bus.on('edging.beds', ({ cells }) => heard.push(cells.map((c) => `${c.x},${c.z}`).sort()));
    const loop = dragEdges('fill', { x: at.x + 1, z: at.z + 1 }, { x: at.x + 3, z: at.z + 3 });
    for (const e of loop.slice(0, -1)) sim.edging.lay('brick', 1, GROUND, e);
    // an open loop changes no bed
    expect(heard).toEqual([]);
    const inside = [`${at.x + 1},${at.z + 1}`, `${at.x + 1},${at.z + 2}`, `${at.x + 2},${at.z + 1}`, `${at.x + 2},${at.z + 2}`].sort();
    // closing it raises all four soil squares inside
    sim.edging.lay('brick', 1, GROUND, loop.at(-1)!);
    expect(heard).toEqual([inside]);
    // one length raised: the lowest side is still one high, so nothing changes
    sim.edging.lay('brick', 2, GROUND, loop[0]);
    expect(heard.length).toBe(1);
    // every length two high (one drag): the bed rises, once
    sim.edging.layMany('brick', 2, GROUND, loop.slice(1));
    expect(heard.length).toBe(2);
    expect(heard.at(-1)).toEqual(inside);
    // picking up one length's top row lowers the bed; picking it up altogether opens it
    heard.length = 0;
    sim.edging.lift(loop[0]);
    sim.edging.lift(loop[0]);
    expect(heard).toEqual([inside, inside]);
  });

  it('a 240-edge drag floods each patch once, and saves once', () => {
    const { sim, at } = park(8);
    sim.inventory.add('clay', 200);
    sim.bot = { roofId: GROUND, x: at.x - 40, z: at.z - 40 };
    // a long zig-zag of runs through open park: as long a drag as there is
    const edges: Edge[] = [];
    for (let z = 0; edges.length < EDGE_DRAG_MAX && z < 8; z++) for (let x = -12; x < 20 && edges.length < EDGE_DRAG_MAX; x++) edges.push(h(at.x + x, at.z + z));
    expect(edges.length).toBe(EDGE_DRAG_MAX);
    const v0 = sim.edging.version;
    let writes = 0;
    sim.bus.on('edging.beds', () => writes++);
    sim.edging.floodSteps = 0;
    const r = sim.edging.layMany('brick', 1, GROUND, edges);
    expect(r.done.length + r.left).toBe(EDGE_DRAG_MAX);
    expect(sim.edging.version).toBe(v0 + 1); // saved once
    expect(writes).toBeLessThanOrEqual(1);
    // before and after, each patch once: far under one flood per edge side (240 × 2 × 400 squares)
    expect(sim.edging.floodSteps).toBeLessThan(20_000);
    // a Remove drag over the same: picked up together
    sim.edging.floodSteps = 0;
    expect(sim.edging.liftMany(edges).length).toBe(r.done.length);
    expect(sim.edging.version).toBe(v0 + 2);
    expect(sim.edging.floodSteps).toBeLessThan(20_000);
  });
});

describe('edging never shuts anyone in (#920)', () => {
  it('Bloombot can’t ring itself in with two-high edging', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    sim.bot = { roofId: GROUND, x: at.x + 2.5, z: at.z + 2.5 };
    const loop = dragEdges('fill', { x: at.x + 1, z: at.z + 1 }, { x: at.x + 4, z: at.z + 4 });
    let heard = '';
    sim.bus.on('action.failed', (e) => (heard = e.reason));
    const r = sim.edging.layMany('brick', 2, GROUND, loop);
    expect([r.done.length, r.why]).toEqual([0, 'That would shut Bloombot in']);
    expect(sim.edging.count()).toBe(0);
    // one edge at a time: the last one that would close it is refused
    for (const e of loop.slice(0, -1)) expect(sim.edging.lay('brick', 2, GROUND, e)).toBe(true);
    expect(sim.edging.lay('brick', 2, GROUND, loop.at(-1)!)).toBe(false);
    expect(heard).toBe('That would shut Bloombot in');
    // one high is fine: Bloombot steps over it
    expect(sim.edging.lay('brick', 1, GROUND, loop.at(-1)!)).toBe(true);
    // and from outside, the same ring closes
    sim.edging.lift(loop.at(-1)!);
    sim.bot = { roofId: GROUND, x: at.x - 30, z: at.z - 30 };
    expect(sim.edging.lay('brick', 2, GROUND, loop.at(-1)!)).toBe(true);
  });

  it('nor a Keeper, standing or walking: a wall can’t go through one or ring one in', () => {
    const { sim, at } = park();
    sim.inventory.add('clay', 20);
    const k = KEEPERS.find((q) => sim.keepers.visible(q.id)) ?? KEEPERS[0];
    sim.areas.clear(k.region as never, true);
    expect(sim.keepers.visible(k.id)).toBe(true);
    const pose = sim.keepers.pose(k.id);
    [pose.x, pose.z] = [at.x + 2.5, at.z + 2.5];
    expect(sim.edging.layProblem('brick', 2, GROUND, v(at.x + 2, at.z + 2))).toBeUndefined();
    pose.x = at.x + 2.05;
    expect(sim.edging.layProblem('brick', 2, GROUND, v(at.x + 2, at.z + 2))).toBe(`${k.name} is standing here`);
    pose.x = at.x + 2.5;
    const r = sim.edging.layMany('brick', 2, GROUND, dragEdges('fill', { x: at.x + 1, z: at.z + 1 }, { x: at.x + 4, z: at.z + 4 }));
    expect([r.done.length, r.why]).toEqual([0, `That would shut ${k.name} in`]);
    expect(bannedIn(`That would shut ${k.name} in`)).toEqual([]);
  });
});
