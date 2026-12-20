/**
 * Story #976: the scene camera's shot. Pure maths: where the chase camera sits and looks, so the speakers fill the
 * space between the top bar and the conversation box (a two-shot: Bloombot and a Keeper side by side, big enough to
 * read the Keeper's face, a landmark behind them when it fits).
 *
 * The chase camera (rendering/CameraController) looks at its target raised by `pivot`, from `boom` back along the
 * heading `yaw` (degrees; the camera is at that point + (sin yaw, cos yaw) × boom·cos pitch, boom·sin pitch higher),
 * tilted down by `pitch`. Its zoom is a boom length: boom = 3.2 × 3.2 / zoom × EXPLORE.boom.
 *
 * The shot works the other way round: first where the camera should be (the nearest spot from which every speaker's
 * head stays under the band's top and every speaker's feet stay above its bottom), then the target that puts the
 * chase camera there.
 */

export interface ShotPoint {
  x: number;
  z: number;
  /** #981: where its feet are, over the speakers' feet (Bloombot's): a Keeper up a ramp or a step; 0 when left out */
  y?: number;
}

export interface SceneShot {
  /** the chase camera's target: x, z and its height over the speakers' feet (often below them: the look point drops) */
  x: number;
  y: number;
  z: number;
  /** heading (degrees), the short way round from the view the player had */
  yaw: number;
  /** the chase camera's zoom number for the boom the shot uses */
  zoom: number;
  /** degrees down */
  pitch: number;
  /** the boom length (world units) */
  boom: number;
  /** where the camera ends up: horizontal distance from the speakers' middle and height over their feet */
  dist: number;
  height: number;
}

export const SHOT = {
  /** degrees the camera swings off square-on to the speakers, round toward Bloombot's back (a gentle two-shot) */
  favour: 18,
  /** world units of room either side of the outermost speakers */
  margin: 0.45,
  /**
   * the pitches (degrees down) the shot may take: from nearly level, eye to eye, to looking down a little on them (never
   * steeper: the horizon and the landmark behind them stay in the picture)
   */
  pitches: [4, 16] as [number, number],
  /**
   * #981: with every angle at those pitches hiding a speaker (they stand up on a plinth, its edge in front of their
   * feet from any lower camera: Fern at the Great Greenhouse), the same angles from higher up, looking down over it
   */
  steep: [18, 34] as [number, number],
  /** the camera is never closer than this to the speakers' middle, nor lower than this over their feet */
  minDist: 1.6,
  /** #981: a prop this near a speaker (world units, along the ground) is where they stand (a Keeper's own home prop): it never turns the shot */
  own: 0.6,
  /** #981: the landmark's own body, around where it is looked at (world units): a sight line to it stops this short */
  lookOwn: 3.5,
  /** #981: an angle that has the landmark just outside the band (by this share of the frame at most) still shows it */
  lookNearMiss: 0.15,
  /**
   * the looks at each speaker that must be clear: up its figure (shares of its height) and across it (shares of its
   * height either side of its middle, a figure being about half as wide as tall)
   */
  looks: { heights: [0.3, 0.55, 0.8, 0.95], sides: [-0.22, 0, 0.22] },
  /**
   * #981: the looks this low (shares of a speaker's height: its feet and shins) may be behind a prop (reeds at a pond's
   * edge, a tuft on a lawn) and the angle still stands; only a wall or the ground in front of them turns it
   */
  feet: 0.3,
  /**
   * #981: the sight line to the middle between the speakers (`up`: at this share of their height), checked the first
   * `way` of the way from the camera: the near part, where a prop would fill the frame
   */
  middle: { up: 0.55, way: 0.6 },
  minHeight: 0.45,
  /** nor further than this */
  maxDist: 9,
  /** #981: how far in from the screen's sides a landmark kept in frame stays (a fraction of the width: its face whole) */
  lookMargin: 0.1,
  /** #981: a landmark kept in frame is fitted in with the speakers when it is this near them (tiles), and this tall */
  lookNear: 6,
  lookFace: 0.7,
  /** #981: ...while each Keeper keeps at least this share of the band's height (else the landmark is left out of the fit) */
  lookKeep: 0.36,
  /** #981: how far short of a landmark kept in frame its sight line is tested (it is solid itself), world units */
  lookClear: 1.6,
  /** #981: a landmark kept in frame, as a speaker could hide it: its upper part (the face, the arch) this tall under the look, this wide each side */
  lookBody: 1.2,
  lookHalf: 0.6,
  /** #981: a speaker, as it could stand in front of a landmark: this wide each side of its middle (world units) */
  speakerHalf: 0.4,
  /** the chase camera's vertical field of view (EXPLORE.fov) and its pivot (EXPLORE.pivot) */
  fov: 62,
  pivot: 1.05,
  /** EXPLORE.boom */
  boomUnit: 1.3,
  /** how tall the speakers are when the caller doesn't say (world units, feet to the top of the head) */
  height: 1.1,
  /** the screen band (fractions of its height from the top) the speakers stand in when the caller doesn't say */
  band: { top: 0.14, bottom: 0.6 },
};

/** Degrees `to` as close as it gets to `from` (adds whole turns), so a turn goes the short way. */
export function nearestTurn(from: number, to: number): number {
  return to + Math.round((from - to) / 360) * 360;
}

export interface ShotOptions {
  /** a landmark kept behind the speakers when it can be: the camera takes the side away from it */
  look?: ShotPoint;
  /** the view the player had (degrees) */
  heading: number;
  /** the screen's width over its height */
  aspect: number;
  /** each speaker's height (feet to the top of its head), in the order of `actors` */
  heights?: number[];
  /** the band of the screen (fractions of its height, from the top) the speakers stand in: under the top bar, above the box */
  band?: { top: number; bottom: number };
  minZoom?: number;
  maxZoom?: number;
  /**
   * the top of whatever stands over (x, z) (walls, buildings, hedges, the ground itself), as a height over the
   * speakers' feet (−Infinity for nothing): a camera with something in the way of a speaker tries another angle
   */
  solid?: (x: number, z: number) => number;
  /**
   * #981: is the point (x, z, y over the speakers' feet) inside something drawn there that stands taller than about
   * knee height (a planter, a stall, a lamp, a machine)? A camera with one of those in front of a speaker tries
   * another angle, the same as for a wall.
   */
  blocked?: (x: number, y: number, z: number) => boolean;
  /** #981: each angle tried, for tests and review (filled in when given) */
  trace?: { yaw: number; hidden: number; look?: boolean; dist: number; pitch: number; hits?: string[]; lookHit?: string }[];
}

/**
 * The shot for a scene. `actors[0]` is Bloombot; the rest are Keepers. `aspect` is the screen's width over height.
 */
export function sceneShot(actors: ShotPoint[], o: ShotOptions): SceneShot {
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
  // the angles to try, best first: square on from the preferred side, swung toward Bloombot's back (the Keeper faces
  // the camera more than Bloombot does), then other swings, then the other side. The first with a clear view wins.
  const tries: number[] = [];
  for (const [sx, sz] of [
    [nx, nz],
    [-nx, -nz],
  ]) {
    const sq = (Math.atan2(sx, sz) * 180) / Math.PI;
    // (raising the heading moves the camera along (cos, -sin); Bloombot's side is back along the line, -d)
    const side = Math.sign(-(dx * Math.cos((sq * Math.PI) / 180) - dz * Math.sin((sq * Math.PI) / 180))) || 1;
    for (const k of [1, 0, 2, -1, 3, -2]) tries.push(sq + SHOT.favour * side * k);
  }
  // #981: and last, a landmark off to one side of them (the Great Greenhouse up past Fern's shoulder): from straight
  // away from it, across them, and a swing either side of that, so it is behind them in the frame
  if (o.look) {
    const away = (Math.atan2(mx - o.look.x, mz - o.look.z) * 180) / Math.PI;
    for (const k of [0, 1, -1]) tries.push(away + SHOT.favour * k);
  }
  // the first with nothing in front of any speaker wins; with none clear, the one that hides least of them. #981: a
  // landmark looked at up its height (`look.y`: the Clock Tower's face) is kept in the frame where a clear angle can
  // (the first clear one that shows it, else the first clear one)
  const wantLook = o.look?.y !== undefined;
  let best: SceneShot | undefined;
  let fewest = Infinity;
  let firstClear: SceneShot | undefined;
  /**
   * #981: of the clear angles with nothing in front of the landmark, though it sits outside the frame's band, the one
   * it misses the band by least (the Great Greenhouse up on its plinth, its top just over the frame)
   */
  let nearSeen: SceneShot | undefined;
  let nearMiss = Infinity;
  /** the angles at pitches in `range`: the winner, if one is clear and shows what it should */
  const pass = (range: [number, number]): SceneShot | undefined => {
    for (const yaw of tries) {
      const shot = shotAt(yaw, range);
      const hits: string[] | undefined = o.trace && !o.trace.length ? [] : undefined;
      const hidden = o.solid || o.blocked ? hiddenLooks(shot, o.solid ?? (() => -Infinity), hits) : 0;
      const seen: string[] | undefined = o.trace ? [] : undefined;
      const inSight = wantLook && lookSeen(shot, seen);
      const off = { miss: Infinity };
      const shows = inSight && lookInFrame(shot, seen, off);
      o.trace?.push({ yaw, hidden, ...(wantLook ? { look: shows } : {}), dist: +shot.dist.toFixed(2), pitch: shot.pitch, ...(hits ? { hits } : {}), ...(seen?.length ? { lookHit: seen[0] } : {}) });
      if (hidden === 0) {
        if (!wantLook || shows) return shot;
        if (inSight && off.miss < nearMiss) {
          nearMiss = off.miss;
          nearSeen = shot;
        }
        firstClear ??= shot;
        continue;
      }
      if (hidden < fewest) {
        fewest = hidden;
        best = shot;
      }
    }
    return undefined;
  };
  // (none clear that shows what it should: from higher up, looking down over what was in the way)
  const won = pass(SHOT.pitches) ?? pass(SHOT.steep);
  if (won) return won;
  // #981: none fits it whole, but some see it past what stands round about, with it only just outside the frame (the
  // Great Greenhouse up on its plinth, its top over the frame's edge): the one it is nearest the frame in
  if (nearSeen && nearMiss <= SHOT.lookNearMiss) return nearSeen;
  // no angle shows a landmark close by: the shot it would have been without it (not stood back to fit in a landmark
  // nobody sees). One further off was never fitted in: the usual pick stands
  if (wantLook && Math.hypot(o.look!.x - mx, o.look!.z - mz) <= SHOT.lookNear) return sceneShot(actors, { ...o, look: { x: o.look!.x, z: o.look!.z } });
  return firstClear ?? best!;

  /** #981: is the look point (up its height) inside the frame: clear of the sides, under the top bar, over the box? */
  function lookInFrame(shot: SceneShot, why?: string[], off?: { miss: number }): boolean {
    const l = o.look!;
    const yr = (shot.yaw * Math.PI) / 180;
    const pr = (shot.pitch * Math.PI) / 180;
    const t = { x: shot.x, y: shot.y + SHOT.pivot, z: shot.z };
    const c = { x: t.x + shot.boom * Math.cos(pr) * Math.sin(yr), y: t.y + shot.boom * Math.sin(pr), z: t.z + shot.boom * Math.cos(pr) * Math.cos(yr) };
    const f = { x: t.x - c.x, y: t.y - c.y, z: t.z - c.z };
    const fl = Math.hypot(f.x, f.y, f.z) || 1;
    f.x /= fl;
    f.y /= fl;
    f.z /= fl;
    const rl = Math.hypot(f.z, f.x) || 1;
    const r = { x: -f.z / rl, y: 0, z: f.x / rl };
    const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
    const v = { x: l.x - c.x, y: (l.y ?? 0) - c.y, z: l.z - c.z };
    const depth = v.x * f.x + v.y * f.y + v.z * f.z;
    if (depth < 0.5) return false;
    const T = Math.tan((SHOT.fov * Math.PI) / 360);
    const across = (1 + (v.x * r.x + v.y * r.y + v.z * r.z) / depth / (T * o.aspect)) / 2;
    const down = (1 - (v.x * u.x + v.y * u.y + v.z * u.z) / depth / T) / 2;
    const band = o.band ?? SHOT.band;
    // (how far outside the band it is, as a share of the frame: an angle that misses it by a little may still be the
    // best there is, so long as nothing below hides it)
    const miss = Math.max(0, SHOT.lookMargin - across, across - (1 - SHOT.lookMargin)) + Math.max(0, band.top - down, down - band.bottom);
    if (miss > 0) {
      why?.push(`band ${across.toFixed(2)}/${down.toFixed(2)}`);
      if (!off) return false;
    }
    // and not behind a speaker (Gable standing in front of the Rooftop Core): the landmark's body, from its foot up to
    // the look, against each speaker's, on screen, where the speaker is the nearer
    const proj = (x: number, y: number, z: number) => {
      const w = { x: x - c.x, y: y - c.y, z: z - c.z };
      const dp = w.x * f.x + w.y * f.y + w.z * f.z;
      return { dp, a: (1 + (w.x * r.x + w.y * r.y + w.z * r.z) / dp / (T * o.aspect)) / 2, d: (1 - (w.x * u.x + w.y * u.y + w.z * u.z) / dp / T) / 2 };
    };
    const ly0 = (l.y ?? 0) - SHOT.lookBody;
    const lTop = proj(l.x, l.y ?? 0, l.z);
    const lFoot = proj(l.x, ly0, l.z);
    const lHalf = SHOT.lookHalf / depth / (T * o.aspect) / 2;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      const qy = q.y ?? 0;
      const qh = o.heights?.[i] ?? SHOT.height;
      const head = proj(q.x, qy + qh, q.z);
      const feet = proj(q.x, qy, q.z);
      if (feet.dp < 0.3 || feet.dp >= depth) continue;
      const qHalf = SHOT.speakerHalf / feet.dp / (T * o.aspect) / 2;
      const apart = Math.abs(feet.a - across) > qHalf + lHalf;
      const below = Math.min(lTop.d, lFoot.d) > Math.max(head.d, feet.d) || Math.max(lTop.d, lFoot.d) < Math.min(head.d, feet.d);
      if (!apart && !below) {
        why?.push(`behind ${i}`);
        return false;
      }
    }
    // and nothing solid between the camera and it (a wall, a terrace above the speakers), stopping short of it
    if (off && miss > 0 && !o.solid) off.miss = miss;
    if (!o.solid) return miss === 0;
    const ly = l.y ?? 0;
    const d = Math.hypot(l.x - c.x, ly - c.y, l.z - c.z);
    const end = Math.max(0, 1 - SHOT.lookClear / d);
    for (let k = 1; k <= 32; k++) {
      const f2 = (k / 32) * end;
      const x = c.x + (l.x - c.x) * f2;
      const z = c.z + (l.z - c.z) * f2;
      if (o.solid(x, z) >= c.y + (ly - c.y) * f2) {
        why?.push(`wall(${x.toFixed(1)},${z.toFixed(1)})`);
        return false;
      }
    }
    if (off) off.miss = miss;
    return miss === 0;
  }

  /**
   * The shot from one heading: of the pitches the camera may take, the one that brings it nearest (a level look when
   * that's as near: eye to eye with them).
   */
  function shotAt(yaw: number, range: [number, number] = SHOT.pitches): SceneShot {
    let best: SceneShot | undefined;
    for (let deg = range[0]; deg <= range[1]; deg += 2) {
      const shot = solve(yaw, deg);
      if (!best || shot.dist < best.dist - 0.02) best = shot;
    }
    return best!;
  }

  /** The nearest camera at one heading and pitch that fits them all in the band, and the chase camera's target for it. */
  function solve(yaw: number, deg: number): SceneShot {
    const yr = (yaw * Math.PI) / 180;
    // toward the camera (h) and to its right (r), along the ground
    const hx = Math.sin(yr);
    const hz = Math.cos(yr);
    const rx = Math.cos(yr);
    const rz = -Math.sin(yr);

    const p = (deg * Math.PI) / 180;
    const T = Math.tan((SHOT.fov * Math.PI) / 360);
    const TH = T * Math.max(0.5, o.aspect);
    const band = o.band ?? SHOT.band;
    // the band's edges as angles above the horizon (a point at screen fraction s from the top is atan((1 − 2s)·T) off the axis)
    const up = Math.tan(Math.atan((1 - 2 * band.top) * T) - p); // heads at or under this slope
    const down = -Math.tan(Math.atan((1 - 2 * band.bottom) * T) - p); // feet at or over this slope (as a drop)
    const sp = pts.map((q, i) => ({
      /** how much nearer the camera than the middle (world units) */
      near: (q.x - mx) * hx + (q.z - mz) * hz,
      /** how far right of the middle */
      side: (q.x - mx) * rx + (q.z - mz) * rz,
      h: o.heights?.[i] ?? SHOT.height,
      /** its feet over Bloombot's (#981: up a ramp, a step) */
      y: q.y ?? 0,
    }));
    // the nearest camera distance D at which a height fits every speaker between the band's edges, and every speaker
    // fits across the screen: every head under the top (H ≥ h − d·up), every foot over the bottom (H ≤ d·down)
    const fits = (D: number) => {
      let lo = SHOT.minHeight;
      let hi = Infinity;
      for (const s of sp) {
        const d = D - s.near;
        if (d < 0.6) return undefined;
        if (Math.abs(s.side) + SHOT.margin > d * TH) return undefined;
        lo = Math.max(lo, s.y + s.h - d * up);
        hi = Math.min(hi, s.y + d * down);
      }
      return lo <= hi ? { lo, hi } : undefined;
    };
    // #981: a landmark close by, looked at up its height (the Clock Tower's face, at its foot): fitted in with them,
    // the face whole (its middle and a face's height round it), where the camera can stand back far enough for it
    // the nearest D that fits them (the furthest is known to)
    const nearest = () => {
      let lo = SHOT.minDist;
      let hi = SHOT.maxDist;
      if (fits(lo)) hi = lo;
      for (let i = 0; i < 40 && hi - lo > 1e-3; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      return hi;
    };
    const l = o.look;
    if (l?.y !== undefined && Math.hypot(l.x - mx, l.z - mz) <= SHOT.lookNear) {
      const speakers = sp.length;
      sp.push({ near: (l.x - mx) * hx + (l.z - mz) * hz, side: (l.x - mx) * rx + (l.z - mz) * rz, h: SHOT.lookFace, y: l.y - SHOT.lookFace / 2 });
      if (!fits(SHOT.maxDist)) sp.pop();
      else {
        // and only while every Keeper stays big enough to read (the Elder Tree, a giant, would shrink Moss to a speck)
        const D0 = nearest();
        const share = (s: (typeof sp)[number]) => s.h / (Math.max(0.6, D0 - s.near) / Math.cos(p) * 2 * T) / (band.bottom - band.top);
        if (sp.slice(1, speakers).some((s) => share(s) < SHOT.lookKeep)) sp.pop();
      }
    }
    let D = SHOT.maxDist;
    let H = SHOT.minHeight;
    if (fits(D)) {
      D = nearest();
      const f = fits(D)!;
      // at the nearest fit the two bounds meet; where there is room, the middle of it
      H = (f.lo + f.hi) / 2;
    } else {
      // even the furthest shot doesn't fit them (a far-off Keeper): stand back as far as it goes, feet on the band's bottom
      H = Math.max(SHOT.minHeight, Math.min(...sp.map((s) => s.y + (D - s.near) * down)));
    }
    // the chase camera: a boom it can reach, looking down at the pitch; its target is back along the look from the camera
    let zoom = ((3.2 * 3.2) / Math.max(0.5, D / Math.cos(p))) * SHOT.boomUnit;
    if (o.minZoom !== undefined) zoom = Math.max(o.minZoom, zoom);
    if (o.maxZoom !== undefined) zoom = Math.min(o.maxZoom, zoom);
    const boom = ((3.2 * 3.2) / zoom) * SHOT.boomUnit;
    const back = boom * Math.cos(p);
    return {
      x: mx + hx * (D - back),
      y: H - boom * Math.sin(p) - SHOT.pivot,
      z: mz + hz * (D - back),
      yaw: nearestTurn(o.heading, yaw),
      zoom,
      pitch: deg,
      boom,
      dist: D,
      height: H,
    };
  }

  /**
   * How many of the looks at the speakers something solid (a wall, a building, a rise in the ground, a prop taller
   * than knee height, a jetty's rope) stands in front of: to each speaker's whole figure, low to the top of its head
   * and its two sides, not just its middle (a rope drooping across a face between two looks hid it, #980). Infinite
   * with something over the camera.
   */
  /**
   * #981: is the landmark looked at seen from the shot, not only inside its frame: nothing (a wall, a stump, a stall)
   * between the camera and it, at the height it is looked at up to. The line stops SHOT.lookOwn short of it (its own
   * body). The Great Greenhouse seen past a mossy stump in front of the camera is not seen.
   */
  function lookSeen(shot: SceneShot, hit?: string[]): boolean {
    const l = o.look!;
    if (!o.solid && !o.blocked) return true;
    const solid = o.solid ?? (() => -Infinity);
    const yr = (shot.yaw * Math.PI) / 180;
    const pr = (shot.pitch * Math.PI) / 180;
    const cam = {
      x: shot.x + shot.boom * Math.cos(pr) * Math.sin(yr),
      y: shot.y + SHOT.pivot + shot.boom * Math.sin(pr),
      z: shot.z + shot.boom * Math.cos(pr) * Math.cos(yr),
    };
    const to = { x: l.x, y: l.y ?? 0, z: l.z };
    const far = Math.hypot(to.x - cam.x, to.z - cam.z);
    if (far <= SHOT.lookOwn) return true;
    const n = Math.max(12, Math.ceil(far / 0.05));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const x = cam.x + (to.x - cam.x) * t;
      const z = cam.z + (to.z - cam.z) * t;
      if (Math.hypot(to.x - x, to.z - z) < SHOT.lookOwn) break;
      const y = cam.y + (to.y - cam.y) * t;
      // (the speakers themselves may stand in front of it: they are what the shot is of)
      if (pts.some((s) => Math.hypot(x - s.x, z - s.z) < SHOT.own)) continue;
      if (solid(x, z) > y - 0.05 || o.blocked?.(x, y, z)) {
        hit?.push(`${solid(x, z) > y - 0.05 ? 'solid' : 'prop'}(${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(2)}|${solid(x, z).toFixed(2)})`);
        return false;
      }
    }
    return true;
  }

  function hiddenLooks(shot: SceneShot, solid: (x: number, z: number) => number, hits?: string[]): number {
    const yr = (shot.yaw * Math.PI) / 180;
    const pr = (shot.pitch * Math.PI) / 180;
    const cam = {
      x: shot.x + shot.boom * Math.cos(pr) * Math.sin(yr),
      y: shot.y + SHOT.pivot + shot.boom * Math.sin(pr),
      z: shot.z + shot.boom * Math.cos(pr) * Math.cos(yr),
    };
    if (solid(cam.x, cam.z) > cam.y - 0.25) return Infinity;
    // (across the screen: the camera's right, along the ground)
    const rx = Math.cos(yr);
    const rz = -Math.sin(yr);
    let hidden = 0;
    pts.forEach((q, i) => {
      const h = o.heights?.[i] ?? SHOT.height;
      for (const f of SHOT.looks.heights) {
        for (const side of SHOT.looks.sides) {
          // in steps fine enough not to step over a post or a rope (0.05), stopping 0.3 short of the speaker itself
          const to = { x: q.x + rx * side * h, y: (q.y ?? 0) + h * f, z: q.z + rz * side * h };
          const n = Math.max(12, Math.ceil(Math.hypot(to.x - cam.x, to.z - cam.z) / 0.05));
          for (let j = 0; j < n - 6; j++) {
            const t = j / n;
            const x = cam.x + (to.x - cam.x) * t;
            const y = cam.y + (to.y - cam.y) * t;
            const z = cam.z + (to.z - cam.z) * t;
            if (solid(x, z) > y - 0.05 || (f > SHOT.feet && o.blocked && !pts.some((s) => Math.hypot(x - s.x, z - s.z) < SHOT.own) && o.blocked(x, y, z))) {
              hidden++;
              // (for the trace: whose look, and what was in the way where)
              hits?.push(`${i}@${f}/${side}:${solid(x, z) > y - 0.05 ? 'solid' : 'prop'}(${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(2)}|${solid(x, z).toFixed(2)})`);
              break;
            }
          }
        }
      }
    });
    // #981: and the middle of the shot, between them: nothing big in front of the camera there (a mossy pillar filling
    // the frame between Bloombot and Fern). Only the near part of the way: what they meet round (a cold frame, a
    // flower) stands in the middle of them, and belongs in the shot
    if (pts.length >= 2) {
      const h = Math.max(...pts.map((_, i) => o.heights?.[i] ?? SHOT.height));
      const mid = { x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + (q.y ?? 0), 0) / pts.length + h * SHOT.middle.up, z: pts.reduce((a, q) => a + q.z, 0) / pts.length };
      const n = Math.max(12, Math.ceil(Math.hypot(mid.x - cam.x, mid.z - cam.z) / 0.05));
      for (let j = 0; j < n * SHOT.middle.way; j++) {
        const t = j / n;
        const x = cam.x + (mid.x - cam.x) * t;
        const y = cam.y + (mid.y - cam.y) * t;
        const z = cam.z + (mid.z - cam.z) * t;
        if (solid(x, z) > y - 0.05 || (o.blocked && !pts.some((p) => Math.hypot(x - p.x, z - p.z) < SHOT.own) && o.blocked(x, y, z))) {
          hidden++;
          hits?.push(`mid:${solid(x, z) > y - 0.05 ? 'solid' : 'prop'}(${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(2)})`);
          break;
        }
      }
    }
    return hidden;
  }
}
