// Inspect one ground decoration per bay, using the fallback art that draws while GLBs load.
// Test the actual movement rule on every occupied square, independently of the drawing.
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { runSceneAudit, formatReport } from '../.agents/skills/opengame-scene-audit/helpers/scene-audit.js';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, logLevel: 'error' });
try {
  const load = (p) => vite.ssrLoadModule(p);
  const { makeSim, PAD, fill } = await load('/tests/helpers.ts');
  const { LIGHT } = await load('/src/data/lights.ts');
  const { Walker } = await load('/src/gameplay/Walker.ts');
  const { decorKey, decorValue, decorOccupant } = await load('/src/core/Decor.ts');
  const { DECOR_OPTIONS, decorCells } = await load('/src/data/cozy.ts');
  const { drawDecor } = await load('/src/rendering/DecorArt.ts');
  const sim = makeSim();
  fill(sim, 2, 2, 7, 7, 'restored');
  const walker = new Walker(sim);
  const key = decorKey(PAD, 3, 3);
  sim.state.cozy ??= {};
  sim.state.cozy.decor ??= {};
  const options = DECOR_OPTIONS.filter((o) => !o.wall);
  for (const far of [false, true])
    for (let rot = 0; rot < 4; rot++) {
      const parts = [{ id: 'pad', min: [0, -0.2, 0], max: [8, 0.0, 8], collider: true }];
      for (const [i, o] of options.entries()) {
        const cells = decorCells(o.id, rot, 3, 3);
        sim.state.cozy.decor[key] = decorValue(o.id, rot);
        for (const { x, z } of cells) {
          const t = sim.grid.get(PAD, x, z);
          assert(walker.walkable(PAD, x, z));
          t.occupantId = decorOccupant(key);
          assert.equal(!walker.walkable(PAD, x, z), o.solid, o.id);
          t.occupantId = undefined;
        }
        // Aggregate component bounds. Holes within a decoration and foliage need visual review.
        const min = [Infinity, Infinity, Infinity],
          max = min.map((x) => -x);
        drawDecor(
          {
            lod: far ? 0 : 1,
            model: () => false,
            foliage: () => {},
            add(type, hex, p, size) {
              for (let a = 0; a < 3; a++) {
                const half = (typeof size === 'number' ? size : size[a]) / 2;
                min[a] = Math.min(min[a], p[a] - half);
                max[a] = Math.max(max[a], p[a] + half);
              }
            },
          },
          o.id,
          2 + 4 * (i % 10),
          0,
          2 + 4 * Math.floor(i / 10),
          rot,
          far,
        );
        if (!Number.isFinite(min[0])) {
          assert(!o.solid, o.id + ' has no solid geometry');
          continue;
        }
        parts.push({
          id: o.id,
          min,
          max,
          hangs: LIGHT[o.id]?.line ? 'Suspended from power lines by LightVisuals' : undefined,
          collider: o.solid,
          nocollide: o.solid ? undefined : 'walkable decoration',
        });
      }
      parts[0].max = [40, 0, 4 * Math.ceil(options.length / 10)];
      const report = runSceneAudit(
        { parts, groundY: 0 },
        { notApplicable: { stairs: 'Flat decoration pad. Island routes use Walker tests.' } },
      );
      console.log({ rot, far, count: options.length }, formatReport(report));
      if (!report.ok) process.exitCode = 1;
    }
} finally {
  await vite.close();
}
