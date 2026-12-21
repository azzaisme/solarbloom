/**
 * Story #980: what the intro puts on screen over the game: the painted panels (or their holding cards), the maker's
 * words as subtitles, and the hold-to-skip pill. Lives inside the HUD root, so the words follow the UI scale.
 *
 * A panel is a slot (story/IntroArt): five depth layers that drift against each other as he speaks, or one flat
 * picture, or, until the painting is in, a holding card: a dark warm frame with a soft glow and nothing to read.
 * Panels cross-fade; the last one dissolves into the real game. With reduced motion nothing drifts and every change
 * is a cut.
 */
import './intro.css';
import type { SceneView } from '../story/SceneRunner';
import { panelArt, type PanelArt } from '../story/IntroArt';
import { INTRO_PANELS } from '../data/introPanels';
import { splitSubtitles } from '../story/SpeechTiming';
import { esc } from './HudPart';

export interface IntroScreenHost {
  /** a click on the screen: on to the next line */
  advance(): void;
  /** the pointer went down on the screen (a held press skips the intro) and came up again */
  press(down: boolean): void;
  /** the art for a panel (left out: this build's own, story/IntroArt) */
  art?(n: number): PanelArt | undefined;
}

/** What the skip pill says, by what the player is holding. */
export const SKIP_WORDS = { keys: 'Hold any key to skip', pad: 'Hold any button to skip' };
/** A subtitle fits when it is no longer than this many letters and nothing can be measured (the screen isn't laid out). */
const SUBTITLE_LETTERS = 84;

export class IntroScreen {
  readonly el: HTMLElement;
  private slots: HTMLElement[];
  private subEl: HTMLElement;
  private skipEl: HTMLButtonElement;
  private skipText: HTMLElement;
  /** the slot showing now (0 or 1), and the panel in each */
  private front = 0;
  private inSlot: (number | undefined)[] = [undefined, undefined];
  private panel?: number;
  private sub = '';
  private on = false;
  private calm = false;
  private hideAt = 0;

  constructor(
    root: HTMLElement,
    private host: IntroScreenHost,
  ) {
    const el = document.createElement('div');
    el.id = 'intro';
    el.hidden = true;
    el.innerHTML =
      '<div class="in-art"></div><div class="in-art"></div>' +
      '<div class="in-sub"><p aria-live="polite"></p></div>' +
      '<button type="button" class="in-skip"><i class="in-fill"></i><span></span></button>';
    root.appendChild(el);
    this.el = el;
    this.slots = [...el.querySelectorAll<HTMLElement>('.in-art')];
    this.subEl = el.querySelector('.in-sub p')!;
    this.skipEl = el.querySelector('.in-skip')!;
    this.skipText = this.skipEl.querySelector('span')!;
    this.words('keys');
    // a click moves on; a press held anywhere (the pill too) skips
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.in-skip')) return;
      this.host.advance();
    });
    el.addEventListener('pointerdown', () => this.host.press(true));
    for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(t, () => this.host.press(false));
    // the intro keeps its clicks (the world under it never sees them)
    for (const t of ['pointerdown', 'mousedown', 'contextmenu', 'wheel'] as const) el.addEventListener(t, (e) => e.stopPropagation());
  }

  get shown(): boolean {
    return this.on;
  }
  /** the panel on screen now (undefined: none, the world shows) */
  get panelShown(): number | undefined {
    return this.panel;
  }
  /** is the panel on screen its painting (true) or its holding card (false)? */
  painted(n: number): boolean {
    return !!this.art(n);
  }

  private art(n: number): PanelArt | undefined {
    return this.host.art ? this.host.art(n) : panelArt(n);
  }

  /** The words on the skip pill, for the device in the player's hands. */
  words(device: 'keys' | 'pad') {
    const w = SKIP_WORDS[device];
    if (this.skipText.textContent !== w) this.skipText.textContent = w;
  }

  /**
   * The intro is on (from before its first panel, so the world never shows first) or over. `dark`: straight to a
   * dark screen (the first panel's card), no fade: the loading screen is still fading out over it.
   */
  show(on: boolean, calm: boolean, dark = false) {
    this.calm = calm;
    this.el.classList.toggle('calm', calm);
    if (on === this.on) return;
    this.on = on;
    if (on) {
      this.el.hidden = false;
      this.hideAt = 0;
      this.setSub('');
      this.hold(0);
      if (dark) this.setPanel(1, true);
    } else {
      this.setPanel(undefined, calm);
      this.setSub('');
      this.hold(0);
      // gone once the last panel has faded
      this.hideAt = performance.now() + (calm ? 0 : 1700);
    }
  }

  /** Fetches a panel's pictures ahead of its turn. */
  preload(n: number) {
    for (const l of this.art(n)?.layers ?? []) new Image().src = l.url;
  }

  private fill(slot: HTMLElement, n: number) {
    const art = this.art(n);
    slot.dataset.panel = String(n);
    slot.dataset.art = art ? (art.layered ? 'layers' : 'flat') : 'card';
    slot.innerHTML = art ? art.layers.map((l) => `<img class="in-layer" alt="" decoding="async" src="${esc(l.url)}" style="--d:${l.depth}">`).join('') : '<div class="in-card"></div>';
  }

  /** Cross-fades to a panel, or (undefined) fades the panel away so the world shows. `cut`: at once. */
  private setPanel(n: number | undefined, cut = false) {
    if (n === this.panel) return;
    this.panel = n;
    // the subtitles go where the panel has room for them (data/introPanels `subtitles`)
    this.el.dataset.subs = INTRO_PANELS.find((p) => p.scriptPanel === n)?.subtitles ?? 'bottom';
    const from = this.slots[this.front];
    if (n === undefined) {
      from.classList.toggle('leaving', !cut);
      this.snap(from, cut, () => from.classList.remove('on'));
      this.el.classList.remove('has-panel');
      return;
    }
    const to = this.slots[1 - this.front];
    this.front = 1 - this.front;
    this.inSlot[this.front] = n;
    this.fill(to, n);
    to.classList.remove('leaving');
    to.style.setProperty('--p', '0');
    // the new one comes up over the old, which goes once it is covered
    to.style.zIndex = '1';
    from.style.zIndex = '0';
    this.snap(to, cut, () => to.classList.add('on'));
    this.snap(from, true, () => {});
    const old = from;
    const done = () => {
      if (this.slots[this.front] !== old) old.classList.remove('on');
    };
    if (cut || this.calm) done();
    else setTimeout(done, 1150);
    this.el.classList.add('has-panel');
    this.preload(n + 1);
  }

  /** Makes a class change with or without its fade. */
  private snap(el: HTMLElement, cut: boolean, change: () => void) {
    if (!cut) return change();
    el.style.transition = 'none';
    change();
    void el.offsetWidth;
    el.style.transition = '';
  }

  private setSub(text: string) {
    if (text === this.sub) return;
    this.sub = text;
    this.subEl.textContent = text;
  }

  /** How much of the hold to skip is done (0 to 1). */
  hold(k: number) {
    this.skipEl.style.setProperty('--hold', String(Math.max(0, Math.min(1, k))));
    this.skipEl.classList.toggle('holding', k > 0);
  }

  /**
   * A narrated line as the subtitles it is read in: two lines of the subtitle strip at the text size in use (measured
   * on the strip itself, so it follows the UI scale and the screen's width), broken at sentences and commas.
   */
  subtitles(text: string): string[] {
    const el = this.subEl;
    const keep = el.textContent ?? '';
    let laidOut = el.clientWidth > 0 || !this.el.hidden;
    const fits = (s: string) => {
      el.textContent = s;
      if (!el.clientHeight) laidOut = false;
      if (!laidOut) return s.length <= SUBTITLE_LETTERS;
      return el.scrollHeight <= el.clientHeight + 1;
    };
    const parts = splitSubtitles(text, fits);
    el.textContent = keep;
    return parts;
  }

  /** Per frame while the intro is on: the subtitle and the panel the runner shows now. */
  render(v: SceneView) {
    if (!this.on) {
      if (!this.el.hidden && performance.now() >= this.hideAt) {
        this.el.hidden = true;
        for (const s of this.slots) s.innerHTML = '';
        this.inSlot = [undefined, undefined];
      }
      return;
    }
    if (v.kind === 'narration') {
      this.setSub(v.text);
      this.setPanel(v.panel, this.calm);
      if (v.panel !== undefined && !this.calm) this.slots[this.front].style.setProperty('--p', v.progress.toFixed(4));
      return;
    }
    // a beat with no words (the boat coming in, Bloombot waking): the picture is the world's
    this.setSub('');
    if (v.kind === 'act' || v.kind === 'line' || v.kind === 'reply') this.setPanel(undefined, this.calm);
  }
}
