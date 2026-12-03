// Helpers for the walls checks (tests/e2e/checks/house-wall*.mjs): pieces hung on the house's walls, aimed at with the
// mouse, the keys and a pad. Built on the house helpers (tests/e2e/lib/house.mjs), which these do not change.
import { QUIET_CSS, waitForGame } from "./start-game.mjs";
import { grow, walkTo } from "./house.mjs";

/** Every material the workbench and the house ask for, plenty of it, and the house's first step unlocked. */
export const stockUp = (t, decor = []) =>
  t.run((decor) => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = Math.max(1, sv.tier);
    for (const m of [
      "scrap",
      "timber",
      "glass",
      "clay",
      "gears",
      "copper",
      "sunstone",
    ])
      sv.store[m] = 999;
    if (decor.length)
      sv.decorMade = [...new Set([...(sv.decorMade ?? []), ...decor])].sort();
  }, decor);

/** CSS that keeps the objective card and the resource bar off the walls (and toasts off the shots). */
const CLEAR_VIEW = `${QUIET_CSS} #obj, #res { display: none !important; }`;
export const clearView = (t) => t.page.addStyleTag({ content: CLEAR_VIEW });

/** The house's level now, and whether Bloombot is inside it. */
const houseNow = (t) =>
  t.run(() => ({
    level: window.solarbloom.sim.house.level,
    inside: window.solarbloom.bot.pose.roofId === "house",
  }));

/**
 * The house grown to `level` with Bloombot inside (the real delivery and the real front door, as house.mjs grows it).
 * Nothing happens when it is there already.
 */
export async function growTo(t, level) {
  const now = await houseNow(t);
  if (now.level === level && now.inside) return;
  if (now.level > level)
    t.fail(`the house is already at level ${now.level}, past ${level}`);
  await grow(t.page, level);
}

/** Bloombot walks to (x, z) facing (fx, fz); true once there. */
export const walk = (t, x, z, fx, fz) => walkTo(t.page, x, z, fx, fz);

/** Saves, reloads the page (the same slot, `query` added) and waits for the game, with the walls kept clear again. */
export async function reload(t, query = "gfx=low") {
  await t.run(() => window.solarbloom.saveNow());
  await t.page.goto(`${t.base}/?slot=1${query ? `&${query}` : ""}`);
  await waitForGame(t.page);
  await t.run(() => window.solarbloom.pause?.clear?.("blur"));
  await clearView(t);
}

/** Every piece on the walls now, as "kind x,z side low|high", sorted. */
export const hung = (t) =>
  t.run(() =>
    window.solarbloom.cozy
      .wallPieces()
      .map(
        (p) => `${p.kind} ${p.x},${p.z} ${p.side} ${p.high ? "high" : "low"}`,
      )
      .sort(),
  );

/** Takes every piece off the walls. */
export const clearWalls = (t) =>
  t.run(() => {
    const c = window.solarbloom.cozy;
    for (const p of c.wallPieces()) c.takeDown(p.key);
  });

/** Hangs a piece through the game (as sbDev.hang does): undefined when it hung, else why not. */
export const hang = (t, kind, x, z, side, high = false) =>
  t.run(
    ([kind, x, z, side, high]) =>
      window.solarbloom.cozy.hang(kind, { roofId: "house", x, z, side, high }),
    [kind, x, z, side, high],
  );

/** The tooltip by the pointer, as one line. */
export const tip = (t) =>
  t.run(
    () =>
      document.getElementById("tip")?.innerText.replace(/\s+/g, " ").trim() ??
      "",
  );
/** The tool in Bloombot's hands. */
export const inHand = (t) => t.run(() => window.solarbloom.hud.currentTool);
/** Waits until Bloombot is not busy with an action. */
export const idle = (t) =>
  t.page.waitForFunction(() => !window.solarbloom.bot.visuals.busy, null, {
    timeout: 60_000,
    polling: 100,
  });
/** Bloombot reads the keys (not the pointer) from now. */
export const keysNow = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    g.bot.lastInput = "keys";
    g.pointer.inside = false;
  });
/** Bloombot reads the pad from now. */
export const padNow = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    g.bot.lastInput = "pad";
    g.pointer.inside = false;
  });

/** The camera turned to `yaw` at once, and a moment for the walls to ease to their heights for it. */
export async function turn(t, yaw, ms = 1200) {
  await t.run(
    (y) => window.solarbloom.camera.turnTo(((y % 360) + 360) % 360, true),
    yaw,
  );
  await t.settle(ms);
}

/** Where on screen a point on a wall is (the middle of a square's stretch, `y` above the floor). */
export const wallScreen = (t, x, z, side, y) =>
  t.run(
    ([x, z, side, y]) => {
      const g = window.solarbloom;
      const p = g.wallPoint({ roofId: "house", x, z, side, high: false });
      const v = g.camera.entity.getPosition().clone();
      v.set(p[0], g.houseInside.floorY() + y, p[2]);
      const s = g.camera.toScreen(v);
      return { x: s.x, y: s.y };
    },
    [x, z, side, y],
  );

/** The real mouse over a point on a wall (it aims there once it has moved). */
export async function pointAtWall(t, x, z, side, y) {
  const s = await wallScreen(t, x, z, side, y);
  await t.page.mouse.move(s.x - 8, s.y - 8);
  await t.page.mouse.move(s.x, s.y, { steps: 3 });
  await t.settle(500);
  return s;
}

/** A click where the pointer is, once Bloombot is free (moving a hair first, so the pointer aims again). */
export async function click(t) {
  await idle(t);
  const at = await t.run(() => ({
    x: window.solarbloom.pointer.x,
    y: window.solarbloom.pointer.y,
  }));
  await t.page.mouse.move(at.x + 1, at.y, { steps: 1 });
  await t.page.mouse.move(at.x, at.y, { steps: 1 });
  await t.page.mouse.down();
  await t.page.mouse.up();
  await t.settle(900);
}

/** The light clock at a fraction of the day (0.42 morning, 0.86 night), and a moment for the light to follow. */
export async function daytime(t, f) {
  await t.run((f) => {
    const s = window.solarbloom.sim;
    (s.state.clock ??= { offset: 0 }).offset +=
      ((f - s.clock.dayFraction() + 1) % 1) * 2880;
  }, f);
  await t.settle(1500);
}

/** A virtual standard pad plugged in (window.__pad); `unplugPad` takes it out and goes back to the keys. */
export const plugPad = (t) =>
  t.run(() => {
    const pad = {
      id: "virtual pad (STANDARD GAMEPAD)",
      index: 0,
      connected: true,
      mapping: "standard",
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({
        pressed: false,
        touched: false,
        value: 0,
      })),
    };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__pad = pad;
  });
export const unplugPad = (t) =>
  t.run(() => {
    navigator.getGamepads = () => [];
    window.solarbloom.bot.lastInput = "keys";
  });

/** A pad button pressed for two of the game's frames and let go. */
export async function button(t, i) {
  await idle(t);
  const f0 = await t.run((i) => {
    Object.assign(window.__pad.buttons[i], { pressed: true, value: 1 });
    return window.solarbloom.frameNo;
  }, i);
  await t.page.waitForFunction(
    (f0) => window.solarbloom.frameNo >= f0 + 2,
    f0,
    { timeout: 60_000, polling: 50 },
  );
  await t.run(
    (i) => Object.assign(window.__pad.buttons[i], { pressed: false, value: 0 }),
    i,
  );
  await t.settle(500);
}
