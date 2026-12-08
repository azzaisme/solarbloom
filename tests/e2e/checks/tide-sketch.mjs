// Tide's sketchbook (from tide-sketch.e2e.mjs), on a stand-alone test page (tests/e2e/fixtures/tide-sketch.html) that
// holds the real viewer, renderer and Collection without the main world. Tide draws pencil pages of the frog, a page
// saves to the Collection, and the Collection reopens it exactly, even when the models can't load.
// SHOTS_DIR=<folder> also saves the viewer and its page there.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fixtureServer } from '../lib/world.mjs';

const IMG = '#ocPanel .sketch-page img';
const button = (t, name, exact = false) => t.page.getByRole('button', { name, exact });

/** The test page fresh, with Tide's sketchbook open on a page; that page's image and note. */
async function openBook(t) {
  await t.page.goto(`${await fixtureServer()}/tests/e2e/fixtures/tide-sketch.html`, { timeout: 120_000, waitUntil: 'domcontentloaded' });
  await t.page.waitForFunction(() => typeof window.tide === 'function', null, { timeout: 120_000 });
  // nothing kept from an earlier check: the Collection holds only what this check saves
  await t.run(async () => {
    await window.clearPages();
    window.tide();
  });
  await button(t, 'Show me your sketches').press('Enter');
  const img = t.page.locator(IMG);
  await img.waitFor({ timeout: 60_000 });
  return { image: await img.getAttribute('src'), note: await t.page.locator('#ocPanel figcaption').innerText() };
}

/** A page saved to the Collection, then the page reloaded with no models to load and the page opened from there. */
async function reopenFromCollection(t) {
  const page = await openBook(t);
  await button(t, 'Save to Collection', true).press('Enter');
  await button(t, 'Saved to Collection').waitFor({ timeout: 10_000 });
  // the kept picture must open even if a model can no longer be drawn
  await t.page.route('**/*.glb', (route) => route.abort());
  try {
    await t.page.reload();
    await t.page.waitForFunction(() => typeof window.collection === 'function', null, { timeout: 120_000 });
    await t.run(() => window.collection());
    await button(t, /Frog on a lily pad/).press('Enter');
    await t.page.locator('#bpBody .sketch-page img').waitFor({ timeout: 10_000 });
  } finally {
    await t.page.unroute('**/*.glb');
  }
  return page;
}

export default {
  topic: 'tide-sketch',
  about: "Tide draws pencil pages, and a page saved to the Collection reopens exactly after a reload.",
  areas: ['photo', 'ui', 'save'],
  start: 'none',
  setup: async (t) => {
    // the fixture server warms up here (once per run), not inside the first check
    await fixtureServer();
    // only the local server: nothing from outside
    await t.page.route('**/*', (route) => (new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort()));
    // a shader or framebuffer error in the console fails the check it happens in
    t.page.on('console', (m) => {
      if (m.type() === 'error' && /shader|framebuffer/i.test(m.text())) t.errors.push(m.text());
    });
  },
  checks: {
    "Tide's page shows pencil marks on paper": async (t) => {
      const { image } = await openBook(t);
      t.expect(/^data:image\/jpeg;base64,/.test(image ?? ''), `the page is not a JPEG (${String(image).slice(0, 30)})`);
      const dark = await t.page.locator(IMG).evaluate(async (img) => {
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 0 && v < 145).length;
      });
      t.expect(dark > 100 && dark < 30000, `${dark} dark pixels: wanted pencil marks on paper (100 to 30000)`);
      if (process.env.SHOTS_DIR) {
        mkdirSync(process.env.SHOTS_DIR, { recursive: true });
        await t.page.screenshot({ path: `${process.env.SHOTS_DIR}/tide-sketch-viewer.png` });
        writeFileSync(`${process.env.SHOTS_DIR}/tide-sketch-live.jpg`, Buffer.from(image.split(',')[1], 'base64'));
      }
    },

    'a page saves to the Collection': async (t) => {
      await openBook(t);
      await button(t, 'Save to Collection', true).press('Enter');
      t.expect(await button(t, 'Saved to Collection').waitFor({ timeout: 10_000 }).then(() => true, () => false), 'the button never said "Saved to Collection"');
    },

    'Tide draws a different page on another opening': async (t) => {
      const { image } = await openBook(t);
      await button(t, 'Show another').press('Enter');
      await t.page.waitForFunction(([sel, was]) => document.querySelector(sel)?.getAttribute('src') !== was, [IMG, image], { timeout: 30_000 }).catch(() => {});
      t.expect((await t.page.locator(IMG).getAttribute('src')) !== image, 'Tide drew the same page again');
    },

    'going back to Tide puts the focus on the sketches button': async (t) => {
      await openBook(t);
      await button(t, 'Back to Tide').press('Enter');
      const act = await t.page.locator(':focus').getAttribute('data-act');
      t.expect(act === 'sketch', `the focus went to "${act}", wanted the sketches button`);
    },

    'the Collection reopens a saved page exactly after a reload, with no models to load': async (t) => {
      const { image, note } = await reopenFromCollection(t);
      t.expect((await t.page.locator('#bpBody .sketch-page img').getAttribute('src')) === image, 'the Collection showed a different picture from the one saved');
      const got = await t.page.locator('#bpBody figcaption').innerText();
      t.expect(got === note, `the Collection's note is "${got}", wanted "${note}"`);
    },

    'going back from a saved page shows the Collection again': async (t) => {
      await reopenFromCollection(t);
      await button(t, 'Back to Collection').press('Enter');
      t.expect(await button(t, /Frog on a lily pad/).waitFor({ timeout: 10_000 }).then(() => true, () => false), "the Collection's list did not come back");
    },
  },
};
