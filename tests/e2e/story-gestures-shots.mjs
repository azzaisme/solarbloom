// #978: review shots of Bloombot's story gestures and the Keepers' scene poses, at the Steam Deck's size (1280 × 800,
// UI at 150%, the deck graphics), into docs/review/story-gestures/ (or argv[2]).
//   npx vite build && GPU=1 node tests/e2e/story-gestures-shots.mjs [outDir]
// Bloombot stands in front of Pylon on the park's beach path in the sun (Pylon held there for the review; Mast Row
// itself is still grey haze until it is restored). For every gesture: a shot at gameplay zoom from the follow camera
// (play-*.png, cropped around the pair at the game's own pixels) and a close side view (side-*.png), at the moment
// that says it. Then Pylon turning to face Bloombot as the scene starts, each Keeper pose, reduced motion (still
// poses and chirps), every reply in the script acted out, and the scene's end (Pylon back to what it was doing).
// Timing is read headless from the gesture's own channels each frame, not judged by eye. Contact sheets and GIFs
// are made with Python's PIL when it is there. Fails on a page error or anything that doesn't happen.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
import { launchBrowser } from './lib/browser.mjs';

const dir = process.argv[2] ?? 'docs/review/story-gestures';
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 4237, strictPort: true }, logLevel: 'silent' });
const browser = await launchBrowser();
let failed = false;
const fail = (why) => {
  failed = true;
  console.error(`  ✗ ${why}`);
};
const ok = (what) => console.log(`  ✓ ${what}`);
/** where Pylon stands for the review, and Bloombot in front of it, facing it */
const PYLON = { x: 8.5, z: 23.0 };
const BOT = { x: 8.5, z: 24.4, facing: Math.PI };
/** a named thing off to Bloombot's left, for looking and pointing at */
const THING = { x: 5.5, z: 22.5, y: 1.4 };
/** the game's camera at gameplay zoom, three-quarters behind Bloombot (degrees off straight behind) */
const PLAY_YAW = 38;
const STRIPS = ['nod', 'shake', 'wave', 'hop', 'bow', 'heave'];
let gestures = [];
let keeperPoses = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(String(e));
    if (errors.length <= 3) console.error(`  page error: ${e.stack ?? e}`);
  });
  page.setDefaultTimeout(240_000);
  await startGame(page, 'http://localhost:4237', { slot: 3, query: 'gfx=deck', settings: { uiScale: 150, hints: false } });
  await page.addStyleTag({ content: 'body.photo #hud, body.photo #obj, body.photo #prompt, body.photo #toasts { visibility: hidden !important; }' });
  const cat = await page.evaluate(() => {
    const g = window.solarbloom;
    const s = g.sim;
    s.weather.forceForTest('sunny', 1e9);
    (s.state.clock ??= { offset: 0 }).offset += (0.42 - s.clock.dayFraction()) * 2880;
    s.state.salvage.keepers.pylon = { step: 'settled' };
    // #975: the maker's first page opens the Journal (and pauses the world) on the beach sand: read already
    s.journal.read('p-park-1'); // FIRST_PAGE (src/data/journal.ts)
    s.state.areas.mastRow = { ...(s.state.areas.mastRow ?? { revealedAt: 0 }), fog: 'cleared' };
    document.body.classList.add('photo');
    window.__PYLON = { x: 8.5, z: 23.0 };
    // every chirp Bloombot says, as it says it
    window.__chirps = [];
    const was = g.sfx.chirp.bind(g.sfx);
    g.sfx.chirp = (id, how) => {
      window.__chirps.push(id);
      was(id, how);
    };
    const c = g.actors.catalogue;
    return {
      gestures: Object.fromEntries(Object.entries(c.gestures).map(([id, d]) => [id, { still: d.still, len: d.keys[d.keys.length - 1].t, hold: !!d.hold, sit: !!d.sit, aim: d.aim ?? null }])),
      poses: Object.fromEntries(Object.entries(c.keeperPoses).map(([id, d]) => [id, { still: d.still, len: d.keys[d.keys.length - 1].t, loop: !!d.loop }])),
      replies: c.replies,
    };
  });
  gestures = Object.keys(cat.gestures);
  keeperPoses = Object.keys(cat.poses);

  /** Bloombot in front of Pylon, the camera behind it at `zoom` (1: as played). */
  const stand = async (zoom = 1) => {
    await page.evaluate(({ BOT, PYLON, zoom, yaw }) => {
      const g = window.solarbloom;
      Object.assign(g.bot.pose, { roofId: 'g', x: BOT.x, z: BOT.z, facing: BOT.facing });
      // Pylon held on the path in front of it (a scene holds a Keeper where it stands)
      g.sim.keepers.holdForScene('pylon', true);
      Object.assign(g.sim.keepers.pose('pylon'), { x: PYLON.x, z: PYLON.z, to: undefined, path: [] });
      g.camera.turnTo((BOT.facing * 180) / Math.PI + 180 + yaw, true);
      g.camera.zoomTo(zoom);
    }, { BOT, PYLON, zoom, yaw: PLAY_YAW });
    await page.waitForTimeout(1500);
    const why = await page.evaluate(() => window.solarbloom.pause.list());
    if (why.length) fail(`the world is paused (${why.join(', ')}): nothing would move`);
  };
  /** the game's pixels around Bloombot and Pylon, as played (no scaling) */
  const pair = () =>
    page.evaluate(() => {
      const g = window.solarbloom;
      const p = g.bot.visuals.root.getPosition().clone();
      // between the two of them, at about Bloombot's head
      p.x = (p.x + window.__PYLON.x) / 2;
      p.z = (p.z + window.__PYLON.z) / 2;
      p.y += 0.6;
      const s = g.camera.cam.worldToScreen(p);
      const w = 560;
      const h = 440;
      const x = Math.round(Math.min(1280 - w, Math.max(0, s.x - w / 2)));
      const y = Math.round(Math.min(800 - h, Math.max(0, s.y - h * 0.62)));
      return { x, y, width: w, height: h };
    });
  /**
   * A close review camera (null: the game's own camera back): `at` metres from Bloombot (its right, up, out in
   * front; negative is behind it), looking at a point `look` metres in front of it at `lookUp` high.
   */
  const closeUp = (close) =>
    page.evaluate((close) => {
      const g = window.solarbloom;
      if (window.__closeUp) g.app.off('prerender', window.__closeUp);
      window.__closeUp = undefined;
      if (!close) return;
      window.__closeUp = () => {
        const r = g.bot.visuals.root;
        const p = r.getPosition();
        const f = r.forward; // its front is local +z: forward (-z) points behind it
        const rt = r.right;
        const [side, up, out, look, lookUp] = close;
        const e = g.camera.cam.entity;
        e.setPosition(p.x - f.x * out + rt.x * side, p.y + up, p.z - f.z * out + rt.z * side);
        e.lookAt(p.x - f.x * look, p.y + lookUp, p.z - f.z * look);
      };
      g.app.on('prerender', window.__closeUp);
    }, close);
  const SIDE = [-2.4, 0.85, 0.65, 0.65, 0.5];
  const OVER = [0.75, 1.0, -1.0, 1.4, 0.75];
  const cueFor = (id) => (id === 'look' || id === 'point' ? { gesture: id, at: THING } : { gesture: id });

  // ── the scene starts: Pylon, facing away, turns to face Bloombot ─────────────────────────────────────────────
  await stand(1);
  await page.waitForFunction(() => window.solarbloom.keepers?.facingOf?.('pylon') !== undefined, null, { timeout: 60_000 }).catch(() => fail('Pylon is never drawn'));
  await page.waitForTimeout(2500); // its model loads
  await page.evaluate(() => {
    const s = window.solarbloom.sim;
    s.keepers.holdForScene('pylon', true);
    s.keepers.pose('pylon').facing = Math.PI; // turned away from Bloombot (which stands at +z of it)
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${dir}/scene-0-before.png`, clip: await pair() });
  const turning = await page.evaluate(
    () =>
      new Promise((done) => {
        const g = window.solarbloom;
        g.actors.begin(['pylon']);
        const bot = g.bot.visuals.root.getPosition();
        const t0 = performance.now();
        const seen = [];
        const tick = () => {
          const f = g.keepers.facingOf('pylon');
          const k = g.sim.keepers.pose('pylon');
          const want = Math.atan2(bot.x - k.x, bot.z - k.z);
          const off = Math.abs(Math.atan2(Math.sin(want - f), Math.cos(want - f)));
          seen.push({ t: (performance.now() - t0) / 1000, off });
          if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
          else done(seen);
        };
        requestAnimationFrame(tick);
      }),
  );
  const facedAt = turning.find((s) => s.off < 0.1)?.t;
  const steps = turning.map((s) => s.off);
  const smoothTurn = steps.every((o, i) => i === 0 || o <= steps[i - 1] + 1e-3);
  if (facedAt === undefined) fail(`Pylon never turned to face Bloombot (still ${steps.at(-1)?.toFixed(2)} rad off)`);
  else ok(`Pylon turns to face Bloombot as the scene starts: from ${steps[0].toFixed(2)} rad off to facing it in ${facedAt.toFixed(2)} s${smoothTurn ? ', turning steadily' : ''}`);
  if (!smoothTurn) fail('Pylon\'s turn went back and forth');
  await page.screenshot({ path: `${dir}/scene-1-turned.png`, clip: await pair() });

  // ── every gesture: as played and close from the side ─────────────────────────────────────────────────────────
  const views = [
    { name: 'play', close: null },
    { name: 'side', close: SIDE },
  ];
  for (const v of views) {
    await stand(1);
    await closeUp(v.close);
    await page.waitForTimeout(400);
    for (const id of gestures) {
      const d = cat.gestures[id];
      await page.evaluate((cue) => window.solarbloom.actors.perform('bloombot', cue), cueFor(id));
      await page.waitForTimeout(Math.round((d.still + 0.08) * 1000));
      const now = await page.evaluate(() => window.solarbloom.bot.visuals.gesturing);
      if (now !== id) fail(`${id}: the gesture didn't start (gesturing: ${now})`);
      await page.screenshot({ path: `${dir}/${v.name}-${id}.png`, clip: v.close ? { x: 640 - 280, y: 400 - 260, width: 560, height: 520 } : await pair() });
      await page.evaluate(() => {
        const g = window.solarbloom;
        g.actors.perform('bloombot', { gesture: 'nod' }); // cut short
        g.bot.visuals.endGesture();
      });
      await page.waitForTimeout(700);
    }
    ok(`${dir}/${v.name}-*.png (${gestures.length} gestures)`);
  }

  // ── timing, read from the gesture itself each frame: a nod at full speed and slowed ─────────────────────────
  const timing = {};
  for (const [id, speed] of [['nod', 1], ['nod', 0.6], ['wave', 1], ['hop', 1]]) {
    const samples = await page.evaluate(
      ({ id, speed }) =>
        new Promise((done) => {
          const g = window.solarbloom;
          g.actors.perform('bloombot', { gesture: id, speed });
          const t0 = performance.now();
          const out = [];
          const tick = () => {
            const ch = g.bot.visuals.gestureChannels;
            out.push({ t: +((performance.now() - t0) / 1000).toFixed(3), headPitch: +(ch?.headPitch ?? 0).toFixed(2), rElbow: +(ch?.rElbow ?? 0).toFixed(2), lift: +(ch?.lift ?? 0).toFixed(3), on: g.bot.visuals.gesturing ?? null });
            if (performance.now() - t0 < 3200) requestAnimationFrame(tick);
            else done(out);
          };
          requestAnimationFrame(tick);
        }),
      { id, speed },
    );
    timing[`${id}@${speed}`] = samples;
    const last = samples.filter((s) => s.on).at(-1)?.t ?? 0;
    const len = cat.gestures[id].len / speed;
    const fps = samples.length / 3.2;
    // it runs as long as keyed (its length, then its ease out), give or take a couple of frames
    if (Math.abs(last - (len + 0.3)) > 0.2) fail(`${id} at ${speed}: ran ${last.toFixed(2)} s, keyed ${len.toFixed(2)} s + 0.3 s ease out`);
    else ok(`${id} at speed ${speed}: ${last.toFixed(2)} s on screen (keyed ${len.toFixed(2)} s + ease out), ${fps.toFixed(0)} fps`);
  }
  const nod = timing['nod@1'];
  const dips = nod.filter((s, i) => i > 0 && i < nod.length - 1 && s.headPitch > 8 && s.headPitch >= nod[i - 1].headPitch && s.headPitch >= nod[i + 1].headPitch).length;
  if (dips < 2) fail(`the nod should dip twice (dipped ${dips}×)`);
  else ok('the nod dips twice');
  const hopTop = Math.max(...timing['hop@1'].map((s) => s.lift));
  if (hopTop < 0.15) fail(`the hop should leave the ground (top ${hopTop})`);
  else ok(`the hop leaves the ground by ${hopTop.toFixed(2)} m`);
  writeFileSync(`${dir}/timing.json`, JSON.stringify(timing, null, 1));

  // ── motion strips: frames through a few gestures, close behind Bloombot ─────────────────────────────────────
  await stand(1);
  await closeUp(SIDE);
  for (const id of STRIPS) {
    const len = cat.gestures[id].len;
    await page.evaluate((id) => window.solarbloom.actors.perform('bloombot', { gesture: id }), id);
    const t0 = Date.now();
    for (let f = 0; f < 10; f++) {
      const at = ((f + 0.5) / 10) * len * 1000;
      const wait = at - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      await page.screenshot({ path: `${dir}/strip-${id}-${f}.png`, clip: { x: 640 - 230, y: 400 - 230, width: 460, height: 460 } });
    }
    await page.waitForTimeout(900);
  }
  ok(`${dir}/strip-*.png`);

  // ── the Keeper's poses, over Bloombot's shoulder ─────────────────────────────────────────────────────────────
  await stand(1);
  await closeUp(OVER);
  for (const id of keeperPoses) {
    const d = cat.poses[id];
    const len = await page.evaluate(({ id, THING }) => window.solarbloom.actors.perform('pylon', id === 'point' ? { pose: id, at: THING } : { pose: id }), { id, THING });
    if (!(len > 0)) fail(`Pylon's ${id} didn't start`);
    await page.waitForTimeout(Math.round((d.still + 0.1) * 1000));
    const now = await page.evaluate(() => window.solarbloom.keepers.scenePoseOf('pylon'));
    if (now !== id) fail(`Pylon's ${id}: posing ${now}`);
    await page.screenshot({ path: `${dir}/keeper-${id}.png`, clip: { x: 640 - 300, y: 400 - 280, width: 600, height: 560 } });
    await page.evaluate(() => window.solarbloom.keepers.sceneQuiet('pylon'));
    await page.waitForTimeout(600);
  }
  ok(`${dir}/keeper-*.png (${keeperPoses.length} poses)`);
  // a conversation: Pylon talks, Bloombot answers
  await closeUp(null);
  await page.evaluate(() => window.solarbloom.actors.speak('pylon'));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${dir}/scene-2-pylon-talks.png`, clip: await pair() });
  const talk = await page.evaluate(() => window.solarbloom.keepers.scenePoseOf('pylon'));
  if (talk !== 'talk') fail(`Pylon should talk while its line shows (posing ${talk})`);
  await page.evaluate(() => {
    const a = window.solarbloom.actors;
    a.quiet('pylon');
    a.play([{ gesture: 'tilt', chirp: 'question' }, { gesture: 'look', at: 'up' }]);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/scene-3-bloombot-answers.png`, clip: await pair() });
  await page.waitForTimeout(3600);

  // ── every reply in the script, acted out ─────────────────────────────────────────────────────────────────────
  await page.evaluate(() => (window.__chirps = []));
  for (const [key, cues] of Object.entries(cat.replies)) {
    const [keeper, choice] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    const seen = await page.evaluate(
      ({ keeper, choice }) =>
        new Promise((done) => {
          const g = window.solarbloom;
          window.__chirps = [];
          const total = g.actors.reply(keeper, choice);
          const t0 = performance.now();
          const order = [];
          const tick = () => {
            const now = g.bot.visuals.gesturing ?? g.bot.visuals.acting;
            if (now && order.at(-1) !== now) order.push(now);
            if (g.actors.busy && performance.now() - t0 < 9000) requestAnimationFrame(tick);
            else done({ total, order, chirps: [...window.__chirps], took: (performance.now() - t0) / 1000 });
          };
          requestAnimationFrame(tick);
        }),
      { keeper, choice },
    );
    const want = cues.map((c) => c.gesture ?? c.act).filter(Boolean);
    const chirps = cues.map((c) => c.chirp).filter(Boolean);
    const inOrder = want.every((w, i) => seen.order.indexOf(w) >= (i ? seen.order.indexOf(want[i - 1]) : 0) && seen.order.includes(w));
    const said = chirps.every((c) => seen.chirps.includes(c));
    if (!seen.total || !inOrder || !said) fail(`reply ${key}: played ${seen.order.join(' → ')} (wanted ${want.join(' → ')}), chirped ${seen.chirps.join(', ') || 'nothing'} (wanted ${chirps.join(', ') || 'none'})`);
    else ok(`reply ${key}: ${seen.order.join(' → ')}${seen.chirps.length ? ` · ${seen.chirps.join(', ')}` : ''} · ${seen.took.toFixed(1)} s`);
    if (keeper === 'pylon') {
      await page.evaluate(({ keeper, choice }) => window.solarbloom.actors.reply(keeper, choice), { keeper, choice });
      await page.waitForTimeout(650);
      await page.screenshot({ path: `${dir}/reply-${choice.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`, clip: await pair() });
      await page.waitForTimeout(3000);
    }
    await page.evaluate(() => window.solarbloom.bot.visuals.endGesture());
    await page.waitForTimeout(500);
  }

  // ── reduced motion: still poses, the same chirps ────────────────────────────────────────────────────────────
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.settings.reducedMotion = true;
    g.applySettings();
  });
  await stand(1);
  await closeUp(SIDE);
  for (const id of gestures) {
    const d = cat.gestures[id];
    const r = await page.evaluate(
      ({ cue, d }) =>
        new Promise((done) => {
          const g = window.solarbloom;
          window.__chirps = [];
          g.actors.perform('bloombot', { ...cue, chirp: 'hello' });
          const pick = () => ({ ...(g.bot.visuals.gestureChannels ?? {}) });
          setTimeout(() => {
            const a = pick();
            setTimeout(() => done({ a, b: pick(), chirps: [...window.__chirps], reduced: g.bot.visuals.reducedMotion }), Math.max(40, Math.min(500, (d.len - 0.6) * 1000)));
          }, 280);
        }),
      { cue: cueFor(id), d },
    );
    const moved = Object.keys(r.a).filter((c) => c !== 'aim' && Math.abs((r.a[c] ?? 0) - (r.b[c] ?? 0)) > 0.05);
    // a look says it with the head turned to what it looks at (its aim)
    const shows = Object.entries(r.a).some(([c, v]) => (c === 'aim' ? v > 0.5 : c !== 'lift' && c !== 'back' && Math.abs(v) > 3));
    if (!r.reduced) fail('reduced motion was not passed to Bloombot');
    if (moved.length) fail(`reduced motion: ${id} moved (${moved.join(', ')})`);
    if (!shows && !d.sit) fail(`reduced motion: ${id} shows no pose`);
    if (!r.chirps.includes('hello')) fail(`reduced motion: ${id} lost its chirp`);
    if ((r.a.lift ?? 0) !== 0 || (r.a.back ?? 0) !== 0) fail(`reduced motion: ${id} hopped or stepped`);
    await page.screenshot({ path: `${dir}/still-${id}.png`, clip: { x: 640 - 280, y: 400 - 260, width: 560, height: 520 } });
    await page.evaluate(() => window.solarbloom.bot.visuals.endGesture());
    await page.waitForTimeout(450);
  }
  ok(`reduced motion: every gesture holds a still pose and keeps its chirp (${dir}/still-*.png)`);
  // a Keeper in reduced motion: it faces Bloombot at once (no turn), and its pose is still
  await closeUp(null);
  const rmKeeper = await page.evaluate(
    () =>
      new Promise((done) => {
        const g = window.solarbloom;
        g.actors.end();
        setTimeout(() => {
          g.sim.keepers.holdForScene('pylon', true);
          g.sim.keepers.pose('pylon').facing = Math.PI;
          setTimeout(() => {
            g.actors.begin(['pylon']);
            g.actors.speak('pylon');
            setTimeout(() => {
              const bot = g.bot.visuals.root.getPosition();
              const k = g.sim.keepers.pose('pylon');
              const want = Math.atan2(bot.x - k.x, bot.z - k.z);
              const f = g.keepers.facingOf('pylon');
              done({ off: Math.abs(Math.atan2(Math.sin(want - f), Math.cos(want - f))), pose: g.keepers.scenePoseOf('pylon') });
            }, 120);
          }, 500);
        }, 1200);
      }),
  );
  if (rmKeeper.off > 0.05) fail(`reduced motion: Pylon should face Bloombot at once (${rmKeeper.off.toFixed(2)} rad off after 0.12 s)`);
  else ok('reduced motion: Pylon faces Bloombot at once, talking in a still pose');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/still-keeper-talk.png`, clip: await pair() });
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.settings.reducedMotion = false;
    g.applySettings();
  });

  // ── the scene ends: Pylon turns back and carries on ─────────────────────────────────────────────────────────
  await page.evaluate(() => window.solarbloom.actors.perform('bloombot', { gesture: 'sit' }));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dir}/scene-4-sitting.png`, clip: await pair() });
  const end = await page.evaluate(
    () =>
      new Promise((done) => {
        const g = window.solarbloom;
        g.actors.end();
        setTimeout(
          () =>
            done({
              held: g.sim.keepers.inSceneNow('pylon'),
              drawn: g.keepers.inScene('pylon'),
              sitting: g.bot.visuals.gesturing ?? null,
              active: g.actors.active,
              off: (() => {
                const f = g.keepers.facingOf('pylon');
                const s = g.sim.keepers.pose('pylon').facing;
                return Math.abs(Math.atan2(Math.sin(s - f), Math.cos(s - f)));
              })(),
            }),
          3500,
        );
      }),
  );
  if (end.held || end.drawn || end.active) fail(`after the scene Pylon should be let go (sim hold ${end.held}, drawn in scene ${end.drawn}, actors active ${end.active})`);
  else if (end.off > 0.05) fail(`after the scene Pylon should face where the sim has it (${end.off.toFixed(2)} rad off)`);
  else ok('the scene ends: Pylon is let go, facing where it was going, and Bloombot gets up');
  if (end.sitting) fail(`Bloombot should stand up after the scene (still ${end.sitting})`);
  await page.screenshot({ path: `${dir}/scene-5-after.png`, clip: await pair() });

  if (errors.length) fail(`page errors:\n${errors.join('\n')}`);
} finally {
  await browser.close();
  server.httpServer.close();
}
try {
  const py = `
import sys, glob, os
from PIL import Image, ImageDraw
d, gestures, poses, strips = sys.argv[1], sys.argv[2].split(','), sys.argv[3].split(','), sys.argv[4].split(',')
def sheet(name, files, labels, w, h, cols):
    ims = [Image.open(f).convert('RGB') for f in files if os.path.exists(f)]
    rows = (len(ims) + cols - 1) // cols
    s = Image.new('RGB', (cols * w, rows * (h + 22)), 'white')
    dr = ImageDraw.Draw(s)
    for i, (lab, im) in enumerate(zip(labels, ims)):
        x, y = (i % cols) * w, (i // cols) * (h + 22)
        im.thumbnail((w, h))
        s.paste(im, (x + (w - im.width) // 2, y + 22))
        dr.text((x + 6, y + 5), lab, fill='black')
    s.save(f'{d}/{name}')
sheet('sheet-play.png', [f'{d}/play-{g}.png' for g in gestures], gestures, 280, 220, 6)
sheet('sheet-side.png', [f'{d}/side-{g}.png' for g in gestures], gestures, 260, 240, 7)
sheet('sheet-still.png', [f'{d}/still-{g}.png' for g in gestures], gestures, 260, 240, 7)
sheet('sheet-keeper.png', [f'{d}/keeper-{p}.png' for p in poses], poses, 300, 280, 5)
for a in strips:
    files = sorted(glob.glob(f'{d}/strip-{a}-*.png'), key=lambda f: int(f.rsplit('-', 1)[1][:-4]))
    ims = [Image.open(f).convert('RGB') for f in files]
    t = 200
    strip = Image.new('RGB', (t * 5, t * 2), 'white')
    for i, im in enumerate(ims[:10]):
        strip.paste(im.resize((t, t)), ((i % 5) * t, (i // 5) * t))
    strip.save(f'{d}/strip-{a}.png')
    small = [im.resize((300, 300)) for im in ims]
    small[0].save(f'{d}/{a}.gif', save_all=True, append_images=small[1:], duration=110, loop=0)
    for f in files: os.remove(f)
`;
  execFileSync('python', ['-c', py, dir, gestures.join(','), keeperPoses.join(','), STRIPS.join(',')], { stdio: 'inherit' });
  console.log(`  ✓ ${dir}/sheet-*.png, strip-*.png, *.gif`);
} catch (e) {
  console.log(`  (no contact sheets: ${e.message.split('\n')[0]})`);
}
process.exit(failed ? 1 : 0);
