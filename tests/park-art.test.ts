import { describe, expect, it } from 'vitest';
import { parkGeo } from '../src/rendering/ParkArt';

describe('park prop meshes', () => {
  for (const [kind, radius] of [['bench', .5], ['bandstand', 1.06], ['shed', 1.56]] as const) {
    it(`keeps the ${kind} inside its footprint with valid cached triangles`, () => {
      const mesh = parkGeo(kind);
      expect(parkGeo(kind)).toBe(mesh);
      expect(mesh.idx.length % 3).toBe(0);
      expect(mesh.idx.every(i => i < mesh.pos.length / 4)).toBe(true);
      expect(mesh.nrm.every(Number.isFinite)).toBe(true);
      expect(mesh.pos.every((p, i) => Number.isFinite(p) && (i % 2 !== 0 || Math.abs(p) <= radius))).toBe(true);
    });
  }
  it('repairs the fallen slat and the missing column', () => {
    for (const prop of ['bench', 'bandstand'] as const)
      expect(parkGeo(prop, true).idx.length).toBeLessThan(parkGeo(prop).idx.length);
  });
});
