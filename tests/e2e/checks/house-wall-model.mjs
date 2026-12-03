// The inner walls read as one piece (owner, 1 Dec): a wall's stretches each side of its doorway and the lintel over it
// sink and stand together, the doorway is framed in wood, no ceiling beams; review shots of the Home's main room, the
// kitchen's doorway up close and the fireplace from the follow camera.
import {
  clearView,
  daytime,
  growTo,
  stockUp,
  turn,
  walk,
} from "../lib/walls.mjs";

export default {
  topic: "house-wall-model",
  about:
    "The Home's inner walls sink and stand as one piece with their lintels, with review shots of the rooms.",
  areas: ["house", "walls", "camera"],
  settings: { gfx: "low", hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await stockUp(t);
    await clearView(t);
    await growTo(t, 4);
    await daytime(t, 0.42);
  },
  checks: {
    "the Home's main room from the follow camera (review shot)": async (t) => {
      t.expect(
        await walk(t, 6, 6, 6, 5),
        "Bloombot did not reach the middle of the Home (6,6)",
      );
      await turn(t, 0, 1500);
      await t.shot("1-home-walls");
    },
    "the kitchen's doorway, from the room and up close (review shots)": async (
      t,
    ) => {
      const door = await t.run(() => {
        const w = window.solarbloom.sim.house
          .walls()
          .find((w) => w.door !== undefined && w.axis === "x");
        return w ? { x: w.door + 0.5, z: w.at } : null;
      });
      if (!door) t.fail("the Home has no doorway in an east-west wall");
      t.expect(
        await walk(
          t,
          Math.floor(door.x),
          door.z + 1,
          Math.floor(door.x),
          door.z,
        ),
        `Bloombot did not reach the doorway (${Math.floor(door.x)},${door.z + 1})`,
      );
      await turn(t, 0, 1500);
      await t.shot("2-doorway");
      // up close: zoomed right in (the camera's nearest), at its usual tilt
      const zoom = await t.run(() => window.solarbloom.camera.zoomTarget);
      await t.run(() => window.solarbloom.camera.zoomTo(99));
      await t.settle(1500);
      await t.shot("3-doorway-close");
      await t.run((z) => window.solarbloom.camera.zoomTo(z), zoom);
      await t.settle(800);
    },
    "the fireplace and the end of its chimney breast (review shots)": async (
      t,
    ) => {
      // the fireplace on the west wall (0,7 to 0,8): Bloombot a little east of it facing it, the camera behind looking
      // west (yaw 90), then from the south-east onto the chimney breast's end
      t.expect(
        await walk(t, 3, 9, 2, 9),
        "Bloombot did not reach the fireplace (3,9)",
      );
      await turn(t, 90, 1500);
      await t.shot("4-fireplace");
      await turn(t, 125, 1500);
      await t.shot("5-fireplace-end");
      await turn(t, 0, 0);
    },
    "every inner wall sinks and stands as one piece, its lintel with it": {
      timeout: 240_000,
      run: async (t) => {
        // walk Bloombot round the Home's rooms, turn the camera each way, and look at the walls
        const spots = [
          [6, 6],
          [2, 2],
          [9, 2],
          [2, 9],
          [9, 9],
          [6, 3],
          [3, 6],
        ];
        let looks = 0;
        let sunk = 0;
        let lowWalls = 0;
        const bad = [];
        for (const [x, z] of spots) {
          if (!(await walk(t, x, z, x, z - 1))) continue;
          for (const yaw of [0, 90, 180, 270, 45]) {
            await turn(t, yaw, 1800); // the walls ease to their heights
            const s = await t.run(() => ({
              walls: window.solarbloom.houseInside.wallsNow(),
              lintels: window.solarbloom.houseInside.lintelsNow(),
            }));
            looks++;
            const by = new Map();
            for (const w of s.walls)
              by.set(w.wall.join(","), [
                ...(by.get(w.wall.join(",")) ?? []),
                w.h,
              ]);
            for (const [k, hs] of by) {
              if (Math.max(...hs) - Math.min(...hs) > 0.01)
                bad.push(
                  `at ${x},${z} turned ${yaw}: wall ${k} stretches ${hs.map((h) => h.toFixed(2)).join(" / ")}`,
                );
              if (Math.max(...hs) < 1) lowWalls++;
            }
            for (const l of s.lintels) {
              const hs = by.get(l.wall.join(",")) ?? [];
              const tall = hs.length ? Math.min(...hs) > 1.6 : l.h > 1.6;
              if (l.shown !== tall)
                bad.push(
                  `at ${x},${z} turned ${yaw}: the lintel of ${l.wall.join(",")} ${l.shown ? "shows over a low wall" : "is gone over a tall wall"}`,
                );
            }
            if (s.walls.some((w) => w.h < 1)) sunk++;
          }
        }
        await turn(t, 0, 0);
        t.expect(
          looks >= 25,
          `the walls were looked at from too few places (${looks} looks)`,
        );
        t.expect(
          sunk >= 5 && lowWalls >= 5,
          `walls did not sink for the camera along the way, so the check means nothing (${sunk} looks with a low wall)`,
        );
        t.expect(
          bad.length === 0,
          `a wall did not sink and stand as one piece: ${bad.slice(0, 4).join(" · ")}`,
        );
      },
    },
    "no ceiling beams run over the rooms": async (t) => {
      const beams = await t.run(
        () =>
          window.solarbloom.app.root.find((e) => e.name === "house-beam")
            .length,
      );
      t.expect(beams === 0, `${beams} ceiling beams are drawn`);
    },
  },
};
