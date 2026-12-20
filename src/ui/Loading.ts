import { lotusSvg } from '../rendering/Emblem';
import { ACTION, type Action, Bindings, keyLabel, migrateBindings } from '../app/Bindings';
import { parseSettings, SETTINGS_KEY } from '../app/Settings';
import { padName } from './Glyphs';
import { fillKeys, TIPS } from './words';

/**
 * Text pass: a tip's "{pulse}" as the player's own key (or pad button, when the button pictures are set to a pad),
 * read from the saved settings: the loading screen comes up before the game and its bindings exist.
 */
function tipKeys(tip: string): string {
  let b = new Bindings();
  let pad: 'xbox' | 'ps' | 'deck' | undefined;
  try {
    const s = parseSettings(localStorage.getItem(SETTINGS_KEY));
    b = new Bindings(migrateBindings(s.keys || s.pad ? { v: s.bindingsV, keys: s.keys, pad: s.pad } : undefined).saved);
    if (s.glyphs === 'xbox' || s.glyphs === 'ps' || s.glyphs === 'deck') pad = s.glyphs;
  } catch {
    /* no storage: the default keys */
  }
  const key = (a: Action) => (pad ? padName(pad, b.pad[a]) : keyLabel(b.keys[a][0] ?? '')) || 'its key';
  return fillKeys(tip, (a) => key(a as Action), (a) => a in ACTION);
}

/**
 * E22.12 (#350): the loading screen. A still of the dead island from the sea (a capture from the game), Bloombot waddling to and fro (frames rendered from
 * the real model; standing still with reduced motion), a progress bar fed by real steps, and one plain tip. E23.11:
 * Sunlit Glass, the step, the leaf bar and the tip on one paper card with bloombot walking along the top of it. It covers start-up,
 * loading a slot, a new game and quitting to the title, and fades only when the first view is complete (the
 * ground, models and textures round bloombot), never sooner than 0.5 s after it appeared.
 */
export interface LoadSteps {
  /** the hand-built models (0..1) */
  models: number;
  /** the world generated and the game built */
  world: number;
  /** the first view's chunks and textures (0..1) */
  view: number;
  /** a few frames drawn with everything in place (shaders warmed) */
  shaders: number;
}

/**
 * #960: each step's share of the bar is its share of the time a load takes, as measured (tests/e2e/load-perf.mjs, a
 * new game in Chromium on the GPU, 4 Dec 2026, three cold and three warm loads): the page and the world built 10-13%,
 * the models 40-46%, the ground round Bloombot 25-28%, the shaders 18-19%. The shader step used to get a tenth.
 */
export const WEIGHTS: LoadSteps = { models: 0.4, world: 0.12, view: 0.28, shaders: 0.2 };
const LINES: [keyof LoadSteps, string][] = [
  ['models', 'Unpacking the island'],
  ['world', 'Laying out the park and the paths'],
  ['view', 'Waking the ground around Bloombot'],
  ['shaders', 'Letting the light settle'],
];

/** The bar's fill (0..1) for a set of steps. */
export function loadFraction(s: LoadSteps): number {
  let f = 0;
  for (const [key] of LINES) {
    if (Number.isFinite(s[key])) f += WEIGHTS[key] * Math.max(0, Math.min(1, s[key]));
  }
  return f;
}

/** The last percent is reserved for actual readiness, even when weighted progress rounds up. */
export function loadComplete(s: LoadSteps): boolean {
  return LINES.every(([key]) => Number.isFinite(s[key]) && s[key] >= 1);
}

/** The step under way, in words. */
export function loadLine(s: LoadSteps): string {
  return LINES[loadStepIndex(s)][1];
}

/** Which of the steps is under way (the first not yet done; the last once all are). */
function loadStepIndex(s: LoadSteps): number {
  const i = LINES.findIndex(([k]) => !Number.isFinite(s[k]) || s[k] < 1);
  return i < 0 ? LINES.length - 1 : i;
}

/**
 * What the bar shows: it only ever moves forward. A step can slip back while loading (the ground round bloombot
 * wakes in rings, and a new ring adds chunks still to build), and the bar used to follow it down, from 73% to 66%
 * on a cold start. The fill and the line keep the furthest point reached.
 */
export class LoadProgress {
  private best = 0;
  private step = 0;

  update(s: LoadSteps): { pct: number; line: string } {
    this.best = Math.max(this.best, loadComplete(s) ? 100 : Math.min(99, Math.round(loadFraction(s) * 100)));
    this.step = Math.max(this.step, loadStepIndex(s));
    return { pct: this.best, line: LINES[this.step][1] };
  }
}

/** Bloombot's frames, rendered from the real model (tools/bot-sprite/make.mjs): one walk cycle, and a turn to face us. */
const WALK_URL = new URL('./loading/bot-walk.webp', import.meta.url).href;
const TURN_URL = new URL('./loading/bot-turn.webp', import.meta.url).href;

/** Decode the frame strips ahead of time and reuse the decoded image elements on the first visible frame. */
let botFrames: Promise<HTMLImageElement[]> | undefined;
export function preloadLoadingBot(): Promise<HTMLImageElement[]> {
  return (botFrames ??= Promise.all([
    loadBotStrip(WALK_URL, 'ld-walk'),
    loadBotStrip(TURN_URL, 'ld-turn'),
  ]).then((frames) => frames.filter((frame): frame is HTMLImageElement => frame !== undefined)));
}

async function loadBotStrip(url: string, className: string): Promise<HTMLImageElement | undefined> {
  const image = new Image();
  image.className = className;
  image.alt = '';
  image.draggable = false;
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

const BLOOMBOT = '<div class="ld-walker" aria-hidden="true"><div class="ld-flip"><div class="ld-frame"></div></div></div>';

export class Loading {
  readonly el: HTMLElement;
  private bar: HTMLElement;
  private line: HTMLElement;
  private shownAt = 0;
  private meter = new LoadProgress();

  constructor(reducedMotion = false, tip = TIPS[Math.floor(Math.random() * TIPS.length)]) {
    this.el = document.getElementById('loading') ?? document.createElement('div');
    this.el.id = 'loading';
    this.el.hidden = true;
    this.el.className = `loading${reducedMotion ? ' still' : ''}`;
    this.el.setAttribute('role', 'status');
    this.el.innerHTML =
      `<div class="ld-art" aria-hidden="true"></div>` +
      `<div class="ld-foot">` +
      BLOOMBOT +
      `<div class="ld-head"><div class="t-badge logo" aria-hidden="true">${lotusSvg()}</div><p class="ld-line">Unpacking the island</p></div>` +
      `<div class="ld-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>` +
      `<p class="ld-tip"><b>Tip</b>${tipKeys(tip).replace(/[&<>"]/g, '')}</p></div>`;
    if (!this.el.parentElement) document.body.appendChild(this.el);
    this.bar = this.el.querySelector<HTMLElement>('.ld-bar')!;
    this.line = this.el.querySelector<HTMLElement>('.ld-line')!;
  }

  async show() {
    // Decoration must never block opening a save or returning to the title.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frames = await Promise.race([
      preloadLoadingBot(),
      new Promise<HTMLImageElement[]>(resolve => { timer = setTimeout(() => resolve([]), 500); }),
    ]);
    clearTimeout(timer);
    this.el.querySelector('.ld-frame')!.replaceChildren(...frames);
    if (frames.length < 2) this.el.classList.add('still');
    this.shownAt = performance.now();
    this.el.hidden = false;
    this.el.classList.remove('gone');
    document.body.classList.add('loading-on');
  }

  progress(s: LoadSteps) {
    const { pct, line: l } = this.meter.update(s);
    (this.bar.firstElementChild as HTMLElement).style.width = `${pct}%`;
    this.bar.setAttribute('aria-valuenow', String(pct));
    if (this.line.textContent !== l) this.line.textContent = l;
  }

  /** Fades out (after at least `minMs` on screen), then hides. */
  async done(minMs = 500) {
    const wait = Math.max(0, minMs - (performance.now() - this.shownAt));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    this.el.classList.add('gone');
    document.body.classList.remove('loading-on');
    await new Promise((r) => setTimeout(r, 450));
    this.el.hidden = true;
  }
}
