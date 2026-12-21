// E23.12.3 (#530), part 3 (was tests/e2e/cat-proof.e2e.mjs, section 6): in a new game (no cat found yet) a cat behind
// something solid is not seen. A grown tree and a landmark each hide a cat (a building and a ruin are retired: see the
// checks). The park has too few
// of them close to its hiding spots, so two more areas are grown and cleared and the park blooms in full (so trees
// are grown). Each view is chosen from the map, not from the sight check: a hiding spot and a tile near it where that
// thing stands (Game.standingAt), the camera turned so it is on the line to the cat (lower tilts are tried too, as a
// player would tilt to look past). Depth picks then say what is drawn across the cat's screen box: it must be that
// thing, in front of the cat. Then the GPU sight and the CPU fallback (core/CatSight cpuSeenPixels, what WebGPU uses)
// must both find the cat hidden, the pointer must say nothing and bloombot beside it must not offer "Say hello".
import { CAT_WORD, catHelpers, flat, frames, pointAtCat, settleCamera } from '../lib/story.mjs';

export default {
  topic: 'cat-sight',
  about: 'Before the first find, a cat behind a tree or a landmark is not seen.',
  areas: ['story', 'picking', 'camera'],
  storyPlayed: true,
  setup: async (t) => {
    await catHelpers(t, { grow: false });
    t.state.pairs = await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      s.state.progression.coreActivated = true;
      const bloom = (id) => {
        for (const tile of s.areas.tiles(id)) {
          if (tile.blocked || tile.occupantId || tile.feature === 'water') continue;
          tile.ground = 'restored';
          tile.pollution = 0;
          tile.bloom = 4;
          s.grid.touch(tile);
        }
      };
      for (let n = 0; n < 2; n++) {
        const id = s.areas.nextGoal();
        if (!id) break;
        bloom(id);
        s.areas.clear(id, true);
      }
      bloom('park'); // its trees grown beside its own hiding spots
      g.chunks.markAll();
      s.state.cat.active = undefined;
      // every spot a cat may hide at: the renderer's "under the HUD on this screen" filter is set aside while the spot
      // is chosen and the cat hides, so the pick doesn't depend on where the camera was
      s.cat.anchorView = () => 'offscreen';
      const near = { building: [1.5, 5], tree: [1.2, 4], ruin: [1, 4], landmark: [1.5, 5] };
      const out = { building: [], tree: [], ruin: [], landmark: [] };
      for (const a of s.cat.candidates()) {
        const [cx, cy, cz] = a.pos;
        for (let dx = -5; dx <= 5; dx++)
          for (let dz = -5; dz <= 5; dz++) {
            const x = Math.floor(cx) + dx;
            const z = Math.floor(cz) + dz;
            s.grid.get('g', x, z); // generates the chunk if need be
            const kind = g.standingAt(x, z);
            if (!kind) continue;
            const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
            if (d < near[kind][0] || d > near[kind][1]) continue;
            out[kind].push({ kind, anchor: a.id, cx, cy, cz, bx: x, bz: z, d, yaw: (Math.atan2(x + 0.5 - cx, z + 0.5 - cz) * 180) / Math.PI });
          }
      }
      for (const k of Object.keys(out)) out[k].sort((p, q) => p.d - q.d);
      return out;
    });
    await frames(t, 30); // the grown areas draw
  },
  checks: {
    'a new game has found no cat yet': async (t) => {
      t.expect(await t.run(() => window.solarbloom.sim.state.cat.found === 0 && !window.solarbloom.sim.cat.known), 'a new game should have no cat found yet');
    },
    // (a building is retired, owner 21 Dec 2026: on the island since its redesign the only buildings near a hiding spot
    // are low one-storey street sheds, and from every view, even tilted past photo mode's limit, the camera looks over
    // them, so no building stands between the camera and a hiding cat)
    'a cat behind a grown tree is not seen': (t) => behind(t, 'tree'),
    // (a ruin is retired, owner 9 Dec 2026: the camera rises over a ruin Bloombot stands against (#1002), so beside
    // the cat it shows over one, and no spot in the park has a ruin hiding a cat from open ground past it)
    'a cat behind a landmark is not seen': (t) => behind(t, 'landmark'),
  },
};

/**
 * What is drawn frontmost across the cat's screen box, from depth picks at five points (its middle and four points
 * around it): covering the cat means being in front of all of it, not only its middle.
 */
const drawnAtCat = (t) =>
  t.run(async () => {
    const g = window.solarbloom;
    const id = g.sim.state.cat.active.id;
    const box = g.sight.box(g.cat.rootOf(id));
    if (!box) return undefined;
    const out = [];
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.3], [0.75, 0.3], [0.25, 0.75], [0.75, 0.75]]) {
      const pick = await g.sight.at(box.x + box.w * fx, box.y + box.h * fy);
      const p = pick.point;
      // `rise`: how far above the ground there the point is (on the thing itself, not the bare ground of its tile)
      out.push({ path: pick.path, point: p, kind: p && g.standingAt(Math.floor(p.x), Math.floor(p.z)), rise: p ? p.y - g.groundY(p.x, p.z) : 0 });
    }
    return out;
  });

/** A cat hides where a `kind` stands on the line to it, and is not seen from there. */
async function behind(t, kind) {
  const pairs = t.state.pairs[kind];
  let found;
  const tries = [];
  for (const p of pairs.slice(0, 14)) {
    const hid = await t.run((p) => {
      const s = window.solarbloom.sim;
      if (s.state.cat.active?.anchorId !== p.anchor) {
        // the cat hiding before goes, with its drawn view (a view left behind would still be drawn and picked)
        if (s.state.cat.active) window.solarbloom.cat.hide(s.state.cat.active.id, false);
        s.state.cat.active = undefined;
        s.cat.spawn(p.anchor);
      }
      return s.state.cat.active?.anchorId === p.anchor;
    }, p);
    if (!hid) {
      tries.push(`${p.anchor}: no cat hid there`);
      continue;
    }
    await frames(t, 3); // the cat's model goes in on the next frame
    for (const [zoom, tilt] of [[1.6, 0], [1.6, -14], [2.4, -14], [1.6, -22]]) {
      let drawn;
      for (let n = 0; n < 2 && !drawn; n++) {
        await t.run(([p, zoom, tilt]) => window.view(p.cx, p.cz, p.yaw, zoom, tilt), [p, zoom, tilt]);
        await settleCamera(t);
        drawn = await drawnAtCat(t);
      }
      // at every point: that thing (for a tree, its crown spreading past its own tile), in front of the cat
      const on = (d) => !!d.point && (d.kind === kind || (kind === 'tree' && Math.hypot(d.point.x - p.bx - 0.5, d.point.z - p.bz - 0.5) < 1.5)) && d.rise > 0.05 && !d.path.some((n) => /cat/i.test(n));
      tries.push(`${p.anchor}@${p.bx},${p.bz} z${zoom} t${tilt}: ${drawn ? drawn.map((d) => (on(d) ? kind : d.path.some((n) => /cat/i.test(n)) ? 'cat' : (d.kind ?? 'ground'))).join('/') : 'off screen'}`);
      if (drawn && drawn.every(on)) {
        found = { p, drawn, zoom, tilt };
        break;
      }
    }
    if (found) break;
  }
  t.expect(!!found, `a hiding spot with a ${kind} on the line to it, from the map (${found ? `${found.p.anchor}, the ${kind} at ${found.p.bx},${found.p.bz}, heading ${found.p.yaw.toFixed(0)}°, tilt ${found.tilt}` : `none of ${pairs.length} pairs: ${tries.join(' | ')}`})`);
  if (!found) return;
  const { p, drawn, zoom, tilt } = found;
  t.log(`depth picks across the cat's screen box: the ${kind} is drawn in front at all five points, ${Math.min(...drawn.map((d) => d.rise)).toFixed(2)}+ above the ground (${drawn[0].path.slice(0, 3).join(' < ')})`);
  const seen = await pointAtCat(t, { x: p.cx, z: p.cz, yaw: p.yaw, zoom, tilt }, `1-pointer-behind-${kind}`);
  const cpu = await t.run(() => window.solarbloom.catSeenPixelsCpu(window.solarbloom.sim.state.cat.active.id));
  t.expect(!!seen && !seen.visible && seen.px < 100, `behind the ${kind}: the cat should not be seen (${seen?.px} px of it drawn)`);
  t.expect(cpu < 100, `behind the ${kind}: the CPU fallback (WebGPU's) should not see it either (${cpu.toFixed(0)} px)`);
  t.expect(!!seen && !CAT_WORD.test(seen.tip), `behind the ${kind}: the pointer on its spot should say nothing of a cat (${flat(seen?.tip ?? '')})`);
  // what Interact would act on, in this same view, bloombot right beside the cat and facing it: never the hidden cat.
  // (The overview shows no prompt by design since 8 Dec 2026, so the prompt itself can't be read here; and in
  // bloombot's own view the camera rises over what bloombot backs into, so there the cat is in plain view.)
  const greet = await t.run(() => {
    const g = window.solarbloom;
    const id = g.sim.state.cat.active.id;
    const v = g.cat.targetWorld(id);
    const b = g.bot.world();
    g.bot.pose.facing = Math.atan2(v.x - b[0], v.z - b[2]);
    return { botDist: Math.hypot(b[0] - v.x, b[2] - v.z), offered: g.interactCandidates().filter((c) => c.kind === 'cat').map((c) => c.verb) };
  });
  t.expect(greet.botDist < 1.6 && !greet.offered.length, `behind the ${kind}: bloombot right beside it should not offer "Say hello" (${greet.offered.join(', ') || 'nothing'}; ${greet.botDist.toFixed(2)} from it)`);
  // put the view back
  await t.page.mouse.move(5, 5);
  await t.run(() => {
    const g = window.solarbloom;
    g.overviewOn = false;
    g.camera.pitchOffset = 0;
    g.hud.hideTip();
  });
}
