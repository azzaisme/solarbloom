import { describe, expect, it } from 'vitest';
import { Sfx, UNPLACED_LIFT_DB } from '../src/audio/Sfx';

/** Records the level each voice would play at, without an audio context. */
function recorder() {
  const s = new Sfx();
  const vols: number[] = [];
  const t = s as unknown as Record<string, unknown> & { lift: number };
  t.admit = () => true;
  t.tone = (_f: string, _hz: number, _d: number, o: { vol?: number } = {}) => vols.push((o.vol ?? 0.15) * t.lift);
  t.hiss = (_f: string, _d: number, vol: number) => vols.push(vol * t.lift);
  t.sample = () => false;
  return { s, vols };
}

describe('Reddit feedback: unplaced effects sit level with the music', () => {
  it('a sound with no place in the world is lifted by its table entry', () => {
    const { s, vols } = recorder();
    s.click();
    expect(vols[0]).toBeCloseTo(0.08 * Math.pow(10, UNPLACED_LIFT_DB.click / 20), 5);
  });

  it('the same sound placed in the world keeps its own level (3D mix unchanged)', () => {
    const { s, vols } = recorder();
    s.at({ x: 0, y: 0, z: -12 }, (q) => q.build());
    expect(vols[0]).toBeCloseTo(0.22, 5);
  });

  it('the lift ends with the event: the next placed sound is not lifted', () => {
    const { s, vols } = recorder();
    s.coin();
    s.at({ x: 1, y: 0, z: 1 }, (q) => q.stage('creak'));
    expect(vols[0]).toBeGreaterThan(0.09);
    expect(vols.at(-1)).toBeCloseTo(0.04, 5);
  });

  it('every lift is a modest boost (never a cut, never above +15 dB)', () => {
    for (const db of Object.values(UNPLACED_LIFT_DB)) {
      expect(db).toBeGreaterThan(0);
      expect(db).toBeLessThanOrEqual(15);
    }
  });
});
