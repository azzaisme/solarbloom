import { islandTones as tones } from './Palette';
import { surface } from './TerrainSurface';
import type { MeshBuilder } from './ChunkRenderer';

const stone = [tones.clay25, tones.cedar43, tones.oak57, tones.oak68, tones.sand36];
const moss = [tones.clay25, tones.oak57, tones.oak68, tones.leaf11, tones.moss17];
const earth = [tones.clay12, tones.cedar13, tones.cedar25, tones.cedar34];

// A swept, asymmetric dome. Its rim is buried and the crest leans with
// the weathering direction. One periodic ring closes the lighting seam.
export function outcrop(
  b: MeshBuilder,
  x: number,
  y: number,
  z: number,
  rx: number,
  h: number,
  rz: number,
  phase: number,
  far: boolean,
  kind: 'stone' | 'moss' | 'soil' = 'stone',
) {
  const { sin, cos, PI } = Math;
  const soil = kind === 'soil';
  surface(
    b,
    far ? 10 : 18,
    far ? 4 : 7,
    (u, v) => {
      const a = u * 2 * PI,
        t = v * PI * 0.5;
      const k = cos(t) * (1 + 0.087 * sin(3 * a + phase) + 0.055 * cos(5 * a - 2 * phase));
      return [
        x + rx * (k * cos(a) + 0.15 * sin(phase) * v * v),
        y + h * (sin(t) - 0.14 * (1 - v) + 0.12 * k * sin(t) * sin(2 * a + phase)),
        z + rz * (k * sin(a) + 0.13 * cos(phase) * v * v),
      ];
    },
    soil ? earth : kind === 'moss' ? moss : stone,
    (u, v) => 0.35 + v * (soil ? 2.6 : 3.55) + 0.51 * sin(u * PI * 4 + phase) * sin(v * PI),
  );
}
