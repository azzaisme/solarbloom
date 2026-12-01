// The build menu as one panel at the left, stepped through a level at a time (the owner's design, 29 Nov and 1 Dec
// 2026): the kinds first; the kind chosen replaces the panel with its pieces (Decorations with its groups first),
// sliding in from the right as the old level slides out to the left, and back slides the other way. Checks choosing a
// kind, taking a piece (the whole menu goes away) and placing it in the top-down build view with the real mouse and
// keyboard, the way back out (Esc, and the back button at a level's top), a gift opening the menu on itself marked New
// until it is placed, and a locked piece saying who to wake. Review shots go to docs/review/build-menu/.
//
//   npm run test:build-menu                                        (builds, then serves the build)
//   BASE=http://localhost:5173 node tests/e2e/build-menu.e2e.mjs    (against a running dev server)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { startGame } from './lib/start-game.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? 'docs/review/build-menu';
mkdirSync(out, { recursive: true });
const server = process.env.BASE ? undefined : await preview({ preview: { port: 4198, strictPort: true }, logLevel: 'silent' });
const base = process.env.BASE ?? 'http://localhost:4198';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => {
  console.log('PAGE ERROR', e.message);
  errors.push(e.message);
});

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const run = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 800) => page.waitForTimeout(ms);
const shot = async (file, still = true) => {
  // a still: the menu's slide done (software GL can leave it partway for a while); the halfway shots keep theirs
  if (still)
    await page.evaluate(() => {
      for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) a.finish();
    });
  await page.screenshot({ path: `${out}/${file}`, timeout: 120_000 }); // software GL on a busy machine can be slow to hand over a frame
  console.log('shot', file);
};
const isOpen = () => run(() => !!document.querySelector('#buildMenu.open'));
const inHand = () => run(() => window.solarbloom.hud.currentTool);
const focused = () => run(() => {
  const a = document.activeElement;
  return a?.dataset?.kind ?? a?.dataset?.group ?? a?.dataset?.tool ?? null;
});
/** the panels in view (once a step's slide is over: the level stepped away from has gone) */
const shown = () => run(() => [...document.querySelectorAll('#buildMenu .bm-col')].filter((c) => !c.hidden).map((c) => c.id || 'bmKindsCol'));
const level = () => run(() => window.solarbloom.hud.buildMenu.at);
const press = async (key, n = 1) => {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    await settle(180);
  }
};

try {
  await startGame(page, base);
  await page.addStyleTag({ content: '#toasts, .toast { display: none !important; }' });

  // Green, open park ground west of the fountain, Bloombot on it, the build tools handed over.
  const home = await run(() => {
    const g = window.solarbloom;
    for (const t of g.sim.areas.tiles('park')) {
      if (t.blocked || t.feature === 'water') continue;
      t.ground = 'restored';
      t.pollution = 0;
      t.bloom = Math.max(1, t.bloom);
      g.sim.grid.touch(t);
    }
    g.sim.state.salvage.tier = Math.max(g.sim.state.salvage.tier, 1);
    const open = (x, z) => {
      const t = g.sim.grid.get('g', x, z);
      return !!t && !t.blocked && !t.occupantId && (t.feature ?? 'lawn') === 'lawn' && !g.cozy.plotUnder('g', x, z, 1);
    };
    let best;
    for (let z = 9; z < 16 && !best; z++)
      for (let x = 4; x < 16 && !best; x++) {
        let ok = true;
        for (let dz = 0; dz < 2 && ok; dz++) for (let dx = 0; dx < 4 && ok; dx++) ok = open(x + dx, z + dz);
        if (ok) best = { x, z };
      }
    if (!best) return null;
    g.bot.teleport('g', best.x + 2, best.z + 1);
    g.bot.pose.facing = Math.PI / 2;
    g.bot.following = true;
    g.chunks.markAll();
    return best;
  });
  if (!home) throw new Error('no open block of lawn to build on');
  await settle(1500);
  const screenOf = (x, z) =>
    run(([x, z]) => {
      const g = window.solarbloom;
      const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', x, z), 0.1));
      return { x: v.x, y: v.y };
    }, [x, z]);
  const placeAt = async (x, z) => {
    // the camera glides down into the view from above when a piece is taken: wait until the square stops moving on
    // screen (slow software frames can stretch the glide well past a fixed pause), then point at it
    let s = await screenOf(x, z);
    for (let i = 0; i < 40; i++) {
      await settle(250);
      const n = await screenOf(x, z);
      const still = Math.hypot(n.x - s.x, n.y - s.y) < 0.5;
      s = n;
      if (still) break;
    }
    await page.mouse.move(s.x, s.y);
    await settle(400);
    const t = await screenOf(x, z);
    if (Math.hypot(t.x - s.x, t.y - s.y) >= 0.5) await page.mouse.move(t.x, t.y), await settle(400);
    await page.mouse.down();
    await page.mouse.up();
    await settle(700);
  };

  // 1. Q opens the menu from the left on the kinds, in the owner's order, and nothing beside them.
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open', { timeout: 10_000 });
  await settle(600);
  const first = await run(() => {
    const col = document.querySelector('#buildMenu .bm-kinds').getBoundingClientRect();
    return { left: col.left, kinds: [...document.querySelectorAll('#buildMenu [data-kind]')].map((k) => k.querySelector('.bm-rnm').textContent) };
  });
  check(first.left < 60, `the menu comes in from the left (its panel at ${Math.round(first.left)} px)`);
  check(JSON.stringify(first.kinds) === JSON.stringify(['Power', 'Water', 'Garden', 'Ground', 'Machines', 'Storage', 'Decorations']), `the kinds, top to bottom: ${first.kinds.join(', ')}`);
  check(JSON.stringify(await shown()) === '["bmKindsCol"]', `only the kinds are shown: nothing opens beside them (${await shown()})`);
  // (the opening slide done first: under software GL it can run long, and a pointer waits for a still target)
  await run(() => {
    for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) a.finish();
  });
  await page.hover('#buildMenu [data-kind="water"]', { force: true }); // under software GL a row can read as never still
  await settle(300);
  check(JSON.stringify(await shown()) === '["bmKindsCol"]', 'pointing at a kind opens nothing beside it');
  await shot('1-kinds.png');

  // 2. A click on Ground steps into it: its pieces replace the kinds, sliding in from the right as the kinds slide
  // out to the left, with a way back at the top.
  // where each sits once laid out (offsets: a slide's transform aside)
  const kindsLeft = await run(() => document.querySelector('#buildMenu .bm-kinds').offsetLeft);
  await page.click('#buildMenu [data-kind="paths"]');
  const mid = await run(() => ({
    out: document.querySelector('#buildMenu .bm-kinds').classList.contains('out-fwd'),
    into: document.querySelector('#bmPieces').classList.contains('in-fwd'),
    anims: document.getAnimations().map((a) => a.animationName).filter(Boolean),
  }));
  check(mid.out && mid.into && mid.anims.includes('bmToLeft') && mid.anims.includes('bmFromRight'), `the kinds slide out left as Ground's pieces slide in from the right (${mid.anims.join(', ')})`);
  await settle(500);
  const ground = await run(() => ({
    tools: [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool),
    left: document.querySelector('#bmPieces').offsetLeft,
    up: document.querySelector('#bmPieces .bm-up')?.innerText.replace(/\s+/g, ' ').trim(),
    title: document.querySelector('#bmPieces .bm-h')?.textContent,
  }));
  check(JSON.stringify(ground.tools) === JSON.stringify(['footpath', 'road', 'grass']), `Ground's pieces: ${ground.tools.join(', ')}`);
  check(JSON.stringify(await shown()) === '["bmPieces"]' && Math.abs(ground.left - kindsLeft) < 2, `they take the kinds' place (${await shown()}, at ${Math.round(ground.left)} px)`);
  check(ground.title === 'Ground' && /Build/.test(ground.up ?? ''), `headed Ground, with a way back to Build (${ground.up})`);
  await page.hover('#buildMenu [data-tool="road"]');
  await settle(300);
  const detail = await run(() => document.querySelector('#bmPieces .bm-detail')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/Road/.test(detail) && /Free to place/.test(detail), `the piece under the pointer is described (${detail.slice(0, 80)})`);
  await shot('2-ground.png');

  // 3. A click on Road puts it in Bloombot's hands and the whole menu goes away; a click on the ground lays it.
  await page.click('#buildMenu [data-tool="road"]');
  await settle(700);
  check(!(await isOpen()) && (await inHand()) === 'road', `a click takes the Road: in hand (${await inHand()}), the menu gone`);
  check(await run(() => document.querySelector('#buildMenu').hidden), 'no panel of it is left on screen');
  const bar = await run(() => document.querySelector('#buildbar .bslot.on')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  check(/Road/.test(bar), `the build dock shows what is in hand (${bar})`);
  await placeAt(home.x, home.z);
  check((await run(() => window.solarbloom.sim.paths.count('road'))) === 1, 'a click on the ground lays one square of road');
  await shot('3-road-in-hand.png');

  // 3b. The first decoration may arrive while the road goes down (#852): the menu opens on that gift once, then
  // goes back to opening on what is in hand.
  const early = await run(() => window.solarbloom.hud.buildMenu.next ?? null);
  if (early) {
    await page.keyboard.press('KeyQ');
    await page.waitForSelector('#buildMenu.open');
    await settle(500);
    check((await focused()) === early, `a gift that came while building opens the menu once, on itself (${early})`);
    await run(() => window.solarbloom.doAction('buildMenu'));
    await settle(400);
  }

  // 4. Q again opens the menu on the piece in hand; Esc steps back a level (the kinds slide back in from the left),
  // then shuts it. The back button at a level's top does the same with the mouse.
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(500);
  check((await focused()) === 'road' && JSON.stringify(await shown()) === '["bmPieces"]', `it opens on the piece in hand, on its own (${await focused()})`);
  await page.keyboard.press('Escape');
  const backMid = await run(() => document.getAnimations().map((a) => a.animationName).filter(Boolean));
  await settle(500);
  check(backMid.includes('bmFromLeft') && backMid.includes('bmToRight'), `Esc slides back the other way (${backMid.join(', ')})`);
  check((await focused()) === 'paths' && JSON.stringify(await shown()) === '["bmKindsCol"]', `back on the kinds, on its kind (${await focused()})`);
  await press('Enter');
  check((await level()) === 'piece', 'Enter steps into Ground again');
  await settle(300);
  await page.click('#bmPieces .bm-up');
  await settle(500);
  check((await level()) === 'kind' && JSON.stringify(await shown()) === '["bmKindsCol"]', 'a click on "Build" at the top goes back to the kinds');
  await press('Escape');
  check(!(await isOpen()), 'Esc on the kinds shuts the menu');

  // 5. The keyboard all the way: down the kinds to Decorations, into its groups, down to Plants, into its pieces.
  await run(() => window.solarbloom.sim.crafting.giveDecor('pot')); // a pot made, so Plants has one to take
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(500);
  await press('Escape'); // from the road to Ground
  for (let i = 0; i < 8 && (await focused()) !== 'decorations'; i++) await press('ArrowDown');
  check((await focused()) === 'decorations', 'the arrow keys walk down the kinds to Decorations');
  await press('Enter');
  await settle(300);
  const groups = await run(() => ({ names: [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.querySelector('.bm-rnm').textContent) }));
  check(JSON.stringify(await shown()) === '["bmGroups"]' && groups.names[0] === 'All', `Enter steps into its groups, in the kinds' place: ${groups.names.join(', ')}`);
  check(/^(all|furniture|plants|lights|rugs|walls|outdoors)$/.test((await focused()) ?? ''), `with the focus on a group (${await focused()})`);
  for (let i = 0; i < 6 && (await focused()) !== 'plants'; i++) await press('ArrowDown');
  check((await focused()) === 'plants' && JSON.stringify(await shown()) === '["bmGroups"]', 'down to Plants: nothing opens beside it');
  await shot('4-decor-groups.png');
  await press('Enter');
  await settle(300);
  const plant = await focused();
  check(plant?.startsWith('decor:') && JSON.stringify(await shown()) === '["bmPieces"]', `Enter steps into the Plants (${plant})`);
  check(/Decorations/.test(await run(() => document.querySelector('#bmPieces .bm-up')?.innerText ?? '')), 'whose way back names Decorations');
  await shot('4b-plants.png');
  const plants = await run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool));
  check(plants.includes('decor:pot') && !plants.includes('decor:bench'), `Plants lists only plants (${plants.join(', ')})`);
  await press('Enter');
  check((await inHand()) === plant && !(await isOpen()), `Enter takes it (${await inHand()})`);
  await page.keyboard.press('Escape');
  await settle(400);

  // 5b. #843: the pieces that hang on the house's walls have their own group, Walls, between Rugs and Outdoors.
  check(groups.names.join(',').includes('Rugs,Walls,Outdoors'), `Decorations has a Walls group after Rugs (${groups.names.join(', ')})`);
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(500);
  if ((await level()) === 'piece') await press('Escape');
  if ((await level()) !== 'group') {
    for (let i = 0; i < 8 && (await focused()) !== 'decorations'; i++) await press('ArrowDown');
    await press('Enter');
    await settle(300);
  }
  await page.click('#bmGroups [data-group="walls"]');
  await settle(500);
  const hung = await run(() => ({
    pieces: [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool),
  }));
  await shot('4c-walls.png');
  const wallIds = ['picture', 'photoframe', 'wallshelf', 'pennant', 'mirror', 'curtains', 'hangingplant', 'wallclock', 'stringlights'];
  check(wallIds.every((id) => hung.pieces.includes(`decor:${id}`)), `Walls lists every piece that hangs on a wall (${hung.pieces.join(', ')})`);
  check(hung.pieces.every((t) => wallIds.includes(t.replace('decor:', ''))), 'and nothing else');
  await run(() => window.solarbloom.hud.buildMenu.close()); // shut, still building (an Esc too many would stop building)
  await settle(500);
  check(!(await isOpen()), 'the menu shuts again');

  // 6. A gift: the menu opens on it, in its own group, marked New, until it is placed once.
  await run(() => { const g = window.solarbloom; g.sim.crafting.giveDecor('flowerbed'); g.offerDecor('decor:flowerbed'); }); // as a gift comes: made, then offered
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(600);
  const gift = await run(() => ({
    at: document.activeElement?.dataset?.tool,
    group: document.querySelector('#bmGroups [data-group].on')?.dataset.group,
    pieceNew: !!document.querySelector('#bmPieces [data-tool="decor:flowerbed"] .bm-new'),
    kindNew: !!document.querySelector('#buildMenu [data-kind="decorations"] .bm-new'),
  }));
  check(gift.at === 'decor:flowerbed' && gift.group === 'plants', `a gift opens the menu on itself, under Plants (${gift.at}, ${gift.group})`);
  check(gift.pieceNew && gift.kindNew, 'marked New, and so is Decorations');
  await shot('5-gift-new.png');
  check(await isOpen(), 'still open while its picture is taken');
  await press('Enter');
  await settle(600);
  await placeAt(home.x + 3, home.z);
  const after = await run(() => ({ fresh: window.solarbloom.settings.buildNew ?? [], placed: window.solarbloom.cozy.decorations().some((d) => d.kind === 'flowerbed') }));
  check(after.placed && !after.fresh.includes('decor:flowerbed'), `placed once, it is not new any more (${JSON.stringify(after)})`);
  await page.keyboard.press('Escape');
  await settle(400);

  // 7. A locked piece reads plainly: a lock, who to wake, and taking it says so instead.
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(400);
  for (let i = 0; i < 3 && (await level()) !== 'kind'; i++) await press('Escape'); // it opens on the piece in hand
  await settle(300);
  await page.click('#buildMenu [data-kind="power"]');
  await settle(500);
  const locked = await run(() => {
    const c = document.querySelector('#bmPieces [data-tool].locked');
    return c ? { tool: c.dataset.tool, why: c.querySelector('.bm-why')?.textContent ?? '', aria: c.getAttribute('aria-label') } : null;
  });
  check(!!locked && /^(Wake|Reach|Research|Not)/.test(locked.why), `a locked piece says what opens it (${locked?.tool}: ${locked?.why})`);
  if (locked) {
    await page.click(`#buildMenu [data-tool="${locked.tool}"]`, { force: true });
    await settle(400);
    const said = await run(() => document.querySelector('#buildMenu .bm-live')?.textContent ?? '');
    check((await isOpen()) && /locked/.test(said), `taking it keeps the menu open and says why (${said})`);
  }
  await shot('6-locked.png');

  // 8. Review shots of a step caught halfway, each way: the slide is held at half its length (its timer to drop the
  // old level held too), photographed, then let go.
  const hold = () =>
    run(() => {
      const m = window.solarbloom.hud.buildMenu;
      clearTimeout(m.leaveTimer);
      for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) {
        a.pause();
        a.currentTime = 100;
      }
      return [...document.querySelectorAll('#buildMenu .bm-col')].filter((c) => !c.hidden).length;
    });
  const letGo = () =>
    run(() => {
      for (const a of document.getAnimations().filter((a) => a.effect?.target?.closest?.('#buildMenu'))) a.finish();
      window.solarbloom.hud.buildMenu.settle();
    });
  for (let i = 0; i < 3 && (await level()) !== 'kind'; i++) await press('Escape');
  await settle(400);
  await run(() => document.querySelector('#buildMenu [data-kind="water"]').click());
  const fwd = await hold();
  check(fwd === 2, `halfway into Water both levels are on screen, one going, one coming (${fwd})`);
  await shot('7-step-in-halfway.png', false);
  await letGo();
  await settle(300);
  await shot('7b-water.png');
  await run(() => window.solarbloom.hud.buildMenu.back());
  const bwd = await hold();
  check(bwd === 2, `halfway back to the kinds both are on screen too (${bwd})`);
  await shot('8-step-back-halfway.png', false);
  await letGo();
  for (let i = 0; i < 3 && (await isOpen()); i++) await press('Escape');
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  console.error(e);
  failed++;
} finally {
  await browser.close();
  server?.httpServer.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
