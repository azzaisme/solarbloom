// E23.1.1 (#365): a garden from an earlier version starts fresh, calmly (was tests/e2e/fresh-start.e2e.mjs).
// Old saves sit in the slots: slot 1 with an old header (the title marks it "Earlier version" and offers Start fresh),
// slot 2 with a current header over an old save. Every way into a fresh garden from the title asks the day question,
// like any new garden; started with no title (?slot=2), the game says so in one gentle line instead. Every way ends in
// a new Old City game, with no errors on the console.
//
// Each check seeds the slots itself (on a blank page of the same origin), so it never leans on another check.

// A minimal save from the classic idle game (v7) and its pre-E23 header.
const OLD_SAVE = JSON.stringify({ version: 7, seed: 42, rules: 'classic', time: 900, layers: [], machines: [], resources: { energy: '120', water: '40', biomass: '5e9' } });
const OLD_HEAD = JSON.stringify({ name: 'Garden 1', played: 900, step: 'The fountain is awake', region: 'The park', rules: 'classic', savedAt: 1 });
// a current header over that old save
const SNEAKY_HEAD = JSON.stringify({ name: 'Garden 2', played: 60, step: 'The fountain is dry', region: 'The park', version: 8, savedAt: 2 });

export default {
  topic: 'fresh-start',
  about: 'A garden saved by an earlier version starts fresh, with the day question or one calm note.',
  areas: ['title', 'save'],
  start: 'none',
  setup: async (t) => {
    // a blank page on the game's origin, to seed localStorage before each start
    await t.page.route('**/__blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>blank</title>' }));
    // every toast the page shows, as it appears (a toast lives a few seconds), and every console error
    await t.page.addInitScript(() => {
      window.__toasts = [];
      new MutationObserver((ms) => {
        for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.parentElement?.id === 'toasts') window.__toasts.push(n.textContent);
      }).observe(document, { childList: true, subtree: true });
    });
    t.state.console = [];
    t.page.on('console', (m) => m.type() === 'error' && t.state.console.push(m.text()));
  },
  checks: {
    'the title marks an earlier version garden and offers only Start fresh': async (t) => {
      await seed(t, { slot2: false });
      await toSlots(t);
      const card = await t.run(() => document.querySelector('#tLoad1').closest('.t-slot').textContent);
      t.expect(/Earlier version/.test(card) && /starts fresh/.test(card) && /Start fresh/.test(card), `slot 1 should say it is from an earlier version and offer Start fresh ("${flat(card)}")`);
      t.expect(!(await t.page.$('#tRename1')), 'an old garden should not offer Rename (only Start fresh or Delete)');
      await t.shot('title');
    },
    'Start fresh asks the day question and changes nothing until it is answered': async (t) => {
      await seed(t, { slot2: false });
      await toSlots(t);
      await t.page.click('#tLoad1');
      const q = await question(t);
      t.expect(/How should the days go/.test(q.text) && q.alt, `Start fresh should ask the day question ("${q.text}")`);
      t.expect(await t.run(() => !!localStorage.getItem('solarbloom.save.1')), 'the old save should still be there while the question is open');
      await t.shot('start-fresh-question');
    },
    'Start fresh ends in a new Old City game with no note in the game': async (t) => {
      await seed(t, { slot2: false });
      await toSlots(t);
      await t.page.click('#tLoad1');
      await question(t);
      await answer(t);
      await newGame(t, { note: false, name: 'start-fresh-game' });
    },
    "Load on an old save under a current header asks the day question and says why": async (t) => {
      await seed(t, { slot2: true });
      await toSlots(t);
      await t.page.click('#tLoad2');
      const q = await question(t);
      t.expect(/How should the days go/.test(q.text) && q.alt, `Load should ask the day question ("${q.text}")`);
      t.expect(/earlier version/.test(q.all) && /new one starts here/.test(q.all), `the question should say the garden is from an earlier version ("${flat(q.all)}")`);
      t.expect(await t.run(() => !!localStorage.getItem('solarbloom.save.2')), 'the old save should still be there while the question is open');
      await t.shot('load-question');
    },
    'Load on an old save under a current header ends in a new Old City game with no note in the game': async (t) => {
      await seed(t, { slot2: true });
      await toSlots(t);
      await t.page.click('#tLoad2');
      await question(t);
      await answer(t);
      await newGame(t, { note: false, name: 'load-game' });
    },
    'started from the URL, an old save starts fresh with one calm note': async (t) => {
      await seed(t, { slot2: true });
      // no title: the game starts slot 2 straight away, finds the earlier version's save and says so once
      await t.page.goto(`${t.base}/?slot=2`, { waitUntil: 'domcontentloaded' });
      await newGame(t, { note: true, name: 'url-game' });
    },
  },
};

const flat = (s) => s.trim().replace(/\s+/g, ' ');

/** Clears the page's storage and puts the old saves in their slots (slot 2 only when asked). */
async function seed(t, { slot2 }) {
  await t.page.goto(`${t.base}/__blank`);
  await t.run(
    ([s, h1, h2, slot2]) => {
      sessionStorage.clear();
      localStorage.clear();
      localStorage.setItem('solarbloom.save.1', s);
      localStorage.setItem('solarbloom.save.1.head', h1);
      if (slot2) {
        localStorage.setItem('solarbloom.save.2', s);
        localStorage.setItem('solarbloom.save.2.head', h2);
      }
    },
    [OLD_SAVE, OLD_HEAD, SNEAKY_HEAD, slot2],
  );
  t.state.console.length = 0;
}

/** The title, as a player meets it: press a key, Play, the slot cards. */
async function toSlots(t) {
  await t.page.goto(`${t.base}/?title=1&intro=0`);
  await t.page.waitForSelector('#tPress', { timeout: 60_000 });
  await t.page.keyboard.press('Space');
  await t.page.waitForSelector('#tPlay');
  await t.page.click('#tPlay');
  await t.page.waitForSelector('#tLoad1');
}

/** The day question once it shows: its words, the words round it, and whether "follow my clock" is offered. */
async function question(t) {
  await t.page.waitForSelector('#tConfirmText', { timeout: 30_000 });
  return t.run(() => ({
    text: document.querySelector('#tConfirmText').textContent,
    all: document.querySelector('#tConfirmText').parentElement.textContent,
    alt: !!document.querySelector('#tAlt'),
  }));
}

/** Takes the game's own day. */
async function answer(t) {
  // the game starts in the same page (no navigation): a short wait covers a build that does navigate
  await Promise.all([t.page.waitForNavigation({ timeout: 3_000 }).catch(() => {}), t.page.click('#tYes')]);
}

/** The game that follows is a new Old City game, with (or without) the one "Starting fresh" note, and no errors. */
async function newGame(t, { note, name }) {
  await t.page.waitForFunction(() => window.solarbloom?.bot && document.querySelector('#loading')?.classList.contains('gone'), null, { timeout: 120_000 });
  // the opening notes come 0.4 s after the fade (Game.shown): wait for the note, or long enough that one would show
  if (note) await t.page.waitForFunction(() => window.__toasts.some((s) => /Starting fresh/.test(s)), null, { timeout: 10_000 }).catch(() => {});
  else await t.settle(1500);
  const st = await t.run(() => {
    const s = window.solarbloom.sim.state;
    return { version: s.version, time: s.time, oldCity: !!s.salvage && !('rules' in s), toasts: window.__toasts };
  });
  t.expect(st.oldCity && st.version === 8 && st.time < 60, `a new Old City game (version ${st.version}, ${st.time.toFixed(1)} s in)`);
  const notes = st.toasts.filter((s) => /Starting fresh/.test(s));
  if (note) t.expect(notes.length === 1 && /earlier version/.test(notes[0]), `one calm note should say it starts fresh ("${st.toasts.join(' | ')}")`);
  else t.expect(notes.length === 0, `no note in the game (the title already said it) ("${st.toasts.join(' | ')}")`);
  t.expect(t.state.console.length === 0, `no console errors (${t.state.console.join(' / ')})`);
  await t.shot(name);
}
