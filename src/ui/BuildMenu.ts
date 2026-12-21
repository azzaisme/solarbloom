import type { Bindings } from '../app/Bindings';
import {
  buildItems,
  buildTabs,
  type BuildItem,
  type BuildTabId,
  BUILD_TABS,
  costWords,
  DECOR_GROUPS,
  DECOR_SET_LABEL,
  type DecorGroupId,
  groundHeads,
  type GroundMenuType,
  groundTypeName,
  hasGroups,
  kindGroups,
  levelItems,
  type MenuGroup,
  openAt,
  setHeads,
  shortWords,
} from './BuildCatalog';
import { actionGlyph, keyGlyph, padGlyph, type GlyphStyle } from './Glyphs';
import { ICONS, vectorIcon } from './Icons';
import { $, esc, HudPart } from './HudPart';
import type { Tool } from './Hud';
import { materialIcon } from './MaterialIcons';

/** E23.11: how long after a mouse click takes a piece the world ignores the mouse (the rest of a double click). */
const SWALLOW_MS = 450;
/** How long the level stepped away from takes to slide out (the CSS animation's length, plus a frame). */
const STEP_OUT_MS = 240;

/** Which level of the menu a button belongs to. */
type Level = 'kind' | 'group' | 'piece';

/**
 * The build menu: one panel at the left of the screen, stepped through a level at a time (the owner's design,
 * 29 Nov and 1 Dec 2026, after the category-then-item build menus of cozy life sims; the idea only). The first level
 * lists the kinds of thing there are (Power, Water, Garden, Ground, Machines, Storage, Decorations). Choosing one
 * replaces the panel with its pieces, sliding in from the right as the kinds slide out to the left; Decorations steps
 * to its groups first (All, Furniture, Plants, Lights, Rugs, Walls, Outdoors), and Ground to its types (#915: Paving,
 * Sand and gravel, Farm soil, Grass), then to the pieces of the one chosen. The pieces' panel ends with the one in
 * focus: its line, its recipe as have-of-need, and while it is locked, who to wake for it. Each level past the first
 * has a button at its top naming the level it goes back to.
 *
 * A, Enter or a click steps into a kind or a group. A piece taken (A, Enter, a click) goes into Bloombot's hands and
 * the whole menu goes away, straight to placing it; the next time it opens, it opens on that piece. B or Esc steps
 * back a level (the panels slide the other way), and from the kinds shuts the menu. LB / RB (Q / E) step through the
 * kinds. A piece a gift has just brought is marked New until it is first placed, and the menu opens on it once.
 */
export class BuildMenu extends HudPart {
  private el!: HTMLElement;
  /** the kinds' panel (its list is `kinds`) */
  private kindsCol!: HTMLElement;
  private kinds!: HTMLElement;
  private groups!: HTMLElement;
  private pieces!: HTMLElement;
  private live!: HTMLElement;
  private items: BuildItem[] = [];
  /** the level in view: the kinds, Decorations' groups, or a list of pieces */
  private level: Level = 'kind';
  /** the kind chosen (or, on the kinds' level, the one in focus) */
  private kind?: BuildTabId;
  /** the group chosen (or in focus): Decorations' group, or Ground's type */
  private group?: MenuGroup;
  /** the piece in focus (its detail is shown) */
  private sel?: Tool;
  /** the group the piece in hand was taken from (d-pad left / right walk that list) */
  private takenFrom?: DecorGroupId;
  private style: GlyphStyle = 'keys';
  private b?: Bindings;

  wire() {
    const el = document.createElement('div');
    el.id = 'buildMenu';
    el.className = 'bm';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'bmTitle');
    el.innerHTML =
      `<div class="bm-veil" data-back></div>` +
      `<div class="bm-stack">` +
      `<section class="bm-col bm-kinds" aria-labelledby="bmTitle"><h2 id="bmTitle"><span class="bm-badge" aria-hidden="true">${vectorIcon('build')}</span>Build</h2><div class="bm-list" id="bmKinds"></div>${KEYS}</section>` +
      `<section class="bm-col bm-groups" id="bmGroups" aria-label="Kinds of decoration" hidden></section>` +
      `<section class="bm-col bm-pieces" id="bmPieces" hidden></section>` +
      `</div>` +
      `<p class="bm-live" role="status" aria-live="polite"></p>`;
    this.root.appendChild(el);
    this.el = el;
    this.kindsCol = $(el, '.bm-kinds');
    this.kinds = $(el, '#bmKinds');
    this.groups = $(el, '#bmGroups');
    this.pieces = $(el, '#bmPieces');
    this.live = $(el, '.bm-live');
    el.addEventListener('click', (e) => this.click(e));
    // moving onto a kind or a group marks it; onto a piece shows it
    el.addEventListener('focusin', (e) => this.hover(e.target as HTMLElement));
    // (a pointer that really moves: tiles redrawn under a still pointer don't steal the keyboard's or the pad's choice)
    el.addEventListener('pointermove', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]');
      if (t) this.hover(t);
    });
  }

  get isOpen(): boolean {
    return !!this.el && !this.el.hidden;
  }

  /** #782: a piece to open on the next time the menu opens (a gift just given), whatever is in hand. */
  private next?: Tool;
  showNext(tool: Tool) {
    this.next = tool;
  }

  /**
   * Pieces a gift brought that haven't been placed yet (the game keeps the list with the settings), and ground styles
   * opened in this garden that haven't been laid yet (kept with the save, so they don't follow into another slot).
   */
  private isNew(t: string): boolean {
    if (t.startsWith('ground:')) return !!this.sim.state.groundNew?.includes(t.slice('ground:'.length));
    return !!this.settings.buildNew?.includes(t);
  }

  /** #847: is Bloombot in the house? Decorations then opens first, its pieces made for a room leading. */
  private inside = false;

  /**
   * Opens on a piece just given (once), else on the piece in hand, else (#847: inside the house, where only decorations
   * go) on Decorations' All, else on the kind last open, else on the first. The focus goes to the piece when there is
   * one to open on, else to the kind.
   */
  open(inHand?: Tool) {
    if (!this.el) return;
    this.inside = this.sim.house.isInside(this.sim.bot?.roofId);
    this.items = buildItems(this.sim, this.inside);
    const at = openAt(this.items, { gift: this.next, inHand, takenFrom: this.takenFrom, inside: this.inside, lastKind: this.kind, lastGroup: this.group });
    this.next = undefined;
    this.el.hidden = false;
    this.el.classList.add('open');
    document.body.classList.add('build-menu-open');
    this.say('');
    this.show(at.kind, at.group, at.sel as Tool | undefined, true);
    this.level = at.focus === 'piece' ? 'piece' : 'kind';
    this.settle();
    this.enter(this.col(this.level), 'open'); // the panel comes in from the left as the menu opens
    this.focus(this.level);
  }

  close() {
    if (!this.isOpen) return;
    this.settle();
    this.el.hidden = true;
    this.el.classList.remove('open');
    document.body.classList.remove('build-menu-open');
    const a = document.activeElement as HTMLElement | null;
    if (a && this.el.contains(a)) a.blur(); // a shut menu keeps no focus: A and Space go back to the game
  }

  /** B / Esc: back a level (pieces to the groups or kinds they came from, groups to the kinds), then shut. */
  back() {
    if (this.level === 'piece') return this.step(hasGroups(this.kind) ? 'group' : 'kind', -1);
    if (this.level === 'group') return this.step('kind', -1);
    this.close();
  }

  /** The level in view (the kinds, Decorations' groups, or pieces). */
  get at(): Level {
    return this.level;
  }

  /**
   * LB / RB, Q / E: the kind above or below. On the kinds' level the focus moves to it; past it, the panel changes to
   * that kind's next level, sliding the way the kinds go.
   */
  tab(dir: number) {
    const kinds = buildTabs(this.items);
    if (!kinds.length) return;
    const i = Math.max(0, kinds.findIndex((k) => k.id === this.kind));
    const next = kinds[(i + dir + kinds.length) % kinds.length].id;
    // (a group only carries over within its own kind: Decorations' groups and Ground's types are different lists)
    const group = next === this.kind ? this.group : undefined;
    if (this.level === 'kind') {
      this.show(next, group);
      return this.focus('kind');
    }
    this.show(next, group);
    this.step(hasGroups(next) ? 'group' : 'piece', dir > 0 ? 1 : -1, true);
  }

  setKeys(style: GlyphStyle | undefined, b?: Bindings) {
    if (!b) return;
    this.style = style ?? 'keys';
    this.b = b;
    this.renderGlyphs();
  }

  /** The group the piece last taken came from (Decorations' All, or one group), for d-pad left / right. */
  get pickedFrom(): DecorGroupId | undefined {
    return this.takenFrom;
  }

  /** A: the piece in focus goes into Bloombot's hands and the menu shuts (not while it can't be built yet). */
  take(tool: Tool | undefined = this.sel): boolean {
    const it = this.items.find((i) => i.tool === tool);
    if (!it) return false;
    this.select(it.tool);
    if (it.locked) {
      this.say(`${it.name} is locked: ${it.lockText}.`);
      return false;
    }
    if (!it.affordable) {
      this.say(`Not enough to build the ${it.name} yet. ${shortWords(it.cost)}`);
      return false;
    }
    this.takenFrom = it.tab === 'decorations' ? (this.group as DecorGroupId) : undefined;
    this.close();
    this.cb.selectTool(it.tool);
    return true;
  }

  // ───────── the levels ─────────

  /**
   * Chooses a kind (and for Decorations or Ground a group: Decorations' All, Ground's first type, if none), with a
   * piece in focus if given, and draws them.
   */
  private show(kind: BuildTabId | undefined, group?: MenuGroup, sel?: Tool, full = false) {
    const kindMoved = kind !== this.kind;
    this.group = kind && hasGroups(kind) ? (group ?? kindGroups(this.items, kind)[0]?.id) : undefined;
    const changed = kindMoved || full || this.group !== this.shownGroup;
    this.kind = kind;
    this.shownGroup = this.group;
    const list = this.kind ? levelItems(this.items, this.kind, this.group) : [];
    this.sel = sel && list.some((i) => i.tool === sel) ? sel : (list.find((i) => !i.locked) ?? list[0])?.tool;
    // a list the focus may be in is never redrawn under it: only its open row moves
    if (full) this.renderKinds();
    else markOpen(this.kinds, 'kind', this.kind);
    if (full || kindMoved) this.renderGroups();
    else markOpen(this.groups, 'group', this.group);
    if (changed) this.renderPieces();
    this.renderGlyphs();
  }

  /** the group the pieces' panel was last drawn for */
  private shownGroup?: MenuGroup;

  private col(lv: Level): HTMLElement {
    return lv === 'kind' ? this.kindsCol : lv === 'group' ? this.groups : this.pieces;
  }

  /**
   * Steps to another level: the panel in view slides out (forward: to the left; back: to the right) as the new one
   * slides in from the other side, and the focus goes to the new level's open button.
   */
  private step(to: Level, dir: 1 | -1, force = false) {
    const from = this.level;
    if (from === to && !force) return this.focus(to);
    this.settle();
    this.level = to;
    const out = this.col(from);
    const into = this.col(to);
    for (const lv of LEVELS) this.col(lv).hidden = lv !== to;
    if (out !== into && !this.stillMotion()) {
      out.hidden = false;
      out.classList.add(dir > 0 ? 'out-fwd' : 'out-back');
      out.inert = true;
      this.leaving = out;
      this.leaveTimer = window.setTimeout(() => this.settle(), STEP_OUT_MS);
    }
    this.enter(into, dir > 0 ? 'fwd' : 'back');
    this.focus(to);
  }

  /** the panel sliding out, and when it goes */
  private leaving?: HTMLElement;
  private leaveTimer = 0;

  /** Ends a step under way at once: only the level in view stays shown. */
  private settle() {
    window.clearTimeout(this.leaveTimer);
    const out = this.leaving;
    this.leaving = undefined;
    if (out) {
      out.classList.remove('out-fwd', 'out-back');
      out.inert = false;
    }
    if (this.el) for (const lv of LEVELS) this.col(lv).hidden = lv !== this.level;
  }

  /** A level coming into view slides in (none with reduced motion: the CSS turns the animation off). */
  private enter(col: HTMLElement, how: 'open' | 'fwd' | 'back') {
    col.classList.remove('in-open', 'in-fwd', 'in-back');
    void col.offsetWidth; // restart the animation
    col.classList.add(`in-${how}`);
  }

  private stillMotion(): boolean {
    return document.body.classList.contains('reduced') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  /** Puts the focus on a level's open button (the kind or group open, the piece in focus), ringed. */
  private focus(lv: Level) {
    const q =
      lv === 'kind'
        ? `[data-kind="${this.kind}"]`
        : lv === 'group'
          ? `[data-group="${this.group}"]`
          : this.sel
            ? `[data-tool="${CSS.escape(this.sel)}"]`
            : '[data-tool]';
    const box = lv === 'kind' ? this.kinds : lv === 'group' ? this.groups : this.pieces;
    const any = lv === 'kind' ? '[data-kind]' : lv === 'group' ? '[data-group]' : '[data-tool]';
    (box.querySelector<HTMLElement>(q) ?? box.querySelector<HTMLElement>(any))?.focus({ focusVisible: true } as FocusOptions);
  }

  /** The focus or the pointer moved onto something: a kind or group is marked, a piece shows its detail. */
  private hover(t: HTMLElement) {
    if (!this.isOpen) return;
    const k = t.closest<HTMLElement>('[data-kind]');
    if (k && this.level === 'kind' && k.dataset.kind !== this.kind) return this.show(k.dataset.kind as BuildTabId);
    const g = t.closest<HTMLElement>('[data-group]');
    if (g && this.level === 'group' && g.dataset.group !== this.group) return this.show(this.kind, g.dataset.group as MenuGroup);
    const p = t.closest<HTMLElement>('[data-tool]');
    if (p && p.dataset.tool !== this.sel) this.select(p.dataset.tool as Tool);
  }

  private select(t: Tool) {
    this.sel = t;
    for (const c of this.pieces.querySelectorAll<HTMLElement>('[data-tool]')) {
      const on = c.dataset.tool === t;
      c.classList.toggle('sel', on);
      c.setAttribute('aria-current', String(on));
    }
    this.renderDetail();
  }

  private say(text: string) {
    if (this.live) this.live.textContent = text;
  }

  // ───────── drawing ─────────

  private glyph(which: 'take' | 'back'): string {
    const b = this.b;
    if (!b) return '';
    const pad = this.style !== 'keys';
    if (which === 'take') return pad ? padGlyph(this.style as Exclude<GlyphStyle, 'keys'>, 0) : keyGlyph('Enter');
    return pad ? actionGlyph(b, 'cancel', this.style) : keyGlyph('Escape');
  }

  private renderGlyphs() {
    if (!this.el) return;
    for (const g of this.el.querySelectorAll<HTMLElement>('[data-g]')) g.innerHTML = this.glyph(g.dataset.g as 'take');
  }

  /** A row in a list (a kind or a group): its icon, its name, how many pieces are new in it, and an arrow. */
  private row(attr: string, id: string, label: string, icon: string, on: boolean, fresh: number): string {
    const badge = fresh ? `<span class="bm-new">New</span>` : '';
    return `<button class="bm-row${on ? ' on' : ''}" id="${attr === 'data-kind' ? 'bmk' : 'bmg'}-${id}" ${attr}="${id}" aria-expanded="${on}"${fresh ? ` aria-label="${esc(`${label}, something new`)}"` : ''}><span class="bm-ric" aria-hidden="true">${icon}</span><span class="bm-rnm">${esc(label)}</span>${badge}<span class="bm-arrow" aria-hidden="true">›</span></button>`;
  }

  private renderKinds() {
    this.kinds.innerHTML = buildTabs(this.items)
      .map((k) => this.row('data-kind', k.id, k.label, vectorIcon(k.icon), k.id === this.kind, this.items.filter((i) => i.tab === k.id && this.isNew(i.tool)).length))
      .join('');
  }

  private renderGroups() {
    const kind = this.kind;
    if (!kind || !hasGroups(kind)) return;
    const label = BUILD_TABS.find((k) => k.id === kind)?.label ?? '';
    const fresh = (g: MenuGroup) => levelItems(this.items, kind, g).filter((i) => this.isNew(i.tool)).length;
    this.groups.setAttribute('aria-label', kind === 'paths' ? 'Kinds of ground' : 'Kinds of decoration');
    this.groups.innerHTML =
      `${top('Build', label)}<div class="bm-list">` +
      kindGroups(this.items, kind)
        .map((g) => this.row('data-group', g.id, g.label, g.icon, g.id === this.group, fresh(g.id)))
        .join('') +
      `</div>${KEYS}`;
  }

  private renderPieces() {
    const kind = BUILD_TABS.find((k) => k.id === this.kind);
    if (!kind) return;
    const list = levelItems(this.items, kind.id, this.group);
    const title =
      this.kind === 'decorations' ? (DECOR_GROUPS.find((g) => g.id === this.group)?.label ?? kind.label) : this.kind === 'paths' && this.group ? groundTypeName(this.group as GroundMenuType) : kind.label;
    const heads = setHeads(list);
    // #915: a type with many styles shows them in their groups (Brick, Stone…), each under its heading
    const groundHead = this.kind === 'paths' ? groundHeads(list) : [];
    const cells = list
      .map((i, n) => {
        const set = heads[n];
        const head = set ? `<h4 class="bm-set" data-set="${set}">${DECOR_SET_LABEL[set]}</h4>` : groundHead[n] ? `<h4 class="bm-set">${esc(groundHead[n]!)}</h4>` : '';
        const fresh = this.isNew(i.tool);
        const label = `${i.name}${i.locked ? `, locked: ${i.lockText}` : ''}${!i.locked && !i.affordable ? ', not enough yet' : ''}${fresh ? ', new' : ''}`;
        const on = i.tool === this.sel;
        return `${head}<button class="bm-card t-${i.tab}${on ? ' sel' : ''}${i.locked ? ' locked' : ''}${!i.locked && !i.affordable ? ' short' : ''}" id="bm-${esc(i.tool.replace(':', '-'))}" data-tool="${esc(i.tool)}" aria-label="${esc(label)}" aria-current="${on}"${i.locked ? ' aria-disabled="true"' : ''}><span class="bm-ic" aria-hidden="true">${i.locked ? ICONS.lock : i.icon}</span><span class="bm-nm">${esc(i.name)}</span>${i.locked ? `<span class="bm-why">${esc(i.lockText ?? '')}</span>` : ''}${i.keeper ? `<span class="bm-why bm-keeper">${esc(i.keeper)}</span>` : ''}${fresh ? '<span class="bm-new">New</span>' : ''}</button>`;
      })
      .join('');
    this.pieces.setAttribute('aria-label', title);
    this.pieces.innerHTML = `${top(hasGroups(this.kind) ? kind.label : 'Build', title)}<div class="bm-cells">${cells || '<p class="bm-line">Nothing here yet.</p>'}</div><aside class="bm-detail" aria-live="polite"></aside>${KEYS}`;
    this.renderDetail();
  }

  private renderDetail() {
    const box = this.pieces.querySelector<HTMLElement>('.bm-detail');
    if (!box) return;
    const it = this.items.find((i) => i.tool === this.sel);
    if (!it) {
      box.innerHTML = '';
      return;
    }
    const chips = it.cost.length
      ? `<div class="bm-chips">${it.cost.map((c) => `<span class="bm-chip ${c.have >= c.need ? 'ok' : 'need'}">${materialIcon(c.id as never, 18)}${esc(costWords(c))}</span>`).join('')}</div>`
      : `<div class="bm-chips"><span class="bm-chip ok">Free to place</span></div>`;
    // #852: a locked decoration says how to get it in a sentence of its own ("A gift when you wake Tock in Clock Plaza.")
    const warn = it.locked ? `<p class="bm-warn">${esc(it.lockText ?? '')}${it.tab === 'decorations' ? '.' : ' to build it.'}</p>` : !it.affordable ? `<p class="bm-warn">${esc(shortWords(it.cost))}</p>` : '';
    // #985: a Keeper waiting on this piece says so, by name
    const keeper = it.keeper ? `<p class="bm-keeper">${esc(it.keeper)}</p>` : '';
    box.innerHTML = `<h4 class="bm-dname">${esc(it.name)}</h4><div class="bm-kind">${esc(it.kind)}</div><p class="bm-line">${esc(it.line)}</p>${keeper}${chips}${warn}`;
  }

  private click(e: MouseEvent) {
    const t = e.target as HTMLElement;
    if (t.closest('[data-back]')) return this.cb.buildAct('cancel');
    if (t.closest('[data-up]')) return this.back();
    // The keyboard and the pad press a button with no pointer (detail 0): that goes into the level it opens.
    const keys = e.detail === 0;
    const k = t.closest<HTMLElement>('[data-kind]');
    if (k) {
      this.show(k.dataset.kind as BuildTabId, k.dataset.kind === this.kind ? this.group : undefined);
      return this.step(hasGroups(this.kind) ? 'group' : 'piece', 1);
    }
    const g = t.closest<HTMLElement>('[data-group]');
    if (g) {
      this.show(this.kind, g.dataset.group as MenuGroup);
      return this.step('piece', 1);
    }
    const c = t.closest<HTMLElement>('[data-tool]');
    if (!c) return;
    if (this.take(c.dataset.tool as Tool) && !keys) this.swallowFollowUp();
  }

  /**
   * A mouse click that takes a piece shuts the menu under the pointer: the rest of that click (or a quick second one)
   * must not fall through to the world, where it would build the piece at once wherever the pointer is.
   */
  private swallowFollowUp() {
    const stop = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    const evs = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick'];
    for (const ev of evs) window.addEventListener(ev, stop, true);
    setTimeout(() => {
      for (const ev of evs) window.removeEventListener(ev, stop, true);
    }, SWALLOW_MS);
  }
}

const LEVELS = ['kind', 'group', 'piece'] as const;

/** The keys at the foot of each level. */
const KEYS = `<footer class="bm-keys"><span class="bm-key"><span class="bm-g" data-g="take"></span>Choose</span><span class="bm-key"><span class="bm-g" data-g="back"></span>Back</span></footer>`;

/** The top of a level past the first: a button back to the level before it (named), then the level's own name. */
function top(up: string, title: string): string {
  return `<header class="bm-top"><button class="bm-up" data-up aria-label="${esc(`Back to ${up}`)}"><span class="bm-upar" aria-hidden="true">‹</span>${esc(up)}</button><h3 class="bm-h">${esc(title)}</h3></header>`;
}

/** Moves a list's open row (a kind or a group) without redrawing it. */
function markOpen(box: HTMLElement, attr: 'kind' | 'group', id: string | undefined) {
  for (const r of box.querySelectorAll<HTMLElement>(`[data-${attr}]`)) {
    const on = r.dataset[attr] === id;
    r.classList.toggle('on', on);
    r.setAttribute('aria-expanded', String(on));
  }
}
