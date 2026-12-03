// City 14.5: no HUD overlap on phone and desktop at near, mid and far zoom, with the busiest HUD we can make (an
// objective, an open area panel and a toast; E23.11: with the minimap, the prompt and the shortcut dock).
import { BUILD_HUD, WALKING_HUD } from '../lib/start-game.mjs';

// E23.11: the walking HUD, the area panel and the cat panel, and the build dock when it is up
const PANELS = [...WALKING_HUD, '#inspect', '#catPanel', ...BUILD_HUD];
const ZOOMS = [['near', 1.6], ['mid', 0.8], ['far', 0.24]];

function rectsOf(PANELS) {
  const out = [];
  for (const sel of PANELS) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (el.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || el.classList.contains('hide')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    // #toasts is a full-width column: measure its children instead
    if (sel === '#toasts') {
      for (const c of el.children) {
        const cr = c.getBoundingClientRect();
        if (cr.width > 2) out.push({ sel: '#toasts>*', l: cr.left, t: cr.top, r: cr.right, b: cr.bottom });
      }
      continue;
    }
    out.push({ sel, l: r.left, t: r.top, r: r.right, b: r.bottom });
  }
  return out;
}

/** A check: at near, mid and far zoom, no HUD part overlaps another or runs off screen. */
const noOverlap = (size) => async (t) => {
  const { width: w, height: h } = t.page.viewportSize();
  for (const [zname, zoom] of ZOOMS) {
    await t.run((zoom) => {
      const g = window.solarbloom;
      g.camera.glide(8, 0, 8, zoom);
      for (let i = 0; i < 300; i++) g.camera.update(0.05);
    }, zoom);
    await t.settle(300); // the HUD follows the camera on the next frames
    const rects = await t.run(rectsOf, PANELS);
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        // on a phone a machine card fills the width, so toasts show over it on purpose (hud.css, 2 Dec 2026)
        if (size === 'phone' && [a.sel, b.sel].includes('#toasts>*') && [a.sel, b.sel].includes('#inspect')) continue;
        const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        t.expect(!(ox > 2 && oy > 2), `${zname}: ${a.sel} overlaps ${b.sel} (${Math.round(ox)}x${Math.round(oy)} px)`);
      }
    for (const a of rects) t.expect(!(a.l < -1 || a.t < -1 || a.r > w + 1 || a.b > h + 1), `${zname}: ${a.sel} runs off screen`);
    await t.shot(`${size}-${zname}`);
  }
};

export default {
  topic: 'hud-overlap',
  about: 'With the busiest HUD (objective, area panel, toast), nothing overlaps on phone or desktop at any zoom.',
  areas: ['ui', 'hud', 'camera'],
  setup: async (t) => {
    await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      s.state.progression.coreActivated = true;
      s.areas.clear('park', true);
      // E23.1.1: areas open through gates now; clear what the gates allow (nextGoal is undefined past a closed gate)
      let last = 'park';
      for (let i = 0; i < 6; i++) {
        const id = s.areas.nextGoal();
        if (!id) break;
        s.areas.clear(id, true);
        last = id;
      }
      // a busy HUD: an area panel and a toast
      g.hud.toast('✨ A busy moment<small>Checking nothing overlaps.</small>', 'gold', 30);
      // the next goal's landmark, or the last woken area's when every open area is awake
      const lm = s.areas.landmark(s.areas.nextGoal() ?? last);
      if (lm) g.select?.(lm.id);
    });
    await t.settle(500);
  },
  checks: {
    'on a desktop nothing in the HUD overlaps, at near, mid and far zoom': noOverlap('desktop'),
    'on a phone nothing in the HUD overlaps, at near, mid and far zoom': { viewport: { width: 390, height: 844 }, run: noOverlap('phone') },
  },
};
