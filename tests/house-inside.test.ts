import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { floorLookAt, HOUSE_FLOORS, houseFloor, type HouseFloor } from '../src/data/houseInside';
import { HOUSE, HOUSE_INSIDE, houseDoorInside, houseFurniture, houseRooms, houseWalls } from '../src/data/oldcity';
import { drawInnerWall, drawRoom, innerWallPieces, type HouseSink } from '../src/rendering/HouseArt';
import { GRIME, HOUSE_TEX_BUMP, HOUSE_TEX_FULL_COLOUR, HouseTexBuilder } from '../src/rendering/HouseTex';
import { readPng } from './helpers/png';

/**
 * #936 (epic #843): the house's inside textures: the floors (a finish per house, five looks each, laid square by
 * square), the plaster walls with grime low along them, and the Home's brick and hearth with relief.
 */
const FLOORS = Object.values(HOUSE_FLOORS);
const DIR = 'assets/raw/textures/house';

/** Draws a level's room into a recording sink: the floor's squares, the textured boxes and the grime strips. */
function room(level: number) {
  const floor: { f: HouseFloor; look: number; x0: number; z0: number; rx: number; rz: number }[] = [];
  const tex: { name: string; s: number[]; uv?: number[] }[] = [];
  const grime: { a: number[]; b: number[]; n: number[]; k: number }[] = [];
  const sink: HouseSink = {
    add: () => undefined,
    tex: (name, _hex, _p, s, uv) => tex.push({ name, s, uv }),
    floor: (f, look, x0, z0, _y, rx, rz) => floor.push({ f, look, x0, z0, rx, rz }),
    grime: (a, b, n, _y, _u, k = 1) => grime.push({ a, b, n, k }),
  };
  const R = HOUSE[level - 1].room;
  drawRoom(sink, { origin: [0, 0, 0], room: R, wall: HOUSE_INSIDE.wall, level, door: houseDoorInside(level), furniture: houseFurniture(level), walls: houseWalls(level), rooms: houseRooms(level), keepsakes: 0 });
  return { R, floor, tex, grime };
}

describe('#936: the floors', () => {
  it('each house has its floor: planks in the Shed, floorboards in the Cottage and the House, oak in the Home', () => {
    expect([1, 2, 3, 4].map((l) => houseFloor(l).id)).toEqual(['planks', 'boards', 'boards', 'oak']);
  });

  it('a square’s look is a stable hash of where it is: the same every time, and every look in use', () => {
    for (const f of FLOORS) {
      const a = Array.from({ length: 144 }, (_, i) => floorLookAt(f, i % 12, Math.floor(i / 12)));
      const b = Array.from({ length: 144 }, (_, i) => floorLookAt(f, i % 12, Math.floor(i / 12)));
      expect(a).toEqual(b);
      expect(new Set(a).size, f.id).toBe(f.textures.length);
      for (const v of a) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThan(f.textures.length);
    }
    // every room uses every look of its floor, the Shed's small one too
    for (const level of [1, 2, 3, 4]) {
      const f = houseFloor(level);
      const R = HOUSE[level - 1].room;
      const used = new Set(Array.from({ length: R * R }, (_, i) => floorLookAt(f, i % R, Math.floor(i / R))));
      expect(used.size, `level ${level}`).toBe(f.textures.length);
    }
  });

  it('no two side-by-side squares show the same look, in the largest room', () => {
    for (const f of FLOORS) {
      let same = 0;
      for (let z = 0; z < 12; z++)
        for (let x = 0; x < 12; x++) {
          if (x && floorLookAt(f, x, z) === floorLookAt(f, x - 1, z)) same++;
          if (z && floorLookAt(f, x, z) === floorLookAt(f, x, z - 1)) same++;
        }
      expect(same, f.id).toBe(0);
    }
  });

  it('every square of every room is drawn once, in its look, the texture laid in the room’s metres so the boards run on', () => {
    for (const level of [1, 2, 3, 4]) {
      const { R, floor } = room(level);
      expect(floor.length).toBe(R * R);
      expect(new Set(floor.map((q) => `${q.rx},${q.rz}`)).size).toBe(R * R);
      for (const q of floor) {
        expect(q.f.id).toBe(houseFloor(level).id);
        expect(q.look).toBe(floorLookAt(q.f, q.rx, q.rz));
        expect([q.x0, q.z0]).toEqual([q.rx, q.rz]);
      }
    }
    // the builder lays each square's texture at its place in the room: neighbours share their edge's coordinates
    const tb = new HouseTexBuilder();
    const f = HOUSE_FLOORS.boards;
    tb.floor(f, 0, 10, 20, 1, 0, 0);
    tb.floor(f, 1, 11, 20, 1, 1, 0);
    const a = tb.geo.get('floor:boards:0')!;
    const b = tb.geo.get('floor:boards:1')!;
    expect([a.uv[2], a.uv[3]]).toEqual([b.uv[0], b.uv[1]]); // a's (1, 0) corner is b's (0, 0)
    expect(a.uv[2]).toBeCloseTo(1 / f.scale);
    for (let i = 0; i < a.nrm.length; i += 3) expect([a.nrm[i], a.nrm[i + 1], a.nrm[i + 2]]).toEqual([0, 1, 0]);
    // wound to face up
    const P = a.pos;
    const [i0, i1, i2] = a.idx;
    const e1 = [0, 1, 2].map((k) => P[i1 * 3 + k] - P[i0 * 3 + k]);
    const e2 = [0, 1, 2].map((k) => P[i2 * 3 + k] - P[i0 * 3 + k]);
    expect(e1[2] * e2[0] - e1[0] * e2[2]).toBeGreaterThan(0);
  });

  it('each look is a painted 512 px tile with its klad source, and the finish has its height map and normal map', () => {
    for (const f of FLOORS) {
      const dir = `${DIR}/floor/floor-${f.id}`;
      for (let i = 0; i < f.textures.length; i++) {
        expect(f.textures[i]).toBe(`${dir}/${i}.png`);
        const { w, h, px } = readPng(f.textures[i]);
        expect([w, h], f.textures[i]).toEqual([512, 512]);
        for (let k = 3; k < px.length; k += 4) if (px[k] !== 255) throw new Error(`${f.textures[i]} has see-through pixels`);
        expect(readdirSync(`${dir}/${i}.klad/strokes`).length, `${dir}/${i}.klad`).toBeGreaterThan(0);
      }
      expect(readdirSync(`${dir}/height.klad/strokes`).length).toBeGreaterThan(0);
      expect(readPng(`${dir}/height.png`).w).toBe(512);
      expect(readPng(f.normal).w).toBe(256);
    }
  });

  it('the looks of a floor share their boards and joints: along the squares’ lines they are the same picture', () => {
    for (const f of FLOORS) {
      const looks = f.textures.map((t) => readPng(t).px);
      let diff = 0;
      let n = 0;
      // the lines where squares meet (every 256 px, wrapping) and 4 px either side
      for (let y = 0; y < 512; y++)
        for (let x = 0; x < 512; x++) {
          const near = (v: number) => Math.min(v % 256, 256 - (v % 256)) <= 4;
          if (!near(x) && !near(y)) continue;
          const i = (y * 512 + x) * 4;
          for (let l = 1; l < looks.length; l++) diff += Math.abs(looks[l][i] - looks[0][i]) + Math.abs(looks[l][i + 1] - looks[0][i + 1]) + Math.abs(looks[l][i + 2] - looks[0][i + 2]);
          n += 3 * (looks.length - 1);
        }
      expect(diff / n, `${f.id}: mean difference along the squares' lines`).toBeLessThan(0.5);
    }
  });

  it('the looks differ inside the squares (their own knots, wear, stains, scuffs and dust)', () => {
    for (const f of FLOORS) {
      const looks = f.textures.map((t) => readPng(t).px);
      for (let l = 1; l < looks.length; l++) {
        let changed = 0;
        for (let i = 0; i < looks[0].length; i += 4) if (Math.abs(looks[l][i] - looks[0][i]) + Math.abs(looks[l][i + 1] - looks[0][i + 1]) > 12) changed++;
        expect(changed / (512 * 512), `${f.id} look ${l} against look 0`).toBeGreaterThan(0.01);
      }
    }
  });
});

describe('#936: the walls, the brick and the hearth', () => {
  it('the room’s walls are plaster, with grime along every wall’s face', () => {
    for (const level of [1, 2, 3, 4]) {
      const { R, tex, grime } = room(level);
      // the back and two side walls, and the low front wall each side of the door
      expect(tex.filter((t) => t.name === 'plaster').length, `level ${level}`).toBeGreaterThanOrEqual(4);
      // along the back, the west and the east wall, the full length; and the low wall each side of the door, lower
      const len = (g: { a: number[]; b: number[] }) => Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
      const full = grime.filter((g) => g.k === 1);
      expect(full.map(len)).toEqual([R, R, R]);
      expect(full.map((g) => g.n)).toEqual([[0, 1], [1, 0], [-1, 0]]);
      const low = grime.filter((g) => g.k < 1);
      expect(low.reduce((s, g) => s + len(g), 0)).toBeCloseTo(R - 1);
      for (const g of low) expect(GRIME.top * g.k).toBeLessThan(0.45); // below the low wall's top
    }
  });

  it('an inner wall is plaster laid over its full height, with grime on both faces kept to scale', () => {
    const w = houseWalls(4)[0];
    const piece = innerWallPieces(w).find((p) => !p.lintel)!;
    const tex: { name: string; s: number[]; uv?: number[] }[] = [];
    const grime: { n: number[]; k: number }[] = [];
    drawInnerWall({ add: () => undefined, tex: (name, _h, _p, s, uv) => tex.push({ name, s, uv }), grime: (_a, _b, n, _y, _u, k = 1) => grime.push({ n, k }) }, piece, [0, 0, 0]);
    const plaster = tex.find((t) => t.name === 'plaster')!;
    expect(plaster.s[1]).toBe(1); // drawn a unit high, stretched by the game
    expect(plaster.uv?.[1]).toBe(HOUSE_INSIDE.wall); // but the plaster laid over its real height
    expect(grime.length).toBe(2);
    expect(grime[0].n).toEqual(grime[1].n.map((v) => -v || 0));
    for (const g of grime) expect(g.k).toBeCloseTo(1 / HOUSE_INSIDE.wall);
  });

  it('brick and hearth are painted in their own colours; plaster, brick and hearth have relief, each with its height and normal map', () => {
    expect([...HOUSE_TEX_FULL_COLOUR].sort()).toEqual(['brick', 'hearth']);
    for (const name of Object.keys(HOUSE_TEX_BUMP)) {
      expect(['plaster', 'brick', 'hearth']).toContain(name);
      expect(readdirSync(`${DIR}/${name}-height.klad/strokes`).length, name).toBeGreaterThan(0);
      expect(readPng(`${DIR}/${name}-height.png`).w, name).toBe(256);
      expect(readPng(`${DIR}/${name}-normal.png`).w, name).toBe(256);
    }
  });

  it('the grime is white at the top and bottom of its tile (no edge where it ends) and darkest just above the skirting', () => {
    const { w, h, px } = readPng(`${DIR}/grime.png`);
    const row = (y: number) => {
      let s = 0;
      for (let x = 0; x < w; x++) s += px[(y * w + x) * 4] + px[(y * w + x) * 4 + 1] + px[(y * w + x) * 4 + 2];
      return s / (w * 3);
    };
    expect(row(0)).toBeGreaterThan(252);
    expect(row(h - 1)).toBeGreaterThan(252);
    // the skirting's top (0.12 m up) is at row 162 of the strip from GRIME.top down to GRIME.bottom
    const skirt = Math.round(((GRIME.top - 0.12) / (GRIME.top - GRIME.bottom)) * h);
    expect(skirt).toBe(162);
    const darkest = Array.from({ length: h }, (_, y) => y).reduce((a, b) => (row(b) < row(a) ? b : a), 0);
    expect(darkest).toBeGreaterThan(skirt - 20);
    expect(darkest).toBeLessThan(skirt + 15);
    expect(row(darkest)).toBeLessThan(235);
  });

  it('no house texture is bigger than its budget: floors 512 px, everything else 256 px', () => {
    const big = (p: string) => readPng(p).w;
    for (const f of readdirSync(DIR).filter((n) => n.endsWith('.png'))) expect(big(`${DIR}/${f}`), f).toBeLessThanOrEqual(256);
    for (const f of FLOORS) for (const t of [...f.textures, `${DIR}/floor/floor-${f.id}/height.png`]) expect(big(t)).toBeLessThanOrEqual(512);
  });
});
