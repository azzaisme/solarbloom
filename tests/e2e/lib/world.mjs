// Shared helpers for the world checks (camera, picking, the Old City, the causeway, Tide's pictures).
import { createServer } from 'vite';

/** Waits `n` drawn frames. */
export const frames = (t, n = 2) =>
  t.run((n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n)), n);

/**
 * Waits until the ground chunks in view are built (none dirty), then a few frames so they are drawn. Gives up quietly
 * after `ms` (a check that needs the ground drawn says so itself).
 */
export async function chunksDrawn(t, ms = 15_000) {
  await frames(t, 3);
  await t.page.waitForFunction(() => (window.solarbloom.chunks?.pending ?? 0) === 0, null, { timeout: ms, polling: 100 }).catch(() => {});
  await frames(t, 3);
}

/** Resizes the page and waits until the game's canvas has taken the new size. */
export async function resize(t, width, height) {
  await t.page.setViewportSize({ width, height });
  await t.page
    .waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height], { timeout: 10_000 })
    .catch(() => {});
  // the game resizes its canvas and camera on the next frames
  await frames(t, 4);
}

let fixtures;
/**
 * A Vite dev server for the stand-alone test pages in tests/e2e/fixtures/ (they import the game's source, which the
 * built game in dist/ does not serve). One for the whole run; it never keeps the run's process alive.
 */
export function fixtureServer() {
  fixtures ??= (async () => {
    const server = await createServer({ server: { port: 4259, strictPort: false }, logLevel: 'silent' });
    await server.listen();
    server.httpServer.unref();
    return server.resolvedUrls.local[0].replace(/\/$/, '');
  })();
  return fixtures;
}
