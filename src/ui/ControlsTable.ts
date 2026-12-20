import { ACTION, ACTIONS, type Action, type Bindings, type BindResult, GROUPS, keyLabel } from '../app/Bindings';
import { GLYPH_SETTINGS, type GlyphSetting, keyGlyph, padGlyph, padName, type PadStyle } from './Glyphs';
import { type BarItem, fillGlyphs, glyph, icon, setBar } from './PanelShell';
import { stepperHtml } from './Stepper';

/**
 * E22.4 (#341): Settings › Controls. Two columns, keyboard and mouse, and gamepad, with every action listed in
 * groups (Move and look, Act, Build, Menus). Choose a cell, then press the new key, mouse button, wheel or pad
 * button. If another action has it, the row asks "Swap with Sprint?" (Swap, or Cancel). Esc and the pad's Menu
 * button can't be moved or unbound. Each column has its own "Reset to defaults". It works with the keyboard alone
 * (Tab, arrows, Enter; Esc cancels a wait; Backspace clears a keyboard cell) and the pad alone (the d-pad's focus
 * ring and A; Menu cancels a wait).
 *
 * E23.11 (Sunlit Glass): the table sits in the Settings sheet; while it waits, a banner above the action bar says
 * what to press ("Press a key for Interact…", "Esc cancels"), and the bar names the buttons for that moment.
 */
export type Kind = 'key' | 'pad';

export interface ControlsHost {
  bindings: Bindings;
  /** the pad family the gamepad column draws (the one in use, or the setting) */
  padStyle(): PadStyle;
  glyphSetting(): GlyphSetting;
  /** waits for the next input of a kind; `undefined` means cancelled; 'clear' means unbind (Backspace) */
  listen(kind: Kind, done: (input: string | number | 'clear' | undefined) => void): void;
  /** the bindings changed: save them and redraw what shows them */
  changed(): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** What the rebinding screen says about a refused or clashing bind. */
export function bindMessage(r: BindResult, action: Action): string {
  if (r.ok) return r.swapped ? `${ACTION[action].label} and ${ACTION[r.swapped].label} swapped` : `${ACTION[action].label} changed`;
  if (r.reason === 'locked') return r.other ? `That one already does ${ACTION[r.other].label}, and that can't be moved` : `${ACTION[action].label} can't be changed`;
  if (r.reason === 'clash') return `Swap with ${ACTION[r.other!].label}?`;
  return 'That key or button can’t be used for this one. Try another.';
}

export class ControlsTable {
  private pending?: { action: Action; kind: Kind; input: string | number; other: Action };
  private note = '';

  constructor(
    private body: HTMLElement,
    private host: ControlsHost,
  ) {}

  render(focusId?: string) {
    const b = this.host.bindings;
    const style = this.host.padStyle();
    const list = ACTIONS;
    const cell = (a: (typeof ACTIONS)[number], kind: Kind) => {
      const can = kind === 'key' ? a.keys : a.pad;
      const locked = b.locked(a.id, kind);
      const id = `ctl-${a.id}-${kind}`;
      if (!can) return `<span class="ctl-none" aria-hidden="true">${kind === 'pad' ? 'Stick' : '—'}</span>`;
      const inputs = kind === 'key' ? b.keys[a.id] : b.pad[a.id] === undefined ? [] : [b.pad[a.id]!];
      const glyphs = inputs.map((x) => (kind === 'key' ? keyGlyph(x as string) : padGlyph(style, x as number))).join('');
      const names = inputs.map((x) => (kind === 'key' ? keyLabel(x as string) : padName(style, x as number))).join(' or ') || 'not set';
      const label = `${a.label}, ${kind === 'key' ? 'keyboard and mouse' : 'gamepad'}: ${names}${locked ? ', fixed' : ''}`;
      return `<button class="ctl-key" id="${id}" data-act="${a.id}" data-kind="${kind}" ${locked ? 'aria-disabled="true" data-locked="1"' : ''} aria-label="${esc(label)}">${glyphs || '<span class="ctl-unset">Not set</span>'}</button>`;
    };
    const p = this.pending;
    const ask = p
      ? `<div class="ctl-ask" role="alertdialog" aria-labelledby="ctlAskText"><span id="ctlAskText">${esc(`Swap with ${ACTION[p.other].label}?`)}</span><button class="pn-btn primary" id="ctlSwap">Swap</button><button class="pn-btn" id="ctlCancel">Cancel</button></div>`
      : '';
    const gs = this.host.glyphSetting();
    this.listening(undefined);
    this.body.innerHTML =
      `<div class="ctl-top"><p class="ctl-help">Choose a control, then press its new key or button. Press Esc (Menu on a gamepad) to stop, or Backspace to take a key off.</p>` +
      `<div class="ctl-glyphs" data-ring-host><span id="set-glyphs-l">Button pictures</span>${stepperHtml({ id: 'set-glyphs', label: 'Button pictures', options: GLYPH_SETTINGS, value: gs, attrs: 'data-key="glyphs" aria-labelledby="set-glyphs-l"' })}</div></div>` +
      `<p class="ctl-note" role="status" aria-live="polite">${esc(this.note)}</p>${ask}` +
      `<div class="ctl-table" role="table" aria-label="Controls"><div class="ctl-row ctl-headrow" role="row"><span role="columnheader">Action</span><span role="columnheader">Keyboard and mouse</span><span role="columnheader">Gamepad</span></div>` +
      GROUPS.map((g) => {
        const rows = list.filter((a) => a.group === g.id);
        return `<h3 class="set-h" role="row"><span role="rowheader">${g.label}</span></h3>${rows.map((a) => `<div class="ctl-row" role="row"><span role="rowheader">${esc(a.label)}</span><span role="cell">${cell(a, 'key')}</span><span role="cell">${cell(a, 'pad')}</span></div>`).join('')}`;
      }).join('') +
      `</div><div class="ctl-resets"><button class="pn-btn" id="ctlResetKeys">Reset keyboard and mouse to defaults</button><button class="pn-btn" id="ctlResetPad">Reset gamepad to defaults</button></div>`;
    this.body.querySelectorAll<HTMLButtonElement>('.ctl-key').forEach((btn) => btn.addEventListener('click', () => this.choose(btn)));
    this.body.querySelector('#ctlResetKeys')!.addEventListener('click', () => this.askReset('keys'));
    this.body.querySelector('#ctlResetPad')!.addEventListener('click', () => this.askReset('pad'));
    this.body.querySelector('#ctlSwap')?.addEventListener('click', () => this.answer(true));
    this.body.querySelector('#ctlCancel')?.addEventListener('click', () => this.answer(false));
    const f = focusId ? this.body.querySelector<HTMLElement>(`#${focusId}`) : p ? this.body.querySelector<HTMLElement>('#ctlSwap') : undefined;
    f?.focus({ focusVisible: true } as FocusOptions);
  }

  private choose(btn: HTMLButtonElement) {
    const action = btn.dataset.act as Action;
    const kind = btn.dataset.kind as Kind;
    if (btn.dataset.locked) {
      this.note = bindMessage({ ok: false, reason: 'locked' }, action);
      return this.render(btn.id);
    }
    btn.classList.add('listening');
    btn.innerHTML = `<span class="ctl-wait">${kind === 'key' ? 'Press a key' : 'Press a button'}</span>`;
    this.listening(action, kind);
    this.host.listen(kind, (input) => {
      if (input === undefined) {
        this.note = '';
        return this.render(btn.id);
      }
      const b = this.host.bindings;
      const r = input === 'clear' ? b.unbind(action, kind) : kind === 'key' ? b.bindKey(action, input as string) : b.bindButton(action, input as number);
      if (!r.ok && r.reason === 'clash') {
        this.pending = { action, kind, input: input as string | number, other: r.other! };
        this.note = '';
        return this.render();
      }
      this.note = input === 'clear' && r.ok ? `${ACTION[action].label} cleared` : bindMessage(r, action);
      if (r.ok) this.host.changed();
      this.render(btn.id);
    });
  }

  /**
   * The banner above the action bar while a cell waits for its new input, and the bar for that moment (or, with
   * no action, the table's own bar: Enter / A changes the cell in focus).
   */
  private listening(action: Action | undefined, kind?: Kind) {
    const sheet = this.body.closest<HTMLElement>('.sheet');
    const banner = sheet?.querySelector<HTMLElement>('#ctlListen');
    const foot = sheet?.querySelector<HTMLElement>('.sheet-foot');
    let items: BarItem[];
    if (action && kind) {
      const what = kind === 'key' ? 'a key or mouse button' : 'a button';
      if (banner) {
        banner.innerHTML = `${icon('spark')}<span class="grow">Press ${what} for ${esc(ACTION[action].label)}…</span><span>${glyph(kind === 'key' ? 'back' : 'menu')}</span><span>cancels</span>`;
        banner.hidden = false;
        fillGlyphs(sheet!);
      }
      items = kind === 'key' ? [{ press: 'clear', label: 'Clear this one' }, { press: 'back', label: 'Cancel' }] : [{ press: 'menu', label: 'Cancel' }];
    } else {
      if (banner) banner.hidden = true;
      items = [
        { press: 'choose', label: 'Change' },
        { press: 'tabs', label: 'Change tab' },
        { press: 'back', label: 'Back' },
      ];
    }
    setBar(foot, items);
  }

  /** The answer to "Swap with …?". */
  private answer(swap: boolean) {
    const p = this.pending;
    this.pending = undefined;
    if (!p) return;
    const id = `ctl-${p.action}-${p.kind}`;
    if (!swap) {
      this.note = 'Nothing changed';
      return this.render(id);
    }
    const b = this.host.bindings;
    const r = p.kind === 'key' ? b.bindKey(p.action, p.input as string, true) : b.bindButton(p.action, p.input as number, true);
    this.note = bindMessage(r, p.action);
    if (r.ok) this.host.changed();
    this.render(id);
  }

  private askReset(column: 'keys' | 'pad') {
    const buttons = this.body.querySelector<HTMLElement>('.ctl-resets')!;
    const keys = column === 'keys';
    buttons.innerHTML =
      `<div class="ctl-ask" role="group" aria-labelledby="ctlResetText" data-pad-trap>` +
      `<span id="ctlResetText">Replace your ${keys ? 'keyboard and mouse' : 'gamepad'} controls with the defaults?</span>` +
      `<button class="pn-btn" id="ctlKeep">Keep controls</button><button class="pn-btn danger" id="ctlReset">Reset controls</button></div>`;
    const keep = buttons.querySelector<HTMLButtonElement>('#ctlKeep')!;
    keep.addEventListener('click', () => this.render(keys ? 'ctlResetKeys' : 'ctlResetPad'));
    buttons.querySelector('#ctlReset')!.addEventListener('click', () => this.reset(column));
    keep.focus({ focusVisible: true } as FocusOptions);
  }

  private reset(column: 'keys' | 'pad') {
    this.host.bindings.reset(column);
    this.pending = undefined;
    this.note = column === 'keys' ? 'Keyboard and mouse are back to the defaults' : 'The gamepad is back to the defaults';
    this.host.changed();
    this.render(column === 'keys' ? 'ctlResetKeys' : 'ctlResetPad');
  }
}
