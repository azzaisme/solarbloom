// #856 (epic #843): the first wall pieces, in the real game.
//  - every piece for the walls is in the build menu, made at the workbench as the house grows, and hangs;
//  - curtains go up on every window of the house at every level (2, 5, 6 and 8 windows);
//  - string lights glow at night (brighter bulbs, real light) and only softly by day; the clock's hands keep time;
//  - review shots: in the Home, every wall dressed, each seen from two camera angles, by day and by night.
// Screenshots go to SHOTS_DIR (default docs/review/856). Run after `vite build`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { grow, shot as shotIn, wait, walkTo } from './lib/house.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.env.SHOTS_DIR ?? 'docs/review/856';
mkdirSync(dir, { recursive: true });
const PORT = Number(process.env.PORT ?? 4264);
const LONG = Number(process.env.E2E_TIMEOUT) || 240_000;
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [];
const shot = (page, file) => shotIn(page, dir, file);
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  if (!ok) failures.push(what);
};
const KINDS = ['picture', 'photoframe', 'wallshelf', 'pennant', 'mirror', 'curtains', 'hangingplant', 'wallclock', 'stringlights'];
const WINDOWS = { 1: 2, 2: 5, 3: 6, 4: 8 };

/** The light clock at a fraction of the day (0.4 morning, 0.83 night), and a moment for the light to follow. */
const daytime = async (page, f) => {
  await page.evaluate((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset += ((f - s.clock.dayFraction() + 1) % 1) * 2880;
  }, f);
  await wait(2500);
};

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(LONG);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // low graphics through the setting (not the URL), so the night shots can turn glow on as a player would
  await startGame(page, `http://localhost:${PORT}`, { settings: { gfx: 'low', hints: false, noVistas: true } });
  await wait(2000);
  await page.evaluate(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 999;
    // what the workbench asks for the wall pieces, in Bloombot's pack
    for (const [k, n] of Object.entries({ planks: 10, seeds: 10, scrap: 6, glassPane: 4, clay: 4, wire: 3 })) g.sim.inventory.add(k, n);
  });
  await wait(1500);

  /** What the workbench and the build menu say of each wall piece now. */
  const menu = () =>
    page.evaluate((kinds) => {
      const g = window.solarbloom;
      return Object.fromEntries(kinds.map((k) => [k, { made: g.sim.crafting.decorMade(k), why: g.sim.crafting.decorProblem(k) ?? '' }]));
    }, KINDS);

  for (const level of [1, 2, 3, 4]) {
    await grow(page, level);
    // the workbench learns the level's pieces: make each one it can (as the player would, at the workbench)
    const made = await page.evaluate((kinds) => {
      const g = window.solarbloom;
      const out = [];
      for (const k of kinds) if (!g.sim.crafting.decorMade(k) && !g.sim.crafting.decorProblem(k)) out.push([k, g.sim.crafting.makeDecor(k)]);
      return out;
    }, KINDS);
    const m = await menu();
    const want = { 1: ['picture', 'photoframe', 'wallshelf', 'pennant'], 2: ['mirror', 'curtains', 'hangingplant'], 3: ['wallclock', 'stringlights'], 4: [] }[level];
    check(want.every((k) => m[k].made), `level ${level}: the workbench makes ${want.join(', ') || 'nothing new for the walls'} (${JSON.stringify(made)})`);
    // curtains on every window
    const R = await page.evaluate(() => window.solarbloom.sim.house.room());
    if (level >= 2) {
      const cur = await page.evaluate(() => {
        const g = window.solarbloom;
        const c = g.cozy;
        for (const p of c.wallPieces()) c.takeDown(p.key);
        const R = g.sim.house.room();
        for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 'w']) c.hang('curtains', { roofId: 'house', x, z, side, high: false });
        return c.wallPieces().filter((p) => p.kind === 'curtains').map((p) => `${p.x},${p.z} ${p.side}`);
      });
      check(cur.length === WINDOWS[level], `level ${level}: curtains on all ${WINDOWS[level]} windows (${cur.join(' · ')})`);
      await walkTo(page, Math.floor(R / 2), Math.floor(R / 2), Math.floor(R / 2), 0);
      for (const yaw of [0, 270]) {
        await page.evaluate((y) => window.solarbloom.camera.turnTo(y, true), yaw);
        await wait(1800);
        await shot(page, `${level}-curtains-${yaw}.png`);
      }
    } else {
      // the Shed: curtains come with the Cottage; until then the workbench says so
      check(/cottage/i.test(m.curtains.why), `level 1: curtains aren't made yet, and the workbench says when ("${m.curtains.why}")`);
    }
  }

  // ── the Home dressed: every piece on every wall ──
  const dressed = await page.evaluate((kinds) => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
    const R = g.sim.house.room();
    // curtains on every window, then the others round the walls, low and high, each kind in turn
    for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) for (const side of ['n', 'e', 'w']) c.hang('curtains', { roofId: 'house', x, z, side, high: false });
    const rest = kinds.filter((k) => k !== 'curtains');
    let i = 0;
    for (const high of [false, true])
      for (let z = 0; z < R; z++)
        for (let x = 0; x < R; x++)
          for (const side of ['n', 'e', 's', 'w']) {
            if ((x + z) % 2) continue; // every other stretch, so the walls don't look crammed
            for (let t = 0; t < rest.length; t++) {
              const k = rest[(i + t) % rest.length];
              if (c.hang(k, { roofId: 'house', x, z, side, high }) === undefined) {
                i = (i + t + 1) % rest.length;
                break;
              }
            }
          }
    const ps = c.wallPieces();
    return { count: ps.length, kinds: [...new Set(ps.map((p) => p.kind))].sort(), max: c.wallMax() };
  }, KINDS);
  check(dressed.kinds.length === KINDS.length, `in the Home every one of the ${KINDS.length} pieces hangs (${dressed.kinds.join(', ')}; ${dressed.count} of ${dressed.max})`);

  // each wall, from two angles, by day: Bloombot across the room from it, the camera facing it and turned aside
  await daytime(page, 0.42);
  const R = await page.evaluate(() => window.solarbloom.sim.house.room());
  const views = [
    ['north', [6, 5], [0, -40]],
    ['west', [5, 5], [90, 50]],
    ['east', [6, 5], [270, 310]],
    ['inner-front', [6, 9], [0, 35]],
    ['inner-back', [5, 2], [180, 145]],
  ];
  for (const [name, [x, z], yaws] of views) {
    const ok = await walkTo(page, x, z, x, z - 1);
    if (!ok) console.log(`  (Bloombot could not reach ${x},${z} for the ${name} wall)`);
    for (const [i, yaw] of yaws.entries()) {
      await page.evaluate((y) => window.solarbloom.camera.turnTo(((y % 360) + 360) % 360, true), yaw);
      await wait(2000);
      await shot(page, `4-${name}-${i ? 'aside' : 'straight'}.png`);
    }
  }
  // no bird or other animal over the room while Bloombot is inside: a flock asked for now (the park as lively as can
  // be, the next pass due at once) never comes, and nothing else stands in the house's footprint either
  const animals = await page.evaluate(async () => {
    const g = window.solarbloom;
    // the room's footprint: round everything hung on its walls, every height above its floor
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of g.cozy.wallPieces()) {
      const b = g.houseInside.hungBox(p.key);
      if (!b) continue;
      for (let i = 0; i < 3; i++) (lo[i] = Math.min(lo[i], b.min[i])), (hi[i] = Math.max(hi[i], b.max[i]));
    }
    const floor = lo[1] - 2.5;
    const inRoom = (q) => q.x > lo[0] - 0.5 && q.x < hi[0] + 0.5 && q.z > lo[2] - 0.5 && q.z < hi[2] + 0.5 && q.y > floor;
    // every animal the game draws: the passing flocks, the Great Bloom's heart of birds, the fauna (koi, robots...),
    // the visitors, the bees, hoverflies and moths, the butterflies and the lucky cats
    const KINDS = ['birds', 'bird-heart', 'fauna', 'visitors', 'bee', 'hoverfly', 'moth', 'butterfly'];
    const roots = g.app.root.find((e) => KINDS.includes(e.name) || e.name.startsWith('luckyCat-'));
    const over = () => {
      const seen = [];
      for (const r of roots)
        for (const e of r.find((c) => !!c.render)) {
          if (!e.enabled || !e.render.enabled) continue;
          const p = e.getPosition();
          if (inRoom({ x: p.x, y: p.y, z: p.z })) seen.push(`${r.name}/${e.name} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);
        }
      for (const q of g.birds.shownAt()) if (inRoom(q)) seen.push(`flock ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`);
      return seen;
    };
    const stage = g.sim.progression.parkStage;
    g.sim.progression.parkStage = () => 4;
    // the flock's own reckoning works: a pass started by hand over the room shows its birds there...
    g.birds.wait = 0;
    g.birds.update(0.05, { x: (lo[0] + hi[0]) / 2, y: lo[1], z: (lo[2] + hi[2]) / 2 }, true);
    const byHand = g.birds.shownAt().length;
    // ...and the game, with Bloombot inside, sends it away and starts no other. The pass started by hand shows until
    // the game's next frame, so every look waits for two of the game's own frames, not only the clock: under heavy
    // load (SwiftShader, other e2es) half a second can pass with no frame at all, and the hand pass was still there.
    const frames = () => new Promise((r) => g.app.once('frameend', () => g.app.once('frameend', r)));
    const seen = new Set();
    const flocks = [];
    let flock = 0;
    let unframed = 0;
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (g.birds.shownAt().length) unframed++; // still the hand pass: no game frame since (said, not failed)
      await frames();
      const shown = g.birds.shownAt();
      flock = Math.max(flock, shown.length);
      if (shown.length) flocks.push(`look ${i + 1}: ${shown.length} birds, ${shown.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`).join(' ')} (indoors ${g.camera.isIndoors})`);
      for (const s of over()) seen.add(s);
      g.birds.wait = 0; // the next pass due at once, for the next look
    }
    g.sim.progression.parkStage = stage;
    return { byHand, flock, flocks, unframed, seen: [...seen], roots: roots.length, kinds: [...new Set(roots.map((r) => r.name.replace(/-.*/, '')))].join(', '), box: [lo, hi].map((v) => v.map((n) => n.toFixed(1)).join(',')) };
  });
  check(animals.byHand === 5, `a flock passing by hand shows its five birds (${animals.byHand})`);
  if (animals.unframed) console.log(`  (birds still shown half a second on, before the game's next frame, at ${animals.unframed} of 16 looks: the page was starved of frames)`);
  check(animals.flock === 0 && animals.seen.length === 0, `while Bloombot is inside no flock passes and no animal is over the room (${animals.roots} animals looked at: ${animals.kinds}; room ${animals.box.join(' to ')}${animals.seen.length ? ': ' + animals.seen.slice(0, 4).join(' · ') : ''}${animals.flocks.length ? '; flock: ' + animals.flocks.slice(0, 3).join(' · ') : ''})`);

  const shownDay = await page.evaluate(() => window.solarbloom.houseInside.hungNow().filter((h) => h.shown).length);
  check(shownDay > 0, `pieces are in sight (${shownDay} now)`);

  // string lights and the clock: soft by day, glowing at night with real light
  const lightsDay = await page.evaluate(() => ({ glow: window.solarbloom.houseInside.bulbGlow(), hands: window.solarbloom.houseInside.clockHandsNow(), hour: window.solarbloom.sim.clock.hour(), minute: window.solarbloom.sim.clock.minute() }));
  await daytime(page, 0.86);
  const lightsNight = await page.evaluate(() => ({
    glow: window.solarbloom.houseInside.bulbGlow(),
    night: window.solarbloom.sim.clock.isNight(),
    lights: window.solarbloom.houseInside.bulbLightsOn(),
    // the strings in sight: one on an inner wall the camera has sunk is hidden, its light with it
    strings: (() => {
      const g = window.solarbloom;
      const keys = new Set(g.cozy.wallPieces().filter((p) => p.kind === 'stringlights').map((p) => p.key));
      return g.houseInside.hungNow().filter((h) => h.shown && keys.has(h.key)).length;
    })(),
  }));
  check(lightsDay.glow < 0.6, `by day the string lights glow softly (${lightsDay.glow.toFixed(2)})`);
  check(lightsNight.night && lightsNight.glow > 2, `at night they glow bright (${lightsNight.glow.toFixed(2)})`);
  check(lightsNight.lights > 0 && lightsNight.lights === Math.min(lightsNight.strings, 8), `and every string lights the room round it, up to eight at once (${lightsNight.lights} lights on for the ${lightsNight.strings} strings in sight)`);
  const [h, mm] = lightsDay.hands[0] ?? [NaN, NaN];
  const wantH = ((lightsDay.hour % 12) + lightsDay.minute / 60) * 30;
  check(lightsDay.hands.length > 0 && Math.abs(((h - wantH + 540) % 360) - 180) < 8 && Math.abs(((mm - lightsDay.minute * 6 + 540) % 360) - 180) < 8, `the wall clock's hands show the garden's time (${lightsDay.hour}:${String(lightsDay.minute).padStart(2, '0')} → hour ${h?.toFixed(0)}°, minute ${mm?.toFixed(0)}°)`);
  // the night shots with glow on (Medium), so the bulbs halo as they do in the garden
  const tierWas = await page.evaluate(() => window.solarbloom.gfxTier);
  await page.evaluate(() => window.solarbloom.setGraphics('medium'));
  await wait(2500);
  const tierNight = await page.evaluate(() => window.solarbloom.gfxTier);
  check(tierWas === 'low' && tierNight === 'medium', `the night shots have glow on (graphics ${tierWas} → ${tierNight})`);
  for (const [name, [x, z], yaws] of views.slice(0, 3)) {
    await walkTo(page, x, z, x, z - 1);
    await page.evaluate((y) => window.solarbloom.camera.turnTo(((y % 360) + 360) % 360, true), yaws[0]);
    await wait(2000);
    await shot(page, `4-${name}-night.png`);
  }
  // close up on one string of lights at night: Bloombot two squares off its wall, facing it, the camera in close
  const ORDER = { w: 0, n: 1, e: 2 };
  const strings = await page.evaluate(() => window.solarbloom.cozy.wallPieces().filter((p) => p.kind === 'stringlights' && p.side !== 's').map((p) => [p.x, p.z, p.side, p.key]));
  strings.sort((a, b) => ORDER[a[2]] - ORDER[b[2]]);
  const STAND = { n: [0, 2, 0], w: [2, 0, 90], e: [-2, 0, 270] };
  let close = '';
  for (const [x, z, side, key] of strings) {
    const [dx, dz, yaw] = STAND[side];
    if (!(await walkTo(page, x + dx, z + dz, x, z))) continue;
    await page.evaluate((y) => window.solarbloom.camera.turnTo(y, true), yaw);
    // as close and as level as the player can bring the camera indoors (zoom: bigger is closer)
    const zoom = await page.evaluate(() => window.solarbloom.camera.zoomTarget);
    await page.evaluate(() => {
      window.solarbloom.camera.zoomTo(99);
      window.solarbloom.camera.pitchBy(-90);
    });
    await wait(2500);
    await shot(page, '4-lights-close-night.png');
    // and the string itself, cut out of that view at full size
    const at = await page.evaluate((key) => {
      const g = window.solarbloom;
      const b = g.houseInside.hungBox(key);
      if (!b) return undefined;
      const p = g.camera.cam.worldToScreen(new (g.camera.cam.entity.getPosition().constructor)((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2));
      return { x: p.x, y: p.y, w: innerWidth, h: innerHeight };
    }, key);
    if (at) {
      const cw = 520;
      const ch = 320;
      const clip = { x: Math.max(0, Math.min(at.w - cw, at.x - cw / 2)), y: Math.max(0, Math.min(at.h - ch, at.y - ch / 2)), width: cw, height: ch };
      await page.screenshot({ path: `${dir}/4-lights-close-night-detail.png`, clip });
    }
    await page.evaluate((z) => {
      window.solarbloom.camera.zoomTo(z);
      window.solarbloom.camera.pitchBy(90);
    }, zoom);
    close = `${x},${z} ${side}${at ? `, on screen at ${Math.round(at.x)},${Math.round(at.y)}` : ''}`;
    break;
  }
  check(!!close, `a close look at a string of lights at night (${close || 'none reachable'})`);
  await page.evaluate(() => window.solarbloom.setGraphics('low'));
  await daytime(page, 0.42);

  // the build menu lists them under Decorations' Walls group (as the player opens it: the menu, Decorations, Walls)
  await page.evaluate(() => window.solarbloom.hud.toggleTray());
  await wait(1200);
  const at = () => page.evaluate(() => window.solarbloom.hud.buildMenu.at);
  if ((await at()) === 'piece') await page.evaluate(() => window.solarbloom.hud.buildMenu.back());
  await wait(800);
  if ((await at()) === 'kind') await page.click('#buildMenu [data-kind="decorations"]');
  await wait(800);
  if ((await at()) === 'piece') await page.evaluate(() => window.solarbloom.hud.buildMenu.back()); // a kind opens on its pieces when it remembers one
  await wait(800);
  await page.click('#bmGroups [data-group="walls"]');
  await wait(1200);
  const tray = await page.evaluate((kinds) => kinds.filter((k) => !!document.querySelector(`#bmPieces [data-tool="decor:${k}"]`)), KINDS);
  check(tray.length === KINDS.length, `the build menu has every piece for the walls, under Walls (${tray.join(', ')})`);
  await shot(page, '4-build-menu.png');
  await page.evaluate(() => window.solarbloom.hud.toggleTray());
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
