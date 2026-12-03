// The wire tool in the top-down build view: pick one powered piece, then a second, and a wire runs between them.
// Checks it with the real mouse (click, click; right-click lets go), with keys alone (Space at the build cursor),
// with a pad (A at the right stick's cursor, B lets go), the reach limit, Remove aimed at a wire, and the Power view.
// Takes review shots into docs/review/wire-tool/.
//
//   npm run test:wire-tool                                        (builds, then serves the build)
//   BASE=http://localhost:5173 node tests/e2e/wire-tool.e2e.mjs    (against a running dev server)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/wire-tool';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4198, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4198';
const gpu = process.env.GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: gpu });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const run = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 1200) => page.waitForTimeout(ms);
const frames = async (n = 2) => {
  const f0 = await page.evaluate(() => window.solarbloom.frameNo);
  await page.waitForFunction(([f0, n]) => window.solarbloom.frameNo >= f0 + n, [f0, n], { timeout: 60_000, polling: 50 });
};
const shot = async (file) => {
  await frames(3); // a fresh frame (the HUD and the lines redraw on the next tick), not the last one presented
  await page.screenshot({ path: `${out}/${file}`, timeout: 180_000 });
  console.log('shot', file);
};

await startGame(page, base);
await page.addStyleTag({ content: '#toasts, .toast, #fail { display: none !important; }' });

// A row of open park ground: a solar panel at its west end, a charger 8 squares east (not touching, no relay, so
// no power), and a second charger 13 squares from the panel (past a wire's 12). Bloombot stands in the middle.
const row = await run(() => {
  const g = window.solarbloom;
  for (const t of g.sim.areas.tiles('park')) {
    if (t.blocked || t.feature === 'water') continue;
    t.ground = 'restored';
    t.pollution = 0;
    g.sim.grid.touch(t);
  }
  const park = new Set(g.sim.areas.tiles('park').map((t) => `${t.x},${t.z}`));
  const free = (x, z) => {
    const t = g.sim.grid.get('g', x, z);
    return park.has(`${x},${z}`) && !!t && !t.blocked && !t.occupantId && t.feature !== 'water' && !g.cozy.plotUnder('g', x, z, 1);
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
  g.sim.inventory.add('wire', 6);
  g.bot.teleport('g', best.x + 6.5, best.z + 1.5);
  g.bot.pose.facing = Math.PI / 2;
  g.bot.following = true;
  g.sim.power.skyOverride = () => ({ sun: 1, solar: 1, cloudy: false, wind: 0, dark: 0 });
  g.chunks.markAll();
  return { ...best, solar, charger, far };
});
if (!row) {
  console.log('FAIL no open row of ground to wire along');
  process.exit(1);
}
console.log('row', JSON.stringify(row));
await settle(1500);

const state = () =>
  run(([r]) => {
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
  }, [row]);
const screenOf = (x, z) =>
  run(([x, z]) => {
    const g = window.solarbloom;
    const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', x, z), 0.3));
    return { x: v.x, y: v.y };
  }, [x, z]);
// The camera still glides for a while after the build view's tilt passes 65° (to 70°, its distance and its target
// on Bloombot), longer on a slow software GPU: a square's spot on screen is only good once the view has stopped, or
// the pointer ends up over another square by the time of the click.
const cameraStill = () =>
  page.waitForFunction(() => {
    const g = window.solarbloom;
    const c = g.camera;
    const p = c.entity.getPosition();
    const k = [p.x, p.y, p.z, c.pitch, c.yaw].map((n) => n.toFixed(2)).join();
    const w = (window.__camStill ??= { k: '', n: 0, f: -1 });
    if (g.frameNo === w.f) return false;
    w.f = g.frameNo;
    w.n = k === w.k ? w.n + 1 : 0;
    w.k = k;
    return w.n >= 3;
  }, null, { timeout: 60_000, polling: 50 });
const mouseTo = async (x, z) => {
  await cameraStill();
  const s = await screenOf(x, z);
  await page.mouse.move(s.x, s.y, { steps: 4 });
  await frames(3);
  await settle(300);
  // The mouse aims for 8 s after it last moved; on a slow GPU run a few frames and a screenshot can take longer than
  // that, and the aim would fall back to the build cursor mid-check. A player's hand on the mouse keeps it moving, so
  // hold the mouse in hand here: the keys and pad sections below put the clock back to 0 themselves.
  await page.mouse.move(s.x + 1, s.y);
  await run(() => { window.solarbloom.pointerAt = performance.now() + 600_000; });
  await frames(2);
};
const click = async (button = 'left') => {
  await page.mouse.down({ button });
  await frames(2);
  await page.mouse.up({ button });
  await frames(2);
  await settle(200);
};

// 1. The Wire piece in hand: the camera looks down (from the far zoom step, as the mouse wheel leaves it, so the
// whole row is on screen above the build bar).
await run(() => { window.solarbloom.zoomStep = 2; window.solarbloom.selectTool('wire'); });
await page.waitForFunction(() => window.solarbloom.camera.building && window.solarbloom.camera.pitch > 65, null, { timeout: 60_000, polling: 100 }).catch(() => {});
check(await run(() => window.solarbloom.hud.currentTool === 'wire' && window.solarbloom.camera.building), 'the Wire in hand lifts the camera to the build view');
const s0 = await state();
check(!s0.powered && !s0.shared, 'the charger 8 squares from the panel has no power yet');

// 2. Mouse: aim at the panel, click; a line follows the pointer; click the charger: a wire.
await mouseTo(row.x, row.z);
await shot('1-aim-at-panel.png');
await click();
let s1 = await state();
check(s1.from === row.solar, `a click on the panel picks it as the first end (${s1.from})`);
await mouseTo(row.x + 4, row.z + 1);
s1 = await state();
check(s1.line, 'a line runs from the panel to the pointer while the second end is picked');
console.log('  preview', JSON.stringify(await run(() => {
  const g = window.solarbloom;
  const e = g.powerLines.previewLine;
  const c = e?.children[0];
  const v = (q) => q ? [q.x, q.y, q.z].map((n) => +n.toFixed(2)) : null;
  const from = g.sim.machine(g.wireFrom);
  return { on: e?.enabled, at: v(e?.getPosition()), mid: v(c?.getPosition()), fwd: v(e?.forward), scale: v(e?.getLocalScale()),
    ends: e && c ? (() => { const P = (w) => { const q = g.camera.toScreen(w); return [Math.round(q.x), Math.round(q.y)]; };
      const m = c.getPosition(); const a = e.getPosition(); return { a: P(a), far: P(new a.constructor(2 * m.x - a.x, 2 * m.y - a.y, 2 * m.z - a.z)) }; })() : null,
    pointer: [Math.round(g.pointer.x), Math.round(g.pointer.y)],
    anchor: from && g.powerLines.anchor(from).map((n) => +n.toFixed(2)), mouse: g.mouseAims(), tile: g.buildAim().p?.tile && [g.buildAim().p.tile.x, g.buildAim().p.tile.z] };
})));
await shot('2-line-follows-pointer.png');
await mouseTo(row.x + 8, row.z);
const aimAt = await run(() => {
  const g = window.solarbloom;
  const p = g.buildAim().p;
  return { tile: p?.tile ? [p.tile.x, p.tile.z] : null, end: g.wireEndAt(p ?? {})?.id ?? null, mouse: g.mouseAims() };
});
check(aimAt.end === row.charger, `the pointer on the charger aims at it (${JSON.stringify(aimAt)})`);
await shot('3-aim-at-charger.png');
await click();
await settle(600);
const s2 = await state();
check(s2.wires.length === 1 && s2.from === null && !s2.line, `a click on the charger places the wire (${s2.wires})`);
check(s2.shared && s2.powered, 'the charger now shares the panel’s power');
check(s2.have === 5, `the wire cost one Wire (${s2.have} left)`);
await mouseTo(row.x + 4, row.z + 2);
await shot('4-wire-placed.png');

// 3. The Power view shows the wire in the network's colour.
await page.keyboard.press('KeyO');
await settle(1200);
check(await run(() => window.solarbloom.powerView), 'O turns the Power view on');
await shot('5-power-view.png');
await page.keyboard.press('KeyO');
await settle(400);

// 4. The reach: the far charger is 13 squares from the panel, past a wire's 12. Nothing placed; right-click lets go.
await mouseTo(row.x, row.z);
await click();
await mouseTo(row.x + 13, row.z);
await shot('6-too-far.png');
await click();
const s3 = await state();
check(s3.wires.length === 1 && s3.have === 5, `a wire 13 squares long can't go up (${s3.wires.length} wire, ${s3.have} Wire)`);
check(s3.from === row.solar, 'the first end stays picked after a wire too long');
await run(() => {
  window.__downs = [];
  document.addEventListener('pointerdown', (e) => window.__downs.push(`${e.button}:${e.target.id || e.target.tagName}`), { capture: true });
});
await click('right');
console.log('  right-click reached', JSON.stringify(await run(() => window.__downs)));
const afterRight = await run(() => ({ from: window.solarbloom.wireFrom ?? null, look: window.solarbloom.resolveKey('Mouse2'), view: window.solarbloom.buildView() }));
check(afterRight.from === null, `a right-click lets go of the first end (${JSON.stringify(afterRight)})`);

// 5. Remove mode aimed at the wire between its ends: it comes down and the Wire comes back.
await page.keyboard.press('KeyX');
await settle(300);
await mouseTo(row.x + 4, row.z);
const rmAim = await run(() => {
  const g = window.solarbloom;
  const a = g.buildAim();
  const p = a.p;
  return { tool: g.hud.currentTool, mouse: g.mouseAims(), inside: g.pointer.inside, ptr: [Math.round(g.pointer.x), Math.round(g.pointer.y)],
    tile: p?.tile ? [p.tile.x, p.tile.z, p.tile.occupantId ?? null] : null, f: p ? [+p.fx.toFixed(2), +p.fz.toFixed(2)] : null,
    wire: p ? g.wireAimed(p) ?? null : null, wires: g.sim.wires.all() };
});
console.log('  remove aim', JSON.stringify(rmAim));
check(!!rmAim.wire, 'Remove aimed between the ends finds the wire');
await shot('7-remove-aims-at-wire.png');
await click();
await settle(600);
const s4 = await state();
check(s4.wires.length === 0 && s4.have === 6 && !s4.powered, `Remove takes the wire down and gives the Wire back (${s4.wires.length} wires, ${s4.have} Wire)`);

// 6. Keys alone: Space at the build cursor, once on the panel, once on the charger; Esc lets go.
await run(() => {
  const g = window.solarbloom;
  g.selectTool('wire');
  g.pointer.inside = false;
  g.pointerAt = 0;
  g.bot.lastInput = 'keys';
});
const cursorOn = (x, z) => run(([x, z]) => {
  const g = window.solarbloom;
  g.cursor = { x: x + 0.5 - g.bot.pose.x, z: z + 0.5 - g.bot.pose.z };
}, [x, z]);
const key = async (k) => {
  await page.keyboard.down(k);
  await frames(2);
  await page.keyboard.up(k);
  await frames(2);
};
// (Bloombot finishes what it was doing first: a press is ignored while it is busy, as in play)
const idle = () => page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, { timeout: 30_000, polling: 100 }).catch(() => {});
await idle();
await cursorOn(row.x, row.z);
await frames(2);
await key('Space');
const k1 = await run(() => { const g = window.solarbloom; const p = g.buildAim().p; return { from: g.wireFrom ?? null, aim: p?.tile ? [p.tile.x, p.tile.z] : null, busy: g.bot.visuals.busy ?? null, mouse: g.mouseAims(), tool: g.hud.currentTool }; });
check(k1.from === row.solar, `keys: Space at the cursor picks the panel (${JSON.stringify(k1)})`);
await key('Escape');
check((await state()).from === null && (await run(() => window.solarbloom.hud.currentTool)) === 'wire', 'keys: Esc lets go of the first end, the Wire still in hand');
await key('Space');
await cursorOn(row.x + 8, row.z);
await frames(3);
await key('Space');
const s5 = await state();
check(s5.wires.length === 1 && s5.powered, `keys: Space on the charger places the wire (${s5.wires})`);
await shot('8-keys-wire.png');
// picking the same two again takes it down
await cursorOn(row.x, row.z);
await frames(2);
await key('Space');
await cursorOn(row.x + 8, row.z);
await frames(2);
await key('Space');
check((await state()).wires.length === 0, 'keys: picking the same two again takes the wire down');

// 7. A pad: A at the right stick's cursor picks each end, B lets go.
await run(() => {
  const pad = { id: 'virtual pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  navigator.getGamepads = () => [pad, null, null, null];
  window.__pad = pad;
  window.solarbloom.bot.lastInput = 'pad';
});
const button = async (i) => {
  for (const down of [true, false]) {
    await run(([i, down]) => Object.assign(window.__pad.buttons[i], { pressed: down, value: down ? 1 : 0 }), [i, down]);
    await frames(2);
  }
};
await idle();
await cursorOn(row.x, row.z);
await frames(2);
await button(0); // A
const p1 = await run(() => { const g = window.solarbloom; const p = g.buildAim().p; return { from: g.wireFrom ?? null, aim: p?.tile ? [p.tile.x, p.tile.z] : null, busy: g.bot.visuals.busy ?? null, input: g.bot.lastInput, tool: g.hud.currentTool }; });
check(p1.from === row.solar, `pad: A picks the panel (${JSON.stringify(p1)})`);
await button(1); // B
const afterB = await run(() => ({ from: window.solarbloom.wireFrom ?? null, tool: window.solarbloom.hud.currentTool }));
check(afterB.from === null && afterB.tool === 'wire', `pad: B lets go of the first end, the Wire still in hand (${JSON.stringify(afterB)})`);
await button(0);
await cursorOn(row.x + 8, row.z);
await frames(3);
await shot('9-pad-line.png');
await button(0);
const s6 = await state();
check(s6.wires.length === 1 && s6.powered, `pad: A on the charger places the wire (${s6.wires})`);
await shot('10-pad-wire.png');

await browser.close();
server?.httpServer.close();
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
