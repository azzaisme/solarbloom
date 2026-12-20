// #981: a region's Keeper and its four scenes, played the way a player meets them: woken with five of one thing,
// its patch pulsed green, its landmark woken, then three gifts it likes. Each scene plays at its moment, where it
// happened (for the patch and the landmark the Keeper hurries over from where it stands), with both of them in frame
// above the box, the script's first line first, the Keeper's bubble quiet (the scene says it instead), and the reply
// picked at the meeting coming back in the scene the script puts it in. One topic per region (story-keepers-*.mjs).

/** What the scene box shows now. */
const view = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const el = document.querySelector('#scene');
    return {
      id: g.story.runner.scene?.id ?? null,
      playing: g.story.playing,
      kind: g.story.runner.view.kind,
      name: el?.querySelector('.sc-name')?.textContent ?? '',
      text: el?.querySelector('.sc-text')?.getAttribute('aria-label') ?? '',
      // #981: another page of this line follows (the runner's word, and the box's mark)
      more: !!g.story.runner.view.more,
      done: !!g.story.runner.view.done,
      moreMark: !!el?.querySelector('.sc-more'),
      // the page's words all inside the box (it never grows past three lines)
      fits: (() => {
        const p = el?.querySelector('.sc-text');
        return !p || p.scrollHeight <= p.clientHeight + 1;
      })(),
      replies: [...(el?.querySelectorAll('.sc-reply') ?? [])].map((b) => b.textContent),
      bubble: !document.querySelector('.oc-bubble')?.hidden,
      waiting: g.story.runner.waitingOn ?? null,
      pending: g.story.memory.pending().map((p) => p.id),
      photo: !!g.photo?.active,
    };
  });

/** Waits for the scene `id` to show its first line (the Keeper may first have to walk over). */
async function waitFor(t, id, label, timeout = 30_000) {
  await t.page.waitForFunction((want) => window.solarbloom.story.runner.scene?.id === want && window.solarbloom.story.runner.view.kind === 'line', id, { timeout }).catch(() => {});
  const v = await view(t);
  t.expect(v.id === id && v.kind === 'line', `${label}: the scene ${id} should be playing (${JSON.stringify(v)})`);
  await t.settle(1200); // the camera settles; past the start guard
}

/** Both of them above the box and under the top bar, on screen, big enough to read. */
async function framed(t, keeper, label) {
  // (#981: a line with its own shot of a place, Fern's open panes: the place is the shot, not the two of them; the
  // lines after are checked for both of them clear of the box)
  if (await t.run(() => !!window.solarbloom.story.placeShotOn)) {
    t.log(`${label}: the first line has its own shot of the place: no two-shot to check on it`);
    return;
  }
  const f = await t.run((id) => {
    const g = window.solarbloom;
    const top = document.querySelector('#scene .sc-box').getBoundingClientRect().top;
    const bar = document.querySelector('#scene .sc-bar.t').getBoundingClientRect().bottom;
    const Vec3 = g.camera.entity.getPosition().constructor;
    const at = (x, y, z) => g.camera.onScreen(new Vec3(x, y, z), 0);
    const [bx, by, bz] = g.bot.world();
    const kp = g.keepers.headWorld(id);
    const r = (p) => (p ? { x: Math.round(p.x), y: Math.round(p.y) } : null);
    const k = g.sim.keepers.pose(id);
    return {
      top,
      bar,
      w: innerWidth,
      bot: { head: r(at(bx, by + 0.9, bz)), feet: r(at(bx, by, bz)) },
      keeper: { head: r(kp && at(kp.x, kp.y, kp.z)), feet: r(kp && at(kp.x, kp.y - 1.15, kp.z)) },
      apart: Math.hypot(k.x - g.bot.pose.x, k.z - g.bot.pose.z),
    };
  }, keeper);
  const j = JSON.stringify(f);
  for (const [who, p] of [['Bloombot', f.bot], [keeper, f.keeper]]) {
    t.expect(p.head && p.feet, `${label}: ${who} should be on screen (${j})`);
    if (!p.head || !p.feet) continue;
    t.expect(p.feet.y < f.top && p.head.y > f.bar - 4, `${label}: ${who} should stand between the top bar and the box (${j})`);
    t.expect(p.feet.x > 0 && p.feet.x < f.w, `${label}: ${who} should be on screen across (${j})`);
  }
  const band = f.top - f.bar;
  const tall = f.keeper.feet && f.keeper.head ? f.keeper.feet.y - f.keeper.head.y : 0;
  t.expect(tall >= 0.3 * band, `${label}: ${keeper} should be big enough to read, a two-shot (${tall}px of ${Math.round(band)}px)`);
  t.log(`${label}: ${keeper} ${tall}px tall in a ${Math.round(band)}px band, ${f.apart.toFixed(1)} tiles from Bloombot`);
}

/**
 * #981: at a line that names animals ("two butterflies", "swallows", "bees!"), at least `n` of `kind` have come to
 * Bloombot in the scene and landed, and each is on screen, clear of the line's box, and big enough there to make
 * out (ANIMAL_PX across at the least), with nothing solid between it and the camera. They take a moment to fly in
 * (a line can bring its own), so this waits a little for them.
 */
/** #981: how many screen pixels across a named animal must be, at the least, to count as seen (a speck is not) */
const ANIMAL_PX = 10;

/** #1058: Bloombot's head as the check sees it: a ball this far under its top (head_end), this big (world units) */
const BOT_HEAD = { below: 0.24, r: 0.22 };
async function animalsThere(t, label, { kind, n }, text) {
  let r;
  for (let i = 0; i < 24; i++) {
    r = await t.run(({ kind, minPx, BOT_HEAD }) => {
      const g = window.solarbloom;
      const top = document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight;
      const Vec3 = g.camera.entity.getPosition().constructor;
      const all = g.sceneVisitorsNow().filter((v) => v.kind === kind);
      const landed = all.filter((v) => v.landed);
      const right = g.camera.entity.right;
      const px = [];
      const at = [];
      let hidden = 0;
      // Bloombot's own round head hides what sits behind it (BOT_HEAD: its middle under the top, and its radius)
      const [bx0, , bz0] = g.bot.world();
      const tops = g.app.root.find((n) => n.name === 'head_end').map((n) => n.getPosition()).filter((p) => Math.hypot(p.x - bx0, p.z - bz0) < 0.6);
      const head = tops.length ? { x: tops[0].x, y: tops[0].y - BOT_HEAD.below, z: tops[0].z } : undefined;
      const seen = landed.filter((v) => {
        // (#981: its middle, half its length up, where the bird is drawn, not the point its feet stand on: a bird on
        // Bloombot's arm low in the frame has its body clear of the box, its feet right at the box's edge)
        const vy = v.y + v.length * 0.5;
        const p = g.camera.onScreen(new Vec3(v.x, vy, v.z), 0);
        const q = g.camera.onScreen(new Vec3(v.x + right.x * v.length, vy + right.y * v.length, v.z + right.z * v.length), 0);
        const across = p && q ? Math.hypot(q.x - p.x, q.y - p.y) : 0;
        px.push(Math.round(across));
        // and nothing solid between the camera and it (a tree's trunk, a planter's rim): sampled along the sight line
        const c = g.camera.entity.getPosition();
        let hid = false;
        // (to its middle, half its length up, and stopping two body lengths short of it: not the ground it stands on)
        const my = v.y + v.length * 0.5;
        const d = Math.hypot(v.x - c.x, my - c.y, v.z - c.z);
        const end = Math.max(0, 1 - (2 * v.length) / d);
        for (let k = 1; k <= 24 && !hid; k++) {
          const f = (k / 24) * end;
          hid = g.solidAt(c.x + (v.x - c.x) * f, c.y + (my - c.y) * f, c.z + (v.z - c.z) * f);
        }
        // (and behind Bloombot's head: the sight line passes through it before it reaches the animal)
        if (!hid && head) {
          const ux = v.x - c.x, uy = my - c.y, uz = v.z - c.z;
          const L2 = ux * ux + uy * uy + uz * uz;
          const k = Math.max(0, Math.min(1, ((head.x - c.x) * ux + (head.y - c.y) * uy + (head.z - c.z) * uz) / L2));
          const near = Math.hypot(c.x + ux * k - head.x, c.y + uy * k - head.y, c.z + uz * k - head.z);
          hid = near < BOT_HEAD.r && k < 1 - v.length / Math.sqrt(L2);
        }
        if (hid) hidden++;
        if (p) at.push({ x: p.x, y: p.y, w: across });
        return !hid && p && p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < top && across >= minPx;
      });
      // apart: no two closer on screen than the smaller of them is across (so each can be told from the others)
      let gap = Infinity;
      for (let i = 0; i < at.length; i++)
        for (let j = i + 1; j < at.length; j++) gap = Math.min(gap, Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) / Math.min(at[i].w, at[j].w));
      return { coming: all.length, landed: landed.length, seen: seen.length, px, hidden, at: at.map((a) => [Math.round(a.x), Math.round(a.y)]), top: Math.round(top), w: innerWidth, apart: Number.isFinite(gap) ? Math.round(gap * 100) / 100 : null };
    }, { kind, minPx: ANIMAL_PX, BOT_HEAD });
    if (r.landed >= n && r.seen >= n && (r.apart === null || r.apart >= 1)) break;
    await t.settle(250);
  }
  t.log(`${label}: at "${text.slice(0, 36)}": ${r.landed} ${kind} landed, ${r.seen} on screen (${r.px.join(', ')} px across, apart ${r.apart ?? '-'}× the smaller)`);
  await t.shot(`${label}-${kind}-${n}`); // for review: the animals the line names, in the shot
  t.expect(r.apart === null || r.apart >= 1, `${label}: the ${kind} should sit apart, each clear of the others (${JSON.stringify(r)})`);
  t.expect(r.landed >= n && r.seen >= n, `${label}: ${n} ${kind} should be there, on screen, as the line says them (${JSON.stringify(r)} at "${text.slice(0, 40)}")`);
}

/**
 * #981 (conductor, 17 Dec): how far the Keeper's face points from Bloombot (degrees): its body's facing plus its
 * head's turn (KeeperVisuals.faceOf), against the bearing from the Keeper to Bloombot. Waits a moment for it to turn
 * (it turns to Bloombot as the scene starts, a little each frame).
 */
async function faceOff(t, K) {
  const off = () =>
    t.run((K) => {
      const g = window.solarbloom;
      const f = g.keepers.faceOf(K);
      const kh = g.keepers.headWorld(K);
      const [bx, , bz] = g.bot.world();
      if (f === undefined || !kh) return null;
      const want = Math.atan2(bx - kh.x, bz - kh.z);
      return Math.abs((Math.atan2(Math.sin(f - want), Math.cos(f - want)) * 180) / Math.PI);
    }, K);
  for (let i = 0; i < 12; i++) {
    const d = await off();
    if (d === null || d <= 45) return d;
    await t.settle(150);
  }
  return off();
}

/**
 * #981 (owner's pick A): at the patch scene's first line, the story's shower is falling: the weather is rain, its drops
 * are drawn, and the stream runs its course (its sheets in WaterLife), most of it on screen above the line's box.
 */
async function showerShown(t, id) {
  const r = await t.run((id) => {
    const g = window.solarbloom;
    const s = g.sim;
    const sh = s.weather.shower();
    const st = g.showerStream.shown;
    const top = document.querySelector('#scene .sc-box').getBoundingClientRect().top;
    const bar = document.querySelector('#scene .sc-bar.t').getBoundingClientRect().bottom;
    const Vec3 = g.camera.entity.getPosition().constructor;
    // the stream's course, sampled along it, on screen and clear of the box and the bars
    const course = st?.course ?? [];
    let seen = 0;
    let n = 0;
    for (let i = 0; i + 1 < course.length; i++)
      for (let f = 0; f < 1; f += 0.25) {
        const x = course[i][0] + (course[i + 1][0] - course[i][0]) * f + 0.5;
        const z = course[i][1] + (course[i + 1][1] - course[i][1]) * f + 0.5;
        const p = g.camera.onScreen(new Vec3(x, g.camera.ground(x, z) ?? 0, z), 0);
        n++;
        if (p && p.x > 0 && p.x < innerWidth && p.y > bar && p.y < top) seen++;
      }
    return { kind: s.weather.kind(), shower: sh ?? null, rain: g.weatherVisuals.rain, drawn: g.weatherVisuals.rainDrawn, stream: st ? { id: st.id, k: st.k, sheets: st.sheets } : null, seen, n };
  }, id);
  t.log(`patch: the shower at the first line: ${JSON.stringify(r)}`);
  t.expect(r.shower?.id === id && r.kind === 'rain', `the ${id} shower should be falling as the scene starts (${JSON.stringify(r)})`);
  t.expect(r.drawn && r.rain > 0.5, `rain should be falling in the shot (${JSON.stringify(r)})`);
  t.expect(r.stream?.id === id && r.stream.k > 0.9 && r.stream.sheets >= 1, `the stream should be running, full (${JSON.stringify(r.stream)})`);
  t.expect(r.seen >= 4, `the stream should be on screen, above the box (${r.seen} of ${r.n} points along it)`);
}

/** #981: after the scene, the shower passes (run on to its end): the stream dries away, the rain stops, the day's weather is back. */
async function showerPassed(t) {
  const before = await t.run(() => {
    const s = window.solarbloom.sim;
    const sh = s.weather.shower();
    if (sh) s.advance(sh.left + 1);
    return { day: s.weather.kindOn(s.clock.gameDay()), now: s.weather.kind(), shower: s.weather.shower() ?? null };
  });
  await t.page.waitForFunction(() => !window.solarbloom.showerStream.shown && !window.solarbloom.weatherVisuals.rainDrawn, null, { timeout: 40_000 }).catch(() => {});
  const after = await t.run(() => ({ stream: window.solarbloom.showerStream.shown ?? null, rain: window.solarbloom.weatherVisuals.rain, drawn: window.solarbloom.weatherVisuals.rainDrawn, done: window.solarbloom.sim.state.showers }));
  t.log(`patch: after the shower: ${JSON.stringify({ ...before, ...after })}`);
  t.expect(!before.shower && before.now === before.day, `once over, the day's own weather should carry on (${JSON.stringify(before)})`);
  t.expect(!after.stream, `the stream should dry away (${JSON.stringify(after)})`);
  t.expect(before.day === 'rain' || before.day === 'storm' || (!after.drawn && after.rain < 0.1), `and the rain should stop (${JSON.stringify(after)})`);
  t.expect(!after.done?.now && after.done?.done?.length === 1, `the shower is kept as fallen, once (${JSON.stringify(after.done)})`);
}

/**
 * #981: at a line that names a place ("the little pond over there"), the scene's spot for it (`game.story.spot`) is on
 * screen, clear of the box. `pending`: the place isn't in the world yet (another branch builds it), so a missing spot is
 * logged as waiting on it, not failed; once the spot exists it must be in the shot.
 */
async function thingThere(t, label, { spot, pending, name, open, wait, bee, fruit, facing, bees, swallows, wet, rain }, text, keeper) {
  // (`wait`: ms of play first, so a shot catches the thing part way through changing: the flower opening)
  if (wait) await t.settle(wait);
  const r = await t.run(([spot, keeper]) => {
    const g = window.solarbloom;
    const c = g.story.spot(spot);
    if (!c) return { spot: null };
    const top = document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight;
    const Vec3 = g.camera.entity.getPosition().constructor;
    const p = g.camera.onScreen(new Vec3(c.x, g.camera.ground(c.x, c.z) ?? 0, c.z), 0);
    // #981: the plaza's flower: there, and how far open (0 a bud .. 1 open)
    // (its head, up its stem, is what is seen: on screen above the box)
    const f = spot === 'flower' ? g.storyWorld?.flower : undefined;
    const hw = f?.head?.getPosition();
    const h = hw ? g.camera.onScreen(hw, 0) : undefined;
    // #981: Fern's cold frame: its lid (what is seen, a little over the ground), the bee and how far the tomatoes have set
    const cf = spot === 'coldframe' ? g.storyWorld?.coldFrame : undefined;
    const cw = cf?.entity.getPosition();
    const cq = cw ? g.camera.onScreen(new Vec3(cw.x, cw.y + 0.3, cw.z), 0) : undefined;
    const q = f ? h : cf ? cq : p;
    // #981: a landmark is seen, not only on screen: nothing solid (a wall, a terrace) between the camera and its body,
    // a couple of metres up it, sampled along the sight line and stopping short of it (it is solid itself), with neither
    // a prop nor the ground (a terrace above) in the way
    let hidden = false;
    let hiddenBy;
    if (spot === 'landmark' && p) {
      const cam = g.camera.entity.getPosition();
      const y = (g.camera.ground(c.x, c.z) ?? 0) + 2;
      const d = Math.hypot(c.x - cam.x, y - cam.y, c.z - cam.z);
      const end = Math.max(0, 1 - 1.6 / d);
      for (let k = 1; k <= 32 && !hidden; k++) {
        const f2 = (k / 32) * end;
        const sx = cam.x + (c.x - cam.x) * f2;
        const sy = cam.y + (y - cam.y) * f2;
        const sz = cam.z + (c.z - cam.z) * f2;
        // (a prop, or the ground itself: a terrace's wall between them)
        hidden = g.solidAt(sx, sy, sz) || (g.camera.ground(sx, sz) ?? -Infinity) >= sy;
      }
      // nor a speaker standing in front of it (Gable before the Rooftop Core): its body, a metre and a half up, inside
      // Bloombot's or the Keeper's box on screen, with them the nearer
      const mid = new Vec3(c.x, (g.camera.ground(c.x, c.z) ?? 0) + 1.5, c.z);
      const m = g.camera.onScreen(mid, 0);
      const far = Math.hypot(mid.x - cam.x, mid.z - cam.z);
      const [bx, by, bz] = g.bot.world();
      const kp = keeper ? g.keepers.headWorld(keeper) : undefined;
      const who = [{ x: bx, y: by, z: bz, h: 0.9 }, ...(kp ? [{ x: kp.x, y: kp.y - 1.15, z: kp.z, h: 1.15 }] : [])];
      for (const a of who) {
        if (hidden || !m) break;
        if (Math.hypot(a.x - cam.x, a.z - cam.z) >= far) continue;
        const ft = g.camera.onScreen(new Vec3(a.x, a.y, a.z), 0);
        const hd = g.camera.onScreen(new Vec3(a.x, a.y + a.h, a.z), 0);
        if (!ft || !hd) continue;
        const half = Math.max(12, (ft.y - hd.y) * 0.4);
        hidden = Math.abs(m.x - ft.x) < half && m.y > hd.y && m.y < ft.y;
        if (hidden) who.by = a === who[0] ? 'Bloombot' : keeper;
      }
      if (hidden && who.by) hiddenBy = who.by;
    }
    // (#981: the camera's heading against the shot's, and the angles it tried: for a landmark not seen)
    const ls = g.story.lastShot;
    const why = spot === 'landmark' && ls ? { heading: Math.round(g.camera.heading), yaw: ls.yaw, pitch: ls.pitch, tried: (ls.trace ?? []).map((tr) => `${Math.round(tr.yaw)}/${tr.pitch}:${tr.hidden}${tr.look ? '+' : ''}${tr.lookHit ? '[' + tr.lookHit + ']' : ''}`).join(' '), hits: ls.trace?.[0]?.hits, bot: [+g.bot.pose.x.toFixed(1), +g.bot.pose.z.toFixed(1)], walking: g.bot.walking, keeper: keeper ? [+g.sim.keepers.pose(keeper).x.toFixed(1), +g.sim.keepers.pose(keeper).z.toFixed(1)] : null } : undefined;
    return { spot: c, x: q ? Math.round(q.x) : null, y: q ? Math.round(q.y) : null, hidden, ...(why ? { why } : {}), ...(hiddenBy ? { hiddenBy } : {}), seen: !hidden && !!q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < top, ...(f ? { shown: f.shown, open: +f.level.toFixed(2), head: hw && [+hw.x.toFixed(2), +hw.y.toFixed(2), +hw.z.toFixed(2)] } : {}), ...(cf ? { bee: cf.beeState, fruit: +cf.level.toFixed(2) } : {}) };
  }, [spot, keeper]);
  if (!r.spot && pending) return t.log(`${label}: at "${text.slice(0, 36)}": no ${spot} yet (pending: ${pending})`);
  t.log(`${label}: at "${text.slice(0, 36)}": the ${spot} at ${JSON.stringify(r)}`);
  await t.shot(`${label}-${name ?? spot}`);
  t.expect(!!r.spot && r.seen, `${label}: the ${spot} the line names should be in the shot (${JSON.stringify(r)} at "${text.slice(0, 40)}")`);
  if (open) t.expect(r.shown === true && r.open >= open[0] && r.open <= open[1], `${label}: the ${spot} should be there, ${open[0]} to ${open[1]} open (${JSON.stringify(r)} at "${text.slice(0, 40)}")`);
  // #985: water the line names (the sea in through the Sea Lock's open gates): the spot's cell is under water, as drawn
  if (wet) {
    const w = await t.run((spot) => {
      const g = window.solarbloom;
      const c = g.story.spot(spot);
      const tile = c && g.sim.grid.peek('g', Math.floor(c.x), Math.floor(c.z));
      return { water: tile?.feature === 'water', covered: !!tile && g.sim.water.covered(tile), bared: tile ? +g.sim.water.bared(tile).toFixed(2) : null };
    }, spot);
    t.log(`${label}: the water at the ${spot}: ${JSON.stringify(w)}`);
    t.expect(w.water && w.covered, `${label}: the ${spot} the line names should be under water (${JSON.stringify(w)} at "${text.slice(0, 40)}")`);
  }
  // #985: rain the line names (Sluice's spillway): the story's shower is falling, and the weather is rain
  if (rain) {
    const w = await t.run(() => {
      const wx = window.solarbloom.sim.weather;
      return { kind: wx.kind(), shower: wx.shower()?.id ?? null, rain: +wx.rain().toFixed(2) };
    });
    t.log(`${label}: the weather at "${text.slice(0, 36)}": ${JSON.stringify(w)}`);
    t.expect(w.kind === 'rain' && w.shower === rain && w.rain > 0, `${label}: the ${rain} shower the line names should be falling (${JSON.stringify(w)} at "${text.slice(0, 40)}")`);
  }
  // #981: the cold frame's bee (flying in, or inside) and its tomatoes (how far set) as the line says
  // #981: the Great Greenhouse's bees going in at its open panes, on screen over the box
  if (bees) {
    const b = await t.run(() => {
      const g = window.solarbloom;
      const top = document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight;
      const all = g.storyWorld.greenhouseBees?.positions() ?? [];
      const seen = all.map((p) => g.camera.onScreen(p, 0)).filter((q) => q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < top);
      const c = g.camera;
      const e = c.entity.getPosition();
      return { flying: all.length, seen: seen.length, cam: { heading: Math.round(c.heading), pitch: +(c.pitch ?? NaN).toFixed?.(1), goal: c.pitchGoal, zoom: +c.zoomTarget.toFixed(2), at: [e.x, e.y, e.z].map((v) => +v.toFixed(1)), place: g.story.runner.view.place } };
    });
    t.log(`${label}: bees at "${text.slice(0, 30)}": ${JSON.stringify(b)}`);
    t.expect(b.seen >= bees, `${label}: at least ${bees} bee(s) going in should be on screen (${JSON.stringify(b)})`);
  }
  // #981: Spire Heights' swallows ("The swallows have the top floors now"): on screen over the box, each big enough to
  // read as a bird (its wings at least 14 px across)
  if (swallows) {
    const b = await t.run(() => {
      const g = window.solarbloom;
      const top = document.querySelector('#scene .sc-box')?.getBoundingClientRect().top ?? innerHeight;
      const right = g.camera.entity.right;
      const span = 0.34 * 2.2;
      const seen = g.storyWorld.towers
        .swallowsAt()
        .map((p) => {
          const a = g.camera.onScreen(p, 0);
          const e = g.camera.onScreen(p.clone().add(right.clone().mulScalar(span)), 0);
          return a && e ? { x: a.x, y: a.y, px: Math.hypot(e.x - a.x, e.y - a.y) } : null;
        })
        .filter((q) => q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < top);
      const c = g.camera;
      const e = c.entity.getPosition();
      return { seen: seen.length, big: seen.filter((q) => q.px >= 14).length, px: seen.map((q) => Math.round(q.px)), cam: { heading: Math.round(c.heading), pitch: +(c.pitch ?? NaN).toFixed?.(1), goal: c.pitchGoal, zoom: +c.zoomTarget.toFixed(2), at: [e.x, e.y, e.z].map((v) => +v.toFixed(1)), place: g.story.runner.view.place } };
    });
    t.log(`${label}: swallows at "${text.slice(0, 30)}": ${JSON.stringify(b)}`);
    t.expect(b.big >= swallows, `${label}: at least ${swallows} swallows should be on screen, big enough to read as birds (${JSON.stringify(b)})`);
  }
  // #981: both speakers turned at least side-on to the camera, never their backs to it ("I opened every pane")
  if (facing) {
    const f = await t.run((K) => {
      const g = window.solarbloom;
      const c = g.camera.entity.getPosition();
      const off = (face, x, z) => {
        const want = Math.atan2(c.x - x, c.z - z);
        return Math.round(Math.abs((Math.atan2(Math.sin(face - want), Math.cos(face - want)) * 180) / Math.PI));
      };
      const [bx, , bz] = g.bot.world();
      const kh = g.keepers.headWorld(K);
      return { bloombot: off(g.bot.pose.facing, bx, bz), keeper: kh ? off(g.keepers.faceOf(K), kh.x, kh.z) : null };
    }, keeper);
    t.log(`${label}: degrees each faces off the camera at "${text.slice(0, 30)}": ${JSON.stringify(f)}`);
    t.expect(f.bloombot <= facing && f.keeper !== null && f.keeper <= facing, `${label}: both should face the camera at least side-on, not turned away (${JSON.stringify(f)} over ${facing}°)`);
  }
  if (bee) t.expect(bee.includes(r.bee), `${label}: the bee should be ${bee.join(' or ')} (${JSON.stringify(r)} at "${text.slice(0, 40)}")`);
  if (fruit) t.expect(r.fruit >= fruit[0] && r.fruit <= fruit[1], `${label}: the tomatoes should be ${fruit[0]} to ${fruit[1]} set (${JSON.stringify(r)} at "${text.slice(0, 40)}")`);
}

/** How far the Keeper stands from Bloombot, and from its home. */
const where = (t, K) =>
  t.run((K) => {
    const g = window.solarbloom;
    const k = g.sim.keepers.pose(K);
    const d = g.sim.keepers.def(K);
    return { apart: Math.hypot(k.x - g.bot.pose.x, k.z - g.bot.pose.z), home: Math.hypot(k.x - d.x - 0.5, k.z - d.z - 0.5) };
  }, K);

/**
 * The owner's pick (A, 14 Dec 2026): for its patch and landmark scenes a Keeper hurries over from far off, about ten
 * seconds at most, and the scene starts with it beside Bloombot. `t0` is when the moment happened.
 */
async function cameOver(t, K, before, t0, label, sceneId, during) {
  // records what the scene waits on, from the moment on (the Keeper on its way, the change still showing)
  // and when the Keeper arrives, on the game's own clock (the seconds the game played: a player's seconds; the
  // headless browser draws fewer frames than real time, so the wall clock reads longer than play does)
  // #981: a scene that meets at a spot (Tock at the plaza's flower): the Keeper hurries there, not to Bloombot
  const meet = await t.run((id) => {
    const g = window.solarbloom;
    const s = g.story.runner.def(id);
    return (s && g.story.meetAt(s)) ?? null;
  }, sceneId);
  await t.run(([K, meet]) => {
    const g = window.solarbloom;
    window.__sceneWaits = [];
    window.__simT0 = g.sim.time;
    window.__simThere = undefined;
    clearInterval(window.__sceneWaitsTimer);
    window.__sceneWaitsTimer = setInterval(() => {
      const w = g.story.runner.waitingOn;
      if (w && window.__sceneWaits.at(-1) !== w.blocker) window.__sceneWaits.push(w.blocker);
      const k = g.sim.keepers.pose(K);
      const to = meet ?? g.bot.pose;
      if (window.__simThere === undefined && Math.hypot(k.x - to.x, k.z - to.z) <= 2.5) window.__simThere = g.sim.time - window.__simT0;
      if (g.story.playing) clearInterval(window.__sceneWaitsTimer);
    }, 30);
  }, [K, meet]);
  if (during) await during(t);
  await t.page.waitForFunction(([K, meet]) => {
    const g = window.solarbloom;
    const k = g.sim.keepers.pose(K);
    const to = meet ?? g.bot.pose;
    return Math.hypot(k.x - to.x, k.z - to.z) <= 2.5;
  }, [K, meet], { timeout: 30_000 }).catch(() => {});
  const there = (Date.now() - t0) / 1000;
  await t.page.waitForFunction((want) => window.solarbloom.story.runner.scene?.id === want, sceneId, { timeout: 60_000 }).catch(() => {});
  const secs = (Date.now() - t0) / 1000;
  const w = await where(t, K);
  const waits = await t.run(() => window.__sceneWaits ?? []);
  const played = await t.run(() => window.__simThere ?? Infinity);
  t.log(`${label}: ${K} came ${before.toFixed(1)} tiles in ${played.toFixed(1)} s of play (${there.toFixed(1)} s on the wall clock); the scene started ${secs.toFixed(1)} s after the moment (waited on ${waits.join(', ') || 'nothing'}), ${w.apart.toFixed(1)} tiles from Bloombot`);
  t.expect(before > 6, `${label}: ${K} should start out of the scene's reach, so it has to come over (${before.toFixed(1)} tiles)`);
  if (meet) {
    const k = await t.run((K) => window.solarbloom.sim.keepers.pose(K), K);
    const d = Math.hypot(k.x - meet.x, k.z - meet.z);
    t.log(`${label}: ${K} met at (${meet.x}, ${meet.z}), ${d.toFixed(1)} tiles from it`);
    t.expect(d <= 1.6, `${label}: the scene should start with ${K} beside its meeting spot (${d.toFixed(1)} tiles from it)`);
    // (StoryScenes MEET_REACH_TILES: the scene waits till Bloombot is this near the spot; Fern's lawn is down from the
    // greenhouse door, 8 or 9 tiles off)
    t.expect(w.apart <= 12, `${label}: and Bloombot near enough to walk over (${w.apart.toFixed(1)} tiles)`);
  } else t.expect(w.apart <= 2.5, `${label}: the scene should start with ${K} beside Bloombot (${w.apart.toFixed(1)} tiles)`);
  t.expect(played <= 10, `${label}: ${K} should be there in about ten seconds of play (${played.toFixed(1)} s; ${there.toFixed(1)} s on the wall clock)`);
  return waits;
}

/** After the scene the Keeper strolls home (a walk, so this waits for it). */
async function wentHome(t, K, label) {
  await t.page.waitForFunction((K) => {
    const g = window.solarbloom;
    const k = g.sim.keepers.pose(K);
    const d = g.sim.keepers.def(K);
    return !g.sim.keepers.visiting(K) && Math.hypot(k.x - d.x - 0.5, k.z - d.z - 0.5) <= 1.5;
  }, K, { timeout: 120_000 }).catch(() => {});
  const w = await where(t, K);
  t.expect(w.home <= 1.5, `${label}: ${K} should be back home after the scene (${w.home.toFixed(1)} tiles from it)`);
}

/** Plays the scene to its end with E, picking reply `pick` (0-based); returns the lines and whether a bubble showed. */
/** Where their feet are against the box's top edge now (px; positive: clear of it). */
const clearOfBox = (t, K) =>
  t.run((K) => {
    const g = window.solarbloom;
    const box = document.querySelector('#scene .sc-box')?.getBoundingClientRect();
    if (!box) return null;
    const Vec3 = g.camera.entity.getPosition().constructor;
    const [bx, by, bz] = g.bot.world();
    const kp = g.keepers.headWorld(K);
    const bot = g.camera.onScreen(new Vec3(bx, by, bz), 0);
    const k = kp && g.camera.onScreen(new Vec3(kp.x, kp.y - 1.15, kp.z), 0);
    return { bot: bot ? Math.round(box.top - bot.y) : null, keeper: k ? Math.round(box.top - k.y) : null };
  }, K);

/**
 * #971: the camera in close on a keepsake being handed over (the tram sign Pylon holds out as it says what the sign
 * says): what matters on that line is the keepsake, so it must be on screen and clear of the box (px; positive: clear),
 * and its holder's head on screen. Null when the camera is not on a keepsake.
 */
const keepsakeClear = (t) =>
  t.run(() => {
    const g = window.solarbloom;
    const it = g.story.itemShotOn ? g.actors?.heldItem : undefined;
    const box = document.querySelector('#scene .sc-box')?.getBoundingClientRect();
    if (!it || !box) return null;
    const Vec3 = g.camera.entity.getPosition().constructor;
    const p = g.camera.onScreen(new Vec3(it.at.x, it.at.y, it.at.z), 0);
    const head = it.holder === 'bloombot' ? g.bot.visuals.eyeWorld(new Vec3()) : g.keepers.headWorld(it.holder);
    const h = head && g.camera.onScreen(head, 0);
    const across = (q) => !!q && q.x > 0 && q.x < innerWidth && q.y > 0;
    return { holder: it.holder, model: it.model, item: p ? Math.round(box.top - p.y) : null, itemAcross: across(p), head: across(h), headAt: h ? [Math.round(h.x), Math.round(h.y)] : head ? 'off' : null };
  });

async function playOut(t, pick, label, { knackAfter = false, keeper, animals = [], things = [], acts = [] } = {}) {
  // #981: an acted beat to watch (it plays out, not skipped): `after` the line it follows, `run` while it plays
  const watched = new Set();
  // the lines as said (a long line's pages joined back up), and the pages as shown
  const seen = [];
  const pages = [];
  let bubble = false;
  let worst = Infinity;
  let more = false;
  /** #971: the first keepsake the camera came in close on */
  let keepsake;
  let faceWorst = 0;
  for (let i = 0; i < 90; i++) {
    const n = await view(t);
    if (!n.playing) break;
    bubble ||= n.bubble;
    if (n.kind === 'line' && pages.at(-1) !== n.text) {
      pages.push(n.text);
      if (more) seen[seen.length - 1] += ` ${n.text}`;
      else seen.push(n.text);
      more = n.more;
      if (!n.done) {
        await t.page.keyboard.press('KeyE'); // typed out whole (a press on a shown page would turn it)
        await t.settle(150);
      }
      // #981: a line that names animals is said with them there: landed by Bloombot, and on screen
      for (const a of animals) if (a.at.test(n.text)) await animalsThere(t, label, a, n.text);
      // and a place it names (Moss's pond) is in the shot
      for (const th of things) if (th.at.test(n.text)) await thingThere(t, label, th, n.text, keeper);
      // (the box draws the typed-out page on its next frame: wait for it, as a slow headless frame can lag the press)
      await t.page.waitForFunction(() => !window.solarbloom.story.runner.view.done || !!document.querySelector('#scene .sc-next')?.textContent, null, { timeout: 2000 }).catch(() => {});
      const w = await view(t);
      t.expect(w.fits, `${label}: every page should fit the box ("${n.text.slice(0, 40)}")`);
      t.expect(w.moreMark === w.more, `${label}: the more mark should show just when another page follows ("${n.text.slice(0, 40)}", more ${w.more})`);
      // #971: a keepsake held out as the line is said: the camera comes in close on it (once it has got there)
      if (await t.run(() => window.solarbloom.story.itemShotOn)) {
        await t.settle(1500);
        const s = await keepsakeClear(t);
        keepsake ??= s;
        t.log(`${label}: in close on the keepsake at "${n.text.slice(0, 40)}": ${JSON.stringify(s)}`);
        await t.shot(`${label}-keepsake-${pages.length}`);
        t.expect(!!s && (s.item ?? -1) >= 0 && s.itemAcross && s.head, `${label}: the keepsake should be on screen over the box, and its holder's head with it (${JSON.stringify(s)})`);
      } else if (keeper && !(await t.run(() => !!window.solarbloom.story.placeShotOn))) {
        // the whole page shown (the box at its full height for it), then: both still clear of the box
        const c = await clearOfBox(t, keeper);
        if (c) worst = Math.min(worst, c.bot ?? -999, c.keeper ?? -999);
        t.expect(!c || ((c.bot ?? -1) >= 0 && (c.keeper ?? -1) >= 0), `${label}: both should stay clear of the box on every line (${JSON.stringify(c)} at "${n.text.slice(0, 40)}")`);
        // the Keeper speaking faces Bloombot (and so the shot): within about 45°, on every line it says
        if (n.name && n.name !== 'Bloombot') {
          const d = await faceOff(t, keeper);
          t.expect(d !== null && d <= 45, `${label}: ${n.name} should face Bloombot as it talks (${d === null ? 'not in the scene' : d.toFixed(0) + '°'} off at "${n.text.slice(0, 40)}")`);
          if (d !== null) faceWorst = Math.max(faceWorst, d);
        }
      }
    }
    if (n.kind === 'act') {
      const a = acts.find((x) => !watched.has(x) && x.after.test(seen.at(-1) ?? ''));
      if (a) {
        watched.add(a);
        await a.run(t, label);
        // (the scene went on meanwhile: look again before pressing anything)
        continue;
      }
    }
    if (n.kind === 'reply') {
      await t.settle(600); // read the replies first: a press as they appear picks nothing
      for (let k = 0; k < pick; k++) await t.page.keyboard.press('ArrowDown');
      await t.page.keyboard.press('Enter');
    } else await t.page.keyboard.press('KeyE');
    await t.settle(250);
  }
  t.expect(!(await view(t)).playing, `${label}: the scene should end after its last line`);
  if (keeper) t.log(`${label}: the speaking Keeper's face came at most ${faceWorst.toFixed(0)}° off Bloombot`);
  if (keeper && worst < Infinity) t.log(`${label}: at the tallest the box came within ${worst}px of their feet`);
  t.expect(!bubble, `${label}: the Keeper's bubble should stay quiet while the scene says it`);
  const long = pages.length - seen.length;
  if (long) t.log(`${label}: ${seen.length} lines in ${pages.length} pages`);
  await t.settle(600);
  // after the meeting the Keeper's knack comes in its own bubble (#976 keeps it out of the scene); nothing else
  const after = await t.run(() => document.querySelector('.oc-bubble:not([hidden])')?.textContent ?? '');
  if (knackAfter) t.expect(!after || after.includes(knackAfter), `${label}: only the knack's bubble should come after it (${after})`);
  else t.expect(!after, `${label}: and no bubble should pop up after it (the scene said it all): ${after}`);
  seen.pages = pages;
  seen.keepsake = keepsake;
  return seen;
}

/** The script's text with `{gift}` and the keys filled in as this game shows them. */
const fillers = (t) => t.run(() => ({ interact: window.solarbloom.hud.keys('{interact}'), buildMenu: window.solarbloom.hud.keys('{buildMenu}'), map: window.solarbloom.hud.keys('{map}') }));

/**
 * One region's topic. `o`: { topic, keeper, region, gate, pick (meeting reply index), likes (a gift it likes, a
 * material id), shot (which scene gets the review shots: 'meet' | 'patch' | 'landmark' | 'friends') }.
 */
export function keeperRegion(o) {
  const K = o.keeper;
  const scene = (kind) => `${kind}-${K}`;
  return {
    topic: o.topic,
    about: `${o.name}'s four scenes in ${o.place}: meeting, ${o.patchName}, ${o.landmarkName}, friends; each at its moment, both in frame, the reply remembered.`,
    areas: ['story'],
    viewport: { width: 1280, height: 720 },
    settings: { hints: false },
    setup: async (t) => {
      await t.run((o) => {
        const g = window.solarbloom;
        const s = g.sim;
        s.state.salvage.tier = Math.max(s.state.salvage.tier, o.tier ?? 1);
        if (!s.state.salvage.abilities.includes('prune')) s.state.salvage.abilities.push('prune');
        s.areas.clear('park', true);
        for (const gate of o.gates ?? []) s.gates.open(gate, true);
        if (s.areas.fog(o.region) === 'hidden') s.areas.reveal(o.region);
        g.story.memory.restore?.(undefined);
        // the main story's scenes (the maker's first page, ...: #982, topics story-main and story-ring2) count as played,
        // so the Keeper's own scene is the one that plays here
        for (const sc of g.story.runner.all())
          if (!/^(meet|patch|landmark|friends)-/.test(sc.id)) {
            g.story.memory.markPlayed(sc.id);
            g.story.memory.dequeue(sc.id);
          }
        if (g.story.runner.playing && !/^(meet|patch|landmark|friends)-/.test(g.story.runner.scene.id)) g.story.runner.skip();
        // the first page is handed over as bloombot steps onto the sand: a player this far on has read it
        s.journal.read('p-park-1');
      }, { region: o.region, gates: o.gates, tier: o.tier });
    },
    checks: {
      [`${o.name}: the meeting plays as ${o.name} wakes, and the reply is kept`]: async (t) => {
        await t.run((K) => {
          const g = window.solarbloom;
          const s = g.sim;
          const d = s.keepers.def(K);
          s.state.salvage.keepers[K] = { step: 'asleep', pulsed: true };
          s.inventory.add('scrap', 10);
          g.bot.teleport('g', d.x + 0.5, d.z + 2.2);
          g.bot.faceToward(d.x + 0.5, d.z + 0.5);
        }, K);
        await t.settle(600);
        if (o.photoAfterMeet) {
          // Tide's first sketch: photo mode must never open while the meeting waits or plays, only after it
          await t.run((id) => {
            const g = window.solarbloom;
            window.__photoEarly = [];
            clearInterval(window.__photoTimer);
            window.__photoTimer = setInterval(() => {
              if (g.photo.active && g.story.busyWith(id)) window.__photoEarly.push(g.story.runner.view.kind);
            }, 30);
          }, scene('meet'));
          // woken as a player does: {interact} facing the Keeper (the game's own path, which queues the sketch)
          await t.run((K) => {
            const g = window.solarbloom;
            const d = g.sim.keepers.def(K);
            g.bot.teleport('g', d.x + 0.5, d.z + 1.5);
            g.bot.faceToward(d.x + 0.5, d.z + 0.5);
          }, K);
          await t.settle(400);
          await t.page.keyboard.press('KeyE');
          await t.settle(300);
          const st = await t.run((K) => window.solarbloom.sim.keepers.step(K), K);
          t.expect(st !== 'asleep', `${o.name} should wake from {interact} (${st})`);
        } else {
          const woke = await t.run((K) => window.solarbloom.sim.keepers.interact(K), K);
          t.expect(woke === 'woke', `${o.name} should wake (${woke})`);
        }
        await waitFor(t, scene('meet'), 'meeting');
        const first = await view(t);
        t.expect(first.name.startsWith(o.name), `the line should carry ${o.name}'s name (${first.name})`);
        t.expect(first.text.startsWith(o.firstLine.meet.replace('{gift}', 'pieces of Scrap')), `the first line should be the script's (${first.text.slice(0, 80)})`);
        await framed(t, K, 'meeting');
        if (o.shot === 'meet') await t.shot(`${o.topic}-meet`);
        const knack = await t.run((K) => window.solarbloom.sim.knacks.of(K)?.taught ?? '', K);
        const seen = await playOut(t, o.pick, 'meeting', { knackAfter: knack.slice(0, 30) || false, keeper: K, acts: o.acts?.meet });
        t.expect(seen.includes(o.answer), `${o.name} should answer the reply picked (${seen.join(' | ').slice(0, 400)})`);
        const kept = await t.run(([K, step]) => window.solarbloom.sim.storyLog.reply(`meet-${K}`, step), [K, o.replyStep]);
        t.expect(kept === o.replyId, `the reply should be kept (${kept})`);
        if (o.photoAfterMeet) {
          await t.page.waitForFunction(() => window.solarbloom.photo.active, null, { timeout: 20_000 }).catch(() => {});
          const ph = await t.run(() => {
            clearInterval(window.__photoTimer);
            return { active: window.solarbloom.photo.active, early: window.__photoEarly ?? [] };
          });
          t.expect(ph.early.length === 0, `photo mode should not open before or during the meeting (${ph.early.join(', ')})`);
          t.expect(ph.active, `${o.name}'s photo should open after the meeting, as the script says`);
          if (o.shot === 'photo') await t.shot(`${o.topic}-photo-after-meeting`);
          await t.run(() => window.solarbloom.photo.exit());
          await t.settle(500);
        }
      },

      [`${o.name}: ${o.patchName} turns green and ${o.name} hurries over for the patch scene`]: async (t) => {
        // the first request handed in; the patch all but one tile green; Bloombot standing on that last tile
        const at = await t.run((K) => {
          const g = window.solarbloom;
          const s = g.sim;
          s.state.salvage.keepers[K] = { step: 'request2' };
          const p = s.keepers.region(K).patch;
          const tiles = [...s.keepers.patchTiles(K)];
          const last = tiles.find((tl) => tl.x === p.x + Math.floor(p.w / 2) && tl.z === p.z + Math.floor(p.d / 2)) ?? tiles.at(-1);
          for (const tl of tiles) if (tl !== last && tl.ground !== 'restored') s.restoration.complete(tl, 'pulse');
          // Bloombot beside the last tile, full of charge, to heal it with a Bloom Pulse of its own: on open ground
          // just outside the patch (nothing built or growing there, on the patch's level), so the patch is in the shot
          const inPatch = (x, z) => x >= p.x && x < p.x + p.w && z >= p.z && z < p.z + p.d;
          const level = last.level ?? 0;
          let stand;
          let best = Infinity;
          for (let dz = -3; dz <= 3; dz++)
            for (let dx = -3; dx <= 3; dx++) {
              const cx = last.x + dx;
              const cz = last.z + dz;
              const tl = s.grid.peek('g', cx, cz);
              if (!tl || inPatch(cx, cz) || tl.occupantId || tl.prop || (tl.level ?? 0) !== level || !g.bot.walker.walkable('g', cx, cz)) continue;
              const d = Math.hypot(dx, dz);
              if (d < best) {
                best = d;
                stand = { x: cx + 0.5, z: cz + 0.5 };
              }
            }
          stand ??= { x: last.x + 0.5, z: last.z + 1.5 };
          g.bot.teleport('g', stand.x, stand.z);
          g.bot.faceToward(last.x + 0.5, last.z + 0.5);
          s.state.charge = { ...(s.state.charge ?? {}), value: s.charge.max };
          const k = s.keepers.pose(K);
          return { x: last.x, z: last.z, apart: Math.hypot(k.x - last.x - 0.5, k.z - last.z - 0.5), step: s.keepers.step(K) };
        }, K);
        t.expect(at.step === 'request2', `the patch should still be waiting on its last tile (${JSON.stringify(at)})`);
        t.log(`${o.name} stands ${at.apart.toFixed(1)} tiles from the last tile of ${o.patchName}`);
        // the rest of the patch has finished turning green before the last tile is healed
        await t.page.waitForFunction((K) => {
          const s = window.solarbloom.sim;
          return [...s.keepers.patchTiles(K)].every((tl) => !tl.tr || s.time >= tl.tr.t0 + tl.tr.d);
        }, K, { timeout: 60_000 }).catch(() => {});
        // (#981: a region's own set-up before the heal: Vega's hilltop is healed by day, its scene waiting for dusk)
        if (o.beforeHeal) await o.beforeHeal(t, 'patch');
        const t0 = Date.now();
        // a real heal: a Bloom Pulse on the last tile, which grows and then turns green on the world's clock
        const healed = await t.run(({ x, z }) => {
          const s = window.solarbloom.sim;
          const tl = s.grid.get('g', x, z);
          const ok = s.restoration.pulse(tl.id);
          return { ok, ground: tl.ground };
        }, at);
        t.expect(healed.ok && healed.ground !== 'restored', `the pulse should start healing the last tile, not jump it to green (${JSON.stringify(healed)})`);
        const waits = await cameOver(t, K, at.apart, t0, 'patch', scene('patch'), o.patchWait);
        // (#981: what a region's scene shows before its first line: Fern's bee flying in, in close)
        if (o.patchStart) await o.patchStart(t, 'patch');
        // the heal usually finishes turning green while the Keeper walks over; if not, the scene waits on it ('restoring',
        // tests/keeper-scenes.test.ts). Either way the rule is the one below: green on screen at the first line.
        t.log(`patch: the scene waited on ${waits.join(', ') || 'nothing'}`);
        // the conductor's rule (15 Dec): the first line plays over a patch that is green on screen, every tile done
        const ground = await t.run((K) => {
          const s = window.solarbloom.sim;
          const tiles = [...s.keepers.patchTiles(K)];
          return { n: tiles.length, restored: tiles.filter((tl) => tl.ground === 'restored').length, turning: tiles.filter((tl) => tl.tr && s.time < tl.tr.t0 + tl.tr.d).length, waited: window.__patchWaits ?? [] };
        }, K);
        t.log(`patch at the first line: ${ground.restored} of ${ground.n} tiles green, ${ground.turning} still turning`);
        t.expect(ground.restored === ground.n && ground.turning === 0, `every tile of ${o.patchName} should be green and done turning when the scene starts (${JSON.stringify(ground)})`);
        await waitFor(t, scene('patch'), 'patch', 10_000);
        await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 10_000 }).catch(() => {});
        const v = await view(t);
        t.expect(v.text.startsWith(o.firstLine.patch), `the first line should be the script's (${v.text.slice(0, 80)})`);
        if (o.meet) {
          // #981: it met at a spot (Tock at the flower): by the first line Bloombot has walked over beside them
          const w = await where(t, K);
          t.log(`patch: at the first line Bloombot is ${w.apart.toFixed(1)} tiles from ${K}`);
          t.expect(w.apart <= 2.5, `patch: Bloombot should have walked over beside ${K} by the first line (${w.apart.toFixed(1)} tiles)`);
        }
        await framed(t, K, 'patch');
        // #981 (owner's pick A): a patch with a shower (Sluice's spillway): at the first line rain is falling in the shot
        // and the stream is running down the green spillway, on screen above the box
        if (o.shower) await showerShown(t, o.shower);
        if (o.shot === 'patch') await t.shot(`${o.topic}-patch`);
        const seen = await playOut(t, 0, 'patch', { keeper: K, animals: o.animals?.patch, things: o.things?.patch, acts: o.acts?.patch });
        t.expect(seen.includes(o.later) === (o.laterIn === 'patch'), `the later line should play here only if the script puts it here (${o.laterIn})`);
        if (o.laterIn === 'patch') await t.log(`later line: ${o.later}`);
        const keys = await fillers(t);
        t.expect(!seen.some((l) => /\{\w+\}/.test(l)), `no {placeholders} left in the words (${JSON.stringify(keys)})`);
        // (a region's own look after the scene: the plaza's flower, open)
        if (o.afterPatch) await o.afterPatch(t);
        // and it strolls home again after
        await wentHome(t, K, 'patch');
        // and the shower passes: the stream dries away and the day's own weather carries on
        if (o.shower) await showerPassed(t);
      },

      [`${o.name}: ${o.landmarkName} wakes and the landmark scene plays at its foot`]: async (t) => {
        const ok = await t.run(([K, region]) => {
          const g = window.solarbloom;
          const s = g.sim;
          s.state.salvage.keepers[K] = { step: 'landmark' };
          for (const tl of s.areas.tiles(region)) if (s.areas.counts(region).restored < s.areas.need(region) && s.restoration.isEligible(tl)) s.restoration.complete(tl, 'pulse');
          for (const [m, n] of Object.entries(s.keepers.def(K).landmark)) s.inventory.add(m, n);
          if (s.works.gated(region)) s.works.start(region);
          const l = s.keepers.region(K).landmark;
          g.bot.teleport('g', l.x + 0.5, l.z + 3.5);
          g.bot.faceToward(l.x + 0.5, l.z + 0.5);
          return { problem: s.landmarks.problem(region) ?? null };
        }, [K, o.region]);
        t.expect(!ok.problem, `the landmark should be ready to wake (${ok.problem})`);
        await t.settle(600);
        const before = (await where(t, K)).apart;
        const t0 = Date.now();
        const r = await t.run((region) => window.solarbloom.sim.landmarks.interact(region), o.region);
        t.expect(r === 'woke', `the landmark should wake (${r})`);
        // (a region's own look as it wakes, while the Keeper comes over: the Clock Tower's hands running on from 4:20)
        const waits = await cameOver(t, K, before, t0, 'landmark', scene('landmark'), o.atWake);
        const still = await t.run((region) => window.solarbloom.transitions.waving(region), o.region);
        t.expect(!still, `the region's clearing should have finished rolling out before the first line (waited on ${waits.join(', ')})`);
        // (Fern's lawn is a walk of some 9 squares down from the greenhouse door: the line waits for Bloombot to get there)
        await waitFor(t, scene('landmark'), 'landmark', 30_000);
        await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'line', null, { timeout: 10_000 }).catch(() => {});
        await framed(t, K, 'landmark');
        if (o.shot === 'landmark') await t.shot(`${o.topic}-landmark`);
        const seen = await playOut(t, 0, 'landmark', { keeper: K, animals: o.animals?.landmark, things: o.things?.landmark, acts: o.acts?.landmark });
        t.expect(seen[0]?.startsWith(o.firstLine.landmark), `the first line should be the script's (${seen[0]?.slice(0, 80)})`);
        t.expect(seen.includes(o.later) === (o.laterIn === 'landmark'), `the later line should play here only if the script puts it here (${o.laterIn})`);
        await wentHome(t, K, 'landmark');
      },

      [`${o.name}: the third gift it likes, and the friends scene with its keepsake`]: async (t) => {
        await t.run((K) => {
          const g = window.solarbloom;
          const s = g.sim;
          s.state.salvage.keepers[K] = { step: 'settled', hearts: 2 };
          const d = s.keepers.def(K);
          // home again, where its friends' gifts are handed over
          g.bot.teleport('g', d.x + 0.5, d.z + 2.2);
          g.bot.faceToward(d.x + 0.5, d.z + 0.5);
        }, K);
        await t.page.waitForFunction((K) => {
          const s = window.solarbloom.sim;
          const k = s.keepers.pose(K);
          return Math.hypot(k.x - window.solarbloom.bot.pose.x, k.z - window.solarbloom.bot.pose.z) < 3;
        }, K, { timeout: 90_000 }).catch(() => {});
        // the conductor's case (16 Dec): Bloombot stands in something drawn on a square it can walk onto (a street
        // tree's stone planter, grown on a tile it pulsed green). As the scene starts it steps out to open, level ground
        // beside the Keeper. The nearest such square to the Keeper, Bloombot put straight into it.
        const stuck = await t.run((K) => {
          const g = window.solarbloom;
          const s = g.sim;
          const k = s.keepers.pose(K);
          const [bx, , bz] = g.bot.world();
          const ox = bx - g.bot.pose.x;
          const oz = bz - g.bot.pose.z;
          const inside = (cx, cz) => {
            const wx = cx + 0.5 + ox;
            const wz = cz + 0.5 + oz;
            return g.solidAt(wx, g.camera.ground(wx, wz) + 0.35, wz);
          };
          let best;
          let bestD = Infinity;
          for (let dz = -5; dz <= 5; dz++)
            for (let dx = -5; dx <= 5; dx++) {
              const cx = Math.floor(k.x) + dx;
              const cz = Math.floor(k.z) + dz;
              const d = Math.hypot(cx + 0.5 - k.x, cz + 0.5 - k.z);
              if (d < 1 || d > 5 || !g.bot.walker.walkable('g', cx, cz) || !inside(cx, cz)) continue;
              if (d < bestD) {
                bestD = d;
                best = { cx, cz };
              }
            }
          if (!best) return null;
          g.story.steppedClear = undefined;
          g.bot.pose.x = best.cx + 0.5;
          g.bot.pose.z = best.cz + 0.5;
          return best;
        }, K);
        t.log(`friends: a walkable square with something drawn in it near ${o.name}: ${JSON.stringify(stuck)}`);
        if (o.propSquare) t.expect(!!stuck, `friends: there should be a square like that near ${o.name} to stand in`);
        const r = await t.run(([K, gift]) => {
          const s = window.solarbloom.sim;
          s.inventory.add(gift, 1);
          return s.keepers.interact(K);
        }, [K, o.likes]);
        t.expect(r === 'gave', `the gift should be handed over (${r})`);
        await waitFor(t, scene('friends'), 'friends', 60_000);
        if (stuck) {
          const out = await t.run(([K, st]) => {
            const g = window.solarbloom;
            const b = g.bot.pose;
            const k = g.sim.keepers.pose(K);
            const cx = Math.floor(b.x);
            const cz = Math.floor(b.z);
            return { stepped: g.story.steppedClear ?? null, cell: [cx, cz], walkable: g.bot.walker.walkable('g', cx, cz), still: cx === st.cx && cz === st.cz, fromKeeper: Math.hypot(b.x - k.x, b.z - k.z) };
          }, [K, stuck]);
          t.log(`friends: at the first line Bloombot stands at ${JSON.stringify(out)}`);
          t.expect(!out.still && out.walkable && !!out.stepped, `friends: Bloombot should step out onto open ground (${JSON.stringify(out)})`);
          t.expect(out.fromKeeper <= 3, `friends: and stand beside the Keeper (${out.fromKeeper.toFixed(1)} tiles)`);
        }
        const v = await view(t);
        t.expect(v.text.startsWith(o.firstLine.friends), `the first line should be the script's (${v.text.slice(0, 80)})`);
        await framed(t, K, 'friends');
        if (o.shot === 'friends') await t.shot(`${o.topic}-friends`);
        const seen = await playOut(t, 0, 'friends', { keeper: K, animals: o.animals?.friends, things: o.things?.friends, acts: o.acts?.friends });
        t.expect(seen.includes(o.later) === (o.laterIn === 'friends'), `the later line should play here only if the script puts it here (${o.laterIn})`);
        const got = await t.run((ks) => window.solarbloom.sim.state.salvage.items?.includes(ks), o.keepsake);
        t.expect(got, `the keepsake should be Bloombot's (${o.keepsake})`);
        // #971: the keepsake was drawn in the Keeper's hands as it was held out (its own model, the camera in close
        // on it), and nothing is left in anyone's hands, or floating, once the scene is over
        t.expect(!!seen.keepsake, `friends: the camera should come in close on the keepsake as ${o.name} holds it out`);
        const left = await t.run(() => ({ held: window.solarbloom.actors?.heldItem ?? null, drawn: window.solarbloom.app.root.find((e) => e.name?.startsWith?.('held-')).length }));
        t.expect(!left.held && left.drawn === 0, `friends: the keepsake should be put away after the scene (${JSON.stringify(left)})`);
      },
    },
  };
}
