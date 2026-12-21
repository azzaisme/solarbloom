// Building is needed in most regions (#787 point 4; from region-gates.e2e.mjs). Mast Row's landmark waits on its
// works, a dark junction box beside the Signal Mast: the prompt, the objective card and the region's progress bar say
// what to build where; a Solar Panel built beside it wakes it, and it stays running after a reload. Every other
// region's works piece is shot dark and then running, for review.
import { chunksDrawn, frames } from '../lib/world.mjs';
import { waitForGame, QUIET_CSS } from '../lib/start-game.mjs';

const text = (t, sel) => t.run((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, ' ').trim() ?? '', sel);

/** Waits (a little) until an element's text matches `re`, then returns its text either way. */
async function until(t, sel, re, ms = 15_000) {
  await t.page.waitForFunction(([sel, src]) => new RegExp(src).test(document.querySelector(sel)?.innerText.replace(/\s+/g, ' ') ?? ''), [sel, re.source], { timeout: ms, polling: 100 }).catch(() => {});
  return text(t, sel);
}

/** Stands Bloombot just east of the works piece, facing it. */
const standBeside = (t) =>
  t.run(({ x, z }) => {
    const g = window.solarbloom;
    g.bot.following = true;
    g.bot.teleport('g', x + 1.5, z + 0.5);
    g.bot.faceToward(x + 0.5, z + 0.5);
  }, t.state.works);

/** Walks out of the region to the park, then back beside the piece: the region's progress bar shows on arriving. */
async function arrive(t) {
  await t.run(() => window.solarbloom.bot.teleport('g', 8.5, 8.5));
  await t.page.waitForFunction(() => !document.querySelector('#regionArrival')?.innerText.includes('Mast Row'), null, { timeout: 5000 }).catch(() => {});
  await frames(t, 10); // the game sees Bloombot in the park
  await standBeside(t);
}

/** Frames a spot with Bloombot's follow camera off and waits for the ground there to be drawn. */
async function frame(t, x, z, zoom, yaw = 0) {
  await t.run(({ x, z, zoom, yaw }) => {
    const g = window.solarbloom;
    g.camera.bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
    g.camera.minZoom = 0.12;
    g.bot.following = false;
    g.camera.glide(x, 0, z, zoom);
    g.camera.turnTo(yaw);
    for (let i = 0; i < 300; i++) g.camera.update(0.05);
  }, { x, z, zoom, yaw });
  await chunksDrawn(t);
  await t.settle(500); // models stream in round the view
}

/** A Solar Panel built beside Mast Row's box with the build's own checks and cost; its id, or null. */
const buildPanel = (t) =>
  t.run(({ x, z }) => {
    const s = window.solarbloom.sim;
    for (const [dx, dz] of [[-1, 0], [0, -1], [0, 1], [-1, -1]]) if (s.build.check('solar', 'g', x + dx, z + dz).ok) return s.build.place('solar', 'g', x + dx, z + dz)?.id ?? null;
    return null;
  }, t.state.works);

/** Runs the world (sim time, at once) until Mast Row's works run, up to `secs`; true if they do. */
async function stepUntilRunning(t, secs = 60) {
  for (let s = 0; s < secs; s += 2) {
    if (await t.run(() => window.solarbloom.sim.works.running('mastRow'))) return true;
    await t.step(2);
  }
  return t.run(() => window.solarbloom.sim.works.running('mastRow'));
}

/** Mast Row's works running (a panel built beside the box, if not yet). */
async function powered(t) {
  if (await t.run(() => window.solarbloom.sim.works.running('mastRow'))) return;
  if (!(await buildPanel(t))) t.fail('no room for a Solar Panel beside the box');
  if (!(await stepUntilRunning(t))) t.fail("Mast Row's works never started running");
}

const mastRow = (t) => t.run(() => {
  const s = window.solarbloom.sim;
  return { running: s.works.running('mastRow'), ready: s.areas.ready('mastRow'), problem: s.landmarks.problem('mastRow') ?? '', saved: s.state.salvage.works };
});

export default {
  topic: 'region-gates',
  about: "A region's landmark waits on its works, and building what they need wakes them.",
  areas: ['oldcity', 'areas', 'power', 'build', 'hud', 'save'],
  query: 'gfx=low',
  settings: { hints: false },
  // Mast Row open past its rubble, its Keeper asking for the landmark, the region green round the box, the sun at noon,
  // Bloombot beside the box facing it
  setup: async (t) => {
    t.state.works = await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      const sv = s.state.salvage;
      sv.tier = 1;
      sv.abilities = ['prune'];
      s.areas.clear('park', true);
      s.gates.open('g-mastRow', true);
      sv.keepers.pylon = { step: 'landmark' };
      sv.pack = { ...sv.pack, scrap: 40 };
      const noon = { ...s.power.sky(), sun: 1, solar: 1 };
      s.power.skyOverride = () => noon;
      const def = s.works.def('mastRow');
      // the region turned green (so only the works stand in the landmark's way), the ground round the box to build on
      for (const tile of s.areas.tiles('mastRow'))
        if (!tile.blocked && !tile.occupantId && tile.feature !== 'water') Object.assign(tile, { ground: 'restored', pollution: 0, bloom: Math.max(1, tile.bloom) }), s.grid.touch(tile);
      g.chunks.markAll();
      return { x: def.x, z: def.z, goal: def.goal, running: def.running, name: def.name };
    });
    await standBeside(t);
  },
  checks: {
    "arriving in Mast Row, its progress bar says it needs power": async (t) => {
      await arrive(t);
      const bar = await until(t, '#regionArrival', /Needs power/);
      t.expect(/Mast Row/.test(bar) && /Needs power/.test(bar), `the region's progress bar on arriving: "${bar}"`);
    },

    "Mast Row's works start dark and its landmark is not ready": async (t) => {
      const st = await mastRow(t);
      t.expect(!st.running && !st.ready, `Mast Row: ${JSON.stringify(st)}`);
    },

    'the Signal Mast refuses to wake and says why': async (t) => {
      const st = await mastRow(t);
      t.expect(/junction box is dark/.test(st.problem), `the Signal Mast's reason: "${st.problem}"`);
    },

    'the prompt at the box says to build a Solar Panel beside it': async (t) => {
      await standBeside(t);
      const prompt = await until(t, '#prompt', /Solar Panel/);
      t.expect(prompt.includes(`Look at ${t.state.works.name}`) && prompt.includes('Solar Panel') && !/\{/.test(prompt), `the prompt at the box: "${prompt}"`);
      await t.shot('1-mastrow-dark-prompt');
    },

    // #985: the card is Pylon's, in the script's words, and names the box and the Solar Panel (its arrow leads to the box)
    "the objective card's next step is Pylon's card, naming the junction box and the Solar Panel": async (t) => {
      const next = await text(t, '#objNext');
      const want = 'Signal Mast: bring 20 Copper and 10 Scrap. Power its junction box first, with a Solar Panel touching it or a pole carrying power from one.';
      t.expect(next.includes(want), `the objective card's next step: "${next}", wanted "${want}"`);
      const w = t.state.works;
      await frame(t, w.x + 0.5, w.z + 0.5, 1.6, 30);
      await t.shot('2-junction-dark');
      await standBeside(t);
    },

    'a Solar Panel built beside the box wakes it, and a toast says so': async (t) => {
      if (await t.run(() => window.solarbloom.sim.works.running('mastRow'))) t.fail("Mast Row's works were already running");
      // A new garden queues its own welcome toasts (the house's gift, the old shed), and toasts take turns: let those
      // go, and keep a record of every toast shown from now (several can come at once)
      await t.run(() => {
        const toasts = window.solarbloom.hud.toasts;
        toasts.queue.length = 0;
        toasts.readUntil = 0;
        document.querySelector('#toasts')?.replaceChildren();
        window.__toasts = [];
        if (window.__toastWatch) return;
        window.__toastWatch = new MutationObserver(() => {
          for (const el of document.querySelectorAll('.toast')) {
            const text = el.innerText.replace(/\s+/g, ' ').trim();
            if (text && !window.__toasts.includes(text)) window.__toasts.push(text);
          }
        });
        window.__toastWatch.observe(document.body, { childList: true, subtree: true, characterData: true });
      });
      const built = await buildPanel(t);
      if (!t.expect(built, 'no Solar Panel could be built beside the box')) return;
      t.expect(await stepUntilRunning(t), "Mast Row's works never started running");
      await frames(t, 6);
      await t.shot('3-junction-running');
      const running = t.state.works.running;
      const toast = await t.page
        .waitForFunction((s) => window.__toasts.find((x) => x.includes(s)), running, { timeout: 20_000, polling: 100 })
        .then((h) => h.jsonValue())
        .catch(() => '');
      const seen = await t.run(() => window.__toasts.join(' | '));
      t.expect(toast && !/\{/.test(toast), `the toasts shown: "${seen.slice(0, 200)}", wanted "${running}"`);
      await t.shot('4-junction-running-toast');
    },

    'once running, the works are saved and the landmark no longer waits on them': async (t) => {
      await powered(t);
      const st = await mastRow(t);
      t.expect(st.running && st.ready && !st.problem && JSON.stringify(st.saved) === '["mastRow"]', `Mast Row now: ${JSON.stringify(st)}`);
    },

    'once running, the prompt at the box no longer refuses': async (t) => {
      await powered(t);
      await standBeside(t);
      await until(t, '#prompt', /Look at/);
      await t.page.waitForFunction(() => !/Solar Panel right beside/.test(document.querySelector('#prompt')?.innerText ?? ''), null, { timeout: 5000 }).catch(() => {});
      const prompt = await text(t, '#prompt');
      t.expect(prompt.includes(`Look at ${t.state.works.name}`) && !/Solar Panel right beside/.test(prompt), `the prompt now: "${prompt}"`);
    },

    "once running, Mast Row's progress bar says Powered": async (t) => {
      await powered(t);
      await arrive(t);
      const bar = await until(t, '#regionArrival', /Powered/);
      t.expect(/Powered/.test(bar), `the region's progress bar now: "${bar}"`);
      await t.shot('5-mastrow-powered-bar');
    },

    "after a reload Mast Row's works still run and Old Market's still wait": async (t) => {
      await powered(t);
      await t.run(() => window.solarbloom.saveNow?.());
      await t.page.goto(`${t.base}/?slot=1&gfx=low`);
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause.clear('blur'));
      const st = await t.run(() => ({ running: window.solarbloom.sim.works.running('mastRow'), other: window.solarbloom.sim.works.running('oldMarket') }));
      t.expect(st.running && !st.other, `after a reload: ${JSON.stringify(st)}`);
      // the reloaded game's noon, as the setup had it
      await t.run(() => {
        const s = window.solarbloom.sim;
        const noon = { ...s.power.sky(), sun: 1, solar: 1 };
        s.power.skyOverride = () => noon;
      });
    },

    "every other region's works piece is dark until started": {
      timeout: 240_000,
      run: async (t) => {
        await t.page.addStyleTag({ content: QUIET_CSS });
        const list = await t.run(() => {
          const g = window.solarbloom;
          const s = g.sim;
          s.state.salvage.abilities = ['prune', 'hover', 'climb', 'glide'];
          const noon = { ...s.power.sky(), sun: 1, solar: 1 };
          s.power.skyOverride = () => noon;
          const out = [];
          for (const r of ['oldMarket', 'saltwind', 'cistern', 'clockPlaza', 'terraces', 'glasshouse', 'observatory', 'spireHeights']) {
            s.gates.openRegion(r);
            const d = s.works.def(r);
            out.push({ region: r, x: d.x, z: d.z, look: d.look });
          }
          g.chunks.markAll();
          return out;
        });
        for (const p of list) {
          await frame(t, p.x + 0.5, p.z + 0.5, 1.9, 30);
          t.expect(await t.run((r) => !window.solarbloom.sim.works.running(r), p.region), `${p.region}: its ${p.look} was running before it was started`);
          await t.shot(`g-${p.region}-dark`);
          await t.run((r) => window.solarbloom.sim.works.start(r), p.region);
          await frames(t, 10);
          await t.settle(800); // the piece lights up
          t.expect(await t.run((r) => window.solarbloom.sim.works.running(r), p.region), `${p.region}: its ${p.look} did not run once started`);
          await t.shot(`g-${p.region}-running`);
        }
        await t.run(() => (window.solarbloom.bot.following = true));
      },
    },
  },
};
