// The wire tool in the top-down build view: pick one powered piece, then a second, and a wire runs between them. With
// the real mouse (click, click; right-click lets go), with keys alone (Space at the build cursor, Esc lets go), with a
// pad (A at the right stick's cursor, B lets go), the reach limit, Remove aimed at a wire, and the Power view.
//
// The row (set up once): a solar panel at its west end, a charger 8 squares east (not touching, no relay, so no power
// until wired), and a second charger 13 squares from the panel (past a wire's 12). Bloombot stands in the middle.
import { stopBuilding, frames, screenOf, lookingDown, plugInPad, unplugPad, padPress, PAD } from '../lib/build.mjs';

export default {
  topic: 'wire-tool',
  about: 'The wire tool joins two powered pieces with a wire, by mouse, keys or pad, within its reach, and Remove takes a wire down.',
  areas: ['build', 'power', 'input', 'pad'],
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail { display: none !important; }' });
    const row = await t.run(() => {
      const g = window.solarbloom;
      for (const tile of g.sim.areas.tiles('park')) {
        if (tile.blocked || tile.feature === 'water') continue;
        tile.ground = 'restored';
        tile.pollution = 0;
        g.sim.grid.touch(tile);
      }
      const park = new Set(g.sim.areas.tiles('park').map((tile) => `${tile.x},${tile.z}`));
      const free = (x, z) => {
        const tile = g.sim.grid.get('g', x, z);
        return park.has(`${x},${z}`) && !!tile && !tile.blocked && !tile.occupantId && tile.feature !== 'water' && !g.cozy.plotUnder('g', x, z, 1);
      };
      let best;
      for (let z = -30; z < 30 && !best; z++)
        for (let x = -30; x < 30 && !best; x++) {
          let ok = true;
          // the three pieces' squares and the one Remove aims at are open; the rest of the row is park the wire passes over
          for (const dx of [0, 4, 8, 13]) ok = ok && free(x + dx, z);
          // a square of park on each side, so the hedge round the park doesn't hide the wire
          for (let dx = -1; dx <= 14 && ok; dx++) for (let dz = -1; dz <= 1 && ok; dz++) ok = park.has(`${x + dx},${z + dz}`);
          if (ok) best = { x, z };
        }
      if (!best) return null;
      const put = (type, x, z) => {
        const m = { id: g.sim.newId('m'), type, roofId: 'g', x, z, size: 1, boostUntil: 0, timer: 0, charge: 0 };
        g.sim.state.machines.push(m);
        g.sim.grid.get('g', x, z).occupantId = m.id;
        g.sim.grid.indexMachine(m);
        g.sim.bus.emit('machine.built', { machine: m });
        return m.id;
      };
      const solar = put('solar', best.x, best.z);
      const charger = put('charger', best.x + 8, best.z);
      const far = put('charger', best.x + 13, best.z);
      g.sim.power.skyOverride = () => ({ sun: 1, solar: 1, cloudy: false, wind: 0, dark: 0 });
      g.chunks.markAll();
      return { ...best, solar, charger, far };
    });
    if (!row) t.fail('no open row of park to wire along');
    t.state.row = row;
  },
  checks: {
    'the Wire in hand lifts the camera to the build view': async (t) => {
      await takeWire(t);
      t.expect(await t.run(() => window.solarbloom.hud.currentTool === 'wire' && window.solarbloom.camera.building), 'the Wire is not in hand, or the camera stayed in the chase view');
    },
    'the charger 8 squares from the panel has no power before a wire': async (t) => {
      await takeWire(t);
      const s = await state(t);
      t.expect(!s.powered && !s.shared, `the charger powered: ${s.powered}, on the panel's network: ${s.shared}`);
    },

    // ── the mouse ──
    'a click on the panel picks it as the first end': async (t) => {
      const row = await takeWire(t);
      await mouseTo(t, row.x, row.z);
      await t.shot('1-aim-at-panel');
      await click(t);
      const s = await state(t);
      t.expect(s.from === row.solar, `the first end: ${s.from}, wanted the panel ${row.solar}`);
    },
    'a line runs from the panel to the pointer while the second end is picked': async (t) => {
      const row = await firstEndByMouse(t);
      await mouseTo(t, row.x + 4, row.z + 1);
      const s = await state(t);
      t.expect(s.line, 'no line follows the pointer');
      await t.shot('2-line-follows-pointer');
    },
    'the pointer on the charger aims at it': async (t) => {
      const row = await firstEndByMouse(t);
      await mouseTo(t, row.x + 8, row.z);
      const aim = await t.run(() => {
        const g = window.solarbloom;
        const p = g.buildAim().p;
        return { tile: p?.tile ? [p.tile.x, p.tile.z] : null, end: g.wireEndAt(p ?? {})?.id ?? null, mouse: g.mouseAims() };
      });
      t.expect(aim.end === row.charger, `the pointer aims at ${JSON.stringify(aim)}, wanted the charger ${row.charger}`);
      await t.shot('3-aim-at-charger');
    },
    'a click on the charger places the wire': async (t) => {
      await wireByMouse(t);
      const s = await state(t);
      t.expect(s.wires.length === 1 && s.from === null && !s.line, `wires ${s.wires.join(' ') || 'none'}, the first end ${s.from}, the line ${s.line ? 'still showing' : 'gone'}`);
      await mouseTo(t, t.state.row.x + 4, t.state.row.z + 2);
      await t.shot('4-wire-placed');
    },
    "the charger shares the panel's power once wired": async (t) => {
      await wireByMouse(t);
      const s = await state(t);
      t.expect(s.shared && s.powered, `the charger powered: ${s.powered}, on the panel's network: ${s.shared}`);
    },
    'a wire costs one Wire': async (t) => {
      await wireByMouse(t);
      const s = await state(t);
      t.expect(s.have === 5, `${s.have} Wire left of 6`);
    },
    'O turns the Power view on': async (t) => {
      await wireByMouse(t);
      await t.page.keyboard.press('KeyO');
      await t.page.waitForFunction(() => window.solarbloom.powerView, null, { timeout: 5_000 }).catch(() => {});
      t.expect(await t.run(() => window.solarbloom.powerView), 'the Power view is off');
      await frames(t, 10);
      await t.shot('5-power-view');
      await t.page.keyboard.press('KeyO');
      await frames(t, 2);
    },

    // ── the reach ──
    "a wire 13 squares long can't go up": async (t) => {
      const row = await firstEndByMouse(t);
      const before = await state(t);
      await mouseTo(t, row.x + 13, row.z);
      await t.shot('6-too-far');
      await click(t);
      const s = await state(t);
      t.expect(s.wires.length === before.wires.length && s.have === before.have, `${s.wires.length} wires and ${s.have} Wire after, ${before.wires.length} and ${before.have} before`);
    },
    'the first end stays picked after a wire too long': async (t) => {
      const row = await firstEndByMouse(t);
      await mouseTo(t, row.x + 13, row.z);
      await click(t);
      const s = await state(t);
      t.expect(s.from === row.solar, `the first end: ${s.from}`);
    },
    'a right-click lets go of the first end': async (t) => {
      await firstEndByMouse(t);
      await click(t, 'right');
      const after = await t.run(() => ({ from: window.solarbloom.wireFrom ?? null, look: window.solarbloom.resolveKey('Mouse2'), view: window.solarbloom.buildView() }));
      t.expect(after.from === null, `after a right-click: ${JSON.stringify(after)}`);
    },

    // ── Remove ──
    'Remove aimed between the ends finds the wire': async (t) => {
      const row = await wireByMouse(t);
      await t.page.keyboard.press('KeyX');
      await frames(t, 2);
      await mouseTo(t, row.x + 4, row.z);
      const aim = await t.run(() => {
        const g = window.solarbloom;
        const p = g.buildAim().p;
        return { tool: g.hud.currentTool, tile: p?.tile ? [p.tile.x, p.tile.z] : null, wire: p ? (g.wireAimed(p) ?? null) : null };
      });
      t.expect(!!aim.wire, `Remove aims at ${JSON.stringify(aim)}`);
      await t.shot('7-remove-aims-at-wire');
    },
    'Remove takes the wire down and gives the Wire back': async (t) => {
      const row = await wireByMouse(t);
      await t.page.keyboard.press('KeyX');
      await frames(t, 2);
      await mouseTo(t, row.x + 4, row.z);
      await click(t);
      await t.page.waitForFunction(() => window.solarbloom.sim.wires.all().length === 0, null, { timeout: 5_000 }).catch(() => {});
      const s = await state(t);
      t.expect(s.wires.length === 0 && s.have === 6 && !s.powered, `${s.wires.length} wires, ${s.have} Wire, the charger powered: ${s.powered}`);
    },

    // ── keys alone ──
    'keys: Space at the cursor picks the panel': async (t) => {
      const row = await keysOnly(t);
      await cursorOn(t, row.x, row.z);
      await key(t, 'Space');
      const k = await t.run(() => ({ from: window.solarbloom.wireFrom ?? null, busy: window.solarbloom.bot.visuals.busy ?? null, mouse: window.solarbloom.mouseAims() }));
      t.expect(k.from === row.solar, `the first end: ${JSON.stringify(k)}`);
    },
    'keys: Esc lets go of the first end, the Wire still in hand': async (t) => {
      const row = await keysOnly(t);
      await cursorOn(t, row.x, row.z);
      await key(t, 'Space');
      if ((await state(t)).from !== row.solar) t.fail('Space never picked the panel');
      await key(t, 'Escape');
      const s = await state(t);
      const tool = await t.run(() => window.solarbloom.hud.currentTool);
      t.expect(s.from === null && tool === 'wire', `the first end ${s.from}, in hand ${tool}`);
    },
    'keys: Space on the charger places the wire': async (t) => {
      await wireByKeys(t);
      const s = await state(t);
      t.expect(s.wires.length === 1 && s.powered, `wires ${s.wires.join(' ') || 'none'}, the charger powered: ${s.powered}`);
      await t.shot('8-keys-wire');
    },
    'keys: picking the same two again takes the wire down': async (t) => {
      const row = await wireByKeys(t);
      if ((await state(t)).wires.length !== 1) t.fail('the wire to take down was never placed');
      await cursorOn(t, row.x, row.z);
      await key(t, 'Space');
      await cursorOn(t, row.x + 8, row.z);
      await key(t, 'Space');
      const s = await state(t);
      t.expect(s.wires.length === 0, `${s.wires.length} wires left`);
    },

    // ── a pad ──
    'pad: A at the cursor picks the panel': async (t) => {
      const row = await padOnly(t);
      await cursorOn(t, row.x, row.z);
      await padPress(t, PAD.A);
      const p = await t.run(() => ({ from: window.solarbloom.wireFrom ?? null, input: window.solarbloom.bot.lastInput, tool: window.solarbloom.hud.currentTool }));
      t.expect(p.from === row.solar, `the first end: ${JSON.stringify(p)}`);
      await unplugPad(t);
    },
    'pad: B lets go of the first end, the Wire still in hand': async (t) => {
      const row = await padOnly(t);
      await cursorOn(t, row.x, row.z);
      await padPress(t, PAD.A);
      if ((await state(t)).from !== row.solar) t.fail('A never picked the panel');
      await padPress(t, PAD.B);
      const after = await t.run(() => ({ from: window.solarbloom.wireFrom ?? null, tool: window.solarbloom.hud.currentTool }));
      t.expect(after.from === null && after.tool === 'wire', `after B: ${JSON.stringify(after)}`);
      await unplugPad(t);
    },
    'pad: A on the charger places the wire': async (t) => {
      const row = await padOnly(t);
      await cursorOn(t, row.x, row.z);
      await padPress(t, PAD.A);
      await cursorOn(t, row.x + 8, row.z);
      await frames(t, 2);
      await t.shot('9-pad-line');
      await padPress(t, PAD.A);
      const s = await state(t);
      t.expect(s.wires.length === 1 && s.powered, `wires ${s.wires.join(' ') || 'none'}, the charger powered: ${s.powered}`);
      await t.shot('10-pad-wire');
      await unplugPad(t);
    },
  },
};

/** The wires, the first end picked, the Wire carried, the charger's power, and the line to the pointer. */
const state = (t) =>
  t.run((r) => {
    const g = window.solarbloom;
    const p = g.sim.power;
    return {
      wires: g.sim.wires.all().map((w) => w.join('-')),
      from: g.wireFrom ?? null,
      have: g.sim.inventory.count('wire'),
      powered: p.isPowered(g.sim.machine(r.charger)),
      shared: p.networkOf(g.sim.machine(r.charger)) === p.networkOf(g.sim.machine(r.solar)),
      line: !!g.powerLines.previewLine?.enabled,
    };
  }, t.state.row);

/**
 * No wires up, 6 Wire carried, nothing in hand, the Power view off, Bloombot in the middle of the row; then the Wire in
 * hand from the far zoom step (as the mouse wheel leaves it, so the whole row is on screen above the build bar), the
 * camera arrived above. Returns the row.
 */
async function takeWire(t) {
  const row = t.state.row;
  await unplugPad(t);
  await stopBuilding(t, { home: false });
  await t.run((row) => {
    const g = window.solarbloom;
    for (const w of [...g.sim.wires.all()]) g.sim.wires.remove(w);
    const have = g.sim.inventory.count('wire');
    if (have > 6) g.sim.inventory.take('wire', have - 6);
    else if (have < 6) g.sim.inventory.add('wire', 6 - have);
    g.bot.cancelWalk?.();
    g.bot.teleport('g', row.x + 6.5, row.z + 1.5);
    g.bot.pose.facing = Math.PI / 2;
    g.bot.following = true;
    g.zoomStep = 2;
    g.selectTool('wire');
  }, row);
  if (await t.run(() => window.solarbloom.powerView)) {
    await t.page.keyboard.press('KeyO');
    await frames(t, 2);
  }
  await lookingDown(t);
  await stillOn(t, row.x, row.z);
  return row;
}

/** Waits until the row's first square stops moving on screen. */
async function stillOn(t, x, z) {
  let s = await screenOf(t, x, z, 0.3);
  for (let i = 0; i < 60; i++) {
    await frames(t, 3);
    const n = await screenOf(t, x, z, 0.3);
    const still = Math.hypot(n.x - s.x, n.y - s.y) < 0.3;
    s = n;
    if (still) break;
  }
}

/**
 * Moves the mouse onto a square and holds it "in hand": the mouse aims for 8 s after it last moved, and a player's hand
 * on the mouse keeps it moving, so the clock is held far ahead (`stopBuilding` puts it back).
 */
async function mouseTo(t, x, z) {
  const s = await screenOf(t, x, z, 0.3);
  await t.page.mouse.move(s.x, s.y, { steps: 4 });
  await frames(t, 3);
  await t.page.mouse.move(s.x + 1, s.y);
  await t.run(() => (window.solarbloom.pointerAt = performance.now() + 600_000));
  await frames(t, 2);
}

/** A click of a mouse button, held over a couple of frames. */
async function click(t, button = 'left') {
  await t.page.mouse.down({ button });
  await frames(t, 2);
  await t.page.mouse.up({ button });
  await frames(t, 2);
}

/** The Wire in hand and the panel picked as the first end, with the mouse. */
async function firstEndByMouse(t) {
  const row = await takeWire(t);
  await mouseTo(t, row.x, row.z);
  await click(t);
  if ((await state(t)).from !== row.solar) t.fail('a click never picked the panel');
  return row;
}

/** A wire from the panel to the charger, with the mouse. */
async function wireByMouse(t) {
  const row = await firstEndByMouse(t);
  await mouseTo(t, row.x + 8, row.z);
  await click(t);
  await frames(t, 2);
  return row;
}

/** The build cursor straight onto a square (as the keys or the right stick would leave it). */
async function cursorOn(t, x, z) {
  await t.run(([x, z]) => {
    const g = window.solarbloom;
    g.cursor = { x: x + 0.5 - g.bot.pose.x, z: z + 0.5 - g.bot.pose.z };
  }, [x, z]);
  await frames(t, 3);
}

/** A key pressed and let go, over frames. */
async function key(t, k) {
  await t.page.keyboard.down(k);
  await frames(t, 2);
  await t.page.keyboard.up(k);
  await frames(t, 2);
}

/** The Wire in hand with no mouse (the pointer out, its clock run out), the last input the keys, Bloombot idle. */
async function keysOnly(t) {
  const row = await takeWire(t);
  await t.run(() => {
    const g = window.solarbloom;
    g.pointer.inside = false;
    g.pointerAt = 0;
    g.bot.lastInput = 'keys';
  });
  // (Bloombot finishes what it was doing first: a press is ignored while it is busy, as in play)
  await t.page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, { timeout: 30_000, polling: 50 }).catch(() => {});
  return row;
}

/** A wire from the panel to the charger, with Space at the build cursor. */
async function wireByKeys(t) {
  const row = await keysOnly(t);
  await cursorOn(t, row.x, row.z);
  await key(t, 'Space');
  await cursorOn(t, row.x + 8, row.z);
  await key(t, 'Space');
  return row;
}

/** The Wire in hand with no mouse and a pad plugged in, the last input the pad, Bloombot idle. */
async function padOnly(t) {
  const row = await keysOnly(t);
  await plugInPad(t);
  await t.run(() => (window.solarbloom.bot.lastInput = 'pad'));
  return row;
}
