// #857 (epic #843): a photo from Photo Mode in a frame on the wall: pictures saved to the album, a photo frame aimed at
// a wall opens a picker of them (mouse, keys and pad), the frame shows the chosen photo and keeps a small copy in the
// save, it survives a reload, and twelve frames at most hang, the save staying under its limit.
import { writeFileSync } from "node:fs";
import {
  button,
  clearView,
  click,
  growTo,
  idle,
  padNow,
  plugPad,
  pointAtWall,
  reload,
  stockUp,
  tip,
  turn,
  unplugPad,
  walk,
  wallScreen,
} from "../lib/walls.mjs";

export default {
  topic: "house-walls-photos",
  about:
    "A photo frame on the wall shows a photo chosen from the album, with the mouse, the keys or a pad, and keeps it through a reload.",
  areas: ["house", "walls", "photo", "input", "pad", "save"],
  query: "gfx=low",
  settings: { hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await t.run(
      () =>
        new Promise((r) => {
          const q = indexedDB.deleteDatabase("solarbloom.photos");
          q.onsuccess = q.onerror = q.onblocked = () => r();
        }),
    );
    await stockUp(t, ["photoframe", "picture"]);
    await clearView(t);
    await growTo(t, 2);
    await walk(t, 4, 4, 4, 3);
  },
  checks: {
    "two pictures taken in Photo Mode are saved to the album": async (t) => {
      const album = await ensureAlbum(t);
      t.expect(
        album.length === 2,
        `${album.length} pictures in the album, not two`,
      );
    },
    "a photo frame aimed at a wall says a photo will be chosen": async (t) => {
      await ensureAlbum(t);
      await standInMiddle(t);
      await takeDownAt(t, "4,0 n");
      await pointAtWall(t, 4, 0, "n", 1.15);
      const said = await tip(t);
      t.expect(
        /to hang it and choose its photo/.test(said),
        `the tip: "${said}"`,
      );
    },
    "a click on the wall opens the photo picker with the album's photos, the first in focus":
      async (t) => {
        await ensureAlbum(t);
        await standInMiddle(t);
        await takeDownAt(t, "4,0 n");
        await openPickerAt(t, 4, 0, "n");
        t.expect(await pickerOn(t), "a click did not open the photo picker");
        t.expect(
          await firstInFocus(t),
          "its first photo is not in focus with the ring showing",
        );
        const thumbs = await t.page
          .locator("#wallPhoto .wp-grid button")
          .count();
        t.expect(
          thumbs === 2,
          `it shows ${thumbs} pictures, not the album's two`,
        );
        await t.shot("1-picker");
        await closePicker(t);
      },
    "nothing shows behind the photo picker: no tooltip, no prompt": async (
      t,
    ) => {
      await ensureAlbum(t);
      await standInMiddle(t);
      await takeDownAt(t, "4,0 n");
      await openPickerAt(t, 4, 0, "n");
      if (!(await pickerOn(t))) t.fail("the picker did not open");
      const behind = await t.run(() => ({
        tip: getComputedStyle(document.getElementById("tip")).display,
        prompt: document.getElementById("prompt").hidden,
      }));
      t.expect(
        behind.tip === "none" && behind.prompt,
        `something shows behind it: ${JSON.stringify(behind)}`,
      );
      await closePicker(t);
    },
    "choosing a photo with the mouse hangs the frame with it": async (t) => {
      const album = await ensureAlbum(t);
      await takeDownAt(t, "4,0 n");
      const before = (await frames(t)).length;
      await hangByMouse(t);
      const fs = await frames(t);
      const f = fs.find((f) => f.at === "4,0 n");
      t.expect(
        fs.length === before + 1 && f?.photo === album[0],
        `the frame did not hang with the first photo: ${JSON.stringify(fs)}`,
      );
    },
    "the frame's photo is kept in the save as a small JPEG, at most 160 px a side":
      async (t) => {
        const first = await mouseFrame(t);
        const copy = await t.run(
          (id) => window.solarbloom.cozy.photo(id),
          first.photo,
        );
        t.expect(
          !!copy &&
            /^data:image\/jpeg;base64,/.test(copy) &&
            copy.length <= 16000,
          `its copy in the save is not a small JPEG (${copy?.slice(0, 30)}, ${copy?.length} characters)`,
        );
        const side = await t.run(
          (d) =>
            new Promise((r) => {
              const i = new Image();
              i.onload = () => r(Math.max(i.width, i.height));
              i.onerror = () => r(-1);
              i.src = d;
            }),
          copy,
        );
        t.expect(side > 0 && side <= 160, `its longest side is ${side} px`);
      },
    "the frame shows the chosen photo, loaded, and not its painting": async (
      t,
    ) => {
      const first = await mouseFrame(t);
      await turn(t, 0, 1500);
      await t.shot("2-photo-on-the-wall");
      const fp = await framePicLoaded(t, first.key, first.photo);
      t.expect(
        fp.photo && fp.loaded && !fp.painting,
        `the frame draws ${JSON.stringify(fp)}`,
      );
    },
    "a close look at the frame beside the photo it came from, nothing over it (review shot)":
      async (t) => {
        const first = await mouseFrame(t);
        const copy = await t.run(
          (id) => window.solarbloom.cozy.photo(id),
          first.photo,
        );
        const at = await closeOnFrame(
          t,
          first.key,
          [4, 1],
          "2b-frame-close",
          copy,
        );
        t.expect(
          !!at,
          "the frame was not drawn for a close look, or the tooltip or aim showed over it",
        );
      },
    "the arrow keys and Enter hang a frame with the second photo": async (
      t,
    ) => {
      const album = await ensureAlbum(t);
      await standInMiddle(t);
      await takeDownAt(t, "0,4 w");
      await openPickerAt(t, 0, 4, "w");
      t.expect(
        await pickerOn(t),
        "the picker did not open for a frame on the west wall",
      );
      await t.page.keyboard.press("ArrowRight");
      await t.page.keyboard.press("Enter");
      await pickerClosed(t);
      const fs = await frames(t);
      t.expect(
        fs.some((f) => f.at === "0,4 w" && f.photo === album[1]),
        `no frame on the west wall with the second photo: ${JSON.stringify(fs)}`,
      );
    },
    "Esc closes the photo picker and hangs nothing": async (t) => {
      await ensureAlbum(t);
      await standInMiddle(t);
      const x = await freeBackSpot(t);
      if (x < 0) t.fail("no free spot low on the back wall");
      const before = (await frames(t)).length;
      await openPickerAt(t, x, 0, "n");
      t.expect(await pickerOn(t), `the picker did not open at ${x},0`);
      await t.page.keyboard.press("Escape");
      await t.settle(500);
      t.expect(
        !(await pickerOn(t)) && (await frames(t)).length === before,
        "Esc did not close it with nothing hung",
      );
    },
    '"No photo" hangs a frame with its painting': async (t) => {
      await ensureAlbum(t);
      await standInMiddle(t);
      const x = await freeBackSpot(t);
      if (x < 0) t.fail("no free spot low on the back wall");
      const before = (await frames(t)).length;
      await openPickerAt(t, x, 0, "n");
      if (!(await pickerOn(t))) t.fail(`the picker did not open at ${x},0`);
      await t.page.locator('#wallPhoto [data-wp="none"]').click();
      await pickerClosed(t);
      const fs = await frames(t);
      t.expect(
        fs.length === before + 1 &&
          fs.some((f) => f.at === `${x},0 n` && f.photo === null),
        `no frame with its painting at ${x},0: ${JSON.stringify(fs)}`,
      );
      await t.shot("3-three-frames");
    },
    "on a pad, A facing a free wall opens the picker, the first photo in focus":
      async (t) => {
        await ensureAlbum(t);
        await onPad(t, async () => {
          const at = await faceFreeWall(t);
          if (!at) t.fail("Bloombot found no free stretch of wall to face");
          await button(t, 0); // A
          t.expect(
            await pickerOn(t),
            `A did not open the photo picker (at ${at})`,
          );
          t.expect(
            await firstInFocus(t),
            "its first photo is not in focus with the ring showing",
          );
          await t.shot("3-pad-picker");
          if (await pickerOn(t)) await button(t, 1); // B: put it away
        });
      },
    "on a pad, the d-pad and A hang a frame with the second photo": async (
      t,
    ) => {
      const album = await ensureAlbum(t);
      await onPad(t, async () => {
        const at = await faceFreeWall(t);
        if (!at) t.fail("Bloombot found no free stretch of wall to face");
        const before = (await frames(t)).length;
        await button(t, 0); // A
        if (!(await pickerOn(t)))
          t.fail(`A did not open the photo picker (at ${at})`);
        await button(t, 15); // d-pad right: the second picture
        await button(t, 0); // A: choose it
        await pickerClosed(t);
        const fs = await frames(t);
        t.expect(
          fs.length === before + 1 &&
            fs.some((f) => f.at === at && f.photo === album[1]),
          `no frame at ${at} with the second photo: ${JSON.stringify(fs)}`,
        );
      });
    },
    "on a pad, B closes the picker and hangs nothing": async (t) => {
      await ensureAlbum(t);
      await onPad(t, async () => {
        const at = await faceFreeWall(t);
        if (!at) t.fail("Bloombot found no free stretch of wall to face");
        const before = (await frames(t)).length;
        await button(t, 0); // A
        t.expect(await pickerOn(t), `A did not open the picker (at ${at})`);
        await button(t, 1); // B
        t.expect(
          !(await pickerOn(t)) && (await frames(t)).length === before,
          "B did not close it with nothing hung",
        );
      });
    },
    "after a reload the frames show the same photos": async (t) => {
      const first = await mouseFrame(t);
      const before = JSON.stringify(await frames(t));
      await reload(t);
      await t.page
        .waitForFunction(
          () => window.solarbloom.houseInside.hungNow().some((h) => h.shown),
          null,
          { timeout: 20_000 },
        )
        .catch(() => {});
      const after = await frames(t);
      t.expect(
        JSON.stringify(after) === before,
        `the frames changed: ${JSON.stringify(after)} (before ${before})`,
      );
      const shown = await t.run(
        () =>
          window.solarbloom.houseInside.hungNow().filter((h) => h.shown).length,
      );
      t.expect(shown >= 1, `none is drawn (${shown} in sight)`);
      const again = after.find((f) => f.key === first.key);
      const fp = await framePicLoaded(t, again?.key, again?.photo);
      t.expect(
        !!again && fp.photo && fp.loaded && !fp.painting,
        `the first frame no longer shows its photo, loaded: ${JSON.stringify(fp)}`,
      );
      await turn(t, 0, 1500);
      await t.shot("4-after-reload");
    },
    "twelve photo frames hang, and the save stays under its 1 MB limit": async (
      t,
    ) => {
      await mouseFrame(t);
      const filled = await fillFrames(t);
      t.expect(
        filled.frames === 12,
        `${filled.frames} photo frames hang, not twelve`,
      );
      t.expect(
        filled.save < 1_000_000,
        `with all twelve filled the save is ${Math.round(filled.save / 1024)} KB, over its 1 MB limit`,
      );
      await takeDownFill(t);
    },
    "aimed at a thirteenth spot, the prompt says why and a click hangs nothing":
      async (t) => {
        await mouseFrame(t);
        // A stretch of wall in sight kept empty, low and high, for the thirteenth frame (so the pointer can't land on a
        // frame hung there already). It is chosen before the walls fill: the fill hangs low spots first, row by row,
        // and with the earlier checks' frames it takes every low spot on the back wall and the west wall's near end.
        // The stretch must take a frame now, so once twelve hang only the limit stops one there; and it must hold
        // only fill frames or nothing (taking those down later leaves the earlier checks' frames as they were).
        const free = await t.run(() => {
          const c = window.solarbloom.cozy;
          const spots = [3, 5, 2, 6, 1, 4]
            .map((x) => [x, 0, "n"])
            .concat([4, 3, 5, 2].map((z) => [0, z, "w"]));
          for (const [x, z, side] of spots) {
            const s = (high) => ({ roofId: "house", x, z, side, high });
            const here = c
              .wallPieces()
              .filter((p) => p.x === x && p.z === z && p.side === side);
            if (here.some((p) => !String(p.photo ?? "").startsWith("fill-")))
              continue;
            for (const p of here) c.takeDown(p.key);
            if (c.canHang("photoframe", s(true)) === undefined)
              return [x, z, side];
          }
          return null;
        });
        if (!free)
          t.fail(
            "no stretch of wall in sight to keep free for a thirteenth frame",
          );
        const filled = await fillFrames(t, free);
        try {
          if (filled.frames !== 12)
            t.fail(`only ${filled.frames} photo frames hang`);
          const why = await t.run(
            ([x, z, side]) =>
              window.solarbloom.cozy.canHang("photoframe", {
                roofId: "house",
                x,
                z,
                side,
                high: true,
              }),
            free,
          );
          if (!/12 photo frames/.test(why ?? ""))
            t.fail(
              `the spot kept free at ${free.join(",")} is refused for another reason: "${why}"`,
            );
          const onKept = await t.run(
            ([x, z, side]) =>
              window.solarbloom.cozy
                .wallPieces()
                .filter((p) => p.x === x && p.z === z && p.side === side)
                .map((p) => `${p.kind} ${p.high ? "high" : "low"}`),
            free,
          );
          if (onKept.length)
            t.fail(
              `the stretch kept free at ${free.join(",")} holds ${onKept.join(", ")}`,
            );
          await standInMiddle(t);
          // The pointer was last on the frame at 4,0 (hung with the mouse), and the tooltip floats beside it, over the
          // back wall's high spots. Sliding the mouse from there, the move lands on the tooltip, not the game, and
          // the game's pointer stays on that frame ("pick it up and move it"). So the mouse goes out to the edge of
          // the view first (the tooltip follows it there), then jumps straight onto the kept stretch's high spot.
          const s = await wallScreen(t, free[0], free[1], free[2], 1.85);
          await t.page.mouse.move(5, 400);
          await t.settle(300);
          await t.page.mouse.move(s.x, s.y);
          await t.page.mouse.move(s.x + 1, s.y);
          await t.settle(500);
          const said = await tip(t);
          const seen = await t.run(
            ([x, y]) => {
              const g = window.solarbloom;
              const a = g.wallAim()?.slot;
              const under = document.elementFromPoint(x, y);
              return {
                aimed: a
                  ? `${a.x},${a.z} ${a.side} ${a.high ? "high" : "low"}`
                  : null,
                pointer: [Math.round(g.pointer.x), Math.round(g.pointer.y)],
                under: under
                  ? `${under.tagName.toLowerCase()}${under.id ? "#" + under.id : ""}`
                  : null,
                there: g.cozy
                  .wallPieces()
                  .filter(
                    (p) =>
                      `${p.x},${p.z} ${p.side}` ===
                      `${a?.x},${a?.z} ${a?.side}`,
                  )
                  .map(
                    (p) =>
                      `${p.kind} ${p.high ? "high" : "low"} ${p.photo ?? ""}`,
                  ),
              };
            },
            [s.x, s.y],
          );
          const log = `kept ${free.join(",")} high, on screen at ${Math.round(s.x)},${Math.round(s.y)}; the pointer at ${seen.pointer}, over ${seen.under}; aimed at ${seen.aimed}, which holds ${JSON.stringify(seen.there)}`;
          t.expect(
            /12 photo frames hang already: take one down first/.test(said),
            `aimed at a thirteenth spot the tip says "${said}" (${log})`,
          );
          await click(t);
          t.expect(
            !(await pickerOn(t)) &&
              (await t.run(() => window.solarbloom.cozy.photoFrames())) === 12,
            `a click opened the picker or hung a frame (${log})`,
          );
          await t.shot("5-thirteenth-refused");
        } finally {
          await closePicker(t);
          await takeDownFill(t);
        }
      },
  },
};

/** The album's pictures, two taken in Photo Mode first if it has fewer (the real photo key, shutter and Save). */
async function ensureAlbum(t) {
  const has = await t.run(() => window.solarbloom.photoAlbum.best.length);
  for (let i = has; i < 2; i++) {
    await t.run(() => window.solarbloom.selectTool("pulse"));
    await t.page.keyboard.press("KeyP");
    await t.page.waitForSelector("#photoBar.on");
    await t.settle(500);
    await t.page.keyboard.press("Space");
    await t.page.waitForSelector("#photoShot.on", { timeout: 30_000 });
    await t.page.locator('[data-shot="keep"]').click();
    await t.page.waitForSelector("#photoShot:not(.on)", { state: "attached" });
    await t.page.keyboard.press("Escape");
    await t.page.waitForFunction(() => !window.solarbloom.photo.active);
    await t.settle(500);
    // the second picture from another way round
    if (i === 0) await turn(t, 90, 0);
  }
  await turn(t, 0, 0);
  return t.run(() => window.solarbloom.photoAlbum.best.map((p) => p.id));
}

/** Bloombot in the middle of the Cottage facing the back wall, the camera behind, a photo frame in hand. */
async function standInMiddle(t) {
  const here = await t.run(() => [
    Math.floor(window.solarbloom.bot.pose.x),
    Math.floor(window.solarbloom.bot.pose.z),
  ]);
  if (here[0] !== 4 || here[1] !== 4) await walk(t, 4, 4, 4, 3);
  await turn(t, 0, 0);
  await t.run(() => window.solarbloom.selectTool("decor:photoframe"));
  await t.settle(1000);
}

/** The photo frames on the walls now: where, their key and their photo. */
const frames = (t) =>
  t.run(() =>
    window.solarbloom.cozy
      .wallPieces()
      .filter((p) => p.kind === "photoframe")
      .map((p) => ({
        at: `${p.x},${p.z} ${p.side}`,
        key: p.key,
        photo: p.photo ?? null,
      })),
  );
const pickerOn = (t) =>
  t.run(
    () =>
      document.getElementById("wallPhoto")?.classList.contains("on") ?? false,
  );
const pickerClosed = async (t) => {
  await t.page.waitForFunction(
    () => !document.getElementById("wallPhoto").classList.contains("on"),
    null,
    { timeout: 10_000 },
  );
  await t.settle(800);
};
/** Closes the picker if it is open. */
const closePicker = async (t) => {
  if (await pickerOn(t)) {
    await t.page.keyboard.press("Escape");
    await t.settle(500);
  }
};
/** The picker's first photo is in focus, its ring showing (so a player on keys or a pad sees where they are). */
const firstInFocus = (t) =>
  t.run(() => {
    const a = document.activeElement;
    return (
      !!a &&
      a === document.querySelector("#wallPhoto .wp-grid button") &&
      a.matches(":focus-visible")
    );
  });
/** Takes down whatever hangs at "x,z side". */
const takeDownAt = (t, at) =>
  t.run((at) => {
    const c = window.solarbloom.cozy;
    for (const p of c.wallPieces())
      if (`${p.x},${p.z} ${p.side}` === at) c.takeDown(p.key);
  }, at);

/** Points the mouse at a wall's stretch, low, and clicks: the picker opens there. */
async function openPickerAt(t, x, z, side) {
  await pointAtWall(t, x, z, side, 1.15);
  await click(t);
}

/** A frame hung at 4,0 on the back wall with the mouse, the album's first photo chosen in the picker. */
async function hangByMouse(t) {
  await standInMiddle(t);
  await openPickerAt(t, 4, 0, "n");
  if (!(await pickerOn(t))) t.fail("the picker did not open at 4,0");
  await t.page.locator("#wallPhoto .wp-grid button").first().click();
  await pickerClosed(t);
}

/** The frame hung at 4,0 with the mouse and the first photo (hung now unless it is there already). */
async function mouseFrame(t) {
  const album = await ensureAlbum(t);
  let f = (await frames(t)).find(
    (f) => f.at === "4,0 n" && f.photo === album[0],
  );
  if (!f) {
    await takeDownAt(t, "4,0 n");
    await hangByMouse(t);
    f = (await frames(t)).find((f) => f.at === "4,0 n" && f.photo === album[0]);
  }
  if (!f) t.fail("no frame hung at 4,0 with the first photo");
  return f;
}

/** A free spot low on the back wall where a frame may go (its x), or -1. */
const freeBackSpot = (t) =>
  t.run(() => {
    const c = window.solarbloom.cozy;
    for (const x of [5, 3, 1, 7])
      if (
        !c.canHang("photoframe", {
          roofId: "house",
          x,
          z: 0,
          side: "n",
          high: false,
        })
      )
        return x;
    return -1;
  });

/** What a hung frame draws: its photo's small copy (loaded onto its material), never the frame's own painting. */
const framePic = (t, key, photoId) =>
  t.run(
    ([key, photoId]) => {
      const g = window.solarbloom;
      const want = g.cozy.photo(photoId);
      const pics = g.houseInside.picsOn(key);
      const photo = pics.find((p) => p.img === want);
      return {
        photo: !!want && !!photo,
        loaded: !!photo?.loaded,
        painting: pics.some((p) => !p.img.startsWith("data:")),
        pics: pics.map((p) => p.img.slice(0, 22)),
      };
    },
    [key, photoId],
  );
/** framePic, once the frame's photo has loaded (or after 30 s). */
const framePicLoaded = async (t, key, photoId) => {
  await t.page
    .waitForFunction(
      ([key, id]) =>
        window.solarbloom.houseInside
          .picsOn(key)
          .some((p) => p.loaded && p.img === window.solarbloom.cozy.photo(id)),
      [key, photoId],
      { timeout: 30_000, polling: 250 },
    )
    .catch(() => {});
  return framePic(t, key, photoId);
};

/**
 * A close look at a hung frame: the tool put down (no aim lines, no tooltip), Bloombot a square off the wall facing
 * it (the free square nearest `stand`), the camera in as close as it goes and level; a crop round the frame, and the
 * photo it came from beside it. Then back to the middle with the frame in hand again. Where the frame was on screen,
 * or undefined when it was not drawn or the tooltip showed.
 */
async function closeOnFrame(t, key, stand, name, photoData) {
  await t.run(() => window.solarbloom.selectTool("inspect"));
  await t.page.mouse.move(5, 5);
  await t.run(() => (window.solarbloom.pointer.inside = false));
  const spot = await t.run(([x, z]) => {
    const reach = window.solarbloom.sim.house.reach();
    for (let d = 0; d < 4; d++)
      for (const dx of [0, -1, 1])
        if (reach.has(`${x + dx},${z + d}`)) return [x + dx, z + d];
    return [x, z];
  }, stand);
  await walk(t, spot[0], spot[1], spot[0], spot[1] - 1);
  const zoom = await t.run(() => window.solarbloom.camera.zoomTarget);
  await t.run(() => {
    const c = window.solarbloom.camera;
    c.turnTo(0, true);
    c.zoomTo(99);
    c.pitchBy(-90);
  });
  await t.settle(1500);
  const at = await t.run((key) => {
    const g = window.solarbloom;
    const b = g.houseInside.hungBox(key);
    if (!b) return undefined;
    const V = g.camera.cam.entity.getPosition().constructor;
    const p = g.camera.cam.worldToScreen(
      new V(
        (b.min[0] + b.max[0]) / 2,
        (b.min[1] + b.max[1]) / 2,
        (b.min[2] + b.max[2]) / 2,
      ),
    );
    return {
      x: p.x,
      y: p.y,
      w: innerWidth,
      h: innerHeight,
      tip: getComputedStyle(document.getElementById("tip")).display,
    };
  }, key);
  if (at) {
    const path = await t.shot(name);
    const cw = 520;
    const ch = 380;
    await t.page.screenshot({
      path,
      clip: {
        x: Math.max(0, Math.min(at.w - cw, at.x - cw / 2)),
        y: Math.max(0, Math.min(at.h - ch, at.y - ch / 2)),
        width: cw,
        height: ch,
      },
    });
    if (photoData)
      writeFileSync(
        path.replace(/\.png$/, "-the-photo.jpg"),
        Buffer.from(photoData.split(",")[1], "base64"),
      );
  }
  await t.run((z) => {
    const c = window.solarbloom.camera;
    c.zoomTo(z);
    c.pitchBy(90);
  }, zoom);
  await standInMiddle(t);
  return at && at.tip === "none" ? at : undefined;
}

/** Runs `fn` with a pad plugged in and Bloombot reading it, then unplugs it and goes back to the middle. */
async function onPad(t, fn) {
  await plugPad(t);
  try {
    await fn();
  } finally {
    await closePicker(t);
    await unplugPad(t);
    await standInMiddle(t);
  }
}

/**
 * Bloombot walks to each square in turn and faces the wall beside it, on the pad, until it aims at a spot where a
 * frame may go: the back wall (z 0), then the east wall (x 7 in the Cottage). That spot as "x,z side", or ''.
 */
async function faceFreeWall(t) {
  await t.run(() => window.solarbloom.selectTool("decor:photoframe"));
  const spots = [5, 1, 7, 3]
    .map((x) => [x, 1, x, 0])
    .concat([3, 4, 2, 5].map((z) => [6, z, 7, z]));
  for (const [x, z, fx, fz] of spots) {
    if (!(await walk(t, x, z, fx, fz))) continue;
    await padNow(t);
    await t.settle(600);
    const a = await t.run(() => {
      const g = window.solarbloom;
      const s = g.wallAim()?.slot;
      return s && !g.cozy.canHang("photoframe", s)
        ? `${s.x},${s.z} ${s.side}`
        : "";
    });
    if (a) {
      await idle(t);
      return a;
    }
  }
  return "";
}

/**
 * Photo frames hung round the walls, with the first frame's photo, until twelve hang; how many, and the save's size.
 * `avoid` ([x, z, side]) is a stretch of wall left empty, low and high.
 */
const fillFrames = (t, avoid = null) =>
  t.run((avoid) => {
    const g = window.solarbloom;
    const c = g.cozy;
    const R = g.sim.house.room();
    const data = c.photo(c.wallPieces().find((p) => p.photo)?.photo);
    let i = 0;
    for (const high of [false, true])
      for (let z = 0; z < R; z++)
        for (let x = 0; x < R; x++)
          for (const side of ["n", "e", "w"]) {
            if (c.photoFrames() >= 12) break;
            if (avoid && x === avoid[0] && z === avoid[1] && side === avoid[2])
              continue;
            if (
              c.hang(
                "photoframe",
                { roofId: "house", x, z, side, high },
                { id: `fill-${i}`, data },
              ) === undefined
            )
              i++;
          }
    return {
      frames: c.photoFrames(),
      save: g.saver.serialize(g.sim.state).length,
    };
  }, avoid);

/** Takes down the frames fillFrames hung. */
const takeDownFill = (t) =>
  t.run(() => {
    const c = window.solarbloom.cozy;
    for (const p of c.wallPieces())
      if (String(p.photo ?? "").startsWith("fill-")) c.takeDown(p.key);
  });
