import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { StoryScenes } from '../src/app/StoryScenes';
import { createInitialState, GROUND } from '../src/core/GameState';
import { BURIED_BOXES, boxFinds } from '../src/data/buriedBoxes';
import { KEEPER_STORIES } from '../src/data/keepers';
import { HELD_SPIN } from '../src/data/sceneItems';
import { FRIENDS_VEGA, LANDMARK_VEGA, MEET_VEGA, PATCH_VEGA } from '../src/data/scenes';
import { GESTURES, gestureLength, SPIN } from '../src/data/storyGestures';
import { Sim } from '../src/gameplay/Sim';
import { HeldItem } from '../src/rendering/HeldItem';
import { DOME, inDome, splitDome } from '../src/rendering/ObservatoryDome';
import { splitLid } from '../src/rendering/LidSplit';
import { GATE_ORDER } from '../src/story/SceneRunner';
import type { ActStep, SayStep } from '../src/story/SceneTypes';

// #981, Observatory Hill: what Vega's four scenes say is there on screen. The hilltop's scene waits for dusk, when
// glow-worms light up in the grass; the observatory's dome rolls open and a telescope swings down onto the island;
// the Star Lens is a lens wrapped in cloth; the buried boxes it shows on the map can be dug up; the orrery spins.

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

describe('#981 scene 46: the hilltop waits for dusk, and its glow-worms', () => {
  /** StoryScenes' daylight check alone, with the clock saying dusk or not */
  const daylight = (dusky: boolean, s = PATCH_VEGA) => StoryScenes.prototype.daylight.call({ host: { sim: { clock: { dusky: () => dusky } } } } as never, s);

  it('only the hilltop scene waits for dusk: through the day it waits, from dusk to dawn it may play', () => {
    expect(PATCH_VEGA.frame.dusk).toBe(true);
    for (const s of [MEET_VEGA, LANDMARK_VEGA, FRIENDS_VEGA]) expect(s.frame.dusk, s.id).toBeFalsy();
    expect(daylight(false)).toBe(true);
    expect(daylight(true)).toBe(false);
    expect(daylight(false, MEET_VEGA)).toBe(false);
  });

  it('the wait for dusk comes before "far": Vega stays home through the day, and only hurries over at dusk', () => {
    expect(GATE_ORDER.indexOf('daylight')).toBeLessThan(GATE_ORDER.indexOf('far'));
    expect(GATE_ORDER.indexOf('daylight')).toBeLessThan(GATE_ORDER.indexOf('restoring'));
  });

  it('dusk is the evening twilight and the night, until dawn', () => {
    const sim = new Sim(createInitialState(7));
    const at = (f: number) => {
      (sim.clock as unknown as { dayFraction: () => number }).dayFraction = () => f;
      return sim.clock.dusky();
    };
    expect(at(0.1)).toBe(false);
    expect(at(0.5)).toBe(false);
    expect(at(0.66)).toBe(true);
    expect(at(0.9)).toBe(true);
    expect(at(0.999)).toBe(true);
  });

  it('the first line is said in the grass, Vega bent over it, Bloombot crouching nose to it after', () => {
    const first = PATCH_VEGA.steps[0] as SayStep;
    expect(first.text).toMatch(/^There are glow-worms in the grass/);
    expect(first.act?.gestures?.[0].name).toBe('crouch');
    const nose = PATCH_VEGA.steps.find((s): s is ActStep => s.kind === 'act' && s.id === 'nose')!;
    expect(nose.act.gestures?.[0].name).toBe('crouch');
    expect(nose.act.chirp).toBe('coo');
  });
});

describe('#981 scene 47: the dome rolls open and the telescope swings down onto the island', () => {
  const { pos, idx } = glbMesh('assets/raw/models/final/sky-observatory.glb');
  // the way to the island from the observatory (it stands at the island's north-east)
  const dir = { x: -0.67, z: 0.74 };
  const parts = splitDome(pos, idx, dir);
  const tris = (t: number[]) => Array.from({ length: t.length / 3 }, (_, i) => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]]);
  const mid = (t: number[]) => [0, 1, 2].map((c) => (pos[t[0] * 3 + c] + pos[t[1] * 3 + c] + pos[t[2] * 3 + c]) / 3);

  it('every triangle goes to the rest or to one half of the dome, and the halves are about even', () => {
    expect(parts.rest.length + parts.left.length + parts.right.length).toBe(idx.length);
    expect(parts.left.length / 3).toBeGreaterThan(40);
    expect(parts.right.length / 3).toBeGreaterThan(40);
    const r = parts.left.length / parts.right.length;
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(2);
  });

  it("the dome is the small white dome on the roof: nothing of the dish or the drum's wall goes with it", () => {
    for (const t of tris([...parts.left, ...parts.right])) {
      const [x, y, z] = mid(t);
      expect(y).toBeGreaterThan(DOME.roof);
      expect(Math.hypot(x - DOME.x, z - DOME.z)).toBeLessThan(DOME.radius);
    }
    // the dish (out at the back, x below -0.5) stays with the building
    const dish = tris(idx).filter((t) => mid(t)[1] > 5);
    expect(dish.every((t) => !inDome(mid(t)[0], mid(t)[1], mid(t)[2]))).toBe(true);
    // and the dome's own top (its highest point, 4.62) is in it
    const top = Math.max(...[...parts.left, ...parts.right].map((i) => pos[i * 3 + 1]));
    expect(top).toBeGreaterThan(4.5);
  });

  it('each half is on its own side of the line to the island (the gap opens along it, the telescope out through it)', () => {
    const side = (t: number[]) => {
      const [x, , z] = mid(t);
      return (x - DOME.x) * dir.z - (z - DOME.z) * dir.x;
    };
    expect(tris(parts.left).every((t) => side(t) > 0)).toBe(true);
    expect(tris(parts.right).every((t) => side(t) <= 0)).toBe(true);
  });

  it('the telescope ends pointing down, out over the island, and starts up at the sky', () => {
    expect(DOME.up).toBeGreaterThan(45);
    expect(DOME.down).toBeLessThan(0);
    expect(DOME.down).toBeGreaterThan(-30);
  });
});

describe('#981 the buried boxes Vega marks on the map (script 47): dug up like a rubble pile', () => {
  it('every region has its boxes, each on its own ground square, drawn as a mound and in the way like a pile', () => {
    const sim = new Sim(createInitialState(7));
    expect(BURIED_BOXES.length).toBeGreaterThanOrEqual(10);
    for (const b of BURIED_BOXES) {
      const t = sim.grid.get(GROUND, b.x, b.z)!;
      expect(t, b.id).toBeDefined();
      expect(t.prop, b.id).toBe(`cache:${b.id}`);
      expect(t.blocked, b.id).toBe(true);
      expect(t.feature, b.id).not.toBe('water');
      // with open ground beside it to stand on and dig from
      const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
        const n = sim.grid.get(GROUND, b.x + dx, b.z + dz);
        return n && !n.blocked && n.feature !== 'water';
      });
      expect(beside, b.id).toBe(true);
    }
  });

  it('a box digs up once: it is opened in the save, the farm hears of it, and what is in it unlocks', () => {
    const sim = new Sim(createInitialState(7));
    const heard: string[] = [];
    sim.bus.on('cache.opened', (e) => heard.push(e.cacheId));
    const b = BURIED_BOXES.find((x) => x.id === 'c-oldMarket-1')!;
    expect(sim.moves.boxAt(b.x, b.z)).toEqual(b);
    const found = sim.moves.digBox(b.id)!;
    expect(found).toContain('plans for the bunting pole');
    expect(sim.state.salvage!.caches).toContain(b.id);
    expect(heard).toEqual([b.id]);
    expect(sim.moves.boxAt(b.x, b.z)).toBeUndefined();
    expect(sim.moves.digBox(b.id)).toBeUndefined();
    expect(heard).toEqual([b.id]);
  });

  it("what a box holds is said in plain words: plans and the old parts a project waits on", () => {
    expect(boxFinds('c-mastRow-1')).toEqual(expect.arrayContaining(['plans for festoon bulbs', 'old parts for old lamps at the workbench']));
    for (const b of BURIED_BOXES) for (const w of boxFinds(b.id)) expect(w).not.toMatch(/cache|tech|unlock/i);
  });
});

describe('#981 scene 48: the orrery spins', () => {
  const { pos, idx } = glbMesh('assets/raw/models/final/keepsake-orrery.glb');
  const { body, lid: top } = splitLid(pos, idx, HELD_SPIN['keepsake-orrery']);

  it('its top (the ring of planets and the sun) comes apart from its drum, round the upright middle', () => {
    expect(body.length / 3).toBeGreaterThan(100);
    expect(top.length / 3).toBeGreaterThan(100);
    const r = (i: number) => Math.hypot(pos[i * 3], pos[i * 3 + 2]);
    // the planets' ring reaches right out; the drum's top stays below the seam
    expect(Math.max(...top.map(r))).toBeGreaterThan(0.25);
    expect(Math.max(...body.map((i) => pos[i * 3 + 1]))).toBeLessThan(0.45);
  });

  it('still until the finger flicks it, fastest just after, running down to a stop', () => {
    expect(HeldItem.spinSpeed(SPIN.flick - 0.01)).toBe(0);
    expect(HeldItem.spinSpeed(SPIN.flick)).toBeCloseTo(SPIN.turns, 5);
    expect(HeldItem.spinSpeed(SPIN.flick + 1)).toBeLessThan(SPIN.turns);
    expect(HeldItem.spinSpeed(SPIN.flick + SPIN.slow)).toBe(0);
    // the gesture flicks it within its length, and holds watching it
    expect(SPIN.flick).toBeLessThan(gestureLength('spin'));
    expect(GESTURES.spin.hold).toBe(true);
  });

  it('Vega likes a tomato as a gift too (the script: "moonflowers, glass, or a tomato")', () => {
    expect(KEEPER_STORIES.vega.likes).toEqual(expect.arrayContaining(['moonflower', 'glass', 'tomato']));
  });
});
