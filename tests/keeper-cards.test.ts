// #985: each Keeper's Card lines (the script's "**Card:**" under its meeting, patch and landmark scenes) are in the
// game word for word: the meeting's ask and the patch's ask on the goal card, the landmark's as a toast after its
// scene. Read straight out of docs/story/script.md, so a reworded card fails here until the script and the game agree.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { KEEPERS } from '../src/data/oldcity';
import { KEEPER_CARDS } from '../src/data/keepers';
import { SCENES } from '../src/data/scenes';
import { oldCityObjective } from '../src/ui/OldCityGuide';
import { Sim } from '../src/gameplay/Sim';
import { keeperNote } from '../src/ui/BuildCatalog';

const SCRIPT = readFileSync(new URL('../docs/story/script.md', import.meta.url), 'utf8');

/** scene number → the card under it */
function scriptCards(): Map<string, string> {
  const out = new Map<string, string>();
  let num: string | undefined;
  for (const raw of SCRIPT.split(/\r?\n/)) {
    const head = /^###? (\d+a?)\. /.exec(raw);
    if (head) num = head[1];
    else if (/^#/.test(raw)) num = undefined;
    const card = /^\*\*Card:\*\* "(.+)"$/.exec(raw);
    if (card && num) out.set(num, card[1]);
  }
  return out;
}

const KIND = { meet: 'request', patch: 'landmark', landmark: 'awake' } as const;

describe("#985: the Keepers' cards are the script's", () => {
  const cards = scriptCards();

  it('every card in the script under a Keeper scene is in the game, word for word', () => {
    let n = 0;
    for (const s of SCENES) {
      const m = /^(meet|patch|landmark)-(\w+)$/.exec(s.id);
      if (!m || !s.num) continue;
      const want = cards.get(s.num);
      const have = KEEPER_CARDS[m[2]]?.[KIND[m[1] as keyof typeof KIND]];
      expect(have, `${s.id} (script ${s.num})`).toBe(want);
      if (want) n++;
    }
    // ten Keepers: a meeting and a patch card each, and a landmark card for all but Fern
    expect(n).toBe(29);
  });

  it('the goal card shows the meeting card while the ask is untouched, then counts what is left', () => {
    const sim = new Sim(createInitialState(7));
    for (const k of KEEPERS) {
      sim.state.salvage!.keepers = { [k.id]: { step: 'request1' } };
      expect(sim.keepers.hint(k.id), k.id).toBe(KEEPER_CARDS[k.id].request);
    }
    sim.state.salvage!.keepers = { pylon: { step: 'request1' } };
    expect(oldCityObjective(sim).pct).toBe(KEEPER_CARDS.pylon.request);
  });

  it('the patch card shows while the landmark waits on its works; once they run, the card counts the delivery', () => {
    const sim = new Sim(createInitialState(7));
    for (const k of KEEPERS) {
      sim.state.salvage!.keepers = { [k.id]: { step: 'landmark' } };
      const card = KEEPER_CARDS[k.id];
      const works = !!sim.works.def(k.region);
      expect(!!card.works, `${k.id}: the card names works exactly when the landmark has them`).toBe(works);
      expect(sim.keepers.hint(k.id), k.id).toBe(card.landmark);
      if (works) {
        sim.works.start(k.region);
        expect(sim.keepers.hint(k.id), k.id).toMatch(/^Bring .+ to the .+ to wake it\.$/);
      }
    }
  });

  it('the build menu names the Keeper whose landmark waits on a piece, and drops the note once the works run', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.keepers = { tally: { step: 'landmark' } };
    expect(keeperNote(sim, 'condenser')).toBe('Tally needs one by the drinking fountain.');
    expect(keeperNote(sim, 'solar')).toBeUndefined();
    sim.state.salvage!.keepers = { tide: { step: 'landmark' } };
    expect(keeperNote(sim, 'solar')).toBe("Tide needs two side by side, touching the lock's winch.");
    expect(keeperNote(sim, 'windTurbine')).toBe("Tide needs one beside the lock's winch.");
    // a Keeper still on its gifts, or settled, asks nothing of the build menu
    sim.state.salvage!.keepers = { tally: { step: 'request1' } };
    expect(keeperNote(sim, 'condenser')).toBeUndefined();
    sim.state.salvage!.keepers = { tally: { step: 'landmark' } };
    const real = sim.works.running.bind(sim.works);
    sim.works.running = (r) => r === 'oldMarket' || real(r);
    expect(keeperNote(sim, 'condenser')).toBeUndefined();
  });
});
