// #975: the maker's first page at the jetty, not by the fountain. A new garden starts with Bloombot on the jetty; as
// it steps off onto the sand of Saltwind Beach it holds his first page up to read and the page shows (#982: as the
// scene The first page, at the jetty; it used to open the Journal), before
// it ever leaves the beach. The post at the top of the park's beach steps no longer holds it; its post now stands at
// the foot of the jetty. Then on up the beach to the park, where nothing opens again.

const FIRST = 'p-park-1';

export default {
  topic: 'first-page',
  about: "The maker's first page is read at the jetty, as Bloombot steps off it, before it leaves the beach.",
  areas: ['story', 'oldcity'],
  checks: {
    'a new garden starts on the jetty, his first page unread, its post at the foot of the jetty': async (t) => {
      const at = await t.run((id) => {
        const g = window.solarbloom;
        const p = g.bot.pose;
        return { x: p.x, z: p.z, found: g.sim.journal.found(id), post: g.sim.grid.get('g', 6, 44)?.prop, park: g.sim.grid.get('g', 4, 13)?.prop ?? null, open: !!g.hud.backpack.isOpen };
      }, FIRST);
      t.expect(Math.abs(at.x - 8.5) < 0.6 && Math.abs(at.z - 45.5) < 0.6, `Bloombot should start on the jetty (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
      t.expect(!at.found && !at.open, `his first page should not be read yet, nor the Journal open (${JSON.stringify(at)})`);
      t.expect(at.post === `page:${FIRST}`, `his first page's post should stand at the foot of the jetty (${at.post})`);
      t.expect(!String(at.park).startsWith('page:'), `the post at the top of the park's beach steps should hold no page (${at.park})`);
      await t.settle(500);
      await t.shot('first-page-1-on-the-jetty');
    },
    // #982: the page then shows as the scene "The first page, at the jetty" (script scene 3), not in the Journal
    'stepping off the jetty, Bloombot reads his first page there: the scene shows the page and he reads it': async (t) => {
      // walk off the jetty onto the sand, as a player would (beside the first pile, straight ahead at 8, 44)
      await t.run(() => window.solarbloom.bot.goTo('g', 7, 43, 1, () => {}, true));
      await t.page.waitForFunction((id) => window.solarbloom.sim.journal.found(id), FIRST, { timeout: 20_000 }).catch(() => {});
      const read = await t.run((id) => {
        const g = window.solarbloom;
        return { found: g.sim.journal.found(id), x: g.bot.pose.x, z: g.bot.pose.z, act: g.bot.visuals.busy ?? null };
      }, FIRST);
      t.expect(read.found, 'stepping off the jetty should hand Bloombot his first page');
      t.expect(read.z > 40 && read.z < 45.2, `it should be read at the foot of the jetty, on the beach (at ${read.x.toFixed(1)}, ${read.z.toFixed(1)})`);
      await t.settle(500);
      await t.shot('first-page-2-reading-at-the-jetty');
      await t.page.waitForFunction(() => document.querySelector('#scene .sc-box.page') && /Start with the park/.test(document.querySelector('#scene .sc-name')?.textContent ?? ''), null, { timeout: 15_000 }).catch(() => {});
      const shown = await t.run(() => ({
        scene: window.solarbloom.story.runner.scene?.id ?? null,
        journal: !!window.solarbloom.hud.backpack.isOpen,
        page: !!document.querySelector('#scene .sc-box.page'),
        title: document.querySelector('#scene .sc-name')?.textContent ?? '',
        text: document.querySelector('#scene .sc-text')?.getAttribute('aria-label') ?? '',
      }));
      t.expect(shown.scene === 'first-page' && shown.page && /Start with the park/.test(shown.title), `the scene should show his page, headed "Start with the park" (${JSON.stringify(shown).slice(0, 200)})`);
      t.expect(!shown.journal, 'the Journal should not open over the scene');
      t.expect(/jetty/.test(shown.text) && /stone steps at the top of the beach/.test(shown.text) && /rubble/.test(shown.text) && !/\{interact\}/.test(shown.text), `its words should say where Bloombot is and where it goes next, with the player's own key (${shown.text.slice(0, 200)})`);
      const still = await t.run(() => window.solarbloom.bot.pose.z);
      t.expect(still > 40, `Bloombot should still be on the beach while it reads (z ${still.toFixed(1)})`);
      await t.settle(1200);
      await t.shot('first-page-3-the-page');
      // read through: Bloombot holds the page to its chest and looks up the beach, then the scene ends
      await t.page.keyboard.press('Enter');
      await t.page.keyboard.press('Enter');
      await t.page.waitForFunction(() => window.solarbloom.story.runner.view.kind === 'act', null, { timeout: 5_000 }).catch(() => {});
      await t.settle(500);
      await t.shot('first-page-4-holds-it');
      await t.page.waitForFunction(() => !window.solarbloom.story.playing, null, { timeout: 10_000 }).catch(() => {});
      const after = await t.run(() => ({ played: window.solarbloom.story.memory.hasPlayed('first-page'), journal: !!window.solarbloom.hud.backpack.isOpen }));
      t.expect(after.played && !after.journal, `the scene should end played, the Journal still closed (${JSON.stringify(after)})`);
    },
    'its post at the jetty offers the page again': async (t) => {
      await t.run((id) => {
        const g = window.solarbloom;
        g.sim.journal.read(id);
        if (g.hud.backpack.isOpen) g.hud.backpack.close();
        g.bot.teleport('g', 6.5, 43.4);
        g.bot.pose.facing = 0;
      }, FIRST);
      await t.page.waitForFunction(() => /Read the page again/.test(document.querySelector('#prompt, .prompt, [class*=prompt]')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
      const p = await t.run(() => document.querySelector('#prompt, .prompt, [class*=prompt]')?.textContent?.trim() ?? '');
      t.expect(/Read the page again/.test(p), `facing the post at the jetty, the prompt should offer the page again (${p})`);
      await t.shot('first-page-4-post-at-the-jetty');
    },
    'up the beach to the park, the Journal never opens again and the fountain post has no page': async (t) => {
      await t.run((id) => {
        const g = window.solarbloom;
        g.sim.journal.read(id);
        if (g.hud.backpack.isOpen) g.hud.backpack.close();
        // Tide talking in their sleep (topic story-main) would stop the walk on the way past them
        g.story.memory.markPlayed('tide-asleep');
        g.story.memory.dequeue('tide-asleep');
        g.bot.teleport('g', 7.5, 43.5);
        g.bot.goTo('g', 8, 11, 1, () => {}, true);
      }, FIRST);
      // walk up the beach and the steps: real walking, so it takes a while
      await t.page.waitForFunction(() => window.solarbloom.bot.pose.z < 13, null, { timeout: 60_000 }).catch(() => {});
      const up = await t.run(() => ({ z: window.solarbloom.bot.pose.z, open: !!window.solarbloom.hud.backpack.isOpen }));
      t.expect(up.z < 13, `Bloombot should walk up to the park (z ${up.z.toFixed(1)})`);
      t.expect(!up.open, 'the Journal should not open again on the way');
      // the old post at the top of the beach steps: nothing to read there
      await t.run(() => {
        const g = window.solarbloom;
        g.bot.teleport('g', 4.5, 14.4);
        g.bot.pose.facing = Math.PI;
      });
      await t.settle(800);
      const p = await t.run(() => document.querySelector('#prompt, .prompt, [class*=prompt]')?.textContent?.trim() ?? '');
      t.expect(!/Read the page/.test(p), `nothing by the fountain's steps should offer a page (${p})`);
      await t.shot('first-page-5-in-the-park');
    },
  },
};
