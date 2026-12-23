import { FREE_LAYING } from '../src/gameplay/LaidPaths';
import { describe, expect, it } from 'vitest';
import { newGarden } from '../src/app/NewGarden';
import { SaveService } from '../src/app/SaveService';
import { GROUND } from '../src/core/GameState';
import { formerIslandPlots, generateTile } from '../src/core/Generation';
import { canStep, heightAt, hillCorners, levelEnough, onHill, rampAt, tileLevel } from '../src/core/Height';
import { ISLAND_GEN, moveLandAt, setPieceAt } from '../src/core/OldCityLayout';
import { landLevelled } from '../src/core/Relief';
import { migrateStreets } from '../src/core/StreetMigration';
import { houseAt, onStreet } from '../src/core/Streets';
import { HOUSES, ISLAND_PLOTS, ISLAND_SEED, ROADS } from '../src/data/streets';
import { Sim } from '../src/gameplay/Sim';

const layer = () => newGarden(ISLAND_SEED).layers[0];
const tile = (() => {
  const l = layer();
  return (x: number, z: number) => generateTile(ISLAND_SEED, l, x, z);
})();

describe("the island's streets", () => {
  it('stands every building on level ground, clear of streets, water, garden plots and story places', () => {
    const plots = new Set(Object.values(ISLAND_PLOTS).flat().flatMap(([x, z, s]) => Array.from({ length: s * s }, (_, i) => `${x + (i % s)},${z + Math.floor(i / s)}`)));
    HOUSES.forEach(([x, z, w, d], k) => {
      for (let j = 0; j < d; j++)
        for (let i = 0; i < w; i++) {
          const [u, v] = [x + i, z + j];
          expect(houseAt(u, v)).toBe(k);
          expect(tile(u, v)).toMatchObject({ feature: 'building', blocked: true });
          expect(tileLevel(u, v, ISLAND_GEN)).toBeCloseTo(tileLevel(x, z, ISLAND_GEN), 5);
          expect(onStreet(u, v) || !!rampAt(u, v, ISLAND_GEN) || !!setPieceAt(u, v) || !!moveLandAt(u, v) || plots.has(`${u},${v}`)).toBe(false);
        }
    });
  });

  it('faces every building onto a street', () => {
    for (const [x, z, w, d] of HOUSES) {
      let near = false;
      for (let j = -9; j < d + 9 && !near; j++) for (let i = -9; i < w + 9 && !near; i++) near = tile(x + i, z + j)?.feature === 'road';
      expect(near, `${x},${z}`).toBe(true);
    }
  });

  it('walls nothing in: all open ground is in reach of the park, wherever it was before', () => {
    const seen = new Set(['8,18']);
    const next: [number, number][] = [[8, 18]];
    while (next.length) {
      const [x, z] = next.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [u, v] = [x + dx, z + dz];
        const t = tile(u, v);
        if (seen.has(`${u},${v}`) || !t || t.blocked || t.feature === 'water' || u < -96 || v < -96 || u >= 112 || v >= 112 || !canStep(x, z, u, v, ISLAND_GEN)) continue;
        seen.add(`${u},${v}`);
        next.push([u, v]);
      }
    }
    expect(seen.size).toBeGreaterThan(19000);
    for (const { line } of ROADS) for (const [x, z] of line) expect([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([i, j]) => seen.has(`${Math.floor(x) + i},${Math.floor(z) + j}`)), `${x},${z}`).toBe(true);
    for (const spots of Object.values(ISLAND_PLOTS)) for (const [x, z] of spots) expect(tile(x, z)?.blocked).toBe(false);
  });
});

describe("the island's hills", () => {
  it('joins every slope into one surface, and leaves a drop only at a cliff', () => {
    let slopes = 0;
    for (let z = -96; z < 111; z++)
      for (let x = -96; x < 111; x++) {
        if (!onHill(x, z, ISLAND_GEN)) continue;
        const a = hillCorners(x, z);
        if (Math.max(...a) - Math.min(...a) > 0.02) slopes++;
        expect(tileLevel(x, z, ISLAND_GEN)).toBeCloseTo((a[0] + a[2]) / 2, 5);
        for (const [dx, dz, i, j, k, l] of [[1, 0, 1, 2, 0, 3], [0, 1, 3, 2, 0, 1]]) {
          if (!onHill(x + dx, z + dz, ISLAND_GEN) || !canStep(x, z, x + dx, z + dz, ISLAND_GEN)) continue;
          expect(canStep(x + dx, z + dz, x, z, ISLAND_GEN)).toBe(true);
          const b = hillCorners(x + dx, z + dz);
          expect(Math.max(Math.abs(a[i] - b[k]), Math.abs(a[j] - b[l])), `${x},${z} to ${x + dx},${z + dz}`).toBeLessThan(landLevelled(x, z) || landLevelled(x + dx, z + dz) ? 1.25 : 0.5);
        }
      }
    expect(slopes).toBeGreaterThan(8000);
  });

  it('keeps the roads easy to climb', () => {
    for (const { line } of ROADS)
      for (let i = 4; i < line.length; i++) {
        const [[ax, az], [bx, bz]] = [line[i - 4], line[i]];
        const run = Math.hypot(ax - bx, az - bz);
        if (run > 4) expect(Math.abs(heightAt(ax, az, ISLAND_GEN) - heightAt(bx, bz, ISLAND_GEN)) / run, `${ax},${az}`).toBeLessThan(0.75);
      }
  });

  it('lets one thing stand on a gentle slope but not across a step', () => {
    expect(levelEnough([3, 3.4, 3.7])).toBe(true);
    expect(levelEnough([3, 4])).toBe(false);
  });
});

describe('a garden from before the streets', () => {
  const old = () => {
    const s = newGarden(ISLAND_SEED);
    delete s.streets;
    s.tiles = {};
    return s;
  };
  const [hx, hz] = HOUSES.find(([x, z]) => tile(x - 2, z)?.blocked === false)!;

  it('moves what stood where a building is now, and keeps all of it', () => {
    const s = old();
    s.machines.push({ ...s.machines[0], id: 'm-a', type: 'solar', roofId: GROUND, x: hx, z: hz, size: 1 } as never);
    s.machines.push({ ...s.machines[0], id: 'm-b', type: 'solar', roofId: GROUND, x: hx + 1, z: hz, size: 1 } as never);
    s.cozy = { decor: { [`${GROUND}|${hx}|${hz + 1}`]: 'bench' } };
    s.bot = { roofId: GROUND, x: hx + 0.5, z: hz + 0.5, facing: 0 };
    const count = s.machines.length;
    migrateStreets(s);
    expect(s.machines).toHaveLength(count);
    const [a, b] = s.machines.slice(-2);
    const decor = Object.keys(s.cozy!.decor!);
    expect(decor).toHaveLength(1);
    const spots = [`${a.x},${a.z}`, `${b.x},${b.z}`, decor[0].split('|').slice(1).join(',')];
    expect(new Set(spots).size).toBe(3);
    for (const p of [...spots, `${Math.floor(s.bot!.x)},${Math.floor(s.bot!.z)}`]) {
      const [x, z] = p.split(',').map(Number);
      expect(tile(x, z)?.blocked).toBe(false);
      expect(Math.abs(tileLevel(x, z, ISLAND_GEN) - tileLevel(hx, hz, ISLAND_GEN))).toBeLessThanOrEqual(1);
    }
  });

  it('moves what stood where a street now has a post', () => {
    const s = old();
    let post: [number, number] | undefined;
    for (let z = -60; z < 60 && !post; z++) for (let x = 20; x < 60; x++) if (tile(x, z)?.prop === 'bollard') post = [x, z];
    const [px, pz] = post!;
    s.machines.push({ ...s.machines[0], id: 'm-post', type: 'solar', roofId: GROUND, x: px, z: pz, size: 1 } as never);
    migrateStreets(s);
    const m = s.machines.at(-1)!;
    expect(tile(m.x, m.z)?.blocked).toBe(false);
    expect(Math.hypot(m.x - px, m.z - pz)).toBeLessThan(6);
  });

  it('heals the ground an old building leaves in a healed street, and changes a save only once', () => {
    const s = old();
    const q = formerIslandPlots(1, -2).concat(formerIslandPlots(-2, -2)).find((p) => houseAt(p.x, p.z) === undefined)!;
    const N = 256;
    for (const [cx, cz] of [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [Math.floor(q.x / 16) + i, Math.floor(q.z / 16) + j]))) s.tiles![`${GROUND}|${cx}|${cz}`] = 'r'.repeat(N) + '1'.repeat(N) + '00'.repeat(N) + '|';
    const key = `${GROUND}|${Math.floor(q.x / 16)}|${Math.floor(q.z / 16)}`;
    const i = (((q.z % 16) + 16) % 16) * 16 + (((q.x % 16) + 16) % 16);
    s.tiles![key] = s.tiles![key].slice(0, i) + 'p' + s.tiles![key].slice(i + 1);
    migrateStreets(s);
    expect(s.tiles![key][i]).toBe('r');
    const before = JSON.stringify(s);
    migrateStreets(s);
    expect(JSON.stringify(s)).toBe(before);
    const sim = new Sim(s);
    expect(sim.grid.get(GROUND, q.x, q.z)?.ground).toBe('restored');
  });

  it('leaves a new garden alone', () => {
    const text = new SaveService().serialize(new Sim(newGarden(ISLAND_SEED)).state);
    const back = new SaveService().deserialize(text)!;
    expect(back.streets).toBe(1);
    expect(back.machines).toEqual(new Sim(newGarden(ISLAND_SEED)).state.machines);
  });
});

describe('ground laid on the new island', () => {
  it('lets a player lay any kind of ground on any restored square, and gives the old ground back', () => {
    const sim = new Sim(newGarden(ISLAND_SEED));
    sim.paths.isOpen = () => true;
    sim.paths.cost = FREE_LAYING;
    const kinds = new Set<string>();
    for (let z = -60; z < 60; z += 3)
      for (let x = -60; x < 60; x += 3) {
        const t = sim.grid.get(GROUND, x, z);
        if (!t || t.blocked || t.occupantId || t.ramp || !['lawn', 'paving', 'road', 'clay'].includes(t.feature ?? '') || kinds.has(t.feature!)) continue;
        if (sim.areas.fog(sim.areas.map.areaOfCell(x, z)) === 'hidden') continue;
        t.ground = 'restored';
        const was = t.feature;
        for (const style of ['cobbles', 'park-lawn']) {
          if (sim.paths.layProblem(style, GROUND, x, z) === 'That’s a Keeper’s pond') continue;
          expect(sim.paths.lay(style, GROUND, x, z), `${style} on ${was} at ${x},${z}`).toBe(true);
          expect(t.laidStyle).toBe(style);
          sim.paths.lift(x, z);
          expect(t.feature).toBe(was);
        }
        kinds.add(was!);
      }
    expect(kinds.size).toBeGreaterThan(1);
  });
});
