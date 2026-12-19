// Title backdrop candidates, taken from the game itself: the fountain park restored and alive, Bloombot in it, the
// island behind. No HUD, no prompts, no tile marker. Each picture goes to docs/review/title-real/title-<n>.png at
// 2560 x 1440 (drawn at twice that and scaled down by the browser, so edges are smooth).
//
// Build the game, then run this alone, through the heavy lock:
//   bash ~/.solarbloom/heavy.sh "title-real: build" npx vite build
//   bash ~/.solarbloom/heavy.sh "title-real: capture" node docs/review/title-real/capture-title.mjs
// Env: ONLY (comma list of shot numbers), MODE=scout (1280 x 720 JPEGs into OUT, plus a dump of where things stand),
// SHOTS (a JSON file of shots to use in place of the list below), OUT (folder), PORT (4297), SS (1 or 2: how many
// drawn pixels per picture pixel, default 2), SETTLE (ms to wait before each picture, default 2600).
//
// How a picture is set up: the whole island is opened and restored through the game's own systems (gates, areas,
// restoration, plots, the fountain's tiers), the clock is moved to the hour wanted, photo mode hides the HUD and the
// pointers, and just after the game's camera has moved each frame it is put where the shot wants it (so the sky, the
// ground streaming and the far ruins all follow the same view).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from '../../../tests/e2e/lib/browser.mjs';
import { startGame } from '../../../tests/e2e/lib/start-game.mjs';

const scout = process.env.MODE === 'scout';
const out = process.env.OUT ?? 'docs/review/title-real';
mkdirSync(out, { recursive: true });
const port = Number(process.env.PORT ?? 4297);
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : undefined;
const SS = scout ? 1 : Number(process.env.SS ?? 2);
const SETTLE = Number(process.env.SETTLE ?? 2600);
const [W, H] = scout ? [1280, 720] : [2560, 1440];

// The hours used (day fractions, as LIGHT_PRESETS in src/data/sky.ts): a clear morning, golden hour, dusk.
const MORNING = 0.3;
const GOLDEN = 0.6;

/**
 * The shots. `f`: the day fraction. `bot`: [x, z] where Bloombot stands, `turn`: degrees it is turned away from
 * facing the camera (a three-quarter view), `act`: a clip to hold. `cam`: `from` is the camera as [yaw degrees,
 * distance, height above the ground] round `about` ([x, z], default Bloombot); it looks at `about` at `lookH` above
 * the ground, then turns `pan` degrees (positive: the subject moves right in the picture) and `tilt` degrees up.
 * `phase`: 'park' (only the park is green, the rest of the island still dead) or 'all' (default).
 * `keeper`: [id, x, z] stands a woken Keeper there, turned to Bloombot. `drone`: the old drone keeps Bloombot
 * company. `dof`: 0 to 1, how strongly the lens blurs what is not at Bloombot's distance (none without it).
 */
const SHOTS = [
  // 1: golden hour, a Keeper (Tide) come to see Bloombot at the fountain, the sea and the old towers behind
  { n: 1, f: GOLDEN, bot: [8.6, 6.1], turn: 30, cam: { from: [168, 3.3, 1.2], lookH: 0.55, pan: 9, fov: 42 }, keeper: ['tide', 7.7, 6.7] },
  // 2: low sun behind the fountain, the sun disc in the sky, long shadows toward the camera
  { n: 2, f: 0.635, bot: [8.6, 6.1], turn: 30, cam: { from: [180, 3.6, 1.1], lookH: 0.55, pan: 9, tilt: 2, fov: 42 } },
  // 3: a clear morning, low and close: Bloombot big against a wide streaked sky, the fountain beside it
  { n: 3, f: MORNING, bot: [8.6, 6.1], turn: 25, cam: { from: [200, 2.4, 0.6], lookH: 0.6, pan: 9, tilt: 6, fov: 44 } },
  // 4: a clear morning from the east, blue sky, the terraces climbing behind, the drone at the fountain
  { n: 4, f: MORNING, bot: [10.6, 8.6], turn: 30, cam: { from: [440, 4, 1.05], lookH: 0.55, pan: 9, fov: 40 }, drone: true },
  // 5: higher, from the east: the whole park, the sea and the village beyond
  { n: 5, f: MORNING, bot: [10.6, 8.6], turn: 30, cam: { from: [450, 6, 2.4], lookH: 0.7, pan: 9, fov: 40 } },
  // 6: dusk, the lamps lit, a sparrow and a squirrel on the paving
  { n: 6, f: 0.64, bot: [7.4, 10.6], turn: 30, cam: { from: [360, 5, 1.4], lookH: 0.55, pan: 12, fov: 40 } },
  // 7: only the park restored: the green garden in front, the dead trees and grey terraces of the rest behind
  { n: 7, phase: 'park', f: MORNING, bot: [7.4, 10.6], turn: 30, cam: { from: [360, 5, 1.7], lookH: 0.7, pan: 13, fov: 40 } },
  // 8: only the park restored, at its west edge: dead orange earth and bare trees meeting the green garden
  { n: 8, phase: 'park', f: GOLDEN, bot: [2, 5], turn: 30, cam: { from: [337, 7.6, 2.2], lookH: 0.6, pan: 10, fov: 40 } },
];

const shots = (process.env.SHOTS ? JSON.parse(readFileSync(process.env.SHOTS, 'utf8')) : SHOTS).filter((s) => !only || only.has(String(s.n)));

const server = await preview({ root: resolve('.'), preview: { port, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SS });
page.setDefaultTimeout(300_000);
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => {
  let s = 1216;
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
});

const settle = async (ms = SETTLE) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(ms);
};

/** Opens the island: every region's gate, every area in view, the fountain awake at its last step. */
const open = () =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    g.pause.clear('blur');
    s.weather.forceForTest?.('sunny', 1e9);
    const sv = s.state.salvage;
    sv.tier = 4;
    for (const a of ['prune', 'hover', 'climb', 'glide']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    s.pulseLoad?.introduced?.();
    for (const r of ['mastRow', 'oldMarket', 'saltwind', 'elderGrove', 'cistern', 'clockPlaza', 'terraces', 'glasshouse', 'observatory', 'spireHeights']) s.gates.openRegion(r);
    const ids = new Set();
    for (let cz = -12; cz <= 12; cz++)
      for (let cx = -12; cx <= 12; cx++)
        try {
          ids.add(s.areas.map.areaOfChunk(cx, cz));
        } catch {}
    for (let z = -100; z <= 100; z += 2)
      for (let x = -100; x <= 100; x += 2)
        try {
          ids.add(s.areas.map.areaOfCell(x, z));
        } catch {}
    window.__areas = [...ids].filter((id) => id && id !== 'sea' && !String(id).startsWith('out_'));
    for (const id of window.__areas) {
      s.areas.reveal(id);
      if (s.state.areas[id]) s.state.areas[id].sealed = false;
    }
    const p = s.state.progression;
    p.coreActivated = true;
    if (p.coreActivatedAt < 0) p.coreActivatedAt = s.time;
    p.parkGrowth = 3;
    s.areas.clear('park', true);
    g.machines.setCoreState('awake', true);
    // nothing wilts while the pictures are taken (Cozy Mode, the game's own setting)
    s.decay.setCozyMode(true);
    // Bloombot's house grown to the Home (the ruined shed is a dark box)
    if ((sv.house ?? 0) < 4) {
      sv.house = 4;
      delete sv.houseDelivered;
      s.house.sync();
      s.bus.emit('house.level', { level: 4 });
    }
    // the old drone awake, keeping Bloombot company
    s.drones.wakeOld();
    // nothing fades out between the camera and Bloombot (trees and buildings do that in play)
    g.cinematic = true;
    g.hedgeLine.sync();
    g.updateCityBounds?.();
    g.chunks.markAll();
    return window.__areas.length;
  });

/** Restores `ids` (default: every area) in full flower, their trees grown and their salvage piles cleared away. */
const restore = (ids) =>
  page.evaluate((ids) => {
    const g = window.solarbloom;
    const s = g.sim;
    let n = 0;
    for (const id of ids ?? window.__areas) {
      let tiles = [];
      try {
        tiles = s.areas.tiles(id);
      } catch {
        continue;
      }
      for (const q of tiles) {
        const pile = s.salvage.pileAt(q.x, q.z);
        if (pile && !pile.dig) {
          s.state.salvage.piles[pile.id] = 0;
          q.blocked = false;
          q.unblocked = true;
          s.grid.touch(q);
        }
        if (q.blocked) continue;
        if (q.feature === 'water') {
          // clean water in the ponds, the brook and the fountain's rill
          if (q.ground !== 'restored') {
            q.ground = 'restored';
            s.grid.touch(q);
          }
          continue;
        }
        if (q.ground !== 'restored') s.restoration.complete(q, 'pulse', undefined, true);
        q.bloom = Math.max(q.bloom, 3);
        q.treeAt = undefined;
        delete q.tr;
        s.grid.touch(q);
        n++;
      }
      if (s.areas.fog(id) !== 'cleared') s.areas.clear(id, true);
    }
    for (const id of window.__areas) if (s.state.areas[id]) s.state.areas[id].sealed = false;
    try {
      for (const b of s.water.live()) s.water.fill(b.id, 1e9);
    } catch (e) {
      console.log('water', String(e));
    }
    s.ecosystem?.refresh?.(true);
    g.hedgeLine.sync();
    g.chunks.markAll();
    return n;
  }, ids ?? null);

/** The game's own clock moved to day fraction `f` (the lamps follow: they light when the sky is dark). */
const timeOf = (f) =>
  page.evaluate((f) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest?.('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
    if (s.lights && s.power?.sky) s.lights.dark = s.power.sky().dark;
  }, f);

/** Puts the shot in place: Bloombot, the extras, the camera. Returns where the camera and Bloombot ended up. */
const place = (shot) =>
  page.evaluate((shot) => {
    const g = window.solarbloom;
    const s = g.sim;
    const rad = Math.PI / 180;
    const ground = (x, z) => s.grid.surfaceY('g', x, z) ?? 0;
    // the camera hook, once: after the game's camera has moved, ours takes its place
    if (!window.__titleHook) {
      window.__titleHook = true;
      const cam = g.camera;
      const update = cam.update.bind(cam);
      cam.update = (dt) => {
        update(dt);
        const v = window.__titleCam;
        if (!v) return;
        cam.target.set(v.look[0], v.look[1], v.look[2]);
        cam.entity.setPosition(v.pos[0], v.pos[1], v.pos[2]);
        cam.entity.lookAt(v.look[0], v.look[1], v.look[2]);
        cam.cam.fov = v.fov;
        cam.cam.nearClip = 0.15;
        if (v.far) cam.cam.farClip = v.far;
      };
      // no wave-front rings from the bloom chains the restore set going (flat pink circles on the paving)
      // and none of the chains' arcs, rings or tile flashes either: the restore keeps chains running for minutes, and
      // a flat pink circle or a flashing tile under Bloombot reads as a marker, not as the world
      g.updateChainPresentation = () => {};
      g.presentChainEvent = () => {};
      g.vfx.ring = () => {};
      g.vfx.arc = () => {};
      g.tileFx.flash = () => {};
      // just before each frame is drawn: no build hologram or tile frame, and the old drone only when it is wanted
      g.app.on('prerender', () => {
        g.overlays.hideGhost();
        g.overlays.hideFrame();
        g.overlays.hideRadius();
        if (window.__titleDrone) return;
        for (const d of s.state.drones) {
          const v = g.drones.views.get(d.id);
          if (!v) continue;
          v.root.enabled = false;
          if (v.beam) v.beam.enabled = false;
        }
      });
      // where each Keeper lives, to send it home after a visit
      window.__homes = {};
      for (const id of ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas']) {
        const kp = s.keepers.pose(id);
        window.__homes[id] = { x: kp.x, z: kp.z, facing: kp.facing };
      }
    }
    // nothing in Bloombot's hands (a grown house hands a decoration back, which would show as a hologram)
    g.cinematic = false;
    g.selectTool?.('pulse');
    g.cinematic = true;
    const c = shot.cam;
    const [bx, bz] = shot.bot ?? c.about;
    const about = c.about ?? [bx, bz];
    const [yaw, dist, h] = c.from;
    const pos = [about[0] + Math.sin(yaw * rad) * dist, ground(about[0], about[1]) + h, about[1] + Math.cos(yaw * rad) * dist];
    if (c.down) {
      // a map view: straight down on `about` from `h` up
      pos[0] = about[0];
      pos[2] = about[1] + 0.01;
    }
    const sub = [about[0], ground(about[0], about[1]) + (c.lookH ?? 0.6), about[1]];
    // look at the subject, then turn `pan` degrees (the subject moves right) and `tilt` degrees up
    let dx = sub[0] - pos[0];
    let dy = sub[1] - pos[1];
    let dz = sub[2] - pos[2];
    const flat = Math.hypot(dx, dz);
    const head = Math.atan2(dx, dz) + (c.pan ?? 0) * rad;
    const pitch = Math.atan2(dy, flat) + (c.tilt ?? 0) * rad;
    const L = Math.hypot(dx, dy, dz);
    dx = Math.sin(head) * Math.cos(pitch) * L;
    dz = Math.cos(head) * Math.cos(pitch) * L;
    dy = Math.sin(pitch) * L;
    const look = [pos[0] + dx, pos[1] + dy, pos[2] + dz];
    window.__titleCam = { pos, look, fov: c.fov ?? 40, far: c.far };
    if (c.haze) [g.camera.hazeStart, g.camera.hazeEnd] = c.haze;
    // Bloombot
    const b = g.bot;
    b.cancelWalk?.();
    b.teleport('g', Math.floor(bx), Math.floor(bz));
    const facing = Math.atan2(pos[0] - bx, pos[2] - bz) + (shot.turn ?? 0) * rad;
    Object.assign(b.pose, { x: bx, z: bz, facing });
    b.turnTo?.(facing);
    b.setVisible?.(!shot.noBot);
    b.visuals.root.enabled = !shot.noBot;
    // the old drone beside Bloombot, or out of the picture
    window.__titleDrone = !!shot.drone;
    for (const d of s.state.drones) {
      const v = g.drones.views.get(d.id);
      if (v && shot.drone) v.root.enabled = true;
    }
    // the lens: sharp on Bloombot, the far island a little soft
    g.photo.dof = !!shot.dof;
    g.photo.focus = shot.dof ? Math.hypot(pos[0] - bx, pos[2] - bz) : undefined;
    if (shot.dof) g.photo.blur = shot.dof;
    g.photo.applyLook();
    // a Keeper come to visit, turned to Bloombot
    for (const [id, home] of Object.entries(window.__homes)) if (id !== shot.keeper?.[0]) Object.assign(s.keepers.pose(id), home, { path: [], wait: 2, doing: 'still' });
    if (shot.keeper) {
      const [id, kx, kz] = shot.keeper;
      s.state.salvage.keepers[id] = { ...(s.state.salvage.keepers[id] ?? {}), step: 'settled' };
      const kp = s.keepers.pose(id);
      Object.assign(kp, { x: kx, z: kz, facing: Math.atan2(bx - kx, bz - kz), path: [], wait: 1e9, doing: 'still' });
    }
    return { pos, look, bot: [bx, ground(bx, bz), bz], canvas: [g.app.graphicsDevice.canvas.width, g.app.graphicsDevice.canvas.height], dpr: g.app.graphicsDevice.maxPixelRatio };
  }, shot);

/** Nothing of the interface in the picture: photo mode hides the HUD and the game's pointers; this hides the rest. */
const clean = async () => {
  await page.evaluate(() => {
    const g = window.solarbloom;
    if (!g.photo.active) g.photo.enter();
    g.photo.freeze = false;
    g.camera.held = true;
    g.bot.following = false;
    g.overlays.hideFrame();
    g.overlays.hideGhost();
    g.overlays.hideRadius();
    g.overlays.showGrid(false);
    g.waymark.hide();
    g.trail.clear();
    g.hud.hideTip();
  });
  await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; cursor: none !important; } html, body { cursor: none !important; }' });
  await page.mouse.move(W - 2, H - 2);
};

/** Where things stand, for choosing the shots (scout). */
const dump = () =>
  page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const park = s.areas.info('park');
    const tiles = s.areas.tiles('park');
    const xs = tiles.map((t) => t.x);
    const zs = tiles.map((t) => t.z);
    const areas = {};
    for (const id of window.__areas) {
      try {
        const i = s.areas.info(id);
        areas[id] = { type: i.type, landmark: i.landmark, name: i.name };
      } catch {}
    }
    return {
      park: { landmark: park.landmark, x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)], n: tiles.length },
      bot: g.bot.world(),
      machines: s.state.machines.map((m) => [m.type, m.x, m.z, m.size, m.roofId]),
      drones: s.state.drones.map((d) => ({ ...d })),
      plots: g.cozy.spots('park').map((p) => [p.id, p.x, p.z, p.size, g.cozy.choice(p.id)?.id]),
      keepers: Object.keys(s.state.salvage.keepers ?? {}),
      keeperHomes: ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas'].map((id) => {
        try {
          const d = s.keepers.def(id);
          return [id, d.x, d.z, d.region];
        } catch {
          return [id];
        }
      }),
      fauna: s.ecosystem?.unlocked?.(),
      haze: [g.camera.hazeStart, g.camera.hazeEnd],
      fog: [g.app.scene.fog?.start, g.app.scene.fog?.end, g.app.scene.rendering?.fogStart, g.app.scene.rendering?.fogEnd],
      areas,
      heights: [-40, -30, -20, -10, 0, 10, 20, 30, 40].map((z) => [-40, -30, -20, -10, 0, 10, 20, 30, 40].map((x) => Number((s.grid.surfaceY('g', x, z) ?? 0).toFixed(1)))),
    };
  });

try {
  await startGame(page, `http://localhost:${port}`, { slot: 3, query: 'gfx=high', settings: { uiScale: 100, hints: false, cozyMode: true } });
  await page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 120_000 }).catch(() => {});
  console.log('areas', await open());
  await settle(1500);
  await clean();
  let phase = '';
  let hour = -1;
  // the park-only shots first: restoring is one way
  const ordered = [...shots.filter((s) => s.phase === 'park'), ...shots.filter((s) => s.phase !== 'park')];
  for (const shot of ordered) {
    const want = shot.phase === 'park' ? 'park' : 'all';
    if (want !== phase) {
      console.log('restored', await restore(want === 'park' ? ['park'] : null));
      await page.evaluate((fill) => (fill === null ? 0 : window.solarbloom.fillPlots(fill)), process.env.PLOTS === 'none' ? null : process.env.PLOTS || undefined);
      phase = want;
      await settle(14000); // the restore's own rings and sparkles are over
      if (scout) writeFileSync(`${out}/dump-${phase}.json`, JSON.stringify(await dump(), null, 1));
    }
    if (shot.f !== hour) {
      await timeOf(shot.f);
      hour = shot.f;
      await page.waitForTimeout(8000); // the sky and the light ease to the new hour
    }
    const at = await place(shot);
    await settle(shot.wait ?? SETTLE);
    if (shot.act) {
      await page.evaluate((act) => window.solarbloom.bot.visuals.play(act), shot.act);
      await page.waitForTimeout(shot.actAt ?? 500);
    }
    // the drawn size can step down on a slow frame: put it back for the picture
    await page.evaluate(() => {
      const g = window.solarbloom;
      g.app.graphicsDevice.maxPixelRatio = g.maxDpr;
    });
    await page.waitForTimeout(400);
    const file = scout ? `${out}/${shot.n}.jpg` : `${out}/title-${shot.n}.png`;
    await page.screenshot(scout ? { path: file, type: 'jpeg', quality: 88 } : { path: file, type: 'png', scale: 'css' });
    console.log(file, JSON.stringify(at));
  }
} finally {
  await browser.close();
  await server.close();
}
