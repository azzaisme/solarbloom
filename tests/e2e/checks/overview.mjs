// From the overview, any cleared area is reachable in two taps (City 08.3; from overview.e2e.mjs): a tap on its label
// flies the camera there and opens its panel; the second tap is on the area itself.
import { frames } from '../lib/world.mjs';

export default {
  topic: 'overview',
  about: "A tap on a cleared area's label in the overview flies there and opens its panel.",
  areas: ['camera', 'areas', 'ui'],
  // the park and the next twelve areas cleared
  setup: async (t) => {
    t.state.cleared = await t.run(() => {
      const s = window.solarbloom.sim;
      s.state.progression.coreActivated = true;
      s.areas.clear('park', true);
      const out = [];
      for (let i = 0; i < 12; i++) {
        const id = s.areas.nextGoal();
        s.areas.clear(id, true);
        out.push(id);
      }
      return out;
    });
  },
  checks: {
    "a tap on a cleared area's label flies there and opens its panel": {
      timeout: 180_000,
      run: async (t) => {
        let checked = 0;
        for (const id of t.state.cleared) {
          await t.run(() => {
            const g = window.solarbloom;
            document.querySelector('#inspect [data-close]')?.click();
            g.camera.glide(8, 0, 8, 0.22);
            for (let i = 0; i < 300; i++) g.camera.update(0.05);
          });
          // the labels follow the camera on the next frames
          await frames(t, 6);
          const label = t.page.locator(`[data-area="${id}"]`).first();
          if (!(await label.isVisible().catch(() => false))) continue; // off the overview's screen
          // only a label a player can tap here (on screen, not under a HUD panel)
          const tappable = await label.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
            const hit = document.elementFromPoint(x, y);
            return !!hit && (hit === el || el.contains(hit) || hit.closest('.wlabel')?.contains(el));
          });
          if (!tappable) continue;
          await label.click({ timeout: 5000 });
          await t.page.waitForFunction((id) => document.querySelector('#inspect.open [data-area-panel]')?.getAttribute('data-area-panel') === id, id, { timeout: 5000 }).catch(() => {});
          const r = await t.run((id) => {
            const g = window.solarbloom;
            for (let i = 0; i < 300; i++) g.camera.update(0.05);
            const [x, z] = g.sim.areas.info(id).landmark;
            const tg = g.camera.target;
            return { dist: Math.hypot(tg.x - (x + 1), tg.z - (z + 1)), zoom: g.camera.zoom, panel: document.querySelector('#inspect.open [data-area-panel]')?.getAttribute('data-area-panel') };
          }, id);
          checked++;
          t.expect(r.dist <= 2 && r.zoom >= 0.6 && r.panel === id, `${id}: the camera ended ${r.dist.toFixed(1)} tiles away at zoom ${r.zoom.toFixed(2)}, panel ${r.panel}`);
        }
        t.log(`${checked} cleared areas reached from the overview`);
        t.expect(checked >= 6, `only ${checked} cleared areas could be tapped on the overview (wanted at least 6)`);
        await t.run(() => document.querySelector('#inspect [data-close]')?.click());
      },
    },
  },
};
