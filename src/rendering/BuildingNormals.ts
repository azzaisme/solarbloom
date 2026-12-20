import * as pc from 'playcanvas';

/**
 * The house and spire share vertices across thin, double-sided surfaces.
 * PlayCanvas flips lighting on the back face, so each corner needs a normal
 * in its face's hemisphere. Keep the authored tilt and split only where
 * adjoining faces require opposite signs. Called once, before instancing.
 */
export function fixBuildingNormals(mesh: pc.Mesh) {
  const vb = mesh.vertexBuffer, ib = mesh.indexBuffer[0], prim = mesh.primitive[0];
  if (mesh.skin || mesh.morph || !vb || !ib || !prim?.indexed || prim.type !== pc.PRIMITIVE_TRIANGLES ||
      prim.base || prim.baseVertex || prim.count !== ib.numIndices || ib.format !== pc.INDEXFORMAT_UINT16) return;
  const format = vb.format, elements = format.elements;
  if (!format.interleaved || elements.length !== 3 || elements.some(e => e.dataType !== pc.TYPE_FLOAT32) ||
      !elements.some(e => e.name === pc.SEMANTIC_TEXCOORD0 && e.numComponents === 2) || vb.numVertices * 2 > 65535) return;
  const position = elements.find(e => e.name === pc.SEMANTIC_POSITION && e.numComponents === 3);
  const normal = elements.find(e => e.name === pc.SEMANTIC_NORMAL && e.numComponents === 3);
  if (!position || !normal) return;

  const stride = format.size / 4, p = position.offset / 4, n = normal.offset / 4;
  const data = new Float32Array(vb.storage);
  const indices = new Uint16Array(prim.count);
  mesh.getIndices(indices);
  const sign = new Int8Array(vb.numVertices);
  const split = new Map<number, number>();
  let changed = false;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * stride + p, b = indices[i + 1] * stride + p, c = indices[i + 2] * stride + p;
    const x = data[b] - data[a], y = data[b + 1] - data[a + 1], z = data[b + 2] - data[a + 2];
    const u = data[c] - data[a], v = data[c + 1] - data[a + 1], w = data[c + 2] - data[a + 2];
    const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
    for (let j = i; j < i + 3; j++) {
      const id = indices[j], k = id * stride + n;
      const direction = nx * data[k] + ny * data[k + 1] + nz * data[k + 2] < 0 ? -1 : 1;
      if (direction < 0) changed = true;
      if (!sign[id]) sign[id] = direction;
      else if (sign[id] !== direction) {
        if (!split.has(id)) split.set(id, vb.numVertices + split.size);
        indices[j] = split.get(id)!;
      }
    }
  }
  if (!changed) return;
  const out = new Float32Array((vb.numVertices + split.size) * stride);
  out.set(data);
  for (const [id, copy] of split) out.copyWithin(copy * stride, id * stride, (id + 1) * stride);
  for (let id = 0; id < sign.length; id++) {
    const flip = sign[id] < 0 ? id : split.get(id);
    if (flip === undefined) continue;
    const k = flip * stride + n;
    for (let j = k; j < k + 3; j++) out[j] = -out[j];
  }
  mesh.vertexBuffer = new pc.VertexBuffer(mesh.device, format, vb.numVertices + split.size, { data: out.buffer });
  ib.writeData(indices, indices.length);
  vb.destroy();
}
