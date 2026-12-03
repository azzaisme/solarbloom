// #854 (epic #843): hang, move and take down wall pieces with the mouse, the keys and a pad: the build view's
// hologram on the wall aimed at (green, or red with the reason), low or high, a click / Space / A to hang, a piece on
// the wall picked up to move it, Remove taking one down (out of the save and off the wall), and the Home's inner walls.
import { keyOf, press, prompt } from "../lib/house.mjs";
import {
  button,
  clearView,
  clearWalls,
  click,
  growTo,
  hang,
  hung,
  idle,
  inHand,
  keysNow,
  padNow,
  plugPad,
  pointAtWall,
  stockUp,
  tip,
  unplugPad,
  walk,
} from "../lib/walls.mjs";

export default {
  topic: "house-walls-aim",
  about:
    "Wall pieces are aimed, hung, moved and taken down with the mouse, the keys and a pad, with a hologram that says where and why not.",
  areas: ["house", "walls", "build", "input", "pad"],
  query: "gfx=low",
  settings: { hints: false, noVistas: true },
  quiet: true,
  setup: async (t) => {
    await stockUp(t, [
      "picture",
      "pennant",
      "wallshelf",
      "curtains",
      "wallclock",
    ]);
    // the objective card sits over the west wall in this view: off, so the real mouse can reach the wall there
    await clearView(t);
    await growTo(t, 1);
  },
  checks: {
    // ── the Shed, the mouse ──
    "the mouse low on the back wall aims there: a green hologram, and the tip and prompt offer to hang it":
      async (t) => {
        await clearWalls(t);
        await mouseReady(t, "decor:picture");
        await pointAtWall(t, 3, 0, "n", 1.15);
        const a = await aim(t);
        const said = await tip(t);
        t.expect(
          JSON.stringify(a.slot) === JSON.stringify([3, 0, "n", false]),
          `it aims at ${JSON.stringify(a.slot)}, not the back wall's fourth stretch, low`,
        );
        t.expect(
          a.holo.shown && a.holo.wall && a.holo.tone === "ok",
          `the hologram is not on the wall, green: ${JSON.stringify(a.holo)}`,
        );
        t.expect(
          /to hang it/.test(said) && /higher/.test(said),
          `the tip: "${said}"`,
        );
        const pr = await prompt(t.page);
        t.expect(
          /Hang the Framed picture/.test(pr) &&
            /Higher/.test(pr) &&
            !/Turn/.test(pr),
          `the prompt does not say "Hang the Framed picture" with the turn key hanging it higher: "${pr}"`,
        );
        await t.shot("1-mouse-aims-low");
      },
    "the mouse higher on the wall aims at the high spot": async (t) => {
      await clearWalls(t);
      await mouseReady(t, "decor:picture");
      await pointAtWall(t, 3, 0, "n", 1.85);
      const a = await aim(t);
      const said = await tip(t);
      t.expect(
        JSON.stringify(a.slot) === JSON.stringify([3, 0, "n", true]) &&
          /lower/.test(said),
        `it aims at ${JSON.stringify(a.slot)}: "${said}"`,
      );
    },
    "a click hangs the picture, and it stays in hand for the next one": async (
      t,
    ) => {
      await clearWalls(t);
      await mouseReady(t, "decor:picture");
      await pointAtWall(t, 3, 0, "n", 1.15);
      await click(t);
      t.expect(
        same(await hung(t), ["picture 3,0 n low"]),
        `on the walls: ${await hung(t)}`,
      );
      t.expect(
        (await inHand(t)) === "decor:picture",
        `in hand after: ${await inHand(t)}`,
      );
    },
    "a second piece aimed at the high spot above the first hangs above it":
      async (t) => {
        await clearWalls(t);
        await hang(t, "picture", 3, 0, "n", false);
        await mouseReady(t, "decor:pennant");
        await pointAtWall(t, 3, 0, "n", 1.85);
        const said = await tip(t);
        t.expect(
          /to hang it/.test(said) && !/pick it up/.test(said),
          `the pennant aimed above the picture: "${said}"`,
        );
        await click(t);
        t.expect(
          same(await hung(t), ["pennant 3,0 n high", "picture 3,0 n low"]),
          `on the walls: ${await hung(t)}`,
        );
        await t.shot("1-two-heights");
      },
    "aimed at a window, the hologram is red in front of the frame, says why, and a click hangs nothing":
      async (t) => {
        await clearWalls(t);
        await hang(t, "picture", 3, 0, "n", false);
        await mouseReady(t, "decor:pennant");
        await pointAtWall(t, 1, 0, "n", 1.2);
        const a = await aim(t);
        const said = await tip(t);
        t.expect(
          a.holo.tone === "bad" && /A window is in the way/.test(said),
          `on a window: hologram ${a.holo.tone}, "${said}"`,
        );
        const pr = await prompt(t.page);
        t.expect(
          /Hang the Pennant/.test(pr) && /A window is in the way/.test(pr),
          `the prompt on a window: "${pr}"`,
        );
        t.expect(
          a.holo.out >= 0.12,
          `its red stands ${a.holo.out} m off the wall, behind the window's frame`,
        );
        await t.shot("1-mouse-red-window");
        const before = await hung(t);
        await click(t);
        t.expect(
          same(await hung(t), before),
          `a click hung something: ${await hung(t)}`,
        );
      },
    "aimed at a piece already hung, the prompt offers to pick it up and move it":
      async (t) => {
        await clearWalls(t);
        await hang(t, "picture", 3, 0, "n", false);
        await mouseReady(t, "decor:pennant");
        await pointAtWall(t, 3, 0, "n", 1.15);
        const a = await aim(t);
        const said = await tip(t);
        t.expect(
          a.holo.tone === "ok" && /pick it up and move it/.test(said),
          `on the picture: hologram ${a.holo.tone}, "${said}"`,
        );
        const pr = await prompt(t.page);
        t.expect(
          /Pick up the Framed picture/.test(pr),
          `the prompt on the picture: "${pr}"`,
        );
      },
    "over open floor the tip says to aim at a wall": async (t) => {
      await mouseReady(t, "decor:pennant");
      const mid = await t.run(() => {
        const g = window.solarbloom;
        const v = g.camera.toScreen(
          g.tileVec(g.sim.grid.get("house", 3, 2), 0.05),
        );
        return { x: v.x, y: v.y };
      });
      await t.page.mouse.move(mid.x, mid.y, { steps: 3 });
      await t.settle(500);
      const said = await tip(t);
      t.expect(/Aim at a wall/.test(said), `over open floor: "${said}"`);
    },
    "the low front wall takes nothing: no green hologram": async (t) => {
      await mouseReady(t, "decor:pennant");
      const s = await pointAtWall(t, 3, 5, "s", 0.3);
      const said = await tip(t);
      const a = await aim(t);
      const cam = await t.run(() => ({
        yaw: window.solarbloom.camera.yaw,
        pointer: [window.solarbloom.pointer.x, window.solarbloom.pointer.y],
        hung: window.solarbloom.cozy.wallPieces().map((p) => p.key),
      }));
      t.expect(
        /Aim at a wall|kept low/.test(said) &&
          (!a.holo.shown || a.holo.tone === "bad"),
        `the low front wall: ${JSON.stringify(a.holo)}, "${said}" (aimed ${JSON.stringify(a.slot)}; the wall at ${Math.round(s.x)},${Math.round(s.y)} on screen; ${JSON.stringify(cam)})`,
      );
      await t.shot("1-mouse-front-wall");
    },
    "a click on a hung piece picks it up, and a click on the west wall hangs it there":
      async (t) => {
        await clearWalls(t);
        await hang(t, "picture", 3, 0, "n", false);
        await mouseReady(t, "decor:pennant");
        await pointAtWall(t, 3, 0, "n", 1.15);
        await click(t);
        t.expect(
          (await inHand(t)) === "decor:picture" && (await hung(t)).length === 0,
          `a click on the picture did not pick it up (in hand: ${await inHand(t)}, on the walls: ${await hung(t)})`,
        );
        await pointAtWall(t, 0, 3, "w", 1.2);
        const a = await aim(t);
        t.expect(
          same(a.slot, [0, 3, "w", false]),
          `the west wall aimed at: ${JSON.stringify(a.slot)}`,
        );
        await click(t);
        t.expect(
          same(await hung(t), ["picture 0,3 w low"]),
          `on the walls: ${await hung(t)}`,
        );
        await t.shot("1-mouse-moved-west");
      },
    'Remove aimed at a piece shows it red, says "Take down", and a click takes it down':
      async (t) => {
        await clearWalls(t);
        await hang(t, "picture", 0, 3, "w", false);
        await mouseReady(t, "remove");
        await pointAtWall(t, 0, 3, "w", 1.2);
        const said = await tip(t);
        t.expect(
          /to take it down/.test(said) && /pick it up and move it/.test(said),
          `Remove on the picture: "${said}"`,
        );
        const pr = await prompt(t.page);
        t.expect(
          /Take down the Framed picture/.test(pr),
          `the prompt: "${pr}"`,
        );
        const a = await aim(t);
        t.expect(
          a.holo.shown && a.holo.tone === "bad",
          `the picture does not show red, to come down: ${JSON.stringify(a.holo)}`,
        );
        await t.shot("1-remove-aimed");
        await click(t);
        t.expect(
          (await hung(t)).length === 0,
          `a click did not take it down: ${await hung(t)}`,
        );
        const stillMade = await t.run(() =>
          window.solarbloom.cozy.canHang("picture", {
            roofId: "house",
            x: 3,
            z: 0,
            side: "n",
            high: false,
          }),
        );
        t.expect(
          stillMade === undefined,
          `taken down, it can't go up again: ${stillMade}`,
        );
      },
    "Remove aimed at a piece, the interact key picks it up to move it": async (
      t,
    ) => {
      await pickUpClockWithRemove(t);
      t.expect(
        (await inHand(t)) === "decor:wallclock" && (await hung(t)).length === 0,
        `the clock was not picked up (in hand: ${await inHand(t)}, on the walls: ${await hung(t)})`,
      );
      await letGo(t);
    },

    // ── the keys: the wall Bloombot faces ──
    "on keys, a piece picked up shows on the wall Bloombot faces, at the spot it came from":
      async (t) => {
        await pickUpClockWithRemove(t);
        await faceBackWallOnKeys(t);
        const a = await aim(t);
        t.expect(
          same(a.slot?.slice(0, 3), [3, 0, "n"]) && a.slot?.[3] === true,
          `the clock's hologram is at ${JSON.stringify(a.slot)}, not high on the back wall`,
        );
        await letGo(t);
      },
    "on keys, R moves the hologram between the low and high spot": async (
      t,
    ) => {
      await pickUpClockWithRemove(t);
      await faceBackWallOnKeys(t);
      const high0 = (await aim(t)).slot?.[3];
      await press(t.page, await keyOf(t.page, "rotate"));
      await t.settle(600);
      const a = await aim(t);
      const said = await tip(t);
      t.expect(
        a.slot?.[3] === !high0 && /R/.test(said) && /higher|lower/.test(said),
        `R did not move it (${JSON.stringify(a.slot)}): "${said}"`,
      );
      await press(t.page, await keyOf(t.page, "rotate"));
      await t.settle(600);
      t.expect(
        (await aim(t)).slot?.[3] === high0,
        "R again did not move it back",
      );
      await t.shot("2-keys-facing");
      await letGo(t);
    },
    "on keys, Space hangs the piece where its hologram is": async (t) => {
      await pickUpClockWithRemove(t);
      await faceBackWallOnKeys(t);
      await idle(t);
      await press(t.page, "Space");
      await t.settle(900);
      t.expect(
        same(await hung(t), ["wallclock 3,0 n high"]),
        `on the walls: ${await hung(t)}`,
      );
    },
    "walking with empty hands, facing a piece, E picks it up": async (t) => {
      await pickUpByInteract(t);
      t.expect(
        (await inHand(t)) === "decor:wallclock" && (await hung(t)).length === 0,
        `E did not pick it up (in hand: ${await inHand(t)})`,
      );
      await letGo(t);
    },
    "on keys, Space hangs a piece on the west wall Bloombot now faces": async (
      t,
    ) => {
      await pickUpByInteract(t);
      await walk(t, 1, 3, 0, 3);
      await keysNow(t);
      await t.settle(600);
      await idle(t);
      await press(t.page, "Space");
      await t.settle(900);
      t.expect(
        same(await hung(t), ["wallclock 0,3 w high"]),
        `on the walls: ${await hung(t)}`,
      );
    },
    "with Remove on keys, Space takes a piece down: gone from the save and the wall":
      async (t) => {
        await clearWalls(t);
        await letGo(t);
        await hang(t, "wallclock", 0, 3, "w", true);
        await walk(t, 1, 3, 0, 3);
        const key = await keyOfPiece(t, "wallclock");
        await t.settle(600);
        t.expect(
          !!key && same(await pieceLeft(t, key), { saved: true, drawn: true }),
          `the clock is not in the save and drawn first (${key}: ${JSON.stringify(await pieceLeft(t, key))})`,
        );
        await t.run(() => window.solarbloom.selectTool("remove"));
        await keysNow(t);
        await t.settle(600);
        const pr = await prompt(t.page);
        t.expect(
          /Take down the wall clock/i.test(pr),
          `facing the clock with Remove, the prompt says "${pr}"`,
        );
        await idle(t);
        await press(t.page, "Space");
        await t.settle(900);
        const gone = await pieceLeft(t, key);
        t.expect(
          (await hung(t)).length === 0 && !gone.saved && !gone.drawn,
          `Space did not take it down: ${JSON.stringify(gone)}, on the walls: ${await hung(t)}`,
        );
        await letGo(t);
      },
    "a wall clock taken from the menu hangs with Space on the west wall Bloombot faces":
      async (t) => {
        await clearWalls(t);
        await letGo(t);
        await walk(t, 1, 3, 0, 3);
        await t.run(() => window.solarbloom.selectTool("decor:wallclock"));
        await keysNow(t);
        await t.settle(600);
        await idle(t);
        await press(t.page, "Space");
        await t.settle(900);
        const on = await hung(t);
        t.expect(same(on, ["wallclock 0,3 w high"]), `on the walls: ${on}`);
        await letGo(t);
      },
    "on keys, facing the low front wall, the tip says to aim at a wall": async (
      t,
    ) => {
      await t.page.mouse.move(5, 790);
      await t.run(() => window.solarbloom.selectTool("decor:wallclock"));
      await walk(t, 3, 5, 3, 6);
      await keysNow(t);
      await t.settle(600);
      const said = await tip(t);
      t.expect(
        /Aim at a wall/.test(said),
        `facing the low front wall: "${said}"`,
      );
      await letGo(t);
    },

    // ── a pad ──
    "on a pad, facing a piece, A picks it up": async (t) => {
      await onPad(t, async () => {
        await pickUpByPad(t);
        t.expect(
          (await inHand(t)) === "decor:wallclock" &&
            (await hung(t)).length === 0,
          `A did not pick it up (in hand: ${await inHand(t)})`,
        );
      });
    },
    "on a pad, RB moves the hologram between the low and high spot": async (
      t,
    ) => {
      await onPad(t, async () => {
        await pickUpByPad(t);
        await faceBackWallOnPad(t);
        const a0 = await aim(t);
        t.expect(
          same(a0.slot?.slice(0, 3), [3, 0, "n"]),
          `the hologram is not on the back wall Bloombot faces: ${JSON.stringify(a0.slot)}`,
        );
        const high0 = a0.slot?.[3];
        await button(t, 5); // RB
        const a = await aim(t);
        const said = await tip(t);
        t.expect(
          a.slot?.[3] === !high0 && /RB|R1/.test(said),
          `RB did not move it ${high0 ? "down" : "up"} (${JSON.stringify(a.slot)}): "${said}"`,
        );
        await t.shot("3-pad-facing");
      });
    },
    "on a pad, the Higher line's LB and RB sit side by side inside its chip":
      async (t) => {
        await onPad(t, async () => {
          await clearWalls(t);
          await t.run(() => window.solarbloom.selectTool("decor:wallclock"));
          await faceBackWallOnPad(t);
          const chip = await t.run(() => {
            const sub = document.querySelector("#prompt .pr-sub");
            const g = sub?.querySelectorAll(".pr-glyph svg");
            if (!sub || !g) return undefined;
            const box = (e) => {
              const r = e.getBoundingClientRect();
              return { l: r.left, t: r.top, r: r.right, b: r.bottom };
            };
            return { sub: box(sub), glyphs: [...g].map(box) };
          });
          const inChip = (q) =>
            q.t >= chip.sub.t - 1 &&
            q.b <= chip.sub.b + 1 &&
            q.l >= chip.sub.l - 1 &&
            q.r <= chip.sub.r + 1;
          t.expect(
            !!chip &&
              chip.glyphs.length === 2 &&
              Math.abs(chip.glyphs[0].t - chip.glyphs[1].t) < 2 &&
              chip.glyphs[1].l >= chip.glyphs[0].r - 1 &&
              chip.glyphs.every(inChip),
            `LB and RB are not side by side inside the chip: ${JSON.stringify(chip?.glyphs.map((q) => [Math.round(q.l), Math.round(q.t)]))} in ${JSON.stringify(chip && [Math.round(chip.sub.l), Math.round(chip.sub.t), Math.round(chip.sub.r), Math.round(chip.sub.b)])}`,
          );
        });
      },
    "on a pad, A hangs the piece where its hologram is": async (t) => {
      await onPad(t, async () => {
        await pickUpByPad(t);
        await faceBackWallOnPad(t);
        const a = await aim(t);
        await button(t, 0); // A: place
        t.expect(
          same(await hung(t), [
            `wallclock ${a.slot?.[0]},${a.slot?.[1]} ${a.slot?.[2]} ${a.slot?.[3] ? "high" : "low"}`,
          ]),
          `on the walls: ${await hung(t)} (aimed ${JSON.stringify(a.slot)})`,
        );
      });
    },
    "with Remove on a pad, A takes a piece down: gone from the save and the wall":
      async (t) => {
        await onPad(t, async () => {
          await clearWalls(t);
          await letGo(t);
          await hang(t, "wallclock", 3, 0, "n", true);
          const key = await keyOfPiece(t, "wallclock");
          await t.run(() => window.solarbloom.selectTool("remove"));
          await faceBackWallOnPad(t);
          const pr = await prompt(t.page);
          t.expect(
            /Take down the wall clock/i.test(pr),
            `facing the clock with Remove on a pad, the prompt says "${pr}"`,
          );
          await button(t, 0); // A: Remove's action
          await t.settle(300);
          const gone = await pieceLeft(t, key);
          t.expect(
            !!key && (await hung(t)).length === 0 && !gone.saved && !gone.drawn,
            `A did not take it down (${key}: ${JSON.stringify(gone)}, on the walls: ${await hung(t)})`,
          );
        });
      },

    // ── the Home: an inner wall, with the mouse ──
    "in the Home the mouse aims at an inner wall, and the prompt hangs the picture, not the furniture behind":
      {
        timeout: 240_000,
        run: async (t) => {
          const inner = await homeInnerWall(t);
          await pointAtWall(t, inner.x, inner.z, "n", 1.15);
          const a = await aim(t);
          const said = await tip(t);
          t.expect(
            same(a.slot, [inner.x, inner.z, "n", false]) &&
              /to hang it/.test(said),
            `it aims at ${JSON.stringify(a.slot)}, not the inner wall at ${inner.x},${inner.z}: "${said}"`,
          );
          const pr = await prompt(t.page);
          t.expect(
            /Hang the Framed picture/.test(pr) && !/Move/.test(pr),
            `the prompt: "${pr}"`,
          );
          await t.shot("4-home-inner-wall");
        },
      },
    "in the Home a click hangs the picture on an inner wall": {
      timeout: 240_000,
      run: async (t) => {
        const inner = await homeInnerWall(t);
        await pointAtWall(t, inner.x, inner.z, "n", 1.15);
        await click(t);
        t.expect(
          (await hung(t)).includes(`picture ${inner.x},${inner.z} n low`),
          `on the walls: ${await hung(t)}`,
        );
        await letGo(t);
      },
    },
  },
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The spot the build view aims at on a wall now (or null), and the hologram: shown, on a wall, its tone, how far out. */
const aim = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const a = g.wallAim();
    const h = g.overlays.holo;
    return {
      slot: a?.slot ? [a.slot.x, a.slot.z, a.slot.side, a.slot.high] : null,
      holo: {
        shown: h.root.enabled,
        wall: String(h.contentKey ?? "").startsWith("w|"),
        tone: h.tone,
        out: +h.body.getLocalPosition().length().toFixed(2),
      },
    };
  });

/** Puts down whatever is in hand (back to the pulse). */
async function letGo(t) {
  if ((await inHand(t)) === "pulse") return;
  await press(t.page, "Escape");
  await t.settle(500);
}

/** Bloombot at 3,3 in the Shed facing the back wall, `tool` in hand, ready for the mouse. The camera keeps its own
 * turn, as in the game: turned square to the back wall, the low front wall would sit under the build dock and the
 * mouse could not reach it. */
async function mouseReady(t, tool) {
  await unplugPad(t);
  const here = await t.run(() => [
    Math.floor(window.solarbloom.bot.pose.x),
    Math.floor(window.solarbloom.bot.pose.z),
  ]);
  if (here[0] !== 3 || here[1] !== 3) await walk(t, 3, 3, 3, 2);
  await t.run((tool) => window.solarbloom.selectTool(tool), tool);
  await t.settle(1000);
}

/** Is the piece at `key` still in the save, and still drawn? (taken down, it is gone from both) */
const pieceLeft = (t, key) =>
  t.run((key) => {
    const g = window.solarbloom;
    const save = JSON.stringify(g.sim.state.cozy?.wall ?? {});
    return {
      saved: save.includes(key),
      drawn: g.houseInside.hungNow().some((h) => h.key === key),
    };
  }, key);
const keyOfPiece = (t, kind) =>
  t.run(
    (kind) =>
      window.solarbloom.cozy.wallPieces().find((p) => p.kind === kind)?.key,
    kind,
  );

/** A wall clock hung high on the back wall, then Remove aimed at it with the mouse and the interact key: in hand. */
async function pickUpClockWithRemove(t) {
  await clearWalls(t);
  await letGo(t);
  const up = await hang(t, "wallclock", 3, 0, "n", true);
  if (up !== undefined)
    t.fail(
      `a wall clock did not hang high on the back wall, between the windows: ${up}`,
    );
  await mouseReady(t, "remove");
  const { x, y } = await pointAtWall(t, 3, 0, "n", 1.75);
  const said = await tip(t);
  const target = await t.run(() => {
    const c = window.solarbloom.interactTarget();
    return c ? `${c.verb} ${c.name}` : "nothing";
  });
  t.expect(
    /take it down/.test(said) && target === "Pick up the wall clock",
    `Remove on the clock: "${said}", the interact key's target: ${target}`,
  );
  await idle(t);
  // the pointer, held still past the game's few seconds, stops aiming: it moves a hair just before the key
  await t.page.mouse.move(x + 1, y, { steps: 1 });
  await press(t.page, await keyOf(t.page, "interact"));
  await t.settle(900);
}

/** Bloombot at 3,2 facing the back wall (the radio stands at 2: 3 is the clock's spot it can walk up to), on keys. */
async function faceBackWallOnKeys(t) {
  await t.page.mouse.move(5, 790);
  await walk(t, 3, 2, 3, 1);
  await keysNow(t);
  await t.settle(600);
}

/** A wall clock hung high on the back wall; Bloombot walks up to it with empty hands, on keys, and E picks it up. */
async function pickUpByInteract(t) {
  await clearWalls(t);
  await letGo(t);
  await hang(t, "wallclock", 3, 0, "n", true);
  await t.page.mouse.move(5, 790);
  const walked = await walk(t, 3, 0, 3, -1);
  await keysNow(t);
  await t.settle(600);
  const pr = await prompt(t.page);
  t.expect(
    /Pick up the clock|Pick up the wall clock/i.test(pr),
    `walking, facing it, the prompt says "${pr}" (walked there: ${walked}; ${await diag(t)})`,
  );
  await idle(t);
  await press(t.page, await keyOf(t.page, "interact"));
  await t.settle(900);
}

/** Runs `fn` with a pad plugged in, then unplugs it and puts down what is in hand. */
async function onPad(t, fn) {
  await t.page.mouse.move(5, 790);
  await plugPad(t);
  try {
    await fn();
  } finally {
    await unplugPad(t);
    await letGo(t);
  }
}

/** A wall clock hung high on the west wall; Bloombot walks up to it with empty hands, on the pad, and A picks it up. */
async function pickUpByPad(t) {
  await clearWalls(t);
  await letGo(t);
  await hang(t, "wallclock", 0, 3, "w", true);
  const walked = await walk(t, 0, 3, -1, 3);
  await padNow(t);
  await t.settle(600);
  const pr = await prompt(t.page);
  t.expect(
    /Pick up/.test(pr),
    `on a pad, facing the clock, the prompt says "${pr}" (walked there: ${walked}; ${await diag(t)})`,
  );
  await button(t, 0); // A: interact
}

/** Bloombot at 3,2 facing the back wall, on the pad. */
async function faceBackWallOnPad(t) {
  await walk(t, 3, 2, 3, 1);
  await padNow(t);
  await t.settle(600);
}

/** The Home grown, a free stretch of inner wall found, Bloombot in front of it with a picture in hand. */
async function homeInnerWall(t) {
  await unplugPad(t);
  await t.run(() => window.solarbloom.selectTool("pulse"));
  await growTo(t, 4);
  await clearWalls(t);
  const inner = await t.run(() => {
    const g = window.solarbloom;
    const r = g.cozy.wallRoom();
    const reach = g.sim.house.reach();
    // a free stretch of inner wall facing south (past the first row, a north-side wall is an inner one), its square
    // and the one in front of it reachable
    for (let z = 1; z < r.room - 1; z++)
      for (let x = 0; x < r.room; x++) {
        const s = { roofId: "house", x, z, side: "n", high: false };
        if (
          g.cozy.canHang("picture", s) === undefined &&
          reach.has(`${x},${z}`) &&
          reach.has(`${x},${z + 1}`)
        )
          return { x, z };
      }
    return null;
  });
  if (!inner) t.fail("the Home has no free stretch of inner wall to hang on");
  await walk(t, inner.x, inner.z + 1, inner.x, inner.z);
  await t.run(() => window.solarbloom.selectTool("decor:picture"));
  await t.settle(1200);
  return inner;
}

/** Where Bloombot is and what it holds, faces and could act on (for a failure's message). */
const diag = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const b = g.bot.pose;
    return JSON.stringify({
      at: [+b.x.toFixed(2), +b.z.toFixed(2), +b.facing.toFixed(2)],
      roof: b.roofId,
      tool: g.hud.currentTool,
      bv: g.buildView(),
      building: g.building(),
      faced: g.wallPieceFaced()?.key,
      cands: g.interactCandidates().map((c) => c.id),
      hung: g.cozy.wallPieces().map((p) => p.key),
    });
  });
