/**
 * #982: Bloombot showing off a move the fountain has just taught it, in a story scene (the gestures in
 * SceneTypes.MOVES). Unlike the other gestures these really move it, through BotController's own trips (the same
 * hover, climb and glide a level II move uses) and walks, so it always ends standing on a cell it can stand on.
 *
 * - `float`: lifts off where it stands, bobs in the air and drops back down (the pump turns).
 * - `hoverOut`: hovers out over the water toward a cell and back again in one trip, landing with a hop.
 * - `climbPost`: walks up beside a lamp post, climbs halfway up it, looks out, and comes back down.
 * - `glideHop`: hops off toward a cell and drifts a little way, arms out, before it lands.
 * - `walkToward`: walks a few steps toward a cell.
 * - `walkUp` (#981): walks up beside a cell, the way round if it must (over to the plaza's flower), on the cell's own
 *   level; with no way there, a few steps toward it as `walkToward`.
 *
 * Each returns the seconds it takes, so the scene waits for it (a press moves the scene on, and the move finishes
 * by itself). Reduced motion: BotController shortens every trip to half a second.
 */
import { GROUND } from '../core/GameState';

export interface StoryMoveBot {
  pose: { roofId: string; x: number; z: number };
  travel(x: number, z: number, style: 'hover' | 'climb' | 'glide', dur: number, arc: number, done?: () => void, back?: boolean): void;
  goToCell(roofId: string, cx: number, cz: number, face: { x: number; z: number }, arrive: () => void, scene?: boolean): boolean;
  faceToward(x: number, z: number): void;
  readonly riding: boolean;
  readonly walking: boolean;
  /** #981: sits on a seat (BotController.sitOn: a step back onto it from in front, then `down`) */
  sitOn?(seat: { x: number; y: number; z: number; facing: number; step?: number }, down: () => void): void;
  world?(): number[];
}

/** The moves' sizes and lengths (seconds; arcs in tiles). */
export const STORY_MOVES = {
  float: { dur: 1.8, arc: 0.55 },
  hoverOut: { dur: 1.3, arc: 0.3 },
  /** halfway up one of the park's old lamp posts (1.14 m to the top of its lamp) */
  climbPost: { dur: 2.6, arc: 0.6, hug: 0.27 },
  glideHop: { dur: 1.4, arc: 0.7, tiles: 2.5 },
  walkToward: { tiles: 3 },
  /** how much longer than the straight line a walk round things takes, about (for the time it is given) */
  walkUp: { roundabout: 1.35 },
  /** Bloombot strolls at about this many tiles a second (the time a walk is given) */
  walkSpeed: 2,
  /** #981: sitting onto a seat: how far in front of it it steps up before sitting back (as on a bench, REST.onto), and the seconds it takes to step up and sit down */
  sitOn: { step: 0.25, down: 2.4 },
};

export type StoryMoveName = 'float' | 'hoverOut' | 'climbPost' | 'glideHop' | 'walkToward' | 'walkUp' | 'sitOn';

/** A cell `tiles` from (x, z) toward (tx, tz), never past it. */
export function stepToward(x: number, z: number, tx: number, tz: number, tiles: number): { x: number; z: number } {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: Math.floor(x), z: Math.floor(z) };
  const k = Math.min(1, tiles / d);
  return { x: Math.floor(x + dx * k), z: Math.floor(z + dz * k) };
}

export class StoryMoves {
  constructor(
    private bot: StoryMoveBot,
    /** can Bloombot stand on this ground cell (a glide's landing, a walk's end)? */
    private standable: (x: number, z: number) => boolean,
    /** the ground's level at a cell (the island's terraces): a walk keeps to Bloombot's own (left out: all level) */
    private level: (x: number, z: number) => number | undefined = () => 0,
    /** #981: once it's on a seat this high: its sitting pose (and the scene knows it sat, to stand it up after) */
    private seated: (height: number) => void = () => {},
  ) {}

  /** a few steps' straight walk from `a` to `b` without going up or down a level (no long way round by a ramp) */
  private flat(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const lv = this.level(a.x, a.z);
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.z - a.z));
    for (let i = 1; i <= n; i++) {
      const x = Math.round(a.x + ((b.x - a.x) * i) / n);
      const z = Math.round(a.z + ((b.z - a.z) * i) / n);
      if (this.level(x, z) !== lv || !this.standable(x, z)) return false;
    }
    return true;
  }

  /** Plays a move toward `at` (a ground cell's middle, for the moves that go somewhere). Returns its seconds. */
  play(name: StoryMoveName, at?: { x: number; z: number }, stand?: { x: number; z: number }, seat = 0): number {
    const b = this.bot;
    const p = b.pose;
    if (p.roofId !== GROUND || b.riding) return 0;
    const here = { x: Math.floor(p.x), z: Math.floor(p.z) };
    const M = STORY_MOVES;
    switch (name) {
      case 'float':
        b.travel(here.x, here.z, 'hover', M.float.dur, M.float.arc);
        return M.float.dur;
      case 'hoverOut': {
        if (!at) return 0;
        const out = { x: Math.floor(at.x), z: Math.floor(at.z) };
        // out over the water and back in one trip (it never lands on the water), with a hop as it lands
        b.travel(out.x, out.z, 'hover', M.hoverOut.dur * 2, M.hoverOut.arc, undefined, true);
        return M.hoverOut.dur * 2;
      }
      case 'climbPost': {
        if (!at) return 0;
        // beside the post first (on the side Bloombot is on), then up it and back down where it stands
        const post = { x: Math.floor(at.x), z: Math.floor(at.z) };
        const side = this.besidePost(post, here);
        // up the post itself: in against it as it rises (its middle `hug` tiles from the post's), then back down onto
        // its own square (a trip out and back), so it's on the post at the top, not beside it in the air
        const climb = () => {
          b.faceToward(post.x + 0.5, post.z + 0.5);
          const dx = side.x - post.x;
          const dz = side.z - post.z;
          const n = Math.hypot(dx, dz) || 1;
          b.travel(post.x + (dx / n) * M.climbPost.hug, post.z + (dz / n) * M.climbPost.hug, 'climb', M.climbPost.dur, M.climbPost.arc, undefined, true);
        };
        const walk = Math.abs(side.x - here.x) + Math.abs(side.z - here.z);
        if (walk === 0 || !b.goToCell(GROUND, side.x, side.z, { x: post.x, z: post.z }, climb, true)) climb();
        return walk / M.walkSpeed + M.climbPost.dur;
      }
      case 'glideHop': {
        const to = at ? stepToward(p.x, p.z, at.x, at.z, M.glideHop.tiles) : here;
        const land = this.standable(to.x, to.z) ? to : here;
        b.travel(land.x, land.z, 'glide', M.glideHop.dur, M.glideHop.arc);
        return M.glideHop.dur;
      }
      case 'walkUp': {
        if (!at) return 0;
        const tx = Math.floor(at.x);
        const tz = Math.floor(at.z);
        const face = () => b.faceToward(at.x, at.z);
        if (Math.abs(here.x - tx) + Math.abs(here.z - tz) === 1) {
          face();
          return 0.3;
        }
        // the open squares beside it on its own level, nearest first: the first it can find a way to (#981: or the one
        // the scene names, when it is open)
        const lv = this.level(tx, tz);
        if (stand) {
          const sx = Math.floor(stand.x);
          const sz = Math.floor(stand.z);
          if (sx === here.x && sz === here.z) {
            face();
            return 0.3;
          }
          if (this.standable(sx, sz) && this.level(sx, sz) === lv && b.goToCell(GROUND, sx, sz, { x: at.x, z: at.z }, face, true))
            return (Math.hypot(sx - here.x, sz - here.z) * M.walkUp.roundabout) / M.walkSpeed + 0.3;
        }
        const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dz]) => ({ x: tx + dx, z: tz + dz }))
          .filter((c) => this.standable(c.x, c.z) && this.level(c.x, c.z) === lv)
          .sort((p, q) => Math.hypot(p.x - here.x, p.z - here.z) - Math.hypot(q.x - here.x, q.z - here.z));
        for (const c of sides)
          if (b.goToCell(GROUND, c.x, c.z, { x: at.x, z: at.z }, face, true))
            // (a way round is longer than the straight line: about a third more)
            return (Math.hypot(c.x - here.x, c.z - here.z) * M.walkUp.roundabout) / M.walkSpeed + 0.3;
        return this.play('walkToward', at);
      }
      case 'sitOn': {
        // #981: onto a seat at `at` (a point: the kerb by Atlas, the old bench) from the square in front of it, `stand`:
        // it walks there, faces the seat, steps back onto it and sits, facing out
        if (!at || !stand || !b.sitOn || !b.world) return 0;
        const front = { x: Math.floor(stand.x), z: Math.floor(stand.z) };
        const facing = Math.atan2(front.x + 0.5 - at.x, front.z + 0.5 - at.z);
        const sit = () => {
          const y = b.world!()[1];
          b.sitOn!({ x: at.x, y, z: at.z, facing, step: M.sitOn.step }, () => this.seated(seat));
        };
        const walk = Math.abs(front.x - here.x) + Math.abs(front.z - here.z);
        if (walk === 0 || !b.goToCell(GROUND, front.x, front.z, { x: at.x, z: at.z }, sit, true)) sit();
        return (walk * M.walkUp.roundabout) / M.walkSpeed + M.sitOn.down;
      }
      case 'walkToward': {
        if (!at) return 0;
        // the furthest cell on the way, up to a few steps, in a straight walk on its own level: straight at it, or
        // along whichever way gets closer where the straight line would step up or down a terrace
        for (let t = M.walkToward.tiles; t >= 1; t--) {
          const ways = [stepToward(p.x, p.z, at.x, at.z, t), stepToward(p.x, p.z, at.x, p.z, t), stepToward(p.x, p.z, p.x, at.z, t)];
          ways.sort((a, c) => Math.hypot(a.x + 0.5 - at.x, a.z + 0.5 - at.z) - Math.hypot(c.x + 0.5 - at.x, c.z + 0.5 - at.z));
          for (const c of ways) {
            if (c.x === here.x && c.z === here.z) continue;
            // (up beside what it walks toward, never onto it: the plaza's flower, #981)
            if (c.x === Math.floor(at.x) && c.z === Math.floor(at.z)) continue;
            if (Math.hypot(c.x + 0.5 - at.x, c.z + 0.5 - at.z) >= Math.hypot(here.x + 0.5 - at.x, here.z + 0.5 - at.z)) continue;
            if (this.flat(here, c) && b.goToCell(GROUND, c.x, c.z, { x: at.x, z: at.z }, () => b.faceToward(at.x, at.z), true)) {
              return Math.hypot(c.x - here.x, c.z - here.z) / M.walkSpeed + 0.3;
            }
          }
        }
        return 0;
      }
    }
  }

  /** The cell beside a post nearest Bloombot that it can stand on (where it stands, if none). */
  private besidePost(post: { x: number; z: number }, here: { x: number; z: number }): { x: number; z: number } {
    const sides = [
      { x: post.x + 1, z: post.z },
      { x: post.x - 1, z: post.z },
      { x: post.x, z: post.z + 1 },
      { x: post.x, z: post.z - 1 },
    ].filter((c) => this.standable(c.x, c.z));
    sides.sort((a, c) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(c.x - here.x, c.z - here.z));
    return sides[0] ?? here;
  }
}

/**
 * #982: the way a scene's animal comes to Bloombot, as the visitors' `from` angle (radians round its spot on the
 * ground, x = cos, z = sin) for Bloombot facing `facing` (forward is sin, cos): `behind` it, so a passer-by goes on
 * ahead of it; `side`, from its right, along beside it; otherwise from behind and to one side.
 */
export function visitFrom(facing: number, way?: 'side' | 'behind'): number {
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  if (way === 'behind') return Math.atan2(-fz, -fx);
  if (way === 'side') return Math.atan2(-fx, fz);
  return facing + Math.PI * 0.75;
}
