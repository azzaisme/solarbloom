// #856 (epic #843): the first wall pieces: every one made at the workbench as the house grows and hung, curtains on
// every window at every level, string lights soft by day and bright at night with real light, the clock keeping time,
// no animal over the room while Bloombot is inside, and the build menu's Walls group; review shots of the Home dressed,
// by day and by night.
import {
  clearView,
  daytime,
  growTo,
  stockUp,
  turn,
  walk,
} from "../lib/walls.mjs";

const KINDS = [
  "picture",
  "photoframe",
  "wallshelf",
  "pennant",
  "mirror",
  "curtains",
  "hangingplant",
  "wallclock",
  "stringlights",
];
const WINDOWS = { 2: 5, 3: 6, 4: 8 };
const NAMES = { 1: "Shed", 2: "Cottage", 3: "House", 4: "Home" };
const NEW_AT = {
  1: ["picture", "photoframe", "wallshelf", "pennant"],
  2: ["mirror", "curtains", "hangingplant"],
  3: ["wallclock", "stringlights"],
};
// each wall of the Home: Bloombot across the room from it, the camera facing it and turned aside
const VIEWS = [
  ["north", [6, 5], [0, -40]],
  ["west", [5, 5], [90, 50]],
  ["east", [6, 5], [270, 310]],
  ["inner-front", [6, 9], [0, 35]],
  ["inner-back", [5, 2], [180, 145]],
];
const GROW_MS = 240_000;

export default {
  topic: "house-walls-pieces",
  about:
    "Every wall piece is made as the house grows and hangs; curtains fit every window; the string lights and the clock work by day and night.",
  areas: ["house", "walls", "build"],
  // low graphics through the setting (not the URL), so the night shots can turn glow on as a player would
  settings: { gfx: "low", hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await stockUp(t);
    // what the workbench asks for the wall pieces, in Bloombot's pack
    await t.run(() => {
      const g = window.solarbloom;
      for (const [k, n] of Object.entries({
        planks: 10,
        seeds: 10,
        scrap: 6,
        glassPane: 4,
        clay: 4,
        wire: 3,
      }))
        g.sim.inventory.add(k, n);
    });
    await clearView(t);
    await growTo(t, 1);
  },
  checks: {
    ...Object.fromEntries(
      [1, 2, 3, 4].flatMap((level) => [
        ...(NEW_AT[level]
          ? [
              [
                `the ${NAMES[level]}'s workbench makes the ${NEW_AT[level].join(", ")}`,
                workbenchMakes(level),
              ],
            ]
          : []),
        level === 1
          ? [
              "in the Shed curtains aren't made yet, and the workbench says they come with the Cottage",
              noCurtainsYet,
            ]
          : [
              `curtains go up on all ${WINDOWS[level]} windows of the ${NAMES[level]}`,
              curtainsEverywhere(level),
            ],
      ]),
    ),
    "in the Home every one of the nine wall pieces hangs": {
      timeout: GROW_MS,
      run: async (t) => {
        const dressed = await dressHome(t);
        t.expect(
          dressed.kinds.length === KINDS.length,
          `only ${dressed.kinds.length} kinds hang: ${dressed.kinds.join(", ")} (${dressed.count} of ${dressed.max})`,
        );
      },
    },
    "the Home's dressed walls are in sight from round the room by day (review shots)":
      {
        timeout: GROW_MS,
        run: async (t) => {
          await dressHome(t);
          await daytime(t, 0.42);
          for (const [name, [x, z], yaws] of VIEWS) {
            if (!(await walk(t, x, z, x, z - 1)))
              t.log(
                `(Bloombot could not reach ${x},${z} for the ${name} wall)`,
              );
            for (const [i, yaw] of yaws.entries()) {
              await turn(t, yaw, 1500);
              await t.shot(`4-${name}-${i ? "aside" : "straight"}`);
            }
          }
          const shown = await t.run(
            () =>
              window.solarbloom.houseInside.hungNow().filter((h) => h.shown)
                .length,
          );
          t.expect(shown > 0, `no pieces in sight (${shown})`);
          await turn(t, 0, 0);
        },
      },
    "while Bloombot is inside no flock passes and no animal is over the room": {
      timeout: GROW_MS,
      run: async (t) => {
        await dressHome(t);
        const animals = await animalsOverRoom(t);
        // the flock's own reckoning works (a pass started by hand over the room shows its birds), so the check means something
        t.expect(
          animals.byHand === 5,
          `a flock passing by hand shows ${animals.byHand} birds, not five`,
        );
        if (animals.unframed)
          t.log(
            `(birds still shown half a second on, before the game's next frame, at ${animals.unframed} of 16 looks: the page was starved of frames)`,
          );
        t.expect(
          animals.flock === 0 && animals.seen.length === 0,
          `an animal over the room (${animals.roots} animals looked at: ${animals.kinds}; room ${animals.box.join(" to ")}${animals.seen.length ? ": " + animals.seen.slice(0, 4).join(" · ") : ""}${animals.flocks.length ? "; flock: " + animals.flocks.slice(0, 3).join(" · ") : ""})`,
        );
      },
    },
    "by day the string lights glow softly": {
      timeout: GROW_MS,
      run: async (t) => {
        await dressHome(t);
        await daytime(t, 0.42);
        const glow = await t.run(() =>
          window.solarbloom.houseInside.bulbGlow(),
        );
        t.expect(glow < 0.6, `by day they glow ${glow.toFixed(2)}, not softly`);
      },
    },
    "at night the string lights glow bright": {
      timeout: GROW_MS,
      run: async (t) => {
        await dressHome(t);
        await daytime(t, 0.86);
        const n = await t.run(() => ({
          glow: window.solarbloom.houseInside.bulbGlow(),
          night: window.solarbloom.sim.clock.isNight(),
        }));
        await daytime(t, 0.42);
        t.expect(
          n.night && n.glow > 2,
          `at night (${n.night}) they glow ${n.glow.toFixed(2)}`,
        );
      },
    },
    "at night every string of lights in sight lights the room round it, up to eight at once":
      {
        timeout: GROW_MS,
        run: async (t) => {
          await dressHome(t);
          await daytime(t, 0.86);
          const n = await t.run(() => {
            const g = window.solarbloom;
            // the strings in sight: one on an inner wall the camera has sunk is hidden, its light with it
            const keys = new Set(
              g.cozy
                .wallPieces()
                .filter((p) => p.kind === "stringlights")
                .map((p) => p.key),
            );
            return {
              lights: g.houseInside.bulbLightsOn(),
              strings: g.houseInside
                .hungNow()
                .filter((h) => h.shown && keys.has(h.key)).length,
            };
          });
          await daytime(t, 0.42);
          t.expect(
            n.lights > 0 && n.lights === Math.min(n.strings, 8),
            `${n.lights} lights on for the ${n.strings} strings in sight`,
          );
        },
      },
    "the wall clock's hands show the garden's time": {
      timeout: GROW_MS,
      run: async (t) => {
        await dressHome(t);
        await daytime(t, 0.42);
        const d = await t.run(() => ({
          hands: window.solarbloom.houseInside.clockHandsNow(),
          hour: window.solarbloom.sim.clock.hour(),
          minute: window.solarbloom.sim.clock.minute(),
        }));
        const [h, mm] = d.hands[0] ?? [NaN, NaN];
        const wantH = ((d.hour % 12) + d.minute / 60) * 30;
        t.expect(
          d.hands.length > 0 &&
            Math.abs(((h - wantH + 540) % 360) - 180) < 8 &&
            Math.abs(((mm - d.minute * 6 + 540) % 360) - 180) < 8,
          `at ${d.hour}:${String(d.minute).padStart(2, "0")} the hands show hour ${h?.toFixed(0)}°, minute ${mm?.toFixed(0)}°`,
        );
      },
    },
    "the Home at night with glow on, and a string of lights up close (review shots)":
      {
        timeout: GROW_MS,
        run: async (t) => {
          await dressHome(t);
          await daytime(t, 0.86);
          const tierWas = await t.run(() => window.solarbloom.gfxTier);
          await t.run(() => window.solarbloom.setGraphics("medium"));
          await t.settle(1500);
          const tierNight = await t.run(() => window.solarbloom.gfxTier);
          t.expect(
            tierWas === "low" && tierNight === "medium",
            `glow is not on for the night shots (graphics ${tierWas} → ${tierNight})`,
          );
          try {
            for (const [name, [x, z], yaws] of VIEWS.slice(0, 3)) {
              await walk(t, x, z, x, z - 1);
              await turn(t, yaws[0], 1500);
              await t.shot(`4-${name}-night`);
            }
            const close = await closeOnLights(t);
            t.expect(
              !!close,
              "no string of lights was reachable for a close look",
            );
          } finally {
            await t.run(() => window.solarbloom.setGraphics("low"));
            await daytime(t, 0.42);
            await turn(t, 0, 0);
          }
        },
      },
    "the build menu lists every wall piece under Decorations' Walls group": {
      timeout: GROW_MS,
      run: async (t) => {
        await growTo(t, 4);
        await makeAll(t);
        // as the player opens it: the menu, Decorations, Walls
        await t.run(() => window.solarbloom.hud.toggleTray());
        await t.page.waitForSelector("#buildMenu.open", { timeout: 10_000 });
        await t.settle(300);
        const at = () => t.run(() => window.solarbloom.hud.buildMenu.at);
        if ((await at()) === "piece")
          await t.run(() => window.solarbloom.hud.buildMenu.back());
        await t.settle(300);
        if ((await at()) === "kind")
          await t.page.click('#buildMenu [data-kind="decorations"]');
        await t.settle(300);
        if ((await at()) === "piece")
          await t.run(() => window.solarbloom.hud.buildMenu.back()); // a kind opens on its pieces when it remembers one
        await t.settle(300);
        await t.page.click('#bmGroups [data-group="walls"]');
        await t.page
          .waitForSelector('#bmPieces [data-tool^="decor:"]', {
            timeout: 10_000,
          })
          .catch(() => {});
        await t.settle(400);
        const tray = await t.run(
          (kinds) =>
            kinds.filter(
              (k) =>
                !!document.querySelector(`#bmPieces [data-tool="decor:${k}"]`),
            ),
          KINDS,
        );
        await t.shot("4-build-menu");
        await t.run(() => window.solarbloom.hud.toggleTray());
        t.expect(
          tray.length === KINDS.length,
          `under Walls only ${tray.join(", ")} (missing ${KINDS.filter((k) => !tray.includes(k)).join(", ")})`,
        );
      },
    },
  },
};

/** At `level`, the workbench makes the wall pieces that level brings. */
function workbenchMakes(level) {
  return {
    timeout: GROW_MS,
    run: async (t) => {
      await growTo(t, level);
      const made = await makeAll(t);
      const m = await menu(t);
      t.expect(
        NEW_AT[level].every((k) => m[k].made),
        `not all made: ${NEW_AT[level]
          .filter((k) => !m[k].made)
          .map((k) => `${k} ("${m[k].why}")`)
          .join(", ")} (made now: ${JSON.stringify(made)})`,
      );
    },
  };
}

/** In the Shed, curtains can't be made yet, and the workbench says when. */
async function noCurtainsYet(t) {
  if ((await t.run(() => window.solarbloom.sim.house.level)) !== 1)
    t.fail("the house is past the Shed");
  await makeAll(t);
  const m = await menu(t);
  t.expect(
    !m.curtains.made && /cottage/i.test(m.curtains.why),
    `curtains: made ${m.curtains.made}, the workbench says "${m.curtains.why}"`,
  );
}

/** At `level`, curtains hang on every window of the house, and no more. */
function curtainsEverywhere(level) {
  return {
    timeout: GROW_MS,
    run: async (t) => {
      await growTo(t, level);
      await makeAll(t);
      const cur = await t.run(() => {
        const c = window.solarbloom.cozy;
        for (const p of c.wallPieces()) c.takeDown(p.key);
        const R = window.solarbloom.sim.house.room();
        for (let z = 0; z < R; z++)
          for (let x = 0; x < R; x++)
            for (const side of ["n", "e", "w"])
              c.hang("curtains", { roofId: "house", x, z, side, high: false });
        return c
          .wallPieces()
          .filter((p) => p.kind === "curtains")
          .map((p) => `${p.x},${p.z} ${p.side}`);
      });
      t.expect(
        cur.length === WINDOWS[level],
        `curtains on ${cur.length} windows, not ${WINDOWS[level]}: ${cur.join(" · ")}`,
      );
      const R = await t.run(() => window.solarbloom.sim.house.room());
      await walk(t, Math.floor(R / 2), Math.floor(R / 2), Math.floor(R / 2), 0);
      for (const yaw of [0, 270]) {
        await turn(t, yaw, 1500);
        await t.shot(`${level}-curtains-${yaw}`);
      }
      await turn(t, 0, 0);
    },
  };
}

/** What the workbench and the build menu say of each wall piece now. */
const menu = (t) =>
  t.run((kinds) => {
    const g = window.solarbloom;
    return Object.fromEntries(
      kinds.map((k) => [
        k,
        {
          made: g.sim.crafting.decorMade(k),
          why: g.sim.crafting.decorProblem(k) ?? "",
        },
      ]),
    );
  }, KINDS);

/** Makes, at the workbench, every wall piece it can make now (as the player would); what it made. */
const makeAll = (t) =>
  t.run((kinds) => {
    const g = window.solarbloom;
    const out = [];
    for (const k of kinds)
      if (!g.sim.crafting.decorMade(k) && !g.sim.crafting.decorProblem(k))
        out.push([k, g.sim.crafting.makeDecor(k)]);
    return out;
  }, KINDS);

/** The Home with every piece made and hung: curtains on every window, the others round the walls, low and high. */
async function dressHome(t) {
  await growTo(t, 4);
  await makeAll(t);
  return t.run((kinds) => {
    const g = window.solarbloom;
    const c = g.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
    const R = g.sim.house.room();
    for (let z = 0; z < R; z++)
      for (let x = 0; x < R; x++)
        for (const side of ["n", "e", "w"])
          c.hang("curtains", { roofId: "house", x, z, side, high: false });
    const rest = kinds.filter((k) => k !== "curtains");
    let i = 0;
    for (const high of [false, true])
      for (let z = 0; z < R; z++)
        for (let x = 0; x < R; x++)
          for (const side of ["n", "e", "s", "w"]) {
            if ((x + z) % 2) continue; // every other stretch, so the walls don't look crammed
            for (let k = 0; k < rest.length; k++) {
              const kind = rest[(i + k) % rest.length];
              if (
                c.hang(kind, { roofId: "house", x, z, side, high }) ===
                undefined
              ) {
                i = (i + k + 1) % rest.length;
                break;
              }
            }
          }
    const ps = c.wallPieces();
    return {
      count: ps.length,
      kinds: [...new Set(ps.map((p) => p.kind))].sort(),
      max: c.wallMax(),
    };
  }, KINDS);
}

/**
 * Every animal the game draws, looked at sixteen times with a flock's next pass due at once: whether any is over the
 * room. First a pass is started by hand over the room, to show the flock's own reckoning puts birds there.
 */
const animalsOverRoom = (t) =>
  t.run(async () => {
    const g = window.solarbloom;
    // the room's footprint: round everything hung on its walls, every height above its floor
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of g.cozy.wallPieces()) {
      const b = g.houseInside.hungBox(p.key);
      if (!b) continue;
      for (let i = 0; i < 3; i++)
        ((lo[i] = Math.min(lo[i], b.min[i])),
          (hi[i] = Math.max(hi[i], b.max[i])));
    }
    const floor = lo[1] - 2.5;
    const inRoom = (q) =>
      q.x > lo[0] - 0.5 &&
      q.x < hi[0] + 0.5 &&
      q.z > lo[2] - 0.5 &&
      q.z < hi[2] + 0.5 &&
      q.y > floor;
    // the passing flocks, the Great Bloom's heart of birds, the fauna (koi, robots...), the visitors, the bees,
    // hoverflies and moths, the butterflies and the lucky cats
    const KINDS = [
      "birds",
      "bird-heart",
      "fauna",
      "visitors",
      "bee",
      "hoverfly",
      "moth",
      "butterfly",
    ];
    const roots = g.app.root.find(
      (e) => KINDS.includes(e.name) || e.name.startsWith("luckyCat-"),
    );
    const over = () => {
      const seen = [];
      for (const r of roots)
        for (const e of r.find((c) => !!c.render)) {
          if (!e.enabled || !e.render.enabled) continue;
          const p = e.getPosition();
          if (inRoom({ x: p.x, y: p.y, z: p.z }))
            seen.push(
              `${r.name}/${e.name} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
            );
        }
      for (const q of g.birds.shownAt())
        if (inRoom(q))
          seen.push(
            `flock ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`,
          );
      return seen;
    };
    const stage = g.sim.progression.parkStage;
    g.sim.progression.parkStage = () => 4;
    g.birds.wait = 0;
    g.birds.update(
      0.05,
      { x: (lo[0] + hi[0]) / 2, y: lo[1], z: (lo[2] + hi[2]) / 2 },
      true,
    );
    const byHand = g.birds.shownAt().length;
    // the game, with Bloombot inside, sends it away and starts no other. The pass started by hand shows until the
    // game's next frame, so every look waits for two of the game's own frames, not only the clock
    const frames = () =>
      new Promise((r) =>
        g.app.once("frameend", () => g.app.once("frameend", r)),
      );
    const seen = new Set();
    const flocks = [];
    let flock = 0;
    let unframed = 0;
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (g.birds.shownAt().length) unframed++;
      await frames();
      const shown = g.birds.shownAt();
      flock = Math.max(flock, shown.length);
      if (shown.length)
        flocks.push(
          `look ${i + 1}: ${shown.length} birds, ${shown.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`).join(" ")} (indoors ${g.camera.isIndoors})`,
        );
      for (const s of over()) seen.add(s);
      g.birds.wait = 0; // the next pass due at once, for the next look
    }
    g.sim.progression.parkStage = stage;
    return {
      byHand,
      flock,
      flocks,
      unframed,
      seen: [...seen],
      roots: roots.length,
      kinds: [...new Set(roots.map((r) => r.name.replace(/-.*/, "")))].join(
        ", ",
      ),
      box: [lo, hi].map((v) => v.map((n) => n.toFixed(1)).join(",")),
    };
  });

/**
 * A close look at one string of lights at night: Bloombot two squares off its wall facing it, the camera as close and
 * as level as the player can bring it indoors, and the string cut out of that view at full size. Where it looked.
 */
async function closeOnLights(t) {
  const ORDER = { w: 0, n: 1, e: 2 };
  const STAND = { n: [0, 2, 0], w: [2, 0, 90], e: [-2, 0, 270] };
  const strings = await t.run(() =>
    window.solarbloom.cozy
      .wallPieces()
      .filter((p) => p.kind === "stringlights" && p.side !== "s")
      .map((p) => [p.x, p.z, p.side, p.key]),
  );
  strings.sort((a, b) => ORDER[a[2]] - ORDER[b[2]]);
  for (const [x, z, side, key] of strings) {
    const [dx, dz, yaw] = STAND[side];
    if (!(await walk(t, x + dx, z + dz, x, z))) continue;
    await t.run((y) => window.solarbloom.camera.turnTo(y, true), yaw);
    const zoom = await t.run(() => window.solarbloom.camera.zoomTarget);
    await t.run(() => {
      window.solarbloom.camera.zoomTo(99);
      window.solarbloom.camera.pitchBy(-90);
    });
    await t.settle(1500);
    await t.shot("4-lights-close-night");
    const at = await t.run((key) => {
      const g = window.solarbloom;
      const b = g.houseInside.hungBox(key);
      if (!b) return undefined;
      const p = g.camera.cam.worldToScreen(
        new (g.camera.cam.entity.getPosition().constructor)(
          (b.min[0] + b.max[0]) / 2,
          (b.min[1] + b.max[1]) / 2,
          (b.min[2] + b.max[2]) / 2,
        ),
      );
      return { x: p.x, y: p.y, w: innerWidth, h: innerHeight };
    }, key);
    if (at) {
      const path = await t.shot("4-lights-close-night-detail");
      // the string itself, cut out of the view at full size (over the whole-view shot just taken)
      const cw = 520;
      const ch = 320;
      await t.page.screenshot({
        path,
        clip: {
          x: Math.max(0, Math.min(at.w - cw, at.x - cw / 2)),
          y: Math.max(0, Math.min(at.h - ch, at.y - ch / 2)),
          width: cw,
          height: ch,
        },
      });
    }
    await t.run((z) => {
      window.solarbloom.camera.zoomTo(z);
      window.solarbloom.camera.pitchBy(90);
    }, zoom);
    return `${x},${z} ${side}${at ? `, on screen at ${Math.round(at.x)},${Math.round(at.y)}` : ""}`;
  }
  return "";
}
