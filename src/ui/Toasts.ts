import { iconize } from './Icons';
import { $, esc, HudPart } from './HudPart';
import { calmToast } from './Pace';
import { MATERIALS } from '../data/salvage';
import type { MaterialId } from '../core/types';
import { MATERIAL_ICON_IDS, materialIcon, type MaterialIconId } from './MaterialIcons';

/** A toast's leading emoji (its picture), if it starts with one. */
const LEAD = /^\s*(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u;

/**
 * E22.5 (#342) / E23.11: toasts, bottom right above the shortcut dock: paper cards with a leaf badge
 * (docs/art/ui-sunlit-glass/Walk.dc.html). One at a time on the calm HUD; a toast with the same headline as the one
 * showing refreshes it instead of stacking. Material pick-ups merge: "+3 Copper" then "+3 Copper" shows "+6 Copper",
 * with the material's own mark in the badge.
 *
 * #662: each toast gets READ_SECS on screen before another may take its place. One that comes sooner waits its turn
 * (a park milestone, Bloombot growing and a new plot option used to wipe each other out in the same second).
 */
/**
 * How long a message needs on screen (player feedback: "hints disappear way too quickly"): a moment to notice it,
 * then about 200 words a minute. At least 5 seconds, at most 14; the "How long messages stay" setting scales it.
 */
export function readSecs(html: string): number {
  const words = html.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(14, Math.max(5, 2.5 + 0.3 * words));
}

export class Toasts extends HudPart {
  /** at most this many wait; past that the oldest is dropped */
  static readonly QUEUE_MAX = 4;
  /** #976: a scene can last a while; keep more of what came in meanwhile */
  static readonly QUEUE_MAX_HELD = 8;
  private queue: { head: string; run: () => void; pickup?: string; n?: number }[] = [];
  private held = false;
  /** the item showing now, so a scene can put it back in line */
  private current?: { head: string; run: () => void; pickup?: string; n?: number };
  private readUntil = 0;
  private drainTimer = 0;
  /** the clock (a test's own) */
  now = () => performance.now();

  /**
   * A toast. A toast with the same headline as one showing just refreshes it instead of stacking, so a burst of
   * area clears stays calm. A leading emoji becomes the badge's picture; gold toasts get a sun badge.
   */
  toast(html: string, kind: '' | 'gold' | 'cat' = '', secs = 3.2) {
    const box = $(this.root, '#toasts');
    // E19.4.2 / E22.10: the calm HUD drops number-heavy detail lines and the repeat count (numbers live in panels).
    html = calmToast(html);
    html = this.hud.words(html);
    // long enough to read, whatever the caller asked for (and longer with the setting)
    secs = Math.max(secs, readSecs(html)) * this.hud.messageScale;
    const head = html.split('<small>')[0].replace(/[×x]\d+|\d+/g, '#');
    for (const c of Array.from(box.children) as HTMLElement[]) {
      if (c.dataset.head !== head || c.style.opacity === '0') continue;
      clearTimeout(Number(c.dataset.timer));
      c.dataset.timer = String(this.fadeLater(c, secs));
      return;
    }
    const lead = LEAD.exec(html);
    const pic = lead ? iconize(lead[1]) : `<span class="sg-ic s ${kind === 'gold' ? 'i-spark' : kind === 'cat' ? 'i-heart' : 'i-sprout'}"></span>`;
    const body = lead ? html.slice(lead[0].length) : html;
    const inner = `<span class="sg-badge sm" aria-hidden="true">${pic}</span><span class="tb">${iconize(body)}</span>`;
    this.enqueue({ head, run: () => this.show(box, `toast sg-card ${kind}`, inner, head, secs) });
  }

  /** #662: what's waiting its turn, by headline (for tests). */
  waiting(): string[] {
    return this.queue.map((q) => q.head);
  }

  /**
   * #976: a conversation scene holds toasts. The one showing goes back to the front of the line (if it hadn't had
   * its time yet), new ones wait, and when the scene ends they show in the order they came.
   */
  hold(on: boolean) {
    if (on === this.held) return;
    this.held = on;
    if (on) {
      clearTimeout(this.drainTimer);
      const box = this.root.querySelector<HTMLElement>('#toasts');
      if (this.current && this.now() < this.readUntil) this.queue.unshift(this.current);
      this.current = undefined;
      this.readUntil = 0;
      if (box) while (box.firstElementChild) box.firstElementChild.remove();
      return;
    }
    const next = this.queue.shift();
    if (next) this.runItem(next);
    this.drainLater();
  }

  /** #976: true while a scene holds toasts back. */
  get holding(): boolean {
    return this.held;
  }

  /** Shows it now if the toast up has been read, else after it (the same headline waiting is replaced, not doubled). */
  private enqueue(item: { head: string; run: () => void; pickup?: string; n?: number }) {
    if (!this.held && !this.queue.length && this.now() >= this.readUntil) return this.runItem(item);
    const same = this.queue.findIndex((q) => q.head === item.head);
    if (same >= 0) this.queue[same] = item;
    else this.queue.push(item);
    const max = this.held ? Toasts.QUEUE_MAX_HELD : Toasts.QUEUE_MAX;
    while (this.queue.length > max) this.queue.shift();
    this.drainLater();
  }

  private runItem(item: { head: string; run: () => void; pickup?: string; n?: number }) {
    this.current = item;
    item.run();
  }

  private drainLater() {
    clearTimeout(this.drainTimer);
    if (!this.queue.length || this.held) return;
    this.drainTimer = window.setTimeout(() => {
      const next = this.queue.shift();
      if (next) this.runItem(next);
      this.drainLater();
    }, Math.max(0, this.readUntil - this.now()));
  }

  private show(box: HTMLElement, cls: string, inner: string, head: string, secs: number): HTMLElement {
    // the next message waits until this one has had its whole time: nothing is replaced before it can be read
    this.readUntil = this.now() + secs * 1000;
    while (box.children.length >= 1) box.firstElementChild!.remove();
    const el = document.createElement('div');
    el.dataset.head = head;
    el.className = cls;
    el.innerHTML = inner;
    box.appendChild(el);
    el.dataset.timer = String(this.fadeLater(el, secs));
    return el;
  }

  private fadeLater(el: HTMLElement, secs: number): number {
    return window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'scale(.96)'; // shrink in place: sliding would overlap the toast above
      setTimeout(() => el.remove(), 600);
    }, secs * 1000);
  }

  /** E22.5: a material picked up ("+3 Copper"); the same material again while it shows adds to it. */
  pickup(name: string, n: number, secs = 3.5) {
    secs *= this.hud.messageScale;
    const box = $(this.root, '#toasts');
    const cur = Array.from(box.children).find((c) => (c as HTMLElement).dataset.pickup === name && (c as HTMLElement).style.opacity !== '0') as HTMLElement | undefined;
    const total = (cur ? Number(cur.dataset.n ?? '0') : 0) + n;
    if (cur) {
      cur.dataset.n = String(total);
      $(cur, '.tb').textContent = `+${total} ${name}`;
      clearTimeout(Number(cur.dataset.timer));
      cur.dataset.timer = String(this.fadeLater(cur, secs));
      return;
    }
    // #662: the same material already waiting its turn just adds to it
    const queued = this.queue.find((q) => q.pickup === name);
    if (queued) {
      queued.n = (queued.n ?? 0) + n;
      return;
    }
    const id = (Object.keys(MATERIALS) as MaterialId[]).find((k) => MATERIALS[k].name === name);
    const mark = id && (MATERIAL_ICON_IDS as string[]).includes(id) ? materialIcon(id as MaterialIconId, 20) : `<span class="sg-ic s i-sprout"></span>`;
    const item: { head: string; run: () => void; pickup?: string; n?: number } = {
      head: `pickup:${name}`,
      pickup: name,
      n: total,
      run: () => {
        const el = this.show(box, 'toast sg-card pickup', `<span class="sg-badge sm" aria-hidden="true">${mark}</span><span class="tb">${esc(`+${item.n} ${name}`)}</span>`, `pickup:${name}`, secs);
        el.dataset.pickup = name;
        el.dataset.n = String(item.n);
      },
    };
    this.enqueue(item);
  }
}
