import { describe, expect, it } from 'vitest';
import { SaveService } from '../src/app/SaveService';
import { createInitialState, GROUND } from '../src/core/GameState';
import { setPieceAt } from '../src/core/OldCityLayout';
import { FIRST_PAGE, JOURNAL, JOURNAL_STAGES, LAST_PAGE, PAGES } from '../src/data/journal';
import { ARRIVAL_PAGES, LANDING, PARK_SET, REGIONS } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { journalPages } from '../src/ui/BackpackModel';

SaveService.clock = () => 0;

/** The stage a page's post belongs to, from where it stands. */
function placedStage(id: string): string | undefined {
  if (ARRIVAL_PAGES.some((p) => p.id === id)) return 'arrival';
  const r = REGIONS.find((r) => r.pages.some((p) => p.id === id));
  return r ? `ring${r.ring}` : undefined;
}

describe('E23.9.1: the maker\'s journal', () => {
  it('every page is written, and every page but his last stands on a post in its stage\'s place', () => {
    const ids = JOURNAL.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of JOURNAL) {
      expect(p.title.length, p.id).toBeGreaterThan(0);
      expect(p.text.length, p.id).toBeGreaterThan(40);
      if (p.id === LAST_PAGE) expect(placedStage(p.id)).toBeUndefined();
      else expect(placedStage(p.id), p.id).toBe(p.stage);
    }
    const posts = [...ARRIVAL_PAGES, ...REGIONS.flatMap((r) => r.pages)];
    for (const s of posts) expect(PAGES[s.id], s.id).toBeDefined();
    expect(posts.length).toBe(JOURNAL.length - 1);
  });

  it('the book runs in story order: arrival, ring 1, ring 2, ring 3, the Great Bloom', () => {
    const order = JOURNAL.map((p) => JOURNAL_STAGES.indexOf(p.stage));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // #975: the book opens with his first note (#982: in the approved script's words; the title keeps the name)
    expect(JOURNAL[0].id).toBe(FIRST_PAGE);
    expect(JOURNAL[0].title).toBe('Start with the park');
    expect(JOURNAL[0].text).toContain('Climb the stone steps at the top of the beach');
    expect(JOURNAL[JOURNAL.length - 1].id).toBe(LAST_PAGE);
    for (const st of JOURNAL_STAGES) expect(JOURNAL.some((p) => p.stage === st), st).toBe(true);
  });

  it('never names a person on the island or the mainland, and the maker is "he"', () => {
    const all = JOURNAL.map((p) => `${p.title} ${p.text}`).join(' ');
    expect(all).not.toMatch(/\bshe\b|\bher\b/i);
    expect(all).not.toMatch(/\bcat\b|lucky/i);
  });

  it('a page stands on its post in the world, is read with Interact, and keeps through a save', () => {
    const sim = new Sim(createInitialState(7));
    const p = LANDING.page;
    expect(setPieceAt(p.x, p.z)).toMatchObject({ kind: 'page', id: p.id });
    expect(sim.grid.get(GROUND, p.x, p.z)?.prop).toBe(`page:${p.id}`);
    expect(sim.journal.pageAt(p.x, p.z)).toBe(p.id);
    expect(sim.journal.read(p.id)).toBe(true);
    expect(sim.journal.read(p.id)).toBe(false);
    expect(journalPages(sim).find((r) => r.id === p.id)).toMatchObject({ found: true, title: 'Start with the park' });
    const saver = new SaveService(undefined);
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(back.journal.found(p.id)).toBe(true);
  });

  it('a page in a region still under the clouds cannot be read yet', () => {
    const sim = new Sim(createInitialState(7));
    const pg = REGIONS.find((r) => r.id === 'glasshouse')!.pages[0];
    expect(sim.journal.pageAt(pg.x, pg.z)).toBeUndefined();
  });

  it('his last page comes with the Great Bloom', () => {
    const sim = new Sim(createInitialState(7));
    sim.bus.emit('fountain.tier', { tier: 4 });
    expect(sim.journal.found(LAST_PAGE)).toBe(false);
    sim.bus.emit('fountain.tier', { tier: 5 });
    expect(sim.journal.found(LAST_PAGE)).toBe(true);
  });
});

describe('#975: his first page at the jetty, not by the fountain', () => {
  it('its post stands on the sand at the foot of the jetty, beside the way off it, and no longer in the park', async () => {
    const { onJetty, regionOfCell, seaCell } = await import('../src/core/OldCityLayout');
    const p = LANDING.page;
    expect(p.id).toBe(FIRST_PAGE);
    expect(ARRIVAL_PAGES[0]).toBe(p);
    expect(setPieceAt(p.x, p.z)).toMatchObject({ kind: 'page', id: FIRST_PAGE });
    // on Saltwind Beach, on dry sand, off the planks, and a step from the jetty's land end
    expect(regionOfCell(p.x, p.z)?.id).toBe('saltwind');
    expect(onJetty(p.x, p.z)).toBe(false);
    expect(seaCell(p.x, p.z)).toBe(false);
    const J = LANDING.jetty;
    expect(p.z).toBe(J.z - 1);
    expect(p.x === J.x - 1 || p.x === J.x + J.w).toBe(true);
    // the old post at the top of the park's beach steps holds nothing now, and no park post holds the first page
    expect(setPieceAt(4, 13)?.kind).not.toBe('page');
    expect(PARK_SET.pages.some((q) => q.id === FIRST_PAGE)).toBe(false);
    expect(REGIONS.some((r) => r.pages.some((q) => q.id === FIRST_PAGE))).toBe(false);
  });

  it('bloombot can walk off the jetty past the post, up to the park, and to the post\'s front to read it again', async () => {
    const { Walker, spawnPose } = await import('../src/gameplay/Walker');
    const sim = new Sim(createInitialState(7));
    const p = LANDING.page;
    expect(sim.grid.get(GROUND, p.x, p.z)?.prop).toBe(`page:${FIRST_PAGE}`);
    const w = new Walker(sim);
    const s = spawnPose(sim, w);
    // up the beach and the steps to the fountain
    expect(w.path(GROUND, s.x, s.z, (x, z) => x === 8 && z === 10, { x: 8, z: 10 })).toBeDefined();
    // and to a square beside the post
    expect(w.path(GROUND, s.x, s.z, (x, z) => Math.abs(x - p.x) + Math.abs(z - p.z) === 1, { x: p.x, z: p.z })).toBeDefined();
  });

  it('a new garden hands it over the moment bloombot steps off the jetty onto the sand, and only once', () => {
    const sim = new Sim(createInitialState(7));
    const [sx, sz] = LANDING.spawn;
    expect(sim.journal.found(FIRST_PAGE)).toBe(false);
    // on the planks where the boat leaves it: not yet
    expect(sim.journal.firstPageDue(GROUND, sx, sz)).toBe(false);
    // one step north, off the planks onto the sand
    expect(sim.journal.firstPageDue(GROUND, sx - 1, LANDING.jetty.z - 0.5)).toBe(true);
    // anywhere on the beach below the park's steps, too
    expect(sim.journal.firstPageDue(GROUND, 8.5, 20.5)).toBe(true);
    // never in the park, on a roof, or elsewhere
    expect(sim.journal.firstPageDue(GROUND, 8.5, 10.5)).toBe(false);
    expect(sim.journal.firstPageDue('roof-1', 8.5, 20.5)).toBe(false);
    expect(sim.journal.firstPageDue(GROUND, 20.5, 5.5)).toBe(false);
    // read once, it is never due again
    expect(sim.journal.read(FIRST_PAGE)).toBe(true);
    expect(sim.journal.firstPageDue(GROUND, 8.5, 43.5)).toBe(false);
    expect(journalPages(sim).find((r) => r.id === FIRST_PAGE)).toMatchObject({ found: true, title: 'Start with the park' });
  });

  it('its words match where bloombot stands and where it goes next, and say why', () => {
    const text = PAGES[FIRST_PAGE].text;
    expect(text).toMatch(/jetty/);
    expect(text).toMatch(/stone steps at the top of the beach/);
    expect(text).toMatch(/park/);
    // and why: the fountain's pipes are broken, so dig what it needs out of the rubble (right in front of the jetty)
    expect(text).toMatch(/pipes are broken/);
    expect(text).toMatch(/rubble/);
    // nothing in the journal sends bloombot to a page by the fountain
    for (const pg of JOURNAL) expect(pg.text, pg.id).not.toMatch(/(page|note)[^.]*by the fountain|by the fountain[^.]*(page|note)/i);
  });
});

describe('#975: older saves', () => {
  const saver = new SaveService(undefined);
  const roundTrip = (sim: Sim) => new Sim(saver.deserialize(saver.serialize(sim.state))!);

  it('a save that already read the first page loads unchanged, and the page is never handed over again', () => {
    const sim = new Sim(createInitialState(7));
    sim.journal.read(FIRST_PAGE);
    sim.journal.read('p-park-2');
    const before = saver.serialize(sim.state);
    const back = roundTrip(sim);
    expect(saver.serialize(back.state)).toBe(before);
    expect(back.state.salvage!.pages).toEqual([FIRST_PAGE, 'p-park-2']);
    expect(back.journal.firstPageDue(GROUND, 8.5, 43.5)).toBe(false);
  });

  it('a save in the park that never read it loads unchanged; the page waits on its post at the jetty', () => {
    const sim = new Sim(createInitialState(7));
    const before = saver.serialize(sim.state);
    const back = roundTrip(sim);
    expect(saver.serialize(back.state)).toBe(before);
    expect(back.journal.found(FIRST_PAGE)).toBe(false);
    expect(back.journal.firstPageDue(GROUND, 8.5, 10.5)).toBe(false);
    expect(back.journal.pageAt(LANDING.page.x, LANDING.page.z)).toBe(FIRST_PAGE);
  });

  it('a save on the beach that never read it gets it there, at the jetty end of the island', () => {
    const sim = new Sim(createInitialState(7));
    const back = roundTrip(sim);
    expect(back.journal.firstPageDue(GROUND, 9.5, 41.5)).toBe(true);
    expect(back.journal.read(FIRST_PAGE)).toBe(true);
    expect(roundTrip(back).journal.found(FIRST_PAGE)).toBe(true);
  });
});
