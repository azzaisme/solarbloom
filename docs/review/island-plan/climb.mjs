import { BloombotVisuals } from '/src/rendering/BloombotVisuals.ts';
import { Trail } from '/src/rendering/Trail.ts';
import { updateWind } from '/src/rendering/Foliage.ts';
import { Walker } from '/src/gameplay/Walker.ts';
import { GROUND } from '/src/core/GameState.ts';

// Follow the Walker centreline on the final six rises, with one uninterrupted camera.
export function climb(app, cam, sim) {
  const bot = new BloombotVisuals(app, app.root);
  const trail = new Trail(sim, app.root);
  const w = new Walker(sim);
  const dt = 1 / 15,
    x = 57.5;
  const floor = (z) => sim.grid.surfaceY(GROUND, x, z);
  const points = Array.from({ length: 16 }, (_, i) => ({ x, z: -47.5 - i }));
  for (const { z } of points) if (!w.fits(GROUND, x, z)) throw Error('Blocked climb at ' + z);
  window.botLoaded = () => bot.loaded;
  window.climb = (frame) => {
    const down = frame >= 96;
    if (frame === 0 || frame === 96)
      trail.show({ roofId: GROUND, points: down ? [...points].reverse() : points, reached: true });
    const t = Math.min(1, Math.max(0, (frame - (down ? 96 : 0)) / 90));
    const distance = t < 0.08 ? (t * t) / 0.16 : t > 0.92 ? 0.92 - (1 - t) ** 2 / 0.16 : t - 0.04;
    const z = -47.5 - 15 * (down ? 1 - distance / 0.92 : distance / 0.92);
    const pace = (15 / (6 * 0.92)) * Math.min(1, t / 0.08, (1 - t) / 0.08);
    const y = floor(z);
    bot.place(x, y, z, Math.PI * Math.min(1, Math.max(0, (101 - frame) / 12)));
    bot.setMove({ pace, accel: 0, walk: 2.6, run: 4.6, climb: 0, wading: false, still: 0 });
    bot.setMotion(pace, false);
    let aim = 0;
    for (let i = -5; i <= 5; i++) aim += floor(z + i * 0.14) / 11;
    cam.setPosition(x + 3.2, aim + 2.85, z + 2.25);
    cam.lookAt(x, aim + 0.64, z);
    trail.update(dt, true, { roofId: GROUND, x, z }, 0, cam.getPosition());
    updateWind(frame * dt, 1);
    bot.update(dt);
    app.update(dt);
    app.root.syncHierarchy();
    app.render();
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.92).split(',')[1];
  };
}
