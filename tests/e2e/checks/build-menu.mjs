// The build menu as one panel at the left, stepped through a level at a time (the owner's design, 29 Nov and 1 Dec
// 2026): the kinds first; the kind chosen replaces the panel with its pieces (Decorations with its groups first),
// sliding in from the right as the old level slides out to the left, and back slides the other way. Taking a piece
// sends the whole menu away; a gift opens the menu on itself, marked New until it is placed; a locked piece says who
// to wake. Played with the real mouse and keyboard on an open patch of green park.
//
// Adding checks: every check starts from `stopBuilding(t)` (tests/e2e/lib/build.mjs) or a helper that calls it, so it
// begins with the menu shut and nothing in hand; `openKinds`, `clickKind`, `takeWithMouse`, `placeAt` and the readers
// (`focused`, `shown`, `level`, `inHand`) are there for the next ones.
import {
  greenPark,
  stopBuilding,
  openMenu,
  openKinds,
  toKinds,
  clickKind,
  clickGroup,
  clickOn,
  shutMenu,
  afterMouseTake,
  finishSlides,
  takeWithMouse,
  placeAt,
  liftAllPaths,
  press,
  isOpen,
  inHand,
  focused,
  shown,
  level,
  laid,
} from '../lib/build.mjs';

export default {
  topic: 'build-menu',
  about: 'The build menu steps through kinds, groups and pieces a level at a time, takes a piece away to place it, and shows gifts and locked pieces plainly.',
  areas: ['build', 'ui', 'input', 'ground'],
  quiet: true,
  setup: async (t) => {
    await greenPark(t);
  },
  checks: {
    // ── opening ──
    'Q opens the menu from the left': async (t) => {
      await stopBuilding(t);
      await openMenu(t);
      const left = await t.run(() => document.querySelector('#buildMenu .bm-kinds').getBoundingClientRect().left);
      t.expect(left < 60, `the menu's panel should come in from the left, it is at ${Math.round(left)} px`);
      await t.shot('1-kinds');
    },
    "the kinds are listed in the owner's order": async (t) => {
      await openKinds(t);
      const kinds = await t.run(() => [...document.querySelectorAll('#buildMenu [data-kind]')].map((k) => k.querySelector('.bm-rnm').textContent));
      t.expect(kinds.join(', ') === 'Power, Water, Garden, Ground, Machines, Storage, Decorations', `the kinds, top to bottom: ${kinds.join(', ')}`);
    },
    'only the kinds show when it opens': async (t) => {
      await stopBuilding(t);
      await openMenu(t);
      const s = await shown(t);
      t.expect(s === 'bmKindsCol', `nothing should open beside the kinds (${s})`);
    },
    'pointing at a kind opens nothing beside it': async (t) => {
      await openKinds(t);
      await t.page.hover('#buildMenu [data-kind="water"]');
      await t.settle(300);
      const s = await shown(t);
      t.expect(s === 'bmKindsCol', `only the kinds should show (${s})`);
    },

    // ── stepping into a kind ──
    "a click on a kind slides its pieces in from the right as the kinds slide out left": async (t) => {
      await openKinds(t);
      await t.page.click('#buildMenu [data-kind="water"]');
      const mid = await t.run(() => ({
        out: document.querySelector('#buildMenu .bm-kinds').classList.contains('out-fwd'),
        into: document.querySelector('#bmPieces').classList.contains('in-fwd'),
        anims: document.getAnimations().map((a) => a.animationName).filter(Boolean),
      }));
      t.expect(mid.out && mid.into && mid.anims.includes('bmToLeft') && mid.anims.includes('bmFromRight'), `the slides under way: ${JSON.stringify(mid)}`);
    },
    "a click on Ground slides its types in, as Decorations' groups": async (t) => {
      await openKinds(t);
      await t.page.click('#buildMenu [data-kind="paths"]');
      const into = await t.run(() => document.querySelector('#bmGroups').classList.contains('in-fwd'));
      t.expect(into, 'the types of ground should slide in from the right');
      await finishSlides(t);
      const s = await shown(t);
      t.expect(s === 'bmGroups', `showing ${s}`);
    },
    'Ground holds its five types, each with its thumbnail (Edging its icon)': async (t) => {
      await openKinds(t);
      await clickKind(t, 'paths');
      const types = await t.run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => ({ id: g.dataset.group, name: g.querySelector('.bm-rnm').textContent, thumb: !!g.querySelector(g.dataset.group === 'edging' ? '.bm-ric svg' : '.bm-thumb') })));
      t.expect(types.map((g) => g.name).join(', ') === 'Paving, Sand and gravel, Farm soil, Grass, Edging', `Ground's types: ${types.map((g) => g.name).join(', ')}`);
      t.expect(types.every((g) => g.thumb), `a type without its thumbnail (or Edging without its icon): ${types.filter((g) => !g.thumb).map((g) => g.id).join(', ')}`);
      await t.shot('2-ground');
    },
    'Paving holds its styles, the Road last': async (t) => {
      await openKinds(t);
      await clickKind(t, 'paths');
      await clickGroup(t, 'paving');
      const tools = await t.run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool));
      t.expect(tools.includes('ground:garden-slabs') && tools.at(-1) === 'road' && tools.every((x) => x === 'road' || x.startsWith('ground:')), `Paving's pieces: ${tools.join(', ')}`);
      await t.shot('2b-paving');
    },
    "a kind's next level takes the kinds' place": async (t) => {
      await openKinds(t);
      const kindsLeft = await t.run(() => document.querySelector('#buildMenu .bm-kinds').offsetLeft);
      await clickKind(t, 'paths');
      const left = await t.run(() => document.querySelector('#bmGroups').offsetLeft);
      const s = await shown(t);
      t.expect(s === 'bmGroups' && Math.abs(left - kindsLeft) < 2, `the types alone, where the kinds were (${s}, at ${Math.round(left)} px, the kinds at ${Math.round(kindsLeft)} px)`);
    },
    "Ground's types are headed Ground with a way back to Build, and Paving's styles Paving with a way back to Ground": async (t) => {
      await openKinds(t);
      await clickKind(t, 'paths');
      const head = (col) =>
        t.run((col) => ({
          up: document.querySelector(`${col} .bm-up`)?.innerText.replace(/\s+/g, ' ').trim(),
          title: document.querySelector(`${col} .bm-h`)?.textContent,
        }), col);
      const types = await head('#bmGroups');
      t.expect(types.title === 'Ground' && /Build/.test(types.up ?? ''), `the types headed "${types.title}", the way back "${types.up}"`);
      await clickGroup(t, 'paving');
      const styles = await head('#bmPieces');
      t.expect(styles.title === 'Paving' && /Ground/.test(styles.up ?? ''), `the styles headed "${styles.title}", the way back "${styles.up}"`);
    },
    'the piece under the pointer is described': async (t) => {
      await openKinds(t);
      await clickKind(t, 'paths');
      await clickGroup(t, 'paving');
      await t.page.hover('#buildMenu [data-tool="road"]');
      const detail = await t.page
        .waitForFunction(() => /Road/.test(document.querySelector('#bmPieces .bm-detail')?.innerText ?? '') && document.querySelector('#bmPieces .bm-detail').innerText.replace(/\s+/g, ' '), null, { timeout: 5_000 })
        .then((h) => h.jsonValue())
        .catch(() => t.run(() => document.querySelector('#bmPieces .bm-detail')?.innerText ?? ''));
      t.expect(/Road/.test(detail) && /Free to place/.test(detail), `the description: ${detail.slice(0, 80)}`);
    },

    // ── taking a piece ──
    'a click takes a piece and the whole menu goes away': async (t) => {
      await openKinds(t);
      await clickKind(t, 'paths');
      await clickGroup(t, 'paving');
      await clickOn(t, '#buildMenu [data-tool="road"]');
      await t.page.waitForFunction(() => !document.querySelector('#buildMenu.open'), null, { timeout: 5_000 }).catch(() => {});
      await afterMouseTake(t);
      const tool = await inHand(t);
      t.expect(!(await isOpen(t)) && tool === 'road', `the Road should be in hand (${tool}) and the menu shut`);
      t.expect(await t.run(() => document.querySelector('#buildMenu').hidden), 'a panel of the menu is still on screen');
    },
    'the build dock shows the piece in hand': async (t) => {
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      const bar = await t.run(() => document.querySelector('#buildbar .bslot.on')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
      t.expect(/Road/.test(bar), `the build dock shows "${bar}"`);
    },
    'a click on the ground lays one square of road': async (t) => {
      await stopBuilding(t);
      await liftAllPaths(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await placeAt(t, t.state.home.x, t.state.home.z);
      const n = (await laid(t)).road;
      t.expect(n === 1, `${n} squares of road laid`);
      await t.shot('3-road-in-hand');
      await liftAllPaths(t);
    },
    'a gift that comes while building opens the menu once, on itself, then on the piece in hand again': async (t) => {
      // (#852: the first decoration may arrive while a road goes down)
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await t.run(() => {
        const g = window.solarbloom;
        g.sim.crafting.giveDecor('pot');
        g.offerDecor('decor:pot');
      });
      await openMenu(t, { gift: true });
      const first = await focused(t);
      t.expect(first === 'decor:pot', `the first time it opens on ${first}, wanted the gift`);
      await shutMenu(t);
      await openMenu(t, { gift: true });
      const second = await focused(t);
      t.expect(second === 'road', `the next time it opens on ${second}, wanted the Road in hand`);
      await shutMenu(t);
    },

    // ── the way back ──
    'Q opens the menu on the piece in hand, on its own': async (t) => {
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await openMenu(t);
      const [f, s] = [await focused(t), await shown(t)];
      t.expect(f === 'road' && s === 'bmPieces', `it opens on ${f}, showing ${s}`);
    },
    'Esc slides back the other way': async (t) => {
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await openMenu(t);
      await t.page.keyboard.press('Escape');
      const anims = await t.run(() => document.getAnimations().map((a) => a.animationName).filter(Boolean));
      t.expect(anims.includes('bmFromLeft') && anims.includes('bmToRight'), `the slides: ${anims.join(', ')}`);
    },
    "Esc steps back to the piece's type, then to the kinds on the piece's kind": async (t) => {
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await openMenu(t);
      await press(t, 'Escape');
      await finishSlides(t);
      const [g, gs] = [await focused(t), await shown(t)];
      t.expect(g === 'paving' && gs === 'bmGroups', `first back on ${gs}, the focus on ${g}`);
      await press(t, 'Escape');
      await finishSlides(t);
      const [f, s] = [await focused(t), await shown(t)];
      t.expect(f === 'paths' && s === 'bmKindsCol', `then back on ${s}, the focus on ${f}`);
    },
    'Enter steps into the kind in focus, then into the type in focus': async (t) => {
      await stopBuilding(t);
      t.expect(await takeWithMouse(t, 'paths', 'road'), 'the Road never came to hand');
      await openMenu(t);
      await press(t, 'Escape', 2);
      await finishSlides(t);
      await press(t, 'Enter');
      await finishSlides(t);
      const lv = await level(t);
      t.expect(lv === 'group', `Enter on Ground leaves the menu on the ${lv} level`);
      await press(t, 'Enter');
      await finishSlides(t);
      const lv2 = await level(t);
      t.expect(lv2 === 'piece', `Enter on a type of ground leaves the menu on the ${lv2} level`);
    },
    'a click on "Build" at the top goes back to the kinds': async (t) => {
      await openKinds(t);
      await clickKind(t, 'water');
      await clickOn(t, '#bmPieces .bm-up');
      await finishSlides(t);
      const [lv, s] = [await level(t), await shown(t)];
      t.expect(lv === 'kind' && s === 'bmKindsCol', `on the ${lv} level, showing ${s}`);
    },
    'Esc on the kinds shuts the menu': async (t) => {
      await openKinds(t);
      await press(t, 'Escape');
      t.expect(!(await isOpen(t)), 'the menu is still open');
    },

    // ── the keyboard all the way to Decorations' pieces ──
    'the arrow keys walk down the kinds to Decorations': async (t) => {
      await openKinds(t);
      t.expect(await arrowTo(t, 'decorations', 8), `the arrows stopped on ${await focused(t)}`);
    },
    "Enter on Decorations steps into its groups, All first": async (t) => {
      const names = await toDecorGroups(t);
      const s = await shown(t);
      t.expect(s === 'bmGroups' && names[0] === 'All', `showing ${s}, the groups: ${names.join(', ')}`);
      const f = await focused(t);
      t.expect(/^(all|furniture|plants|lights|rugs|walls|outdoors)$/.test(f ?? ''), `the focus should be on a group (${f})`);
    },
    'down to Plants opens nothing beside it': async (t) => {
      await toDecorGroups(t);
      const there = await arrowTo(t, 'plants', 6);
      const s = await shown(t);
      t.expect(there && s === 'bmGroups', `the focus on ${await focused(t)}, showing ${s}`);
      await t.shot('4-decor-groups');
    },
    'Enter on Plants steps into its pieces, whose way back names Decorations': async (t) => {
      const plant = await intoPlants(t);
      const s = await shown(t);
      t.expect(plant?.startsWith('decor:') && s === 'bmPieces', `the focus on ${plant}, showing ${s}`);
      const up = await t.run(() => document.querySelector('#bmPieces .bm-up')?.innerText ?? '');
      t.expect(/Decorations/.test(up), `the way back says "${up}"`);
      await t.shot('4b-plants');
    },
    'Plants lists only plants': async (t) => {
      await intoPlants(t);
      const plants = await t.run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool));
      t.expect(plants.includes('decor:pot') && !plants.includes('decor:bench'), `Plants lists ${plants.join(', ')}`);
    },
    'Enter takes a plant': async (t) => {
      const plant = await intoPlants(t);
      await press(t, 'Enter');
      const tool = await inHand(t);
      t.expect(tool === plant && !(await isOpen(t)), `in hand: ${tool}, wanted ${plant} with the menu shut`);
    },
    'Decorations has a Walls group after Rugs': async (t) => {
      // #843: the pieces that hang on the house's walls have their own group, between Rugs and Outdoors
      const names = await toDecorGroups(t);
      t.expect(names.join(',').includes('Rugs,Walls,Outdoors'), `the groups: ${names.join(', ')}`);
    },
    'Walls lists every piece that hangs on a wall, and nothing else': async (t) => {
      await toDecorGroups(t);
      await clickOn(t, '#bmGroups [data-group="walls"]');
      await finishSlides(t);
      const pieces = await t.run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool));
      await t.shot('4c-walls');
      const wall = ['picture', 'photoframe', 'wallshelf', 'pennant', 'mirror', 'curtains', 'hangingplant', 'wallclock', 'stringlights'];
      t.expect(wall.every((id) => pieces.includes(`decor:${id}`)), `Walls lists ${pieces.join(', ')}: some wall piece is missing`);
      t.expect(pieces.every((p) => wall.includes(p.replace('decor:', ''))), `Walls lists ${pieces.join(', ')}: something there doesn't hang on a wall`);
    },
    'the menu shuts from inside Decorations': async (t) => {
      await toDecorGroups(t);
      await clickOn(t, '#bmGroups [data-group="walls"]');
      await finishSlides(t);
      await shutMenu(t);
      t.expect(!(await isOpen(t)), 'the menu is still open');
    },

    // ── a gift ──
    'a gift opens the menu on itself, under Plants': async (t) => {
      await openOnGift(t);
      const gift = await t.run(() => ({ at: document.activeElement?.dataset?.tool, group: document.querySelector('#bmGroups [data-group].on')?.dataset.group }));
      t.expect(gift.at === 'decor:flowerbed' && gift.group === 'plants', `it opens on ${gift.at}, under ${gift.group}`);
    },
    'a gift is marked New, and so is Decorations': async (t) => {
      await openOnGift(t);
      const marks = await t.run(() => ({
        piece: !!document.querySelector('#bmPieces [data-tool="decor:flowerbed"] .bm-new'),
        kind: !!document.querySelector('#buildMenu [data-kind="decorations"] .bm-new'),
      }));
      t.expect(marks.piece && marks.kind, `New on the piece: ${marks.piece}, on Decorations: ${marks.kind}`);
      await t.shot('5-gift-new');
      t.expect(await isOpen(t), 'the menu shut while its picture was taken');
    },
    'a gift placed once is not new any more': async (t) => {
      await openOnGift(t);
      await press(t, 'Enter');
      await placeAt(t, t.state.home.x + 3, t.state.home.z);
      const after = await t.run(() => ({ fresh: window.solarbloom.settings.buildNew ?? [], placed: window.solarbloom.cozy.decorations().some((d) => d.kind === 'flowerbed') }));
      t.expect(after.placed && !after.fresh.includes('decor:flowerbed'), `after placing it: ${JSON.stringify(after)}`);
    },

    // ── a locked piece ──
    'a locked piece says what opens it': async (t) => {
      const locked = await lockedPiece(t);
      t.expect(!!locked && /^(Wake|Reach|Research|Not)/.test(locked.why), `the locked piece: ${JSON.stringify(locked)}`);
    },
    'taking a locked piece keeps the menu open and says why': async (t) => {
      const locked = await lockedPiece(t);
      if (!locked) t.fail('Power has no locked piece');
      await t.page.click(`#buildMenu [data-tool="${locked.tool}"]`, { force: true });
      await t.page.waitForFunction(() => /locked/.test(document.querySelector('#buildMenu .bm-live')?.textContent ?? ''), null, { timeout: 5_000 }).catch(() => {});
      const said = await t.run(() => document.querySelector('#buildMenu .bm-live')?.textContent ?? '');
      t.expect((await isOpen(t)) && /locked/.test(said), `the menu ${(await isOpen(t)) ? 'open' : 'shut'}, it said "${said}"`);
      await t.shot('6-locked');
    },

    // ── a step caught halfway (review shots of the slide, each way) ──
    'halfway into a kind both levels are on screen': async (t) => {
      await openKinds(t);
      const n = await stepAndHold(t, 'in');
      t.expect(n === 2, `${n} panels on screen halfway in`);
      await t.shot('7-step-in-halfway', { still: false });
      await finishSlides(t);
      await t.shot('7b-water');
    },
    'halfway back to the kinds both are on screen too': async (t) => {
      await openKinds(t);
      await clickKind(t, 'water');
      const n = await stepAndHold(t, 'back');
      t.expect(n === 2, `${n} panels on screen halfway back`);
      await t.shot('8-step-back-halfway', { still: false });
      await finishSlides(t);
    },
  },
};

/**
 * Steps the open menu (`in`: into Water; `back`: back a level) and holds the slide at half its length, its timer to
 * drop the old level held too. Returns how many of its panels are on screen.
 */
const stepAndHold = (t, how) =>
  t.run((how) => {
    const m = window.solarbloom.hud.buildMenu;
    if (how === 'in') document.querySelector('#buildMenu [data-kind="water"]').click();
    else m.back();
    clearTimeout(m.leaveTimer);
    for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) {
      a.pause();
      a.currentTime = 100;
    }
    return [...document.querySelectorAll('#buildMenu .bm-col')].filter((c) => !c.hidden).length;
  }, how);

/** Presses the down arrow (at most `n` times) until the focus is on `id` (a kind or a group). */
async function arrowTo(t, id, n) {
  for (let i = 0; i < n && (await focused(t)) !== id; i++) await press(t, 'ArrowDown');
  return (await focused(t)) === id;
}

/** The kinds by keys: down to Decorations, Enter into its groups. Returns the groups' names. */
async function toDecorGroups(t) {
  await openKinds(t);
  await arrowTo(t, 'decorations', 8);
  await press(t, 'Enter');
  await finishSlides(t);
  return t.run(() => [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.querySelector('.bm-rnm').textContent));
}

/** A pot made (so Plants has one to take), then by keys into Plants' pieces. Returns the piece in focus. */
async function intoPlants(t) {
  await t.run(() => window.solarbloom.sim.crafting.giveDecor('pot'));
  await toDecorGroups(t);
  await arrowTo(t, 'plants', 6);
  await press(t, 'Enter');
  await finishSlides(t);
  return focused(t);
}

/** A flowerbed given as a gift comes (made, then offered), then Q. */
async function openOnGift(t) {
  await stopBuilding(t);
  await t.run(() => {
    const g = window.solarbloom;
    g.sim.crafting.giveDecor('flowerbed');
    g.offerDecor('decor:flowerbed');
  });
  await openMenu(t, { gift: true });
}

/** Power's first locked piece, on the open menu: its tool, what it says opens it, and its label. */
async function lockedPiece(t) {
  await openKinds(t);
  await clickKind(t, 'power');
  return t.run(() => {
    const c = document.querySelector('#bmPieces [data-tool].locked');
    return c ? { tool: c.dataset.tool, why: c.querySelector('.bm-why')?.textContent ?? '', aria: c.getAttribute('aria-label') } : null;
  });
}
