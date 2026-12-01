import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState, GROUND } from '../src/core/GameState';
import { aimWallFacing, aimWallRay, curtainSlot, nearestWallSide, pieceOver, SPOT_SPLIT, wallKind, wallSlots, type WallSide, type WallSlot } from '../src/core/WallDecor';
import { DECOR_RECIPES } from '../src/data/crafting';
import { HOUSE_GROWTH, HOUSE_INSIDE } from '../src/data/oldcity';
import { spotY } from '../src/data/wallDecor';
import { Cozy } from '../src/gameplay/Cozy';
import { Sim } from '../src/gameplay/Sim';

/** #854: aiming at a wall, with the mouse (a ray from the camera), and with the pad or the keys (the wall Bloombot faces). */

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

const at = (id: string, x: number, z: number, side: WallSide, high = false): WallSlot => ({ roofId: id, x, z, side, high });
const FULL = () => HOUSE_INSIDE.wall;

describe('#854: the mouse aims at the wall under the pointer', () => {
  it('a ray from above, down onto the back wall, finds the square of wall it meets and low or high by where it meets it', () => {
    const { cozy } = scene(1);
    const r = cozy.wallRoom();
    // from the room's middle, up where the camera is, aimed at the back wall's fourth stretch
    const o: [number, number, number] = [3.5, 6.4, 4];
    const hitAt = (y: number) => {
      const d: [number, number, number] = [0, y - o[1], 0 - o[2]];
      return aimWallRay(r, o, d, FULL);
    };
    expect(hitAt(1.0)).toMatchObject({ x: 3, z: 0, side: 'n', high: false });
    expect(hitAt(1.9)).toMatchObject({ x: 3, z: 0, side: 'n', high: true });
    expect(hitAt(SPOT_SPLIT + 0.01)?.high).toBe(true);
    expect(hitAt(SPOT_SPLIT - 0.01)?.high).toBe(false);
    // over the top of the wall: no wall there
    expect(hitAt(HOUSE_INSIDE.wall + 0.2)).toBeUndefined();
  });

  it('the west and east walls are aimed at from inside; a ray to the floor, or out over the low front wall, meets none', () => {
    const { cozy } = scene(2);
    const r = cozy.wallRoom();
    const R = r.room;
    const o: [number, number, number] = [R / 2, 6, R / 2];
    expect(aimWallRay(r, o, [0 - o[0], 1.2 - o[1], 2.5 - o[2]], FULL)).toMatchObject({ x: 0, z: 2, side: 'w' });
    expect(aimWallRay(r, o, [R - o[0], 1.2 - o[1], 5.5 - o[2]], FULL)).toMatchObject({ x: R - 1, z: 5, side: 'e' });
    expect(aimWallRay(r, o, [0, -1, 0], FULL)).toBeUndefined();
    expect(aimWallRay(r, o, [0, 0.3 - o[1], R - o[2]], FULL)).toBeUndefined();
  });

  it('an inner wall sunk for the camera is aimed over: the pointer reaches past it', () => {
    const { cozy, id } = scene(4);
    const r = cozy.wallRoom();
    const s = wallSlots(r, id).find((w) => w.side === 'n' && wallKind(r, w.x, w.z, w.side) === 'inner')!;
    expect(s, 'the Home has an inner wall facing south').toBeTruthy();
    const o: [number, number, number] = [s.x + 0.5, 1.0, s.z + 0.6];
    const d: [number, number, number] = [0, 0, -1];
    expect(aimWallRay(r, o, d, FULL)).toMatchObject({ x: s.x, z: s.z, side: 'n' });
    // sunk to its low height, a ray at 1 m goes over it
    const sunk = aimWallRay(r, o, d, (side, line) => (side === 'n' && line === s.z ? 0.45 : HOUSE_INSIDE.wall));
    expect(sunk && sunk.z === s.z && sunk.side === 'n').toBeFalsy();
  });
});

describe('#854: the pointer on the floor by a wall aims at that wall', () => {
  it('the walled side nearest the point, within half a square, else none', () => {
    const { cozy } = scene(1);
    const r = cozy.wallRoom();
    expect(nearestWallSide(r, 3.5, 0.2)).toEqual({ x: 3, z: 0, side: 'n' });
    expect(nearestWallSide(r, 0.15, 3.5)).toEqual({ x: 0, z: 3, side: 'w' });
    expect(nearestWallSide(r, r.room - 0.1, 3.5)).toEqual({ x: r.room - 1, z: 3, side: 'e' });
    // a corner: the nearer of the two
    expect(nearestWallSide(r, 0.3, 0.1)).toEqual({ x: 0, z: 0, side: 'n' });
    expect(nearestWallSide(r, 3.5, 2.5)).toBeUndefined();
    // by the low front wall: nothing hangs there
    expect(nearestWallSide(r, 3.5, r.room - 0.1)).toBeUndefined();
  });
});

describe('#854: with the pad or the keys, the wall Bloombot faces', () => {
  it('straight on the way it faces, the first tall wall within reach', () => {
    const { cozy } = scene(1);
    const r = cozy.wallRoom();
    expect(aimWallFacing(r, 3, 2, 0, -1, 2)).toEqual({ x: 3, z: 0, side: 'n' });
    expect(aimWallFacing(r, 3, 2, 0, -1, 1)).toBeUndefined(); // out of reach
    expect(aimWallFacing(r, 1, 3, -1, 0, 2)).toEqual({ x: 0, z: 3, side: 'w' });
    expect(aimWallFacing(r, 4, 3, 1, 0, 2)).toEqual({ x: r.room - 1, z: 3, side: 'e' });
    expect(aimWallFacing(r, 3, r.room - 1, 0, 1, 2)).toBeUndefined(); // the low front wall
  });

  it('an inner wall stops the look before the outer wall behind it', () => {
    const { cozy, id } = scene(4);
    const r = cozy.wallRoom();
    const s = wallSlots(r, id).find((w) => w.side === 'n' && wallKind(r, w.x, w.z, w.side) === 'inner')!;
    expect(aimWallFacing(r, s.x, s.z + 1, 0, -1, 2)).toEqual({ x: s.x, z: s.z, side: 'n' });
  });
});

describe('#854: curtains go on the window aimed near; a piece aimed at is the one over that spot', () => {
  it('curtains aimed at a stretch beside a window go on that window', () => {
    const { cozy, id } = scene(1);
    const r = cozy.wallRoom();
    // the Shed's back wall has windows at 1.5 and 4.5 along it
    expect(curtainSlot(r, at(id, 1, 0, 'n', true))).toEqual(at(id, 1, 0, 'n', false));
    expect(curtainSlot(r, at(id, 4, 0, 'n'))).toEqual(at(id, 4, 0, 'n', false));
    expect(cozy.canHang('curtains', curtainSlot(r, at(id, 4, 0, 'n')))).toBeUndefined();
  });

  it('the piece over a spot: its own spot, not the other height; curtains cover their window at both heights', () => {
    const { cozy, id } = scene(1);
    expect(cozy.hang('picture', at(id, 3, 0, 'n'))).toBeUndefined();
    expect(cozy.hang('curtains', at(id, 1, 0, 'n'))).toBeUndefined();
    const r = cozy.wallRoom();
    const ps = cozy.wallPieces();
    expect(pieceOver(r, ps, at(id, 3, 0, 'n'))?.kind).toBe('picture');
    expect(pieceOver(r, ps, at(id, 3, 0, 'n', true))).toBeUndefined();
    expect(pieceOver(r, ps, at(id, 1, 0, 'n'))?.kind).toBe('curtains');
    expect(pieceOver(r, ps, at(id, 1, 0, 'n', true))?.kind).toBe('curtains');
    expect(pieceOver(r, ps, at(id, 0, 3, 'w'))).toBeUndefined();
    expect(spotY(true)).toBeGreaterThan(SPOT_SPLIT);
  });
});
