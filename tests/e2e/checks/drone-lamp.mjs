// #989 (first-hour audit): the goal card sends the player to the old drone asleep on the lamp by the fountain.
// Following Show me where's trail to its end, the prompt is the drone's and Interact wakes it, on the keyboard and on
// the pad; the fountain still opens from round its basin. Bloombot walks the trail as drawn (its own walk along the
// trail's cells, ending facing the way it walked), never placed beside the lamp facing it.
import { frames, until } from '../lib/bot.mjs';
import { padPress, usePad } from '../lib/ui.mjs';

export default {
  topic: 'drone-lamp',
  about: 'Show me where leads to the old drone on its lamp; at the end of the trail E (or A on a pad) wakes it, and the fountain still opens from round its basin.',
  areas: ['bot', 'drones', 'ui', 'story'],
  storyPlayed: true,
  setup: async (t) => {
    t.state.start = await t.run(() => {
      const g = window.solarbloom;
      const p = g.bot.pose;
      return { roofId: p.roofId, x: p.x, z: p.z };
    });
    await stage(t);
  },
  checks: {
    'the card sends Bloombot to the old drone on the lamp, with Show me where': async (t) => {
      await stage(t);
      const ok = await until(t, () => /old drone is fast asleep on the lamp/.test(document.getElementById('obj')?.innerText ?? ''));
      const card = await t.run(() => document.getElementById('obj')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
      t.expect(ok, `the card: "${card}"`);
      t.expect(await t.run(() => !document.getElementById('objWhere')?.hidden), 'the card has no Show me where');
      await t.shot('1-card-points-at-the-drone');
    },
    'with the keyboard: at the end of the trail the prompt is the drone\'s, and E wakes it': async (t) => {
      await stage(t);
      const end = await followTrail(t);
      const prompt = await promptAt(t);
      t.expect(/Wake the old drone/.test(prompt), `at the trail's end (${end}) the prompt says "${prompt}"`);
      t.expect(!/fountain/i.test(prompt), `the fountain's prompt at the lamp: "${prompt}"`);
      await t.shot('2-trail-end-keys');
      const key = await t.run(() => window.solarbloom.bindings.keys.interact[0]);
      await t.page.keyboard.press(key.replace(/^Key/, ''));
      const woke = await until(t, () => !window.solarbloom.sim.drones.oldAsleep, undefined, 5_000);
      t.expect(woke, `E at the trail's end left the drone asleep (the fountain's panel open: ${await fountainOpen(t)})`);
      t.expect(!(await fountainOpen(t)), "E opened the fountain's panel");
      await t.shot('3-woken-keys');
    },
    "with a pad: at the end of the trail the prompt is the drone's, and A wakes it": async (t) => {
      await stage(t);
      await usePad(t.page);
      const end = await followTrail(t);
      const prompt = await promptAt(t);
      t.expect(/Wake the old drone/.test(prompt), `at the trail's end (${end}) the prompt says "${prompt}"`);
      await padPress(t.page, 0); // A, the pad's Interact
      const woke = await until(t, () => !window.solarbloom.sim.drones.oldAsleep, undefined, 5_000);
      t.expect(woke, `A at the trail's end left the drone asleep (the fountain's panel open: ${await fountainOpen(t)})`);
      t.expect(!(await fountainOpen(t)), "A opened the fountain's panel");
      t.log(`glyphs after A: ${await t.run(() => window.solarbloom.glyphs.style)}`);
      await t.shot('4-woken-pad');
    },
    'the fountain still opens from round its basin': async (t) => {
      await stage(t);
      const sides = await t.run(() => {
        const g = window.solarbloom;
        const f = g.sim.areas.landmark('park');
        const mid = f.size / 2;
        return [
          [f.x - 0.5, f.z + mid],
          [f.x + f.size + 0.5, f.z + mid],
          [f.x + mid, f.z - 0.5],
          [f.x + mid, f.z + f.size + 0.5],
        ].map(([x, z]) => ({ x, z, fx: f.x + mid, fz: f.z + mid }));
      });
      for (const s of sides) {
        await t.run((s) => {
          const g = window.solarbloom;
          g.bot.teleport('g', s.x, s.z);
          g.bot.faceToward(s.fx, s.fz);
        }, s);
        await frames(t, 6);
        const prompt = await promptAt(t);
        t.expect(/the fountain/.test(prompt), `beside the basin at ${s.x},${s.z} the prompt says "${prompt}"`);
      }
      // and Interact there opens its panel (the drone still asleep)
      const key = await t.run(() => window.solarbloom.bindings.keys.interact[0]);
      await t.page.keyboard.press(key.replace(/^Key/, ''));
      t.expect(await until(t, () => window.solarbloom.oc?.panel?.isOpen === true, undefined, 5_000), "E beside the basin didn't open the fountain's panel");
      t.expect(await t.run(() => window.solarbloom.sim.drones.oldAsleep), 'E beside the basin woke the drone');
      await t.shot('6-fountain-from-its-side');
      await t.run(() => window.solarbloom.oc.panel.close());
    },
  },
};

/**
 * The park as the audit met it: the fountain has what it asked for, a few patches are green, the drone asleep on its
 * lamp, Bloombot back where the game started it, nothing open.
 */
async function stage(t) {
  await t.run((start) => {
    const g = window.solarbloom;
    const s = g.sim;
    s.state.oldDroneAwake = false;
    s.journal.readNote('fountain'); // #984: his tag on the dry fountain read (story-notes reads it), so E opens its panel
    s.advance(0.5); // the drones' tick settles a sleeping old drone back on its lamp
    s.state.salvage.delivered = { scrap: 20, seeds: 6 };
    let n = s.areas.counts('park').restored;
    for (const tile of s.areas.tiles('park')) {
      if (n >= 6) break;
      if (tile.ground === 'restored' || tile.occupantId || tile.blocked) continue;
      tile.ground = 'restored';
      tile.bloom = 1;
      tile.pollution = 0;
      s.grid.touch(tile);
      n++;
    }
    s.areas.counts('park'); // the count cache rebuilt
    g.oc?.panel?.close();
    g.trail.clear();
    g.bot.cancelWalk();
    g.bot.teleport(start.roofId, start.x, start.z);
  }, t.state.start);
  await frames(t, 4);
  await t.settle(600); // the card asks the advisor twice a second
}

/**
 * Presses Show me where on the card, then walks Bloombot along the trail it lays, cell by cell, to its end (stepping
 * the game's own frames), as a player following it does. Returns where it stopped.
 */
async function followTrail(t) {
  await t.run(() => document.getElementById('objWhere')?.click());
  const laid = await until(t, () => window.solarbloom.trail.showing && window.solarbloom.trail.way?.reached === true, undefined, 5_000);
  const way = await t.run(() => window.solarbloom.trail.way);
  t.expect(laid, `Show me where laid no trail to the lamp (${JSON.stringify(way)?.slice(0, 200)})`);
  const end = await t.run(() => {
    const g = window.solarbloom;
    const pts = g.trail.way.points;
    g.bot.walk = { path: pts.slice(1).map((p) => ({ x: p.x, z: p.z })), stuckFor: 0 };
    g.bot.following = true;
    for (let i = 0; i < 30 * 30 && g.bot.walking; i++) g.update(1 / 30);
    for (let i = 0; i < 15; i++) g.update(1 / 30); // come to a stop
    const p = g.bot.pose;
    return `${p.x.toFixed(2)},${p.z.toFixed(2)} facing ${p.facing.toFixed(2)}, ${pts.length} points`;
  });
  t.expect(await t.run(() => !window.solarbloom.bot.walking), `Bloombot never got to the end of the trail (${end})`);
  await frames(t, 6);
  return end;
}

/** The prompt's words as drawn. */
const promptAt = (t) => t.run(() => document.getElementById('prompt')?.innerText.replace(/\s+/g, ' ').trim() ?? '');

/** Is the fountain's panel open? */
const fountainOpen = (t) => t.run(() => !!window.solarbloom.oc?.panel?.isOpen);
