import { runOldCityBot } from './oldcity-bot';
import { GROUND } from '../src/core/GameState';
import { allPiles, ISLAND_GEN } from '../src/core/OldCityLayout';
import { REGIONS } from '../src/data/oldcity';
import { MAINLAND } from '../src/data/mainland';
import { Walker } from '../src/gameplay/Walker';
import { Sim } from '../src/gameplay/Sim';
import { SaveService } from '../src/app/SaveService';
import type { BuildableType, ItemId, TileData } from '../src/core/types';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';

// One economy, one save. After the opening, resolve movement by following
// Walker paths to their endpoints and advance time in coarse action steps.
// Fixed daylight for the grid and Cozy Mode isolate progression from decay.
it('earns the Great Bloom from the landing and returns from the summit to the closed causeway', async () => {
  const intro = runOldCityBot(7, 20, 'intro', { generation: ISLAND_GEN });
  let s = intro.sim;
  let w = new Walker(s);
  const home = s.areas.landmark('park')!;
  const save = new SaveService(undefined);
  let pulses = 0,
    steps = 0,
    takes = 0;
  function configure() {
    s.decay.setCozyMode(true);
    const sky = s.power.sky();
    s.power.skyOverride = () => ({ ...sky, solar: 1, sun: 1, dark: 0 });
  }
  configure();
  console.log(intro.firsts);
  function go(x: number, z: number, range = 1) {
    const b = s.bot!;
    const route = w.pathOrNearest(
      GROUND,
      b.x,
      b.z,
      (a, c) => Math.abs(a - x) <= range && Math.abs(c - z) <= range,
      { x, z },
      28000,
    );
    if (!route.reached) return false;
    steps += route.path.length;
    const end = route.path.at(-1);
    if (end) s.bot = { roofId: GROUND, ...end };
    return true;
  }
  function rest() {
    assert(go(home.x, home.z, 2), 'home');
    s.tick(1);
    s.tick(100);
    assert(s.charge.share > 0.5, 'charge');
  }
  function green(t: TileData) {
    for (let i = 0; i < 12 && t.ground !== 'restored'; i++) {
      if (t.ground === 'growing') {
        s.tick(10);
        continue;
      }
      if (!s.charge.canUse('pulse')) rest();
      if (!s.restoration.checkPulse(t).ok || !go(t.x, t.z, 2)) return false;
      assert(s.restoration.pulse(t.id));
      pulses++;
      s.tick(5);
    }
    return t.ground === 'restored';
  }
  function need(cost: Partial<Record<ItemId, number>>) {
    for (const [key, n] of Object.entries(cost)) {
      const id = key as ItemId;
      for (let i = 0; s.inventory.available(id) < n; i++) {
        assert(i < 120, 'cannot get ' + key + ' ' + s.inventory.available(id) + ' of ' + n);
        const recipe = s.crafting.component(key);
        if (recipe) {
          need(recipe.cost);
          assert(s.crafting.craft(key), key + ' ' + s.crafting.problem(key));
          s.tick(recipe.seconds + 1);
        } else if (id === 'biomass') {
          const t = s.areas.tiles('park').find((t) => s.gather.canGather(t) && go(t.x, t.z));
          if (t) assert(s.gather.gather(t));
          else {
            const a = s.areas
              .tiles('park')
              .find((t) => t.ground === 'restored' && t.bloom < 2 && s.restoration.checkPulse(t).ok && go(t.x, t.z))!;
            assert(a);
            assert(s.restoration.pulse(a.id));
            s.tick(5);
          }
        } else {
          const pile = allPiles().find((p) => p.material === id && !s.salvage.problem(p.id) && go(p.x, p.z));
          if (!pile) {
            s.tick(300);
            continue;
          }
          while (s.inventory.available(id) < n && !s.salvage.problem(pile.id)) {
            assert(s.salvage.salvage(pile.id));
            takes++;
          }
        }
      }
    }
  }
  function build(type: BuildableType, x: number, z: number, reach = 3) {
    const size = type === 'droneHub' ? 2 : 1;
    need(s.build.recipe(type)!);
    for (let r = 1; r <= reach; r++)
      for (let a = x - r; a <= x + r; a++)
        for (let b = z - r; b <= z + r; b++) {
          if (Math.max(Math.abs(a - x), Math.abs(b - z)) !== r) continue;
          const tiles = s.grid.footprint(GROUND, a, b, size);
          if (!tiles.every((t) => t && !t.blocked && !t.occupantId && t.feature !== 'water' && green(t))) continue;
          if (!s.build.check(type, GROUND, a, b).ok || !go(a, b)) continue;
          const m = s.build.place(type, GROUND, a, b)!;
          assert(m, type);
          s.tick(3);
          return m;
        }
    throw Error('build ' + type + ' ' + x + ',' + z);
  }
  function fountain() {
    const t = s.fountain.next()!;
    need(t.delivery);
    assert(go(home.x, home.z, 2));
    s.fountain.giveAll();
    s.tick(1);
    assert.equal(s.fountain.tier, t.tier);
    console.log('tier', t.tier);
  }
  function open(id: string) {
    const g = REGIONS.find((r) => r.id === id)!.gate;
    if (s.gates.isOpen(g.id)) return;
    if (g.needs.repair) need(g.needs.repair);
    if (g.needs.alive)
      for (const t of s.areas.tiles(s.gates.aliveArea(g))) {
        if (s.gates.aliveShare(g) >= g.needs.alive) break;
        if (!t.blocked) green(t);
      }
    if (s.charge.low) rest();
    assert(
      g.cells.some(([x, z]) => go(x, z, g.kind === 'cliff' ? 2 : 1)),
      id + ' gate',
    );
    assert(s.gates.open(g.id), id + ' ' + s.gates.problem(g));
  }
  for (const id of [
    'mastRow',
    'oldMarket',
    'saltwind',
    'elderGrove',
    'clockPlaza',
    'cistern',
    'terraces',
    'glasshouse',
    'spireHeights',
    'observatory',
  ]) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    console.log('enter', id);
    open(id);
    const r = REGIONS.find((r) => r.id === id)!;
    const k = s.keepers.def(r.keeper);
    if (s.keepers.step(k.id) === 'asleep') {
      need({ scrap: 5 });
      assert(go(k.x, k.z));
      assert(s.keepers.pulse(k.id));
      assert.equal(s.keepers.interact(k.id), 'woke');
    }
    need(k.request1);
    assert(go(k.x, k.z));
    assert.equal(s.keepers.interact(k.id), 'done');
    for (const t of s.keepers.patchTiles(k.id))
      assert(
        green(t),
        t.id + ' ' + t.ground + ' ' + JSON.stringify(s.restoration.checkPulse(t)) + ' ' + JSON.stringify(s.bot),
      );
    const target = s.areas.need(id);
    console.log('patch', id, target);
    for (const t of s.areas.tiles(id)) {
      if (pulses % 100 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
      if (s.areas.counts(id).restored >= target) break;
      if (!t.blocked && t.ground !== 'restored') green(t);
    }
    const job = s.works.def(id);
    if (job) {
      const { x, z } = job;
      if ('power' in job.need) {
        for (let i = 0; !s.works.running(id) && i < 10; i++) build('solar', x, z);
      } else if ('drones' in job.need) {
        const h = build('droneHub', x, z, 5);
        build('solar', h.x, h.z);
        if (job.need.job) {
          need({ biomass: s.roles.refitPrice(h, job.need.job) });
          assert(s.roles.choose(h.id, job.need.job), JSON.stringify(s.roles.check(h.id, job.need.job)));
          s.tick(5);
        }
      } else if ('condenser' in job.need) build('condenser', x, z);
      else irrigate(x, z);
    }
    need(k.landmark);
    assert(go(r.landmark.x, r.landmark.z, 2));
    assert.equal(s.landmarks.interact(id), 'woke', s.landmarks.problem(id));
    console.log('awake', id, steps, pulses, takes);
    if (id === 'observatory') assert(go(57, -63, 0), 'summit');
    if ([2, 4, 6, 10].includes(s.fountain.landmarksAwake())) fountain();
    if (id === 'cistern') {
      s.tick(45);
      assert.equal(s.water.flow?.front, 48);
      // BotController normally persists the pose before saving.
      const pos = { ...s.bot!, facing: 0 };
      s.state.bot = pos;
      s = new Sim(save.deserialize(save.serialize(s.state))!);
      assert.deepEqual(s.state.bot, pos);
      s.bot = s.state.bot!;
      w = new Walker(s);
      assert(w.walkable(GROUND, Math.floor(pos.x), Math.floor(pos.z)));
      configure();
      assert.equal(s.water.flow?.front, 48);
    }
  }
  assert.equal(s.fountain.tier, 5);
  assert.equal(s.fountain.landmarksAwake(), REGIONS.length);
  for (const r of REGIONS) {
    assert(s.gates.isOpen(r.gate.id));
    assert(s.works.running(r.id));
  }
  assert(go(MAINLAND.causeway.x0 - 1, MAINLAND.causeway.z0, 0));
  assert(!w.walkable(GROUND, MAINLAND.causeway.x0, MAINLAND.causeway.z0));
  console.log('causeway', s.bot);
  // ITCH_SAVE=<file>: keep this earned late-game island for the store page captures (docs/itch/capture-itch.mjs)
  if (process.env.ITCH_SAVE) {
    s.state.bot = { ...s.bot!, facing: 0 };
    writeFileSync(process.env.ITCH_SAVE, save.serialize(s.state));
  }
  function irrigate(x: number, z: number) {
    const pond = REGIONS.find((r) => r.id === 'glasshouse')!.ponds![0];
    for (let a = pond.x; a < pond.x + pond.w; a++)
      for (let b = pond.z; b < pond.z + pond.d; b++) green(s.grid.get(GROUND, a, b)!);
    const pump = build('pump', pond.x, pond.z, 5);
    build('solar', pump.x, pump.z);
    need({ pipe: 1 });
    const queue = [[{ x: pump.x, z: pump.z }]];
    const seen = new Set<string>();
    for (const path of queue) {
      const at = path.at(-1)!;
      if (Math.max(Math.abs(at.x - x), Math.abs(at.z - z)) <= 1) {
        need({ pipe: path.length - 1 });
        for (const p of path.slice(1)) {
          assert(go(p.x, p.z, 2));
          assert(s.water.pipes.lay(GROUND, p.x, p.z));
        }
        s.tick(5);
        return;
      }
      if (path.length > 40) continue;
      for (const [dx, dz] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const a = at.x + dx,
          b = at.z + dz,
          key = a + ',' + b;
        if (seen.has(key) || s.water.pipes.layProblem(GROUND, a, b)) continue;
        seen.add(key);
        queue.push([...path, { x: a, z: b }]);
      }
    }
    throw Error('no path to greenhouse');
  }
}, 300000);
