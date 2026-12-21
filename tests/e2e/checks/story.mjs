// E23.9 (#363): the story in the real game (was tests/e2e/story.e2e.mjs): his journal pages, the Keepers who wander,
// come home, take gifts, become friends, tend their patch and sit on a bench beside bloombot, and the Great Bloom at
// the end. Keepers walk and tend in sim time, so the checks run it with t.step rather than waiting for it.
//
// The old script's "ending" scene waited for a `sim.ending` that the game never had (it was always skipped). The
// checks below prove what the Great Bloom does today (MainlandSystem, JournalSystem): the causeway's broken middle
// rises and his last page goes into the Journal.

const HOME = { x: 10.5, z: -3.5 }; // where Pylon sleeps (data/oldcity: x 10, z -4)

export default {
  topic: 'story',
  about: "The maker's story: his journal pages, the Keepers who become friends, and the Great Bloom.",
  areas: ['story', 'oldcity'],
  checks: {
    // #975: his first page stands on its post at the foot of the jetty, and is handed over as bloombot steps off the
    // jetty (topic first-page): read already here, so its post offers it again
    'facing his first page, the prompt says Read the page': async (t) => {
      await standAtFirstPage(t);
      const p = await promptSays(t, /Read the page/);
      t.expect(/Read the page/.test(p), `facing the post, the prompt should say "Read the page" (${p})`);
      await t.shot('journal-1-post');
    },
    'Interact on his first page opens the Journal at it': async (t) => {
      await standAtFirstPage(t);
      await promptSays(t, /Read the page/);
      await t.page.keyboard.press('KeyE');
      await t.page.waitForFunction(() => /Start with the park/.test(document.querySelector('#bpDetail')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
      const text = await t.run(() => document.querySelector('#bpDetail')?.textContent ?? '');
      t.expect(/Start with the park/.test(text), 'Interact should open the Journal at "Start with the park"');
      await t.shot('journal-2-open');
      await closeBackpack(t);
    },
    // the Journal used to open on page 1 whatever was read: its first page took the focus, and the focus chose it
    'a later page read from its post opens the Journal at that page': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        g.sim.journal.read('p-park-1');
        g.sim.journal.read('p-park-2');
        // #982: their scenes over (topic story-main), so the pages open in the Journal
        for (const id of ['first-page', 'the-drawing']) {
          g.story.memory.markPlayed(id);
          g.story.memory.dequeue(id);
        }
        g.hud.backpack.openPage('p-park-2');
      });
      await t.page.waitForFunction(() => /A drawing of you/.test(document.querySelector('#bpDetail')?.textContent ?? ''), null, { timeout: 5_000 }).catch(() => {});
      const shown = await t.run(() => ({
        detail: document.querySelector('#bpDetail')?.textContent ?? '',
        focus: document.activeElement?.getAttribute('data-page'),
      }));
      t.expect(/A drawing of you/.test(shown.detail) && shown.focus === 'p-park-2', `the Journal opened at "${shown.detail.slice(0, 40)}", focus on ${shown.focus}`);
      await closeBackpack(t);
    },
    'a woken Keeper wanders from where it sleeps': async (t) => {
      await mastRow(t);
      await t.run(() => (window.solarbloom.sim.state.salvage.keepers.pylon = { step: 'request2' }));
      const away = await wanderOff(t);
      t.expect(away > 0.4, `a woken Keeper should wander from where it sleeps (${away.toFixed(2)} tiles away)`);
      await t.shot('keepers-1-wandering');
    },
    'with bloombot near, a woken Keeper walks home': async (t) => {
      await mastRow(t);
      await t.run(() => (window.solarbloom.sim.state.salvage.keepers.pylon = { step: 'request2' }));
      await wanderOff(t);
      await stand(t, 10.5, -2.6, Math.PI);
      for (let i = 0; i < 60 && (await poseFromHome(t)) >= 0.3; i++) await t.step(0.5);
      // and the drawn Keeper is there too
      await t.page.waitForFunction(({ x, z }) => {
        const p = window.solarbloom.keepers?.headWorld?.('pylon');
        return p && Math.hypot(p.x - x, p.z - z) < 0.3;
      }, HOME, { timeout: 10_000 }).catch(() => {});
      const home = await drawnFromHome(t);
      t.expect(home >= 0 && home < 0.3, `with bloombot near, it should walk home (${home.toFixed(2)} tiles from home)`);
    },
    'an old park bench can be found and mended': async (t) => {
      const bench = await mendBench(t);
      t.expect(!!bench, `an old park bench should be found and mended (${JSON.stringify(bench)})`);
    },
    'a Keeper who is not yet a friend does not sit on a bench with bloombot': async (t) => {
      await settled(t);
      const bench = await mendBench(t);
      if (!bench) t.fail('no old park bench to sit on');
      await stand(t, bench.x + 0.5, bench.z + 1.6, Math.PI);
      const alone = await sit(t, bench);
      t.expect(!alone.friend && !alone.beside, `a Keeper who is not yet a friend should not sit (${JSON.stringify(alone)})`);
      await t.settle(1500);
      await t.shot('bench-1-alone');
      await getUp(t);
    },
    'a settled Keeper is offered a gift': async (t) => {
      await settled(t);
      await stand(t, 10.5, -2.6, Math.PI);
      const p = await promptSays(t, /Give a gift to Pylon/);
      t.expect(/Give a gift to Pylon/.test(p), `the prompt should offer a gift (${p})`);
      await t.shot('keepers-2-settled');
    },
    'three gifts a game day apart make a friend, and the friend beat plays': async (t) => {
      await settled(t);
      await stand(t, 10.5, -2.6, Math.PI);
      for (let i = 0; i < 3; i++) {
        if (i) await t.run(() => (window.solarbloom.sim.state.time += 48 * 60)); // a game day on
        const pr = await promptSays(t, /Give a gift to Pylon/);
        t.expect(/Give a gift to Pylon/.test(pr), `gift ${i + 1}: the prompt should offer it (${pr})`);
        const before = await t.run(() => window.solarbloom.sim.keepers.hearts('pylon'));
        await t.page.keyboard.press('KeyE');
        await t.page.waitForFunction((n) => window.solarbloom.sim.keepers.hearts('pylon') > n, before, { timeout: 5_000 }).catch(() => {});
        if (i === 0) await t.shot('keepers-3-thanks');
      }
      const earned = await t.run(() => ({ hearts: window.solarbloom.sim.keepers.hearts('pylon'), friend: window.solarbloom.sim.keepers.isFriend('pylon') }));
      t.expect(earned.friend && earned.hearts === 3, `three gifts should make Pylon a friend (${JSON.stringify(earned)})`);
      await t.page.waitForFunction(() => /listen/.test(document.querySelector('.oc-bubble')?.textContent ?? ''), null, { timeout: 5_000 }).catch(() => {});
      const bubble = await t.run(() => document.querySelector('.oc-bubble')?.textContent ?? '');
      t.expect(/listen/.test(bubble), `the friend beat should play (${bubble.slice(0, 80)})`);
      await t.shot('keepers-4-friend');
      // the Friends list in the backpack
      await t.run(() => window.solarbloom.hud.backpack.open('collection'));
      await t.settle(300);
      await t.shot('keepers-8-friends-list');
      await closeBackpack(t);
    },
    'a friend tends a tile of its patch: it leans in, and the tile blooms a step once done': async (t) => {
      await friend(t);
      await closeBackpack(t);
      await stand(t, 12.5, -0.6, Math.PI);
      const target = await t.run(() => window.solarbloom.sim.keepers.startTending('pylon'));
      if (!target) t.fail('a friend should set off to tend a tile');
      const bloom0 = await bloomAt(t, target);
      // bloombot a couple of tiles off, looking at the tile, so the camera frames the Keeper at work
      await stand(t, target.x + 0.5, target.z + 2.2, Math.PI);
      await t.page.waitForFunction(() => ['walk', 'tend'].includes(window.solarbloom.sim.keepers.pose('pylon').doing), null, { timeout: 10_000 });
      await t.shot('keepers-5-walking-to-tend');
      // it walks there (sim time, in short steps so the work itself isn't skipped)
      for (let i = 0; i < 200 && (await doing(t)) !== 'tend'; i++) await t.step(0.25);
      t.expect((await doing(t)) === 'tend', `it should reach the tile and start work (doing ${await doing(t)})`);
      // frame the Keeper at work, up close
      await t.run(([x, z]) => {
        const c = window.solarbloom.camera;
        c.glide(x + 0.5, 0, z + 1.2, c.maxZoom);
        for (let i = 0; i < 300; i++) c.update(0.05);
      }, [target.x, target.z]);
      await t.page.waitForFunction(() => window.solarbloom.keepers.views.get('pylon').body.getLocalEulerAngles().x > 10, null, { timeout: 10_000, polling: 'raf' }).catch(() => {});
      const lean = await t.run(() => window.solarbloom.keepers.views.get('pylon').body.getLocalEulerAngles().x);
      t.expect(lean > 10, `tending, it should lean in over the tile (${lean.toFixed(0)}°)`);
      const mid = await t.run(([x, z]) => {
        const k = window.solarbloom.sim.keepers;
        return { bloom: window.solarbloom.sim.grid.get('g', x, z).bloom, tending: !!k.tendingAt('pylon'), there: k.at(x, z)?.id ?? null, home: k.at(10, -4)?.id ?? null };
      }, [target.x, target.z]);
      if (mid.tending) {
        await t.shot('keepers-6-tending');
        t.expect(mid.bloom === bloom0, `the tile should not bloom before it is tended (${bloom0} → ${mid.bloom})`);
        // it is talked to where it is working, not where it sleeps
        t.expect(mid.there === 'pylon' && mid.home === null, `Interact should find it on the tile it is tending (${JSON.stringify(mid)})`);
      } else t.expect(false, 'it finished the tile before it could be looked at mid-work');
      for (let i = 0; i < 60 && (await t.run(() => !!window.solarbloom.sim.keepers.tendingAt('pylon'))); i++) await t.step(0.5);
      await t.settle(300);
      await t.shot('keepers-7-tended');
      const bloom1 = await bloomAt(t, target);
      t.expect(bloom1 === bloom0 + 1, `once tended, the tile should be a bloom step on (${bloom0} → ${bloom1})`);
    },
    'a Keeper who is a friend sits beside bloombot on a bench': async (t) => {
      await friend(t);
      await closeBackpack(t);
      const bench = await mendBench(t);
      if (!bench) t.fail('no old park bench to sit on');
      await stand(t, bench.x + 0.5, bench.z + 1.6, Math.PI);
      const together = await sit(t, bench);
      t.expect(together.beside === 'pylon', `Pylon, a friend, should sit beside bloombot (${JSON.stringify(together)})`);
      // frame the bench up close
      await t.run(([x, z]) => {
        const c = window.solarbloom.camera;
        c.glide(x + 0.5, 0, z + 0.5, c.maxZoom * 0.8);
        for (let i = 0; i < 300; i++) c.update(0.05);
      }, [bench.x, bench.z]);
      await t.settle(2500); // it walks over to sit
      await t.shot('bench-2-with-a-friend');
      await getUp(t);
    },
    "a trading Keeper's panel offers a gift as a choice, and opening it gives nothing away": async (t) => {
      await tallyPanel(t);
      const panel = await t.run(() => document.querySelector('[data-act="gift"]')?.textContent ?? '');
      t.expect(/Give Tally 1 Glass/.test(panel), `Tally's panel should offer the gift as a choice (${panel})`);
      const now = await tally(t);
      t.expect(now.glass === 5 && now.hearts === 0, `opening the panel should give nothing away (${JSON.stringify(now)})`);
      await t.shot('keepers-9-tally-choice');
      await t.run(() => window.solarbloom.oc.panel.close());
    },
    "choosing a trading Keeper's gift gives one Glass, and her first gift back is five Copper": async (t) => {
      await tallyPanel(t);
      const before = await tally(t);
      await t.page.click('[data-act="gift"]');
      await t.page.waitForFunction(() => window.solarbloom.sim.keepers.hearts('tally') > 0, null, { timeout: 5_000 }).catch(() => {});
      const after = await tally(t);
      t.expect(after.glass === before.glass - 1 && after.hearts === 1, `choosing the gift should give one Glass (${JSON.stringify(before)} → ${JSON.stringify(after)})`);
      t.expect(after.copper === before.copper + 5, `Tally's first gift back should be five Copper (${before.copper} → ${after.copper})`);
      await t.run(() => window.solarbloom.oc.panel.close());
    },
    'the Great Bloom raises the broken causeway out of the sea': async (t) => {
      const before = await t.run(() => window.solarbloom.sim.grid.get('g', 125, 7)?.blocked);
      await greatBloom(t);
      const after = await t.run(() => {
        const g = window.solarbloom;
        return { opened: g.sim.mainland.opened, blocked: g.sim.grid.get('g', 125, 7)?.blocked };
      });
      t.expect(before === true, `before the Great Bloom the causeway's middle should be under the sea (blocked ${before})`);
      t.expect(after.opened && after.blocked === false, `the Great Bloom should raise it (${JSON.stringify(after)})`);
    },
    // The old script had bloombot walk out along the risen causeway. The island release keeps the mainland for a
    // later update (data/mainland MAINLAND.open false): bloombot turns back at the causeway ("More coming soon").
    'in the island release bloombot cannot walk out onto the risen causeway yet': async (t) => {
      await greatBloom(t);
      const on = await t.run(() => ({ deck: !!window.solarbloom.bot.walker.walkable('g', 125, 7), end: !!window.solarbloom.bot.walker.walkable('g', 105, 7) }));
      t.expect(!on.deck && !on.end, `the causeway should not be walkable while the mainland waits (${JSON.stringify(on)})`);
    },
    'the Great Bloom puts his last page in the Journal': async (t) => {
      await greatBloom(t);
      t.expect(await t.run(() => window.solarbloom.sim.journal.found('p-bloom')), 'his last page should be kept in the Journal');
      // the Journal, as a player opens it, and his last page chosen in its list
      await t.run(() => window.solarbloom.hud.backpack.open('journal'));
      await t.page.waitForSelector('#bpBody [data-page="p-bloom"]', { timeout: 5_000 });
      const listed = await t.run(() => document.querySelector('#bpBody [data-page="p-bloom"]').textContent);
      t.expect(/His last page/.test(listed) && !(await t.run(() => document.querySelector('#bpBody [data-page="p-bloom"]').classList.contains('unseen'))), `the list should show his last page as found (${listed})`);
      await t.page.click('#bpBody [data-page="p-bloom"]');
      await t.page.waitForFunction(() => /His last page/.test(document.querySelector('#bpDetail')?.textContent ?? ''), null, { timeout: 5_000 }).catch(() => {});
      const text = await t.run(() => document.querySelector('#bpDetail')?.textContent ?? '');
      t.expect(/His last page/.test(text), `the Journal should show his last page (${text.slice(0, 80)})`);
      await t.shot('ending-6-last-page');
      await closeBackpack(t);
    },
  },
};

/** Teleports bloombot and waits for the ground there to load and a few frames to draw it. */
async function stand(t, x, z, facing) {
  await t.run(([x, z, f]) => {
    const g = window.solarbloom;
    g.bot.teleport('g', x, z);
    g.bot.pose.facing = f;
  }, [x, z, facing]);
  await t.page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('gone'), null, { timeout: 30_000 });
  await frames(t, 10);
}

/** Bloombot on the sand just north of his first page's post (6, 44), facing it, the page already read. */
async function standAtFirstPage(t) {
  // read at the jetty already, and its scene (#982, topic story-main) over: a page read again opens the Journal
  await t.run(() => {
    const g = window.solarbloom;
    g.sim.journal.read('p-park-1');
    g.story.runner.skip();
    g.story.memory.markPlayed('first-page');
    g.story.memory.dequeue('first-page');
  });
  await closeBackpack(t);
  await stand(t, 6.5, 43.4, 0);
}

/** Waits `n` drawn frames. */
const frames = (t, n) => t.run((n) => new Promise((r) => (function f(k) { k ? requestAnimationFrame(() => f(k - 1)) : r(); })(n)), n);

const PROMPT = '#prompt, .prompt, [class*=prompt]';
/** The prompt's words once they match `re` (or what it says after 10 s). */
async function promptSays(t, re) {
  const said = await t.page
    .waitForFunction(([sel, src]) => {
      const s = document.querySelector(sel)?.textContent ?? '';
      return new RegExp(src).test(s) && s.trim();
    }, [PROMPT, re.source], { timeout: 10_000 })
    .then((h) => h.jsonValue())
    .catch(() => undefined);
  return said ?? t.run((sel) => document.querySelector(sel)?.textContent?.trim() ?? '', PROMPT);
}

/** Bloombot gets up from a bench and is back on its feet (no prompt shows while it sits). */
async function getUp(t) {
  await t.run(() => window.solarbloom.resting.stand?.());
  await t.page.waitForFunction(() => !window.solarbloom.resting?.active, null, { timeout: 10_000 }).catch(() => {});
}

const closeBackpack = (t) => t.run(() => window.solarbloom.hud.backpack?.isOpen && window.solarbloom.hud.backpack.close());

/**
 * #981: the Keepers' own scenes (meeting, patch, landmark, friends) counted as played. These checks set a Keeper's
 * step straight to settled or a friend, which would start that scene, and a scene holds the HUD back and catches every
 * click until it is read (a player reads it first: the topics story-keepers-* play them). Safe to call again.
 */
const keeperScenesPlayed = (t) =>
  t.run(() => {
    const st = window.solarbloom.story;
    for (const sc of st.runner.all())
      if (/^(meet|patch|landmark|friends)-/.test(sc.id)) {
        st.memory.markPlayed(sc.id);
        st.memory.dequeue(sc.id);
      }
  });

/** Mast Row open, its patch round Pylon restored (Pylon's step is left to the check). Safe to call again. */
async function mastRow(t) {
  await keeperScenesPlayed(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    const sv = s.state.salvage;
    if (sv.tier < 1) sv.tier = 1;
    if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
    s.areas.clear('park', true);
    // free: the hedge now asks for the fountain awake and a Prune charge first (GateSystem.problem); that is not what
    // these checks are about
    s.gates.open('g-mastRow', true);
    for (let z = -12; z <= -1; z++)
      for (let x = 4; x <= 16; x++) {
        const tile = s.grid.get('g', x, z);
        if (tile && !tile.blocked && !tile.occupantId && tile.ground !== 'restored') s.restoration.complete(tile, 'pulse');
      }
  });
}

/** Pylon settled (its landmark done), with copper to give. Leaves its hearts alone if it is already settled. */
async function settled(t) {
  await mastRow(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    if (s.keepers.step('pylon') !== 'settled') {
      s.state.salvage.keepers.pylon = { step: 'landmark' };
      s.keepers.settle('pylon');
      // its settling words, said by this setup, are not what these checks are about: while the Keeper Bloombot faces
      // is talking, the Interact prompt steps aside (testing's 7fe6c6a1), so they go before Bloombot stands there
      window.solarbloom.oc.bubble.hush();
    }
    if (s.inventory.count('copper') < 3) s.inventory.add('copper', 6);
  });
}

/** Pylon a friend: three gifts handed over a game day apart (through the sim; the gift check does it by the key). */
async function friend(t) {
  await settled(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    for (let i = 0; i < 3 && !s.keepers.isFriend('pylon'); i++) {
      s.keepers.interact('pylon');
      s.state.time += 48 * 60;
    }
  });
  if (!(await t.run(() => window.solarbloom.sim.keepers.isFriend('pylon')))) t.fail('Pylon could not be made a friend');
}

/** Bloombot far off; sim time runs until Pylon has stepped off. How far its drawn head is from home. */
async function wanderOff(t) {
  await stand(t, 14.5, -14.5, 0);
  for (let i = 0; i < 60 && (await poseFromHome(t)) <= 0.4; i++) await t.step(0.5);
  await t.page.waitForFunction(({ x, z }) => {
    const p = window.solarbloom.keepers?.headWorld?.('pylon');
    return p && Math.hypot(p.x - x, p.z - z) > 0.4;
  }, HOME, { timeout: 10_000 }).catch(() => {});
  return drawnFromHome(t);
}
const poseFromHome = (t) => t.run(({ x, z }) => {
  const p = window.solarbloom.sim.keepers.pose('pylon');
  return Math.hypot(p.x - x, p.z - z);
}, HOME);
const drawnFromHome = (t) => t.run(({ x, z }) => {
  const p = window.solarbloom.keepers?.headWorld?.('pylon');
  return p ? Math.hypot(p.x - x, p.z - z) : -1;
}, HOME);
const doing = (t) => t.run(() => window.solarbloom.sim.keepers.pose('pylon').doing);
const bloomAt = (t, c) => t.run(([x, z]) => window.solarbloom.sim.grid.get('g', x, z).bloom, [c.x, c.z]);

/** The last old bench in the park (out in the open, south of the pergola), mended. Undefined if there is none. */
async function mendBench(t) {
  await mastRow(t);
  return t.run(() => {
    const s = window.solarbloom.sim;
    let found;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) if (s.rest.benchAt(x, z)) found = { x, z };
    if (!found) return undefined;
    s.inventory.add('scrap', 10);
    s.rest.mend(s.rest.benchAt(found.x, found.z));
    return found;
  });
}

/** Bloombot sits on the bench: who came to sit beside it. */
const sit = (t, bench) =>
  t.run(([x, z]) => {
    const g = window.solarbloom;
    g.resting.sitBench(g.sim.rest.benchAt(x, z));
    return { friend: g.resting.friend ?? null, beside: g.keepers.beside?.id ?? null };
  }, [bench.x, bench.z]);

/** Tally settled at the Old Market with glass to give, bloombot facing her and her trade panel open. */
async function tallyPanel(t) {
  await mastRow(t);
  await t.run(() => {
    const s = window.solarbloom.sim;
    s.gates.open('g-oldMarket', true);
    if (s.keepers.step('tally') !== 'settled') {
      s.state.salvage.keepers.tally = { step: 'landmark' };
      s.landmarks.reward('trade');
      s.keepers.settle('tally');
      window.solarbloom.oc.bubble.hush(); // (as in settled: her settling words would keep the prompt aside)
    }
    const n = s.inventory.count('glass');
    if (n < 5) s.inventory.add('glass', 5 - n);
  });
  await stand(t, 19.5, 11.4, Math.PI);
  // a newly opened region builds over a few frames: wait for its Keeper to be what Interact faces
  const p = await promptSays(t, /Trade with Tally/);
  t.expect(/Trade with Tally/.test(p), `facing Tally, the prompt should say Trade (${p})`);
  await t.page.keyboard.press('KeyE');
  await t.page.waitForSelector('[data-act="gift"]', { timeout: 10_000 }).catch(() => {});
}
const tally = (t) =>
  t.run(() => {
    const s = window.solarbloom.sim;
    return { glass: s.inventory.count('glass'), copper: s.inventory.count('copper') + s.inventory.stored('copper'), hearts: s.keepers.hearts('tally') };
  });

/**
 * The end of the game: every region open and its landmark awake, tier 4 reached, then the last delivery (tier 5, the
 * Great Bloom). Shots of the causeway before and after. Safe to call again (it runs once per game).
 */
async function greatBloom(t) {
  if (await t.run(() => window.solarbloom.sim.state.salvage.tier >= 5)) return;
  await keeperScenesPlayed(t);
  await t.run(() => {
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    sv.tier = 4;
    for (const a of ['prune', 'hover', 'climb', 'glide']) if (!sv.abilities.includes(a)) sv.abilities.push(a);
    s.areas.clear('park', true);
    for (const r of ['mastRow', 'oldMarket', 'saltwind', 'elderGrove', 'cistern', 'clockPlaza', 'terraces', 'glasshouse', 'observatory', 'spireHeights']) {
      s.gates.openRegion(r);
      s.areas.clear(r, true);
    }
    // the backstreets on the way to the east shore, explored
    for (const id of ['bs_5_0', 'bs_6_0', 'bs_5_-1', 'bs_6_-1', 'bs_5_1', 'bs_6_1']) {
      s.gates.openRegion(id);
      s.areas.clear(id, true);
    }
    g.updateCityBounds();
  });
  // before: the causeway lies broken under the sea (a vista over it, as a lookout shows one)
  await stand(t, 103.5, 7.5, Math.PI / 2);
  await vistaShot(t, 'ending-1-causeway-broken');
  // the last delivery
  await stand(t, 8.5, 12.5, Math.PI);
  await t.run(() => {
    const s = window.solarbloom.sim;
    // (the Great Bloom's story scene, #982, has its own topic, story-bloom: here the causeway and the page are as after it)
    window.solarbloom.story.memory.markPlayed('great-bloom');
    s.state.salvage.tier = 5;
    s.bus.emit('fountain.tier', { tier: 5 });
  });
  await frames(t, 10);
  await t.shot('ending-2-great-bloom');
  await t.run(() => window.solarbloom.skipCinematic?.());
  await stand(t, 103.5, 7.5, Math.PI / 2);
  await vistaShot(t, 'ending-5-causeway-up');
}

/** A short vista over the causeway's middle, a shot once the camera is there, and back to bloombot. */
async function vistaShot(t, name) {
  await t.run(() => window.solarbloom.vista(124, 7.5, 30, () => {}));
  await t.settle(2500); // the camera flies out
  await t.shot(name);
  await t.run(() => window.solarbloom.skipCinematic?.());
  await frames(t, 10);
}
