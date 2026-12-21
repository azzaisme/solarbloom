// #977: the story remembers. A reply the player picks in Meeting Pylon is saved, comes back after the game is
// loaded again, and changes what Pylon says later, as a friend. The journal lists the moments that have played, and
// Watch again plays one from anywhere on the island with the saved reply acted out by itself (no choices), changing
// nothing. A garden saved before the story existed loads with the moments it had passed in the journal.
import { readFileSync } from 'node:fs';

const NEAR_PYLON = { x: 10.5, z: -1.8 };
const LISTEN = "Shh, listen, like you did when I woke up! Hear that squeak? There's no cart! It's a starling copying one!";

/** Loads the same garden again (the start URL's new=1 would begin a fresh one) and waits for it. */
async function loadAgain(t) {
  await t.page.goto(t.page.url().replace(/[&?]new=1/, ''), { waitUntil: 'domcontentloaded' });
  await t.page.waitForFunction(() => window.solarbloom?.onScreen && !document.body.classList.contains('loading-on'), null, { timeout: 240_000 });
  await t.run(() => window.solarbloom.pause?.clear?.('blur'));
  await t.settle(800);
}

/** What the scene box shows now. */
const scene = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const el = document.querySelector('#scene');
    return {
      playing: g.story.playing,
      kind: g.story.runner.view.kind,
      text: el?.querySelector('.sc-text')?.getAttribute('aria-label') ?? '',
      replies: el?.querySelectorAll('.sc-reply').length ?? 0,
    };
  });

/** Plays a scene to its end with E, choosing the `pick`th reply (0-based) if choices show. Returns the lines seen. */
async function playThrough(t, pick, label) {
  const seen = [];
  let choices = 0;
  for (let i = 0; i < 60; i++) {
    const n = await scene(t);
    if (!n.playing) break;
    if (n.kind === 'line' && seen.at(-1) !== n.text) seen.push(n.text);
    if (n.kind === 'reply' && n.replies) {
      choices++;
      await t.settle(600); // read the replies first: a press as they appear picks nothing
      for (let k = 0; k < pick; k++) await t.page.keyboard.press('ArrowDown');
      await t.page.keyboard.press('Enter');
    } else await t.page.keyboard.press('KeyE');
    await t.settle(250);
  }
  t.expect(!(await scene(t)).playing, `${label}: the scene should end after its last line`);
  return { seen, choices };
}

export default {
  topic: 'story-saves',
  about: 'Replies saved and remembered after a reload, a friend bringing one up, Watch again from the journal, and an older garden loading with its moments.',
  areas: ['story'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: false },
  setup: async (t) => {
    await t.run(() => {
      const s = window.solarbloom.sim;
      s.state.salvage.tier = 1;
      if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
      s.areas.clear('park', true);
      s.gates.open('g-mastRow', true); // free: the hedge only gives once a third of the park is green
    });
  },
  checks: {
    'a reply is picked, saved, comes back after a reload, and Pylon brings it up later as a friend': async (t) => {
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
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 15_000 }).catch(() => {});
      await t.settle(400);
      // the third reply: Listen to the street
      const first = await playThrough(t, 2, 'Meeting Pylon');
      t.expect(first.choices === 1, `the reply's choices should show once (${first.choices})`);
      t.expect(first.seen.some((l) => /never used to be this quiet/.test(l)), 'Pylon should answer "Listen to the street"');
      await t.run(() => window.solarbloom.saveNow());

      await loadAgain(t);
      const back = await t.run(() => ({ reply: window.solarbloom.sim.storyLog.reply('meet-pylon', 'why'), played: window.solarbloom.sim.storyLog.hasPlayed('meet-pylon'), playing: window.solarbloom.story.playing }));
      t.expect(back.reply === 'listen' && back.played && !back.playing, `after loading again the pick should be there and the scene not play again (${JSON.stringify(back)})`);

      // later, as a friend: talking to Pylon goes round the chatter, and the line about listening is one of them
      const said = await t.run((near) => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.keepers.pylon = { step: 'settled', hearts: 3 };
        g.bot.teleport('g', near.x, near.z);
        const out = [];
        s.bus.on('keeper.said', (e) => e.keeperId === 'pylon' && out.push(...e.lines));
        for (let i = 0; i < 8; i++) s.keepers.interact('pylon');
        return out;
      }, NEAR_PYLON);
      t.expect(said.includes(LISTEN), `as a friend, Pylon should bring up the listening (${JSON.stringify(said)})`);
      t.expect(!said.some((l) => /patting/.test(l) || /asking why/.test(l)), 'and never the replies Bloombot did not give');
      // and it shows in Pylon's bubble on screen
      let bubble = '';
      for (let i = 0; i < 4 && !bubble.includes('starling'); i++) {
        await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
        await t.settle(500);
        bubble = await t.run(() => document.querySelector('.oc-bubble:not([hidden])')?.textContent ?? '');
      }
      t.expect(bubble.includes('starling'), `Pylon's bubble should show the line (${bubble})`);
      await t.shot('story-saves-1-friend-remembers');
    },

    'a quick tap as the replies appear picks nothing; a click on a reply then picks it and saves it': async (t) => {
      await t.run((near) => {
        const g = window.solarbloom;
        const s = g.sim;
        g.oc?.bubble.hush();
        g.story.memory.restore(undefined);
        s.state.salvage.keepers.pylon = { step: 'asleep', pulsed: true };
        s.inventory.add('scrap', 10);
        g.bot.teleport('g', near.x, near.z);
        g.bot.faceToward(10.5, -3.5);
      }, NEAR_PYLON);
      await t.settle(600);
      await t.run(() => window.solarbloom.sim.keepers.interact('pylon'));
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 15_000 }).catch(() => {});
      await t.settle(400);
      // tapping through the lines; the moment the replies come up, one more tap (the second of a double tap)
      const up = t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'reply', null, { timeout: 30_000, polling: 'raf' }).then(() => true, () => false);
      let shown = false;
      up.then((v) => (shown = v));
      for (let i = 0; i < 60 && !shown; i++) {
        await t.page.keyboard.press('Space');
        await Promise.race([up, t.settle(300)]);
      }
      t.expect(await up, 'the replies should come up');
      await t.page.keyboard.press('Space');
      const tapped = await t.run(() => {
        const g = window.solarbloom;
        return { kind: g.story.runner.view.kind, age: g.story.runner.now?.t ?? -1, reply: g.sim.storyLog.reply('meet-pylon', 'why') ?? null };
      });
      t.expect(tapped.age >= 0 && tapped.age < 0.5, `the tap should land as the replies appear (${tapped.age.toFixed(2)} s in)`);
      t.expect(tapped.kind === 'reply' && tapped.reply === null, `a tap as the replies appear should leave them up and save nothing (${JSON.stringify(tapped)})`);
      const box = await t.run(() => document.querySelectorAll('#scene:not([hidden]) .sc-reply').length);
      t.expect(box === 3, `the three replies should still be on screen (${box})`);
      await t.shot('story-saves-1b-replies-after-quick-tap');
      // the player reads them and clicks "Listen to the street": that pick is saved at once
      await t.page.click('#scene .sc-reply[data-i="2"]');
      await t.settle(200);
      const picked = await t.run(() => window.solarbloom.sim.storyLog.reply('meet-pylon', 'why'));
      t.expect(picked === 'listen', `the clicked reply should be saved (${picked})`);
      const rest = await playThrough(t, 0, 'after the click');
      t.expect(rest.choices === 0 && rest.seen.some((l) => /never used to be this quiet/.test(l)), 'Pylon should answer the click, with no second set of replies');
      t.expect(await t.run(() => window.solarbloom.sim.storyLog.hasPlayed('meet-pylon')), 'and the meeting counts as played');
    },

    'Watch again from the journal, across the island: the saved reply plays by itself and nothing changes': async (t) => {
      await t.run(() => {
        const g = window.solarbloom;
        // far from Pylon, by the fountain
        g.bot.teleport('g', 0.5, 3.5);
        g.hud.backpack.open('journal');
      });
      await t.page.waitForSelector('#bpmoment-meet-pylon', { timeout: 10_000 });
      const before = await t.run(() => JSON.stringify(window.solarbloom.sim.state.story));
      await t.page.click('#bpmoment-meet-pylon');
      await t.settle(300);
      const detail = await t.run(() => document.querySelector('#bpDetail')?.textContent ?? '');
      t.expect(/Meeting Pylon/.test(detail) && /On Mast Row, the day you woke Pylon up\./.test(detail) && /Watch again/.test(detail), `the moment should say where it happened and show Watch again (${detail})`);
      await t.shot('story-saves-2-journal-moment');
      await t.page.click('#bp-watch');
      await t.page.waitForFunction(() => window.solarbloom.story.playing && window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 15_000 }).catch(() => {});
      const start = await t.run(() => { const g = window.solarbloom; const gate = g.sceneGate?.() ?? {}; return { open: g.hud.backpack.isOpen, playing: g.story.playing, held: Object.keys(gate).filter((k) => gate[k]) }; });
      t.expect(!start.open && start.playing, `the backpack should close and the moment play (${JSON.stringify(start)})`);
      await t.settle(600);
      await t.shot('story-saves-3-watching-again');
      const again = await playThrough(t, 0, 'Watch again');
      t.expect(again.choices === 0, `no choices on a replay: the saved reply plays by itself (${again.choices} shown)`);
      t.expect(again.seen.some((l) => /never used to be this quiet/.test(l)), 'the saved reply (listen) should be acted out and answered');
      const after = await t.run(() => JSON.stringify(window.solarbloom.sim.state.story));
      t.expect(after === before, 'watching again changes nothing the story remembers');
      await t.settle(800);
      const b = await t.run(() => ({ following: window.solarbloom.bot.following, scene: document.querySelector('#hud')?.classList.contains('scene-on') }));
      t.expect(b.following && !b.scene, `then the game is back in play (${JSON.stringify(b)})`);
    },

    'a garden saved before the story loads with the moments it had passed in the journal': async (t) => {
      const raw = readFileSync('tests/fixtures/pre-story/c-ring-one.json', 'utf8').trim();
      await t.run((raw) => {
        // nothing saves over it on the way out
        window.solarbloom.saveNow = () => {};
        window.solarbloom.save = () => {};
        localStorage.setItem('solarbloom.save.1', raw);
        localStorage.removeItem('solarbloom.save.1.head');
      }, raw);
      await loadAgain(t);
      const st = await t.run(() => ({ tier: window.solarbloom.sim.state.salvage.tier, played: window.solarbloom.sim.storyLog.played().length, playing: window.solarbloom.story.playing }));
      t.expect(st.tier === 1 && st.played === 16 && !st.playing, `the older garden should load as it was, 16 moments counted, none playing (${JSON.stringify(st)})`);
      await t.run(() => window.solarbloom.hud.backpack.open('journal'));
      await t.page.waitForSelector('[data-moment]', { timeout: 10_000 });
      const list = await t.run(() => [...document.querySelectorAll('[data-moment]')].map((b) => b.textContent.trim()));
      t.expect(list.length === 16 && list[0] === 'The painted panels' && list.includes('Friends with Pylon') && !list.includes('Friends with Tally'), `the journal should list what it had passed (${list.join(' | ')})`);
      await t.page.click('#bpmoment-meet-tally');
      await t.settle(300);
      await t.shot('story-saves-4-older-garden');
      // #985: a moment an older garden passed before the story existed plays again from the journal like any other.
      // #1086: Bloombot is far from Tally here (in the park), so it plays as a memory: Bloombot beside Tally where it
      // played, framed by the scene's camera, then back in the park where it stood
      const from = await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 8.5, 12.5);
        g.bot.turnTo(Math.PI / 2);
        const p = g.bot.pose;
        const k = g.sim.keepers.pose('tally');
        return { roofId: p.roofId, x: p.x, z: p.z, fromTally: Math.hypot(k.x - p.x, k.z - p.z) };
      });
      t.expect(from.fromTally > 8, `Bloombot starts far from Tally, well past a scene's reach (${from.fromTally.toFixed(1)} squares)`);
      await t.settle(1500);
      const before = await t.run(() => JSON.stringify(window.solarbloom.sim.state.story));
      await t.page.click('#bp-watch');
      await t.page.waitForFunction(() => window.solarbloom.story.playing && window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 15_000 }).catch(() => {});
      const watching = await t.run(() => ({ open: window.solarbloom.hud.backpack.isOpen, playing: window.solarbloom.story.playing, text: document.querySelector('#scene .sc-text')?.getAttribute('aria-label') ?? '' }));
      t.expect(!watching.open && watching.playing && watching.text.length > 0, `Meeting Tally, passed in the older garden, should play again from the journal (${JSON.stringify(watching)})`);
      await t.page.waitForFunction(() => !window.solarbloom.camera.moving?.(), null, { timeout: 3_000 }).catch(() => {});
      await t.settle(1200);
      const memory = await t.run(() => {
        const g = window.solarbloom;
        const p = g.bot.pose;
        const k = g.sim.keepers.pose('tally');
        const shot = g.story.lastShot?.world;
        return { memory: !!g.story.memoryFrom, fromTally: Math.hypot(k.x - p.x, k.z - p.z), following: g.bot.following, shotFromTally: shot ? Math.hypot(shot.x - (k.x + g.bot.world()[0] - p.x), shot.z - (k.z + g.bot.world()[2] - p.z)) : null };
      });
      t.expect(memory.memory && memory.fromTally < 3, `as a memory, Bloombot is beside Tally (${JSON.stringify(memory)})`);
      t.expect(!memory.following && memory.shotFromTally !== null && memory.shotFromTally < 3, `the scene's camera frames them there (${JSON.stringify(memory)})`);
      // the owner's rule: a Keeper always faces Bloombot when they talk, and the shot shows both faces (each turned
      // toward the camera's side, never its back to it)
      const faces = await t.run(() => {
        const g = window.solarbloom;
        const kv = g.keepers;
        const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        const kh = kv.headWorld('tally');
        const [bx, , bz] = g.bot.world();
        const c = g.camera.entity.getPosition();
        const kf = kv.faceOf('tally');
        const bf = g.bot.pose.facing;
        const deg = (r) => Math.round((r * 180) / Math.PI);
        return {
          keeperOffBot: deg(turn(kf - Math.atan2(bx - kh.x, bz - kh.z))),
          botOffKeeper: deg(turn(bf - Math.atan2(kh.x - bx, kh.z - bz))),
          keeperOffCam: deg(turn(kv.facingOf('tally') - Math.atan2(c.x - kh.x, c.z - kh.z))),
          botOffCam: deg(turn(bf - Math.atan2(c.x - bx, c.z - bz))),
        };
      });
      t.expect(faces.keeperOffBot <= 25 && faces.botOffKeeper <= 25, `Tally and Bloombot face each other (${JSON.stringify(faces)})`);
      // (facing each other, the two turns from the camera add up to about 180°: both in profile or better is each within 105°)
      t.expect(faces.keeperOffCam <= 105 && faces.botOffCam <= 105, `the shot sees both their faces, neither from behind (${JSON.stringify(faces)})`);
      await t.shot('story-saves-5-older-garden-watch-again');
      await playThrough(t, 0, 'Watch again (older garden)');
      await t.settle(600);
      const back = await t.run(() => {
        const g = window.solarbloom;
        const p = g.bot.pose;
        return { roofId: p.roofId, x: p.x, z: p.z, memory: !!g.story.memoryFrom, following: g.bot.following };
      });
      t.expect(back.roofId === from.roofId && Math.hypot(back.x - from.x, back.z - from.z) < 0.6 && !back.memory && back.following, `then Bloombot is back where it stood (${JSON.stringify({ from, back })})`);
      // (what the load said, held through the scene, fades first: this shot is Bloombot back where it stood)
      await t.page.waitForFunction(() => !document.querySelector('#toasts > *') && !window.solarbloom.hud.toasts?.waiting?.()?.length, null, { timeout: 30_000 }).catch(() => {});
      await t.shot('story-saves-6-older-garden-back-after');
      const after = await t.run(() => JSON.stringify(window.solarbloom.sim.state.story));
      t.expect(after === before, 'watching it again changes nothing the older garden remembers');
      await t.run(() => window.solarbloom.hud.backpack.isOpen && window.solarbloom.hud.backpack.close());
    },
  },
};
