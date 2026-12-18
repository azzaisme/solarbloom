// #980: the intro. Its words against the approved script and the recording list, subtitles timed to the recording's
// real length, narrated lines in the scene runner, the panel art slot, and the boat's way in.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boatPath, INTRO_BOAT } from '../src/app/IntroWorld';
import { createInitialState, GROUND } from '../src/core/GameState';
import { LANDING } from '../src/data/oldcity';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { SCENES } from '../src/data/scenes';
import { INTRO_CUES, INTRO_PANELS, INTRO_PANELS_ID, INTRO_SCENES, INTRO_SPOTS, INTRO_VOICE, INTRO_WORLD, INTRO_WORLD_ID, isIntroScene } from '../src/data/scenesIntro';
import { FIRST_PAGE_SCENE } from '../src/data/scenesMain';
import { STORY_SCENES } from '../src/data/storyScenes';
import { PANEL_LAYERS, pickPanelArt } from '../src/story/IntroArt';
import { MemorySceneMemory, QuietPerformer, SCENE_TIMING, SceneRunner, sceneBlocker, type SceneRunnerHost } from '../src/story/SceneRunner';
import type { SayStep, SceneDef, SceneVoice } from '../src/story/SceneTypes';
import { lettersAtShare, shareOfWords, speechSeconds, speechShare, splitSubtitles, subtitleAt, subtitleSpans } from '../src/story/SpeechTiming';

const SCRIPT = readFileSync(new URL('../docs/story/script.md', import.meta.url), 'utf8');
const LINES = new Map(
  readFileSync(new URL('../assets/raw/audio/voice/maker/lines.txt', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.split('\t') as [string, string]),
);

const says = (s: SceneDef) => s.steps.filter((st): st is SayStep => st.kind === 'say');
const narrated = [...says(INTRO_PANELS), ...says(INTRO_WORLD)];

describe('#980 the intro says the approved script, word for word', () => {
  it('every narrated line is the script\'s line and the recording list\'s, under the same number', () => {
    expect(narrated.map((s) => s.voice)).toEqual(['V01', 'V02', 'V03', 'V04', 'V05', 'V06']);
    for (const s of narrated) {
      expect(s.narrated, s.id).toBe(true);
      expect(s.speaker).toBe('maker');
      expect(SCRIPT, `${s.voice} in the script`).toContain(`· ${s.voice} · "${s.text}"`);
      expect(LINES.get(s.voice!), `${s.voice} in the recording list`).toBe(s.text);
    }
  });

  it('V05 is the approved line', () => {
    expect(narrated[4].text).toBe("There's the island. It's all dry and dead now, and very quiet, but the ground there still remembers how to grow. You'll see.");
  });

  it('the first page is read aloud with V07, the same words as its recording', () => {
    const page = says(FIRST_PAGE_SCENE)[0];
    expect(page.voice).toBe('V07');
    // (the page names the player's own key; the recording says it in words)
    const plain = (t: string) => t.replace(/\s+/g, ' ').trim();
    const said = plain(LINES.get('V07') ?? '');
    for (const sentence of plain(page.text).split(/(?<=[.!?])\s+/).filter((s) => !s.includes('{interact}'))) expect(said).toContain(sentence);
    expect(INTRO_VOICE).toEqual(['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07']);
  });

  it('each panel has its line, one to four in order, and the world scene follows the panels', () => {
    expect(says(INTRO_PANELS).map((s) => s.panel)).toEqual([1, 2, 3, 4]);
    expect(says(INTRO_WORLD).every((s) => s.panel === undefined)).toBe(true);
    expect(INTRO_WORLD.trigger).toEqual({ on: 'scene.ended', scene: INTRO_PANELS_ID });
    expect(INTRO_SCENES.every((s) => s.intro)).toBe(true);
    expect(isIntroScene(INTRO_PANELS_ID) && isIntroScene(INTRO_WORLD_ID) && !isIntroScene('first-page')).toBe(true);
  });

  it('the scenes are in the game under the ids the saves and the journal know', () => {
    for (const s of INTRO_SCENES) {
      expect(SCENES.some((x) => x.id === s.id), s.id).toBe(true);
      expect(STORY_SCENES.find((x) => x.id === s.id)?.title).toBe(s.title);
    }
  });

  it('every cue inside a line names words that are in that line', () => {
    for (const s of narrated) for (const c of s.cues ?? []) if (c.at) expect(s.text, `${s.id}: "${c.at}"`).toContain(c.at);
    // shot B starts as he says the park is dry; shot D as he says "Wake up"
    expect(says(INTRO_WORLD)[0].cues).toEqual([{ cue: INTRO_CUES.park, at: "It's all dry" }]);
    expect(says(INTRO_WORLD)[1].cues).toEqual([{ cue: INTRO_CUES.bump }, { cue: INTRO_CUES.close, at: 'Wake up' }]);
  });
});

describe('#980 subtitles keep the recording\'s own time', () => {
  const V02 = narrated[1].text;
  const fits = (n: number) => (s: string) => s.length <= n;

  it('a line splits into subtitles that each fit, at sentences and commas first, with no word changed', () => {
    for (const s of narrated)
      for (const n of [40, 60, 84, 120]) {
        const parts = splitSubtitles(s.text, fits(n));
        expect(parts.join(' ')).toBe(s.text);
        for (const p of parts) expect(p.length, `"${p}" at ${n}`).toBeLessThanOrEqual(n);
      }
    expect(splitSubtitles(V02, fits(120))).toEqual([
      'When the water ran out, a grey fog came up out of the dry basin in the middle of the city and settled in the streets.',
      'The people left a few at a time.',
      'The robots who looked after the city kept working until they fell asleep where they stood.',
    ]);
    expect(splitSubtitles('Short line.', fits(84))).toEqual(['Short line.']);
  });

  it('a clause too long for one subtitle is shared out evenly, not left with stray words', () => {
    const parts = splitSubtitles('The robots who looked after the city kept working until they fell asleep where they stood.', fits(80));
    expect(parts).toHaveLength(2);
    expect(Math.abs(parts[0].length - parts[1].length)).toBeLessThan(16);
  });

  it('each subtitle shows for its share of the line: the same share whatever the recording\'s length', () => {
    const parts = splitSubtitles(V02, fits(120));
    const spans = subtitleSpans(parts);
    expect(spans[0].from).toBe(0);
    expect(spans[spans.length - 1].to).toBe(1);
    for (let i = 1; i < spans.length; i++) expect(spans[i].from).toBeCloseTo(spans[i - 1].to, 9);
    // the long first sentence is on screen longer than the short second one
    expect(spans[0].to - spans[0].from).toBeGreaterThan((spans[1].to - spans[1].from) * 2);
    for (let i = 0; i < parts.length; i++) {
      expect(subtitleAt(parts, spans[i].from + 1e-6)).toBe(i);
      expect(subtitleAt(parts, spans[i].to - 1e-6)).toBe(i);
    }
    expect(subtitleAt(parts, 0)).toBe(0);
    expect(subtitleAt(parts, 1)).toBe(parts.length - 1);
  });

  it('where words fall in a line: a share that grows with the letters and rests at marks', () => {
    const t = narrated[4].text;
    expect(shareOfWords(t, "There's")).toBe(0);
    expect(shareOfWords(t, 'not in the line')).toBe(0);
    const dry = shareOfWords(t, "It's all dry");
    expect(dry).toBeGreaterThan(0.1);
    expect(dry).toBeLessThan(0.3);
    expect(shareOfWords(t, "You'll see")).toBeGreaterThan(0.8);
    expect(speechShare(t, t.length)).toBe(1);
    // and back again: the letters he has reached at a share
    for (const k of [0, 0.2, 0.5, 0.9, 1]) {
      const n = lettersAtShare(t, k);
      expect(speechShare(t, n)).toBeLessThanOrEqual(k + 1e-9);
      if (n < t.length) expect(speechShare(t, n + 1)).toBeGreaterThan(k - 1e-9);
    }
    expect(lettersAtShare(t, 1)).toBe(t.length);
    expect(speechSeconds(t)).toBeGreaterThan(5);
  });
});

/** A recording the test winds by hand. */
class FakeVoice implements SceneVoice {
  cur?: { id: string; at: number; length?: number; ended: boolean };
  lengths: Record<string, number> = {};
  played: string[] = [];
  stops = 0;
  play(id: string) {
    this.played.push(id);
    this.cur = { id, at: 0, length: this.lengths[id], ended: false };
  }
  stop() {
    this.stops++;
    this.cur = undefined;
  }
  state() {
    return this.cur && { ...this.cur };
  }
  /** his voice goes on `dt` seconds */
  run(dt: number) {
    const c = this.cur;
    if (!c || c.length === undefined) return;
    c.at = Math.min(c.length, c.at + dt);
    c.ended = c.at >= c.length;
  }
}

function rig(scenes: SceneDef[], voice?: FakeVoice, subtitles?: (t: string) => string[]) {
  const memory = new MemorySceneMemory();
  const cues: string[] = [];
  const log: string[] = [];
  const host: SceneRunnerHost = {
    memory,
    performer: new QuietPerformer(),
    fill: (t) => t,
    textSpeed: () => 40,
    reducedMotion: () => false,
    blocker: () => sceneBlocker({}),
    onStart: (s, replay) => log.push(`start ${s.id}${replay ? ' replay' : ''}`),
    onEnd: (s, how) => log.push(`end ${s.id} ${how}`),
    onCue: (c) => cues.push(c),
    voice,
    subtitles,
  };
  const runner = new SceneRunner(scenes, host);
  /** the game and his voice both go on `dt` seconds, a frame at a time */
  const run = (dt: number) => {
    for (let t = 0; t < dt - 1e-9; t += 0.05) {
      voice?.run(0.05);
      runner.update(0.05);
    }
  };
  return { runner, memory, cues, log, run };
}

describe('#980 narrated lines in the scene runner', () => {
  const sub = (t: string) => splitSubtitles(t, (s) => s.length <= 84);

  it('a panel line plays its recording and shows each subtitle for its share of the recording\'s real length', () => {
    const v = new FakeVoice();
    v.lengths = { V01: 11.656, V02: 17.183, V03: 19.737, V04: 10.356 };
    const t = rig([INTRO_PANELS, INTRO_WORLD], v, sub);
    expect(t.runner.queue(INTRO_PANELS_ID)).toBe(true);
    t.runner.update(0.016);
    expect(t.log).toEqual(['start intro-panels']);
    expect(v.played).toEqual(['V01']);
    let view = t.runner.view;
    expect(view.kind).toBe('narration');
    if (view.kind !== 'narration') return;
    expect(view.panel).toBe(1);
    expect(view.index).toBe(0);
    const parts = sub(INTRO_PANELS.steps[0].kind === 'say' ? INTRO_PANELS.steps[0].text : '');
    expect(view.count).toBe(parts.length);
    const spans = subtitleSpans(parts);
    // just before and just after the second subtitle's moment in THIS recording
    t.run(spans[1].from * 11.656 - 0.2);
    view = t.runner.view;
    expect(view.kind === 'narration' && view.index).toBe(0);
    t.run(0.4);
    view = t.runner.view;
    expect(view.kind === 'narration' && view.index).toBe(1);
    expect(view.kind === 'narration' && view.text).toBe(parts[1]);
    // a slower take of the same line moves the moment with it
    const slow = new FakeVoice();
    slow.lengths = { V01: 20 };
    const s = rig([INTRO_PANELS], slow, sub);
    s.runner.queue(INTRO_PANELS_ID);
    s.runner.update(0.016);
    s.run(spans[1].from * 11.656 + 0.2);
    expect(s.runner.view.kind === 'narration' && s.runner.view.index).toBe(0);
    s.run(spans[1].from * (20 - 11.656) + 0.2);
    expect(s.runner.view.kind === 'narration' && s.runner.view.index).toBe(1);
  });

  it('the line moves on by itself when the recording ends, and the four panels play through in order', () => {
    const v = new FakeVoice();
    v.lengths = { V01: 11.656, V02: 17.183, V03: 19.737, V04: 10.356 };
    const t = rig([INTRO_PANELS], v, sub);
    t.runner.queue(INTRO_PANELS_ID);
    t.runner.update(0.016);
    t.run(11.5);
    expect(t.runner.view.kind === 'narration' && t.runner.view.panel).toBe(1);
    t.run(0.3 + SCENE_TIMING.narrationTail + 0.1);
    expect(t.runner.view.kind === 'narration' && t.runner.view.panel).toBe(2);
    expect(v.played).toEqual(['V01', 'V02']);
    t.run(17.183 + 19.737 + 10.356 + 3 * (SCENE_TIMING.narrationTail + 0.2));
    expect(v.played).toEqual(['V01', 'V02', 'V03', 'V04']);
    expect(t.runner.playing).toBe(false);
    expect(t.log).toEqual(['start intro-panels', 'end intro-panels done']);
    expect(t.memory.hasPlayed(INTRO_PANELS_ID)).toBe(true);
  });

  it('a press moves on to the next line at once and stops his voice', () => {
    const v = new FakeVoice();
    v.lengths = { V01: 11.656, V02: 17.183 };
    const t = rig([INTRO_PANELS], v, sub);
    t.runner.queue(INTRO_PANELS_ID);
    t.runner.update(0.016);
    t.run(SCENE_TIMING.startGuard + 0.1);
    const stops = v.stops;
    expect(t.runner.advance()).toBe(true);
    expect(v.stops).toBeGreaterThan(stops);
    expect(v.played).toEqual(['V01', 'V02']);
    expect(t.runner.view.kind === 'narration' && t.runner.view.panel).toBe(2);
  });

  it('with no recording a line keeps a reading pace, and one that never loads is not waited for', () => {
    const t = rig([INTRO_PANELS], undefined, sub);
    t.runner.queue(INTRO_PANELS_ID);
    t.runner.update(0.016);
    const first = INTRO_PANELS.steps[0];
    const secs = speechSeconds(first.kind === 'say' ? first.text : '');
    t.run(secs - 0.3);
    expect(t.runner.view.kind === 'narration' && t.runner.view.panel).toBe(1);
    t.run(0.4 + SCENE_TIMING.narrationTail + 0.1);
    expect(t.runner.view.kind === 'narration' && t.runner.view.panel).toBe(2);
    // a recording that never says how long it is
    const v = new FakeVoice();
    const w = rig([INTRO_PANELS], v, sub);
    w.runner.queue(INTRO_PANELS_ID);
    w.runner.update(0.016);
    w.run(SCENE_TIMING.voiceWait + secs + SCENE_TIMING.narrationTail + 0.3);
    expect(w.runner.view.kind === 'narration' && w.runner.view.panel).toBe(2);
  });

  it('the world scene follows the panels, and its cues play on their words and beats', () => {
    const v = new FakeVoice();
    v.lengths = { V01: 1, V02: 1, V03: 1, V04: 1, V05: 9.009, V06: 4.319 };
    const t = rig([INTRO_PANELS, INTRO_WORLD], v, sub);
    t.runner.queue(INTRO_PANELS_ID);
    t.runner.update(0.016);
    t.run(4 * (1 + SCENE_TIMING.narrationTail) + 0.6);
    expect(t.log).toContain('start intro-world');
    expect(t.cues).toEqual([INTRO_CUES.sea]);
    // shot A holds for its own seconds before he speaks
    t.run(3);
    expect(v.played).not.toContain('V05');
    t.run(1.2);
    expect(v.played).toContain('V05');
    const dry = shareOfWords(narrated[4].text, "It's all dry") * 9.009;
    // (from where his voice is now: the scene began somewhere inside the step that ended the panels)
    t.run(dry - 0.4 - (v.state()?.at ?? 0));
    expect(t.cues).toEqual([INTRO_CUES.sea]);
    t.run(0.6);
    expect(t.cues).toEqual([INTRO_CUES.sea, INTRO_CUES.park]);
    t.run(9.009 - dry + SCENE_TIMING.narrationTail + 0.3);
    expect(t.cues[2]).toBe(INTRO_CUES.jetty);
    t.run(3.4 + 0.2);
    // V06: the boat bumps as he starts, the close shot on "Wake up"
    expect(v.played).toContain('V06');
    expect(t.cues.slice(3)).toEqual([INTRO_CUES.bump]);
    t.run(shareOfWords(narrated[5].text, 'Wake up') * 4.319 + 0.2);
    expect(t.cues.slice(3)).toEqual([INTRO_CUES.bump, INTRO_CUES.close]);
    t.run(30);
    expect(t.cues).toEqual([INTRO_CUES.sea, INTRO_CUES.park, INTRO_CUES.jetty, INTRO_CUES.bump, INTRO_CUES.close, INTRO_CUES.rise, INTRO_CUES.climb, INTRO_CUES.page]);
    expect(t.log[t.log.length - 1]).toBe('end intro-world done');
    expect(t.memory.hasPlayed(INTRO_WORLD_ID)).toBe(true);
  });

  it('moving on from a line plays the cues it had not reached, so the world never misses a shot', () => {
    const v = new FakeVoice();
    v.lengths = { V05: 9.009, V06: 4.319 };
    const t = rig([INTRO_WORLD], v, sub);
    t.runner.queue(INTRO_WORLD_ID);
    t.runner.update(0.016);
    t.run(4.2);
    expect(t.cues).toEqual([INTRO_CUES.sea]);
    t.runner.advance();
    expect(t.cues).toEqual([INTRO_CUES.sea, INTRO_CUES.park, INTRO_CUES.jetty]);
  });

  it('a skip ends the scene as played; a replay from the journal plays it again and remembers nothing new', () => {
    const v = new FakeVoice();
    v.lengths = { V01: 11.656 };
    const t = rig([INTRO_PANELS, INTRO_WORLD], v, sub);
    t.runner.queue(INTRO_PANELS_ID);
    t.runner.update(0.016);
    t.run(2);
    // the whole intro is skipped from the panels: the world scene counts as played too (app/StoryScenes.skipIntro)
    t.memory.markPlayed(INTRO_WORLD_ID);
    expect(t.runner.skip()).toBe(true);
    t.runner.update(0.016);
    expect(t.runner.playing).toBe(false);
    expect(t.memory.hasPlayed(INTRO_PANELS_ID) && t.memory.hasPlayed(INTRO_WORLD_ID)).toBe(true);
    expect(v.cur).toBeUndefined();
    expect(t.runner.replay(INTRO_WORLD_ID)).toBe(true);
    expect(t.log[t.log.length - 1]).toBe('start intro-world replay');
  });

  it('a page he reads aloud shows its words as he reaches them, a little ahead of his voice', () => {
    const v = new FakeVoice();
    v.lengths = { V07: 51.966 };
    const t = rig([FIRST_PAGE_SCENE], v);
    t.runner.queue('first-page');
    t.runner.update(0.016);
    t.run(SCENE_TIMING.frameSeconds + 0.1);
    expect(v.played).toEqual(['V07']);
    t.run(10);
    const view = t.runner.view;
    expect(view.kind).toBe('line');
    if (view.kind !== 'line') return;
    const at = v.cur!.at;
    expect(view.shown).toBe(lettersAtShare(view.text, (at + SCENE_TIMING.voiceLead) / 51.966));
    expect(view.shown).toBeGreaterThan(100);
    expect(view.shown).toBeLessThan(view.text.length / 2);
    // a press shows the whole page at once
    t.runner.advance();
    const all = t.runner.view;
    expect(all.kind === 'line' && all.done).toBe(true);
  });
});

describe('#980 the panel art slot', () => {
  const file = (name: string) => [`../../assets/raw/story/panels/${name}.webp`, `/assets/${name}.hash.webp`] as const;

  it('no files: the holding card', () => {
    expect(pickPanelArt({}, 1)).toBeUndefined();
    expect(pickPanelArt(Object.fromEntries([file('panel-2')]), 1)).toBeUndefined();
  });

  it('one flat picture', () => {
    const art = pickPanelArt(Object.fromEntries([file('panel-1')]), 1);
    expect(art).toEqual({ layers: [{ url: '/assets/panel-1.hash.webp', depth: 0.5 }], layered: false });
  });

  it('five depth layers, back to front, each with its drift; they win over a flat picture', () => {
    const files = Object.fromEntries([file('panel-3'), ...PANEL_LAYERS.map((l) => file(`panel-3-${l.name}`)).reverse()]);
    const art = pickPanelArt(files, 3)!;
    expect(art.layered).toBe(true);
    expect(art.layers.map((l) => l.url)).toEqual(['sky', 'far', 'middle', 'subject', 'near'].map((n) => `/assets/panel-3-${n}.hash.webp`));
    expect(art.layers.map((l) => l.depth)).toEqual(PANEL_LAYERS.map((l) => l.depth));
    for (let i = 1; i < art.layers.length; i++) expect(art.layers[i].depth).toBeGreaterThan(art.layers[i - 1].depth);
  });

  it('a panel painted in fewer layers shows the ones it has; one layer alone is not a panel', () => {
    const three = pickPanelArt(Object.fromEntries(['far', 'middle', 'near'].map((n) => file(`panel-3-${n}`))), 3)!;
    expect(three.layered).toBe(true);
    expect(three.layers).toHaveLength(3);
    expect(pickPanelArt(Object.fromEntries([file('panel-4-sky')]), 4)).toBeUndefined();
  });
});

describe('#980 the boat\'s way in', () => {
  it('starts out in the bay, ends moored beside the jetty with its bow to the beach', () => {
    const a = boatPath(0);
    const b = boatPath(1);
    expect(a.z).toBeGreaterThan(60);
    expect(b.x).toBeCloseTo(INTRO_BOAT.moored.x, 6);
    expect(b.z).toBeCloseTo(INTRO_BOAT.moored.z, 6);
    // moored in the water just west of the planks, alongside them
    expect(b.x).toBeLessThan(LANDING.jetty.x);
    expect(b.x).toBeGreaterThan(LANDING.jetty.x - 1.5);
    expect(b.z).toBeGreaterThan(LANDING.jetty.z);
    expect(b.z).toBeLessThan(LANDING.jetty.z + LANDING.jetty.d);
    expect(b.hx).toBeCloseTo(0, 6);
    expect(b.hz).toBeCloseTo(-1, 6);
  });

  it('heads steadily toward the island and keeps west of the sandbar due south of the jetty', () => {
    let last = boatPath(0);
    for (let u = 0.02; u <= 1.0001; u += 0.02) {
      const p = boatPath(u);
      expect(p.z).toBeLessThan(last.z);
      expect(Math.hypot(p.hx, p.hz)).toBeCloseTo(1, 6);
      expect(p.hz).toBeLessThan(0);
      // the sandbar: x 6 to 10, z 54 to 56 (and the boat is over a metre wide)
      if (p.z > 53 && p.z < 57.5) expect(p.x).toBeLessThan(5.2);
      last = p;
    }
    expect(INTRO_BOAT.at.sea).toBeLessThan(INTRO_BOAT.at.park);
    expect(INTRO_BOAT.at.park).toBeLessThan(INTRO_BOAT.at.jetty);
    expect(INTRO_BOAT.at.jetty).toBeLessThan(1);
  });
});

describe('#980 where the intro leaves Bloombot', () => {
  it('on the jetty\'s middle tile, between its rope rails, with the first pile straight ahead and the way up to the fountain open', () => {
    const sim = new Sim(createInitialState(7));
    const w = new Walker(sim);
    const a = INTRO_SPOTS.ashore;
    const J = LANDING.jetty;
    expect(a.x).toBe(J.x + 1); // the middle of three tiles across
    expect(a.z).toBeGreaterThanOrEqual(J.z);
    expect(a.z).toBeLessThan(J.z + J.d);
    expect(w.walkable(GROUND, a.x, a.z)).toBe(true);
    // straight up the jetty from there: its planks, then the first pile (his page: "there's one right in front of you")
    expect(sim.salvage.pileAt(a.x, a.z - 2)?.id).toBe('sw-s1');
    // the pile stands in the middle of the way off the jetty, with a tile free either side of it to walk past
    expect(w.walkable(GROUND, a.x - 1, a.z - 2)).toBe(true);
    expect(w.walkable(GROUND, a.x + 1, a.z - 2)).toBe(true);
    // and the whole way up the beach and the park's steps to the fountain is there on foot
    const path = w.path(GROUND, a.x + 0.5, a.z + 0.5, (x, z) => x === 8 && z === 10, { x: 8, z: 10 });
    expect(path).toBeDefined();
  });
});
