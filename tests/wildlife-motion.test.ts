import { describe, expect, it } from 'vitest';
import { approachArc, flockPose, stridePlan, travel, turnDelta } from '../src/rendering/WildlifeMotion';
import { clipsFor, visitorPhase } from '../src/rendering/VisitorClips';

describe('wildlife locomotion', () => {
  it('accelerates and brakes symmetrically, without stepping backwards', () => {
    expect(travel(0)).toBe(0);
    expect(travel(1)).toBe(1);
    expect(travel(.001)).toBeLessThan(.00001);
    for (let i = 1; i <= 100; i++) {
      expect(travel(i / 100)).toBeGreaterThan(travel((i - 1) / 100));
      expect(travel(i / 100) + travel(1 - i / 100)).toBeCloseTo(1, 8);
    }
  });

  it('finishes on complete strides at any frame rate', () => {
    for (const seconds of [.2, .57, 1.5, 2.45]) {
      const { duration, rate } = stridePlan(seconds, .46);
      for (const steps of [11, 23, 84]) {
        let phase = 0;
        for (let i = 1; i <= steps; i++)
          phase += (travel(i / steps) - travel((i - 1) / steps)) * duration * rate / .46;
        expect(phase).toBeCloseTo(Math.max(1, Math.round(seconds / .46)), 8);
      }
    }
    expect(stridePlan(.7, 0)).toEqual({ duration: .7, rate: 1 });
  });

  it('keeps banking and drift off the perch and uses the tangent during approach', () => {
    for (const kind of ['heron', 'kingfisher', 'butterfly']) {
      for (const t of [0, 1])
        for (const value of Object.values(approachArc(t, kind, -1))) expect(value).toBeCloseTo(0, 7);
      const delta = (approachArc(.30001, kind, 1).lateral - approachArc(.29999, kind, 1).lateral) / .00002;
      expect(approachArc(.3, kind, 1).slope).toBeCloseTo(delta, 6);
    }
    expect(turnDelta(Math.PI - .1, -Math.PI + .1)).toBeCloseTo(.2);
    expect(flockPose(1, 0, 0).yaw).not.toBe(flockPose(1, 0, -1).yaw);
  });

  it('keeps a ground hop distinct from flight on the same rig', () => {
    const tracks = ['idle', 'follow', 'fly', 'climb', 'sit'];
    expect(clipsFor(tracks).move).toBe('follow');
    expect(clipsFor(tracks, true).move).toBe('fly');
    expect(clipsFor(['idle', 'follow'], true).move).toBe('follow');
  });

  it('only flares on final approach for a nearby flying visitor', () => {
    const approach = { moving: true, leaving: false, perch: 'perchNear' as const, toGo: .2, climbFor: .48, flies: true };
    expect(visitorPhase(approach)).toBe('climb');
    for (const change of [{ flies: false }, { leaving: true }, { toGo: .8 }])
      expect(visitorPhase({ ...approach, ...change })).toBe('move');
  });
});
