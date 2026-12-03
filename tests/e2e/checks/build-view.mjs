// Build mode as a top-down builder: with something in hand to build, the camera lifts to look down on the ground, the
// mouse pointer picks the square, holding Place and moving lays a run (straight, or with one corner), and with Fill on
// the whole patch. Footpaths, roads and grass are laid this way and lifted with Remove; keys alone and a pad do the
// same at the build cursor. Played with the real mouse and keyboard on an open patch of green park.
import {
  greenPark,
  stopBuilding,
  frames,
  drawn,
  screenOf,
  stillOn,
  pointAt,
  dragAcross,
  aimed,
  laid,
  liftAllPaths,
  lookingDown,
  openMenu,
  toKinds,
  afterMouseTake,
  plugInPad,
  unplugPad,
  padButton,
  padPress,
  PAD,
} from '../lib/build.mjs';

export default {
  topic: 'build-view',
  about: 'With something to build in hand the camera looks down, and the mouse, keys or a pad lay single squares, runs and filled patches, and lift them again.',
  areas: ['build', 'ground', 'camera', 'input', 'pad', 'save'],
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail { display: none !important; }' });
    await greenPark(t);
  },
  checks: {
    // ── the view ──
    'walking keeps the chase view': async (t) => {
      await stopBuilding(t);
      await t.page.waitForFunction(() => window.solarbloom.camera.pitch < 40, null, { timeout: 10_000 }).catch(() => {});
      const v = await t.run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building }));
      t.expect(!v.build && v.pitch < 40, `walking: pitch ${v.pitch.toFixed(0)}°, build view ${v.build}`);
      await t.shot('1-walking');
    },
    'with a footpath in hand the camera looks down': async (t) => {
      await take(t, 'ground:garden-slabs');
      const v = await t.run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building }));
      t.expect(v.build && v.pitch > 65, `with a footpath in hand: pitch ${v.pitch.toFixed(0)}°, build view ${v.build}`);
    },
    'the pointer is free in the build view': async (t) => {
      await take(t, 'ground:garden-slabs');
      const v = await t.run(() => ({ cls: document.querySelector('#hud').classList.contains('build-view'), locked: !!document.pointerLockElement }));
      t.expect(v.cls && !v.locked, `the HUD in the build view: ${v.cls}, the pointer locked: ${v.locked}`);
    },

    // ── the mouse ──
    'the hologram sits on the square under the pointer': async (t) => {
      const { x, z } = await take(t, 'ground:garden-slabs');
      await pointAt(t, x, z);
      const at = await aimed(t);
      t.expect(JSON.stringify(at) === JSON.stringify([x, z]), `aimed at ${JSON.stringify(at)}, the pointer on [${x},${z}]`);
      await t.shot('2-build-view');
    },
    'a press lays one footpath square': async (t) => {
      const a = await take(t, 'ground:garden-slabs');
      await pressOn(t, a);
      const n = (await laid(t)).paving;
      t.expect(n === 1, `${n} footpath squares laid`);
    },
    'a run shows its squares before it is laid': async (t) => {
      const a = await take(t, 'ground:garden-slabs');
      await pressOn(t, a);
      let shown;
      await dragAcross(t, a, { x: a.x + 3, z: a.z }, {
        before: async () => {
          shown = await t.run(() => window.solarbloom.overlays.dragShown);
          await t.shot('3-drag-run');
        },
      });
      t.expect(shown === 3, `${shown} new squares shown while dragging, wanted 3 (the first already there)`);
    },
    'letting go lays the run': async (t) => {
      const a = await take(t, 'ground:garden-slabs');
      await pressOn(t, a);
      await dragAcross(t, a, { x: a.x + 3, z: a.z });
      const n = (await laid(t)).paving;
      t.expect(n === 4, `${n} footpath squares laid, wanted 4`);
      await t.shot('4-run-laid');
    },
    'Remove, dragged, lifts the footpath: the lawn is back and the save holds none': async (t) => {
      const a = await take(t, 'ground:garden-slabs');
      const b = { x: a.x + 3, z: a.z };
      await dragAcross(t, a, b);
      if ((await laid(t)).paving !== 4) t.fail('the run to lift was never laid');
      await t.page.keyboard.press('KeyX');
      await frames(t, 2);
      await dragAcross(t, a, b);
      const r = await t.run((a) => ({ n: window.solarbloom.sim.paths.count('paving'), f: window.solarbloom.sim.grid.get('g', a.x, a.z).feature, saved: !!window.solarbloom.sim.state.laid }), a);
      t.expect(r.n === 0 && (r.f ?? 'lawn') === 'lawn' && !r.saved, `after Remove: ${r.n} footpath squares, the ground is ${r.f ?? 'lawn'}, the save holds laid squares: ${r.saved}`);
    },
    'the build dock has no numbered buttons, only the piece in hand': async (t) => {
      await take(t, 'ground:garden-slabs');
      const dock = await t.run(() => [...document.querySelectorAll('#buildbar .bslot')].map((b) => b.getAttribute('aria-label')));
      t.expect(dock.length <= 1 && !dock.some((l) => /^Button \d/.test(l ?? '')), `the build dock: ${dock.join(' | ') || 'empty'}`);
    },
    'the build menu finds Road under Ground, Paving and puts it in hand': async (t) => {
      await stopBuilding(t);
      await openMenu(t);
      await toKinds(t);
      await t.page.click('#bmk-paths');
      await t.page.waitForSelector('#buildMenu.open #bmg-paving', { timeout: 10_000 });
      await t.page.click('#buildMenu.open #bmg-paving');
      await t.page.waitForSelector('#buildMenu.open #bm-road', { timeout: 10_000 });
      await t.page.click('#buildMenu.open #bm-road');
      const ok = await t.page
        .waitForFunction(() => window.solarbloom.hud.currentTool === 'road' && !document.querySelector('#buildMenu.open'), null, { timeout: 10_000 })
        .then(() => true)
        .catch(() => false);
      await afterMouseTake(t);
      t.expect(ok, `in hand: ${await t.run(() => window.solarbloom.hud.currentTool)}, the menu ${(await t.run(() => !!document.querySelector('#buildMenu.open'))) ? 'open' : 'shut'}`);
    },
    'a drag off the row turns one corner, never a diagonal step': async (t) => {
      const a = await take(t, 'road');
      const c1 = { x: a.x + 2, z: a.z + 1 };
      await dragAcross(t, a, c1);
      const r = await t.run(([c0, c1]) => {
        const g = window.solarbloom;
        const on = (x, z) => g.sim.paths.kindAt(x, z) === 'road';
        let n = 0;
        for (let x = c0.x; x <= c1.x; x++) n += on(x, c0.z) ? 1 : 0;
        for (let z = c0.z + 1; z <= c1.z; z++) n += on(c1.x, z) ? 1 : 0;
        return { n, total: g.sim.paths.count('road') };
      }, [a, c1]);
      t.expect(r.total === 4 && r.n === 4, `${r.total} road squares, ${r.n} of them on the run along the row then up`);
    },
    'Esc drops a run being dragged: nothing is laid': async (t) => {
      const a = await take(t, 'road');
      await escMidDrag(t, a);
      const n = await laid(t);
      t.expect(n.road === 0 && n.paving === 0, `laid after Esc: ${JSON.stringify(n)}`);
    },
    'Esc during a drag keeps the road in hand': async (t) => {
      const a = await take(t, 'road');
      await escMidDrag(t, a);
      const tool = await t.run(() => window.solarbloom.hud.currentTool);
      t.expect(tool === 'road', `in hand: ${tool}`);
    },

    // ── Fill ──
    'F turns Fill on': async (t) => {
      await take(t, 'road');
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      t.expect(await t.run(() => window.solarbloom.fillOn), 'Fill is still off');
    },
    'with Fill on a drag lays the whole patch': async (t) => {
      const a = await take(t, 'road');
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      await dragAcross(t, a, { x: a.x + 3, z: a.z + 1 }, { before: () => t.shot('5-fill') });
      const n = (await laid(t)).road;
      t.expect(n === 8, `${n} road squares laid, wanted the 4 by 2 patch`);
      await t.shot('6-filled');
    },
    'F turns Fill off again': async (t) => {
      await take(t, 'road');
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      t.expect(!(await t.run(() => window.solarbloom.fillOn)), 'Fill is still on');
    },
    'the save holds what is laid': async (t) => {
      const a = await take(t, 'road');
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      await dragAcross(t, a, { x: a.x + 3, z: a.z + 1 });
      const saved = await t.run(() => JSON.parse(JSON.stringify(window.solarbloom.sim.state.laid ?? {})));
      t.expect(Array.isArray(saved.road) && saved.road.length === 8 && !saved['garden-slabs'], `the save holds ${saved.road?.length} road squares and ${saved['garden-slabs']?.length ?? 'no'} garden slabs`);
    },

    // ── leaving ──
    'Esc puts the piece away and the chase view comes back': async (t) => {
      const a = await take(t, 'road');
      await t.page.keyboard.press('KeyF');
      await frames(t, 2);
      await dragAcross(t, a, { x: a.x + 3, z: a.z + 1 });
      await t.page.keyboard.press('KeyF');
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => !window.solarbloom.camera.building && window.solarbloom.camera.pitch < 40, null, { timeout: 10_000 }).catch(() => {});
      const v = await t.run(() => ({ pitch: window.solarbloom.camera.pitch, build: window.solarbloom.camera.building, tool: window.solarbloom.hud.currentTool }));
      t.expect(!v.build && v.pitch < 40 && v.tool === 'pulse', `after Esc: in hand ${v.tool}, pitch ${v.pitch.toFixed(0)}°, build view ${v.build}`);
      await drawn(t);
      await t.shot('7-walking-with-road');
    },

    // ── keys alone ──
    'without the mouse the aim is the square in front of Bloombot': async (t) => {
      const home = await keysOnly(t);
      const front = await aimed(t);
      t.expect(JSON.stringify(front) === JSON.stringify([home.x + 1, home.z]), `aimed at ${JSON.stringify(front)}, in front is [${home.x + 1},${home.z}]`);
    },
    'holding Space while the aim moves lays a run': async (t) => {
      await keysOnly(t);
      await t.page.keyboard.down('Space');
      await frames(t, 3);
      await t.run(() => (window.solarbloom.cursor = { x: 2.6, z: 0 })); // (as the pad's right stick would leave it)
      await frames(t, 3);
      await t.page.keyboard.up('Space');
      await frames(t, 2);
      await drawn(t);
      const n = (await laid(t)).paving;
      t.expect(n === 3, `${n} footpath squares laid, wanted 3`);
      await t.shot('8-keys-run');
    },

    // ── a pad ──
    'on a pad the right stick moves the build cursor and the view stays still': async (t) => {
      await padReady(t);
      const yaw0 = await t.run(() => window.solarbloom.camera.yaw);
      await stick(t, 0.9, 0);
      await frames(t, 3);
      await t.settle(300);
      await stick(t, 0, 0);
      await frames(t, 2);
      const m = await t.run(() => ({ yaw: window.solarbloom.camera.yaw, cursor: window.solarbloom.cursor, input: window.solarbloom.bot.lastInput }));
      t.expect(Math.abs(m.yaw - yaw0) < 0.5 && !!m.cursor && m.input === 'pad', `the view from ${yaw0} to ${m.yaw}, the cursor ${JSON.stringify(m.cursor)}, the input ${m.input}`);
      await unplugPad(t);
    },
    'the build cursor rests on the square it was moved to': async (t) => {
      const home = await padReady(t);
      await cursorTo(t, home.x + 1, home.z);
      const at = await aimed(t);
      t.expect(JSON.stringify(at) === JSON.stringify([home.x + 1, home.z]), `aimed at ${JSON.stringify(at)}, the cursor sent to [${home.x + 1},${home.z}]`);
      await unplugPad(t);
    },
    'A held while the cursor moves lays a run': async (t) => {
      const home = await padReady(t);
      await cursorTo(t, home.x + 1, home.z);
      await padButton(t, PAD.A, true);
      await frames(t, 3);
      await cursorTo(t, home.x + 3, home.z);
      await t.shot('9-pad-run');
      await padButton(t, PAD.A, false);
      await drawn(t);
      const n = (await laid(t)).paving;
      t.expect(n === 3, `${n} footpath squares laid, wanted 3`);
      await unplugPad(t);
    },
    'a click of the right stick turns Fill on': async (t) => {
      await padReady(t);
      await padPress(t, PAD.R3);
      t.expect(await t.run(() => window.solarbloom.fillOn), 'Fill is still off');
      await unplugPad(t);
    },
    'a second click of the right stick turns Fill off': async (t) => {
      await padReady(t);
      await padPress(t, PAD.R3);
      await padPress(t, PAD.R3);
      t.expect(!(await t.run(() => window.solarbloom.fillOn)), 'Fill is still on');
      await unplugPad(t);
    },

    // ── grass over the park's own paving ──
    'the park has a run of paving to green': async (t) => {
      const walk = await pavingRun(t);
      t.expect(!!walk, 'no run of three paving squares in the park takes grass');
    },
    'a drag of grass turns the paving to lawn': async (t) => {
      const walk = await pavingRun(t);
      if (!walk) t.fail('no run of paving to green');
      await pointAt(t, walk.x, walk.z);
      await t.shot('10-paving');
      await dragAcross(t, walk, { x: walk.x + 2, z: walk.z });
      const r = await t.run((w) => ({ f: [0, 1, 2].map((i) => window.solarbloom.sim.grid.get('g', w.x + i, w.z).feature), n: window.solarbloom.sim.paths.count('grass') }), walk);
      t.expect(r.f.every((f) => f === 'lawn') && r.n === 3, `the run is ${r.f.join(', ')}; ${r.n} grass squares`);
      await t.shot('11-grass-over-paving');
    },
    'Remove gives the paving back': async (t) => {
      const walk = await pavingRun(t);
      if (!walk) t.fail('no run of paving to green');
      const end = { x: walk.x + 2, z: walk.z };
      await dragAcross(t, walk, end);
      if ((await laid(t)).grass !== 3) t.fail('the grass to lift was never laid');
      await t.page.keyboard.press('KeyX');
      await frames(t, 2);
      await dragAcross(t, walk, end);
      const back = await t.run((w) => [0, 1, 2].map((i) => window.solarbloom.sim.grid.get('g', w.x + i, w.z).feature), walk);
      t.expect(back.every((f) => f === 'paving'), `after Remove the run is ${back.join(', ')}`);
      await liftAllPaths(t);
    },
  },
};

/**
 * Nothing laid, Bloombot on the patch, `tool` in hand and the camera arrived above, still over the patch's corner.
 * Returns the patch's corner square.
 */
async function take(t, tool) {
  await stopBuilding(t);
  await liftAllPaths(t);
  await t.run((tool) => window.solarbloom.selectTool(tool), tool);
  await lookingDown(t);
  const home = t.state.home;
  await stillOn(t, home.x, home.z);
  return { x: home.x, z: home.z };
}

/** One press and let go of the left mouse button on a square. */
async function pressOn(t, a) {
  await pointAt(t, a.x, a.z);
  await t.page.mouse.down();
  await frames(t, 2);
  await t.page.mouse.up();
  await frames(t, 2);
}

/** Starts dragging a road off the patch's second row, presses Esc while still holding, then lets go. */
async function escMidDrag(t, a) {
  await pointAt(t, a.x, a.z + 1);
  await t.page.mouse.down();
  await frames(t, 2);
  const s = await screenOf(t, a.x + 1, a.z + 1);
  await t.page.mouse.move(s.x, s.y, { steps: 5 });
  await frames(t, 3);
  await t.page.keyboard.press('Escape');
  await frames(t, 2);
  await t.page.mouse.up();
  await frames(t, 2);
}

/** Bloombot on the patch's first square facing +x, the mouse out of the window, a footpath in hand. */
async function keysOnly(t) {
  const home = t.state.home;
  await stopBuilding(t);
  await liftAllPaths(t);
  await t.run((home) => {
    const g = window.solarbloom;
    g.bot.teleport('g', home.x + 0.5, home.z + 0.5);
    g.bot.pose.facing = Math.PI / 2; // facing +x, along the first row
    g.pointer.inside = false;
    g.pointerAt = 0;
    g.selectTool('ground:garden-slabs');
  }, home);
  await lookingDown(t);
  await stillOn(t, home.x, home.z);
  return home;
}

/** A pad plugged in, Bloombot on the patch's first square facing +x, no build cursor yet, a footpath in hand. */
async function padReady(t) {
  const home = await keysOnly(t);
  await plugInPad(t);
  await t.run(() => (window.solarbloom.cursor = undefined));
  await frames(t, 2);
  return home;
}

const stick = (t, x, y) =>
  t.run(([x, y]) => {
    window.__pad.axes[2] = x;
    window.__pad.axes[3] = y;
  }, [x, y]);

/** Pushes the right stick the way that moves the build cursor toward a square on the ground, until it rests on it. */
async function cursorTo(t, x, z) {
  for (let i = 0; i < 80; i++) {
    const at = await t.run(() => {
      const g = window.solarbloom;
      return g.cursor ? { x: g.bot.pose.x + g.cursor.x, z: g.bot.pose.z + g.cursor.z, yaw: g.camera.yaw } : { x: g.bot.pose.x, z: g.bot.pose.z, yaw: g.camera.yaw };
    });
    const dx = x + 0.5 - at.x;
    const dz = z + 0.5 - at.z;
    if (Math.hypot(dx, dz) < 0.25) break;
    const yr = (at.yaw * Math.PI) / 180;
    // the ground's (dx, dz) as the stick's right and up
    const rx = dx * Math.cos(yr) - dz * Math.sin(yr);
    const ry = -dx * Math.sin(yr) - dz * Math.cos(yr);
    const m = Math.max(1, Math.hypot(rx, ry) / 0.6);
    await stick(t, rx / m, -ry / m);
    await frames(t, 2);
  }
  await stick(t, 0, 0);
  await frames(t, 3);
}

/**
 * A run of three squares of the park's own paving that grass can go on, nothing laid anywhere, Bloombot beside it with
 * grass in hand and the view still over it. Returns its first square, or null.
 */
async function pavingRun(t) {
  await stopBuilding(t);
  await liftAllPaths(t);
  const walk = await t.run(() => {
    const g = window.solarbloom;
    const ok = (x, z) => !g.sim.paths.layProblem('park-lawn', 'g', x, z) && !g.cozy.plotUnder('g', x, z, 1);
    for (let z = 2; z < 16; z++)
      for (let x = 2; x < 14; x++)
        if (ok(x, z) && ok(x + 1, z) && ok(x + 2, z)) {
          g.bot.teleport('g', x + 1.5, z + 1.5);
          g.selectTool('ground:park-lawn');
          return { x, z };
        }
    return null;
  });
  if (walk) {
    await lookingDown(t);
    await stillOn(t, walk.x, walk.z);
  }
  return walk;
}

