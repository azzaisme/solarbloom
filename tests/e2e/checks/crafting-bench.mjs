// #783: the crafting bench isn't the house any more. A workbench (a wooden table with tools) stands outside beside
// Bloombot's house from the very start of a new garden; walking up to it and pressing Interact opens crafting. An older
// save (from before the workbench) gets it too, beside the house on a free square, moving nothing the player built.
import { waitForGame } from '../lib/start-game.mjs';
import { frames } from '../lib/build.mjs';

export default {
  topic: 'crafting-bench',
  about: 'A workbench stands beside the house in every garden, old saves too, and Interact there opens crafting.',
  areas: ['build', 'house', 'ui', 'save'],
  query: 'gfx=low',
  settings: { hints: false },
  checks: {
    // ── a new garden ──
    "a new garden has the workbench against the house's east wall": async (t) => {
      const s = await bench(t);
      t.expect(!!s.b && s.b.x === 5 && s.b.z === 3, `the workbench is at ${JSON.stringify(s.b)}, wanted (5, 3)`);
      // a good look at it: Bloombot a little way off, the camera on the bench and the house
      await lookAtBench(t, { x: 2.5, z: 1.5 });
      await t.shot('new-garden-bench');
    },
    'the workbench stands on its own square': async (t) => {
      const s = await bench(t);
      t.expect(s.occ === 'workbench', `its square holds ${s.occ}`);
    },
    'Bloombot walks round the workbench, not through it': async (t) => {
      const s = await bench(t);
      t.expect(s.walk === false, 'its square is walkable');
    },
    'in front of the workbench the prompt says "Use the workbench" with the key (once his note on it is read)': async (t) => {
      // #984: a new garden's bench carries the maker's note: the prompt reads it first
      const first = await promptAtBench(t, { noteRead: false });
      t.expect(/Read the note on the workbench/.test(first) && !/\{/.test(first), `before the note is read, the prompt: "${first}"`);
      const prompt = await promptAtBench(t);
      t.expect(/Use the workbench/.test(prompt) && !/\{/.test(prompt), `the prompt: "${prompt}"`);
      await t.shot('new-garden-prompt');
    },
    'pressing Interact at the workbench opens crafting': async (t) => {
      t.expect(await openBench(t), 'crafting never opened');
      await closeBench(t);
    },
    'the crafting panel is titled Workbench': async (t) => {
      await openBench(t);
      const title = await t.run(() => document.getElementById('crTitle')?.textContent ?? '');
      t.expect(title === 'Workbench', `the panel is titled "${title}"`);
      await t.shot('new-garden-panel');
      await closeBench(t);
    },
    "the house's wall doesn't open crafting": async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 3.5, 5.5);
        g.bot.pose.facing = Math.PI; // north, at the house's front wall
      });
      await frames(t, 10);
      const id = await t.run(() => window.solarbloom.interactTarget()?.id);
      t.expect(id !== 'craft:table' && id !== 'craft:bench', `facing the wall, Interact would use ${id}`);
    },
    'pointing at the workbench in the map view says what it is': async (t) => {
      const tip = await mapTip(t);
      t.expect(/Workbench/.test(tip) && /press/i.test(tip) && !/\{/.test(tip), `the tip: "${tip}"`);
    },

    // ── an older save, from before the workbench, with a chest built where it would go ──
    'an older save gets the workbench beside the house': async (t) => {
      const old = await olderSave(t);
      t.expect(!!old.b && old.beside, `the workbench is at ${JSON.stringify(old.b)}`);
      await t.run(() => {
        const g = window.solarbloom;
        const b = g.sim.bench.at;
        const f = g.sim.bench.front();
        g.bot.teleport('g', f.x + 0.5 + (f.x - b.x) * 1.5, f.z + 0.5 + (f.z - b.z) * 1.5);
        g.bot.faceToward(b.x + 0.5, b.z + 0.5);
      });
      await frames(t, 30);
      await t.shot('older-save-bench');
    },
    "an older save's workbench goes on a free square: the chest there stays": async (t) => {
      const old = await olderSave(t);
      t.expect(old.chest && !(old.b?.x === 5 && old.b?.z === 3), `the chest kept: ${old.chest}, the workbench at ${JSON.stringify(old.b)}`);
    },
    "an older save's workbench stands on its own square": async (t) => {
      const old = await olderSave(t);
      t.expect(old.occ === 'workbench', `its square holds ${old.occ}`);
    },
    'an older save: the prompt in front of the workbench says "Use the workbench"': async (t) => {
      await olderSave(t);
      const prompt = await promptAtBench(t);
      t.expect(/Use the workbench/.test(prompt) && !/\{/.test(prompt), `the prompt: "${prompt}"`);
      await t.shot('older-save-prompt');
    },
    'an older save: pressing Interact at the workbench opens crafting, titled Workbench': async (t) => {
      await olderSave(t);
      t.expect(await openBench(t), 'crafting never opened');
      const title = await t.run(() => document.getElementById('crTitle')?.textContent ?? '');
      t.expect(title === 'Workbench', `the panel is titled "${title}"`);
      await t.shot('older-save-panel');
      await closeBench(t);
    },
    'without the model files the workbench is drawn by hand': async (t) => {
      // models=classic: the same table and tools drawn by hand (a review shot; the check fails on a page error)
      await olderSave(t);
      await t.page.goto(`${t.base}/?slot=2&gfx=low&models=classic`, { waitUntil: 'domcontentloaded' });
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause?.clear?.('blur'));
      const there = await t.run(() => {
        const g = window.solarbloom;
        const b = g.sim.bench.at;
        if (!b) return false;
        const f = g.sim.bench.front();
        g.bot.teleport('g', f.x + 0.5 + (f.x - b.x) * 1.5, f.z + 0.5 + (f.z - b.z) * 1.5);
        g.bot.faceToward(b.x + 0.5, b.z + 0.5);
        return true;
      });
      t.expect(there, 'the game without its model files has no workbench');
      await frames(t, 30);
      await t.shot('drawn-by-hand');
      // back to the older save with its models, as the other checks expect
      await t.page.goto(`${t.base}/?slot=2&gfx=low`, { waitUntil: 'domcontentloaded' });
      await waitForGame(t.page);
      await t.run(() => window.solarbloom.pause?.clear?.('blur'));
    },
  },
};

/** Where the workbench is, what its square holds, and whether Bloombot could walk onto it. */
const bench = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const b = g.sim.bench.at;
    const tile = b && g.sim.grid.get('g', b.x, b.z);
    return { b, occ: tile?.occupantId, walk: b && g.bot.walker.walkable('g', b.x, b.z) };
  });

/** Bloombot stood off the workbench by `off` squares, facing it, and the camera settled. */
async function lookAtBench(t, off) {
  await t.run((off) => {
    const g = window.solarbloom;
    const b = g.sim.bench.at;
    g.bot.teleport('g', b.x + off.x, b.z + off.z);
    g.bot.faceToward(b.x + 0.5, b.z + 0.5);
  }, off);
  await frames(t, 30);
}

/** Bloombot on the workbench's front square, facing it, until Interact would use it. Returns the prompt as shown. */
async function promptAtBench(t, { noteRead = true } = {}) {
  await t.run((noteRead) => {
    const g = window.solarbloom;
    if (noteRead) g.sim.journal.readNote('workbench'); // #984: his note on the bench is read first (story-notes checks that)
    const b = g.sim.bench.at;
    const f = g.sim.bench.front();
    g.bot.teleport('g', f.x + 0.5, f.z + 0.5);
    g.bot.faceToward(b.x + 0.5, b.z + 0.5);
  }, noteRead);
  await t.page.waitForFunction(() => window.solarbloom.interactTarget()?.id === 'craft:bench', null, { timeout: 10_000, polling: 50 }).catch(() => {});
  if (!noteRead) await t.settle(500);
  else await t.page.waitForFunction(() => /Use the workbench/.test(document.getElementById('prompt')?.innerText ?? ''), null, { timeout: 5_000 }).catch(() => {});
  return t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
}

/** At the workbench, the player's own Interact key: true once crafting is open. */
async function openBench(t) {
  await promptAtBench(t);
  const key = await t.run(() => window.solarbloom.bindings.keys.interact[0]);
  await t.page.keyboard.press(key.replace(/^Key/, ''));
  return t.page
    .waitForSelector('#craftScreen.open', { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
}

async function closeBench(t) {
  await t.page.keyboard.press('Escape');
  await t.page.waitForFunction(() => !document.querySelector('#craftScreen.open'), null, { timeout: 10_000 }).catch(() => {});
}

/**
 * The map view brought in close over the house, the pointer on the workbench's square until its tip shows. Returns the
 * tip's text, after a review shot; the map view is shut again after.
 */
async function mapTip(t) {
  await t.run(() => {
    const g = window.solarbloom;
    g.bot.teleport('g', 10.5, 12.5);
    g.bot.pose.facing = 0;
    const b = g.sim.bench.at;
    g.toggleOverview();
    g.camera.glide(b.x + 0.5, 0, b.z + 0.5, 1.5);
  });
  // where the bench's square is on screen once the camera has settled: the point the game's own pointer pick reads as
  // that square (the same pick the hover uses)
  const at = () =>
    t.run(() => {
      const g = window.solarbloom;
      const b = g.sim.bench.at;
      const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', b.x, b.z)));
      return { x: v.x, y: v.y };
    });
  let p = await at();
  for (let i = 0; i < 60; i++) {
    await frames(t, 5);
    const q = await at();
    const still = Math.hypot(q.x - p.x, q.y - p.y) < 0.5;
    p = q;
    if (still) break;
  }
  const tip = await t.run((p) => {
    const g = window.solarbloom;
    const b = g.sim.bench.at;
    for (let r = 0; r <= 24; r += 2)
      for (let a = 0; a < (r ? 12 : 1); a++) {
        const x = p.x + Math.cos((a * Math.PI) / 6) * r;
        const y = p.y + Math.sin((a * Math.PI) / 6) * r;
        const hit = g.pick(x, y)?.tile;
        if (hit && hit.x === b.x && hit.z === b.z) return { x, y };
      }
    return p;
  }, p);
  // hover there (each pointer move is a fresh hover), until the tip shows
  for (let i = 0; i < 12; i++) {
    await t.page.mouse.move(tip.x + (i % 2 ? 0.5 : 0), tip.y);
    const shown = await t.page
      .waitForFunction(() => {
        const e = document.getElementById('tip');
        return !!e && getComputedStyle(e).display !== 'none' && /Workbench/.test(e.innerText);
      }, null, { timeout: 500 })
      .then(() => true)
      .catch(() => false);
    if (shown) break;
  }
  const text = await t.run(() => document.getElementById('tip')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  // the tip shows while the pointer is fresh (a second and a half): keep it fresh for the picture
  await t.run(() => (window.solarbloom.pointerAt = performance.now() + 60_000));
  await t.shot('map-tip');
  await t.run(() => {
    window.solarbloom.pointerAt = 0;
    window.solarbloom.toggleOverview();
  });
  await t.page.mouse.move(5, 5);
  return text;
}

/**
 * The game on slot 2: slot 1's garden saved as it would have been before the workbench (no bench in its save, a chest
 * built on the bench's square), loaded. Made once per page; a check that finds it already open uses it. Returns where
 * its workbench went, whether that is beside the house, whether the chest is where it was built, and what the bench's
 * square holds.
 */
async function olderSave(t) {
  const here = await t.run(() => location.search);
  if (!/slot=2/.test(here) || /models=classic/.test(here)) {
    await t.run(() => window.solarbloom.saveNow());
    await t.run(() => {
      const st = JSON.parse(localStorage.getItem('solarbloom.save.1'));
      delete st.salvage.bench;
      st.machines.push({ id: `m${st.nextId++}`, type: 'chest', roofId: 'g', x: 5, z: 3, size: 1, boostUntil: 0, timer: 0, charge: 0 });
      localStorage.setItem('solarbloom.save.2', JSON.stringify(st));
      const head = localStorage.getItem('solarbloom.save.1.head');
      if (head) localStorage.setItem('solarbloom.save.2.head', head);
    });
    await t.page.goto(`${t.base}/?slot=2&gfx=low`, { waitUntil: 'domcontentloaded' });
    await waitForGame(t.page);
    await t.run(() => window.solarbloom.pause?.clear?.('blur'));
  }
  return t.run(() => {
    const g = window.solarbloom;
    const b = g.sim.bench.at;
    const house = { x: 2, z: 2, size: 3 };
    const beside = !!b && b.x >= house.x - 1 && b.x <= house.x + house.size && b.z >= house.z - 1 && b.z <= house.z + house.size;
    const chest = g.sim.state.machines.some((m) => m.type === 'chest' && m.x === 5 && m.z === 3);
    return { b, beside, chest, occ: b && g.sim.grid.get('g', b.x, b.z)?.occupantId };
  });
}
