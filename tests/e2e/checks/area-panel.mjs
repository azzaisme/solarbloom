// The area panel opens from an area's label in the overview and from its landmark (City 14.2).
export default {
  topic: 'area-panel',
  about: "The area panel opens from an area's overview label and from its landmark.",
  areas: ['ui', 'areas'],
  query: 'cursor=1',
  // the park cleared, so the next area is the goal and has a label
  setup: async (t) => {
    await t.run(() => {
      const g = window.solarbloom;
      g.sim.state.progression.coreActivated = true;
      g.sim.areas.clear('park', true);
    });
  },
  checks: {
    'opens from the overview label': async (t) => {
      const id = await nextGoal(t);
      await t.run(() => {
        const g = window.solarbloom;
        document.querySelector('#inspect [data-close]')?.click();
        g.camera.glide(8, 0, 8, 0.3);
        for (let i = 0; i < 200; i++) g.camera.update(0.05);
      });
      await t.page.locator(`[data-area="${id}"]`).first().click({ timeout: 10_000 });
      const opened = await openedPanel(t);
      t.expect(opened === id, `the label opened ${opened}, wanted ${id}`);
    },
    'opens from the landmark': async (t) => {
      const id = await nextGoal(t);
      const xy = await t.run((id) => {
        const g = window.solarbloom;
        document.querySelector('#inspect [data-close]')?.click();
        const [x, z] = g.sim.areas.info(id).landmark;
        g.camera.glide(x + 1, 0, z + 1, 1.2);
        for (let i = 0; i < 200; i++) g.camera.update(0.05);
        const V = g.camera.target.constructor;
        // aim at the landmark where it stands: the Old City's terraces put some landmarks below the old flat ground
        return g.camera.toScreen(new V(x + 1, g.groundY(x + 1, z + 1) + 0.3, z + 1));
      }, id);
      await t.settle(300);
      await t.page.mouse.click(xy.x, xy.y);
      const opened = await openedPanel(t);
      t.expect(opened === id, `the landmark opened ${opened}, wanted ${id}`);
    },
  },
};

const nextGoal = (t) => t.run(() => window.solarbloom.sim.areas.nextGoal());

/** The area whose panel is open, once one opens (or null after 5 s). */
const openedPanel = (t) =>
  t.page
    .waitForFunction(() => document.querySelector('#inspect.open [data-area-panel]')?.getAttribute('data-area-panel'), null, { timeout: 5_000 })
    .then((h) => h.jsonValue())
    .catch(() => null);
