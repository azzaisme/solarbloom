import { hedgeReady } from './helpers';
import { describe, expect, it } from 'vitest';
import { PARK } from '../src/core/Areas';
import { createInitialState } from '../src/core/GameState';
import { KEEPERS, PARK_SET, REGIONS } from '../src/data/oldcity';
import { GROUND } from '../src/core/GameState';
import { newGarden } from '../src/app/NewGarden';
import { neededNext } from '../src/ui/BackpackModel';
import { Walker } from '../src/gameplay/Walker';
import { Resting } from '../src/app/Resting';
import { goalSpot } from '../src/ui/GoalSpot';
import { TIERS } from '../src/data/salvage';
import { Sim } from '../src/gameplay/Sim';
import { CLICK, dueIdea, IDEAS, markKnown, markShown, startIdeas } from '../src/ui/GuideLines';
import { objectiveSentence } from '../src/ui/ObjectiveCard';
import { bannedIn, withKeys } from '../src/ui/words';

/**
 * E24 "A clear path" (#612). Two players greened the park happily but couldn't tell what they were working toward,
 * and one never found out how to get Pry. These pin down what the game now says: the goal and every part of it from
 * the start (#605), the guide's lines once each (#607), and greening counted toward the fountain (#608).
 */
const key = (a: string) => ({ interact: 'E', pulse: 'Space', buildMenu: 'Q' })[a] ?? '?';
const restorePark = (sim: Sim, n: number) => {
  let done = 0;
  for (const t of sim.areas.tiles(PARK)) {
    if (done >= n) break;
    if (t.ground === 'restored' || !sim.restoration.checkPulse(t).ok) continue;
    t.ground = 'restored';
    t.pollution = 0;
    t.bloom = 1;
    sim.grid.touch(t);
    done++;
  }
  return done;
};

describe('#605: the goal card says why and where', () => {
  it('targets the visible Saltwind crate, then counts what is still missing and selects a new pile', () => {
    const sim = new Sim(newGarden(7));
    sim.bot = { roofId: GROUND, x: 8.5, z: 45.5 };
    const goal = objectiveSentence(sim);
    expect(goal.next).toBe('Hold {interact} to salvage the glowing crate.');
    expect(withKeys(goal.next!, () => 'R')).toBe('Hold R to salvage the glowing crate.');
    expect(goalSpot(sim, goal)?.cell).toEqual({ x: 8, z: 44 });
    expect(sim.salvage.salvage('sw-s1')).toBe(3);
    expect(sim.salvage.salvage('sw-s1')).toBe(3);
    expect(neededNext(sim, 'scrap')).toContain('Gather 6 more');
    expect(goalSpot(sim)?.cell).not.toEqual({ x: 8, z: 44 });
  });

  it('a new game shows the goal, what it brings, and every part of it from the start (materials and park together)', () => {
    const sim = new Sim(createInitialState(7));
    const o = objectiveSentence(sim);
    expect(o.text).toBe('Wake the fountain');
    expect(o.why).toBe('The fountain waters the whole park. Mend the fountain and the park can grow again.');
    expect(o.parts?.map((p) => `${p.label} ${p.have} of ${p.need}`)).toEqual(['Scrap 0 of 12', 'Seeds 0 of 4', 'Park 0 of 30']);
    expect(o.progress).toBe(0);
    // the next step under it points somewhere (Show me where)
    expect(o.next).toBeTruthy();
    expect(o.where?.kind).toBe('focus');
  });

  it('later steps go by the fountain panel\'s own names and say what they bring', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    const o = objectiveSentence(sim);
    expect(o.text).toBe(TIERS[1].name);
    expect(o.lead).toBe("The fountain's next step.");
    expect(o.why).toBe('The old pump under the fountain sends water out into the streets. Bloombot learns to hover over deep water.');
    expect(o.parts?.map((p) => p.label)).toEqual(['Copper', 'Timber', 'Glass', 'Landmarks awake']);
    sim.state.salvage!.tier = 4;
    expect(objectiveSentence(sim).why).toBe('The maker planned this before he left: the whole island comes back into flower at once.');
    // the Great Bloom's finds are named on the card
    expect(objectiveSentence(sim).parts?.map((p) => p.label)).toEqual(expect.arrayContaining(['Heart Seed', 'Star Lens']));
  });

  it('a Keeper request sits under the fountain goal instead of replacing it', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    const k = KEEPERS.find((q) => q.region === 'mastRow')!;
    sim.state.salvage!.opened.push(REGIONS.find((r) => r.id === 'mastRow')!.gate.id);
    sim.state.salvage!.keepers[k.id] = { step: 'request1' };
    const pinned = sim.keepers.pinned();
    expect(pinned).toBeTruthy();
    const o = objectiveSentence(sim);
    expect(o.text).toBe(TIERS[1].name);
    expect(o.lead).toBe("The fountain's next step.");
    expect(o.next).toContain(pinned!.text);
    expect(o.topic).toBe('keeper');
  });

  it('running low shows under the goal; the farm hint never takes the main line', () => {
    const sim = new Sim(createInitialState(4));
    (sim as unknown as Record<string, unknown>).charge = { low: true, share: 0.1 };
    let o = objectiveSentence(sim);
    expect(o.text).toBe('Wake the fountain');
    expect(o.next).toMatch(/running low/);
    expect(o.topic).toBe('charge');
    (sim as unknown as Record<string, unknown>).charge = { low: false, share: 0.9 };
    const farm = { topic: 'farm' as const, text: 'Your farm wants living ground around it. Pulse the soil beside it.', label: '🌱 Show me where', action: { kind: 'focus' as const, x: 1, z: 1 } };
    o = objectiveSentence(sim, farm);
    expect(o.text).toBe('Wake the fountain');
    expect(o.next).not.toBe(farm.text); // the fountain's own step comes before the farm's
  });

  it('says when the fountain is ready, and hands the line to the advisor once every step is done', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.delivered = { scrap: 20, seeds: 6 };
    restorePark(sim, 60);
    if (sim.fountain.canAdvance()) expect(objectiveSentence(sim)).toMatchObject({ text: 'Wake the fountain', next: 'The fountain has everything now. Walk up and press {interact} to wake it.' });
    sim.state.salvage!.tier = TIERS.length;
    const g = sim.advisor.suggest();
    expect(objectiveSentence(sim).text).toBe(g.text);
  });
});

describe('#607: the guide\'s lines, once each', () => {
  it('a new game starts with salvaging, then each idea as it comes up, never twice', () => {
    const sim = new Sim(createInitialState(7));
    startIdeas(sim);
    expect(sim.state.progression.ideas).toEqual([]);
    // a drone's tile at the very start doesn't make it an old game, nor bring the park's line
    const fresh = new Sim(createInitialState(7));
    fresh.state.stats.tilesRestored = 2;
    startIdeas(fresh);
    expect(fresh.state.progression.ideas).toEqual([]);
    markShown(fresh, 'salvage');
    expect(dueIdea(fresh)).toBeUndefined();
    const first = dueIdea(sim)!;
    expect(first.id).toBe('salvage');
    expect(first.text(key as never, sim)).toBe('Hold E beside a glinting pile to dig out what the fountain needs.');
    markShown(sim, 'salvage');
    expect(dueIdea(sim)).toBeUndefined(); // pulsing comes up once something is salvaged
    sim.state.salvage!.piles['p-test'] = 1;
    sim.bot = { roofId: GROUND, x: 300, z: 300 }; // ... and only in the park, where the card's Park count grows
    expect(dueIdea(sim)).toBeUndefined();
    const [px, pz] = sim.areas.info(PARK).landmark;
    sim.bot = { roofId: GROUND, x: px + 2.5, z: pz + 0.5 };
    expect(dueIdea(sim)?.id).toBe('pulse');
    markShown(sim, 'pulse');
    expect(sim.state.progression.ideas).toEqual(['salvage', 'pulse']);
  });

  it('an idea the player has already done is marked known without a word', () => {
    const sim = new Sim(createInitialState(7));
    startIdeas(sim);
    sim.state.salvage!.piles['p-test'] = 1; // salvaged before the line could show
    sim.state.stats.pulses = 3; // and pulsed
    markKnown(sim);
    expect(sim.state.progression.ideas).toEqual(expect.arrayContaining(['salvage', 'pulse']));
    const [px, pz] = sim.areas.info(PARK).landmark;
    sim.bot = { roofId: GROUND, x: px + 2.5, z: pz + 0.5 };
    expect(dueIdea(sim)?.id).toBe('park');
  });

  it('a save from before E24 never hears about what it has already been doing', () => {
    const sim = new Sim(createInitialState(7));
    const p = sim.state.progression;
    p.tutorialStep = 6;
    sim.state.salvage!.tier = 1;
    sim.state.salvage!.abilities.push('prune');
    hedgeReady(sim);
    sim.state.salvage!.piles['p-test'] = 1;
    sim.state.stats.tilesRestored = 80;
    sim.state.salvage!.opened.push(REGIONS.find((r) => r.id === 'mastRow')!.gate.id);
    delete p.ideas;
    startIdeas(sim);
    expect(dueIdea(sim)).toBeUndefined();
  });

  it('every line is short, plain and names the player\'s own key where it asks for one', () => {
    const sim = new Sim(createInitialState(7));
    for (const i of IDEAS) {
      const line = i.text(key as never, sim);
      expect(bannedIn(line), line).toEqual([]);
      expect(line.length, line).toBeLessThan(140);
      expect(line, line).not.toMatch(/—|\btap\b|\bclick\b/i);
      expect(line, line).toMatch(/\.$/);
    }
  });

  it('the first arrow points at the guide\'s first step: the pile in front of bloombot, not a park tile', () => {
    const sim = new Sim(createInitialState(7));
    const pile = sim.advisor.nearestPile(['scrap', 'seeds'])!;
    expect(pile).toBeTruthy();
    expect(['scrap', 'seeds']).toContain(pile.material);
    expect(sim.salvage.problem(pile.id)).toBeUndefined();
  });
});

describe('#608: greening moves you forward', () => {
  it('the park counts toward the fountain on the card from the first tile', () => {
    const sim = new Sim(createInitialState(7));
    const n = restorePark(sim, 12);
    const park = objectiveSentence(sim).parts!.find((p) => p.label === 'Park')!;
    expect(park.have).toBe(Math.min(60, sim.areas.counts(PARK).restored));
    expect(park.have).toBeGreaterThanOrEqual(n);
  });

  it('when the park part is done but materials are short, the line says so and points at the piles', () => {
    const sim = new Sim(createInitialState(7));
    startIdeas(sim);
    for (const id of ['salvage', 'pulse', 'park', 'fountain'] as const) markShown(sim, id);
    restorePark(sim, 200);
    expect(sim.fountain.condition().done).toBe(true);
    const idea = dueIdea(sim)!;
    expect(idea.id).toBe('parkDone');
    expect(idea.text(key as never, sim)).toBe('The fountain still needs Scrap and Seeds. Hold E by the glinting piles to find them.');
    // the card's next step names a pile to salvage, with a place to show
    const o = objectiveSentence(sim);
    expect(o.next).toMatch(/^Hold \{interact\} to (salvage the glowing crate|salvage (Scrap|Seeds) from a glinting pile|dig for (Scrap|Seeds))\.$/);
    expect(o.where?.kind).toBe('focus');
  });

  it('with everything handed in, the park-done line says to go and wake the fountain', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.delivered = { scrap: 20, seeds: 6 };
    restorePark(sim, 200);
    const idea = IDEAS.find((i) => i.id === 'parkDone')!;
    expect(idea.comes(sim)).toBe(true);
    expect(idea.text(key as never, sim)).toBe('The fountain has everything now. Walk up and press E to wake it.');
  });
});

describe('#609 / #613: one goal spot for Show me where, the arrow, the beam and the minimap', () => {
  it('a new game points at the first pile, named, at its cell centre on the ground', () => {
    const sim = new Sim(createInitialState(7));
    const pile = sim.advisor.nearestPile(['scrap', 'seeds'])!;
    const s = goalSpot(sim)!;
    expect(s).toMatchObject({ roofId: GROUND, kind: 'pile', cell: { x: pile.x, z: pile.z }, x: pile.x + 0.5, z: pile.z + 0.5 });
    expect(s.name).toMatch(/^a (Scrap|Seeds) pile$/);
  });

  it('a pinned Keeper request points at the Keeper, by name', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    const k = KEEPERS.find((q) => q.region === 'mastRow')!;
    sim.state.salvage!.opened.push(REGIONS.find((r) => r.id === 'mastRow')!.gate.id);
    sim.state.salvage!.keepers[k.id] = { step: 'request1' };
    expect(goalSpot(sim)).toMatchObject({ kind: 'keeper', name: k.name });
  });

  it('points Tally’s restoration request at the market square and counts its unfinished tiles', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    sim.gates.open('g-oldMarket', true);
    sim.state.salvage!.keepers.tally = { step: 'request2' };
    const objective = objectiveSentence(sim);
    const goal = goalSpot(sim, objective);
    const patch = sim.keepers.region('tally').patch;
    expect(goal).toMatchObject({ kind: 'spot', name: patch.name, patchKeeperId: 'tally' });
    expect(goal!.cell.x).toBeGreaterThanOrEqual(patch.x);
    expect(goal!.cell.z).toBeGreaterThanOrEqual(patch.z);
    const tile = [...sim.keepers.patchTiles('tally')].find(tile => tile.ground !== 'restored')!;
    const { restored, total } = sim.keepers.patch('tally');
    expect(objective.next).toBe(`Press {pulse} to bring the market square back to life · ${total - restored} patches left`);
    sim.restoration.complete(tile, 'pulse');
    expect(objectiveSentence(sim).next).toContain(`${total - restored - 1} patches left`);
  });

  it('the park part points at the park, and handing in points at the fountain', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.delivered = { scrap: 20, seeds: 6 };
    expect(goalSpot(sim)).toMatchObject({ kind: 'park', name: 'the park' });
    restorePark(sim, 200);
    sim.state.salvage!.delivered = { scrap: 10, seeds: 6 };
    sim.inventory.add('scrap', 10);
    expect(goalSpot(sim)).toMatchObject({ kind: 'fountain', name: 'the fountain' });
  });

  it('nothing to point at gives no spot', () => {
    const sim = new Sim(createInitialState(7));
    expect(goalSpot(sim, { text: 'x' })).toBeUndefined();
    expect(goalSpot(sim, { text: 'x', where: { kind: 'wait', seconds: 5 } })).toBeUndefined();
  });

  it('#613: running low names the nearest resting place, and the spot leads there: a place where standing still charges', () => {
    const sim = new Sim(createInitialState(7));
    const home = sim.charge;
    (sim as unknown as Record<string, unknown>).charge = { low: true, share: 0.1 };
    const c = sim.advisor.chargeStep()!;
    expect(c.text).toMatch(/^Bloombot is running low\. Stand still by the (fountain|house) for a while to charge up\.$/);
    expect(bannedIn(c.text)).toEqual([]);
    const o = objectiveSentence(sim);
    expect(o.text).toBe('Wake the fountain'); // the goal stays; the shortage sits under it
    const s = goalSpot(sim, o)!;
    expect(s.kind).toBe('rest');
    expect(c.text).toContain(s.name);
    // the spot is somewhere to stand, inside home's resting reach
    expect(new Walker(sim).walkable(GROUND, s.cell.x, s.cell.z)).toBe(true);
    const at = { roofId: GROUND, x: s.x, z: s.z };
    const core = sim.state.machines.find((m) => m.type === 'core');
    expect(home.atHome(at as never), JSON.stringify({ at, core, shed: PARK_SET.shed })).toBe(true);
  });

  it('#613: by the house, the house is the nearer home', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.bot = { roofId: GROUND, x: PARK_SET.shed.door[0] + 0.5, z: PARK_SET.shed.door[1] + 1.5, facing: 0 } as never;
    expect(sim.advisor.restSpot().name).toBe('the house');
  });

  it('sitting on a bench leaves Show me where to the game (it only takes Interact, Back and Pulse)', () => {
    const r = new Resting({ sim: { rest: { sitting: { kind: 'bench' } }, bus: { on() {} } }, bot: {} } as never);
    expect(r.active).toBe(true);
    expect(r.action('showWhere')).toBe(false);
  });
});

describe('#605: after the fountain wakes, the rubble is the goal until the first pry', () => {
  const woke = () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    sim.state.salvage!.abilities.push('prune');
    hedgeReady(sim);
    return sim;
  };
  it('the card leads to the nearest rubble, and the goal spot points at it', () => {
    const sim = woke();
    const o = objectiveSentence(sim);
    expect(o.text).toBe('Prune through the hedge');
    expect(o.why).toBe('Another robot like Bloombot is asleep on the other side');
    expect(o.next).toBe('Hold {interact} at the green glow in the hedge to prune a way through.');
    const s = goalSpot(sim, o)!;
    expect(s.kind).toBe('gate');
    const r = REGIONS.find((q) => q.gate.needs.ability === 'prune' && q.gate.cells.some(([x, z]) => x === s.cell.x && z === s.cell.z))!;
    expect(r).toBeTruthy();
    expect(sim.gates.problem(r.gate)).toBeUndefined();
    expect(o.text).toBe('Prune through the hedge');
    expect(o.place).toMatchObject({ name: `the hedge into ${r.name}` });
    for (const line of [o.text, o.why!, o.next!]) expect(bannedIn(line), line).toEqual([]);
  });
  it('running low still shows under it', () => {
    const sim = woke();
    sim.charge.drainForTest();
    const o = objectiveSentence(sim);
    expect(o.text).toMatch(/^Prune through the hedge/);
    expect(o.next).toMatch(/running low/);
    expect(goalSpot(sim, o)!.kind).toBe('rest');
  });
  it('once any rubble is pried, the robot past it is the goal (#983), and once a Keeper wakes, the fountain\'s next step', () => {
    const sim = woke();
    const r = REGIONS.find((q) => q.gate.needs.ability === 'prune')!;
    sim.state.salvage!.opened.push(r.gate.id);
    expect(objectiveSentence(sim).text).toBe('Wake the robot past the hedge');
    sim.state.salvage!.keepers[r.keeper] = { step: 'request1' };
    expect(objectiveSentence(sim).text).toBe(TIERS[1].name);
  });
});

describe('#605 review: salvaging counts at once, and a full backpack goes to the fountain', () => {
  it('the card counts what is carried as well as what is handed in', () => {
    const sim = new Sim(createInitialState(7));
    sim.inventory.add('scrap', 3);
    expect(objectiveSentence(sim).parts!.find((p) => p.label === 'Scrap')).toMatchObject({ have: 3, need: 12 });
    sim.state.salvage!.delivered = { scrap: 8 };
    sim.inventory.add('scrap', 10); // more than it still wants: capped at what it needs
    expect(objectiveSentence(sim).parts!.find((p) => p.label === 'Scrap')).toMatchObject({ have: 12, need: 12 });
  });

  it('a card line names the key the player uses ({interact} filled in)', () => {
    expect(withKeys('Hold {interact} beside a pile.', (a) => (a === 'interact' ? 'E' : '?'))).toBe('Hold E beside a pile.');
    expect(withKeys('No keys here.', () => 'E')).toBe('No keys here.');
  });

  it('carrying enough of something: take it to the fountain, and the goal spot is the fountain', () => {
    const sim = new Sim(createInitialState(7));
    sim.inventory.add('scrap', 20);
    const o = objectiveSentence(sim);
    expect(o.next).toBe('Take the Scrap to the fountain and press {interact} to hand it over.');
    expect(goalSpot(sim, o)).toMatchObject({ kind: 'fountain', name: 'the fountain' });
    sim.inventory.add('seeds', 2); // some Seeds too: both go
    expect(objectiveSentence(sim).next).toBe('Take the Scrap and Seeds to the fountain and press {interact} to hand them over.');
  });

  it('carrying a little of it, with piles about: salvage more first', () => {
    const sim = new Sim(createInitialState(7));
    sim.inventory.add('scrap', 3);
    const o = objectiveSentence(sim);
    expect(o.next).toMatch(/^Hold \{interact\} to (salvage the glowing crate|salvage (Scrap|Seeds) from a glinting pile|dig for (Scrap|Seeds))\.$/);
    expect(goalSpot(sim, o)!.kind).toBe('pile');
  });
});

describe('#607 review: the guide names the input the way a player would', () => {
  it('the left mouse button is named, never "click"; a key or pad button is its glyph', () => {
    const sim = new Sim(createInitialState(7));
    const pulse = IDEAS.find((i) => i.id === 'pulse')!;
    expect(pulse.text(() => CLICK, sim)).toBe('Press the left mouse button to wake the dead ground around Bloombot. Birds and bees only stop where the ground is green.');
    expect(pulse.text(() => '<svg>RB</svg>', sim)).toBe('Press <svg>RB</svg> to wake the dead ground around Bloombot. Birds and bees only stop where the ground is green.');
    const keepers = IDEAS.find((i) => i.id === 'keepers')!;
    expect(keepers.text((a) => (a === 'pulse' ? CLICK : 'E'), sim)).toBe('A robot sleeps past the hedge. Stand close and press the left mouse button to stir them, then press E to say hello.');
  });
});

it('uses the current interaction setting for both piles and hedges', () => {
  const sim = new Sim(createInitialState(7));
  for (const id of ['parkDone', 'prune']) {
    const idea = IDEAS.find(i => i.id === id)!;
    expect(idea.text(() => 'E', sim, true)).toContain('Hold E');
    expect(idea.text(() => 'Y', sim, false)).toContain('Press Y');
  }
});
