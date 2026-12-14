// #981: every Keeper's four scenes (meet, patch, landmark, friends) are the approved script's, word for word, read
// straight out of docs/story/script.md; each plays at its moment, says what the bubble would have said instead of
// it, and plays its meeting reply's later line.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hedgeReady } from './helpers';
import { createInitialState, GROUND } from '../src/core/GameState';
import { KEEPERS, REGIONS } from '../src/data/oldcity';
import { KEEPER_HELP } from '../src/data/keepers';
import { regionOfCell } from '../src/core/OldCityLayout';
import { SCENES } from '../src/data/scenes';
import { KEEPER_SCENE_KINDS, keeperScene, MEET_REPLIES, STORY_SCENES } from '../src/data/storyScenes';
import { Sim } from '../src/gameplay/Sim';
import { trActive } from '../src/gameplay/Transitions';
import { stillChanging } from '../src/app/StoryScenes';
import { MemorySceneMemory, QuietPerformer, SCENE_NEAR_TILES, SceneRunner, type SceneRunnerHost } from '../src/story/SceneRunner';
import type { ReplyStep, SayStep, SceneDef, SceneTrigger } from '../src/story/SceneTypes';

// ───────── the script, as written ─────────

interface ScriptReply {
  label: string;
  now: string;
  later: { kind: string; text: string };
}
interface ScriptScene {
  num: string;
  title: string;
  /** the scene's spoken lines in order (stirred lines and Cards left out), with the speaker's name as written */
  lines: { speaker: string; manner?: string; text: string }[];
  replies: ScriptReply[];
  /** "(Reply line here if the player chose …)": how many, and after which spoken line */
  callbacks: number[];
}

const SCRIPT = readFileSync(new URL('../docs/story/script.md', import.meta.url), 'utf8');

function scriptScenes(): Map<string, ScriptScene> {
  const out = new Map<string, ScriptScene>();
  let cur: ScriptScene | undefined;
  for (const raw of SCRIPT.split(/\r?\n/)) {
    const head = /^###? (\d+a?)\. (.+)$/.exec(raw);
    if (head) {
      cur = { num: head[1], title: head[2], lines: [], replies: [], callbacks: [] };
      out.set(cur.num, cur);
      continue;
    }
    if (/^#/.test(raw)) {
      cur = undefined;
      continue;
    }
    if (!cur) continue;
    // **PYLON:** text   or   **PYLON** *(shouting down the empty street)***:** text
    const say = /^\*\*([A-Z ]+)(?::\*\*|\*\* \*\((.+?)\)\*\*\*:\*\*) (.+)$/.exec(raw);
    if (say) {
      cur.lines.push({ speaker: say[1], manner: say[2], text: say[3] });
      continue;
    }
    if (/^\*\(Reply line here if the player chose/.test(raw)) {
      cur.callbacks.push(cur.lines.length);
      continue;
    }
    const row = /^\| (.+?) \| \*.+?\* \| (.+?) \| \*\*(\w+) scene:\*\* (.+?) \|$/.exec(raw);
    if (row) cur.replies.push({ label: row[1], now: row[2], later: { kind: row[3].toLowerCase(), text: row[4] } });
  }
  return out;
}

const BY_NUM = scriptScenes();
const KIND_OF_LATER: Record<string, string> = { meeting: 'meet', patch: 'patch', landmark: 'landmark', friends: 'friends' };

/** the scene's spoken lines, in play order, with each reply's answers left out (they are checked with the replies) */
function said(s: SceneDef): SayStep[] {
  return s.steps.filter((st): st is SayStep => st.kind === 'say');
}

const KEEPER_IDS = KEEPERS.map((k) => k.id);
const keeperScenes = SCENES.filter((s) => KEEPER_SCENE_KINDS.some((k) => KEEPER_IDS.some((id) => s.id === keeperScene(id, k))));
/** the Keepers with scenes so far (a region at a time): each of them has all four */
const WITH_SCENES = KEEPER_IDS.filter((id) => SCENES.some((s) => s.id === keeperScene(id, 'meet')));

describe('#981 the Keeper scenes are the approved script, word for word', () => {
  it('the script reads: every Keeper scene number has its lines', () => {
    for (const st of STORY_SCENES.filter((s) => s.keeper)) {
      const sc = BY_NUM.get(String(st.n));
      expect(sc, `script scene ${st.n}`).toBeDefined();
      expect(sc!.lines.length, `script scene ${st.n} has lines`).toBeGreaterThan(0);
    }
  });

  it('each Keeper with a meeting has all four scenes, with the right triggers', () => {
    expect(WITH_SCENES).toContain('pylon');
    const on: Record<string, SceneTrigger['on']> = { meet: 'keeper.woke', patch: 'keeper.patch', landmark: 'landmark.woke', friends: 'keeper.friend' };
    for (const k of WITH_SCENES)
      for (const kind of KEEPER_SCENE_KINDS) {
        const s = SCENES.find((x) => x.id === keeperScene(k, kind));
        expect(s, keeperScene(k, kind)).toBeDefined();
        expect(s!.trigger).toEqual({ on: on[kind], keeper: k });
        // both of them in frame
        expect(s!.frame.actors).toEqual(['bloombot', k]);
      }
  });

  for (const s of keeperScenes) {
    it(`${s.id} (script scene ${s.num}): title, every line, its manner, replies and later lines`, () => {
      const sc = BY_NUM.get(s.num)!;
      expect(sc, `script scene ${s.num}`).toBeDefined();
      const story = STORY_SCENES.find((x) => x.id === s.id)!;
      expect(String(story.n)).toBe(s.num);
      expect(s.title).toBe(sc.title);
      expect(story.title).toBe(sc.title);
      const name = KEEPERS.find((k) => k.id === s.frame.actors[1])!.name.toUpperCase();
      const lines = said(s);
      expect(lines.map((l) => l.text)).toEqual(sc.lines.map((l) => l.text));
      for (const [i, l] of lines.entries()) {
        expect(sc.lines[i].speaker).toBe(name);
        expect(l.speaker).toBe(s.frame.actors[1]);
        expect(l.manner).toBe(sc.lines[i].manner);
      }
      // the reply, if the script has one here
      const reply = s.steps.find((st): st is ReplyStep => st.kind === 'reply');
      expect(!!reply).toBe(sc.replies.length > 0);
      if (reply) {
        const keeper = s.frame.actors[1];
        expect(reply.id).toBe(MEET_REPLIES[keeper].step);
        expect(reply.choices.map((c) => c.id)).toEqual(MEET_REPLIES[keeper].choices);
        expect(reply.choices.map((c) => c.label)).toEqual(sc.replies.map((r) => r.label));
        for (const [i, c] of reply.choices.entries()) {
          expect(c.answer.map((a) => a.text)).toEqual([sc.replies[i].now]);
          expect(c.later?.text).toBe(sc.replies[i].later.text);
          expect(c.later?.scene).toBe(keeperScene(keeper, KIND_OF_LATER[sc.replies[i].later.kind] as never));
        }
      }
      // "(Reply line here …)": a callback to the meeting's reply, after the same line as in the script
      const cbs: number[] = [];
      let n = 0;
      for (const st of s.steps) {
        if (st.kind === 'say') n++;
        if (st.kind === 'callback') {
          cbs.push(n);
          expect(st.from).toEqual({ scene: keeperScene(s.frame.actors[1], 'meet'), reply: MEET_REPLIES[s.frame.actors[1]].step });
        }
      }
      expect(cbs).toEqual(sc.callbacks);
    });
  }

  it("every reply's later line lands in a scene that plays it", () => {
    for (const s of keeperScenes)
      for (const st of s.steps) {
        if (st.kind !== 'reply') continue;
        for (const c of st.choices) {
          const target = SCENES.find((x) => x.id === c.later!.scene);
          expect(target, c.later!.scene).toBeDefined();
          expect(target!.steps.some((x) => x.kind === 'callback' && x.from.scene === s.id && x.from.reply === st.id), `${c.later!.scene} calls back to ${s.id}`).toBe(true);
        }
      }
  });
});

// ───────── at the right moment ─────────

function playing(scenes: readonly SceneDef[] = SCENES) {
  const memory = new MemorySceneMemory();
  const quiet = new QuietPerformer();
  const host: SceneRunnerHost = {
    memory,
    performer: { perform: (a, act) => quiet.perform(a, act) },
    fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m),
    textSpeed: () => 0,
    reducedMotion: () => true,
    blocker: () => undefined,
    onStart: () => {},
    onEnd: () => {},
  };
  return { runner: new SceneRunner(scenes, host), memory };
}

/** Plays the scene now showing to its end, picking `pick` at a reply; returns every line shown. */
function playOut(runner: SceneRunner, pick = 0): string[] {
  const shown: string[] = [];
  runner.update(0);
  for (let i = 0; i < 200 && runner.playing; i++) {
    runner.update(10);
    const v = runner.view;
    if (v.kind === 'line' && shown.at(-1) !== v.text) shown.push(v.text);
    if (v.kind === 'reply') runner.choose(pick);
    else runner.advance();
  }
  return shown;
}

/** A sim with Pylon's region open and Bloombot beside Pylon, every game event wired to the runner as StoryScenes does. */
function mastRow() {
  const sim = new Sim(createInitialState(7));
  sim.state.salvage!.tier = 1;
  sim.state.salvage!.abilities.push('prune');
  hedgeReady(sim);
  sim.areas.clear('park', true);
  sim.gates.open('g-mastRow');
  sim.bot = { roofId: GROUND, x: 10.5, z: -2.5 };
  const t = playing();
  const bus = sim.bus;
  bus.on('keeper.woke', (e) => t.runner.trigger({ on: 'keeper.woke', keeper: e.keeperId }, { gift: 'pieces of Scrap' }));
  bus.on('keeper.step', (e) => {
    if (e.step === 'landmark') t.runner.trigger({ on: 'keeper.patch', keeper: e.keeperId });
    if (e.step === 'settled') t.runner.trigger({ on: 'landmark.woke', keeper: e.keeperId });
  });
  bus.on('keeper.friend', (e) => t.runner.trigger({ on: 'keeper.friend', keeper: e.keeperId }));
  return { sim, ...t };
}

describe('#981 Mast Row: Pylon\'s four scenes play at their moments, and a reply is remembered', () => {
  for (const [pick, choice, where] of [
    [0, 'ask', 'landmark-pylon'],
    [1, 'pat', 'friends-pylon'],
    [2, 'listen', 'patch-pylon'],
  ] as const) {
    it(`picking "${choice}": the meeting, the tram stop, the mast and friends, each once, with the later line in ${where}`, () => {
      const { sim, runner, memory } = mastRow();
      // wake
      sim.keepers.pulse('pylon');
      sim.inventory.add('scrap', 7);
      expect(sim.keepers.interact('pylon')).toBe('woke');
      expect(memory.pending().map((p) => p.id)).toEqual(['meet-pylon']);
      playOut(runner, pick);
      expect(memory.reply('meet-pylon', 'why')).toBe(choice);
      const later = SCENES.find((s) => s.id === 'meet-pylon')!.steps.find((s): s is ReplyStep => s.kind === 'reply')!.choices[pick].later!;
      // request 1, then the tram stop turns green: the patch scene
      sim.inventory.add('seeds', 8);
      expect(sim.keepers.interact('pylon')).toBe('done');
      expect(memory.pending()).toEqual([]);
      for (const t of sim.keepers.patchTiles('pylon')) {
        t.ground = 'restored';
        sim.keepers.onRestored(t.x, t.z);
      }
      expect(sim.keepers.step('pylon')).toBe('landmark');
      expect(memory.pending().map((p) => p.id)).toEqual(['patch-pylon']);
      const patch = playOut(runner);
      expect(patch[0]).toMatch(/^Look, the tram stop's all green again!/);
      expect(patch.includes(later.text)).toBe(where === 'patch-pylon');
      // the mast wakes
      sim.landmarks.reward(sim.keepers.def('pylon').reward);
      sim.keepers.settle('pylon');
      expect(memory.pending().map((p) => p.id)).toEqual(['landmark-pylon']);
      const mast = playOut(runner);
      expect(mast[0]).toMatch(/^The mast's humming!/);
      expect(mast.includes(later.text)).toBe(where === 'landmark-pylon');
      // three gifts it likes: friends
      for (let day = 0; day < 3; day++) {
        sim.inventory.add('copper', 1);
        sim.state.time += 1e6;
        sim.keepers.interact('pylon');
        if (day < 2) expect(memory.pending()).toEqual([]);
      }
      expect(sim.keepers.isFriend('pylon')).toBe(true);
      expect(memory.pending().map((p) => p.id)).toEqual(['friends-pylon']);
      const friends = playOut(runner);
      expect(friends[0]).toMatch(/^Is that present for me\? For me!/);
      expect(friends.includes(later.text)).toBe(where === 'friends-pylon');
      expect(sim.state.salvage!.items).toContain('ks-mast');
      // and none of them plays twice
      for (const id of ['meet-pylon', 'patch-pylon', 'landmark-pylon', 'friends-pylon']) expect(memory.hasPlayed(id)).toBe(true);
      sim.keepers.settle('pylon');
      expect(memory.pending()).toEqual([]);
    });
  }
});

describe('#981 a Keeper hurries over for its patch and landmark scenes', () => {
  it("every Keeper's patch and landmark lie in its own region (so it comes over while Bloombot is there)", () => {
    for (const k of KEEPERS) {
      const r = REGIONS.find((x) => x.id === k.region)!;
      const pc = { x: Math.floor(r.patch.x + r.patch.w / 2), z: Math.floor(r.patch.z + r.patch.d / 2) };
      expect(regionOfCell(pc.x, pc.z)?.id, `${k.id}'s patch`).toBe(k.region);
      expect(regionOfCell(r.landmark.x, r.landmark.z)?.id, `${k.id}'s landmark`).toBe(k.region);
      expect(Math.hypot(r.landmark.x - k.x, r.landmark.z - k.z), `${k.id}'s landmark is within reach`).toBeLessThanOrEqual(KEEPER_HELP.visitReach);
    }
  });

  it('Pylon comes from the lamp post to Bloombot at the Signal Mast in well under fifteen seconds, then strolls home', () => {
    const { sim } = mastRow();
    sim.state.salvage!.keepers.pylon = { step: 'settled' };
    sim.areas.clear('mastRow', true);
    const r = REGIONS.find((x) => x.id === 'mastRow')!;
    const at = { x: r.landmark.x + 0.5, z: r.landmark.z + 3.5 };
    sim.bot = { roofId: GROUND, x: at.x, z: at.z };
    const k = sim.keepers;
    const p = k.pose('pylon');
    const start = Math.hypot(p.x - at.x, p.z - at.z);
    expect(start).toBeGreaterThan(SCENE_NEAR_TILES);
    let t = 0;
    for (; t < 30 && Math.hypot(p.x - at.x, p.z - at.z) > KEEPER_HELP.visitStopTiles; t += 0.1) {
      k.comeTo('pylon', at);
      k.tick(0.1);
    }
    // it walked (it didn't just appear): a hurry, not a jump
    expect(t, `${start.toFixed(1)} tiles`).toBeGreaterThan(start / KEEPER_HELP.hurrySpeed - 1);
    expect(t, `${start.toFixed(1)} tiles`).toBeLessThan(15);
    expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThanOrEqual(SCENE_NEAR_TILES);
    // it waits there, facing Bloombot
    for (let i = 0; i < 20; i++) k.tick(0.1);
    expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThanOrEqual(KEEPER_HELP.visitStopTiles);
    // after the scene: home along Bloombot's ways
    k.comeTo('pylon', undefined);
    expect(k.visiting('pylon')).toBe(false);
    sim.bot = { roofId: GROUND, x: 10.5, z: -2.5 };
    for (let i = 0; i < 1200 && Math.hypot(p.x - 10.5, p.z + 3.5) > 1.5; i++) k.tick(0.1);
    expect(Math.hypot(p.x - 10.5, p.z + 3.5)).toBeLessThanOrEqual(1.5);
  });
});

describe('#981 a patch scene waits until the patch is green on screen', () => {
  it('a Bloom Pulse on the last tile: the scene waits while it grows and turns green, then may start', () => {
    const { sim, runner, memory } = mastRow();
    sim.state.salvage!.keepers.pylon = { step: 'request2' };
    const tiles = [...sim.keepers.patchTiles('pylon')];
    const last = tiles[Math.floor(tiles.length / 2)];
    for (const t of tiles) if (t !== last) sim.restoration.complete(t, 'pulse');
    // the rest finish turning green
    for (let i = 0; i < 600 && tiles.some((t) => t !== last && trActive(t, sim.time)); i++) sim.tick(0.1);
    const scene = SCENES.find((s) => s.id === 'patch-pylon')!;
    expect(stillChanging(sim, scene)).toBe(false);
    // a real heal: the pulse, then the world's clock
    sim.bot = { roofId: GROUND, x: last.x + 0.5, z: last.z + 1.5 };
    expect(sim.restoration.pulse(last.id)).toBe(true);
    expect(last.ground).not.toBe('restored');
    let changing = 0;
    for (let i = 0; i < 1200 && (sim.keepers.step('pylon') !== 'landmark' || stillChanging(sim, scene)); i++) {
      sim.tick(0.1);
      if (sim.keepers.step('pylon') === 'landmark' && stillChanging(sim, scene)) changing++;
    }
    expect(sim.keepers.step('pylon')).toBe('landmark');
    expect(memory.pending().map((p) => p.id)).toEqual(['patch-pylon']);
    // the patch was done (every tile restored) before it was done showing: the scene had something to wait for
    expect(changing).toBeGreaterThan(0);
    expect(stillChanging(sim, scene)).toBe(false);
    expect(tiles.every((t) => t.ground === 'restored' && !trActive(t, sim.time))).toBe(true);
    void runner;
  });

  it('a landmark scene waits for its region to finish clearing on screen; other scenes never wait on this', () => {
    const { sim } = mastRow();
    const landmark = SCENES.find((s) => s.id === 'landmark-pylon')!;
    let waving = true;
    expect(stillChanging(sim, landmark, (r) => r === 'mastRow' && waving)).toBe(true);
    waving = false;
    expect(stillChanging(sim, landmark, (r) => r === 'mastRow' && waving)).toBe(false);
    for (const id of ['meet-pylon', 'friends-pylon']) expect(stillChanging(sim, SCENES.find((s) => s.id === id)!, () => true)).toBe(false);
  });
});
