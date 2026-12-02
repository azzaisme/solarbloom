// Epic #845 (#860): the house's rooms. Bloombot walks (for real, cell by cell) from the front door into every room and
// up to every piece of furniture, reads each prompt, puts a decoration down in each room, and comes back to the door.
// The House has a kitchen, the Home a kitchen and a bedroom; inner walls sink while they stand between the camera and
// Bloombot; a game saved in the kitchen comes back in the kitchen.
import { waitForGame } from '../lib/start-game.mjs';
import { atLevel, atLeast, goIn, HOUSE_SETTINGS, keyOf, press, prompt, PROMPTS, reviewShot, stock, visitPiece, walk, where } from '../lib/house.mjs';

const NAME = { 3: 'House', 4: 'Home' };
const ROOMS = { 3: ['main', 'kitchen'], 4: ['main', 'kitchen', 'bedroom'] };

/** Walks into the back half of a room, facing its back wall. */
async function intoRoom(t, level, id) {
  await atLevel(t, level);
  const r = await t.run((id) => window.solarbloom.sim.house.rooms().find((r) => r.id === id), id);
  if (!r) t.fail(`the ${NAME[level]} has no ${id}`);
  const x = r.x + Math.floor(r.w / 2);
  const there = await walk(t.page, x, r.z + 1, x, r.z);
  return { there, w: await where(t.page) };
}

/** The checks for one level. */
const levelChecks = (level) => {
  const name = NAME[level];
  const checks = {
    [`in through the ${name}'s front door, Bloombot is in the main room`]: async (t) => {
      await atLevel(t, level);
      await goIn(t.page); // in again by the door, wherever an earlier check left Bloombot
      const w = await where(t.page);
      t.expect(w.room === 'main', `in the ${w.room}`);
      await reviewShot(t, `${level}-${name.toLowerCase()}-main`);
    },
    [`the ${name} has ${ROOMS[level].join(', ')}`]: async (t) => {
      await atLevel(t, level);
      const rooms = await t.run(() => window.solarbloom.sim.house.rooms().map((r) => r.id));
      t.expect(rooms.length === level - 1 && JSON.stringify(rooms) === JSON.stringify(ROOMS[level]), `rooms: ${rooms.join(', ')}`);
    },
  };
  for (const id of ROOMS[level].slice(1)) {
    checks[`Bloombot walks into the ${name}'s ${id}`] = async (t) => {
      const { there, w } = await intoRoom(t, level, id);
      t.expect(there && w.room === id, `in the ${w.room}`);
      await reviewShot(t, `${level}-${name.toLowerCase()}-${id}`);
    };
    checks[`in the ${name}'s ${id}, its near wall sinks so nothing stands between the camera and Bloombot`] = async (t) => {
      const { w } = await intoRoom(t, level, id);
      t.expect(w.walls.some((h) => h < 1) && w.blocking === 0, `walls ${w.walls.join(', ')}, ${w.blocking} in the way`);
    };
  }
  checks[`Bloombot walks up to every piece of the ${name}'s furniture, each in view, with its prompt`] = async (t) => {
    await atLevel(t, level);
    const bad = [];
    for (const id of await t.run(() => window.solarbloom.sim.house.furniture().map((f) => f.id))) {
      const v = await visitPiece(t.page, id);
      const seen = await where(t.page);
      if (!(v.ok && (!PROMPTS[id] || PROMPTS[id].test(v.text)) && seen.blocking === 0)) bad.push(`${id}: "${v.text}" (${seen.blocking} walls in the way)`);
    }
    t.expect(!bad.length, bad.join(' | '));
  };
  checks[`Bloombot walks back to the ${name}'s front door`] = async (t) => {
    await intoRoom(t, level, ROOMS[level].at(-1));
    const door = await t.run(() => window.solarbloom.sim.house.doorInside());
    const back = await walk(t.page, door[0], door[1], door[0], door[1] + 1);
    const p = await prompt(t.page);
    t.expect(back && /Go outside/.test(p), `at the door: "${p}"`);
  };
  checks[`from the ${name}'s door, looking in, the inner walls stand tall`] = async (t) => {
    await intoRoom(t, level, ROOMS[level].at(-1));
    const door = await t.run(() => window.solarbloom.sim.house.doorInside());
    await walk(t.page, door[0], door[1], door[0], door[1] + 1);
    // the view turned back to its usual angle (looking in from the door's side)
    await t.run(() => window.solarbloom.camera.recentre());
    await t.page.waitForFunction(() => window.solarbloom.houseInside.wallHeights().every((h) => h > 2), null, { timeout: 10_000, polling: 100 }).catch(() => {});
    const w = await where(t.page);
    t.expect(w.walls.every((h) => h > 2), `walls ${w.walls.join(', ')}`);
  };
  return checks;
};

const plants = (t) => t.run(() => window.solarbloom.cozy.decorations().filter((d) => d.roofId === 'house').map((d) => `${d.kind}@${d.x},${d.z}`).sort());

/** A houseplant put down in a room of the Home with Bloombot's own key; returns its square, before and after. */
async function plantIn(t, room) {
  await atLeast(t, 4);
  await t.run(() => {
    const sv = window.solarbloom.sim.state.salvage;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'pot', 'houseplant'])].sort();
  });
  // a square in the room where a houseplant may go, with a free square beside it to stand on facing it: asked of the
  // game, not written down, as the rooms' furniture changes
  const spots = await t.run((room) => {
    const g = window.solarbloom;
    const h = g.sim.house;
    const reach = h.reach();
    const out = [];
    for (const t of g.sim.grid.tilesOf('house')) {
      if (t.x === 2 && t.z === 1) continue; // where Bloombot stands to be saved in the kitchen
      if (h.roomAt(t.x, t.z)?.id !== room || g.cozy.canDecorate('houseplant', 'house', t.x, t.z) !== undefined) continue;
      for (const [sx, sz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const [x, z] = [t.x + sx, t.z + sz];
        if (reach.has(`${x},${z}`) && h.roomAt(x, z)?.id === room && !h.wallBetween(t.x, t.z, x, z) && !g.cozy.decorAt('house', x, z)) out.push([x, z, t.x, t.z]);
      }
    }
    return out;
  }, room);
  let at;
  for (const s of spots.slice(0, 8)) {
    if (!(await walk(t.page, ...s))) continue;
    await t.run(() => window.solarbloom.selectTool('decor:houseplant'));
    await t.page.waitForFunction(() => !!window.solarbloom.buildAim().p?.tile, null, { timeout: 5_000, polling: 100 }).catch(() => {});
    await t.settle(300);
    const aimed = await t.run(() => window.solarbloom.buildAim().p?.tile);
    if (aimed && aimed.x === s[2] && aimed.z === s[3]) {
      at = s;
      break;
    }
    await t.run(() => window.solarbloom.selectTool('inspect'));
  }
  const before = await plants(t);
  if (at) {
    await press(t.page, await keyOf(t.page, 'pulse'));
    await t.page.waitForFunction((n) => window.solarbloom.cozy.insideCount() > n, before.length, { timeout: 10_000, polling: 100 }).catch(() => {});
  }
  const after = await plants(t);
  await t.run(() => window.solarbloom.selectTool('inspect'));
  const sq = at && `houseplant@${at[2]},${at[3]}`;
  if (sq) (t.state.planted ??= {})[room] = sq;
  return { sq, before, after };
}

/** A houseplant in each room of the Home (the ones the checks put down, or put down here). */
async function threePlants(t) {
  for (const room of ROOMS[4]) if (!t.state.planted?.[room] || !(await plants(t)).includes(t.state.planted[room])) await plantIn(t, room);
  return ROOMS[4].map((r) => t.state.planted?.[r]).filter(Boolean);
}

/** Saved standing in the kitchen, then loaded again. */
async function reloadInKitchen(t) {
  if (t.state.reloaded) return t.state.reloaded;
  const down = await threePlants(t);
  const saved = await plants(t);
  const inKitchen = await walk(t.page, 2, 1, 2, 0);
  await t.run(() => window.solarbloom.saveNow?.());
  await t.page.goto(`${t.base}/?slot=1&gfx=low`);
  await waitForGame(t.page);
  await t.run(() => window.solarbloom.pause?.clear?.('blur'));
  await t.page.waitForFunction(() => window.solarbloom.houseInside.wallHeights().some((h) => h < 1), null, { timeout: 10_000, polling: 100 }).catch(() => {});
  t.state.reloaded = { down, saved, inKitchen, w: await where(t.page), kept: await plants(t) };
  return t.state.reloaded;
}

const plantCheck = (room) => async (t) => {
  const { sq, before, after } = await plantIn(t, room);
  t.expect(!!sq && after.includes(sq) && after.length === before.length + 1 && before.every((p) => after.includes(p)), `in the ${room}: ${sq ?? 'no spot'}; before ${before.join(' ')}; after ${after.join(' ')}`);
};

export default {
  topic: 'house-rooms',
  about: "The House's and the Home's rooms: walked into, every piece reached in view, walls sinking for the camera, decorated, and kept by a reload.",
  areas: ['house', 'camera', 'save'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = (t) => stock(t.page);
    await stock(t.page);
  },
  checks: {
    ...levelChecks(3),
    ...levelChecks(4),
    "a houseplant goes down in the Home's main room with Bloombot's key, and nothing else moves": plantCheck('main'),
    "a houseplant goes down in the Home's kitchen with Bloombot's key, and nothing else moves": plantCheck('kitchen'),
    "a houseplant goes down in the Home's bedroom with Bloombot's key, and nothing else moves": plantCheck('bedroom'),
    'saved in the kitchen, a reload brings Bloombot back in the kitchen, in view': async (t) => {
      const r = await reloadInKitchen(t);
      t.expect(r.inKitchen, 'Bloombot did not walk back into the kitchen before the save');
      t.expect(r.w.room === 'kitchen' && r.w.walls.some((h) => h < 1) && r.w.blocking === 0, `after a reload: ${JSON.stringify(r.w)}`);
    },
    'after a reload the three houseplants are still in their squares': async (t) => {
      const r = await reloadInKitchen(t);
      t.expect(r.down.length === 3 && r.down.every((p) => r.kept.includes(p)) && JSON.stringify(r.kept) === JSON.stringify(r.saved), `saved ${r.saved.join(' ')}; loaded ${r.kept.join(' ')}`);
    },
  },
};
