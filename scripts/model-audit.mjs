// The shipped GLBs are indexed triangles with float positions and normals,
// plus four skin influences per vertex on characters. Read the actual data
// (including strides), so a valid JSON header cannot hide a broken mesh.
import assert from 'node:assert/strict';

export function inspectModel(name, bytes, json) {
  const bin = 28 + bytes.readUInt32LE(12);
  const check = (ok, reason) => { if (!ok) assert.fail(name + ': ' + reason); };
  check(bytes.toString('ascii', bin - 4, bin) === 'BIN\0' && bytes.readUInt32LE(bin - 8) === bytes.length - bin, 'invalid BIN chunk');
  for (const [i, v] of json.bufferViews.entries())
    check(v.buffer === 0 && (v.byteOffset ?? 0) + v.byteLength <= bytes.length - bin, 'invalid buffer view ' + i);
  const streams = json.accessors.map((a, index) => {
    const view = json.bufferViews[a.bufferView];
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    check(view && Type && n && a.count > 0 && !a.sparse, 'unsupported accessor ' + index);
    const width = Type.BYTES_PER_ELEMENT;
    const stride = (view.byteStride ?? n * width) / width;
    const length = (a.count - 1) * stride + n;
    const start = a.byteOffset ?? 0;
    const offset = bin + (view.byteOffset ?? 0) + start;
    check(stride >= n && Number.isInteger(stride) && offset % width === 0 && start + length * width <= view.byteLength, 'invalid accessor ' + index);
    const data = new Type(bytes.buffer, bytes.byteOffset + offset, length);
    const scale = a.normalized ? 1 / (2 ** (8 * width) - 1) : 1;
    return { count: a.count, components: n, get: (i, c) => data[i * stride + c] * scale };
  });

  for (const clip of json.animations ?? []) {
    for (const channel of clip.channels) {
      const sampler = clip.samplers[channel.sampler];
      const times = streams[sampler?.input], values = streams[sampler?.output];
      check(json.nodes[channel.target.node] && times && values && times.count > 0 &&
        values.count === times.count * (sampler.interpolation === 'CUBICSPLINE' ? 3 : 1), 'broken channel in ' + clip.name);
      let previous = -1;
      for (let i = 0; i < times.count; i++) {
        const time = times.get(i, 0);
        check(Number.isFinite(time) && time >= 0 && time > previous, 'invalid key time in ' + clip.name);
        previous = time;
      }
      for (let i = 0; i < values.count; i++) for (let j = 0; j < values.components; j++)
        check(Number.isFinite(values.get(i, j)), 'invalid key value in ' + clip.name);
    }
  }
  let triangles = 0, opposed = 0, weightedVertices = 0;
  for (const mesh of json.meshes) for (const p of mesh.primitives) {
    const { POSITION, NORMAL, JOINTS_0, WEIGHTS_0 } = p.attributes;
    const pos = streams[POSITION], normal = streams[NORMAL], index = streams[p.indices];
    check(pos && normal && pos.count === normal.count && index && index.count % 3 === 0 && (p.mode ?? 4) === 4, 'invalid triangle streams');
    for (let i = 0; i < index.count; i += 3) {
      const a = index.get(i, 0), b = index.get(i + 1, 0), c = index.get(i + 2, 0);
      check(Math.max(a, b, c) < pos.count, 'vertex index out of range');
      const x = pos.get(b, 0) - pos.get(a, 0), y = pos.get(b, 1) - pos.get(a, 1), z = pos.get(b, 2) - pos.get(a, 2);
      const u = pos.get(c, 0) - pos.get(a, 0), v = pos.get(c, 1) - pos.get(a, 1), w = pos.get(c, 2) - pos.get(a, 2);
      const sum = axis => normal.get(a, axis) + normal.get(b, axis) + normal.get(c, axis);
      const dot = (y*w - z*v)*sum(0) + (z*u - x*w)*sum(1) + (x*v - y*u)*sum(2);
      check(Number.isFinite(dot), 'non-finite position or normal');
      if (dot < -1e-10) opposed++;
      triangles++;
    }
    if (WEIGHTS_0 === undefined && JOINTS_0 === undefined) continue;
    const weights = streams[WEIGHTS_0], joints = streams[JOINTS_0];
    const skin = json.skins?.[json.nodes.find(n => json.meshes[n.mesh] === mesh && n.skin !== undefined)?.skin];
    check(skin && weights?.count === pos.count && joints?.count === pos.count, 'missing skin data');
    for (let i = 0; i < pos.count; i++) {
      let total = 0;
      for (let j = 0; j < 4; j++) {
        const weight = weights.get(i, j);
        check(weight >= 0 && weight <= 1 && joints.get(i, j) < skin.joints.length, 'invalid influence at vertex ' + i);
        total += weight;
      }
      check(Math.abs(total - 1) < 0.005, 'invalid weight sum at vertex ' + i);
      weightedVertices++;
    }
  }
  check(triangles > 0 && opposed < triangles / 2, 'mesh winding opposes normals');
  if (name.startsWith('keeper-')) check(opposed === 0, 'reversed Keeper face');
  const images = (json.images ?? []).map(image => image.mimeType);
  const materials = (json.materials ?? []).map(m => {
    const p = m.pbrMetallicRoughness ?? {};
    const roughness = p.roughnessFactor ?? 1, metalness = p.metallicFactor ?? 1;
    check(roughness >= 0 && roughness <= 1 && metalness >= 0 && metalness <= 1, 'invalid material ' + m.name);
    const packed = p.metallicRoughnessTexture;
    if (packed) check(images[json.textures?.[packed.index]?.source], 'missing packed texture for ' + m.name);
    return { name: m.name, roughness, metalness, packed: packed?.index };
  });
  return { name, triangles, opposed, weightedVertices, images, materials, clips: json.animations?.map(a => a.name) ?? [] };
}
