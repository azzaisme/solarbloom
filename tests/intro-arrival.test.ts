// #980 / #979 follow-up: the boat's arrival. Bloombot rides inside the boat, jumps out onto the jetty in a real arc
// (a wind-up, a spring, a tuck, a landing), and every shot has a crowd of things moving round it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { INTRO_BOAT, INTRO_HOP } from '../src/app/IntroWorld';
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

  it('jumps rather than floats: a crouch first, then a quick arc', () => {
    expect(INTRO_HOP.crouch).toBeGreaterThan(0.25);
    expect(INTRO_HOP.seconds).toBeLessThan(0.8);
    expect(INTRO_HOP.up).toBeGreaterThan(0.3);
    // the leap gesture winds up before the spring, tucks over the top and crouches as it lands
    const leap = GESTURES.leap;
    const spring = leap.keys.find((k) => (k.pose.lRaise ?? 0) > 60)!;
    expect(spring.t).toBeGreaterThan(INTRO_HOP.crouch - 0.1);
    expect(spring.t).toBeLessThan(INTRO_HOP.crouch + 0.1);
    const mid = gesturePose('leap', INTRO_HOP.crouch + INTRO_HOP.seconds / 2, false);
    expect(mid.knee).toBeGreaterThan(30);
    const landing = gesturePose('leap', INTRO_HOP.crouch + INTRO_HOP.seconds + 0.08, false);
    expect(landing.knee).toBeGreaterThan(15);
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
