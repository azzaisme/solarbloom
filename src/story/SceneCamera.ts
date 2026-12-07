/**
 * Story #976: the scene camera's shot. Pure maths: where the chase camera looks, from which side, how far back and
 * how high, so every speaker is in frame (Bloombot and a Keeper side by side, a landmark behind them when it fits).
 *
 * The chase camera (rendering/CameraController) sits `boom` behind its target along the heading `yaw` (degrees; the
 * camera is at target + (sin yaw, cos yaw) × boom), tilted down by `pitch`. Its zoom is a boom length:
 * boom = 3.2 × 3.2 / zoom × EXPLORE.boom.
 */

export interface ShotPoint {
  x: number;
  z: number;
}

export interface SceneShot {
  /**
   * what the camera looks at: a little in front of the speakers (toward the camera), so they stand in the upper
   * middle of the screen, clear of the conversation box along the bottom
   */
  x: number;
  z: number;
  /** heading (degrees), the short way round from the view the player had */
  yaw: number;
  /** the chase camera's zoom number for the boom the shot wants */
  zoom: number;
  /** degrees down */
  pitch: number;
  /** the boom length (world units) */
  boom: number;
}

export const SHOT = {
  /** degrees the camera swings off square-on to the speakers, round toward Bloombot's back (a gentle two-shot) */
  favour: 18,
  /** world units of room either side of the outermost speakers */
  margin: 0.9,
  /** the boom is never shorter or longer than this */
  minBoom: 3.6,
  maxBoom: 8,
  /** looking down a little, from above their heads */
  pitch: 22,
  /** world units the look point sits in front of the speakers: their feet land just above the box (about half way down, clear of the box at 150% on the Deck) */
  ahead: 2.4,
  /** the chase camera's vertical field of view (EXPLORE.fov) */
  fov: 62,
  /** EXPLORE.boom */
  boomUnit: 1.3,
};

/** Degrees `to` as close as it gets to `from` (adds whole turns), so a turn goes the short way. */
export function nearestTurn(from: number, to: number): number {
  return to + Math.round((from - to) / 360) * 360;
}

/**
 * The shot for a scene. `actors[0]` is Bloombot; the rest are Keepers. `look` (a landmark) is kept behind the
 * speakers when it can be: the camera takes the side away from it. `aspect` is the screen's width over height.
 */
export function sceneShot(actors: ShotPoint[], o: { look?: ShotPoint; heading: number; aspect: number; minZoom?: number; maxZoom?: number }): SceneShot {
  const pts = actors.length ? actors : [{ x: 0, z: 0 }];
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const mz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
  // the line through the speakers: Bloombot to the furthest Keeper
  const a = pts[0];
  const far = pts.slice(1).sort((p, q) => Math.hypot(q.x - a.x, q.z - a.z) - Math.hypot(p.x - a.x, p.z - a.z))[0];
  let dx = far ? far.x - a.x : 0;
  let dz = far ? far.z - a.z : 1;
  const sep = Math.hypot(dx, dz);
  if (sep < 1e-3) {
    dx = Math.sin((o.heading * Math.PI) / 180 + Math.PI / 2);
    dz = Math.cos((o.heading * Math.PI) / 180 + Math.PI / 2);
  } else {
    dx /= sep;
    dz /= sep;
  }
  // square on to them: one of the two sides of that line
  let nx = -dz;
  let nz = dx;
  if (o.look) {
    // the landmark goes behind them: the camera on the side away from it
    if ((o.look.x - mx) * nx + (o.look.z - mz) * nz > 0) {
      nx = -nx;
      nz = -nz;
    }
  } else {
    // no landmark: the side nearer the view the player had (the smaller swing)
    const hx = Math.sin((o.heading * Math.PI) / 180);
    const hz = Math.cos((o.heading * Math.PI) / 180);
    if (hx * nx + hz * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
  }
  let yaw = (Math.atan2(nx, nz) * 180) / Math.PI;
  // swing a little round toward Bloombot's side, so the Keeper faces the camera more than Bloombot does
  // (raising the heading moves the camera along (cos, -sin); Bloombot's side is back along the line, -d)
  const side = Math.sign(-(dx * Math.cos((yaw * Math.PI) / 180) - dz * Math.sin((yaw * Math.PI) / 180))) || 1;
  yaw += SHOT.favour * side;
  // how far back to fit them all across the screen
  const vHalf = (SHOT.fov * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(vHalf) * Math.max(0.5, o.aspect));
  const halfWidth = Math.max(...pts.map((p) => Math.hypot(p.x - mx, p.z - mz))) + SHOT.margin;
  // (the camera is the boom plus the look point's lead away from them)
  const boom = Math.min(SHOT.maxBoom, Math.max(SHOT.minBoom, halfWidth / Math.tan(hHalf) + 1 - SHOT.ahead));
  let zoom = ((3.2 * 3.2) / boom) * SHOT.boomUnit;
  if (o.minZoom !== undefined) zoom = Math.max(o.minZoom, zoom);
  if (o.maxZoom !== undefined) zoom = Math.min(o.maxZoom, zoom);
  const yr = (yaw * Math.PI) / 180;
  return { x: mx + Math.sin(yr) * SHOT.ahead, z: mz + Math.cos(yr) * SHOT.ahead, yaw: nearestTurn(o.heading, yaw), zoom, pitch: SHOT.pitch, boom };
}
