import { afterEach, describe, expect, it, vi } from 'vitest';
import { beginSession, crash, CRASH_KEY, endSession, FrameGuard, readReport, reportText, SESSION_KEY, setCrashHooks, writeReport } from '../src/app/Crash';
import { MAX_BACKUPS, prevKey, SaveService, sketchKey, slotKey, type SavedSketch, type StorageLike } from '../src/app/SaveService';
import { MemorySketchStore, SKETCH_CAP } from '../src/app/SketchStore';
import { createInitialState } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';

/**
 * Stability (8 Dec 2026 review): a throw in one system doesn't stop the frame, a system that keeps throwing saves and
 * reports, Tide's pages can't fill the save storage, and an unreadable save opens the one before it.
 */

/** Storage like a browser's: `quota` characters in all, a throw past it (as localStorage does when full). */
function quotaStorage(quota = 5_000_000) {
  const data = new Map<string, string>();
  const used = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const s: StorageLike & { data: Map<string, string> } = {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      const before = data.get(k);
      data.set(k, v);
      if (used() > quota) {
        if (before === undefined) data.delete(k);
        else data.set(k, before);
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
    },
    removeItem: (k) => void data.delete(k),
  };
  return s;
}

const page = (seed: number, chars = 100_000): SavedSketch => ({ seed, title: 'Frog', note: 'It sat still.', image: `data:image/jpeg;base64,${'A'.repeat(chars)}` });

describe('stability: FrameGuard', () => {
  it('runs the other systems when one throws, and counts it', () => {
    const g = new FrameGuard();
    const ran: string[] = [];
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    g.run('a', () => ran.push('a'));
    g.run('broken', () => {
      throw new Error('boom');
    });
    g.run('autosave', () => ran.push('autosave'));
    g.endFrame();
    expect(ran).toEqual(['a', 'autosave']);
    expect(g.counts).toEqual({ broken: 1 });
    expect(g.stuck).toBe(false);
    err.mockRestore();
  });

  it('a system that throws every frame is stuck; one that recovers is not', () => {
    const stuck = vi.fn();
    const g = new FrameGuard({ stuckFrames: 30, onStuck: stuck });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const boom = () => {
      throw new Error('boom');
    };
    // throws on 29 frames, then one good frame: not stuck
    for (let i = 0; i < 29; i++) {
      g.run('flaky', boom);
      g.endFrame();
    }
    g.run('flaky', () => {});
    g.endFrame();
    expect(stuck).not.toHaveBeenCalled();
    // 30 in a row: stuck, once
    for (let i = 0; i < 40; i++) {
      g.run('flaky', boom);
      g.endFrame();
    }
    expect(stuck).toHaveBeenCalledTimes(1);
    expect(stuck.mock.calls[0][0]).toBe('flaky');
    expect(g.counts.flaky).toBe(69);
    // the console hears the first error and then every 300th, never one per frame
    expect(err.mock.calls.length).toBe(1);
    err.mockRestore();
  });
});

describe('stability: crash reports', () => {
  afterEach(() => setCrashHooks(undefined));

  it('saves first, then keeps the report with the error, the build and the game log', () => {
    const order: string[] = [];
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    vi.stubGlobal('localStorage', ls);
    setCrashHooks({
      save: () => (order.push('save'), true),
      log: () => (order.push('log'), ['{"t":1,"type":"pulse.cast"}']),
      counts: () => ({ hud: 31 }),
      halt: () => order.push('halt'),
    });
    const r = crash(new Error('the hud broke'), 'frame: hud');
    expect(order.slice(0, 2)).toEqual(['halt', 'save']);
    expect(r.saved).toBe(true);
    const kept = readReport(ls);
    expect(kept?.message).toBe('Error: the hud broke');
    expect(kept?.source).toBe('frame: hud');
    expect(kept?.build).toBeTruthy();
    expect(kept?.log).toEqual(['{"t":1,"type":"pulse.cast"}']);
    expect(ls.getItem(SESSION_KEY)).toBe('crashed');
    const text = reportText(r);
    expect(text).toContain('the hud broke');
    expect(text).toContain('hud ×31');
    expect(text).toContain('Saved: yes');
    vi.unstubAllGlobals();
  });

  it('an unclean session is noticed at the next start; a clean close clears it', () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    expect(beginSession(ls)).toBe(false);
    expect(beginSession(ls)).toBe(true); // never closed: the tab was killed
    endSession(ls);
    expect(beginSession(ls)).toBe(false);
    writeReport({ message: 'x', source: 's', build: 'b', at: 'now', saved: false, counts: {}, log: [] }, ls);
    expect(store.has(CRASH_KEY)).toBe(true);
    expect(beginSession(ls)).toBe(true); // the last one crashed
  });

  it('a full storage still lets the save go first (the report just isn’t kept)', () => {
    const full = { setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    } };
    expect(() => writeReport({ message: 'x', source: 's', build: 'b', at: 'now', saved: true, counts: {}, log: new Array(500).fill('line') }, full)).not.toThrow();
  });
});

describe('stability: Tide’s pages', () => {
  it('a flood of sketches doesn’t break the autosave (the pages live in their own store)', async () => {
    const store = quotaStorage();
    const book = new MemorySketchStore();
    const saver = new SaveService(store, 1, book);
    const sim = new Sim(createInitialState(5));
    let kept = 0;
    for (let i = 0; i < SKETCH_CAP + 30; i++) if (await saver.keepSketch(page(i))) kept++;
    // the book is capped; past the cap a page is refused, not squeezed in
    expect(kept).toBe(SKETCH_CAP);
    expect(saver.sketchesFull()).toBe(true);
    // 120 pages × 100 k characters is 12 MB: none of it is in the save storage
    expect(store.data.has(sketchKey(1))).toBe(false);
    expect(await saver.saveCompressed(sim.state)).toBe(true);
    expect(saver.save(sim.state)).toBe(true);
    expect((await saver.loadResultAsync()).state?.seed).toBe(5);
  });

  it('moves pages from localStorage into the store, newest first, then frees the old key', async () => {
    const store = quotaStorage();
    const old = [page(3, 10), page(2, 10), page(1, 10)];
    store.setItem(sketchKey(2), JSON.stringify(old));
    const book = new MemorySketchStore();
    const saver = new SaveService(store, 2, book);
    // before the move the old pages still show
    expect(saver.sketches().map((p) => p.seed)).toEqual([3, 2, 1]);
    expect(await saver.loadSketches()).toBe(true);
    expect(store.data.has(sketchKey(2))).toBe(false);
    expect(saver.sketches().map((p) => p.seed)).toEqual([3, 2, 1]);
    // from disk again, in the same order
    const again = new SaveService(store, 2, book);
    await again.loadSketches();
    expect(again.sketches().map((p) => p.seed)).toEqual([3, 2, 1]);
    // a new page goes on top
    expect(await again.keepSketch(page(9, 10))).toBe(true);
    expect(again.sketches()[0].seed).toBe(9);
  });

  it('a store that refuses a page says so and doesn’t show it', async () => {
    class Refusing extends MemorySketchStore {
      protected override async write(): Promise<void> {
        throw new Error('quota');
      }
    }
    const saver = new SaveService(quotaStorage(), 1, new Refusing());
    expect(await saver.keepSketch(page(1, 10))).toBe(false);
    expect(saver.sketches()).toEqual([]);
  });
});

describe('stability: the previous save', () => {
  const gardens = () => {
    const a = new Sim(createInitialState(41));
    a.state.time = 600;
    const b = new Sim(createInitialState(41));
    b.state.time = 900;
    return { a: a.state, b: b.state };
  };

  it('a corrupt save falls back to the previous one, and keeps the corrupt one as a backup', async () => {
    const store = quotaStorage();
    const saver = new SaveService(store, 1);
    const { a, b } = gardens();
    expect(await saver.saveCompressed(a)).toBe(true);
    saver.keepPrevious();
    expect(await saver.saveCompressed(b)).toBe(true);
    // the newest save is cut short (a disk full mid-write, a bad sector)
    const cut = store.getItem(slotKey(1))!.slice(0, 200);
    store.setItem(slotKey(1), cut);
    const r = await new SaveService(store, 1).loadResultAsync();
    expect(r.fromPrevious).toBe(true);
    expect(r.state?.time).toBe(600);
    expect(r.backedUpAs && store.getItem(r.backedUpAs)).toBe(cut);
    // the slot holds the good save again, so the next .prev is a good one too
    expect(store.getItem(slotKey(1))).toBe(store.getItem(prevKey(1)));
    expect((await new SaveService(store, 1).loadResultAsync()).fromPrevious).toBeUndefined();
  });

  it('plain saves fall back too (the synchronous load)', () => {
    const store = quotaStorage();
    const saver = new SaveService(store, 1);
    const { a, b } = gardens();
    saver.save(a);
    saver.keepPrevious();
    saver.save(b);
    store.setItem(slotKey(1), '{"version": 9');
    const r = saver.loadResult();
    expect(r.fromPrevious).toBe(true);
    expect(r.state?.time).toBe(600);
  });

  it('with no previous save it still starts fresh, the unreadable one kept', async () => {
    const store = quotaStorage();
    store.setItem(slotKey(3), 'SB4z:not a save');
    const r = await new SaveService(store, 3).loadResultAsync();
    expect(r.state).toBeUndefined();
    expect(r.fromPrevious).toBeUndefined();
    expect(r.backedUpAs).toBeTruthy();
  });

  it(`keeps at most ${MAX_BACKUPS} backups per slot`, () => {
    const store = quotaStorage();
    const now = vi.spyOn(Date, 'now');
    for (let i = 0; i < 6; i++) {
      now.mockReturnValue(1_000 + i);
      store.setItem(slotKey(2), `{"broken": ${i}`);
      new SaveService(store, 2).loadResult();
    }
    now.mockRestore();
    const backups = [...store.data.keys()].filter((k) => k.startsWith(`${slotKey(2)}.backup.`)).sort();
    expect(backups).toEqual([`${slotKey(2)}.backup.1003`, `${slotKey(2)}.backup.1004`, `${slotKey(2)}.backup.1005`]);
  });

  it('a full storage lets the previous save go so the newest one is written', () => {
    const { a } = gardens();
    const size = new SaveService(undefined).serialize(a).length;
    const store = quotaStorage(size * 2.2);
    const saver = new SaveService(store, 1);
    expect(saver.save(a)).toBe(true);
    expect(saver.keepPrevious()).toBe(true);
    // a bigger garden doesn't fit beside the previous save: the previous one gives way
    const bigger = 'y'.repeat(Math.round(size * 1.5));
    expect(saver.write(bigger)).toBe(true);
    expect(store.getItem(slotKey(1))).toBe(bigger);
    expect(store.data.has(prevKey(1))).toBe(false);
    // one too big for the storage at all is refused, and the save that was there stays
    expect(saver.write('z'.repeat(size * 3))).toBe(false);
    expect(store.getItem(slotKey(1))).toBe(bigger);
  });

  it('a new garden in the slot clears its previous save too', () => {
    const store = quotaStorage();
    const saver = new SaveService(store, 1);
    saver.save(gardens().a);
    saver.keepPrevious();
    saver.clear();
    expect(store.data.has(prevKey(1))).toBe(false);
  });
});

import { StartupWatch } from '../src/app/StartupWatch';
import { FlashPool } from '../src/rendering/FlashPool';

it('allows slow progress and backgrounding, then stops a stalled view even if its progress oscillates', () => {
  const w = new StartupWatch();
  const check = (now: number, view: number, hidden = false) =>
    w.check({ models: 1, world: 1, view, shaders: 0 }, now, hidden);
  check(0, 0);
  check(80000, 0.1);
  check(160000, 0.2);
  check(161000, 0.2, true);
  check(400000, 0.2);
  check(480000, 0.1);
  expect(() => check(490000, 0.2)).toThrow(/view/);
});

it('reserves marker slots, counts saturation and never replaces a live effect', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const slots = Array.from({ length: 4 }, () => ({ active: false }));
    const pool = new FlashPool(slots, 1);
    for (let i = 0; i < 3; i++) pool.take()!.active = true;
    expect(warn).toHaveBeenCalledTimes(1);
    expect(pool.take()).toBeUndefined();
    pool.take(true)!.active = true;
    expect(pool.take(true)).toBeUndefined();
    expect(pool.skipped).toBe(2);
    slots[1].active = false;
    expect(pool.live).toBe(3);
    expect(pool.peak).toBe(4);
    expect(pool.take(true)).toBe(slots[1]);
  } finally {
    warn.mockRestore();
  }
});
