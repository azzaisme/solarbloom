import type { Color } from 'playcanvas';

export const SKY_FACE_SIZE = 32;
const size = SKY_FACE_SIZE;

/** Signed blend from the horizon to sky (+) or ground (−). A vertical
 * gradient has only three unique faces, so all four sides share a table. */
function weights(pole: number) {
  const table = new Float64Array(size * size);
  for (let i = 0; i < table.length; i++) {
    const u = ((i % size + .5) / size) * 2 - 1;
    const v = ((Math.floor(i / size) + .5) / size) * 2 - 1;
    const up = (pole || -v) / Math.sqrt(1 + u * u + v * v);
    table[i] = up >= 0 ? up ** .6 : -((-up) ** .35);
  }
  return table;
}

const side = weights(0);
const faces = [side, side, weights(1), weights(-1), side, side];

/** Write directly into the existing linear RGBA8 cubemap face. */
export function paintSkyFace(px: Uint8Array, face: number, zenith: Color, horizon: Color, ground: Color) {
  const table = faces[face];
  for (let i = 0; i < table.length; i++) {
    const weight = table[i];
    const to = weight >= 0 ? zenith : ground;
    const scale = weight >= 0 ? 1 : .85;
    const t = Math.abs(weight);
    const j = i * 4;
    px[j] = Math.round((horizon.r + (to.r - horizon.r) * t) * scale * 255);
    px[j + 1] = Math.round((horizon.g + (to.g - horizon.g) * t) * scale * 255);
    px[j + 2] = Math.round((horizon.b + (to.b - horizon.b) * t) * scale * 255);
    px[j + 3] = 255;
  }
}
