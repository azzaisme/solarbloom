import { saveLayout } from '../core/SaveLayout';
import { createInitialState, GROUND, SAVE_VERSION } from '../core/GameState';
import type { Grid } from '../core/Grid';
import { packChunk } from '../core/TilePack';
import type { GameState } from '../core/types';
import { TIERS } from '../data/salvage';
import { clockHours, gameDayOf, gameFraction, realFraction } from '../gameplay/Clock';
import { migrateSave } from '../core/SaveMigrations';
import { SKETCH_CAP, SKETCH_MAX_CHARS, sketchStore, type SketchStore } from './SketchStore';

/** The single save from before E22.12; it moves to slot 1 the first time the game starts. */
export const SAVE_KEY = 'solarbloom.save';
/** E22.12: three save slots. */
export const SLOT_COUNT = 3;
export type Slot = 1 | 2 | 3;
/** A slot's save (`solarbloom.save.1`…`.3`; three files on the Deck). */
export const slotKey = (slot: Slot) => `${SAVE_KEY}.${slot}`;
/** The small header stored beside a slot's save, so the title screen never parses whole saves. */
export const headerKey = (slot: Slot) => `${SAVE_KEY}.${slot}.head`;
/** Tide's pages from before they moved to IndexedDB (SketchStore); moved over the first time a garden opens. */
export const sketchKey = (slot: Slot) => `${slotKey(slot)}.sketches`;
/** Stability: the save before the newest, a few minutes older; a newest save that can't be read falls back to it. */
export const prevKey = (slot: Slot) => `${slotKey(slot)}.prev`;
/** Stability: the list of a slot's `.backup.<time>` copies, oldest first (so old ones can be let go). */
const backupsKey = (slot: Slot) => `${slotKey(slot)}.backups`;
/** Unreadable saves kept per slot; older ones are removed. */
export const MAX_BACKUPS = 3;

export interface SavedSketch {
  seed: number;
  title: string;
  note: string;
  image: string;
  photo?: 'first' | 'photo';
}

/** E22.12: what the title screen shows for a slot. */
export interface SlotHeader {
  name: string;
  /** E21's day number, when its clock exists */
  day?: number;
  /** seconds played */
  played: number;
  /** the fountain's step, in words */
  step: string;
  /** E23.11: the fountain's steps done (0 … 5), so the title can say "Step 3 of 5"; missing on older headers */
  steps?: number;
  /** E23.11: the time of day when it was saved (morning, afternoon, evening, night); missing on older headers */
  daypart?: DayPart;
  /** the region bloombot was last in */
  region: string;
  /** SAVE_VERSION when written (E23.1.1); missing on headers from before it */
  version?: number;
  /** E23.1.1: the save is from an earlier version and starts fresh (worked out when the slots are listed) */
  old?: boolean;
  /** A headerless occupied slot that needs a different map. */
  layoutBlocked?: boolean;
  savedAt: number;
}
/** E23.11: the time of day a garden was left at, as the title's slot card says it. */
export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';
/** The part of the day at a clock hour (0 … 24). */
export function dayPartAt(hours: number): DayPart {
  if (hours >= 5 && hours < 12) return 'morning';
  if (hours >= 12 && hours < 17) return 'afternoon';
  if (hours >= 17 && hours < 21) return 'evening';
  return 'night';
}
/** Prefix of a gzip-compressed, base64 save. Anything else is plain JSON. */
const Z = 'SB4z:';

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

type ParsedSlot = GameState | 'scrapped' | 'layoutBlocked' | undefined;

export interface LoadResult {
  state?: GameState;
  /** Keep the original slot intact and stop before creating an autosaving game. */
  layoutBlocked?: boolean;
  /** An unreadable or newer save was copied here instead of being overwritten. */
  backedUpAs?: string;
  /** A save from an earlier version was discarded: the game starts fresh (E23.1.1: with a calm note). */
  scrapped?: boolean;
  /** Stability: the newest save couldn't be read, so this is the one before it (`.prev`). */
  fromPrevious?: boolean;
}

/**
 * Steam Deck (#243): saves as files. `files` reads and writes the user data folder (the desktop wrapper's
 * preload provides it); `local` is browser storage. The first read of a key the files don't have yet takes it
 * from browser storage and writes it to a file (a one-time import), so an earlier browser-storage save carries
 * over. Everything after that goes to files only.
 */
export function fileBackedStorage(files: StorageLike, local?: StorageLike): StorageLike {
  return {
    getItem(k) {
      const v = files.getItem(k);
      if (v !== null) return v;
      let old: string | null = null;
      try {
        old = local?.getItem(k) ?? null;
      } catch {
        /* browser storage blocked */
      }
      if (old !== null) files.setItem(k, old);
      return old;
    },
    setItem: (k, v) => files.setItem(k, v),
    removeItem(k) {
      files.removeItem(k);
      try {
        local?.removeItem(k); // or the import would bring a cleared save back
      } catch {
        /* browser storage blocked */
      }
    },
  };
}

function safeStorage(): StorageLike | undefined {
  let local: StorageLike | undefined;
  try {
    local = typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    local = undefined;
  }
  const files = (globalThis as { solarbloomDesktop?: { saves?: StorageLike } }).solarbloomDesktop?.saves;
  return files ? fileBackedStorage(files, local) : local;
}

/** The world the Sim attached to its state (non-enumerable, so plain JSON never includes it). */
function worldOf(state: GameState): Grid | undefined {
  return (state as unknown as { world?: Grid }).world;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/**
 * Save format v4 (the endless city). Tiles are saved per chunk as deltas from generation (TilePack): untouched
 * chunks cost nothing. Saves older than v4 are discarded (the rooftop-era game is gone); newer or unreadable
 * saves are backed up, never overwritten. Chain queues are transient and intentionally not saved.
 */
export class SaveService {
  /** where this service reads and writes: a slot's key */
  readonly key: string;

  constructor(
    private storage: StorageLike | undefined = safeStorage(),
    readonly slot: Slot = 1,
    private sketchBook: SketchStore = sketchStore(),
  ) {
    this.key = slotKey(slot);
  }

  /** E22.12: the game fills in what a header needs that the state doesn't say (the region, from bloombot). */
  headerExtra?: () => Partial<SlotHeader>;

  /**
   * E22.12: the save from before slots (`solarbloom.save`) becomes slot 1, once. It is copied first and removed
   * only after the copy is written, so a full or blocked storage keeps it where it was.
   */
  migrateLegacy(): boolean {
    try {
      const st = this.storage;
      if (!st) return false;
      const old = st.getItem(SAVE_KEY);
      if (old === null || st.getItem(slotKey(1)) !== null) return false;
      st.setItem(slotKey(1), old);
      st.removeItem(SAVE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  /** E22.12: a slot's header as the title screen shows it, without reading the save. */
  readHeader(slot: Slot = this.slot): SlotHeader | undefined {
    try {
      const raw = this.storage?.getItem(headerKey(slot));
      return raw ? (JSON.parse(raw) as SlotHeader) : undefined;
    } catch {
      return undefined;
    }
  }

  /** Is there a save in a slot? */
  hasSave(slot: Slot = this.slot): boolean {
    try {
      return !!this.storage?.getItem(slotKey(slot));
    } catch {
      return false;
    }
  }

  /** The header for a state (its name kept from the slot's header when there is one). */
  headerFor(state: GameState): SlotHeader {
    const prev = this.readHeader();
    // E21.6: the fountain's step by its name
    const tier = state.salvage?.tier ?? 0;
    const step = tier > 0 ? `Fountain: ${TIERS[tier - 1].name}` : 'The fountain is dry';
    return {
      name: prev?.name ?? `Garden ${this.slot}`,
      day: gameDayOf(state),
      played: Math.round(state.time ?? 0),
      step,
      steps: Math.min(TIERS.length, tier),
      daypart: dayPartAt(clockHours(state.clock?.real ? realFraction(new Date(this.now())) : gameFraction(state))),
      region: prev?.region ?? 'The park',
      version: SAVE_VERSION,
      ...this.headerExtra?.(),
      savedAt: this.now(),
    };
  }

  writeHeader(state: GameState) {
    try {
      this.storage?.setItem(headerKey(this.slot), JSON.stringify(this.headerFor(state)));
    } catch {
      /* storage full: the save itself matters more */
    }
  }

  /** E22.12: renames a slot (its header only). */
  rename(name: string, slot: Slot = this.slot) {
    const h = this.readHeader(slot);
    if (!h) return false;
    try {
      this.storage?.setItem(headerKey(slot), JSON.stringify({ ...h, name: name.trim().slice(0, 40) || h.name }));
      return true;
    } catch {
      return false;
    }
  }

  /** Tide's pages for this garden, newest first (from memory once loadSketches has run). */
  sketches(): SavedSketch[] {
    return (this.sketchBook.cached(this.slot) ?? this.legacySketches()).filter(validSketch);
  }

  /** Pages still in localStorage from before SketchStore. */
  private legacySketches(): SavedSketch[] {
    try {
      const pages: unknown = JSON.parse(this.storage?.getItem(sketchKey(this.slot)) ?? '[]');
      return Array.isArray(pages) ? pages.filter(validSketch) : [];
    } catch {
      return [];
    }
  }

  /** Whether the garden has no room for another page. */
  sketchesFull(): boolean {
    return this.sketches().length >= SKETCH_CAP;
  }

  /**
   * Reads this garden's pages into memory, first moving any still in localStorage into the store (the old key is
   * removed only after every page is written). False if the store couldn't be read (the old pages still show).
   */
  async loadSketches(): Promise<boolean> {
    try {
      const have = await this.sketchBook.load(this.slot);
      const old = this.legacySketches();
      if (old.length) {
        const now = Date.now();
        // the old list is newest first: keep that order
        for (let i = old.length - 1; i >= 0; i--) if (!have.some((p) => p.seed === old[i].seed)) await this.sketchBook.put(this.slot, old[i], now - i);
        this.storage?.removeItem(sketchKey(this.slot));
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Keeps a page. False if it's malformed, the garden is full, or the store refused it. */
  async keepSketch(page: SavedSketch): Promise<boolean> {
    try {
      // a store not read yet this page: read it first, so the cap and the order count every page
      if (!this.sketchBook.cached(this.slot)) await this.loadSketches();
      const pages = this.sketches();
      if (pages.some((old) => old.seed === page.seed)) return true;
      if (!validSketch(page) || pages.length >= SKETCH_CAP) return false;
      await this.sketchBook.put(this.slot, page);
      return true;
    } catch {
      return false;
    }
  }

  /** E22.12: deletes a slot's save and header (its backups stay). */
  deleteSlot(slot: Slot = this.slot) {
    try {
      this.storage?.removeItem(slotKey(slot));
      this.storage?.removeItem(prevKey(slot));
      this.storage?.removeItem(headerKey(slot));
      this.storage?.removeItem(sketchKey(slot));
    } catch {
      /* ignore */
    }
    void this.sketchBook.clear(slot).catch(() => {});
  }

  /** E22.12: every slot's header (undefined for an empty slot). A save without a header gets one (one parse). */
  async slots(): Promise<(SlotHeader | undefined)[]> {
    this.migrateLegacy();
    const out: (SlotHeader | undefined)[] = [];
    for (let i = 1; i <= SLOT_COUNT; i++) {
      const slot = i as Slot;
      if (!this.hasSave(slot)) {
        out.push(undefined);
        continue;
      }
      let h = this.readHeader(slot);
      if (!h) {
        const svc = new SaveService(this.storage, slot);
        svc.now = this.now;
        const r = await svc.loadResultAsync();
        // An occupied slot without a header must never offer an unconfirmed new game.
        if (r.layoutBlocked) {
          h = { name: `Garden ${slot}`, played: 0, step: '', region: '', savedAt: 0, version: SAVE_VERSION, layoutBlocked: true };
        }
        if (r.state) {
          svc.writeHeader(r.state);
          h = svc.readHeader(slot);
        }
      }
      // E23.1.1: a garden from an earlier version can't be loaded: the title offers to start it fresh
      out.push(h && { ...h, old: (h.version ?? 0) < SAVE_VERSION });
    }
    return out;
  }

  /** Wall clock for `savedAt`, shared by every SaveService (tests fix it to compare saves byte for byte). */
  static clock: () => number = () => Date.now();
  /** This service's clock (defaults to the shared one). */
  now: () => number = () => SaveService.clock();

  /** Packs changed chunks (re-packing only chunks touched since the last save). */
  packTiles(state: GameState): Record<string, string> {
    const world = worldOf(state);
    if (!world) return state.tiles ?? {};
    const out: Record<string, string> = { ...world.pending };
    for (const c of world.loadedChunks()) {
      if (c.dirty || c.packed === undefined) {
        c.packed = packChunk(c, world.seed, world.layer(c.layer)!);
        c.dirty = false;
      }
      if (c.packed) out[c.key] = c.packed;
    }
    // Stable key order, so a save is byte-identical whether its chunks were loaded or still pending.
    const sorted: Record<string, string> = {};
    for (const k of Object.keys(out).sort()) sorted[k] = out[k];
    return sorted;
  }

  /**
   * The save as JSON. The tiles object is spliced in from per-chunk fragments: packed strings only use
   * characters JSON never escapes, so a big city's 2 MB of tiles costs a join, not a full re-stringify.
   */
  serialize(state: GameState): string {
    const layoutKey = saveLayout(state);
    const world = worldOf(state);
    if (!layoutKey || (world && (
      world.seed !== state.seed ||
      world.groundGeneration !== world.layer(GROUND)?.gen ||
      world.groundGeneration !== state.layers.find((l) => l.id === GROUND)?.gen
    ))) {
      throw new Error('Cannot save a settlement against a different ground layout');
    }
    const tiles = this.packTiles(state);
    const base = JSON.stringify({ ...state, layoutKey, savedAt: this.now(), tiles: undefined });
    const frag = Object.keys(tiles)
      .map((k) => `"${k}":"${tiles[k]}"`)
      .join(',');
    return `${base.slice(0, -1)}${base.length > 2 ? ',' : ''}"tiles":{${frag}}}`;
  }

  /** gzip + base64 when the platform has CompressionStream; plain JSON otherwise. */
  async serializeCompressed(state: GameState): Promise<string> {
    let t = performance.now();
    const json = this.serialize(state);
    this.timings.serialize = performance.now() - t;
    if (typeof CompressionStream === 'undefined') return json;
    const gz = await pipe(new TextEncoder().encode(json), new CompressionStream('gzip')); // off the main thread
    t = performance.now();
    const out = Z + toBase64(gz);
    this.timings.encode = performance.now() - t;
    return out;
  }

  /** Main-thread cost of the last autosave's steps, ms (the perf harness checks each stays under a frame). */
  readonly timings = { serialize: 0, encode: 0, write: 0 };

  static async decode(raw: string): Promise<string> {
    if (!raw.startsWith(Z)) return raw;
    return new TextDecoder().decode(await pipe(fromBase64(raw.slice(Z.length)), new DecompressionStream('gzip')));
  }

  /** Parses a plain-JSON save. Returns 'scrapped' for saves from an earlier version, undefined for unreadable/newer ones. */
  parse(json: string): GameState | 'scrapped' | undefined {
    const result = this.parseSlot(json);
    return result === 'layoutBlocked' ? undefined : result;
  }

  private parseSlot(json: string): ParsedSlot {
    try {
      const s = JSON.parse(json) as GameState;
      if (!s || typeof s.version !== 'number') return undefined;
      if (s.version < SAVE_VERSION) return 'scrapped';
      if (s.version > SAVE_VERSION) return undefined;
      const key = saveLayout(s);
      if (!key) return 'layoutBlocked';
      s.layoutKey = key;
      // Fill any fields added after this save was written.
      const base = createInitialState(s.seed);
      // E23.1.4: the energy, water and biomass counters are gone; a save written while they existed drops them
      const old = s as unknown as Record<string, unknown>;
      delete old.resources;
      delete old.caps;
      delete old.harvestReadyAt;
      delete old.relayBonus; // E23.12 (#528): Golden Relay is a gold relay now, not a stored bonus
      return migrateSave({
        ...base,
        ...s,
        cat: { ...base.cat, ...s.cat },
        progression: { ...base.progression, ...s.progression },
        stats: { ...base.stats, ...s.stats, firsts: { ...(s.stats?.firsts ?? {}) } },
        // #981: never a new game's 'lamps moved' mark: a save without it is from before, and migrateSave keeps its lamps
        salvage: { ...base.salvage, lampsMoved: undefined, ...s.salvage },
        // #977: never a new garden's empty story: a save without one is from before the story, and migrateSave works
        // out what it has passed
        story: s.story,
      });
    } catch {
      return undefined;
    }
  }

  /** Plain-JSON round trip (tests, tools). Pre-city saves come back undefined. */
  deserialize(json: string): GameState | undefined {
    const r = this.parse(json);
    return r === 'scrapped' ? undefined : r;
  }

  /** Synchronous, uncompressed save: for page unload, when there is no time to compress. */
  save(state: GameState): boolean {
    let data: string;
    try {
      data = this.serialize(state);
    } catch {
      return false;
    }
    if (!this.put(data)) return false;
    this.writeHeader(state);
    return true;
  }

  /**
   * Writes the slot. When storage is full, the previous save (`.prev`) gives way to the newest one, which matters
   * more; a refused write leaves the save that was there.
   */
  private put(data: string): boolean {
    const st = this.storage;
    if (!st) return false;
    try {
      st.setItem(this.key, data);
      return true;
    } catch {
      /* full? make room */
    }
    try {
      if (st.getItem(prevKey(this.slot)) === null) return false;
      st.removeItem(prevKey(this.slot));
      st.setItem(this.key, data);
      return true;
    } catch {
      return false;
    }
  }

  /** Writes an already-serialized save. False if storage refused it (full, private mode). */
  write(data: string): boolean {
    const t = performance.now();
    const ok = this.put(data);
    this.timings.write = performance.now() - t;
    return ok;
  }

  /** Compressed save (autosave). Resolves false if storage refused it (full, private mode). */
  async saveCompressed(state: GameState): Promise<boolean> {
    try {
      const data = await this.serializeCompressed(state);
      if (!this.put(data)) return false;
      this.writeHeader(state);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Stability: the save in the slot becomes `.prev` before a new one is written (the game calls this at most every
   * few minutes). A storage too full for the copy keeps the old `.prev`; the save itself matters more.
   */
  keepPrevious(): boolean {
    try {
      const cur = this.storage?.getItem(this.key);
      if (!cur) return false;
      this.storage!.setItem(prevKey(this.slot), cur);
      return true;
    } catch {
      return false;
    }
  }

  /** Keeps an unreadable save as `.backup.<time>`, letting the oldest go past MAX_BACKUPS. */
  private backup(raw: string): string {
    const key = `${this.key}.backup.${Date.now()}`;
    const st = this.storage;
    try {
      st?.setItem(key, raw);
    } catch {
      /* storage full: nothing more we can do */
    }
    try {
      let list: string[] = [];
      try {
        const v: unknown = JSON.parse(st?.getItem(backupsKey(this.slot)) ?? '[]');
        if (Array.isArray(v)) list = v.filter((k): k is string => typeof k === 'string');
      } catch {
        /* a broken list starts again */
      }
      // backups from before the list (browser storage can say which keys it has)
      const ls = st as Partial<Storage> | undefined;
      if (typeof ls?.length === 'number' && typeof ls.key === 'function') {
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k?.startsWith(`${this.key}.backup.`) && !list.includes(k)) list.push(k);
        }
      }
      if (!list.includes(key)) list.push(key);
      const at = (k: string) => Number(k.slice(k.lastIndexOf('.') + 1)) || 0;
      list.sort((a, b) => at(a) - at(b));
      while (list.length > MAX_BACKUPS) st?.removeItem(list.shift()!);
      st?.setItem(backupsKey(this.slot), JSON.stringify(list));
    } catch {
      /* the backup itself is written */
    }
    return key;
  }

  /**
   * The slot's save could not be read: it is kept as a backup, and the save before it (`.prev`) opens instead, if
   * that one reads. `.prev` is copied back into the slot so the next save's `.prev` is a good one too.
   */
  private handle(raw: string, parsed: ParsedSlot, previous?: { raw: string; parsed: ParsedSlot }): LoadResult {
    if (parsed === 'layoutBlocked') return { layoutBlocked: true };
    if (parsed === 'scrapped') {
      this.clear();
      return { scrapped: true };
    }
    if (parsed) return { state: parsed };
    const older = previous?.parsed;
    if (older === 'layoutBlocked') return { layoutBlocked: true };
    const backedUpAs = this.backup(raw);
    if (previous && older && older !== 'scrapped') {
      try {
        this.storage?.setItem(this.key, previous.raw);
      } catch {
        /* it still opens; the next save writes the slot */
      }
      return { state: older, backedUpAs, fromPrevious: true };
    }
    return { backedUpAs };
  }

  private prevRaw(): string | undefined {
    try {
      return this.storage?.getItem(prevKey(this.slot)) ?? undefined;
    } catch {
      return undefined;
    }
  }

  /** Loads a plain-JSON save synchronously (a compressed save needs loadResultAsync). */
  loadResult(): LoadResult {
    if (this.slot === 1) this.migrateLegacy();
    try {
      const raw = this.storage?.getItem(this.key);
      if (!raw) return {};
      // A synchronous reader cannot verify a compressed layout. Never restore
      // an older plain snapshot over a perfectly good compressed settlement.
      const read = (data: string): ParsedSlot => data.startsWith(Z) ? 'layoutBlocked' : this.parseSlot(data);
      const first = read(raw);
      const prev = first ? undefined : this.prevRaw();
      return this.handle(raw, first, prev ? { raw: prev, parsed: read(prev) } : undefined);
    } catch {
      return {};
    }
  }

  async loadResultAsync(): Promise<LoadResult> {
    if (this.slot === 1) this.migrateLegacy();
    let raw: string | null | undefined;
    try {
      raw = this.storage?.getItem(this.key);
    } catch {
      return {};
    }
    if (!raw) return {};
    const first = await this.readAsync(raw);
    const prev = first ? undefined : this.prevRaw();
    return this.handle(raw, first, prev ? { raw: prev, parsed: await this.readAsync(prev) } : undefined);
  }

  private async readAsync(raw: string): Promise<ParsedSlot> {
    if (raw.startsWith(Z) && typeof DecompressionStream === 'undefined') return 'layoutBlocked';
    try {
      return this.parseSlot(await SaveService.decode(raw));
    } catch {
      return undefined;
    }
  }

  /**
   * E23.1.1: whether the save in this slot is from an earlier version (it would start fresh when loaded), without
   * loading or clearing it. The title asks the new-garden question before a Load that would start fresh.
   */
  async fromEarlierVersion(): Promise<boolean> {
    try {
      const raw = this.storage?.getItem(this.key);
      if (!raw) return false;
      const s = JSON.parse(await SaveService.decode(raw)) as { version?: unknown };
      return typeof s?.version === 'number' && s.version < SAVE_VERSION;
    } catch {
      return false;
    }
  }

  load(): GameState | undefined {
    return this.loadResult().state;
  }

  clear() {
    try {
      this.storage?.removeItem(this.key);
      this.storage?.removeItem(prevKey(this.slot));
      this.storage?.removeItem(headerKey(this.slot));
    } catch {
      /* ignore */
    }
  }
}

/** A page the book can show: a whole number seed, words, and a JPEG within SKETCH_MAX_CHARS. */
function validSketch(page: unknown): page is SavedSketch {
  const p = page as SavedSketch;
  return !!p && Number.isInteger(p.seed) && typeof p.title === 'string' && typeof p.note === 'string' &&
    typeof p.image === 'string' && p.image.length <= SKETCH_MAX_CHARS && /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.image);
}
