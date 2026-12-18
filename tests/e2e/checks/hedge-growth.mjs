// #980 follow-up (owner, 18 Dec 2026): the park side of the dead hedges carries its green, flowering growth only once
// the fountain flows. A new park is dead all round (the intro says "It's all dry and dead now"); as the fountain wakes
// the growth comes in. Before and after shots from the same views, and the hedges' own vertex counts as the measure.

const FIRST = 'p-park-1';

/** Every vertex in the hedges' batched meshes (one per sealed area), and how many walls there are. */
const hedgeVerts = (t) =>
  t.run(() => {
    let verts = 0;
    let walls = 0;
    const walk = (e) => {
      if (e.name?.startsWith('hedge:')) {
        walls++;
        const m = e.findByName('hedge');
        for (const mi of m?.render?.meshInstances ?? []) verts += mi.mesh.vertexBuffer.numVertices;
      }
      for (const c of e.children) walk(c);
    };
    walk(window.solarbloom.app.root);
    return { verts, walls, grows: !!window.solarbloom.sim.state.progression.coreActivated };
  });

/** The views both shots are taken from: Bloombot in the park, the camera turned to a hedge round it. */
const VIEWS = [
  { name: 'north', at: [8.5, 11.5], turn: 0 },
  { name: 'north-west', at: [9.5, 11.5], turn: 40 },
  { name: 'north-east', at: [7.5, 11.5], turn: -40 },
];

async function shots(t, when, zoom) {
  for (const v of VIEWS) {
    await t.run(({ at, turn, zoom }) => {
      const g = window.solarbloom;
      g.bot.teleport('g', at[0], at[1]);
      g.camera.turnTo(turn, true);
      g.camera.jumpZoom(zoom);
    }, { ...v, zoom });
    await t.settle(1500);
    await t.shot(`hedge-${v.name}-${when}`);
  }
}

export default {
  topic: 'hedge-growth',
  about: 'The park side of the dead hedges grows its leaves and flowers only once the fountain flows.',
  areas: ['story', 'oldcity', 'look'],
  // (no look round the park after the fountain wakes: the after shots want the camera back on Bloombot)
  settings: { noVistas: true },
  setup: async (t) => {
    await t.page.addStyleTag({ content: '#hud, #toasts { display: none !important; }' });
    // past the story's opening, so nothing opens over the park
    await t.run((id) => {
      const g = window.solarbloom;
      g.sim.journal.read(id);
      for (const s of ['first-page', 'tide-asleep', 'water-returns']) {
        g.story.memory.markPlayed(s);
        g.story.memory.dequeue(s);
      }
    }, FIRST);
  },
  checks: {
    'a new park: its hedges are dead on its side too, and come into leaf and flower as the fountain wakes': {
      timeout: 180_000,
      run: async (t) => {
        const before = await hedgeVerts(t);
        t.expect(!before.grows && before.walls > 0, `a new garden's fountain should be dry, with hedges round the park (${JSON.stringify(before)})`);
        const zoom = await t.run(() => window.solarbloom.camera.zoomTarget);
        await shots(t, 'before', zoom);
        // the same walls with only the fountain's flag changed: the growth is all the difference
        const flip = await t.run(() => {
          const g = window.solarbloom;
          const p = g.sim.state.progression;
          p.coreActivated = true;
          g.hedgeLine.sync();
          return true;
        });
        const grown = await hedgeVerts(t);
        await t.run(() => {
          const g = window.solarbloom;
          g.sim.state.progression.coreActivated = false;
          g.hedgeLine.sync();
        });
        const back = await hedgeVerts(t);
        t.expect(flip && grown.walls === before.walls && grown.verts > before.verts * 1.15, `the same walls should carry the growth once the fountain flows (${before.verts} → ${grown.verts} vertices)`);
        t.expect(back.verts === before.verts, `and none while it is dry (${back.verts}, was ${before.verts})`);
        // the fountain's first step, as its delivery and condition being met does it
        await t.run(() => window.solarbloom.sim.fountain.advance());
        await t.page.waitForFunction(() => window.solarbloom.sim.state.progression.coreActivated && !window.solarbloom.cinematic, null, { timeout: 60_000 }).catch(() => {});
        await t.settle(1500);
        const after = await hedgeVerts(t);
        t.expect(after.grows, 'the fountain should flow');
        // (the park clearing reveals its neighbours, so the walls themselves may change too: the growth is most of it)
        t.expect(after.verts > before.verts * 1.15, `the hedges should gain their growth as the fountain wakes (${before.verts} → ${after.verts} vertices)`);
        await t.run(() => window.solarbloom.story.runner.playing && window.solarbloom.story.runner.skip());
        await shots(t, 'after', zoom);
      },
    },
  },
};
