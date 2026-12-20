import * as pc from 'playcanvas';
import { describe, expect, it, vi } from 'vitest';
import { MODEL_STALL_MS, ModelLibrary } from '../src/rendering/Models';

/**
 * #567: a second game in the same browser faded in with models missing, because the loading screen gave up on them
 * after a fixed 30 s. Now it waits for every model still arriving, however slow, and stops only when they have all
 * loaded or failed, or when nothing has finished for MODEL_STALL_MS (truly stuck requests).
 */
type Cb = (err: string | null, asset?: pc.Asset) => void;

function library(fresh = false) {
  let t = 0;
  const calls: { url: string; cb: Cb }[] = [];
  const app = { assets: { loadFromUrl: (url: string, _type: string, cb: Cb) => calls.push({ url, cb }) } } as unknown as pc.AppBase;
  const lib = new ModelLibrary(app, () => t);
  lib.load(fresh);
  const ok = (i: number) => calls[i].cb(null, { resource: { materials: [], instantiateRenderEntity: () => ({ syncHierarchy() {}, children: [], destroy() {} }) } } as unknown as pc.Asset);
  const fail = (i: number) => calls[i].cb('404');
  return { lib, calls, ok, fail, at: (ms: number) => (t = ms) };
}

describe('the loading screen waits for the models (#567)', () => {
  it('keeps waiting past 30 s while models are still arriving, and is done when the last one lands', () => {
    const { lib, calls, ok, at } = library();
    expect(calls.length).toBeGreaterThan(10);
    // a slow second start: one file every 10 s, well past the old 30 s give-up
    for (let i = 0; i < calls.length - 1; i++) {
      at((i + 1) * 10000);
      ok(i);
      expect(lib.waitOver(), `after file ${i} at ${(i + 1) * 10} s`).toBe(false);
    }
    at(calls.length * 10000);
    ok(calls.length - 1);
    expect(lib.ready).toBe(true);
    expect(lib.waitOver()).toBe(true);
    expect(lib.failed.size).toBe(0);
  });

  it('gives up only on files that truly failed: they are counted, and the rest still load', () => {
    const { lib, calls, ok, fail, at } = library();
    const n = calls.length;
    fail(0);
    fail(1);
    expect(lib.failed.size).toBe(0);
    expect(calls[n].url).toContain('retry=1');
    fail(n);
    fail(n + 1);
    expect(calls.length).toBe(n + 2);
    at(5000);
    expect(lib.waitOver()).toBe(false); // a failure doesn't end the wait for the others
    for (let i = 2; i < n; i++) ok(i);
    expect(lib.waitOver()).toBe(true);
    expect(lib.failed.size).toBe(2);
    expect(lib.loaded.size).toBeGreaterThan(0);
  });

  it('stops waiting when nothing has finished for MODEL_STALL_MS (stuck requests), not before', () => {
    const { lib, ok, at } = library();
    at(20000);
    ok(0);
    at(20000 + MODEL_STALL_MS);
    expect(lib.waitOver()).toBe(false);
    at(20000 + MODEL_STALL_MS + 1);
    expect(lib.waitOver()).toBe(true);
    expect(lib.ready).toBe(false);
    // stuck from the very start counts the same way
    const fresh = library();
    fresh.at(MODEL_STALL_MS + 1);
    expect(fresh.lib.waitOver()).toBe(true);
  });
});

describe('a model asked for before it has loaded', () => {
  it('gives nothing yet and caches nothing, so it draws once it lands (a dozing Keeper\'s stone block floated)', () => {
    const { lib, calls, ok } = library();
    // its far (LOD1) file lands first: the model has an entry, but its near meshes haven't arrived
    const far = calls.findIndex((c) => /stone-block\.lod1/.test(c.url));
    expect(far, 'stone-block.lod1 is a startup file').toBeGreaterThanOrEqual(0);
    ok(far);
    const models = (lib as unknown as { models: Map<string, { parts: unknown[][]; merged: unknown[] }> }).models;
    const m = models.get('stone-block');
    expect(m).toBeDefined();
    expect(m!.parts[0].length).toBe(0); // not arrived yet
    expect(lib.batchParts('stone-block')).toEqual([]);
    expect(lib.batchParts('stone-block', true)).toEqual([]);
    expect(m!.merged[0]).toBeUndefined(); // nothing kept: the first call after it lands merges the real parts
    expect(m!.merged[1]).toBeUndefined();
  });
});

it('loads the dock first and fetches each deferred LOD once, with four requests in flight', () => {
  const all = library();
  const { lib, calls, ok } = library(true);
  const first = calls.length;
  expect(first).toBeLessThan(all.calls.length);
  calls.forEach((_, i) => ok(i));
  expect(lib.ready).toBe(true);
  expect(lib.has('crate')).toBe(true);
  expect(lib.loaded.size).toBe(lib.startupCount);
  for (const name of ['cultivator', 'great-greenhouse', 'house-home', 'crop-tomato']) expect(lib.has(name)).toBe(false);
  let finished = 0;
  const complete = () => { finished++; };
  lib.prefetchLater(complete);
  lib.prefetchLater(complete);
  expect(calls.length).toBe(first + 4);
  for (let i = first; i < calls.length; i++) {
    expect(calls.length - i).toBeLessThanOrEqual(4);
    ok(i);
  }
  expect(finished).toBe(1);
  expect(lib.has('great-greenhouse')).toBe(true);
  expect(calls.map(c => c.url).sort()).toEqual(all.calls.map(c => c.url).sort());
});

it('recovers a transient model error without reporting a degraded model', () => {
  const { lib, calls, ok, fail } = library();
  const n = calls.length;
  fail(0);
  for (let i = 1; i <= n; i++) ok(i);
  expect(lib.ready).toBe(true);
  expect(lib.failed.size).toBe(0);
  expect(lib.loaded.size).toBe(lib.startupCount);
});


it.each([true, false])('backs off and caps temporary model failures at four requests (last succeeds = %s)', succeeds => {
  vi.useFakeTimers();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const { lib, calls, ok } = library();
    const n = calls.length;
    for (let i = 1; i < n; i++) ok(i);
    calls[0].cb('HTTP 503');
    calls[n].cb('HTTP 503');
    expect(calls).toHaveLength(n + 1);
    vi.advanceTimersByTime(2000);
    calls[n + 1].cb('HTTP 503');
    vi.advanceTimersByTime(2000);
    expect(calls[n + 2].url).toContain('retry=3');
    if (succeeds) ok(n + 2);
    else calls[n + 2].cb('HTTP 503');
    vi.runAllTimers();
    expect(calls).toHaveLength(n + 3);
    expect(lib.ready).toBe(true);
    expect(lib.failed.size).toBe(succeeds ? 0 : 1);
    expect(warn).toHaveBeenCalledTimes(succeeds ? 0 : 1);
  } finally {
    warn.mockRestore();
    vi.useRealTimers();
  }
});
