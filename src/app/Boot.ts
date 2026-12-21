import { Sfx } from '../audio/Sfx';
import { Pause, volumesFor } from './Pause';
import { watchRuntime } from './RuntimeWatch';
import { StartupWatch, waitForStartup } from './StartupWatch';
import { Bindings, migrateBindings } from './Bindings';
import { MAINLAND } from '../data/mainland';
import { desktopApi, Game } from './Game';
import { albumStore } from './PhotoAlbum';
import { SaveService, type Slot, SLOT_COUNT } from './SaveService';
import { parseSettings, SETTINGS_KEY } from './Settings';
import { ControlsTable } from '../ui/ControlsTable';
import type { PadStyle } from '../ui/Glyphs';
import type { Settings } from '../ui/Hud';
import { installIconDefs } from '../ui/Icons';
import { Loading, loadComplete, preloadLoadingBot } from '../ui/Loading';
import { settingsRows } from '../ui/SettingsRows';
import { SettingsScreen } from '../ui/SettingsScreen';
import { Title } from '../ui/Title';
import { buildId, crash, crashed, installCrashHandlers, showCrashCard } from './Crash';
import { testHooks } from './release';
import { INTRO_SEEN_KEY } from '../data/scenesIntro';

/**
 * E22.12 (#350): how the game opens. Splash (up to 2 s) → title (Continue · New game · Load game · Settings ·
 * Quit) → the loading screen → the game, shown only once its first view is complete. `?slot=1` (2, 3) skips the
 * splash and the title and loads that slot (`&new=1` clears it first); `?title=1` skips the splash only (the way
 * back from "Quit to title").
 */
function loadSettings(): Settings {
  const rm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY), rm);
  } catch {
    return parseSettings(null, rm);
  }
}

function persist(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, speed: undefined }));
  } catch {
    /* private mode */
  }
}

/** What Settings changes on the title itself (the game applies the rest when it starts). */
function applyTitleLook(s: Settings, el?: HTMLElement) {
  document.body.classList.toggle('contrast', !!s.highContrast);
  document.body.classList.toggle('reduced', !!s.reducedMotion);
  if (el) {
    const pct = s.uiScale === 125 || s.uiScale === 150 ? s.uiScale : 100;
    el.style.zoom = pct === 100 ? '' : String(pct / 100);
    el.style.setProperty('--ui-zoom', String(pct / 100));
    el.classList.toggle('still', !!s.reducedMotion);
  }
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/**
 * Stability: holds the slot's lock for as long as this page lives, so a second tab can't open the same garden. A
 * page that just reloaded may wait a moment for the old one to let go. True where the browser has no locks.
 */
export function holdSlot(slot: Slot, waitMs = 2500): Promise<boolean> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), waitMs);
    locks
      .request(`solarbloom.slot.${slot}`, { signal: ac.signal }, () => {
        clearTimeout(t);
        resolve(true);
        return new Promise<void>(() => {}); // held until the page closes
      })
      .catch(() => resolve(false));
  });
}

function showSlotBusy() {
  document.getElementById('boot')?.classList.add('gone');
  showCrashCard('start', { message: '', source: 'slot lock', build: buildId(), at: new Date().toISOString(), saved: false, counts: {}, log: [] }, {
    title: 'This garden is already open',
    body: 'It’s open in another tab or window. Close it there, then try again here.',
    buttons: [
      { label: 'Try again', run: () => location.reload(), primary: true },
      { label: 'Return to title', run: () => (location.href = `${location.pathname}?title=1`) },
    ],
  });
}

// A touch may produce both pointerdown and touchend, even seconds apart. Retry audio
// permission on release, but never play another click for the same press.
export function titleCue(sfx: Pick<Sfx, 'unlock' | 'click' | 'ctx'>) {
  let touchPressed = false;
  return (event: Event) => {
    if (event.type === 'touchcancel') {
      touchPressed = false;
      return;
    }
    if (event.type === 'keydown') {
      const key = event as KeyboardEvent;
      if (key.repeat || !['Enter', 'Space', 'Escape'].includes(key.code)) return;
    }
    const release = event.type === 'touchend' && touchPressed;
    if (event.type === 'touchend') touchPressed = false;
    if (event.type === 'pointerdown' && (event as PointerEvent).pointerType === 'touch') touchPressed = true;
    const ready = !!sfx.ctx;
    sfx.unlock(); // Sfx itself clicks when creating a context.
    if (ready && !release) sfx.click();
  };
}

export async function boot(canvas: HTMLCanvasElement) {
  installCrashHandlers();
  const q = new URLSearchParams(location.search);
  // island release: the mainland is closed (a future update). ?mainland=1 opens it for development only: in the dev
  // server, or a build made with VITE_MAINLAND_QUERY=1 (the mainland e2e and perf scripts); never for players.
  if (q.get('mainland') === '1' && (import.meta.env.DEV || import.meta.env.VITE_MAINLAND_QUERY === '1')) MAINLAND.open = true;
  const settings = loadSettings();
  applyTitleLook(settings);
  installIconDefs();
  void preloadLoadingBot();
  let title: Title | undefined;
  // Use the original Play gesture, before async loading consumes browser activation.
  const sfx = new Sfx();
  const titleAudio = new AbortController();
  const menuPause = new Pause();
  const mix = () => {
    menuPause.set('hidden', document.hidden);
    sfx.setMuted(!settings.sound);
    sfx.setMusic(settings.music);
    sfx.setVolumes(volumesFor(settings, menuPause));
  };
  const cue = titleCue(sfx);
  mix();
  for (const name of ['pointerdown', 'keydown', 'touchend', 'touchcancel'])
    window.addEventListener(name, cue, { capture: true, passive: true, signal: titleAudio.signal });
  document.addEventListener('visibilitychange', mix, { signal: titleAudio.signal });
  let starting = false;

  // #980: a new garden's intro. A test build can force it (`intro=1`) or leave it out (`intro=0`); a garden opened
  // straight from the URL (`?slot=N&new=1`, the tools' and tests' way in) has none unless it asks.
  const introQ = testHooks ? q.get('intro') : null;
  const start = async (slot: Slot, fresh: boolean, device: 'keys' | 'pad', realClock = false, intro?: boolean) => {
    if (starting || crashed()) return;
    starting = true;
    let loading: Loading | undefined;
    try {
      // Check before opening or replacing a slot. Leave the title GPU-free until Play.
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) {
        document.getElementById('boot')?.classList.add('gone');
        showCrashCard('start', { message: 'WebGL 2 unavailable', source: 'graphics', build: buildId(), at: new Date().toISOString(), saved: false, counts: {}, log: [] }, {
          title: 'Solarbloom needs WebGL 2',
          body: 'Turn on graphics acceleration in your browser and restart it, or try another browser. Your garden is untouched.',
          buttons: [{ label: 'Try again', run: () => location.reload(), primary: true }],
        });
        return;
      }
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      // Stability: one tab per garden (two would each overwrite the other's saves)
      const acquired = await holdSlot(slot);
      if (crashed()) return;
      if (!acquired) {
        starting = false;
        showSlotBusy();
        return;
      }
      loading = new Loading(!!settings.reducedMotion);
      await loading.show();
      if (crashed()) return; // never clear a slot after a terminal fault
      title?.destroy();
      title = undefined;
      await openGame(loading, slot, fresh, device, realClock, introQ === '1' ? fresh || undefined : introQ === '0' ? undefined : intro);
    } catch (err) {
      // Stability: a game that fails to start says so, instead of leaving the loading screen up
      console.error('[solarbloom] the game could not start:', err);
      document.getElementById('boot')?.classList.add('gone');
      if (loading) loading.el.hidden = true;
      crash(err, 'start', true);
    }
  };

  const openGame = async (loading: Loading, slot: Slot, fresh: boolean, device: 'keys' | 'pad', realClock: boolean, intro?: boolean) => {
    const saver = new SaveService(undefined, slot);
    if (fresh) saver.clear();
    const lr = await waitForStartup('garden save', saver.loadResultAsync());
    if (lr.layoutBlocked) {
      document.getElementById('boot')?.classList.add('gone');
      loading.el.hidden = true;
      showCrashCard('start', { message: '', source: 'save layout', build: buildId(), at: new Date().toISOString(), saved: false, counts: {}, log: [] }, {
        title: 'This garden needs a compatible map',
        body: 'Your save is unchanged. Open it with the version that saved it, or choose another garden.',
        buttons: [{ label: 'Return to title', run: () => (location.href = `${location.pathname}?title=1`), primary: true }],
      });
      return;
    }
    await waitForStartup('sketchbook', saver.loadSketches()); // Tide's pages, from IndexedDB (moving any from localStorage first)
    loading.progress({ models: 0, world: 0, view: 0, shaders: 0 });
    await waitForStartup('loading screen', frame().then(frame));
    if (crashed()) return;
    titleAudio.abort();
    const game = new Game(canvas, lr, { sfx, slot, device, realClock: fresh && realClock, intro });
    const markVisible = watchRuntime(game);
    if (testHooks) (window as unknown as { solarbloom: Game }).solarbloom = game;
    // Debug tools (Phase 4 E00.5) exist only on the dev server; production builds drop this branch.
    if (import.meta.env.DEV) void import('./DevTools').then((m) => m.installDevTools(game));
    document.getElementById('boot')?.classList.add('gone');
    // The game fades in only when the ground, models and textures round bloombot are ready.
    const watch = new StartupWatch();
    let steps = game.loadSteps();
    // RuntimeWatch owns the deadline during a device loss. Give startup a fresh
    // interval on restore even when the interruption began near its deadline.
    const check = () => watch.check(steps, performance.now(), document.hidden || game.pause.has('graphics'));
    // A hidden tab may receive no animation frames at all.
    document.addEventListener('visibilitychange', check);
    try {
      for (;;) {
        if (crashed()) return;
        steps = game.loadSteps();
        check();
        if (!game.pause.has('graphics')) {
          loading.progress(steps);
          if (loadComplete(steps)) break;
        }
        // Keep the watchdog ticking if the browser stops delivering animation frames.
        await new Promise<void>(resolve => {
          const id = requestAnimationFrame(() => {
            clearTimeout(timer);
            resolve();
          });
          const timer = setTimeout(() => {
            cancelAnimationFrame(id);
            resolve();
          }, 1000);
        });
      }
    } finally {
      document.removeEventListener('visibilitychange', check);
    }
    await loading.done(500);
    if (crashed()) return;
    game.shown();
    markVisible();
  };

  // a test hook: released builds always open on the title (release.ts)
  const slotQ = testHooks ? Number(q.get('slot')) : 0;
  if (slotQ >= 1 && slotQ <= SLOT_COUNT) return start(slotQ as Slot, q.has('new'), 'keys', q.get('clock') === 'real');

  // ───── the title, with the same Settings screen as the game ─────
  const store = new SaveService();
  let screen: SettingsScreen | undefined;
  let onBack: (() => void) | undefined;
  let keyWait: ((e: KeyboardEvent) => void) | undefined;
  const stopWait = () => {
    if (keyWait) window.removeEventListener('keydown', keyWait, true);
    keyWait = undefined;
    if (title) title.listener = undefined;
  };
  const padStyle = (): PadStyle => (settings.glyphs === 'ps' || settings.glyphs === 'deck' || settings.glyphs === 'xbox' ? settings.glyphs : desktopApi()?.deck ? 'deck' : 'xbox');
  title = new Title({
    slots: () => waitForStartup('garden list', store.slots()),
    start: (slot, fresh, device, realClock, intro) => void start(slot, fresh, device, realClock, intro),
    introSeen: () => {
      try {
        // (a test build that says how the intro goes is asked nothing)
        return introQ === null && localStorage.getItem(INTRO_SEEN_KEY) === '1';
      } catch {
        return false;
      }
    },
    rename: (slot, name) => void new SaveService(undefined, slot).rename(name),
    remove: (slot) => {
      new SaveService(undefined, slot).deleteSlot();
      // #photo-2: a deleted garden takes its photo album with it (as it takes Tide's sketches)
      void albumStore().clear(slot).catch(() => {});
    },
    quit: desktopApi()?.quit,
    reducedMotion: !!settings.reducedMotion,
    earlierVersion: (slot) => new SaveService(undefined, slot).fromEarlierVersion(),
    preferRealClock: () => !!settings.realClock,
    padStyle,
    settingsOpen: () => !!screen?.isOpen,
    closeSettings: () => screen?.close(),
    settingsTab: (dir) => {
      screen?.tab(dir);
      screen?.focusBody(); // #616: on the new tab's first setting
    },
    settings: (parent, back) => {
      onBack = back;
      const mig = migrateBindings(settings.keys || settings.pad ? { v: settings.bindingsV, keys: settings.keys, pad: settings.pad } : undefined);
      const bindings = new Bindings(mig.saved);
      screen ??= new SettingsScreen(parent, {
        settings,
        set: (k, v) => {
          (settings as unknown as Record<string, unknown>)[k] = v;
          persist(settings);
          mix();
          applyTitleLook(settings, title?.el);
          if (k === 'debug' || k === 'gfx') screen?.refresh();
        },
        rows: (tab) => settingsRows(tab, { inGame: false, debug: !!settings.debug }),
        controls: (body) =>
          new ControlsTable(body, {
            bindings,
            padStyle,
            glyphSetting: () => settings.glyphs ?? 'auto',
            listen: (kind, got) => {
              stopWait();
              const finish = (v: string | number | 'clear' | undefined) => {
                stopWait();
                got(v);
              };
              keyWait = (e) => {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (e.code === 'Escape') finish(undefined);
                else if (kind === 'key') finish(e.code === 'Backspace' ? 'clear' : e.code);
              };
              window.addEventListener('keydown', keyWait, true);
              if (kind === 'pad' && title) title.listener = (i) => finish(i === 9 ? undefined : i);
            },
            changed: () => {
              const s = bindings.save();
              Object.assign(settings, { keys: s.keys, pad: s.pad, bindingsV: s.v });
              persist(settings);
            },
          }).render(),
        onClose: () => {
          stopWait();
          onBack?.();
        },
      });
      screen.open('game');
    },
  });
  applyTitleLook(settings, title.el);
  if (!q.has('title')) await title.splash();
  document.getElementById('boot')?.classList.add('gone');
  await title.show();
}
