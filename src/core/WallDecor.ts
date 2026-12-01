/**
 * Epic #843 (#853): decorations that hang on the house's inside walls, as saved data, and the rules of where one may
 * hang. Pure: the game (gameplay/Cozy.ts) owns the saved record, the renderer (rendering/HouseInterior.ts) draws it.
 *
 * A wall piece hangs on one square's stretch of wall: the square in front of it (`x`, `z`, cells from the room's
 * north-west corner), the side of that square the wall is on (`side`: n, e, s or w) and its spot on the wall (low or
 * high, data/wallDecor WALL). It takes nothing from the floor: the square in front of it stays free to walk on and to
 * furnish. Curtains hang on a window: their square is the one the window's middle is over.
 *
 * Saved sparsely beside the floor's decorations, in `GameState.cozy.wall`: the key `<layer>|<x>|<z>|<side>|<0 low, 1
 * high>`, the value the piece's id, with `#<photo id>` for a photo frame showing a photo (its small copy is kept once
 * in `cozy.photos`). Keys are kept sorted, so save → load → save is byte-identical, and a save with no wall pieces has
 * neither record at all.
 */
import { FURNITURE_TOP, houseWallBetween, houseWallLamps, windowSpots, type HouseFurniture, type HouseRoom, type HouseWall } from '../data/oldcity';
import { spotY, WALL, WALL_PIECE } from '../data/wallDecor';

export type WallSide = 'n' | 'e' | 's' | 'w';
export const WALL_SIDES: readonly WallSide[] = ['n', 'e', 's', 'w'];

/** A spot on the wall: the square in front of it, the side of the square the wall is on, low or high. */
export interface WallSlot {
  roofId: string;
  x: number;
  z: number;
  side: WallSide;
  high: boolean;
}

export interface WallPiece extends WallSlot {
  key: string;
  /** decoration id (data/wallDecor WALL_PIECES) */
  kind: string;
  /** a photo frame's photo (its id in `cozy.photos`); none shows the frame's own picture */
  photo?: string;
}

export const wallKey = (s: WallSlot): string => `${s.roofId}|${s.x}|${s.z}|${s.side}|${s.high ? 1 : 0}`;

export function parseWallKey(key: string): WallSlot | undefined {
  const m = /^([^|]+)\|(-?\d+)\|(-?\d+)\|([nesw])\|([01])$/.exec(key);
  return m ? { roofId: m[1], x: Number(m[2]), z: Number(m[3]), side: m[4] as WallSide, high: m[5] === '1' } : undefined;
}

export const wallValue = (kind: string, photo?: string): string => (photo ? `${kind}#${photo}` : kind);

export function parseWallValue(v: string): { kind: string; photo?: string } {
  const i = v.indexOf('#');
  return i < 0 ? { kind: v } : { kind: v.slice(0, i), photo: v.slice(i + 1) };
}

export function wallPiece(key: string, value: string): WallPiece | undefined {
  const at = parseWallKey(key);
  return at ? { ...at, key, ...parseWallValue(value) } : undefined;
}

/** Sorted copy of a record (byte-identical saves). */
export function sortedRecord(r: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.keys(r).sort().map((k) => [k, r[k]]));
}

// ───────────── the room's walls ─────────────

/** What the walls of the room are like now: its size, its level, and what stands against or hangs on its walls. */
export interface WallRoom {
  level: number;
  /** the room's size, cells a side */
  room: number;
  furniture: HouseFurniture[];
  walls: HouseWall[];
  rooms: HouseRoom[];
}

/**
 * The kind of wall on one side of a square: one of the room's tall outer walls (north, west, east), an inner wall
 * (either face of it), the low front wall (south, kept low so the camera looks in: nothing hangs on it), or none
 * (open floor, or an inner wall's doorway).
 */
export function wallKind(r: WallRoom, x: number, z: number, side: WallSide): 'outer' | 'inner' | 'front' | undefined {
  const R = r.room;
  if (x < 0 || z < 0 || x >= R || z >= R) return undefined;
  const [nx, nz] = side === 'n' ? [x, z - 1] : side === 's' ? [x, z + 1] : side === 'w' ? [x - 1, z] : [x + 1, z];
  if (nx < 0 || nz < 0 || nx >= R) return 'outer';
  if (nz >= R) return 'front';
  return houseWallBetween(r.level, x, z, nx, nz) ? 'inner' : undefined;
}

/** A face of a wall: the side it faces from and the line it stands on (z for n/s, x for e/w, in cells). */
export function faceOf(s: Pick<WallSlot, 'x' | 'z' | 'side'>): { side: WallSide; line: number } {
  const line = s.side === 'n' ? s.z : s.side === 's' ? s.z + 1 : s.side === 'w' ? s.x : s.x + 1;
  return { side: s.side, line };
}

/** Where along its wall a square's stretch begins (x for n/s, z for e/w). */
export const alongOf = (s: Pick<WallSlot, 'x' | 'z' | 'side'>): number => (s.side === 'n' || s.side === 's' ? s.x : s.z);

/** The square in front of a face at a place along it. */
export function squareAt(side: WallSide, line: number, along: number): { x: number; z: number } {
  if (side === 'n') return { x: along, z: line };
  if (side === 's') return { x: along, z: line - 1 };
  if (side === 'w') return { x: line, z: along };
  return { x: line - 1, z: along };
}

/** A window on a face: the middle of it along the wall (cells). */
export function windowsOn(r: WallRoom, side: WallSide, line: number): number[] {
  const out: number[] = [];
  for (const w of windowSpots(r)) {
    if (w.axis === 'z' && side === 'n' && line === 0) out.push(w.along);
    if (w.axis === 'x' && side === 'w' && line === 0 && w.at === 0) out.push(w.along);
    if (w.axis === 'x' && side === 'e' && line === r.room && w.at === r.room) out.push(w.along);
  }
  return out;
}

/** A window's frame on its wall (HouseArt roomWindow): half its width across (with the sill) and its height. */
export const WINDOW = { half: 0.44, y0: 0.9, y1: 1.66 };
/** A wall lamp's bracket and bulb (HouseArt drawRoom): half its width and its height. */
export const WALL_LAMP = { half: 0.12, y0: 1.64, y1: 2.0 };

/** What a piece covers on its face: along the wall (cells) and up it (m). */
export interface WallSpan {
  side: WallSide;
  line: number;
  a0: number;
  a1: number;
  y0: number;
  y1: number;
}

/**
 * What a piece hung at a spot covers. Curtains cover the window over their square (undefined when there is none):
 * past it each side, from just under the sill to the rail.
 */
export function wallSpan(r: WallRoom, kind: string, s: Pick<WallSlot, 'x' | 'z' | 'side' | 'high'>): WallSpan | undefined {
  const def = WALL_PIECE[kind];
  if (!def) return undefined;
  const { side, line } = faceOf(s);
  const a = alongOf(s);
  if (def.window) {
    const win = curtainWindow(r, s);
    if (win === undefined) return undefined;
    const half = WINDOW.half + WALL.curtain.past;
    // over furniture standing under the window (the kitchen's counter), they stop short, just above it
    let y0: number = WALL.curtain.bottom;
    for (let k = Math.floor(win - half); k < win + half; k++) {
      const sq = squareAt(side, line, k);
      const f = r.furniture.find((p) => sq.x >= p.x && sq.x < p.x + p.w && sq.z >= p.z && sq.z < p.z + p.d);
      if (f) y0 = Math.max(y0, FURNITURE_TOP[f.id] + 0.04);
    }
    return { side, line, a0: win - half, a1: win + half, y0, y1: WALL.curtain.top };
  }
  const y = spotY(s.high);
  return { side, line, a0: a + 0.5 - def.w / 2, a1: a + 0.5 + def.w / 2, y0: y - def.h / 2, y1: y + def.h / 2 };
}

/** The window over a square's stretch of wall (the one whose middle is over it), for curtains. */
export function curtainWindow(r: WallRoom, s: Pick<WallSlot, 'x' | 'z' | 'side'>): number | undefined {
  const { side, line } = faceOf(s);
  const a = alongOf(s);
  return windowsOn(r, side, line).find((w) => w >= a && w < a + 1);
}

/** The window nearest a square's stretch of wall that reaches over it (aiming curtains at a window's edge finds it). */
export function windowNear(r: WallRoom, s: Pick<WallSlot, 'x' | 'z' | 'side'>): number | undefined {
  const { side, line } = faceOf(s);
  const a = alongOf(s);
  return windowsOn(r, side, line)
    .filter((w) => w + WINDOW.half > a && w - WINDOW.half < a + 1)
    .sort((p, q) => Math.abs(p - a - 0.5) - Math.abs(q - a - 0.5))[0];
}

const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - 1e-6 && b0 < a1 - 1e-6;

/** "the stove" → "The stove" */
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Why a piece can't hang at a spot (the wall's own rules; the house's limits are Cozy's), or undefined when it can.
 * It needs a tall wall there, and keeps clear of the windows (curtains go round one), the wall lamps, the furniture
 * standing against that stretch of wall and every other piece on that face. `others`: the pieces hung now (one being
 * moved is left out by the caller).
 */
export function wallProblem(r: WallRoom, kind: string, s: Pick<WallSlot, 'x' | 'z' | 'side' | 'high'>, others: WallPiece[]): string | undefined {
  const def = WALL_PIECE[kind];
  if (!def) return 'That doesn’t hang on a wall';
  const k = wallKind(r, s.x, s.z, s.side);
  if (k === 'front') return 'This wall is kept low so you can see in';
  if (!k) return 'Aim at a wall';
  const span = wallSpan(r, kind, s);
  if (!span) return 'Curtains go on a window';
  // the windows (curtains hang round theirs, clear of any other)
  const mine = def.window ? curtainWindow(r, s) : undefined;
  for (const w of windowsOn(r, span.side, span.line)) {
    if (w === mine) continue;
    if (overlaps(span.a0, span.a1, w - WINDOW.half, w + WINDOW.half) && overlaps(span.y0, span.y1, WINDOW.y0, WINDOW.y1)) return 'A window is in the way';
  }
  // the lamps on the back walls
  if (span.side === 'n')
    for (const [lx, lz] of houseWallLamps(r.rooms)) {
      if (Math.round(lz) !== span.line) continue;
      if (overlaps(span.a0, span.a1, lx - WALL_LAMP.half, lx + WALL_LAMP.half) && overlaps(span.y0, span.y1, WALL_LAMP.y0, WALL_LAMP.y1)) return 'The wall lamp is in the way';
    }
  // the furniture standing against this stretch of wall (curtains stop short over it, so long as the window shows)
  if (def.window && span.y1 - span.y0 < 0.5) return 'There isn’t room above the furniture here';
  if (!def.window) for (let a = Math.floor(span.a0); a < span.a1; a++) {
    const sq = squareAt(span.side, span.line, a);
    const f = r.furniture.find((p) => sq.x >= p.x && sq.x < p.x + p.w && sq.z >= p.z && sq.z < p.z + p.d);
    if (f && span.y0 < FURNITURE_TOP[f.id] + 0.04) return `${cap(f.name)} is in the way`;
  }
  // every other piece on this face
  for (const o of others) {
    const os = wallSpan(r, o.kind, o);
    if (!os || os.side !== span.side || os.line !== span.line) continue;
    if (overlaps(span.a0, span.a1, os.a0, os.a1) && overlaps(span.y0, span.y1, os.y0, os.y1)) return o.kind === 'curtains' ? 'The curtains are in the way' : `The ${WALL_PIECE[o.kind]?.name.toLowerCase() ?? 'piece'} is in the way`;
  }
  return undefined;
}

/** Every spot on the room's walls (tall ones only), in a steady order: for finding the nearest free one. */
export function wallSlots(r: WallRoom, roofId: string): WallSlot[] {
  const out: WallSlot[] = [];
  for (let z = 0; z < r.room; z++)
    for (let x = 0; x < r.room; x++)
      for (const side of WALL_SIDES) {
        const k = wallKind(r, x, z, side);
        if (k !== 'outer' && k !== 'inner') continue;
        for (const high of [false, true]) out.push({ roofId, x, z, side, high });
      }
  return out;
}

/** Where a spot is in the room (cells), seen from above: the middle of its stretch of wall. */
export function slotPoint(s: Pick<WallSlot, 'x' | 'z' | 'side'>): [number, number] {
  const { side, line } = faceOf(s);
  const a = alongOf(s) + 0.5;
  return side === 'n' || side === 's' ? [a, line] : [line, a];
}

// ───────────── #854: aiming at a wall ─────────────

/** The boundary between the low spot and the high one (m above the floor): aimed above it, a piece goes high. */
export const SPOT_SPLIT = (WALL.low + WALL.high) / 2;

/** Where a ray from the camera meets a wall: its spot, and how far along the ray. */
export interface WallHit {
  x: number;
  z: number;
  side: WallSide;
  high: boolean;
  t: number;
}

/**
 * #854: the wall under the pointer. `o` and `d`: the pointer's ray in the room's own space (cells from its north-west
 * corner across, metres above its floor up). The nearest face of a tall wall it meets from in front, within the
 * wall's height now (`height(side, line, along)`: an inner wall sunk for the camera is low, and can't be aimed at
 * above that), and above the floor. Undefined when it meets none.
 */
export function aimWallRay(r: WallRoom, o: [number, number, number], d: [number, number, number], height: (side: WallSide, line: number, along: number) => number): WallHit | undefined {
  let best: WallHit | undefined;
  for (let z = 0; z < r.room; z++)
    for (let x = 0; x < r.room; x++)
      for (const side of WALL_SIDES) {
        const k = wallKind(r, x, z, side);
        if (k !== 'outer' && k !== 'inner') continue;
        const off = k === 'inner' ? 0.06 : 0;
        const { line } = faceOf({ x, z, side });
        const ns = side === 'n' || side === 's';
        const sign = side === 'n' || side === 'w' ? 1 : -1; // the face's normal, along z (n/s) or x (e/w)
        const plane = line + sign * off;
        const dn = (ns ? d[2] : d[0]) * sign;
        if (dn >= -1e-6) continue; // seen from behind, or edge on
        const t = (plane - (ns ? o[2] : o[0])) / (ns ? d[2] : d[0]);
        if (t <= 0 || (best && t >= best.t)) continue;
        const a = ns ? o[0] + d[0] * t : o[2] + d[2] * t;
        const y = o[1] + d[1] * t;
        const a0 = ns ? x : z;
        if (a < a0 || a >= a0 + 1 || y < 0 || y > height(side, line, a)) continue;
        best = { x, z, side, high: y >= SPOT_SPLIT, t };
      }
  return best;
}

/**
 * #854: the wall nearest a point on the floor in its square (cells), when the pointer is on the floor by a wall: the
 * walled side of the square the point is closest to, within `within` of it. Undefined in open floor.
 */
export function nearestWallSide(r: WallRoom, fx: number, fz: number, within = 0.5): { x: number; z: number; side: WallSide } | undefined {
  const x = Math.floor(fx);
  const z = Math.floor(fz);
  let best: { x: number; z: number; side: WallSide; d: number } | undefined;
  for (const side of WALL_SIDES) {
    const k = wallKind(r, x, z, side);
    if (k !== 'outer' && k !== 'inner') continue;
    const d = side === 'n' ? fz - z : side === 's' ? z + 1 - fz : side === 'w' ? fx - x : x + 1 - fx;
    if (d <= within && (!best || d < best.d)) best = { x, z, side, d };
  }
  return best && { x: best.x, z: best.z, side: best.side };
}

/**
 * #854: the wall Bloombot faces, with the pad or the keys: from its square, straight on the way it faces (a
 * quarter of the compass: `dx`, `dz` one of them ±1), the first tall wall within `reach` squares. Undefined when the
 * way ahead runs into the low front wall, a doorway out of reach, or nothing.
 */
export function aimWallFacing(r: WallRoom, x: number, z: number, dx: number, dz: number, reach: number): { x: number; z: number; side: WallSide } | undefined {
  const side: WallSide = dz < 0 ? 'n' : dz > 0 ? 's' : dx < 0 ? 'w' : 'e';
  for (let i = 0; i <= reach; i++) {
    const cx = x + dx * i;
    const cz = z + dz * i;
    if (cx < 0 || cz < 0 || cx >= r.room || cz >= r.room) return undefined;
    const k = wallKind(r, cx, cz, side);
    if (k === 'outer' || k === 'inner') return { x: cx, z: cz, side };
    if (k === 'front') return undefined;
  }
  return undefined;
}

/** #854: a curtain aimed at a stretch of wall goes on the window there (by the window's own square). */
export function curtainSlot(r: WallRoom, s: WallSlot): WallSlot {
  const w = windowNear(r, s);
  if (w === undefined) return { ...s, high: false };
  const a = Math.floor(w);
  return { ...s, ...(s.side === 'n' || s.side === 's' ? { x: a } : { z: a }), high: false };
}

/** #854: the piece hung over a spot's stretch of wall, at its height (or reaching over it, as curtains do). */
export function pieceOver(r: WallRoom, pieces: WallPiece[], s: Pick<WallSlot, 'x' | 'z' | 'side' | 'high'>): WallPiece | undefined {
  const { side, line } = faceOf(s);
  const a = alongOf(s) + 0.5;
  const y = spotY(s.high);
  return pieces.find((p) => {
    const sp = wallSpan(r, p.kind, p);
    return !!sp && sp.side === side && sp.line === line && a >= sp.a0 && a <= sp.a1 && y >= sp.y0 - 0.15 && y <= sp.y1 + 0.15;
  });
}
