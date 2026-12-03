// Runs the e2e checks: one list (tests/e2e/list.mjs), each check proving one thing.
//
//   npm run e2e                          every check
//   npm run e2e -- ground                the checks of one area (or topic, or any words from a check's name)
//   npm run e2e -- build-menu house      several
//   npm run e2e -- topic:camera area:ground   exactly one topic / exactly one area
//   npm run e2e -- "build-menu: takes a piece"   one check
//   npm run e2e -- --list [filters]      print the list (nothing runs)
//   npm run e2e -- --failed              only the checks that failed last time
//   npm run e2e -- --alone ground        each check on its own fresh game (proves no check leans on another)
//   npm run e2e -- --no-build ground     reuse the last build in dist/
//   SOFTWARE=1 npm run e2e -- ground     draw in software (no GPU)
//   BASE=http://localhost:5173 npm run e2e -- ground   against a running dev server (no build)
//
// It builds once and serves once for the whole run, and starts a fresh browser for each game. A topic's checks share one game: the topic's
// `setup` runs once, then each check in turn (with --alone each check gets its own game and setup). A check passes when
// it finishes without a failed `t.expect`, a thrown error or a page error, inside its time limit.
// Results go to docs/review/e2e/last-run.json (for --failed) and shots to docs/review/e2e/<topic>/.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { preview } from 'vite';
import { launchBrowser, rendererOf, inSoftware } from './lib/browser.mjs';
import { TOPICS } from './list.mjs';
import { makeT, startTopic } from './lib/check.mjs';

const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const words = argv.filter((a) => !a.startsWith('--'));
const OUT = 'docs/review/e2e';
const LAST = `${OUT}/last-run.json`;
const CHECK_MS = Number(process.env.CHECK_TIMEOUT) || (inSoftware() ? 600_000 : 120_000);

/** Every check in the list, in order: { topic, name, id: "topic: name", def }. */
const all = TOPICS.flatMap((topic) => Object.entries(topic.checks).map(([name, def]) => ({ topic, name, id: `${topic.topic}: ${name}`, def })));
{
  const seen = new Set();
  for (const c of all) {
    if (seen.has(c.id)) throw new Error(`two checks are called "${c.id}"`);
    seen.add(c.id);
  }
}

/**
 * A word picks a topic, an area, or the checks whose "topic: name" holds it. `topic:<name>` picks that one topic
 * only and `area:<name>` that one area only (a bare word like "camera" is a topic, an area and part of other names).
 */
const matches = (c, w) => {
  const l = w.toLowerCase();
  if (l.startsWith('topic:')) return c.topic.topic === l.slice(6);
  if (l.startsWith('area:')) return (c.topic.areas ?? []).includes(l.slice(5));
  return c.topic.topic === l || (c.topic.areas ?? []).includes(l) || c.id.toLowerCase().includes(l);
};
let chosen = words.length ? all.filter((c) => words.some((w) => matches(c, w))) : all;
if (flag('--failed')) {
  const last = existsSync(LAST) ? JSON.parse(readFileSync(LAST, 'utf8')) : { results: [] };
  const failed = new Set(last.results.filter((r) => !r.ok).map((r) => r.id));
  chosen = chosen.filter((c) => failed.has(c.id));
}
if (words.length && !chosen.length) {
  console.error(`No check matches ${words.map((w) => `"${w}"`).join(' ')}. Try --list.`);
  process.exit(2);
}

if (flag('--list')) {
  let topic;
  for (const c of chosen) {
    if (c.topic !== topic) {
      topic = c.topic;
      console.log(`\n${topic.topic}  [${(topic.areas ?? []).join(', ')}]${topic.about ? `  ${topic.about}` : ''}`);
    }
    console.log(`  - ${c.name}`);
  }
  console.log(`\n${chosen.length} checks in ${new Set(chosen.map((c) => c.topic)).size} topics`);
  process.exit(0);
}
if (!chosen.length) {
  console.log(flag('--failed') ? 'Nothing failed last time.' : 'No checks.');
  process.exit(0);
}

/** A port nothing is listening on. */
const freePort = () =>
  new Promise((done, no) => {
    const srv = createServer();
    srv.once('error', no);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => done(port));
    });
  });

// --- build and serve, once per build mode the chosen topics need -------------------------------------------------
const t0 = Date.now();
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const modes = [...new Set(chosen.map((c) => c.topic.mode ?? 'production'))];
const bases = {};
const servers = [];
for (const mode of modes) {
  const outDir = mode === 'production' ? 'dist' : `dist-${mode}`;
  if (process.env.BASE && mode === 'production') {
    bases[mode] = process.env.BASE.replace(/\/$/, '');
    continue;
  }
  if (!flag('--no-build') || !existsSync(outDir)) {
    const b0 = Date.now();
    execSync(`npx vite build --mode ${mode} --outDir ${outDir} --emptyOutDir --logLevel error`, { stdio: 'inherit' });
    console.log(`built ${mode} in ${secs(Date.now() - b0)}`);
  }
  const port = await freePort(); // never a fixed port: two runs side by side must not collide
  servers.push(await preview({ mode, build: { outDir }, preview: { port, strictPort: true }, logLevel: 'silent' }));
  bases[mode] = `http://localhost:${port}`;
}

{
  const b = await launchBrowser();
  console.log(`drawing with ${await rendererOf(await b.newPage())}`);
  await b.close();
}

// --- run ---------------------------------------------------------------------------------------------------------
const results = [];
const withTimeout = (p, ms, what) => {
  let timer;
  return Promise.race([p, new Promise((_, no) => (timer = setTimeout(() => no(new Error(`${what} took longer than ${secs(ms)}`)), ms)))]).finally(() => clearTimeout(timer));
};

/** Runs `list` (checks of one topic) on one game, or each on its own with --alone. */
async function runTopic(topic, list) {
  const groups = flag('--alone') ? list.map((c) => [c]) : [list];
  for (const group of groups) {
    // a check with its own viewport gets its own game; the rest share one
    const shared = group.filter((c) => typeof c.def === 'function' || !c.def.viewport);
    const own = group.filter((c) => !shared.includes(c));
    for (const batch of [shared, ...own.map((c) => [c])]) {
      if (!batch.length) continue;
      await runBatch(topic, batch);
    }
  }
}

async function runBatch(topic, batch) {
  const viewport = (typeof batch[0].def === 'object' && batch[0].def.viewport) || topic.viewport || { width: 1280, height: 800 };
  // A fresh browser for every game: one Chrome kept for the whole run held on to every game's textures and grew past
  // 4 GB, enough to push the owner's PC into swapping (2 Dec 2026). Starting one takes about a second.
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport, ...(topic.context ?? {}) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const base = bases[topic.mode ?? 'production'];
  const s0 = Date.now();
  const state = {};
  let ready = true;
  try {
    await withTimeout(startTopic(page, base, topic, makeT({ page, base, topic, out: `${OUT}/${topic.topic}`, errors, state })), CHECK_MS * 2, `${topic.topic} setup`);
    if (errors.length) throw new Error(`page error during setup: ${errors.join(' | ')}`);
  } catch (e) {
    ready = false;
    for (const c of batch) report(c, false, [`setup failed: ${e.message.split('\n')[0]}`], Date.now() - s0);
  }
  if (ready) {
    for (const c of batch) {
      errors.length = 0;
      const t = makeT({ page, base, topic, out: `${OUT}/${topic.topic}`, errors, state });
      const fn = typeof c.def === 'function' ? c.def : c.def.run;
      const c0 = Date.now();
      try {
        await withTimeout(fn(t), (typeof c.def === 'object' && c.def.timeout) || CHECK_MS, 'the check');
      } catch (e) {
        t.problems.push(e.message.split('\n')[0]);
      }
      if (errors.length) t.problems.push(`page error: ${errors.join(' | ')}`);
      report(c, !t.problems.length, t.problems, Date.now() - c0);
    }
  }
  await context.close();
  await browser.close();
}

function report(c, ok, problems, ms) {
  results.push({ id: c.id, ok, problems, ms });
  console.log(`${ok ? '✓' : '✗'} ${c.id}  (${secs(ms)})`);
  for (const p of problems) console.log(`    ${p}`);
}

try {
  const byTopic = new Map();
  for (const c of chosen) byTopic.set(c.topic, [...(byTopic.get(c.topic) ?? []), c]);
  for (const [topic, list] of byTopic) await runTopic(topic, list);
} finally {
  for (const s of servers) s.httpServer.close();
}

const failed = results.filter((r) => !r.ok);
mkdirSync(OUT, { recursive: true });
// --failed keeps the record of checks it did not rerun, so a second --failed still finds the ones left
const previous = flag('--failed') && existsSync(LAST) ? JSON.parse(readFileSync(LAST, 'utf8')).results : [];
const merged = [...previous.filter((r) => !results.some((n) => n.id === r.id)), ...results];
writeFileSync(LAST, JSON.stringify({ at: new Date().toISOString(), software: inSoftware(), results: merged }, null, 1));
console.log(`\n${results.length - failed.length} of ${results.length} checks passed in ${secs(Date.now() - t0)}`);
if (failed.length) {
  console.log('Failed:');
  for (const f of failed) console.log(`  ✗ ${f.id}`);
  console.log('Rerun just these with: npm run e2e -- --failed');
}
process.exit(failed.length ? 1 : 0);
