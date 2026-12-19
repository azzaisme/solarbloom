// Keep this receipt outside dist, so it describes every byte published and never includes itself.
// npm run verify:opengame [-- https://example.com/game/] checks disk and optionally the served build.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { sep } from 'node:path';
import assert from 'node:assert/strict';

const [action, base] = process.argv.slice(2);
assert(action === 'write' || action === 'verify', 'Expected write or verify');
const receipt = '.opengame/receipt.json';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(file => !file.isDirectory())
  .map(file => (file.parentPath + sep + file.name).split(sep).slice(1).join('/')).sort();
assert(paths.includes('index.html') && paths.some(file => file.endsWith('.js')), 'Missing HTML or JavaScript');
const files = paths.map(file => {
  const bytes = readFileSync('dist/' + file);
  assert(!file.endsWith('.map'), 'Source map in package: ' + file);
  if (file.endsWith('.js')) {
    const hook = /window\.solarbloom\b|\binjectFault\b|Injected fault in |sourceMappingURL=/.exec(bytes.toString());
    assert(!hook, `Unexpected debug marker ${hook?.[0]} in ${file}`);
  }
  return { file, bytes: bytes.length, sha256: sha(bytes) };
});
if (action === 'write') {
  mkdirSync('.opengame', { recursive: true });
  writeFileSync(receipt, JSON.stringify(files, null, 2) + '\n');
} else {
  const expected = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(files.length, expected.length, 'Package file count changed');
  for (const [i, file] of files.entries()) {
    assert.deepEqual(file, expected[i], `Package differs at ${file.file}, expected ${expected[i]?.file}`);
  }
  if (base) {
    const root = new URL(base.endsWith('/') ? base : base + '/');
    for (const { file, sha256 } of files) {
      const url = new URL(file.split('/').map(encodeURIComponent).join('/'), root);
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
      assert(response.ok, `${file} returned HTTP ${response.status}`);
      assert.equal(sha(await response.bytes()), sha256, 'Served file differs: ' + file);
    }
  }
}
console.log(`OpenGame ${action}: ${files.length} files, ${files.reduce((n, f) => n + f.bytes, 0)} bytes, receipt ${sha(JSON.stringify(files))}`);
