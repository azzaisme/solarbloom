// #855 (epic #843): wall pieces keep clear, and never float, in the real game, at all four levels of the house.
//  - at each level a picture hangs on every face of every tall wall (outer and inner); the camera turns all the way
//    round Bloombot in the middle of the room;
//  - a piece is drawn only while its wall stands as tall as it (an inner wall sunk for the camera takes its pieces
//    down with it: they never hang in the air), and every piece is in sight, on screen, from some turn of the camera;
//  - the game refuses a piece across a window, the door's low wall or another piece, with the reason;
//  - a piece of furniture moved in front of a window (the radio) hides it: the curtains on it move to another window;
//    moved away again, the picture hung where the window was moves along the wall;
//  - a tall piece of furniture can't be moved in front of a piece on the wall: the reason says to take it down.
// Screenshots go to SHOTS_DIR (default docs/review/855). Run after `vite build`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer, preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/855';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4263);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
// the game's own windows (core/WallDecor windowsOn), to know where each level's windows stand: they move with the room
// and with the furniture against the wall
const source = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { windowsOn } = await source.ssrLoadModule('/src/core/WallDecor.ts');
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
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'picture', 'curtains', 'pennant'])].sort();
  });
  await wait(1500);

  /** Takes every piece down, then hangs a picture low on one free stretch of each face of every tall wall. */
  const hangEveryFace = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const c = g.cozy;
      for (const p of c.wallPieces()) c.takeDown(p.key);
      const R = g.sim.house.room();
      const faces = new Map();
      for (let z = 0; z < R; z++)
        for (let x = 0; x < R; x++)
          for (const side of ['n', 'e', 's', 'w']) {
            const line = side === 'n' ? z : side === 's' ? z + 1 : side === 'w' ? x : x + 1;
            const along = side === 'n' || side === 's' ? x : z;
            // one per face, per stretch of it between doorways or corners (an inner wall's stretches sink apart)
            const stretch = g.houseInside.wallsNow().findIndex(({ line: [x0, z0, x1, z1] }) => (side === 'n' || side === 's' ? z0 === line && z1 === line && along + 0.5 > x0 && along + 0.5 < x1 : x0 === line && x1 === line && along + 0.5 > z0 && along + 0.5 < z1));
            const fk = `${side}${line}|${stretch}`;
            if (faces.has(fk)) continue;
            const s = { roofId: 'house', x, z, side, high: false };
            if (c.canHang('picture', s) === undefined && c.hang('picture', s) === undefined) faces.set(fk, `${x},${z} ${side}`);
          }
      return [...faces.values()];
    });

  /**
   * Turns the camera to `yaw` round Bloombot and reads each piece: drawn or not, its middle on screen, and whether
   * its wall stands as tall as the piece there now.
   */
  const lookFrom = (yaw) =>
    page.evaluate(async (yaw) => {
      const g = window.solarbloom;
      g.camera.turnTo(yaw, true);
      await new Promise((r) => setTimeout(r, 2200));
      const shown = Object.fromEntries(g.houseInside.hungNow().map((h) => [h.key, h.shown]));
      const floor = g.houseInside.floorY();
      return g.cozy.wallPieces().map((p) => {
        const line = p.side === 'n' ? p.z : p.side === 's' ? p.z + 1 : p.side === 'w' ? p.x : p.x + 1;
        const along = (p.side === 'n' || p.side === 's' ? p.x : p.z) + 0.5;
        const top = (p.high ? 1.68 : 1.15) + 0.24;
        const wallUp = g.houseInside.wallHeightAt(p.side, line, along) >= top - 0.01;
        const w = g.wallPoint(p, p.kind);
        const v = g.camera.entity.getPosition().clone();
        v.set(w[0], w[1], w[2]);
        const sc = g.camera.toScreen(v);
        const cam = g.camera.entity.getPosition();
        // seen from the room's side of the wall (its face looks toward the camera)
        const nx = p.side === 'w' ? 1 : p.side === 'e' ? -1 : 0;
        const nz = p.side === 'n' ? 1 : p.side === 's' ? -1 : 0;
        const facing = (cam.x - w[0]) * nx + (cam.z - w[2]) * nz > 0;
        const onScreen = sc.z > 0 && sc.x > 20 && sc.x < innerWidth - 20 && sc.y > 20 && sc.y < innerHeight - 20;
        return { key: p.key, at: `${p.x},${p.z} ${p.side}`, shown: !!shown[p.key], wallUp, seen: !!shown[p.key] && onScreen && facing };
      });
    }, yaw);

  for (const level of [1, 2, 3, 4]) {
    await grow(page, level);
    const R = await page.evaluate(() => window.solarbloom.sim.house.room());
    await walkTo(page, Math.floor(R / 2), Math.floor(R / 2), Math.floor(R / 2), Math.floor(R / 2) - 1);
    const faces = await hangEveryFace();
    check(faces.length >= 3, `level ${level}: a picture on every face of every tall wall (${faces.length}: ${faces.join(' · ')})`);
    const seenAt = new Map();
    let floating = [];
    for (const yaw of [0, 90, 180, 270]) {
      const ps = await lookFrom(yaw);
      for (const p of ps) {
        if (p.seen && !seenAt.has(p.at)) seenAt.set(p.at, yaw);
        if (p.shown && !p.wallUp) floating.push(`${p.at} @${yaw}`);
      }
      if (level >= 3) await shot(page, `${level}-yaw-${yaw}.png`);
    }
    check(floating.length === 0, `level ${level}: no picture is drawn where its wall has sunk below it${floating.length ? ': ' + floating.join(', ') : ''}`);
    // a piece the middle of the room can't take in (another room's wall, off screen from here): Bloombot walks into
    // that room, up to the piece, and the camera turns round again, as a player would
    const walkedTo = [];
    for (const f of faces.filter((f) => !seenAt.has(f))) {
      const [xz, side] = f.split(' ');
      const [x, z] = xz.split(',').map(Number);
      const spot = await page.evaluate(([x, z]) => {
        const reach = window.solarbloom.sim.house.reach();
        let best;
        for (const k of reach) {
          const [ax, az] = k.split(',').map(Number);
          const d = Math.abs(ax - x) + Math.abs(az - z);
          if (!best || d < best.d) best = { x: ax, z: az, d };
        }
        return best;
      }, [x, z]);
      if (!spot) continue;
      const [fx, fz] = side === 'n' ? [spot.x, spot.z - 1] : side === 's' ? [spot.x, spot.z + 1] : side === 'w' ? [spot.x - 1, spot.z] : [spot.x + 1, spot.z];
      await walkTo(page, spot.x, spot.z, fx, fz);
      walkedTo.push(`${f} from ${spot.x},${spot.z}`);
      for (const yaw of [0, 90, 180, 270]) {
        const ps = await lookFrom(yaw);
        for (const p of ps) {
          if (p.seen && !seenAt.has(p.at)) seenAt.set(p.at, yaw);
          if (p.shown && !p.wallUp) floating.push(`${p.at} @${yaw} from ${spot.x},${spot.z}`);
        }
        if (seenAt.has(f)) break;
      }
    }
    if (walkedTo.length) console.log(`  (level ${level}: walked up to ${walkedTo.join('; ')})`);
    if (walkedTo.length) check(floating.length === 0, `level ${level}: walking room to room, still no picture drawn where its wall has sunk${floating.length ? ': ' + floating.join(', ') : ''}`);
    const unseen = faces.filter((f) => !seenAt.has(f));
    check(unseen.length === 0, `level ${level}: every picture comes into sight from some turn of the camera${unseen.length ? ` (never seen: ${unseen.join(', ')})` : ''}`);
    // the rules, through the game: a window, the low front wall, another piece
    // every window of the room (the back wall's, and from the Cottage on the side walls'): a pennant on its square
    const room = await page.evaluate(() => window.solarbloom.cozy.wallRoom());
    const wins = [
      ...windowsOn(room, 'n', 0).map((w) => [Math.floor(w), 0, 'n']),
      ...windowsOn(room, 'w', 0).map((w) => [0, Math.floor(w), 'w']),
      ...windowsOn(room, 'e', R).map((w) => [R - 1, Math.floor(w), 'e']),
    ];
    const why = await page.evaluate(([R, wins]) => {
      const c = window.solarbloom.cozy;
      const s = (x, z, side) => ({ roofId: 'house', x, z, side, high: false });
      const taken = c.wallPieces()[0];
      return {
        windows: wins.map(([x, z, side]) => `${x},${z} ${side}: ${c.canHang('pennant', s(x, z, side))}`),
        front: c.canHang('pennant', s(2, R - 1, 's')),
        taken: c.canHang('pennant', { roofId: 'house', x: taken.x, z: taken.z, side: taken.side, high: false }),
      };
    }, [R, wins]);
    check(wins.length >= (level === 1 ? 2 : 3) && why.windows.every((w) => /window is in the way/.test(w)), `level ${level}: not across any of its ${wins.length} windows (${why.windows.join(' · ')})`);
    check(/kept low/.test(why.front ?? ''), `level ${level}: not on the low front wall by the door ("${why.front}")`);
    check(/is in the way/.test(why.taken ?? ''), `level ${level}: not over another piece ("${why.taken}")`);
    // windows by level: every window, never a picture across it
    const across = await page.evaluate(() => {
      const c = window.solarbloom.cozy;
      return c.wallPieces().filter((p) => /window/.test(c.canHang('picture', { ...p, roofId: 'house' }) ?? '') ).map((p) => p.key);
    });
    check(across.length === 0, `level ${level}: no picture hangs across a window (${across.join(', ')})`);

    if (level === 1) {
      // ── furniture moved in front of a window: the curtains go to another; moved away, the picture there moves ──
      const moved = await page.evaluate(async () => {
        const g = window.solarbloom;
        const c = g.cozy;
        for (const p of c.wallPieces()) c.takeDown(p.key);
        const out = {};
        out.hungCurtains = c.hang('curtains', { roofId: 'house', x: 1, z: 0, side: 'n', high: false }) ?? 'hung';
        const radio = () => g.sim.house.furniture().find((f) => f.id === 'radio');
        const home = { x: radio().x, z: radio().z, rot: radio().rot };
        out.move1 = g.sim.house.move('radio', 1, 0, radio().rot) ?? 'moved';
        await new Promise((r) => setTimeout(r, 600));
        out.after1 = c.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side}`);
        out.hungPicture = c.hang('picture', { roofId: 'house', x: 1, z: 0, side: 'n', high: false }) ?? 'hung';
        out.move2 = g.sim.house.move('radio', 2, 0, radio().rot) ?? 'moved';
        await new Promise((r) => setTimeout(r, 600));
        out.after2 = c.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side}`);
        // (the radio goes back where it stood: it hides a window wherever it stands against the back wall)
        if (radio().x !== home.x || radio().z !== home.z) out.back = g.sim.house.move('radio', home.x, home.z, home.rot) ?? 'moved back';
        return out;
      });
      check(moved.move1 === 'moved' && JSON.stringify(moved.after1) === JSON.stringify(['curtains 4,0 n']), `the radio moved in front of the first window: its curtains go to the other window (${JSON.stringify(moved)})`);
      check(moved.move2 === 'moved' && !moved.after2.includes('picture 1,0 n') && moved.after2.some((s) => s.startsWith('picture')), `the radio moved away again: the picture where the window is now moves along the wall (${moved.after2.join(', ')})`);
      await page.evaluate(() => window.solarbloom.camera.turnTo(0, true));
      await wait(1800);
      await shot(page, '1-after-furniture-moves.png');
    }
    if (level === 2) {
      // a tall piece of furniture (the shelf) can't go in front of a piece on the wall
      const refused = await page.evaluate(() => {
        const g = window.solarbloom;
        const c = g.cozy;
        for (const p of c.wallPieces()) c.takeDown(p.key);
        const shelf = g.sim.house.furniture().find((f) => f.id === 'shelf');
        // a picture on the east wall a little way along from the shelf, then the shelf moved in front of it
        for (let z = shelf.z + shelf.d; z <= g.sim.house.room() - shelf.d; z++) {
          const s = { roofId: 'house', x: shelf.x, z, side: 'e', high: false };
          if (c.hang('picture', s) !== undefined) continue;
          const to = { ...shelf, z };
          return { at: z, why: g.furnitureProblem('house', to) };
        }
        return null;
      });
      check(/framed picture on the wall is in the way: take it down first/.test(refused?.why ?? ''), `the shelf can't be moved in front of the picture: "${refused?.why}"`);
    }
  }
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.error(e);
  failures.push(String(e));
} finally {
  await browser.close();
  server.httpServer.close();
  await source.close();
}
console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
process.exit(failures.length ? 1 : 0);
