// #855 (epic #843): wall pieces keep clear and never float, at all four levels of the house: a picture on every face of
// every tall wall comes into sight from some turn of the camera and is never drawn where its wall has sunk; the game
// refuses a piece across a window, on the low front wall or over another piece; furniture moved in front of a window
// moves the curtains on it, and a tall piece of furniture can't stand in front of a piece on the wall.
import { clearView, growTo, stockUp, turn, walk } from "../lib/walls.mjs";

const LEVELS = [
  [1, "Shed"],
  [2, "Cottage"],
  [3, "House"],
  [4, "Home"],
];
const GROW_MS = 240_000;

export default {
  topic: "house-walls-clear",
  about:
    "Wall pieces at every level of the house are never drawn on a sunk wall, come into sight, and keep off windows, the front wall and each other.",
  areas: ["house", "walls", "camera"],
  query: "gfx=low",
  settings: { hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await stockUp(t, ["picture", "curtains", "pennant"]);
    await clearView(t);
    await growTo(t, 1);
  },
  checks: Object.fromEntries(
    LEVELS.flatMap(([level, name]) => {
      const at = (run, timeout = GROW_MS) => ({
        timeout,
        run: async (t) => {
          await reachLevel(t, level);
          await run(t);
        },
      });
      const checks = [
        [
          `the ${name}: a picture hangs on every face of every tall wall`,
          at(async (t) => {
            const faces = await hangEveryFace(t);
            t.expect(
              faces.length >= 3,
              `only ${faces.length} faces took a picture: ${faces.join(" Â· ")}`,
            );
          }),
        ],
        [
          `the ${name}: no picture is drawn where its wall has sunk below it`,
          at(async (t) => {
            const look = await lookRound(t, level);
            t.expect(
              look.floating.length === 0,
              `pictures drawn over a sunk wall: ${look.floating.join(", ")}`,
            );
          }),
        ],
        [
          `the ${name}: every picture comes into sight from some turn of the camera`,
          at(async (t) => {
            const look = await lookRound(t, level);
            t.expect(
              look.unseen.length === 0,
              `never seen: ${look.unseen.join(", ")} (walked up to ${look.walkedTo.join("; ") || "none"})`,
            );
          }),
        ],
        [
          `the ${name}: a piece is refused across every window`,
          at(async (t) => {
            await hangEveryFace(t);
            const R = await t.run(() => window.solarbloom.sim.house.room());
            const wins = await windowSquares(t, R);
            const why = await t.run((wins) => {
              const c = window.solarbloom.cozy;
              return wins.map(
                ([x, z, side]) =>
                  `${x},${z} ${side}: ${c.canHang("pennant", { roofId: "house", x, z, side, high: false })}`,
              );
            }, wins);
            t.expect(
              wins.length >= (level === 1 ? 2 : 3) &&
                why.every((w) => /window is in the way/.test(w)),
              `not refused across all ${wins.length} windows: ${why.join(" Â· ")}`,
            );
          }),
        ],
        [
          `the ${name}: no hung picture crosses a window`,
          at(async (t) => {
            await hangEveryFace(t);
            const across = await t.run(() => {
              const c = window.solarbloom.cozy;
              return c
                .wallPieces()
                .filter((p) =>
                  /window/.test(
                    c.canHang("picture", { ...p, roofId: "house" }) ?? "",
                  ),
                )
                .map((p) => p.key);
            });
            t.expect(
              across.length === 0,
              `pictures across a window: ${across.join(", ")}`,
            );
          }),
        ],
        [
          `the ${name}: a piece is refused on the low front wall by the door`,
          at(async (t) => {
            const why = await t.run(() => {
              const R = window.solarbloom.sim.house.room();
              return window.solarbloom.cozy.canHang("pennant", {
                roofId: "house",
                x: 2,
                z: R - 1,
                side: "s",
                high: false,
              });
            });
            t.expect(
              /kept low/.test(why ?? ""),
              `the low front wall's reason: "${why}"`,
            );
          }),
        ],
        [
          `the ${name}: a piece is refused over another piece`,
          at(async (t) => {
            await hangEveryFace(t);
            const why = await t.run(() => {
              const c = window.solarbloom.cozy;
              const taken = c.wallPieces()[0];
              return taken
                ? c.canHang("pennant", {
                    roofId: "house",
                    x: taken.x,
                    z: taken.z,
                    side: taken.side,
                    high: false,
                  })
                : "nothing hung";
            });
            t.expect(
              /is in the way/.test(why ?? ""),
              `over another piece: "${why}"`,
            );
          }),
        ],
      ];
      if (level === 1)
        checks.push(
          [
            "the Shed: the radio moved in front of a window sends its curtains to the other window",
            at(async (t) => {
              const moved = await radioMoves(t);
              t.expect(
                moved.move1 === "moved" &&
                  JSON.stringify(moved.after1) ===
                    JSON.stringify(["curtains 4,0 n"]),
                `the curtains did not go to the other window: ${JSON.stringify(moved)}`,
              );
            }),
          ],
          [
            "the Shed: the radio moved away again, the picture where the window is now moves along the wall",
            at(async (t) => {
              const moved = await radioMoves(t);
              t.expect(
                moved.move2 === "moved" &&
                  !moved.after2.includes("picture 1,0 n") &&
                  moved.after2.some((s) => s.startsWith("picture")),
                `the picture did not move along the wall: ${moved.after2.join(", ")} (${JSON.stringify(moved)})`,
              );
              await turn(t, 0, 1500);
              await t.shot("1-after-furniture-moves");
            }),
          ],
        );
      if (level === 2)
        checks.push([
          "the Cottage: the shelf can't be moved in front of a picture on the wall",
          at(async (t) => {
            const refused = await t.run(() => {
              const g = window.solarbloom;
              const c = g.cozy;
              for (const p of c.wallPieces()) c.takeDown(p.key);
              const shelf = g.sim.house
                .furniture()
                .find((f) => f.id === "shelf");
              // a picture on the east wall a little way along from the shelf, then the shelf moved in front of it
              for (
                let z = shelf.z + shelf.d;
                z <= g.sim.house.room() - shelf.d;
                z++
              ) {
                const s = {
                  roofId: "house",
                  x: shelf.x,
                  z,
                  side: "e",
                  high: false,
                };
                if (c.hang("picture", s) !== undefined) continue;
                return {
                  at: z,
                  why: g.furnitureProblem("house", { ...shelf, z }),
                };
              }
              return null;
            });
            t.expect(
              /framed picture on the wall is in the way: take it down first/.test(
                refused?.why ?? "",
              ),
              `the shelf's reason: "${refused?.why}"`,
            );
          }),
        ]);
      return checks;
    }),
  ),
};

/** The house grown to `level` (it may not be past it), Bloombot in the middle of the room. */
async function reachLevel(t, level) {
  await growTo(t, level);
  const R = await t.run(() => window.solarbloom.sim.house.room());
  const mid = Math.floor(R / 2);
  const here = await t.run(() => [
    Math.floor(window.solarbloom.bot.pose.x),
    Math.floor(window.solarbloom.bot.pose.z),
  ]);
  if (here[0] !== mid || here[1] !== mid) await walk(t, mid, mid, mid, mid - 1);
}

/** Takes every piece down, then hangs a picture low on one free stretch of each face of every tall wall. */
const hangEveryFace = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
    const R = g.sim.house.room();
    const faces = new Map();
    for (let z = 0; z < R; z++)
      for (let x = 0; x < R; x++)
        for (const side of ["n", "e", "s", "w"]) {
          const line =
            side === "n" ? z : side === "s" ? z + 1 : side === "w" ? x : x + 1;
          const along = side === "n" || side === "s" ? x : z;
          // one per face, per stretch of it between doorways or corners (an inner wall's stretches sink apart)
          const stretch = g.houseInside
            .wallsNow()
            .findIndex(({ line: [x0, z0, x1, z1] }) =>
              side === "n" || side === "s"
                ? z0 === line &&
                  z1 === line &&
                  along + 0.5 > x0 &&
                  along + 0.5 < x1
                : x0 === line &&
                  x1 === line &&
                  along + 0.5 > z0 &&
                  along + 0.5 < z1,
            );
          const fk = `${side}${line}|${stretch}`;
          if (faces.has(fk)) continue;
          const s = { roofId: "house", x, z, side, high: false };
          if (
            c.canHang("picture", s) === undefined &&
            c.hang("picture", s) === undefined
          )
            faces.set(fk, `${x},${z} ${side}`);
        }
    return [...faces.values()];
  });

/**
 * Turns the camera to `yaw` round Bloombot and reads each piece: drawn or not, its middle on screen and facing the
 * camera, and whether its wall stands as tall as the piece there now.
 */
async function lookFrom(t, yaw) {
  await turn(t, yaw, 1800);
  return t.run(() => {
    const g = window.solarbloom;
    const shown = Object.fromEntries(
      g.houseInside.hungNow().map((h) => [h.key, h.shown]),
    );
    return g.cozy.wallPieces().map((p) => {
      const line =
        p.side === "n"
          ? p.z
          : p.side === "s"
            ? p.z + 1
            : p.side === "w"
              ? p.x
              : p.x + 1;
      const along = (p.side === "n" || p.side === "s" ? p.x : p.z) + 0.5;
      const top = (p.high ? 1.68 : 1.15) + 0.24;
      const wallUp =
        g.houseInside.wallHeightAt(p.side, line, along) >= top - 0.01;
      const w = g.wallPoint(p, p.kind);
      const v = g.camera.entity.getPosition().clone();
      v.set(w[0], w[1], w[2]);
      const sc = g.camera.toScreen(v);
      const cam = g.camera.entity.getPosition();
      // seen from the room's side of the wall (its face looks toward the camera)
      const nx = p.side === "w" ? 1 : p.side === "e" ? -1 : 0;
      const nz = p.side === "n" ? 1 : p.side === "s" ? -1 : 0;
      const facing = (cam.x - w[0]) * nx + (cam.z - w[2]) * nz > 0;
      const onScreen =
        sc.z > 0 &&
        sc.x > 20 &&
        sc.x < innerWidth - 20 &&
        sc.y > 20 &&
        sc.y < innerHeight - 20;
      return {
        key: p.key,
        at: `${p.x},${p.z} ${p.side}`,
        shown: !!shown[p.key],
        wallUp,
        seen: !!shown[p.key] && onScreen && facing,
      };
    });
  });
}

/**
 * A picture on every face, the camera turned all the way round Bloombot in the middle of the room, then (for a piece
 * the middle can't take in) Bloombot walked up to it and the camera turned again, as a player would. What it found is
 * kept for the level, so the checks of one game look round once.
 */
async function lookRound(t, level) {
  t.state.looks ??= {};
  if (t.state.looks[level]) return t.state.looks[level];
  const faces = await hangEveryFace(t);
  const seenAt = new Map();
  const floating = [];
  for (const yaw of [0, 90, 180, 270]) {
    for (const p of await lookFrom(t, yaw)) {
      if (p.seen && !seenAt.has(p.at)) seenAt.set(p.at, yaw);
      if (p.shown && !p.wallUp) floating.push(`${p.at} @${yaw}`);
    }
    if (level >= 3) await t.shot(`${level}-yaw-${yaw}`);
  }
  const walkedTo = [];
  for (const f of faces.filter((f) => !seenAt.has(f))) {
    const [xz, side] = f.split(" ");
    const [x, z] = xz.split(",").map(Number);
    const spot = await t.run(
      ([x, z]) => {
        const reach = window.solarbloom.sim.house.reach();
        let best;
        for (const k of reach) {
          const [ax, az] = k.split(",").map(Number);
          const d = Math.abs(ax - x) + Math.abs(az - z);
          if (!best || d < best.d) best = { x: ax, z: az, d };
        }
        return best;
      },
      [x, z],
    );
    if (!spot) continue;
    const [fx, fz] =
      side === "n"
        ? [spot.x, spot.z - 1]
        : side === "s"
          ? [spot.x, spot.z + 1]
          : side === "w"
            ? [spot.x - 1, spot.z]
            : [spot.x + 1, spot.z];
    await walk(t, spot.x, spot.z, fx, fz);
    walkedTo.push(`${f} from ${spot.x},${spot.z}`);
    for (const yaw of [0, 90, 180, 270]) {
      for (const p of await lookFrom(t, yaw)) {
        if (p.seen && !seenAt.has(p.at)) seenAt.set(p.at, yaw);
        if (p.shown && !p.wallUp)
          floating.push(`${p.at} @${yaw} from ${spot.x},${spot.z}`);
      }
      if (seenAt.has(f)) break;
    }
  }
  await turn(t, 0, 0);
  // back to the middle, where the level's other checks stand
  const R = await t.run(() => window.solarbloom.sim.house.room());
  if (walkedTo.length)
    await walk(
      t,
      Math.floor(R / 2),
      Math.floor(R / 2),
      Math.floor(R / 2),
      Math.floor(R / 2) - 1,
    );
  const out = {
    faces,
    floating,
    walkedTo,
    unseen: faces.filter((f) => !seenAt.has(f)),
  };
  t.state.looks[level] = out;
  return out;
}

/** The squares in front of every window of the room (the back wall's, and from the Cottage on the side walls'). */
async function windowSquares(t, R) {
  const windowsOn = await gameWindowsOn();
  const room = await t.run(() => window.solarbloom.cozy.wallRoom());
  return [
    ...windowsOn(room, "n", 0).map((w) => [Math.floor(w), 0, "n"]),
    ...windowsOn(room, "w", 0).map((w) => [0, Math.floor(w), "w"]),
    ...windowsOn(room, "e", R).map((w) => [R - 1, Math.floor(w), "e"]),
  ];
}

/** The game's own windows (src/core/WallDecor.ts windowsOn), loaded from the source once. */
let windowsOnFn;
async function gameWindowsOn() {
  if (windowsOnFn) return windowsOnFn;
  const { createServer } = await import("vite");
  const source = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent",
  });
  try {
    windowsOnFn = (await source.ssrLoadModule("/src/core/WallDecor.ts"))
      .windowsOn;
  } finally {
    await source.close();
  }
  return windowsOnFn;
}

/**
 * The Shed's radio moved in front of the first window (curtains hung on it), a picture hung where that window was, the
 * radio moved on again, and back where it stood. What the walls held after each move.
 */
const radioMoves = (t) =>
  t.run(async () => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
    const out = {};
    out.hungCurtains =
      c.hang("curtains", {
        roofId: "house",
        x: 1,
        z: 0,
        side: "n",
        high: false,
      }) ?? "hung";
    const radio = () => g.sim.house.furniture().find((f) => f.id === "radio");
    const home = { x: radio().x, z: radio().z, rot: radio().rot };
    out.move1 = g.sim.house.move("radio", 1, 0, radio().rot) ?? "moved";
    await new Promise((r) => setTimeout(r, 600));
    out.after1 = c.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side}`);
    out.hungPicture =
      c.hang("picture", {
        roofId: "house",
        x: 1,
        z: 0,
        side: "n",
        high: false,
      }) ?? "hung";
    out.move2 = g.sim.house.move("radio", 2, 0, radio().rot) ?? "moved";
    await new Promise((r) => setTimeout(r, 600));
    out.after2 = c.wallPieces().map((p) => `${p.kind} ${p.x},${p.z} ${p.side}`);
    // the radio goes back where it stood (it hides a window wherever it stands against the back wall)
    if (radio().x !== home.x || radio().z !== home.z)
      out.back =
        g.sim.house.move("radio", home.x, home.z, home.rot) ?? "moved back";
    return out;
  });
