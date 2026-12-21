import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { KEEPERS, REGIONS, gateThing } from '../src/data/oldcity';
import { TIERS, fountainStepNews } from '../src/data/salvage';
import { Sim } from '../src/gameplay/Sim';
import { bannedIn } from '../src/ui/words';
import { hedgeFirst } from '../src/ui/GuideLines';

/**
 * #610: the owner's rule for every line: the player can see the screen but has no idea what they're doing. So a line
 * says what to do next and why, in words a first-time player knows, and points at what's visible rather than a name
 * they haven't learned.
 */
describe('#610: lines for a first-time player', () => {
  // a place's name is only learned once the player is there; a line that sends them somewhere can't lean on it
  const places = REGIONS.map((r) => r.name).filter((n) => n.length > 3);

  it('a sleeping Keeper says how to stir it, and a stirred one says exactly what wakes it', () => {
    for (const k of KEEPERS) {
      // #985 (script section 4, audit 9): Tide's is the script's caption; the prompt says how to stir every sleeping robot
      if (k.id === 'tide') expect(k.say.asleep).toEqual(['A robot lies half buried in the sand, facing the sea.']);
      else expect(k.say.asleep.join(' '), k.id).toMatch(/Stand close and press \{pulse\} to stir them\.$/);
      expect(k.say.stirred.join(' '), k.id).toMatch(/Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press \{interact\} to talk to me again\.$/);
      for (const line of [...k.say.asleep, ...k.say.stirred]) expect(line, k.id).not.toContain(k.name); // not met yet
    }
  });

  it("a Keeper's asks point at what can be seen, never a place's name", () => {
    for (const k of KEEPERS)
      for (const line of [...k.say.request1, ...k.say.request2, ...k.say.landmark, ...k.say.settled, ...k.say.stirred]) {
        for (const p of places) expect(line, `${k.id}: ${line}`).not.toContain(p);
        expect(line, k.id).not.toMatch(/\b(Restore|restore|tile|Five of anything)\b/);
        expect(bannedIn(line), line).toEqual([]);
      }
  });

  it('every landmark ask says where to bring things, and that it wakes the landmark', () => {
    for (const k of KEEPERS) expect(k.say.landmark.join(' '), k.id).toMatch(/Bring .+ to (the|its) .+ to wake it\.$/);
  });

  it('the card names a sleeping Keeper as a robot until it has woken, and says what to do', () => {
    const sim = new Sim(createInitialState(7));
    const id = KEEPERS[0].id;
    expect(sim.keepers.hint(id)).toBe('A robot is asleep here. Stand close and press {pulse} to stir them.');
    sim.state.salvage!.keepers[id] = { step: 'asleep', pulsed: true };
    expect(sim.keepers.hint(id)).toBe('A robot is stirring. Bring 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press {interact} to say hello.');
    sim.state.salvage!.keepers[id] = { step: 'request1' };
    expect(sim.keepers.hint(id)).toBe('Pylon wants 8 Seeds, from the broken pots round the fountain.'); // #985: the script's card
    // once part of it is in, the card counts what is left
    sim.state.salvage!.keepers[id] = { step: 'request1', given: { seeds: 3 } };
    expect(sim.keepers.hint(id)).toBe(`Bring ${KEEPERS[0].name} 5 Seeds.`);
  });

  it('a fountain step toast says what is new, in sentences (the move it teaches has its own toast)', () => {
    expect(fountainStepNews(TIERS[1])).toBe('New to build: Pollinator Garden and Drone Hub. Your backpack holds 60 of each thing.');
    expect(fountainStepNews(TIERS[2])).toMatch(/^New to build: .+\. Your backpack holds 80 of each thing\.$/);
    expect(fountainStepNews(TIERS[4])).toMatch(/^The whole city is in flower\./);
    for (const t of TIERS) expect(fountainStepNews(t)).not.toMatch(/ · |Stacks of/);
  });

  it('a way out is named by what blocks it, not by where it leads', () => {
    expect(gateThing(REGIONS.find((r) => r.gate.kind === 'hedge')!.gate)).toBe('the hedge');
    for (const r of REGIONS) expect(gateThing(r.gate), r.id).toMatch(/^the /);
    for (const r of REGIONS) for (const p of places) expect(r.gate.how, r.id).not.toContain(p);
  });

  // #985 (script, "The fountain wakes"): the gift toast, the shed and Nimble hands wait for the first hedge
  it("from the fountain's waking until the first hedge is pruned, the hedge comes first", () => {
    const sim = new Sim(createInitialState(7));
    const sv = sim.state.salvage!;
    expect(hedgeFirst(sim)).toBe(false); // (before the fountain wakes, nothing waits on the hedge)
    sv.tier = 1;
    expect(hedgeFirst(sim)).toBe(true);
    const hedge = REGIONS.find((r) => r.gate.needs.ability === 'prune')!;
    sv.opened.push(hedge.gate.id);
    expect(hedgeFirst(sim)).toBe(false);
  });
});
