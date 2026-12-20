import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { StoryActors } from '../src/app/StoryActors';
import { StoryPerformer } from '../src/app/StoryPerformer';
import { HELD_LID, HELD_TALL, ITEM_SHOT, itemView } from '../src/data/sceneItems';
import { FERN_FRAME, FRIENDS_FERN, LANDMARK_FERN, MEET_FERN, PATCH_FERN } from '../src/data/scenes';
import { GESTURES, gestureLength, LID_OFF, type Cue } from '../src/data/storyGestures';
import { KEEPERS, REGIONS } from '../src/data/oldcity';
import { COLD_FRAME, tomatoPose } from '../src/rendering/ColdFrame';
import { beeTrip, GREENHOUSE_BEES } from '../src/rendering/GreenhouseBees';
import { paneOpen, VENT, ventPanes } from '../src/rendering/GreenhouseVents';
import { TIN, tinTris } from '../src/rendering/HeartSeedTin';
import { splitLid } from '../src/rendering/LidSplit';
import type { ActStep, ReplyStep, SayStep } from '../src/story/SceneTypes';
import { MemorySceneMemory, SCENE_TIMING, SceneRunner, type SceneRunnerHost } from '../src/story/SceneRunner';

// #981, Glasshouse Gardens: what Fern's four scenes say is there on screen. The bee comes in through the cold frame's
// cracked pane and the tomatoes set (A1), the Great Greenhouse's side panes swing open with bees going in (B1), the
// Heart Seed is a tin Fern holds out, and the terrarium's lid comes off (C1).

/** A GLB's first mesh: its positions (x, y, z flat) and triangle indices. */
function glbMesh(path: string): { pos: number[]; idx: number[] } {
  const buf = readFileSync(path);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString());
  const bin = buf.subarray(20 + jsonLen + 8);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const read = (i: number): number[] => {
    const a = json.accessors[i];
    const bv = json.bufferViews[a.bufferView];
    const comps = ({ SCALAR: 1, VEC3: 3 } as Record<string, number>)[a.type];
    const size = a.componentType === 5126 || a.componentType === 5125 ? 4 : 2;
    const stride = bv.byteStride || comps * size;
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const out: number[] = [];
    for (let k = 0; k < a.count; k++)
      for (let c = 0; c < comps; c++) {
        const o = off + k * stride + c * size;
        out.push(a.componentType === 5126 ? dv.getFloat32(o, true) : a.componentType === 5125 ? dv.getUint32(o, true) : dv.getUint16(o, true));
      }
    return out;
  };
  const p = json.meshes[0].primitives[0];
  return { pos: read(p.attributes.POSITION), idx: read(p.indices) };
}

describe('#981 scene 44 (C1): the terrarium has a lid that comes off', () => {
  const { pos, idx } = glbMesh('assets/raw/models/final/keepsake-terrarium.glb');
  const seam = HELD_LID['keepsake-terrarium'];
  const { body, lid } = splitLid(pos, idx, seam);
  const ys = (tris: number[]) => tris.map((i) => pos[i * 3 + 1]);

  it('every triangle goes to one part or the other, and both have plenty', () => {
    expect(body.length + lid.length).toBe(idx.length);
    expect(lid.length / 3).toBeGreaterThan(100);
    expect(body.length / 3).toBeGreaterThan(100);
  });

  it('the lid is the roof: it starts at the ledge and reaches the top; the body is everything under the ledge', () => {
    const top = Math.max(...ys(idx));
    expect(Math.min(...ys(lid))).toBeGreaterThan(0.37);
    expect(Math.max(...ys(lid))).toBeCloseTo(top, 3);
    expect(Math.max(...ys(body))).toBeLessThan(0.42);
  });

  it('a triangle is shared out by where its middle is', () => {
    const p = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 2, 0, 1, 2, 0, 0, 3, 0];
    expect(splitLid(p, [0, 1, 2, 3, 4, 5], 0.5)).toEqual({ body: [0, 1, 2], lid: [3, 4, 5] });
  });
});

describe('#981 scene 44 (C1): Bloombot lifts the lid off and sets it down', () => {
  it('the gesture takes the lid off once its hands are on it, and lets go of it low down beside it', () => {
    const keys = GESTURES.lidOff.keys;
    const at = (t: number) => keys.find((k) => Math.abs(k.t - t) < 1e-6)?.pose;
    // its hands are out in front holding it when the right hand takes the lid
    expect(at(LID_OFF.pick)?.rRaise).toBeGreaterThan(50);
    // let go of out to the side, the right arm low and out, bending down to reach the ground
    const set = at(LID_OFF.set)!;
    expect(set.rOut).toBeGreaterThan(60);
    expect(set.rRaise).toBeLessThan(40);
    expect(set.knee).toBeGreaterThan(15);
    // the left hand holds the terrarium all through
    for (const k of keys.slice(1, -1)) expect(k.pose.lRaise).toBe(66);
    expect(LID_OFF.pick).toBeLessThan(LID_OFF.set);
    expect(gestureLength('lidOff')).toBeGreaterThan(LID_OFF.set + LID_OFF.drop);
  });

  it("the friends scene's last beat is that gesture, with the terrarium Fern held out", () => {
    const hold = FRIENDS_FERN.steps.find((s): s is SayStep => s.id === 'terrarium')!;
    expect(hold.act?.gestures).toEqual([{ name: 'holdOut', item: 'ks-glass' }]);
    const lid = FRIENDS_FERN.steps.find((s): s is ActStep => s.id === 'lid')!;
    expect(lid.act.gestures).toEqual([{ name: 'lidOff', item: 'ks-glass' }]);
    expect(lid.act.chirp).toBe('trill');
  });
});

describe('#981 scene 43: the Heart Seed is a small round tin', () => {
  it('Fern holds it out on the line about it, and Bloombot holds it to its chest', () => {
    const heart = LANDMARK_FERN.steps.find((s): s is SayStep => s.id === 'heart')!;
    expect(heart.text).toMatch(/they're all in this tin/);
    expect(heart.act?.gestures).toEqual([{ name: 'holdOut', item: 'heartSeed' }]);
    const tin = LANDMARK_FERN.steps.find((s): s is ActStep => s.id === 'tin')!;
    expect(tin.act.gestures?.[0]).toEqual({ name: 'hug', item: 'heartSeed' });
  });

  it('the tin is round, with a lid a little wider than it, and held small (both hands round it)', () => {
    const tris = tinTris();
    const pts = tris.flat().map((v) => v.p);
    const r = Math.max(...pts.map((p) => Math.hypot(p[0], p[2])));
    expect(r).toBeCloseTo(TIN.lid, 3);
    expect(Math.min(...pts.map((p) => p[1]))).toBe(0);
    expect(Math.max(...pts.map((p) => p[1]))).toBeGreaterThan(TIN.height + TIN.lidHeight);
    expect(HELD_TALL['heart-seed-tin']).toBeLessThan(0.3);
  });
});

describe('#981 scenes 41 and 42 (A1): the cold frame, its cracked pane, the bee and the tomatoes', () => {
  it('stands at the nursery beds\' edge (just outside them, beside a bed), a few squares from Fern', () => {
    const fern = KEEPERS.find((k) => k.id === 'fern')!;
    const beds = REGIONS.find((r) => r.id === fern.region)!.patch;
    const inside = (x: number, z: number) => x >= beds.x && x < beds.x + beds.w && z >= beds.z && z < beds.z + beds.d;
    expect(inside(FERN_FRAME.x, FERN_FRAME.z)).toBe(false);
    expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => inside(FERN_FRAME.x + dx, FERN_FRAME.z + dz))).toBe(true);
    expect(Math.hypot(FERN_FRAME.x - fern.x, FERN_FRAME.z - fern.z)).toBeLessThanOrEqual(5);
    expect(FERN_FRAME.keeper).toBe('fern');
  });

  it('the tap reply walks over to it and taps its pane; the meeting ends peering in at it', () => {
    const reply = MEET_FERN.steps.find((s): s is ReplyStep => s.kind === 'reply')!;
    const tap = reply.choices.find((c) => c.id === 'tap')!;
    expect(tap.act.gestures).toEqual([{ name: 'walkUp', at: { spot: 'coldframe' } }, { name: 'tap', at: { spot: 'coldframe' } }]);
    expect(tap.later?.scene).toBe('patch-fern');
    const peer = MEET_FERN.steps.find((s): s is ActStep => s.id === 'peer')!;
    expect(peer.act.gestures?.[0]).toEqual({ name: 'look', at: { spot: 'coldframe' } });
  });

  it('the nursery beds scene meets at the cold frame, and the bee comes in, in close, just before the line about it', () => {
    expect(PATCH_FERN.frame.meet).toEqual({ spot: 'coldframe' });
    const i = PATCH_FERN.steps.findIndex((s) => s.id === 'bee');
    const bee = PATCH_FERN.steps[i] as SayStep;
    expect(bee.text.startsWith('A bee got in! Through the broken pane.')).toBe(true);
    const flyIn = PATCH_FERN.steps[i - 1] as ActStep;
    expect(flyIn.kind).toBe('act');
    expect(flyIn.cue).toBe('bee-in');
    expect(flyIn.shot?.look).toEqual({ spot: 'coldframe' });
    expect(flyIn.shot?.alone).toBe(true);
    // the bee is through the gap before the shot cuts back
    expect(flyIn.shot!.seconds!).toBeGreaterThanOrEqual(COLD_FRAME.beeIn + COLD_FRAME.beeThrough);
  });

  it('the tomatoes: only flowers at first, then fruit that swells and ripens red as the flowers go', () => {
    expect(tomatoPose(0)).toEqual({ fruit: 0, red: 0, flowers: 1 });
    expect(tomatoPose(1)).toEqual({ fruit: 1, red: 1, flowers: 0 });
    let last = tomatoPose(0);
    for (let k = 0.05; k <= 1; k += 0.05) {
      const p = tomatoPose(k);
      expect(p.fruit).toBeGreaterThanOrEqual(last.fruit);
      expect(p.red).toBeGreaterThanOrEqual(last.red);
      expect(p.flowers).toBeLessThanOrEqual(last.flowers);
      last = p;
    }
  });

  it('the bee takes a few seconds to come in, inside the time Fern says the line', () => {
    expect(COLD_FRAME.beeIn + COLD_FRAME.beeThrough).toBeLessThan(4);
    expect(COLD_FRAME.beeIn + COLD_FRAME.beeThrough + COLD_FRAME.fruitSeconds).toBeLessThan(8);
  });
});

describe('#981 scene 43 (B1): the Great Greenhouse opens its side panes', () => {
  const panes = ventPanes();

  it('every pane hangs on a wing wall, opening outward (away from the middle), none on the doors', () => {
    expect(panes.length).toBe(22);
    for (const p of panes) {
      const mx = p.hinge[0] + (p.along[0] * p.width) / 2;
      const mz = p.hinge[1] + (p.along[1] * p.width) / 2;
      expect(p.out[0] * mx + p.out[1] * mz).toBeGreaterThan(0);
      // (the north and south wings' ends, at z ±2.73 between x ±1, hold the doors)
      expect(Math.abs(mz) > 2.6 && Math.abs(mx) < 1.1).toBe(false);
      expect(p.width).toBeGreaterThan(0.3);
      // inside the model's footprint (8 by 6.2) and its walls' height
      expect(Math.abs(mx)).toBeLessThan(4);
      expect(Math.abs(mz)).toBeLessThan(3.1);
    }
    expect(VENT.y0).toBeGreaterThan(1.03);
    expect(VENT.y0 + VENT.height).toBeLessThan(2.0);
  });

  it('shut while asleep, all open once awake, and in between one after another round the building', () => {
    const n = panes.length;
    for (let i = 0; i < n; i++) {
      expect(paneOpen(0, i, n)).toBe(0);
      expect(paneOpen(1, i, n)).toBe(1);
    }
    expect(paneOpen(0.3, 0, n)).toBeGreaterThan(paneOpen(0.3, n - 1, n));
    expect(paneOpen(0.3, n - 1, n)).toBe(0);
  });

  it('a bee flies up to an open pane from out in the garden, and in through it', () => {
    const o = { x: 10, y: 2, z: 5, nx: 1, nz: 0 };
    const start = { x: 11.6, y: 2.35, z: 5.3 };
    const first = beeTrip(0, start, o)!;
    expect(Math.hypot(first.x - start.x, first.z - start.z)).toBeLessThan(0.01);
    const there = beeTrip(GREENHOUSE_BEES.approach, start, o)!;
    expect(Math.hypot(there.x - o.x, there.z - o.z)).toBeLessThan(0.01);
    const inside = beeTrip(GREENHOUSE_BEES.approach + GREENHOUSE_BEES.enter * 0.99, start, o)!;
    expect(inside.x).toBeLessThan(o.x);
    expect(beeTrip(GREENHOUSE_BEES.approach + GREENHOUSE_BEES.enter + 0.1, start, o)).toBeUndefined();
  });

  it('the landmark scene says what is on screen, and the friends scene plays in the garden with it lit above', () => {
    expect(REGIONS.find((r) => r.id === 'glasshouse')!.landmark!.kind).toBe('greenhouse');
    expect(LANDMARK_FERN.frame.note).toMatch(/side pane swung open/);
    expect(FRIENDS_FERN.frame.note).toMatch(/garden by the pond/);
  });
});

describe('#981: a walk over, then what it does there', () => {
  it('the tap waits for Bloombot to get to the cold frame (it never taps from where it stood)', () => {
    let played: Cue[] = [];
    const fake = { play: (cues: Cue[]) => ((played = cues), 3.1), begin: () => {}, speak: () => {}, stop: () => {}, end: () => {} } as unknown as StoryActors;
    const p = new StoryPerformer(fake, () => ({ x: -36.5, z: 4.5 }), () => 2.2);
    const reply = MEET_FERN.steps.find((s): s is ReplyStep => s.kind === 'reply')!;
    p.perform('bloombot', reply.choices.find((c) => c.id === 'tap')!.act);
    expect(played[0]).toEqual({ wait: 2.2 });
    expect(played[1].gesture).toBe('tap');
    expect(played[1].chirp).toBe('question');
  });

  it('a move on its own still plays by itself', () => {
    let played: Cue[] = [];
    const fake = { play: (cues: Cue[]) => ((played = cues), 0), begin: () => {}, speak: () => {}, stop: () => {}, end: () => {} } as unknown as StoryActors;
    const p = new StoryPerformer(fake, () => ({ x: 0, z: 0 }), () => 2);
    expect(p.perform('bloombot', { gestures: [{ name: 'walkUp', at: { spot: 'coldframe' } }] })).toBe(2);
    expect(played).toEqual([]);
  });
});

describe('#981: the close shot of a keepsake held low keeps the holder\'s head in frame', () => {
  it('is ITEM_SHOT.view tall when the head fits, taller when it would be cut off, with room over it', () => {
    expect(itemView(1)).toBe(ITEM_SHOT.view);
    expect(itemView(1, 1.3)).toBe(ITEM_SHOT.view);
    const v = itemView(1, 1.75);
    expect(v).toBeGreaterThan(ITEM_SHOT.view);
    // the top of the frame over the thing: half the frame less the share the thing sits over the middle
    expect(v * (0.5 - ITEM_SHOT.above)).toBeCloseTo(0.75 + ITEM_SHOT.headRoom, 6);
  });
});

describe('#981 a scene waits for Bloombot to get where it walks', () => {
  // Fern's friends scene opens with Bloombot walking over to the cold frame: the line after is said once it is there
  const run = (walking: () => boolean) => {
    const host: SceneRunnerHost = {
      memory: new MemorySceneMemory(),
      performer: { perform: () => 1, moving: walking },
      fill: (t) => t,
      textSpeed: () => 0,
      reducedMotion: () => true,
      blocker: () => undefined,
    };
    const runner = new SceneRunner([FRIENDS_FERN], host);
    runner.replay(FRIENDS_FERN.id, {}, { anywhere: true });
    runner.update(1);
    // past the framing, on the walk over
    for (let i = 0; i < 40 && runner.playing && runner.view.kind !== 'act'; i++) runner.update(0.1);
    return runner;
  };

  it('the act holds past its length while Bloombot is still walking, and a press waits too', () => {
    let walking = true;
    const runner = run(() => walking);
    expect(runner.view.kind).toBe('act');
    runner.update(2);
    expect(runner.view.kind).toBe('act');
    runner.advance();
    expect(runner.view.kind).toBe('act');
    walking = false;
    runner.update(0.05);
    expect(runner.view.kind).toBe('line');
  });

  it('a walk that never gets there holds it no longer than SCENE_TIMING.walkMore', () => {
    const runner = run(() => true);
    expect(runner.view.kind).toBe('act');
    for (let t = 0; t < 1 + SCENE_TIMING.walkMore + 0.5; t += 0.25) runner.update(0.25);
    expect(runner.view.kind).toBe('line');
  });
});
