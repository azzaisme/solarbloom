// #985: a review shot of each line #985 put in the game, where it lands, with the words checked against the
// approved script's (docs/story/script.md). Each line is brought up by the game's own code: the system event or call
// a player's action makes, never a toast written here. The staging (the park's animals, the sparrow on the first
// green, the fountain's cough, the first stars) has its own shots in story-first-hour.
import { timeOfDay } from '../lib/house.mjs';
import { chunksDrawn } from '../lib/world.mjs';

const text = (t, sel) => t.run((sel) => [...document.querySelectorAll(sel)].map((e) => (e.innerText || e.textContent).replace(/\s+/g, ' ').trim()).join(' | '), sel);
const toasts = (t) => text(t, '#toasts > *');
const clearToasts = (t) => t.run(() => document.querySelectorAll('#toasts > *').forEach((e) => e.remove()));
/** a fresh moment: no toasts, no panel, the "once" lines not yet said */
async function fresh(t) {
  await t.run(() => {
    const g = window.solarbloom;
    g.oc?.panel?.close?.();
    if (g.hud.backpack.isOpen) g.hud.backpack.close();
    // a scene would hold the toasts and the prompt back: none plays here
    if (g.story.playing) g.story.runner.skip();
  });
  // what earlier lines left on screen fades first (taking them off by hand would stall the toast queue)
  await t.page.waitForFunction(() => !document.querySelector('#toasts > *') && !window.solarbloom.hud.toasts?.waiting?.()?.length, null, { timeout: 20_000 }).catch(() => {});
  await t.settle(200);
}
/** until the toasts on screen and those waiting have all gone */
const drained = (t) => t.page.waitForFunction(() => !document.querySelector('#toasts > *') && !window.solarbloom.hud.toasts?.waiting?.()?.length, null, { timeout: 30_000 }).catch(() => {});
/** a toast the game raises, then its shot (`look`: the camera held on what the line names, from the game's own fixed camera) */
async function toastShot(t, name, raise, want, arg, look) {
  await fresh(t);
  await t.run(raise, arg);
  await t.page.waitForFunction((w) => [...document.querySelectorAll('#toasts > *')].some((e) => e.textContent.replace(/\s+/g, ' ').includes(w)), want, { timeout: 15_000 }).catch(() => {});
  await t.settle(500);
  const seen = await toasts(t);
  t.expect(seen.includes(want), `${name}: the toast should read "${want}" (${seen})`);
  const at = look ? await t.run(look, arg) : null;
  if (look) t.expect(!!at, `${name}: what the line names is there to frame`);
  if (at) {
    await t.run((at) => window.solarbloom.camera.setRail(at.eye, at.look), at);
    await t.settle(400);
    const still = await toasts(t);
    t.expect(still.includes(want), `${name}: the toast is still up for its shot (${still})`);
  }
  await t.shot(`story-985-${name}`);
  if (at) await t.run(() => window.solarbloom.camera.setRail());
}

export default {
  topic: 'story-985-lines',
  about: "Each line #985 brought in from the script, shot where it lands: the stirring lines, the patch card, the fountain's panel, the first hour's toasts and lines, the Keeper cards and the build menu's Keeper note.",
  areas: ['story', 'ui'],
  viewport: { width: 1280, height: 720 },
  settings: { hints: true },
  setup: async (t) => {
    await t.run(() => {
      const g = window.solarbloom;
      g.bot.cancelWalk?.();
      g.bot.teleport('g', 8.5, 12.5);
    });
    await t.settle(800);
  },
  checks: {
    // ── the guide's lines (first: they come in the game's own order, so nothing later may be due yet) ──
    'the guide: the first pulse says why, and the build menu waits for the first hedge and says why': async (t) => {
      await fresh(t);
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.progression.ideas = ['salvage'];
        (s.state.salvage.piles ??= {})['dug-for-the-shot'] = 0;
        s.state.stats.pulses = 0;
        g.ideaAt = 0;
      });
      await t.page.waitForFunction(() => window.solarbloom.hud.guide.lastText.includes('wake the dead ground around Bloombot'), null, { timeout: 20_000 }).catch(() => {});
      let line = await t.run(() => window.solarbloom.hud.guide.lastText);
      t.expect(/^Press .+ to wake the dead ground around Bloombot\. Birds and bees only stop where the ground is green\.$/.test(line), `the pulse line (${line})`);
      await t.settle(400);
      await t.shot('story-985-guide-pulse');
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.progression.ideas = ['salvage', 'pulse', 'park', 'fountain', 'parkDone'];
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        // (the first gift and the house's hint counted as given: opening the hedge here would bring them on top of
        // this line; the fountain's-minute check below brings them for real)
        s.state.salvage.decorGift ??= 'given-before-the-shot';
        s.salvage.see('house:canMend');
        // (and what the fountain's step opens counted as seen: its news would land on top of this line too)
        g.cozy.checkUnlocks();
        g.cozy.checkDecorUnlocks();
        if (!s.state.salvage.opened.includes('g-oldMarket')) s.state.salvage.opened.push('g-oldMarket');
        g.hud.guide.hide?.();
        g.ideaAt = 0;
      });
      await t.page.waitForFunction(() => window.solarbloom.hud.guide.lastText.includes("there's water for new things"), null, { timeout: 20_000 }).catch(() => {});
      line = await t.run(() => window.solarbloom.hud.guide.lastText);
      t.expect(/^The fountain's running, so there's water for new things\. Press .+ to see what you can build\.$/.test(line), `the build line (${line})`);
      await drained(t); // (the news the open hedge brings fades first; the line stays)
      await t.settle(400);
      const still = await t.run(() => {
        const e = document.querySelector('#guideText');
        return !!e && e.getClientRects().length > 0 && e.textContent.includes("there's water for new things");
      });
      t.expect(still, 'the build line is still on screen for its shot');
      await t.shot('story-985-guide-build');
    },
    'after the fountain wakes: a new plot option, and the pulse-choice ring': async (t) => {
      await toastShot(t, 'plot-option', () => {
        const s = window.solarbloom.sim;
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        // everything open now counted as seen, bar one: that one is the news
        window.solarbloom.cozy.checkUnlocks();
        const one = s.state.cozy.unlocked?.at(-1);
        window.__plot = one ?? null;
        if (one) {
          s.state.cozy.unlocked = s.state.cozy.unlocked.filter((id) => id !== one);
          s.state.cozy.fresh = (s.state.cozy.fresh ?? []).filter((id) => id !== one);
        }
      }, 'You can grow it now in an empty plot on green ground.');
      await toastShot(t, 'pulse-choice', () => {
        const s = window.solarbloom.sim;
        delete s.state.stats.firsts.loadWheel;
        s.inventory.add('seeds', 5);
        s.bus.emit('pack.changed', {});
      }, 'to pick a card from the ring on screen: grass, flowers, crops and more. Each pulse uses one card.');
    },
    // ── the drift: "5 of the same thing from your backpack" ──
    'a stirred Keeper: its bubble, the failed wake toast and the prompt say "5 of the same thing from your backpack"': { timeout: 300_000, run: async (t) => {
      await fresh(t);
      const k = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        // nothing five-of-a-kind in the backpack
        for (let m = s.keepers.giftMaterial(), i = 0; m && i < 60; m = s.keepers.giftMaterial(), i++) s.inventory.take(m, Math.max(1, s.inventory.count(m) - 4));
        s.state.salvage.keepers.tide = { step: 'asleep', pulsed: true };
        const p = s.keepers.def('tide');
        g.bot.teleport('g', p.x + 0.5, p.z + 1.5);
        g.bot.faceToward(p.x + 0.5, p.z + 0.5);
        return { ...p, gift: s.keepers.giftMaterial() ?? null };
      });
      t.expect(k.gift === null, `nothing five-of-a-kind left in the backpack (${k.gift})`);
      // (what the emptied backpack said fades first; a toast that lands on top of the moment is waited out, and
      // Bloombot asks again, so the shot holds this moment's words only)
      for (let i = 0; i < 3; i++) {
        await fresh(t);
        await t.run(() => window.solarbloom.sim.keepers.interact('tide'));
        await t.page.waitForFunction(() => document.querySelector('#fail')?.textContent.includes('Waking a robot takes'), null, { timeout: 10_000 }).catch(() => {});
        await t.settle(600);
        if (!(await toasts(t))) break;
      }
      const bubble = await text(t, '.oc-bubble');
      const seen = await text(t, '#fail'); // (a "can't do that" note, by Bloombot)
      t.expect(/Bring me 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press .+ to talk to me again\./.test(bubble), `the stirred bubble (${bubble})`);
      t.expect(/Waking a robot takes 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds\. Dig some out of the glinting piles\./.test(seen), `the failed wake (${seen})`);
      await t.shot('story-985-stirred-bubble-and-toast');
      await fresh(t);
      // (the prompt stands aside while the Keeper speaks, and for Tide's dream, which a player can skip as here)
      for (let i = 0; i < 60; i++) {
        const st = await t.run(() => ({ playing: window.solarbloom.story.playing, prompt: document.getElementById('prompt')?.innerText ?? '' }));
        if (/A robot is stirring/.test(st.prompt)) break;
        if (st.playing) await t.page.keyboard.press('Escape');
        await t.settle(750);
      }
      await t.settle(300);
      const prompt = await text(t, '#prompt');
      t.expect(/the sleeping robot/.test(prompt) && /A robot is stirring\. Bring 5 of the same thing from your backpack, like 5 Scrap or 5 Seeds, then press .+ to say hello\./.test(prompt), `the prompt by a stirred, sleeping Keeper (${prompt}, Keeper at ${JSON.stringify(k)})`);
      await t.shot('story-985-stirred-prompt');
    } },
    'a sleeping Keeper: the prompt never names it, says how to stir it, and Tide\'s caption is the script\'s': async (t) => {
      await fresh(t);
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.keepers.tide = { step: 'asleep' };
        const p = s.keepers.def('tide');
        g.bot.teleport('g', p.x + 0.5, p.z + 1.5);
        g.bot.faceToward(p.x + 0.5, p.z + 0.5);
      });
      await t.page.waitForFunction(() => !window.solarbloom.sim.keepers.speaker && /the sleeping robot/.test(document.getElementById('prompt')?.innerText ?? ''), null, { timeout: 45_000 }).catch(() => {});
      await t.settle(500);
      const prompt = await text(t, '#prompt');
      t.expect(/Look at the sleeping robot/.test(prompt) && /Stand close and press .+ to stir them/.test(prompt) && !/Tide/.test(prompt), `the prompt (${prompt})`);
      await t.shot('story-985-sleeping-prompt');
      await t.run(() => window.solarbloom.sim.keepers.interact('tide'));
      await t.settle(1200);
      const bubble = await text(t, '.oc-bubble');
      t.expect(/A robot lies half buried in the sand, facing the sea\./.test(bubble), `Tide's caption (${bubble})`);
      await t.shot('story-985-tide-caption');
    },
    'the patch card: "Press {pulse} to bring the market square back to life · 24 patches left"': async (t) => {
      await fresh(t);
      await t.run(() => {
        const s = window.solarbloom.sim;
        window.__keepers = JSON.parse(JSON.stringify(s.state.salvage.keepers));
        for (const k of Object.keys(s.state.salvage.keepers)) if (k !== 'tally') delete s.state.salvage.keepers[k];
        s.state.salvage.keepers.tally = { step: 'request2' };
        window.solarbloom.bot.teleport('g', 8.5, 12.5); // (in the park, where the card shows)
      });
      await t.page.waitForFunction(() => !window.solarbloom.sim.keepers.speaker, null, { timeout: 45_000 }).catch(() => {});
      await t.settle(1500);
      await drained(t); // (Tally's piece for the room, given as her step is set, fades first)
      const card = await text(t, '#obj');
      t.expect(/to bring the market square back to life · \d+ patch(es)? left/.test(card), `the goal card (${card})`);
      await t.shot('story-985-patch-card');
      await t.run(() => (window.solarbloom.sim.state.salvage.keepers = window.__keepers)); // (as it was before)
    },

    // ── the fountain's panel ──
    "the fountain's panel: why it matters at the top, the Seeds row's reason, and what each thing it brings is": async (t) => {
      await fresh(t);
      await t.run(() => {
        const g = window.solarbloom;
        g.sim.state.salvage.tier = 0;
        g.bot.teleport('g', 7.5, 9.5);
        g.oc.openFountain();
      });
      await t.page.waitForSelector('#ocPanel.open', { timeout: 10_000 }).catch(() => {});
      await t.settle(600);
      const p = await text(t, '#ocPanel');
      t.expect(p.includes("The fountain's pipes are cracked and its bowl is dry. Once the fountain is mended, water reaches every patch you've woken."), `the panel's top line (${p.slice(0, 200)})`);
      t.expect(p.includes('The fountain carries the seeds out to the park with its water.'), 'the Seeds row says where its seeds go');
      t.expect(p.includes('Water for the park') && p.includes('Prune: Bloombot can cut a way through the dead hedges') && p.includes('Water Condenser: a machine you can build that pulls water out of the air for your plants') && p.includes('The house plot: a patch of ground by the park where you can build a home'), `"This brings" says what each thing is (${p})`);
      await t.shot('story-985-fountain-panel');
      await t.run(() => window.solarbloom.oc.panel.close());
    },

    // ── the first hour's toasts and lines ──
    'Charge below half, the first time, and out of Charge': async (t) => {
      await toastShot(t, 'charge-half', () => {
        const s = window.solarbloom.sim;
        delete s.state.stats.firsts.chargeHalf;
        s.state.stats.firsts.firstGreenBird ??= 0;
        s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max * 0.45 };
        s.bus.emit('pulse.fired', { tileId: 'g:8:12', extra: [], overcharged: false });
      }, "Pulsing uses Bloombot's Charge, the meter that's running down on screen now.");
      await toastShot(t, 'charge-empty', () => {
        const s = window.solarbloom.sim;
        delete s.state.stats.firsts.chargeEmpty;
        s.state.charge = { ...(s.state.charge ?? {}), value: 0 };
        s.bus.emit('charge.empty', {});
      }, 'Bloombot runs on sunlight and a little green.');
      await t.run(() => {
        const s = window.solarbloom.sim;
        s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max };
      });
    },
    'the old drone wakes': async (t) => {
      await toastShot(t, 'old-drone', () => {
        const s = window.solarbloom.sim;
        s.state.oldDroneAwake = false;
        s.drones.wakeOld();
      }, 'The maker built this little drone to help in the park. The drone follows Bloombot and greens the ground nearby.', undefined, async () => {
        // close on the drone once it has come to Bloombot (a moment to stretch, then over), Bloombot behind it
        await new Promise((r) => setTimeout(r, 2500));
        const g = window.solarbloom;
        const d = g.sim.state.drones.find((x) => x.old);
        const p = d && g.drones.worldPos(d.id);
        if (!p) return null;
        const [bx, , bz] = g.bot.world();
        const dx = p.x - bx;
        const dz = p.z - bz;
        const n = Math.hypot(dx, dz) || 1;
        // (from beyond Bloombot, past its shoulder: both in frame, the drone nearer)
        return { eye: { x: p.x - (dx / n) * 1.6 + (dz / n) * 1.2, y: p.y + 0.6, z: p.z - (dz / n) * 1.6 - (dx / n) * 1.2 }, look: { x: p.x, y: p.y - 0.1, z: p.z } };
      });
    },
    'the first dig spot, condenser, planter, compost bin and mended bench each say why, once': async (t) => {
      await t.run(() => {
        const s = window.solarbloom.sim;
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        s.salvage.standDigSpots();
        for (const id of ['digSpot', 'whyCondenser', 'whyPlanter', 'whyCompostBin', 'benchMended', 'condenser', 'planter', 'compostBin']) delete s.state.stats.firsts[id];
        s.inventory.add('scrap', 40);
        s.inventory.add('copper', 20);
        s.inventory.add('glass', 20);
        s.inventory.add('timber', 20);
        s.inventory.add('wire', 10);
        s.inventory.add('planks', 20);
        s.state.salvage.keepers.tide = { step: 'settled' }; // (planter boxes open with Tide)
      });
      await toastShot(t, 'dig-spot', () => {
        const s = window.solarbloom.sim;
        const p = s.salvage.digSpots()[0];
        window.solarbloom.bot.teleport('g', p.x + 1.5, p.z + 0.5);
        s.salvage.salvage(p.id);
      }, "Sand becomes Glass at the maker's workbench in the park, and Stone makes paths you can lay from the Build menu.");
      for (const [type, want, at] of [
        ['condenser', 'A Water Condenser pulls water out of the air.', [12, 4]],
        ['planter', 'Food you grow keeps Bloombot charged, and the Keepers love it as a gift.', [12, 12]],
        ['compostBin', 'Put old Greens and leftover food in the compost bin, and they turn into Compost that helps your planters grow.', [4, 12]],
      ]) {
        await toastShot(t, `built-${type}`, ([type, x, z]) => {
          const g = window.solarbloom;
          const s = g.sim;
          for (let dx = 0; dx < 4; dx++)
            for (let dz = 0; dz < 4; dz++) {
              const tile = s.grid.get('g', x + dx, z + dz);
              if (tile && !tile.blocked && !tile.occupantId) tile.ground = 'restored';
            }
          g.bot.teleport('g', x + 0.5, z + 2.5);
          const why = [];
          for (let dx = 0; dx < 4; dx++)
            for (let dz = 0; dz < 4; dz++) {
              const c = s.build.check(type, 'g', x + dx, z + dz);
              if (c.ok) return void (window.__built = s.build.place(type, 'g', x + dx, z + dz)?.id ?? 'place failed');
              why.push(c.reason);
            }
          window.__built = `no room: ${[...new Set(why)].join('; ')}`;
        }, want, [type, ...at]);
        const built = await t.run(() => window.__built);
        t.expect(/^m/.test(built ?? ''), `${type} placed (${built})`);
      }
      await toastShot(t, 'bench-mended', () => {
        const g = window.solarbloom;
        const s = g.sim;
        const b = s.rest.benchAt(3, 6);
        (s.state.rest ??= { mended: [] }).mended = s.state.rest.mended.filter((m) => m !== b.id);
        g.bot.teleport('g', 3.5, 7.5);
        s.rest.mend(b);
      }, 'Sitting on a bench makes the day go by faster, and animals come closer while Bloombot is still.');
    },
    'after the first meeting scene: Keepers like gifts': async (t) => {
      // beside a Keeper (the nearest one drawn: Pylon's ground is still behind its hedge here), so the line has a
      // Keeper in frame
      const kid = await t.run(() => {
        const g = window.solarbloom;
        const [bx, , bz] = g.bot.world();
        const ids = [...(g.keepers?.views?.keys() ?? [])].map((id) => g.sim.keepers.def(id)).filter(Boolean);
        ids.sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz));
        const k = ids[0];
        if (!k) return null;
        g.bot.teleport('g', k.x + 0.5, k.z + 1.8);
        g.bot.faceToward(k.x + 0.5, k.z + 0.5);
        return k.id;
      });
      t.expect(!!kid, 'a Keeper drawn to stand beside');
      await chunksDrawn(t);
      await t.settle(1500);
      await toastShot(t, 'gifts', () => {
        const s = window.solarbloom.sim;
        delete s.state.stats.firsts.gifts;
        s.bus.emit('story.played', { sceneId: 'meet-pylon' });
      }, 'Keepers like gifts.', kid, (kid) => {
        // the Keeper and Bloombot in one frame, from Bloombot's side
        const g = window.solarbloom;
        const h = g.keepers?.headWorld(kid);
        if (!h) return null;
        const [bx, by, bz] = g.bot.world();
        const dx = bx - h.x;
        const dz = bz - h.z;
        const n = Math.hypot(dx, dz) || 1;
        return { eye: { x: bx + (dx / n) * 2 + (dz / n) * 1.4, y: by + 1.6, z: bz + (dz / n) * 2 - (dx / n) * 1.4 }, look: { x: (h.x + bx) / 2, y: (h.y + by) / 2, z: (h.z + bz) / 2 } };
      });
    },
    'the park grows Bloombot: Nimble hands': async (t) => {
      await toastShot(t, 'nimble-hands', () => window.solarbloom.sim.bus.emit('bloombot.parkGrew', { id: 'quick' }), 'Digging a glinting pile takes a quarter less time.');
    },
    'the shed can be mended now': async (t) => {
      // the game's own once-only hint: the house open to mend, not mended yet, the hint not seen; Bloombot in the
      // park by the bench in front of the shed, so the shed is in frame
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 3.5, 7.5);
        g.bot.faceToward(3.5, 4.5);
      });
      await chunksDrawn(t);
      await t.settle(1200);
      await toastShot(t, 'shed', () => {
        const g = window.solarbloom;
        const sv = g.sim.state.salvage;
        sv.tier = Math.max(1, sv.tier ?? 0);
        if (sv.seen) sv.seen = sv.seen.filter((x) => x !== 'house:canMend');
        g.houseHintAfter = 0;
      }, "The maker's old shed in the park can be mended now");
    },
    "the hedge's roots, on the prompt at a hedge before a third of the park is green": async (t) => {
      await fresh(t);
      const at = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const sv = s.state.salvage;
        sv.tier = Math.max(1, sv.tier ?? 0);
        if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
        sv.opened = sv.opened.filter((id) => id !== 'g-oldMarket'); // (the guide's check opened it)
        // the hedge on the park's east side, still shut
        for (let x = 14; x <= 20; x++)
          for (let z = 0; z < 16; z++) {
            const gate = s.gates.gateAt(x, z);
            if (gate) {
              g.bot.teleport('g', x - 0.5, z + 0.5);
              g.bot.faceToward(x + 0.5, z + 0.5);
              return { x, z, why: s.gates.problem(gate) ?? null };
            }
          }
        return null;
      });
      t.expect(!!at && /^The hedge's roots reach under the park\. Green a third of the park and the roots will let go \(\d+% so far\)\.$/.test(at.why ?? ''), `the hedge's reason (${JSON.stringify(at)})`);
      await t.settle(2500);
      const prompt = await text(t, '#prompt');
      t.expect(prompt.includes("The hedge's roots reach under the park."), `the prompt at the hedge (${prompt})`);
      await t.shot('story-985-hedge-roots');
    },

    "the fountain's minute: the gift toast, the shed and Nimble hands wait until the first hedge is pruned": { timeout: 240_000, run: async (t) => {
      await fresh(t);
      const was = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        const sv = s.state.salvage;
        const keep = { opened: [...sv.opened], decorGift: sv.decorGift, decorMade: [...(sv.decorMade ?? [])], seen: [...(sv.seen ?? [])] };
        window.__keep = keep;
        sv.tier = Math.max(1, sv.tier ?? 0);
        sv.opened = []; // no hedge pruned yet
        sv.decorGift = undefined;
        sv.decorMade = [];
        sv.seen = (sv.seen ?? []).filter((x) => x !== 'house:canMend');
        g.houseHintAfter = 0;
        g.bot.teleport('g', 8.5, 12.5);
        s.bus.emit('bloombot.parkGrew', { step: 3, id: 'quick' });
        return keep.opened;
      });
      const heads = ['A gift for the house', "The maker's old shed in the park can be mended now", 'Nimble hands'];
      await t.settle(6000);
      const early = await toasts(t);
      t.expect(heads.every((h) => !early.includes(h)), `nothing of these before the hedge (${early})`);
      await t.shot('story-985-hedge-first-waiting');
      // the hedge pruned: each comes, in turn
      await t.run((opened) => {
        const sv = window.solarbloom.sim.state.salvage;
        sv.opened = [...new Set([...opened, 'g-oldMarket'])];
      }, was);
      const seen = new Set();
      for (let i = 0; i < 80 && seen.size < heads.length; i++) {
        const now = await toasts(t);
        for (const h of heads) if (now.includes(h)) seen.add(h);
        await t.settle(500);
      }
      t.expect(seen.size === heads.length, `after the prune: ${[...seen].join(', ')} (wanted ${heads.join(', ')})`);
      await t.shot('story-985-hedge-first-after');
      await t.run(() => {
        const sv = window.solarbloom.sim.state.salvage;
        const k = window.__keep;
        sv.decorMade = [...new Set([...(sv.decorMade ?? []), ...k.decorMade])];
      });
    } },

    // ── the Keeper cards ──
    "the Keeper cards: the meeting's ask, the patch's ask with its works, and the landmark's card after it wakes": { timeout: 300_000, run: async (t) => {
      await fresh(t);
      await t.run(() => {
        const s = window.solarbloom.sim;
        // the hedge the hedge check shut again, open (the card's own step for it would come first)
        if (!s.state.salvage.opened.includes('g-oldMarket')) s.state.salvage.opened.push('g-oldMarket');
        for (const k of Object.keys(s.state.salvage.keepers)) delete s.state.salvage.keepers[k];
        s.state.salvage.keepers.pylon = { step: 'request1' };
      });
      await t.settle(1500);
      let card = await text(t, '#obj');
      t.expect(card.includes('Pylon wants 8 Seeds, from the broken pots round the fountain.'), `the meeting's card (${card})`);
      await t.shot('story-985-card-request');
      await t.run(() => (window.solarbloom.sim.state.salvage.keepers.pylon = { step: 'landmark' }));
      await t.settle(1500);
      card = await text(t, '#obj');
      t.expect(card.includes('Signal Mast: bring 20 Copper and 10 Scrap. Power its junction box first'), `the patch's card, with its works (${card})`);
      await t.shot('story-985-card-landmark');
      // the Signal Mast wakes (the game's own event) by day, Bloombot at its foot; the scene, skipped, ends on the card
      await fresh(t);
      await timeOfDay(t.page, 0.5);
      const m = await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        // as a player does it: Mast Row green, the works running, the delivery in the pack, Bloombot at the mast
        const region = 'mastRow';
        s.gates.open(s.keepers.region('pylon').gate.id, true); // (the way into Mast Row)
        s.state.salvage.keepers.pylon = { step: 'landmark' };
        for (const tl of s.areas.tiles(region)) if (s.areas.counts(region).restored < s.areas.need(region) && s.restoration.isEligible(tl)) s.restoration.complete(tl, 'pulse');
        for (const [mat, n] of Object.entries(s.keepers.def('pylon').landmark)) s.inventory.add(mat, n);
        if (s.works.gated(region)) s.works.start(region);
        const lm = s.keepers.region('pylon').landmark;
        g.bot.teleport('g', lm.x + 0.5, lm.z + 3.5);
        g.bot.faceToward(lm.x + 0.5, lm.z + 0.5);
        return { at: [lm.x, lm.z], problem: s.landmarks.problem(region) ?? null };
      });
      t.expect(!m.problem, `the Signal Mast should be ready to wake (${m.problem})`);
      await t.settle(600);
      await t.run(() => window.solarbloom.sim.landmarks.interact('mastRow'));
      const on = await t.page.waitForFunction(() => window.solarbloom.story.playing, null, { timeout: 90_000 }).then(() => true, () => false);
      if (!on) {
        const why = await t.run(() => ({ blocker: window.solarbloom.story.blocker(window.solarbloom.story.runner.scenes.get('landmark-pylon')) ?? null, pending: window.solarbloom.story.memory.pending().map((p) => p.id) }));
        t.expect(false, `the landmark scene should play (${JSON.stringify({ ...m, ...why })})`);
      }
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => [...document.querySelectorAll('#toasts > *')].some((e) => e.textContent.includes('Every big landmark now shows a light on your map')), null, { timeout: 45_000 }).catch(() => {});
      await t.settle(400);
      const seen = `${await toasts(t)} · waiting: ${JSON.stringify(await t.run(() => window.solarbloom.hud.toasts.waiting()))}`;
      t.expect(/Every big landmark now shows a light on your map \(.+\)\./.test(seen), `the landmark's card after the scene (${seen})`);
      await t.shot('story-985-card-awake');
    } },
    "the build menu's Keeper note": async (t) => {
      await fresh(t);
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.tier = Math.max(1, s.state.salvage.tier ?? 0);
        s.state.salvage.keepers.tally = { step: 'landmark' };
        if (!g.hud.buildMenu?.isOpen) g.doAction('buildMenu');
      });
      await t.page.waitForSelector('#buildMenu.open', { timeout: 10_000 }).catch(() => {});
      await t.run(() => window.solarbloom.hud.buildMenu.open('condenser'));
      await t.settle(600);
      const note = await text(t, '#buildMenu .bm-keeper');
      t.expect(note.includes('Tally needs one by the drinking fountain.'), `the note (${note})`);
      await t.shot('story-985-build-menu-note');
      await t.run(() => window.solarbloom.hud.buildMenu?.isOpen && window.solarbloom.doAction('buildMenu'));
    },
    // (last: it greens the park, which the hedge's check needs not yet a third green)
    "the park's milestone toasts name what came back": async (t) => {
      // before the fountain wakes (a frame sees the park's stage go back before it rises again)
      await t.run(() => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.tier = 0;
        // the park dead again round its open ground (the earlier checks greened some of it to build on)
        for (const tl of s.areas.tiles('park'))
          if ((tl.ground === 'restored' || tl.ground === 'growing') && !tl.occupantId && !tl.blocked && !s.isCoreTile(tl)) {
            Object.assign(tl, { ground: 'polluted', bloom: 0 });
            s.grid.touch(tl);
          }
        g.chunks.markAll();
        return s.progression.parkStage();
      });
      await t.settle(800);
      for (const [n, want] of [
        [1, "A sparrow has landed on the fountain's rim to wait for water."],
        [2, 'Rabbits have moved in under the hedge, for the clover.'],
        [3, 'The lamps are lit again and the moths have found them. A little more green and the fountain can wake.'],
      ])
        // as a player does it: the park greened round the fountain until it reaches the stage (a quarter, a half,
        // three quarters of the fountain's 30 patches), and the game says so as it sees it
        await toastShot(t, `park-${n}`, (n) => {
          const g = window.solarbloom;
          const s = g.sim;
          g.bot.teleport('g', 9.5, 11.5);
          g.bot.faceToward(7.5, 7.5);
          const tiles = s.areas.tiles('park').filter((tl) => s.restoration.isEligible(tl)).sort((a, b) => Math.hypot(a.x - 7.5, a.z - 7.5) - Math.hypot(b.x - 7.5, b.z - 7.5));
          for (const tl of tiles) {
            if (s.progression.parkStage() >= n) break;
            s.restoration.complete(tl, 'pulse');
          }
        }, want, n);
    },
  },
};
