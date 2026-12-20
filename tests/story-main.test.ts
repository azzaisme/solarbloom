// #982: the main story's scenes (data/scenesMain) and the five small additions to the scene system they need: the
// maker's words as his page, the guide Keeper who walks up to the fountain, a camera shot per beat, Bloombot's moves,
// and Keepers standing round the fountain.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { KEEPERS } from '../src/data/oldcity';
import { PAGES } from '../src/data/journal';
import { PATCH_GABLE, SCENES } from '../src/data/scenes';
import { BASIN, BRIDGE, BRIDGE_GATE, BROKEN_BRIDGE, FOG_BASIN_FILLS, FOG_DRY_BASIN, GARDEN_CLIMBS, LIGHT_ON_ROOFS, MAIN_SCENE_HINTS, MAIN_SCENES, MAIN_SPOTS, PARK_LAMPS, PUMP_TURNS, RING1_KEEPERS, THE_DRAWING } from '../src/data/scenesMain';
import { PARK_LAYOUT } from '../src/data/city';
import { STORY_SCENES } from '../src/data/storyScenes';
import { Sim } from '../src/gameplay/Sim';
import { Walker } from '../src/gameplay/Walker';
import { MAINLAND } from '../src/data/mainland';
import { brokenCells } from '../src/core/Mainland';
import { newGarden } from '../src/app/NewGarden';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { rampAt } from '../src/core/Height';
import { EAST } from '../src/core/IslandRiver';
import { PARK_LAMP_CELLS } from '../src/gameplay/ParkLamps';
import { SaveService } from '../src/app/SaveService';
import { POWER } from '../src/data/power';
import type { MachineData } from '../src/core/types';
import { castScene, MemorySceneMemory, QuietPerformer, SCENE_TIMING, SceneRunner, type SceneRunnerHost } from '../src/story/SceneRunner';
import { FOUNTAIN, FOUNTAIN_MID, gatherSpots, nearBy, PARK_WAYS, pickGuide, RING_RADIUS } from '../src/story/SceneCast';
import { fogPath } from '../src/rendering/BasinFog';
import { BASIN_WATER, basinFloorCells } from '../src/rendering/BasinWater';
import { REGIONS } from '../src/data/oldcity';
import { GESTURES, GUIDE, MOVES, type Act, type ActorId, type BeatShot, type SceneDef } from '../src/story/SceneTypes';
import { STORY_MOVES, StoryMoves, stepToward, visitFrom, type StoryMoveBot } from '../src/app/StoryMoves';
import { StoryPerformer } from '../src/app/StoryPerformer';
import { pagePicture } from '../src/ui/pagePictures';
import { MAKER_WORKSHOP, workshopWindow } from '../src/data/makerWorkshop';
import type { StoryActors } from '../src/app/StoryActors';

const SCRIPT = readFileSync(new URL('../docs/story/script.md', import.meta.url), 'utf8');

/** A runner over some scenes with a memory, a quiet performer, and a log of what it asked the game for. */
function rig(scenes: readonly SceneDef[], cast?: (s: SceneDef) => Record<string, string>, more: Partial<SceneRunnerHost> = {}) {
  const memory = new MemorySceneMemory();
  const log: string[] = [];
  const shots: (BeatShot | undefined)[] = [];
  const acted: { actor: ActorId; act: Act }[] = [];
  const quiet = new QuietPerformer();
  const host: SceneRunnerHost = {
    memory,
    performer: {
      perform: (a, act) => {
        acted.push({ actor: a, act });
        return quiet.perform(a, act);
      },
    },
    fill: (t, v) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m),
    textSpeed: () => 0,
    reducedMotion: () => true,
    blocker: () => undefined,
    onStart: (s) => log.push(`start ${s.id} [${s.frame.actors.join(',')}]`),
    onEnd: (s, how, _v, replay) => log.push(`end ${s.id} ${how}${replay ? ' replay' : ''}`),
    onShot: (shot) => shots.push(shot),
    onCue: (cue, _s, replay) => log.push(`cue ${cue}${replay ? ' replay' : ''}`),
    cast,
    ...more,
  };
  return { runner: new SceneRunner(scenes, host), memory, log, shots, acted };
}

/** Plays the scene now playing to its end, pressing on through every beat; returns what was said, in order. */
function playThrough(r: SceneRunner): string[] {
  const said: string[] = [];
  r.update(SCENE_TIMING.startGuard + 0.01);
  for (let i = 0; i < 200 && r.playing; i++) {
    const v = r.view;
    if (v.kind === 'line') said.push(`${v.speaker}: ${v.text}`);
    if (v.kind === 'reply') r.update(SCENE_TIMING.replyGuard);
    r.advance();
  }
  return said;
}

describe('#982 his page and #981 paged lines', () => {
  it('a long line is read in pages, but his page is never split: the whole of it shows at once', () => {
    // a box that holds only a few words: every line splits into pages of three words
    const pages = (t: string) => {
      const w = t.split(' ');
      const out: string[] = [];
      for (let i = 0; i < w.length; i += 3) out.push(w.slice(i, i + 3).join(' '));
      return out;
    };
    const { runner } = rig([THE_DRAWING], undefined, { pages });
    runner.queue('the-drawing');
    runner.update(SCENE_TIMING.startGuard + 0.01);
    for (let i = 0; i < 20 && runner.view.kind !== 'line'; i++) runner.update(1);
    const v = runner.view;
    expect(v.kind).toBe('line');
    if (v.kind !== 'line') return;
    expect(v.speaker).toBe('maker');
    expect(v.text).toBe("Bloombot, the last robot I'll ever build. Small enough to fit in the boat, and a very good listener.");
    expect(v.more).toBeFalsy();
  });
});

describe('#982 the guide: the first ring 1 Keeper Bloombot woke', () => {
  it('picks the awake Keeper whose meeting played first; one met before scenes comes after, in the list order', () => {
    const awake = new Set(['tally', 'moss', 'tide']);
    expect(pickGuide(RING1_KEEPERS, (id) => awake.has(id), ['meet-moss', 'meet-tally'])).toBe('moss');
    expect(pickGuide(RING1_KEEPERS, (id) => awake.has(id), ['intro-panels', 'meet-tide'])).toBe('tide');
    // an older save: no meetings played, so the list's own order
    expect(pickGuide(RING1_KEEPERS, (id) => awake.has(id), [])).toBe('tally');
    expect(pickGuide(RING1_KEEPERS, () => false, [])).toBeUndefined();
  });

  it("castScene puts the guide in the frame and the speakers, and keeps only the guide's own lines", () => {
    const s = castScene(PUMP_TURNS, { guide: 'tide' });
    expect(s.frame.actors).toEqual(['bloombot', 'tide']);
    const says = s.steps.filter((st) => st.kind === 'say');
    expect(says.map((st) => st.kind === 'say' && st.speaker)).toEqual(['tide', 'tide']);
    expect(says.every((st) => st.for === 'tide')).toBe(true);
    // Bloombot's own beats stay for every guide
    expect(s.steps.filter((st) => st.kind === 'act')).toHaveLength(PUMP_TURNS.steps.filter((st) => st.kind === 'act').length);
    // no guide awake (never in play, but safe): the Keeper lines drop out and the frame is Bloombot alone
    const none = castScene(PUMP_TURNS, {});
    expect(none.frame.actors).toEqual(['bloombot']);
    expect(none.steps.some((st) => st.kind === 'say')).toBe(false);
  });

  it('a scene with no guide and no per-Keeper lines comes back untouched (Meeting Pylon plays as before)', () => {
    const pylon = SCENES.find((s) => s.id === 'meet-pylon')!;
    expect(castScene(pylon, { guide: 'tide', gift: 'Seeds' })).toBe(pylon);
  });

  it('the runner picks the guide when the scene triggers, keeps it with the scene (so a reload keeps it), and plays only its lines', () => {
    const t = rig([PUMP_TURNS], () => ({ guide: 'moss' }));
    expect(t.runner.trigger({ on: 'fountain.step', step: 2 })).toEqual(['pump-turns']);
    expect(t.memory.pending()).toEqual([{ id: 'pump-turns', vars: { guide: 'moss' } }]);
    t.runner.update(0);
    expect(t.log[0]).toBe('start pump-turns [bloombot,moss]');
    const said = playThrough(t.runner);
    expect(said).toEqual([
      "moss: Oh! You're up in the air. Mind yourself.",
      "moss: There's a big round basin past the canal, the water channel south-east of here... the city kept its water in it. The fog's worst there. Nobody goes in. I wouldn't. But you might... and there's a Keeper asleep on the edge, I think, who'd be glad of the company.",
    ]);
    expect(t.memory.hasPlayed('pump-turns')).toBe(true);
  });

  it('every ring 1 Keeper has both of their lines in each guide scene', () => {
    for (const s of MAIN_SCENES.filter((x) => x.guide)) {
      for (const k of s.guide!) {
        const lines = s.steps.filter((st) => st.kind === 'say' && st.for === k);
        expect(lines.length, `${s.id} / ${k}`).toBeGreaterThan(0);
        expect(lines.every((st) => st.kind === 'say' && st.speaker === k)).toBe(true);
      }
    }
  });
});

describe('#982 Keepers come to the fountain', () => {
  const regionOf = (id: string) => KEEPERS.find((k) => k.id === id)!.region;
  const home = (id: string) => KEEPERS.find((k) => k.id === id)!;

  it('the guide walks in through the gap on its own side and stands beside the fountain, facing it', () => {
    for (const k of RING1_KEEPERS) {
      const [sp] = gatherSpots('walkUp', [k], regionOf, home);
      const way = PARK_WAYS[regionOf(k)];
      expect(sp).toEqual({ id: k, stand: way.stand, from: way.gap });
      // two cells off the rim, never on the fountain
      const d = Math.hypot(sp.stand.x + 0.5 - FOUNTAIN_MID.x, sp.stand.z + 0.5 - FOUNTAIN_MID.z);
      expect(d).toBeGreaterThan(1.5);
      expect(d).toBeLessThan(4);
    }
  });

  it('the ring: all ten Keepers round the fountain, each on its own cell, none on the fountain, all within reach of the camera', () => {
    const ids = KEEPERS.map((k) => k.id);
    const spots = gatherSpots('ring', ids, regionOf, home);
    expect(spots.map((s) => s.id).sort()).toEqual([...ids].sort());
    const cells = new Set(spots.map((s) => `${s.stand.x},${s.stand.z}`));
    expect(cells.size).toBe(ids.length);
    for (const s of spots) {
      const onFountain = s.stand.x >= FOUNTAIN.x && s.stand.x < FOUNTAIN.x + FOUNTAIN.size && s.stand.z >= FOUNTAIN.z && s.stand.z < FOUNTAIN.z + FOUNTAIN.size;
      expect(onFountain, s.id).toBe(false);
      expect(Math.hypot(s.stand.x + 0.5 - FOUNTAIN_MID.x, s.stand.z + 0.5 - FOUNTAIN_MID.z)).toBeLessThanOrEqual(RING_RADIUS + 1);
    }
  });

  it('KeeperSystem: a visiting Keeper is put at its gap, walks to its spot, waits there, then walks back out and is home', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.keepers.pylon = { step: 'request1' };
    sim.bot = { roofId: GROUND, x: 8.5, z: 6.5 };
    const way = PARK_WAYS.mastRow;
    sim.keepers.visit('pylon', way.stand, way.gap, way.gap);
    expect(sim.keepers.visiting('pylon')).toBe(true);
    expect(sim.keepers.pose('pylon')).toMatchObject({ x: way.gap.x + 0.5, z: way.gap.z + 0.5 });
    expect(sim.keepers.arrived('pylon')).toBe(false);
    for (let i = 0; i < 400 && !sim.keepers.arrived('pylon'); i++) sim.keepers.tick(0.05);
    expect(sim.keepers.arrived('pylon')).toBe(true);
    expect(sim.keepers.pose('pylon')).toMatchObject({ x: way.stand.x + 0.5, z: way.stand.z + 0.5, doing: 'home' });
    // it stays while the scene waits
    sim.keepers.tick(5);
    expect(sim.keepers.arrived('pylon')).toBe(true);
    sim.keepers.leave('pylon');
    for (let i = 0; i < 400 && sim.keepers.visiting('pylon'); i++) sim.keepers.tick(0.05);
    expect(sim.keepers.visiting('pylon')).toBe(false);
    const d = KEEPERS.find((k) => k.id === 'pylon')!;
    expect(sim.keepers.pose('pylon')).toMatchObject({ x: d.x + 0.5, z: d.z + 0.5 });
  });

  it('a sleeping Keeper is never sent to the fountain', () => {
    const sim = new Sim(createInitialState(7));
    sim.keepers.visit('tally', PARK_WAYS.oldMarket.stand, PARK_WAYS.oldMarket.gap, PARK_WAYS.oldMarket.gap);
    expect(sim.keepers.visiting('tally')).toBe(false);
  });
});

describe('#982 a camera shot for one beat', () => {
  it('a beat with a shot asks for it as it starts; the next beat without one goes back to the frame', () => {
    const s: SceneDef = {
      id: 'shots',
      num: 't',
      title: 'Shots',
      trigger: { on: 'manual' },
      frame: { actors: ['bloombot'] },
      steps: [
        { kind: 'act', id: 'a', actor: 'bloombot', act: { chirp: 'hello' } },
        { kind: 'act', id: 'b', actor: 'bloombot', act: { chirp: 'coo' }, shot: { look: { x: 56, z: 48 }, wide: true } },
        { kind: 'say', id: 'c', speaker: 'maker', text: 'Hello.' },
      ],
    };
    const t = rig([s]);
    t.runner.queue('shots');
    t.runner.update(0);
    playThrough(t.runner);
    expect(t.shots).toEqual([undefined, { look: { x: 56, z: 48 }, wide: true }, undefined]);
  });

  it('#981: a spoken line can carry a shot too (the Rooftop Core behind Gable), and the next beat goes back to the frame', () => {
    const s: SceneDef = {
      id: 'say-shot',
      num: 't',
      title: 'Say shot',
      trigger: { on: 'manual' },
      frame: { actors: ['bloombot'] },
      steps: [
        { kind: 'say', id: 'a', speaker: 'maker', text: 'Look over there.', shot: { look: { spot: 'landmark' } } },
        { kind: 'say', id: 'b', speaker: 'maker', text: 'Hello.' },
      ],
    };
    const t = rig([s]);
    t.runner.queue('say-shot');
    t.runner.update(0);
    playThrough(t.runner);
    expect(t.shots).toEqual([{ look: { spot: 'landmark' } }, undefined]);
    // Gable's core line asks for it
    const core = PATCH_GABLE.steps.find((st) => st.id === 'core');
    expect(core?.kind === 'say' && core.shot).toEqual({ look: { spot: 'landmark' } });
  });

  it('a beat that shows a place (wide or alone) tells the box to step out of the way; other acts keep the last line', () => {
    const s: SceneDef = {
      id: 'place',
      num: 't',
      title: 'Place',
      trigger: { on: 'manual' },
      frame: { actors: ['bloombot'] },
      steps: [
        { kind: 'act', id: 'a', actor: 'bloombot', act: { chirp: 'hello' }, shot: { look: { x: 1, z: 1 } } },
        { kind: 'act', id: 'b', actor: 'bloombot', act: { chirp: 'coo' }, shot: { look: { x: 56, z: 48 }, wide: true } },
      ],
    };
    const t = rig([s]);
    t.runner.queue('place');
    t.runner.update(0);
    expect(t.runner.view).toEqual({ kind: 'act', actor: 'bloombot' });
    t.runner.update(SCENE_TIMING.shotMin + 0.1);
    expect(t.runner.view).toEqual({ kind: 'act', actor: 'bloombot', place: true });
  });

  it('a beat with a shot holds it long enough for the camera to get there (or as long as the beat says)', () => {
    const s: SceneDef = {
      id: 'hold',
      num: 't',
      title: 'Hold',
      trigger: { on: 'manual' },
      frame: { actors: ['bloombot'] },
      steps: [
        { kind: 'act', id: 'a', actor: 'bloombot', act: { gestures: [{ name: 'look', at: { x: 56, z: 48 } }] }, shot: { look: { x: 56, z: 48 } } },
        { kind: 'act', id: 'b', actor: 'bloombot', act: { gestures: [{ name: 'look', at: { x: 56, z: 48 } }] }, shot: { look: { x: 56, z: 48 }, seconds: 6 } },
      ],
    };
    const t = rig([s]);
    t.runner.queue('hold');
    t.runner.update(0);
    t.runner.update(SCENE_TIMING.shotMin - 0.1);
    expect(t.shots).toHaveLength(1);
    t.runner.update(0.2);
    expect(t.shots).toHaveLength(2);
    t.runner.update(5.8);
    expect(t.runner.playing).toBe(true);
    t.runner.update(0.3);
    expect(t.runner.playing).toBe(false);
  });
});

describe('#982 one scene straight after another', () => {
  const first: SceneDef = { id: 'one', num: 't1', title: 'One', trigger: { on: 'manual' }, frame: { actors: ['bloombot'] }, steps: [{ kind: 'say', id: 'a', speaker: 'maker', text: 'One.' }] };
  const second: SceneDef = { id: 'two', num: 't2', title: 'Two', trigger: { on: 'scene.ended', scene: 'one' }, frame: { actors: ['bloombot'] }, steps: [{ kind: 'say', id: 'a', speaker: 'maker', text: 'Two.' }] };

  it('plays when the first ends, or is skipped; never after a replay or a quit', () => {
    let t = rig([first, second]);
    t.runner.queue('one');
    t.runner.update(0);
    playThrough(t.runner);
    expect(t.memory.pending().map((p) => p.id)).toEqual(['two']);
    t.runner.update(0);
    expect(playThrough(t.runner)).toEqual(['maker: Two.']);

    t = rig([first, second]);
    t.runner.queue('one');
    t.runner.update(0);
    t.runner.skip();
    expect(t.memory.pending().map((p) => p.id)).toEqual(['two']);

    t = rig([first, second]);
    t.runner.queue('one');
    t.runner.update(0);
    t.runner.abort();
    expect(t.memory.pending().map((p) => p.id)).toEqual(['one']);

    t = rig([first, second]);
    expect(t.runner.replay('one')).toBe(true);
    playThrough(t.runner);
    expect(t.memory.pending()).toEqual([]);
  });
});

describe("#982 the maker's words show as his page", () => {
  it('a maker line carries its page title and page id to the box, with no manner', () => {
    const t = rig(MAIN_SCENES);
    t.runner.queue('first-page');
    t.runner.update(0);
    const v = t.runner.view;
    expect(v.kind).toBe('line');
    if (v.kind !== 'line') return;
    expect(v.speaker).toBe('maker');
    expect(v.title).toBe('Start with the park');
    expect(v.page).toBe('p-park-1');
  });

  it('every maker line that is a journal page says exactly what the page in the journal says', () => {
    let n = 0;
    for (const s of MAIN_SCENES)
      for (const st of s.steps)
        if (st.kind === 'say' && st.page) {
          n++;
          expect(st.speaker).toBe('maker');
          expect(PAGES[st.page]?.text, `${s.id}: ${st.page}`).toBe(st.text);
          expect(PAGES[st.page]?.title).toBe(st.title);
        }
    expect(n).toBeGreaterThanOrEqual(2);
  });

  it('the drawing page has his drawing', () => {
    expect(PAGES['p-park-2'].picture).toBe('drawing-of-you');
    expect(() => readFileSync(new URL('../assets/raw/story/pages/drawing-of-you.png', import.meta.url))).not.toThrow();
    // the build serves it (assets/raw is not copied: it comes in through Vite)
    expect(pagePicture('drawing-of-you')).toBeTruthy();
    expect(pagePicture('no-such-page')).toBeUndefined();
  });
});

describe("#982 Bloombot's moves", () => {
  function fakeBot(x = 9.5, z = 8.5) {
    const log: string[] = [];
    const bot: StoryMoveBot & { log: string[] } = {
      log,
      pose: { roofId: GROUND, x, z },
      riding: false,
      walking: false,
      travel: (tx, tz, style, dur, arc, _done, back) => log.push(`travel ${tx},${tz} ${style} ${dur} ${arc}${back ? ' back' : ''}`),
      goToCell: (_r, cx, cz, _f, arrive) => {
        log.push(`walk ${cx},${cz}`);
        arrive();
        return true;
      },
      faceToward: (fx, fz) => log.push(`face ${fx},${fz}`),
    };
    return bot;
  }

  it('float lifts off where it stands and drops back; hoverOut goes out over the water and back in one trip', () => {
    const b = fakeBot();
    const m = new StoryMoves(b, () => true);
    expect(m.play('float')).toBe(STORY_MOVES.float.dur);
    expect(b.log).toEqual([`travel 9,8 hover ${STORY_MOVES.float.dur} ${STORY_MOVES.float.arc}`]);
    b.log.length = 0;
    expect(m.play('hoverOut', { x: 7.5, z: 7.5 })).toBe(STORY_MOVES.hoverOut.dur * 2);
    expect(b.log).toEqual([`travel 7,7 hover ${STORY_MOVES.hoverOut.dur * 2} ${STORY_MOVES.hoverOut.arc} back`]);
  });

  it('climbPost walks up beside the post, then climbs it and comes down where it stands', () => {
    const b = fakeBot(12.5, 8.5);
    const m = new StoryMoves(b, (x, z) => !(x === 10 && z === 8));
    const secs = m.play('climbPost', { x: 10.5, z: 8.5 });
    expect(b.log[0]).toBe('walk 11,8');
    // up against the post (0.4 from its middle on Bloombot's side) and back down onto its own square
    expect(b.log.at(-1)).toBe(`travel ${10 + STORY_MOVES.climbPost.hug},8 climb ${STORY_MOVES.climbPost.dur} ${STORY_MOVES.climbPost.arc} back`);
    expect(secs).toBeCloseTo(1 / STORY_MOVES.walkSpeed + STORY_MOVES.climbPost.dur);
  });

  it('glideHop lands a little way off, or where it stands when it could not land there; walkToward stops short of what it can not stand on', () => {
    let b = fakeBot();
    new StoryMoves(b, () => true).play('glideHop', { x: 20.5, z: 8.5 });
    expect(b.log).toEqual([`travel 12,8 glide ${STORY_MOVES.glideHop.dur} ${STORY_MOVES.glideHop.arc}`]);
    b = fakeBot();
    new StoryMoves(b, () => false).play('glideHop', { x: 20.5, z: 8.5 });
    expect(b.log[0]).toMatch(/^travel 9,8 glide/);
    b = fakeBot();
    new StoryMoves(b, (x) => x <= 11).play('walkToward', { x: 20.5, z: 8.5 });
    expect(b.log[0]).toBe('walk 11,8');
    // on the island's terraces it keeps to its own level: where the straight way steps down, it walks along instead
    b = fakeBot();
    const level = (_x: number, z: number) => (z > 8 ? 2 : 3);
    new StoryMoves(b, () => true, level).play('walkToward', { x: 20.5, z: 12.5 });
    expect(b.log[0]).toBe('walk 12,8');
    // and with nowhere on its level that gets closer, it stays put
    b = fakeBot();
    new StoryMoves(b, () => true, (x, z) => (x === 9 && z === 8 ? 3 : 2)).play('walkToward', { x: 20.5, z: 12.5 });
    expect(b.log).toEqual([]);
    expect(stepToward(0, 0, 10, 0, 3)).toEqual({ x: 3, z: 0 });
  });

  it('#981: walkUp walks the way round to the open square beside a spot on its level, nearest first; beside it already, it only turns', () => {
    let b = fakeBot(9.5, 8.5);
    // the flower at 14,8; the square this side of it (13,8) is a planter: it walks round beside it
    const m = new StoryMoves(b, (x, z) => !(x === 13 && z === 8) && !(x === 14 && z === 8));
    const secs = m.play('walkUp', { x: 14.5, z: 8.5 });
    expect(b.log[0]).toMatch(/^walk 14,[79]$/); // (either side round, the same way off)
    expect(secs).toBeGreaterThan(Math.hypot(5, 1) / STORY_MOVES.walkSpeed);
    // never onto a square on another level
    b = fakeBot(9.5, 8.5);
    new StoryMoves(b, () => true, (x, z) => (x === 13 && z === 8 ? 3 : 2)).play('walkUp', { x: 14.5, z: 8.5 });
    expect(b.log[0]).not.toBe('walk 13,8');
    b = fakeBot(13.5, 8.5);
    expect(new StoryMoves(b, () => true).play('walkUp', { x: 14.5, z: 8.5 })).toBeCloseTo(0.3);
    expect(b.log).toEqual(['face 14.5,8.5']);
    expect(stepToward(0, 0, 1, 0, 3)).toEqual({ x: 1, z: 0 });
  });

  it('#981: walkUp to a square the scene names stands there, beside the spot, facing it; a blocked one falls back to the nearest', () => {
    let b = fakeBot(9.5, 8.5);
    // the cold frame at 14,8: on its far (east) side, 15,8, not the near one
    new StoryMoves(b, () => true).play('walkUp', { x: 14.5, z: 8.5 }, { x: 15.5, z: 8.5 });
    expect(b.log).toEqual(['walk 15,8', 'face 14.5,8.5']);
    // stood there already: it only turns
    b = fakeBot(15.5, 8.5);
    expect(new StoryMoves(b, () => true).play('walkUp', { x: 14.5, z: 8.5 }, { x: 15.5, z: 8.5 })).toBeCloseTo(0.3);
    expect(b.log).toEqual(['face 14.5,8.5']);
    // that square shut: the open side nearest
    b = fakeBot(9.5, 8.5);
    new StoryMoves(b, (x, z) => !(x === 15 && z === 8)).play('walkUp', { x: 14.5, z: 8.5 }, { x: 15.5, z: 8.5 });
    expect(b.log[0]).toBe('walk 13,8');
  });

  it('a move off the ground (a roof) or mid-trip does nothing', () => {
    const b = fakeBot();
    b.pose.roofId = 'r1';
    expect(new StoryMoves(b, () => true).play('float')).toBe(0);
    expect(b.log).toEqual([]);
  });

  it('the performer plays a move through the game (its chirp alongside), and every other gesture as before', () => {
    const played: string[] = [];
    const actors = { play: (cues: unknown[]) => (played.push(`cues ${cues.length}`), 0.5), begin() {}, end() {}, stop() {}, speak() {} } as unknown as StoryActors;
    const moves: string[] = [];
    const p = new StoryPerformer(actors, () => undefined, (name, at) => (moves.push(`${name} ${JSON.stringify(at)}`), 2));
    expect(p.perform('bloombot', { chirp: 'trill', gestures: [{ name: 'hoverOut', at: { x: 7, z: 7 } }] })).toBe(2);
    expect(moves).toEqual(['hoverOut {"x":7,"z":7}']);
    expect(played).toEqual(['cues 1']); // the chirp
    expect(p.perform('bloombot', { gestures: [{ name: 'nod' }] })).toBe(0.5);
    expect(moves).toHaveLength(1);
  });

  it('a scene act with a move holds only that move (its chirp and eyes play with it)', () => {
    for (const s of SCENES)
      for (const st of s.steps)
        if (st.kind === 'act' && st.act.gestures?.some((g) => MOVES.includes(g.name))) expect(st.act.gestures, `${s.id}/${st.id}`).toHaveLength(1);
    for (const m of MOVES) expect(GESTURES).toContain(m);
  });
});

describe('#982 the main scenes, from the approved script', () => {
  const said = (s: SceneDef) =>
    s.steps.flatMap((st) => (st.kind === 'say' ? [st] : st.kind === 'reply' ? st.choices.flatMap((c) => c.answer) : []));

  it('every line is the script word for word (a page read as one paragraph, as it is recorded)', () => {
    for (const s of MAIN_SCENES)
      for (const st of said(s)) {
        const words = st.text.replace(/\n\n/g, ' ');
        expect(SCRIPT.includes(words), `${s.id}/${st.id}: ${words.slice(0, 60)}`).toBe(true);
      }
  });

  it("every hint is the script's own, or the game's line it keeps (°)", () => {
    const game = readFileSync(new URL('../src/ui/words.ts', import.meta.url), 'utf8');
    for (const [id, h] of Object.entries(MAIN_SCENE_HINTS)) {
      const title = h.title.replace(/^⛲ /, '');
      expect(SCRIPT.includes(title) || game.includes(title), `${id} title`).toBe(true);
      if (h.body) expect(SCRIPT.includes(h.body) || game.includes(h.body), `${id} body`).toBe(true);
    }
  });

  it("the maker's lines carry their recording numbers (V07, V08, V31 …), each once", () => {
    const voices = MAIN_SCENES.flatMap((s) => s.steps.flatMap((st) => (st.kind === 'say' && st.speaker === 'maker' ? [st.voice] : [])));
    expect(voices.every((v) => /^V\d\d$/.test(v ?? ''))).toBe(true);
    expect(new Set(voices).size).toBe(voices.length);
    for (const v of voices) expect(SCRIPT).toContain(`**Voice: the maker** · ${v}`);
  });

  it('they play in story order: the same order as the journal lists its moments', () => {
    const order = STORY_SCENES.map((s) => s.id);
    const ids = MAIN_SCENES.map((s) => s.id);
    const at = ids.map((id) => order.indexOf(id));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('each has its script number and title, a trigger a game event sets off, and spots on the island', () => {
    for (const s of MAIN_SCENES) {
      const story = STORY_SCENES.find((x) => x.id === s.id)!;
      expect(String(story.n), s.id).toBe(s.num);
      expect(s.trigger.on).not.toBe('manual');
      for (const a of s.frame.actors) expect(a === 'bloombot' || a === GUIDE || KEEPERS.some((k) => k.id === a), `${s.id}: ${a}`).toBe(true);
    }
    expect(MAIN_SPOTS.fountain).toEqual({ x: FOUNTAIN.x, z: FOUNTAIN.z });
  });
});

describe("#982 the fog's story (scenes 24 and 37)", () => {
  it('the rim: Bloombot within two tiles of the bowl\'s edge (or in it), never further off', () => {
    const t = FOG_DRY_BASIN.trigger;
    expect(t.on).toBe('near');
    if (t.on !== 'near') return;
    const at = { x: t.x! + 0.5, z: t.z! + 0.5 };
    expect(nearBy(t, at, { x: 40.5, z: 34.5 })).toBe(true); // just over the deep water, on the north rim
    expect(nearBy(t, at, { x: 56, z: 48 })).toBe(true); // in the bowl
    expect(nearBy(t, at, { x: 40.5, z: 31.5 })).toBe(false); // still out on the canal side
    expect(nearBy(t, at, { x: 79.5, z: 48 })).toBe(false); // well east of the bowl
    expect(nearBy({ tiles: 3 }, { x: 0, z: 0 }, { x: 3, z: 0 })).toBe(true); // a point, as before
    expect(nearBy({ tiles: 3 }, { x: 0, z: 0 }, { x: 3.1, z: 0 })).toBe(false);
    // the bowl is Cistern Basin's own sunken stamp
    const stamp = REGIONS.find((r) => r.id === 'cistern')!.stamps[0];
    expect({ x: stamp.x, z: stamp.z, w: stamp.w, d: stamp.d }).toEqual(BASIN);
  });

  it("the post nearby is the dry basin's page, and it reads the words he recorded (V17)", () => {
    // #984: his words are the recording's (lines.txt); a page reworded and recorded again changes there first
    const line = readFileSync('assets/raw/audio/voice/maker-take1/lines.txt', 'utf8').match(/^V17\t(.+)$/m);
    expect(line).not.toBeNull();
    expect(PAGES['p-cistern-1'].text).toBe(line![1]);
    expect(FOG_DRY_BASIN.steps.some((st) => st.kind === 'act' && st.cue === 'page-glow')).toBe(true);
  });

  it('the basin fills straight after the Old Cistern wakes, and the fog clears on that beat', () => {
    expect(FOG_BASIN_FILLS.trigger).toEqual({ on: 'landmark.woke', keeper: 'sluice' });
    expect(FOG_BASIN_FILLS.steps[0].kind === 'act' && FOG_BASIN_FILLS.steps[0].cue).toBe('basin-fills');
    // Sluice's own landmark scene (#981) comes before it in the list, so it plays first when both are due
    const at = (id: string) => SCENES.findIndex((s) => s.id === id);
    if (at('landmark-sluice') >= 0) expect(at('landmark-sluice')).toBeLessThan(at('fog-basin-fills'));
  });

  it('a world cue goes to the game as its beat starts, and says when the scene is watched again', () => {
    const t = rig([FOG_BASIN_FILLS]);
    t.runner.trigger({ on: 'landmark.woke', keeper: 'sluice' }, { keeper: 'sluice' });
    t.runner.update(0);
    playThrough(t.runner);
    expect(t.log.filter((l) => l.startsWith('cue'))).toEqual(['cue basin-fills']);
    t.runner.replay('fog-basin-fills');
    playThrough(t.runner);
    expect(t.log.filter((l) => l.startsWith('cue'))).toEqual(['cue basin-fills', 'cue basin-fills replay']);
  });

  it('fog starts in the bowl and drifts out to the nearest rim', () => {
    expect(fogPath(BASIN, 0, 0.5)).toMatchObject({ dx: -1, dz: 0 });
    expect(fogPath(BASIN, 1, 0.5)).toMatchObject({ dx: 1, dz: 0 });
    expect(fogPath(BASIN, 0.5, 0)).toMatchObject({ dx: 0, dz: -1 });
    expect(fogPath(BASIN, 0.5, 1)).toMatchObject({ dx: 0, dz: 1 });
    const p = fogPath(BASIN, 0.3, 0.7);
    expect(p.x).toBeGreaterThan(BASIN.x);
    expect(p.x).toBeLessThan(BASIN.x + BASIN.w);
    expect(p.z).toBeGreaterThan(BASIN.z);
    expect(p.z).toBeLessThan(BASIN.z + BASIN.d);
  });
});

describe('#982 the broken bridge (scene 40)', () => {
  const gate = REGIONS.find((r) => r.gate.id === BRIDGE_GATE)!.gate;

  it('plays as Bloombot first comes up to the bridge: the box is the gate\'s own cells', () => {
    const xs = gate.cells.map(([x]) => x);
    const zs = gate.cells.map(([, z]) => z);
    expect(BRIDGE).toEqual({ x: Math.min(...xs), z: Math.min(...zs), w: Math.max(...xs) - Math.min(...xs) + 1, d: Math.max(...zs) - Math.min(...zs) + 1 });
    const t = BROKEN_BRIDGE.trigger;
    expect(t).toMatchObject({ on: 'near', x: BRIDGE.x, z: BRIDGE.z, w: BRIDGE.w, d: BRIDGE.d });
    if (t.on !== 'near') return;
    expect(nearBy(t, { x: t.x! + 0.5, z: t.z! + 0.5 }, { x: -30.5, z: 0.5 })).toBe(true); // on the Elder Grove bank
    expect(nearBy(t, { x: t.x! + 0.5, z: t.z! + 0.5 }, { x: -25.5, z: 0.5 })).toBe(false);
  });

  it("its prompt is the script's, worded so it says why, and the price is the bridge's own", () => {
    expect(`${gate.blocked} ${gate.how}`).toBe('The maker started this bridge for the hedgehogs and never finished it. Bring 30 Timber, 20 Copper and 10 Gears to mend the bridge.');
    expect(SCRIPT).toContain(`The prompt, reworded so it says why: "${gate.blocked} ${gate.how}"`);
    expect(gate.needs.repair).toEqual({ timber: 30, copper: 20, gears: 10 });
  });

  it('a hedgehog comes for the scene; the way a scene animal comes is behind or beside Bloombot', () => {
    const act = BROKEN_BRIDGE.steps.find((st) => st.kind === 'act' && st.act.visitor);
    expect(act?.kind === 'act' && act.act.visitor?.kind).toBe('hedgehog');
    const dir = (a: number) => [Math.round(Math.cos(a) * 100) / 100 + 0, Math.round(Math.sin(a) * 100) / 100 + 0];
    // facing +z (0): behind is -z, beside is +x or -x
    expect(dir(visitFrom(0, 'behind'))).toEqual([0, -1]);
    expect(Math.abs(dir(visitFrom(0, 'side'))[0])).toBe(1);
    // facing +x (π/2): behind is -x
    expect(dir(visitFrom(Math.PI / 2, 'behind'))).toEqual([-1, 0]);
  });
});

describe("#982 scene 53: the Great Bloom, and the maker's workshop across the bay", () => {
  const scene = MAIN_SCENES.find((s) => s.id === 'great-bloom')!;

  it('plays when step 5 is handed in, all ten Keepers in the ring, its last page the journal one', () => {
    expect(scene.trigger).toEqual({ on: 'fountain.step', step: 5 });
    expect(scene.gather).toBe('ring');
    expect(scene.frame.actors.filter((a) => a !== 'bloombot').sort()).toEqual(KEEPERS.map((k) => k.id).sort());
    const page = scene.steps.find((s) => s.kind === 'say' && s.speaker === 'maker');
    expect(page && page.kind === 'say' && page.text).toBe(PAGES['p-bloom'].text);
  });

  it("the bloom's show plays on its beats, in the script's order: lens, light, birds, causeway", () => {
    const cues = scene.steps.flatMap((s) => (s.kind === 'act' && s.cue ? [s.cue] : []));
    expect(cues).toEqual(['lens-light', 'bloom-light', 'bird-heart', 'causeway']);
  });

  it('the workshop stands in the bay short of the mainland cloud, its window the last shot, close up', () => {
    const f = MAKER_WORKSHOP.footing;
    const s = new Sim(createInitialState(1));
    expect(f.x + f.w).toBeLessThanOrEqual(144); // the mainland (and its cloud) start at cell 144
    for (let z = f.z; z < f.z + f.d; z++) for (let x = Math.floor(MAKER_WORKSHOP.slip.to); x < f.x + f.w; x++) expect(s.grid.get(GROUND, x, z)?.feature).toBe('water');
    // clear of the causeway (z 7 to 8)
    expect(f.z + f.d).toBeLessThan(7);
    const w = workshopWindow();
    expect(MAIN_SPOTS.workshop).toEqual(w);
    const win = scene.steps.find((st) => st.kind === 'act' && st.id === 'window');
    expect(win?.kind === 'act' && win.shot).toMatchObject({ look: w, alone: true });
    expect(win?.kind === 'act' && (win.shot?.closer ?? 0)).toBeGreaterThan(1.6);
  });

  it('on the island: the workshop, its slipway and the causeway past the island end are none of them ground Bloombot can walk, even after the Great Bloom raises the middle', () => {
    const sim = new Sim(newGarden(1));
    const w = new Walker(sim);
    const f = MAKER_WORKSHOP.footing;
    for (let z = f.z; z < f.z + f.d; z++)
      for (let x = Math.floor(MAKER_WORKSHOP.slip.to); x < f.x + f.w; x++) {
        expect(sim.grid.get(GROUND, x, z)?.feature, `${x},${z}`).toBe('water');
        expect(w.walkable(GROUND, x, z), `${x},${z}`).toBe(false);
      }
    // the causeway stays closed with the mainland (a future update), the raised middle too
    const C = MAINLAND.causeway;
    for (const x of [C.x0, MAINLAND.broken.x0, MAINLAND.broken.x1, C.x1]) expect(w.walkable(GROUND, x, C.z0), `causeway ${x}`).toBe(false);
    for (const [x, z] of brokenCells()) {
      const t = sim.grid.get(GROUND, x, z)!;
      t.feature = 'road';
      t.blocked = false;
    }
    expect(w.walkable(GROUND, MAINLAND.broken.x0, C.z0)).toBe(false);
  });

  it('the window sits in the gable over the doors, inside its slopes', () => {
    const M = MAKER_WORKSHOP;
    const into = M.window.sill + M.window.h - M.wall; // how far its top reaches into the gable
    expect(into).toBeGreaterThan(0);
    expect(into).toBeLessThan(M.ridge);
    const halfWidthThere = (M.house.d / 2) * (1 - into / M.ridge);
    expect(M.window.w / 2 + 0.1).toBeLessThan(halfWidthThere);
    expect(M.window.sill).toBeGreaterThan(1.34); // over the doors' lintel
  });
});

describe("#982 scene 37's water: the basin's floor stands in shallow water once it fills (owner's pick)", () => {
  it('lies over the sunken floor only: not the pond, the ramps or the cistern on its island', () => {
    const s = new Sim(createInitialState(1));
    const cells = basinFloorCells(s, BASIN);
    expect(cells.length).toBeGreaterThan(400);
    for (const c of cells) {
      const t = s.grid.get(GROUND, c.x, c.z)!;
      expect(t.level).toBe(0);
      expect(t.feature).not.toBe('water');
    }
    // the island in the middle (the cistern stands on it) stays dry
    const island = cells.filter((c) => c.x >= 53 && c.x <= 61 && c.z >= 45 && c.z <= 51);
    expect(island).toEqual([]);
    // and the rim round the bowl (one cell outside the box, a terrace up)
    expect(s.grid.get(GROUND, BASIN.x - 1, BASIN.z + 4)!.level).toBe(1);
  });

  it('is shallow enough to wade', () => {
    expect(BASIN_WATER.depth).toBeLessThan(0.2);
  });
});

describe('#982 scene 38: the garden climbs (ivy up the four old lamp posts round the plaza, owner\'s pick)', () => {
  it('plays when fountain step 3 is handed in, between the basin filling and light on the roofs', () => {
    expect(GARDEN_CLIMBS.trigger).toEqual({ on: 'fountain.step', step: 3 });
    const order = MAIN_SCENES.map((x) => x.id);
    expect(order.indexOf('garden-climbs')).toBe(order.indexOf('light-on-roofs') - 1);
    expect(order.indexOf('garden-climbs')).toBeGreaterThan(order.indexOf('fog-basin-fills'));
    expect(GARDEN_CLIMBS.guide).toEqual(RING1_KEEPERS);
    expect(LIGHT_ON_ROOFS.guide).toEqual(RING1_KEEPERS);
  });

  it('each ring 1 Keeper has a line on seeing the climb and one about the roofs, and the ivy grows on the first beat', () => {
    for (const k of RING1_KEEPERS) {
      const lines = GARDEN_CLIMBS.steps.filter((st) => st.kind === 'say' && st.for === k);
      expect(lines.map((l) => l.id)).toEqual([`see-${k}`, `roofs-${k}`]);
    }
    expect(GARDEN_CLIMBS.steps[0]).toMatchObject({ kind: 'act', cue: 'ivy' });
    expect(MAIN_SCENE_HINTS['garden-climbs'].title).toContain('north of Mast Row');
  });

  it('the four posts are the park layout\'s old lamps, standing on their own tiles off the paths, and the one Bloombot climbs has a free side', () => {
    const lamps = PARK_LAYOUT.props.filter((p) => p.prop === 'lamp').map((p) => ({ x: p.at[0], z: p.at[1] }));
    expect(lamps).toEqual(expect.arrayContaining([...PARK_LAMPS]));
    expect(PARK_LAMPS).toHaveLength(4);
    const s = new Sim(createInitialState(1));
    for (const p of PARK_LAMPS) {
      const t = s.grid.get(GROUND, p.x, p.z)!;
      expect(t.prop).toBe('lamp');
      expect(t.blocked).toBe(true);
    }
    expect(PARK_LAMPS).toContainEqual(MAIN_SPOTS.lampPost);
    const p = MAIN_SPOTS.lampPost;
    const free = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => {
      const t = s.grid.get(GROUND, p.x + dx, p.z + dz);
      return t && !t.blocked && !t.occupantId;
    });
    expect(free.length).toBeGreaterThan(0);
  });

  it('the posts light at dusk by themselves, with no power line, and are dark by day', () => {
    const s = new Sim(createInitialState(1));
    const at = (f: number) => {
      (s.state.clock ??= { offset: 0 }).offset = f * POWER.daySeconds - s.state.time;
      for (let i = 0; i < 30; i++) s.lights.tick(1);
      return s.lights.all().filter((l) => l.key.startsWith('park-lamp:'));
    };
    const day = at(0.3);
    expect(day.map((l) => ({ x: l.x, z: l.z }))).toEqual(expect.arrayContaining([...PARK_LAMPS]));
    expect(day).toHaveLength(4);
    for (const l of day) expect(l.glow).toBe(0);
    const night = at(0.85);
    for (const l of night) {
      expect(l.def.power).toBe('glow');
      expect(l.glow).toBeGreaterThan(0.5);
    }
  });

  it('a garden saved before the new posts keeps what it has on their squares: that post gives way while the square is taken, the others stand, and the save packs back as it was', () => {
    const saver = new SaveService(undefined);
    const old = new Sim(createInitialState(1));
    // a machine the player put on (5,4) before the post stood there
    const m = { id: old.newId('m'), type: 'solar', roofId: GROUND, x: 5, z: 4, size: 1, boostUntil: 0, timer: 0, charge: 0 } as unknown as MachineData;
    old.state.machines.push(m);
    const s = new Sim(saver.deserialize(saver.serialize(old.state))!);
    const t = s.grid.get(GROUND, 5, 4)!;
    expect(t.occupantId).toBe(m.id);
    expect(t.prop).toBeUndefined();
    expect(t.blocked).toBe(false);
    expect(s.parkLamps.standing()).toHaveLength(3);
    expect(s.lights.all().filter((l) => l.key.startsWith('park-lamp:'))).toHaveLength(3);
    // nothing of the give-way goes into the save (#1021: an older save packs back exactly as it was)
    expect(saver.packTiles(s.state)).toEqual(saver.packTiles(old.state));
    // the square is still taken after another save and load: the post gives way again
    const kept = new Sim(saver.deserialize(saver.serialize(s.state))!);
    expect(kept.grid.get(GROUND, 5, 4)!.prop).toBeUndefined();
    expect(kept.parkLamps.standing()).toHaveLength(3);
    // once the machine is gone, the next load finds the square clear and the post stands there again
    s.state.machines = s.state.machines.filter((q) => q.id !== m.id);
    const again = new Sim(saver.deserialize(saver.serialize(s.state))!);
    expect(again.grid.get(GROUND, 5, 4)!.prop).toBe('lamp');
    expect(again.parkLamps.standing()).toHaveLength(4);
    // the climb goes to its own post, or the nearest one standing
    expect(s.parkLamps.post({ x: 11.5, z: 5.5 })).toEqual({ x: 11.5, z: 5.5 });
    expect(s.parkLamps.post({ x: 5.5, z: 4.5 })).not.toEqual({ x: 5.5, z: 4.5 });
  });

  it('a new garden has all four posts, and nothing can be built on their squares', () => {
    const s = new Sim(createInitialState(1));
    expect(s.parkLamps.standing()).toEqual(expect.arrayContaining([...PARK_LAMPS]));
    for (const p of PARK_LAMPS) expect(s.water.pipes.layProblem(GROUND, p.x, p.z)).toBeTruthy();
  });

  it('climbs halfway up the post, not over it', () => {
    // the lamp post model stands 2.6 tall at the chunk's scale of 0.44: 1.14 m to the top of its lamp
    expect(STORY_MOVES.climbPost.arc).toBeGreaterThan(0.4);
    expect(STORY_MOVES.climbPost.arc).toBeLessThan(0.8);
  });
});

describe('#982 on the island (generation 6, new gardens since the island release)', () => {
  const island = () => new Sim(newGarden(7));

  it('the four old lamp posts stand on the plaza, level with it, each with open ground round it, none on a ramp', () => {
    const sim = island();
    expect(sim.parkLamps.standing()).toEqual(PARK_LAMP_CELLS.map(({ x, z }) => ({ x, z })));
    const plaza = sim.grid.get(GROUND, MAIN_SPOTS.fountain.x, MAIN_SPOTS.fountain.z)!.level;
    for (const { x, z } of PARK_LAMP_CELLS) {
      const t = sim.grid.get(GROUND, x, z)!;
      expect(t.prop, `${x},${z}`).toBe('lamp');
      expect(t.blocked, `${x},${z}`).toBe(true);
      expect(t.level, `${x},${z} on the plaza's level`).toBe(plaza);
      expect(rampAt(x, z, ISLAND_GEN), `${x},${z} not on a ramp`).toBeUndefined();
      // somewhere to stand beside it, on the same level (the climb starts there)
      const open = [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([dx, dz]) => {
        const n = sim.grid.get(GROUND, x + dx, z + dz)!;
        return !n.blocked && n.feature !== 'water' && n.level === plaza;
      });
      expect(open.length, `${x},${z} has open ground beside it`).toBeGreaterThan(1);
    }
    // the climb's post: Bloombot climbs from the square south of it
    const side = sim.grid.get(GROUND, MAIN_SPOTS.lampPost.x, MAIN_SPOTS.lampPost.z + 1)!;
    expect(!side.blocked && side.level === plaza).toBe(true);
  });

  it("puts no shallow sheet of its own over Cistern Basin: the basin's water is the Cistern's pond, which main's watershed fills", () => {
    const sim = island();
    expect(basinFloorCells(sim, BASIN)).toEqual([]);
    // the pond the springs fill lies in the scene's look over the basin
    const [px, pz] = EAST.pond.split(',').map(Number);
    expect(px >= BASIN.x && px < BASIN.x + BASIN.w && pz >= BASIN.z && pz < BASIN.z + BASIN.d).toBe(true);
    // and the Old Cistern scene 37 looks at is beside it
    expect(Math.hypot(MAIN_SPOTS.cistern.x - px, MAIN_SPOTS.cistern.z - pz)).toBeLessThan(14);
    // the older city map keeps its sheet over the sunken floor
    expect(basinFloorCells(new Sim(createInitialState(7)), BASIN).length).toBeGreaterThan(100);
  });
});
