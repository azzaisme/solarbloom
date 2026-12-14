import type { MeshBuilder } from './ChunkRenderer';
import type { TileData } from '../core/types';
import { skerry, underArch } from '../core/IslandShore';

export function shoreRock(b: MeshBuilder, t: TileData, h: number, far: boolean) {
  const { x, z, variant } = t;
  const shade = ['#75665e', '#96806c', '#b49778', '#c8ad88'];
  if (skerry(x, z)) {
    const high = skerry(x + 1, z) && skerry(x - 1, z) && skerry(x, z + 1) && skerry(x, z - 1);
    const d = (high ? 1.25 : 0.32) + 0.05 * (variant % 6);
    b.add('sphere', shade[variant % 3], [x + 0.5, h + 0.12, z + 0.5], [1.38, d, 1.32]);
    if (!far) b.add('sphere', shade[3], [x + 0.71, h + d * 0.42, z + 0.42], [0.68, d * 0.31, 0.83]);
  }
  if (!underArch(x, z)) return;
  const pier = x === 3 || x === 6;
  const offset = x < 5 ? -1 : 1;
  if (pier)
    for (let j = 0; j < 6; j++) {
      const w = 0.88 + 0.12 * Math.sin(j * 3 + variant) + 0.11 * Math.abs(j - 2);
      b.add(
        'sphere',
        shade[(j + variant) % 3],
        [x + 0.5 + offset * 0.11, h + 0.26 + j * 0.45, z + 0.5],
        [w * 1.22, 0.94, 1.57],
      );
    }
  const crest = pier ? 2.98 : 3.36;
  b.add('sphere', shade[variant % 3], [x + 0.5, h + crest, z + 0.5], [1.82, 1.21, 1.63]);
  b.add('sphere', shade[3], [x + 0.5, h + crest + 0.42, z + 0.47], [1.45, 0.55, 1.42]);
  if (!far && t.ground === 'restored') {
    for (let j = 0; j < 5; j++)
      b.add(
        'sphere',
        j % 2 ? '#728538' : '#9faa50',
        [x + 0.12 + 0.18 * j, h + crest + 0.65, z + 0.2 + (j % 2) * 0.34],
        [0.47, 0.21, 0.42],
      );
  }
}
