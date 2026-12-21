// #976: the conversation scene system: the runner, the gate, the scene camera's shot, and the scene data.
import { describe, expect, it } from 'vitest';
import { hedgeReady } from './helpers';
import { createInitialState, GROUND } from '../src/core/GameState';
import { KEEPERS } from '../src/data/oldcity';
import { MEET_PYLON, SCENES } from '../src/data/scenes';
import { Sim } from '../src/gameplay/Sim';
import { textCps } from '../src/app/StoryScenes';
import { GATE_ORDER, MemorySceneMemory, QuietPerformer, SCENE_TIMING, SceneRunner, sceneBlocker, TEXT_SPEEDS, type SceneBlocker, type SceneGateState, type SceneRunnerHost } from '../src/story/SceneRunner';
import { nearestTurn, sceneShot, SHOT } from '../src/story/SceneCamera';
import { pulseFlashing } from '../src/rendering/Emblem';
import { WAYMARK } from '../src/data/waymark';
import { CHIRPS, GESTURES, giftWords, type Act, type ActorId, type SceneDef } from '../src/story/SceneTypes';
import { ACTION } from '../src/app/Bindings';

/** A small scene with every kind of step (and a later scene that calls back to its reply). */
const MEET: SceneDef = {
  id: 'meet-test',
  num: 't1',
  title: 'Meeting a test Keeper',
  trigger: { on: 'keeper.woke', keeper: 'pylon' },
  frame: { actors: ['bloombot', 'pylon'] },
  steps: [
    { kind: 'say', id: 'hi', speaker: 'pylon', text: 'Five {gift}! Hello.' },
    { kind: 'act', id: 'shrug', actor: 'bloombot', act: { gestures: [{ name: 'shrug' }] } },
    {
      kind: 'reply',
      id: 'why',
      choices: [
        { id: 'ask', label: 'Ask why', act: { chirp: 'question' }, answer: [{ kind: 'say', id: 'a1', speaker: 'pylon', text: 'Why? Huh.' }], later: { scene: 'later-test', speaker: 'pylon', text: 'You asked me why.' } },
        { id: 'pat', label: 'Pat', act: { gestures: [{ name: 'pat' }] }, answer: [{ kind: 'say', id: 'a2', speaker: 'pylon', text: 'Thanks!' }], later: { scene: 'later-test', speaker: 'pylon', text: 'You patted my arm.' } },
      ],
    },
    { kind: 'say', id: 'bye', speaker: 'pylon', text: 'Press {interact}!' },
  ],
};
const LATER: SceneDef = {
  id: 'later-test',
  num: 't2',
  title: 'Later',
  trigger: { on: 'keeper.patch', keeper: 'pylon' },
  frame: { actors: ['bloombot', 'pylon'] },
  steps: [
    { kind: 'say', id: 'green', speaker: 'pylon', text: 'All green!' },
    { kind: 'callback', id: 'cb', from: { scene: 'meet-test', reply: 'why' } },
    { kind: 'say', id: 'end', speaker: 'pylon', text: 'Bye.' },
  ],
};

interface Rig {
  runner: SceneRunner;
  memory: MemorySceneMemory;
  gate: Partial<SceneGateState>;
  log: string[];
  acted: { actor: ActorId; act: Act }[];
  opts: { cps: number; rm: boolean };
}

function rig(memory = new MemorySceneMemory(), scenes: SceneDef[] = [MEET, LATER]): Rig {
  const gate: Partial<SceneGateState> = {};
  const log: string[] = [];
  const acted: { actor: ActorId; act: Act }[] = [];
  const opts = { cps: 0, rm: true };
  const quiet = new QuietPerformer();
  const host: SceneRunnerHost = {
    memory,
    performer: {
      perform: (a, act) => {
        acted.push({ actor: a, act });
        return quiet.perform(a, act);
      },
      stop: () => log.push('stop'),
    },
    fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? (k === 'interact' ? 'E' : m)),
    textSpeed: () => opts.cps,
    reducedMotion: () => opts.rm,
    blocker: () => sceneBlocker(gate),
    onStart: (s) => log.push(`start ${s.id}`),
    onEnd: (s, how) => log.push(`end ${s.id} ${how}`),
  };
  return { runner: new SceneRunner(scenes, host), memory, gate, log, acted, opts };
}

/** Past the start guard, so presses count. */
function settle(r: SceneRunner) {
  r.update(SCENE_TIMING.startGuard + 0.01);
}

/** Text on screen now ('' for none). */
function line(r: SceneRunner): string {
  const v = r.view;
  return v.kind === 'line' ? v.text : v.kind === 'reply' ? `?${v.choices.map((c) => c.label).join('|')}` : v.kind === 'act' ? `(${v.actor})` : '';
}

describe('#976 the scene runner', () => {
  it('a trigger queues the scene; it plays one line at a time with the {gift} and keys filled in, then ends played', () => {
    const t = rig();
    expect(t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' }, { gift: 'pieces of Scrap' })).toEqual(['meet-test']);
    expect(t.runner.trigger({ on: 'keeper.woke', keeper: 'tally' })).toEqual([]);
    expect(t.runner.playing).toBe(false);
    t.runner.update(0.016);
    expect(t.runner.playing).toBe(true);
    expect(line(t.runner)).toBe('Five pieces of Scrap! Hello.');
    settle(t.runner);
    t.runner.advance();
    expect(line(t.runner)).toBe('(bloombot)'); // Bloombot's beat: no words
    t.runner.update(5); // an act moves on by itself once it has played
    expect(line(t.runner)).toBe('?Ask why|Pat');
    t.runner.update(SCENE_TIMING.replyGuard); // the replies have been up a moment
    t.runner.advance(); // A / Interact picks the one in focus
    expect(t.acted.at(-1)?.act.chirp).toBe('question'); // Bloombot acts the pick out
    t.runner.advance(); // past the act
    expect(line(t.runner)).toBe('Why? Huh.');
    t.runner.advance();
    expect(line(t.runner)).toBe('Press E!');
    t.runner.advance();
    expect(t.runner.playing).toBe(false);
    expect(t.log).toEqual(['start meet-test', 'end meet-test done']);
    expect(t.memory.hasPlayed('meet-test')).toBe(true);
    expect(t.memory.pending()).toEqual([]);
    expect(t.memory.reply('meet-test', 'why')).toBe('ask');
    // played: the same trigger never queues it again
    expect(t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' })).toEqual([]);
  });

  it('words appear at the text speed; a press shows the whole line, the next press moves on', () => {
    const t = rig();
    t.opts.cps = TEXT_SPEEDS.normal;
    // (typing is with motion on: #1086, reduced motion shows each line whole; the camera's framing comes first)
    t.opts.rm = false;
    t.runner.queue('meet-test', { gift: 'Seeds' });
    t.runner.update(0);
    t.runner.update(SCENE_TIMING.frameSeconds);
    settle(t.runner);
    let v = t.runner.view;
    expect(v.kind === 'line' && v.shown).toBe(Math.floor((SCENE_TIMING.startGuard + 0.01) * 50));
    expect(v.kind === 'line' && v.done).toBe(false);
    t.runner.advance();
    v = t.runner.view;
    expect(v.kind === 'line' && v.done).toBe(true);
    expect(line(t.runner)).toBe('Five Seeds! Hello.');
    t.runner.advance();
    expect(line(t.runner)).toBe('(bloombot)');
  });

  it('text speed setting: slow, normal, fast, all at once', () => {
    expect(textCps({ textSpeed: 'slow' } as never)).toBe(25);
    expect(textCps({} as never)).toBe(50);
    expect(textCps({ textSpeed: 'fast' } as never)).toBe(100);
    expect(textCps({ textSpeed: 'instant' } as never)).toBe(0);
    const t = rig();
    t.opts.cps = 0;
    t.runner.queue('meet-test');
    t.runner.update(0);
    const v = t.runner.view;
    expect(v.kind === 'line' && v.done).toBe(true);
  });

  it('the press that set the scene off never skips its first line', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    expect(t.runner.advance()).toBe(true);
    expect(line(t.runner)).toContain('Hello');
  });

  it('with motion, the camera frames the speakers first (a press cuts it short); reduced motion cuts straight in', () => {
    const t = rig();
    t.opts.rm = false;
    t.runner.queue('meet-test');
    t.runner.update(0);
    expect(t.runner.view.kind).toBe('framing');
    t.runner.update(SCENE_TIMING.frameSeconds + 0.01);
    expect(line(t.runner)).toContain('Hello');
    const u = rig();
    u.opts.rm = true;
    u.runner.queue('meet-test');
    u.runner.update(0);
    expect(line(u.runner)).toContain('Hello');
  });

  it('replies: the focus moves and wraps, a number or a click picks, and the pick is remembered at once', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    t.runner.advance();
    expect(t.runner.focus(1)).toBe(true);
    let v = t.runner.view;
    expect(v.kind === 'reply' && v.focus).toBe(1);
    t.runner.focus(1);
    v = t.runner.view;
    expect(v.kind === 'reply' && v.focus).toBe(0);
    t.runner.focusOn(1);
    t.runner.choose(1);
    expect(t.memory.reply('meet-test', 'why')).toBe('pat');
    t.runner.advance();
    expect(line(t.runner)).toBe('Thanks!');
  });

  it('#977: a quick press as the replies appear picks nothing; a press once they have been up a moment picks the one in focus', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance(); // past the first line
    t.runner.advance(); // past Bloombot's shrug: the replies appear now
    expect(line(t.runner)).toBe('?Ask why|Pat');
    // a tap meant for the line before lands as the replies appear: nothing is picked or saved
    expect(t.runner.advance()).toBe(true);
    expect(t.runner.chooseByKey(1)).toBe(true);
    t.runner.update(SCENE_TIMING.replyGuard - 0.05);
    expect(t.runner.advance()).toBe(true);
    expect(line(t.runner)).toBe('?Ask why|Pat');
    expect(t.memory.reply('meet-test', 'why')).toBeUndefined();
    // the arrows still move the focus meanwhile
    expect(t.runner.focus(1)).toBe(true);
    // once they have been up the guard's length, the press picks the one in focus
    t.runner.update(0.05);
    t.runner.advance();
    expect(t.memory.reply('meet-test', 'why')).toBe('pat');
    expect(t.acted.at(-1)?.act.gestures?.[0]?.name).toBe('pat');
  });

  it('#977: a click on a reply picks it at once, guard or not; a number key waits out the guard like any press', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    t.runner.advance();
    expect(t.runner.choose(1)).toBe(true); // the mouse on a reply the player can see
    expect(t.memory.reply('meet-test', 'why')).toBe('pat');
    const u = rig();
    u.runner.queue('meet-test');
    u.runner.update(0);
    settle(u.runner);
    u.runner.advance();
    u.runner.advance();
    u.runner.chooseByKey(0);
    expect(u.memory.reply('meet-test', 'why')).toBeUndefined();
    u.runner.update(SCENE_TIMING.replyGuard);
    expect(u.runner.chooseByKey(0)).toBe(true);
    expect(u.memory.reply('meet-test', 'why')).toBe('ask');
    expect(u.runner.chooseByKey(0)).toBe(false); // the reply is over: no reply to pick
  });

  it("a later scene plays the reply's later line, or nothing when no reply was picked", () => {
    const t = rig();
    t.memory.recordReply('meet-test', 'why', 'pat');
    t.runner.queue('later-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    expect(line(t.runner)).toBe('You patted my arm.');
    const u = rig();
    u.runner.queue('later-test');
    u.runner.update(0);
    settle(u.runner);
    u.runner.advance();
    expect(line(u.runner)).toBe('Bye.');
  });

  it('skip: ends at once, counts as played, nothing picked, nothing more said, and the camera and HUD go back', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    t.runner.advance(); // at the reply
    expect(t.runner.skip()).toBe(true);
    expect(t.runner.playing).toBe(false);
    expect(t.runner.view.kind).toBe('none');
    expect(t.log).toEqual(['start meet-test', 'stop', 'end meet-test skipped']);
    expect(t.memory.hasPlayed('meet-test')).toBe(true);
    expect(t.memory.pending()).toEqual([]);
    expect(t.memory.reply('meet-test', 'why')).toBeUndefined();
    expect(t.runner.skip()).toBe(false);
    // and a later scene's callback then says nothing
    t.runner.queue('later-test');
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    expect(line(t.runner)).toBe('Bye.');
  });

  it('skip on the very first line, and on the last line, both end cleanly', () => {
    for (const steps of [0, 4]) {
      const t = rig();
      t.runner.queue('meet-test');
      t.runner.update(0);
      settle(t.runner);
      for (let i = 0; i < steps; i++) t.runner.advance();
      t.runner.skip();
      expect(t.runner.playing).toBe(false);
      expect(t.log.at(-1)).toBe('end meet-test skipped');
      expect(t.memory.hasPlayed('meet-test')).toBe(true);
    }
  });

  it('quit mid-scene: it stops (camera and HUD back) and stays queued; nothing counts as played', () => {
    const t = rig();
    t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' }, { gift: 'Seeds' });
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    t.runner.abort();
    expect(t.runner.playing).toBe(false);
    expect(t.log.at(-1)).toBe('end meet-test aborted');
    expect(t.memory.hasPlayed('meet-test')).toBe(false);
    expect(t.memory.pending()).toEqual([{ id: 'meet-test', vars: { gift: 'Seeds' } }]);
  });

  it('reload mid-scene: the saved memory brings it back, and it plays again from its first line with the same words', () => {
    const t = rig();
    t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' }, { gift: 'panes of Glass' });
    t.runner.update(0);
    settle(t.runner);
    t.runner.advance();
    t.runner.advance();
    t.runner.choose(0); // a reply picked before the reload is kept
    const saved = JSON.stringify(t.memory.snapshot()); // the page goes; only the save is left
    const back = new MemorySceneMemory();
    back.restore(JSON.parse(saved));
    const u = rig(back);
    expect(u.runner.playing).toBe(false);
    u.gate.loading = true; // the loading screen: it waits
    u.runner.update(0);
    expect(u.runner.playing).toBe(false);
    u.gate.loading = false;
    u.runner.update(0);
    expect(line(u.runner)).toBe('Five panes of Glass! Hello.');
    expect(back.reply('meet-test', 'why')).toBe('ask');
  });

  it('reload after a scene ended: it never plays again', () => {
    const t = rig();
    t.runner.queue('meet-test');
    t.runner.update(0);
    t.runner.skip();
    const back = new MemorySceneMemory();
    back.restore(JSON.parse(JSON.stringify(t.memory.snapshot())));
    const u = rig(back);
    u.runner.update(0);
    expect(u.runner.playing).toBe(false);
    expect(u.runner.queue('meet-test')).toBe(false);
  });

  it('a save from before scenes (no memory) and an unknown queued scene are both harmless', () => {
    const m = new MemorySceneMemory();
    m.restore(undefined);
    m.queue('gone-in-this-build', {});
    const t = rig(m);
    t.runner.update(0);
    expect(t.runner.playing).toBe(false);
    expect(m.pending()).toEqual([]);
  });

  it('journal replay: the reply picked the first time plays by itself, no choices shown', () => {
    const t = rig();
    t.memory.markPlayed('meet-test');
    t.memory.recordReply('meet-test', 'why', 'pat');
    expect(t.runner.replay('meet-test')).toBe(true);
    settle(t.runner);
    t.runner.advance(); // past the first line
    expect(line(t.runner)).toBe('(bloombot)'); // the shrug
    t.runner.advance();
    expect(t.runner.view.kind).toBe('act'); // straight into acting out the old pick: no choices
    expect(t.acted.at(-1)?.act.gestures?.[0].name).toBe('pat');
    t.runner.advance();
    expect(line(t.runner)).toBe('Thanks!');
    expect(t.memory.reply('meet-test', 'why')).toBe('pat');
  });

  it('journal replay from anywhere: plays with the speakers far away, but never over anything else', () => {
    const t = rig();
    t.memory.markPlayed('meet-test');
    t.gate.far = true;
    expect(t.runner.replay('meet-test')).toBe(false);
    t.gate.panel = true;
    expect(t.runner.replay('meet-test', {}, { anywhere: true })).toBe(false);
    t.gate.panel = false;
    expect(t.runner.replay('meet-test', {}, { anywhere: true })).toBe(true);
    expect(line(t.runner)).toContain('Hello');
  });

  it('journal replay of a scene skipped before its reply: the choices show and nothing is kept', () => {
    const t = rig();
    t.memory.markPlayed('meet-test');
    expect(t.runner.replay('meet-test')).toBe(true);
    settle(t.runner);
    t.runner.advance();
    t.runner.advance();
    t.runner.choose(1);
    t.runner.skip();
    expect(t.memory.reply('meet-test', 'why')).toBeUndefined();
    expect(t.memory.pending()).toEqual([]);
  });

  it('two scenes triggered together play one after the other, oldest first', () => {
    const t = rig();
    t.runner.queue('later-test');
    t.runner.queue('meet-test');
    t.runner.update(0);
    expect(t.runner.scene?.id).toBe('later-test');
    t.runner.skip();
    t.runner.update(0);
    expect(t.runner.scene?.id).toBe('meet-test');
  });
});

describe('#976 never in the middle of something: a waiting scene waits, then plays', () => {
  const CASES: [SceneBlocker, string][] = [
    ['loading', 'the loading screen'],
    ['paused', 'the menu (any pause)'],
    ['panel', 'a panel open'],
    ['modal', 'a confirm box'],
    ['building', 'building'],
    ['photo', 'photo mode'],
    ['resting', 'resting on a bench'],
    ['cinematic', 'another cinematic'],
    ['holding', 'a held dig or prune'],
    ['map', 'the map'],
    ['page', 'a journal page'],
    ['waking', "the gold Bloom Pulse still flashing as a Keeper wakes"],
    ['talking', "a Keeper's bubble"],
    ['indoors', 'inside the house'],
    ['daylight', 'daylight, for a scene that plays at dusk'],
    ['far', 'its speakers far away'],
    ['restoring', 'the ground it talks about still turning green'],
  ];
  it('every gate case is covered here', () => {
    expect(CASES.map((c) => c[0]).sort()).toEqual([...GATE_ORDER].sort());
  });
  for (const [k, what] of CASES)
    it(`${what}: waits, and starts once it is over`, () => {
      const t = rig();
      t.gate[k] = true;
      t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' });
      for (let i = 0; i < 30; i++) t.runner.update(0.1);
      expect(t.runner.playing).toBe(false);
      expect(t.runner.waitingOn).toEqual({ id: 'meet-test', blocker: k });
      expect(t.memory.pending().map((p) => p.id)).toEqual(['meet-test']);
      t.gate[k] = false;
      t.runner.update(0.1);
      expect(t.runner.playing).toBe(true);
    });
  it('the gate reports the most important thing first', () => {
    expect(sceneBlocker({})).toBeUndefined();
    expect(sceneBlocker({ far: true, building: true, paused: true })).toBe('paused');
  });
});

describe('#976 a scene after a wake waits for the Bloom Pulse, then clears its glow', () => {
  it('the pulse flashes for under two seconds; the gate waits that long and no longer', () => {
    const P = WAYMARK.pulse;
    const end = P.gather + P.waveTime;
    expect(pulseFlashing(0)).toBe(true);
    expect(pulseFlashing(end - 0.01)).toBe(true);
    expect(pulseFlashing(end + 0.01)).toBe(false);
    expect(end).toBeLessThan(2); // short: not a fixed delay
  });
  it('nothing of the pulse lingers on the spot once its wave is over, so there is no glow left to clear', () => {
    expect('linger' in WAYMARK.pulse).toBe(false);
  });
  it('the runner: a scene queued as the pulse flashes starts as soon as it is over', () => {
    const t = rig();
    let age = 0;
    t.gate.waking = pulseFlashing(age);
    t.runner.trigger({ on: 'keeper.woke', keeper: 'pylon' });
    t.runner.update(0.1);
    expect(t.runner.waitingOn?.blocker).toBe('waking');
    while (t.gate.waking) {
      age += 0.1;
      t.gate.waking = pulseFlashing(age);
      t.runner.update(0.1);
    }
    expect(t.runner.playing).toBe(true);
    expect(age).toBeLessThan(2);
  });
});

describe('#976 the scene camera', () => {
  /** Where the chase camera ends up for a shot (as CameraController.apply places it: target raised by the pivot, boom back at the pitch). */
  function cameraOf(s: ReturnType<typeof sceneShot>) {
    const yr = (s.yaw * Math.PI) / 180;
    const pr = (s.pitch * Math.PI) / 180;
    const t = { x: s.x, y: s.y + SHOT.pivot, z: s.z };
    const c = { x: t.x + s.boom * Math.cos(pr) * Math.sin(yr), y: t.y + s.boom * Math.sin(pr), z: t.z + s.boom * Math.cos(pr) * Math.cos(yr) };
    return { t, c };
  }
  /** A point on screen, as fractions of the screen across and down (0..1 is on screen). */
  function project(s: ReturnType<typeof sceneShot>, aspect: number, p: { x: number; y: number; z: number }) {
    const { t, c } = cameraOf(s);
    const f = { x: t.x - c.x, y: t.y - c.y, z: t.z - c.z };
    const fl = Math.hypot(f.x, f.y, f.z);
    f.x /= fl;
    f.y /= fl;
    f.z /= fl;
    // right = f × up(0,1,0), up = right × f
    const r = { x: -f.z, y: 0, z: f.x };
    const rl = Math.hypot(r.x, r.z);
    r.x /= rl;
    r.z /= rl;
    const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
    const v = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z };
    const depth = v.x * f.x + v.y * f.y + v.z * f.z;
    const T = Math.tan((SHOT.fov * Math.PI) / 360);
    const nx = (v.x * r.x + v.y * r.y + v.z * r.z) / depth / (T * aspect);
    const ny = (v.x * u.x + v.y * u.y + v.z * u.z) / depth / T;
    return { across: (1 + nx) / 2, down: (1 - ny) / 2, depth };
  }
  const HEIGHTS = [0.9, 1.3];
  const SCREENS = [
    { name: '16:9', aspect: 16 / 9, band: { top: 0.125, bottom: 0.62 } },
    { name: '16:10', aspect: 16 / 10, band: { top: 0.125, bottom: 0.6 } },
    { name: 'the Steam Deck at 150%', aspect: 16 / 10, band: { top: 0.125, bottom: 0.5 } },
    { name: '4:3', aspect: 4 / 3, band: { top: 0.125, bottom: 0.6 } },
  ];
  it('both speakers stand between the top bar and the box, wholly on screen, at 16:9, 16:10 and the Steam Deck', () => {
    for (const sc of SCREENS) {
      for (const [bot, keeper] of [
        [{ x: 10, z: -2 }, { x: 10.5, z: -3.5 }],
        [{ x: 0, z: 0 }, { x: 4, z: 0 }],
        [{ x: 3, z: 3 }, { x: 3, z: 3 }],
      ]) {
        const s = sceneShot([bot, keeper], { heading: 45, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
        [bot, keeper].forEach((p, i) => {
          const feet = project(s, sc.aspect, { x: p.x, y: 0, z: p.z });
          const head = project(s, sc.aspect, { x: p.x, y: HEIGHTS[i], z: p.z });
          const at = `${sc.name}, speaker ${i} at ${p.x},${p.z}`;
          expect(feet.depth, at).toBeGreaterThan(0.5);
          expect(feet.down, at).toBeLessThanOrEqual(sc.band.bottom + 1e-3);
          expect(head.down, at).toBeGreaterThanOrEqual(sc.band.top - 1e-3);
          expect(feet.across, at).toBeGreaterThan(0);
          expect(feet.across, at).toBeLessThan(1);
        });
      }
    }
  });
  it('#981: a Keeper up a ramp or a step from Bloombot (its feet higher) still stands wholly between the bar and the box', () => {
    for (const sc of SCREENS) {
      for (const up of [0.5, 0.8, -0.5]) {
        const bot = { x: 0, z: 0 };
        const keeper = { x: 1, z: 0.2, y: up };
        const s = sceneShot([bot, keeper], { heading: 45, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
        [
          { p: bot, y: 0, h: HEIGHTS[0] },
          { p: keeper, y: up, h: HEIGHTS[1] },
        ].forEach(({ p, y, h }, i) => {
          const at = `${sc.name}, speaker ${i}, the Keeper ${up} up`;
          expect(project(s, sc.aspect, { x: p.x, y, z: p.z }).down, at).toBeLessThanOrEqual(sc.band.bottom + 1e-3);
          expect(project(s, sc.aspect, { x: p.x, y: y + h, z: p.z }).down, at).toBeGreaterThanOrEqual(sc.band.top - 1e-3);
        });
      }
    }
  });
  it("#981: a landmark looked at up its height (the Clock Tower's face) is kept in the frame when a clear angle shows it", () => {
    const sc = SCREENS[0];
    const bot = { x: 0, z: 0 };
    const keeper = { x: 1.6, z: 0.4 };
    const inFrame = (s: ReturnType<typeof sceneShot>, l: { x: number; y: number; z: number }) => {
      const p = project(s, sc.aspect, l);
      return p.depth > 0.5 && p.across > SHOT.lookMargin && p.across < 1 - SHOT.lookMargin && p.down > sc.band.top && p.down < sc.band.bottom;
    };
    // the same shot as before where that already showed it; another clear angle where it did not but one can
    let turned = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const look = { x: 0.8 + Math.sin(a) * 3.5, z: 0.2 + Math.cos(a) * 3.5, y: 2.6 };
      const flat = sceneShot([bot, keeper], { look: { x: look.x, z: look.z }, heading: 200, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
      const up = sceneShot([bot, keeper], { look, heading: 200, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
      if (inFrame(flat, look)) expect(up.yaw, String(i)).toBeCloseTo(flat.yaw, 6);
      else if (inFrame(up, look)) turned++;
    }
    expect(turned).toBeGreaterThan(0);
  });
  it('#981: a tall landmark close by (the Elder Tree) is never fitted in at the cost of the Keeper: it stays big enough to read', () => {
    for (const sc of SCREENS) {
      const bot = { x: 0, z: 0 };
      const keeper = { x: 1.6, z: 0.4 };
      const band = sc.band.bottom - sc.band.top;
      const tall = (s: ReturnType<typeof sceneShot>) =>
        project(s, sc.aspect, { x: keeper.x, y: 0, z: keeper.z }).down - project(s, sc.aspect, { x: keeper.x, y: HEIGHTS[1], z: keeper.z }).down;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        // a canopy far up, close by: fitting it in would stand the camera right back
        const look = { x: 0.8 + Math.sin(a) * 3, z: 0.2 + Math.cos(a) * 3, y: 4 };
        const s = sceneShot([bot, keeper], { look, heading: 200, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
        expect(tall(s), `${sc.name} ${i}`).toBeGreaterThan(0.3 * band);
      }
    }
  });
  it('#981: a tall landmark no angle can fit whole (the Great Greenhouse up on its plinth) is put where it nearly fits', () => {
    const sc = SCREENS[0];
    // side by side east to west; the landmark up to the north-east, its look point too high for any angle's band; a
    // wall along the south-east takes away the angles from that side
    const bot = { x: 0, z: 0 };
    const keeper = { x: -1.8, z: 0 };
    const look = { x: 5.5, z: -7, y: 4 };
    const solid = (x: number, z: number) => (x > 1.5 && z > 1 ? 9 : -Infinity);
    const s = sceneShot([bot, keeper], { look, heading: 0, aspect: sc.aspect, heights: HEIGHTS, band: sc.band, solid });
    const p = project(s, sc.aspect, look);
    expect(p.depth).toBeGreaterThan(0.5);
    expect(p.across).toBeGreaterThan(SHOT.lookMargin);
    expect(p.across).toBeLessThan(1 - SHOT.lookMargin);
  });
  it('#981: a prop between the speakers and the camera, filling the middle of the frame (a mossy pillar), turns the shot', () => {
    const sc = SCREENS[0];
    const bot = { x: 0, z: 0 };
    const keeper = { x: 3, z: 0 };
    const free = sceneShot([bot, keeper], { heading: 0, aspect: sc.aspect, heights: HEIGHTS, band: sc.band, solid: () => -Infinity, blocked: () => false });
    const { c } = cameraOf(free);
    // a pillar taller than Bloombot a third of the way from the camera to the middle of them, clear of their own looks
    const px = c.x + (1.5 - c.x) * 0.35;
    const pz = c.z + (0 - c.z) * 0.35;
    const blocked = (x: number, y: number, z: number) => Math.hypot(x - px, z - pz) < 0.2 && y < 1.5;
    const s = sceneShot([bot, keeper], { heading: 0, aspect: sc.aspect, heights: HEIGHTS, band: sc.band, solid: () => -Infinity, blocked });
    expect(s.yaw).not.toBeCloseTo(free.yaw, 3);
  });
  it('#981: a landmark kept in frame is seen, not hidden: an angle with a wall between the camera and it is passed over', () => {
    const sc = SCREENS[0];
    const bot = { x: 0, z: 0 };
    const keeper = { x: 1.6, z: 0.4 };
    const look = { x: 0.8, z: -5, y: 2.6 };
    const open = sceneShot([bot, keeper], { look, heading: 200, aspect: sc.aspect, heights: HEIGHTS, band: sc.band, solid: () => -Infinity });
    expect(project(open, sc.aspect, look).depth).toBeGreaterThan(0.5);
    // a tall wall across the line from that camera to the landmark, half way along (not over the speakers)
    const yr = (open.yaw * Math.PI) / 180;
    const pr = (open.pitch * Math.PI) / 180;
    const cx = open.x + open.boom * Math.cos(pr) * Math.sin(yr);
    const cz = open.z + open.boom * Math.cos(pr) * Math.cos(yr);
    const wx = cx + (look.x - cx) * 0.5;
    const wz = cz + (look.z - cz) * 0.5;
    const wall = (x: number, z: number) => (Math.hypot(x - wx, z - wz) < 0.9 ? 30 : -Infinity);
    const s = sceneShot([bot, keeper], { look, heading: 200, aspect: sc.aspect, heights: HEIGHTS, band: sc.band, solid: wall });
    expect(s.yaw).not.toBeCloseTo(open.yaw, 3);
  });
  it('a two-shot: a Keeper beside Bloombot fills most of the room above the box (its face readable)', () => {
    for (const sc of SCREENS) {
      const bot = { x: 10, z: -2 };
      const keeper = { x: 10.5, z: -3.5 };
      const s = sceneShot([bot, keeper], { heading: 45, aspect: sc.aspect, heights: HEIGHTS, band: sc.band });
      const tall = project(s, sc.aspect, { x: keeper.x, y: 0, z: keeper.z }).down - project(s, sc.aspect, { x: keeper.x, y: HEIGHTS[1], z: keeper.z }).down;
      // the Keeper is at least 60% of the band's height (it was about a fifth before: a tenth of the screen)
      expect(tall, sc.name).toBeGreaterThan(0.6 * (sc.band.bottom - sc.band.top));
      // and the camera is near, about eye height: not up and away
      expect(s.dist, sc.name).toBeLessThan(4.5);
      expect(s.height, sc.name).toBeLessThan(1.6);
      // never steeply down on them: the horizon, and the landmark behind them, stay in the picture
      expect(s.pitch, sc.name).toBeLessThanOrEqual(16);
      expect(Math.atan(Math.tan((SHOT.fov * Math.PI) / 360) * (1 - 2 * sc.band.top)) * (180 / Math.PI), sc.name).toBeGreaterThan(s.pitch);
    }
  });
  it('a wall or a building where the camera would stand: it takes another angle with a clear view of both', () => {
    const bot = { x: 10, z: -2 };
    const keeper = { x: 12, z: -2 };
    const look = { x: 11, z: -20 }; // the landmark north: the camera wants the south side
    const free = sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS });
    expect(cameraOf(free).c.z).toBeGreaterThan(-2);
    // a house along the whole south side, a step away from them
    const solid = (_x: number, z: number) => (z > -0.6 ? 3 : -Infinity);
    const s = sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS, solid });
    const { c } = cameraOf(s);
    expect(solid(c.x, c.z)).toBe(-Infinity); // not inside the house
    expect(c.z).toBeLessThan(-0.6);
    [bot, keeper].forEach((p, i) => {
      const head = project(s, 16 / 9, { x: p.x, y: HEIGHTS[i], z: p.z });
      expect(head.depth).toBeGreaterThan(0.5);
      expect(head.across).toBeGreaterThan(0);
      expect(head.across).toBeLessThan(1);
    });
  });
  it('#981: a prop between the camera and a speaker (a planter in front of the Keeper) turns the shot aside', () => {
    const bot = { x: 10, z: -2 };
    const keeper = { x: 12, z: -2 };
    const look = { x: 11, z: -20 };
    const free = sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS });
    const fc = cameraOf(free).c;
    // a waist-high planter on the line from that camera to the Keeper, a little in front of the Keeper
    const px = keeper.x + (fc.x - keeper.x) * 0.25;
    const pz = keeper.z + (fc.z - keeper.z) * 0.25;
    const planter = (x: number, y: number, z: number) => Math.abs(x - px) < 0.4 && Math.abs(z - pz) < 0.4 && y < 0.8;
    const s = sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS, blocked: planter });
    expect(s.yaw).not.toBeCloseTo(free.yaw, 1);
    const { c } = cameraOf(s);
    // nothing of the planter on the way to either speaker's middle or head
    [bot, keeper].forEach((p, i) => {
      for (const f of [0.5, 0.95])
        for (let t = 0; t < 0.9; t += 0.02) {
          const y = c.y + (HEIGHTS[i] * f - c.y) * t;
          expect(planter(c.x + (p.x - c.x) * t, y, c.z + (p.z - c.z) * t)).toBe(false);
        }
    });
    // and nothing in the way: the same shot as with no planter
    expect(sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS, blocked: () => false }).yaw).toBe(free.yaw);
  });
  it('a landmark ends up behind the speakers, and the camera sits on Bloombot side', () => {
    const bot = { x: 10, z: -2 };
    const keeper = { x: 12, z: -2 };
    const look = { x: 11, z: -20 }; // far north
    const s = sceneShot([bot, keeper], { look, heading: 200, aspect: 16 / 9, heights: HEIGHTS });
    const { c } = cameraOf(s);
    expect(c.z).toBeGreaterThan(-2); // camera south, looking north toward the mast
    expect(Math.hypot(c.x - bot.x, c.z - bot.z)).toBeLessThan(Math.hypot(c.x - keeper.x, c.z - keeper.z));
    // the landmark is ahead of the camera, past them
    expect(project(s, 16 / 9, { x: look.x, y: 0, z: look.z }).depth).toBeGreaterThan(project(s, 16 / 9, { x: keeper.x, y: 0, z: keeper.z }).depth);
  });
  it('turns the short way round', () => {
    expect(nearestTurn(710, 0)).toBe(720);
    expect(nearestTurn(-170, 170)).toBe(-190);
    const s = sceneShot([{ x: 0, z: 0 }, { x: 2, z: 0 }], { heading: 1080, aspect: 1.6 });
    expect(Math.abs(s.yaw - 1080)).toBeLessThanOrEqual(180);
  });
  it('keeps to the camera zoom range', () => {
    const s = sceneShot([{ x: 0, z: 0 }, { x: 30, z: 0 }], { heading: 0, aspect: 1.6, minZoom: 2, maxZoom: 4.3 });
    expect(s.zoom).toBeGreaterThanOrEqual(2);
    expect(s.zoom).toBeLessThanOrEqual(4.3);
  });
});

describe('#976 the scene data', () => {
  const keepers = new Set(KEEPERS.map((k) => k.id));
  const known = new Set([...Object.keys(ACTION), 'gift']);
  it('every scene is well formed: ids, speakers, replies, gestures, chirps, words to fill in', () => {
    const ids = new Set<string>();
    for (const s of SCENES) {
      expect(ids.has(s.id), s.id).toBe(false);
      ids.add(s.id);
      const steps = new Set<string>();
      const acts: Act[] = [];
      const texts: string[] = [];
      // #982: `guide` stands for the scene's guide Keeper (a scene with a guide list)
      for (const a of s.frame.actors) expect(a === 'bloombot' || keepers.has(a) || (a === 'guide' && !!s.guide), a).toBe(true);
      for (const st of s.steps) {
        expect(steps.has(st.id), `${s.id}/${st.id}`).toBe(false);
        steps.add(st.id);
        if (st.kind === 'say') {
          expect(st.speaker === 'maker' || keepers.has(st.speaker)).toBe(true);
          texts.push(st.text);
          if (st.act) acts.push(st.act);
        }
        if (st.kind === 'act') acts.push(st.act);
        if (st.kind === 'reply') {
          expect(st.choices.length).toBeGreaterThanOrEqual(2);
          expect(st.choices.length).toBeLessThanOrEqual(3);
          for (const c of st.choices) {
            acts.push(c.act);
            texts.push(c.label, ...c.answer.map((a) => a.text));
            if (c.later) texts.push(c.later.text);
            expect(c.later, `${s.id}: every reply has a later line`).toBeDefined();
          }
        }
      }
      for (const a of acts) {
        if (a.chirp) expect(CHIRPS).toContain(a.chirp);
        for (const g of a.gestures ?? []) expect(GESTURES).toContain(g.name);
      }
      for (const t of texts) for (const m of t.matchAll(/\{(\w+)\}/g)) expect(known.has(m[1]), `${s.id}: {${m[1]}}`).toBe(true);
    }
  });
  it("Meeting Pylon is the script's scene 7, word for word (spot checks), with its three replies", () => {
    expect(MEET_PYLON.num).toBe('7');
    const say = MEET_PYLON.steps.filter((s) => s.kind === 'say');
    expect(say[0].kind === 'say' && say[0].text).toMatch(/^Signal! Signal! Five \{gift\}, for me\?/);
    const reply = MEET_PYLON.steps.find((s) => s.kind === 'reply');
    expect(reply?.kind === 'reply' && reply.choices.map((c) => c.label)).toEqual(['Ask why', "Pat Pylon's arm", 'Listen to the street']);
  });
  it('{gift} reads as the counted plural', () => {
    expect(giftWords('scrap')).toBe('pieces of Scrap');
    expect(giftWords('biomass')).toBe('bunches of Greens');
    expect(giftWords('apple', 'Apple')).toBe('Apple');
  });
});

describe('#976 a Keeper waking sets its meeting scene off', () => {
  it('Pylon woken with Scrap: keeper.woke names the gift, and the meeting scene queues with "pieces of Scrap"', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    sim.state.salvage!.abilities.push('prune');
    hedgeReady(sim);
    sim.areas.clear('park', true);
    sim.gates.open('g-mastRow');
    sim.bot = { roofId: GROUND, x: 10.5, z: -2.5 };
    const t = rig(new MemorySceneMemory(), [...SCENES]);
    sim.bus.on('keeper.woke', (e) => t.runner.trigger({ on: 'keeper.woke', keeper: e.keeperId }, { gift: giftWords(e.gift) }));
    sim.keepers.pulse('pylon');
    sim.inventory.add('scrap', 7);
    expect(sim.keepers.interact('pylon')).toBe('woke');
    expect(t.memory.pending()).toEqual([{ id: 'meet-pylon', vars: { gift: 'pieces of Scrap' } }]);
    t.runner.update(0);
    expect(line(t.runner)).toMatch(/^Signal! Signal! Five pieces of Scrap, for me\?/);
  });
});
