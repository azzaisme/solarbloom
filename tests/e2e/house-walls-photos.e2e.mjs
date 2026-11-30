// #857 (epic #843): a photo from Photo Mode in a frame on the wall, in the real game.
//  - two pictures taken in Photo Mode and saved to the album (the real photo key, shutter and Save);
//  - a photo frame aimed at a wall with the mouse: the prompt says a photo is chosen; E (a click) opens the picker
//    with the album's pictures; choosing one hangs the frame showing it, its small copy kept in the save;
//  - the keys work the picker (arrows, Enter); Back hangs nothing; "No photo" hangs the frame with its painting;
//  - a pad works it too: A opens it facing a wall, the d-pad and A choose, B goes back;
//  - after a real reload the frames show the same photos;
//  - twelve photo frames at most: aimed at a thirteenth spot, the prompt says why and nothing opens;
//  - the save stays under its size limit with twelve frames filled.
// Screenshots go to SHOTS_DIR (default docs/review/857). Run after `vite build`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame, waitForGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/857';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4265);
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
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('solarbloom.photos'); q.onsuccess = q.onerror = q.onblocked = () => r(); }));
  await wait(2000);
  await page.evaluate(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'photoframe', 'picture'])].sort();
  });
  const hideCard = () => page.addStyleTag({ content: '#obj, #res { display: none !important; }' });
  await hideCard();
  await grow(page, 2);
  const R = await page.evaluate(() => window.solarbloom.sim.house.room());
  await walkTo(page, 4, 4, 4, 3);

  // ── two pictures in Photo Mode, saved to the album ──
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('KeyP');
    await page.waitForSelector('#photoBar.on');
    await wait(800);
    await page.keyboard.press('Space');
    await page.waitForSelector('#photoShot.on', { timeout: 180_000 });
    await page.locator('[data-shot="keep"]').click();
    await page.waitForSelector('#photoShot:not(.on)', { state: 'attached' });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.solarbloom.photo.active);
    await wait(800);
    if (i === 0) await page.evaluate(() => window.solarbloom.camera.turnTo(90, true));
  }
  const album = await page.evaluate(() => window.solarbloom.photoAlbum.best.map((p) => p.id));
  check(album.length === 2, `two pictures saved in the album (${album.length})`);

  // ── helpers ──
  const tip = () => page.evaluate(() => document.getElementById('tip')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  const frames = () => page.evaluate(() => window.solarbloom.cozy.wallPieces().filter((p) => p.kind === 'photoframe').map((p) => ({ at: `${p.x},${p.z} ${p.side}`, key: p.key, photo: p.photo ?? null })));
  const pickerOn = () => page.evaluate(() => document.getElementById('wallPhoto')?.classList.contains('on') ?? false);
  /** The picker's first photo is in focus, its ring showing (so a player on keys or a pad sees where they are). */
  const firstInFocus = () =>
    page.evaluate(() => {
      const a = document.activeElement;
      return !!a && a === document.querySelector('#wallPhoto .wp-grid button') && a.matches(':focus-visible');
    });
  /** What a hung frame draws: its photo's small copy (loaded onto its material), never the frame's own painting. */
  const framePic = (key, photoId) =>
    page.evaluate(
      ([key, photoId]) => {
        const g = window.solarbloom;
        const want = g.cozy.photo(photoId);
        const pics = g.houseInside.picsOn(key);
        const photo = pics.find((p) => p.img === want);
        return { photo: !!want && !!photo, loaded: !!photo?.loaded, painting: pics.some((p) => !p.img.startsWith('data:')), pics: pics.map((p) => p.img.slice(0, 22)) };
      },
      [key, photoId],
    );
  /** A close look at a hung frame: the camera as close and as level as the player can bring it, facing its wall, and
   *  the frame cut out of that view at full size; beside it, the photo it came from. */
  /**
   * A close look at a hung frame: the tool put down (no aim lines, no tooltip), Bloombot a square off the wall facing
   * it (`stand`: [x, z], or the free square nearest it), the camera in as close as it goes and level; a crop round the frame, and the photo
   * it came from beside it. Then back to `back` with the frame in hand again.
   */
  const closeOnFrame = async (key, stand, back, name, photoData) => {
    await page.evaluate(() => window.solarbloom.selectTool('inspect'));
    await page.mouse.move(5, 5);
    await page.evaluate(() => (window.solarbloom.pointer.inside = false));
    // the free square nearest the wall in front of the frame
    const spot = await page.evaluate(([x, z]) => {
      const reach = window.solarbloom.sim.house.reach();
      for (let d = 0; d < 4; d++) for (const dx of [0, -1, 1]) if (reach.has(`${x + dx},${z + d}`)) return [x + dx, z + d];
      return [x, z];
    }, stand);
    await walkTo(page, spot[0], spot[1], spot[0], spot[1] - 1);
    const zoom = await page.evaluate(() => window.solarbloom.camera.zoomTarget);
    await page.evaluate(() => {
      const c = window.solarbloom.camera;
      c.turnTo(0, true);
      c.zoomTo(99);
      c.pitchBy(-90);
    });
    await wait(2500);
    const at = await page.evaluate((key) => {
      const g = window.solarbloom;
      const b = g.houseInside.hungBox(key);
      if (!b) return undefined;
      const V = g.camera.cam.entity.getPosition().constructor;
      const p = g.camera.cam.worldToScreen(new V((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2));
      return { x: p.x, y: p.y, w: innerWidth, h: innerHeight, tip: getComputedStyle(document.getElementById('tip')).display };
    }, key);
    if (at) {
      const cw = 520;
      const ch = 380;
      await page.screenshot({ path: `${dir}/${name}.png`, clip: { x: Math.max(0, Math.min(at.w - cw, at.x - cw / 2)), y: Math.max(0, Math.min(at.h - ch, at.y - ch / 2)), width: cw, height: ch } });
    }
    if (photoData) writeFileSync(`${dir}/${name}-the-photo.jpg`, Buffer.from(photoData.split(',')[1], 'base64'));
    await page.evaluate((z) => {
      const c = window.solarbloom.camera;
      c.zoomTo(z);
      c.pitchBy(90);
    }, zoom);
    await walkTo(page, ...back);
    await page.evaluate(() => window.solarbloom.selectTool('decor:photoframe'));
    await wait(1800);
    return at && at.tip === 'none' ? at : undefined;
  };
  const idle = () => page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, { timeout: 60_000, polling: 100 });
  const pointAtWall = async (x, z, side, y) => {
    const s = await page.evaluate(([x, z, side, y]) => {
      const g = window.solarbloom;
      const p = g.wallPoint({ roofId: 'house', x, z, side, high: false });
      const v = g.camera.entity.getPosition().clone();
      v.set(p[0], g.houseInside.floorY() + y, p[2]);
      const s = g.camera.toScreen(v);
      return { x: s.x, y: s.y };
    }, [x, z, side, y]);
    await page.mouse.move(s.x - 8, s.y - 8);
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await wait(900);
  };
  const click = async () => {
    await idle();
    await page.mouse.down();
    await page.mouse.up();
    await wait(1200);
  };

  // ── the mouse: aim, E opens the picker, a photo is chosen ──
  await page.evaluate(() => window.solarbloom.selectTool('decor:photoframe'));
  await wait(1800);
  await pointAtWall(4, 0, 'n', 1.15);
  let t = await tip();
  check(/to hang it and choose its photo/.test(t), `the prompt says a photo is chosen: "${t}"`);
  await click();
  check(await pickerOn(), 'pressing E opens the photo picker');
  check(await firstInFocus(), 'its first photo is in focus, the ring showing');
  const behind = await page.evaluate(() => ({ tip: getComputedStyle(document.getElementById('tip')).display, prompt: document.getElementById('prompt').hidden }));
  check(behind.tip === 'none' && behind.prompt, `nothing shows behind it: no tooltip, no prompt (${JSON.stringify(behind)})`);
  const thumbs = await page.locator('#wallPhoto .wp-grid button').count();
  check(thumbs === 2, `it shows the album's two pictures (${thumbs})`);
  await shot(page, '1-picker.png');
  await page.locator('#wallPhoto .wp-grid button').first().click();
  await page.waitForFunction(() => !document.getElementById('wallPhoto').classList.contains('on'));
  await wait(1500);
  let fs = await frames();
  const first = fs[0];
  check(fs.length === 1 && first.photo === album[0] && first.at === '4,0 n', `choosing the first hangs the frame with it (${JSON.stringify(fs)})`);
  const copy = await page.evaluate((id) => window.solarbloom.cozy.photo(id), first?.photo);
  check(!!copy && /^data:image\/jpeg;base64,/.test(copy) && copy.length <= 16000, `its small copy is in the save: a JPEG, ${copy?.length} characters`);
  const side = await page.evaluate((d) => new Promise((r) => { const i = new Image(); i.onload = () => r(Math.max(i.width, i.height)); i.onerror = () => r(-1); i.src = d; }), copy);
  check(side > 0 && side <= 160, `no bigger than 160 px along its longest side (${side})`);
  await page.evaluate(() => window.solarbloom.camera.turnTo(0, true));
  await wait(2000);
  await shot(page, '2-photo-on-the-wall.png');
  // the frame shows that photo itself (its small copy, loaded), not the frame's own painting
  let fp = await page.waitForFunction(([key, id]) => window.solarbloom.houseInside.picsOn(key).some((p) => p.loaded && p.img === window.solarbloom.cozy.photo(id)), [first?.key, first?.photo], { timeout: 30_000, polling: 250 }).then(() => framePic(first?.key, first?.photo), () => framePic(first?.key, first?.photo));
  check(fp.photo && fp.loaded && !fp.painting, `the frame shows the chosen photo, loaded, and not its painting (${JSON.stringify(fp)})`);
  check(!!(await closeOnFrame(first?.key, [4, 1], [4, 4, 4, 3], '2b-frame-close', copy)), 'a close look at the frame, beside the photo it came from, with no tooltip or aim lines over it');

  // ── the keys: arrows and Enter pick the second picture ──
  await pointAtWall(0, 4, 'w', 1.15);
  await click();
  check(await pickerOn(), 'the picker opens for a frame on the west wall');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.getElementById('wallPhoto').classList.contains('on'));
  await wait(1200);
  fs = await frames();
  check(fs.some((f) => f.at === '0,4 w' && f.photo === album[1]), `the arrow and Enter hang it with the second picture (${JSON.stringify(fs)})`);

  // Back hangs nothing; "No photo" hangs it with its painting (on the back wall where a frame may go: the pointer
  // picks the stretch of wall, R or the wheel the height, so low)
  const spot = await page.evaluate(() => {
    const c = window.solarbloom.cozy;
    for (const x of [5, 3, 1, 7]) {
      const s = { roofId: 'house', x, z: 0, side: 'n', high: false };
      if (!c.canHang('photoframe', s)) return x;
    }
    return -1;
  });
  check(spot >= 0, `a free spot low on the back wall (${spot},0)`);
  await pointAtWall(spot, 0, 'n', 1.15);
  t = await tip();
  await click();
  check(await pickerOn(), `the picker opens again (aimed: "${t}")`);
  await page.keyboard.press('Escape');
  await wait(800);
  check(!(await pickerOn()) && (await frames()).length === 2, 'Esc goes back and hangs nothing');
  await click();
  check(await pickerOn(), 'and once more');
  if (await pickerOn()) await page.locator('#wallPhoto [data-wp="none"]').click();
  await wait(1200);
  fs = await frames();
  check(fs.length === 3 && fs.some((f) => f.photo === null), `"No photo" hangs a frame with its painting (${JSON.stringify(fs)})`);
  await shot(page, '3-three-frames.png');

  // ── a pad: facing a wall, A opens the picker; the d-pad and A choose; B goes back and hangs nothing ──
  await page.evaluate(() => {
    const pad = { id: 'virtual pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = pad;
  });
  const button = async (i) => {
    await idle();
    const f0 = await page.evaluate((i) => {
      Object.assign(window.__pad.buttons[i], { pressed: true, value: 1 });
      return window.solarbloom.frameNo;
    }, i);
    await page.waitForFunction((f0) => window.solarbloom.frameNo >= f0 + 2, f0, { timeout: 60_000, polling: 50 });
    await page.evaluate((i) => Object.assign(window.__pad.buttons[i], { pressed: false, value: 0 }), i);
    await wait(700);
  };
  const padMode = () => page.evaluate(() => { window.solarbloom.bot.lastInput = 'pad'; window.solarbloom.pointer.inside = false; });
  /** Bloombot walks to each square in turn and faces the wall beside it ([x, z, face x, face z]); the first spot
   *  aimed at where a frame may go. */
  const faceFreeWall = async (spots) => {
    for (const [x, z, fx, fz] of spots) {
      if (!(await walkTo(page, x, z, fx, fz))) continue;
      await padMode();
      await wait(900);
      const a = await page.evaluate(() => {
        const g = window.solarbloom;
        const s = g.wallAim()?.slot;
        return s && !g.cozy.canHang('photoframe', s) ? `${s.x},${s.z} ${s.side}` : '';
      });
      if (a) return a;
    }
    return '';
  };
  // the back wall (z 0), then the east wall (x 7 in the Cottage)
  const SPOTS = [5, 1, 7, 3].map((x) => [x, 1, x, 0]).concat([3, 4, 2, 5].map((z) => [6, z, 7, z]));
  const padAt = await faceFreeWall(SPOTS);
  check(!!padAt, `on a pad, Bloombot faces a free stretch of wall (${padAt || 'none found'})`);
  await button(0); // A
  check(await pickerOn(), 'A opens the photo picker');
  check(await firstInFocus(), 'on a pad too, its first photo is in focus with the ring showing');
  await shot(page, '3-pad-picker.png');
  await button(15); // d-pad right: the second picture
  await button(0); // A: choose it
  await page.waitForFunction(() => !document.getElementById('wallPhoto').classList.contains('on'));
  await wait(1200);
  fs = await frames();
  check(fs.length === 4 && fs.some((f) => f.at === padAt && f.photo === album[1]), `the d-pad and A hang it with the second picture (${JSON.stringify(fs)})`);
  const padAt2 = await faceFreeWall(SPOTS);
  check(!!padAt2, `Bloombot faces another free stretch of wall (${padAt2 || 'none found'})`);
  if (padAt2) {
    await button(0); // A
    check(await pickerOn(), `A opens the picker again (at ${padAt2})`);
    await button(1); // B
    check(!(await pickerOn()) && (await frames()).length === 4, 'B goes back and hangs nothing');
  }
  await page.evaluate(() => { navigator.getGamepads = () => []; window.solarbloom.bot.lastInput = 'keys'; });

  // ── a real reload: the same photos in the same frames ──
  const before = JSON.stringify(await frames());
  await page.evaluate(() => window.solarbloom.saveNow());
  await page.goto(`http://localhost:${PORT}/?slot=1&gfx=low`);
  await waitForGame(page);
  await hideCard();
  await wait(4000);
  const after = await frames();
  check(JSON.stringify(after) === before, `after a reload the frames show the same photos (${JSON.stringify(after)})`);
  const shown = await page.evaluate(() => window.solarbloom.houseInside.hungNow().filter((h) => h.shown).length);
  check(shown >= 1, `and they are drawn (${shown} in sight)`);
  // after the reload the first frame still shows its photo, not the painting
  const firstAfter = after.find((f) => f.key === first?.key);
  fp = await page.waitForFunction(([key, id]) => window.solarbloom.houseInside.picsOn(key).some((p) => p.loaded && p.img === window.solarbloom.cozy.photo(id)), [firstAfter?.key, firstAfter?.photo], { timeout: 30_000, polling: 250 }).then(() => framePic(firstAfter?.key, firstAfter?.photo), () => framePic(firstAfter?.key, firstAfter?.photo));
  check(!!firstAfter && fp.photo && fp.loaded && !fp.painting, `after the reload the frame still shows that photo, loaded (${JSON.stringify(fp)})`);
  await page.evaluate(() => window.solarbloom.camera.turnTo(0, true));
  await wait(2000);
  await shot(page, '4-after-reload.png');

  // ── twelve frames at most ──
  const filled = await page.evaluate(() => {
    const g = window.solarbloom;
    const c = g.cozy;
    const R = g.sim.house.room();
    const data = c.photo(c.wallPieces().find((p) => p.photo)?.photo);
    let i = 0;
    for (const high of [false, true]) for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 'w']) {
      if (c.photoFrames() >= 12) break;
      if (c.hang('photoframe', { roofId: 'house', x, z, side, high }, { id: `fill-${i}`, data }) === undefined) i++;
    }
    return { frames: c.photoFrames(), save: g.saver.serialize(g.sim.state).length };
  });
  check(filled.frames === 12, `twelve photo frames hang (${filled.frames})`);
  check(filled.save < 1_000_000, `with all twelve filled the save is ${Math.round(filled.save / 1024)} KB, under its 1 MB limit`);
  await walkTo(page, 4, 4, 4, 3);
  await page.evaluate(() => window.solarbloom.selectTool('decor:photoframe'));
  await wait(1800);
  // a spot still free for another piece
  const free = await page.evaluate(() => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const [x, z, side] of [[3, 0, 'n'], [4, 0, 'n'], [0, 4, 'w'], [0, 3, 'w']]) if (!/window|in the way|wall is kept/.test(c.canHang('photoframe', { roofId: 'house', x, z, side, high: true }) ?? '')) return [x, z, side];
    return null;
  });
  if (free) {
    await pointAtWall(free[0], free[1], free[2], 1.85);
    t = await tip();
    check(/12 photo frames hang already: take one down first/.test(t), `aimed at a thirteenth spot, the prompt says why: "${t}"`);
    await click();
    check(!(await pickerOn()) && (await page.evaluate(() => window.solarbloom.cozy.photoFrames())) === 12, 'and pressing E opens nothing, hangs nothing');
    await shot(page, '5-thirteenth-refused.png');
  } else check(false, 'a spot for a thirteenth frame');
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  void R;
} catch (e) {
  console.error(e);
  failures.push(String(e));
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
