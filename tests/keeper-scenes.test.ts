// #981: every Keeper's four scenes (meet, patch, landmark, friends) are the approved script's, word for word, read
// straight out of docs/story/script.md; each plays at its moment, says what the bubble would have said instead of
// it, and plays its meeting reply's later line.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hedgeReady } from './helpers';
import { createInitialState, GROUND } from '../src/core/GameState';
import { KEEPERS, KEEPSAKES, REGIONS } from '../src/data/oldcity';
import { MATERIALS } from '../src/data/salvage';
import { KEEPER_HELP, KEEPER_STORIES } from '../src/data/keepers';
import { regionOfCell } from '../src/core/OldCityLayout';
import { SCENES, TOCK_FLOWER } from '../src/data/scenes';
import { flowerPose, PLAZA_FLOWER } from '../src/rendering/PlazaFlower';
import { CLOCK_BELL, Sfx } from '../src/audio/Sfx';
import { KEEPER_POSES, keeperPose } from '../src/data/storyGestures';
import { KEEPER_SCENE_KINDS, keeperScene, MEET_REPLIES, STORY_SCENES } from '../src/data/storyScenes';
import { Sim } from '../src/gameplay/Sim';
import { trActive } from '../src/gameplay/Transitions';
import { hurryFor } from '../src/gameplay/KeeperSystem';
import { clearSpotNear, stillChanging } from '../src/app/StoryScenes';
import { splitPages } from '../src/story/ScenePages';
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
  /** lines after "*When the … is handed in:*": not the scene's, a request's bubble later on */
  handedIn: { speaker: string; text: string }[];
}

const SCRIPT = readFileSync(new URL('../docs/story/script.md', import.meta.url), 'utf8');

function scriptScenes(): Map<string, ScriptScene> {
  const out = new Map<string, ScriptScene>();
  let cur: ScriptScene | undefined;
  let handedIn = false;
  for (const raw of SCRIPT.split(/\r?\n/)) {
    const head = /^###? (\d+a?)\. (.+)$/.exec(raw);
    if (head) {
      cur = { num: head[1], title: head[2], lines: [], replies: [], callbacks: [], handedIn: [] };
      handedIn = false;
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
    if (/^\*When the .+ is handed in:\*$/.test(raw)) {
      handedIn = true;
      continue;
    }
    if (say) {
      if (handedIn) cur.handedIn.push({ speaker: say[1], text: say[3] });
      else cur.lines.push({ speaker: say[1], manner: say[2], text: say[3] });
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

  it('a line the script gives for a request handed in is that Keeper\'s bubble then, word for word', () => {
    for (const st of STORY_SCENES.filter((x) => x.keeper)) {
      const sc = BY_NUM.get(String(st.n))!;
      if (!sc.handedIn.length || !WITH_SCENES.includes(st.keeper!)) continue;
      const k = KEEPERS.find((x) => x.id === st.keeper)!;
      expect(sc.handedIn.every((l) => l.speaker === k.name.toUpperCase())).toBe(true);
      // the bubble may break it into lines at sentence ends, never change a word
      expect(k.say.request2.join(' ')).toBe(sc.handedIn.map((l) => l.text).join(' '));
    }
  });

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

/** A sim with a Keeper's region open and Bloombot beside the Keeper, wired as StoryScenes wires the game. */
function regionOf(keeper: string) {
  const r = mastRow();
  const { sim } = r;
  const d = sim.keepers.def(keeper);
  const gate = `g-${d.region}`;
  try {
    sim.gates.open(gate, true);
  } catch {
    // a region open from the start (no gate)
  }
  if (sim.areas.fog(d.region) === 'hidden') sim.areas.reveal(d.region);
  sim.bot = { roofId: GROUND, x: d.x + 0.5, z: d.z + 1.5 };
  return r;
}

const firstLine = (id: string) => said(SCENES.find((s) => s.id === id)!)[0].text;

describe('#981 each Keeper\'s four scenes play at their moments, and a reply is remembered', () => {
  for (const keeper of WITH_SCENES) {
    const choices = MEET_REPLIES[keeper].choices;
    for (const [pick, choice] of choices.entries()) {
      it(`${keeper}, picking "${choice}": the meeting, the patch, the landmark and friends, each once, with the later line where the script puts it`, () => {
        const { sim, runner, memory } = regionOf(keeper);
        const k = sim.keepers;
        const d = k.def(keeper);
        expect(k.visible(keeper)).toBe(true);
        // wake
        k.pulse(keeper);
        sim.inventory.add('scrap', 7);
        expect(k.interact(keeper)).toBe('woke');
        expect(memory.pending().map((p) => p.id)).toEqual([`meet-${keeper}`]);
        playOut(runner, pick);
        expect(memory.reply(`meet-${keeper}`, MEET_REPLIES[keeper].step)).toBe(choice);
        const later = SCENES.find((s) => s.id === `meet-${keeper}`)!.steps.find((s): s is ReplyStep => s.kind === 'reply')!.choices[pick].later!;
        // request 1 (no scene), then the patch turns green: the patch scene
        for (const [m, n] of Object.entries(d.request1)) sim.inventory.add(m as never, n as number);
        expect(k.interact(keeper)).toBe('done');
        expect(memory.pending()).toEqual([]);
        for (const t of k.patchTiles(keeper)) {
          t.ground = 'restored';
          k.onRestored(t.x, t.z);
        }
        expect(k.step(keeper)).toBe('landmark');
        // #981 (owner's pick A): Sluice's spillway, turning green, brings its shower (the scene opens in the rain)
        expect(sim.weather.shower()?.id).toBe(keeper === 'sluice' ? 'spillway' : undefined);
        if (keeper === 'sluice') expect(sim.weather.kind()).toBe('rain');
        expect(memory.pending().map((p) => p.id)).toEqual([`patch-${keeper}`]);
        const lines: Record<string, string[]> = {};
        lines.patch = playOut(runner);
        expect(lines.patch[0]).toBe(firstLine(`patch-${keeper}`));
        // the landmark wakes
        sim.landmarks.reward(d.reward);
        k.settle(keeper);
        // the Keeper's own scene first; a main-story scene waiting on the same moment follows it (Sluice's Old Cistern:
        // the fog's story, part two, data/scenesMain)
        const after = memory.pending().map((p) => p.id);
        expect(after[0]).toBe(`landmark-${keeper}`);
        expect(after.slice(1).every((id) => !KEEPERS.some((q) => id.endsWith(`-${q.id}`) && /^(meet|patch|landmark|friends)-/.test(id)))).toBe(true);
        lines.landmark = playOut(runner);
        expect(lines.landmark[0]).toBe(firstLine(`landmark-${keeper}`));
        for (let i = 0; i < 5 && memory.pending().length; i++) playOut(runner);
        expect(memory.pending()).toEqual([]);
        // three gifts it likes: friends
        const gift = KEEPER_STORIES[keeper].likes.find((m) => m in MATERIALS)!;
        for (let day = 0; day < 3; day++) {
          sim.inventory.add(gift as never, 1);
          sim.state.time += 1e6;
          expect(k.interact(keeper)).toBe('gave');
          if (day < 2) expect(memory.pending()).toEqual([]);
        }
        expect(k.isFriend(keeper)).toBe(true);
        expect(memory.pending().map((p) => p.id)).toEqual([`friends-${keeper}`]);
        lines.friends = playOut(runner);
        expect(lines.friends[0]).toBe(firstLine(`friends-${keeper}`));
        const ks = KEEPSAKES.find((x) => x.region === d.region)!.id;
        expect(sim.state.salvage!.items).toContain(ks);
        // the later line plays in its scene and nowhere else
        for (const kind of ['patch', 'landmark', 'friends']) expect(lines[kind].includes(later.text), `${kind}`).toBe(later.scene === `${kind}-${keeper}`);
        // and none of them plays twice
        for (const kind of KEEPER_SCENE_KINDS) expect(memory.hasPlayed(`${kind}-${keeper}`)).toBe(true);
        k.settle(keeper);
        expect(memory.pending()).toEqual([]);
      });
    }
  }

  it("each Keeper with scenes says the script's sleepy stirred line, with the how-to sentence after it", () => {
    const stirred = SCRIPT.split(/\r?\n/).flatMap((l) => /^\*\*Stirred\*\*.*?\*\*([A-Z]+)\*\* \*\(sleepy\)\*\*\*:\*\* (.+)$/.exec(l) ?? []).filter((_, i) => i % 3 !== 0);
    for (const keeper of WITH_SCENES) {
      const d = KEEPERS.find((x) => x.id === keeper)!;
      const i = stirred.indexOf(d.name.toUpperCase());
      expect(i, keeper).toBeGreaterThanOrEqual(0);
      expect(d.say.stirred[0]).toBe(stirred[i + 1]);
      expect(d.say.stirred[1]).toMatch(/press \{interact\}/);
    }
  });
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

  it('from far off a Keeper hurries faster, to be there in about visitSeconds, never faster than hurryMax', () => {
    expect(hurryFor(4)).toBe(KEEPER_HELP.hurrySpeed); // near: its usual hurry
    expect(hurryFor(KEEPER_HELP.hurrySpeed * KEEPER_HELP.visitSeconds)).toBeCloseTo(KEEPER_HELP.hurrySpeed);
    const far = 40;
    expect(far / hurryFor(far)).toBeCloseTo(KEEPER_HELP.visitSeconds); // 40 tiles in visitSeconds
    expect(hurryFor(500)).toBe(KEEPER_HELP.hurryMax);
    // every Keeper's whole reach is covered in about ten seconds at the most
    expect(KEEPER_HELP.visitReach / KEEPER_HELP.hurryMax).toBeLessThanOrEqual(10);
  });

  for (const keeper of WITH_SCENES)
    it(`${keeper} comes from home to Bloombot at its patch and at its landmark in under ten seconds`, () => {
      for (const where of ['patch', 'landmark'] as const) {
        const { sim } = regionOf(keeper);
        const k = sim.keepers;
        const d = k.def(keeper);
        sim.state.salvage!.keepers[keeper] = { step: 'settled' };
        sim.areas.clear(d.region, true);
        const r = k.region(keeper);
        const at =
          where === 'patch'
            ? { x: r.patch.x + Math.floor(r.patch.w / 2) + 0.5, z: r.patch.z + Math.floor(r.patch.d / 2) + 1.5 }
            : { x: r.landmark.x + 0.5, z: r.landmark.z + 3.5 };
        sim.bot = { roofId: GROUND, x: at.x, z: at.z };
        const p = k.pose(keeper);
        p.x = d.x + 0.5;
        p.z = d.z + 0.5;
        const start = Math.hypot(p.x - at.x, p.z - at.z);
        let t = 0;
        for (; t < 30 && Math.hypot(p.x - at.x, p.z - at.z) > KEEPER_HELP.visitStopTiles; t += 0.1) {
          k.comeTo(keeper, at);
          k.tick(0.1);
        }
        expect(t, `${keeper} to its ${where}, ${start.toFixed(1)} tiles`).toBeLessThan(9);
        k.comeTo(keeper, undefined);
      }
    });

  it('Pylon comes from the lamp post to Bloombot at the Signal Mast in under ten seconds, then strolls home', () => {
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
    expect(t, `${start.toFixed(1)} tiles`).toBeGreaterThan(start / KEEPER_HELP.hurryMax - 1);
    expect(t, `${start.toFixed(1)} tiles`).toBeLessThan(10);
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

describe('#981 a line too long for the box is read in pages', () => {
  // a stand-in for the box: so many characters fit a page
  const upTo = (n: number) => (t: string) => t.length <= n;
  const plans = SCENES.find((s) => s.id === 'meet-pylon')!.steps.find((s): s is SayStep => s.kind === 'say' && s.text.startsWith("Doesn't matter!"))!.text;

  it('a line that fits is one page, as it is', () => {
    expect(splitPages('Hello there. Nice day.', upTo(100))).toEqual(['Hello there. Nice day.']);
  });

  it('breaks at the end of a sentence, and no word changes', () => {
    const pages = splitPages(plans, upTo(120));
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join(' ')).toBe(plans);
    for (const p of pages) {
      expect(p.length).toBeLessThanOrEqual(120);
      expect(p).toMatch(/[.!?…]["'”’)\]]*$/);
    }
  });

  it('a sentence longer than a page breaks between words', () => {
    const pages = splitPages(plans, upTo(60));
    expect(pages.join(' ')).toBe(plans);
    for (const p of pages) expect(p.length).toBeLessThanOrEqual(60);
    // a word never splits, and a page starts on a sentence where the sentence before ended on a page
    for (const p of pages) for (const w of p.split(' ')) expect(plans.split(' ')).toContain(w);
  });

  it('"..." inside a line is kept with its words', () => {
    const t = "The bridge... Mind, Tock shouts when you wake them. And that's that.";
    const pages = splitPages(t, upTo(40));
    expect(pages.join(' ')).toBe(t);
    expect(pages[0].startsWith('The bridge...')).toBe(true);
  });

  it('the runner types out each page, moves on a page at a time and shows the replies only after the last', () => {
    const memory = new MemorySceneMemory();
    const host: SceneRunnerHost = {
      memory,
      performer: { perform: () => 0 },
      fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m),
      textSpeed: () => 50,
      // (typing is for motion on: with reduced motion each line shows whole, the test below)
      reducedMotion: () => false,
      blocker: () => undefined,
      pages: (t) => splitPages(t, upTo(120)),
    };
    const runner = new SceneRunner(SCENES, host);
    runner.replay('meet-pylon', { gift: 'pieces of Scrap' }, { anywhere: true });
    runner.update(1);
    const seen: { text: string; more: boolean }[] = [];
    for (let i = 0; i < 400 && runner.playing; i++) {
      const v = runner.view;
      if (v.kind === 'reply') break;
      if (v.kind === 'line') {
        // a fresh page types out from its start
        if (seen.at(-1)?.text !== v.text) {
          expect(v.shown).toBeLessThan(v.text.length);
          seen.push({ text: v.text, more: !!v.more });
        }
        // a press while it types shows the page whole, and stays on it
        if (!v.done) {
          runner.advance();
          expect(runner.view).toMatchObject({ kind: 'line', text: v.text, done: true });
        }
      }
      runner.advance();
      runner.update(0.05);
    }
    expect(runner.view.kind).toBe('reply');
    const at = seen.findIndex((s) => plans.startsWith(s.text));
    const n = splitPages(plans, upTo(120)).length;
    const pages = seen.slice(at, at + n);
    expect(pages.map((p) => p.text).join(' ')).toBe(plans);
    expect(pages.map((p) => p.more)).toEqual([...Array(n - 1).fill(true), false]);
  });

  it('#1086: with reduced motion on, each line appears whole at once, never typed out letter by letter', () => {
    const memory = new MemorySceneMemory();
    const host: SceneRunnerHost = {
      memory,
      performer: { perform: () => 0 },
      fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m),
      textSpeed: () => 50,
      reducedMotion: () => true,
      blocker: () => undefined,
      pages: (t) => splitPages(t, upTo(120)),
    };
    const runner = new SceneRunner(SCENES, host);
    runner.replay('meet-pylon', { gift: 'pieces of Scrap' }, { anywhere: true });
    let lines = 0;
    for (let i = 0; i < 400 && runner.playing; i++) {
      const v = runner.view;
      if (v.kind === 'reply') break;
      if (v.kind === 'line') {
        // the first frame of every page: all of it, done
        expect(v.shown).toBe(v.text.length);
        expect(v.done).toBe(true);
        lines++;
      }
      runner.advance();
      runner.update(0.01);
    }
    expect(lines).toBeGreaterThan(3);
    expect(runner.view.kind).toBe('reply');
  });
});

describe('#981 Bloombot never stands in a prop for a scene', () => {
  it('the open, level square beside the Keeper nearest Bloombot: walkable, nothing built on it, nothing in the way', () => {
    for (const keeper of WITH_SCENES) {
      const { sim } = regionOf(keeper);
      const d = sim.keepers.def(keeper);
      sim.areas.clear(d.region, true);
      const kp = { x: d.x + 0.5, z: d.z + 0.5 };
      const walk = (cx: number, cz: number) => {
        const t = sim.grid.peek(GROUND, cx, cz);
        return !!t && !t.blocked;
      };
      const from = { x: kp.x + 2.5, z: kp.z + 1.5 };
      const spot = clearSpotNear(sim, walk, from, kp)!;
      expect(spot, keeper).toBeTruthy();
      const fromKeeper = Math.hypot(spot.x - kp.x, spot.z - kp.z);
      expect(fromKeeper, keeper).toBeGreaterThanOrEqual(1);
      expect(fromKeeper, keeper).toBeLessThanOrEqual(2.6);
      const t = sim.grid.peek(GROUND, Math.floor(spot.x), Math.floor(spot.z))!;
      expect(walk(t.x, t.z) && !t.occupantId, keeper).toBe(true);
      // its level, half a level either way (a Keeper on a ramp)
      expect(Math.abs((t.level ?? 0) - (sim.grid.peek(GROUND, d.x, d.z)?.level ?? 0)), keeper).toBeLessThanOrEqual(0.5);
      // something drawn there (a planter) rules that square out: the next nearest instead
      const taken = (cx: number, cz: number) => cx === Math.floor(spot.x) && cz === Math.floor(spot.z);
      const next = clearSpotNear(sim, walk, from, kp, taken)!;
      expect(next, keeper).toBeTruthy();
      expect(taken(Math.floor(next.x), Math.floor(next.z)), keeper).toBe(false);
      expect(Math.hypot(next.x - from.x, next.z - from.z), keeper).toBeGreaterThanOrEqual(Math.hypot(spot.x - from.x, spot.z - from.z));
    }
  });
  it('a Keeper on a ramp (Gable on the Terraces) still has a square beside it: the levels either side of the ramp', () => {
    const { sim } = regionOf('gable');
    sim.areas.clear('terraces', true);
    const walk = (cx: number, cz: number) => {
      const t = sim.grid.peek(GROUND, cx, cz);
      return !!t && !t.blocked;
    };
    // a Keeper on a ramp: its square half a level up from the roof round it
    const d = sim.keepers.def('gable');
    const ramp = { x: d.x, z: d.z };
    const t = sim.grid.peek(GROUND, ramp.x, ramp.z)!;
    t.level = (t.level ?? 0) + 0.5;
    const kp = { x: ramp!.x + 0.5, z: ramp!.z + 0.5 };
    const spot = clearSpotNear(sim, walk, { x: kp.x + 2, z: kp.z }, kp);
    expect(spot).toBeTruthy();
  });
});

describe('#981 Keepers come to Bloombot on its own level', () => {
  it('a Keeper hurrying over stops beside Bloombot on its level, not on the terrace above it (Tock to the plaza)', () => {
    const { sim } = regionOf('tock');
    const d = sim.keepers.def('tock');
    const level = (x: number, z: number) => sim.grid.peek(GROUND, x, z)?.level ?? 0;
    // every square of the plaza with a terrace (or a dip) right beside it: the way ends beside it, on its level
    let edges = 0;
    for (let z = 9; z <= 15; z++)
      for (let x = 58; x <= 70; x++) {
        const t = sim.grid.peek(GROUND, x, z);
        if (!t || t.blocked || t.ramp) continue;
        const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, z + b]);
        if (!around.some(([a, b]) => Math.abs(level(a, b) - level(x, z)) > 0.5)) continue;
        const path = sim.keepers.pathTo('tock', { x: d.x + 0.5, z: d.z + 0.5 }, { x: x + 0.5, z: z + 0.5 });
        if (!path?.length) continue;
        edges++;
        const end = path[path.length - 1];
        const ex = Math.floor(end.x);
        const ez = Math.floor(end.z);
        expect(Math.abs(ex - x) + Math.abs(ez - z), `${x},${z}`).toBe(1);
        expect(Math.abs(level(ex, ez) - level(x, z)), `${x},${z} → ${ex},${ez}`).toBeLessThanOrEqual(0.5);
      }
    expect(edges).toBeGreaterThan(3);
  });
});

describe('#981 the flower in the middle of Clock Plaza (script 30 and 32)', () => {
  it("stands on the plaza's green: in Tock's patch, by its middle, on open ground off the road", () => {
    const { sim } = regionOf('tock');
    const p = sim.keepers.region('tock').patch;
    const f = TOCK_FLOWER;
    expect(f.keeper).toBe('tock');
    expect(f.x >= p.x && f.x < p.x + p.w && f.z >= p.z && f.z < p.z + p.d).toBe(true);
    expect(Math.hypot(f.x + 0.5 - (p.x + p.w / 2), f.z + 0.5 - (p.z + p.d / 2))).toBeLessThan(2);
    const t = sim.grid.peek(GROUND, f.x, f.z)!;
    expect(t.blocked).toBeFalsy();
    expect(t.ramp).toBeFalsy();
    expect(t.feature).not.toBe('road');
    expect(t.feature).not.toBe('building');
  });

  it('opens slowly: a nodding green bud, the sepals folding back, the petals spreading, the head lifting', () => {
    const bud = flowerPose(0);
    const open = flowerPose(1);
    expect(bud.outer).toBeLessThan(12);
    expect(bud.nod).toBeGreaterThan(30);
    expect(open.outer).toBeGreaterThan(65);
    expect(open.inner).toBeGreaterThan(45);
    expect(open.sepals).toBeGreaterThan(90);
    expect(open.nod).toBeLessThan(10);
    expect(open.twist).toBe(0);
    // never closing again on the way
    let was = bud;
    for (let k = 0.05; k <= 1.0001; k += 0.05) {
      const now = flowerPose(k);
      for (const key of ['outer', 'inner', 'sepals', 'size'] as const) expect(now[key], `${key} at ${k}`).toBeGreaterThanOrEqual(was[key] - 1e-9);
      expect(now.nod).toBeLessThanOrEqual(was.nod + 1e-9);
      was = now;
    }
    // the outer petals go before the inner ones; it takes a good part of the scene
    expect(flowerPose(0.5).outer - bud.outer).toBeGreaterThan(flowerPose(0.5).inner - bud.inner);
    expect(PLAZA_FLOWER.openSeconds).toBeGreaterThanOrEqual(10);
    // bigger than the plaza's own flowers (0.1 to 0.35 tall)
    expect(PLAZA_FLOWER.stem).toBeGreaterThan(0.4);
  });

  it("the plaza scene meets at it: Tock waits there, Bloombot walks over; the first line starts it opening, Tock bent over it; friends, Tock shows it off", () => {
    const patch = SCENES.find((s) => s.id === 'patch-tock')!;
    expect(patch.frame.meet).toEqual({ spot: 'flower' });
    const come = patch.steps[0];
    expect(come.kind === 'act' && come.actor === 'bloombot' && come.act.gestures).toEqual([{ name: 'walkUp', at: { spot: 'flower' } }]);
    const first = said(patch)[0];
    expect(first.kind).toBe('say');
    expect(first.text).toMatch(/^That flower took all morning to open/);
    expect(first.cue).toBe('flower-opens');
    expect(first.act?.gestures).toEqual([{ name: 'crouch', at: { spot: 'flower' } }]);
    expect(patch.frame.look).toEqual({ spot: 'flower' });
    const friends = SCENES.find((s) => s.id === 'friends-tock')!;
    const early = friends.steps[0] as SayStep;
    expect(early.text).toMatch(/the flower in the middle of the plaza/);
    expect(early.act?.gestures).toEqual([{ name: 'point', at: { spot: 'flower' } }]);
    expect(friends.frame.look).toEqual({ spot: 'flower' });
  });

  it("a Keeper's crouch is a bend: bent right over, looking down", () => {
    const p = keeperPose('bend', 2, false);
    expect(p.lean).toBeGreaterThan(25);
    expect(p.headPitch).toBeGreaterThan(20);
    // held, the whole line it says bent over the flower
    expect(KEEPER_POSES.bend.hold).toBe(true);
    expect(keeperPose('bend', 10, false).lean).toBeGreaterThan(25);
  });
});

describe('#981 the Clock Tower rings its bell as it wakes (script 31)', () => {
  function recorder() {
    const s = new Sfx();
    const tones: { hz: number; delay: number }[] = [];
    const t = s as unknown as Record<string, unknown>;
    t.admit = () => true;
    t.tone = (_f: string, hz: number, _d: number, o: { delay?: number } = {}) => tones.push({ hz, delay: o.delay ?? 0 });
    t.hiss = () => undefined;
    return { s, tones };
  }
  it('the clock fanfare has a struck bell in it, twice, with the minor third that makes it a bell; the others none', () => {
    const plain = recorder();
    plain.s.fanfare();
    const clock = recorder();
    clock.s.fanfare(true);
    const bell = clock.tones.filter((t) => !plain.tones.some((p) => p.hz === t.hz && p.delay === t.delay));
    expect(bell.length).toBe(CLOCK_BELL.strikes.length * CLOCK_BELL.partials.length);
    expect(bell.some((t) => Math.abs(t.hz - CLOCK_BELL.note * 1.2) < 0.5)).toBe(true);
    expect(new Set(bell.map((t) => t.delay))).toEqual(new Set(CLOCK_BELL.strikes.map((s) => s.at)));
    expect(plain.tones.length).toBe(clock.tones.length - bell.length);
    // the hands take a few seconds to run on: the bell starts as they start
    expect(CLOCK_BELL.strikes[0].at).toBeLessThan(0.5);
  });
});
