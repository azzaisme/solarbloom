// E22.5 (#342): the HUD laid out as the epic's table (docs/E22_CONTROLS_UI.md, "The HUD"), on the platforms the game
// ships for (desktop and Steam Deck): 1280 x 800 and 1920 x 1080, at 100, 125 and 150% interface size. Plain walking
// shows only the walking parts, none overlapping or off screen, with no emoji; the build menu, the backpack, the pause
// menu and Settings open on screen. (Was tests/e2e/phase4-hud.e2e.mjs, which failed only under STRICT=1.)
import { BUILD_HUD, WALKING_HUD } from '../lib/start-game.mjs';

/** Everything that can be on the walking view (E23.11: the build dock and the build menu show only while building). */
const PARTS = [...WALKING_HUD, ...BUILD_HUD, '#buildMenu'];
const SCALES = [100, 125, 150];

function visibleRects(sels) {
  const out = [];
  for (const sel of sels) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (el.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || el.classList.contains('hide')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    out.push({ sel, l: r.left, t: r.top, r: r.right, b: r.bottom });
  }
  return out;
}

function overlaps(rects, w, h) {
  const issues = [];
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ox > 1 && oy > 1) issues.push(`${a.sel} overlaps ${b.sel} (${Math.round(ox)}x${Math.round(oy)})`);
    }
  for (const r of rects) if (r.l < -1 || r.t < -1 || r.r > w + 1 || r.b > h + 1) issues.push(`${r.sel} off screen`);
  return issues;
}

const scale = async (t, pct) => {
  await t.run((pct) => window.solarbloom.hud.setUiScale(pct), pct);
  await t.settle(200);
};

/** A check: plain walking at each interface size shows only the walking parts, clear of each other, and no emoji. */
const walking = (size) => async (t) => {
  const { width: w, height: h } = t.page.viewportSize();
  const walkingParts = new Set(WALKING_HUD);
  for (const pct of SCALES) {
    await scale(t, pct);
    const rects = await t.run(visibleRects, PARTS);
    const issues = overlaps(rects, w, h);
    for (const r of rects) if (!walkingParts.has(r.sel)) issues.push(`${r.sel} is on the walking view`);
    // Look 5.2: no emoji on screen (game strings carry them; the HUD draws icons instead)
    const emoji = await t.run(() => {
      const text = document.getElementById('hud').innerText;
      const titles = [...document.querySelectorAll('#hud [title], #hud [aria-label]')].map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`).join(' ');
      return [...`${text} ${titles}`.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => m[0]).join('');
    });
    if (emoji) issues.push(`emoji on screen: ${emoji}`);
    const covered = rects.reduce((a, r) => a + Math.max(0, Math.min(r.r, w) - Math.max(r.l, 0)) * Math.max(0, Math.min(r.b, h) - Math.max(r.t, 0)), 0);
    t.log(`${size} ${pct}%: the HUD covers ~${Math.round((100 * covered) / (w * h))}%`);
    t.expect(!issues.length, `${pct}%: ${issues.join('; ')}`);
    await t.shot(`${size}-${pct}`);
  }
  await scale(t, 100);
};

/** A check: at each interface size the build menu, the backpack, the menu and Settings open wholly on screen. */
const panels = (size) => async (t) => {
  const { width: w, height: h } = t.page.viewportSize();
  for (const pct of SCALES) {
    await scale(t, pct);
    for (const [label, open, sel] of [
      ['build menu', (g) => g.doAction('buildMenu'), '#buildMenu.open'],
      ['backpack', (g) => g.doAction('backpack'), '#bpScreen.open, #backpack.open'],
      ['menu', (g) => g.doAction('menu'), '#menu.open'],
      ['settings', (g) => (g.doAction('menu'), g.menuChoose('settings')), '#settings.open'],
    ]) {
      await t.run(`(${open.toString()})(window.solarbloom)`);
      await t.page.waitForSelector(sel, { timeout: 5000 }).catch(() => {});
      await t.settle(100); // transitions are off: a frame to lay out
      const r = await t.run((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const card = el.querySelector('.screen-card, .menu-card, .bm-sheet') ?? el;
        const b = card.getBoundingClientRect();
        return { l: b.left, t: b.top, r: b.right, b: b.bottom };
      }, sel);
      t.expect(r && r.l >= -1 && r.t >= -1 && r.r <= w + 1 && r.b <= h + 1, `${pct}% ${label}: ${r ? `off screen at ${JSON.stringify(r)}` : 'did not open'}`);
      await t.shot(`${size}-${pct}-${label.replace(' ', '-')}`);
      await t.run(() => {
        const g = window.solarbloom;
        if (g.hud.buildMenu?.isOpen) g.doAction('buildMenu');
        g.closeAll();
      });
      await t.settle(100);
    }
  }
  await scale(t, 100);
};

const BIG = { width: 1920, height: 1080 };

export default {
  topic: 'hud-layout',
  about: 'The walking HUD at 1280 x 800 and 1920 x 1080, 100 to 150%: only its parts, none overlapping; panels open on screen.',
  areas: ['ui', 'hud'],
  setup: async (t) => {
    // layout, not motion, is under test: panels sit where they end up
    await t.page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation-duration: 0s !important; }' });
    // a few restored tiles, like the Phase 4 screenshot, and a toast
    await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      const tiles = s.areas.tiles('park').filter((t) => s.restoration.isEligible(t)).slice(0, 19);
      for (const t of tiles) s.restoration.complete(t, 'pulse');
      g.hud.pickup('Copper', 3);
    });
    await t.settle(1500);
  },
  checks: {
    'at 1280 x 800, plain walking shows only the walking parts, clear of each other': walking('1280x800'),
    'at 1280 x 800, the build menu, backpack, menu and Settings open on screen': panels('1280x800'),
    'at 1920 x 1080, plain walking shows only the walking parts, clear of each other': { viewport: BIG, run: walking('1920x1080') },
    'at 1920 x 1080, the build menu, backpack, menu and Settings open on screen': { viewport: BIG, run: panels('1920x1080') },
  },
};
