import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INTRO_SPOTS } from '../src/data/scenesIntro';
import { FIRST_PAGE_SCENE } from '../src/data/scenesMain';
import { JETTY_SOLID_CELL, JETTY_SOLID_RUNS } from '../src/data/jettySolids';
import { jettySolids, JETTY_DECK_MODEL, jettyPlacement, type WorldBox } from '../src/rendering/Bridges';
import { sceneShot, SHOT } from '../src/story/SceneCamera';

/**
 * #980 follow-up: the first page's scene shot, with Bloombot on the jetty, stood behind a rope post, the post and its
 * rope across Bloombot. The jetty model went into the line of sight as its whole bounds, one solid block, so the scene
 * camera found no clear angle anywhere on it and kept its first. Now its solids are its rope posts and ropes.
 */

/** The vertices of jetty.glb above its deck (model metres): posts, ropes and the bollard. */
function overDeck(): [number, number, number][] {
  const b = readFileSync(new URL('../assets/raw/models/final/jetty.glb', import.meta.url));
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  const bin = b.subarray(20 + len + 8);
  const acc = j.accessors[j.meshes[0].primitives[0].attributes.POSITION];
  const view = j.bufferViews[acc.bufferView];
  const off = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out: [number, number, number][] = [];
  for (let i = 0; i < acc.count; i++) {
    const at = off + i * (view.byteStride ?? 12);
    const y = bin.readFloatLE(at + 4);
    if (y >= JETTY_DECK_MODEL + 0.08) out.push([bin.readFloatLE(at), y, bin.readFloatLE(at + 8)]);
  }
  return out;
}

const inside = (b: WorldBox, x: number, y: number, z: number) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1;

describe('#980 follow-up: the jetty in the way of a look', () => {
  it('covers every part of the model above its deck (posts, ropes, the coil), measured from jetty.glb', () => {
    const v = overDeck();
    const C = JETTY_SOLID_CELL;
    expect(v.length).toBeGreaterThan(500);
    const missed = v.filter(([x, y, z]) => {
      const cx = Math.floor(x / C);
      const cz = Math.floor(z / C);
      const cy = Math.floor(y / C);
      return !JETTY_SOLID_RUNS.some(([rx, rz, y0, y1]) => rx === cx && rz === cz && cy >= y0 && cy <= y1);
    });
    expect(missed, 'regenerate with python tools/jetty-solids.py').toEqual([]);
  });

  it('is its posts and ropes, not one block: the middle of the deck is clear at any height Bloombot stands', () => {
    const deckY = 1;
    const boxes = jettySolids(deckY);
    const { cx, cz } = jettyPlacement();
    expect(boxes.length).toBe(JETTY_SOLID_RUNS.length);
    for (let y = deckY; y < deckY + 1.5; y += 0.1) expect(boxes.some((b) => inside(b, cx, y, cz))).toBe(false);
    // small boxes: a cell of the model across each
    for (const b of boxes) expect(Math.max(b.x1 - b.x0, b.z1 - b.z0)).toBeLessThan(0.11);
  });

  it('the page\'s shot of Bloombot where the intro leaves it has nothing of the jetty between the camera and it', () => {
    // feet on the deck at height 0
    const boxes = jettySolids(0);
    const a = INTRO_SPOTS.ashore;
    const bot = { x: a.x + 0.5, z: a.z + 0.5 };
    const blocked = (x: number, y: number, z: number) => boxes.some((b) => inside(b, x, y, z));
    const look = FIRST_PAGE_SCENE.frame.look as { x: number; z: number };
    // whichever way the player looked before
    for (const heading of [0, 90, 180, 270]) {
      const shot = sceneShot([bot], { look, heading, aspect: 16 / 9, heights: [0.9], minZoom: 4, maxZoom: 20, solid: () => -Infinity, blocked });
      const yr = (shot.yaw * Math.PI) / 180;
      const pr = (shot.pitch * Math.PI) / 180;
      const cam = { x: shot.x + shot.boom * Math.cos(pr) * Math.sin(yr), y: shot.y + SHOT.pivot + shot.boom * Math.sin(pr), z: shot.z + shot.boom * Math.cos(pr) * Math.cos(yr) };
      // its whole figure: up it and across it
      for (const f of SHOT.looks.heights) for (const side of SHOT.looks.sides) {
        const to = { x: bot.x + Math.cos(yr) * side * 0.9, y: 0.9 * f, z: bot.z - Math.sin(yr) * side * 0.9 };
        for (let t = 0; t < 0.9; t += 0.01) {
          const x = cam.x + (to.x - cam.x) * t;
          const y = cam.y + (to.y - cam.y) * t;
          const z = cam.z + (to.z - cam.z) * t;
          if (Math.hypot(x - bot.x, z - bot.z) < SHOT.own) continue;
          expect(blocked(x, y, z), `heading ${heading}: the look to Bloombot at ${f} of its height, ${side} across, passes the jetty at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
        }
      }
    }
  });
});
