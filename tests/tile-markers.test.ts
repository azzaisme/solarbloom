import * as pc from 'playcanvas';
import { expect, it } from 'vitest';
import { hillCorners, onHill } from '../src/core/Height';
import { ISLAND_GEN } from '../src/core/OldCityLayout';
import { Sim } from '../src/gameplay/Sim';
import { createInitialState, GROUND } from '../src/core/GameState';
import { Overlays } from '../src/rendering/Overlays';
import { pavingOverlayLift } from '../src/rendering/PavingSurface';
import { SLAB_TOP } from '../src/rendering/SceneBuilder';
import { initLowPoly } from '../src/rendering/Shapes';
import { TileFx } from '../src/rendering/TileFx';
import { tileMarkerMesh } from '../src/rendering/TileMarker';
import { headlessApp, makeSim } from './helpers';

it('changes the primary marker with the action and keeps it above restored paving', () => {
  const { device, root, destroy } = headlessApp();
  try {
    initLowPoly(device);
    const sim = makeSim(7);
    const tile = sim.grid.get(GROUND, 8, 8)!;
    Object.assign(tile, { feature: 'paving', ground: 'restored', blocked: false });
    const overlays = new Overlays(sim, root);
    const { frame, frameMi, shimmer } = overlays as unknown as { frame: pc.Entity; frameMi: pc.MeshInstance; shimmer: pc.Entity };
    const styles = {
      hover: 'hover', info: 'selected', ok: 'valid', restore: 'restore', bad: 'invalid',
    } as const;
    for (const tone of ['hover', 'info', 'ok', 'restore', 'bad'] as const) {
      overlays.showFrame(tile.roofId, tile.x, tile.z, 1, tone);
      expect(frameMi.mesh).toBe(tileMarkerMesh(device, styles[tone]));
      const surface = sim.grid.tileWorld(tile)[1] + SLAB_TOP + pavingOverlayLift(sim.grid, tile);
      expect(frame.getPosition().y).toBeGreaterThan(surface);
      expect(shimmer.enabled).toBe(tone === 'restore');
    }
    overlays.showFrame(tile.roofId, tile.x, tile.z, 2, 'restore');
    overlays.reducedMotion = true;
    overlays.update(0.1);
    expect(frameMi.mesh).toBe(tileMarkerMesh(device, 'restore', 2));
    expect(shimmer.enabled).toBe(false);
    const marker = frameMi.material as pc.StandardMaterial;
    overlays.update(.1, undefined, 1, true);
    expect(marker.opacity).toBeCloseTo(.36);
    overlays.update(.1, undefined, 0, true);
    expect(marker.opacity).toBe(1);
    overlays.update(.1, undefined, 1, false);
    expect(marker.opacity).toBe(1);
    overlays.showFrame(tile.roofId, tile.x, tile.z, 1, 'bad');
    overlays.update(.1, undefined, 1, true);
    expect(marker.opacity).toBe(1);
  } finally {
    destroy();
  }
});

it('prioritizes the focused marker on a marked objective and shows gold again when focus leaves', () => {
  const { device, root, destroy } = headlessApp();
  try {
    initLowPoly(device);
    const sim = makeSim(7);
    const tile = sim.grid.get(GROUND, 8, 8)!;
    const fx = new TileFx(sim, root, device);
    const over = new Overlays(sim, root);
    const update = () => fx.showObjectiveTiles([tile], (t) => over.framesTile(t));
    update();
    const marker = root.findByName('objective-tile') as pc.Entity;
    expect(marker.render?.meshInstances[0].mesh).toBe(tileMarkerMesh(device, 'objective'));
    over.showFrame(tile.roofId, tile.x, tile.z, 1, 'restore');
    update();
    expect(marker.enabled).toBe(false);
    over.hideFrame();
    fx.reducedMotion = true;
    update();
    expect(marker.enabled).toBe(true);
    expect(marker.findByName('objective-shimmer')?.enabled).toBe(false);
    fx.showObjectiveTiles([]);
    expect(root.findByName('objective-tile')).toBeNull();
  } finally {
    destroy();
  }
});

/** One steep, even square falling each way: north, south, east and west. */
function hillsides(): [number, number][] {
  const found = new Map<string, [number, number]>();
  for (let z = -90; z < 105 && found.size < 4; z++)
    for (let x = -90; x < 105; x++) {
      if (!onHill(x, z, ISLAND_GEN)) continue;
      const [a, b, c, d] = hillCorners(x, z);
      const east = b - a;
      const south = d - a;
      if (Math.abs(a + c - b - d) > 0.001) continue;
      const way = Math.abs(east) > 0.3 && Math.abs(south) < 0.01 ? (east > 0 ? 'w' : 'e') : Math.abs(south) > 0.3 && Math.abs(east) < 0.01 ? (south > 0 ? 'n' : 's') : '';
      if (way && !found.has(way)) found.set(way, [x, z]);
    }
  expect(found.size).toBe(4);
  return [...found.values()];
}

it('keeps the whole green square on the terrain through camera turns and a return to flat ground', () => {
  const { device, root, destroy } = headlessApp();
  try {
    initLowPoly(device);
    const state = createInitialState(7);
    state.layers[0].gen = ISLAND_GEN;
    const sim = new Sim(state);
    const overlays = new Overlays(sim, root);
    const frame = root.findByName('frame') as pc.Entity;
    // Steep hillsides falling to each side, then a flat cell using the same marker.
    for (const [x, z] of [...hillsides(), [8, 8]]) {
      const tile = sim.grid.get(GROUND, x, z)!;
      overlays.showFrame(GROUND, x, z, 1, 'restore');
      for (const [vx, vz] of [[0, 2], [2, 0], [0, -2], [-2, 0]]) {
        overlays.update(.1, { x: x + .5 + vx, z: z + .5 + vz });
        const world = frame.getWorldTransform();
        for (const a of [-.415, .415]) for (const b of [-.415, .415]) {
          const p = world.transformPoint(new pc.Vec3(a, 0, b));
          expect(Math.abs(p.x - x - .5)).toBeCloseTo(.415, 4);
          expect(Math.abs(p.z - z - .5)).toBeCloseTo(.415, 4);
          const ground = sim.grid.surfaceY(GROUND, p.x, p.z);
          expect(p.y - ground).toBeCloseTo(.044 + pavingOverlayLift(sim.grid, tile), 3);
        }
      }
    }
  } finally {
    destroy();
  }
});
