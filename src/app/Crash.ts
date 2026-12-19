import '../ui/confirm.css';
import '../ui/crash.css';
import { readGamepads } from './Gamepads';
import { appVersion } from '../ui/version';

/**
 * Stability (8 Dec 2026 review): what happens when something in the game throws.
 *
 * - FrameGuard runs each system of a frame on its own, so one that throws doesn't stop the rest (the world, the
 *   autosave). Each error is counted. A system that keeps throwing frame after frame has stopped the game for real:
 *   then the guard calls `onStuck`, which saves and shows the card.
 * - installCrashHandlers catches what escapes a frame (event handlers, timers, promises, the engine's own render).
 *   One stray error is kept in the report and play goes on; errors that keep coming show the card.
 * - The report (the error, the build, the recent game log) is written to localStorage, with a flag that says the
 *   session ended uncleanly, so it survives a reload and the next start can see it.
 * - The card: "Your garden is saved", with Copy report and Return to title. It works with a mouse, keys or a pad,
 *   and needs nothing from the game (which may be what broke).
 */

/** The last crash report (JSON), kept until the next one. */
export const CRASH_KEY = 'solarbloom.crash';
/** "running" while a game is open; cleared when it closes cleanly. Still "running" at the next start = unclean. */
export const SESSION_KEY = 'solarbloom.session';

/** The build: the version, plus the commit when the build knows it. */
declare const __BUILD_ID__: string;
export function buildId(): string {
  const commit = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : '';
  return commit ? `${appVersion()} (${commit})` : appVersion();
}

export interface CrashReport {
  /** what happened, in one line */
  message: string;
  stack?: string;
  /** which system or handler it came from */
  source: string;
  build: string;
  at: string;
  /** the save went through just before the card */
  saved: boolean;
  /** errors caught per system this session */
  counts: Record<string, number>;
  /** the newest game log lines */
  log: string[];
  userAgent?: string;
}

function local(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}

export function describe(err: unknown): { message: string; stack?: string } {
  // A rejection can be any value, including a null-prototype object or a throwing accessor.
  const message = safe(() => {
    if (err instanceof Error) return `${err.name}: ${err.message}`;
    return String(err && typeof err === 'object' && 'message' in err ? err.message : err);
  }, 'Unreadable error');
  const stack = safe(() => err instanceof Error ? err.stack : undefined, undefined);
  return typeof stack === 'string' ? { message, stack } : { message };
}

/** Writes a report, keeping it small (a full localStorage must not stop the save, which is written first). */
export function writeReport(r: CrashReport, store: Pick<Storage, 'setItem'> | undefined = local(), terminal = true) {
  const small = { ...r, stack: r.stack?.slice(0, 4000), log: r.log.slice(-60) };
  try {
    store?.setItem(CRASH_KEY, JSON.stringify(small));
  } catch {
    /* storage full: the report is still on the card */
  }
  // The seven-character marker can still replace 'running' when the report won't fit.
  if (terminal) safe(() => store?.setItem(SESSION_KEY, 'crashed'), undefined);
  // the desktop build also keeps it in its log file
  try {
    (globalThis as { solarbloomDesktop?: { log?: (s: string) => void } }).solarbloomDesktop?.log?.(`crash ${JSON.stringify(small)}`);
  } catch {
    /* older desktop build */
  }
}

export function readReport(store: Pick<Storage, 'getItem'> | undefined = local()): CrashReport | undefined {
  try {
    const raw = store?.getItem(CRASH_KEY);
    return raw ? (JSON.parse(raw) as CrashReport) : undefined;
  } catch {
    return undefined;
  }
}

/** Marks a game as open; returns whether the last one ended uncleanly (a crash, a killed tab, a power cut). */
export function beginSession(store: Pick<Storage, 'getItem' | 'setItem'> | undefined = local()): boolean {
  try {
    const was = store?.getItem(SESSION_KEY);
    store?.setItem(SESSION_KEY, 'running');
    return was === 'running' || was === 'crashed';
  } catch {
    return false;
  }
}

/** The game closed cleanly (quit, unload after a save). */
export function endSession(store: Pick<Storage, 'getItem' | 'removeItem'> | undefined = local()) {
  try {
    if (store?.getItem(SESSION_KEY) === 'running') store.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** The report as text, for Copy report. */
export function reportText(r: CrashReport): string {
  return [
    `Solarbloom ${r.build}`,
    `When: ${r.at}`,
    `What: ${r.message}`,
    `Where: ${r.source}`,
    `Saved: ${r.saved ? 'yes' : 'no'}`,
    Object.keys(r.counts).length ? `Errors caught: ${Object.entries(r.counts).map(([k, n]) => `${k} ×${n}`).join(', ')}` : '',
    r.userAgent ? `Browser: ${r.userAgent}` : '',
    r.stack ? `\n${r.stack}` : '',
    r.log.length ? `\nRecent game log:\n${r.log.join('\n')}` : '',
  ].filter(Boolean).join('\n');
}

export interface FrameGuardOptions {
  /** frames in a row one system may throw before the game counts as stopped */
  stuckFrames?: number;
  onStuck?: (system: string, err: unknown) => void;
  /** a first error from a system (logged; play goes on) */
  onError?: (system: string, err: unknown) => void;
}

/** Runs each system of a frame on its own and counts what throws (see the file's note). */
export class FrameGuard {
  /** errors per system this session */
  readonly counts: Record<string, number> = {};
  total = 0;
  last?: { system: string; err: unknown };
  /** frames in a row each system has thrown */
  private streak = new Map<string, number>();
  private failedThisFrame = new Map<string, unknown>();
  stuck = false;

  constructor(private opts: FrameGuardOptions = {}) {}

  /** Runs one system. True if it finished. */
  run(system: string, fn: () => void): boolean {
    try {
      fn();
      return true;
    } catch (err) {
      this.fail(system, err);
      return false;
    }
  }

  private fail(system: string, err: unknown) {
    const n = (this.counts[system] = (this.counts[system] ?? 0) + 1);
    this.total++;
    this.last = { system, err };
    this.failedThisFrame.set(system, err);
    // the first one in full, then every 300th (a frame-by-frame error must not flood the console)
    if (n === 1 || n % 300 === 0) {
      console.error(`[solarbloom] ${system} failed${n > 1 ? ` (${n} times)` : ''}:`, err);
      this.opts.onError?.(system, err);
    }
  }

  /** Call once at the end of every frame: a system that threw on every one of the last few frames is stuck. */
  endFrame() {
    for (const s of [...this.streak.keys()]) if (!this.failedThisFrame.has(s)) this.streak.delete(s);
    for (const [s, err] of this.failedThisFrame) {
      const n = (this.streak.get(s) ?? 0) + 1;
      this.streak.set(s, n);
      if (n >= (this.opts.stuckFrames ?? 30) && !this.stuck) {
        this.stuck = true;
        this.opts.onStuck?.(s, err);
      }
    }
    this.failedThisFrame.clear();
  }
}

export interface CrashHooks {
  /** saves the garden now; true if it was written */
  save: () => boolean;
  /** the newest game log lines */
  log: () => string[];
  counts: () => Record<string, number>;
  /** stops the world (the card stays over a still frame) */
  halt?: () => void;
}

/** Errors outside a frame that count as "keeps coming": this many within `windowMs` show the card. */
const BURST = { count: 3, windowMs: 10_000 };

let hooks: CrashHooks | undefined;
let installed = false;
let shown = false;
const recent: number[] = [];

/** The game in play hands over how to save and what to report (undefined when it closes). */
export function setCrashHooks(h: CrashHooks | undefined) {
  hooks = h;
}

/** Whether the card is up (the game stops saving over the save it just wrote). */
export function crashed() {
  return shown;
}

/**
 * The game has stopped: save, keep the report, show the card. `startFailed`: the game never started, so nothing was
 * saved and nothing in the save changed.
 */
export function crash(err: unknown, source: string, startFailed = false): CrashReport {
  const { message, stack } = describe(err);
  let saved = false;
  if (!shown) {
    try {
      hooks?.halt?.();
    } catch {
      /* the world may be what broke */
    }
    try {
      saved = !startFailed && !!hooks?.save();
    } catch {
      saved = false;
    }
  }
  let log: string[] = [];
  let counts: Record<string, number> = {};
  try {
    log = hooks?.log() ?? [];
    counts = hooks?.counts() ?? {};
  } catch {
    /* report what we have */
  }
  const report: CrashReport = {
    message,
    stack,
    source,
    build: buildId(),
    at: new Date().toISOString(),
    saved,
    counts,
    log,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
  };
  if (!shown) {
    writeReport(report);
    shown = true;
    if (typeof document !== 'undefined') showCrashCard(startFailed ? 'start' : saved ? 'saved' : 'unsaved', report);
  }
  return report;
}

/** Keeps a stray error in the report without stopping play (the next one in a burst stops it). */
function stray(err: unknown, source: string) {
  if (shown) return;
  const now = Date.now();
  recent.push(now);
  while (recent.length && now - recent[0] > BURST.windowMs) recent.shift();
  console.error(`[solarbloom] ${source}:`, err);
  if (recent.length >= BURST.count) {
    crash(err, source, !hooks);
    return;
  }
  reportRecovery(err, source);
}

/** Persist a recovered fault without showing a card. Later faults must never replace a terminal report. */
export function reportRecovery(err: unknown, source: string) {
  if (shown) return;
  const { message, stack } = describe(err);
  writeReport({
    message, stack, source, build: buildId(), at: new Date().toISOString(), saved: false,
    counts: safe(() => hooks?.counts() ?? {}, {}),
    log: safe(() => hooks?.log() ?? [], []),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
  }, local(), false);
}

function safe<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

/** Errors the game can't do anything about and that never stop play (a browser extension, a resize loop). */
function harmless(message: string) {
  return /ResizeObserver loop|Script error\.?$/.test(message);
}

/** Global `error` and `unhandledrejection` handlers (once per page). */
export function installCrashHandlers(target: Pick<Window, 'addEventListener'> = window) {
  if (installed) return;
  installed = true;
  target.addEventListener('error', (e: Event) => {
    const ev = e as ErrorEvent;
    // a failed image or script load fires `error` too, without an error object: not ours to stop the game for
    if (!(ev instanceof ErrorEvent) && !('error' in ev)) return;
    const err = ev.error ?? ev.message;
    if (harmless(describe(err).message)) return;
    stray(err, 'uncaught error');
  });
  target.addEventListener('unhandledrejection', (e: Event) => {
    const err = (e as PromiseRejectionEvent).reason;
    if (harmless(describe(err).message)) return;
    stray(err, 'unhandled promise');
  });
}


// ───────────────────────── the card ─────────────────────────

const WORDS = {
  saved: {
    title: 'Your garden is saved',
    body: 'Something went wrong and the game stopped. Your garden was saved just now, so you can go back to the title and carry on from here.',
  },
  unsaved: {
    title: 'Your garden is safe',
    body: 'Something went wrong and the game stopped before it could save. Your garden will open from its last save, a moment or two before this.',
  },
  start: {
    title: 'Solarbloom couldn’t start',
    body: 'Please try again from the title.',
  },
  note: 'Copy report puts a short note about what happened on your clipboard, if you’d like to send it to us.',
  copy: 'Copy report',
  copied: 'Copied',
  copyFailed: 'Select the text below and copy it',
  title: 'Return to title',
};

function toTitle() {
  location.href = `${location.pathname}?title=1`;
}

/** A calm card over the stopped game. `kind`: what happened to the save. */
export function showCrashCard(kind: 'saved' | 'unsaved' | 'start', report: CrashReport, opts: { title?: string; body?: string; buttons?: { label: string; run: () => void; primary?: boolean }[] } = {}) {
  document.querySelector('.cr-veil')?.remove();
  document.exitPointerLock?.();
  const w = WORDS[kind];
  const veil = document.createElement('div');
  veil.className = 'cf-veil cr-veil';
  veil.innerHTML =
    `<div class="cf cr" role="alertdialog" aria-modal="true" aria-labelledby="cr-title" aria-describedby="cr-body">` +
    `<div class="cf-badge cr-badge" aria-hidden="true"><i class="cr-leaf"></i></div>` +
    `<h2 class="cf-title" id="cr-title"></h2>` +
    `<p class="cf-body" id="cr-body"></p>` +
    `<div class="cf-choices"></div>` +
    `<p class="cr-note"></p>` +
    `<textarea class="cr-text" readonly hidden aria-label="Report"></textarea>` +
    `</div>`;
  veil.querySelector('#cr-title')!.textContent = opts.title ?? w.title;
  const detail = report.source === 'graphics' ? 'Your browser lost the graphics connection. '
    : kind === 'start' && report.message.includes('No startup progress') ? report.message.replace(/^Error: /, '') + '. ' : '';
  veil.querySelector('#cr-body')!.textContent = opts.body ?? detail + w.body;
  const text = reportText(report);
  const area = veil.querySelector<HTMLTextAreaElement>('.cr-text')!;
  area.value = text;
  const choices = veil.querySelector('.cf-choices')!;
  const buttons = opts.buttons ?? [
    { label: WORDS.title, run: toTitle, primary: true },
    {
      label: WORDS.copy,
      run: () => {
        const b = veil.querySelector<HTMLButtonElement>('[data-copy]')!;
        const done = (ok: boolean) => {
          b.textContent = ok ? WORDS.copied : WORDS.copyFailed;
          if (!ok) {
            area.hidden = false;
            area.select();
          }
        };
        try {
          void navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
        } catch {
          done(false);
        }
      },
    },
  ];
  for (const b of buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = b.primary ? 'cf-keep' : 'cr-copy';
    if (b.label === WORDS.copy) el.dataset.copy = '1';
    el.textContent = b.label;
    el.addEventListener('click', b.run);
    choices.appendChild(el);
  }
  veil.querySelector('.cr-note')!.textContent = opts.buttons ? '' : WORDS.note;
  document.body.appendChild(veil);
  const all = [...veil.querySelectorAll<HTMLButtonElement>('button')];
  all[0]?.focus();
  // keys: arrows and Tab move between the buttons; the card keeps focus while it is up
  veil.addEventListener('keydown', (e) => {
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
      all[(i + 1) % all.length].focus();
      e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      all[(i - 1 + all.length) % all.length].focus();
      e.preventDefault();
    }
    e.stopPropagation();
  }, true);
  padNav(veil, all);
  return veil;
}

/** A controller works the card on its own (the game's pad code may be what stopped): d-pad or stick moves, A presses. */
function padNav(veil: HTMLElement, all: HTMLButtonElement[]) {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  let was: boolean[] = [];
  let first = true;
  const tick = () => {
    if (!veil.isConnected) return;
    const p = readGamepads().find((g) => g?.connected);
    if (p) {
      const now = [p.buttons[0]?.pressed, p.buttons[12]?.pressed || (p.axes[1] ?? 0) < -0.6, p.buttons[13]?.pressed || (p.axes[1] ?? 0) > 0.6].map(Boolean);
      // a button already held when the card appeared doesn't press anything
      if (!first) {
        const i = Math.max(0, all.indexOf(document.activeElement as HTMLButtonElement));
        if (now[0] && !was[0]) all[i]?.click();
        if (now[1] && !was[1]) all[(i - 1 + all.length) % all.length].focus();
        if (now[2] && !was[2]) all[(i + 1) % all.length].focus();
      }
      was = now;
      first = false;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
