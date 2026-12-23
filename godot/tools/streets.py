"""Bake the island's roads into one picture for the ground shader. Run after atlas.ts, from the godot folder:
py -3 tools/streets.py sim/atlas.json sim/streets.json

Eight pixels a square. Red: how far the nearest road's middle is. Green: a wave along that road, for its dashes.
Blue: how far away the next road's edge is, so lines stop at a junction. Alpha: half the road's width. One unit is 4 squares."""
import base64, io, json, sys
import numpy as np
from PIL import Image

atlas = json.load(open(sys.argv[1])); lo = atlas['lo']; span = atlas['hi'] - lo; K = 8; N = span * K
near = np.full((N, N), 99.); other = np.full((N, N), 99.); wave = np.zeros((N, N)); half = np.zeros((N, N)); owner = np.full((N, N), -1)
for k, road in enumerate(atlas['streets']):
    line = np.array(road['line'], float); own = np.full((N, N), 99.); phase = np.zeros((N, N)); far = 0.
    for a, b in zip(line, line[1:]):
        v = b - a; size = np.hypot(*v)
        if size < 1e-6: continue
        x0, z0 = np.maximum(0, ((np.minimum(a, b) - 6 - lo) * K).astype(int)); x1, z1 = np.minimum(N, ((np.maximum(a, b) + 6 - lo) * K).astype(int))
        px = (np.arange(x0, x1) + .5) / K + lo - a[0]; pz = ((np.arange(z0, z1) + .5) / K + lo - a[1])[:, None]
        t = np.clip((px * v[0] + pz * v[1]) / size ** 2, 0, 1); d = np.hypot(px - t * v[0], pz - t * v[1])
        box = (slice(z0, z1), slice(x0, x1)); m = d < own[box]
        own[box] = np.where(m, d, own[box]); phase[box] = np.where(m, far + t * size, phase[box]); far += size
    edge = own - road['half']; best = near - half; m = edge < best
    other = np.where(m, np.minimum(other, best), np.minimum(other, edge))
    near = np.where(m, own, near); half = np.where(m, road['half'], half); wave = np.where(m, np.abs((phase / 2.5) % 2 - 1), wave)
half = np.where(near > 50, 1.1, half)
out = np.stack([near / 4, wave, other / 4, half / 4], -1)
buf = io.BytesIO(); Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(buf, 'PNG', optimize=True)
json.dump({'png': base64.b64encode(buf.getvalue()).decode()}, open(sys.argv[2], 'w'))
print('roads baked', len(buf.getvalue()) // 1024, 'KB')
