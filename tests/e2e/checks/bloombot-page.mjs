// #620 (E24) / E25: Bloombot's upgrade path, on the Deck's screen (1280 × 800) at 150% interface size; the layout
// checks also at 1280 × 720 at 100%. The Bloombot tab in the backpack early (nothing learned) and late (every move,
// some upgrade levels), read with the keys; Bloombot itself early and late (a mark per move, a leaf per level of Wider
// pulse, a glowing cell per level of Bigger charge, a pocket per level of Roomier backpack, a bead per knack, and what
// the park grew); the moment when it grows (the first points to the page, later ones don't); and waking Tide, which
// teaches its knack. Converted from bloombot-page.e2e.mjs.
import { clearToasts, until } from '../lib/bot.mjs';
import { readThrough } from '../lib/storyMain.mjs';

/** The two screens the layout is checked on: [width, height, interface size %, label]. */
const SIZES = [
  [1280, 800, 150, 'deck-150'],
  [1280, 720, 100, '1280x720'],
];

export default {
  topic: 'bloombot-page',
  about: "Bloombot's page in the backpack, what Bloombot wears as it grows, and the moments that say it grew.",
  areas: ['bot', 'ui', 'story'],
  query: 'gfx=deck',
  storyPlayed: true,
  setup: async (t) => {
    await t.page.waitForFunction(() => window.solarbloom?.bot?.visuals?.loaded);
    await t.run(() => {
      const g = window.solarbloom;
      g.hud.setUiScale(150);
      // a clear stretch of the park to stand in for the close-ups
      const [fx, fz] = g.sim.areas.info('park').landmark;
      g.bot.teleport('g', fx - 2.5, fz + 4.5);
      // what a new Bloombot has, to put back after a check grows it
      const sv = g.sim.state.salvage;
      g.__young = JSON.stringify({ abilities: sv.abilities, research: sv.research ?? null, keepers: sv.keepers, park: g.sim.state.progression.parkGrowth ?? 0 });
    });
  },
  checks: {
    // ── early: Bloombot as it starts, and its page ──
    'a new Bloombot wears nothing extra': async (t) => {
      await young(t);
      const early = await pieces(t);
      t.expect(early.length === 0, `a new Bloombot wears ${early.join(', ')}`);
      await closeUp(t, 'back');
      await botShots(t, '1-bloombot-early-back');
      await closeUp(t, 'front');
      await botShots(t, '2-bloombot-early-front');
      await t.run(() => window.solarbloom.photo.exit());
    },
    'E in the backpack moves from Items to the Bloombot tab': async (t) => {
      await closeAll(t);
      await t.page.keyboard.press('Tab');
      await until(t, () => window.solarbloom.hud.backpackOpen);
      await t.run(() => window.solarbloom.hud.backpack.show('items', true));
      await t.page.keyboard.press('KeyE');
      await until(t, () => /Bloombot/.test(document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent ?? ''), undefined, 3_000);
      const p = await t.run(pageNow);
      t.expect(/Bloombot/.test(p.tab), `E moved to the "${p.tab}" tab`);
      await closeAll(t);
    },
    // b8e9d169 made the first move Prune (it opens the dead hedges) and its second level the Pry bar
    'a new garden lists four moves, Prune next, and their second levels later': async (t) => {
      await young(t);
      const p = await openPage(t);
      t.expect(p.rows.length === 31 && p.rows[0] === 'Prune · Next' && p.rows.slice(1, 4).every((r) => / · Later$/.test(r)), `${p.rows.length} rows; the moves: ${p.rows.slice(0, 4).join(' | ')}`);
      t.expect(p.rows.slice(4, 8).join(' | ') === 'Pry bar · Later | Hover II · Later | Climb II · Later | Glide II · Later', `#626: their second levels: ${p.rows.slice(4, 8).join(' | ')}`);
      await closeAll(t);
    },
    'a new garden lists three park milestones, the first counting the park': async (t) => {
      await young(t);
      const p = await openPage(t);
      t.expect(/^Spreading pulse · \d+ of 20$/.test(p.rows[8]) && p.rows[9] === 'Steady charge · Later' && p.rows[10] === 'Nimble hands · Later', `#622: ${p.rows.slice(8, 11).join(' | ')}`);
      await closeAll(t);
    },
    "a new garden lists ten knacks, only Tide's next": async (t) => {
      await young(t);
      const p = await openPage(t);
      // #625: one per Keeper; only Tide, on the beach beside the park, can be reached yet
      t.expect(p.rows.slice(11, 21).every((r, i) => (i === 2 ? r === 'Beachcomber · Next' : / · Later$/.test(r))), `#625: ${p.rows.slice(11, 21).join(' | ')}`);
      await closeAll(t);
    },
    'a new garden lists ten upgrades, none started': async (t) => {
      await young(t);
      const p = await openPage(t);
      t.expect(p.rows.length === 31 && p.rows.slice(21).every((r) => / · Level 0 of [235]$/.test(r)), `${p.rows.slice(21).join(' | ')}`);
      await t.shot('3-page-early');
      await closeAll(t);
    },
    "the first move's detail says how to learn it, with Show me where": async (t) => {
      await young(t);
      const p = await openPage(t);
      t.expect(/The fountain teaches this once you bring everything on its list/.test(p.detail) && /Show me where/.test(p.detail), `the first move's detail: "${p.detail}"`);
      await closeAll(t);
    },
    "the detail ends above the footer and its last line can be reached, on the Deck and at 1280 × 720": async (t) => {
      await young(t);
      await eachSize(t, async (label) => {
        await openPage(t);
        // the detail's end is above the footer, or the detail scrolls to it (the wheel, and Show me where at its foot)
        const reach = await t.run(() => {
          const d = document.querySelector('#bpScreen .bb-detail');
          const foot = document.querySelector('#bpScreen .sheet-foot');
          const r = d.getBoundingClientRect();
          const f = foot?.getBoundingClientRect();
          const scrolls = getComputedStyle(d).overflowY === 'auto' && d.scrollHeight > d.clientHeight + 1;
          d.scrollTop = d.scrollHeight;
          const last = d.lastElementChild.getBoundingClientRect();
          return { bottom: Math.round(r.bottom), foot: Math.round(f?.top ?? innerHeight), scrolls, lastBottom: Math.round(last.bottom), detailBottom: Math.round(r.bottom) };
        });
        t.expect(reach.bottom <= reach.foot + 1 && reach.lastBottom <= reach.detailBottom + 1, `${label}: ${JSON.stringify(reach)}`);
        await closeAll(t);
      });
    },

    // ── late: every move, the park's milestones, four knacks, some upgrades ──
    'grown, it wears four move marks, a leaf, three cells and two pockets': async (t) => {
      await grown(t);
      const late = await pieces(t);
      const n = (pre) => late.filter((x) => x.startsWith(pre)).length;
      // #627: a mark for each move, a leaf for each level of Wider pulse, a cell, a pocket
      t.expect(n('grow-marks-') === 4 && n('grow-leaves-') === 1 && n('grow-cells-') === 3 && n('grow-pockets-') === 2, `it wears ${late.join(', ')}`);
      await closeUp(t, 'back');
      await botShots(t, '4-bloombot-late-back');
      await closeUp(t, 'front');
      await botShots(t, '5-bloombot-late-front');
      await t.run(() => window.solarbloom.photo.exit());
    },
    'grown, it wears a bead for each of its four knacks': async (t) => {
      await grown(t);
      const late = await pieces(t);
      t.expect(late.filter((x) => x.startsWith('grow-knacks-')).length === 4, `#625: it wears ${late.join(', ')}`);
    },
    'grown, it wears what the park grew: a bud, a collar and two cuffs': async (t) => {
      await grown(t);
      const late = await pieces(t);
      t.expect(late.includes('grow-bud-tip') && late.includes('grow-collar-ring') && late.filter((x) => x.startsWith('grow-cuffs-')).length === 2, `#622: it wears ${late.join(', ')}`);
    },
    'grown, the page shows every move learned': async (t) => {
      await grown(t);
      const p = await openPage(t);
      t.expect(p.rows.slice(0, 4).every((r) => / · Learned$/.test(r)), `the moves: ${p.rows.slice(0, 4).join(' | ')}`);
      await closeAll(t);
    },
    'grown, the page shows every park milestone grown': async (t) => {
      await grown(t);
      const p = await openPage(t);
      t.expect(p.rows.slice(8, 11).every((r) => / · Grown$/.test(r)), `#622: ${p.rows.slice(8, 11).join(' | ')}`);
      await closeAll(t);
    },
    'grown, the page shows the knacks learned': async (t) => {
      await grown(t);
      const p = await openPage(t);
      t.expect(['Quick charge · Learned', 'Eye for value · Learned', 'Beachcomber · Next', 'Green thumb · Learned'].every((r, i) => p.rows[11 + i] === r) && p.rows[17] === 'Easy rest · Learned', `#625: ${p.rows.slice(11, 21).join(' | ')}`);
      await closeAll(t);
    },
    'grown, the page shows the upgrade levels': async (t) => {
      await grown(t);
      const p = await openPage(t);
      t.expect(p.rows.includes('Bigger charge · Level 3 of 5') && p.rows.includes('Roomier backpack · Level 2 of 5') && p.rows.includes('Wider pulse · Level 1 of 5'), `${p.rows.slice(11).join(' | ')}`);
      await closeAll(t);
    },
    'the upgrade in focus says how to get its next level': async (t) => {
      await grown(t);
      await openPage(t);
      await t.page.focus('#bb-backpack');
      await until(t, () => /Roomier backpack/.test(document.querySelector('#bpScreen .bb-detail')?.textContent ?? ''), undefined, 3_000);
      const p = await t.run(pageNow);
      t.expect(/Roomier backpack/.test(p.detail) && /Go to the workbench beside the house and make level 3 in the Upgrade tab\. You’ll need /.test(p.detail), `the detail: "${p.detail}"`);
      await t.shot('6-page-late');
      await closeAll(t);
    },
    'a learned knack says who taught it': async (t) => {
      await grown(t);
      await openPage(t);
      await t.page.focus('#bb-knack-moss');
      await until(t, () => /Green thumb/.test(document.querySelector('#bpScreen .bb-detail')?.textContent ?? ''), undefined, 3_000);
      const p = await t.run(pageNow);
      t.expect(/Green thumb/.test(p.detail) && /Moss taught Bloombot this when it woke in Elder Grove\./.test(p.detail), `#625: the detail: "${p.detail}"`);
      await closeAll(t);
    },
    'the longest details can be read to their end with the keys, on the Deck and at 1280 × 720': async (t) => {
      await grown(t);
      await eachSize(t, async (label) => {
        await openPage(t);
        // the longest "how" with Show me where, and the longest without (a Keeper not reached yet)
        const longest = await t.run(() => {
          const rows = [...document.querySelectorAll('#bpScreen .bb-row')];
          const best = { where: ['', 0], none: ['', 0] };
          for (const r of rows) {
            r.focus();
            const n = document.querySelector('#bpScreen #bb-how')?.textContent.length ?? 0;
            const k = document.querySelector('#bpScreen #bb-where') ? 'where' : 'none';
            if (n > best[k][1]) best[k] = [r.id, n];
          }
          return [best.where[0], best.none[0]];
        });
        for (const [i, row] of longest.entries()) {
          // Enter on its row steps to the detail's end (Show me where, or its last lines when the detail is too tall
          // to show whole), and that end is in view
          await t.page.focus(`#${row}`);
          await t.page.keyboard.press('Enter');
          await t.settle(300);
          const end = await t.run(() => {
            const d = document.querySelector('#bpScreen .bb-detail').getBoundingClientRect();
            const a = document.activeElement;
            const r = a.getBoundingClientRect();
            return { focus: a.id, top: Math.round(r.top), bottom: Math.round(r.bottom), detailTop: Math.round(d.top), detailBottom: Math.round(d.bottom) };
          });
          const fits = end.focus === 'bb-where' || end.focus === 'bb-how' || end.focus === row; // a row whose detail fits keeps the focus
          t.expect(fits && (end.focus === row || (end.bottom <= end.detailBottom + 1 && end.top >= end.detailTop - 1)), `${label}: #625: the longest detail ${i ? 'without' : 'with'} Show me where (${row}): ${JSON.stringify(end)}`);
          await t.shot(`9-page-longest-${i ? 'no-button' : 'button'}-${label}`);
        }
        await closeAll(t);
      });
    },
    'the next knack says how to wake its Keeper, with Show me where': async (t) => {
      await grown(t);
      await openPage(t);
      await t.page.focus('#bb-knack-tide');
      await until(t, () => /Beachcomber/.test(document.querySelector('#bpScreen .bb-detail')?.textContent ?? ''), undefined, 3_000);
      const p = await t.run(pageNow);
      t.expect(/Beachcomber/.test(p.detail) && /Tide is a robot asleep in Saltwind Beach\. Pulse beside Tide, then bring 5 of anything\./.test(p.detail) && /Show me where/.test(p.detail), `#625: the detail: "${p.detail}"`);
      await closeAll(t);
    },
    'the arrows move the focus between rows': async (t) => {
      await grown(t);
      await openPage(t);
      await t.page.focus('#bb-knack-tide');
      await t.page.keyboard.press('ArrowUp');
      await t.settle(150);
      const p = await t.run(pageNow);
      t.expect(p.focus.startsWith('bb-') && p.focus !== 'bb-knack-tide', `after ArrowUp the focus is on "${p.focus}"`);
      await closeAll(t);
    },
    'Enter on a row steps to Show me where': async (t) => {
      await grown(t);
      await openPage(t);
      await t.page.focus('#bb-backpack');
      await t.page.keyboard.press('Enter');
      await until(t, () => document.activeElement?.id === 'bb-where', undefined, 3_000);
      const p = await t.run(pageNow);
      t.expect(p.focus === 'bb-where', `after Enter the focus is on "${p.focus}"`);
      await closeAll(t);
    },
    'Show me where closes the backpack and marks the house': async (t) => {
      await grown(t);
      await openPage(t);
      await t.run(() => (window.solarbloom.wayMark = undefined));
      await t.page.focus('#bb-backpack');
      await t.page.keyboard.press('Enter');
      await until(t, () => document.activeElement?.id === 'bb-where', undefined, 3_000);
      await t.page.keyboard.press('Enter');
      await until(t, () => !window.solarbloom.hud.backpackOpen && !!window.solarbloom.wayMark, undefined, 5_000);
      const went = await t.run(() => ({ open: window.solarbloom.hud.backpackOpen, mark: window.solarbloom.wayMark }));
      t.expect(!went.open && !!went.mark, `after Show me where: ${JSON.stringify(went)}`);
      await closeAll(t);
    },

    // ── the moment it grows ──
    'the first moment names the upgrade and points to the page': async (t) => {
      await closeAll(t);
      await t.run(() => {
        const ideas = (window.solarbloom.sim.state.progression.ideas ??= []);
        const i = ideas.indexOf('bloombotPage');
        if (i >= 0) ideas.splice(i, 1);
      });
      const first = await say(t, () => window.solarbloom.sim.bus.emit('research.upgraded', { id: 'pulseRadius', level: 2 }), 'level');
      t.expect(/^Bloombot got better: Wider pulse, level 2 of 5/.test(first) && /See what's next on its page in the backpack \(Tab or I\)\./.test(first), `the first moment: "${first}"`);
      await t.shot('7-grew');
      await clearToasts(t);
    },
    'later moments just say what grew': async (t) => {
      await closeAll(t);
      await t.run(() => {
        const ideas = (window.solarbloom.sim.state.progression.ideas ??= []);
        if (!ideas.includes('bloombotPage')) ideas.push('bloombotPage');
      });
      const second = await say(t, () => window.solarbloom.sim.bus.emit('research.upgraded', { id: 'backpack', level: 3 }), 'level');
      t.expect(second === 'Bloombot got better: Roomier backpack, level 3 of 5', `a later moment: "${second}"`);
      await clearToasts(t);
    },
    "the park's moment names what grew and what it does": async (t) => {
      await closeAll(t);
      await t.run(() => {
        const ideas = (window.solarbloom.sim.state.progression.ideas ??= []);
        if (!ideas.includes('bloombotPage')) ideas.push('bloombotPage');
      });
      const park = await say(t, () => window.solarbloom.sim.bus.emit('bloombot.parkGrew', { step: 1, id: 'spill' }), 'park helped');
      t.expect(park === 'The park helped Bloombot grow: Spreading pulseA pulse on dry ground wakes the patch beside it too.', `#622: the park's moment: "${park}"`);
      await t.settle(800); // past its fade in
      await t.shot('8-park-grew');
      await clearToasts(t);
    },

    // ── #625: waking Tide for real ──
    "the knack's moment waits while Tide is talking": async (t) => {
      const w = await wakeTide(t);
      t.expect(!w.under, "#662: the knack's moment showed while Tide was talking");
    },
    'waking Tide teaches its knack, with a moment': async (t) => {
      const w = await wakeTide(t);
      t.expect(w.woke === 'woke' && w.knack === 'Tide taught Bloombot a knack: BeachcomberGlinting piles you have dug fill back up a fifth sooner.', `#625: "${w.woke}", "${w.knack}"`);
    },
    'once Tide has taught it, Bloombot wears a fifth bead': async (t) => {
      const w = await wakeTide(t);
      t.expect(w.beads === 5, `#625: Bloombot wears ${w.beads} beads`);
    },
    'Tide teaches the knack in its own words, then asks for its first request': async (t) => {
      const w = await wakeTide(t);
      t.expect(/^TideThe sea always brings things back\. The piles you dig will fill up again sooner than you think\./.test(w.said), `#625: Tide says "${w.said}"`);
      // the first request is the meeting scene's (#981, the script's scene 15)
      t.expect(w.meeting.some((l) => /^tide: .*New hinges need 10 Copper/i.test(l)), `the meeting should ask for the first request (${w.meeting.map((l) => l.slice(0, 50)).join(' | ')})`);
    },
  },
};

/** The page as drawn: its tab, its rows (name and state), the detail column and what has the focus. */
function pageNow() {
  const tx = (e) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  return {
    tab: document.querySelector('#bpScreen [role=tab][aria-selected=true]')?.textContent?.trim() ?? '',
    rows: [...document.querySelectorAll('#bpScreen .bb-row')].map((r) => `${r.querySelector('.bb-name')?.textContent} · ${r.querySelector('.bb-state')?.textContent}`),
    detail: tx(document.querySelector('#bpScreen .bb-detail')),
    focus: document.activeElement?.id ?? '',
  };
}

/** The growth pieces Bloombot wears now. */
const pieces = (t) => t.run(() => window.solarbloom.bot.visuals.growthPieces.map((p) => p.name));

/** The backpack open on Bloombot's page; returns the page as drawn. */
async function openPage(t) {
  await t.run(() => {
    const h = window.solarbloom.hud;
    h.toggleBackpack(true);
    h.backpack.show('bloombot', true);
  });
  await t.page.waitForSelector('#bpScreen .bb-row', { timeout: 5_000 });
  await t.settle(150);
  return t.run(pageNow);
}

/** The backpack and photo mode closed. */
const closeAll = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    if (g.photo.active) g.photo.exit();
    if (g.hud.backpackOpen) g.hud.toggleBackpack(false);
  });

/** Runs `fn(label)` on each of SIZES (the window and the interface size), then puts the Deck's back. */
async function eachSize(t, fn) {
  try {
    for (const [w, h, pct, label] of SIZES) {
      await t.page.setViewportSize({ width: w, height: h });
      await t.run((pct) => window.solarbloom.hud.setUiScale(pct), pct);
      await t.settle(200);
      await fn(label);
    }
  } finally {
    await t.page.setViewportSize({ width: 1280, height: 800 });
    await t.run(() => window.solarbloom.hud.setUiScale(150));
  }
}

/** Grows Bloombot: every move, all three park milestones (#622), four Keepers' knacks (#625), and upgrade levels. */
async function grown(t) {
  await closeAll(t);
  await t.run(() => {
    const g = window.solarbloom;
    if (g.__grown) return;
    g.__grown = true;
    const s = g.sim;
    const sv = s.state.salvage;
    for (const a of ['prune', 'hover', 'climb', 'glide']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    sv.research ??= { analysed: [], done: [], running: [], levels: {} };
    sv.research.levels ??= {};
    for (const d of ['rb-cells', 'rb-backpack', 'rb-pulse', 'rb-efficiency']) if (!sv.research.done.includes(d)) sv.research.done.push(d);
    Object.assign(sv.research.levels, { chargeCells: 3, backpack: 2, pulseRadius: 1 });
    s.state.progression.parkGrowth = 3;
    // #625: Pylon, Tally, Moss and Gable woken (Tide is woken for real in its own checks)
    for (const k of ['pylon', 'tally', 'moss', 'gable']) if (!sv.keepers[k]) sv.keepers[k] = { step: 'request1' };
  });
  await until(t, () => window.solarbloom.bot.visuals.growthPieces.some((p) => p.name.startsWith('grow-knacks-')), undefined, 5_000);
}

/** Bloombot as it was at the start (nothing learned, nothing grown). */
async function young(t) {
  await closeAll(t);
  await t.run(() => {
    const g = window.solarbloom;
    if (!g.__grown) return;
    g.__grown = false;
    const y = JSON.parse(g.__young);
    const sv = g.sim.state.salvage;
    sv.abilities = y.abilities;
    if (y.research) sv.research = y.research;
    else delete sv.research;
    sv.keepers = y.keepers;
    g.sim.state.progression.parkGrowth = y.park;
  });
  await until(t, () => window.solarbloom.bot.visuals.growthPieces.length === 0, undefined, 5_000);
}

/**
 * A close look at Bloombot: facing south, the camera behind it (back) or in front of it (front). Photo mode, since
 * the play camera stops well short of a close-up; its bar is hidden for the shot, and the caller leaves it after.
 */
async function closeUp(t, side) {
  await t.run((side) => {
    const g = window.solarbloom;
    if (!g.photo.active) g.photo.enter();
    if (!g.photo.clean) g.photo.action('backpack'); // its bar hidden (the backpack key's toggle)
    g.bot.pose.facing = 0;
    g.camera.jumpZoom(g.camera.maxZoom);
    g.camera.turnTo(side === 'back' ? 180 + 30 : 0 + 25, true);
    g.camIdle = 0;
  }, side);
  await t.settle(700);
}

/** A shot of the whole screen, and a close crop around Bloombot so its parts can be judged. */
async function botShots(t, name) {
  const path = await t.shot(name);
  const c = await t.run(() => {
    const g = window.solarbloom;
    const p = g.bot.visuals.root.getPosition().clone();
    p.y += 0.45;
    const s = g.camera.toScreen(p);
    return { x: s.x, y: s.y };
  });
  const vw = t.page.viewportSize();
  const w = 480, h = 480;
  const x = Math.max(0, Math.min(vw.width - w, c.x - w / 2));
  const y = Math.max(0, Math.min(vw.height - h, c.y - h / 2));
  await t.page.screenshot({ path: path.replace(/\.png$/, '-close.png'), clip: { x, y, width: w, height: h }, scale: 'css' });
}

/** Fires a moment with no toast up or waiting, and returns the text of the toast that matches `want` (or ''). */
async function say(t, fire, want) {
  await clearToasts(t);
  await t.run(fire);
  const h = await t.page
    .waitForFunction((want) => [...document.querySelectorAll('#toasts .toast')].find((e) => new RegExp(want).test(e.textContent))?.textContent.trim(), want, { timeout: 8_000 })
    .catch(() => undefined);
  return h ? h.jsonValue() : '';
}

/**
 * Wakes Tide for real (once per game, Bloombot grown with four knacks): pulse it, bring it 5 Scrap, talk to it.
 * Notes whether the knack's moment came while Tide was talking, the moment's words, the beads Bloombot wears after,
 * and Tide's second bubble (the knack in its own words, then its first request).
 */
async function wakeTide(t) {
  if (t.state.tide) return t.state.tide;
  await grown(t);
  await clearToasts(t);
  await t.run(() => {
    const ideas = (window.solarbloom.sim.state.progression.ideas ??= []);
    if (!ideas.includes('bloombotPage')) ideas.push('bloombotPage');
    const g = window.solarbloom;
    g.sim.journal.read('p-park-1'); // #975: his first page already read, so the Journal doesn't open on the beach
    g.bot.teleport('g', 10.5, 17.5);
    g.sim.keepers.pulse('tide');
    g.sim.inventory.add('scrap', 5);
  });
  await t.settle(300);
  const woke = await t.run(() => window.solarbloom.sim.keepers.interact('tide'));
  // #662: while Tide talks, its moment waits, so nothing lands under the bubble (or the meeting scene)
  await t.settle(1500);
  const under = await t.run(() => [...document.querySelectorAll('#toasts .toast')].some((e) => /taught Bloombot/.test(e.textContent)));
  // #976/#981: waking Tide plays its meeting scene in place of the wake bubbles; read on through it as a player does
  // (it asks for the first request), then the knack comes in a bubble of its own
  const meeting = await readThrough(t);
  // Tide's bubbles run on the clock a reader needs (real time)
  await t.page.waitForFunction(() => !document.querySelector('.oc-bubble:not([hidden])'), null, { timeout: 40_000 }).catch(() => {});
  const k = await t.page
    .waitForFunction(() => [...document.querySelectorAll('#toasts .toast')].find((e) => /taught Bloombot/.test(e.textContent))?.textContent.trim(), null, { timeout: 8_000 })
    .catch(() => undefined);
  const knack = k ? await k.jsonValue() : '';
  const beads = await t.run(() => window.solarbloom.bot.visuals.growthPieces.filter((x) => x.name.startsWith('grow-knacks-')).length);
  await t.settle(800);
  await t.shot('10-knack-woke');
  const said = await t.page
    .waitForFunction(() => document.querySelector('.oc-bubble:not([hidden])')?.textContent.includes('The sea always brings things back.') && document.querySelector('.oc-bubble').textContent, undefined, { timeout: 12_000 })
    .then((h) => h.jsonValue())
    .catch(() => t.run(() => document.querySelector('.oc-bubble')?.textContent ?? ''));
  await t.settle(400);
  await t.shot('11-knack-said');
  t.state.tide = { woke, under, knack, beads, said, meeting };
  return t.state.tide;
}
