// #981, Glasshouse Gardens: Fern's four scenes (the script's 41–44). The meeting reply picked is "Tap the broken glass":
// Bloombot walks over to Fern's cold frame and taps its cracked pane, and the later line ("That's the one the bee came
// in through") belongs to the nursery beds' scene, which meets at that cold frame: in close, a bumblebee flies in
// through the crack, then Fern says so as the tomatoes inside set (owner's pick A1). As the Great Greenhouse wakes its side panes
// swing open on their hinges and bees go in (B1); Fern holds out the Heart Seed's tin. As friends, in Fern's garden
// with the greenhouse lit up above (D1), Bloombot lifts the terrarium's lid off and sets it down (C1).
import { keeperRegion } from '../lib/keeperScenes.mjs';

/** Fern's cold frame: where it is, Bloombot's distance from it, the bee and the tomatoes. */
const frame = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const cf = g.storyWorld.coldFrame;
    const p = cf.entity.getPosition();
    const [bx, , bz] = g.bot.world();
    return { at: [+p.x.toFixed(2), +p.z.toFixed(2)], bot: +Math.hypot(bx - p.x, bz - p.z).toFixed(2), bee: cf.beeState, fruit: +cf.level.toFixed(2) };
  });

/** The Great Greenhouse's side panes: how open, and how many bees are on their way in. */
const panes = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const v = [...g.machines.views.values()].find((x) => x.vents);
    return { open: v ? +v.vents.level.toFixed(2) : null, openings: g.machines.greenhouseOpenings().length, bees: g.storyWorld.greenhouseBees.flying };
  });

export default keeperRegion({
  topic: 'story-keepers-glasshouse',
  keeper: 'fern',
  name: 'Fern',
  place: 'Glasshouse Gardens',
  region: 'glasshouse',
  gates: ['g-glasshouse'],
  tier: 4,
  patchName: 'the nursery beds',
  landmarkName: 'the Great Greenhouse',
  pick: 1,
  replyStep: 'hello',
  replyId: 'tap',
  answer: "Careful! That pane's... broken already, isn't it. Never mind.",
  later: "You tapped that pane, remember? That's the one the bee came in through. So... thank you? I think?",
  laterIn: 'patch',
  likes: 'glass',
  keepsake: 'ks-glass',
  meet: true,
  acts: {
    // the tap: Bloombot walks over to the cold frame beside Fern and taps its cracked pane (not from where it stood)
    meet: [
      {
        after: /^I kept every plant/,
        run: async (t, label) => {
          await t.page.waitForFunction(() => {
            const g = window.solarbloom;
            const p = g.storyWorld.coldFrame.entity.getPosition();
            const [bx, , bz] = g.bot.world();
            return Math.hypot(bx - p.x, bz - p.z) <= 1.1;
          }, null, { timeout: 8000 }).catch(() => {});
          await t.settle(450); // (its finger on the pane)
          const f = await frame(t);
          t.log(`${label}: Bloombot at the cold frame for the tap: ${JSON.stringify(f)}`);
          t.expect(f.bot <= 1.1, `${label}: Bloombot should have walked up beside the cold frame to tap its pane (${f.bot} from it)`);
          t.expect(f.bee === 'none' && f.fruit === 0, `${label}: no bee and no fruit yet at the meeting (${JSON.stringify(f)})`);
          await t.shot(`${label}-tap`);
        },
      },
    ],
    // the terrarium's lid lifted off, carried out and set down on the ground beside Bloombot
    friends: [
      {
        after: /Leave the lid off\.$/,
        run: async (t, label) => {
          const lid = () =>
            t.run(() => {
              const g = window.solarbloom;
              const h = g.actors.heldItem;
              const [bx, by, bz] = g.bot.world();
              return h ? { model: h.model, holder: h.holder, lid: h.lid ? { up: +(h.lid.y - by).toFixed(2), out: +Math.hypot(h.lid.x - bx, h.lid.z - bz).toFixed(2) } : null, body: { up: +(h.at.y - by).toFixed(2) } } : null;
            });
          // (by what the hands are doing, not by the clock: a slow headless frame can put the act ahead of the hook)
          const when = (up) =>
            t.page
              .waitForFunction(
                (lifted) => {
                  const g = window.solarbloom;
                  const h = g.actors.heldItem;
                  const by = g.bot.world()[1];
                  // (put away already: no use waiting; not lifted yet: wait on)
                  if (!h) return true;
                  if (!h.lid) return false;
                  return lifted ? h.lid.y - by > h.at.y - by + 0.18 : Math.abs(h.lid.y - by) < 0.12;
                },
                up,
                { timeout: 3000 },
              )
              .catch(() => {});
          await when(true);
          const lifted = await lid();
          t.log(`${label}: the lid lifting off: ${JSON.stringify(lifted)}`);
          await t.shot(`${label}-lid-lifting`);
          t.expect(lifted?.model === 'keepsake-terrarium' && lifted.holder === 'bloombot' && !!lifted.lid, `${label}: Bloombot should hold the terrarium, its lid off in the other hand (${JSON.stringify(lifted)})`);
          t.expect(!!lifted?.lid && lifted.lid.up > lifted.body.up, `${label}: the lid should be lifted up off it (${JSON.stringify(lifted)})`);
          await when(false);
          await t.settle(150);
          const down = await lid();
          t.log(`${label}: the lid set down: ${JSON.stringify(down)}`);
          await t.shot(`${label}-lid-off`);
          t.expect(!!down?.lid && Math.abs(down.lid.up) < 0.12 && down.lid.out > 0.2, `${label}: the lid should be set down on the ground beside Bloombot (${JSON.stringify(down)})`);
          // and where it is (D1): Fern's garden pond behind Bloombot, the Great Greenhouse up on the terrace beyond
          const place = await t.run(() => {
            const g = window.solarbloom;
            const Vec3 = g.camera.entity.getPosition().constructor;
            // (a shot of a place: the box has stepped out of the way, so the whole picture between the bars counts)
            const bar = innerHeight * 0.09;
            const top = g.story.runner.view.place ? innerHeight - bar : (document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight);
            const at = (x, y, z) => {
              const q = g.camera.onScreen(new Vec3(x, y, z), 0);
              return q ? { x: Math.round(q.x), y: Math.round(q.y), seen: q.x > 0 && q.x < innerWidth && q.y > bar && q.y < top } : { seen: false };
            };
            const on = (name, up) => {
              const c = g.story.spot(name);
              return c ? at(c.x, (g.camera.ground(c.x, c.z) ?? 0) + up, c.z) : null;
            };
            const [bx, by, bz] = g.bot.world();
            const ls = g.story.lastShot;
            const k = g.sim.keepers.pose('fern');
            return { pond: on('garden', 0), greenhouse: on('landmark', 2), botFeet: at(bx, by, bz), botHead: at(bx, by + 0.9, bz), shot: ls && { yaw: Math.round(ls.yaw), pitch: ls.pitch, tried: (ls.trace ?? []).map((tr) => `${Math.round(tr.yaw)}/${tr.pitch}:${tr.hidden}`).join(' ') }, cam: { heading: Math.round(g.camera.heading), pitch: Math.round(g.camera.pitch ?? -1), at: [g.camera.entity.getPosition().x, g.camera.entity.getPosition().z].map((v) => +v.toFixed(1)), item: g.story.itemShotOn, beat: g.story.runner.scene && g.story.runner.beat?.kind }, bot: [+g.bot.pose.x.toFixed(1), +g.bot.pose.z.toFixed(1)], fern: [+k.x.toFixed(1), +k.z.toFixed(1)] };
          });
          t.log(`${label}: as the lid comes off: ${JSON.stringify(place)}`);
          t.expect(!!place.pond?.seen && !!place.greenhouse?.seen, `${label}: the garden pond and the Great Greenhouse should both be in the shot (${JSON.stringify(place)})`);
          t.expect(!!place.botFeet?.seen && !!place.botHead?.seen, `${label}: Bloombot should be in the shot head to feet, lifting the lid (${JSON.stringify(place)})`);
        },
      },
    ],
  },
  // the bee: the camera down close on the cold frame as it flies in through the cracked pane, before Fern's line
  patchStart: async (t, label) => {
    await t.page.waitForFunction(() => window.solarbloom.storyWorld.coldFrame.beeState !== 'none', null, { timeout: 15_000 }).catch(() => {});
    const bee = () =>
      t.run(() => {
        const g = window.solarbloom;
        const cf = g.storyWorld.coldFrame;
        const w = cf.beeWorld();
        const q = w && g.camera.onScreen(w, 0);
        return { bee: cf.beeState, fruit: +cf.level.toFixed(2), at: q ? [Math.round(q.x), Math.round(q.y)] : null, kind: g.story.runner.view.kind, place: !!g.story.runner.view.place };
      });
    await t.settle(1300);
    const coming = await bee();
    t.log(`${label}: the bee flying in: ${JSON.stringify(coming)}`);
    await t.shot(`${label}-bee-flying-in`);
    t.expect(coming.bee === 'flying' && !!coming.at, `${label}: the bee should be on screen, flying in (${JSON.stringify(coming)})`);
    t.expect(coming.kind === 'act' && coming.place, `${label}: a shot of the cold frame alone, no box over it (${JSON.stringify(coming)})`);
    await t.page.waitForFunction(() => window.solarbloom.storyWorld.coldFrame.beeState === 'inside', null, { timeout: 6000 }).catch(() => {});
    await t.settle(300);
    const through = await bee();
    t.log(`${label}: the bee through the gap: ${JSON.stringify(through)}`);
    await t.shot(`${label}-bee-through`);
    t.expect(through.bee === 'inside', `${label}: the bee should be in through the crack (${JSON.stringify(through)})`);
  },
  // the Great Greenhouse waking: its side panes swing open, one after another round it, and stay open; bees go in
  atWake: async (t) => {
    let last = -1;
    for (const [ms, name] of [[700, 'panes-opening'], [1300, 'panes-swinging'], [2600, 'panes-open']]) {
      await t.settle(ms);
      const p = await panes(t);
      t.log(`landmark: the greenhouse's panes at ${name}: ${JSON.stringify(p)}`);
      t.expect(p.open !== null && p.open >= last, `landmark: the panes should be there, and only ever open further (${JSON.stringify(p)})`);
      last = p.open ?? last;
      await t.shot(`landmark-${name}`);
    }
  },
  // after the beds' scene the bee lives in the cold frame and the tomatoes have set, ripe
  afterPatch: async (t) => {
    await t.page.waitForFunction(() => window.solarbloom.storyWorld.coldFrame.level >= 1, null, { timeout: 20_000 }).catch(() => {});
    const f = await frame(t);
    t.log(`patch: after the scene the cold frame is ${JSON.stringify(f)}`);
    t.expect(f.bee === 'inside' && f.fruit >= 1, `the bee should live in the cold frame now, and the tomatoes have set (${JSON.stringify(f)})`);
    await t.shot('patch-tomatoes-set');
  },
  things: {
    patch: [
      // as Fern says it, the bee is on its way in through the crack (or just through), then the tomatoes set
      { at: /^A bee got in!/, spot: 'coldframe', name: 'bee-in', bee: ['inside'] },
      { at: /^A bee got in!/, spot: 'coldframe', name: 'tomatoes-setting', wait: 2500, bee: ['inside'], fruit: [0.3, 1] },
      { at: /^The Great Greenhouse, the big one/, spot: 'landmark', name: 'greenhouse-line' },
    ],
    // (the line's own shot of the greenhouse: Fern at the edge of it or off it, the open panes and the bees going in plain)
    landmark: [{ at: /^I opened every pane/, spot: 'landmark', name: 'panes-open', wait: 1800, bees: 2 }],
    friends: [{ at: /^Oh, a present/, spot: 'landmark', name: 'greenhouse-lit' }],
  },
  shot: 'patch',
  firstLine: {
    meet: 'Oh. Five',
    patch: 'A bee got in!',
    landmark: 'I opened every pane',
    friends: 'Oh, a present.',
  },
});
