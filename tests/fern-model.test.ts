import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Skeleton } from './helpers/gltfPose';

for (const suffix of ['', '.lod1']) {
  const file = `assets/raw/models/final/keeper-fern${suffix}.glb`;
  it(`${file} has separate transparent glass and planted feet`, () => {
    const data = readFileSync(file);
    const model = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
    expect(model.materials).toContainEqual(expect.objectContaining({ name: 'Fern glass', alphaMode: 'BLEND' }));
    const rig = new Skeleton(file);
    const rest = rig.pose();
    for (const clip of ['idle', 'wave']) {
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const pose = rig.pose(clip, rig.clipLength(clip) * fraction);
        for (const foot of ['LeftFoot', 'RightFoot']) {
          for (let axis = 0; axis < 3; axis++) expect(pose[foot][axis]).toBeCloseTo(rest[foot][axis], 4);
        }
      }
    }
  });
}
