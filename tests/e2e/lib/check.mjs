// What a check gets (`t`) and how a topic's game is started, for tests/e2e/run.mjs.
//
// A topic file (tests/e2e/checks/<topic>.mjs) looks like this:
//
//   export default {
//     topic: 'area-panel',                       // its name in the list and in `npm run e2e -- <name>`
//     about: 'The area panel opens from an area's label and its landmark.',
//     areas: ['ui', 'areas'],                    // the areas it belongs to (`npm run e2e -- ui` runs every ui topic)
//     start: 'game',                             // 'game' (default): a fresh garden from the URL; 'title': through
//                                                //   the title screens; 'none': `setup` opens the page itself
//     query: 'cursor=1',                         // added to the game's URL
//     settings: { showNumbers: true },           // solarbloom.settings before the game reads them
//     quiet: true,                               // hide toasts (clean shots)
//     intro: true,                               // with start: 'title': the new garden plays its intro (#980)
//     storyPlayed: true,                         // the main story's scenes (#982: the first page, the fountain's
//                                                //   steps, the basin...) count as played, for a topic that stages the
//                                                //   park and isn't about the story
//     viewport: { width: 1280, height: 800 },    // the default
//     mode: 'mainland',                          // a `vite build --mode`; default production
//     setup: async (t) => { ... },               // once per game, before its checks
//     checks: {
//       'opens from the overview label': async (t) => { ... },     // one thing each, named for what it proves
//       'fits on a phone': { viewport: { width: 390, height: 844 }, timeout: 60_000, run: async (t) => { ... } },
//     },
//   };
//
// Each check proves one thing and must pass on its own (`npm run e2e -- --alone <topic>`): it sets up what it needs
// on top of the topic's `setup`, and puts back anything that would change what a later check sees.
import { mkdirSync } from 'node:fs';
import { QUIET_CSS, startGame, startGameFromTitle } from './start-game.mjs';

/** The helpers a check (and a topic's setup) gets. */
export function makeT({ page, base, topic, out, errors, state }) {
  const problems = [];
  const t = {
    page,
    base,
    topic: topic.topic,
    /** Values the topic's setup found, shared by the checks on the same game (setup writes, checks read). */
    state,
    /** What went wrong in this check so far (the check fails if any). */
    problems,
    /** Page errors seen during this check. */
    errors,
    /** Runs `fn(arg)` in the page. */
    run: (fn, arg) => page.evaluate(fn, arg),
    /** Waits `ms` of real time. */
    settle: (ms = 500) => page.waitForTimeout(ms),
    /** Records a failure unless `ok`; returns `ok`. The check carries on, so one run shows every problem. */
    expect(ok, what) {
      if (!ok) problems.push(what);
      return !!ok;
    },
    /** Stops the check here as failed. */
    fail(what) {
      throw new Error(what);
    },
    log: (...a) => console.log('   ', ...a),
    /** A screenshot to docs/review/e2e/<topic>/<name>.png, with any running CSS animations finished first. */
    async shot(name, { still = true, fullPage = false } = {}) {
      mkdirSync(out, { recursive: true });
      if (still) await page.evaluate(() => document.getAnimations().forEach((a) => a.effect?.getComputedTiming?.().iterations !== Infinity && a.finish()));
      const path = `${out}/${name.endsWith('.png') ? name : `${name}.png`}`;
      await page.screenshot({ path, fullPage, timeout: 30_000 });
      return path;
    },
    /**
     * Runs `seconds` of the simulation right now, in its fixed steps (no waiting on frames). Only the simulation:
     * Bloombot's walking, the camera and tweens move with frames, so wait for those with `page.waitForFunction`.
     */
    step: (seconds) => page.evaluate((s) => window.solarbloom.sim.advance(s), seconds),
  };
  return t;
}

/** Opens the topic's game on `page` the way the topic asks, then runs its setup. */
export async function startTopic(page, base, topic, t) {
  const start = topic.start ?? 'game';
  if (start === 'game') await startGame(page, base, { query: topic.query ?? '', settings: topic.settings, fresh: topic.fresh ?? true, slot: topic.slot ?? 1 });
  else if (start === 'title') await startGameFromTitle(page, base, { query: topic.query ?? '', slot: topic.slot ?? 1, clock: topic.clock ?? 'game', intro: !!topic.intro });
  if (topic.quiet && start !== 'none') await page.addStyleTag({ content: QUIET_CSS });
  if (topic.storyPlayed) await mainStoryPlayed(page);
  await topic.setup?.(t);
}

/**
 * The story so far has happened: the maker's first page is read and the main story's scenes (#982,
 * src/data/scenesMain.ts) count as played. A player reads the page stepping off the jetty and meets the scenes in
 * order as the story goes; a topic that teleports Bloombot round a fresh game (onto the sand, beside the basin, into
 * a woken fountain) would otherwise be handed the page or have a scene start mid-check, and the Journal or the
 * scene holds the game. The Keepers' own scenes (meet-, patch-, landmark-, friends-) are left to play.
 */
export async function mainStoryPlayed(page) {
  await page.evaluate(() => {
    const g = window.solarbloom;
    g.sim.journal.read('p-park-1'); // data/journal FIRST_PAGE
    const st = g.story;
    if (!st) return;
    for (const sc of st.runner.all())
      if (!/^(meet|patch|landmark|friends)-/.test(sc.id)) {
        st.memory.markPlayed(sc.id);
        st.memory.dequeue(sc.id);
      }
    if (st.runner.playing && !/^(meet|patch|landmark|friends)-/.test(st.runner.scene.id)) st.runner.skip();
  });
}
