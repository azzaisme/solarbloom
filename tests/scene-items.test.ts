import { describe, expect, it } from 'vitest';
import { LENS, lensTris } from '../src/rendering/StarLens';
import { existsSync } from 'node:fs';
import type { StoryActors } from '../src/app/StoryActors';
import { StoryPerformer } from '../src/app/StoryPerformer';
import { KEEPSAKES } from '../src/data/oldcity';
import { HELD_ITEM, heldItemModel, ITEM_SHOT } from '../src/data/sceneItems';
import { FRIENDS_PYLON } from '../src/data/scenes';
import type { Cue, KeeperCue } from '../src/data/storyGestures';
import type { ActStep, SayStep } from '../src/story/SceneTypes';

// #971: Pylon's line "Here, it's the old sign from the tram stop... it says Mast Ro" has the sign in Pylon's hands,
// then in Bloombot's arms. A scene gesture naming a keepsake (`item: 'ks-mast'`) is drawn with that keepsake's own
// model; an item with no model of its own (a page) is acted with empty hands, as before. #981: the Heart Seed is a
// small round tin, made in code (rendering/HeartSeedTin).

describe('#971: a keepsake handed over in a scene is drawn with its own model', () => {
  it("the tram sign's gesture picks the tram sign model", () => {
    expect(heldItemModel('ks-mast')).toBe('keepsake-tram-sign');
  });

  it('items with no model of their own, and models not loaded, fall back to empty hands', () => {
    for (const item of ['page', 'nonsense', undefined]) expect(heldItemModel(item), String(item)).toBeUndefined();
    expect(heldItemModel('ks-mast', () => false)).toBeUndefined();
    expect(heldItemModel('ks-mast', (m) => m === 'keepsake-tram-sign')).toBe('keepsake-tram-sign');
  });

  it('#981: the Heart Seed is drawn as its tin, made in code (so always there, loaded or not)', () => {
    expect(heldItemModel('heartSeed')).toBe('heart-seed-tin');
    expect(heldItemModel('heartSeed', () => false)).toBe('heart-seed-tin');
  });

  it('#981: the Star Lens is drawn as a lens in a brass ring wrapped in cloth, made in code (script 47)', () => {
    expect(heldItemModel('starLens')).toBe('star-lens');
    expect(heldItemModel('starLens', () => false)).toBe('star-lens');
    const tris = lensTris();
    const ys = tris.flatMap((t) => t.map((v) => v.p[1]));
    // stood on its edge from the ground up, its glass facing the front (both faces), the cloth hanging to its foot
    expect(Math.min(...ys)).toBeCloseTo(0, 5);
    expect(Math.max(...ys)).toBeCloseTo(LENS.middle + LENS.radius, 5);
    expect(tris.some((t) => t.every((v) => v.p[2] > LENS.depth / 2 - 1e-6))).toBe(true);
    expect(tris.some((t) => t.every((v) => v.p[2] < -LENS.depth / 2 + 1e-6))).toBe(true);
  });

  it('every keepsake model is on disk where the game loads models from', () => {
    for (const k of KEEPSAKES) expect(existsSync(`assets/raw/models/final/${k.model}.glb`), k.model).toBe(true);
  });

  describe("the performer gives the actors the sign: in Pylon's hands as it speaks, then into Bloombot's hug", () => {
    const calls: { actor: string; cue: KeeperCue }[] = [];
    let played: Cue[] = [];
    const fake = {
      play: (cues: Cue[]) => ((played = cues), cues.length),
      perform: (actor: string, cue: KeeperCue) => (calls.push({ actor, cue }), 1.5),
      begin: () => {},
      speak: () => {},
      stop: () => {},
      end: () => {},
    } as unknown as StoryActors;
    const p = new StoryPerformer(fake);
    const sign = FRIENDS_PYLON.steps.find((s): s is SayStep => s.id === 'sign')!;
    const hug = FRIENDS_PYLON.steps.find((s): s is ActStep => s.id === 'hug')!;

    it("Pylon holds it out with the sign in its hands (the scene's own data)", () => {
      p.begin({ frame: { actors: ['bloombot', 'pylon'] } });
      p.perform('pylon', sign.act!);
      expect(calls).toEqual([{ actor: 'pylon', cue: { pose: 'give', at: undefined, item: 'keepsake-tram-sign' } }]);
    });

    it('Bloombot reaches out empty-handed, then hugs the sign', () => {
      p.perform('bloombot', hug.act);
      expect(played.map((c) => [c.gesture, c.item])).toEqual([
        ['holdOut', undefined],
        ['hug', 'keepsake-tram-sign'],
      ]);
    });

    it('a page held to the chest stays as it was (no model, no item)', () => {
      calls.length = 0;
      expect(p.cues({ gestures: [{ name: 'hug', item: 'page' }] })).toEqual([{ gesture: 'hug' }]);
      p.perform('pylon', { gestures: [{ name: 'holdOut', item: 'page' }] });
      expect(calls[0].cue).toEqual({ pose: 'give', at: undefined });
    });
  });

  it('the sign is drawn big enough, and the close look frames it tight enough, to read MAST RO at 720p', () => {
    // the letters are painted 215 px tall on a 1024 px painting 0.52 m across, on a model 1.2 m tall
    // (assets/tools/klad_tram_sign.py SIZE, PX, SPAN), so each line of letters is this much of the sign's height
    const letters = HELD_ITEM.tall * ((215 / 1024) * 0.52) / 1.2;
    const px = (letters / ITEM_SHOT.view) * 720;
    expect(px).toBeGreaterThan(18);
    // and the holder's head still in the frame (a Keeper stands 1.3 tall; it holds the sign out at about 0.75)
    expect(0.75 + ITEM_SHOT.view * (0.5 - ITEM_SHOT.above)).toBeGreaterThan(1.25);
  });
});
