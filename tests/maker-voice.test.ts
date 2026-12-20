// #984: sound for the story. The maker's recordings against the words on screen, the Keepers' voice sounds, the
// stings and a scene's piece of the score, and that a line moved on from never keeps sounding.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { busGains, UNDER_VOICE } from '../src/audio/AudioMath';
import type { AudioDirector } from '../src/audio/AudioDirector';
import { MakerVoice } from '../src/audio/MakerVoice';
import { MUSIC, MusicDirector } from '../src/audio/MusicDirector';
import { volumesFor, Pause } from '../src/app/Pause';
import { StorySound, type StorySfx } from '../src/app/StorySound';
import { FIRST_PAGE, JOURNAL } from '../src/data/journal';
import { KEEPER_MOODS, KEEPER_VOICES, keeperMood, keeperVoiceLength, keeperVoiceNotes } from '../src/data/keeperVoices';
import { MAKER_LINES, MAKER_TAKES, makerClips, NOTE_IDS, noteKey, noteOf, PAGE_VOICE, PARK_NOTES, pageVoice } from '../src/data/makerVoice';
import { SaveService } from '../src/app/SaveService';
import { createInitialState } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { noteRows } from '../src/ui/BackpackModel';
import { KEEPERS } from '../src/data/oldcity';
import { SCENES } from '../src/data/scenes';
import { SCENE_PIECES, SCENE_SOUND, sceneSound, STING_IDS } from '../src/data/sceneSound';
import type { SayStep, SceneDef, ScenePerformer } from '../src/story/SceneTypes';
import { settingsRows } from '../src/ui/SettingsRows';

/** The words he recorded, by recording number (the file the takes were made from). */
const RECORDED: Record<string, string> = Object.fromEntries(
  readFileSync('assets/raw/audio/voice/maker-take1/lines.txt', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => l.split('\t') as [string, string]),
);
/** the words of a recording as one line (a recording in two takes: one after the other) */
const spoken = (line: string) => (MAKER_TAKES[line]?.takes ?? [line]).map((t) => RECORDED[t]).join(' ');
/** paragraphs and line breaks are how the page is set out, not words */
const words = (s: string) => s.replace(/\s+/g, ' ').trim();

describe('#984: the maker reads what the page says', () => {
  it('the recorded words are all there: V01 to V33, V24 as two takes', () => {
    for (let n = 1; n <= 33; n++) {
      const v = `V${String(n).padStart(2, '0')}`;
      if (v === 'V24') expect(RECORDED.V24a && RECORDED.V24b, v).toBeTruthy();
      else expect(RECORDED[v], v).toBeTruthy();
    }
  });

  it('every journal page has a recording, in book order from V07', () => {
    expect(JOURNAL.length).toBe(23);
    JOURNAL.forEach((p, i) => expect(pageVoice(p.id), p.id).toBe(`V${String(i + 7).padStart(2, '0')}`));
    expect(Object.keys(PAGE_VOICE).sort()).toEqual(JOURNAL.map((p) => p.id).sort());
  });

  it("every page's text is its recording, word for word", () => {
    const drift: string[] = [];
    for (const p of JOURNAL) {
      const v = pageVoice(p.id)!;
      if (words(p.text) !== words(spoken(v))) drift.push(`${v} ${p.id}\n  page:      ${words(p.text)}\n  recording: ${words(spoken(v))}`);
    }
    // a page reworded without a new recording (or the other way round) lands here: tell the conductor, change neither quietly
    expect(drift, `pages that no longer match what he says:\n${drift.join('\n')}`).toEqual([]);
  });

  it('his notes in the park are their recordings; only the fountain tag names the key where he says "Stand"', () => {
    for (const [id, n] of Object.entries(PARK_NOTES)) {
      expect(words(n.spoken ?? n.text), id).toBe(words(spoken(n.voice)));
      if (id !== 'fountain') expect(n.spoken, id).toBeUndefined();
    }
    // the one approved difference between the screen and his voice (V30)
    const tag = PARK_NOTES.fountain;
    expect(tag.text).toContain('Press {interact} beside the fountain');
    expect(tag.spoken).toContain('Stand beside the fountain');
    expect(tag.text.replace('Press {interact} beside', 'Stand beside')).toBe(tag.spoken);
    expect(Object.values(PARK_NOTES).map((n) => n.voice).sort()).toEqual(['V30', 'V31', 'V32', 'V33']);
  });

  it('every scene line with a recording says the recorded words', () => {
    let n = 0;
    for (const s of SCENES)
      for (const st of s.steps)
        if (st.kind === 'say' && st.voice) {
          n++;
          expect(st.speaker, `${s.id}/${st.id}`).toBe('maker');
          expect(words(st.text), `${s.id}/${st.id} (${st.voice})`).toBe(words(spoken(st.voice)));
          // a page read in a scene is read with that page's own recording
          if (st.page) expect(pageVoice(st.page), `${s.id}/${st.id}`).toBe(st.voice);
        }
    expect(n).toBeGreaterThanOrEqual(4);
  });

  it('V08 to V33 are baked and in the manifest, named as the intro\'s V01 to V07 are (one name for one line)', () => {
    const want = MAKER_LINES.flatMap((l) => makerClips(l).clips.map((c) => `${c.split('/').pop()}.ogg`)).sort();
    const intro = ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07'].map((v) => `${v}.ogg`);
    const shipped = readdirSync('assets/audio/voice/maker').sort();
    expect(shipped).toEqual([...intro, ...want].sort());
    expect(want.length).toBe(27);
    const manifest = readFileSync('docs/audio/ASSET_MANIFEST.csv', 'utf8');
    for (const f of shipped) expect(manifest, f).toContain(`voice/maker/${f}`);
    // the masters the bake reads are in the repo too
    for (const l of MAKER_LINES) for (const t of MAKER_TAKES[l]?.takes ?? [l]) expect(existsSync(`assets/raw/audio/voice/maker-take1/${t}.mp3`), t).toBe(true);
  });

  it('the bridge page is two takes with his pause between them', () => {
    expect(makerClips('V24')).toEqual({ clips: ['voice/maker/V24a', 'voice/maker/V24b'], gap: MAKER_TAKES.V24.gap });
    expect(MAKER_TAKES.V24.gap).toBeGreaterThan(1);
    expect(makerClips('V17')).toEqual({ clips: ['voice/maker/V17'], gap: 0 });
    // the same id the intro's Narration plays a scene line by (#980: voice/maker/V08 in the drawing's scene)
    expect(makerClips('V08').clips[0]).toBe('voice/maker/V08');
  });

  it('voice stays a sensible download: every clip mono speech, the lot under 5 MB, none fetched up front', () => {
    const report = JSON.parse(readFileSync('docs/audio/bake-report.json', 'utf8')) as Record<string, { bytes: number; seconds: number; lufs?: number }>;
    const mine = new Set(MAKER_LINES.flatMap((l) => makerClips(l).clips));
    const clips = Object.entries(report).filter(([k]) => mine.has(k));
    expect(clips.length).toBe(27);
    expect(clips.reduce((a, [, r]) => a + r.bytes, 0)).toBeLessThan(5 * 1024 * 1024);
    for (const [k, r] of clips) {
      expect(r.bytes / r.seconds, k).toBeLessThan(12000); // under 96 kbit/s
      expect(r.lufs, k).toBeGreaterThan(-21);
      expect(r.lufs, k).toBeLessThan(-17);
    }
    // nothing preloads it: the player fetches a clip when it is asked for
    expect(readFileSync('src/audio/Sfx.ts', 'utf8')).not.toMatch(/preload\([^)]*voice\/maker/);
  });
});

// ───────────────────────── the voice player ─────────────────────────

/** A stand-in for the Web Audio the player uses: sources that remember when they start and stop. */
function fakeAudio() {
  const made: { start?: number; stopped?: number; onended: (() => void) | null; duration: number }[] = [];
  class Node_ {
    gain = { value: 1, cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() };
    connect() {
      return this;
    }
    disconnect() {}
  }
  class Source_ {
    onended: (() => void) | null = null;
    rec: (typeof made)[number];
    constructor(_c: unknown, o: { buffer: { duration: number } }) {
      this.rec = { onended: null, duration: o.buffer.duration };
      made.push(this.rec);
    }
    connect() {}
    start(t: number) {
      this.rec.start = t;
    }
    stop(t: number) {
      this.rec.stopped = t;
    }
  }
  vi.stubGlobal('GainNode', Node_);
  vi.stubGlobal('AudioBufferSourceNode', Source_);
  const fetched: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    return Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
  });
  const under: boolean[] = [];
  const director = {
    ctx: { currentTime: 10, decodeAudioData: () => Promise.resolve({ duration: 5 }) },
    bus: { voice: new Node_() },
    setUnderVoice: (on: boolean) => under.push(on),
  } as unknown as AudioDirector;
  return { director, made, fetched, under };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('#984: the maker\'s voice plays one line at a time', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetches a line only when it is asked for, and the score steps back while he reads', async () => {
    const f = fakeAudio();
    const v = new MakerVoice(f.director);
    expect(f.fetched).toEqual([]);
    expect(v.play('V17')).toBe(true);
    expect(v.current).toBe('V17');
    expect(f.under).toEqual([true]);
    await settle();
    expect(f.fetched.length).toBe(1);
    expect(f.made.length).toBe(1);
    expect(f.made[0].start).toBeGreaterThan(10);
    expect(v.started).toEqual(['V17']);
  });

  it('a second line stops the first: nothing plays over itself', async () => {
    const f = fakeAudio();
    const v = new MakerVoice(f.director);
    const ends: string[] = [];
    v.play('V17', (how) => ends.push(`V17 ${how}`));
    await settle();
    v.play('V18', (how) => ends.push(`V18 ${how}`));
    expect(ends).toEqual(['V17 stopped']);
    expect(f.made[0].stopped).toBeDefined();
    await settle();
    expect(v.current).toBe('V18');
    expect(f.made.filter((m) => m.stopped === undefined).length).toBe(1);
  });

  it('a line skipped while it was still loading never starts', async () => {
    const f = fakeAudio();
    const v = new MakerVoice(f.director);
    v.play('V17');
    v.stop();
    await settle();
    expect(f.made.length).toBe(0);
    expect(v.current).toBeUndefined();
    expect(f.under).toEqual([true, false]);
    expect(v.started).toEqual([]);
  });

  it('the bridge page plays its two takes with the pause between', async () => {
    const f = fakeAudio();
    const v = new MakerVoice(f.director);
    v.play('V24');
    await settle();
    expect(f.made.length).toBe(2);
    expect(f.made[1].start! - f.made[0].start!).toBeCloseTo(5 + MAKER_TAKES.V24.gap);
  });

  it('a line with no recording is silent and says so', () => {
    const f = fakeAudio();
    const v = new MakerVoice(f.director);
    expect(v.has('V99')).toBe(false);
    expect(v.play('V99')).toBe(false);
    expect(v.current).toBeUndefined();
    expect(f.under).toEqual([]);
    expect([...v.missing]).toEqual(['V99']);
    expect(v.has('V07'), 'the first page, read again from the Journal, uses the intro\'s V07').toBe(true);
    for (const l of MAKER_LINES) expect(v.has(l), l).toBe(true);
  });
});

// ───────────────────────── the Keepers ─────────────────────────

describe('#984: each Keeper has a voice sound of its own', () => {
  it('all ten Keepers, four moods each, with the script\'s sound', () => {
    expect(Object.keys(KEEPER_VOICES).sort()).toEqual(KEEPERS.map((k) => k.id).sort());
    expect(Object.keys(KEEPER_VOICES).length).toBe(10);
    const script = readFileSync('docs/story/script.md', 'utf8');
    for (const k of KEEPERS) {
      const v = KEEPER_VOICES[k.id];
      expect(script, k.id).toContain(`| ${k.name} | ${v.sound} |`);
      for (const m of KEEPER_MOODS) expect(v.moods[m].length, `${k.id} ${m}`).toBeGreaterThan(0);
    }
  });

  it('short, in the game\'s palette (no square or sawtooth), and no two moods of a Keeper the same', () => {
    for (const id of Object.keys(KEEPER_VOICES)) {
      const seen = new Set<string>();
      for (const m of KEEPER_MOODS) {
        const notes = keeperVoiceNotes(id, m);
        expect(keeperVoiceLength(id, m), `${id} ${m}`).toBeLessThanOrEqual(2.1);
        expect(keeperVoiceLength(id, m), `${id} ${m}`).toBeGreaterThan(0.05);
        for (const n of notes) {
          expect(['sine', 'triangle', undefined], `${id} ${m}`).toContain(n.type);
          expect(n.f).toBeGreaterThan(40);
          expect(n.f).toBeLessThan(5000);
        }
        seen.add(JSON.stringify(notes));
      }
      expect(seen.size, id).toBe(4);
    }
    // no two Keepers share a sound
    expect(new Set(Object.keys(KEEPER_VOICES).map((id) => JSON.stringify(KEEPER_VOICES[id].moods.hello))).size).toBe(10);
  });

  it('a Keeper\'s sound sits where the script puts it: Tide and Atlas low, Fern high and quiet, Pylon loud', () => {
    const lowest = (id: string) => Math.min(...keeperVoiceNotes(id, 'hello').filter((n) => !n.breath).map((n) => n.f));
    expect(lowest('atlas')).toBeLessThan(100);
    expect(lowest('tide')).toBeLessThan(220);
    expect(lowest('fern')).toBeGreaterThan(2000);
    expect(KEEPER_VOICES.fern.level).toBeLessThan(KEEPER_VOICES.tally.level);
    expect(KEEPER_VOICES.pylon.level).toBeGreaterThan(KEEPER_VOICES.tally.level);
    // sleepy is slower and lower than hello, for every Keeper
    for (const id of Object.keys(KEEPER_VOICES)) {
      const mean = (m: 'hello' | 'sleepy') => {
        const ns = keeperVoiceNotes(id, m).filter((n) => !n.breath);
        return ns.reduce((a, n) => a + n.f, 0) / ns.length;
      };
      expect(mean('sleepy'), id).toBeLessThan(mean('hello'));
    }
  });

  it('small variation: the same sound twice is never stamped out, and never far off', () => {
    const a = keeperVoiceNotes('tally', 'hello', -1);
    const b = keeperVoiceNotes('tally', 'hello', 1);
    expect(b[1].f / a[1].f).toBeCloseTo(1.03 / 0.97);
    expect(keeperVoiceNotes('nobody')).toEqual([]);
  });

  it('the mood comes from how the line is said, else from the line', () => {
    expect(keeperMood({ text: 'Anything', manner: 'asleep, slow, muffled' })).toBe('sleepy');
    expect(keeperMood({ text: "…stock's low… the market's low on everything… five of the same thing from your backpack, that's my price…" })).toBe('sleepy');
    expect(keeperMood({ text: 'Five Seeds, handed over just like that?' })).toBe('thinking');
    expect(keeperMood({ text: 'Mm. The stumps want watering.' })).toBe('thinking');
    expect(keeperMood({ text: 'Look at that! The mast is lit!' })).toBe('pleased');
    expect(keeperMood({ text: "I'm Tally, the Keeper of the Old Market. I keep the market's account books." })).toBe('hello');
    expect(keeperMood({ text: 'Rain by teatime.', manner: 'shouting down the empty street' })).toBe('hello');
    // every Keeper line in the game gets one of the four
    for (const s of SCENES) for (const st of s.steps) if (st.kind === 'say' && st.speaker !== 'maker') expect(KEEPER_MOODS).toContain(keeperMood(st));
  });
});

// ───────────────────────── a scene's sound ─────────────────────────

const scene = (id: string, trigger: SceneDef['trigger']): SceneDef => ({ id, num: '0', title: id, trigger, frame: { actors: ['bloombot'] }, steps: [] });

describe('#984: stings and a scene\'s piece of the score', () => {
  it('a scene asks only for pieces the score has: still one piece at a time', () => {
    const ids = MUSIC.map((t) => t.id);
    for (const piece of Object.values(SCENE_PIECES)) expect(ids).toContain(piece);
    for (const s of SCENES) {
      const snd = sceneSound(s);
      if (snd.music) expect(ids, s.id).toContain(snd.music);
      if (snd.sting) expect(STING_IDS, s.id).toContain(snd.sting);
    }
    // the scenes with a sound of their own are real scenes
    for (const id of Object.keys(SCENE_SOUND)) expect(SCENES.some((s) => s.id === id), id).toBe(true);
  });

  it('each kind of scene has its sound', () => {
    expect(sceneSound(scene('meet-x', { on: 'keeper.woke', keeper: 'pylon' }))).toEqual({ sting: 'wake' });
    expect(sceneSound(scene('friends-x', { on: 'keeper.friend', keeper: 'pylon' }))).toEqual({ sting: 'friends', music: SCENE_PIECES.friends });
    expect(sceneSound(scene('water', { on: 'fountain.step', step: 1 }))).toEqual({ sting: 'wonder', music: SCENE_PIECES.wonder });
    expect(sceneSound(scene('patch-x', { on: 'keeper.patch', keeper: 'pylon' }))).toEqual({});
    expect(sceneSound(scene('great-bloom', { on: 'fountain.step', step: 5 })).music).toBe(SCENE_PIECES.bloom);
    expect(sceneSound(scene('fog-dry-basin', { on: 'manual' }))).toEqual({ sting: 'hush', music: SCENE_PIECES.fog });
    // the intro (#980): the same quiet harp piece under its panels and its boat, so it plays on from one to the other
    for (const id of ['intro-panels', 'intro-world']) {
      const def = SCENES.find((s) => s.id === id)!;
      expect(def, id).toBeTruthy();
      expect(sceneSound(def).music, id).toBe(SCENE_PIECES.still);
    }
    // his pages are his voice: nothing laid over them
    expect(sceneSound(scene('the-drawing', { on: 'page.read', page: 'p-park-2' }))).toEqual({});
  });

  it('the score takes a scene\'s piece without a second one over it, and gives it back', () => {
    const els: { src: string; paused: boolean }[] = [];
    class Audio_ {
      paused = false;
      currentTime = 0;
      duration = 100;
      preload = '';
      loop = false;
      constructor(public src: string) {
        els.push(this);
      }
      addEventListener() {}
      removeAttribute() {}
      load() {}
      play() {
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    }
    class Gain_ {
      gain = { setTargetAtTime: vi.fn() };
      connect() {
        return this;
      }
      disconnect() {}
    }
    vi.stubGlobal('Audio', Audio_);
    vi.stubGlobal('GainNode', Gain_);
    vi.useFakeTimers();
    const director = { ready: true, ctx: { currentTime: 0, createMediaElementSource: () => new Gain_() }, musicIn: () => new Gain_(), now: () => 0, missing: new Set<string>() } as unknown as AudioDirector;
    const m = new MusicDirector(director);
    // before anything is restored the world waits in silence, and a scene's piece still plays (the intro)
    m.update(1, undefined);
    expect(m.playing).toBeUndefined();
    expect(m.cue(SCENE_PIECES.still)).toBe(true);
    expect(m.playing).toContain('Sarabande');
    expect(els.length).toBe(1);
    // asking again for the piece playing changes nothing
    expect(m.cue(SCENE_PIECES.still)).toBe(true);
    expect(els.length).toBe(1);
    // held through the scene, however long the dead world's silence would have waited
    for (let i = 0; i < 40; i++) m.update(1, undefined);
    expect(m.playing).toContain('Sarabande');
    // another scene's piece: the first one is let go as the new one comes in
    expect(m.cue(SCENE_PIECES.fog)).toBe(true);
    expect(m.playing).toContain('Haydn');
    vi.advanceTimersByTime(5000);
    expect(els[0].paused).toBe(true);
    expect(els.filter((e) => !e.paused).length).toBe(1);
    // the scene ends: in a dead world the piece fades back to silence
    m.releaseCue();
    for (let i = 0; i < 6; i++) m.update(1, undefined);
    expect(m.playing).toBeUndefined();
    expect(m.cue('music/not-a-piece')).toBe(false);
    // a new game's intro asks before any press has unlocked sound: the piece waits, and starts once sound is unlocked
    const locked = { ...director, ready: false } as unknown as AudioDirector;
    const m2 = new MusicDirector(locked);
    const before = els.length;
    expect(m2.cue(SCENE_PIECES.still)).toBe(true);
    m2.update(1, undefined);
    expect(els.length).toBe(before);
    (locked as { ready: boolean }).ready = true;
    m2.update(1, undefined);
    expect(m2.playing).toContain('Sarabande');
    // let go before the press: nothing starts after it
    const m3 = new MusicDirector({ ...director, ready: false } as unknown as AudioDirector);
    m3.cue(SCENE_PIECES.still);
    m3.releaseCue();
    (m3 as unknown as { a: { ready: boolean } }).a.ready = true;
    m3.update(1, undefined);
    expect(m3.playing).toBeUndefined();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe('#984: the scene\'s sound follows the scene', () => {
  const rig = () => {
    const log: string[] = [];
    const inner: ScenePerformer = { begin: () => log.push('inner begin'), perform: () => 1.5, said: (s) => log.push(`inner said ${s}`), stop: () => log.push('inner stop'), end: () => log.push('inner end') };
    const sfx: StorySfx = {
      maker: { play: (l) => (log.push(`read ${l}`), true), stop: () => log.push('voice stop') },
      keeperVoice: (k, mood, o) => (log.push(`${k} ${mood}${o?.soft ? ' soft' : ''}`), true),
      sting: (id) => log.push(`sting ${id}`),
      sceneMusic: (t) => (log.push(`piece ${t}`), true),
      sceneMusicEnd: () => log.push('piece end'),
    };
    return { log, s: new StorySound(inner, sfx) };
  };
  const say = (speaker: string, text: string, more: Partial<SayStep> = {}): SayStep => ({ kind: 'say', id: 'l', speaker, text, ...more });

  it('a Keeper\'s line plays that Keeper\'s sound once, in the line\'s mood; the acting goes on as before', () => {
    const { log, s } = rig();
    s.begin(scene('meet-tally', { on: 'keeper.woke', keeper: 'tally' }));
    s.said('tally', say('tally', 'Five Seeds, handed over just like that?'));
    expect(s.perform('bloombot', { chirp: 'hello' })).toBe(1.5);
    s.said('tide', say('tide', '…the fountain up in the park\'s stopped…', { manner: 'asleep, slow, muffled' }));
    expect(log).toEqual(['inner begin', 'voice stop', 'sting wake', 'inner said tally', 'tally thinking', 'inner said tide', 'tide sleepy soft']);
  });

  it('a scene\'s maker lines are left to the runner\'s voice (#980), and the Journal\'s reading stops for the scene', () => {
    const { log, s } = rig();
    s.begin(scene('the-drawing', { on: 'page.read', page: 'p-park-2' }));
    s.said('maker', say('maker', 'Bloombot, the last robot…', { voice: 'V08', page: 'p-park-2' }));
    s.hush();
    s.said('maker', say('maker', 'A line with no recording'));
    s.stop();
    s.end(scene('the-drawing', { on: 'page.read', page: 'p-park-2' }));
    // no 'read V08': the runner plays it through SceneHost.voice, so he is never heard twice
    expect(log).toEqual(['inner begin', 'voice stop', 'inner said maker', 'voice stop', 'inner said maker', 'inner stop', 'voice stop', 'inner end', 'voice stop', 'piece end']);
  });

  it('a big scene asks for its piece as it opens and gives it back as it ends', () => {
    const { log, s } = rig();
    const sc = scene('water-returns', { on: 'fountain.step', step: 1 });
    s.begin(sc);
    s.end(sc);
    expect(log).toEqual(['inner begin', 'voice stop', 'sting wonder', `piece ${SCENE_PIECES.wonder}`, 'inner end', 'voice stop', 'piece end']);
  });

  it('the runner tells the sound when a line is over: on the next beat, on a skip and at the end', async () => {
    const { SceneRunner, MemorySceneMemory } = await import('../src/story/SceneRunner');
    const log: string[] = [];
    const def: SceneDef = {
      ...scene('t', { on: 'manual' }),
      steps: [
        { kind: 'say', id: 'a', speaker: 'maker', text: 'One. {interact}', voice: 'V08' },
        { kind: 'say', id: 'b', speaker: 'tally', text: 'Two.' },
      ],
    };
    const runner = new SceneRunner([def], {
      memory: new MemorySceneMemory(),
      performer: { perform: () => 1, said: (sp: string, line?: SayStep) => log.push(`said ${sp} ${line?.voice ?? ''} "${line?.text}"`), hush: () => log.push('hush') },
      blocker: () => undefined,
      fill: (t: string) => t.replace('{interact}', 'E'),
      reducedMotion: () => true,
      textSpeed: () => 0,
    } as unknown as ConstructorParameters<typeof SceneRunner>[1]);
    runner.replay('t');
    expect(log).toEqual(['hush', 'said maker V08 "One. E"']);
    runner.update(1); // past the moment a press is ignored as the scene opens
    runner.advance();
    expect(log.slice(2)).toEqual(['hush', 'said tally  "Two."']);
    runner.skip();
    expect(log.slice(4)).toEqual(['hush']);
  });
});

// ───────────────────────── the mix ─────────────────────────

describe('#984: voices have their own volume', () => {
  it('a Voices slider in Settings, a bus of its own, and the master over it', () => {
    const rows = settingsRows('sound', {} as Parameters<typeof settingsRows>[1]);
    const row = rows.find((r) => 'key' in r && r.key === 'voiceVolume');
    expect(row).toMatchObject({ kind: 'range', label: 'Voices volume', fallback: 100 });
    const full = busGains({ master: 1, music: 1, ambience: 1, sfx: 1, ui: 1, sfxOn: true, musicOn: true });
    expect(full.voice).toBeGreaterThan(0);
    expect(busGains({ master: 1, music: 1, ambience: 1, sfx: 1, ui: 1, voice: 0.5, sfxOn: true, musicOn: true }).voice).toBeCloseTo(full.voice / 2);
    expect(busGains({ master: 0, music: 1, ambience: 1, sfx: 1, ui: 1, voice: 1, sfxOn: true, musicOn: true }).voice).toBe(0);
    // the effects switch is not the voices' switch: his reading is not an effect
    expect(busGains({ master: 1, music: 1, ambience: 1, sfx: 1, ui: 1, sfxOn: false, musicOn: false }).voice).toBe(full.voice);
    expect(volumesFor({ voiceVolume: 40 }, new Pause()).voice).toBeCloseTo(0.4);
    expect(volumesFor({}, new Pause()).voice).toBe(1);
  });

  it('while he reads, the score and the world step back but never go silent', () => {
    expect(UNDER_VOICE.music).toBeGreaterThan(0.1);
    expect(UNDER_VOICE.music).toBeLessThan(0.6);
    expect(UNDER_VOICE.ambience).toBeGreaterThan(UNDER_VOICE.music);
    expect(UNDER_VOICE.ambience).toBeLessThan(1);
  });

  it('the first page is the intro\'s (V07): this ticket bakes no recording for it', () => {
    expect(pageVoice(FIRST_PAGE)).toBe('V07');
    expect(MAKER_LINES).not.toContain('V07');
    expect(MAKER_LINES[0]).toBe('V08');
    expect(MAKER_LINES[MAKER_LINES.length - 1]).toBe('V33');
  });
});

// ───────────────────────── his notes in the park ─────────────────────────

describe('#984: the maker\'s notes in the park (V30 to V33)', () => {
  it('each note has a Journal id and is read in its own recording', () => {
    expect(NOTE_IDS).toEqual(['fountain', 'fountainAwake', 'workbench', 'shed']);
    for (const id of NOTE_IDS) {
      expect(noteOf(noteKey(id))).toBe(id);
      expect(pageVoice(noteKey(id))).toBe(PARK_NOTES[id].voice);
    }
    expect(pageVoice('note:fountain')).toBe('V30');
    expect(pageVoice('note:shed')).toBe('V33');
    expect(noteOf('note:nothing')).toBeUndefined();
    expect(noteOf('p-park-2')).toBeUndefined();
    // a page's voice is unchanged
    expect(pageVoice('p-park-2')).toBe('V08');
  });

  it('a note read is kept, once, in the Journal (in the order they\'re met) and through a save', () => {
    const sim = new Sim(createInitialState(7));
    expect(noteRows(sim)).toEqual([]);
    expect(sim.journal.readNote('shed')).toBe(true);
    expect(sim.journal.readNote('shed')).toBe(false);
    expect(sim.journal.readNote('workbench')).toBe(true);
    expect(noteRows(sim).map((n) => n.id)).toEqual(['note:workbench', 'note:shed']);
    expect(noteRows(sim)[0]).toMatchObject({ title: PARK_NOTES.workbench.title, text: PARK_NOTES.workbench.text });
    // the pages are still the pages: notes are not counted among them
    expect(sim.state.salvage!.pages).toEqual([]);
    const saver = new SaveService(undefined);
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(back.journal.noteFound('workbench') && back.journal.noteFound('shed')).toBe(true);
    expect(back.journal.noteFound('fountain')).toBe(false);
  });

  it('the fountain\'s tag, both sides, counts as read once the fountain wakes (an older save past it too)', () => {
    const sim = new Sim(createInitialState(7));
    expect(sim.journal.noteFound('fountain')).toBe(false);
    expect(sim.journal.noteFound('fountainAwake')).toBe(false);
    sim.state.salvage!.tier = 1;
    expect(sim.journal.noteFound('fountain')).toBe(true);
    expect(sim.journal.noteFound('fountainAwake')).toBe(true);
    expect(noteRows(sim).map((n) => n.id)).toEqual(['note:fountain', 'note:fountainAwake']);
    expect(sim.journal.readNote('fountain')).toBe(false); // already kept
  });

  it('a note says what it is before what it needs, and the tag\'s words name the key where his voice says "Stand beside"', () => {
    expect(PARK_NOTES.fountain.text).toContain('Press {interact} beside the fountain');
    expect(PARK_NOTES.fountain.spoken).toContain('Stand beside the fountain');
    for (const id of NOTE_IDS) expect(PARK_NOTES[id].text).toMatch(/^(This is|You did it)/);
  });

  it('what the notes say is true in the game: the shed\'s first mend, the bench\'s Glass, the fountain\'s first step', async () => {
    const { HOUSE, PARK_SET, DIG_SPOTS, REGIONS } = await import('../src/data/oldcity');
    const { MATERIAL_RECIPES } = await import('../src/data/crafting');
    const { TIERS } = await import('../src/data/salvage');
    // V33: Scrap from the rubble piles, Timber from the driftwood on the beach
    expect(Object.keys(HOUSE[0].delivery).sort()).toEqual(['scrap', 'timber']);
    const saltwind = REGIONS.find((r) => r.id === 'saltwind')!;
    expect(saltwind.piles.some((p) => p.material === 'timber' && /driftwood/.test(p.model ?? ''))).toBe(true);
    // V32: sandy dig spots on the beach; Sand turns into Glass at the workbench
    expect(DIG_SPOTS.some((d) => d.material === 'sand')).toBe(true);
    expect(MATERIAL_RECIPES.find((r) => r.id === 'glass')?.cost).toEqual({ sand: 2 });
    // V30: Scrap and Seeds, dug out of the park's rubble and broken pots
    expect(Object.keys(TIERS[0].delivery).sort()).toEqual(['scrap', 'seeds']);
    expect(PARK_SET.piles.some((p) => p.material === 'seeds' && p.model === 'broken-pot')).toBe(true);
    expect(PARK_SET.piles.some((p) => p.material === 'scrap' && p.model === 'rubble-pile')).toBe(true);
  });

  it('the bridge page (V24) carries his drawing of the bridge, half done, as the drawing page does', () => {
    const page = JOURNAL.find((p) => p.id === 'p-glasshouse-2')!;
    expect(page.picture).toBe('bridge-half-done');
    for (const p of JOURNAL) if (p.picture) expect(existsSync(`assets/raw/story/pages/${p.picture}.png`), p.picture).toBe(true);
    expect(existsSync('assets/tools/story/bridge-half-done.py')).toBe(true);
  });
});
