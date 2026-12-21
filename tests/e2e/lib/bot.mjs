// Helpers for the "bot" group of e2e checks (Bloombot, its drones, charging, automation): see tests/e2e/checks/.
import { readFileSync } from 'node:fs';
import { reachPiece, startGame } from './start-game.mjs';

/**
 * Runs the simulation in `chunk`-second steps (instantly, no waiting on frames) until `fn(arg)` is true in the page,
 * for at most `max` seconds of game time. `fn` runs in the page and must stand alone (it is sent as source).
 * Returns what `fn` returned last (truthy once it held), or false.
 */
export function stepUntil(t, fn, arg, { max = 120, chunk = 0.5 } = {}) {
  return t.page.evaluate(
    ({ src, arg, max, chunk }) => {
      const f = new Function(`return (${src})`)();
      const sim = window.solarbloom.sim;
      let got = f(arg);
      for (let s = 0; !got && s < max; s += chunk) {
        sim.advance(chunk);
        got = f(arg);
      }
      return got || false;
    },
    { src: fn.toString(), arg, max, chunk },
  );
}

/** Waits (real time, polling) until `fn(arg)` holds in the page; true if it did within `timeout` ms. */
export const until = (t, fn, arg, timeout = 10_000) =>
  t.page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(
    () => true,
    () => false,
  );

/** Waits `n` animation frames in the page. */
export const frames = (t, n = 2) =>
  t.page.evaluate((n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n)), n);

/** Clears the toasts on screen and any waiting their turn, so the next one shows at once. */
export const clearToasts = (t) =>
  t.run(() => {
    const ts = window.solarbloom.hud.toasts;
    clearTimeout(ts.drainTimer);
    ts.queue.length = 0;
    ts.readUntil = 0;
    document.querySelectorAll('#toasts .toast').forEach((e) => e.remove());
  });

/** The text of every toast on screen. */
export const toastTexts = (t) => t.run(() => [...document.querySelectorAll('#toasts .toast')].map((e) => e.textContent.trim()));

/** Presses a button on the virtual pad (tests/e2e/gamepad-driver.js) and lets go, over a few frames. */
export async function pressPad(page, b) {
  await page.evaluate(async (b) => {
    const frames = (n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n));
    window.__pad.buttons[b].pressed = true;
    window.__pad.buttons[b].value = 1;
    await frames(2);
    window.__pad.buttons[b].pressed = false;
    window.__pad.buttons[b].value = 0;
    await frames(2);
  }, b);
}

/**
 * Moves the focus onto an element with the d-pad or the arrow keys, as a player would. Returns true once it is there.
 */
export async function moveTo(page, sel, dev) {
  // #573: a press that lands somewhere already visited twice (a ping-pong between two buttons) tries the other axis
  const seen = new Map();
  for (let i = 0; i < 80; i++) {
    let { dir, at, side } = await page.evaluate((sel) => {
      const t = document.querySelector(sel);
      const c = document.activeElement;
      if (!t) return { dir: 'missing' };
      if (c === t) return { dir: 'here' };
      const at = c?.id || c?.dataset?.tool || c?.textContent?.trim().slice(0, 24) || c?.tagName;
      if (!c || c === document.body) return { dir: 'down', at };
      if (c.closest('[role=tablist]')) return { dir: 'down', at }; // E23.11: off a sheet's tabs, down into its cells
      const a = c.getBoundingClientRect(), b = t.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      return { dir: Math.abs(dy) > 6 ? (dy > 0 ? 'down' : 'up') : dx > 0 ? 'right' : 'left', at, side: dx > 0 ? 'right' : 'left' };
    }, sel);
    if (dir === 'here') return true;
    if (dir === 'missing') break;
    seen.set(at, (seen.get(at) ?? 0) + 1);
    if (seen.get(at) > 2 && (dir === 'up' || dir === 'down')) dir = side ?? 'left';
    if (dev === 'pad') await pressPad(page, { up: 12, down: 13, left: 14, right: 15 }[dir]);
    else await page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]);
    await page.waitForTimeout(30);
  }
  return false;
}

// ───────────── automation (E23.6.4 / E23.6.5), on the keyboard alone or the pad alone ─────────────

const PAD_SCRIPT = () =>
  readFileSync(new URL('../gamepad-driver.js', import.meta.url), 'utf8').replace(/^export /gm, '') +
  '\ninstallVirtualPad(); window.padDriver = padDriver; window.installVirtualPad = installVirtualPad;';

/**
 * The automation topic for one device ('keys' or 'pad'): at 1280 × 800, on the real grid (solar panels beside the hub
 * and the Assembler) and in game time. The jobs done by hand open it (things put in the store and taken out 8 times,
 * 12 Wire made at the crafting table); a supply crate and an Assembler set down from the build menu; a crate opened
 * with Interact (the game pauses), Copper put in, a courier route set and what it carries changed; the Assembler's
 * crates and Wire chosen in its panel; a Drone Hub on the Courier role flies the route by itself (seen close,
 * mid-flight) and the Assembler crafts the Copper into Wire. Converted from automation.e2e.mjs.
 */
export function automationTopic(dev) {
  const D = dev === 'pad' ? { go: 'A', back: 'B', interact: 'A' } : { go: 'Enter', back: 'Esc', interact: 'E' };
  return {
    topic: `automation-${dev}`,
    about: `Automation on the ${dev === 'pad' ? 'pad' : 'keyboard'} alone: jobs by hand open it, then crates, couriers and an Assembler make Wire by themselves.`,
    areas: ['drones', 'power', 'build', 'ui', dev === 'pad' ? 'pad' : 'input'],
    start: 'none',
    // An Old City game further in: the Spire Heights Keeper met (the Assembler's region) and Tally (solar panels), the
    // park restored round (6..26, 8..24), materials for the builds, and a Drone Hub on the park's open ground west of
    // the fountain, with solar panels beside it on the real grid (E23.3). No job is done by hand yet. The weather is
    // held sunny so the panels' output does not hang on it.
    setup: async (t) => {
      if (dev === 'pad') await t.page.addInitScript(PAD_SCRIPT());
      await startGame(t.page, t.base, { query: 'gfx=deck' });
      const why = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const sv = s.state.salvage;
        sv.tier = 2;
        sv.keepers.atlas = { step: 'request1' };
        sv.keepers.tally = { step: 'request1' };
        s.weather.forceForTest('sunny', Infinity);
        for (let x = 6; x < 27; x++)
          for (let z = 8; z < 25; z++) {
            const tl = s.grid.get('g', x, z);
            if (!tl || tl.occupantId) continue;
            tl.blocked = false;
            tl.feature = tl.feature === 'water' ? 'lawn' : tl.feature;
            tl.ground = 'restored';
            tl.pollution = 0;
            tl.bloom = 2;
            s.grid.touch(tl);
            g.chunks.markTile(tl);
          }
        // the hub's refit to a new role is paid in Biomass from the backpack (E23.1.4): the Courier's 80 fits once the
        // Roomier backpack research has two levels (stacks of 80)
        sv.research = { analysed: [], done: [], running: [], levels: { backpack: 2 } };
        // the hub and its panels are set down below from the store; what bloombot builds later it carries
        for (const type of ['droneHub', 'solar', 'solar']) for (const [k, v] of Object.entries(s.build.recipe(type))) s.inventory.addToStore(k, v);
        s.bot = { roofId: 'g', x: 10.5, z: 13.5 };
        g.bot.teleport('g', 10.5, 13.5);
        const hub = s.build.place('droneHub', 'g', 10, 10);
        let n = 0;
        for (const [x, z] of [[9, 10], [9, 11], [12, 10], [12, 11], [10, 12], [11, 12]]) if (n < 2 && s.build.place('solar', 'g', x, z)) n++;
        // (after those: a build pays from the backpack first)
        for (const type of ['crate', 'crate', 'crate', 'assembler', 'solar', 'solar']) for (const [k, v] of Object.entries(s.build.recipe(type))) s.inventory.add(k, v);
        s.inventory.add('biomass', 80);
        s.inventory.add('copper', 44); // 24 for the Wire made by hand at the table, 20 for the crate (two courier trips)
        return hub ? undefined : s.build.check('droneHub', 'g', 10, 10);
      });
      if (why) t.fail(`the Drone Hub was not placed: ${JSON.stringify(why)}`);
    },
    checks: {
      // ── the jobs done by hand ──
      'nothing is done by hand at the start': async (t) => {
        const h = await hand(t);
        t.expect(h.carry === 0 && h.craft === 0, `done by hand already: ${JSON.stringify(h)}`);
      },
      'the Supply Crate starts locked': async (t) => {
        t.expect(await t.run(() => !window.solarbloom.sim.build.isUnlocked('crate')), 'the Supply Crate is open at the start');
      },
      'Copper put in the store and taken out 8 times in the backpack counts 8 jobs by hand': async (t) => {
        await t.run(() => (window.solarbloom.sim.state.salvage.hand ??= {}).carry = 0);
        const reached = await carryByHand(t);
        t.expect(reached, `the backpack's Copper could not be reached with the ${dev === 'pad' ? 'd-pad' : 'arrows'}`);
        const h = await hand(t);
        t.expect(h.carry === 8, `${h.carry} jobs carried by hand, not 8`);
      },
      'carrying by hand 8 times opens the Supply Crate': async (t) => {
        if ((await hand(t)).carry < 8) await carryByHand(t);
        t.expect(await t.run(() => window.solarbloom.sim.build.isUnlocked('crate')), 'the Supply Crate is still locked');
      },
      'at the workbench beside the house, Interact offers the table': async (t) => {
        await toBench(t);
        const at = await t.run(() => window.solarbloom.interactTarget()?.id);
        t.expect(at === 'craft:bench', `Interact offers ${at}`);
      },
      '12 Wire made at the table count 12 jobs by hand': async (t) => {
        await t.run(() => (window.solarbloom.sim.state.salvage.hand ??= {}).craft = 0);
        const reached = await craftByHand(t);
        t.expect(reached, `Wire at the table could not be reached with the ${dev === 'pad' ? 'd-pad' : 'arrows'}`);
        const h = await hand(t);
        t.expect(h.craft === 12, `${h.craft} Wire made by hand, not 12`);
      },
      'crafting by hand, with Spire Heights met, opens the Assembler': async (t) => {
        if ((await hand(t)).craft < 12) await craftByHand(t);
        t.expect(await t.run(() => window.solarbloom.sim.build.isUnlocked('assembler')), 'the Assembler is still locked');
      },

      // ── the hub ──
      'the hub is on the real grid, powered by the panels beside it': async (t) => {
        const h = await hubAt(t);
        t.expect(h?.powered, `the hub: ${JSON.stringify(h)}`);
      },
      'facing the hub, Interact offers to look at it': async (t) => {
        const h = await hubAt(t);
        await stand(t, h.x, h.z);
        const at = await t.run(() => window.solarbloom.interactTarget()?.id);
        t.expect(at === `m:${h.id}`, `Interact offers ${at}`);
      },
      "the hub's panel, opened with Interact, sets it to the Courier role": async (t) => {
        await t.run(() => {
          const s = window.solarbloom.sim;
          s.automation.did('carry', 8); // the Courier opens once things have been carried by hand
          const hub = s.machinesOfType('droneHub')[0];
          delete hub.role; // back on its first role
          if (s.inventory.count('biomass') < 80 && !(hub.roles ?? []).includes('courier')) s.inventory.add('biomass', 80);
        });
        const h = await openHubPanel(t);
        t.expect(await moveTo(t.page, `[data-role="${h.id}|courier|1"]`, dev), `the Courier role in the hub's panel could not be reached with the ${dev === 'pad' ? 'd-pad' : 'arrows'}`);
        await t.shot('hub-courier');
        await go(t);
        await t.settle(200);
        const role = await t.run(() => window.solarbloom.sim.roles.roleOf(window.solarbloom.sim.machinesOfType('droneHub')[0]));
        t.expect(role === 'courier', `the hub's role is ${role}`);
        await back(t);
      },
      [`${D.back} closes the hub panel`]: async (t) => {
        await openHubPanel(t);
        t.expect(await t.run(() => !!document.querySelector('#inspect.open')), "Interact did not open the hub's panel");
        await back(t);
        await t.page.waitForSelector('#inspect.open', { state: 'detached', timeout: 3_000 }).catch(() => {});
        t.expect(await t.run(() => !document.querySelector('#inspect.open')), `${D.back} did not close the hub's panel`);
      },

      // ── building from the build menu ──
      'the Supply Crate is taken from the build menu and set down': async (t) => {
        await unlocked(t);
        const n0 = await t.run(() => window.solarbloom.sim.machinesOfType('crate').length);
        t.expect(await pick(t, 'crate'), 'the Supply Crate was not taken from the build menu');
        const at = await t.run(() => {
          const s = window.solarbloom.sim;
          return [[8, 14], [7, 13], [8, 13], [9, 14], [7, 12], [8, 12], [11, 13], [12, 13]].find(([x, z]) => s.build.check('crate', 'g', x, z).ok);
        });
        t.expect(at && (await place(t, at[0], at[1])), `the crate was not set down at ${at}`);
        await back(t); // nothing more to build: B / Esc puts it away
        await t.settle(200);
        const n = await t.run(() => window.solarbloom.sim.machinesOfType('crate').length);
        t.expect(n === n0 + 1, `${n - n0} crates set down`);
      },
      'the Assembler is taken from the build menu and set down': async (t) => {
        await unlocked(t);
        const n0 = await t.run(() => window.solarbloom.sim.machinesOfType('assembler').length);
        t.expect(await pick(t, 'assembler'), 'the Assembler was not taken from the build menu');
        t.expect(await place(t, 12, 16), 'the Assembler was not set down at 12, 16');
        await back(t);
        await t.settle(200);
        const n = await t.run(() => window.solarbloom.sim.machinesOfType('assembler').length);
        t.expect(n === n0 + 1, `${n - n0} Assemblers set down`);
      },
      'two more crates and two solar panels fit beside the Assembler': async (t) => {
        const ids = await line(t);
        t.expect(ids.a && ids.b && ids.c && ids.asm && ids.panels === 2, `the line: ${JSON.stringify(ids)}`);
      },

      // ── a crate's panel ──
      'facing a crate, Interact offers to open it': async (t) => {
        const ids = await line(t);
        const a = await t.run((id) => window.solarbloom.sim.machine(id), ids.a);
        await stand(t, a.x, a.z);
        const at = await t.run(() => window.solarbloom.interactTarget()?.id);
        t.expect(at === `crate:${ids.a}`, `Interact offers ${at}`);
      },
      'Interact opens the crate and the game pauses': async (t) => {
        await openCrate(t);
        t.expect(await t.run(() => window.solarbloom.hud.crate.isOpen && window.solarbloom.paused), 'the crate is not open with the game paused');
        await closeCrate(t);
      },
      "the crate's panel puts all the Copper in it": async (t) => {
        const ids = await line(t);
        await t.run((a) => {
          const s = window.solarbloom.sim;
          s.automation.take(a, 'copper', s.automation.count(a, 'copper'));
          s.state.salvage.pack.copper = 20;
        }, ids.a);
        await openCrate(t);
        t.expect(await moveTo(t.page, '#ctitem-copper', dev), 'Copper in the crate panel could not be reached');
        await go(t);
        t.expect(await moveTo(t.page, '#ct-put-all', dev), '"Put all of it in the crate" could not be reached');
        await go(t);
        await t.settle(150);
        const moved = await t.run((id) => ({ crate: window.solarbloom.sim.automation.count(id, 'copper'), pack: window.solarbloom.sim.inventory.count('copper') }), ids.a);
        t.expect(moved.crate === 20 && moved.pack === 0, `the Copper: ${JSON.stringify(moved)}`);
        await closeCrate(t);
      },
      '"Send to" sets a route from crate A to crate B, carrying everything': async (t) => {
        const ids = await line(t);
        await noRoutes(t);
        await openCrate(t);
        t.expect(await moveTo(t.page, `#ct-send-${ids.b}`, dev), '"Send to" the crate by the Assembler could not be reached');
        await go(t);
        await t.settle(150);
        const route = await t.run(() => window.solarbloom.sim.automation.routes()[0]);
        t.expect(route?.from === ids.a && route?.to === ids.b && route?.item === 'all', `the route: ${JSON.stringify(route)}`);
        await closeCrate(t);
      },
      'pressing what a route carries steps to Copper': async (t) => {
        const ids = await line(t);
        await noRoutes(t);
        await t.run(() => (window.solarbloom.sim.state.salvage.pack.copper = 0));
        await t.run(({ a, b }) => {
          const au = window.solarbloom.sim.automation;
          if (au.count(a, 'copper') < 20) au.put(a, 'copper', 20 - au.count(a, 'copper'));
          au.addRoute(a, b, 'all');
        }, ids);
        await openCrate(t);
        const route = await t.run(() => window.solarbloom.sim.automation.routes()[0]);
        t.expect(await moveTo(t.page, `#ct-item-${route.id}`, dev), "the route's item button could not be reached");
        await go(t);
        await t.settle(150);
        const item = await t.run(() => window.solarbloom.sim.automation.routes()[0].item);
        t.expect(item === 'copper', `the route carries ${item}`);
        await closeCrate(t);
      },
      "the crate's panel fits 1280 × 800": async (t) => {
        await openCrate(t);
        await t.shot('crate');
        const fits = await t.run(() => {
          const r = document.querySelector('#crateScreen .bp-card').getBoundingClientRect();
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        });
        t.expect(fits, "the crate's panel runs off the screen");
        await closeCrate(t);
      },
      [`${D.back} closes the crate and the game runs again`]: async (t) => {
        await openCrate(t);
        await back(t);
        await until(t, () => !window.solarbloom.hud.crate.isOpen && !window.solarbloom.paused, undefined, 3_000);
        t.expect(await t.run(() => !window.solarbloom.hud.crate.isOpen && !window.solarbloom.paused), `${D.back} did not close the crate and run the game again`);
      },

      // ── the Assembler's panel ──
      "the Assembler's panel sets which crate it takes from and puts in": async (t) => {
        const ids = await line(t);
        await t.run((id) => {
          const s = window.solarbloom.sim, m = s.machine(id);
          s.automation.setCrate(m, 'input', undefined);
          s.automation.setCrate(m, 'output', undefined);
        }, ids.asm);
        await openAssembler(t);
        const io = () => t.run((id) => {
          const s = window.solarbloom.sim, x = s.automation.io(s.machine(id));
          return { input: x.input?.id, output: x.output?.id };
        }, ids.asm);
        // the player chooses its crates: step "Takes from" until it is B, and "Puts in" until it is C
        for (let i = 0; i < 3 && (await io()).input !== ids.b; i++) if (await moveTo(t.page, `[data-asm-io="${ids.asm}|input"]`, dev)) await go(t);
        for (let i = 0; i < 3 && (await io()).output !== ids.c; i++) if (await moveTo(t.page, `[data-asm-io="${ids.asm}|output"]`, dev)) await go(t);
        const chosen = await io();
        t.expect(chosen.input === ids.b && chosen.output === ids.c, `it takes from ${chosen.input} (B is ${ids.b}) and puts in ${chosen.output} (C is ${ids.c})`);
        await closeAssembler(t);
      },
      "Wire chosen in the Assembler's panel makes it make Wire": async (t) => {
        const ids = await line(t);
        await t.run((id) => window.solarbloom.sim.automation.setRecipe(window.solarbloom.sim.machine(id), undefined), ids.asm);
        await openAssembler(t);
        t.expect(await moveTo(t.page, `[data-asm="${ids.asm}|wire"]`, dev), "Wire in the Assembler's panel could not be reached");
        await go(t);
        await t.settle(150);
        const r = await t.run((id) => window.solarbloom.sim.automation.recipeOf(window.solarbloom.sim.machine(id)), ids.asm);
        t.expect(r === 'wire', `the Assembler makes ${r}`);
        await closeAssembler(t);
      },
      "the Assembler's crate buttons read a line each at 100, 125 and 150%": async (t) => {
        const ids = await line(t);
        await openAssembler(t);
        try {
          // #594: each crate button reads its name and its crate a line each, at every interface size (not a letter a line)
          for (const pct of [100, 125, 150]) {
            await t.run((pct) => window.solarbloom.hud.setUiScale(pct), pct);
            await t.settle(150);
            const lines = await t.run((id) => {
              // the lines a text is set on: its line boxes' distinct tops (whatever the zoom)
              const count = (e) => {
                const r = document.createRange();
                r.selectNodeContents(e);
                return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size;
              };
              return [...document.querySelectorAll(`[data-asm-io^="${id}|"]`)].map((b) => {
                const [n, p] = [b.querySelector('.rn'), b.querySelector('.rp')];
                return `${n.textContent} ${p.textContent}: ${count(n)} + ${count(p)} lines${p.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1 ? ', stacked' : ''}`;
              });
            }, ids.asm);
            t.expect(lines.length === 2 && lines.every((l) => /: 1 \+ 1 lines, stacked$/.test(l)), `at ${pct}%: ${lines.join('; ')}`);
            await t.shot(`assembler-${pct}`);
          }
        } finally {
          await t.run(() => window.solarbloom.hud.setUiScale(100));
        }
        await closeAssembler(t);
      },
      [`${D.back} closes the Assembler's panel`]: async (t) => {
        await openAssembler(t);
        t.expect(await t.run(() => !!document.querySelector('#inspect.open')), "Interact did not open the Assembler's panel");
        await back(t);
        await t.page.waitForSelector('#inspect.open', { state: 'detached', timeout: 3_000 }).catch(() => {});
        t.expect(await t.run(() => !document.querySelector('#inspect.open')), `${D.back} did not close the Assembler's panel`);
      },

      // ── the world runs in game time ──
      'a courier flies Copper from crate A to crate B by itself, seen close mid-flight': async (t) => {
        const ids = await readyLine(t);
        // bloombot stands a few tiles off the route's middle, facing it
        await t.run(({ a, b }) => {
          const g = window.solarbloom, s = g.sim;
          const A = s.machine(a), B = s.machine(b);
          const mx = (A.x + B.x) / 2 + 0.5, mz = (A.z + B.z) / 2 + 0.5;
          for (const [dx, dz, f] of [[0, 3, Math.PI], [3, 0, -Math.PI / 2], [-3, 0, Math.PI / 2], [0, -3, 0]]) {
            g.bot.cancelWalk();
            g.bot.teleport('g', mx + dx, mz + dz);
            if (Math.hypot(g.bot.pose.x - mx - dx, g.bot.pose.z - mz - dz) < 0.05) {
              g.bot.pose.facing = f;
              break;
            }
          }
        }, ids);
        // game time runs at once only until a courier sets off on the route (before it has loaded anything); the
        // flight itself plays in frames, so the drone drawn on screen (which eases toward the game's drone each frame,
        // and stands still while the game is frozen) is where the game's drone is, with its basket, when it is caught
        await stepUntil(t, () => window.solarbloom.sim.state.drones.some((d) => d.route && !d.cargo?.length), undefined, { max: 600, chunk: 0.1 });
        // caught half way, photo mode (E19.4.1) freezes the game there and frees the camera from bloombot
        const flying = await t.page
          .waitForFunction(
            () => {
              const g = window.solarbloom;
              const d = g.sim.state.drones.find((x) => x.cargo?.length);
              if (!d) return false;
              const r = g.sim.automation.routes()[0];
              const a = g.sim.machine(r.from), b = g.sim.machine(r.to);
              const k = Math.hypot(d.px - (a.x + 0.5), d.pz - (a.z + 0.5)) / Math.hypot(b.x - a.x, b.z - a.z);
              if (!(k > 0.3 && k < 0.75)) return false;
              // the drawn drone has caught up with it (it eases after the game's drone)
              const p = g.drones.views.get(d.id)?.root.getPosition();
              const w = g.sim.drones.worldOf(d);
              if (!p || Math.hypot(p.x - w[0], p.z - w[2]) > 0.6) return false;
              g.photo.hideBot = true;
              g.photo.clean = true; // nothing but the picture: no controls bar
              g.photo.enter();
              g.photo.freeze = true;
              return { id: d.id, px: d.px, pz: d.pz, cargo: d.cargo };
            },
            null,
            { timeout: 90_000, polling: 'raf' },
          )
          .then((h) => h.jsonValue())
          .catch(() => undefined);
        t.expect(!!flying?.id, 'no courier was caught half way from crate A to crate B');
        // a frame or two so the drawn drone shows its basket (the drones' views update every frame, frozen or not)
        if (flying?.id) await until(t, (id) => !!window.solarbloom.drones.views.get(id)?.basket?.root.enabled, flying.id, 3_000);
        try {
          if (flying?.id) {
            // close on the courier: a short boom straight at it (no lead, no shoulder), a little above, drone and basket big
            const framed = await t.run((id) => {
              const g = window.solarbloom, cam = g.camera;
              const v = g.drones.views.get(id);
              const p = v.root.getPosition();
              cam.maxZoom = 9;
              cam.zoomGoal = 9;
              cam.zoom = 9;
              cam.follow = 8;
              cam.pitchGoal = 14;
              cam.shoulderGoal = 0;
              cam.leadGoal?.set(0, 0, 0);
              cam.goal.set(p.x, p.y - 1.05 - 0.15, p.z); // the chase camera's pivot sits 1.05 above its goal
              cam.target.copy(cam.goal);
              return { basket: !!v.basket?.root.enabled, item: v.basket?.item, frozen: !!g.photo.freeze };
            }, flying.id);
            await t.settle(1500);
            // how big it is on screen: the drone's top to its basket's bottom
            const size = await t.run((id) => {
              const g = window.solarbloom, v = g.drones.views.get(id), c = g.camera.cam;
              const p = v.root.getPosition();
              const top = c.worldToScreen(new p.constructor(p.x, p.y + 0.3, p.z));
              const bottom = c.worldToScreen(new p.constructor(p.x, p.y - 0.5, p.z));
              return { px: Math.round(Math.abs(bottom.y - top.y)), frame: [innerWidth, innerHeight] };
            }, flying.id);
            // "about a third": at least a quarter of the height
            t.expect(framed.basket && framed.item === 'copper' && size.px >= Math.round(size.frame[1] / 4), `close on the courier and its basket heaped with Copper: ${size.px} px tall of ${size.frame[1]} (${JSON.stringify(framed)})`);
            await t.shot('courier-flying');
          }
        } finally {
          await t.run(() => {
            const g = window.solarbloom;
            g.photo.freeze = false;
            g.photo.exit();
            g.photo.hideBot = false;
            g.photo.clean = false;
          });
        }
      },
      'in game time, couriers carry the Copper and the Assembler makes Wire on grid power': async (t) => {
        const ids = await readyLine(t);
        await stepUntil(t, (c) => (window.solarbloom.sim.automation.count(c, 'wire') ?? 0) >= 20, ids.c, { max: 900, chunk: 1 });
        const after = await t.run(({ a, b, c, asm }) => {
          const s = window.solarbloom.sim, au = s.automation;
          return { a: au.contents(a), b: au.contents(b), c: au.contents(c), powered: s.power.isPowered(s.machine(asm)), why: au.assemblerProblem(s.machine(asm)) ?? 'working' };
        }, ids);
        t.expect(!after.a.copper && after.c.wire === 20, `after 15 minutes of game time: ${JSON.stringify(after)}`);
        // the line from close by: photo mode frees the camera from bloombot (which steps out of the picture)
        await t.run(() => {
          const g = window.solarbloom;
          g.photo.hideBot = true;
          g.photo.clean = true;
          g.photo.enter();
        });
        try {
          await t.settle(300);
          await t.run((id) => {
            const g = window.solarbloom, m = g.sim.machine(id), cam = g.camera;
            // the chase camera looks a little past its goal: set the goal a step toward the camera so the line sits mid-frame
            const yr = (cam.yaw * Math.PI) / 180, back = 2.2;
            const x = m.x + m.size / 2 + Math.sin(yr) * back, z = m.z + m.size / 2 + Math.cos(yr) * back;
            cam.goal.set(x, (cam.ground?.(m.x + m.size / 2, m.z + m.size / 2) ?? cam.goal.y) + 0.5, z);
            cam.zoomGoal = 4.2; // bigger is closer
            cam.follow = 6;
          }, ids.asm);
          await t.settle(1500);
          await t.shot('assembler-line');
        } finally {
          await t.run(() => {
            const g = window.solarbloom;
            g.photo.exit();
            g.photo.hideBot = false;
            g.photo.clean = false;
          });
        }
      },
    },
  };

  // ── the player's buttons ──
  function go(t) {
    return dev === 'pad' ? pressPad(t.page, 0) : t.page.keyboard.press('Enter');
  }
  function back(t) {
    return dev === 'pad' ? pressPad(t.page, 1) : t.page.keyboard.press('Escape');
  }
  function interact(t) {
    return dev === 'pad' ? pressPad(t.page, 0) : t.page.keyboard.press('KeyE');
  }

  /** At the fountain, the backpack open (Tab / d-pad up): Copper put in the store and taken out, 4 times each. */
  async function carryByHand(t) {
    await t.run(() => {
      const g = window.solarbloom, s = g.sim;
      if (s.inventory.count('copper') < 4) s.inventory.add('copper', 4);
      const f = s.state.machines.find((m) => m.type === 'core' && s.areas.areaOf(m) === 'park');
      g.bot.cancelWalk();
      g.bot.teleport(f.roofId, f.x + f.size / 2, f.z + f.size + 1.6);
      g.bot.pose.facing = 0;
    });
    await t.settle(200);
    if (dev === 'pad') await pressPad(t.page, 12);
    else await t.page.keyboard.press('Tab');
    await t.page.waitForSelector('#bpScreen.open', { timeout: 5_000 });
    const reached = await moveTo(t.page, '#bpmat-copper', dev);
    await go(t);
    for (let i = 0; i < 4; i++) {
      if (await moveTo(t.page, '#bp-put-1', dev)) await go(t);
      if (await moveTo(t.page, '#bp-takeOut-1', dev)) await go(t);
    }
    await back(t);
    await t.page.waitForSelector('#bpScreen.open', { state: 'detached', timeout: 3_000 }).catch(() => {});
    return reached;
  }

  /** Bloombot at the workbench beside the house, facing it. */
  async function toBench(t) {
    await t.run(() => {
      const g = window.solarbloom;
      g.sim.journal.readNote('workbench'); // #984: his note on the bench read first (story-notes)
      g.bot.cancelWalk();
      g.bot.teleport('g', 6.5, 3.5);
      g.bot.pose.facing = -Math.PI / 2;
    });
    await until(t, () => window.solarbloom.interactTarget()?.id === 'craft:bench', undefined, 3_000);
  }

  /** At the table, Interact, Wire, then Make 5, Make 5, Make 1, Make 1; game time runs until all 12 are made. */
  async function craftByHand(t) {
    await t.run(() => {
      const s = window.solarbloom.sim;
      if (s.inventory.count('copper') < 24) s.inventory.add('copper', 24 - s.inventory.count('copper'));
    });
    await toBench(t);
    await interact(t);
    await t.page.waitForSelector('#craftScreen.open', { timeout: 5_000 });
    const reached = await moveTo(t.page, '#crc-wire', dev);
    await go(t);
    const c0 = (await hand(t)).craft;
    for (const n of [5, 5, 1, 1]) if (await moveTo(t.page, `#cr-make-${n}`, dev)) await go(t);
    await stepUntil(t, (c0) => window.solarbloom.sim.automation.handCount('craft') >= Math.min(12, c0 + 12), c0, { max: 300 });
    await back(t);
    await t.page.waitForSelector('#craftScreen.open', { state: 'detached', timeout: 3_000 }).catch(() => {});
    return reached;
  }

  /** The Supply Crate and the Assembler opened (as the jobs by hand open them). */
  function unlocked(t) {
    return t.run(() => {
      const au = window.solarbloom.sim.automation;
      au.did('carry', 8);
      au.did('craft', 12);
    });
  }

  /** Takes a build from the build menu as a player does: Q / Y opens it, the arrows / d-pad reach the card, Enter / A takes it. */
  async function pick(t, tool) {
    const page = t.page;
    if (dev === 'pad') await pressPad(page, 3);
    else await page.keyboard.press('KeyQ');
    await page.waitForSelector('#buildMenu.open', { timeout: 10_000 }).catch(() => {});
    // the build menu, a level at a time: RB / E to the piece's kind, A / Enter into it (Decorations: onto All, then in)
    await reachPiece(page, dev, tool, moveTo);
    const ok = await moveTo(page, `#buildMenu.open [data-tool="${tool}"]`, dev);
    if (ok) await go(t);
    await t.settle(300);
    return ok && (await t.run(() => window.solarbloom.hud.currentTool)) === tool;
  }

  /**
   * Places what is in hand with its corner at (x, z). Build mode places on the build cursor's square (here the cursor
   * the pad's right stick moves, set straight onto the spot), so bloombot stands two squares off, the cursor goes on
   * the spot, then Space or A places. Returns whether something was built.
   */
  async function place(t, x, z) {
    await t.page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 30_000 }).catch(() => {});
    const aimed = await t.run(async ({ x, z }) => {
      const g = window.solarbloom;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      if (!['crate', 'assembler'].includes(g.hud.currentTool)) return { ok: false, why: `${g.hud.currentTool} in hand` };
      const size = { crate: 1, assembler: 2 }[g.hud.currentTool];
      const cx = x + size / 2, cz = z + size / 2;
      const on = () => {
        const p = g.buildAim().p;
        const a = p && g.sim.build.anchorFor(g.hud.currentTool, p.fx, p.fz);
        return { ok: !!a && a.x === x && a.z === z, p };
      };
      // two squares short of the spot, on a side bloombot can stand
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const sx = cx + dx * (2 + (size - 1) / 2), sz = cz + dz * (2 + (size - 1) / 2);
        g.bot.cancelWalk();
        g.bot.teleport('g', sx, sz);
        if (Math.hypot(g.bot.pose.x - sx, g.bot.pose.z - sz) < 0.05) break;
      }
      g.pointer.inside = false; // no mouse: the build cursor aims
      g.cursor = { x: cx - g.bot.pose.x, z: cz - g.bot.pose.z };
      for (let f = 0; f < 3; f++) await frame();
      const st = on();
      return st.ok ? { ok: true } : { ok: false, last: st.p && [st.p.fx, st.p.fz], pose: [g.bot.pose.x, g.bot.pose.z] };
    }, { x, z });
    if (!aimed.ok) {
      t.log(`place ${x},${z}: the build cursor never rested on it (${JSON.stringify(aimed)})`);
      return false;
    }
    const before = await t.run(() => window.solarbloom.sim.state.machines.length);
    if (dev === 'pad') await pressPad(t.page, 0);
    else await t.page.keyboard.press('Space');
    await until(t, (n) => window.solarbloom.sim.state.machines.length > n, before, 3_000);
    return (await t.run(() => window.solarbloom.sim.state.machines.length)) > before;
  }

  /** Bloombot stands beside (x, z), facing it (the first free side). */
  async function stand(t, x, z) {
    // the last build's assembly animation ends first (bloombot can't act while it plays)
    await t.page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 30_000 }).catch(() => {});
    await t.run(({ x, z }) => {
      const g = window.solarbloom;
      g.bot.cancelWalk();
      // what stands at (x, z): bloombot may face any tile of it (a 2 x 2 machine has free sides beyond its own tiles)
      const at = g.sim.grid.get('g', x, z)?.occupantId;
      const sides = [[0, 1, Math.PI], [0, -1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2]];
      for (const r of [1.1, 2.1])
        for (const [ux, uz, f] of sides) {
          const dx = ux * r, dz = uz * r;
          const tl = g.sim.grid.get('g', Math.floor(x + 0.5 + dx), Math.floor(z + 0.5 + dz));
          if (!tl || tl.occupantId || tl.blocked) continue;
          g.bot.teleport('g', x + 0.5 + dx, z + 0.5 + dz);
          g.bot.pose.facing = f;
          const fr = g.bot.front();
          if ((fr.x === x && fr.z === z) || (at && g.sim.grid.get('g', fr.x, fr.z)?.occupantId === at)) return;
        }
    }, { x, z });
    await t.settle(200);
  }

  /** The Drone Hub: where it stands and whether the grid powers it. */
  function hubAt(t) {
    return t.run(() => {
      const s = window.solarbloom.sim;
      const m = s.machinesOfType('droneHub')[0];
      s.power.invalidate();
      return m && { id: m.id, x: m.x, z: m.z, powered: s.power.isPowered(m) };
    });
  }

  /** Facing the hub, Interact opens its panel (with the focus in it). */
  async function openHubPanel(t) {
    const h = await hubAt(t);
    await stand(t, h.x, h.z);
    await interact(t);
    await t.page.waitForSelector('#inspect.open', { timeout: 10_000 }).catch(() => {});
    if (dev === 'keys') await t.page.waitForFunction(() => document.querySelector('#inspect.open')?.contains(document.activeElement), null, { timeout: 10_000 }).catch(() => {});
    return h;
  }

  /**
   * The automation line (once per game): crate A (the first crate), the Assembler, crate B beside it (its input),
   * crate C beside it (its output) and two solar panels beside it. What the build-menu checks set down is used;
   * anything missing is set down here.
   */
  async function line(t) {
    await unlocked(t);
    return t.run(() => {
      const g = window.solarbloom;
      if (g.__line) return g.__line;
      const s = g.sim;
      s.bot = { roofId: 'g', x: g.bot.pose.x, z: g.bot.pose.z };
      for (const type of ['crate', 'crate', 'crate', 'assembler', 'solar', 'solar']) for (const [k, v] of Object.entries(s.build.recipe(type))) if (s.inventory.count(k) < v * 3) s.inventory.add(k, v * 3);
      const free = (type, x, z) => s.build.check(type, 'g', x, z).ok;
      const spot = (type, cands) => cands.find(([x, z]) => free(type, x, z));
      let a = s.machinesOfType('crate')[0];
      if (!a) {
        const at = spot('crate', [[8, 14], [7, 13], [8, 13], [9, 14], [7, 12], [8, 12], [11, 13], [12, 13]]);
        a = at && s.build.place('crate', 'g', at[0], at[1]);
      }
      const m = s.machinesOfType('assembler')[0] ?? s.build.place('assembler', 'g', 12, 16);
      if (!a || !m) return { a: a?.id, asm: m?.id };
      const bAt = spot('crate', [[m.x - 1, m.z], [m.x - 1, m.z + 1], [m.x, m.z - 1], [m.x, m.z + 2]]);
      const B = bAt && s.build.place('crate', 'g', bAt[0], bAt[1]);
      const cAt = spot('crate', [[m.x + 2, m.z + 2], [m.x + 3, m.z], [m.x + 2, m.z - 1], [m.x - 1, m.z + 2]]);
      const C = cAt && s.build.place('crate', 'g', cAt[0], cAt[1]);
      let n = 0;
      // behind it first (north), so they never stand over its tray at the front
      for (const [x, z] of [[m.x, m.z - 1], [m.x + 1, m.z - 1], [m.x + 2, m.z], [m.x + 2, m.z + 1], [m.x, m.z + 2], [m.x + 1, m.z + 2]]) if (n < 2 && free('solar', x, z) && s.build.place('solar', 'g', x, z)) n++;
      const ids = { a: a.id, b: B?.id, c: C?.id, asm: m.id, panels: n };
      if (ids.b && ids.c && n === 2) g.__line = ids;
      return ids;
    });
  }

  /** Facing crate A, Interact opens it. */
  async function openCrate(t) {
    const ids = await line(t);
    if (!ids.a) t.fail(`no crate A: ${JSON.stringify(ids)}`);
    const a = await t.run((id) => window.solarbloom.sim.machine(id), ids.a);
    await stand(t, a.x, a.z);
    await interact(t);
    await t.page.waitForSelector('#crateScreen.open', { timeout: 10_000 }).catch(() => {});
    await t.settle(100);
  }

  async function closeCrate(t) {
    if (!(await t.run(() => window.solarbloom.hud.crate.isOpen))) return;
    await back(t);
    await until(t, () => !window.solarbloom.hud.crate.isOpen, undefined, 3_000);
  }

  /** Facing the Assembler, Interact opens its panel (with the focus in it). */
  async function openAssembler(t) {
    const ids = await line(t);
    if (!ids.asm) t.fail(`no Assembler: ${JSON.stringify(ids)}`);
    const at = await t.run((id) => {
      const m = window.solarbloom.sim.machine(id);
      return { x: m.x, z: m.z };
    }, ids.asm);
    await stand(t, at.x, at.z);
    await interact(t);
    await t.page.waitForSelector('#inspect.open', { timeout: 10_000 }).catch(() => {});
    if (dev === 'keys') await t.page.waitForFunction(() => document.querySelector('#inspect.open')?.contains(document.activeElement), null, { timeout: 10_000 }).catch(() => {});
  }

  async function closeAssembler(t) {
    if (!(await t.run(() => !!document.querySelector('#inspect.open')))) return;
    await back(t);
    await t.page.waitForSelector('#inspect.open', { state: 'detached', timeout: 3_000 }).catch(() => {});
  }

  /** No courier routes (couriers on one drop their baskets back). */
  function noRoutes(t) {
    return t.run(() => {
      const au = window.solarbloom.sim.automation;
      for (const r of [...au.routes()]) au.removeRoute(r.id);
    });
  }

  /**
   * The line ready to run by itself, from a clean start: the hub on the Courier role, the crates emptied, 20 Copper in
   * crate A, a route from A to B carrying Copper, and the Assembler taking from B, putting in C and making Wire.
   */
  async function readyLine(t) {
    const ids = await line(t);
    if (!ids.b || !ids.c) t.fail(`the line is not whole: ${JSON.stringify(ids)}`);
    await noRoutes(t);
    await t.run((ids) => {
      const s = window.solarbloom.sim, au = s.automation, m = s.machine(ids.asm);
      au.setRecipe(m, undefined); // what it held goes back
      const hub = s.machinesOfType('droneHub')[0];
      au.did('carry', 8);
      if (s.roles.roleOf(hub) !== 'courier') {
        if (s.inventory.count('biomass') < 80) s.inventory.add('biomass', 80);
        s.roles.choose(hub.id, 'courier');
      }
    }, ids);
    // couriers out on an old route come home first
    await t.step(30);
    await t.run((ids) => {
      const s = window.solarbloom.sim, au = s.automation, m = s.machine(ids.asm);
      for (const id of [ids.a, ids.b, ids.c]) for (const [k, n] of Object.entries(au.contents(id))) au.take(id, k, n);
      au.put(ids.a, 'copper', 20);
      au.setCrate(m, 'input', ids.b);
      au.setCrate(m, 'output', ids.c);
      au.setRecipe(m, 'wire');
      const r = au.addRoute(ids.a, ids.b, 'copper');
      s.power.invalidate();
      return r;
    }, ids);
    return ids;
  }
}

/** What has been done by hand: things carried to and from the store, and things crafted at the table. */
const hand = (t) => t.run(() => ({ carry: window.solarbloom.sim.automation.handCount('carry'), craft: window.solarbloom.sim.automation.handCount('craft') }));
