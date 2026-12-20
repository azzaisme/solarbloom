import { Color, Vec3 } from 'playcanvas';
import { describe, expect, it } from 'vitest';
import { LOOK } from '../src/data/look';
import { DAY_LIGHT, TWILIGHT } from '../src/data/sky';
import { paintSkyFace, SKY_FACE_SIZE as N } from '../src/rendering/SkyIrradiance';

describe('environment cubemap', () => {
  it('matches the normalized WebGL directions byte for byte when repainting every face', () => {
    const px = new Uint8Array(4 * N * N);
    const expected = new Uint8Array(px.length);
    for (const env of [LOOK.env, TWILIGHT.env, DAY_LIGHT.envNightColours]) {
      const [zenith, horizon, ground] = [env.zenith, env.horizon, env.ground].map(hex => new Color().fromString(hex).linear());
      for (let face = 0; face < 6; face++) {
        paintSkyFace(px, face, zenith, horizon, ground);
        for (let i = 0; i < N * N; i++) {
          const u = 2 * (i % N + .5) / N - 1;
          const v = 2 * (Math.floor(i / N) + .5) / N - 1;
          const [x, y, z] = [[1,-v,-u], [-1,-v,u], [u,1,v], [u,-1,-v], [u,-v,1], [-u,-v,-1]][face];
          const up = new Vec3(x, y, z).normalize().y;
          const c = up >= 0 ? new Color().lerp(horizon, zenith, up ** .6)
            : new Color().lerp(horizon, ground, (-up) ** .35).mulScalar(.85);
          expected.set([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255], i * 4);
        }
        expect(px).toEqual(expected);
      }
    }
  });
});
