// E23.6.1 (#435) and E23.6.2 (#391): the workshop at the workbench beside the house (#783), with the keyboard alone and
// with a pad alone, at 1280 × 800. Craft: make Wire while the game is paused. Upgrade: buy a level research has opened.
// Research: look closely at a find and start a project. Decorations and a machine made at the table, then taken from
// the build menu and placed with Space / A at the build cursor.
//
// Every check named "keys: ..." has a twin "pad: ...": the same thing done with a pad's d-pad and buttons only.
// The game: a little way into the Old City (Copper and Timber carried, Pylon awake so the research station is there, a
// finished project that opened the backpack upgrade), Bloombot at the workbench facing it.
import { reachPiece } from '../lib/start-game.mjs';
import { stopBuilding, frames, plugInPad, unplugPad, padPress, PAD } from '../lib/build.mjs';

export default {
  topic: 'workshop',
  about: 'The workbench opens the workshop, where keys or a pad alone make things, buy upgrades and start research, and what is made goes down from the build menu.',
  areas: ['ui', 'build', 'input', 'pad', 'house'],
  setup: async (t) => {
    // open, restored ground west of the fountain to build on
    await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      for (let x = 6; x < 12; x++)
        for (let z = 8; z < 13; z++) {
          const tile = s.grid.get('g', x, z);
          if (!tile || tile.occupantId) continue;
          tile.blocked = false;
          tile.ground = 'restored';
          tile.pollution = 0;
          tile.bloom = 1;
          s.grid.touch(tile);
          g.chunks.markTile(tile);
        }
    });
    await atBench(t, 'keys');
  },
  checks: {
    // ── at the workbench ──
    'the workbench beside the house offers crafting': async (t) => {
      await atBench(t, 'keys');
      const id = await t.run(() => window.solarbloom.interactTarget()?.id);
      t.expect(id === 'craft:bench', `facing the workbench, Interact would use ${id}`);
    },
    "the house's wall doesn't open crafting": async (t) => {
      // #783: the house is a home now
      await atBench(t, 'keys');
      const id = await facing(t, 3.5, 5.5, Math.PI);
      t.expect(id !== 'craft:table' && id !== 'craft:bench', `facing the house's wall, Interact would use ${id}`);
    },
    'the door offers the radio or the bed': async (t) => {
      // the house's own things: the radio by day (E23.7.2), the bed from dusk
      await atBench(t, 'keys');
      const id = await facing(t, 4.5, 6.5, Math.PI);
      t.expect(id === 'house:radio' || id === 'house:sleep', `at the door, Interact would use ${id}`);
    },
    'the table lists the Water Condenser with its recipe': async (t) => {
      await openWorkshop(t, 'keys');
      const listed = await t.run(() => [...document.querySelectorAll('#craftScreen .cr-machines li')].map((l) => l.getAttribute('aria-label')).find((l) => /^Water Condenser:/.test(l ?? '')));
      t.expect(/12 Scrap/.test(listed ?? '') && /6 Copper/.test(listed ?? '') && /2 Wire/.test(listed ?? ''), `the table lists "${listed}"`);
    },
    ...deviceChecks('keys'),
    ...deviceChecks('pad'),
  },
};

/** The checks done with one device, `keys` or `pad`, each named after it. */
function deviceChecks(dev) {
  const k = dev === 'pad' ? { go: 'A', back: 'B', menu: 'Y', place: 'A' } : { go: 'Enter', back: 'Esc', menu: 'Q', place: 'Space' };
  const c = {
    // ── craft ──
    'the workshop opens at the workbench and the game pauses': async (t) => {
      await openWorkshop(t, dev);
      t.expect(await t.run(() => window.solarbloom.paused), 'the game is still running');
    },
    'reaches Wire on the Craft tab': async (t) => {
      await openWorkshop(t, dev);
      t.expect(await moveTo(t, '#crc-wire', dev), 'the focus never reached Wire');
    },
    [`${k.go} on Wire steps into Make`]: async (t) => {
      await openWorkshop(t, dev);
      await moveTo(t, '#crc-wire', dev);
      await go(t, dev);
      const at = await t.run(() => document.activeElement?.id);
      t.expect(at === 'cr-make-1', `the focus went to ${at}`);
    },
    'makes Wire while the game is paused': async (t) => {
      await openWorkshop(t, dev);
      await moveTo(t, '#crc-wire', dev);
      await go(t, dev);
      await go(t, dev);
      await t.page.waitForFunction(() => window.solarbloom.sim.inventory.count('wire') >= 2, null, { timeout: 10_000 }).catch(() => {});
      const made = await t.run(() => ({ wire: window.solarbloom.sim.inventory.count('wire'), copper: window.solarbloom.sim.inventory.count('copper'), live: document.querySelector('#craftScreen .bp-live').textContent, paused: window.solarbloom.paused }));
      t.expect(made.wire === 2 && made.copper === 30 && made.paused, `after Make: ${JSON.stringify(made)}`);
      await t.shot(`craft-${dev}`);
    },

    // ── upgrade ──
    'reaches the backpack upgrade': async (t) => {
      await openWorkshop(t, dev);
      await toTab(t, dev, 1);
      t.expect(await moveTo(t, '#cr-up-backpack', dev), 'the focus never reached the backpack upgrade');
    },
    'buys a level of the backpack upgrade': async (t) => {
      await openWorkshop(t, dev);
      await toTab(t, dev, 1);
      await moveTo(t, '#cr-up-backpack', dev);
      const before = await t.run(() => window.solarbloom.sim.inventory.stackLimit());
      await go(t, dev);
      const after = await t.run(() => ({ lvl: window.solarbloom.sim.research.level('backpack'), stack: window.solarbloom.sim.inventory.stackLimit() }));
      t.expect(after.lvl === 1 && after.stack === before + 20, `level ${after.lvl}, stacks ${before} → ${after.stack}`);
      await t.shot(`upgrade-${dev}`);
    },

    // ── research ──
    'reaches a new find': async (t) => {
      await openWorkshop(t, dev);
      const find = await toFinds(t, dev);
      t.expect(await moveTo(t, `#${find}`, dev), `the focus never reached ${find}`);
    },
    'looking closely at a find opens projects': async (t) => {
      await lookAtFind(t, dev);
      const opened = await t.run(() => window.solarbloom.sim.research.open().map((p) => p.id));
      t.expect(opened.length > 0, 'no project opened');
    },
    'reaches a project that can start': async (t) => {
      const pid = await lookAtFind(t, dev);
      if (!pid) t.fail('no project that can start');
      t.expect(await moveTo(t, `#rs-p-${pid}`, dev), `the focus never reached project ${pid}`);
    },
    'starts a project and it is on the bench': async (t) => {
      const pid = await lookAtFind(t, dev);
      if (!pid) t.fail('no project that can start');
      await moveTo(t, `#rs-p-${pid}`, dev);
      await go(t, dev);
      if (!(await t.run(() => document.activeElement?.id === 'rs-start'))) await moveTo(t, '#rs-start', dev);
      await go(t, dev);
      const bench = await t.run(() => window.solarbloom.sim.research.bench().map((b) => b.project.id));
      t.expect(bench.includes(pid), `on the bench: ${bench.join(', ') || 'nothing'}, wanted ${pid}`);
      await t.shot(`research-${dev}`);
    },
    'the panel fits 1280 × 800': async (t) => {
      await openWorkshop(t, dev);
      await toFinds(t, dev);
      const fits = await t.run(() => {
        const r = document.querySelector('#craftScreen .bp-card').getBoundingClientRect();
        return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      });
      t.expect(fits, 'the panel runs off the screen');
    },
    [`${k.back} closes it and the game runs again`]: async (t) => {
      await openWorkshop(t, dev);
      await back(t, dev);
      await t.page.waitForFunction(() => !window.solarbloom.hud.craft.isOpen, null, { timeout: 5_000 }).catch(() => {});
      const s = await t.run(() => ({ open: window.solarbloom.hud.craft.isOpen, paused: window.solarbloom.paused }));
      t.expect(!s.open && !s.paused, `the workshop open: ${s.open}, the game paused: ${s.paused}`);
    },

    // ── decorations made at the table ──
    'reaches the bench under Decorations': async (t) => {
      await openWorkshop(t, dev);
      t.expect(await moveTo(t, '#cr-decor-bench', dev), 'the focus never reached the bench');
    },
    'makes the bench once, for 2 Planks': async (t) => {
      await openWorkshop(t, dev);
      const before = await planks(t);
      await moveTo(t, '#cr-decor-bench', dev);
      await go(t, dev);
      const made = await t.run(() => ({ made: window.solarbloom.sim.crafting.decorMade('bench'), live: document.querySelector('#craftScreen .bp-live').textContent }));
      const after = await planks(t);
      t.expect(made.made && after === before - 2, `the bench made: ${made.made}, Planks ${before} → ${after} ("${made.live}")`);
      await t.shot(`decor-${dev}`);
    },
    'reaches the Solar garden light under Decorations': async (t) => {
      await openWorkshop(t, dev);
      t.expect(await moveTo(t, '#cr-decor-solarstake', dev), 'the focus never reached the Solar garden light');
    },
    'makes the Solar garden light from a Sun cell and a Scrap': async (t) => {
      // E23.3.5 × E23.6.1: a night light is made at the table too
      await openWorkshop(t, dev, { sunCell: 1 });
      await moveTo(t, '#cr-decor-solarstake', dev);
      await go(t, dev);
      const light = await t.run(() => ({ made: window.solarbloom.sim.crafting.decorMade('solarstake'), sunCells: window.solarbloom.sim.inventory.count('sunCell'), live: document.querySelector('#craftScreen .bp-live').textContent }));
      t.expect(light.made && light.sunCells === 0, `after Make: ${JSON.stringify(light)}`);
      await t.run(() => document.querySelector('#craftScreen .cr-decor li:last-child')?.scrollIntoView({ block: 'center' }));
      await t.shot(`light-${dev}`);
    },

    // ── placed from the build menu ──
    [`${k.menu} opens the build menu, and it is seen`]: async (t) => {
      await madeAtTable(t, dev);
      const p = await pick(t, dev, 'decor:bench');
      t.expect(p.tray.w > 0 && p.tray.h > 0, `the menu's panel is ${p.tray.w} × ${p.tray.h}`);
    },
    'the bench is taken from the build menu': async (t) => {
      await madeAtTable(t, dev);
      const p = await pick(t, dev, 'decor:bench');
      t.expect(p.inHand, `in hand: ${await t.run(() => window.solarbloom.hud.currentTool)}`);
      await t.shot(`buildmenu-${dev}`);
    },
    [`${k.place} places the bench, free`]: async (t) => {
      await madeAtTable(t, dev);
      await pick(t, dev, 'decor:bench');
      const before = await planks(t);
      const why = await placeAt(t, dev, 7, 9);
      const bench = await t.run(() => window.solarbloom.cozy.decorAt('g', 7, 9)?.kind);
      const after = await planks(t);
      t.expect(bench === 'bench' && after === before, `at (7, 9): ${bench}${why ? ` (${why})` : ''}; Planks ${before} → ${after}`);
    },
    'the Solar garden light is taken from the build menu': async (t) => {
      await madeAtTable(t, dev);
      const p = await pick(t, dev, 'decor:solarstake');
      t.expect(p.tray.w > 0 && p.inHand, `the menu's panel ${p.tray.w} wide, in hand: ${await t.run(() => window.solarbloom.hud.currentTool)}`);
    },
    [`${k.place} places the Solar garden light`]: async (t) => {
      await madeAtTable(t, dev);
      await pick(t, dev, 'decor:solarstake');
      const why = await placeAt(t, dev, 9, 9);
      const lit = await t.run(() => window.solarbloom.cozy.decorAt('g', 9, 9)?.kind);
      t.expect(lit === 'solarstake', `at (9, 9): ${lit}${why ? ` (${why})` : ''}`);
    },
    'the Water Condenser is taken from the build menu': async (t) => {
      await atBench(t, dev);
      await t.run(() => window.solarbloom.sim.inventory.add('wire', 2));
      const p = await pick(t, dev, 'condenser');
      t.expect(p.tray.w > 0 && p.inHand, `the menu's panel ${p.tray.w} wide, in hand: ${await t.run(() => window.solarbloom.hud.currentTool)}`);
    },
    [`${k.place} builds the Water Condenser for exactly its recipe`]: async (t) => {
      // a machine from its table recipe: 12 Scrap, 6 Copper and 2 Wire, paid exactly where it is built
      await atBench(t, dev);
      await t.run(() => window.solarbloom.sim.inventory.add('wire', 2));
      await pick(t, dev, 'condenser');
      const before = await total(t);
      const why = await placeAt(t, dev, 8, 11);
      const at = await t.run(() => {
        const m = window.solarbloom.sim.machinesOfType('condenser')[0];
        return m && [m.x, m.z];
      });
      const paid = await total(t);
      t.expect(!!at && paid.scrap === before.scrap - 12 && paid.copper === before.copper - 6 && paid.wire === before.wire - 2, `built at ${JSON.stringify(at)}${why ? ` (${why})` : ''}; ${JSON.stringify(before)} → ${JSON.stringify(paid)}`);
      await back(t, dev); // nothing more to build: B / Esc puts it away
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.cancelWalk();
        g.bot.teleport('g', 8.5, 13.5);
        g.bot.pose.facing = Math.PI;
      });
      await t.page.waitForFunction(() => !window.solarbloom.camera.building, null, { timeout: 10_000 }).catch(() => {});
      await frames(t, 30);
      await t.shot(`placed-${dev}`);
    },
  };
  return Object.fromEntries(Object.entries(c).map(([name, fn]) => [`${dev}: ${name}`, fn]));
}

// ── the game as each check starts it ────────────────────────────────────────────────────────────────────────────────

/**
 * Puts the game back as a check expects it and stands Bloombot at the workbench, facing it: the workshop and the
 * build menu shut, nothing in hand, the pack, the store and research as the game began, nothing made or placed on the
 * building ground, and a pad plugged in for `pad` (none for `keys`).
 */
async function atBench(t, dev, extra = {}) {
  if (await t.run(() => window.solarbloom.hud.craft.isOpen)) {
    await t.page.keyboard.press('Escape');
    await t.page.waitForFunction(() => !window.solarbloom.hud.craft.isOpen, null, { timeout: 5_000 }).catch(() => {});
  }
  await stopBuilding(t, { home: false });
  await unplugPad(t);
  await t.run((extra) => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    for (const bag of [sv.pack, sv.store]) for (const m of Object.keys(bag)) delete bag[m];
    Object.assign(sv.pack, { scrap: 30, seeds: 12, copper: 32, timber: 20 });
    Object.assign(sv.store, { planks: 20, scrap: 40 });
    for (const [m, n] of Object.entries(extra)) s.inventory.add(m, n);
    sv.tier = 1;
    sv.keepers.pylon = { step: 'request1' };
    sv.research = { analysed: [], done: ['rb-backpack'], running: [], levels: {} };
    sv.decorMade = (sv.decorMade ?? []).filter((id) => id !== 'bench' && id !== 'solarstake');
    for (const [x, z] of [[7, 9], [9, 9]]) g.cozy.removeDecor('g', x, z);
    for (const m of [...s.machinesOfType('condenser')]) s.build.remove(m.id);
    for (const [x, z] of [[7, 9], [9, 9], [8, 11]]) {
      const tile = s.grid.get('g', x, z);
      if (tile) g.chunks.markTile(tile);
    }
    // #783: the workbench stands outside beside the house: Bloombot in front of it, facing it
    g.sim.journal.readNote('workbench'); // #984: his notes on it and on the shed door read (the story-notes checks read them)
    g.sim.journal.readNote('shed');
    g.bot.cancelWalk?.();
    g.bot.teleport('g', 6.5, 3.5);
    g.bot.pose.facing = -Math.PI / 2;
  }, extra);
  if (dev === 'pad') await plugInPad(t);
  await t.page.waitForFunction(() => window.solarbloom.interactTarget()?.id === 'craft:bench', null, { timeout: 5_000 }).catch(() => {});
}

/** What Interact would use with Bloombot stood at (x, z) facing `facing`. */
async function facing(t, x, z, facing) {
  await t.run(([x, z, f]) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z);
    g.bot.pose.facing = f;
  }, [x, z, facing]);
  await frames(t, 10);
  const id = await t.run(() => window.solarbloom.interactTarget()?.id);
  await atBench(t, 'keys');
  return id;
}

/** At the workbench (with `extra` things carried), Interact (E / A): the workshop open on its Craft tab. */
async function openWorkshop(t, dev, extra) {
  await atBench(t, dev, extra);
  await interact(t, dev);
  await t.page.waitForSelector('#craftScreen.open', { timeout: 10_000 });
}

/** Steps `n` tabs on (E / RB) and waits for the Upgrade tab's first card, or the Research tab's finds. */
async function toTab(t, dev, n) {
  for (let i = 0; i < n; i++) await nextTab(t, dev);
  await t.page.waitForSelector(n === 1 ? '#cr-up-backpack' : '[data-find]', { timeout: 10_000 });
}

/** On to the Research tab. Returns the first find's id. */
async function toFinds(t, dev) {
  await toTab(t, dev, 2);
  return t.run(() => document.querySelector('[data-find]').id);
}

/** On the Research tab, the first find looked at closely. Returns a project that can start now, if one opened. */
async function lookAtFind(t, dev) {
  await openWorkshop(t, dev);
  const find = await toFinds(t, dev);
  await moveTo(t, `#${find}`, dev);
  await go(t, dev);
  return t.run(() => {
    const r = window.solarbloom.sim.research;
    return r.open().find((p) => !r.problem(p.id))?.id;
  });
}

/** At the workbench with the bench and the Solar garden light already made (free from the build menu now). */
async function madeAtTable(t, dev) {
  await atBench(t, dev);
  await t.run(() => {
    const c = window.solarbloom.sim.crafting;
    c.giveDecor('bench');
    c.giveDecor('solarstake');
  });
}

const planks = (t) => t.run(() => window.solarbloom.sim.inventory.count('planks') + window.solarbloom.sim.inventory.stored('planks'));
const total = (t) =>
  t.run(() => {
    const inv = window.solarbloom.sim.inventory;
    return Object.fromEntries(['scrap', 'copper', 'wire'].map((m) => [m, inv.count(m) + inv.stored(m)]));
  });

// ── the player's hands: keys or a pad ───────────────────────────────────────────────────────────────────────────────

const go = (t, dev) => (dev === 'pad' ? padPress(t, PAD.A) : t.page.keyboard.press('Enter'));
const nextTab = (t, dev) => (dev === 'pad' ? padPress(t, PAD.RB) : t.page.keyboard.press('KeyE'));
const back = (t, dev) => (dev === 'pad' ? padPress(t, PAD.B) : t.page.keyboard.press('Escape'));
const interact = (t, dev) => (dev === 'pad' ? padPress(t, PAD.A) : t.page.keyboard.press('KeyE'));

/** Moves the focus onto an element with the d-pad or the arrow keys, as a player would. */
async function moveTo(t, sel, dev) {
  return moveFocus(t.page, sel, dev);
}

/** (moveTo on a bare page, as tests/e2e/lib/start-game.mjs reachPiece calls it) */
async function moveFocus(page, sel, dev) {
  for (let i = 0; i < 60; i++) {
    const dir = await page.evaluate((sel) => {
      const target = document.querySelector(sel);
      const c = document.activeElement;
      if (!target) return 'missing';
      if (c === target) return 'here';
      if (!c || c === document.body) return 'down';
      if (c.closest('[role=tablist]')) return 'down';
      // the build menu's levels are columns: from a kind or a group, a piece is in the column to the right
      const a = c.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      return Math.abs(dy) > 6 ? (dy > 0 ? 'down' : 'up') : dx > 0 ? 'right' : 'left';
    }, sel);
    if (dir === 'here') return true;
    if (dir === 'missing') return false;
    if (dev === 'pad') await padPressOn(page, { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right }[dir]);
    else await page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]);
    await page.waitForTimeout(30);
  }
  return false;
}

/** A pad button pressed and let go over a few frames, on a bare page. */
async function padPressOn(page, b) {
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
 * Takes a build from the build menu as a player does: Q (Y on the pad) opens it, a level at a time to the piece's kind
 * (Decorations: onto All, then in), the arrows / d-pad to its card, Enter / A takes it. Returns the size of the menu's
 * panel as it opened (it must be seen) and whether the build is in hand.
 */
async function pick(t, dev, tool) {
  if (dev === 'pad') await padPress(t, PAD.Y);
  else await t.page.keyboard.press('KeyQ');
  await t.page.waitForSelector('#buildMenu.open', { timeout: 10_000 }).catch(() => {});
  const tray = await t.run(() => {
    const r = document.querySelector('#buildMenu .bm-col:not([hidden])')?.getBoundingClientRect();
    return r ? { w: Math.round(r.width), h: Math.round(r.height) } : { w: 0, h: 0 };
  });
  await reachPiece(t.page, dev, tool, moveFocus);
  const ok = await moveTo(t, `#buildMenu.open [data-tool="${tool}"]`, dev);
  if (ok) await go(t, dev);
  const inHand = ok && (await t.page.waitForFunction((tool) => window.solarbloom.hud.currentTool === tool, tool, { timeout: 5_000 }).then(() => true).catch(() => false));
  return { tray, inHand };
}

/**
 * Places what is in hand on (x, z) (a machine's corner, or a decoration's square). Build mode places on the build
 * cursor's square (here the cursor the pad's right stick moves, set straight onto the spot), so Bloombot stands two
 * squares off, the cursor goes on the spot, then Space or A places. Returns what the game said if nothing was placed.
 */
async function placeAt(t, dev, x, z) {
  await t.page.waitForFunction(() => window.solarbloom.bot.visuals.busy !== 'assemble', null, { timeout: 30_000 }).catch(() => {});
  const ok = await t.run(async ({ x, z }) => {
    const g = window.solarbloom;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const tool = g.hud.currentTool;
    const machine = !tool.startsWith('decor:');
    const cx = x + 0.5;
    const cz = z + 0.5;
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const sx = cx + dx * 2;
      const sz = cz + dz * 2;
      g.bot.cancelWalk();
      g.bot.teleport('g', sx, sz);
      if (Math.hypot(g.bot.pose.x - sx, g.bot.pose.z - sz) < 0.05) break;
    }
    g.pointer.inside = false; // no mouse: the build cursor aims
    g.pointerAt = 0;
    g.cursor = { x: cx - g.bot.pose.x, z: cz - g.bot.pose.z };
    for (let f = 0; f < 3; f++) await frame();
    const p = g.buildAim().p;
    if (!p) return false;
    const a = machine ? g.sim.build.anchorFor(tool, p.fx, p.fz) : { x: Math.floor(p.fx), z: Math.floor(p.fz) };
    return a.x === x && a.z === z;
  }, { x, z });
  if (!ok) return 'the build cursor never rested on it';
  await t.run(() => {
    const g = window.solarbloom;
    window.__fails = [];
    if (!g.hud.__failHook) {
      const o = g.hud.showFail.bind(g.hud);
      g.hud.showFail = (m, ...a) => (window.__fails.push(m), o(m, ...a));
      g.hud.__failHook = true;
    }
  });
  if (dev === 'pad') await padPress(t, PAD.A);
  else await t.page.keyboard.press('Space');
  await t.settle(500);
  return (await t.run(() => window.__fails.join(' | '))) || undefined;
}
