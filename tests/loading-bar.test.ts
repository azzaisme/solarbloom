import * as pc from 'playcanvas';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { Sim } from '../src/gameplay/Sim';
import { ChunkRenderer } from '../src/rendering/ChunkRenderer';
import { LoadProgress, loadFraction, loadLine, WEIGHTS, type LoadSteps } from '../src/ui/Loading';

const steps = (models: number, view: number, shaders: number, world = 1): LoadSteps => ({ models, world, view, shaders });

describe('#960: the loading bar, weighted by how long each step takes', () => {
  it('the weights add up to a full bar, and the shader step has its real share (a fifth, not a tenth)', () => {
    const sum = Object.values(WEIGHTS).reduce((n, w) => n + w, 0);
    expect(sum).toBeCloseTo(1, 6);
    expect(WEIGHTS.shaders).toBeGreaterThanOrEqual(0.18);
    expect(WEIGHTS.models).toBeGreaterThan(WEIGHTS.view);
    expect(loadFraction(steps(1, 1, 1))).toBeCloseTo(1, 6);
    expect(loadFraction(steps(0, 0, 0, 0))).toBe(0);
  });

  it('sits at about three quarters only once the models and the ground are in, with the shaders still to link', () => {
    expect(loadFraction(steps(1, 1, 0))).toBeCloseTo(0.8, 6);
    expect(loadFraction(steps(1, 0.5, 0))).toBeLessThan(0.75);
    expect(loadLine(steps(1, 1, 0.3))).toBe('Letting the light settle');
  });

  it('moves with the shaders as they link, and never past full', () => {
    let last = loadFraction(steps(1, 1, 0));
    for (let s = 0.05; s <= 1; s += 0.05) {
      const f = loadFraction(steps(1, 1, s));
      expect(f).toBeGreaterThan(last);
      last = f;
    }
    expect(loadFraction(steps(2, 2, 2, 2))).toBeCloseTo(1, 6);
  });

  it('reserves 100 for a complete view and can recover after a non-finite sample', () => {
    const meter = new LoadProgress();
    expect(meter.update(steps(1, 1, 0.99)).pct).toBe(99);
    expect(meter.update(steps(1, 1, Number.NaN)).pct).toBe(99);
    expect(meter.update(steps(1, 1, 1)).pct).toBe(100);
  });

  it('never goes backwards when the ground slips back a ring (cold start went 73% to 66%)', () => {
    const m = new LoadProgress();
    const a = m.update(steps(1, 0.9, 0.5));
    expect(a.line).toBe('Waking the ground around Bloombot');
    const ahead = m.update(steps(1, 1, 0.6));
    expect(ahead.line).toBe('Letting the light settle');
    const slipped = m.update(steps(1, 0.7, 0.6));
    expect(slipped.pct).toBe(ahead.pct);
    expect(slipped.line).toBe('Letting the light settle');
    expect(m.update(steps(1, 1, 1)).pct).toBe(100);
  });
});

describe('#960: the ground builds in long slices behind the loading screen', () => {
  it('40 ms and up to 64 chunks a frame while loading; 6 ms and 4 once the game is on screen', () => {
    // Entity creation requires a current app, even in a headless budget test.
    new pc.AppBase({ id: 'loading-bar' } as HTMLCanvasElement);
    const r = new ChunkRenderer(new Sim(createInitialState(7)), new pc.Entity(), {} as never);
    expect(r.frameBudget()).toEqual({ chunks: 4, ms: 6 });
    r.loading = true;
    expect(r.frameBudget()).toEqual({ chunks: 64, ms: 40 });
    r.loading = false;
    expect(r.frameBudget()).toEqual({ chunks: 4, ms: 6 });
  });
});
