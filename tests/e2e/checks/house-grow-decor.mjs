// #862 (epic #845): decorations are kept safe when the house grows. The House is filled to its limit through the game's
// own placing rules (solid pieces where they shut nothing off, flat ones on the rest), then grows to the Home with the
// real delivery: every decoration is still there, none was handed back, none stands in furniture, and Bloombot walks
// for real from the front door into every room, up to every piece of furniture and back.
import { atLevel, growTo, HOUSE_SETTINGS, levelOf, prompt, PROMPTS, restart, reviewShot, stock, visitPiece, walk, where } from '../lib/house.mjs';

const MADE = ['houseplant', 'diningtable', 'pot', 'clock', 'sidetable', 'flowerbed', 'roundrug', 'cushions'];
const prep = async (t) => {
  await stock(t.page);
  await t.run((made) => {
    const sv = window.solarbloom.sim.state.salvage;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), ...made])].sort();
  }, MADE);
};

/** Every decoration inside, and what the house's rules say about the floor now. */
const inside = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const h = g.sim.house;
    const list = g.cozy.decorations().filter((d) => d.roofId === h.layerId);
    const inFurniture = list.filter((d) => h.furnitureAt(d.x, d.z)).map((d) => d.kind);
    return { n: list.length, kinds: list.map((d) => d.kind).sort(), inFurniture, cutOff: h.cutOff()?.id ?? null, limit: h.decorMax() };
  });

/** The House (level 3) filled to its limit by the game's own rules; what it holds is kept in t.state.full. */
async function fullHouse(t) {
  if (t.state.full && (await levelOf(t.page)) === 3) return t.state.full;
  await atLevel(t, 3);
  const filled = await t.run(() => {
    const g = window.solarbloom;
    const h = g.sim.house;
    const limit = h.decorMax();
    const solid = ['houseplant', 'diningtable', 'pot', 'clock', 'sidetable'];
    const flat = ['flowerbed', 'roundrug', 'cushions'];
    const why = {};
    let i = 0;
    for (const t of g.sim.grid.tilesOf(h.layerId)) {
      if (g.cozy.insideCount() >= limit) break;
      if (t.x === Math.floor(g.bot.pose.x) && t.z === Math.floor(g.bot.pose.z)) continue; // not under Bloombot
      for (const kind of [solid[i % solid.length], flat[i % flat.length]]) {
        const no = g.cozy.placeDecor(kind, 0, h.layerId, t.x, t.z);
        if (!no) {
          i++;
          break;
        }
        why[`${kind}: ${no}`] = (why[`${kind}: ${no}`] ?? 0) + 1;
      }
    }
    return { n: g.cozy.insideCount(), why };
  });
  t.state.full = { filled: filled.n, why: filled.why, before: await inside(t) };
  return t.state.full;
}

/** The full House grown to the Home with the real delivery, every hand-back the game makes on the way kept. */
async function grownFull(t) {
  if (t.state.grown && (await levelOf(t.page)) === 4) return t.state.grown;
  if ((await levelOf(t.page)) > 3) await restart(t);
  const full = await fullHouse(t);
  await t.run(() => {
    const g = window.solarbloom;
    window.__handedBack = [];
    const hb = g.handBack.bind(g);
    g.handBack = (list) => {
      window.__handedBack.push(...list.map((d) => d.kind));
      return hb(list);
    };
  });
  await growTo(t.page, 4);
  t.state.grown = { before: full.before, after: await inside(t), handedBack: await t.run(() => window.__handedBack) };
  return t.state.grown;
}

/** Walks into a room of the full, grown Home. */
const intoRoom = (id) => async (t) => {
  await grownFull(t);
  const spot = await t.run((id) => {
    const h = window.solarbloom.sim.house;
    const r = h.rooms().find((r) => r.id === id);
    const reach = h.reach();
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) if (reach.has(`${x},${z}`)) return [x, z];
    return null;
  }, id);
  const there = spot && (await walk(t.page, spot[0], spot[1], spot[0], spot[1] - 1));
  const w = await where(t.page);
  t.expect(!!there && w.room === id, `in the ${w.room} (a square to stand on: ${JSON.stringify(spot)})`);
  await reviewShot(t, `4-home-grown-${id}`);
};

export default {
  topic: 'house-grow-decor',
  about: 'A House full of decorations grows into the Home with every one kept, out of the furniture, and every room in reach.',
  areas: ['house', 'build'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = prep;
    await prep(t);
  },
  checks: {
    "the House fills to its limit by the game's own rules": async (t) => {
      const full = await fullHouse(t);
      t.expect(full.filled === full.before.limit, `${full.filled} of ${full.before.limit} (refused: ${JSON.stringify(full.why)})`);
      await reviewShot(t, '3-house-full');
    },
    'the full House still has every room and piece in reach of the door': async (t) => {
      const full = await fullHouse(t);
      t.expect(full.before.cutOff === null, `cut off: ${full.before.cutOff}`);
    },
    'grown to the Home, every decoration is still there': async (t) => {
      const g = await grownFull(t);
      t.expect(g.after.n === g.before.n && JSON.stringify(g.after.kinds) === JSON.stringify(g.before.kinds), `${g.after.n} of ${g.before.n}`);
      await reviewShot(t, '4-home-grown-full');
    },
    'grown to the Home, none was handed back': async (t) => {
      const g = await grownFull(t);
      t.expect(g.handedBack.length === 0, `handed back: ${g.handedBack.join(' | ')}`);
    },
    "grown to the Home, none stands in the Home's furniture": async (t) => {
      const g = await grownFull(t);
      t.expect(g.after.inFurniture.length === 0, `in furniture: ${g.after.inFurniture.join(', ')}`);
    },
    'grown to the Home, every room and piece is in reach of the door': async (t) => {
      const g = await grownFull(t);
      t.expect(g.after.cutOff === null, `cut off: ${g.after.cutOff}`);
    },
    'in the full Home, Bloombot walks into the kitchen': intoRoom('kitchen'),
    'in the full Home, Bloombot walks into the bedroom': intoRoom('bedroom'),
    'in the full Home, Bloombot walks up to every piece of furniture': async (t) => {
      await grownFull(t);
      const bad = [];
      for (const id of await t.run(() => window.solarbloom.sim.house.furniture().map((f) => f.id))) {
        const v = await visitPiece(t.page, id);
        if (!(v.ok && (!PROMPTS[id] || PROMPTS[id].test(v.text)))) bad.push(`${id}: "${v.text}"`);
      }
      t.expect(!bad.length, `not reached: ${bad.join(' | ')}`);
    },
    'in the full Home, Bloombot walks back to the front door': async (t) => {
      await grownFull(t);
      const door = await t.run(() => window.solarbloom.sim.house.doorInside());
      // from the far end of the house, so it is a real walk back
      const far = await t.run(() => {
        const h = window.solarbloom.sim.house;
        let best = null;
        for (const k of h.reach()) {
          const [x, z] = k.split(',').map(Number);
          if (!best || z < best[1]) best = [x, z];
        }
        return best;
      });
      if (far) await walk(t.page, far[0], far[1], far[0], far[1] + 1);
      const back = await walk(t.page, door[0], door[1], door[0], door[1] + 1);
      const p = await prompt(t.page);
      t.expect(back && /Go outside/.test(p), `at the door: "${p}"`);
    },
  },
};
