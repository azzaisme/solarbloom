// #854 (epic #843): hang, move and take down wall pieces in the real game, with the mouse, the keys and a pad.
//  - a wall piece in hand: the build view's hologram hangs flat on the wall under the mouse pointer, at the low or
//    high spot by where the pointer is on it, and a click hangs it there (it stays in hand for the next one);
//  - where it can't go (a window, the low front wall, open floor, another piece) the hologram is red and says why,
//    and a click hangs nothing;
//  - a piece already on the wall, aimed at with a piece in hand: the prompt says E picks it up to move it;
//  - Remove aimed at a piece: E takes it down, Q picks it up to move it;
//  - keys: the hologram is on the wall Bloombot faces; R moves it between the low and high spot; Space hangs it;
//    walking, E facing a piece picks it up; with Remove in hand, Space facing a piece takes it down;
//  - a pad: the same with RB, A and the face buttons; with Remove in hand, A takes a piece down;
//  - a piece taken down is gone from the save and from the wall;
//  - in the Home, an inner wall is aimed at and hung on like the outer ones.
// Screenshots go to SHOTS_DIR (default docs/review/854). Run after `vite build`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { grow, keyOf, press, prompt, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/854';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4262);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(LONG);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startGame(page, `http://localhost:${PORT}`, { query: 'gfx=low', settings: { hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'picture', 'pennant', 'wallshelf', 'curtains', 'wallclock'])].sort();
  });
  // the objective card sits over the west wall in this view: off for the whole run, so the real mouse can reach the
  // wall there (pointing at it over the card leaves the canvas, as it does for any square under the card)
  await page.addStyleTag({ content: '#obj, #res { display: none !important; }' });
  await wait(1500);

  // ── helpers ──
  const tip = () => page.evaluate(() => document.getElementById('tip')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  const inHand = () => page.evaluate(() => window.solarbloom.hud.currentTool);
  const idle = () => page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, { timeout: 60_000, polling: 100 });
  /** The spot the build view aims at on a wall now (or null), and the hologram: shown, on a wall, its tone. */
  const aim = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const a = g.wallAim();
      const h = g.overlays.holo;
      return { slot: a?.slot ? [a.slot.x, a.slot.z, a.slot.side, a.slot.high] : null, holo: { shown: h.root.enabled, wall: String(h.contentKey ?? '').startsWith('w|'), tone: h.tone, out: +h.body.getLocalPosition().length().toFixed(2) } };
    });
  /** Every piece on the walls now, as "kind x,z side low|high". */
  const hung = () => page.evaluate(() => window.solarbloom.cozy.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side} ${p.high ? 'high' : 'low'}`).sort());
  /** Where on screen a point on a wall is (the middle of a square's stretch, at a height above the floor). */
  const wallScreen = (x, z, side, y) =>
    page.evaluate(
      ([x, z, side, y]) => {
        const g = window.solarbloom;
        const p = g.wallPoint({ roofId: 'house', x, z, side, high: false });
        const v = g.camera.entity.getPosition().clone();
        v.set(p[0], g.houseInside.floorY() + y, p[2]);
        const s = g.camera.toScreen(v);
        return { x: s.x, y: s.y };
      },
      [x, z, side, y],
    );
  /** The real mouse over a point on a wall (it aims there once it has moved). */
  const pointAtWall = async (x, z, side, y) => {
    const s = await wallScreen(x, z, side, y);
    await page.mouse.move(s.x - 8, s.y - 8);
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await wait(900);
    return s;
  };
  const click = async () => {
    await idle();
    const at = await page.evaluate(() => window.solarbloom.pointer);
    await page.mouse.move(at.x + 1, at.y, { steps: 1 }); // the pointer aims again (see the clock's Q below)
    await page.mouse.move(at.x, at.y, { steps: 1 });
    await page.mouse.down();
    await page.mouse.up();
    await wait(1200);
  };
  const diag = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const b = g.bot.pose;
      return JSON.stringify({ at: [+b.x.toFixed(2), +b.z.toFixed(2), +b.facing.toFixed(2)], roof: b.roofId, tool: g.hud.currentTool, bv: g.buildView(), building: g.building(), faced: g.wallPieceFaced()?.key, cands: g.interactCandidates().map((c) => c.id), hung: g.cozy.wallPieces().map((p) => p.key) });
    });
  const letGo = async () => {
    if ((await inHand()) === 'pulse') return;
    await press(page, 'Escape');
    await wait(700);
  };
  /** Is the piece at `key` still in the save, and still drawn? (#854: taken down, it is gone from both) */
  const pieceLeft = (key) =>
    page.evaluate((key) => {
      const g = window.solarbloom;
      const save = JSON.stringify(g.sim.state.cozy?.wall ?? {});
      return { saved: save.includes(key), drawn: g.houseInside.hungNow().some((h) => h.key === key) };
    }, key);
  const keyOfPiece = (kind) => page.evaluate((kind) => window.solarbloom.cozy.wallPieces().find((p) => p.kind === kind)?.key, kind);
  const keysNow = () => page.evaluate(() => { const g = window.solarbloom; g.bot.lastInput = 'keys'; g.pointer.inside = false; });

  // ── the Shed, the mouse ──
  await grow(page, 1);
  await walkTo(page, 3, 3, 3, 2);
  await page.evaluate(() => window.solarbloom.selectTool('decor:picture'));
  await wait(1800);
  await pointAtWall(3, 0, 'n', 1.15);
  let a = await aim();
  let t = await tip();
  check(JSON.stringify(a.slot) === JSON.stringify([3, 0, 'n', false]), `the mouse on the back wall's fourth stretch, low, aims there (${JSON.stringify(a.slot)})`);
  check(a.holo.shown && a.holo.wall && a.holo.tone === 'ok', `the hologram hangs on the wall, green (${JSON.stringify(a.holo)})`);
  check(/to hang it/.test(t) && /higher/.test(t), `the tip names the action: "${t}"`);
  let pr0 = await prompt(page);
  check(/Hang the Framed picture/.test(pr0) && /Higher/.test(pr0) && !/Turn/.test(pr0), `the prompt says "Hang the Framed picture", and the turn key hangs it higher: "${pr0}"`);
  await shot(page, '1-mouse-aims-low.png');
  await pointAtWall(3, 0, 'n', 1.85);
  a = await aim();
  t = await tip();
  check(JSON.stringify(a.slot) === JSON.stringify([3, 0, 'n', true]) && /lower/.test(t), `higher on the wall, it aims at the high spot (${JSON.stringify(a.slot)}): "${t}"`);
  await pointAtWall(3, 0, 'n', 1.15);
  await click();
  check(JSON.stringify(await hung()) === JSON.stringify(['picture 3,0 n low']), `a click hangs the picture there (${await hung()})`);
  check((await inHand()) === 'decor:picture', 'and it stays in hand for the next one');
  // a second piece above the first: aimed at the empty high spot over the picture, it hangs there
  await page.evaluate(() => window.solarbloom.selectTool('decor:pennant'));
  await wait(800);
  await pointAtWall(3, 0, 'n', 1.85);
  t = await tip();
  check(/to hang it/.test(t) && !/pick it up/.test(t), `the pennant aimed at the high spot above the picture: "${t}"`);
  await click();
  check(JSON.stringify(await hung()) === JSON.stringify(['pennant 3,0 n high', 'picture 3,0 n low']), `a click hangs it above the picture (${await hung()})`);
  await shot(page, '1-two-heights.png');
  await page.evaluate(() => window.solarbloom.cozy.takeDown('house|3|0|n|1'));
  await wait(600);

  // where it can't go: red, with the reason, and a click hangs nothing
  await page.evaluate(() => window.solarbloom.selectTool('decor:pennant'));
  await wait(800);
  for (const [x, z, side, y, why, what] of [
    [1, 0, 'n', 1.2, /A window is in the way/, 'on a window'],
    [3, 0, 'n', 1.15, /pick it up and move it/, 'on the picture (it would pick it up instead)'],
  ]) {
    await pointAtWall(x, z, side, y);
    a = await aim();
    t = await tip();
    const red = /pick it up/.test(t) ? a.holo.tone === 'ok' : a.holo.tone === 'bad';
    check(red && why.test(t), `the pennant aimed ${what}: hologram ${a.holo.tone}, "${t}"`);
    pr0 = await prompt(page);
    check(what === 'on a window' ? /Hang the Pennant/.test(pr0) && /A window is in the way/.test(pr0) : /Pick up the Framed picture/.test(pr0), `the prompt, ${what}: "${pr0}"`);
    if (what === 'on a window') check(a.holo.out >= 0.12, `refused, its red stands out in front of the window's frame, not behind the glass (${a.holo.out} m off the wall)`);
    if (what === 'on a window') {
      await shot(page, '1-mouse-red-window.png');
      const before = await hung();
      await click();
      check(JSON.stringify(await hung()) === JSON.stringify(before), 'a click there hangs nothing');
    }
  }
  // the floor in the middle of the room: no wall to aim at
  const mid = await page.evaluate(() => { const g = window.solarbloom; const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('house', 3, 2), 0.05)); return { x: v.x, y: v.y }; });
  await page.mouse.move(mid.x, mid.y, { steps: 3 });
  await wait(900);
  t = await tip();
  check(/Aim at a wall/.test(t), `over open floor: "${t}"`);
  // the low front wall
  await pointAtWall(3, 5, 's', 0.3);
  t = await tip();
  a = await aim();
  check(/Aim at a wall|kept low/.test(t) && (!a.holo.shown || a.holo.tone === 'bad'), `the low front wall takes nothing: no green hologram (${JSON.stringify(a.holo)}), "${t}"`);
  await shot(page, '1-mouse-front-wall.png');

  // with a piece in hand, aimed at a piece on the wall: a click picks that one up to move it
  await pointAtWall(3, 0, 'n', 1.15);
  await click();
  check((await inHand()) === 'decor:picture' && (await hung()).length === 0, `a click on the picture picks it up to move it (in hand: ${await inHand()})`);
  await pointAtWall(0, 3, 'w', 1.2);
  a = await aim();
  check(JSON.stringify(a.slot) === JSON.stringify([0, 3, 'w', false]), `the west wall aimed at (${JSON.stringify(a.slot)})`);
  await click();
  check(JSON.stringify(await hung()) === JSON.stringify(['picture 0,3 w low']), `and it hangs again on the west wall (${await hung()})`);
  await shot(page, '1-mouse-moved-west.png');

  // Remove aimed at it: E takes it down
  await page.evaluate(() => window.solarbloom.selectTool('remove'));
  await wait(800);
  await pointAtWall(0, 3, 'w', 1.2);
  t = await tip();
  check(/to take it down/.test(t) && /pick it up and move it/.test(t), `Remove on the picture: "${t}"`);
  pr0 = await prompt(page);
  check(/Take down the Framed picture/.test(pr0), `the prompt says "Take down the Framed picture": "${pr0}"`);
  a = await aim();
  check(a.holo.shown && a.holo.tone === 'bad', `the picture shows red, to come down (${JSON.stringify(a.holo)})`);
  await shot(page, '1-remove-aimed.png');
  await click();
  check((await hung()).length === 0, 'a click takes it down');
  const stillMade = await page.evaluate(() => window.solarbloom.cozy.canHang('picture', { roofId: 'house', x: 3, z: 0, side: 'n', high: false }));
  check(stillMade === undefined, `taken down, it is still made and can go up again (${stillMade})`);

  // Remove, Q: picks it up to move it
  const clockUp = await page.evaluate(() => window.solarbloom.cozy.hang('wallclock', { roofId: 'house', x: 3, z: 0, side: 'n', high: true }));
  check(clockUp === undefined, `a wall clock hangs high on the back wall, between the windows (${clockUp ?? 'hung'})`);
  await wait(800);
  const { x: cx, y: cy } = await pointAtWall(3, 0, 'n', 1.75);
  t = await tip();
  const target = await page.evaluate(() => { const c = window.solarbloom.interactTarget(); return c ? `${c.verb} ${c.name}` : 'nothing'; });
  check(/take it down/.test(t) && target === 'Pick up the wall clock', `Remove on the clock: "${t}", Interact's target: ${target}`);
  await idle();
  // (a software-rendered browser is slow: the pointer, held still past the game's few seconds, stops aiming, so it
  // moves a hair just before the key, as a hand on the mouse does)
  await page.mouse.move(cx + 1, cy, { steps: 1 });
  await press(page, await keyOf(page, 'interact'));
  await wait(1200);
  check((await inHand()) === 'decor:wallclock' && (await hung()).length === 0, `Remove aimed at the clock, Q picks it up (in hand: ${await inHand()}, on the walls: ${await hung()})`);

  // ── keys: the wall Bloombot faces ──
  await page.mouse.move(5, 790);
  // (the radio stands against the back wall at 2: the clock's spot, 3, is the one Bloombot can walk up to)
  await walkTo(page, 3, 2, 3, 1);
  await keysNow();
  await wait(900);
  a = await aim();
  check(JSON.stringify(a.slot?.slice(0, 3)) === JSON.stringify([3, 0, 'n']) && a.slot?.[3] === true, `on keys, the clock's hologram is on the wall Bloombot faces, at the spot it came from (${JSON.stringify(a.slot)})`);
  await press(page, await keyOf(page, 'rotate'));
  await wait(900);
  a = await aim();
  t = await tip();
  check(a.slot?.[3] === false && /R/.test(t) && /higher/.test(t), `R moves it to the low spot (${JSON.stringify(a.slot)}): "${t}"`);
  await press(page, await keyOf(page, 'rotate'));
  await wait(900);
  check((await aim()).slot?.[3] === true, 'R again, back to the high spot');
  await shot(page, '2-keys-facing.png');
  await idle();
  await press(page, 'Space');
  await wait(1200);
  check(JSON.stringify(await hung()) === JSON.stringify(['wallclock 3,0 n high']), `Space hangs it there (${await hung()})`);
  // walking with empty hands, facing it: E picks it up
  await letGo();
  const walked = await walkTo(page, 3, 0, 3, -1);
  await keysNow();
  await wait(900);
  const pr = await prompt(page);
  check(/Pick up the clock|Pick up the wall clock/i.test(pr), `walking, facing it, the prompt offers to pick it up: "${pr}" (${walked}; ${await diag()})`);
  await idle();
  await press(page, await keyOf(page, 'interact'));
  await wait(1200);
  check((await inHand()) === 'decor:wallclock' && (await hung()).length === 0, `E picks it up (in hand: ${await inHand()})`);
  await walkTo(page, 1, 3, 0, 3);
  await keysNow();
  await wait(900);
  await idle();
  await press(page, 'Space');
  await wait(1200);
  check(JSON.stringify(await hung()) === JSON.stringify(['wallclock 0,3 w high']), `and Space hangs it on the west wall it now faces (${await hung()})`);
  // Remove in hand, facing it on keys: Space takes it down, out of the save and off the wall
  const keysKey = await keyOfPiece('wallclock');
  check(!!keysKey && JSON.stringify(await pieceLeft(keysKey)) === JSON.stringify({ saved: true, drawn: true }), `the clock is in the save and drawn (${keysKey})`);
  await page.evaluate(() => window.solarbloom.selectTool('remove'));
  await keysNow();
  await wait(900);
  const keysRm = await prompt(page);
  check(/Take down the wall clock/i.test(keysRm), `with Remove, facing the clock on keys, the prompt says "Take down": "${keysRm}"`);
  await idle();
  await press(page, 'Space');
  await wait(1200);
  const keysGone = await pieceLeft(keysKey);
  check((await hung()).length === 0 && !keysGone.saved && !keysGone.drawn, `Space takes it down: gone from the save and the wall (${JSON.stringify(keysGone)}, hung: ${await hung()})`);
  // back up where it was, for the pad (the way the game hangs it)
  await page.evaluate(() => window.solarbloom.selectTool('decor:wallclock'));
  await keysNow();
  await wait(900);
  await idle();
  await press(page, 'Space');
  await wait(1200);
  check(JSON.stringify(await hung()) === JSON.stringify(['wallclock 0,3 w high']), `Space hangs it on the west wall again (${await hung()})`);
  // facing the low front wall: nothing to hang on
  await walkTo(page, 3, 5, 3, 6);
  await keysNow();
  await wait(900);
  t = await tip();
  check(/Aim at a wall/.test(t), `facing the low front wall: "${t}"`);

  // ── a pad ──
  await page.evaluate(() => {
    const pad = { id: 'virtual pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = pad;
  });
  const button = async (i) => {
    await idle();
    const f0 = await page.evaluate((i) => { Object.assign(window.__pad.buttons[i], { pressed: true, value: 1 }); return window.solarbloom.frameNo; }, i);
    await page.waitForFunction((f0) => window.solarbloom.frameNo >= f0 + 2, f0, { timeout: 60_000, polling: 50 });
    await page.evaluate((i) => Object.assign(window.__pad.buttons[i], { pressed: false, value: 0 }), i);
    await wait(700);
  };
  await letGo();
  const atWest = await walkTo(page, 0, 3, -1, 3);
  await page.evaluate(() => { window.solarbloom.bot.lastInput = 'pad'; window.solarbloom.pointer.inside = false; });
  await wait(900);
  const padPr = await prompt(page);
  check(/Pick up/.test(padPr), `on a pad, facing the clock, the prompt offers to pick it up: "${padPr}" (${atWest}; ${await diag()})`);
  await button(0); // A: interact
  check((await inHand()) === 'decor:wallclock' && (await hung()).length === 0, `A picks it up (in hand: ${await inHand()})`);
  await walkTo(page, 3, 2, 3, 1);
  await page.evaluate(() => { window.solarbloom.bot.lastInput = 'pad'; window.solarbloom.pointer.inside = false; });
  await wait(900);
  a = await aim();
  check(JSON.stringify(a.slot?.slice(0, 3)) === JSON.stringify([3, 0, 'n']), `the hologram is on the back wall Bloombot faces (${JSON.stringify(a.slot)})`);
  const high0 = a.slot?.[3];
  await button(5); // RB
  a = await aim();
  t = await tip();
  check(a.slot?.[3] === !high0 && /RB|R1/.test(t), `RB moves it ${high0 ? 'down' : 'up'} (${JSON.stringify(a.slot)}): "${t}"`);
  // the Higher line's two buttons (LB and RB) sit side by side inside its chip, neither hanging out of it
  const chip = await page.evaluate(() => {
    const sub = document.querySelector('#prompt .pr-sub');
    const g = sub?.querySelectorAll('.pr-glyph svg');
    if (!sub || !g) return undefined;
    const box = (e) => {
      const r = e.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    return { sub: box(sub), glyphs: [...g].map(box) };
  });
  const inChip = (q) => q.t >= chip.sub.t - 1 && q.b <= chip.sub.b + 1 && q.l >= chip.sub.l - 1 && q.r <= chip.sub.r + 1;
  check(
    !!chip && chip.glyphs.length === 2 && Math.abs(chip.glyphs[0].t - chip.glyphs[1].t) < 2 && chip.glyphs[1].l >= chip.glyphs[0].r - 1 && chip.glyphs.every(inChip),
    `the Higher line's LB and RB sit side by side inside its chip (${JSON.stringify(chip?.glyphs.map((q) => [Math.round(q.l), Math.round(q.t)]))} in ${JSON.stringify(chip && [Math.round(chip.sub.l), Math.round(chip.sub.t), Math.round(chip.sub.r), Math.round(chip.sub.b)])})`,
  );
  await shot(page, '3-pad-facing.png');
  await button(0); // A: place
  check(JSON.stringify(await hung()) === JSON.stringify([`wallclock 3,0 n ${!high0 ? 'high' : 'low'}`]), `A hangs it there (${await hung()})`);
  // Remove in hand, facing it on a pad: A takes it down, out of the save and off the wall
  const padKey = await keyOfPiece('wallclock');
  await page.evaluate(() => window.solarbloom.selectTool('remove'));
  await page.evaluate(() => { window.solarbloom.bot.lastInput = 'pad'; window.solarbloom.pointer.inside = false; });
  await wait(900);
  const padRm = await prompt(page);
  check(/Take down the wall clock/i.test(padRm), `with Remove, facing the clock on a pad, the prompt says "Take down": "${padRm}"`);
  await button(0); // A: Remove's action
  await wait(500);
  const padGone = await pieceLeft(padKey);
  check(!!padKey && (await hung()).length === 0 && !padGone.saved && !padGone.drawn, `A takes it down: gone from the save and the wall (${padKey}: ${JSON.stringify(padGone)}, hung: ${await hung()})`);
  await page.evaluate(() => { navigator.getGamepads = () => []; window.solarbloom.bot.lastInput = 'keys'; });
  await letGo();

  // ── the Home: an inner wall, with the mouse ──
  await page.evaluate(() => window.solarbloom.selectTool('pulse'));
  await wait(600);
  await grow(page, 4);
  const inner = await page.evaluate(() => {
    const g = window.solarbloom;
    const r = g.cozy.wallRoom();
    const reach = g.sim.house.reach();
    // a free stretch of inner wall facing south (past the first row, a north-side wall is an inner one), its
    // square and the one in front of it reachable
    for (let z = 1; z < r.room - 1; z++)
      for (let x = 0; x < r.room; x++) {
        const s = { roofId: 'house', x, z, side: 'n', high: false };
        if (g.cozy.canHang('picture', s) === undefined && reach.has(`${x},${z}`) && reach.has(`${x},${z + 1}`)) return { x, z };
      }
    return null;
  });
  check(!!inner, `the Home has a free stretch of inner wall to hang on (${JSON.stringify(inner)})`);
  if (inner) {
    await walkTo(page, inner.x, inner.z + 1, inner.x, inner.z);
    await page.evaluate(() => window.solarbloom.selectTool('decor:picture'));
    await wait(1800);
    await pointAtWall(inner.x, inner.z, 'n', 1.15);
    a = await aim();
    t = await tip();
    check(JSON.stringify(a.slot) === JSON.stringify([inner.x, inner.z, 'n', false]) && /to hang it/.test(t), `the mouse aims at the inner wall (${JSON.stringify(a.slot)}): "${t}"`);
    pr0 = await prompt(page);
    check(/Hang the Framed picture/.test(pr0) && !/Move/.test(pr0), `on the inner wall the prompt hangs the picture, not the furniture on the floor behind: "${pr0}"`);
    await shot(page, '4-home-inner-wall.png');
    await click();
    check((await hung()).includes(`picture ${inner.x},${inner.z} n low`), `a click hangs the picture on the inner wall (${await hung()})`);
  }
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.error(e);
  failures.push(String(e));
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
