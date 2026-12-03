// Photo Mode's sketch capture on both drawing paths (from tide-photo.e2e.mjs), on a stand-alone test page
// (tests/e2e/fixtures/tide-photo.html: Tide and Bloombot's real models on a beach) served from the game's source.
// SHOTS_DIR=<folder> also saves the photo and its sketch there.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fixtureServer } from '../lib/world.mjs';

/** The capture without post-processing (`low`) and with it (`post`), once per page. */
async function captures(t) {
  t.state.captures ??= {
    low: await t.run(() => window.shoot(false)),
    post: await t.run(() => window.shoot(true, 0.48)),
  };
  return t.state.captures;
}

/** A capture holds a sketch of real models: varied normals and depths, drawn as a JPEG. */
function realSketch(t, name, r) {
  t.expect(r.normals > 12, `${name}: only ${r.normals} different normals (more than 12 wanted)`);
  t.expect(r.depth > 8, `${name}: only ${r.depth} different depths (more than 8 wanted)`);
  t.expect(/^data:image\/jpeg;base64,/.test(r.image), `${name}: the sketch is not a JPEG (${r.image.slice(0, 30)})`);
}

export default {
  topic: 'tide-photo',
  about: 'Photo Mode sketches real models with and without post-processing, and a kept sketch loads back exactly.',
  areas: ['photo', 'save'],
  start: 'none',
  viewport: { width: 960, height: 600 },
  setup: async (t) => {
    // the first test page of the run waits for the fixture server to warm up (once per run)
    const base = await fixtureServer();
    await t.page.goto(`${base}/tests/e2e/fixtures/tide-photo.html`, { timeout: 120_000, waitUntil: 'domcontentloaded' });
    await t.page.waitForFunction(() => typeof window.shoot === 'function', null, { timeout: 120_000 });
  },
  checks: {
    'sketches real models without post-processing': async (t) => {
      const { low } = await captures(t);
      realSketch(t, 'without post-processing', low);
      if (process.env.SHOTS_DIR) {
        mkdirSync(process.env.SHOTS_DIR, { recursive: true });
        writeFileSync(`${process.env.SHOTS_DIR}/photo.png`, Buffer.from(low.photo.split(',')[1], 'base64'));
        writeFileSync(`${process.env.SHOTS_DIR}/sketch.jpg`, Buffer.from(low.image.split(',')[1], 'base64'));
      }
    },

    'sketches real models with post-processing': async (t) => {
      const { post } = await captures(t);
      realSketch(t, 'with post-processing', post);
    },

    'the two drawing paths give different sketches': async (t) => {
      const { low, post } = await captures(t);
      t.expect(low.image !== post.image, 'the sketches with and without post-processing are the same picture');
    },

    'a kept sketch loads back exactly after a reload': async (t) => {
      const { low } = await captures(t);
      t.expect(await t.run((image) => window.keep(image), low.image), 'keeping the sketch failed');
      await t.page.reload();
      await t.page.waitForFunction(() => typeof window.saved === 'function', null, { timeout: 60_000 });
      const saved = await t.run(() => window.saved());
      t.expect(saved?.image === low.image, 'the sketch loaded after the reload is not the one kept');
      t.expect(saved?.photo === 'first', `the kept sketch's photo is "${saved?.photo}", wanted "first"`);
      // the reloaded page shoots again for any check after this one
      await t.page.waitForFunction(() => typeof window.shoot === 'function', null, { timeout: 60_000 });
    },
  },
};
