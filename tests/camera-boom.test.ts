import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { CITY_GEN } from '../src/data/city';
import { PARK_SET } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { solidTileTop, SOLID_TOPS, WorldSolids } from '../src/app/WorldSolids';
import { EXPLORE, solidLift } from '../src/rendering/CameraController';
import { BOOM_SOLID, boomSolid, SolidField, solidBoom, solidClip } from '../src/rendering/CameraSolids';

/** A wall along x = `at` (from z −50 to 50), `thick` through and standing `top` high. */
function wall(at: number, top: number, thick = 0.6): SolidField {
  const f = new SolidField();
  f.add({ x0: at - thick / 2, z0: -50, x1: at + thick / 2, z1: 50, top });
  return f;
}
const top = (f: SolidField) => (x: number, z: number) => f.top(x, z);

// the pivot over bloombot (1.05 up), and the camera 4 units behind it along +x, a little higher
const P = { x: 0, y: 1.05, z: 0 };
const C = { x: 4, y: 2.2, z: 0 };
const L = Math.hypot(C.x - P.x, C.y - P.y, C.z - P.z);

describe('#957 solid columns', () => {
  it('answers the highest top over a point, −Infinity where nothing stands', () => {
    const f = new SolidField();
    f.add({ x0: 0.2, z0: 0.2, x1: 2.8, z1: 0.6, top: 1.2 });
    f.add({ x0: 1, z0: 0, x1: 1.5, z1: 1, top: 3 });
    expect(f.size).toBe(2);
    expect(f.top(0.5, 0.4)).toBe(1.2);
    expect(f.top(2.5, 0.4)).toBe(1.2); // a box over several cells is found from each
    expect(f.top(1.2, 0.4)).toBe(3);
    expect(f.top(1.2, 0.9)).toBe(3);
    expect(f.top(0.5, 0.9)).toBe(-Infinity);
    expect(f.top(-3, -3)).toBe(-Infinity);
    f.clear();
    expect(f.size).toBe(0);
    expect(f.top(1.2, 0.4)).toBe(-Infinity);
  });
});

describe('#957 the boom against solid squares', () => {
  it('is clear with nothing in the way, and over a wall lower than the line', () => {
    expect(boomSolid(P, C, () => -Infinity)).toBeUndefined();
    expect(boomSolid(P, C, top(wall(2, 0.5)))).toBeUndefined();
  });

  it('finds a hedge between bloombot and the camera, and pulls the camera in short of it', () => {
    const span = boomSolid(P, C, top(wall(2, 1.25)))!;
    expect(span).toBeDefined();
    // the wall's near face is at x = 1.7: the first blocked step is there
    expect(span.first * 4).toBeGreaterThanOrEqual(1.7 - 1e-9);
    expect(span.first * 4).toBeLessThan(1.7 + BOOM_SOLID.step + 1e-9);
    expect(span.last * 4).toBeLessThanOrEqual(2.3 + 1e-9);
    const k = solidBoom(span, L, EXPLORE.solidGap, EXPLORE.minBoom);
    expect(k).toBeLessThan(span.first);
    expect(k * L).toBeCloseTo(span.first * L - EXPLORE.solidGap, 9);
    expect(solidClip(span, k, L)).toBeUndefined(); // in front of the wall: nothing to hide
  });

  it('finds a wall behind the camera, and a tall building it would end up inside', () => {
    // the camera would sit inside a building standing from x = 3
    const f = new SolidField();
    f.add({ x0: 3, z0: -5, x1: 8, z1: 5, top: 6 });
    const span = boomSolid(P, C, top(f))!;
    expect(span.first * 4).toBeCloseTo(3, 1);
    expect(span.last).toBe(1);
    expect(solidBoom(span, L, EXPLORE.solidGap, EXPLORE.minBoom) * L).toBeCloseTo(span.first * L - EXPLORE.solidGap, 9);
  });

  it('never slips through the thinnest wall (a forcefield panel)', () => {
    for (let at = 0.8; at < 3.8; at += 0.037) expect(boomSolid(P, C, top(wall(at, 3, 0.24))), `wall at ${at}`).toBeDefined();
  });

  it('ignores a wall bloombot is pressed against when the camera is on the open side', () => {
    // the hedge at x = −0.4 (bloombot's back to it), the camera out over the open ground at +x
    expect(boomSolid(P, C, top(wall(-0.4, 1.25)))).toBeUndefined();
  });

  it('keeps the shortest boom, and hides what is still in front of the camera there', () => {
    // pressed against the hedge with the camera behind it: the boom can't get short of it
    const span = boomSolid(P, C, top(wall(0.6, 1.25)))!;
    expect(span).toBeDefined();
    const k = solidBoom(span, L, EXPLORE.solidGap, EXPLORE.minBoom);
    expect(k).toBe(EXPLORE.minBoom);
    const clip = solidClip(span, k, L)!;
    expect(clip).toBeDefined();
    // the near plane goes up to the wall's near face, but never into bloombot (its first 0.3 of the boom)
    expect(clip).toBeGreaterThanOrEqual(Math.min((k - span.first) * L, k * L - 0.3) - 1e-9);
    expect(clip).toBeLessThanOrEqual(k * L - 0.3 + 1e-9);
  });

  it('eases out as the way clears: the boom it wants grows with the wall further off', () => {
    let last = 0;
    for (let at = 1; at <= 4.5; at += 0.25) {
      const k = solidBoom(boomSolid(P, C, top(wall(at, 1.5))), L, EXPLORE.solidGap, EXPLORE.minBoom);
      expect(k).toBeGreaterThanOrEqual(last - 1e-9);
      last = k;
    }
    expect(last).toBe(1);
  });

  it('walking along a wall beside the boom never pulls it in', () => {
    // the wall runs along x at z = 0.7, beside the line from bloombot to the camera
    const f = new SolidField();
    f.add({ x0: -50, z0: 0.4, x1: 50, z1: 1, top: 3 });
    for (let x = -2; x <= 2; x += 0.13) expect(boomSolid({ ...P, x }, { ...C, x: C.x + x }, top(f))).toBeUndefined();
  });
});

describe('backed up against a hedge, the camera rises over it', () => {
  // the boom at `deg` degrees of pitch, 4.2 long, from the pivot over bloombot; a hedge 1.6 high just behind it
  const share = (f: SolidField, deg: number) => {
    const r = (deg * Math.PI) / 180;
    const c = { x: 4.2 * Math.cos(r), y: P.y + 4.2 * Math.sin(r), z: 0 };
    const l = Math.hypot(c.x - P.x, c.y - P.y);
    return solidBoom(boomSolid(P, c, top(f)), l, EXPLORE.solidGap, 0);
  };

  it('stays put when nothing is in the way', () => {
    expect(solidLift(16, EXPLORE.pitchMax, (d) => share(new SolidField(), d))).toBe(0);
  });

  it('rises as little as it takes to clear a hedge right behind Bloombot, instead of sinking into it', () => {
    const hedge = wall(0.7, 1.9);
    expect(share(hedge, 16)).toBeLessThan(EXPLORE.liftBelow); // at its pitch the boom would pull in to the hedge
    const d = solidLift(16, EXPLORE.pitchMax, (deg) => share(hedge, deg));
    expect(d).toBeGreaterThan(0);
    expect(share(hedge, 16 + d)).toBeGreaterThanOrEqual(EXPLORE.liftBelow);
    expect(share(hedge, 16 + d - EXPLORE.liftStep)).toBeLessThan(EXPLORE.liftBelow); // no higher than needed
  });

  it('a wall too tall to clear: rises to where the most of the boom is free, never past the top pitch', () => {
    const tower = wall(0.7, 40);
    const d = solidLift(16, EXPLORE.pitchMax, (deg) => share(tower, deg));
    expect(16 + d).toBeLessThanOrEqual(EXPLORE.pitchMax);
  });
});

describe('#957 what stands solid in the world', () => {
  it('the ruined shed and the house stand solid, taller as the house grows', () => {
    const sim = new Sim(createInitialState(7));
    const sh = PARK_SET.shed;
    expect(sim.grid.peek(GROUND, sh.x, sh.z)?.prop).toBe('shed');
    expect(solidTileTop(sim, sh.x, sh.z, 0)).toBe(SOLID_TOPS.house[0]);
    sim.state.salvage!.house = 3;
    expect(solidTileTop(sim, sh.x + 1, sh.z + 1, 0)).toBe(SOLID_TOPS.house[3]);
    // open lawn beside it holds nothing
    const open = sim.grid.peek(GROUND, 8, 8)!;
    expect(open.blocked).toBeFalsy();
    expect(solidTileTop(sim, 8, 8, 0)).toBe(-Infinity);
  });

  it('a rubble heap and a building stand solid; the world solids take the taller of a wall and a square', () => {
    const sim = new Sim(createInitialState(7));
    let pile: [number, number] | undefined;
    let building: [number, number] | undefined;
    for (let x = -120; x < 120 && !(pile && building); x++)
      for (let z = -120; z < 120 && !(pile && building); z++) {
        const t = sim.grid.get(GROUND, x, z);
        if (!pile && t?.prop?.startsWith('pile:') && t.blocked) pile = [x, z];
        if (!building && t?.feature === 'building') building = [x, z];
      }
    expect(pile).toBeDefined();
    expect(solidTileTop(sim, pile![0], pile![1], 0)).toBe(SOLID_TOPS.pile);
    expect(building).toBeDefined();
    // a building stands its storeys tall, with its roof on top
    const storeys = (solidTileTop(sim, building![0], building![1], 0) - SOLID_TOPS.roof) / CITY_GEN.buildings.storey;
    expect(storeys).toBeGreaterThanOrEqual(1);
    expect(storeys).toBeCloseTo(Math.round(storeys), 9);
    const walls = new SolidField();
    walls.add({ x0: pile![0], z0: pile![1], x1: pile![0] + 1, z1: pile![1] + 1, top: 5 });
    const ws = new WorldSolids(sim, () => 0, (x, z) => walls.top(x, z));
    expect(ws.top(pile![0] + 0.5, pile![1] + 0.5)).toBe(5);
    walls.clear();
    expect(ws.top(pile![0] + 0.5, pile![1] + 0.5)).toBe(SOLID_TOPS.pile);
    expect(ws.top(8.5, 8.5)).toBe(-Infinity);
  });
});
