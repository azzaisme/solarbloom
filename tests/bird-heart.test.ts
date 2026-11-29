// #689 (E27.5): at the Great Bloom a flock of songbirds flies in through the world in two trails and draws a heart in the sky.
import * as pc from 'playcanvas';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BIRD_HEART } from '../src/data/birdHeart';
import { TIERS } from '../src/data/salvage';
import { BirdHeart, type HeartBird } from '../src/rendering/BirdHeart';
import { bloomGetsHeart, flightSeconds, HEART_ASPECT, heartBox, HeartFlight, heartPoint, heartSlots, onScreen, outlineAt, type Box, type HeartFrame, type V3 } from '../src/rendering/HeartFlight';

const W = 1280;
const H = 800;
/**
 * The Deck at UI 150% at the Great Bloom: the objective card top left, the charge card top right, the minimap, the
 * prompt, the shortcut dock, the bloom message, and Bloombot in the lower middle (screen pixels).
 */
const CARDS = [
  { left: 27, top: 27, right: 597, bottom: 412 }, // measured in the game at the bloom (bird-heart-shots, RECTS=1)
  { left: 881, top: 27, right: 1253, bottom: 143 },
];
const BLOCKERS = [
  ...CARDS,
  { left: 27, top: 473, right: 321, bottom: 767 }, // minimap
  { left: 536, top: 680, right: 744, bottom: 761 }, // prompt
  { left: 863, top: 503, right: 1253, bottom: 632 }, // the bloom message
  { left: 590, top: 420, right: 690, bottom: 565 }, // Bloombot
];
const box = heartBox(W, H, BLOCKERS);
/** is every point of the heart's outline, with a bird's half-wingspan round it, clear of every rect? */
const clearOf = (b: Box, rects: typeof BLOCKERS) => {
  // half a bird's wingspan, in pixels: a share of the space between neighbours round the outline
  let L = 0;
  for (let k = 0; k < 360; k++) {
    const [a, c] = [onScreen(b, ...outlineAt(k / 360)), onScreen(b, ...outlineAt((k + 1) / 360))];
    L += Math.hypot(c[0] - a[0], c[1] - a[1]);
  }
  const half = (BIRD_HEART.span * L) / BIRD_HEART.birds / 2;
  for (let k = 0; k < 360; k++) {
    const [x, y] = onScreen(b, ...outlineAt(k / 360));
    for (const r of rects) if (x + half > r.left && x - half < r.right && y + half > r.top && y - half < r.bottom) return false;
  }
  return b.x >= 0 && b.x + b.w <= W;
};
const n = BIRD_HEART.birds;

/** A heart hung 14 units in front of a camera at the origin looking down −z, 6 wide. */
const FRAME: HeartFrame = { centre: [0, 3, -14], width: 6, right: [1, 0, 0], up: [0, 1, 0], away: [0, 0, -1] };
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** run a flight at 60 fps to time t, returning the flight */
const flyTo = (t: number, calm = false) => {
  const f = new HeartFlight(FRAME, calm);
  const dt = 1 / 60;
  while (f.t < t - 1e-9 && !f.done) f.step(Math.min(dt, t - f.t));
  return f;
};
/** bird i's place on the heart */
const placeOf = (f: HeartFlight, i: number) => heartPoint(FRAME, f.slots[i].u, f.slots[i].v);

describe('#689: the heart', () => {
  it('its places are spread evenly round a heart: a dip at the top, a point at the bottom, left mirroring right', () => {
    const slots = heartSlots(n);
    expect(slots).toHaveLength(n);
    // the top dip and the bottom tip are on the middle line, the tip lowest of all
    expect(slots[0].u).toBeCloseTo(0, 3);
    expect(slots[n / 2].u).toBeCloseTo(0, 3);
    expect(slots[n / 2].v).toBeCloseTo(-0.5, 2);
    expect(slots[0].v).toBeGreaterThan(0.1);
    // the two lobes rise above the dip
    expect(Math.max(...slots.map((s) => s.v))).toBeGreaterThan(slots[0].v + 0.15);
    // mirror pairs
    for (let i = 1; i < n / 2; i++) {
      expect(slots[i].u).toBeCloseTo(-slots[n - i].u, 3);
      expect(slots[i].v).toBeCloseTo(slots[n - i].v, 3);
    }
    // evenly spaced on screen: neighbours within 25% of the mean gap
    const pts = slots.map((s) => onScreen(box, s.u, s.v));
    const gaps = pts.map((p, i) => Math.hypot(p[0] - pts[(i + 1) % n][0], p[1] - pts[(i + 1) % n][1]));
    const mean = gaps.reduce((a, b) => a + b, 0) / n;
    for (const g of gaps) expect(Math.abs(g - mean) / mean).toBeLessThan(0.25);
  });

  it('every place lies on the heart curve (x = 16 sin³a, y = 13 cos a − 5 cos 2a − 2 cos 3a − cos 4a)', () => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 4096; i++) {
      const a = (i / 4096) * Math.PI * 2;
      const s = Math.sin(a);
      pts.push([16 * s * s * s, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]);
    }
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const unit = pts.map(([x, y]) => [(x - x0) / (x1 - x0) - 0.5, (y - y0) / (y1 - y0) - 0.5]);
    for (let k = 0; k < 100; k++) {
      const [u, v] = outlineAt(k / 100);
      let best = Infinity;
      for (const [x, y] of unit) best = Math.min(best, Math.hypot(x - u, y - v));
      expect(best, `place ${k}`).toBeLessThan(0.004);
    }
  });

  it('half the flock comes from each side', () => {
    const slots = heartSlots(n);
    expect(slots.filter((s) => s.side < 0)).toHaveLength(n / 2);
    expect(slots.filter((s) => s.side > 0)).toHaveLength(n / 2);
    for (const s of slots) if (Math.abs(s.u) > 0.01) expect(Math.sign(s.u)).toBe(s.side);
  });
});

describe('#689: where the heart goes', () => {
  it('with nothing in the way: a third of the screen wide, centred, at the top', () => {
    const free = heartBox(W, H, []);
    expect(free.w).toBeCloseTo(W * BIRD_HEART.box.width);
    expect(free.x + free.w / 2).toBeCloseTo(W / 2);
    expect(free.y).toBeCloseTo(H * BIRD_HEART.box.top);
    expect(free.h / free.w).toBeCloseTo(HEART_ASPECT);
  });

  it('on the Deck at UI 150%: about a third of the screen, as near the middle as the cards allow, clear of all of it', () => {
    expect(clearOf(box, BLOCKERS)).toBe(true);
    // (the objective card covers the left half down to y 412 here, and Bloombot stands below: 27% is what fits)
    expect(box.w).toBeGreaterThanOrEqual(W * 0.26);
    expect(Math.abs(box.x + box.w / 2 - W / 2)).toBeLessThanOrEqual(W * BIRD_HEART.box.aside + 1);
  });

  it('at UI 100% the full third fits, a little off the middle', () => {
    // the HUD at two thirds the size, each piece shrunk toward the corner or edge it hangs from
    const k = 2 / 3;
    const anchors: [number, number][] = [[0, 0], [W, 0], [0, H], [W / 2, H], [W, H]];
    const ui100 = BLOCKERS.slice(0, 5).map((r, i) => {
      const [ax, ay] = anchors[i];
      return { left: ax + (r.left - ax) * k, top: ay + (r.top - ay) * k, right: ax + (r.right - ax) * k, bottom: ay + (r.bottom - ay) * k };
    });
    const rects = [...ui100, BLOCKERS[5]];
    const b = heartBox(W, H, rects);
    expect(clearOf(b, rects)).toBe(true);
    expect(b.w).toBeCloseTo(W * BIRD_HEART.box.width);
    expect(Math.abs(b.x + b.w / 2 - W / 2)).toBeLessThanOrEqual(W * 0.1);
  });

  it('a crowded screen shrinks it, but it still fits clear', () => {
    const crowd = [...BLOCKERS, { left: 300, top: 0, right: 980, bottom: 140 }];
    const b = heartBox(W, H, crowd);
    expect(clearOf(b, crowd)).toBe(true);
    expect(b.w).toBeLessThan(box.w + 1e-6);
  });
});

describe('#689: the flight, through the world', () => {
  const formed = BIRD_HEART.flyIn;
  const bob = 2 * BIRD_HEART.bob.size * FRAME.width + 0.01;

  it('two trails: half the flock from each side, starting far off in the distance, single file', () => {
    const f = flyTo(0);
    const streams = [0, 1].map((s) => f.line.map((l, i) => ({ ...l, i })).filter((l) => l.stream === s).sort((a, b) => a.k - b.k));
    expect(streams[0]).toHaveLength(n / 2);
    expect(streams[1]).toHaveLength(n / 2);
    for (const [s, sd] of [[0, -1], [1, 1]] as const)
      for (const b of streams[s]) {
        const p = f.poses[b.i].pos;
        // out past the heart's own side, and further from the camera than it
        expect(Math.sign(p[0])).toBe(sd);
        expect(Math.abs(p[0])).toBeGreaterThan(FRAME.width * 1.5);
        expect(p[2]).toBeLessThan(FRAME.centre[2] - FRAME.width * 0.5);
      }
    // in a line: each bird a trail's gap behind the one ahead
    for (const st of streams)
      for (let k = 1; k < st.length; k++) expect(dist(f.poses[st[k].i].pos, f.poses[st[k - 1].i].pos)).toBeCloseTo(f.gap, 1);
  });

  it('the left trail draws the right lobe, the right trail the left lobe', () => {
    const f = flyTo(0);
    f.slots.forEach((sl, i) => {
      if (Math.abs(sl.u) < 0.01) return;
      expect(f.line[i].stream).toBe(sl.u > 0 ? 0 : 1);
    });
  });

  it('half way in, the trails are still flying, following their lines (not spread out across the sky)', () => {
    const f = flyTo(formed * 0.5);
    expect(f.poses.filter((p) => p.moving).length).toBeGreaterThan(n / 2);
    for (const s of [0, 1]) {
      const line = f.line.map((l, i) => ({ ...l, i })).filter((l) => l.stream === s).sort((a, b) => a.k - b.k);
      for (let k = 1; k < line.length; k++) expect(dist(f.poses[line[k].i].pos, f.poses[line[k - 1].i].pos)).toBeLessThan(f.gap * 1.2);
    }
  });

  it('by the time it is formed every bird is in its place on the heart, and stays there while it holds', () => {
    for (const t of [formed, formed + 0.5, formed + BIRD_HEART.hold - 0.05]) {
      const f = flyTo(t);
      f.poses.forEach((p, i) => {
        expect(dist(p.pos, placeOf(f, i)), `bird ${i} at ${t.toFixed(2)}`).toBeLessThan(bob);
        expect(p.moving).toBe(false);
        expect(p.shown).toBe(true);
      });
    }
  });

  it('the trails draw the whole heart as they come to rest: every bird lands in its place as the fly-in ends, the leaders at the dip', () => {
    const f = new HeartFlight(FRAME, false);
    const settledAt: number[] = Array(n).fill(Infinity);
    while (f.t < formed + 0.01) {
      f.step(1 / 60);
      f.poses.forEach((p, i) => {
        if (settledAt[i] === Infinity && !p.moving && dist(p.pos, placeOf(f, i)) < 1e-3) settledAt[i] = f.t;
      });
    }
    for (const t of settledAt) expect(t).toBeGreaterThan(formed - 0.05);
    for (const t of settledAt) expect(t).toBeLessThan(formed + 0.02);
    // the leaders: the dip, and the place beside it
    const leaders = f.line.map((l, i) => ({ ...l, i })).filter((l) => l.k === 0).map((l) => l.i).sort((a, b) => a - b);
    expect(leaders).toEqual([0, 1]);
  });

  it('they fly, not jump: smooth steps, turning smoothly, the bank within limits', () => {
    const f = new HeartFlight(FRAME, false);
    const dt = 1 / 60;
    let prev = f.poses.map((p) => ({ ...p }));
    const bankMax = (BIRD_HEART.bank * Math.PI) / 180;
    while (!f.done) {
      f.step(dt);
      f.poses.forEach((p, i) => {
        if (!p.shown || !prev[i].shown) return;
        expect(dist(p.pos, prev[i].pos), `bird ${i} at ${f.t.toFixed(2)}`).toBeLessThan(FRAME.width * 0.12);
        const dot = p.dir[0] * prev[i].dir[0] + p.dir[1] * prev[i].dir[1] + p.dir[2] * prev[i].dir[2];
        expect(Math.acos(Math.min(1, dot)), `bird ${i} at ${f.t.toFixed(2)}`).toBeLessThan(0.6);
        expect(Math.abs(p.bank)).toBeLessThanOrEqual(bankMax + 1e-9);
      });
      prev = f.poses.map((p) => ({ ...p }));
    }
  });

  it('then they break away, up and off, and the flight ends', () => {
    const late = flyTo(formed + BIRD_HEART.hold + 0.4 + BIRD_HEART.breakAway * 0.6);
    late.poses.forEach((p, i) => {
      if (!p.shown) return;
      expect(p.pos[1]).toBeGreaterThan(placeOf(late, i)[1]);
    });
    const f = flyTo(flightSeconds(false) + 0.2);
    expect(f.done).toBe(true);
    for (const p of f.poses) expect(p.shown).toBe(false);
  });

  it('reduced motion: no flight; they grow into place, hold, and go, in a few seconds', () => {
    expect(flightSeconds(true)).toBeLessThan(4);
    expect(flightSeconds(true)).toBeLessThan(flightSeconds(false) / 2);
    const start = flyTo(0, true);
    for (const p of start.poses) expect(p.scale).toBe(0);
    const mid = flyTo(BIRD_HEART.calm.fadeIn + 1, true);
    mid.poses.forEach((p, i) => {
      expect(dist(p.pos, placeOf(mid, i))).toBeLessThan(1e-3);
      expect(p.scale).toBe(1);
      expect(p.moving).toBe(false);
    });
    expect(flyTo(flightSeconds(true) + 0.2, true).done).toBe(true);
  });
});

describe('#689: once per Great Bloom, and nothing left after', () => {
  // (entities made outside a running app make PlayCanvas say so on every one: quiet here)
  let quiet: ReturnType<typeof vi.spyOn>[] = [];
  beforeAll(() => {
    quiet = (['log', 'warn', 'error'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
  });
  afterAll(() => quiet.forEach((q) => q.mockRestore()));
  it('only the Great Bloom gets the heart', () => {
    const with_ = TIERS.filter((t) => bloomGetsHeart(t.look));
    expect(with_.map((t) => t.name)).toEqual(['The Great Bloom']);
  });

  const bird = (parent: pc.Entity): HeartBird => {
    const root = new pc.Entity('heart-bird');
    parent.addChild(root);
    const wings = [new pc.Entity('wing'), new pc.Entity('wing')] as [pc.Entity, pc.Entity];
    wings.forEach((w) => root.addChild(w));
    return { root, wings };
  };

  it('plays once at a time, flies through, and removes every bird when it ends', () => {
    const world = new pc.Entity('world');
    const heart = new BirdHeart(world, undefined, bird);
    expect(heart.play(FRAME, false)).toBe(true);
    expect(heart.play(FRAME, false)).toBe(false); // a second call while it flies does nothing
    expect(world.children).toHaveLength(1);
    expect(world.children[0].children).toHaveLength(n);
    // (outside an app `enabled` is never true in the hierarchy: count each bird's own switch)
    let shownMid = 0;
    const mid = Math.round((BIRD_HEART.flyIn + 1) * 30);
    for (let k = 0; k < (flightSeconds(false) + 1) * 30; k++) {
      heart.update(1 / 30);
      if (k === mid) shownMid = (world.children[0]?.children ?? []).filter((c) => (c as unknown as { _enabled: boolean })._enabled).length;
    }
    expect(shownMid).toBe(n);
    expect(heart.active).toBe(false);
    expect(world.children).toHaveLength(0);
    // and it can play again at the next bloom
    expect(heart.play(FRAME, true)).toBe(true);
    for (let t = 0; t < flightSeconds(true) + 1; t += 1 / 30) heart.update(1 / 30);
    expect(world.children).toHaveLength(0);
  });

  it('each bird is placed in the world where its flight says, facing the way it flies, its back to the sky', () => {
    const world = new pc.Entity('world');
    const heart = new BirdHeart(world, undefined, bird);
    const sparks: pc.Vec3[] = [];
    heart.onSparkle = (p) => sparks.push(p.clone());
    heart.play(FRAME, false);
    for (let k = 0; k < 60 * (BIRD_HEART.flyIn * 0.5); k++) heart.update(1 / 60);
    const fl = (heart as unknown as { flight: HeartFlight }).flight;
    (world.children[0].children as pc.Entity[]).forEach((b, i) => {
      const p = fl.poses[i];
      const at = b.getPosition();
      expect(dist([at.x, at.y, at.z], p.pos)).toBeLessThan(1e-4);
      // its beak end (+z) leads
      const fwd = b.forward.clone().mulScalar(-1);
      expect(fwd.x * p.dir[0] + fwd.y * p.dir[1] + fwd.z * p.dir[2]).toBeGreaterThan(0.99);
      expect(b.up.y).toBeGreaterThan(0);
    });
    // the trails leave sparkles behind them as they fly
    expect(sparks.length).toBeGreaterThan(n);
    heart.stop();
    expect(world.children).toHaveLength(0);
  });
});
