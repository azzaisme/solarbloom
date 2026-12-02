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
      // E23.1.1: areas open through gates now, so nextGoal() runs out (undefined) at a closed gate: open the Old City's
      // regions one at a time (their gates, as if Bloombot had cleared them) whenever it does
      const regions = ['mastRow', 'oldMarket', 'saltwind', 'cistern', 'clockPlaza', 'terraces', 'glasshouse', 'observatory', 'spireHeights'];
      const out = [];
      // twelve areas with a landmark (the backstreets between them carry no label)
      for (let i = 0; i < 60 && out.length < 12; i++) {
        let id = s.areas.nextGoal();
        while (!id && regions.length) {
          const r = regions.shift();
          if (!s.gates.open(`g-${r}`, true)) s.gates.openRegion(r);
          id = s.areas.nextGoal();
        }
        if (!id) break;
        s.areas.clear(id, true);
        if (!s.areas.info(id).noLandmark) out.push(id);
      }
      return out;
    });
  },
  checks: {
    "a tap on a cleared area's label flies there and opens its panel": {
      timeout: 180_000,
      run: async (t) => {
        let checked = 0;
        const skipped = [];
        for (const id of t.state.cleared) {
          // the overview zoom, looking at the city a stretch away from the area (the Old City spreads wider than one
          // overview screen since E21, so one fixed view no longer shows every region's label)
          // Clearing regions in setup queues their vistas (cinematics), which take the camera and hide every label:
          // skip any that is playing, as a player's Cancel would, before and after setting the view.
          for (let tries = 0; tries < 4; tries++) {
            await t.run((id) => {
              const g = window.solarbloom;
              for (let i = 0; i < 4 && g.cinematic; i++) g.skipCinematic();
              document.querySelector('#inspect [data-close]')?.click();
              const [x, z] = g.sim.areas.info(id).landmark;
              g.camera.glide(x - 8, 0, z - 8, 0.22);
              for (let i = 0; i < 300; i++) g.camera.update(0.05);
            }, id);
            // the labels follow the camera on the next frames
            await frames(t, 6);
            if (!(await t.run(() => window.solarbloom.cinematic))) break;
          }
          const label = t.page.locator(`[data-area="${id}"]`).first();
          if (!(await label.isVisible().catch(() => false))) {
            const why = await t.run((id) => {
              const g = window.solarbloom;
              const a = g.sim.areas.info(id);
              const V = g.camera.target.constructor;
              const sp = g.camera.onScreen(new V(a.landmark[0] + 1, 2.4, a.landmark[1] + 1), 50);
              const n = document.querySelectorAll(`[data-area="${id}"]`).length;
              return `fog ${g.sim.areas.fog(id)}, ${n} in page, landmark ${a.landmark} ${sp ? `on screen ${sp.x | 0},${sp.y | 0}` : 'not on screen'}, zoom ${g.camera.zoom.toFixed(2)}`;
            }, id);
            skipped.push(`${id} (no label shown: ${why})`);
            continue; // off the overview's screen
          }
          // only a label a player can tap here (on screen, not under a HUD panel)
          const tappable = await label.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;
            if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
            const hit = document.elementFromPoint(x, y);
            if (!!hit && (hit === el || el.contains(hit) || hit.closest('.wlabel')?.contains(el))) return true;
            return `under ${hit ? hit.id || hit.className || hit.tagName : 'nothing'} at ${x | 0},${y | 0}`;
          });
          if (tappable !== true) {
            skipped.push(`${id} (${tappable || 'off screen'})`);
            continue;
          }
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
        t.expect(checked >= 6, `only ${checked} cleared areas could be tapped on the overview (wanted at least 6); cleared ${t.state.cleared.length}, skipped: ${skipped.join(', ') || 'none'}`);
        await t.run(() => document.querySelector('#inspect [data-close]')?.click());
      },
    },
  },
};
