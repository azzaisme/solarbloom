import type { PhotoDir } from '../app/PhotoMode';
import { glyph, fillGlyphs } from './PanelShell';

/**
 * #857 (epic #843): which photo a photo frame shows, chosen as it is hung. The player's album (the good twelve,
 * then the small copies) as a grid of thumbnails, and a frame with no photo (it shows its own little painting of
 * the house). Choosing one hangs the frame; Back hangs nothing.
 *
 * A dialog like the picture card of Photo Mode: the arrow keys or the d-pad move between its buttons, Enter, Space
 * or A press the one in focus, and Esc or B goes back.
 */
export interface WallPhotoPickerHost {
  /** the album's pictures, best first: id and a URL an <img> can show */
  photos(): { id: string; url: string }[];
  /** hangs the frame with this photo (undefined: no photo). Resolves to why it couldn't, or undefined once hung. */
  choose(id: string | undefined): Promise<string | undefined>;
  /** the dialog closed (hung or not) */
  closed(): void;
}

export class WallPhotoPicker {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private busy = false;
  private error = '';
  open = false;

  constructor(private host: WallPhotoPickerHost) {
    this.el = document.createElement('div');
    this.el.id = 'wallPhoto';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Choose a photo for the frame');
    this.el.innerHTML = '<div class="wp-card panel"><div class="wp-body"></div></div>';
    document.body.appendChild(this.el);
    this.body = this.el.querySelector('.wp-body')!;
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (b && !b.disabled) this.act(b.dataset.wp ?? '', b.dataset.id);
    });
  }

  show() {
    this.busy = false;
    this.error = '';
    this.open = true;
    this.el.classList.add('on');
    this.render();
    // the click that hung the frame lands after the picker opens and takes the focus with it: take it back
    requestAnimationFrame(() => {
      if (this.open && !this.body.contains(document.activeElement)) this.focusFirst();
    });
  }

  /** The first photo (or, with none, the button to hang the painting). */
  private focusFirst() {
    (this.body.querySelector<HTMLElement>('.wp-grid button:not(:disabled)') ?? this.body.querySelector<HTMLElement>('.primary:not(:disabled)'))?.focus({ focusVisible: true } as FocusOptions);
  }

  private close() {
    if (!this.open) return;
    this.open = false;
    this.el.classList.remove('on');
    this.body.replaceChildren();
    this.host.closed();
  }

  private render() {
    const photos = this.host.photos();
    const msg = this.error || (photos.length ? 'Which photo goes in the frame?' : 'You haven’t kept any photos yet. Take one in Photo Mode, or hang the frame with its little painting for now.');
    const grid = photos.length
      ? `<div class="wp-grid">${photos.map((p, i) => `<button data-wp="photo" data-id="${p.id}" aria-label="Photo ${i + 1}"><img src="${p.url}" alt=""></button>`).join('')}</div>`
      : '';
    this.body.innerHTML =
      `<p class="wp-msg" role="status">${msg}</p>${grid}` +
      `<div class="wp-row"><button class="pn-btn${photos.length ? '' : ' primary'}" data-wp="none">No photo, just the painting</button><button class="pn-btn" data-wp="back">Back${glyph('cancel')}</button></div>`;
    fillGlyphs(this.body);
    for (const b of this.buttons()) b.disabled ||= this.busy;
    this.focusFirst();
  }

  private buttons(): HTMLButtonElement[] {
    return [...this.body.querySelectorAll<HTMLButtonElement>('button')];
  }

  private act(what: string, id?: string) {
    if (this.busy) return;
    if (what === 'back') return this.close();
    if (what !== 'photo' && what !== 'none') return;
    this.busy = true;
    this.error = '';
    this.render();
    void this.host.choose(what === 'photo' ? id : undefined).then((why) => {
      this.busy = false;
      if (!why) return this.close();
      this.error = why;
      this.render();
    });
  }

  /** The arrow keys or the d-pad: to the next button (in the grid, up and down move a row). */
  nav(dir: PhotoDir) {
    const all = this.buttons().filter((b) => !b.disabled);
    if (!all.length) return;
    // nothing in focus: as if the first button were (it is the one Enter would press)
    const at = Math.max(0, all.indexOf(document.activeElement as HTMLButtonElement));
    const grid = this.body.querySelector('.wp-grid');
    const cols = grid ? Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length) : 1;
    const inGrid = at >= 0 && !!all[at].closest('.wp-grid');
    const step = dir === 'left' ? -1 : dir === 'right' ? 1 : (dir === 'up' ? -1 : 1) * (inGrid ? cols : 1);
    all[Math.min(all.length - 1, Math.max(0, at + step))].focus({ focusVisible: true } as FocusOptions);
  }

  /** Enter, Space or A: the button in focus (the first one when none is). */
  press() {
    const f = document.activeElement as HTMLElement | null;
    const b = f && this.body.contains(f) ? (f as HTMLButtonElement) : this.buttons().find((x) => !x.disabled);
    b?.click();
  }

  /** Esc or B: back, hanging nothing. */
  back() {
    this.act('back');
  }
}
