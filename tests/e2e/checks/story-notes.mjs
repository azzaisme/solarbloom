// #984: the maker's notes in the park (script section 4: V30, V32, V33; V31 is the fountain's tag turned over). Each
// is in his handwriting on the thing it's about: a tag tied to the dry fountain's rim, a note pinned to the workbench,
// a note on the ruined shed's door. Until it's read, the thing's prompt reads it ("Read the note on the workbench");
// the Journal opens at it and he reads it aloud, then the thing works as before. The notes are kept in the Journal
// (under "His notes in the park", with Listen), and in the save.
import { startGame } from '../lib/start-game.mjs';

/** The park's fountain: its 2 × 2 footprint's middle; the tag hangs on the side facing the beach steps (south). */
const FOUNTAIN = { x: 8, z: 8 };

const prompt = (t) => t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
const target = (t) => t.run(() => window.solarbloom.interactTarget()?.id ?? null);
const journal = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const d = g.sfx.debug();
    return {
      open: g.hud.backpack.isOpen,
      shown: g.hud.backpack.pageShown ?? null,
      title: document.querySelector('#bpDetail h3')?.textContent ?? '',
      prose: document.querySelector('#bpDetail .bp-prose')?.textContent ?? '',
      button: document.querySelector('#bp-listen')?.textContent?.trim() ?? null,
      reading: d.maker.reading ?? null,
      started: d.maker.started,
      notes: [...document.querySelectorAll('.bp-notes [data-page]')].map((b) => b.dataset.page),
    };
  });

/** Presses the player's own Interact key. */
async function interact(t) {
  const key = await t.run(() => window.solarbloom.bindings.keys.interact[0]);
  await t.page.keyboard.press(key);
}

/** Closes the Journal (Escape) and waits until it's gone. */
async function closeJournal(t) {
  await t.page.keyboard.press('Escape');
  await t.page.waitForFunction(() => !window.solarbloom.hud.backpack.isOpen, null, { timeout: 5_000 }).catch(() => {});
  await t.settle(400);
}

/**
 * A close look at a note where it hangs, for judging it against his line: Bloombot steps out of the way, the camera
 * comes in on the note from the side it faces, then Bloombot goes back where it stood.
 */
async function closeShot(t, name, { x, z, yaw }) {
  await t.run(([x, z, yaw]) => {
    const g = window.solarbloom;
    g.bot.cancelWalk();
    g.bot.teleport('g', x + 3, z + 3);
    // held as photo mode holds it, on the note, as close as the camera comes
    const was = g.camera.snapshot();
    window.__noteCam = was;
    g.camera.restore({ ...was, target: [x, was.target[1], z], goal: [x, was.target[1], z], yaw, yawGoal: yaw, zoom: was.maxZoom, zoomGoal: was.maxZoom, held: true });
  }, [x, z, yaw]);
  await t.settle(1500);
  await t.shot(name);
  await t.run(() => window.solarbloom.camera.restore({ ...window.__noteCam, held: false }));
}

/**
 * Reads a note at its thing with Interact: the prompt says so first, the Journal opens at the note with his words
 * (the player's key in place of {interact}), he reads it aloud, and the prompt is the thing's own again after.
 */
async function readAt(t, { note, voice, promptWas, words, after, shot }) {
  const p = await prompt(t);
  t.expect(new RegExp(promptWas).test(p) && !/\{/.test(p), `the prompt should read the note first ("${p}")`);
  await t.shot(`${shot}-in-place`);
  await interact(t);
  await t.page.waitForFunction((id) => window.solarbloom.hud.backpack.pageShown === id, `note:${note}`, { timeout: 10_000 }).catch(() => {});
  await t.page.waitForFunction((v) => window.solarbloom.sfx.debug().maker.reading === v, voice, { timeout: 15_000, polling: 100 }).catch(() => {});
  const j = await journal(t);
  t.expect(j.open && j.shown === `note:${note}`, `the Journal should open at the note (${JSON.stringify(j).slice(0, 200)})`);
  t.expect(j.prose.startsWith(words) && !/\{/.test(j.prose), `the note's words should show ("${j.prose.slice(0, 90)}")`);
  t.expect(j.reading === voice, `he should read it aloud, ${voice} (${JSON.stringify(j.started)})`);
  t.expect(await t.run((n) => window.solarbloom.sim.journal.noteFound(n), note), 'the note should be kept');
  await t.settle(800);
  await t.shot(`${shot}-journal`);
  await closeJournal(t);
  t.expect(!(await t.run(() => window.solarbloom.sfx.debug().maker.reading)), 'closing the Journal should stop his voice');
  await t.page.waitForFunction((re) => new RegExp(re).test(document.getElementById('prompt')?.innerText ?? ''), after, { timeout: 5_000 }).catch(() => {});
  const p2 = await prompt(t);
  t.expect(new RegExp(after).test(p2), `read, the prompt should be the thing's own again ("${p2}")`);
}

export default {
  topic: 'story-notes',
  about: "The maker's notes in the park: the fountain's tag, the workbench's note and the shed door's note are read where they hang, read aloud, kept in the Journal and the save.",
  areas: ['story', 'ui', 'save'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: false },
  setup: async (t) => {
    // sound starts with the first press, as it does for a player
    await t.page.mouse.click(640, 400);
    await t.page.waitForFunction(() => window.solarbloom.sfx.debug().state === 'running', null, { polling: 250, timeout: 30_000 });
    await t.settle(500);
  },
  checks: {
    'the dry fountain: its tag is read with Interact (V30), then the fountain answers as before': async (t) => {
      await t.run((f) => {
        const g = window.solarbloom;
        g.bot.cancelWalk();
        // the south side, left of the path's Scrap pile (a pile in front outranks the fountain until there's something to hand in)
        g.bot.teleport('g', f.x - 0.5, f.z + 1.5);
        g.bot.faceToward(f.x - 0.5, f.z);
      }, FOUNTAIN);
      await t.page.waitForFunction(() => (window.solarbloom.interactTarget()?.id ?? '').startsWith('fountain:'), null, { timeout: 10_000 }).catch(() => {});
      await t.settle(1500);
      await readAt(t, {
        note: 'fountain',
        voice: 'V30',
        promptWas: 'Read the tag on the fountain',
        words: "This is the park's fountain, and it's been dry for years.",
        after: '(Bring things to|Look at) the fountain',
        shot: 'note-fountain',
      });
      // its words name the player's own key where the voice says "Stand beside the fountain"
      const words = await t.run(() => document.querySelector('#bpDetail .bp-prose')?.textContent ?? '');
      t.expect(!/\{interact\}/.test(words), 'no {interact} left in the words');
    },

    'the workbench: its note is read with Interact (V32), then the bench is used': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        const b = g.sim.bench.at;
        const f = g.sim.bench.front();
        g.bot.cancelWalk();
        g.bot.teleport('g', f.x + 0.5, f.z + 0.5);
        g.bot.faceToward(b.x + 0.5, b.z + 0.5);
      });
      await t.page.waitForFunction(() => window.solarbloom.interactTarget()?.id === 'craft:bench', null, { timeout: 10_000 }).catch(() => {});
      await t.settle(1500);
      t.expect((await target(t)) === 'craft:bench', `facing the workbench, Interact should act on it (${await target(t)})`);
      await readAt(t, {
        note: 'workbench',
        voice: 'V32',
        promptWas: 'Read the note on the workbench',
        words: 'This is my workbench, for making the things you can',
        after: 'Use the workbench',
        shot: 'note-workbench',
      });
    },

    "the ruined shed: the note on its door is read with Interact (V33), then the shed's own prompt": async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.cancelWalk();
        // the shed's front wall beside its door (the old drone's lamp, by the door itself, answers there while it sleeps)
        g.bot.teleport('g', 3.5, 5.5);
        g.bot.faceToward(3.5, 4);
      });
      await t.page.waitForFunction(() => window.solarbloom.interactTarget()?.id === 'note:shed', null, { timeout: 10_000 }).catch(() => {});
      await t.settle(1500);
      await readAt(t, {
        note: 'shed',
        voice: 'V33',
        promptWas: 'Read the note on the shed door',
        words: 'This is my old shed.',
        after: '(Mend|Look at) the house',
        shot: 'note-shed',
      });
    },

    'for looking: each note close up where it hangs (read, they stay: his things are left as he left them)': async (t) => {
      await closeShot(t, 'note-fountain-close', { x: 7.6, z: 8.8, yaw: 0 });
      await closeShot(t, 'note-workbench-close', { x: 5.6, z: 3.5, yaw: 90 });
      await closeShot(t, 'note-shed-close', { x: 4.6, z: 4.9, yaw: 0 });
    },

    'the Journal keeps the three under "His notes in the park", and Listen reads one again': async (t) => {
      await t.run(() => window.solarbloom.hud.backpack.open('journal'));
      await t.settle(600);
      let j = await journal(t);
      t.expect(JSON.stringify(j.notes) === JSON.stringify(['note:fountain', 'note:workbench', 'note:shed']), `the three notes, in the order they're met (${JSON.stringify(j.notes)})`);
      t.expect(/(\d+) of 23 pages found/.test(await t.run(() => document.querySelector('.bp-help')?.textContent ?? '')), 'the pages are still counted as pages');
      await t.page.click('[data-page="note:workbench"]');
      await t.settle(300);
      j = await journal(t);
      t.expect(j.title.includes('His note on the workbench') && j.button === 'Listen', `the workbench's note, with Listen (${JSON.stringify(j).slice(0, 200)})`);
      const n = j.started.length;
      await t.page.click('#bp-listen');
      await t.page.waitForFunction((n) => window.solarbloom.sfx.debug().maker.started.length > n, n, { timeout: 15_000, polling: 100 }).catch(() => {});
      j = await journal(t);
      t.expect(j.reading === 'V32' && j.button === 'Stop', `Listen should read it again (${JSON.stringify(j).slice(0, 200)})`);
      await t.shot('note-journal-list');
      await closeJournal(t);
    },

    "the bridge page (V24) shows his drawing of the bridge, half done, above his words": async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        g.sim.journal.read('p-glasshouse-2');
        g.hud.backpack.openPage('p-glasshouse-2');
      });
      await t.page.waitForFunction(() => document.querySelector('#bpDetail img.bp-pic')?.complete, null, { timeout: 10_000 }).catch(() => {});
      const pic = await t.run(() => {
        const img = document.querySelector('#bpDetail img.bp-pic');
        return { src: img?.getAttribute('src') ?? '', w: img?.naturalWidth ?? 0, shown: img ? img.getBoundingClientRect().width : 0, words: document.querySelector('#bpDetail .bp-prose')?.textContent ?? '' };
      });
      t.expect(/bridge-half-done/.test(pic.src) && pic.w > 0 && pic.shown > 100, `his drawing should show on the page (${JSON.stringify(pic)})`);
      t.expect(pic.words.startsWith('The little bridge over the glasshouse stream is for the hedgehogs.'), `his words under it ("${pic.words.slice(0, 60)}")`);
      await t.settle(1200);
      await t.shot('bridge-page');
      await closeJournal(t);
    },

    'a reload keeps the notes read': async (t) => {
      await t.run(() => window.solarbloom.save());
      await t.page.waitForFunction(() => !window.solarbloom.saving, null, { timeout: 10_000 }).catch(() => {});
      await t.settle(1500);
      await startGame(t.page, t.base, { fresh: false, keepStorage: true, settings: { hints: false } });
      await t.settle(1000);
      const kept = await t.run(() => {
        const j = window.solarbloom.sim.journal;
        return { fountain: j.noteFound('fountain'), workbench: j.noteFound('workbench'), shed: j.noteFound('shed'), awake: j.noteFound('fountainAwake') };
      });
      t.expect(kept.fountain && kept.workbench && kept.shed && !kept.awake, `the three read, the tag's back not yet (${JSON.stringify(kept)})`);
    },
  },
};
