// #875 (epic #845): moving the house's built-in furniture. Facing the bed the prompt offers Pulse to "Move the bed"; the
// real key picks it up (a hologram in Bloombot's hands), the turn key turns it, and the real key puts it down where the
// hologram shows. The radio is carried into the kitchen. The house grows to the Home: the moves are kept, and a piece on
// the new fireplace's floor steps aside. Aimed where it would cut off the way, or at another piece, the hologram turns
// red and nothing moves; Back leaves a piece where it was; the fireplace is built in. Inside the Home the top-down build
// view works with the mouse (a click, a drag), with a decoration's press, and with a pad. The layout survives a reload.
import { waitForGame } from '../lib/start-game.mjs';
import { atLeast, atLevel, growTo, HOUSE_SETTINGS, inHand, keyOf, levelOf, press, prompt, restart, reviewShot, stock, timeOfDay, visitPiece, walk } from '../lib/house.mjs';

const prep = async (t) => {
  await stock(t.page);
  await timeOfDay(t.page, 0.4); // a morning
};

const piece = (t, id) =>
  t.run((id) => {
    const f = window.solarbloom.sim.house.furniture().find((p) => p.id === id);
    return f && { x: f.x, z: f.z, w: f.w, d: f.d, rot: f.rot };
  }, id);
const same = (a, b) => !!a && !!b && a.x === b.x && a.z === b.z && a.rot === b.rot;
const tipText = (t) => t.run(() => document.getElementById('tip')?.innerText.replace(/\s+/g, ' ').trim() ?? '');

/** Where the piece in hand would go now (the hologram), and why not, if it can't. */
const aim = (t, id) =>
  t.run((id) => {
    const g = window.solarbloom;
    const a = g.buildAim();
    if (!a.p?.tile) return undefined;
    const to = g.pieceAnchor(id, a.p.tile);
    return to && { x: to.x, z: to.z, w: to.w, d: to.d, rot: to.rot, why: g.furnitureProblem(a.p.roofId, to) ?? '' };
  }, id);

/** Stands Bloombot (for real) on each of `stands` ([x, z, faceX, faceZ]) in turn until the piece in hand would fit where it is aimed. */
async function findSpot(t, id, stands, ok) {
  for (const [x, z, fx, fz] of stands) {
    if (!(await walk(t.page, x, z, fx, fz))) continue;
    await t.settle(200);
    const a = await aim(t, id);
    if (a && !a.why && (!ok || ok(a))) return a;
  }
  return undefined;
}

/** Squares Bloombot can stand on in room `rid` (any room if unset), each facing a neighbour in the same room. */
const standsIn = (t, rid) =>
  t.run((rid) => {
    const h = window.solarbloom.sim.house;
    const out = [];
    for (const k of h.reach()) {
      const [x, z] = k.split(',').map(Number);
      if (rid && h.roomAt(x, z)?.id !== rid) continue;
      for (const [sx, sz] of [[0, 1], [1, 0], [-1, 0], [0, -1]])
        if ((!rid || h.roomAt(x + sx, z + sz)?.id === rid) && !h.wallBetween(x, z, x + sx, z + sz)) out.push([x, z, x + sx, z + sz]);
    }
    return out;
  }, rid);

/** Puts back a piece in hand (Back), leaving it where it was. */
async function drop(t) {
  if (!String(await inHand(t.page)).startsWith('furniture:')) return;
  await press(t.page, 'Escape');
  await t.page.waitForFunction(() => !String(window.solarbloom.hud.currentTool).startsWith('furniture:'), null, { timeout: 5_000 }).catch(() => {});
}

/** Bloombot has finished what it was doing (putting a piece down plays a short build move, and a press waits for it). */
const idle = (t) => t.page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, { timeout: 10_000, polling: 50 }).catch(() => {});

/** Picks a piece up for real: Bloombot faces it and presses Pulse. True once it is in Bloombot's hands. */
async function pickUp(t, id) {
  await drop(t);
  const v = await visitPiece(t.page, id);
  await idle(t);
  await press(t.page, await keyOf(t.page, 'pulse'));
  await t.page.waitForFunction((id) => window.solarbloom.hud.currentTool === `furniture:${id}`, id, { timeout: 5_000 }).catch(() => {});
  return v.ok && (await inHand(t.page)) === `furniture:${id}`;
}
async function putDown(t) {
  await idle(t);
  await press(t.page, await keyOf(t.page, 'pulse'));
  await t.page.waitForFunction(() => window.solarbloom.hud.currentTool === 'pulse', null, { timeout: 5_000 }).catch(() => {});
  await idle(t);
}
const rotate = async (t) => {
  await press(t.page, await keyOf(t.page, 'rotate'));
  await t.settle(150);
};

/** The open middle of the House's main room (clear of where the Home puts its new rooms and pieces). */
const MID = (a) => a.x >= 1 && a.x + a.w <= 7 && a.z >= 5 && a.z + a.d <= 9;
const midStands = async (t) => (await standsIn(t, 'main')).filter(([, , fx, fz]) => fx >= 1 && fx <= 6 && fz >= 5 && fz <= 8);

/**
 * The bed moved in the House with the real keys: picked up, turned a quarter, put down in the open middle of the main
 * room. Kept in t.state.bed ({ start, to, moved, handsFree }).
 */
async function bedMoved(t) {
  if (t.state.bed && (await t.run(() => !!window.solarbloom.sim.state.salvage.houseLayout?.bed))) return t.state.bed;
  if ((await levelOf(t.page)) > 3 || (await t.run(() => !!window.solarbloom.sim.state.salvage.houseLayout))) await restart(t);
  await atLevel(t, 3);
  const start = await piece(t, 'bed');
  if (!(await pickUp(t, 'bed'))) t.fail('the bed could not be picked up');
  await rotate(t);
  const to = await findSpot(t, 'bed', await midStands(t), MID);
  if (!to) t.fail('no spot in the middle of the main room where the bed fits');
  await putDown(t);
  t.state.bed = { start, to, moved: await piece(t, 'bed'), handsFree: (await inHand(t.page)) === 'pulse' };
  return t.state.bed;
}

/** The radio carried into the House's kitchen with the real keys. Kept in t.state.radio ({ to, at, room }). */
async function radioInKitchen(t) {
  if (t.state.radio && (await t.run(() => !!window.solarbloom.sim.state.salvage.houseLayout?.radio))) return t.state.radio;
  await bedMoved(t);
  if (!(await pickUp(t, 'radio'))) t.fail('the radio could not be picked up');
  const to = await findSpot(t, 'radio', await standsIn(t, 'kitchen'));
  if (!to) t.fail('no spot in the kitchen for the radio');
  await putDown(t);
  const at = await piece(t, 'radio');
  t.state.radio = { to, at, room: await t.run((r) => window.solarbloom.sim.house.roomAt(r.x, r.z)?.id, at) };
  return t.state.radio;
}

/** The chest set on the floor the Home's fireplace will need (straight in the sim: the real keys are shown elsewhere). */
const chestOnHearth = (t) =>
  t.run(() => {
    const h = window.solarbloom.sim.house;
    const c = h.furniture().find((p) => p.id === 'chest');
    return c.x === 0 && c.z === 8 ? undefined : h.move('chest', 0, 8, 0);
  });

/** The House with the bed and radio moved and the chest on the hearth's floor, grown to the Home. Kept in t.state.grown. */
async function grownWithMoves(t) {
  if (t.state.grown && (await levelOf(t.page)) === 4) return t.state.grown;
  if ((await levelOf(t.page)) > 3) await restart(t);
  const bed = await bedMoved(t);
  const radio = await radioInKitchen(t);
  const chestWhy = await chestOnHearth(t);
  if (chestWhy) t.fail(`the chest could not go on the hearth's floor: ${chestWhy}`);
  await drop(t);
  await growTo(t.page, 4);
  t.state.grown = { bed: bed.moved, radio: radio.at, bed4: await piece(t, 'bed'), radio4: await piece(t, 'radio'), chest4: await piece(t, 'chest') };
  return t.state.grown;
}

/** The Home (moves or not), hands free. */
const home = async (t) => {
  await drop(t);
  await atLeast(t, 4);
};

/** Every square where the chest in hand would cut off the way; stands by each until the aim is on it. */
async function aimAtCut(t) {
  const cuts = await t.run(() => {
    const g = window.solarbloom;
    const h = g.sim.house;
    const reach = h.reach();
    const R = h.room();
    const out = [];
    for (let x = 0; x < R; x++)
      for (let z = 0; z < R; z++) {
        const why = h.placeProblem('chest', x, z, g.buildRot);
        if (!/block the way/.test(why ?? '')) continue;
        for (const [sx, sz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
          const k = `${x + sx},${z + sz}`;
          if (reach.has(k) && !h.wallBetween(x, z, x + sx, z + sz) && !h.furnitureAt(x + sx, z + sz)) out.push([x + sx, z + sz, x, z]);
        }
      }
    return out;
  });
  // stand at each until the aim is on that square (a tall piece beside it can catch the aim first)
  let cut;
  let blocks;
  for (const c of cuts.slice(0, 12)) {
    if (!(await walk(t.page, ...c))) continue;
    await t.settle(300);
    cut = c;
    blocks = await aim(t, 'chest');
    if (blocks && blocks.x === c[2] && blocks.z === c[3]) break;
  }
  return { cut, blocks };
}

// ── the build view inside the Home ──
const camNow = (t) =>
  t.run(() => {
    const c = window.solarbloom.camera;
    return { building: c.building, indoors: c.isIndoors, pitch: c.pitch, dist: c.dist, shown: !!window.solarbloom.houseInside?.visible };
  });
/** Where a square of the house's floor is on screen. */
const screenOf = (t, x, z) =>
  t.run(([x, z]) => {
    const g = window.solarbloom;
    const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('house', x, z), 0.05));
    return { x: v.x, y: v.y };
  }, [x, z]);
const aimedAt = (t) => t.run(() => { const s = window.solarbloom.buildAim().p?.tile; return s ? [s.x, s.z] : null; });
const counts = (t) => t.run(() => ({ decor: window.solarbloom.cozy.decorCount(), laid: ['paving', 'sand', 'soil', 'road', 'grass'].reduce((n, k) => n + window.solarbloom.sim.paths.count(k), 0) }));
/** Squares of room `rid` where piece `id` (as turned now) would fit whole, on screen, nearest Bloombot first. */
const fitsIn = (t, id, rid) =>
  t.run(([id, rid]) => {
    const g = window.solarbloom;
    const h = g.sim.house;
    const b = g.bot.pose;
    const out = [];
    for (let x = 0; x < h.room(); x++)
      for (let z = 0; z < h.room(); z++) {
        const to = g.pieceAnchor(id, { x, z });
        if (!to || g.furnitureProblem('house', to)) continue;
        let inside = true;
        for (let i = to.x; i < to.x + to.w; i++) for (let j = to.z; j < to.z + to.d; j++) inside &&= h.roomAt(i, j)?.id === rid;
        if (!inside) continue;
        const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('house', x, z), 0.05));
        if (v.x > 60 && v.x < innerWidth - 60 && v.y > 80 && v.y < innerHeight - 140) out.push({ x, z, to: { x: to.x, z: to.z, rot: to.rot }, d: Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z) });
      }
    return out.sort((a, c) => a.d - c.d);
  }, [id, rid]);
/** The real mouse over a square of the floor (it aims there once it has moved). */
async function pointAt(t, x, z) {
  const s = await screenOf(t, x, z);
  await t.page.mouse.move(s.x - 6, s.y - 6);
  await t.page.mouse.move(s.x, s.y, { steps: 3 });
  await t.settle(300);
  return s;
}
/** What the prompt shows now: the glyphs on its Turn line, and whether it is free of any dash or unbound input. */
const promptGlyphs = (t) =>
  t.run(() => {
    const el = document.getElementById('prompt');
    const html = el?.innerHTML ?? '';
    const text = el?.innerText ?? '';
    const turn = [...(el?.querySelectorAll('.pr-glyph') ?? [])]
      .filter((g) => /Turn/.test(g.nextElementSibling?.textContent ?? ''))
      .flatMap((g) => [...g.querySelectorAll('svg[aria-label]')].map((s) => s.getAttribute('aria-label')));
    return { ok: !!el && !text.includes('—') && !html.includes('Not bound') && !html.includes('—'), turn };
  });

/** The radio in hand in room `rid`, the mouse over a free square there: what the hologram and prompt show. */
async function radioUnderMouse(t, rid) {
  await home(t);
  if (!(await pickUp(t, 'radio'))) t.fail('the radio could not be picked up');
  const st = (await standsIn(t, rid))[0];
  if (st) await walk(t.page, ...st);
  await t.settle(300);
  const spots = (await fitsIn(t, 'radio', rid)).filter((s) => !(s.x === Math.floor(st?.[0]) && s.z === Math.floor(st?.[1])));
  const spot = spots[Math.min(2, spots.length - 1)];
  if (!spot) t.fail(`no free square on screen in the ${rid} for the radio`);
  await pointAt(t, spot.x, spot.z);
  return { spot, at: await aimedAt(t), tip: await tipText(t), pr: await promptGlyphs(t) };
}

/** The radio put down with a mouse click in room `rid`. Kept in t.state.mousePut. */
async function clickRadioDown(t, rid) {
  const u = await radioUnderMouse(t, rid);
  await idle(t);
  await t.page.mouse.down();
  await t.page.mouse.up();
  await t.page.waitForFunction(() => window.solarbloom.hud.currentTool === 'pulse', null, { timeout: 5_000 }).catch(() => {});
  await idle(t);
  const r = await piece(t, 'radio');
  const room = await t.run((r) => window.solarbloom.sim.house.roomAt(r.x, r.z)?.id, r);
  t.state.mousePut = { rid, spot: u.spot, r, room, hand: await inHand(t.page) };
  await reviewShot(t, `5-mouse-${rid}`);
  return t.state.mousePut;
}

/** A press held and dragged across the main room's floor with the chest in hand, Fill on or off. */
async function dragChest(t, fill) {
  await home(t);
  if (!(await pickUp(t, 'chest'))) t.fail('the chest could not be picked up');
  if (fill) await press(t.page, await keyOf(t.page, 'fillMode'));
  await t.settle(200);
  const fillOn = await t.run(() => window.solarbloom.fillOn);
  const st = (await standsIn(t, 'main'))[0];
  await walk(t.page, ...st);
  await t.settle(300);
  const spots = await fitsIn(t, 'chest', 'main');
  const from = spots[1];
  const far = spots.find((s) => Math.abs(s.x - from.x) + Math.abs(s.z - from.z) >= 3);
  const before = await counts(t);
  await pointAt(t, from.x, from.z);
  await idle(t);
  await t.page.mouse.down();
  const end = await screenOf(t, far.x, far.z);
  await t.page.mouse.move(end.x, end.y, { steps: 8 });
  await t.settle(300);
  await t.page.mouse.up();
  await t.page.waitForFunction(() => window.solarbloom.hud.currentTool === 'pulse', null, { timeout: 5_000 }).catch(() => {});
  await idle(t);
  const c = await piece(t, 'chest');
  const after = await counts(t);
  const hand = await inHand(t.page);
  if (fill) {
    // Fill back off, as it was
    await t.run(() => window.solarbloom.selectTool('decor:pot'));
    await t.settle(150);
    await press(t.page, await keyOf(t.page, 'fillMode'));
    await t.run(() => window.solarbloom.selectTool('pulse'));
    await t.settle(150);
  }
  return { fillOn, from, far, c, before, after, hand };
}

// ── a pad ──
async function padOn(t) {
  await t.run(() => {
    const pad = { id: 'virtual pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = pad;
  });
}
async function padOff(t) {
  await drop(t);
  await t.run(() => {
    navigator.getGamepads = () => [];
    window.solarbloom.bot.lastInput = 'keys';
  });
  await t.settle(200);
}
/** A pad button pressed for at least two frames (the pad is read once a frame). */
async function button(t, i) {
  await idle(t);
  const f0 = await t.run((i) => { Object.assign(window.__pad.buttons[i], { pressed: true, value: 1 }); return window.solarbloom.frameNo; }, i);
  await t.page.waitForFunction((f0) => window.solarbloom.frameNo >= f0 + 2, f0, { timeout: 10_000, polling: 20 });
  await t.run((i) => Object.assign(window.__pad.buttons[i], { pressed: false, value: 0 }), i);
  await t.page.waitForFunction((f0) => window.solarbloom.frameNo >= f0 + 4, f0, { timeout: 10_000, polling: 20 });
  await t.settle(150);
}
const stick = (t, x, y) => t.run(([x, y]) => { window.__pad.axes[2] = x; window.__pad.axes[3] = y; }, [x, y]);
async function cursorTo(t, x, z) {
  for (let i = 0; i < 200; i++) {
    const at = await t.run(() => { const g = window.solarbloom; const c = g.cursor ?? { x: 0, z: 0 }; return { x: g.bot.pose.x + c.x, z: g.bot.pose.z + c.z, yaw: g.camera.yaw }; });
    const dx = x + 0.5 - at.x;
    const dz = z + 0.5 - at.z;
    if (Math.hypot(dx, dz) < 0.25) break;
    const yr = (at.yaw * Math.PI) / 180;
    const rx = dx * Math.cos(yr) - dz * Math.sin(yr);
    const ry = -dx * Math.sin(yr) - dz * Math.cos(yr);
    const m = Math.max(1, Math.hypot(rx, ry) / 0.6);
    await stick(t, rx / m, -ry / m);
    await t.settle(40);
  }
  await stick(t, 0, 0);
  await t.settle(300);
}
/** On a pad, inside the Home: the radio picked up with X. */
async function padPick(t) {
  await home(t);
  await padOn(t);
  const was = await piece(t, 'radio');
  await visitPiece(t.page, 'radio');
  await button(t, 2);
  return { was, hand: await inHand(t.page) };
}
/** On a pad: the radio picked up with X and turned with RB. */
async function padPickTurn(t) {
  const p = await padPick(t);
  await button(t, 5);
  return { ...p, rot: await t.run(() => window.solarbloom.buildRot) };
}
/** A free square a few steps away in Bloombot's room, for the pad's cursor. */
const padSpot = async (t) =>
  (await fitsIn(t, 'radio', await t.run(() => { const b = window.solarbloom.bot.pose; return window.solarbloom.sim.house.roomAt(Math.floor(b.x), Math.floor(b.z))?.id; }))).find((s) => s.d >= 2.5);

export default {
  topic: 'house-move',
  about: "Moving the house's own furniture: picked up, turned and put down with the keys, the mouse and a pad; kept as the house grows and after a reload.",
  areas: ['house', 'build', 'input', 'pad', 'save'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = prep;
    await prep(t);
  },
  checks: {
    // ── the House: the bed moved and turned with the real keys ──
    'a new game starts with nothing moved': async (t) => {
      await atLevel(t, 3);
      const layout = await t.run(() => window.solarbloom.sim.state.salvage.houseLayout);
      t.expect(layout === undefined, `the layout: ${JSON.stringify(layout)}`);
      await reviewShot(t, '3-before');
    },
    'facing the bed, the prompt offers to move it': async (t) => {
      await drop(t);
      await atLeast(t, 3);
      const bed = await visitPiece(t.page, 'bed');
      t.expect(bed.ok && /Sleep|bed is for the night/.test(bed.text) && /Move the bed/.test(bed.text), `facing the bed: "${bed.text}"`);
    },
    "the real key picks the bed up into Bloombot's hands": async (t) => {
      await atLeast(t, 3);
      t.expect(await pickUp(t, 'bed'), `in hand: ${await inHand(t.page)}`);
      await drop(t);
    },
    'a piece picked up stays where it was until it is put down': async (t) => {
      await atLeast(t, 3);
      const start = await piece(t, 'bed');
      await pickUp(t, 'bed');
      t.expect(same(await piece(t, 'bed'), start), `the bed moved to ${JSON.stringify(await piece(t, 'bed'))}`);
      await drop(t);
    },
    'the turn key turns the piece in hand a quarter turn': async (t) => {
      await atLeast(t, 3);
      const start = await piece(t, 'bed');
      await pickUp(t, 'bed');
      await rotate(t);
      const rot = await t.run(() => window.solarbloom.buildRot);
      t.expect(rot === (start.rot + 1) % 4, `${start.rot} → ${rot}`);
      await drop(t);
    },
    "the piece's hologram shows where it will go": async (t) => {
      await drop(t);
      await atLevel(t, 3);
      await pickUp(t, 'bed');
      await rotate(t);
      const to = await findSpot(t, 'bed', await midStands(t), MID);
      t.expect(!!to, 'no spot in the middle of the main room where the bed fits');
      const tip = await tipText(t);
      t.expect(/to put it here/.test(tip + (await prompt(t.page))), `the hologram's line: "${tip}"`);
      await reviewShot(t, '3-bed-in-hand');
      await drop(t);
    },
    'the real key puts the bed down where the hologram shows, turned, and the hands are free': async (t) => {
      const b = await bedMoved(t);
      t.expect(same(b.moved, b.to) && b.moved.w === 2 && b.moved.d === 1, `aimed ${JSON.stringify(b.to)}, put down ${JSON.stringify(b.moved)}`);
      t.expect(b.handsFree, "Bloombot's hands are not free again");
    },
    "the moved bed's new squares are taken and its old ones free": async (t) => {
      const b = await bedMoved(t);
      const ok = await t.run(([b, s]) => {
        const g = window.solarbloom;
        const at = (x, z) => g.sim.grid.get('house', x, z).blocked;
        let on = true;
        for (let x = b.x; x < b.x + b.w; x++) for (let z = b.z; z < b.z + b.d; z++) on &&= at(x, z);
        let off = true;
        for (let x = s.x; x < s.x + s.w; x++) for (let z = s.z; z < s.z + s.d; z++) off &&= !at(x, z) || !!g.sim.house.furnitureAt(x, z);
        return on && off;
      }, [b.moved, b.start]);
      t.expect(ok, `from ${JSON.stringify(b.start)} to ${JSON.stringify(b.moved)}`);
    },
    "the bed's prompt works from its new spot": async (t) => {
      await bedMoved(t);
      const again = await visitPiece(t.page, 'bed');
      t.expect(again.ok && /Sleep|bed is for the night/.test(again.text), `"${again.text}"`);
      await reviewShot(t, '3-bed-moved');
    },
    // ── the radio carried into the kitchen ──
    'the radio is carried into the kitchen': async (t) => {
      const r = await radioInKitchen(t);
      t.expect(same(r.at, r.to) && r.room === 'kitchen', `${JSON.stringify(r.at)} in the ${r.room}`);
    },
    "the radio's prompt works in the kitchen": async (t) => {
      await radioInKitchen(t);
      const tune = await visitPiece(t.page, 'radio');
      t.expect(tune.ok && /Listen to the radio/.test(tune.text), `"${tune.text}"`);
      await reviewShot(t, '3-radio-in-kitchen');
    },
    "the chest can stand on the floor the Home's fireplace will need": async (t) => {
      await drop(t);
      await atLevel(t, 3);
      const why = await chestOnHearth(t);
      t.expect(why === undefined, `refused: ${why}`);
    },
    // ── the Home, grown with the real delivery ──
    'grown to the Home, the bed stays where it was put': async (t) => {
      const g = await grownWithMoves(t);
      t.expect(same(g.bed4, g.bed), `put at ${JSON.stringify(g.bed)}, now ${JSON.stringify(g.bed4)}`);
    },
    'grown to the Home, the radio stays in the kitchen': async (t) => {
      const g = await grownWithMoves(t);
      t.expect(same(g.radio4, g.radio), `put at ${JSON.stringify(g.radio)}, now ${JSON.stringify(g.radio4)}`);
    },
    "grown to the Home, a piece on the new fireplace's floor steps aside, not lost, with everything still in reach": async (t) => {
      const g = await grownWithMoves(t);
      const c = g.chest4;
      const aside = await t.run((c) => {
        const h = window.solarbloom.sim.house;
        const fire = h.furniture().find((p) => p.id === 'fireplace');
        let clear = true;
        for (let x = c.x; x < c.x + c.w; x++) for (let z = c.z; z < c.z + c.d; z++) clear &&= h.furnitureAt(x, z)?.id === 'chest';
        return { fire: fire && [fire.x, fire.z], clear, reach: h.cutOff() === undefined };
      }, c);
      t.expect(!!c && !(c.x === 0 && c.z === 8) && aside.clear && aside.reach && JSON.stringify(aside.fire) === '[0,7]', `the chest at ${JSON.stringify(c)}, ${JSON.stringify(aside)}`);
      await reviewShot(t, '4-after-growth');
    },
    "grown to the Home, the bed's prompt still works": async (t) => {
      await grownWithMoves(t);
      const v = await visitPiece(t.page, 'bed');
      t.expect(v.ok && /Sleep|bed is for the night/.test(v.text), `"${v.text}"`);
    },
    // ── refused ──
    'aimed where it would cut off the way to a room or a piece, the hologram is red and says why': async (t) => {
      await home(t);
      if (!(await pickUp(t, 'chest'))) t.fail('the chest could not be picked up');
      const { cut, blocks } = await aimAtCut(t);
      t.expect(!!blocks && /block the way (to|into)/.test(blocks.why), `"${blocks?.why}" at ${JSON.stringify(cut?.slice(2))}`);
      await reviewShot(t, '4-chest-would-block');
      await drop(t);
    },
    'where the hologram is red, the real key moves nothing': async (t) => {
      await home(t);
      const before = await piece(t, 'chest');
      if (!(await pickUp(t, 'chest'))) t.fail('the chest could not be picked up');
      const { blocks } = await aimAtCut(t);
      if (!blocks?.why) t.fail('found no square where the chest would block the way');
      await press(t.page, await keyOf(t.page, 'pulse'));
      await t.settle(400);
      t.expect(same(await piece(t, 'chest'), before), `the chest moved to ${JSON.stringify(await piece(t, 'chest'))}`);
      await drop(t);
    },
    'aimed at another piece, the hologram is red and says why': async (t) => {
      await home(t);
      const bed = await piece(t, 'bed');
      if (!(await pickUp(t, 'chest'))) t.fail('the chest could not be picked up');
      const side = await t.run((b) => {
        const h = window.solarbloom.sim.house;
        const reach = h.reach();
        for (let x = b.x; x < b.x + b.w; x++)
          for (let z = b.z; z < b.z + b.d; z++)
            for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (reach.has(`${x + sx},${z + sz}`) && !h.wallBetween(x, z, x + sx, z + sz)) return [x + sx, z + sz, x, z];
        return null;
      }, bed);
      if (side) await walk(t.page, ...side);
      await t.settle(300);
      const bad = await aim(t, 'chest');
      t.expect(!!bad && /stands here/.test(bad.why), `aimed at the bed: "${bad?.why}"`);
      await reviewShot(t, '4-chest-on-bed');
      await drop(t);
    },
    'Back leaves a piece picked up where it was, hands free': async (t) => {
      await home(t);
      const before = await piece(t, 'chest');
      await pickUp(t, 'chest');
      await press(t.page, 'Escape');
      await t.settle(300);
      t.expect((await inHand(t.page)) === 'pulse' && same(await piece(t, 'chest'), before), `in hand ${await inHand(t.page)}, the chest at ${JSON.stringify(await piece(t, 'chest'))}`);
    },
    "a piece never goes on the door's square": async (t) => {
      await home(t);
      const door = await t.run(() => {
        const g = window.solarbloom;
        const [dx, dz] = g.sim.house.doorInside();
        const f = g.sim.house.furniture().find((p) => p.id === 'radio');
        return g.furnitureProblem('house', { ...f, x: dx, z: dz });
      });
      t.expect(door === 'Keep the door of the house clear', `"${door}"`);
    },
    'the fireplace is built in: its prompt offers no Move': async (t) => {
      await home(t);
      const fire = await visitPiece(t.page, 'fireplace');
      t.expect(fire.ok && /Sit by the fire/.test(fire.text) && !/Move/.test(fire.text), `"${fire.text}"`);
    },
    // ── the top-down build view inside the Home ──
    'with a piece in hand, the view looks down into the room, still the indoor view': async (t) => {
      await home(t);
      await pickUp(t, 'radio');
      await t.page.waitForFunction(() => window.solarbloom.camera.pitch > 65, null, { timeout: 5_000, polling: 50 }).catch(() => {});
      await t.settle(500);
      const up = await camNow(t);
      t.expect(up.building && up.indoors && up.pitch > 65, `pitch ${up.pitch.toFixed(0)}°, building ${up.building}, indoors ${up.indoors}`);
      await reviewShot(t, '5-build-view-in-the-home');
      await drop(t);
    },
    "with a piece in hand, the view keeps the room's distance (never up through the roof), the room still drawn": async (t) => {
      await home(t);
      await visitPiece(t.page, 'radio');
      await t.settle(500);
      const before = await camNow(t);
      await pickUp(t, 'radio');
      await t.page.waitForFunction(() => window.solarbloom.camera.pitch > 65, null, { timeout: 5_000, polling: 50 }).catch(() => {});
      await t.settle(500);
      const up = await camNow(t);
      t.expect(Math.abs(up.dist - before.dist) < 0.6 && up.shown, `${before.dist.toFixed(1)} → ${up.dist.toFixed(1)}, the room drawn ${up.shown}`);
      await drop(t);
    },
    "with a piece in hand, the middle of the screen is the room's floor, not a wall or the roof": async (t) => {
      await home(t);
      await pickUp(t, 'radio');
      await t.page.waitForFunction(() => window.solarbloom.camera.pitch > 65, null, { timeout: 5_000, polling: 50 }).catch(() => {});
      await t.settle(500);
      const centre = await t.run(() => window.solarbloom.pick(innerWidth / 2, innerHeight / 2)?.roofId);
      t.expect(centre === 'house', `the middle of the screen is ${centre}`);
      await drop(t);
    },
    ...Object.fromEntries(
      ['main', 'kitchen', 'bedroom'].flatMap((rid) => [
        [`in the Home's ${rid}, the hologram is under the mouse pointer`, async (t) => {
          const u = await radioUnderMouse(t, rid);
          t.expect(JSON.stringify(u.at) === JSON.stringify([u.spot.x, u.spot.z]) && /to put it here/.test(u.tip), `aimed ${JSON.stringify(u.at)}, pointed ${JSON.stringify([u.spot.x, u.spot.z])}: "${u.tip}"`);
          await drop(t);
        }],
        [`in the Home's ${rid}, on keys the prompt's Turn line shows R alone, no dash`, async (t) => {
          const u = await radioUnderMouse(t, rid);
          t.expect(u.pr.ok && u.pr.turn.length === 1 && /^R( key)?$/.test(u.pr.turn[0]), JSON.stringify(u.pr));
          await drop(t);
        }],
        [`in the Home's ${rid}, a click puts the radio down where the pointer is, hands free again`, async (t) => {
          const m = await clickRadioDown(t, rid);
          t.expect(m.r?.x === m.spot.to.x && m.r?.z === m.spot.to.z && m.room === rid && m.hand === 'pulse', `pointed ${JSON.stringify(m.spot.to)}, put at ${JSON.stringify(m.r)} in the ${m.room}, in hand ${m.hand}`);
        }],
      ]),
    ),
    "the radio's prompt works where the mouse put it": async (t) => {
      if (!t.state.mousePut || (await levelOf(t.page)) < 4) await clickRadioDown(t, 'main');
      const v = await visitPiece(t.page, 'radio');
      t.expect(v.ok && /Listen to the radio/.test(v.text), `"${v.text}"`);
    },
    'a press dragged across the floor puts the chest down whole where it was pressed, laying nothing else (Fill off)': async (t) => {
      const d = await dragChest(t, false);
      t.expect(d.fillOn === false, 'Fill is on');
      t.expect(d.c?.x === d.from.to.x && d.c?.z === d.from.to.z && d.hand === 'pulse', `pressed at ${JSON.stringify([d.from.x, d.from.z])}, dragged to ${JSON.stringify([d.far.x, d.far.z])}: the chest at ${JSON.stringify(d.c)}, in hand ${d.hand}`);
      t.expect(d.after.decor === d.before.decor && d.after.laid === d.before.laid, `laid along the way: ${JSON.stringify(d.before)} → ${JSON.stringify(d.after)}`);
    },
    'a press dragged across the floor puts the chest down whole where it was pressed, laying nothing else (Fill on)': async (t) => {
      const d = await dragChest(t, true);
      t.expect(d.fillOn === true, 'Fill is off');
      t.expect(d.c?.x === d.from.to.x && d.c?.z === d.from.to.z && d.hand === 'pulse', `pressed at ${JSON.stringify([d.from.x, d.from.z])}, dragged to ${JSON.stringify([d.far.x, d.far.z])}: the chest at ${JSON.stringify(d.c)}, in hand ${d.hand}`);
      t.expect(d.after.decor === d.before.decor && d.after.laid === d.before.laid, `laid along the way: ${JSON.stringify(d.before)} → ${JSON.stringify(d.after)}`);
      await reviewShot(t, '5-chest-dragged');
    },
    'a houseplant in hand, pointed at a piece, offers to pick it up and move it': async (t) => {
      await home(t);
      await t.run(() => {
        const sv = window.solarbloom.sim.state.salvage;
        sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'houseplant'])].sort();
        window.solarbloom.selectTool('decor:houseplant');
      });
      await t.settle(500);
      const ch = await piece(t, 'chest');
      await pointAt(t, ch.x, ch.z);
      const tip = await tipText(t);
      t.expect(/pick it up and move it/.test(tip), `"${tip}"`);
      await t.run(() => window.solarbloom.selectTool('pulse'));
    },
    'a houseplant in hand, a press dragged from a piece picks the piece up, lays no houseplants, and Back puts it back': async (t) => {
      await home(t);
      await t.run(() => {
        const sv = window.solarbloom.sim.state.salvage;
        sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'houseplant'])].sort();
        window.solarbloom.selectTool('decor:houseplant');
      });
      await t.settle(500);
      const ch = await piece(t, 'chest');
      const before = await counts(t);
      await pointAt(t, ch.x, ch.z);
      await idle(t);
      await t.page.mouse.down();
      const sideways = await screenOf(t, Math.min(ch.x + 3, 11), ch.z);
      await t.page.mouse.move(sideways.x, sideways.y, { steps: 8 });
      await t.settle(300);
      await t.page.mouse.up();
      await t.settle(500);
      const hand = await inHand(t.page);
      t.expect(hand === 'furniture:chest' && (await counts(t)).decor === before.decor, `in hand ${hand}; decorations ${before.decor} → ${(await counts(t)).decor}`);
      await press(t.page, 'Escape');
      await t.settle(300);
      t.expect(same(await piece(t, 'chest'), ch), `Back left the chest at ${JSON.stringify(await piece(t, 'chest'))}, not ${JSON.stringify(ch)}`);
      await t.run(() => window.solarbloom.hud.currentTool !== 'pulse' && window.solarbloom.selectTool('pulse'));
    },
    // ── a pad ──
    'on a pad, X picks the radio up': async (t) => {
      const p = await padPick(t);
      t.expect(p.hand === 'furniture:radio', `in hand ${p.hand}`);
      await padOff(t);
    },
    'on a pad, RB turns the piece in hand': async (t) => {
      const p = await padPickTurn(t);
      t.expect(p.rot === (p.was.rot + 1) % 4, `${p.was.rot} → ${p.rot}`);
      await padOff(t);
    },
    "on a pad, the prompt's Turn line shows both bumpers, no dash": async (t) => {
      await padPickTurn(t);
      const g = await promptGlyphs(t);
      t.expect(g.ok && g.turn.length === 2 && /LB|L1/.test(g.turn[0]) && /RB|R1/.test(g.turn[1]), JSON.stringify(g));
      await padOff(t);
    },
    'on a pad, the right stick moves the build cursor across the floor': async (t) => {
      await padPickTurn(t);
      const spot = await padSpot(t);
      if (!spot) t.fail('no free square a few steps away for the cursor');
      await cursorTo(t, spot.x, spot.z);
      const at = await aimedAt(t);
      t.expect(JSON.stringify(at) === JSON.stringify([spot.x, spot.z]) && (await t.run(() => window.solarbloom.bot.lastInput)) === 'pad', `aimed ${JSON.stringify(at)}, wanted ${JSON.stringify([spot.x, spot.z])}`);
      await reviewShot(t, '5-pad-cursor');
      await padOff(t);
    },
    'on a pad, A puts the piece down at the cursor, turned': async (t) => {
      const p = await padPickTurn(t);
      const spot = await padSpot(t);
      if (!spot) t.fail('no free square a few steps away for the cursor');
      await cursorTo(t, spot.x, spot.z);
      await button(t, 0);
      await t.page.waitForFunction(() => window.solarbloom.hud.currentTool === 'pulse', null, { timeout: 5_000 }).catch(() => {});
      const put = await piece(t, 'radio');
      t.expect(put?.x === spot.to.x && put?.z === spot.to.z && put?.rot === p.rot && (await inHand(t.page)) === 'pulse', `put at ${JSON.stringify(put)}, wanted ${JSON.stringify(spot.to)} turned ${p.rot}`);
      await padOff(t);
      await reviewShot(t, '5-after-build-view');
    },
    'a reload keeps every move: the bed, the radio and the chest stand where they were': async (t) => {
      await bedMoved(t);
      await drop(t);
      const layout = await Promise.all(['bed', 'radio', 'chest'].map((id) => piece(t, id)));
      await t.run(() => window.solarbloom.saveNow?.());
      await t.page.goto(`${t.base}/?slot=1&gfx=low`);
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause?.clear?.('blur'));
      const after = await Promise.all(['bed', 'radio', 'chest'].map((id) => piece(t, id)));
      t.expect(after.every((p, i) => same(p, layout[i])), `saved ${JSON.stringify(layout)}; loaded ${JSON.stringify(after)}`);
      t.expect(!!(await t.run(() => window.solarbloom.sim.state.salvage.houseLayout?.bed)), 'the bed is not in the saved layout');
      await t.settle(800);
      await reviewShot(t, '4-after-reload');
    },
  },
};
