// #984: sound for the story, in the real game. A page read at its post is read aloud in the maker's voice, with the
// page on screen, and the Journal's Listen button reads it again; a Keeper's line plays that Keeper's own voice sound;
// a big scene asks the score for its piece and gives it back; a skip stops his voice at once. The last check records
// each Keeper's four sounds and the five stings to docs/audio/captures/story/ (webm) for listening.
import { mkdirSync, writeFileSync } from 'node:fs';

const CAPTURES = 'docs/audio/captures/story';
/** Pylon's second page stands on its post here (data/oldcity REGIONS mastRow.pages); Bloombot reads it from the south. */
const POST = { id: 'p-mastRow-2', x: 3, z: -10, voice: 'V10' };
const NEAR_PYLON = { x: 10.5, z: -1.8 };
const KEEPERS = ['pylon', 'tally', 'tide', 'moss', 'sluice', 'tock', 'gable', 'fern', 'vega', 'atlas'];
const MOODS = ['hello', 'pleased', 'thinking', 'sleepy'];
const STINGS = ['page', 'wake', 'friends', 'wonder', 'hush'];

const sound = (t) => t.run(() => window.solarbloom.sfx.debug());
const journal = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const b = document.querySelector('#bp-listen');
    return { open: g.hud.backpack.isOpen, page: g.hud.backpack.pageShown ?? null, button: b?.textContent?.trim() ?? null, prose: document.querySelector('#bpDetail .bp-prose')?.textContent ?? '' };
  });
const scene = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const el = document.querySelector('#scene');
    const v = g.story.runner.view;
    return { id: g.story.runner.scene?.id ?? null, playing: g.story.playing, kind: v.kind, speaker: v.speaker ?? null, text: el?.querySelector('.sc-text')?.getAttribute('aria-label') ?? '' };
  });

/** Records the game's final output (after the limiter) while `play` runs, and writes it as a webm. */
async function capture(t, file, play) {
  await t.run(() => {
    const s = window.solarbloom.sfx.director.captureStream();
    const rec = new MediaRecorder(s, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 96000 });
    window.__storyChunks = [];
    rec.ondataavailable = (e) => window.__storyChunks.push(e.data);
    rec.start(250);
    window.__storyRec = rec;
  });
  await play();
  const b64 = await t.run(async () => {
    await new Promise((r) => {
      window.__storyRec.onstop = r;
      window.__storyRec.stop();
    });
    const buf = new Uint8Array(await new Blob(window.__storyChunks, { type: 'audio/webm' }).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  });
  mkdirSync(CAPTURES, { recursive: true });
  writeFileSync(`${CAPTURES}/${file}.webm`, Buffer.from(b64, 'base64'));
  return (b64.length * 0.75) / 1024;
}

/** Each of these Keepers' four sounds, one after another, to keeper-<name>.webm. */
async function recordKeepers(t, keepers) {
  for (const k of keepers) {
    const kb = await capture(t, `keeper-${k}`, async () => {
      await t.settle(300);
      for (const m of MOODS) {
        const ok = await t.run(([k, m]) => window.solarbloom.sfx.keeperVoice(k, m), [k, m]);
        t.expect(ok, `${k} ${m} should play`);
        await t.settle(2500);
      }
    });
    t.log(`${CAPTURES}/keeper-${k}.webm (${kb.toFixed(0)} KB): hello, pleased, thinking, sleepy`);
  }
}

export default {
  topic: 'story-sound',
  about: "The story's sound: the maker reads a found page aloud, each Keeper has its own voice sound, scenes take a piece of the score, and a skip stops the voice.",
  areas: ['story', 'audio'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: false },
  setup: async (t) => {
    await t.run(() => {
      const s = window.solarbloom.sim;
      s.state.salvage.tier = 1;
      if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
      s.areas.clear('park', true);
      s.gates.open('g-mastRow', true);
      s.areas.clear('mastRow', true); // Mast Row in view: its page posts can be read
    });
    // sound starts with the first press, as it does for a player
    await t.page.mouse.click(640, 400);
    await t.page.waitForFunction(() => window.solarbloom.sfx.debug().state === 'running', null, { polling: 250, timeout: 30_000 });
    await t.settle(500);
  },
  checks: {
    'a page read at its post opens in the Journal and the maker reads it aloud; the score steps back under him': async (t) => {
      const before = await sound(t);
      t.expect(before.maker.started.length === 0 && !before.maker.reading, `nothing should have been read yet (${JSON.stringify(before.maker)})`);
      await t.run((p) => {
        const g = window.solarbloom;
        g.bot.teleport('g', p.x + 0.5, p.z + 1.5);
        g.bot.faceToward(p.x + 0.5, p.z + 0.5);
      }, POST);
      await t.settle(700);
      const at = await t.run((p) => window.solarbloom.sim.journal.pageAt(p.x, p.z) ?? null, POST);
      t.expect(at === POST.id, `the post should hold the page (${at})`);
      // Interact on the post in front of Bloombot (what the key runs once the post is the thing faced)
      await t.run((p) => window.solarbloom.oc.interact({ x: p.x, z: p.z }, undefined), POST);
      await t.page.waitForFunction((id) => window.solarbloom.hud.backpack.pageShown === id, POST.id, { timeout: 10_000 }).catch(() => {});
      const j = await journal(t);
      t.expect(j.page === POST.id, `reading the post should open the Journal at the page (${JSON.stringify(j)})`);
      t.expect(/^Pylon, the Keeper who looks after this street/.test(j.prose), `the page should show the words he says (${j.prose.slice(0, 60)})`);
      await t.page.waitForFunction((v) => window.solarbloom.sfx.debug().maker.started.includes(v), POST.voice, { polling: 100, timeout: 15_000 }).catch(() => {});
      const s = await sound(t);
      t.expect(s.maker.reading === POST.voice && s.maker.started.at(-1) === POST.voice, `the maker should be reading ${POST.voice} (${JSON.stringify(s.maker)})`);
      t.expect(s.maker.under, 'the score and the world should step back while he reads');
      t.expect(s.sting === 'page', `a found page should get its small sting (${s.sting})`);
      // he is heard: the output carries his voice (a dead world's wind alone sits far lower)
      await t.settle(2500);
      let peak = -120;
      for (let i = 0; i < 12; i++) {
        peak = Math.max(peak, (await sound(t)).out.peak);
        await t.settle(150);
      }
      t.expect(peak > -25, `his voice should be heard in the output (peak ${peak.toFixed(1)} dBFS)`);
      t.log(`reading ${POST.voice}: output peak ${peak.toFixed(1)} dBFS`);
      t.expect((await journal(t)).button === 'Stop', `the page's button should say Stop while he reads (${(await journal(t)).button})`);
      await t.shot('story-sound-1-page-read-aloud');
    },
    'Stop stops him, Listen reads the page again from the Journal, and closing the Journal stops him': async (t) => {
      await t.page.click('#bp-listen');
      await t.settle(300);
      let s = await sound(t);
      t.expect(!s.maker.reading && !s.maker.under, `Stop should stop his voice and bring the score back (${JSON.stringify(s.maker)})`);
      t.expect((await journal(t)).button === 'Listen', 'the button should say Listen again');
      const n = s.maker.started.length;
      await t.page.click('#bp-listen');
      await t.page.waitForFunction((n) => window.solarbloom.sfx.debug().maker.started.length > n, n, { polling: 100, timeout: 15_000 }).catch(() => {});
      s = await sound(t);
      t.expect(s.maker.reading === POST.voice && s.maker.started.length === n + 1, `Listen should read the page again, once (${JSON.stringify(s.maker)})`);
      // another page chosen: he stops (and that page, not found yet, has nothing to hear)
      await t.page.keyboard.press('Escape');
      await t.settle(400);
      s = await sound(t);
      t.expect(!(await journal(t)).open, 'Escape should close the Journal');
      t.expect(!s.maker.reading && !s.maker.under, `closing the Journal should stop his voice (${JSON.stringify(s.maker)})`);
    },
    "a Keeper's line plays that Keeper's own voice sound, once per line, and waking them plays the wake sting": async (t) => {
      await t.run((near) => {
        const g = window.solarbloom;
        const s = g.sim;
        g.story.memory.restore(undefined);
        s.state.salvage.keepers.pylon = { step: 'asleep', pulsed: true };
        s.inventory.add('scrap', 10);
        g.bot.teleport('g', near.x, near.z);
        g.bot.faceToward(10.5, -3.5);
      }, NEAR_PYLON);
      await t.settle(600);
      await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 20_000 }).catch(() => {});
      await t.settle(300);
      const v = await scene(t);
      t.expect(v.id === 'meet-pylon' && v.kind === 'line' && v.speaker === 'pylon', `Pylon's meeting should be on its first line (${JSON.stringify(v)})`);
      const s1 = await sound(t);
      t.expect(s1.keeperVoice?.keeper === 'pylon', `Pylon's line should play Pylon's voice sound (${JSON.stringify(s1.keeperVoice)})`);
      t.expect(s1.sting === 'wake', `waking a Keeper should play the wake sting (${s1.sting})`);
      t.expect(!s1.maker.reading, 'the maker should not be reading over a Keeper');
      t.log(`"${v.text.slice(0, 50)}…" → ${s1.keeperVoice?.keeper} ${s1.keeperVoice?.mood}`);
      // the same line still showing: the sound does not play again
      await t.settle(900);
      const s1b = await sound(t);
      t.expect(s1b.keeperVoice.at === s1.keeperVoice.at, 'a line should play its sound once, not again while it shows');
      // on through the scene: every new Keeper line plays the sound anew, Bloombot's own beats never do
      let lines = 1;
      let last = { text: v.text, at: s1.keeperVoice.at };
      for (let i = 0; i < 40 && lines < 3; i++) {
        const n = await scene(t);
        if (!n.playing) break;
        if (n.kind === 'reply') {
          await t.settle(600);
          await t.page.keyboard.press('Enter');
        } else await t.page.keyboard.press('KeyE');
        await t.settle(350);
        const now = await scene(t);
        const snd = await sound(t);
        if (now.kind === 'line' && now.speaker === 'pylon' && now.text !== last.text) {
          // (a long line's next page is the same line: its sound has played)
          const samePagedLine = snd.keeperVoice.at === last.at;
          if (!samePagedLine) {
            lines++;
            t.expect(snd.keeperVoice.keeper === 'pylon' && snd.keeperVoice.at > last.at, `each of Pylon's lines should play Pylon's sound (${JSON.stringify(snd.keeperVoice)})`);
          }
          last = { text: now.text, at: snd.keeperVoice.at };
        } else if (now.kind === 'act') t.expect(snd.keeperVoice.at === last.at, "Bloombot's beat should not play a Keeper's sound");
      }
      t.expect(lines >= 2, `more than one of Pylon's lines should have been heard (${lines})`);
      await t.shot('story-sound-2-keeper-line');
      await t.page.keyboard.press('Escape');
      await t.settle(600);
      t.expect(!(await scene(t)).playing, 'Skip should end the scene');
    },
    "a big scene takes its piece of the score and gives it back; a skip stops the maker's voice mid-line": async (t) => {
      // Pylon's parting words in their bubble give way first (a scene waits for a Keeper to finish talking)
      await t.run(() => window.solarbloom.oc.bubble.hush());
      const gate = () => t.run(() => window.solarbloom.story.blocker(window.solarbloom.story.runner.def('water-returns')) ?? null);
      for (let i = 0; i < 40 && (await gate()); i++) await t.settle(500);
      const ok = await t.run(() => window.solarbloom.story.runner.replay('water-returns', {}, { anywhere: true }));
      t.expect(ok, `the scene "Water returns" should replay (held back by: ${await gate()})`);
      await t.page.waitForFunction(() => window.solarbloom.story.playing && window.solarbloom.sfx.debug().scenePiece, null, { polling: 100, timeout: 15_000 }).catch(() => {});
      let s = await sound(t);
      t.expect(/Tournier/.test(s.scenePiece ?? ''), `the scene should ask the score for its harp piece (${s.scenePiece}; music: ${s.music})`);
      t.expect(s.sting === 'wonder', `the scene should open with its sting (${s.sting})`);
      // on to his tag (V31), read aloud
      for (let i = 0; i < 30; i++) {
        const n = await scene(t);
        if (!n.playing || (n.kind === 'line' && n.speaker === 'maker')) break;
        await t.page.keyboard.press('KeyE');
        await t.settle(350);
      }
      const v = await scene(t);
      t.expect(v.speaker === 'maker' && /^You did it, little one/.test(v.text), `the scene should reach his tag, its words on screen (${JSON.stringify(v)})`);
      // a scene's lines are read by the runner's voice (#980's Narration); the Journal's player stays quiet, so he is heard once
      const said = () => t.run(() => window.solarbloom.narration.state() ?? null);
      await t.page.waitForFunction(() => window.solarbloom.narration.state()?.id === 'V31', null, { polling: 100, timeout: 15_000 }).catch(() => {});
      const n31 = await said();
      s = await sound(t);
      t.expect(n31?.id === 'V31', `he should be reading his tag, V31 (${JSON.stringify(n31)})`);
      t.expect(!s.maker.reading, `the Journal's voice should not read it as well (${JSON.stringify(s.maker)})`);
      t.expect((await t.run(() => window.solarbloom.narration.log.filter((l) => l.id === 'V31').length)) === 1, 'V31 should start once');
      await t.settle(1200);
      const later = await said();
      t.expect(later?.id === 'V31' && later.at > (n31?.at ?? 0), `his tag should be playing on (${JSON.stringify(later)})`);
      await t.shot('story-sound-3-his-tag-read-aloud');
      await t.page.keyboard.press('Escape');
      await t.settle(500);
      s = await sound(t);
      t.expect(!(await scene(t)).playing, 'Skip should end the scene');
      t.expect(!(await said()) && !s.maker.reading && !s.maker.under, `a skip should stop his voice at once (${JSON.stringify({ narration: await said(), maker: s.maker })})`);
      t.expect(!s.scenePiece, `the score should be the world's again after the scene (${s.scenePiece})`);
    },
    'for listening: the first five Keepers\' four sounds are recorded': (t) => recordKeepers(t, KEEPERS.slice(0, 5)),
    'for listening: the other five Keepers\' four sounds are recorded': (t) => recordKeepers(t, KEEPERS.slice(5)),
    'for listening: the five stings are recorded': async (t) => {
      const kb = await capture(t, 'stings', async () => {
        await t.settle(300);
        for (const s of STINGS) {
          await t.run((s) => window.solarbloom.sfx.sting(s), s);
          await t.settle(4500);
        }
      });
      t.log(`${CAPTURES}/stings.webm (${kb.toFixed(0)} KB): ${STINGS.join(', ')}`);
    },
  },
};
