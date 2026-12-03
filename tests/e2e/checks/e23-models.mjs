// E23.10.2 (#406, #464–#468): the E23 models and Bloombot's new clips in the real game. Checks every E23 model on
// disk loads in the game, sets them out beside Bloombot in the park (machines, fences, farmland, animals, Keepers on
// benches, each crop ripe and growing), plays each new Bloombot clip, and saves shots to docs/review/e2e/e23-models/.
// Look at them: this proves the files load and draw in the engine. Placing them for real is each system's job.
// Converted from e23-models.e2e.mjs.
import { readdirSync, readFileSync } from 'node:fs';

const MACHINES = ['charger', 'compost-bin', 'watering-can'];
const B1 = ['battery', 'wind-turbine', 'large-solar-array', 'pump', 'desalination-plant', 'sprinkler', 'feed-tank'];
const CROPS = ['seedling', 'radish', 'lettuce', 'potato', 'beans', 'tomato', 'sweetcorn', 'pumpkin', 'sunflower', 'watercress', 'rice', 'lavender', 'mint', 'moonflower', 'flowers', 'sea-kale'].map((c) => `crop-${c}`);
const B2 = ['bio-digester', 'greenhouse', 'beehive', 'mushroom-log', 'hedgehog-house', 'bird-box', 'bat-box'];
const STYLES = ['picket', 'willow', 'pipe', 'stone', 'hedge'];
const FENCES = [...STYLES.flatMap((s) => ['run', 'post', 'gate'].map((p) => `fence-${s}-${p}`)), 'trellis'];
// B4: the animals live in assets/raw/models/visitors/ (the wildlife visitors load them, #544); fed in by hand here
const ANIMALS = ['fox', 'hedgehog', 'squirrel', 'otter', 'owl', 'magpie', 'frog', 'bumblebee', 'songbird', 'koi', 'heron', 'badger', 'kingfisher', 'butterfly', 'swallowtail', 'fawn'];
const B3 = ['research-station', 'assembler', 'mulcher', 'hopper-composter', 'auto-feeder', 'seed-drill', 'forecast-board'];
// B5: the ten Keepers, with Bloombot's sitting clips retargeted onto their own rigs (assets/tools/retarget_keeper_clips.mjs)
const KEEPERS = ['atlas', 'fern', 'gable', 'moss', 'pylon', 'sluice', 'tally', 'tide', 'tock', 'vega'].map((k) => `keeper-${k}`);
const KEEPER_CLIPS = 'idle,sit,sit-down,sleep,stand-up,wave';
const CLIPS = ['meditate', 'sit-down', 'sit', 'stand-up', 'doze'];

export default {
  topic: 'e23-models',
  about: "Every E23 model, animal and Keeper loads and draws in the game, and Bloombot's E23 clips play.",
  areas: ['bot', 'build', 'farm', 'garden'],
  setup: async (t) => {
    await t.page.waitForFunction(() => window.solarbloom.models?.ready);
    // models made but not drawn yet wait in assets/raw/models/pending (never fetched at startup): fed in by hand, as
    // the animals and Keepers are, so they can still be set out and looked at here
    const b64 = (path) => readFileSync(path).toString('base64');
    const pending = Object.fromEntries(
      readdirSync('assets/raw/models/pending')
        .filter((f) => f.endsWith('.glb') && !f.includes('.lod1'))
        .map((f) => [f.slice(0, -4), b64(`assets/raw/models/pending/${f}`)]),
    );
    t.state.pending = Object.keys(pending);
    const animals = Object.fromEntries(ANIMALS.map((n) => [n, b64(`assets/raw/models/visitors/${n}.glb`)]));
    const keepers = Object.fromEntries(KEEPERS.map((n) => [n, b64(`assets/raw/models/final/${n}.glb`)]));
    await t.run(async ({ pending, animals, keepers }) => {
      const g = window.solarbloom;
      const load = (files, into) =>
        Promise.all(
          Object.entries(files).map(
            ([n, b64]) =>
              new Promise((done) => {
                const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
                const url = URL.createObjectURL(new Blob([bin], { type: 'model/gltf-binary' }));
                g.app.assets.loadFromUrlAndFilename(url, `${n}.glb`, 'container', (err, asset) => {
                  if (!err && asset) into[n] = asset;
                  done();
                });
              }),
          ),
        );
      g.__pending = {};
      g.__animals = {};
      await load(pending, g.__pending);
      await load(animals, g.__animals);
      await load(keepers, g.__animals);
      // one way to make any of them, wherever it lives
      g.__make = (n) => (g.models.has(n) ? g.models.instantiate(n) : g.__pending[n]?.resource.instantiateRenderEntity());
      // Bloombot by the fountain, the park restored round it, the camera close (near zoom, the default angle)
      const s = g.sim;
      s.areas.clear('park', true);
      const f = s.state.machines.find((m) => m.type === 'core' && s.areas.areaOf(m) === 'park');
      g.bot.teleport(f.roofId, f.x + f.size / 2, f.z + f.size + 4);
      g.camera.jumpZoom(g.camera.minZoom);
    }, { pending, animals, keepers });
    await t.settle(1000);
  },
  checks: {
    'every E23 machine and power and water model loads, and draws': async (t) => {
      await expectLoaded(t, [...MACHINES, ...B1]);
      await zoom(t, 'near');
      await layout(t, [{ away: 1.6, gap: 1.6, items: MACHINES.map((name) => ({ name })) }]);
      await t.shot('machines');
      // batch B1, the small machines: battery, pump, sprinkler, feed tank (one tile each), close in
      await layout(t, [{ away: 1.3, gap: 1.05, items: ['battery', 'pump', 'sprinkler', 'feed-tank'].map((name) => ({ name })) }]);
      await t.shot('power-water');
      // the big ones: wind turbine (4 m), solar array, desalination plant, with the camera pulled back
      await zoom(t, 1.2);
      await layout(t, [{ away: 3.2, gap: 3.0, items: ['wind-turbine', 'large-solar-array', 'desalination-plant'].map((name) => ({ name })) }]);
      await t.shot('power-water-big');
      await clear(t);
    },
    'every E23 farm model loads, and draws': async (t) => {
      await expectLoaded(t, B2);
      await zoom(t, 'near');
      await layout(t, [{ away: 1.4, gap: 1.0, items: ['beehive', 'mushroom-log', 'hedgehog-house', 'bird-box', 'bat-box'].map((name) => ({ name })) }]);
      await t.shot('farm');
      await zoom(t, 1.2);
      await layout(t, [{ away: 3.0, gap: 3.2, items: ['bio-digester', 'greenhouse'].map((name) => ({ name })) }]);
      await t.shot('farm-big');
      await clear(t);
    },
    'every E23 crafting and automation model loads, and draws': async (t) => {
      await expectLoaded(t, B3);
      await zoom(t, 1.2);
      await layout(t, [{ away: 2.6, gap: 2.2, items: ['research-station', 'assembler', 'forecast-board'].map((name) => ({ name })) }]);
      await t.shot('crafting-big');
      await zoom(t, 'near');
      await layout(t, [{ away: 1.4, gap: 1.15, items: ['mulcher', 'hopper-composter', 'seed-drill', 'auto-feeder'].map((name) => ({ name })) }]);
      await t.shot('crafting');
      await clear(t);
    },
    'every fence and the trellis load, and draw by day and by night': async (t) => {
      await expectLoaded(t, FENCES);
      await zoom(t, 1.2);
      // #466: each style a short run along tile edges (post, run, gate opened 70°, run, post), the trellis beside them
      await layout(
        t,
        STYLES.map((st, r) => ({
          away: 1.2 + r * 1.25,
          gap: 1,
          items: [
            { name: `fence-${st}-post`, at: -1.5 }, { name: `fence-${st}-run`, at: -1 }, { name: `fence-${st}-post`, at: -0.5 },
            { name: `fence-${st}-gate`, at: 0, open: r % 2 ? 0 : 70 }, { name: `fence-${st}-post`, at: 0.5 }, { name: `fence-${st}-run`, at: 1 },
            { name: `fence-${st}-post`, at: 1.5 }, ...(r === 2 ? [{ name: 'trellis', at: 2.6 }] : []),
          ],
        })),
      );
      await dayAndNight(t, 'fences');
      await clear(t);
    },
    'every fence gate has its swinging part': async (t) => {
      const gateParts = await t.run((st) => st.map((s) => !!window.solarbloom.__make(`fence-${s}-gate`)?.findByName('gate')), STYLES);
      t.expect(gateParts.every(Boolean), `the gates' swinging parts (${STYLES.join(', ')}): ${gateParts.join(', ')}`);
    },
    'farmland draws a field in all three states, by day and by night': async (t) => {
      await clear(t);
      await zoom(t, 0.9);
      // #466: an irregular field in front of Bloombot, a band of each state (dry, watered, fertilised from left to
      // right), its edges fading into the ground
      const field = await t.run(() => {
        const g = window.solarbloom;
        const p = g.bot.visuals.root.getPosition();
        const f = g.app.root.findComponents('camera')[0].entity.forward;
        const fl = Math.hypot(f.x, f.z) || 1;
        const cx = Math.floor(p.x + (f.x / fl) * 4), cz = Math.floor(p.z + (f.z / fl) * 4);
        const tiles = [];
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -4; dx <= 4; dx++) {
            if ((dz === -2 && dx > 2) || (dz === 2 && dx < -2) || (dz === 2 && dx === 4)) continue; // a ragged outline
            tiles.push({ x: cx + dx, z: cz + dz, y: p.y, state: dx < -1 ? 'dry' : dx < 2 ? 'watered' : 'fertilised' });
          }
        g.farmland.set(tiles);
        return { n: tiles.length, parts: g.farmland.root.children.length };
      });
      t.expect(field.n > 30 && field.parts === 3, `farmland: ${field.n} tiles, ${field.parts} meshes (wanted over 30 and 3)`);
      try {
        await dayAndNight(t, 'farmland');
      } finally {
        await t.run(() => window.solarbloom.farmland.set([]));
      }
    },
    'every animal loads in the game, and draws': async (t) => {
      const got = await t.run(() => Object.keys(window.solarbloom.__animals));
      const missing = ANIMALS.filter((n) => !got.includes(n));
      t.expect(!missing.length, `animals that did not load: ${missing.join(', ')}`);
      await zoom(t, 'near');
      for (const [k, set] of [ANIMALS.slice(0, 8), ANIMALS.slice(8)].entries()) {
        // the first eight in their idle, the rest in their sit (each clip running in the engine)
        await layout(t, [{ away: 1.6, gap: 0.85, items: set.filter((n) => got.includes(n)).map((name) => ({ name, animal: true, clip: k ? 'sit' : 'idle' })) }]);
        await t.settle(500);
        await t.shot(`animals-${k + 1}`);
      }
      await clear(t);
    },
    'every animal has its four clips': async (t) => {
      const clipNames = await t.run((names) => names.map((n) => [n, window.solarbloom.__animals[n]?.resource.animations.map((c) => c.resource?.name ?? c.name).sort().join(',') ?? '']), ANIMALS);
      // the songbird also flies with its flock (a fly clip since 5d7426bc); every other animal has the four alone
      const want = (n) => (n === 'songbird' ? 'climb,fly,follow,idle,sit' : 'climb,follow,idle,sit');
      const wrong = clipNames.filter(([n, c]) => c !== want(n));
      t.expect(!wrong.length, `animals without climb, follow, idle and sit (and the songbird's fly): ${wrong.map(([n, c]) => `${n} (${c})`).join('; ')}`);
    },
    'every Keeper loads with its clips, and sits on a bench': async (t) => {
      const gotK = await t.run((names) => names.map((n) => [n, window.solarbloom.__animals[n] ? window.solarbloom.__animals[n].resource.animations.map((c) => c.resource?.name ?? c.name).sort().join(',') : '']), KEEPERS);
      const wrong = gotK.filter(([, c]) => c !== KEEPER_CLIPS);
      t.expect(!wrong.length, `Keepers without ${KEEPER_CLIPS}: ${wrong.map(([n, c]) => `${n} (${c})`).join('; ')}`);
      await zoom(t, 'near');
      // five at a time sat on a park bench in the retargeted `sit`, and one mid `sit-down`
      for (const [k, set] of [KEEPERS.slice(0, 5), KEEPERS.slice(5)].entries()) {
        const at = (i) => (i - 2) * 1.0;
        await layout(t, [
          {
            away: 1.7,
            gap: 1,
            items: set.flatMap((name, i) => [
              { name: 'bench', at: at(i), scale: 0.58 }, // as the park draws benches (ChunkRenderer)
              ...(gotK.find(([n, c]) => n === name && c) ? [{ name, animal: true, clip: k === 1 && i === 4 ? 'sit-down' : 'sit', at: at(i), scale: 0.95 }] : []), // KeeperVisuals' MODEL_SCALE
            ]),
          },
        ]);
        await t.settle(k === 1 ? 1200 : 1500);
        await t.shot(`keepers-sit-${k + 1}`);
      }
      await clear(t);
    },
    'every crop model loads, ripe and growing': async (t) => {
      await expectLoaded(t, CROPS);
      await zoom(t, 'near');
      // ripe (back row) and growing (front row: fruit hidden, scaled down) in two sets of eight
      for (const [k, set] of [CROPS.slice(0, 8), CROPS.slice(8)].entries()) {
        await layout(t, [
          { away: 2.6, gap: 0.95, items: set.map((name) => ({ name })) },
          { away: 1.2, gap: 0.95, items: set.map((name) => ({ name, scale: 0.65, hideFruit: true })) },
        ]);
        await t.shot(`crops-${k + 1}`);
        const fruit = await t.run((set) => set.map((n) => [n, !!window.solarbloom.models.instantiate(n)?.findByName('fruit')]), set);
        t.log('fruit part:', fruit.map(([n, f]) => `${n.slice(5)} ${f ? 'yes' : 'no'}`).join(', '));
      }
      await clear(t);
    },
    'no pending model is fetched at startup': async (t) => {
      const early = await t.run((names) => names.filter((n) => window.solarbloom.models.has(n)), t.state.pending);
      t.expect(early.length === 0, `pending models fetched at startup: ${early.join(', ')}`);
    },
    "Bloombot's E23 clips are in the game, and play": async (t) => {
      const lengths = await t.run((clips) => clips.map((c) => [c, window.solarbloom.bot.visuals.clips.get(c) ?? 0]), CLIPS);
      for (const [c, len] of lengths) t.expect(len > 0, `Bloombot's clip ${c} is not in the game`);
      await clear(t);
      await zoom(t, 'near');
      // Bloombot turned three-quarters toward the camera, so each pose reads
      await t.run(() => {
        const g = window.solarbloom;
        const f = g.app.root.findComponents('camera')[0].entity.forward;
        g.bot.pose.facing = Math.atan2(-f.x, -f.z) + 0.6;
      });
      await t.settle(500);
      for (const [c, len] of lengths) {
        if (!len) continue;
        // a frame part-way through each
        await t.run((c) => window.solarbloom.bot.visuals.play(c), c);
        await t.settle(Math.min(len * 1000 * 0.6, 4000));
        const path = await t.shot(`clip-${c}`);
        await t.page.screenshot({ path: path.replace(/\.png$/, '-close.png'), clip: { x: 340, y: 150, width: 600, height: 500 } });
        await t.settle(len * 1000 * 0.5 + 400);
      }
    },
  },
};

/** Fails the check for any of `names` not loaded in the game (in its ModelLibrary, or fed in from pending). */
async function expectLoaded(t, names) {
  const missing = await t.run((names) => names.filter((n) => !(window.solarbloom.models.has(n) || !!window.solarbloom.__pending[n])), names);
  t.expect(!missing.length, `models that did not load: ${missing.join(', ')}`);
}

/** The camera's zoom, set at once ('near' is the closest). */
async function zoom(t, z) {
  await t.run((z) => {
    const c = window.solarbloom.camera;
    c.jumpZoom(z === 'near' ? c.minZoom : z);
  }, z);
  await t.settle(300);
}

/** Takes away what the last layout set out. */
const clear = (t) =>
  t.run(() => {
    window.solarbloom.__e23?.destroy();
    window.solarbloom.__e23 = undefined;
  });

/** Pins the clock to noon, then to midnight, with a shot of each; then lets the game's own day run again. */
async function dayAndNight(t, name) {
  try {
    for (const [when, hour] of [['day', 12], ['night', 0]]) {
      await t.run((hour) => {
        const c = window.solarbloom.sim.clock;
        c.now = () => new Date(2026, 10, 19, hour, 0);
        c.real = true;
      }, hour);
      await t.settle(1500);
      await t.shot(`${name}-${when}`);
    }
  } finally {
    await t.run(() => (window.solarbloom.sim.clock.real = false));
  }
}

/** Sets models out in rows beside Bloombot (world units), facing the camera, in place of the last set. */
async function layout(t, rows) {
  await t.run((rows) => {
    const g = window.solarbloom;
    g.__e23?.destroy();
    const Entity = g.bot.visuals.root.constructor; // pc.Entity
    const holder = new Entity('e23-check');
    g.bot.visuals.root.parent.addChild(holder);
    g.__e23 = holder;
    const p = g.bot.visuals.root.getPosition();
    // across the screen and away from the camera, on the ground plane (from the camera entity itself)
    const cam = g.app.root.findComponents('camera')[0].entity;
    const r = cam.right, f = cam.forward;
    const rl = Math.hypot(r.x, r.z) || 1, fl = Math.hypot(f.x, f.z) || 1;
    const ax = r.x / rl, az = r.z / rl;
    const bx = f.x / fl, bz = f.z / fl;
    const faceYaw = (Math.atan2(-bx, -bz) * 180) / Math.PI; // models' front (+Z) toward the camera
    holder.setPosition(p.x, p.y, p.z);
    holder.setEulerAngles(0, 0, 0);
    rows.forEach((row) => {
      row.items.forEach((it, i) => {
        const e = it.animal ? g.__animals[it.name]?.resource.instantiateRenderEntity() : g.__make(it.name);
        if (!e) return;
        const across = (i - (row.items.length - 1) / 2) * row.gap;
        e.setLocalPosition(ax * across + bx * row.away, 0, az * across + bz * row.away);
        e.setLocalEulerAngles(0, faceYaw, 0);
        if (it.clip) {
          const clip = g.__animals[it.name].resource.animations.find((c) => (c.resource?.name ?? c.name) === it.clip);
          e.addComponent('anim', { activate: true });
          e.anim.assignAnimation(it.clip, clip.resource);
        }
        if (it.at !== undefined) e.setLocalPosition(ax * it.at + bx * row.away, 0, az * it.at + bz * row.away);
        if (it.scale) e.setLocalScale(it.scale, it.scale, it.scale);
        if (it.open) {
          const gate = e.findByName('gate');
          if (gate) gate.setLocalEulerAngles(0, it.open, 0);
        }
        if (it.hideFruit) {
          const fruit = e.findByName('fruit');
          if (fruit) fruit.enabled = false;
        }
        holder.addChild(e);
      });
    });
  }, rows);
  await t.settle(400);
}
