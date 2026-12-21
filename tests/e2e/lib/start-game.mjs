// E23 UI reskin: one way for the e2e, screenshot and perf scripts to start a game and reach the build menu.
//
// How a game starts now (src/app/Boot.ts, src/ui/Title.ts):
//   - `?slot=N` skips the splash and the title and loads slot N; `&new=1` clears that slot first (a fresh garden).
//     A fresh garden opens straight into the world: there is no welcome card to dismiss any more.
//   - Without `?slot`, the page shows the splash, then the title ("Press any button"), then Play, then the
//     "Your gardens" slot cards (#tStartN on an empty slot, #tLoadN on a used one), then, for a new garden,
//     "How should the days go?" (#tYes: the game's own day, #tAlt: follow my clock). `?title=1` skips the splash.
//   - #980: a new garden started from the title opens on the intro (the painted panels, the boat's arrival). `intro=0`
//     in the URL starts past it and `intro=1` plays it for a `?slot=N&new=1` garden too (which has none otherwise).
//   - The game is ready once `window.solarbloom.bot` exists and `#loading` has the class `gone`.
//
// The build menu (src/ui/BuildMenu.ts) is `#buildMenu`, opened with Q / pad Y (class `open` while open): one panel at
// the left, stepped through a level at a time (`hud.buildMenu.at`: 'kind', 'group' or 'piece'): the kinds `[data-kind]`
// (Q / E, LB / RB step through them; Enter or a click steps in), Decorations' groups `[data-group]`, and the pieces
// `[data-tool="<type>"]` of the kind or group chosen (drawn, hidden, while their kind is in focus). While building, the build dock is
// `#buildbar` (src/ui/Hotbar.ts BuildBar) with `#buildStop`; the shortcut dock is `#dock` (src/ui/Dock.ts).

/** The parts of the calm walking HUD (old-city rules): plain walking may show these and nothing else. */
export const WALKING_HUD = ['#res', '#obj', '#minimap', '#prompt', '#toasts', '#dock'];
/** The parts that show only while building (the build dock and its "Stop building" line). */
export const BUILD_HUD = ['#buildbar', '#buildStop'];
/** Sheets the player opens on purpose (they pause the world and cover it). */
export const HUD_SHEETS = ['#buildMenu', '#bpScreen', '#menu', '#settings'];
/** Every HUD part id a script may measure. */
export const HUD_PARTS = [...WALKING_HUD, ...BUILD_HUD, '#inspect', '#catPanel', '#buildMenu'];
/** True if `sel` is one of the HUD's parts (`#id`, with or without the `#`). */
export const isHudPart = (sel) => HUD_PARTS.includes(sel.startsWith('#') ? sel : `#${sel}`);
/** CSS that hides toasts for clean screenshots (the welcome card and the old hint line are gone). */
export const QUIET_CSS = '#toasts, .toast { display: none !important; }';

/** `${base}/?slot=N[&new=1][&extra]`, the URL that starts a game without the title. */
export function gameUrl(base, { slot = 1, fresh = true, query = '' } = {}) {
  const q = query.replace(/^[?&]+/, '');
  return `${base.replace(/\/$/, '')}/?slot=${slot}${fresh ? '&new=1' : ''}${q ? `&${q}` : ''}`;
}

/** How long a game may take to load: E2E_TIMEOUT (ms) for slow software-rendered browsers, else 4 minutes. */
const LOAD_MS = Number(process.env.E2E_TIMEOUT) || 240_000;

/** Waits until the game is built and the loading screen has faded. */
export async function waitForGame(page, timeout = LOAD_MS) {
  // `cursor=1` plays without Bloombot (src/app/Game.ts botMode), so there is no bot to wait for then
  await page.waitForFunction(
    () => (window.solarbloom?.bot || (window.solarbloom && new URLSearchParams(location.search).get('cursor') === '1')) && document.querySelector('#loading')?.classList.contains('gone'),
    null,
    { timeout },
  );
}

/**
 * Starts a fresh game in slot `slot` straight from the URL (no title), with `settings` (an object for
 * `solarbloom.settings`) in place before the game reads them, and waits until it is on screen. Clears the
 * page's localStorage first unless `keepStorage`. Leaves the blur pause cleared, so a headless page runs.
 */
export async function startGame(page, base, { slot = 1, fresh = true, query = '', settings, keepStorage = false, timeout = LOAD_MS } = {}) {
  await page.addInitScript(
    ([settings, keep]) => {
      if (sessionStorage.getItem('sb.e2e.seeded')) return;
      sessionStorage.setItem('sb.e2e.seeded', '1');
      try {
        if (!keep) localStorage.clear();
        if (settings) localStorage.setItem('solarbloom.settings', JSON.stringify(settings));
      } catch {}
    },
    [settings ?? null, keepStorage],
  );
  await page.goto(gameUrl(base, { slot, fresh, query }), { timeout, waitUntil: 'domcontentloaded' });
  await waitForGame(page, timeout);
  await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
}

/**
 * Starts a new garden the way a player does, with the keyboard and the mouse: title, Play, the slot's
 * "Start" card, then the day question (`clock`: 'game' takes the game's own day, 'real' follows the clock).
 * The slot must be empty (clear localStorage first). `query` is added to `?title=1`.
 */
export async function startGameFromTitle(page, base, { slot = 1, clock = 'game', query = '', timeout = 240_000, intro = false } = {}) {
  // #980: a new garden opens on the intro, which holds the game for a minute and a half. A topic that isn't about it
  // starts past it (`intro=0`, a test build's switch: src/app/Boot.ts); `intro: true` plays it as a player gets it.
  const q = [query.replace(/^[?&]+/, ''), intro || /(^|&)intro=/.test(query) ? '' : 'intro=0'].filter(Boolean).join('&');
  await page.goto(`${base.replace(/\/$/, '')}/?title=1${q ? `&${q}` : ''}`, { timeout });
  await page.waitForSelector('#tPress', { timeout: 60_000 });
  await page.keyboard.press('Space');
  await page.waitForSelector('#tPlay');
  await page.click('#tPlay');
  await page.waitForSelector(`#tStart${slot}`);
  await page.click(`#tStart${slot}`);
  await page.waitForSelector('#tYes');
  // (the title starts the game in the same page: there is no navigation to wait for, and waiting for one would sit
  // out its whole timeout, and the intro with it)
  await page.click(clock === 'real' ? '#tAlt' : '#tYes');
  await waitForGame(page, timeout);
  await page.evaluate(() => window.solarbloom.pause?.clear?.('blur'));
}

/** Opens the build menu (as Q / pad Y does) and waits for it. */
export async function openBuildMenu(page) {
  await page.evaluate(() => {
    const g = window.solarbloom;
    if (!g.hud.buildMenu?.isOpen) g.doAction('buildMenu');
  });
  await page.waitForSelector('#buildMenu.open', { timeout: 10_000 });
}

/** Closes the build menu if it is open. */
export async function closeBuildMenu(page) {
  await page.evaluate(() => {
    const g = window.solarbloom;
    if (g.hud.buildMenu?.isOpen) g.doAction('buildMenu');
  });
  await page.waitForSelector('#buildMenu.open', { state: 'detached', timeout: 10_000 }).catch(() => {});
}

/**
 * Steps the build menu to the pieces of the kind that holds `type` (the menu must be open; for a decoration,
 * Decorations and its All group): back to the kinds, Q / E to the kind, then into it as Enter would. Returns false if
 * no kind has it.
 */
export async function showBuildTab(page, type) {
  const ok = await page.evaluate((type) => {
    const m = window.solarbloom.hud.buildMenu;
    const has = () => !!document.querySelector(`#buildMenu.open [data-tool="${CSS.escape(type)}"]`);
    // a decoration is under Decorations (its All group lists every one); anything else is among its kind's pieces
    const here = () => (type.startsWith('decor:') ? document.querySelector('#buildMenu [data-kind].on')?.dataset.kind === 'decorations' : has());
    for (let i = 0; i < 3 && m.at !== 'kind'; i++) m.back();
    for (let i = 0; i < 9 && !here(); i++) m.tab(1);
    if (!here()) return false;
    document.querySelector('#buildMenu [data-kind].on')?.click();
    if (m.at === 'group') document.querySelector('#bmGroups [data-group="all"]')?.click();
    return m.at === 'piece' && has();
  }, type);
  if (ok) await page.waitForSelector(`#buildMenu.open #bmPieces:not(.out-fwd):not(.out-back) [data-tool="${type}"]`, { state: 'visible', timeout: 10_000 }).catch(() => {});
  return ok;
}

/**
 * What a player does next to reach `type`'s card in the open build menu with keys or a pad, one press at a time:
 * 'here' (its card is in view: move onto it), 'back' (B / Esc: a list of pieces it isn't in, or Decorations' groups
 * for anything but a decoration), 'all' (on Decorations' groups, for a decoration: move onto All, then A / Enter),
 * 'in' (A / Enter: the kind in focus holds it) or 'next' (RB / E: try the next kind).
 */
export async function menuStep(page, type) {
  return page.evaluate((type) => {
    const m = window.solarbloom.hud.buildMenu;
    const has = !!document.querySelector(`#buildMenu.open [data-tool="${CSS.escape(type)}"]`);
    if (m.at === 'piece') return has ? 'here' : 'back';
    // on Decorations' groups: into All for a decoration, else back to the kinds
    if (m.at === 'group') return type.startsWith('decor:') ? 'all' : 'back';
    const kind = document.activeElement?.closest?.('#buildMenu [data-kind]')?.dataset.kind;
    const holds = type.startsWith('decor:') ? kind === 'decorations' : has && kind === document.querySelector('#buildMenu [data-kind].on')?.dataset.kind;
    return holds ? 'in' : 'next';
  }, type);
}

/** A button on the virtual pad, pressed and let go over a few frames (the page has the gamepad driver). */
async function padPress(page, b) {
  await page.evaluate(async (b) => {
    const frames = (n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n));
    window.__pad.buttons[b].pressed = true;
    window.__pad.buttons[b].value = 1;
    await frames(2);
    window.__pad.buttons[b].pressed = false;
    window.__pad.buttons[b].value = 0;
    await frames(2);
  }, b);
}

/**
 * Steps the open build menu to `type`'s card with keys or a pad, as a player does (see menuStep), using the test's own
 * `moveTo(page, selector, dev)` for the arrows / d-pad. Returns true once its card is in view.
 */
export async function reachPiece(page, dev, type, moveTo) {
  const press = (key, button) => (dev === 'pad' ? padPress(page, button) : page.keyboard.press(key));
  for (let i = 0; i < 16; i++) {
    const s = await menuStep(page, type);
    if (s === 'here') {
      await page.waitForTimeout(260); // the panel that slid out is gone
      return true;
    }
    if (s === 'back') await press('Escape', 1);
    else if (s === 'in') await press('Enter', 0);
    else if (s === 'next') await press('KeyE', 5);
    else if (await moveTo(page, '#buildMenu.open [data-group="all"]', dev)) await press('Enter', 0);
    await page.waitForTimeout(120);
  }
  return false;
}

/**
 * Takes `type` from the build menu with the mouse (open, the right kind, a click on its tile; a double click's second
 * click is swallowed, so it never builds in the world at once). Returns true once it is in bloombot's hands.
 */
export async function pickBuild(page, type) {
  await openBuildMenu(page);
  if (!(await showBuildTab(page, type))) return false;
  await page.dblclick(`#buildMenu.open [data-tool="${type}"]`);
  await page.waitForTimeout(200);
  return (await page.evaluate(() => window.solarbloom.hud.currentTool)) === type;
}
