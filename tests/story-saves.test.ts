import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SaveService, slotKey } from '../src/app/SaveService';
import { createInitialState } from '../src/core/GameState';
import { STORY_VERSION } from '../src/core/StoryMigration';
import { KEEPER_STORIES } from '../src/data/keepers';
import { KEEPERS } from '../src/data/oldcity';
import { keeperScene, MEET_REPLY, STORY_SCENES } from '../src/data/storyScenes';
import { Sim } from '../src/gameplay/Sim';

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
const keeperAll = (k: string) => ['meet', 'patch', 'landmark', 'friends'].map((x) => `${k}-${x}`);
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
    expect(sim.storyLog.markPlayed('pylon-meet')).toBe(true);
    expect(heard).toEqual(['intro-panels', 'pylon-meet']);
    sim = reload(sim);
    expect(sim.storyLog.hasPlayed('intro-panels')).toBe(true);
    expect(sim.storyLog.hasPlayed('pylon-meet')).toBe(true);
    expect(sim.storyLog.hasPlayed('tally-meet')).toBe(false);
    expect(sim.storyLog.markPlayed('pylon-meet')).toBe(false);
    expect(sim.storyLog.played()).toEqual(['intro-panels', 'pylon-meet']);
  });

  it('the journal lists played scenes in story order, whatever order they played in', () => {
    const sim = new Sim(createInitialState(3));
    for (const id of ['tally-meet', 'pylon-meet', 'intro-panels', 'not-a-scene']) sim.storyLog.markPlayed(id);
    expect(sim.storyLog.replayable().map((s) => s.id)).toEqual(['intro-panels', 'pylon-meet', 'tally-meet']);
  });

  it('every scene in the script has one id, and every Keeper has its four', () => {
    const all = STORY_SCENES.map((s) => s.id);
    expect(new Set(all).size).toBe(all.length);
    // scenes 1–3, 4a, 5, 6, 23, 24, 37–40, 53 and four for each of the ten Keepers
    expect(all.length).toBe(13 + KEEPERS.length * 4);
    for (const k of KEEPERS) for (const id of keeperAll(k.id)) expect(all).toContain(id);
    for (const s of STORY_SCENES) expect(s.title.trim().length).toBeGreaterThan(3);
  });
});

describe('#977: replies are saved and change later lines, never the economy', () => {
  const meet = keeperScene('pylon', 'meet');

  it('a reply is chosen, saved, survives a reload and changes a later line', () => {
    let sim = new Sim(createInitialState(3));
    const later = [
      'The mast is humming!',
      { text: 'You asked me why. I have an answer now.', when: { scene: meet, line: MEET_REPLY, choice: 'ask-why' } },
      { text: 'You patted my arm.', when: { scene: meet, line: MEET_REPLY, choice: 'pat-arm' } },
    ];
    expect(sim.storyLog.pick(later)).toEqual(['The mast is humming!']);
    const picked: string[] = [];
    sim.bus.on('story.replied', (e) => picked.push(`${e.sceneId}/${e.lineId}=${e.choiceId}`));
    expect(sim.storyLog.recordReply(meet, MEET_REPLY, 'ask-why')).toBe(true);
    expect(picked).toEqual([`${meet}/${MEET_REPLY}=ask-why`]);
    sim = reload(sim);
    expect(sim.storyLog.reply(meet, MEET_REPLY)).toBe('ask-why');
    expect(sim.storyLog.pick(later)).toEqual(['The mast is humming!', 'You asked me why. I have an answer now.']);
  });

  it('the first pick stays: a replay from the journal can show the choices but never rewrites what happened', () => {
    let sim = new Sim(createInitialState(3));
    sim.storyLog.recordReply(meet, MEET_REPLY, 'listen');
    expect(sim.storyLog.recordReply(meet, MEET_REPLY, 'pat-arm')).toBe(false);
    sim = reload(sim);
    expect(sim.storyLog.recordReply(meet, MEET_REPLY, 'pat-arm')).toBe(false);
    expect(sim.storyLog.reply(meet, MEET_REPLY)).toBe('listen');
    expect(sim.storyLog.reply(keeperScene('tally', 'meet'), MEET_REPLY)).toBeUndefined();
  });

  it('a pick changes nothing but words: backpack, store, Keepers, friendship and rewards stay as they were', () => {
    const sim = new Sim(createInitialState(3));
    const sv = sim.state.salvage;
    sv.pack.scrap = 12;
    sv.keepers.pylon = { step: 'settled', hearts: 1 };
    const before = JSON.stringify({ salvage: sim.state.salvage, upgrades: sim.state.upgrades, progression: sim.state.progression, stats: sim.state.stats });
    for (const k of KEEPERS) sim.storyLog.recordReply(keeperScene(k.id, 'meet'), MEET_REPLY, 'any');
    sim.storyLog.markPlayed('pylon-meet');
    expect(JSON.stringify({ salvage: sim.state.salvage, upgrades: sim.state.upgrades, progression: sim.state.progression, stats: sim.state.stats })).toBe(before);
  });

  describe('chatter', () => {
    const story = KEEPER_STORIES.pylon;
    afterEach(() => delete story.replyChatter);

    it('a friend’s chatter brings up a reply only once it was picked', () => {
      story.replyChatter = [{ text: 'About that day you asked me why…', when: { scene: meet, line: MEET_REPLY, choice: 'ask-why' } }];
      let sim = new Sim(createInitialState(3));
      sim.state.salvage.keepers.pylon = { step: 'settled', hearts: 3 };
      const said: string[] = [];
      const listen = (s: Sim) => s.bus.on('keeper.said', (e) => e.keeperId === 'pylon' && said.push(...e.lines));
      listen(sim);
      for (let i = 0; i < story.chatter.length + 1; i++) sim.keepers.chat('pylon');
      expect(said).not.toContain('About that day you asked me why…');
      sim.storyLog.recordReply(meet, MEET_REPLY, 'ask-why');
      sim = reload(sim);
      listen(sim);
      said.length = 0;
      for (let i = 0; i < story.chatter.length + 1; i++) sim.keepers.chat('pylon');
      expect(said).toContain('About that day you asked me why…');
      for (const line of story.chatter) expect(said).toContain(line);
    });

    it('with no reply chatter, a friend chats exactly as before', () => {
      const sim = new Sim(createInitialState(3));
      sim.state.salvage.keepers.pylon = { step: 'settled', hearts: 3 };
      sim.storyLog.recordReply(meet, MEET_REPLY, 'ask-why');
      const said: string[] = [];
      sim.bus.on('keeper.said', (e) => said.push(...e.lines));
      for (let i = 0; i < story.chatter.length; i++) sim.keepers.chat('pylon');
      expect(said).toEqual(story.chatter);
    });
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
      ...keeperAll('pylon'), 'tally-meet', 'tally-patch', 'tally-landmark', 'tide-meet', 'tide-patch', 'moss-meet',
    ),
    // ring 1 all friends, Cistern Basin entered and its landmark awake (Sluice one gift short of a friend), Tock on its patch
    'd-ring-two': ids(
      'intro-panels', 'intro-world', 'first-page', 'tide-asleep', 'the-drawing', 'water-returns',
      ...keeperAll('pylon'), ...keeperAll('tally'), ...keeperAll('tide'), ...keeperAll('moss'),
      'pump-turns', 'fog-dry-basin', 'sluice-meet', 'sluice-patch', 'sluice-landmark', 'fog-basin-fills', 'tock-meet', 'garden-climbs',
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
    expect(sim.storyLog.hasPlayed('moss-patch')).toBe(false);
    expect(sim.storyLog.markPlayed('moss-patch')).toBe(true);
    expect(sim.storyLog.recordReply('moss-meet', MEET_REPLY, 'yawn')).toBe(true);
    sim = reload(sim);
    expect(sim.storyLog.hasPlayed('moss-patch')).toBe(true);
    expect(sim.storyLog.reply('moss-meet', MEET_REPLY)).toBe('yawn');
  });

  it('through the real slot loader, as the title screen loads a garden', () => {
    const store = new Map<string, string>([[slotKey(2), fixture('d-ring-two')]]);
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const r = new SaveService(storage, 2).loadResult();
    expect(r.scrapped).toBeFalsy();
    expect(r.backedUpAs).toBeUndefined();
    expect(r.state?.story?.played).toContain('fog-basin-fills');
    expect(r.state?.story?.played).not.toContain('gable-meet');
  });

  it('a damaged story part keeps what it can and never stops the save loading', () => {
    const base = JSON.parse(fixture('b-first-hour'));
    for (const story of [{ played: 'x', replies: 4 }, { played: ['a', 7, 'a'], replies: { 'pylon-meet/reply': 'listen', bad: 3 } }, { v: 1 }]) {
      const state = saver.deserialize(JSON.stringify({ ...base, story }))!;
      expect(state).toBeDefined();
      expect(Array.isArray(state.story!.played)).toBe(true);
      expect(Object.values(state.story!.replies).every((v) => typeof v === 'string')).toBe(true);
    }
    const kept = saver.deserialize(JSON.stringify({ ...base, story: { played: ['a', 7, 'a'], replies: { 'pylon-meet/reply': 'listen', bad: 3 } } }))!;
    expect(kept.story).toEqual({ v: STORY_VERSION, played: ['a'], replies: { 'pylon-meet/reply': 'listen' } });
  });
});
