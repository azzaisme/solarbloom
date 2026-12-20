// Check the shipped assets themselves, including lazy assets outside the opening view.
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { inspectModel } from './model-audit.mjs';

const dir = 'dist/assets/';
const files = readdirSync(dir);
const totals = {};
for (const name of files) {
  const ext = name.split('.').pop();
  if (!['ogg', 'glb', 'png', 'webp'].includes(ext)) continue;
  totals[ext] = (totals[ext] ?? 0) + 1;
  const path = dir + name;
  if (ext === 'glb') {
    const bytes = readFileSync(path);
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF', name);
    assert.equal(bytes.readUInt32LE(4), 2, name);
    assert.equal(bytes.readUInt32LE(8), bytes.length, name);
    assert.equal(bytes.toString('ascii', 16, 20), 'JSON', name);
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    const model = inspectModel(name, bytes, json);
    if (process.argv.includes('--models')) console.log(JSON.stringify(model));
    for (const ref of [...(json.buffers ?? []), ...(json.images ?? [])]) {
      assert(!ref.uri || ref.uri.startsWith('data:'), name + ' requires ' + ref.uri);
    }
    assert(!json.extensionsRequired?.includes('KHR_draco_mesh_compression'), name + ' needs a Draco decoder');
  } else if (ext === 'ogg') {
    // Decode the full stream and reject silent tracks. This doesn't judge the in-game mix.
    const pcm = execFileSync(
      'ffmpeg',
      ['-v', 'error', '-xerror', '-i', path, '-ar', '8000', '-ac', '1', '-f', 'f32le', '-'],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    const audio = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
    assert(audio.length && audio.every(Number.isFinite) && audio.some((v) => Math.abs(v) > 0.0001), name);
  } else {
    const bytes = readFileSync(path);
    if (ext === 'png') assert.equal(bytes.toString('ascii', 1, 4), 'PNG', name);
    else assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', name);
  }
}
for (const ext of ['glb', 'ogg', 'png', 'webp']) assert(totals[ext], 'No files for ' + ext);
console.log(totals);
