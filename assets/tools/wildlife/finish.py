"""Run after the individual rig builders. Subdivide the clay shells and feather colour seams."""
from pathlib import Path
import json
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[2] / 'raw/models'
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def finish(path):
    data = path.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    if doc['asset'].get('extras', {}).get('softShell'):
        return
    binary = bytearray(data[end+8:])
    prim = doc['meshes'][0]['primitives'][0]
    attrs = prim['attributes']

    def read(index):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        assert 'byteStride' not in v and not a.get('normalized')
        offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(binary, TYPES[a['componentType']], count=a['count'] *
                             {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']],
                             offset=offset).reshape(a['count'], -1).copy()

    def replace(index, value):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        assert not a.get('byteOffset') and not v.get('byteStride')
        a['count'] = len(value)
        if a['type'] == 'SCALAR':
            assert value.max() < 65535
            a['componentType'] = 5123
        value = value.astype(TYPES[a['componentType']])
        for key in ['min', 'max']:
            if key in a:
                a[key] = getattr(value, key)(axis=0).tolist()
        replacements[a['bufferView']] = value.tobytes()

    raw = {k: read(i) for k, i in attrs.items()}
    # Weld vertices duplicated by the flat paint exporter, retaining UV islands.
    points = raw['POSITION']
    key = np.column_stack((points, raw['TEXCOORD_0'])) if 'TEXCOORD_0' in raw else points
    _, ids, weld, n = np.unique(key.round(6), axis=0, return_index=True,
                                return_inverse=True, return_counts=True)
    faces = weld[read(prim['indices']).reshape(-1, 3)]
    edges, inv, counts = np.unique(np.sort(faces[:, [[0,1],[1,2],[2,0]]].reshape(-1,2)),
                                  axis=0, return_inverse=True, return_counts=True)
    opp = faces[:, [2,0,1]].reshape(-1)
    a, b, c = faces.T
    d, e, f = (len(ids) + inv.reshape(-1, 3)).T
    tris = np.column_stack((a,d,f, d,b,e, f,e,c, d,e,f)).reshape(-1,3)
    u, v = edges.T
    degree = np.bincount(edges.flatten(), minlength=len(ids))[:, None]
    closed = np.ones((len(ids), 1), dtype=bool)
    closed[edges[counts != 2]] = False

    def refine(values, smooth=True):
        base = np.zeros((len(ids), values.shape[1]))
        np.add.at(base, weld, values)
        base /= n[:, None]
        mid = .5 * (base[u] + base[v])
        if smooth:
            sides = np.zeros_like(mid)
            np.add.at(sides, inv, base[opp])
            mid = np.where(counts[:, None] == 2, .75 * mid + .125 * sides, mid)
            neighbors = np.zeros_like(base)
            np.add.at(neighbors, u, base[v])
            np.add.at(neighbors, v, base[u])
            base = np.where(closed & (degree > 2), .68 * base + .32 * neighbors /
                            np.maximum(degree, 1), base)
        return np.vstack((base, mid))

    pos = refine(points)
    normals = refine(raw['NORMAL'])
    x, y, z = pos[tris].transpose(1,0,2)
    cross = unit(np.cross(y - x, z - x))
    surface = np.zeros_like(pos)
    for corner in tris.T:
        np.add.at(surface, corner, cross)
    surface = unit(surface)
    surface[(surface * normals).sum(axis=1) < 0] *= -1
    result = {'POSITION': pos, 'NORMAL': unit(.8 * surface + .2 * normals)}
    if 'TEXCOORD_0' in raw:
        result['TEXCOORD_0'] = refine(raw['TEXCOORD_0'], False)
    if 'COLOR_0' in raw:
        # Blend pigments in perceptual space. Retain opaque cores even on narrow markings.
        palette, paint = np.unique(raw['COLOR_0'], axis=0, return_inverse=True)
        assert len(palette) < 256
        pigment = refine(np.eye(len(palette))[paint], False) ** 2.3
        pigment /= pigment.sum(axis=1, keepdims=True)
        under = np.clip(.5 - result['NORMAL'][:, 1:2] * .5, 0, 1)
        color = (pigment @ np.sqrt(palette)) ** 2
        x, y, z = (pos*1000).T
        def glaze(mask, shade):
            w = np.clip(mask, 0, 1)[:, None]
            color[:] = (1-w)*color + w*np.array(shade)
        if path.stem == 'owl':
            # Cinnamon mantle, heart-shaped pale facial disc and paired breast chevrons.
            glaze((y-15)/9, [.245,.103,.047])
            glaze((z-22)/15 * (y < 110), [.86,.586,.335])
            for height,offset in [(76,19),(52,0),(37,24)]:
                d = abs(abs(x)-offset)
                glaze((1-abs(y-height-.72*d)/7)*(d < 12)*(z>36), [.432,.184,.077])
            face = ((abs(x)-25)/37)**2 + ((y-141)/40)**2
            glaze((1.2-face)*5*(z>20), [.46,.233,.113])
            glaze((1-face)*6*(z>20), [.98,.763,.506])
        elif path.stem == 'songbird':
            glaze(np.minimum((z-31)/10,(y-51-abs(x)*.32)/8)*(y < 101), [.925,.249,.031])
            glaze((1-((abs(x)-26)/13)**2-((y-96)/12)**2)*(z>34), [.993,.784,.543])
        elif path.stem == 'kingfisher':
            glaze((1-((y-98+.09*z)/10)**2-(z/26)**2)*(abs(x)>12), [.97,.317,.038])
            glaze((1-((y-87+.14*z)/6)**2-(z/30)**2)*(abs(x)>15), [.99,.887,.742])
        elif path.stem == 'magpie':
            glaze(np.minimum((z+33)/17,(126-y)/13)*(y>42)*(abs(x)<54), [.89,.828,.782])
        result['COLOR_0'] = np.clip(color * (1.04 - under * [.13,.17,.19]), 0, 1)
    # Interpolate by bone identity, never by packed influence slot.
    joints = raw['JOINTS_0']
    weights = np.zeros((len(points), int(joints.max()) + 1))
    np.add.at(weights, (np.arange(len(points))[:, None], joints), raw['WEIGHTS_0'])
    weights = refine(weights)
    bones = np.argsort(-weights, axis=1)[:, :4]
    weights = np.take_along_axis(weights, bones, axis=1)
    assert (weights.sum(axis=1) > 0).all() and bones.shape[1] == 4
    result['WEIGHTS_0'] = weights / weights.sum(axis=1, keepdims=True)
    result['JOINTS_0'] = np.where(weights > 0, bones, 0)
    replacements = {}
    for k, index in attrs.items():
        replace(index, result[k])
    replace(prim['indices'], tris.reshape(-1, 1))
    buf = bytearray()
    for i, view in enumerate(doc['bufferViews']):
        offset = view.get('byteOffset', 0)
        chunk = replacements.get(i, binary[offset:offset+view['byteLength']])
        view.update(byteOffset=len(buf), byteLength=len(chunk))
        buf.extend(chunk)
        buf.extend(bytes(-len(buf) % 4))
    doc['buffers'][0]['byteLength'] = len(buf)
    doc['asset'].setdefault('extras', {})['softShell'] = True
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(buf), len(meta),
                                 b'JSON') + meta + struct.pack('<I4s', len(buf), b'BIN') + buf)


if __name__ == '__main__':
    for group, names in [('visitors', 'fox fawn otter badger heron kingfisher songbird magpie owl squirrel hedgehog'),
                         ('fauna', 'rabbit sleeping-cat pigeon duck')]:
        for name in names.split():
            finish(ROOT / group / (name + '.glb'))
