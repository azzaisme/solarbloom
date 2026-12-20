import * as pc from 'playcanvas';
import { Atmosphere } from '../src/rendering/Atmosphere';
import { LOOK } from '../src/data/look';
import { DAY_LIGHT } from '../src/data/sky';
import { describe, expect, it } from 'vitest';
import { LIGHTING } from '../src/data/lights';
import { LampPool, type LampSource } from '../src/rendering/LampPool';

const source = (x: number, power = 1): LampSource => ({
  id: String(x), pos: [x, 1, 0], tone: 'warm', range: 5, power, h: 1,
});
const eye = { x: 0, y: 1, z: 0 };
const fade = LIGHTING.cast.fadeSeconds;

describe('lamp slots', () => {
  it('accounts for intensity, distance, haze and the incumbent before a handoff', () => {
    const pool = new LampPool(1);
    const slot = pool.slots[0];
    const lamps = [source(1, .2), source(2)];
    pool.update(lamps, 1, fade, eye);
    expect(slot.source?.id).toBe('2');
    pool.update(lamps, 1, fade, eye);
    pool.update([source(1, .45), source(2)], 1, fade, eye);
    expect(slot.source?.id).toBe('2');
    expect(slot.gain).toBe(1);
    const fog = { start: 1, end: 2 };
    pool.update(lamps, 1, fade / 2, eye, fog);
    expect(slot.gain).toBeCloseTo(.5);
    expect(slot.source?.id).toBe('2');
    pool.update(lamps, 1, fade / 2, eye, fog);
    expect(slot.gain).toBe(0);
    expect(slot.source?.id).toBe('1');
    pool.update(lamps, 1, fade, eye, fog);
    expect(slot.gain).toBe(1);
  });

  it('never moves a shining slot on a camera walk and settles at each tier budget', () => {
    const { max, maxLow } = LIGHTING.cast;
    const pool = new LampPool(max);
    const lamps = Array.from({ length: max * 2 }, (_, i) => source(i));
    let swaps = 0;
    for (let frame = 0; frame < 300; frame++) {
      const before = pool.slots.map(s => s.source?.id);
      const budget = frame < 150 ? max : maxLow;
      pool.update(lamps, budget, 1 / 60, { ...eye, x: frame / 3 });
      for (const [i, slot] of pool.slots.entries()) {
        if (slot.source?.id === before[i]) continue;
        expect(slot.gain).toBe(0);
        if (slot.source && before[i]) swaps++;
      }
      const active = pool.slots.filter(s => s.source).map(s => s.source!.id);
      expect(new Set(active).size).toBe(active.length);
      expect(pool.slots).toHaveLength(max);
      if (frame === 149 || frame === 299) expect(active).toHaveLength(budget);
    }
    expect(swaps).toBeGreaterThan(0);
    pool.update([], maxLow, fade);
    expect(pool.slots.every(s => !s.source && !s.gain)).toBe(true);
  });
});

it('scatters the live key through pollen and shafts without a golden wash at midnight', () => {
  const mote = new pc.StandardMaterial();
  const shaft = new pc.StandardMaterial();
  const air = Object.assign(Object.create(Atmosphere.prototype), {
    moteMI: { material: mote, visible: true },
    shaftMI: { material: shaft, visible: true },
    scatter: new pc.Color(),
    moteTint: new pc.Color().fromString(LOOK.atmosphere.moteColor),
    shaftTint: new pc.Color().fromString(LOOK.atmosphere.shaftColor),
  }) as Atmosphere;
  air.setLight({ color: new pc.Color().fromString(LOOK.sun.color), intensity: LOOK.sun.intensity });
  expect(mote.emissiveIntensity).toBe(LOOK.atmosphere.moteGlow);
  expect(shaft.emissive.r).toBeGreaterThan(shaft.emissive.b);
  air.setLight({ color: new pc.Color().fromString(DAY_LIGHT.moonColour), intensity: DAY_LIGHT.moonIntensity });
  for (const material of [mote, shaft]) expect(material.emissive.b).toBeGreaterThan(material.emissive.r);
  expect(shaft.emissiveIntensity / LOOK.atmosphere.shaftGlow).toBeLessThan(mote.emissiveIntensity / LOOK.atmosphere.moteGlow);
  air.setLight({ color: pc.Color.WHITE, intensity: 0 });
  expect(shaft.emissiveIntensity + mote.emissiveIntensity).toBe(0);
});
