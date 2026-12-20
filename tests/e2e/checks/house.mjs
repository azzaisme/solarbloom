// #782: Bloombot's house in the real game, from the ruined shed to the Home: mended at the fountain's first step, in
// and out by its door, its furniture's prompts, each level's look and room, "Go home", and a reload keeping it all.
import { waitForGame } from '../lib/start-game.mjs';
import { atLevel, goIn, goOut, growTo, HOUSE_NAMES, HOUSE_SETTINGS, keyOf, levelOf, press, prompt, recordToasts, restart, reviewShot, stand, toastLike, toastLog } from '../lib/house.mjs';

/** The fountain's first step and plenty in the chests, some of the park green; the gift is another topic's. */
const prep = async (t) => {
  await t.run(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.tier = 1;
    g.sim.journal.readNote('shed'); // #984: his note on the shed's door read first (story-notes checks it)
    g.cozyCheckAt = Infinity; // the gift's toast is house-decor's
    for (const m of ['scrap', 'timber', 'glass', 'clay', 'gears', 'copper', 'sunstone']) sv.store[m] = 400;
    let n = 0;
    for (const t of g.sim.areas.tiles('park')) {
      if (n >= 90) break;
      if (t.blocked || t.occupantId || t.feature === 'water') continue;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = Math.max(1, t.bloom);
      g.sim.grid.touch(t);
      n++;
    }
    g.chunks.markAll();
  });
};

/** A view of the house from the park, south of its door, looking down at its front and roof (or its garden). */
const view = async (t, name, v) => {
  await t.run((v) => {
    const g = window.solarbloom;
    g.bot.teleport('g', v.x, v.z);
    g.bot.faceToward(v.fx, v.fz);
    g.camera.recentre?.();
    g.camera.zoomTo(v.zoom);
    g.camera.pitchBy(v.pitch);
  }, v);
  await t.settle(1500);
  await t.shot(name);
  await t.run((p) => window.solarbloom.camera.pitchBy(-p), v.pitch);
};
const houseShot = (t, name) => view(t, name, { x: 4.5, z: 7.5, fx: 1, fz: 3, zoom: 0.7, pitch: 35 });
/** The House's fenced garden, west of it: Bloombot stands in it. */
const gardenShot = (t, name) => view(t, name, { x: 1, z: 7, fx: 1, fz: 2, zoom: 0.9, pitch: 30 });

/** The mend panel opened at the front wall with the real key (the house still the ruined shed). */
const openMend = async (t) => {
  await atLevel(t, 0, { inside: false });
  await stand(t.page, 'g', 3.5, 5.5, Math.PI);
  await press(t.page, await keyOf(t.page, 'interact'));
  await t.page.waitForFunction(() => /Mend it into a little shed/.test(document.body.innerText), null, { timeout: 10_000 }).catch(() => {});
};
const closePanels = async (t) => {
  for (let i = 0; i < 3 && (await t.run(() => !!document.querySelector('#ocPanel.open'))); i++) {
    await t.page.keyboard.press('Escape');
    await t.settle(200);
  }
};

/** Grows to `level` (from the one below), then in by the door: the room's size and its furniture. */
const grownRoom = (level) => async (t) => {
  await atLevel(t, level - 1, { inside: false });
  await growTo(t.page, level, { inside: false }); // the real delivery, Bloombot at the door in reach of the chests
  await houseShot(t, `house-${level}-${HOUSE_NAMES[level]}`);
  if (level === 3) await gardenShot(t, 'house-3-garden');
  await goIn(t.page);
  const s = await t.run(() => ({ roof: window.solarbloom.bot.pose.roofId, room: window.solarbloom.sim.grid.layer('house')?.width, furniture: window.solarbloom.sim.house.furniture().map((f) => f.id).join(',') }));
  t.expect(s.roof === 'house' && s.room === [0, 6, 8, 10, 12][level], `the ${HOUSE_NAMES[level]}: a ${s.room} × ${s.room} room (${s.furniture})`);
  await reviewShot(t, `inside-${level}-${HOUSE_NAMES[level]}`);
};

/** Faces a piece in the Shed (or the Cottage) and reads the prompt. */
const facing = async (t, level, x, z, dir) => {
  await atLevel(t, level);
  await t.run(() => window.solarbloom.selectTool('inspect'));
  await stand(t.page, 'house', x, z, dir);
  return prompt(t.page);
};

/** A decoration inside the house (one is put down if there is none). */
const somethingInside = async (t) => {
  const n = await t.run(() => window.solarbloom.cozy.decorations().filter((d) => d.roofId === 'house').length);
  if (n) return;
  const no = await t.run(() => {
    const g = window.solarbloom;
    const sv = g.sim.state.salvage;
    sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'pot'])].sort();
    return g.cozy.placeDecor('pot', 0, 'house', 2, 2);
  });
  if (no) t.fail(`no pot could go down inside: ${no}`);
};

export default {
  topic: 'house',
  about: "Bloombot's house: mended at the fountain's first step, in and out by its door, each level's room, Go home, and kept by a reload.",
  areas: ['house', 'save'],
  query: 'gfx=low',
  settings: HOUSE_SETTINGS,
  setup: async (t) => {
    t.state.query = 'gfx=low';
    t.state.prep = prep;
    await recordToasts(t.page);
    await prep(t);
  },
  checks: {
    'a new garden has the ruined shed, with no inside': async (t) => {
      await atLevel(t, 0, { inside: false });
      const s = await t.run(() => ({ level: window.solarbloom.sim.house.level, inside: window.solarbloom.sim.house.hasInside() }));
      t.expect(s.level === 0 && !s.inside, `level ${s.level}, inside ${s.inside}`);
      await houseShot(t, 'house-0-ruined');
    },
    'its front wall offers "Mend the house"': async (t) => {
      await atLevel(t, 0, { inside: false });
      await stand(t.page, 'g', 3.5, 5.5, Math.PI);
      const p = await prompt(t.page);
      t.expect(/Mend the house/.test(p) && !/[{}]/.test(p), `at its front wall the prompt reads "${p}"`);
    },
    'the mend panel shows what the Shed needs and what it brings': async (t) => {
      await openMend(t);
      const panel = await t.run(() => document.querySelector('#ocPanel.open')?.innerText.replace(/\s+/g, ' ') ?? document.body.innerText.replace(/\s+/g, ' '));
      t.expect(/0 of 15/.test(panel) && /Timber/.test(panel) && /A bed/.test(panel) && /12 decorations/.test(panel), `the panel: "${panel.slice(0, 200)}"`);
      await t.shot('house-panel');
      await closePanels(t);
    },
    '"Give all I have" mends it into the Shed': async (t) => {
      await openMend(t);
      await t.page.click('[data-act="giveAll"]');
      await t.page.waitForFunction(() => window.solarbloom.sim.house.level === 1, null, { timeout: 10_000 }).catch(() => {});
      t.expect((await levelOf(t.page)) === 1, `level ${await levelOf(t.page)}`);
      await closePanels(t);
    },
    "the Shed's toast names the key to go inside": async (t) => {
      // the toast of the mend just made (or of one made here, on a fresh garden). The delivery is made the way growTo
      // makes it, Bloombot at the door: "Give all" takes from the chests only when Bloombot is in reach of them, so a
      // bare giveAll from where a fresh garden starts hands nothing in, and the house never grows
      const shed = /house is a shed now/i;
      if ((await levelOf(t.page)) > 0 && !(await toastLog(t.page)).some((x) => shed.test(x))) await restart(t);
      if ((await levelOf(t.page)) === 0) await growTo(t.page, 1, { inside: false });
      const t1 = await toastLike(t.page, shed);
      const seen = t1 ? '' : ` (level ${await levelOf(t.page)}; toasts recorded: ${(await toastLog(t.page)).map((x) => `"${x.slice(0, 60)}"`).join(' | ') || 'none'})`;
      t.expect(shed.test(t1) && /press [A-Z]/i.test(t1) && !/[{}]/.test(t1), `the toast: "${t1.slice(0, 150)}"${seen}`);
      await houseShot(t, 'house-1-shed');
    },
    'the Shed\'s door offers "Go inside the shed"': async (t) => {
      await atLevel(t, 1, { inside: false });
      await stand(t.page, 'g', 4.5, 6.5, Math.PI);
      const p = await prompt(t.page);
      t.expect(/Go inside the shed/.test(p), `at the door the prompt reads "${p}"`);
    },
    "the real key at the door goes in: the Shed's room, drawn, with the indoor camera": async (t) => {
      await atLevel(t, 1, { inside: false });
      await stand(t.page, 'g', 4.5, 6.5, Math.PI);
      await press(t.page, await keyOf(t.page, 'interact'));
      await t.page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'house' && window.solarbloom.camera.isIndoors, null, { timeout: 10_000 }).catch(() => {});
      const s = await t.run(() => {
        const g = window.solarbloom;
        return { roof: g.bot.pose.roofId, indoors: g.camera.isIndoors, room: g.sim.grid.layer('house')?.width, shown: !!g.houseInside?.visible };
      });
      t.expect(s.roof === 'house' && s.indoors && s.room === 6 && s.shown, `inside: ${JSON.stringify(s)}`);
      await t.settle(1000);
      await reviewShot(t, 'inside-1-shed');
    },
    'no rain or snow falls inside': async (t) => {
      await atLevel(t, 1);
      t.expect(await t.run(() => !!window.solarbloom.weatherLook().indoors), 'the weather inside is not the indoor look');
    },
    "a Flower pot goes down on the floor inside with Bloombot's key": async (t) => {
      await atLevel(t, 1);
      await t.run(() => {
        const g = window.solarbloom;
        const sv = g.sim.state.salvage;
        sv.decorMade = [...new Set([...(sv.decorMade ?? []), 'pot', 'flowerbed', 'bench'])].sort();
        const d = g.cozy.decorAt('house', 2, 2);
        if (d) g.cozy.removeDecor('house', 2, 2);
      });
      await stand(t.page, 'house', 2.5, 3.5, Math.PI);
      await t.run(() => window.solarbloom.selectTool('decor:pot'));
      await t.settle(500);
      await press(t.page, await keyOf(t.page, 'pulse'));
      await t.page.waitForFunction(() => !!window.solarbloom.cozy.decorAt('house', 2, 2), null, { timeout: 10_000, polling: 100 }).catch(() => {});
      const placed = await t.run(() => window.solarbloom.cozy.decorAt('house', 2, 2)?.kind ?? null);
      t.expect(placed === 'pot', `on the floor at 2,2: ${placed}`);
      await t.run(() => window.solarbloom.selectTool('inspect'));
    },
    'facing the bed by day, it says it is for the night': async (t) => {
      const p = await facing(t, 1, 0.5, 2.5, Math.PI);
      t.expect(/Sleep until morning/.test(p) || /bed is for the night/i.test(p), `facing the bed: "${p}"`);
    },
    'facing the radio offers to listen': async (t) => {
      await atLevel(t, 1);
      const radioX = await t.run(() => window.solarbloom.sim.house.furniture().find((f) => f.id === 'radio').x);
      const p = await facing(t, 1, radioX + 0.5, 1.5, Math.PI);
      t.expect(/Listen to the radio/.test(p), `facing the radio: "${p}"`);
    },
    'facing the chest offers to open it': async (t) => {
      const p = await facing(t, 1, 5.5, 1.5, Math.PI);
      t.expect(/Open the chest/.test(p), `facing the chest: "${p}"`);
      await reviewShot(t, 'inside-1-decorated');
    },
    'at the door inside the prompt offers "Go outside"': async (t) => {
      const p = await facing(t, 1, 3.5, 4.5, 0);
      t.expect(/Go outside/.test(p), `at the door inside: "${p}"`);
    },
    'the real key at the door inside brings Bloombot out: the outdoor camera back, the room hidden': async (t) => {
      await facing(t, 1, 3.5, 4.5, 0);
      await press(t.page, await keyOf(t.page, 'interact'));
      await t.page.waitForFunction(() => window.solarbloom.bot.pose.roofId === 'g', null, { timeout: 10_000 }).catch(() => {});
      const s = await t.run(() => ({ roof: window.solarbloom.bot.pose.roofId, indoors: window.solarbloom.camera.isIndoors, shown: !!window.solarbloom.houseInside?.visible }));
      t.expect(s.roof === 'g' && !s.indoors && !s.shown, `out: ${JSON.stringify(s)}`);
    },
    'the Cottage has its own look and an 8 × 8 room': grownRoom(2),
    "facing the Cottage's keepsake shelf offers a look": async (t) => {
      await atLevel(t, 2);
      const shelf = await t.run(() => window.solarbloom.sim.house.furniture().find((f) => f.id === 'shelf'));
      const p = await facing(t, 2, shelf.x - 0.5, shelf.z + 0.5, Math.PI / 2);
      t.expect(/Look at the keepsake shelf/.test(p), `facing the shelf: "${p}"`);
    },
    "facing the Cottage's desk offers the journal": async (t) => {
      const p = await facing(t, 2, 1.5, 3.5, -Math.PI / 2);
      t.expect(/Read your journal/.test(p), `facing the desk: "${p}"`);
    },
    'the House has its own look, a fenced garden and a 10 × 10 room': grownRoom(3),
    'the Home has its own look and a 12 × 12 room': grownRoom(4),
    'a decoration put down inside the Shed is still there after three growths': async (t) => {
      // in the run of checks, the pot put down in the Shed above; on its own, one put down here
      if ((await levelOf(t.page)) < 4 || !(await t.run(() => window.solarbloom.cozy.decorations().some((d) => d.roofId === 'house')))) {
        await atLevel(t, 1);
        await somethingInside(t);
        await growTo(t.page, 4);
      }
      const n = await t.run(() => window.solarbloom.cozy.decorations().filter((d) => d.roofId === 'house').length);
      t.expect(n >= 1, `${n} inside`);
    },
    'the menu offers "Go home" once the house is a Home': async (t) => {
      await growTo(t.page, 4, { inside: false });
      await openMenuFarAway(t);
      t.expect(await t.run(() => !document.querySelector('#menu-home')?.hidden), 'no "Go home" in the menu');
      await t.shot('menu-go-home');
      await t.page.keyboard.press('Escape');
      await t.page.waitForFunction(() => !document.querySelector('#menu')?.classList.contains('open'), null, { timeout: 5_000 }).catch(() => {});
    },
    '"Go home" brings Bloombot to its doorstep from far away': async (t) => {
      await growTo(t.page, 4, { inside: false });
      await openMenuFarAway(t);
      await t.page.click('#menu-home');
      await t.page.waitForFunction(() => Math.abs(window.solarbloom.bot.pose.x - 4.5) < 0.6, null, { timeout: 10_000 }).catch(() => {});
      const s = await t.run(() => ({ x: window.solarbloom.bot.pose.x, z: window.solarbloom.bot.pose.z, roof: window.solarbloom.bot.pose.roofId }));
      t.expect(s.roof === 'g' && Math.abs(s.x - 4.5) < 0.6 && Math.abs(s.z - 5.6) < 0.8, `Bloombot at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} on ${s.roof}`);
      if (await t.run(() => document.querySelector('#menu')?.classList.contains('open'))) await t.page.keyboard.press('Escape');
    },
    'a reload keeps the Home, its room and what stands in it': async (t) => {
      await growTo(t.page, 4);
      await somethingInside(t);
      await t.run(() => window.solarbloom.saveNow?.());
      await t.page.goto(`${t.base}/?slot=1&gfx=low`);
      await waitForGame(t.page);
      await t.page.waitForFunction(() => window.solarbloom.sim.grid.layer('house')?.width > 0, null, { timeout: 10_000 }).catch(() => {});
      const s = await t.run(() => ({ level: window.solarbloom.sim.house.level, room: window.solarbloom.sim.grid.layer('house')?.width, inside: window.solarbloom.cozy.decorations().filter((d) => d.roofId === 'house').length }));
      t.expect(s.level === 4 && s.room === 12 && s.inside >= 1, `after a reload: ${JSON.stringify(s)}`);
    },
  },
};

/** Bloombot far from the house, hands free, and the menu opened with Esc (Esc puts a tool in hand back first). */
async function openMenuFarAway(t) {
  await goOut(t.page);
  await stand(t.page, 'g', 9.5, 12.5, 0);
  for (let i = 0; i < 4 && !(await t.run(() => document.querySelector('#menu')?.classList.contains('open'))); i++) {
    await t.page.keyboard.press('Escape');
    await t.settle(300);
  }
  await t.page.waitForFunction(() => document.querySelector('#menu')?.classList.contains('open'), null, { timeout: 10_000 });
}
