// #978: how Bloombot takes part in a scene: every chirp and gesture the script calls for, a matching act for every
// reply, the Keepers' scene poses, reduced motion keeping the meaning, and a Keeper held still for a scene.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialState, GROUND } from '../src/core/GameState';
import { KEEPERS } from '../src/data/oldcity';
import {
  CHIRP_IDS,
  CHIRPS,
  chirpLength,
  chirpNotes,
  GESTURE_CHANNELS,
  GESTURE_IDS,
  GESTURES,
  gestureLength,
  gesturePose,
  KEEPER_POSE_IDS,
  KEEPER_POSES,
  keeperPose,
  LOOK,
  lookAngles,
  bearingTo,
  REPLY_CUES,
  SCRIPT_GESTURE_LIST,
  SCRIPT_SOUND_LIST,
  SCRIPT_WORDS,
  STILL_EASE,
  type Cue,
  type GestureId,
} from '../src/data/storyGestures';
import type { StoryActors } from '../src/app/StoryActors';
import { StoryPerformer } from '../src/app/StoryPerformer';
import { ACTS } from '../src/data/botActs';
import { Sim } from '../src/gameplay/Sim';
import { GesturePlayer, gestureActPose } from '../src/rendering/Gestures';
import { hedgeReady } from './helpers';

const script = readFileSync('docs/story/script.md', 'utf8');
const lines = script.split('\n');

/** What the script's words name: the gestures, chirps, faces and acts SCRIPT_WORDS finds in a piece of text. */
function named(text: string) {
  const out = { gestures: new Set<string>(), chirps: new Set<string>(), faces: new Set<string>(), acts: new Set<string>() };
  for (const w of SCRIPT_WORDS) {
    if (!w.words.test(text)) continue;
    if (w.gesture) out.gestures.add(w.gesture);
    if (w.chirp) out.chirps.add(w.chirp);
    if (w.face) out.faces.add(w.face);
    if (w.act) out.acts.add(w.act);
  }
  return out;
}

/** Bloombot's part in every scene: each italic line about Bloombot (not the reply tables). */
const botLines = lines.filter((l) => /^\*(?:Bloombot|The page closes\. Bloombot)/.test(l.trim())).map((l) => l.trim());

/** Every reply row in the script: its Keeper, the choice's words and Bloombot's part. */
const replies: { keeper: string; choice: string; act: string }[] = [];
{
  let keeper: string | undefined;
  for (const l of lines) {
    const head = l.match(/^\| Choice \| Bloombot \| (\w+), now \|/);
    if (head) {
      keeper = head[1].toLowerCase();
      continue;
    }
    if (!l.startsWith('|')) keeper = undefined;
    if (!keeper || l.startsWith('|---')) continue;
    const cells = l.split('|').map((c) => c.trim());
    replies.push({ keeper, choice: cells[1], act: cells[2].replace(/\*/g, '') });
  }
}

describe('#978: the script reads (the scans work)', () => {
  it('finds Bloombot lines and every reply table', () => {
    expect(botLines.length).toBeGreaterThan(30);
    expect(new Set(replies.map((r) => r.keeper))).toEqual(new Set(['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas']));
    expect(replies.length).toBe(22);
  });
});

describe("#978: every sound and gesture the script calls for is in the set", () => {
  it("the script's list of gestures, each one an id", () => {
    const m = script.match(/\*\*Bloombot's gestures:\*\* (.*?)\. Eyes curve/);
    expect(m).toBeTruthy();
    // split on the commas outside brackets
    const items: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of m![1]) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && !depth) {
        items.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    items.push(cur.trim());
    expect(items.length).toBe(14);
    for (const it of items) {
      expect(SCRIPT_GESTURE_LIST[it], it).toBeDefined();
      expect(GESTURES[SCRIPT_GESTURE_LIST[it]], it).toBeDefined();
    }
  });

  it("the script's list of sounds, each one a chirp", () => {
    const sounds = [...script.matchAll(/^- \*([a-z ]+)\*: /gm)].map((m) => m[1]);
    expect(sounds).toEqual(['hello chirp', 'question chirp', 'happy trill', 'soft coo', 'worried warble', 'sleepy beep']);
    for (const s of sounds) expect(CHIRPS[SCRIPT_SOUND_LIST[s]], s).toBeDefined();
  });

  it('chirps for happy, curious, sad and determined at least (the issue)', () => {
    const moods = new Set(CHIRP_IDS.map((id) => CHIRPS[id].mood));
    for (const m of ['happy', 'curious', 'sad', 'determined'] as const) expect(moods.has(m), m).toBe(true);
  });

  it("every Bloombot line in the script names something in the set (a gesture, a chirp, a face or an act)", () => {
    const missing = botLines.filter((l) => {
      const n = named(l);
      return !n.gestures.size && !n.chirps.size && !n.faces.size && !n.acts.size;
    });
    expect(missing).toEqual([]);
  });

  it('every gesture, chirp and face the script names is one Bloombot can do', () => {
    const all = [...botLines, ...replies.map((r) => r.act)].map(named);
    const gestures = new Set(all.flatMap((n) => [...n.gestures]));
    const chirps = new Set(all.flatMap((n) => [...n.chirps]));
    for (const g of gestures) expect(GESTURES[g as GestureId], g).toBeDefined();
    for (const c of chirps) expect(CHIRP_IDS, c).toContain(c);
    // and the script uses every sound on its list
    for (const s of Object.values(SCRIPT_SOUND_LIST)) expect(chirps.has(s), s).toBe(true);
    for (const n of all) for (const a of n.acts) expect(ACTS[a as keyof typeof ACTS], a).toBeDefined();
  });
});

describe('#978: a picked reply plays a matching gesture', () => {
  it('every reply in the script has its cues, and nothing else does', () => {
    const keys = replies.map((r) => `${r.keeper}:${r.choice}`);
    expect(Object.keys(REPLY_CUES).sort()).toEqual([...keys].sort());
  });

  it("each reply's cues do what the script says: its gestures and chirps", () => {
    const looks: GestureId[] = ['look', 'point', 'peek', 'lookSelf'];
    for (const r of replies) {
      const cues = REPLY_CUES[`${r.keeper}:${r.choice}`];
      const key = `${r.keeper}: ${r.choice} (${r.act})`;
      expect(cues.length, key).toBeGreaterThan(0);
      const n = named(r.act);
      const gestures = new Set(cues.map((c) => c.gesture).filter(Boolean));
      const chirps = new Set(cues.flatMap((c) => [c.chirp, c.gesture ? GESTURES[c.gesture].chirp?.id : undefined]).filter(Boolean));
      for (const g of n.gestures) {
        if (g === 'look') expect(cues.some((c) => c.at || looks.includes(c.gesture!)), `${key}: looks`).toBe(true);
        else expect(gestures.has(g as GestureId), `${key}: ${g}`).toBe(true);
      }
      for (const c of n.chirps) expect(chirps.has(c as never), `${key}: ${c}`).toBe(true);
      for (const c of cues) {
        if (c.gesture) expect(GESTURES[c.gesture], key).toBeDefined();
        if (c.chirp) expect(CHIRPS[c.chirp], key).toBeDefined();
      }
    }
  });

  it('Bloombot never speaks: no cue carries words', () => {
    for (const cues of Object.values(REPLY_CUES)) for (const c of cues) expect(Object.keys(c).every((k) => ['gesture', 'act', 'at', 'chirp', 'how', 'face', 'speed', 'hold', 'seat'].includes(k))).toBe(true);
  });
});

/** it moves something: a turn of half a degree, or a lift or step of half a centimetre */
const moves = (p: Record<string, number>) => GESTURE_CHANNELS.some((c) => Math.abs(p[c] ?? 0) * (c === 'lift' || c === 'back' ? 100 : 1) > 0.5);
const same = (a: Record<string, number>, b: Record<string, number>) => GESTURE_CHANNELS.every((c) => Math.abs((a[c] ?? 0) - (b[c] ?? 0)) < 1e-6);

describe("#978: Bloombot's gestures as poses", () => {
  it('each gesture has a pose that says it, and they all differ', () => {
    const sigs = new Set<string>();
    for (const id of GESTURE_IDS) {
      const d = GESTURES[id];
      const still = gesturePose(id, d.still, false);
      expect(moves(still) || d.sit, id).toBeTruthy();
      expect(d.keys[0].t, id).toBe(0);
      for (let i = 1; i < d.keys.length; i++) expect(d.keys[i].t, id).toBeGreaterThan(d.keys[i - 1].t);
      expect(d.still, id).toBeLessThanOrEqual(gestureLength(id));
      sigs.add(JSON.stringify(d.keys.map((k) => k.pose)));
    }
    expect(sigs.size).toBe(GESTURE_IDS.length);
  });

  it('it starts from the clip, and one that is not held ends back at it', () => {
    for (const id of GESTURE_IDS) {
      const d = GESTURES[id];
      expect(moves(gesturePose(id, 0, false)), `${id} at 0`).toBe(false);
      const end = gesturePose(id, gestureLength(id) + 1, false);
      if (d.hold) expect(moves(end) || d.sit, `${id} held`).toBeTruthy();
      else expect(moves(end), `${id} ends`).toBe(false);
    }
  });

  it('a nod dips the head, a shake turns it both ways, a tilt rolls it, a hop leaves the ground, a step back steps back', () => {
    const over = (id: GestureId, c: string) => {
      const v: number[] = [];
      for (let t = 0; t <= gestureLength(id); t += 0.02) v.push(gesturePose(id, t, false)[c]);
      return { min: Math.min(...v), max: Math.max(...v) };
    };
    expect(over('nod', 'headPitch').max).toBeGreaterThan(12);
    expect(over('shake', 'headYaw').max).toBeGreaterThan(15);
    expect(over('shake', 'headYaw').min).toBeLessThan(-15);
    expect(over('tilt', 'headRoll').max).toBeGreaterThan(18);
    expect(over('hop', 'lift').max).toBeGreaterThan(0.15);
    expect(over('stepBack', 'back').max).toBeGreaterThan(0.25);
    expect(over('bow', 'lean').max).toBeGreaterThan(35);
    expect(over('wave', 'rOut').max).toBeGreaterThan(100);
    expect(over('look', 'aim').max).toBe(1);
    expect(over('point', 'rRaise').max).toBeGreaterThan(70);
  });

  it('they read at gameplay zoom: big enough to see from the follow camera', () => {
    // the biggest turn of any channel over the gesture: at least 18 degrees (or a hop, a step, a turn of the head)
    for (const id of GESTURE_IDS) {
      if (GESTURES[id].sit) continue;
      let most = 0;
      for (let t = 0; t <= gestureLength(id); t += 0.02) {
        const p = gesturePose(id, t, false);
        for (const c of GESTURE_CHANNELS) most = Math.max(most, c === 'lift' || c === 'back' ? Math.abs(p[c]) * 100 : c === 'aim' ? Math.abs(p[c]) * 30 : Math.abs(p[c]));
      }
      expect(most, id).toBeGreaterThanOrEqual(18);
    }
  });

  it('every gesture is short enough for a conversation (under 3 seconds before it settles)', () => {
    // the intro's climb out of the boat is staged by the scene itself (IntroWorld moves Bloombot along it), not a
    // gesture said in a conversation: it gets the climb's own length
    const staged: Partial<Record<string, number>> = { clamber: 4 };
    for (const id of GESTURE_IDS) {
      expect(gestureLength(id), id).toBeLessThan(staged[id] ?? 3);
      expect(gestureLength(id, 0.6), id).toBeLessThan(staged[id] ? staged[id]! / 0.6 + 0.1 : 5);
    }
  });
});

describe('#978: reduced motion keeps the meaning without the motion', () => {
  it('each gesture holds its still pose (no swing), with no hop and no step', () => {
    for (const id of GESTURE_IDS) {
      const d = GESTURES[id];
      const len = gestureLength(id);
      const a = gesturePose(id, STILL_EASE + 0.01, true);
      const b = gesturePose(id, Math.max(STILL_EASE + 0.02, len - STILL_EASE - 0.01), true);
      expect(same(a, b), `${id} holds still`).toBe(true);
      if (!d.sit) expect(moves(a), `${id} still pose says it`).toBe(true);
      expect(a.lift, id).toBe(0);
      expect(a.back, id).toBe(0);
      // the still pose is the gesture's own key moment
      const key = gesturePose(id, d.still, false);
      for (const c of GESTURE_CHANNELS) if (c !== 'lift' && c !== 'back') expect(a[c], `${id} ${c}`).toBeCloseTo(key[c], 6);
    }
  });

  it("a Keeper's poses keep still too", () => {
    for (const id of KEEPER_POSE_IDS) {
      const d = KEEPER_POSES[id];
      const len = d.keys[d.keys.length - 1].t;
      const a = keeperPose(id, STILL_EASE + 0.01, true);
      const b = keeperPose(id, d.loop ? STILL_EASE + 0.6 : Math.max(STILL_EASE + 0.02, len - STILL_EASE - 0.01), true);
      expect(same(a, b), id).toBe(true);
      expect(moves(a), id).toBe(true);
    }
  });

  it('the player in reduced motion: still pose held, then gone', () => {
    const g = new GesturePlayer('nod', false);
    const seen: Record<string, number>[] = [];
    for (let i = 0; i < 60; i++) seen.push({ ...g.update(0.05, true) });
    expect(seen[8].headPitch).toBeGreaterThan(15);
    expect(seen[9].headPitch).toBeCloseTo(seen[8].headPitch, 6);
    expect(g.done).toBe(true);
  });
});

describe("#978: the Keepers' scene poses", () => {
  it('talk and count loop; the rest play once; each moves and differs', () => {
    expect(KEEPER_POSES.talk.loop).toBeDefined();
    const sigs = new Set<string>();
    for (const id of KEEPER_POSE_IDS) {
      const d = KEEPER_POSES[id];
      sigs.add(JSON.stringify(d.keys));
      let moved = false;
      for (let t = 0; t < 2; t += 0.05) moved ||= moves(keeperPose(id, t, false));
      expect(moved, id).toBe(true);
      if (d.loop) {
        // a long way in, it is still going (and not stuck on one pose)
        const a = keeperPose(id, 30.1, false);
        const b = keeperPose(id, 30.6, false);
        expect(moves(a), id).toBe(true);
        expect(same(a, b), id).toBe(false);
      } else if (!d.hold) expect(moves(keeperPose(id, 10, false)), id).toBe(false);
    }
    expect(sigs.size).toBe(KEEPER_POSE_IDS.length);
  });
});

describe('#978: looking at things', () => {
  it('the head takes a small turn; past it the body turns and the head takes the rest', () => {
    const small = lookAngles(0.4, 0);
    expect(small.turn).toBe(0);
    expect(small.yaw).toBeCloseTo((0.4 * 180) / Math.PI, 5);
    const big = lookAngles(2.4, 0);
    expect(big.turn).toBeCloseTo(2.4, 5);
    expect(big.yaw).toBeCloseTo(0, 5);
    expect(Math.abs(lookAngles(0.74, 0).yaw)).toBeLessThanOrEqual(LOOK.headYaw);
    // up is a negative pitch (the head's pitch is + down), and both are capped
    expect(lookAngles(0, 1.2).pitch).toBe(-LOOK.headPitchUp);
    expect(lookAngles(0, -1.2).pitch).toBe(LOOK.headPitchDown);
  });

  it("bearings: something on Bloombot's left is +, behind is about π", () => {
    const at = { x: 0, y: 0, z: 0 };
    // facing +z, its left is +x
    expect(bearingTo(at, 0, { x: 1, y: 0, z: 0 }).bearing).toBeCloseTo(Math.PI / 2, 5);
    expect(Math.abs(bearingTo(at, 0, { x: 0, y: 0, z: -1 }).bearing)).toBeCloseTo(Math.PI, 5);
    expect(bearingTo(at, 0, { x: 0, y: 1, z: 1 }).up).toBeCloseTo(Math.PI / 4, 5);
  });

  it('a look and a point turn the head by the aim; a point raises the arm toward something up high', () => {
    const p = gestureActPose({ aim: 1, rRaise: 84 }, 20, -30, true, false);
    expect(p.headYaw).toBe(20);
    expect(p.headPitch).toBe(-30);
    expect(p.rRaise).toBe(114);
    // sitting, the body keeps the seat's pose
    const s = gestureActPose({ lean: 20, knee: 30, rRaise: 50 }, 0, 0, false, true);
    expect(s.lean).toBe(0);
    expect(s.knee).toBe(0);
    expect(s.rRaise).toBe(50);
  });
});

describe('#978: the gesture player', () => {
  it('a held gesture stays in its pose until let go, then eases out', () => {
    const g = new GesturePlayer('crouch', false);
    for (let i = 0; i < 100; i++) g.update(0.05, false);
    expect(g.done).toBe(false);
    expect(g.pose.knee).toBeGreaterThan(50);
    g.release();
    for (let i = 0; i < 10; i++) g.update(0.05, false);
    expect(g.done).toBe(true);
    expect(g.pose.knee ?? 0).toBeLessThan(1);
  });

  it('one gesture flows from the last (no snap)', () => {
    const a = new GesturePlayer('tilt', false);
    for (let i = 0; i < 12; i++) a.update(0.05, false);
    const b = new GesturePlayer('nod', false, 1, false, a.pose);
    const first = b.update(1 / 60, false);
    expect(first.headRoll).toBeGreaterThan(a.pose.headRoll * 0.9);
    for (let i = 0; i < 20; i++) b.update(0.05, false);
    expect(Math.abs(b.pose.headRoll)).toBeLessThan(1e-6);
  });

  it('a gesture slowed down takes longer', () => {
    expect(new GesturePlayer('wave', false, 0.6).length).toBeCloseTo(gestureLength('wave') / 0.6, 6);
  });
});

describe("#978: Bloombot's chirps", () => {
  const span = (id: Parameters<typeof chirpNotes>[0]) => chirpNotes(id);
  it('hello: two quick notes going up', () => {
    const n = span('hello');
    expect(n.length).toBe(2);
    expect(n[1].f).toBeGreaterThan(n[0].f);
    expect(chirpLength('hello')).toBeLessThan(0.4);
  });
  it('question: one note that bends up', () => {
    const n = span('question');
    expect(n.length).toBe(1);
    expect(n[0].glide).toBeGreaterThan(1.3);
  });
  it('happy trill: a quick run of notes, climbing', () => {
    const n = span('trill');
    expect(n.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < n.length; i++) expect(n[i].f).toBeGreaterThan(n[i - 1].f);
    // the Great Bloom's trill is the longest in the game
    expect(chirpLength('trill', { long: true })).toBeGreaterThan(Math.max(...CHIRP_IDS.map((id) => chirpLength(id))) * 1.5);
  });
  it('soft coo: low and round', () => {
    const n = span('coo');
    expect(Math.max(...n.map((x) => x.f))).toBeLessThan(400);
    expect(n[0].attack).toBeGreaterThan(0.03);
  });
  it('worried warble: a wobble down', () => {
    const n = span('warble');
    for (let i = 1; i < n.length; i++) expect(n[i].f).toBeLessThan(n[i - 1].f);
    for (const x of n) expect(x.glide).toBeLessThan(1);
  });
  it('sleepy beep: one slow low note', () => {
    const n = span('sleepy');
    expect(n.length).toBe(1);
    expect(n[0].f).toBeLessThan(300);
    expect(n[0].dur).toBeGreaterThan(0.5);
  });
  it('determined: firm level notes, then a lift', () => {
    const n = span('determined');
    expect(n[0].f).toBe(n[1].f);
    expect(n[2].f).toBeGreaterThan(n[1].f);
  });
  it('said quietly, softly or twice', () => {
    expect(chirpNotes('hello', { quiet: true })[0].vol).toBeLessThan(chirpNotes('hello')[0].vol!);
    expect(chirpNotes('hello', { twice: true }).length).toBe(4);
    expect(chirpNotes('hello', { soft: true })[0].f).toBeLessThan(660);
  });
  it('every chirp is short and never shrill', () => {
    for (const id of CHIRP_IDS) {
      expect(chirpLength(id), id).toBeLessThan(1);
      for (const n of chirpNotes(id)) expect(n.f * (n.glide ?? 1), id).toBeLessThan(1600);
    }
  });
  it('Sfx plays them on a voice family that is never dropped', () => {
    const sfx = readFileSync('src/audio/Sfx.ts', 'utf8');
    expect(sfx).toMatch(/chirp\(id: ChirpId/);
    const math = readFileSync('src/audio/AudioMath.ts', 'utf8');
    expect(math).toMatch(/voice: \{ max: \d+, gap: [\d.]+, priority: 5 \}/);
  });
});

describe("#978: the scene runner's performer (#976's ScenePerformer)", () => {
  /** the runner's gesture names (SceneTypes.ts GESTURES) and chirp names (CHIRPS) */
  const RUNNER_GESTURES = ['nod', 'shake', 'tilt', 'look', 'point', 'wave', 'hop', 'shrug', 'sit', 'pat', 'holdOut', 'leanIn', 'stepBack', 'bow', 'hug', 'still', 'turn'];
  const RUNNER_CHIRPS = ['hello', 'question', 'trill', 'coo', 'warble', 'sleepy'];
  const calls: unknown[][] = [];
  const fake = {
    play: (cues: Cue[]) => (calls.push(['play', cues]), cues.length),
    perform: (a: string, c: unknown) => (calls.push(['perform', a, c]), 1.5),
    begin: (k: string[]) => calls.push(['begin', k]),
    speak: (k: string) => calls.push(['speak', k]),
    stop: () => calls.push(['stop']),
    end: () => calls.push(['end']),
  } as unknown as StoryActors;
  const p = new StoryPerformer(fake, (n) => (n === 'mast' ? { x: 10, z: -10, y: 6 } : n === 'landmark' ? { x: 0, z: 0 } : undefined));

  it('every gesture and chirp the runner can name plays something', () => {
    for (const name of RUNNER_GESTURES) expect(p.cues({ gestures: [{ name }] }).length, name).toBe(1);
    for (const chirp of RUNNER_CHIRPS) expect(p.cues({ chirp })[0].chirp, chirp).toBe(chirp);
    expect(p.cues({ gestures: [{ name: 'still' }] })[0].gesture).toBe('freeze');
    expect(p.cues({ gestures: [{ name: 'turn' }] })[0]).toMatchObject({ gesture: 'look', at: 'away' });
  });

  it('an Act becomes cues in order: the chirp with the first gesture, said twice, the eyes on each', () => {
    const c = p.cues({ chirp: 'hello', times: 2, eyes: 'happy', gestures: [{ name: 'shake' }, { name: 'point', at: { spot: 'mast' } }, { name: 'nonsense' }] });
    expect(c).toEqual([
      { gesture: 'shake', face: 'happy', chirp: 'hello', how: { twice: true } },
      { gesture: 'point', at: { x: 10.5, z: -9.5, y: 6 }, face: 'happy' },
    ]);
    expect(p.cues({ gestures: [{ name: 'look', at: 'tide' }] })[0].at).toEqual({ keeper: 'tide' });
    expect(p.cues({ gestures: [{ name: 'look', at: { x: 3, z: 4 } }] })[0].at).toEqual({ x: 3.5, z: 4.5 });
    expect(p.cues({ gestures: [{ name: 'look', at: { spot: 'nowhere' } }] })[0].at).toBe('speaker');
    expect(p.cues({ eyes: 'sleepy' })).toEqual([{ face: 'tired' }]);
    // the scene's Keeper's landmark: Pylon's is the Signal Mast
    p.begin({ frame: { actors: ['bloombot', 'pylon'] } });
    expect(p.cues({ gestures: [{ name: 'point', at: { spot: 'landmark' } }] })[0].at).toEqual({ x: 18.5, z: -25.5, y: 3 });
    p.end();
    expect(p.cues({})).toEqual([]);
  });

  it('the runner drives the actors: begin, said, perform, stop, end', () => {
    calls.length = 0;
    p.begin({ frame: { actors: ['bloombot', 'pylon'] } });
    p.said('pylon');
    p.said('maker');
    expect(p.perform('bloombot', { chirp: 'question', gestures: [{ name: 'tilt' }] })).toBe(1);
    expect(p.perform('pylon', { gestures: [{ name: 'point', at: { x: 1, z: 2 } }, { name: 'look', at: 'bloombot' }, { name: 'hop' }] })).toBe(1.5);
    p.stop();
    p.end();
    expect(calls).toEqual([
      ['begin', ['pylon']],
      ['speak', 'pylon'],
      ['play', [{ gesture: 'tilt', chirp: 'question' }]],
      ['perform', 'pylon', { pose: 'point', at: { x: 1.5, z: 2.5 } }],
      ['perform', 'pylon', { at: 'bloombot' }],
      ['stop'],
      ['end'],
    ]);
  });
});

describe('#978: a Keeper in a scene stands still, then goes back to what it was doing', () => {
  it('a Keeper walking off to tend stops for the scene and carries on after', () => {
    const sim = new Sim(createInitialState(7));
    sim.state.salvage!.tier = 1;
    sim.state.salvage!.abilities.push('prune');
    hedgeReady(sim);
    sim.areas.clear('park', true);
    sim.gates.open('g-mastRow');
    for (let z = -8; z <= -5; z++)
      for (let x = 8; x <= 12; x++) {
        const t = sim.grid.get(GROUND, x, z)!;
        if (!t.blocked && t.ground !== 'restored') sim.restoration.complete(t, 'pulse');
      }
    sim.state.salvage!.keepers.pylon = { step: 'settled' };
    sim.bot = { roofId: GROUND, x: 8.5, z: 11.5 };
    const goal = sim.keepers.startTending('pylon')!;
    expect(goal).toBeDefined();
    // a few steps on its way
    for (let i = 0; i < 10; i++) {
      sim.state.time += 0.1;
      sim.keepers.tick(0.1);
    }
    const p = sim.keepers.pose('pylon');
    expect(p.doing).toBe('walk');
    sim.keepers.holdForScene('pylon', true);
    expect(sim.keepers.inSceneNow('pylon')).toBe(true);
    const at = { x: p.x, z: p.z };
    for (let i = 0; i < 100; i++) {
      sim.state.time += 0.1;
      sim.keepers.tick(0.1);
    }
    expect(p.x).toBe(at.x);
    expect(p.z).toBe(at.z);
    sim.keepers.holdForScene('pylon', false);
    const tended: unknown[] = [];
    sim.bus.on('keeper.tended', (e) => tended.push(e));
    for (let i = 0; i < 4000 && !tended.length; i++) {
      sim.state.time += 0.1;
      sim.keepers.tick(0.1);
    }
    expect(tended).toEqual([{ keeperId: 'pylon', x: goal.x, z: goal.z }]);
  });

  it('every Keeper the scenes use is a real one', () => {
    const ids = new Set(KEEPERS.map((k) => k.id));
    for (const key of Object.keys(REPLY_CUES)) expect(ids.has(key.split(':')[0]), key).toBe(true);
  });
});
