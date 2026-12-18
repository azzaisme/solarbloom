import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const models = {
  visitors: ['badger', 'bumblebee', 'butterfly', 'fawn', 'fox', 'frog', 'golden-carp', 'hedgehog', 'heron', 'kingfisher', 'koi', 'magpie', 'otter', 'owl', 'rainbow-minnow', 'songbird', 'squirrel', 'swallowtail'],
  fauna: ['duck', 'pigeon', 'rabbit'], // The cat sleeps with its eyes closed.
};

for (const [folder, species] of Object.entries(models)) {
  it.each(species)('%s has a separate black enamel eye surface', (name) => {
    const file = readFileSync(`assets/raw/models/${folder}/${name}.glb`);
    const end = 20 + file.readUInt32LE(12);
    const gltf = JSON.parse(file.subarray(20, end).toString('utf8'));
    const eye = gltf.meshes[0].primitives.find((p: { material: number }) =>
      gltf.materials[p.material].name.endsWith('eyes'));
    expect(eye).toBeDefined();
    expect(gltf.materials[eye.material].pbrMetallicRoughness.roughnessFactor).toBeCloseTo(.18);
    // The insect rigs share vertex buffers with the wings. Only sample referenced colours.
    const data = (id: number) => {
      const accessor = gltf.accessors[id];
      const view = gltf.bufferViews[accessor.bufferView];
      const offset = end + 8 + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      return { accessor, offset };
    };
    const indices = data(eye.indices);
    const colour = data(eye.attributes.COLOR_0);
    expect(colour.accessor.componentType).toBe(5126);
    const width = indices.accessor.componentType === 5123 ? 2 : 4;
    let black = 0;
    for (let i = 0; i < indices.accessor.count; i++) {
      const vertex = file.readUIntLE(indices.offset + width * i, width);
      const start = colour.offset + vertex * 12;
      if (Math.max(file.readFloatLE(start), file.readFloatLE(start + 4), file.readFloatLE(start + 8)) < .012) black++;
    }
    expect(black / indices.accessor.count).toBeGreaterThan(.4);
  });
}
