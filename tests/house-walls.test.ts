import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { parseWallKey, wallKey, wallKind, wallProblem, wallSlots, wallSpan, windowsOn, type WallSide, type WallSlot } from '../src/core/WallDecor';
import { DECOR_OPTION } from '../src/data/cozy';
import { DECOR_RECIPES } from '../src/data/crafting';
import { HOUSE, HOUSE_GROWTH, HOUSE_INSIDE } from '../src/data/oldcity';
import { spotY, WALL, WALL_PIECE, WALL_PIECES } from '../src/data/wallDecor';
import { Cozy } from '../src/gameplay/Cozy';
import { Sim } from '../src/gameplay/Sim';
import { drawWallPiece, PAINTINGS, PHOTO_DEFAULT, wallFrame } from '../src/rendering/WallArt';
import { picUrl } from '../src/rendering/WallPics';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/** A garden at the fountain's first step, every material in its chests and every decoration made. */
function scene(level: number, seed = 7) {
  const sim = new Sim(createInitialState(seed));
  sim.areas.clear(PARK, true);
  const sv = sim.state.salvage!;
  sv.tier = HOUSE_GROWTH.opensAtStep;
  for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone'] as const) sv.store[m] = 500;
  sim.bot = { roofId: GROUND, x: 4.5, z: 6.5 };
  while (sim.house.level < level) sim.house.giveAll();
  sv.decorMade = DECOR_RECIPES.map((r) => r.id).sort();
  return { sim, cozy: new Cozy(sim), id: HOUSE_INSIDE.layer };
}

const reload = (sim: Sim) => {
  const saver = new SaveService(undefined);
  saver.now = () => 1;
  const again = new Sim(saver.deserialize(saver.serialize(sim.state))!);
  const cozy = new Cozy(again);
  cozy.settleHouse();
  return { again, cozy, saver };
};

const at = (id: string, x: number, z: number, side: WallSide, high = false): WallSlot => ({ roofId: id, x, z, side, high });

/** Every free spot for a piece in a room now (for filling the walls). */
const freeSpots = (cozy: Cozy, kind: string, id: string) => wallSlots(cozy.wallRoom(), id).filter((s) => !cozy.canHang(kind, s));

describe('#853: wall pieces are saved on a stretch of wall', () => {
  it('a spot is a square, the side its wall is on and low or high, and its key reads back', () => {
    const s = at('house', 3, 0, 'n', true);
    expect(wallKey(s)).toBe('house|3|0|n|1');
    expect(parseWallKey(wallKey(s))).toEqual(s);
    expect(parseWallKey('house|3|0|q|1')).toBeUndefined();
  });

  it('every wall piece is a decoration made for a room, with a recipe, and at least eight of them', () => {
    expect(WALL_PIECES.length).toBeGreaterThanOrEqual(8);
    for (const p of WALL_PIECES) {
      expect(DECOR_OPTION[p.id]?.wall, p.id).toBe(true);
      expect(DECOR_OPTION[p.id]?.indoor, p.id).toBe(true);
      expect(DECOR_RECIPES.some((r) => r.id === p.id), p.id).toBe(true);
      // never so tall the low and high spots meet, never wider than a square's stretch (curtains go round a window)
      if (!p.window) expect(p.h <= WALL.maxH && p.w <= 0.84, p.id).toBe(true);
    }
    expect(spotY(false) + WALL.maxH / 2).toBeLessThanOrEqual(spotY(true) - WALL.maxH / 2);
    expect(spotY(true) + WALL.maxH / 2).toBeLessThan(1.94); // under the joists' ends
  });

  it('hung through the game, a piece takes no floor square: the square in front of it stays free to walk on and to furnish', () => {
    const { cozy, sim, id } = scene(1);
    expect(cozy.hang('picture', at(id, 3, 0, 'n'))).toBeUndefined();
    expect(sim.grid.peek(id, 3, 0)?.occupantId).toBeUndefined();
    expect(cozy.placeDecor('stool', 0, id, 3, 0)).toBeUndefined();
    expect(cozy.wallPieces().map((p) => `${p.kind}@${p.x},${p.z},${p.side}`)).toEqual(['picture@3,0,n']);
    // a wall piece never goes on the floor
    expect(cozy.canDecorate('picture', id, 3, 3)).toMatch(/wall/);
  });

  it('is drawn flat against its own wall, about the middle of its stretch, at its spot', () => {
    const o: [number, number, number] = [100, 400, 200];
    for (const [side, line, inner] of [['n', 0, false], ['w', 0, false], ['e', 8, false], ['s', 4, true], ['e', 4, true]] as [WallSide, number, boolean][])
      for (const high of [false, true]) {
        const pts: [number, number, number][] = [];
        drawWallPiece({ add: (_t, _h, p) => pts.push(p), tex: (_n, _h, p) => pts.push(p), pic: (_i, p) => pts.push(p) }, 'picture', o, { side, line, along: 2.5, high, inner });
        const f = wallFrame(o, { side, line, along: 2.5, high, inner });
        const ns = side === 'n' || side === 's';
        const face = ns ? f.at(0, 0, 0)[2] : f.at(0, 0, 0)[0];
        expect(pts.length).toBeGreaterThan(4);
        for (const p of pts) {
          const off = (ns ? p[2] : p[0]) - face;
          const along = (ns ? p[0] - o[0] : p[2] - o[2]) - 2.5;
          expect(Math.sign(off) === 0 || Math.sign(off) === Math.sign(ns ? f.normal[2] : f.normal[0]), `${side} out from the wall`).toBe(true);
          expect(Math.abs(off)).toBeLessThan(0.08);
          expect(Math.abs(along)).toBeLessThanOrEqual(WALL_PIECE.picture.w / 2);
          expect(Math.abs(p[1] - o[1] - spotY(high))).toBeLessThanOrEqual(WALL_PIECE.picture.h / 2);
        }
      }
  });

  it('saves and loads, sorted, the same after a save → load → save; a save with no wall pieces has no record of them', () => {
    const { cozy, sim, id } = scene(2);
    const saver = new SaveService(undefined);
    saver.now = () => 1;
    const before = saver.serialize(sim.state);
    expect(sim.state.cozy?.wall).toBeUndefined();
    expect(before).not.toMatch(/"wall"|"photos"/);
    expect(cozy.hang('wallshelf', at(id, 4, 0, 'n', true))).toBeUndefined();
    expect(cozy.hang('picture', at(id, 4, 0, 'n', false))).toBeUndefined();
    expect(cozy.hang('mirror', at(id, 0, 4, 'w'))).toBeUndefined();
    expect(Object.keys(sim.state.cozy!.wall!)).toEqual([...Object.keys(sim.state.cozy!.wall!)].sort());
    const { again, cozy: c2 } = reload(sim);
    expect(c2.wallPieces().map((p) => p.key)).toEqual(cozy.wallPieces().map((p) => p.key));
    const s1 = saver.serialize(again.state);
    const s2 = saver.serialize(new Sim(saver.deserialize(s1)!).state);
    expect(s2).toBe(s1);
    // taking every piece down leaves the save as it was before any hung
    for (const p of c2.wallPieces()) c2.takeDown(p.key);
    expect(again.state.cozy?.wall).toBeUndefined();
  });

  it('an older save (no wall pieces) loads unchanged: settling the house adds nothing to it', () => {
    const { sim } = scene(3);
    const saver = new SaveService(undefined);
    saver.now = () => 1;
    const before = saver.serialize(sim.state);
    const { again } = reload(sim);
    expect(saver.serialize(again.state)).toBe(before);
  });

  it('survives the room growing a level: the north and west walls keep their pieces, the east wall’s move out with it', () => {
    const { cozy, sim, id } = scene(1);
    const R1 = HOUSE[0].room;
    expect(cozy.hang('picture', at(id, 3, 0, 'n'))).toBeUndefined();
    expect(cozy.hang('pennant', at(id, 0, 3, 'w'))).toBeUndefined();
    expect(cozy.hang('wallshelf', at(id, R1 - 1, 4, 'e', true))).toBeUndefined();
    for (let level = 2; level <= 4; level++) {
      sim.house.giveAll();
      expect(sim.house.level).toBe(level);
      expect(cozy.settleHouse()).toEqual([]);
      const R = HOUSE[level - 1].room;
      const kinds = Object.fromEntries(cozy.wallPieces().map((p) => [p.kind, p]));
      expect(kinds.picture).toMatchObject({ x: 3, z: 0, side: 'n', high: false });
      expect(kinds.pennant).toMatchObject({ x: 0, z: 3, side: 'w' });
      expect(kinds.wallshelf).toMatchObject({ x: R - 1, z: 4, side: 'e', high: true });
      for (const p of cozy.wallPieces()) expect(wallProblem(cozy.wallRoom(), p.kind, p, cozy.wallPieces().filter((o) => o.key !== p.key)), p.kind).toBeUndefined();
    }
  });

  it('each level has its own limit for its walls, apart from the floor’s decorations, and it is kept', () => {
    expect(WALL.limit).toHaveLength(HOUSE.length);
    for (let i = 1; i < WALL.limit.length; i++) expect(WALL.limit[i]).toBeGreaterThan(WALL.limit[i - 1]);
    for (const level of [1, 2, 3, 4]) {
      const { cozy, id } = scene(level);
      expect(cozy.wallMax()).toBe(WALL.limit[level - 1]);
      const spots = freeSpots(cozy, 'pennant', id);
      expect(spots.length, `level ${level} has room for its limit`).toBeGreaterThan(cozy.wallMax());
      let n = 0;
      for (const s of spots) {
        if (n >= cozy.wallMax()) break;
        if (!cozy.hang('pennant', s)) n++;
      }
      expect(cozy.wallCount()).toBe(cozy.wallMax());
      const next = freeSpots(cozy, 'pennant', id);
      expect(next).toHaveLength(0);
      const left = wallSlots(cozy.wallRoom(), id).find((s) => !cozy.wallAt(s) && !wallProblem(cozy.wallRoom(), 'pennant', s, cozy.wallPieces()));
      expect(left && cozy.canHang('pennant', left)).toMatch(/walls hold \d+ pieces: take one down first, or grow the house/);
      // the floor's limit is its own: decorations still go down on the floor
      expect(cozy.insideCount()).toBe(0);
      const free = [...Array(HOUSE[level - 1].room ** 2).keys()].map((i) => [i % HOUSE[level - 1].room, Math.floor(i / HOUSE[level - 1].room)]).find(([x, z]) => !cozy.canDecorate('cushions', id, x, z));
      expect(free).toBeDefined();
    }
  });
});

describe('#855: wall pieces keep clear of windows, the door, the lamps, furniture and each other', () => {
  it('only the tall walls take pieces: never the low front wall, an inner wall’s doorway or open floor', () => {
    const { cozy, id } = scene(4);
    const r = cozy.wallRoom();
    const R = r.room;
    expect(wallKind(r, 3, R - 1, 's')).toBe('front');
    expect(cozy.canHang('picture', at(id, 3, R - 1, 's'))).toBe('This wall is kept low so you can see in');
    expect(cozy.canHang('picture', at(id, 5, 5, 'n'))).toBe('Aim at a wall');
    // the kitchen's south wall's doorway (x 2, on the line z 4) has no wall to hang on, either side
    expect(wallKind(r, 2, 3, 's')).toBeUndefined();
    expect(wallKind(r, 2, 4, 'n')).toBeUndefined();
    expect(wallKind(r, 1, 3, 's')).toBe('inner');
    expect(wallKind(r, 1, 4, 'n')).toBe('inner');
  });

  it('no piece goes across a window, at every level; curtains go on one, and on every window', () => {
    for (const level of [1, 2, 3, 4]) {
      const { cozy, id } = scene(level);
      const r = cozy.wallRoom();
      for (const side of ['n', 'w', 'e'] as WallSide[]) {
        const line = side === 'e' ? r.room : 0;
        for (const w of windowsOn(r, side, line)) {
          const x = side === 'n' ? Math.floor(w) : side === 'w' ? 0 : r.room - 1;
          const z = side === 'n' ? 0 : Math.floor(w);
          for (const high of [false, true]) expect(cozy.canHang('picture', at(id, x, z, side, high)), `level ${level} ${side} window ${w}`).toBe('A window is in the way');
          // curtains fit it, every one
          expect(cozy.hang('curtains', at(id, x, z, side)), `level ${level} curtains on the ${side} window at ${w}`).toBeUndefined();
        }
      }
      // and every window has its curtains now
      const n = cozy.wallPieces().filter((p) => p.kind === 'curtains').length;
      const windows = ['n', 'w', 'e'].reduce((a, s) => a + windowsOn(r, s as WallSide, s === 'e' ? r.room : 0).length, 0);
      expect(n, `level ${level}`).toBe(windows);
      // curtains elsewhere are refused
      expect(cozy.canHang('curtains', at(id, 3, 0, 'n'))).toBe('Curtains go on a window');
    }
  });

  it('keeps clear of the wall lamps, and of the furniture standing against the wall as high as it reaches', () => {
    const { cozy, id } = scene(1);
    // the Shed's lamp on the back wall at x 0.6, 1.75–2 m up: the high spot over its square is taken; under it, over
    // the bed's low headboard, the low spot is free
    expect(cozy.canHang('picture', at(id, 0, 0, 'n', true))).toBe('The wall lamp is in the way');
    expect(cozy.canHang('picture', at(id, 0, 0, 'n', false))).toBeUndefined();
    // over the chest (low) a picture fits at either spot
    const chest = cozy.wallRoom().furniture.find((f) => f.id === 'chest')!;
    for (const high of [false, true]) expect(cozy.canHang('picture', at(id, chest.x, 0, 'n', high))).toBeUndefined();
    const { cozy: c3, id: id3 } = scene(3);
    // the kitchen counter's tiles go 1.25 m up the wall: no low spot over it, the high spot is clear
    const r3 = c3.wallRoom();
    const counter = { ...r3.furniture.find((f) => f.id === 'counter')!, x: 6, z: 0 };
    const moved = { ...r3, furniture: [counter] };
    expect(wallProblem(moved, 'picture', at(id3, 6, 0, 'n', false), [])).toBe('The kitchen counter is in the way');
    expect(wallProblem(moved, 'wallshelf', at(id3, 6, 0, 'n', true), [])).toBeUndefined();
    // the stove's flue goes up to the ceiling
    const stove = c3.wallRoom().furniture.find((f) => f.id === 'stove')!;
    expect(c3.canHang('picture', at(id3, stove.x, 0, 'n', true))).toBe('The stove is in the way');
    const { cozy: c4, id: id4 } = scene(4);
    const fire = c4.wallRoom().furniture.find((f) => f.id === 'fireplace')!;
    expect(c4.canHang('picture', at(id4, 0, fire.z, 'w', true))).toBe('The fire is in the way');
  });

  it('two pieces never overlap: one spot holds one piece, and curtains keep the window’s stretch to themselves', () => {
    const { cozy, id } = scene(2);
    expect(cozy.hang('picture', at(id, 4, 0, 'n'))).toBeUndefined();
    expect(cozy.canHang('mirror', at(id, 4, 0, 'n'))).toBe('The framed picture is in the way');
    expect(cozy.canHang('wallshelf', at(id, 4, 0, 'n', true))).toBeUndefined();
    const r = cozy.wallRoom();
    const w = windowsOn(r, 'n', 0)[0];
    expect(cozy.hang('curtains', at(id, Math.floor(w), 0, 'n'))).toBeUndefined();
    expect(cozy.canHang('curtains', at(id, Math.floor(w), 0, 'n'))).toBe('The curtains are in the way');
    // a piece on the stretch beside the window that would reach over the curtains is refused
    const span = wallSpan(r, 'curtains', at(id, Math.floor(w), 0, 'n'))!;
    const beside = [Math.floor(span.a0 + 0.01), Math.floor(span.a1 - 0.01)].filter((b) => b !== Math.floor(w));
    expect(beside.length).toBeGreaterThan(0);
    for (const b of beside) for (const high of [false, true]) expect(cozy.canHang('wallshelf', at(id, b, 0, 'n', high))).toMatch(/in the way/);
    // the two faces of an inner wall are separate walls
    const { cozy: c3, id: id3 } = scene(3);
    expect(c3.hang('picture', at(id3, 3, 1, 'e'))).toBeUndefined();
    expect(c3.hang('picture', at(id3, 4, 1, 'w'))).toBeUndefined();
  });

  it('a tall piece of furniture can’t be moved in front of a piece on the wall; a low one can', () => {
    const { cozy, sim, id } = scene(3);
    expect(cozy.hang('picture', at(id, 9, 4, 'e'))).toBeUndefined();
    const shelf = sim.house.furniture().find((f) => f.id === 'shelf')!;
    const to = { ...shelf, x: 9, z: 4 };
    expect(cozy.wallPieceBehind(to)?.kind).toBe('picture');
    const low = { ...sim.house.furniture().find((f) => f.id === 'chest')!, x: 9, z: 4 };
    expect(cozy.wallPieceBehind(low)).toBeUndefined(); // the chest is low: the picture hangs above it
  });

  it('furniture moved over a window hides it: its curtains move to another window; moved off, a picture there moves along', () => {
    const { sim, cozy, id } = scene(1);
    const h = sim.house;
    // the Shed's back wall: windows at 1.5 and 4.5; the radio stands at 2 (clear of both)
    expect(windowsOn(cozy.wallRoom(), 'n', 0)).toEqual([1.5, 4.5]);
    expect(cozy.hang('curtains', at(id, 1, 0, 'n'))).toBeUndefined();
    const radio = () => h.furniture().find((f) => f.id === 'radio')!;
    expect(h.move('radio', 1, 0, radio().rot)).toBeUndefined();
    expect(windowsOn(cozy.wallRoom(), 'n', 0)).toEqual([4.5]); // the radio stands in front of the first window now
    expect(cozy.settleWalls()).toEqual([]);
    expect(cozy.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side}`)).toEqual(['curtains 4,0 n']);
    // a picture where the window was (above the radio), then the radio moves back: the window is there again
    expect(cozy.hang('picture', at(id, 1, 0, 'n'))).toBeUndefined();
    expect(h.move('radio', 2, 0, radio().rot)).toBeUndefined();
    expect(cozy.settleWalls()).toEqual([]);
    const pic = cozy.wallPieces().find((p) => p.kind === 'picture')!;
    expect(pic.x !== 1 || pic.side !== 'n').toBe(true);
    expect(wallProblem(cozy.wallRoom(), 'picture', pic, cozy.wallPieces().filter((p) => p.key !== pic.key))).toBeUndefined();
    // every piece hangs clear of every window still
    for (const p of cozy.wallPieces()) expect(wallProblem(cozy.wallRoom(), p.kind, p, cozy.wallPieces().filter((o) => o.key !== p.key)), p.key).toBeUndefined();
  });
});

describe('#856: the pictures on the pieces are painted in klad', () => {
  it('each painting, the empty photo frame’s picture and the pennant’s felt: a 256 × 192 PNG with its klad source, found by the game', () => {
    const dir = 'assets/raw/textures/walls';
    for (const name of [...PAINTINGS, PHOTO_DEFAULT, 'pennant']) {
      expect(existsSync(`${dir}/${name}.klad/doc.json`), `${name}.klad`).toBe(true);
      expect(readdirSync(`${dir}/${name}.klad/strokes`).length, `${name}: painted strokes`).toBeGreaterThan(0);
      const png = readFileSync(`${dir}/${name}.png`);
      expect(png.subarray(1, 4).toString(), name).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([256, 192]);
      expect(picUrl(name), name).toBeTruthy();
    }
  });

  it('every piece draws its own shape, and the framed picture shows one of the paintings by where it hangs', () => {
    const o: [number, number, number] = [0, 0, 0];
    for (const p of WALL_PIECES) {
      let boxes = 0;
      const pics: string[] = [];
      drawWallPiece({ add: () => void boxes++, pic: (img) => void pics.push(img) }, p.id, o, { side: 'n', line: 0, along: 2.5, high: false, inner: false, bottom: p.window ? 0.86 : undefined }, 3);
      expect(boxes + pics.length, p.id).toBeGreaterThan(2);
      if (p.id === 'picture') expect(PAINTINGS as readonly string[]).toContain(pics[0]);
      if (p.id === 'photoframe') expect(pics).toEqual([PHOTO_DEFAULT]);
      if (p.id === 'pennant') expect(pics).toEqual(['pennant']);
    }
  });

  it('every piece is drawn inside its own height, so one hung high never reaches one hung low below it', () => {
    const o: [number, number, number] = [0, 0, 0];
    const half = (s: [number, number, number] | number) => (typeof s === 'number' ? s / 2 : s[1] / 2);
    for (const p of WALL_PIECES.filter((q) => !q.window))
      for (const high of [false, true]) {
        let lo = Infinity;
        let hi = -Infinity;
        const span = (y: number, h: number) => ((lo = Math.min(lo, y - h)), (hi = Math.max(hi, y + h)));
        drawWallPiece(
          {
            add: (_t, _h, at, s) => span(at[1], half(s)),
            tex: (_n, _h, at, s) => span(at[1], half(s)),
            pic: (_i, at, _w, h) => span(at[1], h / 2),
            bulb: (at, r) => span(at[1], r),
          },
          p.id,
          o,
          { side: 'n', line: 0, along: 2.5, high, inner: false },
          3,
        );
        const y = spotY(high);
        expect.soft(lo, `${p.id} ${high ? 'high' : 'low'}: its bottom`).toBeGreaterThanOrEqual(y - p.h / 2 - 0.005);
        expect.soft(hi, `${p.id} ${high ? 'high' : 'low'}: its top`).toBeLessThanOrEqual(y + p.h / 2 + 0.005);
      }
    // so the two spots never meet
    expect(spotY(true) - spotY(false)).toBeGreaterThanOrEqual(WALL.maxH);
    for (const p of WALL_PIECES.filter((q) => !q.window)) expect(p.h, p.id).toBeLessThanOrEqual(WALL.maxH);
  });
});
