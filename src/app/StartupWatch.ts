import type { LoadSteps } from '../ui/Loading';

/** A later stage can progress even when the weighted bar is stuck at its previous high. */
export class StartupWatch {
  private high: LoadSteps = { models: 0, world: 0, view: 0, shaders: 0 };
  private last?: number;
  private hidden = false;

  check(steps: LoadSteps, now: number, hidden: boolean) {
    if (this.last === undefined || hidden || this.hidden) this.last = now;
    this.hidden = hidden;
    for (const key of Object.keys(this.high) as (keyof LoadSteps)[]) {
      if (!Number.isFinite(steps[key])) continue;
      if (steps[key] > this.high[key] + 0.00001 || (steps[key] === 1 && this.high[key] < 1)) {
        this.high[key] = steps[key];
        this.last = now;
      }
    }
    if (now - this.last >= 90_000) {
      const pending = (Object.keys(this.high) as (keyof LoadSteps)[]).filter(key => !Number.isFinite(steps[key]) || steps[key] < 1);
      const detail = pending.map(key => Number.isFinite(steps[key]) ? `${key} (${Math.round(steps[key] * 100)}%)` : key).join(', ');
      if (detail) throw new Error(`No startup progress for 90 seconds while waiting for ${detail}`);
    }
  }
}

/** Bound a single startup operation with no intermediate progress events. Never time out a background tab. */
export async function waitForStartup<T>(job: string, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expire: () => void;
  const deadline = new Promise<never>((_, reject) => {
    expire = () => reject(new Error(`No startup progress for 90 seconds while waiting for ${job}`));
  });
  const reset = () => {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(expire, 90_000);
  };
  document.addEventListener('visibilitychange', reset);
  reset();
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', reset);
  }
}

/** Only started once the first view is complete. Real elapsed time, independent of game speed. */
export class FrameWatch {
  private last: number;
  private paused = false;

  constructor(now: number) {
    this.last = now;
  }

  tick(now: number) {
    this.last = now;
  }

  stalled(now: number, paused: boolean) {
    if (paused || this.paused) this.tick(now);
    this.paused = paused;
    return now - this.last >= 90_000;
  }
}
