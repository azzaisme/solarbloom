// The four "how the island comes back" clips for docs/itch/capture-itch.mjs (`clips`): salvage scrap, pulse dead
// ground to grass, wake a Keeper, grow crops with water and power. Each is played in the real game with the real keys
// where a key does it (E to salvage and wake, Space to pulse), recorded with the world slowed down so every frame lands
// on time however slow the browser is, from the follow camera with the HUD off.

/** Frames per second of a clip, and how far the world is slowed while it records. */
const FPS = 20;
const SLOW = 0.08;

/** Puts the page in clip mode: the HUD and the game's own pointers off, the follow camera framed on bloombot. */
async function setUp(page, { x, z, face, yaw, pitch, zoom, time }) {
  await page.evaluate(
    ([shot, time]) => {
      const g = window.solarbloom;
      document.body.classList.add('photo');
      // nothing of the game's own pointers in the picture: the hover frame, the reach ring, the waymark, the trail
      for (const k of ['showFrame', 'showGhost', 'showRadius', 'showOutline', 'showPath']) g.overlays[k] = () => {};
      g.overlays.hideFrame();
      g.overlays.hideGhost();
      g.overlays.hideRadius();
      g.overlays.showGrid(false);
      g.waymark.hide();
      g.trail.clear();
      window.itch.time(window.itchTime[time]);
      window.itch.frame(shot);
    },
    [{ x, z, face, yaw, pitch, zoom }, time],
  );
  await page.waitForTimeout(8000);
  // framed again once the world has settled (the follow camera eases back to the game's zoom in the meantime)
  await page.evaluate((shot) => {
    window.solarbloom.pause?.clear?.('blur');
    window.itch.frame(shot);
  }, { x, z, face, yaw, pitch, zoom });
}

/**
 * Records `seconds` of the world at FPS into `dir` (0000.png …), slowed down. `events[frame]` runs just before that
 * frame is waited for (a key, a sim call).
 */
async function record(page, dir, seconds, events = {}) {
  const clock = () => page.evaluate(() => window.solarbloom.vfx.clock);
  await page.evaluate((k) => (window.solarbloom.app.timeScale = k), SLOW);
  const start = await clock();
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) {
    if (events[i]) await events[i]();
    await page.waitForFunction((u) => window.solarbloom.vfx.clock >= u, start + i / FPS, { polling: 'raf' });
    await page.evaluate(() => {
      const g = window.solarbloom;
      g.waymark.hide();
      g.trail.clear();
    });
    await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.png` });
  }
  await page.evaluate(() => (window.solarbloom.app.timeScale = 1));
  console.log(`  ✓ ${n} frames in ${dir}`);
}

/** Bloombot at (x, z) facing (tx, tz): the heading for `face` (0 = north, 90 = west, as the camera's yaw). */
const heading = (x, z, tx, tz) => ((Math.atan2(-(tx - x), -(tz - z)) * 180) / Math.PI + 360) % 360;

export const CLIPS = [
  {
    // a new garden: bloombot beside a salvage pile in the park, pressing E three times; the pile shrinks
    name: 'salvage',
    world: 'fresh',
    crop: [0.6, 0.5, 0.55],
    fps: FPS,
    still: 34,
    async run(page, dir) {
      const spot = await page.evaluate(() => {
        const s = window.solarbloom.sim;
        const p = window.solarbloom.bot.pose;
        // the nearest pile with plenty left that bloombot can salvage now, and a free tile beside it
        let best;
        for (let r = 1; r < 30 && !best; r++)
          for (let dz = -r; dz <= r && !best; dz++)
            for (let dx = -r; dx <= r && !best; dx++) {
              const cx = Math.floor(p.x) + dx, cz = Math.floor(p.z) + dz;
              const pile = s.salvage.pileAt(cx, cz);
              if (!pile || pile.dig || s.salvage.problem(pile.id) || s.salvage.left(pile.id) < 3) continue;
              // a free cell beside this cell of the pile (bloombot salvages the cell in front of it)
              for (const [ax, az] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
                const t = s.grid.get('g', cx + ax, cz + az);
                if (t && !t.blocked && !t.occupantId && t.feature !== 'water' && !s.salvage.pileAt(t.x, t.z)) {
                  best = { pile: pile.id, px: cx + 0.5, pz: cz + 0.5, x: t.x + 0.5, z: t.z + 0.5 };
                  break;
                }
              }
            }
        return best;
      });
      if (!spot) throw new Error('no salvage pile near bloombot');
      const face = heading(spot.x, spot.z, spot.px, spot.pz);
      await setUp(page, { x: spot.x, z: spot.z, face, yaw: (face + 50) % 360, pitch: 24, zoom: 1.8, time: 'morning' });
      const before = await page.evaluate((id) => window.solarbloom.sim.salvage.left(id), spot.pile);
      // salvage is a hold (about 0.6 s of game time): E held for a second of game time, three times
      const down = () => page.keyboard.down('KeyE');
      const up = () => page.keyboard.up('KeyE');
      await record(page, dir, 4.4, { 4: down, 24: up, 30: down, 50: up, 56: down, 76: up });
      const after = await page.evaluate((id) => window.solarbloom.sim.salvage.left(id), spot.pile);
      console.log(`  pile ${spot.pile}: ${before} → ${after}`);
      if (after >= before) throw new Error('the salvage key salvaged nothing');
    },
  },
  {
    // a new garden: open dead ground in the park; a wide pulse (Space) heals a patch and it grows in
    name: 'pulse',
    world: 'fresh',
    crop: [0.75, 0.5, 0.55],
    fps: FPS,
    still: 40,
    async run(page, dir) {
      const spot = await page.evaluate(() => {
        window.solarbloom.sim.state.upgrades.broadPulse = 1; // Wider pulse: one tap heals a patch
        return window.itch.deadSpot();
      });
      if (!spot) throw new Error('no open dead ground in the park');
      await setUp(page, { ...spot, face: 0, yaw: 20, pitch: 34, zoom: 0.95, time: 'morning' });
      const space = () => page.keyboard.press('Space');
      await record(page, dir, 4.5, { 8: space, 48: space });
      const healed = await page.evaluate(({ x, z }) => {
        const s = window.solarbloom.sim;
        let n = 0;
        for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) n += s.grid.get('g', Math.floor(x) + dx, Math.floor(z) + dz)?.ground === 'restored' ? 1 : 0;
        return n;
      }, spot);
      console.log(`  ${healed} tiles restored round the pulse`);
      if (!healed) throw new Error('the pulse healed nothing');
    },
  },
  {
    // the earned island, in Elder Grove's green: Moss dozing on its seat (put back to sleep for the clip); bloombot,
    // facing it, pulses it (it stirs), then E with scrap in hand wakes it: it gets up and waves
    name: 'keeper',
    world: 'late',
    fps: FPS,
    still: 62,
    async run(page, dir) {
      const ID = 'moss';
      const spot = await page.evaluate((id) => {
        const g = window.solarbloom;
        const s = g.sim;
        const d = s.keepers.def(id);
        window.itch.heal(d.x, d.z, 12);
        // asleep again, at home, its view drawn afresh (an awake Keeper's view keeps where it last wandered)
        s.state.salvage.keepers[id] = { step: 'asleep' };
        s.keepers.poses.delete(id);
        const v = g.keepers.views.get(id);
        if (v) {
          v.root.destroy();
          g.keepers.views.delete(id);
        }
        s.inventory.add('scrap', 12);
        const k = s.keepers.pose(id);
        // the free tile in front of it (it faces north): bloombot there faces it, its face toward the camera
        for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
          const t = s.grid.get('g', Math.floor(k.x) + dx, Math.floor(k.z) + dz);
          if (t && !t.blocked && !t.occupantId && t.feature !== 'water') return { x: t.x + 0.5, z: t.z + 0.5, kx: k.x, kz: k.z };
        }
      }, ID);
      if (!spot) throw new Error(`nowhere to stand by ${ID}`);
      const face = heading(spot.x, spot.z, spot.kx, spot.kz);
      await setUp(page, { x: spot.x, z: spot.z, face, yaw: (face + 70) % 360, pitch: 14, zoom: 1.7, time: 'morning' });
      // close on the two of them from the side, the camera held there (as photo mode holds it): the follow camera's
      // boom is kept back by the grove's walls and trees, so it can't come this close by itself
      await page.evaluate(([spot, yaw]) => {
        const g = window.solarbloom;
        const [, y] = g.sim.grid.tileWorld(g.sim.grid.get('g', Math.floor(spot.kx), Math.floor(spot.kz)));
        const c = g.camera;
        const t = [(spot.x + spot.kx) / 2, y - 0.55, (spot.z + spot.kz) / 2];
        c.restore({ ...c.snapshot(), target: t, goal: t, yaw, yawGoal: yaw, zoom: 4.6, zoomGoal: 4.6, maxZoom: 4.6, pitchOffset: 12, held: true });
      }, [spot, (face + 70) % 360]);
      await page.waitForTimeout(1500);
      const stir = () => page.evaluate((id) => window.solarbloom.sim.keepers.pulse(id), ID);
      const wake = () => page.keyboard.press('KeyE');
      await record(page, dir, 4.5, { 4: stir, 18: wake });
      const step = await page.evaluate((id) => window.solarbloom.sim.keepers.step(id), ID);
      console.log(`  ${ID} is ${step}`);
      if (step === 'asleep') throw new Error(`${ID} did not wake`);
    },
  },
  {
    // the earned island: a bed of planters beside the mill race (water), with solar panels and a wind turbine
    // (power); the crops grow from seed to ripe (a time-lapse: the beds' growth is stepped, the rest plays as is)
    name: 'crops',
    world: 'late',
    crop: [0.8, 0.5, 0.45],
    fps: FPS,
    still: 79,
    async run(page, dir) {
      const spot = await page.evaluate(() => {
        const g = window.solarbloom;
        const s = g.sim;
        window.itch.heal(-3, 30, 14);
        // a 4 × 2 block of free healed ground with water in reach, nearest the mill race
        const free = (x, z) => {
          const t = s.grid.get('g', x, z);
          return t && !t.blocked && !t.occupantId && !t.prop && t.feature !== 'water' && t.feature !== 'paving' && t.ground === 'restored' && s.water.isWatered(t);
        };
        let at;
        for (let r = 0; r < 16 && !at; r++)
          for (let dz = -r; dz <= r && !at; dz++)
            for (let dx = -r; dx <= r && !at; dx++) {
              const x = -3 + dx, z = 30 + dz;
              let ok = true;
              for (let j = 0; j < 2 && ok; j++) for (let i = 0; i < 4; i++) if (!free(x + i, z + j)) ok = false;
              if (ok) at = { x, z };
            }
        if (!at) return undefined;
        const check = s.build.check.bind(s.build);
        const pay = s.inventory.pay.bind(s.inventory);
        s.build.check = () => ({ ok: true, cost: {}, spotOk: true });
        s.inventory.pay = () => true;
        const beds = [];
        const crops = ['sunflower', 'tomato', 'sweetcorn', 'pumpkin', 'sunflower', 'sweetcorn', 'tomato', 'pumpkin'];
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 4; i++) {
            const m = s.build.place('planter', 'g', at.x + i, at.z + j);
            if (m) beds.push([m.id, crops[beds.length]]);
          }
        // power beside it: panels and a turbine on free ground nearby
        let power = 0;
        for (let r = 2; r < 8 && power < 3; r++)
          for (const [dx, dz] of [[-r, 0], [4 + r - 1, 0], [-r, 1], [4 + r - 1, 1]]) {
            if (power >= 3) break;
            const t = s.grid.get('g', at.x + dx, at.z + dz);
            if (!t || t.blocked || t.occupantId || t.feature === 'water') continue;
            if (s.build.place(power === 2 ? 'windTurbine' : 'solar', 'g', t.x, t.z)) power++;
          }
        s.build.check = check;
        s.inventory.pay = pay;
        for (const [id, crop] of beds) s.farm.write(s.farm.bedById(id), { ...s.farm.bed(s.farm.bedById(id)), crop, grown: 0 });
        window.itchBeds = beds;
        return { x: at.x + 2, z: at.z + 3.5, beds: beds.length, power };
      });
      if (!spot || spot.beds < 8) throw new Error(`no room for the bed of planters (${JSON.stringify(spot)})`);
      console.log(`  ${spot.beds} planters, ${spot.power} power pieces`);
      await setUp(page, { x: spot.x, z: spot.z, face: 0, yaw: 0, pitch: 34, zoom: 1.5, time: 'day' });
      // each frame the beds grow a step (seed at frame 6, ripe by frame 70), then hold
      const events = {};
      for (let i = 6; i <= 70; i += 2)
        events[i] = () =>
          page.evaluate((k) => {
            const s = window.solarbloom.sim;
            const DAYS = { sunflower: 3, tomato: 3, sweetcorn: 3, pumpkin: 5 };
            for (const [id, crop] of window.itchBeds) {
              const m = s.farm.bedById(id);
              s.farm.write(m, { ...s.farm.bed(m), crop, grown: DAYS[crop] * k });
              s.bus.emit('planter.changed', { machineId: id });
            }
          }, Math.min(1, (i - 6) / 64));
      await record(page, dir, 4.5, events);
    },
  },
];
