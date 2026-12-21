import type { ItemId } from '../core/types';
import type { SavedSketch } from '../app/SaveService';
import { sketchPage } from './TideSketchbook';
import type { Sim } from '../gameplay/Sim';
import { pagePicture } from './pagePictures';
import { blueprintRows, collection, itemCells, journalPages, momentRows, noteRows, oneOffItems, pinRequest, requestRows, TABS, type TabId } from './BackpackModel';
import { materialIcon } from './MaterialIcons';
import { CHARGE } from '../data/charge';
import { BLOOMBOT_GROUPS, bloombotRows, howHeading, pips, stateWords, type BloombotRow } from './BloombotPage';
import { type BarItem, glyph, icon, setBar, tabEnd, wireBar } from './PanelShell';
import { reveal } from './PadFocus';
import './backpack.css';

/**
 * E22.6 (#343), E23.11 (Sunlit Glass): the backpack, a centre sheet with tabs Items, Requests, Journal,
 * Collection, Blueprints; the game pauses while it is open. LB / RB or Q / E change tab (their pictures sit at
 * the ends of the tab row), arrows or the d-pad move the leaf focus ring, Enter or A press, Esc or B close. The
 * action bar at the foot names those buttons for the device in hand.
 *
 * - Items: a grid of materials, each with its own shape as well as colour, its name in text and "32 of 40". The
 *   one in focus shows where it comes from, what needs it next and how many are in the store. Opened at a store
 *   (the fountain, a chest, a woken landmark) it is the storage panel: the same grid with both counts and move
 *   1 / 10 / all of it, and "Deposit everything".
 * - Bloombot (#620): the moves the fountain teaches and the workshop's five upgrades, each with what it does, where
 *   it stands (learned, level pips) and how to get the next; the one in focus shows it all, with Show me where.
 * - Requests: every open request with its Keeper and region; pressing one pins it to the objective card.
 * - Journal: the pages in book order, gaps for the ones not found; under them the story's moments that have played,
 *   each one to watch again (#977). Collection: cats, keepsakes, wildlife,
 *   landmarks, plots and decorations. Blueprints: found and not.
 *
 * Enter or A on a material steps into its move buttons. Text is 16 px or more, every control has a visible focus
 * ring and a screen-reader label ("Copper, 32 of 40 in backpack, 110 in store"), moves are announced ("Deposited
 * 32 Copper"), and nothing depends on colour or time.
 */
export interface BackpackHost {
  buildKey?(): string;
  sim: Sim;
  /** something changed that the rest of the HUD shows (a pin, a move) */
  changed?(): void;
  /** #620: Show me where from the Bloombot page (the backpack closes and the way is marked) */
  showWhere?(at: { roofId: string; x: number; z: number; name: string }): void;
  /** #977: Watch again from the journal: the backpack closes and the scene plays (the scene runner's replay) */
  replayScene?(id: string): void;
  /** #982: the player's own keys in a page's words ({interact}: the maker's pages say which button to press) */
  keys?(text: string): string;
  /** #984: the maker reading a journal page aloud (his recording of it) */
  voice?: PageVoice;
}

/** #984: the maker's voice for the journal's pages, as the game plays it. */
export interface PageVoice {
  /** is there a recording of this page to hear? */
  has(page: string): boolean;
  /** reads the page aloud (after `lead` seconds); `done` is called when he finishes or is stopped */
  read(page: string, done: () => void, lead?: number): boolean;
  stop(): void;
}

/** #984: a page just found is read after its small sting, not over it (seconds) */
const FOUND_LEAD = 1;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const TAB_ICON: Record<TabId, string> = { items: 'pack', bloombot: 'sprout', requests: 'list', journal: 'book', collection: 'star', blueprints: 'hammer' };

/** #photo-2: what the Collection needs of photo mode's album. */
export interface BackpackAlbum {
  best(): readonly { id: string; best: boolean; w: number; h: number }[];
  others(): readonly { id: string; best: boolean; w: number; h: number }[];
  bestMax: number;
  url(id: string): string;
  remove(id: string): Promise<boolean>;
  exportFile(id: string): void;
}

export class Backpack {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private tabs: HTMLElement;
  private live: HTMLElement;
  private titleEl: HTMLElement;
  private foot: HTMLElement;
  current: TabId = 'items';
  /** the storage panel's title while opened at a store */
  private storage?: string;
  private selMat: ItemId = 'scrap';
  private selPage?: string;
  /** #977: the journal's moment in focus, and whether the journal's detail shows it or the page */
  private selMoment?: string;
  private journalOn: 'page' | 'moment' = 'page';
  private selectedSketch?: SavedSketch;
  savedSketches?: () => SavedSketch[];
  /** #photo-2: photo mode's album (the game's PhotoAlbum): the twelve good pictures and the small copies */
  album?: BackpackAlbum;
  private selectedPhoto?: string;
  private deleting = false;
  /** #620: the Bloombot row in focus */
  private selBot?: string;
  /**
   * #629: the live look at Bloombot (the game's Turntable): told which canvas to draw into (none: stop) and which row
   * is in focus, every time the Bloombot page is drawn or its focus moves.
   */
  botView?: (canvas: HTMLCanvasElement | undefined, row: BloombotRow | undefined) => void;

  constructor(
    parent: HTMLElement,
    private host: BackpackHost,
  ) {
    this.el = document.createElement('div');
    this.el.id = 'bpScreen';
    this.el.className = 'screen';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-labelledby', 'bpTitle');
    this.el.innerHTML =
      `<div class="panel sheet bp-card"><header class="sheet-head"><span class="pn-badge">${icon('pack')}</span><h2 id="bpTitle">Backpack</h2><span class="sheet-sub">Paused</span><span class="grow"></span><button class="pn-btn ghost sheet-back" data-back>${glyph('back')}Back</button></header>` +
      `<div class="sheet-tabs">${tabEnd(-1)}<div role="tablist" aria-label="Backpack sections">${TABS.map((t) => `<button role="tab" id="bptab-${t.id}" data-tab="${t.id}" aria-controls="bpBody" aria-selected="false" tabindex="-1">${icon(TAB_ICON[t.id])}${t.label}</button>`).join('')}</div>${tabEnd(1)}</div>` +
      `<div class="sheet-body bp-body" id="bpBody" role="tabpanel"></div>` +
      `<footer class="sheet-foot"><p class="bp-live" role="status" aria-live="polite"></p><span class="pn-acts"></span></footer></div>`;
    parent.appendChild(this.el);
    this.body = this.el.querySelector<HTMLElement>('#bpBody')!;
    this.tabs = this.el.querySelector<HTMLElement>('[role=tablist]')!;
    this.live = this.el.querySelector<HTMLElement>('.bp-live')!;
    this.titleEl = this.el.querySelector<HTMLElement>('#bpTitle')!;
    this.foot = this.el.querySelector<HTMLElement>('.sheet-foot')!;
    this.el.hidden = true;
    this.el.querySelector('[data-back]')!.addEventListener('click', () => this.back());
    wireBar(this.el, (p) => {
      if (p === 'prev' || p === 'next' || p === 'tabs') {
        this.tab(p === 'prev' ? -1 : 1, true);
        return true;
      }
      if (p === 'back') {
        this.back();
        return true;
      }
    });
    this.tabs.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
      if (t) this.show(t.dataset.tab as TabId, true);
    });
    this.tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      this.tab(e.key === 'ArrowRight' ? 1 : -1, true);
    });
    this.body.addEventListener('click', (e) => this.click(e.target as HTMLElement));
    // a scroll doesn't bubble: caught on the way down, for the detail's faded edge
    this.body.addEventListener('scroll', (e) => (e.target as HTMLElement).id === 'bpDetail' && this.current === 'bloombot' && this.edge(e.target as HTMLElement), true);
    // the cell or page in focus is the one shown beside the list (keyboard and pad read by moving)
    this.body.addEventListener('focusin', (e) => {
      // #629: stepping to a detail's Show me where (or its last lines) brings how to get it out from under the head
      if ((e.target as HTMLElement).closest('#bpDetail #bb-where, #bpDetail #bb-how')) requestAnimationFrame(() => this.revealHow());
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-mat], [data-page], [data-moment], [data-bb]');
      if (!t) return;
      if (t.dataset.bb && t.dataset.bb !== this.selBot) {
        this.selBot = t.dataset.bb;
        this.select();
      } else if (t.dataset.mat && t.dataset.mat !== this.selMat) {
        this.selMat = t.dataset.mat as ItemId;
        this.select();
      } else if (t.dataset.page && (t.dataset.page !== this.selPage || this.journalOn !== 'page')) {
        this.selPage = t.dataset.page;
        this.journalOn = 'page';
        this.select();
        this.bar();
      } else if (t.dataset.moment && (t.dataset.moment !== this.selMoment || this.journalOn !== 'moment')) {
        this.selMoment = t.dataset.moment;
        this.journalOn = 'moment';
        this.select();
        this.bar();
      }
    });
  }

  /**
   * #629: the Bloombot detail's "how to get it" heading, scrolled out from under the sticky head (focusing the button
   * at its foot scrolls only as far as the button), as long as the focused control stays in sight.
   */
  private revealHow() {
    const d = this.body.querySelector<HTMLElement>('#bpDetail');
    const head = d?.querySelector<HTMLElement>('.bb-head');
    const h4 = d?.querySelector<HTMLElement>('h4');
    if (!d || !head || !h4) return;
    const under = head.getBoundingClientRect().bottom + 6 - h4.getBoundingClientRect().top;
    if (under <= 0) return;
    const f = document.activeElement instanceof HTMLElement && d.contains(document.activeElement) ? document.activeElement.getBoundingClientRect() : undefined;
    const room = f ? d.getBoundingClientRect().bottom - f.bottom : under;
    d.scrollTop -= Math.min(under, Math.max(0, room));
  }

  /** #982: the journal page showing now (the backpack open at the Journal, on that page), if any */
  get pageShown(): string | undefined {
    return this.isOpen && this.current === 'journal' && this.journalOn === 'page' ? this.selPage : undefined;
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  /** Opens the backpack; with `storage` it is the storage panel (the Items grid with the store beside it). */
  open(tab: TabId = this.current, storage?: string) {
    this.storage = storage;
    this.titleEl.textContent = storage ?? 'Backpack';
    this.el.classList.toggle('bp-store', !!storage);
    this.el.hidden = false;
    this.el.classList.add('open');
    this.say('');
    this.show(storage ? 'items' : tab);
    // #616: the focus starts on the tab's first cell or row, not on the tab (d-pad up still reaches the tabs); in the
    // journal on the page chosen (a page just read from its post: focusing page 1 would choose page 1 instead)
    const first =
      this.body.querySelector<HTMLElement>(this.current === 'journal' && this.journalOn === 'moment' ? '[data-moment][aria-selected="true"]' : '[data-page][aria-selected="true"]') ??
      this.body.querySelector<HTMLElement>('.bp-cell, button:not([disabled]), [tabindex="0"]');
    if (first) {
      first.focus({ focusVisible: true } as FocusOptions);
      reveal(first);
    }
    else this.el.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus({ focusVisible: true } as FocusOptions);
  }

  /** E23.9.1: opens the journal at a page (a page just read from its post). */
  openPage(id: string) {
    this.selPage = id;
    this.journalOn = 'page';
    this.open('journal');
    // #984: he reads the page aloud as it's found (and when its post is read again)
    this.readAloud(id, FOUND_LEAD);
  }

  /** #984: the page the maker is reading aloud from the Journal now, if any */
  private voicePage?: string;

  /** #984: the maker reads a page aloud; its Listen button says Stop until he's done. */
  private readAloud(id: string, lead?: number) {
    const v = this.host.voice;
    if (!v?.has(id)) return;
    const on = v.read(
      id,
      () => {
        if (this.voicePage === id) this.voicePage = undefined;
        this.listenButton();
      },
      lead,
    );
    this.voicePage = on ? id : undefined;
    this.listenButton();
  }

  /** #984: stops his reading when the page he reads is no longer the one on screen (another page, tab, or closed). */
  private hushVoice(force = false) {
    if (!this.voicePage) return;
    if (!force && this.isOpen && this.current === 'journal' && this.journalOn === 'page' && this.selPage === this.voicePage) return;
    this.voicePage = undefined;
    this.host.voice?.stop();
  }

  /** #984: Listen, or Stop while he reads the page showing (only the button changes: the focus stays where it is). */
  private listenLabel(id: string): string {
    return this.voicePage === id ? `${icon('close', 's')}Stop` : `${icon('book', 's')}Listen`;
  }

  private listenButton() {
    const b = this.body.querySelector<HTMLElement>('#bp-listen');
    if (!b?.dataset.listen) return;
    b.innerHTML = this.listenLabel(b.dataset.listen);
    b.setAttribute('aria-pressed', String(this.voicePage === b.dataset.listen));
  }

  back() {
    if (this.current === 'collection' && this.selectedPhoto) {
      const id = this.selectedPhoto;
      this.selectedPhoto = undefined;
      this.show('collection');
      this.body.querySelector<HTMLElement>(`[data-album="${id}"]`)?.focus();
    } else if (this.current === 'collection' && this.selectedSketch) {
      const seed = this.selectedSketch.seed;
      this.selectedSketch = undefined;
      this.show('collection');
      this.body.querySelector<HTMLElement>(`#bp-sketch-${seed}`)?.focus();
    } else this.close();
  }

  close() {
    this.selectedSketch = undefined;
    this.selectedPhoto = undefined;
    if (!this.isOpen) return;
    this.hushVoice(true);
    this.botView?.(undefined, undefined);
    this.el.hidden = true;
    this.el.classList.remove('open');
    this.storage = undefined;
  }

  tab(dir: number, focusTab = false) {
    const i = TABS.findIndex((t) => t.id === this.current);
    this.show(TABS[(i + dir + TABS.length) % TABS.length].id, focusTab);
  }

  show(tab: TabId, focusTab = false) {
    if (tab !== 'collection') this.selectedSketch = this.selectedPhoto = undefined;
    this.current = tab;
    this.hushVoice();
    for (const b of this.tabs.querySelectorAll<HTMLElement>('[data-tab]')) {
      const on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focusTab) b.focus({ focusVisible: true } as FocusOptions);
    }
    this.body.setAttribute('aria-labelledby', `bptab-${tab}`);
    this.body.innerHTML = this[tab]();
    this.syncView();
    this.fitDetail();
    this.bar();
  }

  /** #629: points the turntable at the Bloombot page's canvas and its row in focus (or stops it). */
  private bbCanvas?: HTMLCanvasElement;
  private syncView() {
    if (!this.botView) return;
    // one canvas for as long as the page lives, moved into each redrawn detail's view (the turntable keeps drawing)
    const slot = this.isOpen && this.current === 'bloombot' ? this.body.querySelector<HTMLElement>('#bpDetail .bb-view') : null;
    let canvas: HTMLCanvasElement | undefined;
    if (slot) {
      canvas = this.bbCanvas ??= Object.assign(document.createElement('canvas'), { id: 'bbView', width: 480, height: 300 });
      if (canvas.parentElement !== slot) slot.appendChild(canvas);
    }
    const row = canvas ? bloombotRows(this.host.sim).find((r) => r.id === this.selBot) : undefined;
    this.botView(canvas, row);
  }

  /** Redraws the open tab, keeping the focus on the same control. */
  refresh() {
    if (!this.isOpen) return;
    const id = (document.activeElement as HTMLElement | null)?.id;
    this.body.innerHTML = this[this.current]();
    this.syncView();
    this.fitDetail();
    if (id) this.body.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.focus({ focusVisible: true } as FocusOptions);
    this.bar();
  }

  /** The action bar: what Enter / A does on this tab, the tab buttons and Back. */
  private bar() {
    const choose: Partial<Record<TabId, string>> = { items: this.storage ? 'Move' : 'Choose', bloombot: 'Choose', requests: 'Pin', journal: this.journalOn === 'moment' ? 'Choose' : 'Read' };
    const items: BarItem[] = [];
    if (choose[this.current]) items.push({ press: 'choose', label: choose[this.current]! });
    items.push({ press: 'tabs', label: 'Change tab' });
    items.push({ press: 'back', label: this.storage ? 'Back' : 'Back to the world' });
    setBar(this.foot, items);
  }

  private say(text: string) {
    this.live.textContent = text;
  }

  // ───────── Items (and the storage panel) ─────────

  private items(): string {
    const sim = this.host.sim;
    const cells = itemCells(sim);
    if (!cells.length) return `<p class="pn-empty bp-empty">There is nothing to carry in this garden. Materials are found out in the city.</p>`;
    const store = !!this.storage;
    const grid = cells
      .map(
        (c) =>
          `<button class="pn-cell bp-cell${c.seen ? '' : ' unseen'}" role="option" id="bpmat-${c.id}" data-mat="${c.id}" aria-selected="${c.id === this.selMat}" aria-label="${esc(c.label)}">` +
          `${materialIcon(c.seen ? c.id : 'unknown', 40)}<span class="bp-name">${esc(c.name)}</span>${c.seen ? `<span class="pn-n bp-count">${c.count} <small>· holds ${c.limit}</small></span>` : ''}${store && c.seen ? `<span class="pn-n bp-stored">${c.stored} stored</span>` : ''}</button>`,
      )
      .join('');
    const extra = oneOffItems(sim);
    const row = extra.length ? `<h3 class="pn-label">One of a kind</h3><ul class="pn-chips bp-special">${extra.map((i) => `<li class="pn-chip"><b>${esc(i.name)}</b> <span>${esc(i.from)}</span></li>`).join('')}</ul>` : '';
    return `<div class="pn-split"><div class="pn-main"><div class="pn-cells bp-grid" role="listbox" aria-label="Materials" aria-orientation="horizontal">${grid}</div>${row}</div><aside class="pn-detail bp-detail" id="bpDetail">${this.detail()}</aside></div>`;
  }

  private detail(): string {
    const sim = this.host.sim;
    const c = itemCells(sim).find((x) => x.id === this.selMat);
    if (!c) return '';
    if (!c.seen) return `<h3><span class="pn-tile">${materialIcon('unknown', 40)}</span>Not found yet</h3><p>${esc(c.from)}.</p>`;
    const near = sim.inventory.nearStore();
    const room = sim.inventory.room(c.id);
    const btn = (act: string, n: string, label: string, ok: boolean, aria: string, cls = '') => `<button class="pn-btn small${cls}" id="bp-${act}-${n}" data-move="${act}" data-n="${n}" aria-label="${esc(aria)}" ${ok ? '' : 'aria-disabled="true"'}>${label}</button>`;
    const canPut = near && c.count > 0;
    const canTake = near && c.stored > 0 && room > 0;
    // each button on its own line: a label written inside another's template reads as one long string to the text pass
    const put = [btn('put', '1', '1', canPut, `Put 1 ${c.name} away`), btn('put', '10', '10', canPut, `Put 10 ${c.name} away`), btn('put', 'stack', 'All of it', canPut, `Put all your ${c.name} away`)];
    const take = [btn('takeOut', '1', '1', canTake, `Take 1 ${c.name} out`), btn('takeOut', '10', '10', canTake, `Take 10 ${c.name} out`), btn('takeOut', 'stack', 'All I can carry', canTake, `Take out as much ${c.name} as Bloombot can carry`)];
    const all = btn('depositAll', 'all', 'Deposit everything', itemCells(sim).some((x) => x.count > 0), 'Put away everything you carry', ' primary');
    const moves = near
      ? `<h4 id="bpPutH">Put away</h4><div class="pn-moves" role="group" aria-labelledby="bpPutH">${put.join('')}</div>` +
        `<h4 id="bpTakeH">Take out</h4><div class="pn-moves" role="group" aria-labelledby="bpTakeH">${take.join('')}</div>` +
        `<div class="pn-moves bp-all">${all}</div>`
      : `<p class="pn-note bp-note">Use shared storage at the fountain, a storage chest or an awake landmark.</p>`;
    // #874: anything edible can be eaten from here, one at a time (a snack key eats the raw food first, so this is how
    // a meal from the stove is eaten on purpose)
    const edible = CHARGE.edibles.find((e) => e.id === c.id);
    const eat = edible ? `<div class="pn-moves bp-eat"><button class="pn-btn small primary" id="bp-eat" data-eat="${c.id}" aria-label="${esc(`Eat one ${c.name}, for ${Math.round(edible.charge)} Charge`)}" ${c.count > 0 ? '' : 'aria-disabled="true"'}>Eat one (${Math.round(edible.charge)} Charge)</button></div>` : '';
    return (
      `<h3><span class="pn-tile">${materialIcon(c.id, 40)}</span>${esc(c.name)}</h3>` +
      `<dl><dt>In your backpack</dt><dd>${c.count}, room for ${c.limit}</dd><dt>Put away</dt><dd>${c.stored}</dd></dl>` +
      eat +
      `<h4>Where it comes from</h4><p>${esc(c.from)}.</p><h4>Needed next</h4><p>${esc(c.next)}.</p>` +
      moves
    );
  }

  /** Shows the selection without rebuilding the list (the focus stays where it is). */
  private select() {
    for (const b of this.body.querySelectorAll<HTMLElement>('[data-mat]')) b.setAttribute('aria-selected', String(b.dataset.mat === this.selMat));
    for (const b of this.body.querySelectorAll<HTMLElement>('[data-page]')) b.setAttribute('aria-selected', String(this.journalOn === 'page' && b.dataset.page === this.selPage));
    for (const b of this.body.querySelectorAll<HTMLElement>('[data-moment]')) b.setAttribute('aria-selected', String(this.journalOn === 'moment' && b.dataset.moment === this.selMoment));
    for (const b of this.body.querySelectorAll<HTMLElement>('[data-bb]')) b.setAttribute('aria-selected', String(b.dataset.bb === this.selBot));
    const d = this.body.querySelector<HTMLElement>('#bpDetail');
    if (d) d.innerHTML = this.current === 'journal' ? this.pageText() : this.current === 'bloombot' ? this.botDetail() : this.detail();
    this.hushVoice();
    if (d && this.current === 'bloombot') d.scrollTop = 0; // #629: a new row's detail starts from its top
    if (this.current === 'bloombot') this.syncView();
    this.fitDetail();
  }

  /**
   * The Bloombot page's detail, when it is taller than its column (a long "how to learn it" at a big interface size)
   * and has no Show me where at its foot: its last paragraph becomes a stop the focus can reach (Enter or A on the
   * row, or right from the list), and the pad and keys scroll it into view there, so its end is never out of reach.
   */
  private fitDetail() {
    if (this.current !== 'bloombot') return;
    const d = this.body.querySelector<HTMLElement>('#bpDetail');
    const how = d?.querySelector<HTMLElement>('#bb-how');
    if (!d || !how) return;
    const stop = !d.querySelector('#bb-where') && d.scrollHeight > d.clientHeight + 1;
    if (stop) how.tabIndex = 0;
    else how.removeAttribute('tabindex');
    this.edge(d);
  }

  /**
   * The detail's bottom edge fades while there is more below, so a line cut by the edge reads as "more below" and
   * never as a line sliced in half (E25 playthrough, Deck 150%). Kept up to date as it scrolls.
   */
  private edge(d: HTMLElement) {
    // words still below the edge (not just the card's bottom padding, which would fade a last line that is whole)
    const last = d.lastElementChild?.getBoundingClientRect();
    d.classList.toggle('more', !!last && last.bottom > d.getBoundingClientRect().bottom + 0.5);
  }

  private move(act: string, n: string) {
    const sim = this.host.sim;
    const inv = sim.inventory;
    const name = itemCells(sim).find((c) => c.id === this.selMat)?.name ?? '';
    if (!inv.nearStore()) return this.say('Stand by the fountain, a chest or a woken landmark to move things.');
    let done = 0;
    if (act === 'depositAll') {
      done = inv.depositAll();
      this.say(done ? `Deposited everything: ${done} things` : 'Nothing to deposit');
    } else if (act === 'put') {
      done = inv.deposit(this.selMat, n === 'stack' ? undefined : Number(n));
      this.say(done ? `Deposited ${done} ${name}` : `No ${name} to deposit`);
    } else {
      done = inv.withdraw(this.selMat, n === 'stack' ? undefined : Number(n));
      this.say(done ? `Took ${done} ${name}` : `Bloombot can't carry any more ${name}`);
    }
    this.host.changed?.();
    this.refresh();
  }

  // ───────── Bloombot (#620) ─────────

  private bloombot(): string {
    const rows = bloombotRows(this.host.sim);
    if (!rows.some((r) => r.id === this.selBot)) this.selBot = (rows.find((r) => r.state === 'next') ?? rows[0])?.id;
    const row = (r: BloombotRow) =>
      `<button class="bb-row ${r.state}" role="option" id="bb-${r.id}" data-bb="${r.id}" aria-selected="${r.id === this.selBot}" aria-label="${esc(r.name + ', ' + stateWords(r))}">` +
      `<b class="bb-name">${esc(r.name)}</b>` +
      (r.kind === 'upgrade' ? `<span class="bb-pips" aria-hidden="true">${pips(r.level ?? 0, r.max ?? 3)}</span>` : '') +
      `<span class="bb-state">${esc(stateWords(r))}</span></button>`;
    const groups = BLOOMBOT_GROUPS.map((g) => {
      const list = rows.filter((r) => r.kind === g.kind);
      if (!list.length) return '';
      const id = `bbH-${g.kind}`;
      return `<h3 class="pn-label" id="${id}">${esc(g.title)} <span class="bb-count">${esc(g.note(list))}</span></h3><div class="bb-rows" role="listbox" aria-labelledby="${id}">${list.map(row).join('')}</div>`;
    }).join('');
    return `<div class="pn-split bb-split"><div class="pn-main bb-main">${groups}</div><aside class="pn-detail bp-detail bb-detail" id="bpDetail">${this.botDetail()}</aside></div>`;
  }

  private botDetail(): string {
    const r = bloombotRows(this.host.sim).find((x) => x.id === this.selBot);
    if (!r) return '';
    const level = r.kind === 'upgrade' ? `<p class="bb-level"><span class="bb-pips" aria-hidden="true">${pips(r.level ?? 0, r.max ?? 3)}</span>${esc(stateWords(r))}</p>` : `<p class="bb-level">${esc(stateWords(r))}</p>`;
    const where = r.where ? `<button class="pn-btn primary bb-where" id="bb-where" data-bbwhere="${r.id}">${icon('pin', 's')}Show me where</button>` : '';
    // #629: a slim head (the name and its level) stays at the top while the rest scrolls under it, so the name is
    // always in sight. Under it, what it does with the live look at Bloombot beside it, then how to get it and Show me
    // where: stepping to the button brings the whole of how to get it into view with it.
    const view = this.botView ? `<div class="bb-view" aria-hidden="true"></div>` : '';
    return (
      `<div class="bb-head">` +
      `<h3><span class="pn-badge">${icon(r.kind === 'move' || r.kind === 'move2' ? 'sprout' : r.kind === 'park' ? 'star' : r.kind === 'knack' ? 'heart' : 'spark')}</span>${esc(r.name)}</h3>` +
      level +
      `</div><div class="bb-about${view ? ' has-view' : ''}"><div class="bb-words"><p class="bb-does">${esc(r.does)}</p>` +
      (r.now ? `<p class="bb-now">${esc(r.now)}</p>` : '') +
      `</div>${view}</div>` +
      `<h4>${esc(howHeading(r))}</h4><p class="bb-how" id="bb-how">${esc(r.how)}</p>` +
      where
    );
  }

  // ───────── Requests ─────────

  private requests(): string {
    const rows = requestRows(this.host.sim);
    if (!rows.length) return `<p class="pn-empty bp-empty">No requests yet. Wake a Keeper and they’ll ask for help.</p>`;
    return (
      `<p class="pn-note bp-help">Press a request to pin it to the top of the screen.</p><ul class="bp-list">` +
      rows
        .map(
          (r) =>
            `<li><button class="bp-req" id="bpreq-${r.id}" data-pin="${r.id}" aria-pressed="${r.pinned}"><span class="pn-badge sun">${icon('list')}</span><b>${esc(r.keeper)}</b><span class="bp-where">${esc(r.region)}</span>${r.pinned ? `<em class="bp-pin">${icon('pin', 's')}Pinned</em>` : ''}<span class="bp-text">${esc(r.text)}</span></button></li>`,
        )
        .join('') +
      `</ul>`
    );
  }

  // ───────── Journal ─────────

  private journal(): string {
    const pages = journalPages(this.host.sim);
    const found = pages.filter((p) => p.found).length;
    this.selPage ??= pages.find((p) => p.found)?.id ?? pages[0]?.id;
    // #977: the story's moments that have played, to watch again
    const moments = momentRows(this.host.sim);
    if (!moments.some((m) => m.id === this.selMoment)) this.selMoment = moments[0]?.id;
    if (!this.selMoment) this.journalOn = 'page';
    const list = moments.length
      ? `<div class="bp-pages bp-moments" role="listbox" aria-labelledby="bpMomentsH">` +
        moments
          .map((m) => {
            const label = esc(m.title);
            const on = this.journalOn === 'moment' && m.id === this.selMoment;
            return `<button class="bp-page bp-moment" role="option" id="bpmoment-${m.id}" data-moment="${m.id}" aria-selected="${on}" aria-label="${label}"><span class="bp-pn">${icon('star', 's')}</span>${esc(m.title)}</button>`;
          })
          .join('') +
        `</div>`
      : `<p class="pn-empty bp-empty">The big moments of Bloombot’s story are kept here once they’ve happened, so you can watch them again.</p>`;
    // #984: his notes in the park, once one has been read (listed like the pages, read and heard the same way)
    const noteList = noteRows(this.host.sim);
    const notes = noteList.length
      ? `<h3 class="pn-label bp-notes-h" id="bpNotesH">His notes in the park</h3><div class="bp-pages bp-notes" role="listbox" aria-labelledby="bpNotesH">` +
        noteList.map((n) => `<button class="bp-page bp-note" role="option" id="bppage-${n.id.replace(':', '-')}" data-page="${n.id}" aria-selected="${this.journalOn === 'page' && n.id === this.selPage}" aria-label="${esc(n.title)}"><span class="bp-pn">${icon('book', 's')}</span>${esc(n.title)}</button>`).join('') +
        `</div>`
      : '';
    return (
      `<div class="pn-split"><div class="pn-main"><p class="pn-note bp-help">${found} of ${pages.length} pages found.</p><div class="bp-pages" role="listbox" aria-label="Journal pages">` +
      pages.map((p) => `<button class="bp-page${p.found ? '' : ' unseen'}" role="option" id="bppage-${p.id}" data-page="${p.id}" aria-selected="${this.journalOn === 'page' && p.id === this.selPage}" aria-label="Page ${p.n}: ${esc(p.title)}"><span class="bp-pn">${p.n}</span>${esc(p.title)}</button>`).join('') +
      `</div>${notes}<h3 class="pn-label bp-moments-h" id="bpMomentsH">Moments to watch again</h3>${list}</div><aside class="pn-detail bp-detail bp-read" id="bpDetail">${this.pageText()}</aside></div>`
    );
  }

  private pageText(): string {
    if (this.journalOn === 'moment') return this.momentText();
    const note = noteRows(this.host.sim).find((x) => x.id === this.selPage);
    if (note) return `<h3><span class="pn-badge">${icon('book')}</span>${esc(note.title)}</h3><p class="bp-prose">${esc(this.host.keys?.(note.text) ?? note.text)}</p>${this.host.voice?.has(note.id) ? `<button class="pn-btn bp-listen" id="bp-listen" data-listen="${note.id}" aria-pressed="${this.voicePage === note.id}">${this.listenLabel(note.id)}</button>` : ''}`;
    const p = journalPages(this.host.sim).find((x) => x.id === this.selPage);
    return p ? `<h3><span class="pn-badge">${icon('book')}</span>Page ${p.n}: ${esc(p.title)}</h3>${p.picture && pagePicture(p.picture) ? `<img class="bp-pic" src="${pagePicture(p.picture)}" alt="His pencil drawing on the page">` : ''}<p class="bp-prose">${esc(this.host.keys?.(p.text) ?? p.text)}</p>${p.found && this.host.voice?.has(p.id) ? `<button class="pn-btn bp-listen" id="bp-listen" data-listen="${p.id}" aria-pressed="${this.voicePage === p.id}">${this.listenLabel(p.id)}</button>` : ''}` : '';
  }

  /** #977: a moment's detail: its name, the part of the story it's from, and Watch again. */
  private momentText(): string {
    const m = momentRows(this.host.sim).find((x) => x.id === this.selMoment);
    if (!m) return '';
    const watch = this.host.replayScene ? `<button class="pn-btn primary bp-watch" id="bp-watch" data-watch="${m.id}">${icon('star', 's')}Watch again</button>` : '';
    return `<h3><span class="pn-badge">${icon('star')}</span>${esc(m.title)}</h3><p class="bp-prose">${esc(m.where)}</p>${watch}`;
  }

  // ───────── Collection ─────────

  private collection(): string {
    if (this.selectedSketch) return `<div class="bp-group"><h3>${esc(this.selectedSketch.title)}</h3>
      ${sketchPage(this.selectedSketch)}
      <button class="pn-btn" data-sketch-back>Back to Collection</button></div>`;
    const shown = this.selectedPhoto ? [...(this.album?.best() ?? []), ...(this.album?.others() ?? [])].find((p) => p.id === this.selectedPhoto) : undefined;
    if (shown && this.album)
      return `<div class="bp-group bp-photo-view"><h3>${shown.best ? 'One of your best' : 'A small copy'} <span class="bp-gcount">${shown.w} × ${shown.h}</span></h3>
      <img src="${esc(this.album.url(shown.id))}" alt="A picture you took">
      <div class="bp-photo-row"><button class="pn-btn" data-album-back>Back to Collection</button>
      <button class="pn-btn" data-album-file>Save as a file</button>
      <button class="pn-btn" data-album-delete>${this.deleting ? 'Yes, delete it' : 'Delete'}</button></div></div>`;
    this.selectedPhoto = undefined;
    const pages = this.savedSketches?.() ?? [];
    const thumbs = (list: readonly { id: string }[]) => `<ul>${list.map((p, i) => `<li><button class="bp-shot" data-album="${esc(p.id)}" aria-label="Picture ${i + 1}"><img src="${esc(this.album!.url(p.id))}" alt="" loading="lazy"></button></li>`).join('')}</ul>`;
    const best = this.album?.best() ?? [];
    const others = this.album?.others() ?? [];
    const photos = this.album
      ? `<section class="bp-group bp-photos" aria-labelledby="bp-photo-title"><h3 id="bp-photo-title">Your photos <span class="bp-gcount">${best.length + others.length}</span></h3>` +
        (best.length + others.length
          ? (best.length ? `<p class="bp-sub">Your best: ${best.length} of ${this.album.bestMax}</p>${thumbs(best)}` : '') + (others.length ? `<p class="bp-sub">Small copies: ${others.length}</p>${thumbs(others)}` : '')
          : `<p class="pn-empty bp-empty">Pictures you save in photo mode are kept here.</p>`) +
        `</section>`
      : '';
    const sketches = pages.length ? `<section class="bp-group bp-sketches" aria-labelledby="bp-sketch-title">
      <h3 id="bp-sketch-title">Tide’s sketches <span class="bp-gcount">${pages.length}</span></h3>
      <ul>${pages.map((page) => `<li><button class="pn-btn" id="bp-sketch-${page.seed}" data-sketch="${page.seed}">${esc(page.title)}<small>${esc(page.note)}</small></button></li>`).join('')}</ul></section>` : '';
    return `<div class="bp-groups">${photos}${sketches}${collection(this.host.sim)
      .map(
        (g, i) =>
          `<section class="bp-group" tabindex="0" role="group" aria-labelledby="bpg-${i}"><h3 id="bpg-${i}">${esc(g.title)} <span class="bp-gcount">${esc(g.count)}</span></h3>` +
          (g.rows.length ? `<ul>${g.rows.map((r) => `<li class="${r.found ? '' : 'unseen'}"><b>${esc(r.name)}</b> <span>${esc(r.detail)}</span></li>`).join('')}</ul>` : `<p class="pn-empty bp-empty">${esc(g.empty)}</p>`) +
          `</section>`,
      )
      .join('')}</div>`;
  }

  // ───────── Blueprints ─────────

  private blueprints(): string {
    const rows = blueprintRows(this.host.sim);
    const found = rows.filter(r => r.found);
    const key = this.host.buildKey?.();
    const tip = key ? `Close the backpack and press ${esc(key)} to open Build.` : 'Open Build from the shortcut bar.';
    const list = found.map(r => `<li><b>${esc(r.name)}</b> <span>${esc(r.where)}</span></li>`).join('');
    const missing = found.length < rows.length ? '<p>Look for more blueprints in buried boxes.</p>' : '';
    return `<section class="bp-group" tabindex="0" role="group" aria-labelledby="bpbh"><h3 id="bpbh">Blueprints <span class="bp-gcount">${found.length} of ${rows.length}</span></h3><p>Basic plans are already available. ${tip}</p>${list ? `<ul>${list}</ul>` : ''}${missing}</section>`;
  }

  private click(t: HTMLElement) {
    // #photo-2: the album: open a picture, save it as a file, delete it (asked twice)
    if (t.closest('[data-album-back]')) return this.back();
    if (t.closest('[data-album-file]') && this.selectedPhoto) return this.album?.exportFile(this.selectedPhoto);
    if (t.closest('[data-album-delete]') && this.selectedPhoto) {
      if (!this.deleting) {
        this.deleting = true;
        this.show('collection');
        this.body.querySelector<HTMLElement>('[data-album-delete]')?.focus();
        return;
      }
      const id = this.selectedPhoto;
      this.deleting = false;
      this.selectedPhoto = undefined;
      void this.album?.remove(id).then(() => this.isOpen && this.current === 'collection' && this.show('collection'));
      return;
    }
    const shot = t.closest<HTMLElement>('[data-album]');
    if (shot) {
      this.selectedPhoto = shot.dataset.album;
      this.deleting = false;
      this.show('collection');
      this.body.querySelector<HTMLElement>('[data-album-back]')?.focus();
      return;
    }
    if (t.closest('[data-sketch-back]')) return this.back();
    const sketch = t.closest<HTMLElement>('[data-sketch]');
    if (sketch) {
      this.selectedSketch = this.savedSketches?.().find((page) => page.seed === Number(sketch.dataset.sketch));
      this.show('collection');
      this.body.querySelector<HTMLElement>('[data-sketch-back]')?.focus();
      return;
    }
    // #984: Listen: he reads the page aloud; Stop while he does
    const listen = t.closest<HTMLElement>('[data-listen]');
    if (listen) {
      const id = listen.dataset.listen!;
      if (this.voicePage === id) this.hushVoice(true);
      else this.readAloud(id);
      this.listenButton();
      return;
    }
    // #977: Watch again: the backpack closes and the moment plays
    const watch = t.closest<HTMLElement>('[data-watch]');
    if (watch) {
      if (!this.host.replayScene) return;
      this.close();
      this.host.replayScene(watch.dataset.watch!);
      return;
    }
    const moment = t.closest<HTMLElement>('[data-moment]');
    if (moment) {
      this.selMoment = moment.dataset.moment;
      this.journalOn = 'moment';
      this.select();
      this.bar();
      // Enter or A on a moment steps to its Watch again
      this.body.querySelector<HTMLElement>('#bp-watch')?.focus({ focusVisible: true } as FocusOptions);
      return;
    }
    const go = t.closest<HTMLElement>('[data-bbwhere]');
    if (go) {
      const r = bloombotRows(this.host.sim).find((x) => x.id === go.dataset.bbwhere);
      if (r?.where && this.host.showWhere) {
        this.close();
        this.host.showWhere(r.where);
      }
      return;
    }
    const bb = t.closest<HTMLElement>('[data-bb]');
    if (bb) {
      this.selBot = bb.dataset.bb;
      this.select();
      // Enter or A on a row steps to its Show me where, or (a detail too tall to show whole) to its last lines
      const to = this.body.querySelector<HTMLElement>('#bb-where') ?? this.body.querySelector<HTMLElement>('#bb-how[tabindex="0"]');
      to?.focus({ focusVisible: true } as FocusOptions);
      to?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const eat = t.closest<HTMLElement>('[data-eat]');
    if (eat) {
      // #874: eat one of this item (a meal, or any snack)
      const r = this.host.sim.charge.eat(eat.dataset.eat as Parameters<Sim['charge']['eat']>[0]);
      this.say(typeof r === 'object' ? `Eating ${r.name}` : r === 'full' ? 'Fully charged' : r === 'busy' ? 'Still eating' : 'None left to eat');
      this.host.changed?.();
      return this.refresh();
    }
    const mv = t.closest<HTMLElement>('[data-move]');
    if (mv) return mv.getAttribute('aria-disabled') ? this.say(this.host.sim.inventory.nearStore() ? 'Nothing to move' : 'Stand by the fountain, a chest or a woken landmark to move things.') : this.move(mv.dataset.move!, mv.dataset.n!);
    const pin = t.closest<HTMLElement>('[data-pin]');
    if (pin) {
      pinRequest(this.host.sim, pin.dataset.pin!);
      const r = requestRows(this.host.sim).find((x) => x.pinned);
      this.say(r ? `Pinned: ${r.keeper}'s request` : '');
      this.host.changed?.();
      return this.refresh();
    }
    const cell = t.closest<HTMLElement>('[data-mat], [data-page]');
    if (cell?.dataset.mat) this.selMat = cell.dataset.mat as ItemId;
    if (cell?.dataset.page) {
      this.selPage = cell.dataset.page;
      this.journalOn = 'page';
      this.bar();
    }
    if (cell) this.select();
    // Enter or A on a material steps into its moves (the grid beside it would change the selection on the way)
    if (cell?.dataset.mat) this.body.querySelector<HTMLElement>('#bpDetail [data-move]:not([aria-disabled])')?.focus({ focusVisible: true } as FocusOptions);
  }
}
