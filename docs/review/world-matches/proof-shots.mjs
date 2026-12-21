// Proof shots for the "world matches the story" pass: each story line that the world was changed for, shot in the
// real game from the follow camera or from the scene's own camera. A looking tool, not a test.
//
// Build the game (dist/), then run it through the heavy lock from the worktree root:
//   bash ~/.solarbloom/heavy.sh "world-matches: proof shots" node docs/review/world-matches/proof-shots.mjs [parts]
// parts (default all): saltwind,clock,grove,mast,park; or sign (only Pylon's friends scene, shots named -fixed).
// Env: DIST (dist), PORT (4263).
import { mkdirSync, renameSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { launchBrowser } from '../../../tests/e2e/lib/browser.mjs';
import { makeT, startTopic } from '../../../tests/e2e/lib/check.mjs';
import { keeperRegion } from '../../../tests/e2e/lib/keeperScenes.mjs';
import { takeWithMouse, pointAt, stopBuilding } from '../../../tests/e2e/lib/build.mjs';

const OUT = 'docs/review/world-matches';
mkdirSync(OUT, { recursive: true });
const parts = (process.argv[2] ?? 'saltwind,clock,grove,mast,park').split(',');
const port = Number(process.env.PORT ?? 4263);
const server = await preview({ root: resolve('.'), build: { outDir: process.env.DIST ?? 'dist' }, preview: { port, strictPort: true }, logLevel: 'silent' });
const base = `http://localhost:${port}`;
const HIDE = '#hud, #obj, #prompt, #toasts, .toast, #tip, .tip, #labels, .area-label, #minimap, #dock, #res, #keeperTag, .keeper-tag { display: none !important; }';

// The keeper topics as the e2e has them, with the scene the shots come from.
const TIDE = {
  topic: 'wm-saltwind', keeper: 'tide', name: 'Tide', place: 'Saltwind Beach', region: 'saltwind', gates: ['g-saltwind', 'g-clockPlaza'],
  patchName: 'the boardwalk', landmarkName: 'the Sea Lock', pick: 1, replyStep: 'sea', replyId: 'point', answer: '', later: '', laterIn: 'landmark',
  likes: 'timber', keepsake: 'ks-beach', shot: 'landmark',
  firstLine: { meet: '', patch: '', landmark: 'The lock gates are open.', friends: '' },
};
const MOSS = {
  topic: 'wm-grove', keeper: 'moss', name: 'Moss', place: 'Elder Grove', region: 'elderGrove', gates: ['g-elderGrove'],
  patchName: 'the ring of stumps', landmarkName: 'the Elder Tree', pick: 0, replyStep: 'morning', replyId: 'yawn', answer: '', later: '', laterIn: 'patch',
  likes: 'seeds', keepsake: 'ks-grove', shot: 'landmark',
  firstLine: { meet: '', patch: '', landmark: "I've thrown my old cutting shears in the little pond", friends: '' },
};
const PYLON = {
  topic: 'wm-mast', keeper: 'pylon', name: 'Pylon', place: 'Mast Row', region: 'mastRow', gates: ['g-mastRow'],
  patchName: 'the tram stop', landmarkName: 'the Signal Mast', pick: 2, replyStep: 'why', replyId: 'listen', answer: '', later: '', laterIn: 'patch',
  likes: 'copper', keepsake: 'ks-mast', shot: 'patch',
  firstLine: { meet: '', patch: "Look, the tram stop's all green again!", landmark: '', friends: 'Is that present for me? For me!' },
};

/** Opens a fresh game for `topic`, returns { t, page, close }. */
async function open(topic) {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.setDefaultTimeout(300_000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('pageerror', e.message);
  });
  const t = makeT({ page, base, topic, out: OUT, errors, state: {} });
  await startTopic(page, base, topic, t);
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.pause.clear('blur');
    g.sim.weather.forceForTest?.('sunny', 1e9);
    (g.sim.state.clock ??= { offset: 0 }).offset += (0.42 - g.sim.clock.dayFraction()) * 2880;
  });
  return { t, page, close: () => browser.close() };
}

/** Runs the topic's check whose name holds `part`, logging what it found wrong (the shots are the point here). */
async function check(t, topic, part) {
  const name = Object.keys(topic.checks).find((n) => n.includes(part));
  t.problems.length = 0;
  try {
    await topic.checks[name](t);
  } catch (e) {
    t.problems.push(e.message.split('\n')[0]);
  }
  console.log(`${t.problems.length ? 'x' : 'ok'} ${name}`);
  for (const p of t.problems) console.log('   ', p);
}

const settle = async (page, ms = 2000) => {
  await page.waitForFunction(() => window.solarbloom.chunks.pending === 0, null, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(ms);
};
const shot = async (page, name, hide = true) => {
  const tag = hide ? await page.addStyleTag({ content: HIDE }) : null;
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88 });
  if (tag) await tag.evaluate((n) => n.remove());
  console.log('shot', name);
};
/** Bloombot stands `dz` south (dx east) of a spot, the follow camera turned by `yaw`, zoomed to `zoom`. */
const standBy = (page, x, z, yaw, zoom, dx = 0.5, dz = 3.5) =>
  page.evaluate(([x, z, yaw, zoom, dx, dz]) => {
    const g = window.solarbloom;
    g.bot.following = true;
    g.bot.teleport('g', x + dx, z + dz);
    g.bot.faceToward(x, z);
    g.camera.turnTo(yaw, true);
    g.camera.jumpZoom(zoom);
  }, [x, z, yaw, zoom, dx, dz]);
const landmarkAt = (page, region) =>
  page.evaluate((region) => {
    const lm = window.solarbloom.sim.areas.landmark(region);
    return { x: lm.x + lm.size / 2, z: lm.z + lm.size / 2, id: lm.id };
  }, region);
const pose = (page, region) =>
  page.evaluate((region) => {
    const g = window.solarbloom;
    const m = g.sim.areas.landmark(region);
    const v = m && g.machines?.views?.get(m.id);
    if (!v) return { view: false };
    const eul = (n) => { const e = n.getLocalEulerAngles(); return [e.x, e.y, e.z].map((a) => Math.round(a)); };
    return {
      tags: ['dormant', 'ready', 'awake'].filter((t) => v.root.tags.has(t)),
      leaves: v.lockLeaves?.map((x) => [x.side, eul(x.node)]),
      hands: v.dial?.map((d) => [d.minute ? 'minute' : 'hour', eul(d.hand)]),
      clock: [g.sim.clock.hour(), g.sim.clock.minute()],
    };
  }, region);
const rename = (from, to) => {
  if (existsSync(`${OUT}/${from}`)) renameSync(`${OUT}/${from}`, `${OUT}/${to}`);
};

try {
  // ── (a) the Sea Lock asleep and awake, and Tide's landmark scene; (b) the Clock Tower asleep ──
  if (parts.includes('saltwind')) {
    const topic = keeperRegion(TIDE);
    const { t, page, close } = await open(topic);
    try {
      await page.evaluate(() => {
        const s = window.solarbloom.sim;
        if (s.areas.fog('clockPlaza') === 'hidden') s.areas.reveal('clockPlaza');
        window.solarbloom.chunks.markAll();
      });
      const lock = await landmarkAt(page, 'saltwind');
      for (const yaw of [0, 180]) {
        await standBy(page, lock.x, lock.z, yaw, 2.2, 0.5, yaw ? -3.5 : 3.5);
        await settle(page);
        await shot(page, `a1-sealock-asleep-yaw${yaw}`);
      }
      console.log('sealock asleep', JSON.stringify(await pose(page, 'saltwind')));
      const clock = await landmarkAt(page, 'clockPlaza');
      for (const [yaw, zoom] of [[0, 2.6], [0, 1.6]]) {
        await standBy(page, clock.x, clock.z, yaw, zoom);
        await settle(page);
        await shot(page, `b-clock-asleep-zoom${zoom}`);
      }
      console.log('clock asleep', JSON.stringify(await pose(page, 'clockPlaza')));
      // the Sea Lock wakes as a player wakes it, and Tide's scene plays at its foot (shot at its first line)
      await check(t, topic, 'landmark scene plays');
      rename('wm-saltwind-landmark.png', 'a3-tide-landmark-scene-lock-gates-open.png');
      for (const yaw of [0, 180]) {
        await standBy(page, lock.x, lock.z, yaw, 2.2, 0.5, yaw ? -3.5 : 3.5);
        await settle(page);
        await shot(page, `a2-sealock-awake-yaw${yaw}`);
      }
      console.log('sealock awake', JSON.stringify(await pose(page, 'saltwind')));
    } finally {
      await close();
    }
  }

  // ── (c) the Elder Grove pond, and Moss's landmark scene ──
  if (parts.includes('grove')) {
    const topic = keeperRegion(MOSS);
    const { t, page, close } = await open(topic);
    try {
      const pondState = () =>
        page.evaluate(() => {
          const s = window.solarbloom.sim;
          const out = [];
          for (let x = -18; x < -16; x++) for (let z = -3; z < 0; z++) {
            const tl = s.grid.get('g', x, z);
            out.push(`${x},${z}:${tl.feature}/${tl.ground}`);
          }
          return out.join(' ');
        });
      console.log('pond before', await pondState());
      await standBy(page, -17, -1.5, 0, 2.4, 0.5, 4.5);
      await settle(page);
      await shot(page, 'c1-grove-pond-asleep');
      await check(t, topic, 'landmark scene plays');
      rename('wm-grove-landmark.png', 'c3-moss-landmark-scene-shears-pond.png');
      console.log('pond after', await pondState());
      for (const [name, x, z, yaw, dx, dz] of [['south', -17, -1.5, 0, 0.5, 4.5], ['east', -17, -1.5, 270, 4.5, 0.2], ['tree', -19.5, -3.5, 0, 1.5, 5]]) {
        await standBy(page, x, z, yaw, 2.4, dx, dz);
        await settle(page);
        await shot(page, `c2-grove-pond-awake-${name}`);
      }
    } finally {
      await close();
    }
  }

  // ── (d) the tram sign keepsake; (f) the build-view tip over the restored tram stop ──
  // 'sign': only the friends scene, its shots named -fixed (the sign drawn in Pylon's hands, then Bloombot's)
  const signOnly = parts.includes('sign');
  if (parts.includes('mast') || signOnly) {
    const topic = keeperRegion(PYLON);
    const { t, page, close } = await open(topic);
    try {
      await check(t, topic, 'turns green');
      if (!signOnly) rename('wm-mast-patch.png', 'f0-tram-stop-patch-scene.png');
      if (!signOnly) {
      // (f) paving in hand over the green tram stop, then grass in hand over a road square in it
      const sq = await page.evaluate(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const p = s.keepers.region('pylon').patch;
        const tiles = [...s.keepers.patchTiles('pylon')];
        const mid = tiles.find((tl) => tl.x === p.x + Math.floor(p.w / 2) && tl.z === p.z + Math.floor(p.d / 2)) ?? tiles[0];
        const pave = tiles.find((tl) => tl.feature === 'paving' && !tl.blocked && !tl.occupantId) ?? mid;
        const road = tiles.find((tl) => tl.feature === 'road' && !tl.blocked && !tl.occupantId);
        g.bot.teleport('g', mid.x + 0.5, mid.z + p.d / 2 + 1.5);
        g.bot.faceToward(mid.x + 0.5, mid.z + 0.5);
        return { pave: [pave.x, pave.z, pave.feature], road: road ? [road.x, road.z] : null, p };
      });
      console.log('tram stop squares', JSON.stringify(sq));
      // Stone in the pack, so the slabs can be taken (a piece Bloombot can't pay for stays in the menu)
      await page.evaluate(() => window.solarbloom.sim.inventory.add('stone', 40));
      await settle(page, 1500);
      const tip = () => page.evaluate(() => document.querySelector('#tip')?.innerText ?? '');
      const take = async (tool, group) => {
        for (let i = 0; i < 2; i++) {
          const ok = await takeWithMouse(t, 'paths', tool, group).catch((e) => (console.log('take', tool, e.message.split('\n')[0]), false));
          if (ok) return true;
          console.log('take failed', tool, JSON.stringify(await page.evaluate(() => {
            const g = window.solarbloom;
            return { tool: g.hud.currentTool, menu: !!document.querySelector('#buildMenu.open'), at: g.hud.buildMenu.at, pieces: [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool + (c.classList.contains('locked') ? '(locked)' : '')), paused: g.pause.list?.(), story: g.story.playing, pauseMenu: !!document.querySelector('#menu.open') };
          })));
          await page.evaluate(() => { const g = window.solarbloom; g.hud.buildMenu.close(); g.syncPanelPause(); });
          await stopBuilding(t, { home: false });
          await page.waitForTimeout(1000);
        }
        return false;
      };
      const slabs = await take('ground:garden-slabs');
      if (slabs) {
        await pointAt(t, sq.pave[0], sq.pave[1]);
        await page.waitForTimeout(600);
        console.log('tip (paving in hand):', JSON.stringify(await tip()));
        await shot(page, 'f1-build-tip-paving-over-green-tram-stop', false);
        await stopBuilding(t, { home: false });
      } else console.log('could not take garden slabs');
      if (sq.road && (await take('ground:park-lawn', 'grass'))) {
        await pointAt(t, sq.road[0], sq.road[1]);
        await page.waitForTimeout(600);
        console.log('tip (grass in hand, road square):', JSON.stringify(await tip()));
        await shot(page, 'f2-build-tip-grass-over-green-road', false);
        await stopBuilding(t, { home: false });
      }
      }
      // (d) friends with Pylon: the sign held out, then hugged
      await page.evaluate(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.keepers.pylon = { step: 'settled', hearts: 2 };
        const d = s.keepers.def('pylon');
        g.bot.teleport('g', d.x + 0.5, d.z + 2.2);
        g.bot.faceToward(d.x + 0.5, d.z + 0.5);
      });
      await page.waitForFunction(() => {
        const g = window.solarbloom;
        const k = g.sim.keepers.pose('pylon');
        return Math.hypot(k.x - g.bot.pose.x, k.z - g.bot.pose.z) < 3;
      }, null, { timeout: 90_000 }).catch(() => {});
      const r = await page.evaluate(() => {
        const s = window.solarbloom.sim;
        s.inventory.add('copper', 1);
        return s.keepers.interact('pylon');
      });
      console.log('gift', r);
      await page.waitForFunction(() => window.solarbloom.story.runner.scene?.id === 'friends-pylon', null, { timeout: 60_000 }).catch(() => {});
      const stepId = () => page.evaluate(() => { const r = window.solarbloom.story.runner; return { id: r.now?.beat?.step?.id ?? null, v: r.view }; });
      // who holds the sign, where, and the scene camera's lens and distance from it
      const held = () =>
        page.evaluate(() => {
          const g = window.solarbloom;
          const h = g.actors?.heldItem;
          const c = g.camera.entity.getPosition();
          const r = (n) => Math.round(n * 100) / 100;
          const f = g.camera.entity.forward;
          const cam = { pos: [r(c.x), r(c.y), r(c.z)], fwd: [r(f.x), r(f.y), r(f.z)], target: [r(g.camera.target.x), r(g.camera.target.y), r(g.camera.target.z)], yaw: r(g.camera.heading), pitch: r(g.camera.explorePitchNow), zoom: r(g.camera.zoomTarget), max: r(g.camera.maxZoom) };
          return h ? { holder: h.holder, model: h.model, at: [r(h.at.x), r(h.at.y), r(h.at.z)], front: [r(h.front.x), r(h.front.z)], dist: r(Math.hypot(c.x - h.at.x, c.y - h.at.y, c.z - h.at.z)), fov: r(g.camera.fovOverride ?? -1), bot: g.bot.visuals.gesturing ?? null, cam, botAt: g.bot.world().map(r) } : null;
        });
      const fixed = signOnly ? '-fixed' : '';
      for (let i = 0; i < 40; i++) {
        const s = await stepId();
        if (!s.id && !(await page.evaluate(() => window.solarbloom.story.playing))) break;
        if (s.id === 'sign' && s.v.kind === 'line') {
          if (!s.v.done) {
            await page.keyboard.press('KeyE');
            await page.waitForTimeout(200);
          }
          await page.waitForTimeout(2400); // the hold-out gesture plays, the camera comes in on the sign
          console.log('held out', JSON.stringify(await held()));
          await shot(page, `d1-friends-pylon-sign-held-out${fixed}`, false);
          await page.keyboard.press('KeyE');
          // Bloombot reaches out (1.85 s), then takes the sign and hugs it
          await page.waitForTimeout(1200);
          console.log('reaching', JSON.stringify(await held()));
          if (signOnly) await shot(page, 'd1b-friends-pylon-sign-reaching-fixed', false);
          await page.waitForTimeout(1900);
          console.log('hugged', JSON.stringify(await held()));
          await shot(page, `d2-friends-pylon-sign-hugged${fixed}`, false);
          await page.waitForTimeout(1500);
          console.log('after', JSON.stringify(await held()), 'playing', await page.evaluate(() => window.solarbloom.story.playing));
          await shot(page, `d3-friends-pylon-sign-hugged-later${fixed}`, false);
          continue;
        }
        if (s.v.kind === 'reply') await page.keyboard.press('Enter');
        else await page.keyboard.press('KeyE');
        await page.waitForTimeout(500);
      }
      for (let i = 0; i < 20 && (await page.evaluate(() => window.solarbloom.story.playing)); i++) {
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(400);
      }
      console.log('has keepsake', await page.evaluate(() => window.solarbloom.sim.state.salvage.items?.includes('ks-mast')));
      await page.waitForTimeout(800);
      // after the scene: nothing left floating
      console.log('held after the scene', JSON.stringify(await held()), 'held entities', await page.evaluate(() => window.solarbloom.app.root.find((e) => e.name?.startsWith?.('held-')).length));
      if (signOnly) await shot(page, 'd3b-friends-pylon-after-scene-fixed', false);
      // the Collection page
      else {
      await page.keyboard.press('Tab');
      if (await page.waitForSelector('#bpScreen.open', { timeout: 5000 }).then(() => true, () => false)) {
        for (let i = 0; i < 7; i++) {
          const tab = await page.evaluate(() => document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent);
          if (tab === 'Collection') break;
          await page.click('#bpScreen [role=tab]:has-text("Collection")').catch(() => page.keyboard.press('KeyE'));
          await page.waitForTimeout(400);
        }
        await page.waitForTimeout(800);
        await shot(page, 'd4-collection-page', false);
        const card = await page.$('#bpScreen :text("Tram sign")');
        if (card) {
          await card.hover().catch(() => {});
          await card.click().catch(() => {});
          await page.waitForTimeout(800);
          await shot(page, 'd5-collection-tram-sign', false);
        }
      } else console.log('backpack did not open');
      }
    } finally {
      await close();
    }
  }

  // ── (b) the Clock Tower asleep, close: the follow camera at its closest step, Bloombot near its foot ──
  if (parts.includes('clock')) {
    const topic = { topic: 'wm-clock', storyPlayed: true, quiet: true, settings: { hints: false } };
    const { page, close } = await open(topic);
    try {
      await page.evaluate(() => {
        const s = window.solarbloom.sim;
        s.areas.clear('park', true);
        for (const gate of ['g-saltwind', 'g-clockPlaza']) s.gates.open(gate, true);
        for (const r of ['saltwind', 'clockPlaza']) if (s.areas.fog(r) === 'hidden') s.areas.reveal(r);
        window.solarbloom.chunks.markAll();
      });
      const clock = await landmarkAt(page, 'clockPlaza');
      for (const [name, dz] of [['near', 2.5], ['far', 4.5]]) {
        await page.evaluate(([x, z]) => {
          const g = window.solarbloom;
          g.bot.following = true;
          g.bot.teleport('g', x, z);
          g.bot.faceToward(x, z - 3);
          g.camera.turnTo(0, true);
          g.zoomStep = 0;
          g.camera.jumpZoom(4.3);
        }, [clock.x, clock.z + dz]);
        await settle(page);
        await shot(page, `b-clock-asleep-${name}`);
      }
      console.log('clock asleep', JSON.stringify(await pose(page, 'clockPlaza')));
    } finally {
      await close();
    }
  }

  // ── (e) the park's plaza dead, then restored ──
  if (parts.includes('park')) {
    const topic = { topic: 'wm-park', storyPlayed: true, quiet: true, settings: { hints: false } };
    const { page, close } = await open(topic);
    try {
      const lm = await page.evaluate(() => window.solarbloom.sim.areas.info('park').landmark);
      const spots = [['south', lm[0] + 0.5, lm[1] + 6.5, 0], ['north', lm[0] + 1.5, lm[1] - 4.5, 180]];
      const standAt = (x, z, yaw) =>
        page.evaluate(([x, z, yaw]) => {
          const g = window.solarbloom;
          g.bot.following = true;
          g.bot.teleport('g', Math.floor(x), Math.floor(z));
          Object.assign(g.bot.pose, { x, z, facing: -Math.PI / 2 });
          g.camera.turnTo(yaw, true);
          g.camera.jumpZoom(3.2);
        }, [x, z, yaw]);
      for (const phase of ['dead', 'restored']) {
        if (phase === 'restored')
          await page.evaluate(() => {
            const g = window.solarbloom;
            for (const q of g.sim.areas.tiles('park')) if (q.ground !== 'restored' && !q.blocked && q.feature !== 'water') g.sim.restoration.complete(q, 'pulse', undefined, true);
            g.chunks.markAll();
          });
        await settle(page, 4000);
        for (const [spot, x, z, yaw] of spots) {
          await standAt(x, z, yaw);
          await settle(page);
          await shot(page, `e-park-plaza-${phase}-${spot}`);
        }
      }
    } finally {
      await close();
    }
  }
} finally {
  await server.httpServer.close();
}
