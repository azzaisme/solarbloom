// E24 "A clear path" (#605–#608), played in a real game at 1280 × 720 and 100% interface size (its twin,
// clear-path-deck, runs the same checks on the Deck at 150%): the goal card (the goal, what it brings, every part
// counted from the start, the next step and Show me where), the guide's first line and the waymark's spot on the first
// pile, Show me where laying a trail, a barricade's plain refusal, the park's count while greening, the park part done
// (its line and the glinting piles), the rubble as the goal once the fountain wakes, a Keeper's request under the
// fountain goal, where to rest when running low (#613), and the card clear of the minimap at every fountain step (#620).
// Each piece is also checked to sit on screen without covering the prompt or each other.
//
// The first checks read a new game as it starts, so they come first; every later check sets up the stage it needs.
import { frames } from '../lib/build.mjs';
import { clearToasts } from '../lib/bot.mjs';

/** The clear-path checks at one screen size and interface size. */
export function clearPath({ topic, about, viewport, query = '', pct }) {
  // a count on the card as drawn: "3 of 12", or at 150% the short "3/12" (owner, 19 Dec 2026: the counts are short at
  // 150% so the card keeps to its corner on the Deck)
  const of = (have, need) => (pct === 150 ? `${have}/${need}` : `${have} of ${need}`);
  return {
    topic,
    about,
    areas: ['ui', 'hud', 'story'],
    viewport,
    query,
    settings: { uiScale: pct },
    storyPlayed: true,
    setup: async (t) => {
      await t.run((pct) => window.solarbloom.hud.setUiScale(pct), pct);
      await t.page.waitForFunction(() => !!window.solarbloom.hud.guide.lastText, null, { timeout: 30_000 }).catch(() => {});
      await laidOut(t);
    },
    checks: {
      // ── a new game ──
      'the card shows the goal and what it brings': async (t) => {
        const c = await t.run(cardNow);
        t.expect(c.title === 'Wake the fountain' && c.why === 'The fountain waters the whole park. Mend the fountain and the park can grow again.', `"${c.title}" · "${c.why}"`);
      },
      'every part of the goal is counted from the start': async (t) => {
        const c = await t.run(cardNow);
        t.expect(c.parts.length === 3 && c.parts[0].includes(`Scrap ${of(0, 12)}`) && c.parts[1].includes(`Seeds ${of(0, 4)}`) && new RegExp(`^Park ${of('\\d+', 30)}$`).test(c.parts[2]), `the parts: ${c.parts.join(' | ')}`);
      },
      'the next step sits under the goal, with Show me where': async (t) => {
        const c = await t.run(cardNow);
        t.expect(!!c.next && /Show me where/.test(c.where), `"${c.next}" · "${c.where}"`);
      },
      'the card names the key to press': async (t) => {
        // the owner's test: the card says what to press, with the player's own key (never a {placeholder})
        const c = await t.run(cardNow);
        t.expect(/Hold \S+ to salvage the glowing crate/.test(c.next) && !/[{}]/.test(c.next), `"${c.next}"`);
      },
      "a new game hasn't pulsed yet, so its pulse line is still to come": async (t) => {
        const s = await t.run(() => ({ pulses: window.solarbloom.sim.state.stats.pulses ?? 0, ideas: [...(window.solarbloom.sim.state.progression.ideas ?? [])] }));
        t.expect(s.pulses === 0 && !s.ideas.includes('pulse') && !s.ideas.includes('park'), JSON.stringify(s));
      },
      'only an early release explains the ring': async (t) => {
        t.expect(!await t.run(() => window.solarbloom.hud.guide.lastText), 'No duplicate ring tip before input');
        await t.page.keyboard.press('e');
        await t.page.waitForFunction(() => !!window.solarbloom.hud.guide.lastText, null, { timeout: 16_000 }).catch(() => {});
        const g = await t.run(() => window.solarbloom.hud.guide.lastText);
        t.expect(/^Fill the ring around the button\.$/.test(g ?? ''), `"${g}"`);
      },
      "the waymark's spot is the first pile": async (t) => {
        // #609: the waymark stands on the goal spot (Game.goal, looked up twice a second)
        const a = await t.run(() => {
          const g = window.solarbloom;
          const spot = g.goal && g.goal.cell;
          const pile = g.sim.advisor.nearestPile(['scrap', 'seeds']);
          return { spot, pile: pile && { x: pile.x, z: pile.z, material: pile.material } };
        });
        t.expect(!!a.spot && !!a.pile && a.spot.x === a.pile.x && a.spot.z === a.pile.z, JSON.stringify(a));
      },
      'the card and the guide line sit clear of everything': async (t) => {
        await clear(t, 'the card and the guide line');
        await t.shot('1-new-game');
      },

      // ── Show me where ──
      'Show me where marks the spot and lays a trail to it, the camera staying': async (t) => {
        // (a new game starts beside its first pile, and a trail that starts where it ends counts as walked and fades:
        // step well away from it first)
        await t.run(() => {
          const g = window.solarbloom;
          const [fx, fz] = g.sim.areas.info('park').landmark;
          g.bot.teleport('g', fx + 9.5, fz + 9.5);
          g.trail.clear();
        });
        await frames(t, 5);
        await t.page.keyboard.press('KeyH');
        await t.page.waitForFunction(() => window.solarbloom.trail.showing && window.solarbloom.trail.way?.reached === true, null, { timeout: 5_000 }).catch(() => {});
        const s = await t.run(() => {
          const g = window.solarbloom;
          const way = g.trail.way;
          return { mark: !!g.wayMark, trail: g.trail.showing, points: way?.points?.length ?? 0, reached: way?.reached };
        });
        t.expect(s.mark && s.trail && s.points > 1 && s.reached === true, JSON.stringify(s));
        await t.shot('2-show-me-where');
      },

      // ── a barricade ──
      'a barricade says plainly what to do': async (t) => {
        const { why, gate } = await atBarricade(t);
        t.expect(why === 'A dead hedge blocks the way. Wake the fountain and Bloombot will learn to prune a way through.' && why === gate, `"${why}" (the game's own words: "${gate}")`);
        await t.shot('3-blocked');
      },
      "the barricade's refusal sits clear of everything": async (t) => {
        await atBarricade(t);
        await clear(t, 'the refusal');
      },
      "a guide line showing over the barricade's refusal stays clear of the card": async (t) => {
        // the guide's line rides up above the prompt (src/ui/GuideLine.ts place), and a refusal makes the prompt tall
        await atBarricade(t);
        await t.run(() => window.solarbloom.hud.guide.show('Hold E beside a glinting pile to dig out what the fountain needs.'));
        await clear(t, 'the guide line above the refusal');
        await t.shot('3b-guide-over-refusal');
        await guideGone(t);
      },
      "with a toast beside it too, the guide line still keeps off the card, and shows once there's room": async (t) => {
        // pt-int (4 Dec): the camera's mouse tip, a toast beside the line at 150%, squeezed it to three lines and up
        // into the card. The line moves over into the room on the other side, or waits (its time kept) for room.
        await atBarricade(t);
        await clearToasts(t);
        await t.run(() => {
          const h = window.solarbloom.hud;
          h.toast('Press a mouse button on the world, then move the mouse to turn the camera<small>The pointer comes back by itself when a menu opens, or press Esc. You can change this in Settings.</small>', '', 6);
          h.guide.show('Hold E beside a glinting pile to dig out what the fountain needs.');
        });
        await clear(t, 'the guide line above the refusal, a toast beside it');
        await t.shot('3c-guide-over-refusal-toast');
        // the toast gone: the line shows, still clear of everything, with its time not spent while it waited
        await clearToasts(t);
        await clear(t, 'the guide line once the toast has gone');
        const shown = await t.run(() => !!window.solarbloom.hud.guide.text && !document.querySelector('#guide').classList.contains('wait'));
        t.expect(shown, 'the guide line shows once the toast has gone');
        await guideGone(t);
      },

      // ── greening the park ──
      "greening the park shows the park's count": async (t) => {
        const tally = await green(t);
        t.expect(new RegExp(`^Park ${tally.have} of 30$`).test(tally.text ?? ''), `"${tally.text}" with ${tally.have} greened`);
      },
      'the card counts the park too': async (t) => {
        const tally = await green(t);
        const c = await t.run(cardNow);
        t.expect(c.parts.some((p) => p.includes(`Park ${of(tally.have, 30)}`)),`the card's park line: "${c.parts[2]}", ${tally.have} greened`);
      },
      "the park's count sits clear of everything": async (t) => {
        await green(t);
        await clear(t, 'the count');
        await t.shot('4-park-count');
      },

      // ── the park part done ──
      'the park part done says so, and where to look': async (t) => {
        const done = await parkDone(t);
        const g = await t.run(() => window.solarbloom.hud.guide.lastText);
        t.expect(done && /^The fountain still needs Scrap and Seeds\. Hold .+ by the glinting piles to find them\.$/.test(g ?? ''), `the park part done: ${done}; "${g}"`);
      },
      "piles of what's short glint": async (t) => {
        await parkDone(t);
        const gold = await t.run(() => {
          const g = window.solarbloom;
          const burst = g.vfx.burst.bind(g.vfx);
          let n = 0;
          g.vfx.burst = (p, k, o) => {
            n++;
            return burst(p, k, o);
          };
          g.glintAt = 0;
          g.updatePileGlints();
          g.vfx.burst = burst;
          return n;
        });
        t.expect(gold > 0, `${gold} piles nearby glint`);
      },
      'the park-done line sits clear of everything': async (t) => {
        await parkDone(t);
        await clear(t, 'the line');
        await t.shot('5-park-done');
      },

      // ── the fountain awake ──
      'once the fountain wakes, the rubble is the goal': async (t) => {
        const c = await fountainAwake(t);
        t.expect(c.title === 'Prune through the hedge' && c.why === 'Another robot like Bloombot is asleep on the other side' && /Show me where/.test(c.where), `"${c.title}" · "${c.why}" · "${c.next}"`);
      },
      'Show me where then marks the rubble': async (t) => {
        await fountainAwake(t);
        await t.page.keyboard.press('KeyH');
        await t.page.waitForFunction(() => {
          const w = window.solarbloom.wayMark;
          return !!w && !!window.solarbloom.sim.gates.gateAt(w.x, w.z);
        }, null, { timeout: 5_000 }).catch(() => {});
        const r = await t.run(() => {
          const w = window.solarbloom.wayMark;
          return w ? { gate: !!window.solarbloom.sim.gates.gateAt(w.x, w.z) } : null;
        });
        t.expect(!!r?.gate, `the mark: ${JSON.stringify(r)}`);
      },
      'the card sits clear of everything once the fountain wakes': async (t) => {
        await fountainAwake(t);
        await clear(t, 'the card');
        await t.shot('5b-pry-goal');
      },

      // ── #983: a hedge pruned, no Keeper awake yet ──
      'once a hedge is pruned, the robot past it is the goal, and the card says where': async (t) => {
        const c = await robotAsleep(t);
        t.expect(c.title === 'Wake the robot past the hedge' && c.why === 'Another robot like Bloombot is asleep in Mast Row, past the hedge on the north side of the park' && /Show me where/.test(c.where), `"${c.title}" · "${c.why}" · "${c.next}"`);
      },
      'the robot card sits clear of everything': async (t) => {
        await robotAsleep(t);
        await clear(t, 'the card');
        await t.shot('5c-robot-goal');
      },

      // ── a Keeper's request ──
      'the park-done line goes once the fountain moves on': async (t) => {
        await keeperAsks(t);
        await t.page.waitForFunction(() => !/park alive/.test(window.solarbloom.hud.guide.text ?? ''), null, { timeout: 5_000 }).catch(() => {});
        const g = await t.run(() => window.solarbloom.hud.guide.text);
        t.expect(!/park alive/.test(g ?? ''), `the guide still says "${g ?? ''}"`);
      },
      "a Keeper's request sits under the fountain goal": async (t) => {
        const keeper = await keeperAsks(t);
        const c = await t.run(cardNow);
        t.expect(c.title === 'The pump turns' && !!keeper.pinned && c.next.includes(keeper.pinned), `"${c.title}" · "${c.next}" (the request: "${keeper.pinned}")`);
      },
      "the card with a Keeper's request sits clear of everything": async (t) => {
        await keeperAsks(t);
        await clear(t, 'the card');
        await t.shot('6-keeper-under-goal');
      },

      // ── running low (#613) ──
      'running low says where to rest, under the goal': async (t) => {
        const c = await runningLow(t);
        t.expect(/^Bloombot is running low\. Stand still by the (fountain|house) for a while to charge up\.$/.test(c.next) && c.title === 'The pump turns', `"${c.title}" · "${c.next}"`);
      },
      'at the spot Show me where marks, standing still shows it charging': async (t) => {
        const chip = await restAtMark(t);
        t.expect(chip.at && chip.resting && chip.text === 'Charging up', JSON.stringify(chip));
      },
      'the charging chip sits clear of everything': async (t) => {
        await restAtMark(t);
        await clear(t, 'the charging chip');
        await t.shot('7-charging');
        await t.run(() => window.solarbloom.sim.charge.refillForTest());
      },

      // ── #620: every fountain step ──
      'at every fountain step, charged or low, the card clears the minimap and the charge': async (t) => {
        await everyStep(t, async (label, c) => {
          const bad = (await t.run(layout)).filter((b) => b.startsWith('card'));
          const fit = await t.run(() => ({ card: document.querySelector('#obj').className, map: document.querySelector('#minimap').className }));
          t.expect(!bad.length, `${label}: ${bad.join(', ')} ("${c.title}" · ${c.parts.length} parts · "${c.next}" · ${JSON.stringify(fit)})`);
        });
      },
      'at every fountain step the title fits one line and the card stays narrow': async (t) => {
        // tall over the corner, never wide over the scene
        await everyStep(t, async (label, c, step, low) => {
          const shape = await t.run(() => {
            const h = document.querySelector('#objTitle');
            const lh = parseFloat(getComputedStyle(h).lineHeight);
            const card = document.querySelector('#obj');
            const zoom = card.getBoundingClientRect().width / card.offsetWidth;
            const why = document.querySelector('#objWhy');
            return { lines: Math.round(h.getBoundingClientRect().height / zoom / lh), width: card.offsetWidth, whyCut: why.scrollWidth > why.clientWidth + 1 };
          });
          t.expect(shape.lines === 1 && shape.width <= 380 && !shape.whyCut, `${label}: "${c.title}" ${JSON.stringify(shape)}`);
          if (step === 3 && low) await t.shot('8-step-4-low');
        });
      },
    },
  };
}

export default clearPath({
  topic: 'clear-path',
  about: 'The goal card, the guide line, Show me where and the park count lead a new player along the first goals, clear of the rest of the screen (1280 × 720, 100%).',
  viewport: { width: 1280, height: 720 },
  pct: 100,
});

// ── reading the screen (these run in the page) ────────────────────────────────────────────────────────────────────

/** The new pieces' boxes: on screen, and not covering the prompt, the card, the charge or the dock (nor each other). */
function layout() {
  const box = (sel) => {
    const e = document.querySelector(sel);
    if (!e || e.hidden || e.offsetParent === null) return undefined;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : undefined;
  };
  const hit = (a, b) => a && b && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  const inside = (r) => !r || (r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight);
  const mine = { guide: box('#guide'), tally: box('#tally'), card: box('#obj') };
  // the minimap with its N badge, which stands above the disc (#620: the badge was what hid the card's button)
  const mm = box('#minimap');
  const nb = box('#minimap .mm-n');
  const minimap = mm && nb ? new DOMRect(Math.min(mm.left, nb.left), Math.min(mm.top, nb.top), Math.max(mm.right, nb.right) - Math.min(mm.left, nb.left), Math.max(mm.bottom, nb.bottom) - Math.min(mm.top, nb.top)) : mm;
  const others = { prompt: box('#prompt'), charge: box('#res'), dock: box('#dock'), minimap };
  // where each box is (screen px: left,top to right,bottom), so a failure says what overlaps by how much
  const at = (r) => `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`;
  const bad = [];
  for (const [n, r] of Object.entries(mine)) {
    if (!inside(r)) bad.push(`${n} off screen (${at(r)})`);
    for (const [m, o] of Object.entries(others)) if (hit(r, o)) bad.push(`${n} covers ${m} (${n} ${at(r)}, ${m} ${at(o)})`);
  }
  if (hit(mine.guide, mine.tally)) bad.push(`guide covers tally (guide ${at(mine.guide)}, tally ${at(mine.tally)})`);
  for (const n of ['guide', 'tally']) if (hit(mine[n], mine.card)) bad.push(`a line covers the card (${n}: "${document.querySelector(n === 'guide' ? '#guideText' : '#tallyText')?.textContent}" ${at(mine[n])}, card ${at(mine.card)}, prompt ${others.prompt ? at(others.prompt) : 'none'})`);
  return bad;
}

/** The card as drawn. */
function cardNow() {
  const text = (s) => document.querySelector(s)?.textContent?.trim() ?? '';
  const where = document.querySelector('#objWhere');
  return {
    title: text('#objTitle'),
    why: document.querySelector('#objWhy')?.hidden ? '' : text('#objWhy'),
    parts: [...document.querySelectorAll('#objParts li')].map((l) => l.textContent.trim()),
    next: document.querySelector('#objNextRow')?.hidden ? '' : text('#objNext'),
    where: !!where && !where.hidden ? where.textContent.trim() : '',
  };
}

// ── the stages (each sets up all it needs, so a check can run on its own) ──────────────────────────────────────────

/** A few frames and a short pause, so the HUD has redrawn and laid itself out. */
async function laidOut(t) {
  await frames(t, 4);
  await t.settle(250);
}

/** Expects the card, the lines and the chip to sit on screen clear of everything. */
async function clear(t, what) {
  await laidOut(t);
  const bad = await t.run(layout);
  t.expect(!bad.length, `${what}: ${bad.join(', ')}`);
}

/** The card's advice asked again at once (it is asked at most twice a second). */
const freshAdvice = (t) => t.run(() => (window.solarbloom.hud.objective.adviceAt = -Infinity));

/** Fades the guide's line now, if one shows, and waits until it has gone. */
async function guideGone(t) {
  await t.run(() => window.solarbloom.hud.guide.hide());
  await t.page.waitForFunction(() => window.solarbloom.hud.guide.text === undefined, null, { timeout: 5_000 }).catch(() => {});
}

/** Bloombot facing a dead hedge the first goal hasn't opened yet. Returns the prompt's refusal and the game's own words. */
async function atBarricade(t) {
  const gate = await t.run(() => {
    const g = window.solarbloom;
    const r = g.sim.gates;
    for (let z = -2; z < 30; z++)
      for (let x = -4; x < 30; x++) {
        const gd = r.gateAt(x, z);
        if (!gd || gd.kind !== 'hedge') continue;
        for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          if (!g.bot.walker.walkable('g', x + dx, z + dz) || r.gateAt(x + dx, z + dz)) continue;
          g.bot.teleport('g', x + dx + 0.5, z + dz + 0.5);
          g.bot.pose.facing = Math.atan2(-dx, -dz);
          return r.problem(gd);
        }
      }
    return undefined;
  });
  await t.page.waitForFunction(() => !!document.querySelector('#prompt .pr-why'), null, { timeout: 10_000 }).catch(() => {});
  // the refusal on its own: a guide line left from before (each shows for 9 s, the first from the game's start) has had
  // its moment; the next check puts one back on purpose
  await guideGone(t);
  await laidOut(t);
  const why = await t.run(() => document.querySelector('#prompt .pr-why')?.textContent ?? '');
  return { why, gate };
}

/** Greens up to 14 more park squares with Bloombot by the fountain (keeping the park part short of done). */
async function green(t) {
  const tally = await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const [fx, fz] = s.areas.info('park').landmark;
    g.bot.teleport('g', fx + 0.5, fz + 3.5);
    let n = 0;
    for (const tile of s.areas.tiles('park')) {
      if (n >= 14 || s.fountain.condition().have >= 55) break;
      if (tile.ground === 'restored' || !s.restoration.checkPulse(tile).ok) continue;
      s.restoration.complete(tile, 'pulse', undefined, true);
      n++;
    }
    return { text: g.hud.guide.tallyText, have: s.fountain.condition().have };
  });
  await laidOut(t);
  return tally;
}

/**
 * The park part done with the Scrap and Seeds still short, the earlier ideas as already said and no gap to wait out (the
 * park-done line is next), Bloombot by the nearest pile. Waits for the line. Returns whether the park part is done.
 */
async function parkDone(t) {
  const done = await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    for (const tile of s.areas.tiles('park')) {
      if (s.fountain.condition().done) break;
      if (tile.ground === 'restored' || !s.restoration.checkPulse(tile).ok) continue;
      s.restoration.complete(tile, 'pulse', undefined, true);
    }
    for (const id of ['salvage', 'pulse', 'park', 'fountain']) if (!s.state.progression.ideas.includes(id)) s.state.progression.ideas.push(id);
    g.ideaAt = -Infinity;
    g.ideaCheckAt = 0;
    const pile = s.advisor.nearestPile(['scrap', 'seeds']);
    g.bot.teleport('g', pile.x + 0.5, pile.z + 3.5);
    g.bot.pose.facing = Math.PI;
    return s.fountain.condition().done;
  });
  await t.page.waitForFunction(() => /still needs Scrap/.test(window.solarbloom.hud.guide.lastText ?? ''), null, { timeout: 15_000 }).catch(() => {});
  await laidOut(t);
  return done;
}

/** The fountain awake (its first step done, Bloombot able to prune), nothing pried yet. Returns the card once it moves on. */
async function fountainAwake(t) {
  await parkDone(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    s.state.salvage.tier = 1;
    if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
  });
  await freshAdvice(t);
  await t.page.waitForFunction(() => /^Prune through the hedge/.test(document.querySelector('#objTitle')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
  await laidOut(t);
  return t.run(cardNow);
}

/** #983: the Mast Row's hedge pruned and every Keeper still asleep. Returns the card once it moves on. */
async function robotAsleep(t) {
  await fountainAwake(t);
  await t.run(() => {
    const sv = window.solarbloom.sim.state.salvage;
    if (!sv.opened.includes('g-mastRow')) sv.opened.push('g-mastRow');
    for (const id of Object.keys(sv.keepers)) sv.keepers[id] = { step: 'asleep' };
  });
  await freshAdvice(t);
  await t.page.waitForFunction(() => (document.querySelector('#objTitle')?.textContent ?? '') === 'Wake the robot past the hedge', null, { timeout: 10_000 }).catch(() => {});
  await laidOut(t);
  return t.run(cardNow);
}

/** The Mast Row's hedge opened and its Keeper asking for something. Returns the Keeper and its pinned request. */
async function keeperAsks(t) {
  await fountainAwake(t);
  const keeper = await t.run(() => {
    const s = window.solarbloom.sim;
    const gateId = 'g-mastRow';
    if (!s.state.salvage.opened.includes(gateId)) s.state.salvage.opened.push(gateId);
    // the Mast Row's Keeper, found where it stands (the page can't import the data)
    let id;
    for (let z = -60; z < 10 && !id; z++)
      for (let x = -10; x < 60 && !id; x++) {
        const k = s.keepers.at(x, z);
        if (k && k.region === 'mastRow') id = k.id;
      }
    if (id) s.state.salvage.keepers[id] = { step: 'request1' };
    window.solarbloom.sim.charge.refillForTest();
    return { id, pinned: s.keepers.pinned()?.text ?? null };
  });
  await freshAdvice(t);
  await t.page.waitForFunction(() => (document.querySelector('#objTitle')?.textContent ?? '') === 'The pump turns', null, { timeout: 10_000 }).catch(() => {});
  await laidOut(t);
  return keeper;
}

/** A Keeper asking, Bloombot well away from rest and drained. Returns the card once it says so. */
async function runningLow(t) {
  await keeperAsks(t);
  await t.run(() => {
    const g = window.solarbloom;
    const [fx, fz] = g.sim.areas.info('park').landmark;
    g.bot.teleport('g', fx + 9.5, fz + 9.5);
    g.sim.charge.drainForTest();
  });
  await freshAdvice(t);
  await t.page.waitForFunction(() => /running low/.test(document.querySelector('#objNext')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
  await laidOut(t);
  return t.run(cardNow);
}

/** Running low, Show me where pressed, Bloombot stood still on the spot it marks. Returns the chip. */
async function restAtMark(t) {
  await runningLow(t);
  await t.page.keyboard.press('KeyH');
  await frames(t, 5);
  await t.settle(300);
  const at = await t.run(() => {
    const g = window.solarbloom;
    const w = g.wayMark;
    if (!w) return false;
    g.bot.teleport(w.roofId, w.x + 0.5, w.z + 0.5);
    return true;
  });
  await t.page.waitForFunction(() => /Charging up/.test(window.solarbloom.hud.guide.tallyText ?? ''), null, { timeout: 15_000 }).catch(() => {});
  await laidOut(t);
  return { at, ...(await t.run(() => ({ text: window.solarbloom.hud.guide.tallyText, resting: window.solarbloom.sim.charge.resting }))) };
}

/**
 * Each of the fountain's five steps, charged and running low, with the longest line under the card: calls `fn(label,
 * card, step, low)` once the card is drawn. Leaves the charge full.
 */
async function everyStep(t, fn) {
  for (let step = 0; step < 5; step++)
    for (const low of [false, true]) {
      await t.run(
        ({ step, low }) => {
          const g = window.solarbloom;
          const sv = g.sim.state.salvage;
          sv.tier = step;
          sv.abilities = ['prune', 'hover', 'climb', 'glide'].slice(0, step);
          if (low) g.sim.charge.drainForTest();
          else g.sim.charge.refillForTest();
          g.hud.objective.adviceAt = -Infinity;
        },
        { step, low },
      );
      await frames(t, 4);
      await t.settle(400);
      const c = await t.run(cardNow);
      await fn(`fountain step ${step + 1}${low ? ', running low' : ''}`, c, step, low);
    }
  await t.run(() => window.solarbloom.sim.charge.refillForTest());
}
