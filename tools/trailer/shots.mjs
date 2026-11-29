// The trailer's shot list, in order. The music is 90 beats a minute, so a beat is 20 frames at 30 frames a second
// and every shot lasts a whole number of beats: each cut lands on a beat.
//
// A shot: { id, beats, setup?, each?, after?, state?, replay?, hud?, cues?, node? }
//   setup: page-side async code run before recording (g, s, T and wait(ms) in scope)
//   each:  page-side source of (i, n, st) => …, run before every frame (the camera move, actions on a frame)
//   after: page-side async code run after recording
//   state: the shot changes the world for later shots, so its setup runs even when it is not recorded
//   replay: with state, its `each` and `after` also run (undrawn) when it is not recorded
//   hud:   keep the game's HUD in the picture
//   cues:  { frame: async (page) => … } Node-side actions (real keys and mouse) before that frame
export const BEAT = 20;

/** The end card: the game's badge and name, held for this many beats. */
export const END = { title: 'Solarbloom', line: 'Bring the island back to life', where: 'Play free in your browser', beats: 10 };

/** Node side: where a ground tile is on screen now. */
const screenOf = (page, x, z) =>
  page.evaluate(([x, z]) => {
    const g = window.solarbloom;
    const v = g.camera.toScreen(g.tileVec(g.sim.grid.get('g', Math.floor(x), Math.floor(z)), 0.1));
    return { x: v.x, y: v.y };
  }, [x, z]);

/** Cues for a mouse drag over the ground: press on `path[0]` at frame `from`, pass each point in turn, let go at `to`. */
function drag(path, from, to) {
  const cues = {};
  const legs = path.length - 1;
  for (let f = from; f <= to; f += 2) {
    const k = ((f - from) / Math.max(1, to - from - 6)) * legs; // the last frames hold on the end, then let go
    const i = Math.min(legs - 1, Math.floor(k));
    const u = Math.min(1, k - i);
    const x = k >= legs ? path[legs][0] : path[i][0] + (path[i + 1][0] - path[i][0]) * u;
    const z = k >= legs ? path[legs][1] : path[i][1] + (path[i + 1][1] - path[i][1]) * u;
    cues[f] = async (page) => {
      const v = await screenOf(page, x, z);
      await page.mouse.move(v.x, v.y);
      if (f === from) await page.mouse.down();
      if (f + 2 > to) await page.mouse.up();
    };
  }
  return cues;
}

export const SHOTS = [
  {
    // the dead park under fog: bloombot alone, the camera drifting in
    id: 'a-dead',
    beats: 8,
    card: { text: 'The island fell silent.', at: 'mid', from: 2, to: 7 },
    state: true,
    setup: `
      T.rich(); T.quiet(); T.noGuides();
      T.weather('fog'); T.time(0.36);
      T.bot(8.5, 12.5, 0);
      await T.settle(6);`,
    each: `(i, n) => T.move(i, n, { x: 8.5, z: 11, yaw: -14, zoom: 0.95, tilt: -3 }, { x: 8.5, z: 12.3, yaw: 8, zoom: 2.3, tilt: -9 }, false)`,
  },
  {
    // close on bloombot: it turns to the dead ground and pulses on the third beat
    id: 'b-pulse',
    beats: 4,
    state: true,
    setup: `T.bot(8.5, 12.5, 0); s.charge.refillForTest?.();`,
    each: `(i, n) => {
      g.bot.walk = undefined;
      const p = g.bot.pose;
      // (a long lens brings bloombot close without the camera crowding it)
      T.move(i, n, { x: p.x, z: p.z, yaw: -16, zoom: 3.4, tilt: -6, fov: 30 }, { x: p.x, z: p.z, yaw: 6, zoom: 3.6, tilt: -6, fov: 34 });
      if (i === 38) g.bot.visuals.play('pulse');
    }`,
  },
  {
    // the park comes back: green spreads out from bloombot as the camera lifts away and the fog clears
    id: 'c-wave',
    beats: 8,
    state: true,
    replay: true,
    setup: `T.weather('sunny');`,
    each: `(i, n, st) => {
      if (!st.tiles) {
        st.at = { x: g.bot.pose.x, z: g.bot.pose.z };
        g.chunks.budget = 400; g.chunks.budgetMs = 1e6; // not real time: every changed chunk is rebuilt each frame, so the green keeps up with the wave
        st.tiles = T.tiles('park').map((t) => ({ t, d: Math.hypot(t.x + 0.5 - st.at.x, t.z + 0.5 - st.at.z) })).sort((a, b) => a.d - b.d);
        st.k = 0;
      }
      const r = 1 + 17 * Math.min(1, i / (n * 0.6));
      while (st.k < st.tiles.length && st.tiles[st.k].d <= r) {
        const t = st.tiles[st.k++].t;
        T.grown(t); // the same call that restores a whole area, a ring at a time
        g.chunks.markTile(t);
      }
      if (i === Math.round(n * 0.6)) { s.state.progression.coreActivated = true; s.areas.clear('park', true); g.machines.setCoreState?.('awake', true); g.chunks.markAll(); }
      T.move(i, n, { x: st.at.x, z: st.at.z, yaw: 6, zoom: 3.6, tilt: -6, fov: 34 }, { x: 8.5, z: 10, yaw: -12, zoom: 1.0, tilt: -2, fov: 62 });
    }`,
    after: `for (const t of T.tiles('park')) T.grown(t); g.chunks.markAll(); await T.settle(20);`,
  },
  {
    // and it keeps going: the green runs on past the park's hedge through the districts round it, their fog
    // lifting as it reaches them, while the camera climbs to take it all in
    id: 'd-alive',
    beats: 8,
    state: true,
    replay: true,
    card: { text: 'Bring it back to life.', at: 'mid', from: 2, to: 7 },
    setup: `T.noGuides(); T.quiet();`,
    each: `(i, n, st) => {
      if (!st.tiles) {
        // every district within four chunks of the park, nearest first. A district still in the fog has no tiles
        // to restore, so each is opened for a moment to list them, then put back until the green reaches it
        const ids = new Set();
        for (let cx = -4; cx <= 4; cx++) for (let cz = -4; cz <= 4; cz++) ids.add(s.areas.map.areaOfChunk(cx, cz));
        for (const id of [undefined, 'park', 'sea']) ids.delete(id);
        st.areas = [...ids].filter((id) => !id.startsWith('out_')).map((id) => {
          const was = s.state.areas[id];
          s.state.areas[id] = { fog: 'thinning', revealedAt: 0 };
          const tiles = T.tiles(id);
          if (was) s.state.areas[id] = was; else delete s.state.areas[id];
          return { id, tiles };
        }).filter((a) => a.tiles.length);
        for (const a of st.areas) a.d = Math.min(...a.tiles.map((t) => Math.hypot(t.x - 8, t.z - 8)));
        for (const a of st.areas) a.far = Math.min(64, Math.max(...a.tiles.map((t) => Math.hypot(t.x - 8, t.z - 8))));
        st.tiles = st.areas.flatMap((a) => a.tiles).map((t) => ({ t, d: Math.hypot(t.x - 8, t.z - 8) })).filter((o) => o.d <= 64).sort((a, b) => a.d - b.d);
        g.chunks.budget = 400; g.chunks.budgetMs = 1e6; // the recording is not in real time: every changed chunk is rebuilt each frame
        st.k = 0;
      }
      const r = 9 + 56 * Math.min(1, i / (n * 0.75));
      // a district's fog lifts as the green reaches it
      for (const a of st.areas) {
        if (a.open || a.d > r + 2) continue;
        a.open = true;
        s.state.areas[a.id] = { ...(s.state.areas[a.id] ?? {}), fog: 'thinning', revealedAt: 0, sealed: undefined }; // (the state the park itself starts in: no grey sheet over it)
        g.chunks.markArea(a.id);
        g.hedgeLine?.sync?.();
      }
      // and once the green has crossed all of it the district is whole again: its buildings and its landmark wake
      for (const a of st.areas) {
        if (!a.open || a.whole || a.far > r) continue;
        a.whole = true;
        s.state.areas[a.id] = { ...s.state.areas[a.id], fog: 'cleared', clearedAt: s.time };
        const lm = s.areas.landmark(a.id);
        if (lm) g.machines.setLandmarkState(lm.id, 'awake', true);
        g.chunks.markArea(a.id);
      }
      while (st.k < st.tiles.length && st.tiles[st.k].d <= r) {
        const t = st.tiles[st.k++].t;
        T.grown(t);
        g.chunks.markTile(t);
      }
      T.move(i, n, { x: 8.5, z: 10, yaw: -12, zoom: 1.0, tilt: -2 }, { x: 8.5, z: 8, yaw: 18, zoom: 0.6, tilt: -10 });
    }`,
    after: `g.chunks.budget = 4; g.chunks.budgetMs = 6; T.time(0.5); g.chunks.markAll(); await T.settle(20); T.bot(9.5, 10.5, 0);`,
  },
  {
    // build mode from above: a footpath dragged round a corner, squares showing green before it is laid
    id: 'e-build',
    beats: 4,
    hud: true,
    card: { text: 'Build', tag: true },
    // (the meadow south of the park is mown to plain lawn where the path goes, so the paving shows as it is laid)
    setup: `for (let x = 2; x <= 14; x++) for (let z = 20; z <= 26; z++) { const t = s.grid.get('g', x, z); if (t && t.ground === 'restored') { t.bloom = 0; s.grid.touch(t); g.chunks.markTile(t); } }
      T.time(0.42); T.free(); T.bot(8.5, 24.5, Math.PI); g.selectTool('footpath'); await T.settle(3);`,
    cues: drag([[4, 22], [12, 22], [12, 24]], 6, 62),
    after: `g.selectTool('pulse'); await T.pass(2);`,
  },
  {
    // the house grows a level on every beat: shed, cottage, house, home
    id: 'f-house',
    beats: 4,
    state: true,
    replay: true,
    card: { text: 'Make a home', tag: true },
    setup: `T.free(); T.time(0.42); g.cozyCheckAt = Infinity; T.rich(); T.bot(5.5, 8.5); g.bot.faceToward(2, 4); T.quiet(); if (s.house.level < 1) s.house.giveAll(); await T.pass(2);`,
    each: `(i, n, st) => {
      // (the shot opens on the cottage: the shed before it is mended in the setup)
      const want = Math.min(4, 2 + Math.floor(i / 20));
      while (s.house.level < want && (st.tries = (st.tries ?? 0) + 1) < 40) s.house.giveAll();
      T.move(i, n, { x: 2.5, z: 3.5, yaw: 40, zoom: 1.2, tilt: 14 }, { x: 2.5, z: 3.5, yaw: 30, zoom: 1.4, tilt: 11 }, false);
    }`,
    after: `for (let k = 0; k < 6 && s.house.level < 4; k++) { s.house.giveAll(); await T.pass(1); } await T.settle(3);`,
  },
  {
    // inside: a room furnished with rugs, chairs, plants and a clock
    id: 'g-inside',
    beats: 2,
    setup: `
      T.free(); g.enterHouse(); await T.pass(3);
      const sv = s.state.salvage;
      const spots = { bigrug: [5, 5], armchair: [4, 5], sidetable: [3, 5], bookshelf: [7, 3], clock: [9, 3], houseplant: [3, 7], pottedtree: [9, 8], diningtable: [7, 8], cushions: [4, 8], patternrug: [8, 5], stool: [6, 9], coatstand: [10, 6] };
      sv.decorMade = [...new Set([...(sv.decorMade ?? []), ...Object.keys(spots)])]; g.cozy.checkDecorUnlocks?.();
      for (const [k, [x, z]] of Object.entries(spots)) g.cozy.placeDecor(k, 0, 'house', x, z);
      g.bot.teleport('house', 6.5, 6.5); g.bot.pose.facing = 0; g.camera.jumpZoom?.(2.4); await T.pass(3);`,
    each: `(i, n, st) => {
      st.yaw ??= g.camera.yaw;
      g.camera.turnTo(st.yaw + i * 0.22, true);
      if (i === 20) g.bot.visuals.play('cheer');
    }`,
    after: `g.exitHouse(); await T.pass(2);`,
  },
  {
    // a rest on the bench by the fountain, and the wildlife comes to sit with bloombot
    id: 'h-bench',
    beats: 4,
    card: { text: 'Make friends', tag: true },
    setup: `
      T.time(0.45); const b = s.rest.benchAt(10, 6); s.rest.mend(b); g.resting.sitBench(s.rest.benchAt(10, 6)); await T.pass(4);
      const now = s.time;
      s.wildlife.visits = [['songbird', 'head'], ['butterfly', 'shoulderL'], ['kingfisher', 'shoulderR'], ['bumblebee', 'lap']].map(([id, perch], i) => ({ id, perch, slot: 0, from: i, start: now - 8, arrive: now - 2, logged: true }));
      await T.pass(2);`,
    each: `(i, n) => { const p = g.bot.pose; T.move(i, n, { x: p.x, z: p.z, yaw: 12, zoom: 3.4, tilt: -6, fov: 34 }, { x: p.x, z: p.z, yaw: -4, zoom: 3.6, tilt: -6, fov: 28 }, false); }`,
    after: `s.wildlife.visits = []; g.resting?.stand?.(); await T.pass(2); if (s.rest.sitting) s.rest.sitting = undefined; T.bot(8.5, 11.5, 0);`,
  },
  ...[
    ['autumn', `s.seasons.jumpTo('autumn', 2); T.weather('wind'); T.time(0.4);`, 'Every season'],
    ['winter', `s.seasons.jumpTo('winter', 3); { const today = s.clock.gameDay(); let y = 0; while (y < 200 && !(s.weather.kindOn(today + y * 12 - 2) === 'snow' && s.weather.kindOn(today + y * 12 - 1) === 'snow')) y++; s.state.clock.offset += y * 12 * 2880; } T.weather('snow'); T.time(0.4);`, 'Every season'],
    ['rain', `s.seasons.jumpTo('spring', 2); T.weather('rain'); T.time(0.4);`, 'Every weather'],
    ['storm', `s.seasons.jumpTo('spring', 3); T.weather('storm'); T.time(0.68);`, 'Every weather'],
    ['night', `s.seasons.jumpTo('summer', 2); T.weather('sunny'); T.time(0.83);`, 'Day and night'],
  ].map(([name, how, text], k) => ({
    // the park from one place through the year: the cut lands on the beat, the camera keeps drifting
    id: `i${k + 1}-${name}`,
    beats: 2,
    // (one label runs over a pair of shots, so it doesn't blink at the cut)
    ...(k === 1 || k === 3 ? {} : { card: { text, tag: true, to: k === 4 ? 2 : 4 } }),
    setup: `T.bot(8.5, 11.5, 0); T.quiet(); ${how} await T.settle(10);`,
    each: `(i, n) => T.move(i + ${k} * n, 5 * n, { x: 8.5, z: 8.6, yaw: 12, zoom: 1.3, tilt: -3 }, { x: 8.5, z: 8.6, yaw: -6, zoom: 1.5, tilt: -4 }, false)`,
  })),
  {
    // photo mode: the panel at work, a change on every beat
    id: 'j-photo',
    beats: 4,
    hud: true,
    setup: `s.seasons.jumpTo('summer', 2); T.weather('sunny'); T.time(0.42); T.free(); T.bot(9.5, 11.5, 0); await T.settle(8); g.photo.enter(); await T.pass(1); g.photo.setTab('view');`,
    each: `(i) => {
      if (i === 0) g.photo.setValue('lens', 60);
      if (i < 20) g.photo.setValue('lens', 60 - i * 1.4);
      if (i === 20) { g.photo.setTab('focus'); }
      if (i === 40) { g.photo.setTab('light'); g.photo.setWeather('golden'); }
      if (i === 60) { g.photo.setTab('bot'); g.photo.adjust('pose', 1); }
    }`,
    after: `g.photo.exit(); await T.pass(1);`,
  },
  {
    // the Great Bloom: a flock comes in over the shore and draws a heart in the sky
    id: 'k-heart',
    beats: 8,
    lead: 44,
    setup: `T.time(0.6); T.quiet(); T.bot(8.5, 30.5, Math.PI); await T.settle(4);`,
    each: `(i, n, st) => {
      if (!st.sent) { st.sent = true; s.bus.emit('fountain.tier', { tier: 5 }); }
      T.move(i, n, { x: 8.5, z: 26, yaw: 0, zoom: 1.1, tilt: -12 }, { x: 8.5, z: 26, yaw: 0, zoom: 1.1, tilt: -15 }, false);
    }`,
  },
];
