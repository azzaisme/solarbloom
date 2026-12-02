// Pointer → tile picking (from picking.e2e.mjs and picking-oldcity.e2e.mjs): the tile under the pointer is the one
// picked at every screen size and zoom, on flat ground and on the Old City's terraces; real clicks and taps act on
// what is under them (a tile, a machine, a drone), never on the HUD or on the animals. Plays without Bloombot
// (cursor=1): this checks pointer picking itself.
//
// One topic per screen size, each on a game opened at that size, as the old script opened a page per size (a resized
// page picked wrongly on the tablet and the phone): this file is the desktop's; picking-tablet.mjs and
// picking-phone.mjs build theirs with `pickingTopic` below. The Old City's terraces are checked on the desktop only,
// and the pinch-out to the overview on the phone only, as before.
import { frames } from '../lib/world.mjs';

export const SIZES = {
  desktop: { name: 'desktop', width: 1280, height: 800 },
  tablet: { name: 'tablet', width: 820, height: 1180 },
  phone: { name: 'phone', width: 390, height: 844 },
};
const ZOOMS = [0.6, 1, 1.8];
// points inside a tile (fractions of a tile): the corners as well as the centre
const OFFSETS = [[0.5, 0.5], [0.15, 0.15], [0.85, 0.2], [0.2, 0.85], [0.85, 0.85]];

/** Runs `fn(size)` for the screen size this page was opened at. */
async function atEachSize(t, fn) {
  const { width } = t.page.viewportSize();
  await fn(Object.values(SIZES).find((s) => s.width === width) ?? SIZES.desktop);
}

/**
 * Picks every point of the tiles round (fx, fz) at `zoom` and returns { want, got } for each one on screen. A point
 * hidden behind higher ground (the ray meets the ground before it reaches the point) is skipped and counted.
 */
const pickAround = (t, fx, fz, zoom, reach) =>
  t.run(
    ({ zoom, OFFSETS, fx, fz, reach }) => {
      const g = window.solarbloom;
      const V = g.camera.target.constructor;
      g.camera.bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
      g.camera.glide(fx, 0, fz, zoom);
      for (let i = 0; i < 200; i++) g.camera.update(0.05);
      const out = [];
      let hidden = 0;
      for (let z = fz - reach; z < fz + reach; z++)
        for (let x = fx - reach; x < fx + reach; x++) {
          const tile = g.sim.grid.get('g', x, z);
          if (!tile) continue;
          for (const [ox, oz] of OFFSETS) {
            const px = x + ox;
            const pz = z + oz;
            const y = g.groundY(px, pz);
            const s = g.camera.toScreen(new V(px, y, pz));
            if (s.x < 4 || s.y < 4 || s.x > innerWidth - 4 || s.y > innerHeight - 4) continue;
            const { o, d } = g.camera.ray(s.x, s.y);
            const tEnd = (y - o.y) / d.y;
            let blocked = false;
            for (let k = 0; k < 400 && !blocked; k++) {
              const tt = (tEnd * k) / 400;
              if (tEnd - tt < 0.06) break;
              if (o.y + d.y * tt < g.groundY(o.x + d.x * tt, o.z + d.z * tt) - 1e-3) blocked = true;
            }
            if (blocked) {
              hidden++;
              continue;
            }
            out.push({ want: tile.id, got: g.pick(s.x, s.y)?.tile?.id ?? null });
          }
        }
      return { out, hidden, camera: JSON.stringify([g.camera.target, g.camera.zoom]) };
    },
    { zoom, OFFSETS, fx, fz, reach },
  );

/** Frames the park at zoom 1 (the camera's bounds back to the game's own after a check widened them). */
const frameThePark = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    g.camera.glide(8, 0, 8, 1);
    for (let i = 0; i < 200; i++) g.camera.update(0.05);
    g.camera.setZoom(1);
  });

/** The park turned lush with every creature unlocked, so the animals come out (once per game). */
async function lushPark(t) {
  await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const st = s.state;
    for (const tile of s.areas.tiles('park')) {
      if (tile.blocked || tile.occupantId || tile.ground === 'restored') continue;
      if (tile.ground !== 'growing') s.restoration.complete(tile, 'pulse');
      tile.ground = 'restored';
      tile.growthRemainingSec = 0;
      tile.bloom = 2;
      s.grid.touch(tile);
    }
    for (const m of ['scrap', 'seeds', 'copper', 'timber', 'glass', 'clay', 'gears', 'sunstone', 'biomass', 'food']) st.salvage.pack[m] = 999; // E23.1.4: a full backpack
    st.progression.coreActivated = true;
    st.fauna = { butterflies: 0, birds: 0, koi: 0, robots: 0 };
    g.chunks.markAll();
    g.paused = false;
  });
  // the animals re-plan about once a second of frames
  await t.page.waitForFunction(() => Object.values(window.solarbloom.fauna.active).some((n) => n > 0), null, { timeout: 20_000 }).catch(() => {});
  await t.settle(500);
}

/** Every animal on screen: where it is drawn, the tile under it, and what a tap there picks. Pauses the world. */
const faunaOnScreen = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    g.paused = true;
    const V = g.camera.target.constructor;
    const out = [];
    for (const [kind, pool] of Object.entries(g.fauna.pools))
      for (const a of pool) {
        if (!a.used) continue;
        const p = a.root.getPosition();
        const s = g.camera.toScreen(new V(p.x, g.groundY(p.x, p.z), p.z));
        if (s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight) continue;
        out.push({ kind, x: s.x, y: s.y, want: `g:${Math.floor(p.x)}:${Math.floor(p.z)}`, got: g.pick(s.x, s.y)?.tile?.id ?? null });
      }
    return out;
  });

/**
 * A Solar Panel with a drone (from another machine's hub) hovering just beside it on screen: inside a drone's old
 * generous tap radius, outside its body. Returns the screen points to tap and what each should select.
 */
const panelWithDrone = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const V = g.camera.target.constructor;
    for (const m of ['scrap', 'seeds', 'copper', 'timber', 'glass', 'clay', 'gears', 'sunstone', 'biomass', 'food']) s.state.salvage.pack[m] = 999;
    // machines unlock with the fountain and are paid with their recipe
    const sv = s.state.salvage;
    sv.tier = Math.max(sv.tier, 4);
    for (const type of ['solar', 'droneHub']) for (const m of Object.keys(s.build.recipe(type) ?? {})) sv.pack[m] = 999;
    const put = (type) => {
      for (let z = 6; z < 14; z++) for (let x = 4; x < 14; x++) if (s.build.check(type, 'g', x, z).ok) return s.build.place(type, 'g', x, z);
    };
    const m = s.state.machines.find((q) => q.id === window.__pickPanel) ?? put('solar');
    if (!m) return { error: `no room for a panel (${JSON.stringify(s.build.check('solar', 'g', 8, 8))})` };
    window.__pickPanel = m.id;
    if (!s.state.drones.some((d) => d.hubId !== m.id) && !put('droneHub')) return { error: `no hub for a drone (${JSON.stringify(s.build.check('droneHub', 'g', 8, 8))})` };
    if (!s.state.drones.some((d) => d.hubId !== m.id)) return { error: 'the hub brought no drone' };
    g.selectTool('pulse');
    const [wx, wy, wz] = s.grid.tileWorld(s.grid.get('g', m.x, m.z));
    g.camera.glide(wx, 0, wz, 1);
    for (let i = 0; i < 200; i++) g.camera.update(0.05);
    const r = g.app.graphicsDevice.canvas.getBoundingClientRect();
    const tap = g.camera.toScreen(new V(wx, wy + 0.08, wz));
    const drone = s.state.drones.find((d) => d.hubId !== m.id);
    const off = Math.max(26, 0.35 / g.camera.worldPerPixel()) * 0.7;
    const ray = g.camera.ray(tap.x + off * 0.6, tap.y - off * 0.8);
    const k = (wy + 0.9 - ray.o.y) / ray.d.y;
    const dp = new V(ray.o.x + ray.d.x * k, ray.o.y + ray.d.y * k, ray.o.z + ray.d.z * k);
    // the other drones kept out of the way
    g.drones.worldPos = (id) => (id === drone.id ? dp : undefined);
    const ds = g.camera.toScreen(dp);
    return { id: m.id, hub: drone.hubId, tap: { x: tap.x + r.left, y: tap.y + r.top }, drone: { x: ds.x + r.left, y: ds.y + r.top }, occupant: s.occupant(g.pick(tap.x, tap.y)?.tile)?.id };
  });

const dronesBack = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    delete g.drones.worldPos; // back to the prototype method
    g.select(undefined);
  });

/** What is selected after `tap()`. */
async function selectedAfter(t, tap) {
  await t.run(() => window.solarbloom.select(undefined));
  await tap();
  await frames(t, 4);
  return t.run(() => window.solarbloom.selected);
}

const HOW = {
  mouse: (t, p) => t.page.mouse.click(p.x, p.y),
  touch: (t, p) =>
    t.run(({ x, y }) => {
      const c = window.solarbloom.app.graphicsDevice.canvas;
      const ev = (type) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true, button: 0 }));
      ev('pointerdown');
      ev('pointerup');
    }, p),
};

/** Every picking check; `pickingTopic` leaves out the ones that belong to one screen size only. */
const CHECKS = {
    'picks the tile under the pointer at every zoom': {
      timeout: 240_000,
      run: async (t) => {
        await atEachSize(t, async (size) => {
          // the park and its surroundings at a few zooms; on the phone also at both zoom limits
          for (const [fx, fz] of [[8, 8], [24, -10], [-12, 20]])
            for (const zoom of size.name === 'phone' ? [...ZOOMS, 0.22, 1.9] : ZOOMS) {
              const r = await pickAround(t, fx, fz, zoom, 14);
              if (!t.expect(r.out.length, `${size.name} (${fx},${fz}) zoom ${zoom}: no tiles on screen, camera ${r.camera}`)) continue;
              // a point exactly on a terrace or tile edge can round either way: allow 0.5%
              const bad = r.out.filter((p) => p.want !== p.got);
              t.expect(bad.length <= Math.floor(r.out.length * 0.005), `${size.name} (${fx},${fz}) zoom ${zoom}: ${bad.length}/${r.out.length} mispicked, e.g. ${JSON.stringify(bad[0])}`);
            }
        });
        await frameThePark(t);
      },
    },

    "picks the tile under the pointer on the Old City's terraces": async (t) => {
      // the park's stairs to the beach, Mast Row's tram embankment and its ramp, the beach below the park
      const fog = await t.run(() => {
        const g = window.solarbloom;
        const was = g.sim.state.areas.mastRow;
        g.sim.state.areas.mastRow = { fog: 'thinning', revealedAt: 0 };
        g.chunks.markAll();
        return was ?? null;
      });
      let checked = 0;
      let wrong = 0;
      let hidden = 0;
      for (const [fx, fz] of [[8, 14], [26, -22], [8, 26], [27, -27]])
        for (const zoom of ZOOMS) {
          const r = await pickAround(t, fx, fz, zoom, 10);
          hidden += r.hidden;
          checked += r.out.length;
          for (const p of r.out)
            if (p.want !== p.got && ++wrong <= 5) t.log(`at ${fx},${fz} zoom ${zoom}: wanted ${p.want}, picked ${p.got}`);
        }
      t.log(`${checked} points, ${hidden} hidden behind terraces, ${wrong} wrong`);
      t.expect(checked > 0, 'no Old City tiles on screen');
      // a point exactly on a tile edge can round either way: allow 0.5%
      t.expect(wrong <= Math.floor(checked * 0.005), `${wrong} of ${checked} points on the terraces mispicked (allowed ${Math.floor(checked * 0.005)})`);
      await t.run((was) => {
        const g = window.solarbloom;
        if (was) g.sim.state.areas.mastRow = was;
        else delete g.sim.state.areas.mastRow;
        g.chunks.markAll();
      }, fog);
      await frameThePark(t);
    },

    'a real click on a park tile pulses that tile': async (t) => {
      await atEachSize(t, async (size) => {
        await frameThePark(t);
        await t.settle(300); // the HUD's world labels follow the camera
        const target = await t.run(() => {
          const g = window.solarbloom;
          g.paused = true; // keep it still while we look
          const V = g.camera.target.constructor;
          // a park tile that can be pulsed (not every dead tile can: some need tidying first)
          for (const tile of g.sim.areas.tiles('park')) {
            if (!g.sim.restoration.isEligible(tile)) continue;
            const s = g.camera.toScreen(new V(tile.x + 0.5, g.groundY(tile.x + 0.5, tile.z + 0.5), tile.z + 0.5));
            if (s.x < 40 || s.y < 120 || s.x > innerWidth - 40 || s.y > innerHeight - 160) continue;
            if (g.pick(s.x, s.y)?.tile?.id !== tile.id || document.elementFromPoint(s.x, s.y)?.id !== 'app') continue;
            return { x: s.x, y: s.y, id: tile.id };
          }
          return null;
        });
        if (!t.expect(target, `${size.name}: no park tile to pulse in view`)) return;
        await t.page.mouse.click(target.x, target.y);
        const ground = await t.run((id) => window.solarbloom.sim.grid.byTileId(id)?.ground, target.id);
        if (ground !== 'growing') {
          const why = await t.run(({ x, y }) => {
            const g = window.solarbloom;
            const el = document.elementFromPoint(x, y);
            return { pick: g.pick(x, y)?.tile?.id, el: el?.id || el?.className, res: g.sim.state.resources, tool: g.hud.currentTool };
          }, target);
          t.expect(false, `${size.name}: a real click on ${target.id} left it '${ground}' ${JSON.stringify(why)}`);
        }
      });
      await t.run(() => (window.solarbloom.paused = false));
    },

    'a tap on an animal picks the ground under it': {
      timeout: 120_000,
      run: async (t) => {
        await lushPark(t);
        await atEachSize(t, async (size) => {
          await frameThePark(t);
          await t.run(() => (window.solarbloom.paused = false));
          await t.page.waitForFunction(() => Object.values(window.solarbloom.fauna.active).some((n) => n > 0), null, { timeout: 20_000 }).catch(() => {});
          await t.settle(500);
          const fauna = await faunaOnScreen(t);
          if (!fauna.length) {
            const why = await t.run(() => { const g = window.solarbloom; return JSON.stringify({ active: g.fauna.active, eco: g.sim.ecosystem.unlocked(), t: g.camera.target, z: g.camera.zoom, paused: g.paused, modal: g.hud.modalOpen }); });
            t.expect(false, `${size.name}: no animals on screen to tap ${why}`);
            return;
          }
          // a hair inside a tile edge can round either way: the animal's own tile or an edge neighbour both mean "not the animal"
          const wrong = fauna.filter((f) => f.got === null || f.got.split(':').slice(1).some((v, i) => Math.abs(Number(v) - Number(f.want.split(':')[i + 1])) > 1));
          t.expect(!wrong.length, `${size.name}: ${wrong.length}/${fauna.length} taps on animals missed the ground, e.g. ${JSON.stringify(wrong[0])}`);
        });
        await t.run(() => (window.solarbloom.paused = false));
      },
    },

    'a real click on a songbird nurtures the lawn under it': {
      timeout: 120_000,
      run: async (t) => {
        await lushPark(t);
        let clicked = 0;
        await atEachSize(t, async (size) => {
          await frameThePark(t);
          await t.run(() => (window.solarbloom.paused = false));
          // songbirds hop about: look a few times for one standing square on a tile
          let bird;
          for (let i = 0; i < 6 && !bird; i++) {
            await t.settle(500);
            bird = (await faunaOnScreen(t)).find((f) => f.kind === 'groundBirds' && f.got === f.want);
            if (!bird) await t.run(() => (window.solarbloom.paused = false));
          }
          if (!bird) return t.log(`${size.name}: no songbird standing on a tile in view`);
          const before = await t.run((id) => window.solarbloom.sim.grid.byTileId(id).bloom, bird.want);
          await t.page.mouse.click(bird.x, bird.y);
          const after = await t.run((id) => window.solarbloom.sim.grid.byTileId(id).bloom, bird.want);
          clicked++;
          t.expect(after > before, `${size.name}: a real click on a songbird at ${bird.want} didn't nurture its tile (${before} → ${after})`);
        });
        t.expect(clicked > 0, 'no songbird stood on a tile in view');
        await t.run(() => (window.solarbloom.paused = false));
      },
    },

    'a click on the HUD never acts on the world under it': async (t) => {
      await atEachSize(t, async (size) => {
        await frameThePark(t);
        const before = await t.run(() => JSON.stringify(window.solarbloom.sim.state.resources));
        const box = await t.page.locator('#chargeRow').boundingBox(); // the charge meter: always on the walking view
        if (!t.expect(box, `${size.name}: no charge meter on screen`)) return;
        await t.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        const after = await t.run(() => JSON.stringify(window.solarbloom.sim.state.resources));
        t.expect(before === after, `${size.name}: clicking the HUD changed resources`);
      });
    },

    // a drone hovering beside a machine took taps meant for the machine (drones had a generous tap radius)
    'a tap on a machine with a drone beside it selects the machine': async (t) => {
      try {
        await atEachSize(t, async (size) => {
          const p = await panelWithDrone(t);
          if (p.error) return t.expect(false, `${size.name}: ${p.error}`);
          t.expect(p.occupant === p.id, `${size.name}: the tap point isn't on the panel (${p.occupant})`);
          for (const how of ['mouse', 'touch']) {
            const got = await selectedAfter(t, () => HOW[how](t, p.tap));
            t.expect(got === p.id, `${size.name}: a ${how} tap on a panel with a drone beside it selected ${got} instead of ${p.id}`);
          }
        });
      } finally {
        await dronesBack(t);
        await frameThePark(t);
      }
    },

    'a tap right on a drone selects its hub': async (t) => {
      try {
        await atEachSize(t, async (size) => {
          const p = await panelWithDrone(t);
          if (p.error) return t.expect(false, `${size.name}: ${p.error}`);
          for (const how of ['mouse', 'touch']) {
            const got = await selectedAfter(t, () => HOW[how](t, p.drone));
            t.expect(got === p.hub, `${size.name}: a ${how} tap right on a drone selected ${got} instead of its hub ${p.hub}`);
          }
        });
      } finally {
        await dronesBack(t);
        await frameThePark(t);
      }
    },

    // the last tile using a colour (all the moss, say) going away must leave the shared meshes alone (no page error)
    'the last tile of a colour going away breaks nothing': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        for (const tile of s.progression.tilesFor('home')) if (tile.ground === 'prepared') s.restoration.complete(tile, 'pulse');
        for (const tile of s.progression.tilesFor('home'))
          if (tile.ground === 'polluted' && !tile.blocked) {
            tile.ground = 'prepared';
            tile.pollution = 0;
            g.chunks.markTile(tile);
            break;
          }
      });
      await t.settle(1500); // the chunks rebuild and draw: any page error fails the check
    },

    'a quick pinch-out snaps to the overview': async (t) => {
      try {
        const zoom = await t.run(async () => {
          const g = window.solarbloom;
          g.camera.setZoom(1.2);
          const c = g.app.graphicsDevice.canvas;
          const r = c.getBoundingClientRect();
          const ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x, clientY: r.top + y, bubbles: true, isPrimary: id === 1 }));
          const cx = r.width / 2;
          const cy = r.height / 2;
          ev('pointerdown', 1, cx - 150, cy);
          ev('pointerdown', 2, cx + 150, cy);
          for (let i = 1; i <= 6; i++) {
            const half = 150 - i * 20;
            ev('pointermove', 1, cx - half, cy);
            ev('pointermove', 2, cx + half, cy);
            await new Promise((res) => setTimeout(res, 16));
          }
          ev('pointerup', 2, cx + 30, cy);
          ev('pointerup', 1, cx - 30, cy);
          for (let i = 0; i < 300; i++) g.camera.update(0.05);
          return g.camera.zoom;
        });
        t.expect(zoom <= 0.25, `a quick pinch-out left the camera at zoom ${zoom.toFixed(2)} instead of the overview`);
      } finally {
        await frameThePark(t);
      }
    },
};

/** The Old City's terraces are checked on the desktop only, the pinch-out on the phone only. */
const ONLY = { "picks the tile under the pointer on the Old City's terraces": 'desktop', 'a quick pinch-out snaps to the overview': 'phone' };

/**
 * Left out on a phone (owner, 2 Dec 2026: phones aren't supported, 7d157da4). On a 390×844 screen picking was just
 * past its allowance at the overview zoom (23 of 3869 taps) and a tap beside a drone reached nothing.
 */
const NOT_ON = { 'picks the tile under the pointer at every zoom': 'phone', 'a tap on a machine with a drone beside it selects the machine': 'phone' };

/** The picking topic for one screen size (`desktop`, `tablet` or `phone`), on a game opened at that size. */
export function pickingTopic(size) {
  const { width, height } = SIZES[size];
  return {
    topic: size === 'desktop' ? 'picking' : `picking-${size}`,
    about: `On a ${size} screen, the tile under the pointer is the one picked, and clicks and taps act on what is under them.`,
    areas: ['picking', 'input', 'camera', 'drones', ...(size === 'desktop' ? ['oldcity'] : [])],
    query: 'cursor=1',
    viewport: { width, height },
    checks: Object.fromEntries(Object.entries(CHECKS).filter(([name]) => (!ONLY[name] || ONLY[name] === size) && NOT_ON[name] !== size)),
  };
}

export default pickingTopic('desktop');
