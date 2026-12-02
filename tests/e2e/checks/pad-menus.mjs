// E24 (#616): every menu in the game with the gamepad alone, at 1280 x 800 and 150% interface size, by day and by
// night (the title's menus: pad-menus-title). Each menu is opened the way a pad player opens it (Start, the d-pad, A on
// a menu item, Y for building), except the crafting table and the fountain's panel, which open the way A at them does
// (the game's own open: walking there is not what this is about). For each menu:
// - something sensible has the focus the moment it opens (not nothing, and not the Back button), with no d-pad press;
// - wherever the focus goes, a focus ring shows, and the focused control is on screen and not cut off by its scroll box;
// - every control can be reached with the d-pad: from each one it presses up, down, left and right and follows where
//   the focus goes (left and right on a stepper change its value instead, and are checked for that);
// - every setting with choices is an in-place stepper (no native drop-down, which a pad can't open): d-pad right
//   changes it, the game takes the new value, and d-pad left puts it back.
import { BTN, closeAll, padPress, usePad } from '../lib/ui.mjs';

const { A, B, Y, RB, MENU: START, UP, DOWN, LEFT, RIGHT } = BTN;
const NAMES = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const press = (t, b) => padPress(t.page, b, 3);

/** What has the focus, and whether a player can see that it has: its ring, on screen and not cut off (in the page). */
export const focusState = (t) =>
  t.run(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return { none: true };
    const tag = (e) => e.id || e.dataset?.key || e.dataset?.tool || e.dataset?.act || e.dataset?.tab || (e.textContent || '').trim().slice(0, 24) || e.tagName;
    // the ring may sit on the control or on the row it belongs to (a settings row rings the whole line)
    const ringOf = (e) => {
      const cs = getComputedStyle(e);
      const shadow = cs.boxShadow !== 'none' && /\b[1-9]\d*(\.\d+)?px/.test(cs.boxShadow.replace(/rgba?\([^)]*\)/g, ''));
      const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
      return shadow || outline;
    };
    const host = el.closest('[data-ring-host]') ?? el;
    const ring = ringOf(host) || ringOf(el);
    const r = host.getBoundingClientRect();
    // every box between it and the page that clips must show all of it; a control taller than its list (a long
    // Collection card) must show its top, where its name is
    let clipped = '';
    let tall = false;
    for (let p = host.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      tall ||= r.height > q.height - 32;
      const off = tall ? r.top < q.top - 1 || r.top > q.bottom - 40 : r.top < q.top - 1 || r.bottom > q.bottom + 1;
      if (off || r.left < q.left - 1 || r.right > q.right + 1) {
        clipped = p.id || p.className || p.tagName;
        break;
      }
    }
    const onScreen = r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && (tall || r.bottom <= innerHeight);
    return { id: tag(el), ring, onScreen, clipped, stepper: el.classList.contains('stepper'), tab: el.getAttribute('role') === 'tab', value: el.dataset?.value ?? null };
  });

/** The open menu's controls the pad should reach. */
const controls = (t, sel) =>
  t.run((sel) => {
    const p = document.querySelector(sel);
    if (!p) return [];
    p.querySelectorAll('[data-pad-test]').forEach((e) => delete e.dataset.padTest);
    // a pad button already does what Back and the action bar's items do (B, A, X): those aren't d-pad stops
    const all = [...p.querySelectorAll('button:not([disabled]):not(.st-arrow), input:not([disabled]), select:not([disabled]), [tabindex="0"]')];
    return all
      .filter((e) => !e.hidden && e.getClientRects().length && !e.closest('[hidden]') && e.getAttribute('tabindex') !== '-1' && !e.matches('[data-press], [data-back], .sheet-back') && !(e.getAttribute('role') === 'tab' && e.getAttribute('aria-selected') === 'false'))
      // a control with an id keeps it when its panel redraws (the crafting table's detail does as the focus moves)
      .map((e, i) => (e.dataset.padTest = e.id ? `#${e.id}` : `c${i}`));
  }, sel);

/**
 * Walks a menu with the d-pad from where its focus is now: from each control reached, every direction (left and
 * right on a stepper or a tab are tested on their own). Fails for each control never reached, and for any reached
 * control that doesn't show its ring, whole and on screen.
 */
export async function walk(t, name, sel, { shotAt = 4 } = {}) {
  const want = await controls(t, sel);
  const seen = new Set();
  const start = await t.run(() => (document.activeElement?.id ? `#${document.activeElement.id}` : document.activeElement?.dataset?.padTest));
  const edges = [];
  const queue = start ? [start] : [];
  let bad = 0, n = 0;
  while (queue.length && n < 400) {
    const at = queue.shift();
    if (seen.has(at)) continue;
    seen.add(at);
    for (const b of [UP, DOWN, LEFT, RIGHT]) {
      // back to the control being explored (the d-pad press below is the move being tested)
      const there = await t.run(([sel, at]) => {
        const e = at.startsWith('#') ? document.getElementById(at.slice(1)) : document.querySelector(`${sel} [data-pad-test="${at}"]`);
        if (!e) return false;
        e.focus({ focusVisible: true });
        return document.activeElement === e;
      }, [sel, at]);
      if (!there) break;
      const before = await focusState(t);
      if ((before.stepper || before.tab) && (b === LEFT || b === RIGHT)) continue;
      await press(t, b);
      n++;
      const s = await focusState(t);
      const id = await t.run(() => {
        const e = document.activeElement;
        return e?.id ? `#${e.id}` : e?.dataset?.padTest;
      });
      edges.push(`${at} ${NAMES[b]} -> ${id ?? '(nothing)'}`);
      if (id && !seen.has(id)) queue.push(id);
      // (a press that goes nowhere leaves the control where this script's own focus() put it: nothing to check)
      if (id !== at && !s.none && (!s.ring || !s.onScreen || s.clipped) && bad++ < 6) t.expect(false, `${name}: ${NAMES[b]} to "${s.id}" does not show it (ring ${s.ring}, on screen ${s.onScreen}${s.clipped ? `, cut off by ${s.clipped}` : ''})`);
      if (n === shotAt) await t.shot(`${name}-walk`, { still: false });
    }
  }
  const missed = want.filter((w) => !seen.has(w));
  const names = await t.run(([sel, ids]) => ids.map((i) => {
    const e = i.startsWith('#') ? document.getElementById(i.slice(1)) : document.querySelector(`${sel} [data-pad-test="${i}"]`);
    return e?.id || e?.dataset?.key || (e?.textContent || '').trim().slice(0, 20) || e?.outerHTML.slice(0, 90) || 'gone';
  }), [sel, missed]);
  if (!t.expect(!missed.length, `${name}: the d-pad reaches ${want.length - missed.length} of ${want.length} controls (not: ${names.join(', ')})`)) t.log(`from ${start}: ${edges.join(' · ')}`);
}

/** The focus the moment a menu opens: something sensible, ringed and on screen. Takes the "open" shot. */
export async function opened(t, name, sel, { notBack = true, expect } = {}) {
  await t.page.waitForSelector(sel, { timeout: 10_000 });
  await t.settle(350);
  const s = await focusState(t);
  const inside = await t.run((sel) => !!document.querySelector(sel)?.contains(document.activeElement), sel);
  t.expect(inside && !s.none, `${name}: the focus is not in it as it opens (on "${s.id ?? 'nothing'}")`);
  if (notBack) t.expect(!/^back$/i.test(String(s.id)) && !(await t.run(() => document.activeElement?.matches?.('[data-back], .sheet-back'))), `${name}: the first focus is the Back button`);
  if (expect) t.expect(expect.test(String(s.id)), `${name}: it opens on "${s.id}", not ${expect}`);
  t.expect(s.ring && s.onScreen && !s.clipped, `${name}: the first focus "${s.id}" does not show its ring, whole and on screen (ring ${s.ring}, on screen ${s.onScreen}, cut off ${s.clipped || 'no'})`);
  await t.shot(`${name}-open`, { still: false });
}

/** Every setting with choices on the open Settings tab: a stepper the d-pad changes in place, and the game takes it. */
async function steppers(t, name, tab) {
  const native = await t.run(() => document.querySelectorAll('#settings.open select').length);
  t.expect(!native, `${name} ${tab}: ${native} native drop-downs`);
  const ids = await t.run(() => [...document.querySelectorAll('#settings.open .stepper')].map((e) => e.id));
  for (const id of ids) {
    await t.run((id) => document.getElementById(id).focus({ focusVisible: true }), id);
    const s0 = await focusState(t);
    const key = await t.run((id) => document.getElementById(id).dataset.key, id);
    const read = () => t.run(([id, key]) => ({ shown: document.getElementById(id)?.dataset.value, saved: key ? String(JSON.parse(localStorage.getItem('solarbloom.settings') || '{}')[key] ?? '') : '' }), [id, key]);
    const before = await read();
    let way = RIGHT;
    await press(t, RIGHT);
    let after = await read();
    if (after.shown === before.shown) {
      // at its last choice: right stays put, so try left first
      way = LEFT;
      await press(t, LEFT);
      after = await read();
    }
    const changed = after.shown !== before.shown;
    t.expect(changed && (!key || after.saved === after.shown), `${name} ${tab}: "${s0.id}" does not change in place with the d-pad (${before.shown} -> ${after.shown}${key ? `, saved ${after.saved}` : ''})`);
    t.expect(await t.run((id) => document.activeElement?.id === id, id), `${name} ${tab}: "${s0.id}" loses the focus as it changes`);
    // put it back the other way (the old script picked the way by comparing the values, which goes wrong for words:
    // "capture" sorts before "hold")
    await press(t, way === RIGHT ? LEFT : RIGHT);
    const back = await read();
    t.expect(back.shown === before.shown, `${name} ${tab}: "${s0.id}" does not go back (${before.shown} -> ${back.shown})`);
  }
  return ids.length;
}

const tabNow = (t) => t.run(() => document.querySelector('#settings [aria-selected=true]')?.dataset.tab);

/** Runs `fn(tab)` on each of Settings' five tabs in turn (RB steps on), from the tab's first control. */
async function eachSettingsTab(t, fn) {
  for (let i = 0; i < 5; i++) {
    const tab = await tabNow(t);
    // the tab's first control has the focus after RB (or the tab itself): walk it from there
    await t.run(() => {
      const first = document.querySelector('#settings.open .sheet-body [tabindex="0"], #settings.open .sheet-body button, #settings.open .sheet-body input');
      if (!document.querySelector('#settings.open .sheet-body')?.contains(document.activeElement)) first?.focus({ focusVisible: true });
    });
    await fn(tab);
    await press(t, RB);
    await t.settle(200);
  }
}

/** The four Settings checks, for Settings opened by `open(t)` and shut by `shut(t)`, named `name`. */
export function settingsChecks(label, name, open, shut) {
  return {
    [`${label}: Settings opens with a sensible focus, ringed and on screen`]: async (t) => {
      await open(t);
      await opened(t, `${name}-settings`, '#settings.open', { notBack: true });
      await shut(t);
    },
    [`${label}: up from the first setting reaches the open tab, and right there opens the next`]: async (t) => {
      await open(t);
      await t.page.waitForSelector('#settings.open');
      await t.settle(350);
      await press(t, UP);
      const onTab = await t.run(() => [document.activeElement?.getAttribute('role'), document.activeElement?.getAttribute('aria-selected'), document.activeElement?.dataset.tab]);
      t.expect(onTab[0] === 'tab' && onTab[1] === 'true', `up went to ${onTab.join(' ')}`);
      await press(t, RIGHT);
      const next = await tabNow(t);
      t.expect(next !== onTab[2], `right on the tab stayed on ${next}`);
      await press(t, LEFT);
      await shut(t);
    },
    [`${label}: every setting with choices is a d-pad stepper that changes and goes back`]: async (t) => {
      await open(t);
      await t.page.waitForSelector('#settings.open');
      await t.settle(350);
      let total = 0;
      await eachSettingsTab(t, async (tab) => (total += await steppers(t, name, tab)));
      t.expect(total > 0, 'Settings has no steppers');
      await shut(t);
    },
    [`${label}: the d-pad reaches every setting on every tab, each ringed`]: async (t) => {
      await open(t);
      await t.page.waitForSelector('#settings.open');
      await t.settle(350);
      await eachSettingsTab(t, async (tab) => {
        await t.shot(`${name}-settings-${tab}`, { still: false });
        await walk(t, `${name}-settings-${tab}`, '#settings.open', { shotAt: 9999 });
      });
      await shut(t);
    },
  };
}

// ── in the game ──

/** Night: the clock moved on to evening and the lamps' dark set, for `fn`; then the day back as it was. */
async function atNight(t, fn) {
  const was = await t.run(() => {
    const s = window.solarbloom.sim;
    const offset = s.state.clock?.offset ?? 0;
    (s.state.clock ??= { offset: 0 }).offset += (0.83 - s.clock.dayFraction()) * 2880;
    s.lights.dark = s.power.sky().dark;
    return offset;
  });
  await t.settle(600);
  try {
    await fn();
  } finally {
    await t.run((offset) => {
      const s = window.solarbloom.sim;
      s.state.clock.offset = offset;
      s.lights.dark = s.power.sky().dark;
    }, was);
    await closeAll(t.page);
  }
}

/** How many tabs the backpack has (every one is walked; #620 added Bloombot's). */
const bpTabs = (t) => t.run(() => document.querySelectorAll('#bpScreen [role=tab]').length);
const startMenu = async (t) => {
  await closeAll(t.page);
  await press(t, START);
};
const gameSettings = async (t) => {
  await startMenu(t);
  await t.page.waitForSelector('#menu.open');
  await t.run(() => document.getElementById('menu-settings').focus({ focusVisible: true }));
  await press(t, A);
};
const shutGameSettings = (t) => closeAll(t.page);
const backpack = async (t) => {
  await closeAll(t.page);
  await press(t, UP);
};
const build = async (t) => {
  await closeAll(t.page);
  await press(t, Y);
};
const craft = async (t) => {
  await closeAll(t.page);
  await t.run(() => {
    window.solarbloom.bot.lastInput = 'pad';
    window.solarbloom.hud.craft.open();
  });
};
const fountain = async (t) => {
  await closeAll(t.page);
  await t.run(() => window.solarbloom.oc.openFountain());
};
/** B steps back a level at a time (pieces, groups, kinds), and from the kinds shuts the build menu. */
async function buildBackOut(t) {
  for (let i = 0; i < 3 && (await t.run(() => !!document.querySelector('#buildMenu.open'))); i++) {
    await press(t, B);
    await t.settle(200);
  }
  return t.run(() => !document.querySelector('#buildMenu.open'));
}

/** The checks on one time of day ('day' walks every menu; 'night' checks each opens right). */
function gameChecks(time) {
  const at = time === 'night' ? (fn) => (t) => atNight(t, () => fn(t)) : (fn) => async (t) => {
    try {
      await fn(t);
    } finally {
      await closeAll(t.page);
    }
  };
  const L = time === 'night' ? 'at night, ' : '';
  const T = (n) => `${time}-${n}`;
  const c = {
    [`${L}Start opens the menu on Resume, ringed and on screen`]: at(async (t) => {
      await startMenu(t);
      await opened(t, T('menu'), '#menu.open', { expect: /resume/i });
    }),
    [`${L}B closes the menu`]: at(async (t) => {
      await startMenu(t);
      await t.page.waitForSelector('#menu.open');
      await press(t, B);
      await t.settle(400);
      t.expect(await t.run(() => !document.querySelector('#menu.open')), 'the menu is still open');
    }),
    [`${L}d-pad up opens the backpack with a sensible focus, ringed and on screen`]: at(async (t) => {
      await backpack(t);
      await opened(t, T('backpack'), '#bpScreen.open');
      if (time === 'night')
        for (let i = 0, n = await bpTabs(t); i < n; i++) {
          const tab = await t.run(() => document.querySelector('#bpScreen [aria-selected=true]')?.dataset.tab ?? 'tab');
          await t.shot(T(`backpack-${tab}`), { still: false });
          await press(t, RB);
          await t.settle(250);
        }
    }),
    [`${L}Y opens the build menu with a sensible focus, ringed and on screen`]: at(async (t) => {
      await build(t);
      await opened(t, T('build'), '#buildMenu.open');
    }),
    [`${L}B steps back out of the build menu and shuts it`]: at(async (t) => {
      await build(t);
      await t.page.waitForSelector('#buildMenu.open');
      t.expect(await buildBackOut(t), 'the build menu is still open after three B presses');
    }),
    [`${L}the crafting table opens with a sensible focus, ringed and on screen`]: at(async (t) => {
      await craft(t);
      await opened(t, T('craft'), '#craftScreen.open');
    }),
    [`${L}the fountain's panel opens with the focus in it, ringed and on screen`]: at(async (t) => {
      await fountain(t);
      await opened(t, T('fountain'), '#ocPanel.open', { notBack: false });
    }),
  };
  if (time === 'night') {
    c['at night, Settings opens with a sensible focus, ringed and on screen'] = at(async (t) => {
      await gameSettings(t);
      await opened(t, T('settings'), '#settings.open');
    });
    return c;
  }
  return {
    ...c,
    'the d-pad reaches every control in the menu, each ringed': at(async (t) => {
      await startMenu(t);
      await t.page.waitForSelector('#menu.open');
      await t.settle(350);
      await walk(t, T('menu'), '#menu.open');
    }),
    ...settingsChecks('in the game', 'game', gameSettings, shutGameSettings),
    'B from Settings comes back to Settings in the menu': at(async (t) => {
      await gameSettings(t);
      await t.page.waitForSelector('#settings.open');
      await t.settle(350);
      await press(t, B);
      await t.settle(300);
      const back = await focusState(t);
      t.expect(back.id === 'menu-settings', `the focus is on "${back.id}"`);
    }),
    'the d-pad reaches every control on every backpack tab, each ringed': at(async (t) => {
      await backpack(t);
      await t.page.waitForSelector('#bpScreen.open');
      await t.settle(350);
      for (let i = 0, n = await bpTabs(t); i < n; i++) {
        const tab = await t.run(() => document.querySelector('#bpScreen [aria-selected=true]')?.dataset.tab ?? 'tab');
        await walk(t, T(`backpack-${tab}`), '#bpScreen.open', { shotAt: 9999 });
        await t.shot(T(`backpack-${tab}`), { still: false });
        await press(t, RB);
        await t.settle(250);
      }
    }),
    'the d-pad reaches every control in the build menu, each ringed': at(async (t) => {
      await build(t);
      await t.page.waitForSelector('#buildMenu.open');
      await t.settle(350);
      await walk(t, T('build'), '#buildMenu.open');
    }),
    'the d-pad reaches every control at the crafting table, each ringed': at(async (t) => {
      await craft(t);
      await t.page.waitForSelector('#craftScreen.open');
      await t.settle(350);
      await walk(t, T('craft'), '#craftScreen.open');
    }),
    "the d-pad reaches every control in the fountain's panel, each ringed": at(async (t) => {
      await fountain(t);
      await t.page.waitForSelector('#ocPanel.open');
      await t.settle(350);
      await walk(t, T('fountain'), '#ocPanel.open');
    }),
  };
}

export default {
  topic: 'pad-menus',
  about: 'Every menu in the game with the pad alone at 150%, by day and night: a ringed first focus, every control reached.',
  areas: ['ui', 'pad', 'input'],
  settings: { uiScale: 150 },
  setup: async (t) => {
    await usePad(t.page);
    await t.settle(1500);
    await t.run(() => {
      const sv = window.solarbloom.sim.state.salvage;
      sv.tier = Math.max(sv.tier, 1); // build mode opens at fountain step 1
      if (!sv.abilities.includes('prune')) sv.abilities.push('prune');
    });
  },
  checks: { ...gameChecks('day'), ...gameChecks('night') },
};
