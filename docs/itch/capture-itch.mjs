// The itch.io page's art (docs/itch/ART.md lists every file): screenshots, banner, cover, before/after and the four
// "how the island comes back" clips, shot in the real game from the follow camera with the HUD off.
//
//   1. A late island, earned in play (once, a few minutes; the campaign test plays a fresh island to the Great Bloom):
//        ITCH_SAVE=docs/itch/late-island.save.json npx vitest run --mode full tests/island-campaign.test.ts
//   2. A build:  npx vite build
//   3. The art:  node docs/itch/capture-itch.mjs [stills|clips|frames|probe] [names...]
//        stills  every screenshot, the before/after pair, banner and cover sources (default)
//        clips   the four looping clips and their stills
//        frames  banner, cover and side-by-side composed from the stills (no game)
//        encode  the clips' GIF, WebM and still again from frames already recorded (no game)
//        probe   PROBE="x,z[,pitch,zoom];…" small views from four headings (YAWS="0,90,180,270"), for finding angles
//      names: only those shots or clips (e.g. `stills spring market-night`).
// Run every step through the heavy lock:  bash ~/.solarbloom/heavy.sh "itch art" node docs/itch/capture-itch.mjs
// FFMPEG: an ffmpeg to encode the clips (else `ffmpeg` on the PATH, else the one imageio-ffmpeg carries).
// Python with Pillow scales and writes the JPEGs and GIFs (docs/itch/itch-frames.py).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { preview } from 'vite';
import { launchBrowser } from '../../tests/e2e/lib/browser.mjs';
import { startGame, waitForGame } from '../../tests/e2e/lib/start-game.mjs';

const OUT = 'docs/itch';
const RAW = process.env.ITCH_RAW ?? 'docs/itch/.raw'; // full-size sources (git-ignored)
const SAVE = process.env.ITCH_SAVE ?? 'docs/itch/late-island.save.json';
const mode = process.argv[2] ?? 'stills';
const only = new Set(process.argv.slice(3));
const want = (name) => !only.size || only.has(name);
mkdirSync(RAW, { recursive: true });
const PY = process.env.PYTHON ?? 'python';
const pyFrames = (...args) => execFileSync(PY, ['docs/itch/itch-frames.py', ...args], { stdio: 'inherit' });

/** The time of day as the game's clock fraction (0 = dawn): the sim's own clock, so lamps light as in play. */
const TIME = { day: 0.3, morning: 0.16, golden: 0.6, sunset: 0.615, dusk: 0.648, night: 0.83 };

/**
 * Every still. The bot stands at (x, z) facing `face` (degrees, the camera's heading convention), the follow camera
 * looks along `yaw` (0 = north) at `pitch` degrees with `zoom` (1 the game's own; smaller is further out).
 * `world`: 'late' (the earned island, then the ground round the shot healed and in flower) or 'fresh' (a new garden).
 * `hud`: keep the HUD (a shot of the game being played). `lamps`: light the ground round the shot for the night.
 */
const STILLS = [
  { name: 'spring', file: '01-spring.jpg', world: 'late', x: -3.5, z: 20.5, yaw: 0, pitch: 18, zoom: 0.55, face: 200, time: 'day' },
  { name: 'saltwind-mill', file: '02-saltwind-mill.jpg', world: 'late', x: -3.5, z: 28.5, yaw: 30, pitch: 20, zoom: 0.6, face: 210, time: 'golden' },
  { name: 'sea-cave', file: '03-sea-cave-and-shelf.jpg', world: 'late', x: 12.5, z: 46.5, yaw: 0, pitch: 14, zoom: 0.55, face: 180, time: 'day' },
  { name: 'causeway', file: '04-causeway-at-dusk.jpg', world: 'late', x: 99.5, z: 8.5, yaw: 265, pitch: 14, zoom: 0.55, face: 100, time: 'sunset', lamps: true },
  { name: 'elder-tree', file: '05-elder-tree.jpg', world: 'late', x: -17.5, z: 1.5, yaw: 35, pitch: 4, zoom: 0.45, face: 215, time: 'morning' },
  { name: 'summit-garden', file: '06-summit-garden.jpg', world: 'late', x: 56.5, z: -61.5, yaw: 0, pitch: 28, zoom: 0.5, face: 180, time: 'day' },
  { name: 'solar-spire', file: '07-solar-spire.jpg', world: 'late', x: -46.5, z: -50.5, yaw: 0, pitch: 2, zoom: 0.5, face: 180, time: 'day' },
  { name: 'mast-row', file: '08-mast-row.jpg', world: 'late', x: 13.5, z: -19.5, yaw: 315, pitch: 12, zoom: 0.55, face: 135, time: 'golden' },
  { name: 'market-night', file: '09-market-at-night.jpg', world: 'late', x: 27.5, z: 21.5, yaw: 0, pitch: 20, zoom: 0.6, face: 180, time: 'night', lamps: true },
  // the game being played: a new garden, the HUD on, a real pulse crossing dead ground
  { name: 'pulsing', file: '10-pulsing-dead-ground.jpg', world: 'fresh', at: 'dead', yaw: 20, pitch: 30, zoom: 1, face: 0, time: 'morning', hud: true, act: 'pulse' },
  // the same view, dead (a new garden) and restored (the earned island)
  { name: 'before', world: 'fresh', x: 8.5, z: 16.5, yaw: 0, pitch: 24, zoom: 0.5, face: 180, time: 'day' },
  { name: 'after', world: 'late', x: 8.5, z: 16.5, yaw: 0, pitch: 24, zoom: 0.5, face: 180, time: 'day' },
  // sources for the banner (a wide band) and the cover (bloombot close)
  { name: 'banner-src', world: 'late', x: 12.5, z: 46.5, yaw: 180, pitch: 10, zoom: 0.5, face: 20, time: 'golden' },
  { name: 'cover-src', world: 'late', x: 8.5, z: 14.5, yaw: 0, pitch: 6, zoom: 1.9, face: 180, time: 'golden' },
];

// ── the page ──────────────────────────────────────────────────────────────────────────────────────────────────────

const server = await (mode === 'frames' ? null : preview({ preview: { port: 4251, strictPort: true }, logLevel: 'silent' }));
const browser = await launchBrowser();
const BASE = 'http://localhost:4251';

/** A page with the game: a new garden (fresh) or the earned late island (late), on the high look, at 2× pixels. */
async function openWorld(world, { scale = 2, width = 1920, height = 1080 } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.setDefaultTimeout(300_000);
  page.on('pageerror', (e) => console.error('  page error:', String(e).slice(0, 300)));
  const settings = { hints: false, music: 0, sfx: 0 };
  if (world === 'late') {
    if (!existsSync(SAVE)) throw new Error(`no late island at ${SAVE}: make it first (see the top of this file)`);
    const save = readFileSync(SAVE, 'utf8');
    await page.addInitScript(([save, settings]) => {
      if (sessionStorage.getItem('itch.seeded')) return;
      sessionStorage.setItem('itch.seeded', '1');
      localStorage.clear();
      localStorage.setItem('solarbloom.settings', JSON.stringify(settings));
      localStorage.setItem('solarbloom.save.1', save);
    }, [save, settings]);
    await page.goto(`${BASE}/?slot=1&gfx=high`, { waitUntil: 'domcontentloaded' });
    await waitForGame(page);
    await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
  } else {
    await startGame(page, BASE, { slot: 1, query: 'gfx=high', settings });
  }
  await page.addStyleTag({ content: '#toasts, .toast, #photoBar { display: none !important; }' });
  await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    s.weather.forceForTest('sunny', 1e9);
    // spring, as a new garden starts (the earned island is shot in the same season as the dead one)
    if (s.seasons.season() !== 'spring') {
      s.seasons.jumpTo('spring', 2);
      g.chunks.markAll?.();
    }
    s.decay?.setCozyMode?.(true); // nothing wilts while the shots are set up
    window.itch = {
      /** the sim's clock to a day fraction (0 = dawn), and the lamps to match */
      time(f) {
        (s.state.clock ??= { offset: 0 }).offset += (f - s.clock.dayFraction()) * 2880;
        s.lights.dark = s.power.sky().dark;
      },
      /** every dead tile within r of (x, z) healed and in full flower (the late island is earned; this fills gaps) */
      heal(x, z, r) {
        let n = 0;
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dz * dz > r * r) continue;
            const t = s.grid.get('g', Math.floor(x) + dx, Math.floor(z) + dz);
            if (!t || t.blocked) continue;
            if (t.ground !== 'restored') {
              s.restoration.complete(t, 'pulse', undefined, true);
              n++;
            }
            if (t.bloom < 3 && t.feature !== 'paving') t.bloom = Math.max(t.bloom, 2 + (Math.abs(t.x * 7 + t.z * 3) % 2));
            // trees grow over game days: the late island's are young, so show them grown, in leaf
            if (s.trees.hasTree(t)) t.bloom = 3;
            s.trees.lost(t);
            s.grid.touch(t);
          }
        g.chunks.markAll?.();
        return n;
      },
      /** lights on the free healed ground round (x, z) (placement checks bypassed: a look, not a build) */
      lamps(x, z, r) {
        const cz = (s.state.cozy ??= {});
        const kinds = ['lamppost', 'solarlamppost', 'lantern', 'lamppost', 'glowpod', 'solarlamppost', 'paperlanterns', 'pathlight'];
        cz.decorUnlocked = [...new Set([...(cz.decorUnlocked ?? []), ...kinds])];
        s.state.salvage.decorMade = [...new Set([...(s.state.salvage.decorMade ?? []), ...kinds])].sort();
        g.cozy.checkDecorUnlocks?.();
        let n = 0;
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            const tx = Math.floor(x) + dx, tz = Math.floor(z) + dz;
            if (Math.abs(tx * 3 + tz * 5) % 5 || dx * dx + dz * dz < 4) continue;
            const t = s.grid.get('g', tx, tz);
            if (!t || t.occupantId || t.blocked || t.feature === 'water' || t.ground !== 'restored') continue;
            const k = kinds[n % kinds.length];
            if (g.cozy.canDecorate(k, 'g', tx, tz)) continue; // a reason it can't go here
            g.cozy.placeDecor(k, n % 4, 'g', tx, tz);
            n++;
          }
        return n;
      },
      /**
       * The park tile with the most open dead ground round it (all of it on one level), a step south of it. Bare earth
       * (it turns to grass; restored paving stays stone) where there is enough of it.
       */
      deadSpot() {
        let earth = true;
        const dead = (x, z) => {
          const t = s.grid.get('g', x, z);
          return t && !t.blocked && !t.occupantId && t.feature !== 'water' && t.feature !== 'building' && (!earth || t.feature !== 'paving') && s.restoration.isEligible(t);
        };
        const spot = this.deadIn(dead);
        if (spot) return spot;
        earth = false;
        return this.deadIn(dead);
      },
      deadIn(dead) {
        const level = (x, z) => s.grid.tileWorld(s.grid.get('g', x, z))[1];
        let best, most = -1;
        for (const c of s.areas.tiles('park')) {
          let ok = true;
          for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dz * dz <= 4 && (!dead(c.x + dx, c.z + dz) || level(c.x + dx, c.z + dz) !== level(c.x, c.z))) ok = false;
          if (!ok) continue;
          let n = 0;
          for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dz * dz <= 16 && dead(c.x + dx, c.z + dz)) n++;
          if (n > most) [most, best] = [n, { x: c.x + 0.5, z: c.z + 1.5 }];
        }
        return best;
      },
      /** bloombot at (x, z) facing `face`; the follow camera on it from `yaw`, `pitch`, `zoom` */
      frame({ x, z, yaw, pitch, zoom, face }) {
        g.bot.teleport('g', x, z);
        g.bot.following = true;
        // `face` is a heading like the camera's yaw (0 north, 90 west); the bot's facing is atan2 of its direction
        const f = (face * Math.PI) / 180;
        g.bot.pose.facing = Math.atan2(-Math.sin(f), -Math.cos(f));
        const c = g.camera;
        c.turnTo(yaw, true);
        c.look(0, pitch - c.explorePitchNow);
        c.minZoom = Math.min(c.minZoom, 0.3);
        c.maxZoom = Math.max(c.maxZoom, zoom);
        c.setZoom(zoom);
        for (let i = 0; i < 200; i++) c.update(0.05);
      },
      /** The HUD off as photo mode hides it (the photo class), the follow camera left as it is. Off: back to play. */
      clean(on) {
        document.body.classList.toggle('photo', on);
        if (!on) {
          if (g.overlays.itchKept) Object.assign(g.overlays, g.overlays.itchKept);
          g.overlays.itchKept = undefined;
          return;
        }
        // nothing of the game's own pointers in the picture: the front-tile frame, the reach ring, the waymark
        if (!g.overlays.itchKept) {
          g.overlays.itchKept = {};
          for (const k of ['showFrame', 'showGhost', 'showRadius', 'showOutline', 'showPath']) {
            g.overlays.itchKept[k] = g.overlays[k];
            g.overlays[k] = () => {};
          }
        }
        g.overlays.hideFrame();
        g.overlays.hideGhost();
        g.overlays.hideRadius();
        g.overlays.showGrid(false);
        g.waymark.hide();
        g.trail.clear();
        g.hud.hideTip?.();
      },
    };
  });
  return page;
}

/** The mean colour of a screenshot (0–255): a shot that comes out black or washed out shows here. */
const meanOf = (page, png) =>
  page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 36;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 64, 36);
    const d = x.getImageData(0, 0, 64, 36).data;
    const m = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k];
    return m.map((v) => Math.round(v / (d.length / 4)));
  }, png.toString('base64'));

async function still(page, s) {
  if (s.at === 'dead') Object.assign(s, await page.evaluate(() => window.itch.deadSpot()));
  await page.evaluate((s) => {
    window.itch.clean(false);
    window.itch.time(window.itchTime[s.time]);
    if (s.world === 'late') window.itch.heal(s.x, s.z, 22);
    if (s.lamps) window.itch.lamps(s.x, s.z, 9);
    window.itch.frame(s);
  }, s);
  await page.waitForTimeout(9000); // chunks rebuilt, the restore transitions done, the light settled
  await page.evaluate((s) => {
    window.itch.frame(s);
    window.itch.clean(!s.hud);
  }, s);
  await page.waitForTimeout(2500);
  if (s.act === 'pulse') {
    // a real pulse (Space), caught as its wave crosses the ground
    await page.evaluate(() => (window.solarbloom.sim.state.upgrades.broadPulse = 1));
    await page.keyboard.press('Space');
    await page.waitForTimeout(s.after ?? 650);
  }
  const file = `${RAW}/${s.name}.png`;
  const mean = await meanOf(page, await page.screenshot({ path: file }));
  console.log(`  ✓ ${file}  mean rgb ${mean.join(',')}`);
}

/**
 * Banner, cover and the before/after side by side, laid out in HTML over the full-size shots with the game's own
 * fonts and colours (src/ui/styles.css: cream text, dark teal, gold), each saved at its size and at twice it.
 */
async function compose() {
  const abs = (p) => new URL(p, `file:///${process.cwd().replace(/\\/g, '/')}/`).href;
  const css = `
    @font-face { font-family: Fredoka; src: url(${abs('src/ui/fonts/fredoka-latin.woff2')}) format('woff2'); font-weight: 300 700; }
    @font-face { font-family: Nunito; src: url(${abs('src/ui/fonts/nunito-latin.woff2')}) format('woff2'); font-weight: 200 1000; }
    * { margin: 0; box-sizing: border-box; }
    body { width: 100vw; height: 100vh; overflow: hidden; background: #10302f; font-family: Nunito, sans-serif; }
    .pic { position: absolute; inset: 0; background-size: cover; }
    .title { font-family: Fredoka, sans-serif; font-weight: 600; color: #fff6e3; letter-spacing: 0.01em; line-height: 1;
      text-shadow: 0 0.04em 0 #14403c, 0 0.06em 0.18em rgba(8, 30, 28, 0.55); -webkit-text-stroke: 0.035em #14403c; paint-order: stroke fill; }
    .tag { font-weight: 800; color: #fff6e3; text-shadow: 0 0.08em 0.3em rgba(8, 30, 28, 0.75); }
    .label { position: absolute; top: 18px; padding: 6px 16px; border-radius: 999px; background: rgba(16, 48, 47, 0.82);
      border: 2px solid #e8b44c; color: #fff6e3; font-family: Fredoka, sans-serif; font-weight: 600; font-size: 26px; }`;
  const LAYOUTS = [
    {
      out: 'banner-1920x480',
      w: 1920,
      h: 480,
      html: `<div class="pic" style="background-image:url(${abs(`${RAW}/banner-src.png`)});background-position:50% 76%"></div>
        <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(12,40,38,.62) 0%,rgba(12,40,38,.28) 34%,rgba(12,40,38,0) 56%)"></div>
        <div style="position:absolute;left:72px;top:50%;transform:translateY(-54%)">
          <div class="title" style="font-size:124px">Solarbloom</div>
          <div class="tag" style="font-size:32px;margin:16px 0 0 6px">Bring a dead island back to life</div>
        </div>`,
    },
    {
      out: 'cover-630x500',
      w: 630,
      h: 500,
      html: `<div class="pic" style="background-image:url(${abs(`${RAW}/cover-src.png`)});background-position:50% 50%"></div>
        <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,40,38,.58) 0%,rgba(12,40,38,.12) 30%,rgba(12,40,38,0) 46%)"></div>
        <div class="title" style="position:absolute;left:0;right:0;top:30px;text-align:center;font-size:78px">Solarbloom</div>`,
    },
    {
      out: 'before-after',
      w: 1920,
      h: 540,
      html: `<div class="pic" style="right:50%;background-image:url(${abs(`${RAW}/before.png`)});background-position:50% 50%"></div>
        <div class="pic" style="left:50%;background-image:url(${abs(`${RAW}/after.png`)});background-position:50% 50%"></div>
        <div style="position:absolute;left:calc(50% - 3px);top:0;bottom:0;width:6px;background:#e8b44c"></div>
        <div class="label" style="left:18px">Before</div><div class="label" style="left:calc(50% + 18px)">After</div>`,
    },
  ];
  for (const l of LAYOUTS)
    for (const scale of [1, 2]) {
      const page = await browser.newPage({ viewport: { width: l.w, height: l.h }, deviceScaleFactor: scale });
      // a file page, so the shots and fonts (file URLs) load
      writeFileSync(`${RAW}/compose.html`, `<!doctype html><meta charset="utf-8"><style>${css}</style>${l.html}`);
      await page.goto(abs(`${RAW}/compose.html`));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const file = `${OUT}/${scale === 1 ? l.out : l.out.replace(/-\d+x\d+$/, '') + (l.out.match(/-(\d+)x(\d+)$/) ? `-${l.w * 2}x${l.h * 2}` : '-2x')}.jpg`;
      await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
      console.log(`  ✓ ${file}`);
      await page.close();
    }
}

/** A clip's recorded frames into its GIF, WebM and still (closer on bloombot where the clip says). */
const encode = (clip) =>
  pyFrames('clip', `${RAW}/clip-${clip.name}`, OUT, clip.name, String(clip.fps), String(clip.still), ...(clip.crop ?? []).map(String));

try {
  if (mode === 'probe') {
    // PROBE="x,z;x,z" WORLD=late|fresh TIME=day: four headings from each spot, small, into .raw/probe/
    const spots = (process.env.PROBE ?? '8,8').split(';').map((p) => p.split(',').map(Number));
    mkdirSync(`${RAW}/probe`, { recursive: true });
    const page = await openWorld(process.env.WORLD ?? 'late', { scale: 0.5 });
    await page.evaluate((t) => (window.itchTime = t), TIME);
    for (const [x, z, pitch = 18, zoom = 0.6] of spots)
      for (const yaw of (process.env.YAWS ?? '0,90,180,270').split(',').map(Number)) {
        await page.evaluate(([x, z, yaw, pitch, zoom, t]) => {
          window.itch.clean(false);
          window.itch.time(window.itchTime[t]);
          window.itch.heal(x, z, 18);
          window.itch.frame({ x, z, yaw, pitch, zoom, face: yaw });
          window.itch.clean(true);
        }, [x + 0.5, z + 0.5, yaw, pitch, zoom, process.env.TIME ?? 'day']);
        await page.waitForTimeout(5000);
        await page.screenshot({ path: `${RAW}/probe/${x}_${z}_${yaw}.jpg`, type: 'jpeg', quality: 70 });
        console.log(`  probe ${x},${z} yaw ${yaw}`);
      }
  }

  if (mode === 'stills') {
    for (const world of ['fresh', 'late']) {
      const shots = STILLS.filter((s) => s.world === world && want(s.name));
      if (!shots.length) continue;
      console.log(world === 'late' ? 'the earned island' : 'a new garden');
      const page = await openWorld(world);
      await page.evaluate((t) => (window.itchTime = t), TIME);
      await page.waitForTimeout(20000); // the season's change rebuilds every chunk: let it finish before the first shot
      for (const s of shots) await still(page, s);
      await page.close();
    }
    for (const s of STILLS.filter((s) => want(s.name) && !s.name.endsWith('-src'))) pyFrames('resize', `${RAW}/${s.name}.png`, `${OUT}/${s.file ?? s.name + '.jpg'}`, '1920', '1080');
  }

  if (mode === 'clips') {
    const { CLIPS } = await import('./itch-clips.mjs');
    for (const clip of CLIPS.filter((c) => want(c.name))) {
      console.log('clip', clip.name);
      const page = await openWorld(clip.world, { scale: 1, width: 1280, height: 720 });
      await page.evaluate((t) => (window.itchTime = t), TIME);
      const dir = `${RAW}/clip-${clip.name}`;
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      await clip.run(page, dir);
      await page.close();
      encode(clip);
    }
  }

  // ENCODE=1: the clips again from frames already recorded (no game)
  if (mode === 'encode') {
    const { CLIPS } = await import('./itch-clips.mjs');
    for (const clip of CLIPS.filter((c) => want(c.name))) encode(clip);
  }

  if (mode === 'frames') await compose();
} finally {
  await browser.close();
  await server?.close();
}
