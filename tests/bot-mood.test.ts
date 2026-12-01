import { describe, expect, it } from 'vitest';
import { BOT_MOOD, moodColour, moodFor, moodOf, MOODS, type BotMood } from '../src/data/botMood';
import { CHARGE } from '../src/data/charge';
import { PALETTE } from '../src/rendering/Palette';

const hex = (c: [number, number, number]) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

describe("Bloombot's battery mood", () => {
  it('maps the battery to four moods: full is happy, empty is sad', () => {
    expect(moodOf(1)).toBe('happy');
    expect(moodOf(0.75)).toBe('happy');
    expect(moodOf(0.5)).toBe('content');
    expect(moodOf(0.25)).toBe('tired');
    expect(moodOf(0.1)).toBe('sad');
    expect(moodOf(0)).toBe('sad');
    // out of range is clamped (a charge over 100% with battery cells is still a share of 1 or less, but be safe)
    expect(moodOf(1.4)).toBe('happy');
    expect(moodOf(-0.2)).toBe('sad');
  });

  it('turns sad exactly where the charge meter starts to show it is running low', () => {
    expect(BOT_MOOD.below[BOT_MOOD.below.length - 1]).toBe(CHARGE.lowShare);
  });

  it('gets steadily sadder as the battery runs down (never happier on less charge)', () => {
    let worst = 0;
    for (let s = 1; s >= 0; s -= 0.005) {
      const i = MOODS.indexOf(moodOf(s));
      expect(i).toBeGreaterThanOrEqual(worst);
      worst = i;
    }
    expect(worst).toBe(MOODS.length - 1);
  });

  it('holds its face at a step: no flicker while the charge wobbles round it', () => {
    const h = BOT_MOOD.hold;
    for (const [i, step] of BOT_MOOD.below.entries()) {
      const above: BotMood = MOODS[i];
      const under: BotMood = MOODS[i + 1];
      // running down: stays the happier face until the charge is `hold` under the step
      let m = moodFor(step + 0.05);
      expect(m).toBe(above);
      for (const s of [step + 0.01, step, step - 0.01, step + 0.005, step - h * 0.9]) {
        m = moodFor(s, m);
        expect(m).toBe(above);
      }
      m = moodFor(step - h - 0.001, m);
      expect(m).toBe(under);
      // charging back up: stays the sadder face until the charge is `hold` over the step
      for (const s of [step - 0.01, step, step + 0.01, step + h * 0.9]) {
        m = moodFor(s, m);
        expect(m).toBe(under);
      }
      m = moodFor(step + h + 0.001, m);
      expect(m).toBe(above);
    }
  });

  it('jumps straight to the right face on a big change (sleeping, an empty battery)', () => {
    expect(moodFor(1, 'sad')).toBe('happy');
    expect(moodFor(0, 'happy')).toBe('sad');
    expect(moodFor(0.3, 'happy')).toBe('tired');
  });

  it('recovers the same way it ran down', () => {
    const down: BotMood[] = [];
    const up: BotMood[] = [];
    let m: BotMood | undefined;
    for (let s = 1; s >= 0; s -= 0.01) down.push((m = moodFor(s, m)));
    for (let s = 0; s <= 1.0001; s += 0.01) up.push((m = moodFor(s, m)));
    const order = (l: BotMood[]) => l.filter((x, i) => x !== l[i - 1]);
    expect(order(down)).toEqual([...MOODS]);
    expect(order(up)).toEqual([...MOODS].reverse());
  });

  it('colours the eyes normal leaf green when full, amber in between and red when empty', () => {
    expect(hex(moodColour(1))).toBe(PALETTE.botGlow);
    expect(hex(moodColour(0.75))).toBe(PALETTE.botGlow);
    expect(hex(moodColour(0.6))).toBe(PALETTE.botGlow);
    expect(hex(moodColour(0.35))).toBe('#ffb43a');
    const red = moodColour(0);
    expect(hex(red)).toBe('#ff3a2e');
    expect(red[0]).toBeGreaterThan(0.9);
    expect(red[1]).toBeLessThan(0.3);
  });

  it('blends the colour smoothly: no jump anywhere as the charge runs down', () => {
    let last = moodColour(1);
    for (let s = 1; s >= 0; s -= 0.002) {
      const c = moodColour(s);
      for (let k = 0; k < 3; k++) expect(Math.abs(c[k] - last[k])).toBeLessThan(0.02);
      last = c;
    }
    // green falls and red rises as it empties
    expect(moodColour(0.1)[1]).toBeLessThan(moodColour(0.5)[1]);
    expect(moodColour(0.5)[0]).toBeGreaterThan(moodColour(0.9)[0]);
  });
});
