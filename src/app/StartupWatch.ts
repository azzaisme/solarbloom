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
      if (steps[key] > this.high[key] + 0.00001 || (steps[key] === 1 && this.high[key] < 1)) {
        this.high[key] = steps[key];
        this.last = now;
      }
    }
    if (now - this.last >= 90000) throw new Error('No startup progress for 90 seconds ' + JSON.stringify(steps));
  }
}
