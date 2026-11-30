// #856: a passing flock of birds stays away while it may not pass (the room's inside view shows: Game passes `alive`
// false then), and one already passing goes at once.
import * as pc from 'playcanvas';
import { afterEach, describe, expect, it } from 'vitest';
import { Birds } from '../src/rendering/Birds';

const centre = { x: 4, y: 400, z: 4 };

/** A headless app to hang the flock on (its birds are drawn shapes). */
let app: pc.AppBase | undefined;
function world(): pc.Entity {
  const canvas = { width: 1, height: 1, getContext: () => null, addEventListener() {}, removeEventListener() {}, style: {} };
  app = new pc.AppBase(canvas as unknown as HTMLCanvasElement);
  const opts = new pc.AppOptions();
  opts.graphicsDevice = new pc.NullGraphicsDevice(canvas as unknown as HTMLCanvasElement);
  opts.componentSystems = [pc.RenderComponentSystem];
  app.init(opts);
  return app.root;
}
afterEach(() => {
  app?.destroy();
  app = undefined;
});

describe('#856: birds over the house', () => {
  it('no flock passes while birds may not, however long it waits', () => {
    const birds = new Birds(world());
    for (let i = 0; i < 600; i++) {
      birds.update(0.5, centre, false);
      expect(birds.shownAt()).toEqual([]);
    }
  });

  it('a flock passes when it may, and one passing goes the moment it may not', () => {
    const birds = new Birds(world());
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
