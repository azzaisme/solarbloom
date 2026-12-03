// #853 (epic #843): pieces hung on the house's walls: drawn on the right wall at their spot, taking no floor, saved,
// kept as the house grows, and each level's walls holding their own number of pieces.
import {
  clearView,
  clearWalls,
  growTo,
  hang,
  reload,
  stockUp,
  turn,
  walk,
} from "../lib/walls.mjs";

const GROW_MS = 240_000;

export default {
  topic: "house-walls",
  about:
    "Pieces hung on the house walls show on their wall, take no floor, save, stay as the house grows and keep to a limit.",
  areas: ["house", "walls", "save"],
  query: "gfx=low",
  settings: { hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await stockUp(t, ["picture", "pennant", "wallshelf", "cushions"]);
    await clearView(t);
    await growTo(t, 1);
  },
  checks: {
    "three pieces hang on the back, west and east walls, low and high, each drawn on its own wall":
      async (t) => {
        await clearWalls(t);
        const R = await room(t);
        t.expect(
          (await hang(t, "picture", 3, 0, "n", false)) === undefined,
          "a framed picture did not hang low on the back wall",
        );
        t.expect(
          (await hang(t, "pennant", 0, 3, "w", true)) === undefined,
          "a pennant did not hang high on the west wall",
        );
        t.expect(
          (await hang(t, "wallshelf", R - 1, 4, "e", true)) === undefined,
          "a wall shelf did not hang high on the east wall",
        );
        await t.settle(800);
        const ps = await pieces(t);
        t.expect(
          ps.length === 3 && ps.every((p) => p.shown),
          `not all three are drawn and in sight (${ps.map((p) => `${p.kind} ${p.shown}`).join(", ")})`,
        );
        for (const p of ps) {
          const w = await onItsWall(t, p.key);
          t.expect(
            w.ok,
            `the ${p.kind} is not drawn on its own wall (${p.side}) at its square and its spot (${p.high ? "high" : "low"}): ${w.why}`,
          );
        }
        // looking at the back wall, then the west wall, then the east wall
        for (const [yaw, name] of [
          [0, "1-shed-back"],
          [90, "1-shed-west"],
          [270, "1-shed-east"],
        ]) {
          await turn(t, yaw, 1500);
          await t.shot(name);
        }
        await turn(t, 0, 0);
      },
    "the square in front of a piece stays free: Bloombot walks onto it": async (
      t,
    ) => {
      await hangThree(t);
      t.expect(
        await walk(t, 3, 0, 3, -1),
        "Bloombot did not walk onto the square in front of the picture",
      );
      t.expect(
        !(await t.run(
          () => window.solarbloom.sim.grid.peek("house", 3, 0)?.occupantId,
        )),
        "the square in front of the picture has something standing on it",
      );
    },
    "after a reload the pieces hang where they were, in sight": async (t) => {
      await hangThree(t);
      const before = (await pieces(t)).map((p) => p.key).sort();
      await reload(t);
      await t.page
        .waitForFunction(
          () => window.solarbloom.houseInside.hungNow().length > 0,
          null,
          { timeout: 20_000 },
        )
        .catch(() => {});
      await t.settle(1000);
      const ps = await pieces(t);
      t.expect(
        JSON.stringify(ps.map((p) => p.key).sort()) ===
          JSON.stringify(before) && ps.every((p) => p.shown),
        `after a reload they are not the same, in sight (${ps.map((p) => `${p.key} ${p.shown}`).join(" ")}; before ${before.join(" ")})`,
      );
    },
    ...Object.fromEntries(
      [
        [2, "Cottage"],
        [3, "House"],
        [4, "Home"],
      ].map(([level, name]) => [
        `grown to the ${name}, the pieces stay put and the east wall's move out with it`,
        {
          timeout: GROW_MS,
          run: async (t) => {
            if ((await t.run(() => window.solarbloom.sim.house.level)) >= level)
              t.fail(`the house is already at level ${level}`);
            await hangThree(t);
            await growTo(t, level);
            const R = await room(t);
            const ps = await pieces(t);
            const by = Object.fromEntries(ps.map((p) => [p.kind, p]));
            t.expect(
              by.picture?.x === 3 &&
                by.picture?.z === 0 &&
                by.picture?.side === "n",
              `the picture is not on the back wall at its square (${JSON.stringify(by.picture)})`,
            );
            t.expect(
              by.pennant?.x === 0 &&
                by.pennant?.z === 3 &&
                by.pennant?.side === "w" &&
                by.pennant?.high,
              `the pennant is not high on the west wall (${JSON.stringify(by.pennant)})`,
            );
            t.expect(
              by.wallshelf?.x === R - 1 &&
                by.wallshelf?.z === 4 &&
                by.wallshelf?.side === "e",
              `the wall shelf did not move out with the east wall (square ${by.wallshelf?.x}, room ${R})`,
            );
            for (const p of ps) {
              const w = await onItsWall(t, p.key);
              t.expect(
                w.ok && p.shown,
                `the ${p.kind} is not drawn on its wall in sight (shown ${p.shown}): ${w.why}`,
              );
            }
            if (level === 4) {
              await turn(t, 270, 1500);
              await t.shot("4-home-east");
              await turn(t, 0, 0);
            }
          },
        },
      ]),
    ),
    "the Home's walls hold sixty pieces and refuse one more": {
      timeout: GROW_MS,
      run: async (t) => {
        await growTo(t, 4);
        const lim = await fillWalls(t);
        t.expect(
          lim.count === lim.max && lim.max === 60,
          `the Home's walls hold ${lim.max} pieces (${lim.count} hung), not 60`,
        );
        t.expect(
          /walls hold 60 pieces: take one down first/.test(lim.why ?? ""),
          `one more is not refused with the reason: "${lim.why}"`,
        );
        await turn(t, 0, 1500);
        await t.shot("4-home-full-walls");
        await takeDownFill(t, lim.added);
      },
    },
    "with the walls full, the floor's decorations keep their own limit": {
      timeout: GROW_MS,
      run: async (t) => {
        await growTo(t, 4);
        const lim = await fillWalls(t);
        t.expect(
          lim.count === lim.max,
          `the walls did not fill (${lim.count} of ${lim.max})`,
        );
        t.expect(
          lim.floorOk,
          `a cushion can't go down on the floor (${lim.floorCount} of ${lim.floorMax} floor decorations)`,
        );
        await takeDownFill(t, lim.added);
      },
    },
  },
};

const room = (t) => t.run(() => window.solarbloom.sim.house.room());

/** The picture, pennant and wall shelf of the first check, hung now unless they already are. */
async function hangThree(t) {
  const kinds = (await pieces(t))
    .map((p) => p.kind)
    .sort()
    .join(",");
  if (kinds === "pennant,picture,wallshelf") return;
  await clearWalls(t);
  const R = await room(t);
  const why = [
    await hang(t, "picture", 3, 0, "n", false),
    await hang(t, "pennant", 0, 3, "w", true),
    await hang(t, "wallshelf", R - 1, 4, "e", true),
  ].filter(Boolean);
  if (why.length) t.fail(`the three pieces did not hang: ${why.join("; ")}`);
  await t.settle(800);
}

/** Where each piece hangs now: its square, side and spot, and whether it is in sight. */
const pieces = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const shown = Object.fromEntries(
      g.houseInside.hungNow().map((h) => [h.key, h.shown]),
    );
    return g.cozy.wallPieces().map((p) => ({
      key: p.key,
      kind: p.kind,
      x: p.x,
      z: p.z,
      side: p.side,
      high: p.high,
      shown: !!shown[p.key],
    }));
  });

/**
 * Is what is drawn for a piece on its own wall, about its square's stretch, at its spot? The box round its drawing
 * (with any other piece on that stretch at that spot) must hold the middle of where it should hang, and lie within a
 * few centimetres of the wall's face.
 */
const onItsWall = (t, key) =>
  t.run((key) => {
    const g = window.solarbloom;
    const p = g.cozy.wallByKey(key);
    const box = g.houseInside.hungBox(key);
    if (!p || !box) return { ok: false, why: "not drawn" };
    const floor = g.houseInside.floorY();
    const ns = p.side === "n" || p.side === "s";
    const line =
      p.side === "n"
        ? p.z
        : p.side === "s"
          ? p.z + 1
          : p.side === "w"
            ? p.x
            : p.x + 1;
    const along = (ns ? p.x : p.z) + 0.5;
    const y = floor + (p.high ? 1.68 : 1.15);
    const c = ns ? [along, y, line] : [line, y, along];
    const holds = c.every(
      (v, i) => v >= box.min[i] - 0.05 && v <= box.max[i] + 0.05,
    );
    // across the wall: everything within 0.35 m of its line (a shelf stands out 0.22, a plant on its bracket 0.3)
    const k = ns ? 2 : 0;
    const near =
      Math.abs(box.min[k] - line) < 0.4 && Math.abs(box.max[k] - line) < 0.4;
    return { ok: holds && near, why: JSON.stringify({ c, box }) };
  }, key);

/** Fills the walls with pennants up to their limit; what it hung, what one more is told, and the floor's own count. */
const fillWalls = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const c = g.cozy;
    const before = new Set(c.wallPieces().map((p) => p.key));
    const free = [];
    const R = g.sim.house.room();
    for (let z = 0; z < R; z++)
      for (let x = 0; x < R; x++)
        for (const side of ["n", "e", "s", "w"])
          for (const high of [false, true])
            free.push({ roofId: "house", x, z, side, high });
    for (const s of free) {
      if (c.wallCount() >= c.wallMax()) break;
      c.hang("pennant", s);
    }
    const more = free.find(
      (s) => !c.wallAt(s) && /walls hold/.test(c.canHang("pennant", s) ?? ""),
    );
    const floorOk = g.sim.grid
      .tilesOf("house")
      .some((t) => c.canDecorate("cushions", "house", t.x, t.z) === undefined);
    const added = c
      .wallPieces()
      .map((p) => p.key)
      .filter((k) => !before.has(k));
    return {
      count: c.wallCount(),
      max: c.wallMax(),
      why: more && c.canHang("pennant", more),
      floorOk,
      floorCount: c.insideCount(),
      floorMax: g.sim.house.decorMax(),
      added,
    };
  });

/** Takes down the pieces `fillWalls` hung, so the walls are as they were. */
const takeDownFill = (t, keys) =>
  t.run((keys) => {
    for (const k of keys) window.solarbloom.cozy.takeDown(k);
  }, keys);
