// #980 / #979 follow-up: the boat's arrival. Bloombot rides inside the boat, jumps out onto the jetty in a real arc
// (a wind-up, a spring, a tuck, a landing), and every shot has a crowd of things moving round it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { climbAft, climbPath, INTRO_BOAT, INTRO_CLIMB, introCloseEye } from '../src/app/IntroWorld';
import { INTRO_CUES, INTRO_WORLD } from '../src/data/scenesIntro';
import { INTRO_LIFE } from '../src/app/IntroLife';
import { GESTURES, gesturePose } from '../src/data/storyGestures';

describe('the boat arrival', () => {
  it('seats Bloombot inside the hull: its body (about 0.4 m behind its feet) stays clear of the stern', () => {
    // the hull runs about ±0.75 m from its middle (boat.glb at half size); seated, the body reaches 0.4 m back
    const back = INTRO_BOAT.astern + 0.4;
    expect(back).toBeLessThan(0.6);
    expect(-INTRO_BOAT.astern).toBeLessThan(0.5);
  });

  it('rides high enough that the rim crosses its hips, never its neck (its head must not look cut off)', () => {
    // measured on the model in the game: hips 0.26 m above its feet, neck 0.41 m, the head's top 0.84 m
    const HIPS = 0.26;
    const NECK = 0.41;
    const rimAboveFeet = INTRO_BOAT.rim - INTRO_BOAT.sink - INTRO_BOAT.deck;
    expect(rimAboveFeet).toBeLessThan(NECK - 0.08); // chest and shoulders show over the side
    expect(rimAboveFeet).toBeLessThan(HIPS + 0.06);
    expect(rimAboveFeet).toBeGreaterThan(0.18); // its legs stay hidden in the hull: it is in the boat, not on it
  });

  it('birds in the air fly on a flying clip, never a walk, and fish jump only in open water', () => {
    const src = readFileSync('src/app/IntroLife.ts', 'utf8');
    // the pigeon model has no flying clip (only a walk): the birds that take to the air are songbirds
    expect(src).not.toMatch(/animal\('pigeon'/);
    expect(src).toMatch(/animal\('songbird', L\.gulls\.length, 'fly'/);
    expect(src).not.toMatch(/playClip\(g\.model, [^)]*'move'/);
    // every jump checks its start, end and top against open water (not the jetty, the boat or the beach)
    expect(src).toMatch(/this\.host\.openWater\(q\.x, q\.z\)/);
    expect(INTRO_LIFE.fish.clear).toBeGreaterThanOrEqual(0.4);
  });

  it("shows none of the game's own pointers while the intro is in the world (no outline on the jetty, no goal light)", () => {
    const game = readFileSync('src/app/Game.ts', 'utf8');
    expect(game).toMatch(/const intro = !!this\.introWorld\?\.active;/);
    expect(game).toMatch(/if \(this\.cinematic \|\| intro\) this\.overlays\.hideFrame\(\);/);
    expect(game).toMatch(/const shown = exploring && !this\.watching && !this\.cinematic && !this\.introWorld\?\.active/);
  });

  it('struggles out of the boat: one heave that slides back, a second that gets over the side, a tumble onto the planks', () => {
    const C = INTRO_CLIMB;
    const h = (t: number) => climbPath(t).h;
    const u = (t: number) => climbPath(t).u;
    // the first try gets a little way up and slides back down
    expect(h(C.slip - 0.01)).toBeGreaterThan(0.1);
    expect(h(C.again - 0.01)).toBeLessThan(0.01);
    expect(u(C.again - 0.01)).toBeLessThan(u(C.slip));
    // the second clears the rim (the rim is at its hips: rim above its feet, from INTRO_BOAT)
    const rimAboveFeet = INTRO_BOAT.rim - INTRO_BOAT.sink - INTRO_BOAT.deck;
    expect(h(C.over)).toBeGreaterThanOrEqual(rimAboveFeet);
    // it teeters on top, then drops down onto the planks, and ends there
    expect(h(C.land)).toBeCloseTo(0, 5);
    expect(u(C.land)).toBeCloseTo(C.landAt, 5);
    expect(C.landAt).toBeGreaterThan(C.rim);
    // then it walks along the planks to its spot
    expect(climbPath(C.walk[1]).u).toBe(1);
    expect(climbPath(C.done).u).toBe(1);
    expect(C.done).toBeGreaterThan(C.walk[1]);
    // never moves backwards on the way over (bar the slide)
    for (let t = C.again; t < C.done; t += 0.05) expect(u(t + 0.05)).toBeGreaterThanOrEqual(u(t) - 1e-9);
    // the clamber gesture keeps the same beats: arms up on the rim, tucked heaves, arms out teetering, a crouch landing
    expect(gesturePose('clamber', 0.6, false).lRaise).toBeGreaterThan(100);
    expect(gesturePose('clamber', C.try1 + 0.4, false).knee).toBeGreaterThan(35);
    expect(gesturePose('clamber', C.over + 0.25, false).lOut).toBeGreaterThan(40);
    expect(gesturePose('clamber', C.land + 0.05, false).knee).toBeGreaterThan(35);
    // nothing comes apart: a gesture moves the body as a whole or turns its joints, never lifts a part away
    for (const k of GESTURES.clamber.keys) expect(k.pose.lift ?? 0).toBe(0);
  });

  it('gives the climb enough time in the scene, and faces the camera once it is up', () => {
    const act = INTRO_WORLD.steps.find((b) => 'cue' in b && b.cue === INTRO_CUES.climb) as { seconds: number };
    expect(act.seconds).toBeGreaterThanOrEqual(INTRO_CLIMB.done);
    expect(INTRO_CLIMB.toCamera).toBeGreaterThan(0.2);
    expect(readFileSync('src/app/IntroWorld.ts', 'utf8')).toMatch(/angleTo\(climbing, toCam\)/);
  });

  it('keeps a crowd moving round every shot, not one thing at a time', () => {
    const L = INTRO_LIFE;
    const sea = L.gulls.count + L.fish.count + L.mist.count;
    const park = L.leaves.count + L.dust.count + L.sparrows.count + L.gulls.count;
    const jetty = L.gulls.count + L.standing.count + L.ducks.count + L.fish.count;
    for (const n of [sea, park, jetty]) expect(n).toBeGreaterThanOrEqual(14);
    expect(L.ripples.count).toBeGreaterThanOrEqual(24);
  });
});

describe('the climb is filmed where the lantern is not in front of Bloombot', () => {
  // the boat moored (heading north, its bow at -z) at the origin; the lantern in the world, and Bloombot's head as it
  // climbs out (its seat, then along +x about 2.4 m to its spot ashore)
  const S = INTRO_BOAT.scale;
  const L = INTRO_BOAT.lantern;
  const lantern = { x: -L.z * S, y: L.y * S - INTRO_BOAT.sink, z: L.x * S };
  const head = (t: number) => {
    const { u, h } = climbPath(t);
    return { x: u * 2.38, y: INTRO_BOAT.deck + h + 0.62, z: INTRO_BOAT.astern + aft(t) };
  };
  let aft = climbAft;
  // the lantern blocks the face when it is nearer the camera than the head and within the head's width of it
  const blocked = (climb: boolean) => {
    const hits: number[] = [];
    for (let t = 0; t <= INTRO_CLIMB.land; t += 0.05) {
      const back = 0.5 + 0.35 * Math.min(1, t / INTRO_CLIMB.done);
      const e = introCloseEye({ x: 0, z: 0 }, 0, back, climb);
      const hd = head(t);
      const toHead = Math.hypot(hd.x - e.x, hd.z - e.z);
      const toLamp = Math.hypot(lantern.x - e.x, lantern.z - e.z);
      const across = Math.abs(Math.atan2(hd.z - e.z, hd.x - e.x) - Math.atan2(lantern.z - e.z, lantern.x - e.x));
      if (toLamp < toHead && across < 0.09 && Math.abs(hd.y - lantern.y) < 0.3) hits.push(t);
    }
    return hits;
  };
  it('climbing out beside the seat from the bow side (the old camera) it was; astern of it, from the stern, never', () => {
    expect(lantern.x).toBeGreaterThan(0); // on the jetty side of its post
    aft = () => 0;
    expect(blocked(false).length).toBeGreaterThan(0);
    aft = climbAft;
    expect(blocked(true)).toEqual([]);
    // it ends up on its spot all the same
    expect(climbAft(INTRO_CLIMB.walk[1])).toBe(0);
    expect(climbAft(INTRO_CLIMB.slip)).toBeCloseTo(INTRO_CLIMB.aft, 5);
  });
});
