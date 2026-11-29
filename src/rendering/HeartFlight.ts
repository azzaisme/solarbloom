import { BIRD_HEART } from '../data/birdHeart';

/**
 * #689 (E27.5): the flight of the Great Bloom's heart of birds. The heart is placed on screen (clear of the HUD), then
 * hung in the world at that spot, over the fountain's distance, facing the camera; the birds fly to it through the
 * world in two trails. Pure: no PlayCanvas, so the tests can follow every bird. `BirdHeart` draws it.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// ───────────── the heart's outline ─────────────

/** The classic heart curve at angle a: x = 16 sin³a, y = 13 cos a − 5 cos 2a − 2 cos 3a − cos 4a (y up). */
function heartAt(a: number): [number, number] {
  const s = Math.sin(a);
  return [16 * s * s * s, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)];
}

const SAMPLES = 1024;
/** The outline sampled evenly by length, fitted to a unit box (u, v in −0.5 … 0.5, v up), from the top dip clockwise round the right lobe. */
const OUTLINE: [number, number][] = (() => {
  const fine: [number, number][] = [];
  const N = 8192;
  for (let i = 0; i <= N; i++) fine.push(heartAt((i / N) * Math.PI * 2));
  const len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = len[N];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of fine) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const out: [number, number][] = [];
  let j = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const want = (k / SAMPLES) * total;
    while (len[j + 1] < want) j++;
    const f = (want - len[j]) / (len[j + 1] - len[j] || 1);
    const x = fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f;
    const y = fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f;
    out.push([(x - minX) / (maxX - minX) - 0.5, (y - minY) / (maxY - minY) - 0.5]);
  }
  return out;
})();
/** The heart's height over its width (the curve is a little wider than tall). */
export const HEART_ASPECT = (() => {
  const xs = [0, 0.5 * Math.PI, 1.5 * Math.PI].map((a) => heartAt(a)[0]);
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 4096; i++) {
    const y = heartAt((i / 4096) * Math.PI * 2)[1];
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return (maxY - minY) / (Math.max(...xs) - Math.min(...xs));
})();
/** The outline's length round a unit-wide box of HEART_ASPECT height (for spacing the birds). */
const OUTLINE_LENGTH = (() => {
  let L = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const [a, b] = [OUTLINE[k], OUTLINE[(k + 1) % SAMPLES]];
    L += Math.hypot(b[0] - a[0], (b[1] - a[1]) * HEART_ASPECT);
  }
  return L;
})();

/** A point on the outline at `s` (0 … 1 round it, from the top dip, any s wraps), smoothly between samples. */
export function outlineAt(s: number): [number, number] {
  const f = (((s % 1) + 1) % 1) * SAMPLES;
  const i = Math.floor(f);
  const a = OUTLINE[i % SAMPLES];
  const b = OUTLINE[(i + 1) % SAMPLES];
  const k = f - i;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

export interface Slot {
  /** place round the outline, 0 … 1 from the top dip */
  s: number;
  /** in the unit box: u across, v up, each −0.5 … 0.5 */
  u: number;
  v: number;
  /** the edge of the screen it flies in from: −1 left, +1 right */
  side: -1 | 1;
}

/**
 * `n` places evenly round the heart (n even), starting at the top dip, so the bottom tip is one of them and the left
 * and right halves mirror. The left half flies in from the left; the dip goes with the left and the tip with the right,
 * so each side brings n / 2.
 */
export function heartSlots(n: number): Slot[] {
  return Array.from({ length: n }, (_, i) => {
    const s = i / n;
    const [u, v] = outlineAt(s);
    const side: -1 | 1 = i === 0 ? -1 : i === n / 2 ? 1 : u < 0 ? -1 : 1;
    return { s, u, v, side };
  });
}

// ───────────── where the heart goes on screen ─────────────

const overlaps = (x: number, y: number, m: number, r: Rect) => x + m > r.left && x - m < r.right && y + m > r.top && y - m < r.bottom;

/**
 * The heart's box: a third of the screen wide, centred, as high as it goes while every bird on its outline (with its
 * wingspan) stays clear of the `blockers` (the HUD cards, the bloom message, the prompt, Bloombot; screen pixels). If no
 * place fits it moves aside (up to `box.aside` of the screen), then shrinks, step by step. The test is the heart itself, not its box: its round
 * top corners and narrow point leave room the box would not.
 */
export function heartBox(w: number, h: number, blockers: Rect[]): Box {
  const B = BIRD_HEART.box;
  const full = Math.min(B.width * w, (B.maxHeight * h) / HEART_ASPECT);
  const ring = Array.from({ length: 96 }, (_, k) => outlineAt(k / 96));
  const fits = (bx: Box) => {
    const m = (BIRD_HEART.span * OUTLINE_LENGTH * bx.w) / BIRD_HEART.birds / 2 + B.gap;
    if (bx.x < B.gap || bx.x + bx.w > w - B.gap) return false;
    for (const [u, v] of ring) {
      const [x, y] = onScreen(bx, u, v);
      for (const r of blockers) if (overlaps(x, y, m, r)) return false;
    }
    return true;
  };
  // biggest first; for each size, the nearest the middle it can be (the Deck's big objective card can push it right)
  for (let k = 1; k >= 0.5 - 1e-9; k -= 0.05) {
    const bw = full * k;
    const bh = bw * HEART_ASPECT;
    for (let off = 0; off <= B.aside + 1e-9; off += 0.02)
      for (const sd of off ? [-1, 1] : [1]) {
        const x = w / 2 + sd * off * w - bw / 2;
        for (let y = B.top * h; y + bh <= B.lowest * h; y += h * 0.01) {
          const bx = { x, y, w: bw, h: bh };
          if (fits(bx)) return bx;
        }
      }
  }
  // nothing fits (a very busy screen): the smallest heart, centred at the top
  const bw = full * 0.5;
  return { x: w / 2 - bw / 2, y: B.top * h, w: bw, h: bw * HEART_ASPECT };
}

/** A unit-box point (u, v up) on screen in `box`. */
export function onScreen(box: Box, u: number, v: number): [number, number] {
  return [box.x + box.w * (0.5 + u), box.y + box.h * (0.5 - v)];
}

// ───────────── the flight, in the world ─────────────

/** A point or direction in the world. */
export type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/**
 * Where the heart hangs in the world: its middle, its width (world units), and the three ways it is laid out: `right`
 * across it, `up` up it (the heart stands in the plane of the two, turned to face the camera it was made for), and
 * `away` from the camera through it. Fixed once the flight starts: it is a thing in the sky, seen from wherever.
 */
export interface HeartFrame {
  centre: V3;
  width: number;
  right: V3;
  up: V3;
  away: V3;
}

/** A unit-box point of the heart (u across, v up) in the world. */
export function heartPoint(f: HeartFrame, u: number, v: number): V3 {
  return add(add(f.centre, f.right, u * f.width), f.up, v * f.width * HEART_ASPECT);
}

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
/** A small seeded number per bird, 0 … 1 (the flight looks the same each time). */
const jitter = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The trail's progress at p (0 … 1 of the fly-in): full speed, then slowing to rest over the last `ease` of it. */
function progress(p: number): number {
  const a = 1 - BIRD_HEART.ease;
  const x = Math.min(1, Math.max(0, p));
  const F = (q: number) => (q < a ? q : a + (q - a) - ((q - a) * (q - a)) / (2 * (1 - a)));
  return F(x) / F(1);
}

/**
 * One stream's path: a long swoop in from far off at its side of the world, low and in the distance, that crosses
 * under the heart's point and climbs into it, then the heart's outline from the point up its lobe to the top dip.
 * Sampled as a line, with the length along it at every sample.
 */
class Path {
  pts: V3[] = [];
  at: number[] = [];
  /** the length of the swoop, where the outline begins */
  swoop = 0;

  constructor(f: HeartFrame, side: -1 | 1, n: number) {
    const A = BIRD_HEART.approach;
    const W = f.width;
    const H = W * HEART_ASPECT;
    // the outline, from the point (s 0.5) to the dip, round the lobe on the far side from where the stream comes in
    // (it crosses under the point): the stream from the right draws the left lobe (s 0.5 → 1), from the left the right
    const steps = (n / 2) * 8;
    const outline: V3[] = [];
    for (let k = 0; k <= steps; k++) {
      const s = 0.5 + (side > 0 ? 1 : -1) * (k / steps) * 0.5;
      const [u, v] = outlineAt(s);
      outline.push(heartPoint(f, u, v));
    }
    const tip = outline[0];
    const into = norm(sub(outline[3], tip));
    // the swoop: from far off at its side, behind the heart and below it, out wide, then curling round under the point
    const start = add(add(add(f.centre, f.right, side * A.out * W), f.up, -A.below * H), f.away, A.behind * W);
    const c1 = add(add(start, f.right, -side * A.out * 0.45 * W), f.up, -A.dip * H);
    const c2 = add(add(tip, into, -A.lead * W), f.away, side * A.cross * W);
    const swoop: V3[] = [];
    const N = 96;
    for (let k = 0; k <= N; k++) {
      const p = k / N;
      const q = 1 - p;
      const b = [q * q * q, 3 * q * q * p, 3 * q * p * p, p * p * p];
      const P = [start, c1, c2, tip];
      swoop.push([0, 1, 2].map((d) => P.reduce((acc, c, m) => acc + c[d] * b[m], 0)) as V3);
    }
    this.pts = [...swoop, ...outline.slice(1)];
    this.at = [0];
    for (let k = 1; k < this.pts.length; k++) this.at.push(this.at[k - 1] + len(sub(this.pts[k], this.pts[k - 1])));
    this.swoop = this.at[N];
  }

  get length(): number {
    return this.at[this.at.length - 1];
  }

  /** The length along the path to the outline's sample `k` (0 the point … n/2·8 the dip). */
  outlineAt(k: number): number {
    return this.at[96 + k];
  }

  /** The point `d` along the path, and the way it heads there (before its start: straight on toward it). */
  point(d: number): { p: V3; dir: V3 } {
    const P = this.pts;
    if (d <= 0) {
      const dir = norm(sub(P[1], P[0]));
      return { p: add(P[0], dir, d), dir };
    }
    let lo = 0;
    let hi = this.at.length - 1;
    if (d >= this.at[hi]) return { p: P[hi], dir: norm(sub(P[hi], P[hi - 1])) };
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.at[m] <= d) lo = m;
      else hi = m;
    }
    const k = (d - this.at[lo]) / (this.at[hi] - this.at[lo] || 1);
    return { p: lerp3(P[lo], P[hi], k), dir: norm(sub(P[hi], P[lo])) };
  }
}

export interface BirdPose {
  pos: V3;
  /** the way it faces (unit) */
  dir: V3;
  /** roll into the turn, radians (+ banks right) */
  bank: number;
  /** 0 … 1: grown in (reduced motion fades by size) */
  scale: number;
  /** wing beats a second right now */
  flap: number;
  /** flying along its trail (it leaves a sparkle behind) */
  moving: boolean;
  shown: boolean;
}

/** The whole flight's length (seconds). */
export function flightSeconds(calm: boolean): number {
  const H = BIRD_HEART;
  return calm ? H.calm.fadeIn + H.calm.hold + H.calm.fadeOut : H.flyIn + H.hold + 0.4 + H.breakAway;
}

/**
 * The flock in flight, in the world. Two streams, one from each side, fly in single file along their trails: each
 * swoops in from far off, crosses under the heart and climbs its lobe, every bird following the one ahead along the
 * same line, and each stops in its own place on the outline as the trail draws the heart, the leader at the top dip
 * (so the whole heart is drawn by the time the leaders meet there). It holds, each bird gliding in place, bobbing
 * gently, then they peel away out and up. Reduced motion: no flight; the birds grow into their places, hold and go.
 */
export class HeartFlight {
  readonly slots: Slot[];
  readonly poses: BirdPose[];
  /** for each bird: its stream (0 from the left, 1 from the right) and its place in the line (0 leads) */
  readonly line: { stream: 0 | 1; k: number; stop: number }[];
  readonly paths: [Path, Path];
  /** the space between birds along a trail (world units): the space between their places on the heart */
  readonly gap: number;
  t = 0;
  done = false;

  constructor(
    readonly frame: HeartFrame,
    readonly calm: boolean,
    n: number = BIRD_HEART.birds,
  ) {
    this.slots = heartSlots(n);
    this.paths = [new Path(frame, -1, n), new Path(frame, 1, n)];
    const half = n / 2;
    // the stream from the left draws the right lobe (slots 1 … n/2, the point last); from the right, the left lobe
    // (slots n/2+1 … n−1 and the dip, the dip first)
    this.line = this.slots.map((_, i) => {
      if (i >= 1 && i <= half) {
        const k = i - 1; // slot 1 (by the dip) leads
        return { stream: 0 as const, k, stop: this.paths[0].outlineAt((half - i) * 8) };
      }
      const k = i === 0 ? 0 : n - i; // the dip leads
      const from = i === 0 ? half * 8 : (i - half) * 8;
      return { stream: 1 as const, k, stop: this.paths[1].outlineAt(from) };
    });
    this.gap = (this.paths[0].length - this.paths[0].swoop) / half;
    this.poses = this.slots.map(() => ({ pos: [0, 0, 0], dir: [0, 0, 1], bank: 0, scale: calm ? 0 : 1, flap: BIRD_HEART.flap.fly, moving: false, shown: false }));
    this.step(0);
  }

  /** A bird's wingspan in the world: a share of the space between neighbours on the heart. */
  get span(): number {
    return BIRD_HEART.span * this.gap;
  }

  /** Where bird i sits in the heart, and the way it faces there. */
  private place(i: number): { p: V3; dir: V3 } {
    const L = this.line[i];
    return this.paths[L.stream].point(L.stop);
  }

  step(dt: number) {
    if (this.done) return;
    this.t += dt;
    const H = BIRD_HEART;
    const t = this.t;
    let gone = 0;
    // the right-hand stream runs half a gap behind, so where the two trails cross at the point they zip through each
    // other rather than meet
    const lag = [0, this.gap / 2];
    this.poses.forEach((ps, i) => {
      const L = this.line[i];
      const home = this.place(i);
      const prev = ps.dir;
      if (this.calm) {
        const { fadeIn, hold, fadeOut } = H.calm;
        ps.pos = home.p;
        ps.dir = home.dir;
        ps.scale = t < fadeIn ? smooth(t / fadeIn) : t < fadeIn + hold ? 1 : 1 - smooth((t - fadeIn - hold) / fadeOut);
        ps.flap = H.flap.glide;
        ps.moving = false;
        ps.shown = ps.scale > 0.001 && t < fadeIn + hold + fadeOut;
        if (!ps.shown && t >= fadeIn) gone++;
        return;
      }
      const formed = H.flyIn;
      const t1 = formed + H.hold + jitter(i, 3) * 0.4;
      if (t < t1) {
        // along the trail: the leader's distance, less this bird's place in the line, up to its own stop
        // (each bird's own reach, so that every one lands in its place as the fly-in ends: the places are near
        // enough, not exactly, a gap apart round the outline)
        const back = L.k * this.gap + lag[L.stream];
        const d = progress(t / H.flyIn) * (L.stop + back) - back;
        const at = this.paths[L.stream].point(Math.min(d, L.stop));
        const settled = t >= H.flyIn - 1e-9 || d >= L.stop;
        // in place: a gentle bob along the heart's up, from rest
        const since = Math.max(0, t - formed);
        const bob = settled ? (Math.sin(since * H.bob.hz * Math.PI * 2 + jitter(i, 4) * 0.8) - Math.sin(jitter(i, 4) * 0.8)) * H.bob.size * this.frame.width * Math.min(1, since / 0.6) : 0;
        ps.pos = add(at.p, this.frame.up, bob);
        ps.dir = at.dir;
        ps.moving = !settled && d > -this.gap;
        ps.flap = settled ? H.flap.glide : H.flap.fly;
        ps.scale = 1;
        ps.shown = true;
      } else {
        // breaking away: out from the heart's middle, up and off, faster and faster, turning onto it (at a bounded rate:
        // a bird by the dip faces down into it and has to come about)
        const out = norm(add(add(sub(home.p, this.frame.centre), this.frame.up, this.frame.width * 0.9), this.frame.away, (jitter(i, 5) - 0.5) * this.frame.width));
        const k = (t - t1) / H.breakAway;
        const speed = (2 * Math.min(1, k) * this.frame.width * 3) / H.breakAway;
        ps.dir = turnToward(ps.dir, out, 3.5 * dt, this.frame.away);
        ps.pos = add(ps.pos, ps.dir, speed * dt);
        ps.flap = H.flap.fly;
        ps.moving = true;
        ps.shown = k < 1;
        if (k >= 1) gone++;
      }
      // bank into the turn: how fast it swings across the heart's face
      const turn = dt > 0 ? Math.asin(Math.max(-1, Math.min(1, dotCross(prev, ps.dir, this.frame.away)))) / dt : 0;
      const bankMax = (H.bank * Math.PI) / 180;
      const want = Math.max(-bankMax, Math.min(bankMax, -turn * 0.35));
      ps.bank += (want - ps.bank) * Math.min(1, dt * 6);
    });
    if (gone === this.slots.length || this.t >= flightSeconds(this.calm) + 0.1) this.done = true;
  }
}

/** Turns unit `a` toward unit `b` by at most `max` radians (about `fallback` if they are opposite). */
function turnToward(a: V3, b: V3, max: number, fallback: V3): V3 {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const ang = Math.acos(dot);
  if (ang <= max) return b;
  let ax: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (len(ax) < 1e-6) ax = fallback;
  ax = norm(ax);
  // Rodrigues: a cos θ + (k × a) sin θ + k (k · a)(1 − cos θ)
  const c = Math.cos(max);
  const s = Math.sin(max);
  const kxa: V3 = [ax[1] * a[2] - ax[2] * a[1], ax[2] * a[0] - ax[0] * a[2], ax[0] * a[1] - ax[1] * a[0]];
  const kd = ax[0] * a[0] + ax[1] * a[1] + ax[2] * a[2];
  return norm([a[0] * c + kxa[0] * s + ax[0] * kd * (1 - c), a[1] * c + kxa[1] * s + ax[1] * kd * (1 - c), a[2] * c + kxa[2] * s + ax[2] * kd * (1 - c)]);
}

/** (a × b) · n: how far a turns into b about n. */
function dotCross(a: V3, b: V3, n: V3): number {
  return (a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2];
}

/** Does this fountain tier's bloom get the heart? Only the Great Bloom (the fountain's last look). */
export function bloomGetsHeart(look: string | undefined): boolean {
  return look === 'bloom';
}
