import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOUSE, HOUSE_INSIDE, houseDoorInside, houseFurniture, houseRooms, houseRugs, houseWallBetween, houseWalls } from '../src/data/oldcity';
import { RUG } from '../src/rendering/DecorArt';
type V3 = [number, number, number];
import * as HouseArt from '../src/rendering/HouseArt';
import { drawRoom, windowSpots, type HouseSink } from '../src/rendering/HouseArt';
import { addTexBox, HOUSE_TEX_MEAN, HOUSE_TEX_UPRIGHT, HOUSE_TEXTURES, houseTexUrl } from '../src/rendering/HouseTex';
import { PALETTE } from '../src/rendering/Palette';
import { readPng } from './helpers/png';

const H = PALETTE.house;
type Box = { hex: string; p: [number, number, number]; s: [number, number, number] };

/** Draws a level's room into a recording sink (origin at 0, 0, 0) and returns every box. */
function room(level: number): Box[] {
  const boxes: Box[] = [];
  const sink: HouseSink = {
    add: (type, hex, p, s) => {
      if (type === 'box') boxes.push({ hex, p, s: typeof s === 'number' ? [s, s, s] : s });
    },
  };
  drawRoom(sink, {
    origin: [0, 0, 0],
    room: HOUSE[level - 1].room,
    wall: HOUSE_INSIDE.wall,
    level,
    door: houseDoorInside(level),
    furniture: houseFurniture(level),
    walls: houseWalls(level),
    rooms: houseRooms(level),
    keepsakes: 0,
  });
  return boxes;
}

const plan = (level: number) => ({ room: HOUSE[level - 1].room, level, furniture: houseFurniture(level), walls: houseWalls(level) });

describe('#861: the built-in dressing grows with the room', () => {
  it('a second rug from the Cottage on, a third (the kitchen’s runner) from the House on, a fourth (the reading nook’s, #859) at the Home', () => {
    expect([1, 2, 3, 4].map((l) => houseRugs(l).length)).toEqual([1, 2, 3, 4]);
  });

  it('every rug lies on the floor, inside one room, clear of the furniture and the door', () => {
    for (const level of [1, 2, 3, 4]) {
      const R = HOUSE[level - 1].room;
      const [dx, dz] = houseDoorInside(level);
      for (const r of houseRugs(level)) {
        const [x0, x1, z0, z1] = [r.x - r.w / 2, r.x + r.w / 2, r.z - r.d / 2, r.z + r.d / 2];
        expect(x0 >= 0 && z0 >= 0 && x1 <= R && z1 <= R, `rug at ${r.x},${r.z} level ${level}`).toBe(true);
        const cells: [number, number][] = [];
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) for (let z = Math.floor(z0); z < Math.ceil(z1); z++) cells.push([x, z]);
        for (const [x, z] of cells) {
          expect(houseFurniture(level).some((f) => x >= f.x && x < f.x + f.w && z >= f.z && z < f.z + f.d), `rug under furniture at ${x},${z} level ${level}`).toBe(false);
          expect(x === dx && z === dz, `rug on the door at level ${level}`).toBe(false);
        }
        for (const [ax, az] of cells) for (const [bx, bz] of cells) expect(houseWallBetween(level, ax, az, bx, bz), `rug across a wall at level ${level}`).toBe(false);
      }
    }
  });

  it('the rugs and the doormat lie lower than any rug the player puts down (no flicker where they overlap)', () => {
    const flat = new Set([H.rug, H.rugBlue, H.rugGreen, H.rugEdge, H.doormat, H.doormatDark]);
    for (const level of [1, 2, 3, 4]) {
      const low = room(level).filter((b) => flat.has(b.hex) && b.p[1] < 0.05);
      expect(low.length, `level ${level}`).toBeGreaterThan(2);
      for (const b of low) expect(b.p[1] + b.s[1] / 2, `level ${level}`).toBeLessThan(RUG.base - 0.005);
    }
  });

  it('a doormat inside the door at every level, and skirting along the low front wall each side of it', () => {
    for (const level of [1, 2, 3, 4]) {
      const R = HOUSE[level - 1].room;
      const [dx] = houseDoorInside(level);
      const boxes = room(level);
      const mat = boxes.find((b) => b.hex === H.doormat)!;
      expect(mat, `level ${level}`).toBeDefined();
      expect(Math.floor(mat.p[0])).toBe(dx);
      expect(mat.p[2]).toBeGreaterThan(R - 1);
      const front = boxes.filter((b) => b.hex === H.skirting && Math.abs(b.p[2] - (R - 0.015)) < 1e-6);
      expect(front, `level ${level}`).toHaveLength(2);
    }
  });

  it('more windows as the room widens: on the side walls from the Cottage on, none behind the radio or the shelf, none where an inner wall meets', () => {
    const counts = [1, 2, 3, 4].map((l) => windowSpots(plan(l)).length);
    for (let i = 1; i < counts.length; i++) expect(counts[i], `level ${i + 1}`).toBeGreaterThan(counts[i - 1]);
    expect(windowSpots(plan(1)).every((w) => w.axis === 'z')).toBe(true);
    for (const level of [2, 3, 4]) {
      const spots = windowSpots(plan(level));
      expect(spots.filter((w) => w.axis === 'x' && w.at === 0).length, `west, level ${level}`).toBeGreaterThan(0);
      expect(spots.filter((w) => w.axis === 'x' && w.at > 0).length, `east, level ${level}`).toBeGreaterThan(0);
      const shelf = houseFurniture(level).find((f) => f.id === 'shelf')!;
      const R = HOUSE[level - 1].room;
      if (shelf.x === R - 1) for (const w of spots.filter((s) => s.axis === 'x' && s.at === R)) expect(w.along < shelf.z - 0.2 || w.along > shelf.z + shelf.d + 0.2).toBe(true);
      for (const w of spots.filter((s) => s.axis === 'z')) for (const wall of houseWalls(level).filter((x) => x.axis === 'z')) expect(Math.abs(w.along - wall.at)).toBeGreaterThan(0.6);
      for (const w of spots.filter((s) => s.axis === 'x')) for (const wall of houseWalls(level).filter((x) => x.axis === 'x')) if ((w.at === 0 && wall.from === 0) || (w.at === R && wall.to === R)) expect(Math.abs(w.along - wall.at)).toBeGreaterThan(0.6);
    }
    const radio = houseFurniture(1).find((f) => f.id === 'radio')!;
    for (const w of windowSpots(plan(1))) expect(w.along < radio.x - 0.2 || w.along > radio.x + 1.2).toBe(true);
  });

  it('each room has its own lamp, and each level is better furnished than the one before', () => {
    const lamps = (level: number) => room(level).filter((b) => b.hex === H.beam && Math.abs(b.p[1] - 1.75) < 1e-6).length;
    expect([1, 2, 3, 4].map(lamps)).toEqual([1, 1, 2, 3]);
    const pieces = [1, 2, 3, 4].map((l) => room(l).length);
    for (let i = 1; i < pieces.length; i++) expect(pieces[i]).toBeGreaterThan(pieces[i - 1]);
  });
});

const TEX_DIR = 'assets/raw/textures/house';

describe('no ceiling beams (owner, 1 Dec)', () => {
  it('the house has no ceiling beams: across the whole house they ran over the inner walls', () => {
    expect('ceilingBeams' in HouseArt).toBe(false);
    expect('drawCeilingBeam' in HouseArt).toBe(false);
  });
});

describe('#861: the house’s painted textures (klad)', () => {
  it('each texture is a painted tile with its klad source beside it, and the game finds it', () => {
    for (const name of HOUSE_TEXTURES) {
      expect(existsSync(`${TEX_DIR}/${name}.klad/doc.json`), `${name}.klad`).toBe(true);
      expect(readdirSync(`${TEX_DIR}/${name}.klad/strokes`).length, `${name}: painted strokes`).toBeGreaterThan(0);
      const { w, h, px } = readPng(`${TEX_DIR}/${name}.png`);
      expect([w, h]).toEqual([256, 256]);
      for (let i = 3; i < px.length; i += 4) if (px[i] !== 255) throw new Error(`${name}.png has see-through pixels`);
      expect(houseTexUrl(name), name).toBeTruthy();
    }
  });

  it('each tile’s mean brightness is the one the material lifts the tint by', () => {
    for (const name of HOUSE_TEXTURES) {
      const { px } = readPng(`${TEX_DIR}/${name}.png`);
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      expect(sum / (px.length / 4) / 255, name).toBeCloseTo(HOUSE_TEX_MEAN[name], 1);
    }
  });

  it('the tiles are seamless: across each wrap the colour changes no more than between some neighbouring rows inside', () => {
    for (const name of HOUSE_TEXTURES) {
      const { w, h, px } = readPng(`${TEX_DIR}/${name}.png`);
      const at = (x: number, y: number) => {
        const i = (y * w + x) * 4;
        return px[i] + px[i + 1] + px[i + 2];
      };
      // how much a whole row (or column) changes from the one before it
      const rows = (y0: number, y1: number) => Array.from({ length: w }, (_, x) => Math.abs(at(x, y0) - at(x, y1))).reduce((a, b) => a + b) / w;
      const cols = (x0: number, x1: number) => Array.from({ length: h }, (_, y) => Math.abs(at(x0, y) - at(x1, y))).reduce((a, b) => a + b) / h;
      const insideRows = Math.max(...Array.from({ length: h - 1 }, (_, y) => rows(y, y + 1)));
      const insideCols = Math.max(...Array.from({ length: w - 1 }, (_, x) => cols(x, x + 1)));
      expect(rows(h - 1, 0), `${name} top/bottom`).toBeLessThanOrEqual(insideRows);
      expect(cols(w - 1, 0), `${name} left/right`).toBeLessThanOrEqual(insideCols);
    }
  });

  it('a textured box: 6 faces wound outward, the grain along its longest side', () => {
    const g = { pos: [] as number[], nrm: [] as number[], uv: [] as number[], col: [] as number[], idx: [] as number[] };
    addTexBox(g, [0.5, 0.4, 0.3], [1, 2, 3], [4, 0.12, 0.06], 0.9);
    expect(g.pos.length / 3).toBe(24);
    expect(g.idx.length).toBe(36);
    for (let t = 0; t < 36; t += 3) {
      const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]].map((i) => [0, 1, 2].map((k) => g.pos[i * 3 + k]));
      const e1 = b.map((v, k) => v - a[k]);
      const e2 = c.map((v, k) => v - a[k]);
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const n = [0, 1, 2].map((k) => g.nrm[g.idx[t] * 3 + k]);
      expect(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2]).toBeGreaterThan(0);
    }
    // the top face (normal +y): U spans the beam's 4 m length, V its 0.06 m depth
    const ups = [...Array(24).keys()].filter((i) => g.nrm[i * 3 + 1] === 1);
    const us = ups.map((i) => g.uv[i * 2]);
    const vs = ups.map((i) => g.uv[i * 2 + 1]);
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(4 / 0.9, 5);
    expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(0.06 / 0.9, 5);
  });

  it('brick, tiles, plaster and the hearth stone lie upright on every side face, laid where they stand: courses level and running on from box to box (owner, 1 Dec: the chimney breast’s bricks stood on end and didn’t line up)', () => {
    // a tall chimney breast: 0.5 wide, 2.4 high, 0.3 deep
    for (const upright of [true, false]) {
      const g = { pos: [] as number[], nrm: [] as number[], uv: [] as number[], col: [] as number[], idx: [] as number[] };
      addTexBox(g, [1, 1, 1], [0, 1.2, 0], [0.5, 2.4, 0.3], 1.5, 0, [0.5, 2.4, 0.3], upright);
      let level = 0;
      let sides = 0;
      for (let f = 0; f < g.pos.length / 12; f++) {
        const n = [g.nrm[f * 12], g.nrm[f * 12 + 1], g.nrm[f * 12 + 2]];
        if (n[1] !== 0) continue; // the top and bottom
        sides++;
        // along the face's first edge (corner 0 to 1) U changes and V doesn't: is that edge level?
        const dy = g.pos[f * 12 + 3 + 1] - g.pos[f * 12 + 1];
        if (Math.abs(dy) < 1e-9) level++;
      }
      expect(sides).toBe(4);
      expect(level, upright ? 'upright: U level on every side' : 'grain: U up the tall box').toBe(upright ? 4 : 0);
    }
    // and laid where they stand: a box on top of another, and one beside it, carry its courses on (the chimney breast is
    // several boxes); V counts up from the floor (yBase)
    const uvAt = (p: V3, s: V3, at: V3, normal: V3) => {
      const g = { pos: [] as number[], nrm: [] as number[], uv: [] as number[], col: [] as number[], idx: [] as number[] };
      addTexBox(g, [1, 1, 1], p, s, 1.5, 7, s, true, 400);
      for (let i = 0; i < g.pos.length / 3; i++)
        if ([0, 1, 2].every((k) => Math.abs(g.pos[i * 3 + k] - at[k]) < 1e-9 && g.nrm[i * 3 + k] === normal[k])) return [g.uv[i * 2], g.uv[i * 2 + 1]];
      throw new Error(`no corner at ${at}`);
    };
    // the front (+z) face's corner where a lower box (floor to 1 m) meets an upper one (1 m to 2.4 m)
    const low = uvAt([0, 400.5, 0], [0.8, 1, 0.3], [0.4, 401, 0.15], [0, 0, 1]);
    const high = uvAt([0, 401.7, 0], [0.8, 1.4, 0.3], [0.4, 401, 0.15], [0, 0, 1]);
    expect(high[0]).toBeCloseTo(low[0], 9);
    expect(high[1]).toBeCloseTo(low[1], 9);
    expect(low[1]).toBeCloseTo(1 / 1.5, 9); // 1 m above the floor
    // side by side along the face
    const beside = uvAt([0.8, 400.5, 0], [0.8, 1, 0.3], [0.4, 401, 0.15], [0, 0, 1]);
    expect(beside).toEqual(low.map((v) => expect.closeTo(v, 9)));
    for (const n of ['brick', 'hearth', 'plaster', 'tiles'] as const) expect(HOUSE_TEX_UPRIGHT.has(n)).toBe(true);
    for (const n of ['wood', 'weave', 'coir', 'cloth', 'linen'] as const) expect(HOUSE_TEX_UPRIGHT.has(n as never)).toBe(false);
  });

  it('with textures, the dressing is painted: rugs woven, the doormat coir, beams, plates, joists, posts and skirting wood', () => {
    for (const level of [1, 2, 3, 4]) {
      const plain: string[] = [];
      const tex: Record<string, string[]> = { wood: [], weave: [], coir: [], cloth: [], tiles: [], brick: [], hearth: [], plaster: [] };
      const sink: HouseSink = {
        add: (type, hex) => {
          if (type === 'box') plain.push(hex);
        },
        tex: (name, hex) => tex[name].push(hex),
      };
      const furniture = houseFurniture(level);
      drawRoom(sink, { origin: [0, 0, 0], room: HOUSE[level - 1].room, wall: HOUSE_INSIDE.wall, level, door: houseDoorInside(level), furniture, walls: houseWalls(level), rooms: houseRooms(level), keepsakes: 0 });
      const rugs = houseRugs(level).length;
      expect(tex.weave.length, `level ${level}: each rug's edge and middle`).toBe(rugs * 2);
      expect(tex.coir, `level ${level}: the doormat and its two bands`).toEqual([H.doormat, H.doormatDark, H.doormatDark]);
      expect(tex.wood.filter((h) => h === H.skirting).length, `level ${level}: skirting`).toBeGreaterThanOrEqual(5);
      expect(tex.wood.filter((h) => h === H.beam).length, `level ${level}: plates, joists, posts, lamps`).toBeGreaterThanOrEqual(7);
      for (const hex of [H.skirting, H.doormat, H.doormatDark, H.rug, H.rugBlue, H.rugGreen]) expect(plain, `level ${level}: no plain ${hex} left`).not.toContain(hex);
    }
  });
});
