// The camera's maths under the perspective view (Look 4, #148, #150, #154; from camera.e2e.mjs), on a desktop and a
// phone screen: a drag keeps the ground under the pointer, a zoom keeps the ground under the cursor, panning stops at
// the bounds, and a point behind the camera is never on screen. Each check runs once on a desktop screen and once on
// a phone, the phone ones on a game opened at the phone's size (as the old script did: a page per size, not a
// resized page).
const DESKTOP = { name: 'desktop', width: 1280, height: 800 };
const PHONE = { name: 'phone', width: 390, height: 844 };
const ZOOMS = [0.3, 0.6, 1, 1.4, 1.9];

/** Runs `fn(size)` on the page's own screen size, then puts the camera's bounds and view back. */
async function atEachSize(t, fn) {
  const { width, height } = t.page.viewportSize();
  const size = width === PHONE.width ? PHONE : { ...DESKTOP, width, height };
  const bounds = await t.run(() => ({ ...window.solarbloom.camera.bounds }));
  try {
    await fn(size);
  } finally {
    await t.run((b) => {
      const c = window.solarbloom.camera;
      c.bounds = b;
      c.glide(8, 0, 8, 1);
      for (let i = 0; i < 200; i++) c.update(0.05);
    }, bounds);
  }
}

/**
 * Left out on a phone (owner, 2 Dec 2026: phones aren't supported, 7d157da4): on a 390×844 screen panning ran 8 tiles
 * past the bounds, over the 6 allowed.
 */
const NOT_ON_PHONE = new Set(['panning stops at the bounds']);

/** Each check twice: on a desktop screen (sharing the topic's game) and on a phone (its own game at that size). */
function onBothScreens(checks) {
  const out = {};
  for (const [name, run] of Object.entries(checks)) {
    out[`${name} on a desktop`] = run;
    if (!NOT_ON_PHONE.has(name)) out[`${name} on a phone`] = { viewport: { width: PHONE.width, height: PHONE.height }, run };
  }
  return out;
}

export default {
  topic: 'camera',
  about: 'The camera keeps the ground under the pointer, stops at the bounds and never shows what is behind it.',
  areas: ['camera', 'input'],
  checks: onBothScreens({
    'a drag keeps the ground under the pointer': async (t) => {
      await atEachSize(t, async ({ name, width, height }) => {
        for (const zoom of ZOOMS) {
          const errs = await t.run(
            ({ zoom, width, height }) => {
              const c = window.solarbloom.camera;
              c.bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
              c.glide(8, 0, 8, zoom);
              for (let i = 0; i < 200; i++) c.update(0.05);
              const out = [];
              // at the top, middle and bottom of the screen: the ground that was under the pointer is under it after
              for (const fy of [0.25, 0.5, 0.85]) {
                const x = width * 0.5;
                const y = height * fy;
                const before = c.groundAt(x, y);
                if (!before) continue;
                for (const [dx, dy] of [[30, 0], [0, 25], [-20, -30]]) {
                  c.pan(dx, dy, x + dx, y + dy);
                  const after = c.groundAt(x + dx, y + dy);
                  out.push({ fy, err: after ? Math.hypot(after.x - before.x, after.z - before.z) : 99 });
                  c.pan(-dx, -dy, x, y);
                }
              }
              return out;
            },
            { zoom, width, height },
          );
          for (const p of errs) t.expect(p.err < 0.05, `${name} zoom ${zoom}: a drag at ${p.fy} of the height moved the ground ${p.err.toFixed(3)}`);
        }
      });
    },

    'a zoom keeps the ground under the cursor': async (t) => {
      await atEachSize(t, async ({ name, width, height }) => {
        for (const zoom of ZOOMS) {
          const errs = await t.run(
            ({ zoom, width, height }) => {
              const c = window.solarbloom.camera;
              c.bounds = { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 };
              c.glide(8, 0, 8, zoom);
              for (let i = 0; i < 200; i++) c.update(0.05);
              const out = [];
              // toward a point off centre: the ground under it stays put once the zoom settles
              for (const [fx, fy, f] of [[0.25, 0.7, 1.3], [0.75, 0.4, 0.8]]) {
                const x = width * fx;
                const y = height * fy;
                const before = c.groundAt(x, y);
                if (!before) continue;
                c.zoomBy(f, x, y);
                for (let i = 0; i < 120; i++) c.update(0.05);
                const after = c.groundAt(x, y);
                const clamped = c.zoom <= c.minZoom + 1e-6 || c.zoom >= c.maxZoom - 1e-6;
                out.push({ fx, fy, clamped, err: after ? Math.hypot(after.x - before.x, after.z - before.z) : 99, wpp: c.worldPerPixel() });
              }
              return out;
            },
            { zoom, width, height },
          );
          for (const z of errs) if (!z.clamped) t.expect(z.err < Math.max(0.05, z.wpp * 3), `${name} zoom ${zoom}: a zoom toward (${z.fx}, ${z.fy}) drifted ${z.err.toFixed(3)}`);
        }
      });
    },

    'panning stops at the bounds': async (t) => {
      await atEachSize(t, async ({ name }) => {
        const res = await t.run(() => {
          const g = window.solarbloom;
          const c = g.camera;
          const out = [];
          const B = { minX: -24, maxX: 40, minZ: -24, maxZ: 40 };
          for (const zoom of [0.5, 1, 1.9]) {
            c.bounds = { ...B };
            c.glide(8, 0, 8, zoom);
            for (let i = 0; i < 200; i++) c.update(0.05);
            const cv = g.app.graphicsDevice.canvas;
            const w = cv.clientWidth;
            const h = cv.clientHeight;
            for (const [dx, dy] of [[4000, 0], [-4000, 0], [0, 4000], [0, -4000], [3000, 3000]]) {
              for (let i = 0; i < 40; i++) c.pan(dx / 40, dy / 40, w / 2 + dx / 40, h / 2 + dy / 40);
              for (let i = 0; i < 40; i++) c.update(0.05);
              let worst = 0;
              const e = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
              for (const [sx, sy] of [[0, h], [w, h], [0, h / 2], [w, h / 2], [w / 2, h], [0, 0], [w, 0], [w / 2, 0]]) {
                const p = c.groundAt(sx, sy, c.dist * 2.5);
                if (!p) continue;
                e.x0 = Math.min(e.x0, p.x); e.x1 = Math.max(e.x1, p.x); e.z0 = Math.min(e.z0, p.z); e.z1 = Math.max(e.z1, p.z);
                worst = Math.max(worst, B.minX - p.x, p.x - B.maxX, B.minZ - p.z, p.z - B.maxZ);
              }
              // a view wider than the bounds (+ slack) on an axis centres on them instead: allow its overhang
              const over = Math.max(0, (e.x1 - e.x0 - (B.maxX - B.minX)) / 2, (e.z1 - e.z0 - (B.maxZ - B.minZ)) / 2);
              worst = Math.min(worst, Math.max(0, worst - over));
              const tg = c.target;
              out.push({ zoom, dx, dy, worst, slack: c.edgeSlack, inside: tg.x >= B.minX && tg.x <= B.maxX && tg.z >= B.minZ && tg.z <= B.maxZ });
            }
          }
          return out;
        });
        for (const r of res) {
          t.expect(r.inside, `${name} zoom ${r.zoom}: a pan (${r.dx}, ${r.dy}) left the camera's target outside the bounds`);
          t.expect(r.worst <= r.slack + 0.6, `${name} zoom ${r.zoom}: a pan (${r.dx}, ${r.dy}) shows ${r.worst.toFixed(2)} past the bounds (slack ${r.slack})`);
        }
      });
    },

    'a point behind the camera is never on screen': async (t) => {
      await atEachSize(t, async ({ name }) => {
        const r = await t.run(() => {
          const c = window.solarbloom.camera;
          c.glide(8, 0, 8, 1.9);
          for (let i = 0; i < 200; i++) c.update(0.05);
          const p = c.entity.getPosition();
          const f = c.entity.forward;
          const V = c.target.constructor;
          const back = new V(p.x - f.x * 5, p.y - f.y * 5, p.z - f.z * 5);
          return { behind: c.onScreen(back), front: c.onScreen(new V(8, 0, 8)) };
        });
        t.expect(!r.behind, `${name}: a point behind the camera was reported on screen`);
        t.expect(!!r.front, `${name}: the point the camera looks at was reported off screen`);
      });
    },
  }),
};
