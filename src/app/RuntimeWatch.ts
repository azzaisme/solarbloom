import { crash, crashed, reportRecovery } from './Crash';
import type { Game } from './Game';
import { FrameWatch } from './StartupWatch';

/** PlayCanvas restores its own resources. Freeze the simulation until that finishes, including during boot. */
export function watchRuntime(game: Pick<Game, 'app' | 'pause'>) {
  let visible = false;
  let lost = false;
  let notice: HTMLElement | undefined;
  const frames = new FrameWatch(performance.now());
  const graphics = new FrameWatch(performance.now());
  const beat = () => frames.tick(performance.now());
  function visibility() {
    beat();
    graphics.tick(performance.now());
  }
  document.addEventListener('visibilitychange', visibility);
  game.app.graphicsDevice.on('devicelost', () => {
    if (lost || crashed()) return;
    lost = true;
    graphics.tick(performance.now());
    game.pause.set('graphics');
    notice = document.createElement('div');
    notice.className = 'cf-veil cr-veil';
    notice.setAttribute('role', 'status');
    notice.textContent = 'Graphics interrupted. Waiting for your browser to restore the picture…';
    document.body.appendChild(notice);
    reportRecovery(new Error('Graphics context lost'), 'graphics');
  });
  game.app.graphicsDevice.on('devicerestored', () => {
    if (!lost || crashed()) return;
    lost = false;
    notice?.remove();
    beat();
    game.pause.clear('graphics');
  });
  game.app.on('frameend', beat);
  const timer = setInterval(() => {
    if (crashed()) {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      game.app.off('frameend', beat);
      return;
    }
    const now = performance.now();
    if (lost) {
      if (graphics.stalled(now, document.hidden || game.pause.has('sleep'))) {
        crash(new Error('Graphics context did not recover for 90 seconds'), 'graphics', !visible);
      }
    } else if (visible && frames.stalled(now, document.hidden || game.pause.paused)) {
      crash(new Error('No completed PlayCanvas frame for 90 seconds'), 'frameend');
    }
  }, 1000);
  return () => {
    beat();
    visible = true;
  };
}
