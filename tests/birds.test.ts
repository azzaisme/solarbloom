// #856: a passing flock of birds stays away while it may not pass (the room's inside view shows: Game passes `alive`
// false then), and one already passing goes at once.
import * as pc from 'playcanvas';
import { describe, expect, it } from 'vitest';
import { Birds } from '../src/rendering/Birds';

const centre = { x: 4, y: 400, z: 4 };

describe('#856: birds over the house', () => {
  it('no flock passes while birds may not, however long it waits', () => {
    const birds = new Birds(new pc.Entity());
    for (let i = 0; i < 600; i++) {
      birds.update(0.5, centre, false);
      expect(birds.shownAt()).toEqual([]);
    }
  });

  it('a flock passes when it may, and one passing goes the moment it may not', () => {
    const birds = new Birds(new pc.Entity());
    let shown = 0;
    for (let i = 0; i < 200 && !shown; i++) {
      birds.update(0.5, centre, true);
      shown = birds.shownAt().length;
    }
    expect(shown).toBe(5);
    // it crosses the view 4.5 m above where the camera looks
    for (const b of birds.shownAt()) expect(b.y).toBeGreaterThan(centre.y + 3.5);
    birds.update(0.05, centre, false);
    expect(birds.shownAt()).toEqual([]);
  });
});
