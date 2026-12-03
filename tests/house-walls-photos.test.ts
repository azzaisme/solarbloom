import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { wallSlots, type WallSlot } from '../src/core/WallDecor';
import { DECOR_RECIPES } from '../src/data/crafting';
import { HOUSE_GROWTH, HOUSE_INSIDE } from '../src/data/oldcity';
import { WALL } from '../src/data/wallDecor';
import { Cozy } from '../src/gameplay/Cozy';
import { Sim } from '../src/gameplay/Sim';
import { drawWallPiece, PHOTO_DEFAULT } from '../src/rendering/WallArt';

/** #857: a photo from Photo Mode in a frame on the wall, its small copy kept in the save. */

function scene(level: number) {
  const sim = new Sim(createInitialState(7));
  sim.areas.clear(PARK, true);
  const sv = sim.state.salvage!;
  sv.tier = HOUSE_GROWTH.opensAtStep;
  for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone'] as const) sv.store[m] = 500;
  sim.bot = { roofId: GROUND, x: 4.5, z: 6.5 };
  while (sim.house.level < level) sim.house.giveAll();
  sv.decorMade = DECOR_RECIPES.map((r) => r.id).sort();
  return { sim, cozy: new Cozy(sim), id: HOUSE_INSIDE.layer };
}

/** A small copy as a JPEG data URL `n` characters long (base64 of its bytes). */
const jpeg = (n: number, seed = 0) => {
  const head = 'data:image/jpeg;base64,';
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let body = '';
  for (let i = 0; body.length < n - head.length; i++) body += abc[(i * 7 + seed * 13) % 64];
  return head + body;
};

const reload = (sim: Sim) => {
  const saver = new SaveService(undefined);
  saver.now = () => 1;
  const json = saver.serialize(sim.state);
  const again = new Sim(saver.deserialize(json)!);
  return { cozy: new Cozy(again), json, saver };
};

const freeFrames = (cozy: Cozy, id: string, n: number): WallSlot[] => {
  const out: WallSlot[] = [];
  for (const s of wallSlots(cozy.wallRoom(), id)) {
    if (out.length >= n) break;
    if (cozy.canHang('photoframe', s) === undefined && !out.some((o) => o.x === s.x && o.z === s.z && o.side === s.side)) out.push(s);
  }
  return out;
};

describe('#857: a photo in a frame on the wall', () => {
  it('a frame hung with a photo keeps the photo’s small copy in the save, and shows it after a reload', () => {
    const { sim, cozy, id } = scene(2);
    const data = jpeg(9000);
    const s = { roofId: id, x: 3, z: 0, side: 'n' as const, high: true };
    expect(cozy.hang('photoframe', s, { id: 'kx3-1-ab', data })).toBeUndefined();
    const { cozy: again } = reload(sim);
    const p = again.wallPieces().find((w) => w.kind === 'photoframe')!;
    expect(p).toMatchObject({ x: 3, z: 0, side: 'n', high: true, photo: 'kx3-1-ab' });
    expect(again.photo(p.photo)).toBe(data);
    // drawn: the photo itself in the frame
    const pics: string[] = [];
    drawWallPiece({ add: () => {}, pic: (img) => void pics.push(img) }, 'photoframe', [0, 0, 0], { side: 'n', line: 0, along: 3.5, high: true, inner: false }, 0, again.photo(p.photo));
    expect(pics).toEqual([data]);
  });

  it('a frame with no photo shows its own little painting, and keeps nothing extra in the save', () => {
    const { sim, cozy, id } = scene(1);
    expect(cozy.hang('photoframe', { roofId: id, x: 3, z: 0, side: 'n', high: false })).toBeUndefined();
    const p = cozy.wallPieces()[0];
    expect(p.photo).toBeUndefined();
    expect(sim.state.cozy?.photos).toBeUndefined();
    const pics: string[] = [];
    drawWallPiece({ add: () => {}, pic: (img) => void pics.push(img) }, 'photoframe', [0, 0, 0], { side: 'n', line: 0, along: 3.5, high: false, inner: false });
    expect(pics).toEqual([PHOTO_DEFAULT]);
  });

  it('twelve photo frames at most: the thirteenth is refused, with the reason', () => {
    const { cozy, id } = scene(4);
    const spots = freeFrames(cozy, id, 13);
    expect(spots).toHaveLength(13);
    for (const [i, s] of spots.slice(0, 12).entries()) expect(cozy.hang('photoframe', s, { id: `p${i}`, data: jpeg(2000, i) }), `frame ${i + 1}`).toBeUndefined();
    expect(cozy.photoFrames()).toBe(WALL.photos);
    expect(cozy.canHang('photoframe', spots[12])).toBe('12 photo frames hang already: take one down first');
    expect(cozy.hang('photoframe', spots[12])).toBe('12 photo frames hang already: take one down first');
    // other pieces still go up
    expect(cozy.hang('picture', spots[12])).toBeUndefined();
    // one down, and a frame goes up again
    cozy.takeDown(cozy.wallPieces().find((p) => p.kind === 'photoframe')!.key);
    expect(cozy.canHang('photoframe', { ...spots[12], high: !spots[12].high })).not.toBe('12 photo frames hang already: take one down first');
  });

  it('a copy too big, or not a picture, is refused; a photo only goes in a frame', () => {
    const { cozy, id } = scene(1);
    const s = { roofId: id, x: 3, z: 0, side: 'n' as const, high: false };
    expect(cozy.hang('photoframe', s, { id: 'a', data: jpeg(WALL.photoMaxChars + 1) })).toBe('That photo is too big to keep');
    expect(cozy.hang('photoframe', s, { id: 'a', data: 'https://example.com/x.jpg' })).toBe('That photo is too big to keep');
    expect(cozy.hang('picture', s, { id: 'a', data: jpeg(1000) })).toBe('Only a photo frame shows a photo');
    expect(cozy.wallPieces()).toEqual([]);
  });

  it('a photo in two frames is kept once; taken down from both, it leaves the save', () => {
    const { sim, cozy, id } = scene(2);
    const data = jpeg(5000);
    const [a, b] = freeFrames(cozy, id, 2);
    expect(cozy.hang('photoframe', a, { id: 'same', data })).toBeUndefined();
    expect(cozy.hang('photoframe', b, { id: 'same', data })).toBeUndefined();
    expect(Object.keys(sim.state.cozy!.photos!)).toEqual(['same']);
    const [p, q] = cozy.wallPieces();
    cozy.takeDown(p.key);
    expect(cozy.photo('same')).toBe(data);
    cozy.takeDown(q.key);
    expect(sim.state.cozy?.photos).toBeUndefined();
  });

  it('the save stays well inside its size limit (#3: under 1 MB) with all twelve frames filled, in a full Home', () => {
    const { sim, cozy, id } = scene(4);
    // the floor's decorations to the Home's limit
    const tiles = sim.grid.tilesOf(id);
    for (const t of tiles) {
      if (cozy.insideCount() >= sim.house.decorMax()) break;
      cozy.placeDecor('cushions', 0, id, t.x, t.z);
    }
    // twelve frames, each with its own photo at the largest copy kept, then the walls filled with other pieces
    for (const [i, s] of freeFrames(cozy, id, 12).entries()) expect(cozy.hang('photoframe', s, { id: `photo-${i}`, data: jpeg(WALL.photoMaxChars, i) })).toBeUndefined();
    for (const s of wallSlots(cozy.wallRoom(), id)) {
      if (cozy.wallCount() >= cozy.wallMax()) break;
      cozy.hang('pennant', s);
    }
    expect(cozy.photoFrames()).toBe(12);
    expect(cozy.wallCount()).toBe(cozy.wallMax());
    const { json } = reload(sim);
    const photos = Object.values(sim.state.cozy!.photos!).reduce((n, d) => n + d.length, 0);
    expect(photos).toBeLessThanOrEqual(12 * WALL.photoMaxChars);
    expect(json.length, `save ${json.length} chars`).toBeLessThan(1_000_000);
  });
});
