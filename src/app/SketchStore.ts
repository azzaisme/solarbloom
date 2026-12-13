import type { SavedSketch, Slot } from './SaveService';

/**
 * Stability (8 Dec 2026): Tide's sketch pages live in IndexedDB, beside the photo album, not in localStorage. As JPEG
 * data URLs in localStorage they shared its ~5 MB with all three gardens' saves, so enough pages would make every
 * autosave fail. Each page is a row keyed by slot and seed. The pages a garden has are also kept in memory once
 * loaded, so the backpack and Tide's book read them without waiting.
 */

/** Pages a garden keeps at most (Tide stops drawing new ones when it's full; the book says so). */
export const SKETCH_CAP = 120;
/** A page's image may be at most this long (a 480 × 400 JPEG is about 60–120 k characters). */
export const SKETCH_MAX_CHARS = 600_000;

export interface StoredSketch extends SavedSketch {
  /** when it was kept (newest first in the book) */
  at: number;
}

export abstract class SketchStore {
  private cache = new Map<Slot, StoredSketch[]>();

  /** The pages in memory (undefined until load). Newest first. */
  cached(slot: Slot): SavedSketch[] | undefined {
    return this.cache.get(slot)?.map(strip);
  }

  /** Reads a garden's pages from disk into memory. */
  async load(slot: Slot): Promise<SavedSketch[]> {
    const rows = await this.readAll(slot);
    rows.sort((a, b) => b.at - a.at);
    this.cache.set(slot, rows);
    return rows.map(strip);
  }

  /** Keeps a page (memory at once, disk after). Rejects if the disk refused it, and memory forgets it again. */
  async put(slot: Slot, page: SavedSketch, at = Date.now()): Promise<void> {
    const row: StoredSketch = { ...strip(page as StoredSketch), at };
    const list = this.cache.get(slot) ?? [];
    this.cache.set(slot, [row, ...list.filter((p) => p.seed !== row.seed)]);
    try {
      await this.write(slot, row);
    } catch (err) {
      this.cache.set(slot, (this.cache.get(slot) ?? []).filter((p) => p !== row));
      throw err;
    }
  }

  async clear(slot: Slot): Promise<void> {
    this.cache.delete(slot);
    await this.wipe(slot);
  }

  protected abstract readAll(slot: Slot): Promise<StoredSketch[]>;
  protected abstract write(slot: Slot, row: StoredSketch): Promise<void>;
  protected abstract wipe(slot: Slot): Promise<void>;
}

function strip(p: StoredSketch): SavedSketch {
  const { seed, title, note, image, photo } = p;
  return photo ? { seed, title, note, image, photo } : { seed, title, note, image };
}

/** Pages in memory only (tests, or a browser without IndexedDB: they last the session). */
export class MemorySketchStore extends SketchStore {
  private rows = new Map<Slot, StoredSketch[]>();
  protected async readAll(slot: Slot) {
    return [...(this.rows.get(slot) ?? [])];
  }
  protected async write(slot: Slot, row: StoredSketch) {
    this.rows.set(slot, [row, ...(this.rows.get(slot) ?? []).filter((p) => p.seed !== row.seed)]);
  }
  protected async wipe(slot: Slot) {
    this.rows.delete(slot);
  }
}

const DB = 'solarbloom.sketches';
const TABLE = 'pages';

/** Pages in IndexedDB: one table, keyed by slot and seed, indexed by slot (like the photo album). */
export class IdbSketchStore extends SketchStore {
  private db?: Promise<IDBDatabase>;

  private open(): Promise<IDBDatabase> {
    return (this.db ??= new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(TABLE, { keyPath: ['slot', 'seed'] }).createIndex('slot', 'slot');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('The sketchbook is open elsewhere.'));
    }));
  }

  private async run<T>(mode: IDBTransactionMode, work: (t: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TABLE, mode);
      const req = work(tx.objectStore(TABLE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  protected async readAll(slot: Slot): Promise<StoredSketch[]> {
    const rows = (await this.run('readonly', (t) => t.index('slot').getAll(slot))) as (StoredSketch & { slot: Slot })[] | undefined;
    return (rows ?? []).map(({ seed, title, note, image, photo, at }) => ({ seed, title, note, image, photo, at }));
  }

  protected async write(slot: Slot, row: StoredSketch) {
    await this.run('readwrite', (t) => t.put({ ...row, slot }));
  }

  protected async wipe(slot: Slot) {
    await this.run('readwrite', (t) => {
      const cursor = t.index('slot').openKeyCursor(IDBKeyRange.only(slot));
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        t.delete(c.primaryKey);
        c.continue();
      };
    });
  }
}

let shared: SketchStore | undefined;
/** The sketch store for this page: IndexedDB, or memory where there is none. One per page, so every SaveService shares it. */
export function sketchStore(): SketchStore {
  return (shared ??= typeof indexedDB !== 'undefined' ? new IdbSketchStore() : new MemorySketchStore());
}
