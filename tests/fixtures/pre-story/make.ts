/**
 * #977: saves from before the story epic (#971), for the old-save tests (tests/story-saves.test.ts).
 *
 * Run once, on e-story at 74c8ad78 (before any story save state existed):
 *   npx vite-node tests/fixtures/pre-story/make.ts
 * The JSON files beside this script are its output, committed as they came out. Don't run it again on later code:
 * the point of the fixtures is that they were written by the game as it was before the story could save anything.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SaveService } from '../../../src/app/SaveService';
import { createInitialState } from '../../../src/core/GameState';
import type { KeeperState } from '../../../src/core/types';
import { REGIONS } from '../../../src/data/oldcity';
import { Sim } from '../../../src/gameplay/Sim';

SaveService.clock = () => Date.UTC(2026, 11, 6, 9, 0, 0);
const saver = new SaveService(undefined);
const here = dirname(fileURLToPath(import.meta.url));
const gate = (region: string) => REGIONS.find((r) => r.id === region)!.gate.id;

type Plan = { tier: number; pages: string[]; keepers: Record<string, KeeperState>; open: string[]; abilities: string[]; time: number };

function save(name: string, p: Plan) {
  const sim = new Sim(createInitialState(4242));
  const sv = sim.state.salvage;
  sv.tier = p.tier;
  sv.pages = [...p.pages];
  sv.keepers = p.keepers;
  sv.abilities = p.abilities as typeof sv.abilities;
  sim.state.time = p.time;
  for (const g of p.open) sim.gates.open(g, true);
  writeFileSync(join(here, `${name}.json`), saver.serialize(sim.state) + '\n');
}

// a new garden, saved on the jetty before the first page was read
save('a-jetty', { tier: 0, pages: [], keepers: {}, open: [], abilities: [], time: 40 });

// the first hour: both park pages read, Tide stirred on the way up, the fountain still dry
save('b-first-hour', { tier: 0, pages: ['p-park-1', 'p-park-2'], keepers: { tide: { step: 'asleep', pulsed: true } }, open: [], abilities: [], time: 1500 });

// ring 1 under way: Pylon a friend, Tally settled (one gift so far), Tide waiting on the Sea Lock, Moss just woken
save('c-ring-one', {
  tier: 1,
  pages: ['p-park-1', 'p-park-2', 'p-mastRow-1', 'p-oldMarket-1'],
  keepers: { pylon: { step: 'settled', hearts: 3, chats: 2 }, tally: { step: 'settled', hearts: 1 }, tide: { step: 'landmark' }, moss: { step: 'request1' } },
  open: [gate('mastRow'), gate('oldMarket'), gate('saltwind'), gate('elderGrove')],
  abilities: ['prune'],
  time: 9000,
});

// ring 2: ring 1 all friends, the Old Cistern awake, Tock on its patch, Gable still asleep
save('d-ring-two', {
  tier: 3,
  pages: ['p-park-1', 'p-park-2', 'p-mastRow-1', 'p-oldMarket-1', 'p-cistern-1'],
  keepers: {
    pylon: { step: 'settled', hearts: 3 },
    tally: { step: 'settled', hearts: 3 },
    tide: { step: 'settled', hearts: 3 },
    moss: { step: 'settled', hearts: 3 },
    sluice: { step: 'settled', hearts: 2 },
    tock: { step: 'request2' },
  },
  open: ['mastRow', 'oldMarket', 'saltwind', 'elderGrove', 'cistern', 'clockPlaza'].map(gate),
  abilities: ['prune', 'hover', 'climb'],
  time: 30000,
});

// after the Great Bloom: every Keeper a friend, every gate open
save('e-great-bloom', {
  tier: 5,
  pages: ['p-park-1', 'p-park-2'],
  keepers: Object.fromEntries(['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas'].map((k) => [k, { step: 'settled', hearts: 3 } as KeeperState])),
  open: REGIONS.map((r) => r.gate.id),
  abilities: ['prune', 'hover', 'climb', 'glide'],
  time: 90000,
});
