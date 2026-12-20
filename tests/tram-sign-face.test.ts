import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { KEEPSAKES, MODEL_NAMES } from '../src/data/oldcity';

// Pylon's keepsake line: "It's meant to say Mast Row, but... well, it says Mast Ro. The W fell off." The sign's face
// is painted with klad and baked into the model's texture (assets/tools/klad_tram_sign.sh). What the face reads is
// checked by eye (the model's .png preview); this keeps the pieces of that build together.

const DIR = 'assets/raw/models/final';

function glb(path: string) {
  const b = readFileSync(path);
  expect(b.readUInt32LE(0)).toBe(0x46546c67);
  expect(b.readUInt32LE(8)).toBe(b.length);
  const jl = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bin = b.subarray(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
  const view = json.bufferViews[json.images[0].bufferView];
  const image = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  const tris = json.accessors[json.meshes[0].primitives[0].indices].count / 3;
  return { json, image, tris, binLength: bin.length };
}

describe('the tram sign keepsake reads MAST RO', () => {
  const near = glb(`${DIR}/keepsake-tram-sign.glb`);
  const far = glb(`${DIR}/keepsake-tram-sign.lod1.glb`);

  it('ks-mast is still the tram sign model', () => {
    expect(KEEPSAKES.find((k) => k.id === 'ks-mast')?.model).toBe('keepsake-tram-sign');
    expect(MODEL_NAMES['keepsake-tram-sign'].what).toContain('MAST RO');
  });

  it('the repainted texture is a JPEG, the same in the near model and the far one', () => {
    expect(near.image[0]).toBe(0xff);
    expect(near.image[1]).toBe(0xd8);
    const hash = (b: Uint8Array) => createHash('sha1').update(b).digest('hex');
    expect(hash(far.image)).toBe(hash(near.image));
  });

  it('the bake left the meshes as they were, and the files whole', () => {
    expect(near.tris).toBe(1469);
    expect(far.tris).toBe(388);
    for (const m of [near, far]) {
      expect(m.json.buffers[0].byteLength).toBe(m.binLength);
      for (const v of m.json.bufferViews) expect(v.byteOffset + v.byteLength).toBeLessThanOrEqual(m.binLength);
    }
  });

  it('the painting it was baked from is kept beside it', () => {
    expect(existsSync('assets/raw/textures/keepsakes/tram-sign-face.klad/doc.json')).toBe(true);
    expect(existsSync('assets/raw/textures/keepsakes/tram-sign-face.png')).toBe(true);
    const doc = readFileSync('assets/raw/textures/keepsakes/tram-sign-face.klad/doc.json', 'utf8');
    expect(doc).toContain('"MAST"');
    expect(doc).toContain('"RO"');
  });
});
