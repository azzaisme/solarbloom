import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KEEPERS } from '../src/data/oldcity';

interface KeeperMesh {
  materials: { name: string; pbrMetallicRoughness: { roughnessFactor: number } }[];
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { bufferView: number; count: number; componentType: number; normalized?: boolean }[];
  bufferViews: { byteOffset: number }[];
}

function checkMesh(file: string) {
  const glb = readFileSync(file);
  const end = 20 + glb.readUInt32LE(12);
  const model: KeeperMesh = JSON.parse(glb.subarray(20, end).toString());
  const { accessors, bufferViews } = model;
  let triangles = 0;
  for (const p of model.meshes[0].primitives) {
    triangles += accessors[p.indices].count / 3;
    const weights = accessors[p.attributes.WEIGHTS_0];
    expect(weights.componentType).toBe(5121);
    expect(weights.normalized).toBe(true);
    const offset = end + 8 + bufferViews[weights.bufferView].byteOffset;
    for (let i = 0; i < weights.count; i++) {
      // Exactly one influence per vertex keeps plates rigid through animated poses.
      if (glb.readUInt32LE(offset + i * 4) !== 255) throw Error(`${file} has blended weights at vertex ${i}`);
    }
  }
  for (const mat of model.materials) {
    if (mat.name === 'Keeper glaze') expect(mat.pbrMetallicRoughness.roughnessFactor).toBeGreaterThan(0.65);
  }
  return { triangles, finishes: model.materials.map((m) => m.name).sort() };
}

for (const { id } of KEEPERS) {
  it(`${id} keeps its finish and rigid skin at both detail levels`, () => {
    const base = `assets/raw/models/final/keeper-${id}`;
    const near = checkMesh(base + '.glb');
    const far = checkMesh(base + '.lod1.glb');
    expect(near.finishes).toContain('Keeper led');
    expect(far.finishes).toEqual(near.finishes);
    expect(far.triangles).toBeLessThan(near.triangles / 2);
  });
}
