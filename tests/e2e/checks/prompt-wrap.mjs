// #590: the Interact prompt when it is refused with a long reason. In a new game (fountain step 0) bloombot faces two
// things that refuse: a barricade that needs Pry ("Hold Pry"), and a sealed region's clouds ("Look at the clouds", with
// the region's longer reason, the prompt the issue was seen on). At 100, 125 and 150% interface size, at 1280 x 720 and
// at the Deck's 1280 x 800 (?gfx=deck): the words stay on one line, the reason wraps under them, and the prompt stays
// on screen and clear of the other walking parts.
import { gameUrl, waitForGame } from '../lib/start-game.mjs';

/** Stands bloombot beside a barricade that needs Pry, facing it, or facing a sealed region's clouds (runs in the page). */
function standAt(scene) {
  const g = window.solarbloom;
  g.pause.clear('blur');
  const s = g.sim;
  const w = g.bot.walker;
  if (scene === 'clouds') {
    // a new game has nothing sealed yet: the park cleared reveals the regions beside it, each sealed behind its gate
    if (!s.areas.sealedAreas().length) s.areas.clear('park', true);
    // every walkable cell and heading whose Interact target is the clouds: the one with the longest reason
    let best;
    const seen = { sealed: s.areas.sealedAreas().length, walkable: 0, sealedAhead: 0, targets: {} };
    for (let x = -60; x <= 70; x++)
      for (let z = -60; z <= 70; z++) {
        if (!w.walkable('g', x, z)) continue;
        seen.walkable++;
        for (const f of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          g.bot.teleport('g', x + 0.5, z + 0.5);
          g.bot.pose.facing = f;
          if (!g.sealedAhead()) continue;
          seen.sealedAhead++;
          const t = g.interactTarget();
          const id = t?.id?.split(':')[0] ?? 'none';
          seen.targets[id] = (seen.targets[id] ?? 0) + 1;
          if (t?.id?.startsWith('seal:') && (!best || t.refused.length > best.why.length)) best = { x, z, f, why: t.refused };
        }
      }
    if (!best) return { none: JSON.stringify(seen) };
    g.bot.teleport('g', best.x + 0.5, best.z + 0.5);
    g.bot.pose.facing = best.f;
    return best;
  }
  for (let r = 2; r < 40; r++)
    for (let x = 8 - r; x <= 8 + r; x++)
      for (let z = 8 - r; z <= 8 + r; z++) {
        if (Math.max(Math.abs(x - 8), Math.abs(z - 8)) !== r) continue;
        const gate = s.gates.gateAt(x, z);
        if (!gate || !s.gates.problem(gate)) continue;
        for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          if (!w.walkable('g', x + dx, z + dz) || s.gates.gateAt(x + dx, z + dz)) continue;
          g.bot.teleport('g', x + dx + 0.5, z + dz + 0.5);
          g.bot.pose.facing = Math.atan2(-dx, -dz);
          return { x, z, why: s.gates.problem(gate) };
        }
      }
  return { none: 'no barricade that refuses within 40 cells of the fountain' };
}

/** The refused prompt's boxes: its words, its reason, and whether it is on screen and clear of the HUD (in the page). */
function measure() {
  const r = (e) => e && e.getBoundingClientRect();
  const text = document.querySelector('#prompt .pr-refused .pr-text');
  const why = document.querySelector('#prompt .pr-refused .pr-why');
  const main = document.querySelector('#prompt .pr-main');
  if (!text || !why || !main) return undefined;
  // the boxes are zoomed with the HUD; the computed line heights aren't
  const zoom = +window.solarbloom.hud.root.style.zoom || 1;
  const lh = (e) => (parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.2) * zoom;
  const t = r(text), y = r(why), p = r(main);
  // the walking parts the prompt must stay clear of
  const hit = ['#obj', '#res', '#minimap', '#dock', '#toasts > *']
    .flatMap((sel) => [...document.querySelectorAll(sel)])
    .filter((e) => e.offsetParent !== null && !e.closest('#prompt'))
    .map((e) => ({ id: e.id || e.className, b: r(e) }))
    .filter(({ b }) => b.width > 0 && b.height > 0 && b.left < p.right && b.right > p.left && b.top < p.bottom && b.bottom > p.top)
    .map((o) => o.id);
  return {
    words: text.textContent,
    lines: +(t.height / lh(text)).toFixed(2),
    under: y.top >= t.bottom - 1,
    whyLines: Math.round(y.height / lh(why)),
    inside: p.left >= 0 && p.right <= innerWidth && p.top >= 0 && p.bottom <= innerHeight,
    hit,
  };
}

/** A check: bloombot faces `scene`, and at each interface size the refused prompt lays out right. */
const lays = (scene, label, deck) => async (t) => {
  const { page, base } = t;
  // the Deck's preset is a URL setting: this check's own game opens with it
  if (deck && !(await t.run(() => /gfx=deck/.test(location.search)))) {
    await page.goto(gameUrl(base, { query: 'gfx=deck' }), { waitUntil: 'domcontentloaded' });
    await waitForGame(page);
  }
  const at = await t.run(standAt, scene);
  if (at.none) t.fail(`bloombot faces nothing that refuses: ${at.none}`);
  for (const pct of [100, 125, 150]) {
    await t.run((pct) => window.solarbloom.hud.setUiScale(pct), pct);
    await page.waitForFunction(() => !!document.querySelector('#prompt .pr-refused .pr-why'), null, { timeout: 10_000 }).catch(() => {});
    await t.settle(300);
    const m = await t.run(measure);
    if (!t.expect(!!m, `${pct}%: the refused prompt does not show its words and its reason`)) continue;
    t.expect(m.lines < 1.5, `${pct}%: "${m.words}" takes ${m.lines} lines`);
    t.expect(m.under, `${pct}%: the reason is not under the words`);
    t.expect(m.inside, `${pct}%: the prompt runs off screen`);
    t.expect(!m.hit.length, `${pct}%: the prompt overlaps ${m.hit.join(', ')}`);
    await t.shot(`${scene}-${label}-${pct}`);
  }
  await t.run(() => window.solarbloom.hud.setUiScale(100));
};

const DECK = { width: 1280, height: 800 };

export default {
  topic: 'prompt-wrap',
  about: 'A refused Interact prompt with a long reason keeps its words on one line, the reason under, on screen and clear.',
  areas: ['ui', 'hud'],
  viewport: { width: 1280, height: 720 },
  checks: {
    "at 1280 x 720 the Pry barricade's refused prompt lays out right at 100, 125 and 150%": lays('prune', '1280x720'),
    "at 1280 x 720 the sealed clouds' refused prompt lays out right at 100, 125 and 150%": lays('clouds', '1280x720'),
    "on the Deck the Pry barricade's refused prompt lays out right at 100, 125 and 150%": { viewport: DECK, run: lays('prune', 'deck', true) },
    "on the Deck the sealed clouds' refused prompt lays out right at 100, 125 and 150%": { viewport: DECK, run: lays('clouds', 'deck', true) },
  },
};
