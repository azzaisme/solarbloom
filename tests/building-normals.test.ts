import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { GlbParser } from 'playcanvas/build/playcanvas/src/framework/parsers/glb-parser.js';
import { fixBuildingNormals } from '../src/rendering/BuildingNormals';
import { headlessApp } from './helpers';

function surface(mesh: pc.Mesh) {
  const pos: number[] = [], uv: number[] = [], normals: number[] = [], idx: number[] = [];
  mesh.getPositions(pos);
  mesh.getUvs(0, uv);
  mesh.getNormals(normals);
  mesh.getIndices(idx);
  const vertices = idx.map(i => new pc.Vec3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]));
  let opposed = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const normal = new pc.Vec3().cross(vertices[i + 1].clone().sub(vertices[i]), vertices[i + 2].clone().sub(vertices[i]));
    const sum = new pc.Vec3();
    for (let j = i; j < i + 3; j++) {
      const k = idx[j] * 3;
      sum.add(new pc.Vec3(normals[k], normals[k + 1], normals[k + 2]));
    }
    if (sum.dot(normal) < -1e-10) opposed++;
  }
  return { opposed, corners: Float32Array.from(idx.flatMap(i => [pos[3*i], pos[3*i+1], pos[3*i+2], uv[2*i], uv[2*i+1]])) };
}

it('corrects thin two-sided building surfaces while preserving every triangle, UV and vertex format', async () => {
  const { app, device, destroy } = headlessApp();
  try {
    for (const name of ['house-home', 'solar-spire']) for (const lod of ['', '.lod1']) {
      const file = `assets/raw/models/final/${name}${lod}.glb`;
      const data = readFileSync(file);
      // Substitute only the JPEG decoder, leaving the geometry parser intact.
      const image = { processAsync: (_: unknown, done: (error: null, asset: object) => void) => done(null, { resource: new pc.Texture(device) }) };
      const mesh = await new Promise<pc.Mesh>((resolve, reject) =>
        GlbParser.parse(file, '', data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), device, app.assets, { image }, [],
          (error: unknown, result: { renders: { meshes: pc.Mesh[] }[] }) => error ? reject(error) : resolve(result.renders[0].meshes[0])));
      const before = surface(mesh), vb = mesh.vertexBuffer;
      fixBuildingNormals(mesh);
      const after = surface(mesh);
      expect(before.opposed, file).toBeGreaterThan(300);
      expect(after.opposed, file).toBe(0);
      expect(Buffer.from(after.corners.buffer).equals(Buffer.from(before.corners.buffer)), file).toBe(true);
      expect(mesh.vertexBuffer.format).toBe(vb.format);
      expect(mesh.vertexBuffer.numVertices).toBeLessThan(vb.numVertices * 1.15);
      const repaired = mesh.vertexBuffer;
      fixBuildingNormals(mesh);
      expect(mesh.vertexBuffer).toBe(repaired);
    }
  } finally {
    destroy();
  }
}, 30000);
