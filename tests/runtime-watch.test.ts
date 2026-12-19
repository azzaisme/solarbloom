import { afterEach, expect, it, vi } from 'vitest';
import { FrameGuard, readReport, SESSION_KEY } from '../src/app/Crash';
import { Pause } from '../src/app/Pause';
import { FrameWatch, waitForStartup } from '../src/app/StartupWatch';
import { watchRuntime } from '../src/app/RuntimeWatch';
import { titleCue } from '../src/app/Boot';

vi.mock('../src/app/Game', () => ({ Game: class {}, desktopApi: () => undefined }));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('names blocked startup work, excludes background time and releases every timer', async () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  await expect(waitForStartup('garden list', Promise.resolve(42))).resolves.toBe(42);
  expect(vi.getTimerCount()).toBe(0);
  const work = waitForStartup('sketchbook', new Promise<void>(() => {}));
  vi.advanceTimersByTime(70000);
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(200000);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(89999);
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(1);
  await expect(work).rejects.toThrow(/sketchbook/);
  expect(vi.getTimerCount()).toBe(0);
});

it('detects missing frames after a pause and tolerates a slow software renderer', () => {
  const w = new FrameWatch(0);
  expect(w.stalled(55000, false)).toBe(false);
  w.tick(66000);
  expect(w.stalled(116000, false)).toBe(false);
  expect(w.stalled(260000, true)).toBe(false);
  expect(w.stalled(560000, false)).toBe(false);
  expect(w.stalled(650000, false)).toBe(true);
});

it('matches a persistent failure with its own stack when other systems also fail', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const onStuck = vi.fn();
  const guard = new FrameGuard({ stuckFrames: 2, onStuck });
  const root = new Error('lost device');
  guard.run('renderer', () => { throw root; });
  guard.endFrame();
  guard.run('renderer', () => { throw root; });
  guard.run('hud', () => { throw new Error('other'); });
  guard.endFrame();
  expect(onStuck).toHaveBeenCalledWith('renderer', root);
});

it('pauses on device loss and restores only the graphics pause when the device returns', () => {
  vi.useFakeTimers();
  const remove = vi.fn();
  const appendChild = vi.fn();
  vi.stubGlobal('document', Object.assign(new EventTarget(), {
    hidden: false, createElement: () => ({ setAttribute: vi.fn(), remove }), body: { appendChild },
  }));
  const pause = new Pause();
  const events = new Map<string, () => void>();
  const app = {
    on: vi.fn(),
    graphicsDevice: { on: (key: string, f: () => void) => events.set(key, f) },
  } as unknown as Parameters<typeof watchRuntime>[0]['app'];
  watchRuntime({ app, pause })();
  events.get('devicelost')!();
  events.get('devicelost')!();
  expect(appendChild).toHaveBeenCalledTimes(1);
  expect(pause.paused).toBe(true);
  pause.set('menu');
  vi.advanceTimersByTime(15000);
  events.get('devicerestored')!();
  expect(remove).toHaveBeenCalledTimes(1);
  expect(pause.list()).toEqual(['menu']);
});

it('keeps the terminal report and flag across late faults', async () => {
  vi.resetModules();
  const { crash, reportRecovery } = await import('../src/app/Crash');
  const data = new Map<string, string>();
  const store = { setItem: (k: string, v: string) => void data.set(k, v), getItem: (k: string) => data.get(k) ?? null };
  vi.stubGlobal('localStorage', store);
  crash(new Error('first fault'), 'graphics', true);
  reportRecovery(new Error('late fault'), 'graphics');
  expect(readReport(store)?.message).toContain('first fault');
  expect(data.get(SESSION_KEY)).toBe('crashed');
});

it('can report a rejection without a string representation, or a non-string stack', async () => {
  const { describe, writeReport } = await import('../src/app/Crash');
  expect(describe(Object.create(null)).message).toBeTruthy();
  const broken = Object.assign(new Error('device lost'), { stack: 4 });
  const details = describe(broken);
  expect(details.message).toContain('device lost');
  const store = { setItem: vi.fn() };
  writeReport({ ...details, source: 'device', saved: false, counts: {}, log: [], at: 'today', build: 'b' }, store);
  expect(store.setItem).toHaveBeenCalled();
});

it('marks a crash even when the detailed report exceeds remaining storage', async () => {
  const { writeReport, CRASH_KEY } = await import('../src/app/Crash');
  const store = { setItem: vi.fn((key: string) => {
    if (key === CRASH_KEY) throw new DOMException('full', 'QuotaExceededError');
  }) };
  writeReport({ message: 'failure', source: 'device', saved: false, counts: {}, log: [], at: 'today', build: 'b' }, store);
  expect(store.setItem).toHaveBeenCalledWith(SESSION_KEY, 'crashed');
});

it('retries audio unlock on touchend without a second title click, including on long presses', () => {
  vi.useFakeTimers();
  const sfx = { unlock: vi.fn(), click: vi.fn(), ctx: {} as AudioContext };
  const cue = titleCue(sfx);
  const touch = () => Object.assign(new Event('pointerdown'), { pointerType: 'touch' });
  cue(touch());
  vi.advanceTimersByTime(1500);
  cue(new Event('touchend'));
  expect(sfx.unlock).toHaveBeenCalledTimes(2);
  expect(sfx.click).toHaveBeenCalledTimes(1);
  cue(new Event('touchend')); // touch-only browser
  expect(sfx.click).toHaveBeenCalledTimes(2);
  cue(touch());
  cue(new Event('touchcancel'));
  cue(new Event('touchend'));
  expect(sfx.click).toHaveBeenCalledTimes(4);
});
