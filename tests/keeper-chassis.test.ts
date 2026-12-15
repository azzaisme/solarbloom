import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KEEPERS } from '../src/data/oldcity';

interface Model {
  nodes: { name: string }[];
  animations: {
    name: string;
    channels: { sampler: number; target: { node: number; path: string } }[];
    samplers: { output: number }[];
  }[];
  accessors: { bufferView: number; count: number; byteOffset?: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
}

// Constant across clips as well as within each clip so that blends cannot twist the shell.
for (const { id } of KEEPERS) {
  for (const suffix of ['', '.lod1']) {
    it(`${id}${suffix} keeps the same spine transforms through every motion`, () => {
      const data = readFileSync(`assets/raw/models/final/keeper-${id}${suffix}.glb`);
      const end = 20 + data.readUInt32LE(12);
      const model: Model = JSON.parse(data.subarray(20, end).toString());
      const first = new Map<string, Buffer>();
      for (const clip of model.animations) {
        for (const { target, sampler } of clip.channels) {
          const joint = model.nodes[target.node].name;
          if (!joint.startsWith('Spine')) continue;
          const key = joint + '.' + target.path;
          const acc = model.accessors[clip.samplers[sampler].output];
          const view = model.bufferViews[acc.bufferView];
          const offset = end + 8 + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
          const size = target.path === 'rotation' ? 16 : 12;
          if (!first.has(key)) first.set(key, data.subarray(offset, offset + size));
          const bind = first.get(key)!;
          for (let i = 0; i < acc.count; i++) {
            const start = offset + i * (view.byteStride ?? size);
            if (!bind.equals(data.subarray(start, start + size))) throw Error(`${clip.name} moves ${key} at key ${i}`);
          }
        }
      }
      for (const joint of ['Spine02', 'Spine01', 'Spine']) expect(first.has(joint + '.rotation')).toBe(true);
    });
  }
}
