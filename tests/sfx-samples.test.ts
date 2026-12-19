import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REF_EVENT_M, REF_M, Sfx } from '../src/audio/Sfx';
import { MusicDirector } from '../src/audio/MusicDirector';
import { AudioDirector } from '../src/audio/AudioDirector';

/**
 * A pretend Web Audio graph: enough for Sfx and AudioDirector to run their real voice-limiter and sample code
 * without a browser. Records every sample that starts (by asset id) and every panner's refDistance.
 */
const started: string[] = [];
const slices: number[] = [];
const pannerRefs: number[] = [];
const bufIds = new WeakMap<object, string>();
/** the pretend audio clock (seconds) */
const clock = { now: 10 };

class Node {
  connect<T>(n: T) {
    return n;
  }
  disconnect() {}
}
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
class GainNodeFake extends Node {
  gain = param();
  constructor(_ctx?: unknown, o?: { gain: number }) {
    super();
    this.gain.value = o?.gain ?? 1;
  }
}
class FilterFake extends Node {
  frequency = param();
}
class OscFake extends Node {
  frequency = param();
  onended?: () => void;
  start() {}
  stop() {}
}
class SourceFake extends Node {
  buffer: object;
  onended?: () => void;
  constructor(_ctx: unknown, o: { buffer: object }) {
    super();
    this.buffer = o.buffer;
  }
  start(_when: number, offset: number, length?: number) {
    if (length) slices.push(offset + length);
    const id = bufIds.get(this.buffer);
    if (id) started.push(id);
  }
}
class PannerFake extends Node {
  constructor(_ctx: unknown, o: { refDistance: number }) {
    super();
    pannerRefs.push(o.refDistance);
  }
}

function fakeCtx(t = { now: 10 }) {
  return {
    get currentTime() {
      return t.now;
    },
    state: 'running',
    sampleRate: 48000,
    listener: {},
    createMediaElementSource: () => new Node(),
  };
}

/** An Sfx whose director has a (fake) context, buses and every sample decoded. */
function rig() {
  const s = new Sfx();
  const d = s.director as unknown as { ctx: unknown; bus: Record<string, unknown>; bufferNow: (id: string) => object };
  d.ctx = fakeCtx(clock);
  d.bus.sfx = new GainNodeFake();
  d.bus.ui = new GainNodeFake();
  d.bus.ambience = new GainNodeFake();
  d.bufferNow = (id: string) => {
    const b = { duration: 0.3 };
    bufIds.set(b, id);
    return b;
  };
  (s as unknown as { noiseBuf: object }).noiseBuf = { duration: 5 };
  return s;
}

beforeEach(() => {
  started.length = 0;
  pannerRefs.length = 0;
  clock.now = 10;
  slices.length = 0;
  vi.stubGlobal('GainNode', GainNodeFake);
  vi.stubGlobal('BiquadFilterNode', FilterFake);
  vi.stubGlobal('OscillatorNode', OscFake);
  vi.stubGlobal('AudioBufferSourceNode', SourceFake);
  vi.stubGlobal('PannerNode', PannerFake);
});
afterEach(() => vi.unstubAllGlobals());

const P = { x: 4, y: 0, z: 2 };

describe('recorded one-shots start (an event admitted once is not refused by its own sample)', () => {
  it('a restored tile starts a recorded leaf sample', () => {
    const s = rig();
    s.at(P, (q) => q.restored(0));
    expect(started.some((id) => id.startsWith('sfx/restoration/leaf-'))).toBe(true);
  });

  it('a tile growing a stage starts a recorded leaf sample', () => {
    const s = rig();
    s.at(P, (q) => q.nurture(1));
    expect(started.some((id) => id.startsWith('sfx/restoration/leaf-'))).toBe(true);
  });

  it('the cat meows with a recorded meow, near and as a far-off hint', () => {
    const s = rig();
    s.at(P, (q) => q.meow());
    expect(started.some((id) => id.startsWith('sfx/events/meow-'))).toBe(true);
    started.length = 0;
    const t = rig();
    t.at(P, (q) => q.meow(true));
    expect(started.some((id) => id.startsWith('sfx/events/meow-'))).toBe(true);
  });

  it('the rustle stage starts a recorded leaf sample', () => {
    const s = rig();
    s.at(P, (q) => q.stage('rustle'));
    expect(started.some((id) => id.startsWith('sfx/restoration/leaf-'))).toBe(true);
  });

  it('footsteps still admit themselves: a second step at the same instant is refused by the family gap', () => {
    const s = rig();
    s.footstep('grass', P);
    s.footstep('grass', P);
    expect(started.filter((id) => id.startsWith('sfx/player/step-grass-')).length).toBe(1);
  });

  it('the event cooldown still holds: two restores at one instant start one leaf', () => {
    const s = rig();
    s.at(P, (q) => q.restored(0));
    s.at(P, (q) => q.restored(1));
    expect(started.filter((id) => id.startsWith('sfx/restoration/leaf-')).length).toBe(1);
  });

  it('wading uses the designed step (no water step recording is asked for)', () => {
    const s = rig();
    s.footstep('water', P);
    expect(started.some((id) => id.includes('step-water'))).toBe(false);
  });
});

describe('placed sounds have a reach that fits their size', () => {
  it('steps reach 3 m, the pulse 6 m, restores, blooms and stages 10 to 15 m', () => {
    expect(REF_M.footstep).toBe(3);
    expect(REF_EVENT_M.pulse).toBe(6);
    for (const r of [REF_M.restore!, REF_M.chain!, REF_M.stage!]) {
      expect(r).toBeGreaterThanOrEqual(10);
      expect(r).toBeLessThanOrEqual(15);
    }
  });

  it('the panners get those distances', () => {
    let s = rig();
    s.footstep('stone', P);
    expect(pannerRefs).toEqual([3]);
    pannerRefs.length = 0;
    s = rig();
    s.at(P, (q) => q.pulse());
    expect(pannerRefs.length).toBeGreaterThan(0);
    expect(new Set(pannerRefs)).toEqual(new Set([6]));
    pannerRefs.length = 0;
    // the pulse's reach ends with the pulse: the next restore (past the family's gap) uses the family's
    clock.now += 1;
    s.at(P, (q) => q.restored(0));
    expect(new Set(pannerRefs)).toEqual(new Set([REF_M.restore]));
    pannerRefs.length = 0;
    s = rig();
    s.at(P, (q) => q.bloom(1));
    expect(new Set(pannerRefs)).toEqual(new Set([REF_M.chain]));
  });
});

describe('music the browser refuses to start', () => {
  let refuse = true;
  let plays = 0;
  let media: AudioFake;
  class AudioFake {
    preload = '';
    loop = false;
    currentTime = 0;
    duration = 100;
    paused = false;
    listeners = new Map<string, () => void>();
    constructor(readonly src: string) { media = this; }
    addEventListener(name: string, fn: () => void) { this.listeners.set(name, fn); }
    play() {
      plays++;
      return refuse ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
    }
    pause() {}
    removeAttribute() {}
    load() {}
  }

  beforeEach(() => {
    refuse = true;
    plays = 0;
    vi.stubGlobal('Audio', AudioFake);
  });

  it('recovers a stream paused by the system and skips failed media without calling it an autoplay refusal', () => {
    const s = rig();
    Object.assign(s.director, { duckGain: new GainNodeFake() });
    refuse = false;
    s.music.update(10, 'garden');
    const first = media;
    first.paused = true;
    s.resume();
    expect(plays).toBe(2);
    first.listeners.get('error')?.();
    s.music.update(3, 'garden');
    expect(s.director.missing.size).toBe(1);
    expect(s.music.refusals).toBe(0);
    expect(media.src).not.toBe(first.src);
    expect(plays).toBe(3);
  });

  it('counts a refusal and tries again on the next gesture', async () => {
    const a = new AudioDirector();
    const d = a as unknown as { ctx: unknown; duckGain: unknown };
    d.ctx = fakeCtx();
    d.duckGain = new GainNodeFake();
    const m = new MusicDirector(a);
    m.update(10, 'garden'); // past the first rest: a piece begins
    expect(plays).toBe(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(m.refusals).toBe(1);
    refuse = false;
    m.gesture();
    expect(plays).toBe(2);
    await Promise.resolve();
    await Promise.resolve();
    expect(m.refusals).toBe(1);
    m.gesture(); // played: nothing to retry
    expect(plays).toBe(2);
  });
});


describe('playback on the audio clock', () => {
  it('starts the Mega Pulse at release, once even with duplicate reports', () => {
    const s = rig();
    s.chainEnd(3); // a simultaneous reward must not swallow the player's release
    s.megaPulse();
    s.megaPulse();
    expect(s.director.voices.count('mega')).toBe(5);
    expect(slices).toHaveLength(1);
    clock.now += 1.5;
    expect(s.debug().voices).toBe(0);
  });

  it('starts the first click at the selected level before samples finish loading', () => {
    class Context {
      state = 'running';
      currentTime = 0;
      sampleRate = 48000;
      createBuffer(_channels: number, n: number, rate: number) {
        return { duration: n / rate, getChannelData: () => new Float32Array(n) };
      }
      createDynamicsCompressor() {
        return Object.assign(new Node(), { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
      }
    }
    vi.stubGlobal('window', { AudioContext: Context });
    vi.stubGlobal('AnalyserNode', Node);
    vi.stubGlobal('WaveShaperNode', Node);
    const s = new Sfx();
    vi.spyOn(s.director, 'buffer').mockResolvedValue(undefined);
    s.setVolumes({ sfx: 1, music: 1, ui: 0.5 });
    s.unlock();
    s.unlock();
    expect(s.director.bus.ui?.gain.value).toBeCloseTo(0.16);
    expect(s.director.voices.count('ui')).toBe(1);
    s.landmark();
    expect(slices).toHaveLength(1);
    expect(slices[0]).toBeGreaterThanOrEqual(3.05);
    expect(slices[0]).toBeLessThanOrEqual(5);
  });

  it('counts a rejected context resume and retries interruptions on the next gesture', async () => {
    const s = rig();
    const resume = vi.fn().mockRejectedValueOnce(new Error('policy')).mockResolvedValue(undefined);
    Object.assign(s.ctx!, { state: 'interrupted', resume });
    s.resume();
    await Promise.resolve();
    expect(s.debug().contextRefusals).toBe(1);
    s.unlock();
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('cycles every stone step in each bag without repeats, even with blocked duplicates', () => {
    const s = rig();
    for (let i = 0; i < 102; i++) {
      s.footstep('stone', P);
      s.footstep('stone', P);
      clock.now += 0.4;
    }
    expect(started).toHaveLength(102);
    for (let i = 0; i < started.length; i += 6) expect(new Set(started.slice(i, i + 6)).size).toBe(6);
    expect(started.some((id, i) => id === started[i - 1])).toBe(false);
  });

  it('keeps using decoded steps when one of the takes never loads', () => {
    const s = rig();
    const decoded = s.director.bufferNow;
    s.director.bufferNow = (id) => id.endsWith('-02') ? undefined : decoded(id);
    for (let i = 0; i < 12; i++) {
      s.footstep('grass', P);
      clock.now += 0.5;
    }
    expect(started).toHaveLength(12);
    expect(new Set(started).size).toBe(3);
    expect(started.some((id, i) => id === started[i - 1])).toBe(false);
  });

  it('keeps music level when the player has disabled the triggering effect', () => {
    const s = rig();
    Object.assign(s.director, { duckGain: new GainNodeFake() });
    s.setMuted(true);
    s.landmark();
    expect(s.director.ducking).toBe(false);
  });

  it('holds the deeper music dip when a smaller reward follows', () => {
    const s = rig();
    const duck = new GainNodeFake();
    const target = vi.spyOn(duck.gain, 'setTargetAtTime');
    Object.assign(s.director, { duckGain: duck });
    s.director.duck(-3, 4);
    clock.now++;
    s.director.duck(-1, 1);
    expect(target).toHaveBeenNthCalledWith(3, Math.pow(10, -3 / 20), 11, 0.08);
    expect(target).toHaveBeenLastCalledWith(1, 14, 0.9);
  });
});
