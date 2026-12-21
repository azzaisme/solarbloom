// E23.12.3 (#530), part 1 (was tests/e2e/cat-proof.e2e.mjs, section 1): before the first find, a cat hides long past
// the time its paw prints would show, and nothing on screen, in the backpack's collection, in Settings or in the sound
// gives it away. The pointer is no detector: it only finds a cat the player can really see.
import { CAT_WORD, backToBloombot, catHelpers, flat, frames, helloBeside, lookAround, pointAtCat, settleCamera } from '../lib/story.mjs';

export default {
  topic: 'cat-secret',
  about: 'Before the first find, a hiding cat gives nothing away, and the pointer only finds one in plain view.',
  areas: ['story', 'garden', 'picking'],
  // a grown park with a bench and a rug in it (where wildlife cats would come), and a cat hiding far past its
  // paw-print time (90 s), bloombot a few tiles from it
  setup: async (t) => {
    await catHelpers(t);
    const hid = await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      s.state.salvage.decorMade = [...new Set([...(s.state.salvage.decorMade ?? []), 'bench', 'rug'])].sort();
      let placed = 0;
      // away from every spot a cat may hide at: a bench set down on top of one would hide the cat itself
      const spots = s.cat.candidates().map((a) => a.pos);
      const clear = (tile) => spots.every(([x, , z]) => Math.hypot(tile.x + 0.5 - x, tile.z + 0.5 - z) > 3);
      for (const tile of s.areas.tiles('park')) if (placed < 2 && clear(tile) && !g.cozy.canDecorate('bench', 'g', tile.x, tile.z) && !g.cozy.placeDecor(placed ? 'rug' : 'bench', 0, 'g', tile.x, tile.z)) placed++;
      g.chunks.markAll();
      const c = window.hide();
      s.state.time += 400;
      return { c, found: s.state.cat.found };
    });
    if (!hid.c || hid.found !== 0) throw new Error(`a cat should hide before any is found (${JSON.stringify(hid)})`);
    t.state.cat = hid.c;
    await t.run((c) => window.aim(c.x + 4, c.z + 4, 1.3), hid.c);
    await frames(t, 10);
  },
  checks: {
    'before the first find a hiding cat leaves no paw prints': async (t) => {
      const paw = await t.run(() => ({ ...window.__paws(), hinted: window.solarbloom.sim.cat.hinted(window.solarbloom.sim.state.cat.active) }));
      t.expect(!paw.chip, 'there should be no paw-print chip');
      t.expect(!paw.prints, 'there should be no paw prints drawn in the world');
      t.expect(!paw.hinted, 'the cat should leave no paw prints');
      await t.shot('1-before-first-find');
    },
    'before the first find a hiding cat never meows': async (t) => {
      // the hint meow's time comes round (it used to come 20 s after a cat hid): bring it to now and let it pass
      const meows0 = await t.run(() => {
        window.solarbloom.meowTimer = 0.2;
        return window.__meows;
      });
      await t.page.waitForFunction(() => window.solarbloom.meowTimer <= 0, null, { timeout: 10_000, polling: 'raf' }).catch(() => {});
      await frames(t, 10);
      const after = await t.run(() => ({ meows: window.__meows, timer: window.solarbloom.meowTimer }));
      t.expect(after.timer <= 0, `the hint meow's time should have come (timer ${after.timer.toFixed(2)})`);
      t.expect(after.meows === meows0, `there should be no meow with a cat hiding (${after.meows - meows0})`);
    },
    'before the first find no cat words show: not on screen, by its tile, or in Settings': async (t) => {
      const before = await t.run(([src, flags, c]) => {
        const g = window.solarbloom;
        const re = new RegExp(src, flags);
        const tile = g.sim.grid.get('g', Math.floor(c.x), Math.floor(c.z));
        return {
          words: (document.body.innerText.match(new RegExp(re.source, 'gi')) ?? []).join(' '),
          tile: g.pawHint(tile),
          stats: re.test(g.hud.panels.statsHtml().replace(/<[^>]+>/g, ' ')),
        };
      }, [CAT_WORD.source, CAT_WORD.flags, t.state.cat]);
      t.expect(!before.words, `there should be no cat words on screen (${before.words})`);
      t.expect(before.tile === '', `the tile beside the cat should have no paw-print note (${before.tile})`);
      t.expect(!before.stats, 'Settings › Game should show no Lucky Cat line');
    },
    "before the first find the backpack's collection names no cat": async (t) => {
      await t.run(() => window.solarbloom.hud.toggleBackpack(true));
      await t.page.waitForSelector('#bptab-collection', { timeout: 5_000 }).catch(() => {});
      await t.page.click('#bptab-collection').catch(() => {});
      await t.page.waitForFunction(() => (document.querySelector('#bpBody')?.innerText ?? '').trim(), null, { timeout: 5_000 }).catch(() => {});
      const bp = await t.run(() => document.querySelector('#bpBody')?.innerText ?? '');
      t.expect(bp.length > 0 && !CAT_WORD.test(bp), `the collection should name no cat (${(bp.match(new RegExp(CAT_WORD.source, 'gi')) ?? []).join(' ')})`);
      await t.shot('1-collection-before');
      await t.run(() => window.solarbloom.hud.toggleBackpack(false));
    },
    'from the overview a hiding cat is too small to make out, and the pointer on it says nothing': async (t) => {
      await t.page.keyboard.press('m'); // the overview, as the player opens it
      await settleCamera(t);
      const far = await pointAtCat(t, undefined, '1-pointer-overview');
      t.expect(!!far && !far.visible && far.px < 100, `too little of the cat should show to make out (${far?.px} px of it drawn)`);
      t.expect(!!far && !CAT_WORD.test(far.tip), `the pointer on its spot should say nothing of a cat (${flat(far?.tip ?? '')})`);
      await t.page.keyboard.press('m');
      await settleCamera(t);
      await backToBloombot(t, t.state.cat);
    },
    'close and in plain view the cat is seen: the pointer asks about it and bloombot offers Say hello': async (t) => {
      const c = t.state.cat;
      const seenYaw = await lookAround(t, c, 2.6, true);
      t.expect(seenYaw !== undefined, `close up, there should be a heading the cat can be seen from (${seenYaw?.toFixed(0)}°)`);
      const near = await pointAtCat(t, { x: c.x, z: c.z, yaw: seenYaw, zoom: 2.6 }, '1-pointer-in-view');
      t.expect(!!near && near.visible && near.px >= 100, `close and in plain view, the cat should be drawn (${near?.px} px of it)`);
      t.expect(!!near && /is that a cat/.test(near.tip), `the pointer should ask "…is that a cat?" (${flat(near?.tip ?? '')}; under ${near?.under}, hit ${near?.hit})`);
      // the prompt in bloombot's own view: the overview the pointer used shows none
      const hello = await helloBeside(t);
      t.expect(hello.botDist < 1.6 && /Say hello/.test(hello.prompt), `bloombot beside it should offer "Say hello" (${flat(hello.prompt)}; ${hello.botDist.toFixed(2)} from it, seen ${hello.visible})`);
      await backToBloombot(t, c);
    },
  },
};
