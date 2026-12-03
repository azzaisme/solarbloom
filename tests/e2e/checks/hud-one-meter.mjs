// E23.1.4 (#368): charge is the only meter on screen (epic rule 4). A fresh game, then a busy one (every fountain step
// open, a full backpack, machines built, drones out, a bloom chain, a Lucky Cat found), with "Show numbers" off and on,
// at desktop and phone size. Anything else on screen that reads like a resource meter fails it:
//   - any visible meter, progress bar or `[data-res]` row other than the charge;
//   - any energy / water / biomass amount or rate in the HUD's text (a number beside the icons or those words, "/s",
//     "per second");
//   - the old resource bars or harvest button anywhere in the page.

/** Everything on screen that could be a resource meter (runs in the page). */
function scan() {
  const shown = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (e.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const charge = document.querySelector('#chargeRow');
  const inCharge = (el) => !!charge && (el === charge || charge.contains(el));
  const meters = [...document.querySelectorAll('meter, progress, [role="meter"], [role="progressbar"], [data-res]')]
    .filter(shown)
    .filter((el) => !inCharge(el))
    .map((el) => el.id || el.className || el.tagName);
  const rows = [...document.querySelectorAll('#res > *')].filter(shown).map((el) => el.id || el.className);
  const old = ['#bars', '.bar-energy', '.bar-water', '#harvestBtn', '[data-res="energy"]', '[data-res="water"]', '[data-res="biomass"]'].filter((s) => document.querySelector(s));
  // The HUD's own text (menus the player opens on purpose, like the backpack, list items, not meters)
  const hudText = [...document.querySelectorAll('#hud > *, #res, #obj, #buildbar, #toasts, #dock, #inspect')]
    .filter(shown)
    .map((el) => el.innerText)
    .join('\n');
  const RATE = /(\d[\d.,]*\s*[kKmM]?\s*(⚡|💧|🌿))|((⚡|💧|🌿)\s*[+\-×]?\d)|\b(energy|water|biomass)\s*[:+\-×]?\s*\d|\d+(\.\d+)?\s*\/\s*s\b|per second|\/min\b/gi;
  const bad = [...new Set(hudText.match(RATE) ?? [])];
  return { meters, rows, old, bad, chargeShown: !!charge && shown(charge) };
}

/** Sets "Show numbers" as the Settings screen does (saved, then applied). */
async function numbers(t, on) {
  await t.run((on) => {
    const g = window.solarbloom;
    g.settings.showNumbers = on;
    localStorage.setItem('solarbloom.settings', JSON.stringify(g.settings));
    g.applySettings();
  }, on);
  await t.settle(300);
}

/** A busy game: every step open, a full backpack, machines on restored ground, a bloom chain, a Lucky Cat (once). */
async function busy(t) {
  if (await t.run(() => window.__busy)) return;
  await t.run(() => {
    window.__busy = true;
    const g = window.solarbloom;
    const s = g.sim;
    const sv = s.state.salvage;
    sv.tier = Math.max(sv.tier, 4);
    for (const m of Object.keys(sv.pack).concat(['scrap', 'seeds', 'copper', 'timber', 'glass', 'clay', 'gears', 'sunstone', 'biomass', 'food'])) sv.pack[m] = 40;
    // restore a patch by the fountain and build on it, so the grid, drones and condensers run
    const b = s.state.bot;
    const near = s.grid.tilesOf('ground').filter((t) => !t.blocked && !t.occupantId && Math.hypot(t.x - b.x, t.z - b.z) < 9);
    for (const t of near) {
      t.ground = 'restored';
      t.bloom = Math.max(1, t.bloom);
      t.pollution = 0;
      s.grid.touch(t);
    }
    const place = (type) => {
      for (const t of near) if (!t.occupantId && s.build.place(type, t.roofId, t.x, t.z)) return true;
      return false;
    };
    for (const type of ['solar', 'solar', 'battery', 'condenser', 'droneHub', 'relay', 'pollinator']) place(type);
    s.advance(20);
    // a bloom chain and a Lucky Cat
    const dead = s.grid.tilesOf('ground').find((t) => !t.blocked && !t.occupantId && t.ground !== 'restored' && Math.hypot(t.x - b.x, t.z - b.z) < 14);
    if (dead) s.restoration.complete(dead, 'pulse');
    s.state.cat.found = Math.max(1, s.state.cat.found);
    s.state.cat.active = undefined;
    if (s.cat.spawn()) s.cat.claim();
  });
  await t.settle(2500); // the HUD catches up with all of it (toasts, the objective, the drones)
}

/** A check: the charge is the only meter, on a fresh or busy game, with numbers off or on. */
const oneMeter = (phase, on, size) => async (t) => {
  if (phase === 'fresh' && (await t.run(() => window.__busy))) t.fail('this game is already busy (run the fresh checks first)');
  await numbers(t, on);
  if (phase === 'busy') await busy(t);
  const r = await t.run(scan);
  t.expect(r.chargeShown, 'the charge meter is not on screen');
  t.expect(!r.meters.length, `other meters: ${r.meters.join(', ')}`);
  t.expect(r.rows.every((x) => x === 'chargeRow'), `the resource strip holds ${r.rows.join(', ')}`);
  t.expect(!r.old.length, `old bars or harvest button: ${r.old.join(', ')}`);
  t.expect(!r.bad.length, `resource amounts or rates in the HUD: ${r.bad.join(' | ')}`);
  await t.shot(`${size}${on ? '-numbers' : ''}-${phase}`);
  await numbers(t, false);
};

/** The scan itself: a planted energy row and a rate in the HUD must be caught (so a pass means something). */
const catches = async (t) => {
  const caught = await t.run((scanSrc) => {
    const scan = new Function(`return (${scanSrc})()`);
    const row = document.createElement('div');
    row.dataset.res = 'energy';
    row.textContent = '⚡ 120 · +3.5/s';
    row.style.cssText = 'width:80px;height:20px';
    document.querySelector('#res').appendChild(row);
    const r = scan();
    row.remove();
    return r.meters.length > 0 && r.rows.length > 1 && r.bad.length > 0;
  }, scan.toString());
  t.expect(caught, 'a planted energy meter and rate went unseen');
};

const PHONE = { width: 390, height: 844 };

export default {
  topic: 'hud-one-meter',
  about: 'Charge is the only meter on screen, fresh or busy, with numbers off or on, on desktop and phone.',
  areas: ['ui', 'hud'],
  setup: async (t) => {
    await t.settle(1500);
  },
  checks: {
    'the charge is the only meter in a fresh game': oneMeter('fresh', false, 'desktop'),
    'the charge is the only meter in a fresh game, numbers on': oneMeter('fresh', true, 'desktop'),
    'the charge is the only meter in a busy game': oneMeter('busy', false, 'desktop'),
    'the charge is the only meter in a busy game, numbers on': oneMeter('busy', true, 'desktop'),
    'the scan catches a planted energy meter and rate': catches,
    'on a phone, the charge is the only meter in a fresh game': { viewport: PHONE, run: oneMeter('fresh', false, 'phone') },
    'on a phone, the charge is the only meter in a fresh game, numbers on': { viewport: PHONE, run: oneMeter('fresh', true, 'phone') },
    'on a phone, the charge is the only meter in a busy game': { viewport: PHONE, run: oneMeter('busy', false, 'phone') },
    'on a phone, the charge is the only meter in a busy game, numbers on': { viewport: PHONE, run: oneMeter('busy', true, 'phone') },
    'on a phone, the scan catches a planted energy meter and rate': { viewport: PHONE, run: catches },
  },
};
