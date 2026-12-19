import { it, expect } from 'vitest';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { runOldCityBot } from './oldcity-bot';

// Regression budgets for the island opening, in simulated seconds. These scripted
// walkers test reachability at different decision rates. Human timing needs playtests.
const profiles = [
  { name: 'new', think: 2, sprintAfter: Infinity, preferPrepared: false, minutes: 25 },
  { name: 'regular', think: 1, sprintAfter: 12, preferPrepared: true, minutes: 20 },
  { name: 'practiced', think: 0.4, sprintAfter: 8, preferPrepared: true, minutes: 15 },
];
for (const pace of profiles) {
  for (const seed of [7, 21, 52]) {
    it(`island opening · ${pace.name} · seed ${seed}`, { timeout: 180000 }, () => {
      const r = runOldCityBot(seed, pace.minutes, 'intro', { generation: ISLAND_GEN, pace });
      const { salvage, tier1, keeper } = r.firsts;
      console.log({ seed, pace: pace.name, ...r.firsts, idle: r.longestIdle, stranded: r.charge?.stranded,
        stoppedAt: keeper === undefined ? r.sim.advisor.suggest().text : 'Keeper awake' });
      expect(salvage).toBeLessThan(15);
      expect(tier1).toBeLessThan(keeper);
      expect(keeper).toBeLessThan(pace.minutes * 60);
      expect(r.longestIdle).toBeLessThanOrEqual(180);
      expect(r.charge?.stranded).toBe(0);
    });
  }
}
