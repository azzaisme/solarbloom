import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BotVoice, type VoiceState } from '../src/audio/BotVoice';
import { CHIRP_SET, OCCASIONS, POTTER, VOICE_GAP, VOICE_SETS, type VoiceOccasion, type VoiceSet } from '../src/data/botVoice';
import { CHIRPS } from '../src/data/storyGestures';

const DIR = 'assets/audio/voice/bloombot';
const takes = (set: VoiceSet) => readdirSync(DIR).filter((f) => f.startsWith(set + '-') && /-\d\d\.ogg$/.test(f));

const happy: VoiceState = { moving: true, seated: false, charge: 0.9, night: false, hushed: false };

/** A seeded random, so each run is the same. */
function seeded(seed = 7) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function voice(random = seeded()) {
  const heard: { set: VoiceSet; quiet?: boolean }[] = [];
  const v = new BotVoice((set, o) => (heard.push({ set, quiet: o.quiet }), true), random);
  return { v, heard };
}

describe("Bloombot's voice: the takes", () => {
  it('every kind of sound has several takes, so the player does not tire of one', () => {
    for (const set of VOICE_SETS) expect(takes(set).length, set).toBeGreaterThanOrEqual(4);
    // the everyday chatter is heard most, so it has the most
    expect(takes('chatter').length).toBeGreaterThanOrEqual(8);
    expect(readdirSync(DIR).filter((f) => f.endsWith('.ogg')).length).toBeGreaterThanOrEqual(50);
  });

  it('every take is short, and listed with where it came from', () => {
    const manifest = readFileSync('docs/audio/ASSET_MANIFEST.csv', 'utf8');
    const report = JSON.parse(readFileSync('docs/audio/bake-report.json', 'utf8')) as Record<string, { seconds: number; peak_dbfs: number }>;
    for (const f of readdirSync(DIR)) {
      const id = `voice/bloombot/${f.replace(/\.ogg$/, '')}`;
      expect(manifest, id).toContain(id);
      expect(report[id]?.seconds, id).toBeLessThan(1.8);
      expect(report[id]?.seconds, id).toBeGreaterThan(0.2);
      expect(report[id]?.peak_dbfs, id).toBeLessThanOrEqual(-1);
    }
    expect(readFileSync('docs/audio/LICENCE_EVIDENCE.md', 'utf8')).toContain('voice/bloombot');
  });

  it("each master keeps the prompt it was made from", () => {
    const raw = 'assets/raw/audio/voice/bloombot';
    for (const f of readdirSync(raw).filter((x) => x.endsWith('.mp3'))) expect(existsSync(`${raw}/${f.replace(/\.mp3$/, '.txt')}`), f).toBe(true);
  });

  it("every chirp a story scene uses is said with a kind that has takes", () => {
    for (const id of Object.keys(CHIRPS) as (keyof typeof CHIRPS)[]) expect(VOICE_SETS, id).toContain(CHIRP_SET[id]);
  });

  it('the sound code plays the takes, with the designed notes as the fallback', () => {
    const sfx = readFileSync('src/audio/Sfx.ts', 'utf8');
    expect(sfx).toMatch(/if \(this\.botVoice\(CHIRP_SET\[id\]/);
    expect(sfx).toContain('chirpNotes(id, how)');
    // fetched with the other short sounds when sound unlocks
    expect(sfx).toMatch(/VOICE_SETS\.flatMap\(\(v\) => variants\(SAMPLES\.bot\(v\)\)\)/);
  });
});

describe("Bloombot's voice: when it speaks", () => {
  it('chirps to itself every so often while you play, never too often', () => {
    const { v, heard } = voice();
    for (let t = 0; t < 600; t += 0.1) v.update(0.1, happy);
    // ten minutes of play: about one chirp every 11 to 24 seconds
    expect(heard.length).toBeGreaterThanOrEqual(600 / POTTER.busy.every[1] - 2);
    expect(heard.length).toBeLessThanOrEqual(600 / POTTER.busy.every[0] + 1);
    // a mix of sounds, not one
    expect(new Set(heard.map((h) => h.set)).size).toBeGreaterThanOrEqual(3);
  });

  it('keeps quiet in scenes, menus and the pause, and waits a moment after one', () => {
    const { v, heard } = voice();
    for (let t = 0; t < 120; t += 0.1) v.update(0.1, { ...happy, hushed: true });
    expect(heard).toEqual([]);
    v.update(0.1, happy);
    expect(v.react('milestone')).toBe(false); // still in the moment after the scene
    for (let t = 0; t < 2.5; t += 0.1) v.update(0.1, happy);
    expect(v.react('milestone')).toBe(true);
  });

  it('never talks over itself', () => {
    const { v } = voice(() => 0);
    for (let t = 0; t < 300; t += 0.05) {
      v.update(0.05, happy);
      for (const o of Object.keys(OCCASIONS) as VoiceOccasion[]) v.react(o);
    }
    for (let i = 1; i < v.said.length; i++) expect(v.said[i].at - v.said[i - 1].at).toBeGreaterThanOrEqual(VOICE_GAP - 1e-9);
  });

  it('reacts to the common things only now and then, and to the big ones every time', () => {
    const count = (o: VoiceOccasion) => {
      const { v } = voice(seeded(11));
      let n = 0;
      for (let i = 0; i < 400; i++) {
        for (let t = 0; t < 30; t += 0.5) v.update(0.5, { ...happy, hushed: true }); // no chatter in the way
        v.hush(0); // the moment after the pause is over
        for (let t = 0; t < 2.5; t += 0.5) v.update(0.5, happy);
        if (v.react(o)) n++;
      }
      return n / 400;
    };
    expect(count('restored')).toBeLessThan(0.4);
    expect(count('restored')).toBeGreaterThan(0.08);
    expect(count('milestone')).toBe(1);
    expect(count('catFound')).toBe(1);
  });

  it('does not repeat itself about the same thing straight away', () => {
    const { v } = voice(() => 0);
    for (let t = 0; t < 3; t += 0.1) v.update(0.1, happy);
    expect(v.react('restored')).toBe(true);
    for (let t = 0; t < OCCASIONS.restored.again - 0.5; t += 0.1) v.update(0.1, happy);
    expect(v.react('restored')).toBe(false);
  });

  it("a scene's own chirp hushes its chatter for a little while", () => {
    const { v, heard } = voice(() => 0);
    for (let t = 0; t < 3; t += 0.1) v.update(0.1, happy);
    v.hush();
    expect(v.react('milestone')).toBe(false);
    for (let t = 0; t < 4.2; t += 0.1) v.update(0.1, happy);
    expect(v.react('milestone')).toBe(true);
    expect(heard.at(-1)?.set).toBe('trill');
  });

  it('sleepy murmurs when its charge runs low, softly at night, a coo when it sits', () => {
    const run = (s: VoiceState) => {
      const { v, heard } = voice();
      for (let t = 0; t < 600; t += 0.1) v.update(0.1, s);
      return heard;
    };
    const tired = run({ ...happy, charge: 0.1 });
    expect(tired.every((h) => POTTER.tired.sets.includes(h.set) && h.quiet)).toBe(true);
    expect(run({ ...happy, night: true }).every((h) => h.quiet)).toBe(true);
    expect(run(happy).some((h) => h.quiet)).toBe(false);
    const seated = run({ ...happy, moving: false, seated: true });
    expect(seated.filter((h) => h.set === 'coo').length).toBeGreaterThan(seated.length / 3);
  });
});
