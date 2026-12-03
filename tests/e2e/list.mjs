// The list of e2e checks: every topic file in tests/e2e/checks/, in name order. Each topic holds checks that each
// prove one thing. Print the whole list with `npm run e2e -- --list` (add words to narrow it: `-- --list ground`).
// To add checks, add a topic file there (see tests/e2e/lib/check.mjs for its shape) or a check to one.
import { readdirSync } from 'node:fs';

const dir = new URL('./checks/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();

/** Every topic, in name order. */
export const TOPICS = [];
for (const f of files) {
  const topic = (await import(new URL(f, dir).href)).default;
  if (!topic?.topic || !topic.checks) throw new Error(`tests/e2e/checks/${f} has no default export with a topic and checks`);
  if (`${topic.topic}.mjs` !== f) throw new Error(`tests/e2e/checks/${f} calls its topic "${topic.topic}"; name the file after the topic`);
  TOPICS.push(topic);
}
