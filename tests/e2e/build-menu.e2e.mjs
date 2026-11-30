// The build menu as levels from the left (the owner's design, 29 Nov 2026): the kinds down the left, the kind chosen
// slides its pieces in beside it, Decorations slides in its groups first. Checks choosing a kind, taking a piece and
// placing it in the top-down build view with the real mouse and keyboard, the way back out, a gift opening the menu on
// itself marked New until it is placed, and a locked piece saying who to wake. Review shots go to
// docs/review/build-menu/.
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
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
const shot = async (file) => {
  await page.screenshot({ path: `${out}/${file}`, timeout: 120_000 }); // software GL on a busy machine can be slow to hand over a frame
  console.log('shot', file);
};
const isOpen = () => run(() => !!document.querySelector('#buildMenu.open'));
const inHand = () => run(() => window.solarbloom.hud.currentTool);
const focused = () => run(() => {
  const a = document.activeElement;
  return a?.dataset?.kind ?? a?.dataset?.group ?? a?.dataset?.tool ?? null;
});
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
    const s = await screenOf(x, z);
    await page.mouse.move(s.x, s.y);
    await settle(400);
    await page.mouse.down();
    await page.mouse.up();
    await settle(700);
  };

  // 1. Q opens the menu from the left: the kinds in a column, in the owner's order, one of them open beside it.
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open', { timeout: 10_000 });
  await settle(600);
  const first = await run(() => {
    const col = document.querySelector('#buildMenu .bm-kinds').getBoundingClientRect();
    return { left: col.left, kinds: [...document.querySelectorAll('#buildMenu [data-kind]')].map((k) => k.querySelector('.bm-rnm').textContent), open: document.querySelector('#buildMenu [data-kind].on')?.dataset.kind, pieces: !document.querySelector('#bmPieces').hidden };
  });
  check(first.left < 60, `the menu comes in from the left (its first column at ${Math.round(first.left)} px)`);
  check(JSON.stringify(first.kinds) === JSON.stringify(['Power', 'Water', 'Garden', 'Ground', 'Machines', 'Storage', 'Decorations']), `the kinds, top to bottom: ${first.kinds.join(', ')}`);
  check(!!first.open && first.pieces, `a kind is open beside them (${first.open})`);
  await shot('1-kinds.png');

  // 2. A click on Ground slides its types in beside the kinds (#915), each with a thumbnail; a click on Paving slides
  // in its styles, with the road listed last.
  await page.click('#buildMenu [data-kind="paths"]');
  await settle(500);
  const types = await run(() => ({
    names: [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.querySelector('.bm-rnm').textContent),
    thumbs: document.querySelectorAll('#bmGroups [data-group] .bm-thumb').length,
    slid: document.querySelector('#bmGroups').classList.contains('slide'),
  }));
  check(JSON.stringify(types.names) === JSON.stringify(['Paving', 'Sand and gravel', 'Farm soil', 'Grass']), `Ground's types slide in: ${types.names.join(', ')}`);
  check(types.thumbs === 4 && types.slid, `each type has a thumbnail (${types.thumbs}), and the column slid in`);
  await shot('2a-ground-types.png');
  await page.click('#buildMenu [data-group="paving"]');
  await settle(500);
  const ground = await run(() => ({
    tools: [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool),
    slid: document.querySelector('#bmPieces').classList.contains('slide'),
    // where they sit once laid out (offsets: the slide-in animation's transform aside)
    right: document.querySelector('#bmPieces').offsetLeft >= document.querySelector('#buildMenu .bm-kinds').offsetLeft + document.querySelector('#buildMenu .bm-kinds').offsetWidth,
    groups: !document.querySelector('#bmGroups').hidden,
  }));
  check(ground.tools[0] === 'ground:garden-slabs' && ground.tools[ground.tools.length - 1] === 'road', `Paving's styles slide in: ${ground.tools.join(', ')}`);
  check(ground.slid && ground.right, 'to the right of the kinds');
  check(ground.groups, 'the types stay open beside them');
  await page.hover('#buildMenu [data-tool="road"]');
  await settle(300);
  const detail = await run(() => document.querySelector('#bmPieces .bm-detail')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/Road/.test(detail) && /Free to place/.test(detail), `the piece under the pointer is described (${detail.slice(0, 80)})`);
  await shot('2-ground.png');

  // 3. A click on Road puts it in Bloombot's hands and the menu shuts; a click on the ground lays it.
  await page.click('#buildMenu [data-tool="road"]');
  await settle(700);
  check(!(await isOpen()) && (await inHand()) === 'road', `a click takes the Road: in hand (${await inHand()}), the menu shut`);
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

  // 4. Q again opens the menu on the piece in hand; Esc steps back a level, then shuts it.
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(500);
  check((await focused()) === 'road', `it opens on the piece in hand (${await focused()})`);
  await press('Escape');
  check((await focused()) === 'paving', `Esc steps back to its type (${await focused()})`);
  await press('Escape');
  check((await focused()) === 'paths', `then to its kind (${await focused()})`);
  await press('Escape');
  check(!(await isOpen()), 'Esc again shuts the menu');

  // 5. The keyboard all the way: down the kinds to Decorations, into its groups, down to Plants, into its pieces.
  await run(() => window.solarbloom.sim.crafting.giveDecor('pot')); // a pot made, so Plants has one to take
  await page.keyboard.press('KeyQ');
  await page.waitForSelector('#buildMenu.open');
  await settle(500);
  await press('Escape'); // from the road to Paving
  await press('Escape'); // and to Ground
  for (let i = 0; i < 8 && (await focused()) !== 'decorations'; i++) await press('ArrowDown');
  check((await focused()) === 'decorations', 'the arrow keys walk down the kinds to Decorations');
  await press('Enter');
  const groups = await run(() => ({ shown: !document.querySelector('#bmGroups').hidden, names: [...document.querySelectorAll('#bmGroups [data-group]')].map((g) => g.querySelector('.bm-rnm').textContent) }));
  check(groups.shown && groups.names[0] === 'All', `Enter goes into its groups: ${groups.names.join(', ')}`);
  check(/^(all|furniture|plants|lights|rugs|outdoors)$/.test((await focused()) ?? ''), `with the focus on a group (${await focused()})`);
  for (let i = 0; i < 6 && (await focused()) !== 'plants'; i++) await press('ArrowDown');
  check((await focused()) === 'plants', 'down to Plants, which opens beside them');
  await shot('4-decor-groups.png');
  await press('Enter');
  const plant = await focused();
  check(plant?.startsWith('decor:'), `Enter goes into the Plants (${plant})`);
  const plants = await run(() => [...document.querySelectorAll('#bmPieces [data-tool]')].map((c) => c.dataset.tool));
  check(plants.includes('decor:pot') && !plants.includes('decor:bench'), `Plants lists only plants (${plants.join(', ')})`);
  await press('Enter');
  check((await inHand()) === plant && !(await isOpen()), `Enter takes it (${await inHand()})`);
  await page.keyboard.press('Escape');
  await settle(400);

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
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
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
