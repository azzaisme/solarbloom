import { WATER } from '/src/rendering/Water.ts';
import { surfaceOf } from '/src/audio/AudioMath.ts';
import * as pc from 'playcanvas';
import { BloombotVisuals } from '/src/rendering/BloombotVisuals.ts';
import { Vfx } from '/src/rendering/Vfx.ts';
import { MachineVisuals } from '/src/rendering/MachineVisuals.ts';
import { Tweens } from '/src/rendering/Tween.ts';
import { GrassContact, updateWind } from '/src/rendering/Foliage.ts';
import { GROUND } from '/src/core/GameState.ts';

export function living(app, cam, sim, sunlight, before) {
  const bot = new BloombotVisuals(app, app.root);
  const fx = new Vfx(app.root, app.graphicsDevice);
  const tweens = new Tweens();
  const machines = new MachineVisuals(sim, app.root, tweens);
  machines.sunAt = sunlight.up;
  const grass = new GrassContact();
  const dt = 1 / 20;
  const x = 33.5,
    z = 19.5,
    y = sim.grid.surfaceY(GROUND, x, z);
  cam.camera.farClip = 13;
  cam.setPosition(x + 1.16, y + 2.15, z + 2.55);
  cam.lookAt(x - 0.54, y + 0.48, z);
  const start = new pc.Vec3(x - 1.2, y + 0.49, z);
  const base = new pc.Vec3(x, y, z);
  const m = { id: 'preview', type: 'solar', x: x - 0.5, z: z - 0.5, roofId: GROUND, size: 1, boostUntil: 0, timer: 0 };
  machines.onActivated = (_, at) => {
    fx.ring(at, '#ffce58', 1.3, 0.55);
    fx.burst(new pc.Vec3(at.x, at.y + 0.5, at.z), 10, { up: 2.5, size: 0.05 });
  };
  const walk = new URLSearchParams(location.search).has('walk');
  const pathZ = 11.5;
  if (walk)
    bot.onFootfall = (foot) => {
      const floor = sim.grid.surfaceY(GROUND, foot.x, foot.z);
      const tile = sim.grid.get(GROUND, Math.floor(foot.x), Math.floor(foot.z));
      console.log('foot', foot.x, foot.z, tile.feature);
      fx.step(
        new pc.Vec3(foot.x, floor + 0.012 - (tile.feature === 'water' ? WATER.drop : 0), foot.z),
        surfaceOf(tile.feature, tile.ground),
        Math.PI / 2,
        1.7 / 2.6,
      );
    };
  window.botLoaded = () => bot.loaded;
  window.living = (frame) => {
    if (walk) {
      const pace = 1.7,
        px = 2.32 + frame * dt * pace,
        wading = sim.grid.get(GROUND, Math.floor(px), Math.floor(pathZ)).feature === 'water',
        py = sim.grid.surfaceY(GROUND, px, pathZ) - (wading ? 0.07 : 0);
      cam.setPosition(px + 1.28, py + 1.85, pathZ - 1.54);
      cam.lookAt(px + 0.1, py + 0.42, pathZ);
      bot.place(px, py, pathZ, Math.PI / 2);
      bot.setMove({ pace, accel: 0, walk: 2.6, run: 4.6, climb: 0, wading, still: 0 });
      bot.setMotion(pace, false);
      grass.update(dt, px, py, pathZ, true);
    } else {
      bot.place(start.x, y, z, 1.1);
      bot.setMotion(0, false);
      if (frame === 5) {
        const delay = before ? 0 : fx.deliver(start, new pc.Vec3(x, y + 0.09, z), 'scrap', 3, 'spark');
        machines.add(m, true, delay);
        fx.ring(base, '#ffffff', 1.1, 0.6);
        if (before) fx.burst(base, 16, { up: 3, size: 0.06 });
        else fx.scatter(base, 'soil', 10);
      }
      grass.update(dt, start.x, y, z, !before);
    }
    updateWind(frame * dt, 1);
    tweens.update(dt);
    machines.update(dt);
    fx.update(dt);
    bot.update(dt);
    app.update(dt);
    app.root.syncHierarchy();
    app.render();
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.94).split(',')[1];
  };
}
