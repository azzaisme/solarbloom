import { hedgeReady } from './helpers';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { REGIONS } from '../src/data/oldcity';
import { TIERS } from '../src/data/salvage';
import { TUNING } from '../src/data/tuning';
import { Sim } from '../src/gameplay/Sim';
import { earlyPowerHint } from '../src/ui/OldCityGuide';
import { hedgeSide, objectiveSentence, robotPastHedge } from '../src/ui/ObjectiveCard';
import { bannedIn, WORDS } from '../src/ui/words';

/**
 * #983 (story 11): the goal card says why each task matters, in the script's words (docs/story/script.md, section 4),
 * with the first step's numbers as they are now (#1002: 12 Scrap, 4 Seeds, 30 patches).
 */
const W = WORDS.objective;
const region = (id: string) => REGIONS.find((r) => r.id === id)!;

describe('#983: every fountain step says why it matters', () => {
  it('each step has its own reason, in whole plain sentences', () => {
    const sim = new Sim(createInitialState(7));
    const seen = new Set<string>();
    for (const t of TIERS) {
      sim.state.salvage!.tier = t.tier - 1;
      const why = objectiveSentence(sim).why!;
      expect(why, t.name).toBeTruthy();
      expect(seen.has(why), why).toBe(false);
      seen.add(why);
      expect(why).toMatch(/^[A-Z].*\.$/);
      expect(bannedIn(why), why).toEqual([]);
      expect(why).not.toMatch(/\btiers?\b|\brings?\b|old city|—|;/i);
    }
  });

  it('step 1 says what the fountain does for the park; the later steps name the move they teach', () => {
    const sim = new Sim(createInitialState(7));
    expect(objectiveSentence(sim).why).toBe('The fountain waters the whole park. Mend the fountain and the park can grow again.');
    sim.state.salvage!.tier = 1;
    expect(objectiveSentence(sim).why).toBe('The old pump under the fountain sends water out into the streets. Bloombot learns to hover over deep water.');
    sim.state.salvage!.tier = 2;
    expect(objectiveSentence(sim).why).toContain('Bloombot learns to climb');
    sim.state.salvage!.tier = 3;
    expect(objectiveSentence(sim).why).toContain('Bloombot learns to glide');
  });

  it('the park step counts patches against the new first step (30, not 60)', () => {
    expect(TUNING.park.fountainTiles).toBe(30);
    expect(TIERS[0].delivery).toEqual({ scrap: 12, seeds: 4 });
    expect(W.greenPark(12, 30)).toBe('Press {pulse} to wake the grey ground around the fountain, so the birds and bees have somewhere to land (12 of 30 patches green).');
  });

  it('a Keeper\'s patch counts patches, never tiles', () => {
    expect(W.patchLeft('the market square', 24)).toBe('Press {pulse} to bring the market square back to life · 24 patches left');
    expect(W.patchLeft('the market square', 1)).toBe('Press {pulse} to bring the market square back to life · 1 patch left');
  });

  it('the early Solar Panel is something to build later, under the fountain\'s step', () => {
    expect(W.earlySolar).toMatch(/^You can build this later: a Solar Panel, with a Charger beside it/);
    const sim = new Sim(createInitialState(7));
    sim.state.stats.tilesRestored = 4;
    sim.charge.drainForTest();
    const hint = earlyPowerHint(sim);
    if (hint) expect(hint).toBe(W.earlySolar);
    const o = objectiveSentence(sim);
    expect(o.text).toBe('Wake the fountain');
  });
});

describe('#983: after the first prune, the card stays on the robot past the hedge', () => {
  const pruned = (id: string) => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    sim.state.salvage!.abilities.push('prune');
    hedgeReady(sim);
    sim.state.salvage!.opened.push(region(id).gate.id);
    return sim;
  };

  it('names the region and the side of the park the hedge is on', () => {
    expect(hedgeSide(region('mastRow'))).toBe('north');
    expect(hedgeSide(region('oldMarket'))).toBe('east');
    expect(hedgeSide(region('elderGrove'))).toBe('west');
    const o = objectiveSentence(pruned('oldMarket'));
    expect(o.text).toBe('Wake the robot past the hedge');
    expect(o.why).toBe('Another robot like Bloombot is asleep in the Old Market, past the hedge on the east side of the park');
    expect(objectiveSentence(pruned('mastRow')).why).toBe('Another robot like Bloombot is asleep in Mast Row, past the hedge on the north side of the park');
    expect(objectiveSentence(pruned('elderGrove')).why).toBe('Another robot like Bloombot is asleep in Elder Grove, past the hedge on the west side of the park');
  });

  it('points at the sleeping robot without naming them, and says how to stir them', () => {
    const sim = pruned('oldMarket');
    const o = objectiveSentence(sim);
    expect(o.next).toBe('Stand close to the sleeping robot and press {pulse} to stir them.');
    expect(o.place).toEqual({ kind: 'keeper', name: 'the sleeping robot' });
    expect(o.where).toMatchObject({ kind: 'focus', x: 19, z: 10 });
  });

  it('the Sea Lock\'s boardwalk hedge is not a way to a robot', () => {
    const sim = pruned('saltwind');
    expect(robotPastHedge(sim)).toBeUndefined();
  });

  it('gives way to the fountain\'s next step once any Keeper is awake', () => {
    const sim = pruned('oldMarket');
    sim.state.salvage!.keepers.tide = { step: 'request1' };
    expect(robotPastHedge(sim)).toBeUndefined();
    expect(objectiveSentence(sim).text).toBe(TIERS[1].name);
  });
});
