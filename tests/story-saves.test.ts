import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SaveService, slotKey } from '../src/app/SaveService';
import { createInitialState } from '../src/core/GameState';
import { STORY_VERSION } from '../src/core/StoryMigration';
import { KEEPER_STORIES } from '../src/data/keepers';
import { KEEPERS } from '../src/data/oldcity';
import { keeperScene, MEET_REPLIES, STORY_SCENES } from '../src/data/storyScenes';
import { Sim } from '../src/gameplay/Sim';
import { SCENES } from '../src/data/scenes';
import { QuietPerformer, SceneRunner } from '../src/story/SceneRunner';

SaveService.clock = () => 0;
const saver = new SaveService(undefined);

/** Save and load, as the game does between sessions. */
function reload(sim: Sim): Sim {
  const back = saver.deserialize(saver.serialize(sim.state));
  expect(back).toBeDefined();
  return new Sim(back!);
}

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', 'pre-story', `${name}.json`), 'utf8');
const ids = (...list: string[]) => list;
const keeperAll = (k: string) => ['meet', 'patch', 'landmark', 'friends'].map((x) => `${x}-${k}`);
/** the reply step in Pylon's meeting (data/scenes names it `why`) */
const REPLY = 'why';
/** the ids in script order, so a test can say which scenes without caring how they are listed */
const inOrder = (list: string[]) => STORY_SCENES.map((s) => s.id).filter((id) => list.includes(id));

describe('#977: scenes play once and are remembered', () => {
  it('a new garden has played nothing and chosen nothing', () => {
    const sim = new Sim(createInitialState(3));
    expect(sim.state.story).toEqual({ v: STORY_VERSION, played: [], replies: {} });
    expect(sim.storyLog.hasPlayed('intro-panels')).toBe(false);
    expect(sim.storyLog.replayable()).toEqual([]);
  });

  it('a scene is marked played once, survives a reload, and never counts as new again', () => {
    let sim = new Sim(createInitialState(3));
    const heard: string[] = [];
    sim.bus.on('story.played', (e) => heard.push(e.sceneId));
    expect(sim.storyLog.markPlayed('intro-panels')).toBe(true);
    expect(sim.storyLog.markPlayed('intro-panels')).toBe(false);
    expect(sim.storyLog.markPlayed('meet-pylon')).toBe(true);
    expect(heard).toEqual(['intro-panels', 'meet-pylon']);
    sim = reload(sim);
    expect(sim.storyLog.hasPlayed('intro-panels')).toBe(true);
    expect(sim.storyLog.hasPlayed('meet-pylon')).toBe(true);
    expect(sim.storyLog.hasPlayed('meet-tally')).toBe(false);
    expect(sim.storyLog.markPlayed('meet-pylon')).toBe(false);
    expect(sim.storyLog.played()).toEqual(['intro-panels', 'meet-pylon']);
  });

  it('the journal lists played scenes in story order, whatever order they played in', () => {
    const sim = new Sim(createInitialState(3));
    for (const id of ['meet-tally', 'meet-pylon', 'intro-panels', 'not-a-scene']) sim.storyLog.markPlayed(id);
    expect(sim.storyLog.replayable().map((s) => s.id)).toEqual(['intro-panels', 'meet-pylon', 'meet-tally']);
  });

  it('every scene in the script has one id, and every Keeper has its four', () => {
    const all = STORY_SCENES.map((s) => s.id);
    expect(new Set(all).size).toBe(all.length);
    // scenes 1–3, 4a, 5, 6, 23, 24, 37–40, 53 and four for each of the ten Keepers
    expect(all.length).toBe(13 + KEEPERS.length * 4);
    for (const k of KEEPERS) for (const id of keeperAll(k.id)) expect(all).toContain(id);
    for (const s of STORY_SCENES) expect(s.title.trim().length).toBeGreaterThan(3);
  });

  it("each moment's card says where and when it happened in plain words: no rings or tiers, one line each", () => {
    const wheres = STORY_SCENES.map((s) => s.where);
    expect(new Set(wheres).size).toBe(wheres.length);
    for (const s of STORY_SCENES) {
      // the card shows the title and the where line; "the ring of stumps" is a place in Elder Grove, not a stage of the game
      const card = `${s.title} ${s.where}`.replace(/\bring of stumps\b/gi, 'stumps');
      expect(card, s.id).not.toMatch(/\b(rings?|tiers?|levels?|stages?)\b/i);
      expect(s.where, s.id).toMatch(/^[A-Z].{20,140}\.$/);
      expect(s.where, s.id).not.toMatch(/[—–;]/);
      // a Keeper's moments name their home ground, so a new player knows where to look
      if (s.keeper) expect(s.where, s.id).toMatch(/^(On|In|At|Up on) /);
    }
  });
});

describe('#977: replies are saved and change later lines, never the economy', () => {
  const meet = keeperScene('pylon', 'meet');

  it('a reply is chosen, saved, survives a reload and changes a later line', () => {
    let sim = new Sim(createInitialState(3));
    const later = [
      'The mast is humming!',
      { text: 'You asked me why. I have an answer now.', when: { scene: meet, line: REPLY, choice: 'ask' } },
      { text: 'You patted my arm.', when: { scene: meet, line: REPLY, choice: 'pat' } },
    ];
    expect(sim.storyLog.pick(later)).toEqual(['The mast is humming!']);
    const picked: string[] = [];
    sim.bus.on('story.replied', (e) => picked.push(`${e.sceneId}/${e.lineId}=${e.choiceId}`));
    expect(sim.storyLog.recordReply(meet, REPLY, 'ask')).toBe(true);
    expect(picked).toEqual([`${meet}/${REPLY}=ask`]);
    sim = reload(sim);
    expect(sim.storyLog.reply(meet, REPLY)).toBe('ask');
    expect(sim.storyLog.pick(later)).toEqual(['The mast is humming!', 'You asked me why. I have an answer now.']);
  });

  it('a pick is fixed once its scene has played: a replay from the journal never rewrites what happened', () => {
    let sim = new Sim(createInitialState(3));
    sim.storyLog.recordReply(meet, REPLY, 'listen');
    // the scene was cut off (a reload) and plays again from the start: the new pick is the one that counts
    sim = reload(sim);
    expect(sim.storyLog.recordReply(meet, REPLY, 'pat')).toBe(true);
    sim.storyLog.markPlayed(meet);
    sim = reload(sim);
    // watched again from the journal: whatever is picked, what happened stays
    expect(sim.storyLog.recordReply(meet, REPLY, 'ask')).toBe(false);
    expect(sim.storyLog.reply(meet, REPLY)).toBe('pat');
    expect(sim.storyLog.reply(keeperScene('tally', 'meet'), REPLY)).toBeUndefined();
  });

  it('a scene triggered but not finished waits in the save, with its words, and plays after a reload', () => {
    let sim = new Sim(createInitialState(3));
    sim.storyLog.queue('meet-tide', { gift: 'pieces of Scrap' });
    sim.storyLog.queue('meet-tide', { gift: 'Seeds' });
    sim.storyLog.queue('water-returns', {});
    sim = reload(sim);
    expect(sim.storyLog.pending()).toEqual([
      { id: 'meet-tide', vars: { gift: 'pieces of Scrap' } },
      { id: 'water-returns', vars: {} },
    ]);
    sim.storyLog.markPlayed('meet-tide');
    sim.storyLog.dequeue('meet-tide');
    sim = reload(sim);
    expect(sim.storyLog.pending()).toEqual([{ id: 'water-returns', vars: {} }]);
    sim.storyLog.dequeue('water-returns');
    expect(sim.storyLog.pending()).toEqual([]);
    expect(sim.state.story!.pending).toBeUndefined();
  });

  it('a pick changes nothing but words: backpack, store, Keepers, friendship and rewards stay as they were', () => {
    const sim = new Sim(createInitialState(3));
    const sv = sim.state.salvage;
    sv.pack.scrap = 12;
    sv.keepers.pylon = { step: 'settled', hearts: 1 };
    const before = JSON.stringify({ salvage: sim.state.salvage, upgrades: sim.state.upgrades, progression: sim.state.progression, stats: sim.state.stats });
    for (const k of KEEPERS) sim.storyLog.recordReply(keeperScene(k.id, 'meet'), REPLY, 'any');
    sim.storyLog.queue('meet-tide', { gift: 'Seeds' });
    sim.storyLog.markPlayed('meet-pylon');
    expect(JSON.stringify({ salvage: sim.state.salvage, upgrades: sim.state.upgrades, progression: sim.state.progression, stats: sim.state.stats })).toBe(before);
  });

  describe('chatter (owner, 7 Dec 2026: one line for every reply)', () => {
    it('every reply choice in every Keeper\'s meeting has exactly one chatter line, pointing at that choice', () => {
      for (const k of KEEPERS) {
        const r = MEET_REPLIES[k.id];
        expect(r, k.id).toBeDefined();
        const lines = KEEPER_STORIES[k.id].replyChatter ?? [];
        expect(lines.map((l) => l.when.choice), k.id).toEqual(r.choices);
        for (const l of lines) expect(l.when).toEqual({ scene: keeperScene(k.id, 'meet'), line: r.step, choice: l.when.choice });
      }
    });

    it('the lines are plain: no banned word, no dash or semicolon, and none repeats another', async () => {
      const { bannedIn } = await import('../src/ui/words');
      const all = KEEPERS.flatMap((k) => (KEEPER_STORIES[k.id].replyChatter ?? []).map((l) => l.text));
      expect(all.length).toBe(Object.values(MEET_REPLIES).reduce((n, r) => n + r.choices.length, 0));
      expect(new Set(all).size).toBe(all.length);
      for (const t of all) {
        expect(bannedIn(t), t).toEqual([]);
        expect(/[\u2014\u2013;]/.test(t), t).toBe(false);
      }
    });

    it('a friend brings up the reply Bloombot gave, after a reload, and never the ones it didn\'t', () => {
      const story = KEEPER_STORIES.pylon;
      const line = (c: string) => story.replyChatter!.find((l) => l.when.choice === c)!.text;
      let sim = new Sim(createInitialState(3));
      sim.state.salvage.keepers.pylon = { step: 'settled', hearts: 3 };
      const said: string[] = [];
      const listen = (s: Sim) => s.bus.on('keeper.said', (e) => e.keeperId === 'pylon' && said.push(...e.lines));
      listen(sim);
      for (let i = 0; i < story.chatter.length * 2; i++) sim.keepers.chat('pylon');
      // nothing picked yet (an older save, or a meeting from before replies): the usual chatter, as before
      // (testing, 20 Dec: return visits also weave in what the two can see and hear, one of the observations)
      const usual = new Set([...story.chatter, ...Object.values(story.observations)]);
      for (const l of said) expect(usual).toContain(l);
      for (const l of story.chatter) expect(said).toContain(l);
      sim.storyLog.recordReply(meet, REPLY, 'ask');
      sim = reload(sim);
      listen(sim);
      said.length = 0;
      for (let i = 0; i < (story.chatter.length + 1) * 2; i++) sim.keepers.chat('pylon');
      expect(said).toContain(line('ask'));
      expect(said).not.toContain(line('pat'));
      expect(said).not.toContain(line('listen'));
      for (const l of story.chatter) expect(said).toContain(l);
    });
  });
});

describe('#977: the scene data and the story memory agree', () => {
  it('every scene in the scene data has an id the save and journal know', () => {
    for (const s of SCENES) expect(STORY_SCENES.map((x) => x.id), s.id).toContain(s.id);
  });

  it('a Keeper meeting asks its reply with the ids the chatter points at, and every later line goes to a known scene', () => {
    for (const s of SCENES) {
      const replies = s.steps.filter((x) => x.kind === 'reply');
      const keeper = KEEPERS.find((k) => s.id === keeperScene(k.id, 'meet'));
      if (keeper) {
        const want = MEET_REPLIES[keeper.id];
        expect(replies.map((r) => r.id), s.id).toEqual([want.step]);
        expect(replies[0].choices.map((c) => c.id), s.id).toEqual(want.choices);
      }
      for (const r of replies) for (const c of r.choices) if (c.later) expect(STORY_SCENES.map((x) => x.id), `${s.id} ${c.id}`).toContain(c.later.scene);
    }
  });

  it('the saved memory is the runner\'s: a scene triggered, cut off and loaded again waits with its words, and a replay reads them', () => {
    let sim = new Sim(createInitialState(3));
    const runner = new SceneRunner(SCENES, { memory: sim.storyLog, performer: new QuietPerformer(), fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m), textSpeed: () => 0, reducedMotion: () => true, blocker: () => undefined });
    expect(runner.trigger({ on: 'keeper.woke', keeper: 'pylon' }, { gift: 'pieces of Scrap' })).toEqual(['meet-pylon']);
    sim = reload(sim);
    expect(sim.storyLog.pending()).toEqual([{ id: 'meet-pylon', vars: { gift: 'pieces of Scrap' } }]);
    sim.storyLog.markPlayed('meet-pylon');
    sim.storyLog.dequeue('meet-pylon');
    sim = reload(sim);
    expect(sim.storyLog.pending()).toEqual([]);
    expect(sim.storyLog.varsOf('meet-pylon')).toEqual({ gift: 'pieces of Scrap' });
    expect(sim.storyLog.varsOf('meet-tally')).toEqual({});
  });
});

describe('#977: saves from before the story load with what they passed counted as played', () => {
  const cases: Record<string, string[]> = {
    // a new garden left on the jetty: only the intro is behind it
    'a-jetty': ids('intro-panels', 'intro-world'),
    // both park pages read, Tide stirred on the way up
    'b-first-hour': ids('intro-panels', 'intro-world', 'first-page', 'tide-asleep', 'the-drawing'),
    // Pylon a friend, Tally settled, Tide waiting on the Sea Lock, Moss just woken
    'c-ring-one': ids(
      'intro-panels', 'intro-world', 'first-page', 'tide-asleep', 'the-drawing', 'water-returns',
      ...keeperAll('pylon'), 'meet-tally', 'patch-tally', 'landmark-tally', 'meet-tide', 'patch-tide', 'meet-moss',
    ),
    // ring 1 all friends, Cistern Basin entered and its landmark awake (Sluice one gift short of a friend), Tock on its patch
    'd-ring-two': ids(
      'intro-panels', 'intro-world', 'first-page', 'tide-asleep', 'the-drawing', 'water-returns',
      ...keeperAll('pylon'), ...keeperAll('tally'), ...keeperAll('tide'), ...keeperAll('moss'),
      'pump-turns', 'fog-dry-basin', 'meet-sluice', 'patch-sluice', 'landmark-sluice', 'fog-basin-fills', 'meet-tock', 'garden-climbs',
    ),
    // after the Great Bloom: everything
    'e-great-bloom': STORY_SCENES.map((s) => s.id),
  };

  for (const [name, expected] of Object.entries(cases))
    it(`${name}: loads unchanged, its passed scenes played, nothing else`, () => {
      const raw = fixture(name);
      const old = JSON.parse(raw);
      expect(old.story, 'the fixture predates the story').toBeUndefined();
      const state = saver.deserialize(raw);
      expect(state, 'it loads, never scrapped').toBeDefined();
      const sim = new Sim(state!);
      expect(sim.storyLog.played()).toEqual(inOrder(expected));
      expect(sim.state.story!.carried).toEqual(inOrder(expected));
      expect(sim.state.story!.replies).toEqual({});
      // the rest of the save is as it was
      expect(sim.state.salvage.keepers).toEqual(old.salvage.keepers);
      expect(sim.state.salvage.tier).toBe(old.salvage.tier);
      expect(sim.state.salvage.pages).toEqual(old.salvage.pages);
      expect(sim.state.salvage.opened).toEqual(old.salvage.opened);
      expect(sim.state.time).toBe(old.time);
      // played scenes are there to watch again, and none of them is new
      expect(sim.storyLog.replayable().map((s) => s.id)).toEqual(inOrder(expected));
      for (const id of expected) expect(sim.storyLog.markPlayed(id)).toBe(false);
    });

  it('once loaded, the story is the save’s own: later progress never re-counts scenes, and new ones play as normal', () => {
    let sim = new Sim(saver.deserialize(fixture('c-ring-one'))!);
    sim = reload(sim);
    // Moss's patch comes back after the load: its scene hasn't played, so it plays (and only then counts)
    sim.state.salvage.keepers.moss = { step: 'landmark' };
    sim = reload(sim);
    expect(sim.storyLog.hasPlayed('patch-moss')).toBe(false);
    expect(sim.storyLog.markPlayed('patch-moss')).toBe(true);
    // Moss was met before replies existed: there's no pick to remember, so its later lines play none
    expect(sim.storyLog.recordReply('meet-moss', 'yawn', 'yawn')).toBe(false);
    sim = reload(sim);
    expect(sim.storyLog.hasPlayed('patch-moss')).toBe(true);
    expect(sim.storyLog.reply('meet-moss', 'yawn')).toBeUndefined();
    expect(sim.storyLog.pick(['Mm.', { text: 'You yawned with me.', when: { scene: 'meet-moss', line: 'yawn', choice: 'yawn' } }])).toEqual(['Mm.']);
  });

  it('through the real slot loader, as the title screen loads a garden', () => {
    const store = new Map<string, string>([[slotKey(2), fixture('d-ring-two')]]);
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const r = new SaveService(storage, 2).loadResult();
    expect(r.scrapped).toBeFalsy();
    expect(r.backedUpAs).toBeUndefined();
    expect(r.state?.story?.played).toContain('fog-basin-fills');
    expect(r.state?.story?.played).not.toContain('meet-gable');
    expect(r.state?.story?.pending).toBeUndefined();
  });

  it('a damaged story part keeps what it can and never stops the save loading', () => {
    const base = JSON.parse(fixture('b-first-hour'));
    for (const story of [{ played: 'x', replies: 4, pending: 'no' }, { played: ['a', 7, 'a'], replies: { 'meet-pylon/why': 'listen', bad: 3 } }, { v: 1, pending: [{ id: 3 }, null] }]) {
      const state = saver.deserialize(JSON.stringify({ ...base, story }))!;
      expect(state).toBeDefined();
      expect(Array.isArray(state.story!.played)).toBe(true);
      expect(Object.values(state.story!.replies).every((v) => typeof v === 'string')).toBe(true);
    }
    const kept = saver.deserialize(JSON.stringify({ ...base, story: { played: ['a', 7, 'a'], replies: { 'meet-pylon/why': 'listen', bad: 3 }, pending: [{ id: 'b', vars: { gift: 'Seeds', n: 5 } }, { id: 'b' }, 4] } }))!;
    expect(kept.story).toEqual({ v: STORY_VERSION, played: ['a'], replies: { 'meet-pylon/why': 'listen' }, pending: [{ id: 'b', vars: { gift: 'Seeds' } }] });
  });
});
