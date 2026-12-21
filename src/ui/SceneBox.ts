/**
 * Story #976: the conversation box. Lives inside the HUD root, so its text follows the UI scale. Shows the line
 * being said with the speaker's name, the replies to pick from, and what moves on and what skips (as the player's
 * own keys or buttons). A click anywhere moves on; a reply is clicked; Skip is a button. The rest of the HUD steps
 * back while it is up (`#hud.scene-on`, scene.css).
 */
import './scene.css';
import type { SceneView } from '../story/SceneRunner';
import type { Speaker } from '../story/SceneTypes';
import { esc } from './HudPart';
import { iconize } from './Icons';
import { splitPages } from '../story/ScenePages';

export interface SceneBoxHost {
  /** #982: the picture on a journal page (his drawing), as an image URL, if it has one */
  picture?(page: string): string | undefined;
  /** #982: is this journal page open on screen now? Then the page itself is the line: the box shows only its keys */
  pageOpen?(page: string): boolean;
  /** the speaker's name as the player knows it */
  name(speaker: Speaker): string;
  /** a control's key or button, as HTML (the glyph set in use) */
  glyph(a: 'interact' | 'cancel'): string;
  advance(): void;
  choose(i: number): void;
  focusOn(i: number): void;
  skip(): void;
}

export class SceneBox {
  readonly el: HTMLElement;
  private box: HTMLElement;
  /** when the box goes once the scene has ended (performance.now, ms) */
  private hideAt = 0;
  private nameEl: HTMLElement;
  private picEl: HTMLImageElement;
  private textEl: HTMLElement;
  private repliesEl: HTMLElement;
  private nextEl: HTMLElement;
  private skipEl: HTMLButtonElement;
  private key = '';
  private replyKey = '';
  private on = false;

  constructor(
    private root: HTMLElement,
    private host: SceneBoxHost,
  ) {
    const el = document.createElement('div');
    el.id = 'scene';
    el.hidden = true;
    el.innerHTML =
      '<div class="sc-bar t"></div><div class="sc-bar b"></div>' +
      '<div class="sc-box" role="dialog" aria-label="Conversation">' +
      '<div class="sc-name"></div><img class="sc-pic" alt="" hidden><p class="sc-text" aria-live="polite"></p>' +
      '<div class="sc-replies" role="listbox" aria-label="Your reply"></div>' +
      '<div class="sc-foot"><span class="sc-next"></span><button type="button" class="sc-skip"></button></div>' +
      '</div>';
    root.appendChild(el);
    this.el = el;
    this.box = el.querySelector('.sc-box')!;
    this.nameEl = el.querySelector('.sc-name')!;
    this.picEl = el.querySelector('.sc-pic')!;
    this.textEl = el.querySelector('.sc-text')!;
    this.repliesEl = el.querySelector('.sc-replies')!;
    this.nextEl = el.querySelector('.sc-next')!;
    this.skipEl = el.querySelector('.sc-skip')!;
    // a click anywhere on the scene moves on (not on a reply or Skip: they have their own)
    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.sc-skip, .sc-reply')) return;
      this.host.advance();
    });
    this.skipEl.addEventListener('click', () => this.host.skip());
    this.repliesEl.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.sc-reply');
      if (b) this.host.choose(Number(b.dataset.i));
    });
    this.repliesEl.addEventListener('pointermove', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.sc-reply');
      if (b) this.host.focusOn(Number(b.dataset.i));
    });
    // the scene layer keeps its clicks (the world under it never sees them)
    for (const t of ['pointerdown', 'mousedown', 'contextmenu', 'wheel'] as const) el.addEventListener(t, (e) => e.stopPropagation());
  }

  get shown(): boolean {
    return this.on;
  }

  /** whether a line has been said in the scene showing (the box keeps the last one, dimmed, while Bloombot acts) */
  private saidLine = false;

  /** The scene starts or ends: bars in, the HUD steps back (or the other way). */
  show(on: boolean, reducedMotion: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.el.classList.toggle('calm', reducedMotion);
    this.root.classList.toggle('scene-on', on);
    this.root.classList.toggle('scene-calm', on && reducedMotion);
    this.key = this.replyKey = '';
    // no line said yet in this scene: an act before the first line shows no box (never the last scene's words)
    this.saidLine = false;
    if (on) {
      this.el.hidden = false;
      this.el.classList.remove('in');
      this.box.classList.add('empty');
      void this.el.offsetWidth; // so the bars slide in
      this.el.classList.add('in');
    } else {
      this.el.classList.remove('in');
      const done = () => {
        if (!this.on) this.el.hidden = true;
      };
      // after the bars slide out: on the first frame past then (the browser's or the game's), or by the timer; a
      // page in the background throttles its timers, so a frame is the sure one
      this.hideAt = performance.now() + 400;
      if (reducedMotion) done();
      else {
        setTimeout(done, 400);
        // the browser's own frames, which come while the game is paused too (render is the game's)
        const frame = () => {
          if (this.on || this.el.hidden) return;
          if (performance.now() >= this.hideAt) this.el.hidden = true;
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }
    }
  }

  /**
   * #981: a line split into the pages it is read in: as many words as the box holds (three lines at the text size in
   * use), broken at the end of a sentence where it can be. Measured on the box itself, so it follows the UI scale.
   */
  pages(text: string): string[] {
    const keep = { cls: this.box.className, text: this.textEl.innerHTML };
    this.box.classList.remove('asking');
    const el = this.textEl;
    let laidOut = true;
    const fits = (s: string) => {
      el.textContent = s;
      if (!el.clientHeight) laidOut = false; // not on screen: nothing to measure with
      return !laidOut || el.scrollHeight <= el.clientHeight + 1;
    };
    const pages = splitPages(text, fits);
    this.box.className = keep.cls;
    this.textEl.innerHTML = keep.text;
    this.key = '';
    return laidOut ? pages : [text];
  }

  /**
   * The band of the screen the speakers can stand in, as fractions of its height from the top: under the top bar,
   * over the box at its tallest (a full page, or the scene's replies). Measured with the box laid out each way for a
   * moment, so it follows the UI scale and the screen's shape.
   */
  band(replies: string[][] = []): { top: number; bottom: number } {
    // (screen pixels: the canvas fills the window)
    const H = window.innerHeight || 1;
    const keep = { cls: this.box.className, name: this.nameEl.innerHTML, text: this.textEl.innerHTML, replies: this.repliesEl.innerHTML, hidden: this.repliesEl.hidden };
    this.box.classList.remove('asking', 'past');
    this.nameEl.textContent = 'Pylon';
    // a page as full as the box holds (#981: longer lines are read in pages, so the box never grows past this)
    this.textEl.textContent = 'Mm '.repeat(200);
    this.repliesEl.hidden = true;
    let top = this.box.getBoundingClientRect().top;
    this.textEl.textContent = 'M';
    this.box.classList.add('asking');
    this.repliesEl.hidden = false;
    for (const set of replies) {
      this.repliesEl.innerHTML = set.map((l, i) => `<button type="button" class="sc-reply"><span class="sc-n">${i + 1}</span>${esc(l)}</button>`).join('');
      top = Math.min(top, this.box.getBoundingClientRect().top);
    }
    this.box.className = keep.cls;
    this.nameEl.innerHTML = keep.name;
    this.textEl.innerHTML = keep.text;
    this.repliesEl.innerHTML = keep.replies;
    this.repliesEl.hidden = keep.hidden;
    this.replyKey = '';
    this.key = '';
    const bar = this.el.querySelector('.sc-bar.t')?.getBoundingClientRect().height ?? 0;
    return { top: Math.min(0.4, bar / H + 0.035), bottom: Math.max(0.35, top / H - 0.025) };
  }

  /** Per frame: draws what the runner shows (only what changed). */
  render(v: SceneView) {
    if (!this.on) {
      if (!this.el.hidden && performance.now() >= this.hideAt) this.el.hidden = true;
      return;
    }
    // (#980: narration has its own subtitles, ui/IntroScreen: no box)
    if (v.kind === 'none' || v.kind === 'framing' || v.kind === 'narration') {
      this.box.classList.add('empty');
      return;
    }
    this.box.classList.remove('empty');
    if (v.kind !== 'act') this.box.classList.remove('bare');
    this.skipEl.innerHTML = iconize(`${this.host.glyph('cancel')} Skip`);
    if (v.kind === 'line') {
      this.saidLine = true;
      this.box.classList.remove('past', 'asking');
      // #982: the maker is never seen: his words show as a page in his journal, headed by its title
      const page = v.speaker === 'maker';
      this.box.classList.toggle('page', page);
      this.box.classList.toggle('over-page', page && !!v.page && !!this.host.pageOpen?.(v.page));
      this.box.setAttribute('aria-label', page ? 'A page from the journal' : 'Conversation');
      const key = `${v.speaker}|${v.title ?? ''}|${v.text}|${v.shown}|${v.more}`;
      if (key !== this.key) {
        this.key = key;
        this.nameEl.innerHTML = page ? esc(v.title ?? this.host.name(v.speaker)) : `${esc(this.host.name(v.speaker))}${v.manner ? ` <i>(${esc(v.manner)})</i>` : ''}`;
        const pic = page && v.page ? this.host.picture?.(v.page) : undefined;
        if (pic && this.picEl.getAttribute('src') !== pic) this.picEl.src = pic;
        this.picEl.hidden = !pic;
        this.picEl.alt = pic ? 'His pencil drawing on the page' : '';
        // the whole line is laid out from the start (the rest kept invisible), so the box never jumps as it appears
        this.textEl.innerHTML = `${esc(v.text.slice(0, v.shown))}<span class="sc-rest" aria-hidden="true">${esc(v.text.slice(v.shown))}</span>`;
        this.textEl.setAttribute('aria-label', v.text);
      }
      // another page of this line follows: a small mark that there is more to read
      this.nextEl.innerHTML = v.done ? iconize(`${this.host.glyph('interact')} Next`) + (v.more ? '<span class="sc-more" aria-label="more">▼</span>' : '') : '';
      this.repliesEl.hidden = true;
      return;
    }
    if (v.kind === 'act') {
      // #982: a shot of a place (the whole basin, the causeway) is the beat: the box steps out of its way
      if (v.place || !this.saidLine) {
        this.box.classList.add('bare');
        this.box.classList.remove('asking', 'page', 'over-page');
        this.nextEl.innerHTML = '';
        this.repliesEl.hidden = true;
        return;
      }
      this.box.classList.remove('bare');
      // Bloombot has no words: the last line stays, dimmed, while it acts
      this.box.classList.add('past');
      this.box.classList.remove('asking', 'page', 'over-page');
      this.picEl.hidden = true;
      this.nextEl.innerHTML = '';
      this.repliesEl.hidden = true;
      return;
    }
    // a reply: the last line stays above the choices
    this.box.classList.remove('past', 'page', 'over-page');
    this.picEl.hidden = true;
    this.box.classList.add('asking');
    this.nextEl.innerHTML = iconize(`${this.host.glyph('interact')} Choose`);
    // built once per reply; moving the focus only moves the highlight (a rebuilt button under the pointer would drop
    // the click that is landing on it)
    const rk = v.choices.map((c) => c.label).join('|');
    if (rk !== this.replyKey) {
      this.replyKey = rk;
      this.repliesEl.innerHTML = v.choices
        .map((c, i) => `<button type="button" class="sc-reply" role="option" data-i="${i}"><span class="sc-n">${i + 1}</span>${esc(c.label)}</button>`)
        .join('');
    }
    this.repliesEl.querySelectorAll<HTMLElement>('.sc-reply').forEach((b, i) => {
      b.classList.toggle('focus', i === v.focus);
      b.setAttribute('aria-selected', String(i === v.focus));
    });
    this.repliesEl.hidden = false;
  }
}
