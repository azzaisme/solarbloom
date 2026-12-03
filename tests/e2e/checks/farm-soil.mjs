// #918: farm soil you lay, and food grown in it, played the way a player does: farm soil from the build menu, a run
// dragged along z (its rows follow the drag), free to lay, Interact on a square opens the soil's panel, a radish
// planted from it, rain waters it, it ripens, Interact picks it into the backpack; a crop growing in soil comes back
// from a save as it was; lifting a growing square gives its Seed back. Review shots go to docs/review/e2e/farm-soil/.
import { waitForGame, QUIET_CSS } from '../lib/start-game.mjs';
import { dragAcross, drawn, frames, lookingDown, stillOn, stopBuilding, takeWithMouse } from '../lib/build.mjs';

/** The soil run: a line of five squares along z, one in from the block's west edge. */
const RUN = (h) => Array.from({ length: 5 }, (_, i) => ({ x: h.x + 1, z: h.z + i }));

/**
 * Greens the park, and finds a block of open ground 3 squares by 6 near the fountain for the soil (kept in
 * `t.state.home`). Seeds go into the backpack; nothing else is handed over (soil is free).
 */
async function soilBlock(t) {
  const home = await t.run(() => {
    const g = window.solarbloom;
    for (const tile of g.sim.areas.tiles('park')) {
      if (tile.blocked || tile.feature === 'water') continue;
      tile.ground = 'restored';
      tile.pollution = 0;
      tile.bloom = Math.max(1, tile.bloom);
      g.sim.grid.touch(tile);
    }
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 3);
    g.sim.inventory.add('seeds', 8);
    const open = (x, z) => {
      const tile = g.sim.grid.get('g', x, z);
      return !!tile && !tile.occupantId && !g.cozy.plotUnder('g', x, z, 1) && !g.sim.paths.layProblem('farm-soil', 'g', x, z);
    };
    let best;
    let bestD = Infinity;
    for (let z = -20; z < 30; z++)
      for (let x = -20; x < 30; x++) {
        const d = Math.abs(x - 5) + Math.abs(z - 5);
        if (d >= bestD) continue;
        let ok = true;
        for (let dz = 0; dz < 6 && ok; dz++) for (let dx = 0; dx < 3 && ok; dx++) ok = open(x + dx, z + dz);
        if (ok) {
          best = { x, z };
          bestD = d;
        }
      }
    g.chunks.markAll();
    return best ?? null;
  });
  if (!home) t.fail('no open block of ground to lay soil on');
  t.state.home = home;
  await standBy(t);
  await drawn(t);
}

/** Stands Bloombot east of the block, facing it, following the camera. */
async function standBy(t) {
  await t.run((h) => {
    const g = window.solarbloom;
    g.bot.cancelWalk?.();
    g.bot.teleport('g', h.x + 4, h.z + 2);
    g.bot.pose.facing = -Math.PI / 2;
    g.bot.following = true;
  }, t.state.home);
}

/** Lifts every soil square of the run (what grew in them comes back), so a check starts on bare ground. */
async function liftRun(t) {
  await t.run((run) => {
    const p = window.solarbloom.sim.paths;
    for (const c of run) if (p.kindAt(c.x, c.z) === 'soil') p.lift(c.x, c.z);
  }, RUN(t.state.home));
  await drawn(t);
}

/** The run laid as soil along z without the mouse (for the checks about growing, not laying). */
async function soilRun(t) {
  await stopBuilding(t, { home: false });
  await liftRun(t);
  const ok = await t.run((run) => run.every((c) => window.solarbloom.sim.paths.lay('farm-soil', 'g', c.x, c.z, 'z')), RUN(t.state.home));
  if (!ok) t.fail('the soil run could not be laid');
  await drawn(t);
}

/** Bloombot one square south of a square, facing it (the follow camera behind). */
async function face(t, c) {
  await t.run((c) => {
    const g = window.solarbloom;
    g.bot.cancelWalk?.();
    g.bot.teleport('g', c.x, c.z + 1);
    g.bot.pose.facing = Math.PI;
    g.bot.walk = undefined;
    g.bot.following = true;
  }, c);
  await frames(t, 4);
}

const prompt = (t) => t.run(() => document.querySelector('#prompt, .prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
async function promptFor(t, re) {
  for (let k = 0; k < 40; k++) {
    const s = await prompt(t);
    if (re.test(s)) return s;
    await frames(t, 3);
  }
  return prompt(t);
}
const panel = (t) => t.run(() => (document.querySelector('#ocPanel.open') ? document.querySelector('#ocPanel').innerText.replace(/\s+/g, ' ').trim() : ''));
async function panelFor(t, re) {
  for (let k = 0; k < 30; k++) {
    const s = await panel(t);
    if (re.test(s)) return s;
    await frames(t, 3);
  }
  return panel(t);
}
const bed = (t, c) =>
  t.run((c) => {
    const s = window.solarbloom.sim;
    const b = s.farm.soilBed(c.x, c.z);
    return b ? { ...s.farm.bed(b), ...s.farm.look(b), id: b.id } : null;
  }, c);
/** Plants `crop` in a soil square through the farm (for checks about what follows planting). */
const sow = (t, c, crop) =>
  t.run(
    ([c, crop]) => {
      const s = window.solarbloom.sim;
      if (!s.farm.knows(crop)) (s.state.salvage.crops ??= []).push(crop);
      s.inventory.add('seeds', 1);
      return s.farm.plant(s.farm.soilBed(c.x, c.z), crop);
    },
    [c, crop],
  );
/** Passes game days for the farm alone, in rain (the rest of the world is left as it is). */
const days = (t, n) =>
  t.run((n) => {
    const s = window.solarbloom.sim;
    s.weather.forceForTest('rain', 1e9);
    for (let i = 0, steps = Math.round((n * 2880) / 30); i < steps; i++) {
      s.state.time += 30;
      s.farm.tick(30);
      s.farmExtras.tick(30);
    }
  }, n);

export default {
  topic: 'farm-soil',
  about: 'Farm soil is laid from the build menu with its rows along the drag, free; seeds go into it, it grows and is picked like a planter, keeps through a save, and gives its Seed back when lifted.',
  areas: ['ground', 'farm', 'build', 'save'],
  quiet: true,
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#fail { display: none !important; }' });
    await soilBlock(t);
  },
  checks: {
    // ── laying ──
    'the build menu finds farm soil under Ground, Farm soil and puts it in hand': async (t) => {
      await stopBuilding(t, { home: false });
      await standBy(t);
      const ok = await takeWithMouse(t, 'paths', 'ground:farm-soil', 'soil');
      t.expect(ok, `in hand: ${await t.run(() => window.solarbloom.hud.currentTool)}`);
    },
    'a drag along z lays a run of five soil squares': async (t) => {
      await stopBuilding(t, { home: false });
      await liftRun(t);
      await standBy(t);
      await t.run(() => window.solarbloom.selectTool('ground:farm-soil'));
      await lookingDown(t);
      const run = RUN(t.state.home);
      await stillOn(t, run[0].x, run[0].z);
      await dragAcross(t, run[0], run[4]);
      const styles = await t.run((run) => run.map((c) => window.solarbloom.sim.paths.styleAt(c.x, c.z) ?? null), run);
      t.expect(styles.every((s) => s === 'farm-soil'), `laid along the drag: ${styles.join(', ')}`);
      await t.shot('1-soil-run-build-view');
    },
    'the rows of a run dragged along z run along z': async (t) => {
      await stopBuilding(t, { home: false });
      await liftRun(t);
      await standBy(t);
      await t.run(() => window.solarbloom.selectTool('ground:farm-soil'));
      await lookingDown(t);
      const run = RUN(t.state.home);
      await stillOn(t, run[0].x, run[0].z);
      await dragAcross(t, run[0], run[4]);
      const dirs = await t.run((run) => run.map((c) => window.solarbloom.sim.paths.dirAt(c.x, c.z)), run);
      t.expect(dirs.every((d) => d === 'z'), `row directions: ${dirs.join('')}`);
    },
    'laying farm soil costs nothing (Compost stays a fertiliser)': async (t) => {
      await stopBuilding(t, { home: false });
      await liftRun(t);
      const before = await t.run(() => window.solarbloom.sim.inventory.available('compost'));
      await soilRun(t);
      const after = await t.run(() => window.solarbloom.sim.inventory.available('compost'));
      t.expect(after === before, `Compost ${before} before laying, ${after} after`);
    },

    // ── growing ──
    'Interact on a bare soil square offers to plant in it': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await face(t, c);
      const p = await promptFor(t, /Plant in the soil/);
      t.expect(/Plant in the soil/.test(p), `the prompt: ${p}`);
    },
    'Interact opens the soil’s panel': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await face(t, c);
      await promptFor(t, /Plant in the soil/);
      await t.page.keyboard.press('KeyE');
      const p = await panelFor(t, /Bare soil/);
      t.expect(/Bare soil/.test(p), `the panel: ${p.slice(0, 80)}`);
      await t.shot('2-soil-panel');
      await t.page.keyboard.press('Escape');
    },
    'a radish is planted in the soil from its panel': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await face(t, c);
      await promptFor(t, /Plant in the soil/);
      await t.page.keyboard.press('KeyE');
      await panelFor(t, /Bare soil/);
      await t.page.locator('#ocPanel button[data-act=plant][data-arg=radish]').click();
      await frames(t, 4);
      t.expect((await bed(t, c))?.crop === 'radish', `in the soil: ${(await bed(t, c))?.crop ?? 'nothing'}`);
      // planting closes the panel by itself (as a planter's does); an Escape now would open the pause menu instead,
      // which hides every prompt in the checks after this one
      const open = await panel(t);
      t.expect(!open, `the panel stays open after planting: ${open.slice(0, 80)}`);
      if (open) await t.page.keyboard.press('Escape');
    },
    'rain waters a soil square': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await sow(t, c, 'radish');
      await t.run(() => void window.solarbloom.sim.weather.forceForTest('rain', 1e9));
      const b = await bed(t, c);
      t.expect(b && !b.wilting, `wilting in the rain: ${b?.wilting}`);
    },
    'a radish in soil ripens in a game day': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await sow(t, c, 'radish');
      await days(t, 0.4);
      await face(t, c);
      await drawn(t);
      await t.shot('3-radish-growing');
      await days(t, 1);
      const b = await bed(t, c);
      t.expect(b?.ripe, `ripe after a day: ${b?.ripe} (grown ${b?.grown})`);
      await frames(t, 30);
      await t.shot('4-radish-ripe');
    },
    'Interact picks a ripe crop in soil into the backpack': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[1];
      await sow(t, c, 'radish');
      await t.run((c) => {
        const s = window.solarbloom.sim;
        s.farm.ripenNow(s.farm.soilBed(c.x, c.z));
      }, c);
      await face(t, c);
      const p = await promptFor(t, /Harvest/);
      const food = await t.run(() => window.solarbloom.sim.inventory.available('food'));
      await t.page.keyboard.press('KeyE');
      await frames(t, 10);
      const now = await t.run(() => window.solarbloom.sim.inventory.available('food'));
      t.expect(/Harvest/.test(p) && now > food && !(await bed(t, c))?.crop, `prompt "${p}", food ${food} → ${now}, the square ${(await bed(t, c))?.crop ? 'still sown' : 'bare'}`);
    },
    'lifting a growing soil square gives its Seed back': async (t) => {
      await soilRun(t);
      const c = RUN(t.state.home)[2];
      await sow(t, c, 'radish');
      const seeds = await t.run(() => window.solarbloom.sim.inventory.available('seeds'));
      const lifted = await t.run((c) => window.solarbloom.sim.paths.lift(c.x, c.z), c);
      const now = await t.run(() => window.solarbloom.sim.inventory.available('seeds'));
      t.expect(lifted && now > seeds && !(await bed(t, c)), `lifted ${lifted}, Seeds ${seeds} → ${now}`);
    },

    // ── saving (last: it reloads the game) ──
    'a crop growing in soil comes back from a save as it was, its rows still along z, and grows on': {
      timeout: 240_000,
      run: async (t) => {
        await soilRun(t);
        const c = RUN(t.state.home)[3];
        await sow(t, c, 'pumpkin');
        await days(t, 0.5);
        const before = await bed(t, c);
        if (!before || before.crop !== 'pumpkin' || !(before.grown > 0) || before.ripe) t.fail(`the pumpkin isn't growing: ${JSON.stringify(before)}`);
        await t.run(() => window.solarbloom.saveNow());
        await t.page.goto(`${t.base}/?slot=1`, { waitUntil: 'domcontentloaded' });
        await waitForGame(t.page);
        await t.run(() => window.solarbloom.pause?.clear?.('blur'));
        await t.page.addStyleTag({ content: QUIET_CSS });
        const back = await bed(t, c);
        const dir = await t.run((c) => window.solarbloom.sim.paths.dirAt(c.x, c.z), c);
        // the game runs on for a moment between loading and this read, so the pumpkin may have grown a few game
        // seconds' worth (a hundredth of a day is about 29 game seconds), but never less than it had, and never reset
        const gap = back ? back.grown - before.grown : NaN;
        t.expect(back?.crop === 'pumpkin' && gap > -1e-6 && gap < 0.01, `after loading: ${back?.crop} grown ${back?.grown} (was ${before.grown})`);
        t.expect(dir === 'z', `the rows run along ${dir} after loading`);
        await face(t, c);
        await drawn(t);
        await frames(t, 30);
        await t.shot('5-loaded-pumpkin-follow-camera');
        await days(t, 1);
        t.expect((await bed(t, c)).grown > back.grown, 'it grows on after loading');
      },
    },
  },
};
