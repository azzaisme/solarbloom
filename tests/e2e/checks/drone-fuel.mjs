// E23.6.3 (#392): what drones run on, on the real grid and store. A Drone Hub with a Storage chest beside it: with no
// power on its line its drones wait at home; solar panels beside it start them; with no Biomass left in the store they
// finish, dock and say why in the hub's panel; Biomass back, they start again by themselves. Then water: a Gardener
// hub by the park's canal, which starts dry: its drones dock; the canal filled, they start again. Docked drones settle
// on their hub under a small dim glyph of what's missing. Converted from drone-fuel.e2e.mjs.
import { stepUntil, until } from '../lib/bot.mjs';

export default {
  topic: 'drone-fuel',
  about: 'Drones wait for power, dock without Biomass or water, say why in their hub, and start again by themselves.',
  areas: ['drones', 'power', 'water'],
  // a hub and a chest on restored park ground, Biomass in the store, nothing on the hub's line yet
  setup: async (t) => {
    t.state.built = await t.run(() => {
      const g = window.solarbloom;
      const s = g.sim;
      s.state.salvage.tier = 2;
      s.weather.forceForTest('sunny', Infinity); // the panels' output does not hang on the weather here
      for (let x = 8; x < 18; x++)
        for (let z = 12; z < 20; z++) {
          const tl = s.grid.get('g', x, z);
          if (tl.occupantId) continue;
          tl.ground = 'restored';
          tl.pollution = 0;
          tl.bloom = 1;
          s.grid.touch(tl);
        }
      s.inventory.addToStore('biomass', 200);
      for (const [k, v] of Object.entries(s.build.recipe('droneHub'))) s.inventory.addToStore(k, v);
      for (const [k, v] of Object.entries(s.build.recipe('chest'))) s.inventory.addToStore(k, v);
      for (const [k, v] of Object.entries(s.build.recipe('solar'))) s.inventory.addToStore(k, v * 4);
      s.state.salvage.keepers.tide = { step: 'request1' };
      s.state.salvage.keepers.tally = { step: 'request1' }; // solar panels
      g.bot.teleport('g', 12.5, 12.5); // bloombot by the site (the store is in reach through the chest it builds)
      s.bot = { roofId: 'g', x: 12.5, z: 12.5 };
      const why = [s.build.check('droneHub', 'g', 10, 14).reason];
      const hub = s.build.place('droneHub', 'g', 10, 14);
      let chest;
      for (let x = 13; x < 16 && !chest; x++)
        for (let z = 14; z < 18 && !chest; z++) {
          if (s.build.check('chest', 'g', x, z).ok) chest = s.build.place('chest', 'g', x, z);
          else why.push(s.build.check('chest', 'g', x, z).reason);
        }
      return { id: hub?.id, chest: !!chest, why, beside: hub ? !!s.droneFuel.chestBeside(hub) : false };
    });
    t.state.hub = t.state.built.id;
    if (t.state.hub) await until(t, (id) => window.solarbloom.sim.state.drones.some((d) => d.hubId === id), t.state.hub, 30_000);
  },
  checks: {
    'a Drone Hub with a Storage chest beside it can be built in the park': async (t) => {
      const r = t.state.built;
      t.expect(!!r.id && r.chest && r.beside, `the hub and chest: ${JSON.stringify(r)}`);
      t.expect(await t.run((id) => window.solarbloom.sim.state.drones.some((d) => d.hubId === id), r.id), 'the hub has no drones');
    },
    'with no power on its line, the drones wait at home': async (t) => {
      await bring(t, { power: false, biomass: 200 });
      const st = await allBecome(t, 'waitingEnergy');
      t.expect(st.length > 0 && st.every((x) => x === 'waitingEnergy'), `the drones: ${st.join(', ')}`);
    },
    "with no power, the hub's panel says it has no power": async (t) => {
      await bring(t, { power: false, biomass: 200 });
      await allBecome(t, 'waitingEnergy');
      const said = await droneLine(t);
      t.expect(/its Drone Hub has no power/.test(said), `the hub's panel says "${said}"`);
      await closePanel(t);
    },
    'solar panels beside the hub power it, with room for a Restorer at work': async (t) => {
      await bring(t, { power: false, biomass: 200 });
      const lit = await power(t);
      t.expect(lit.panels > 0 && lit.powered && lit.room >= lit.want, `the hub's line: ${JSON.stringify(lit)}`);
    },
    'powered, the drones go to work by themselves': async (t) => {
      await bring(t, { power: false, biomass: 200 });
      await allBecome(t, 'waitingEnergy');
      await power(t);
      const st = await allBecome(t, 'waitingEnergy', true);
      t.expect(st.length > 0 && st.every((x) => x !== 'waitingEnergy' && x !== 'docked'), `the drones: ${st.join(', ')}`);
    },
    "drones at work draw their Restorer's power from the line": async (t) => {
      await bring(t, { biomass: 200 });
      await power(t);
      // a drone at work draws its Restorer's power from the line (napping or docked, nothing)
      const drew = await stepUntil(
        t,
        (id) => {
          const s = window.solarbloom.sim, hub = s.machine(id);
          const out = s.state.drones.filter((d) => d.hubId === id && d.mode !== 'idle' && d.mode !== 'cooldown').length;
          return out > 0 && s.power.draw(hub) === out * s.droneFuel.supply('restorer').power && { out, draw: s.power.draw(hub) };
        },
        t.state.hub,
        { max: 120, chunk: 0.25 },
      );
      t.expect(!!drew, 'no drone at work drew its Restorer\'s power from the line in 2 minutes of game time');
    },
    'Restorers take Biomass from the store as they work': async (t) => {
      await bring(t, { biomass: 200 });
      await power(t);
      await stepUntil(t, () => window.solarbloom.sim.inventory.stored('biomass') < 200, undefined, { max: 300 });
      const left = await t.run(() => window.solarbloom.sim.inventory.stored('biomass'));
      t.expect(left < 200, `the store still holds ${left} Biomass of 200`);
    },
    "with no Biomass in the store, the hub's drones dock": async (t) => {
      const st = await docked(t);
      t.expect(st.length > 0 && st.every((x) => x === 'docked'), `the drones: ${st.join(', ')}`);
    },
    "with no Biomass, the hub's panel says it waits for Greens": async (t) => {
      await docked(t);
      const said = await droneLine(t);
      t.expect(/waiting at home for Greens: put some in a chest/.test(said), `the hub's panel says "${said}"`);
      await closePanel(t);
    },
    'docked drones settle on their hub under the Biomass glyph': async (t) => {
      await docked(t);
      await stepUntil(t, (id) => window.solarbloom.sim.state.drones.filter((d) => d.hubId === id).every((d) => d.mode === 'idle'), t.state.hub, { max: 120 });
      // no panel; photo mode frees the camera from bloombot, which steps out of the picture, and the view closes on
      // the hub, its drones and the chest
      const { x, z } = await t.run((id) => {
        const g = window.solarbloom, s = g.sim;
        g.select(undefined);
        const hub = s.machine(id), chest = s.droneFuel.chestBeside(hub);
        g.photo.hideBot = true;
        g.photo.clean = true; // nothing but the picture: no controls bar
        g.photo.enter();
        return { x: (hub.x + hub.size / 2 + chest.x + 0.5) / 2, z: (hub.z + hub.size / 2 + chest.z + 0.5) / 2 };
      }, t.state.hub);
      try {
        await t.settle(300);
        await t.run(({ x, z }) => {
          const cam = window.solarbloom.camera;
          // the chase camera looks a little past its goal: set the goal a step toward the camera so the hub sits mid-frame
          const yr = (cam.yaw * Math.PI) / 180, back = 2.2;
          cam.goal.set(x + Math.sin(yr) * back, (cam.ground?.(x, z) ?? cam.goal.y) + 0.6, z + Math.cos(yr) * back);
          cam.zoomGoal = 4.6; // bigger is closer
          cam.follow = 6;
        }, { x, z });
        // the drones' glyphs and the camera settle with frames
        await until(t, (id) => {
          const g = window.solarbloom;
          return g.sim.state.drones.filter((d) => d.hubId === id).every((d) => g.drones.views.get(d.id)?.glyph?.root?.enabled);
        }, t.state.hub, 5_000);
        await t.settle(1200);
        const cue = await t.run((id) => {
          const g = window.solarbloom;
          const out = g.sim.state.drones
            .filter((d) => d.hubId === id)
            .map((d) => {
              const v = g.drones.views.get(d.id);
              return { mode: d.mode, glyph: v?.glyph?.root?.enabled ?? null, kind: v?.glyph?.kind ?? null, at: [+d.px.toFixed(1), +d.pz.toFixed(1)] };
            });
          return { out, panel: !!document.querySelector('#inspect')?.offsetParent };
        }, t.state.hub);
        t.expect(cue.out.length > 0 && cue.out.every((c) => c.glyph && c.kind === 'biomass') && !cue.panel, `the docked drones: ${JSON.stringify(cue)}`);
        await t.shot('docked');
      } finally {
        await t.run(() => {
          const g = window.solarbloom;
          g.photo.exit();
          g.photo.hideBot = false;
          g.photo.clean = false;
        });
      }
    },
    'Biomass back in the store, the drones start again by themselves': async (t) => {
      await docked(t);
      await t.run(() => window.solarbloom.sim.inventory.addToStore('biomass', 50));
      const st = await allBecome(t, 'docked', true);
      t.expect(st.length > 0 && st.every((x) => x !== 'docked' && x !== 'waitingEnergy'), `the drones: ${st.join(', ')}`);
      await t.shot('back');
    },

    // ── water: a Gardener hub by the park's canal ──
    'a Gardener hub can stand by the dry canal on panels of its own': async (t) => {
      const wet = await gardenerHub(t);
      t.expect(!!wet.id && wet.chose && wet.powered && wet.water === 0, `the Gardener hub: ${JSON.stringify(wet)}`);
    },
    'with the canal dry, the Gardeners dock': async (t) => {
      const w = await dryCanal(t);
      t.expect(w.length > 0 && w.every((x) => x === 'docked'), `the Gardeners: ${w.join(', ')}`);
    },
    'with the canal dry, the Gardener hub is short of water': async (t) => {
      const wet = await gardenerHub(t);
      await dryCanal(t);
      const short = await t.run(({ id, c }) => ({ short: window.solarbloom.sim.droneFuel.short(window.solarbloom.sim.machine(id), 'gardener'), water: window.solarbloom.sim.water.amountOf(c) }), { id: wet.id, c: wet.canal });
      t.expect(short.short === 'water' && short.water < 1, `what the hub is short of: ${JSON.stringify(short)}`);
    },
    'the canal filled, the Gardeners start again by themselves': async (t) => {
      const wet = await gardenerHub(t);
      await dryCanal(t);
      // rain (here, a fill)
      await t.run((c) => window.solarbloom.sim.water.fill(c, 40), wet.canal);
      const w = await allBecome(t, 'docked', true, wet.id);
      t.expect(w.length > 0 && w.every((x) => x !== 'docked' && x !== 'waitingEnergy'), `the Gardeners: ${w.join(', ')}`);
    },
  },
};

/** The statuses of a hub's drones. */
const statuses = (t, id) => t.run((id) => window.solarbloom.sim.state.drones.filter((d) => d.hubId === id).map((d) => window.solarbloom.sim.drones.statusOf(d)), id);

/** Runs game time until every drone of the hub is `want` (or, with `not`, none is); returns their statuses then. */
async function allBecome(t, want, not = false, id = t.state.hub) {
  await stepUntil(
    t,
    ({ id, want, not }) => {
      const s = window.solarbloom.sim, ds = s.state.drones.filter((d) => d.hubId === id);
      return ds.length > 0 && ds.every((d) => (s.drones.statusOf(d) === want) !== not);
    },
    { id, want, not },
    { max: 180, chunk: 0.5 },
  );
  return statuses(t, id);
}

/** The first hub's power and the store's Biomass: `power` false takes its panels away; `biomass` sets the store's. */
async function bring(t, { power, biomass }) {
  if (!t.state.hub) t.fail(`no hub was built: ${JSON.stringify(t.state.built)}`);
  await t.run(({ id, power, biomass }) => {
    const s = window.solarbloom.sim, hub = s.machine(id);
    if (power === false) {
      // (their recipe comes back to the backpack, for the next panels)
      for (const m of s.state.machines.filter((m) => m.type === 'solar' && m.x >= hub.x - 3 && m.x <= hub.x + hub.size + 2 && m.z >= hub.z - 3 && m.z <= hub.z + hub.size + 2)) s.build.remove(m.id);
      s.power.invalidate();
    }
    if (biomass !== undefined) {
      const inv = s.inventory;
      inv.takeFromStore('biomass', inv.stored('biomass'));
      inv.addToStore('biomass', biomass);
    }
  }, { id: t.state.hub, power, biomass });
}

/** Solar panels beside the first hub until the grid powers it (panels join a line by touching). */
const power = (t) =>
  t.run((id) => {
    const s = window.solarbloom.sim, hub = s.machine(id);
    s.power.invalidate();
    if (s.power.isPowered(hub)) return { panels: 0, powered: true, room: s.power.headroom(hub), want: s.droneFuel.supply('restorer').power, already: true };
    // bloombot by the site, three panels' worth in the backpack
    window.solarbloom.bot.teleport('g', 12.5, 12.5);
    s.bot = { roofId: 'g', x: 12.5, z: 12.5 };
    for (const [k, v] of Object.entries(s.build.recipe('solar'))) if (s.inventory.count(k) < v * 3) s.inventory.add(k, v * 3 - s.inventory.count(k));
    let n = 0;
    const why = new Set();
    // the tiles touching the hub's sides, then each new panel's
    for (let ring = 0; ring < 3 && n < 3; ring++)
      for (let x = hub.x - 1 - ring; x <= hub.x + hub.size + ring && n < 3; x++)
        for (let z = hub.z - 1 - ring; z <= hub.z + hub.size + ring && n < 3; z++) {
          const c = s.build.check('solar', 'g', x, z);
          if (!c.ok) why.add(c.reason);
          else if (s.build.place('solar', 'g', x, z) && (s.power.invalidate(), s.power.isPowered(hub) || n < 2)) n++;
        }
    s.power.invalidate();
    return { panels: n, powered: s.power.isPowered(hub), room: s.power.headroom(hub), want: s.droneFuel.supply('restorer').power, why: [...why] };
  }, t.state.hub);

/** The first hub powered, its drones out at work, then the store emptied of Biomass until they dock. */
async function docked(t) {
  await bring(t, { biomass: 200 });
  await power(t);
  await allBecome(t, 'waitingEnergy', true);
  await bring(t, { biomass: 0 });
  return allBecome(t, 'docked');
}

/** The hub's panel, opened, and its first drone's line. */
async function droneLine(t) {
  await t.run((id) => window.solarbloom.select(id), t.state.hub);
  await until(t, () => /Drone 1/.test(document.querySelector('#inspect')?.innerText ?? ''), undefined, 5_000);
  return t.run(() => (document.querySelector('#inspect')?.innerText.match(/Drone 1[^\n]*/) ?? [''])[0]);
}

const closePanel = (t) => t.run(() => window.solarbloom.select(undefined));

/**
 * A second hub, on the Gardener role, beside the park's canal (which starts dry), with solar panels of its own
 * (set down once per game).
 */
async function gardenerHub(t) {
  if (t.state.wet) return t.state.wet;
  t.state.wet = await t.run(() => {
    const g = window.solarbloom, s = g.sim;
    let canal, tiles = [];
    for (let x = 0; x < 120; x++)
      for (let z = 0; z < 120; z++) {
        const tl = s.grid.get('g', x, z), b = tl && s.water.bodyAt(tl);
        if (b && (!canal || b.id === canal.id)) {
          canal = b;
          tiles.push([x, z]);
        }
      }
    if (!canal) return { why: 'no water body on the ground' };
    const area = s.areas.areaOf({ roofId: 'g', x: tiles[0][0], z: tiles[0][1] });
    if (area) {
      s.areas.reveal(area);
      if (s.state.areas[area]) s.state.areas[area].sealed = false;
    }
    for (const [wx, wz] of tiles)
      for (let x = wx - 4; x <= wx + 4; x++)
        for (let z = wz - 4; z <= wz + 4; z++) {
          const tl = s.grid.get('g', x, z);
          if (!tl || tl.occupantId || s.water.bodyAt(tl)) continue;
          tl.ground = 'restored';
          tl.pollution = 0;
          s.grid.touch(tl);
        }
    s.water.draw(canal.id, s.water.amountOf(canal.id)); // dry, as the canal starts
    for (const [k, v] of Object.entries(s.build.recipe('droneHub'))) s.inventory.add(k, v);
    for (const [k, v] of Object.entries(s.build.recipe('solar'))) s.inventory.add(k, v * 3);
    const why = new Set();
    let hub;
    for (const [wx, wz] of tiles) {
      for (const [dx, dz] of [[1, -1], [-2, -1], [-1, 1], [-1, -2], [2, -1], [-1, 2], [-3, -1], [-1, -3]]) {
        const x = wx + dx, z = wz + dz;
        g.bot.teleport('g', x + 1, z + 3.5);
        s.bot = { roofId: 'g', x: g.bot.pose.x, z: g.bot.pose.z };
        const c = s.build.check('droneHub', 'g', x, z);
        if (!c.ok) {
          why.add(c.reason);
          continue;
        }
        hub = s.build.place('droneHub', 'g', x, z);
        if (hub && s.droneFuel.waterBeside(hub, 0)) break;
        if (hub) s.build.remove(hub.id);
        hub = undefined;
      }
      if (hub) break;
    }
    if (!hub) return { why: [...why].slice(0, 6) };
    (hub.roles ??= []).push('gardener'); // the Gardener's unlock (a Water Condenser built) is not what this checks
    const chose = s.roles.choose(hub.id, 'gardener');
    let n = 0;
    for (let ring = 0; ring < 3 && n < 3; ring++)
      for (let x = hub.x - 1 - ring; x <= hub.x + hub.size + ring && n < 3; x++)
        for (let z = hub.z - 1 - ring; z <= hub.z + hub.size + ring && n < 3; z++)
          if (s.build.check('solar', 'g', x, z).ok && s.build.place('solar', 'g', x, z)) n++;
    s.power.invalidate();
    return { id: hub.id, canal: canal.id, area, chose, panels: n, powered: s.power.isPowered(hub), water: s.water.amountOf(canal.id) };
  });
  if (t.state.wet.id) await until(t, (id) => window.solarbloom.sim.state.drones.some((d) => d.hubId === id), t.state.wet.id, 30_000);
  return t.state.wet;
}

/** The canal drained and game time run until the Gardeners dock; returns their statuses. */
async function dryCanal(t) {
  const wet = await gardenerHub(t);
  if (!wet.id) t.fail(`no Gardener hub could be built: ${JSON.stringify(wet)}`);
  await t.run((c) => {
    const w = window.solarbloom.sim.water;
    w.draw(c, w.amountOf(c));
  }, wet.canal);
  return allBecome(t, 'docked', false, wet.id);
}
