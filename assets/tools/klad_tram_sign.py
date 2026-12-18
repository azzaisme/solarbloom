"""
The face of the tram sign keepsake (ks-mast, model keepsake-tram-sign), painted with klad
(https://github.com/klad-app/klad) and baked into the model's own texture.

Pylon's line says the sign is meant to say Mast Row but says MAST RO, because the W fell off. So the enamel disc reads
MAST over RO, and where the W was there is only a faint clean patch, three empty bolt holes and the rust that ran
from them. The red rule under the name ends under the O.

    python assets/tools/klad_tram_sign.py ops ENAMEL GHOST LETTERS WEAR    the klad ops (JSON lines); the four layer ids
    python assets/tools/klad_tram_sign.py bake face.png                    bakes the face into both GLBs
    python assets/tools/klad_tram_sign.py view out.png [model.glb]         the sign's front face as the model shows it

`assets/tools/klad_tram_sign.sh` runs all three, then renders the model's preview with model_preview.py. The model came from Meshy with its texture cut into many small
islands, so the face cannot be painted on the texture itself: the bake goes through every triangle of the disc's two
flat faces, and gives each of its texels the colour of the painted face at that spot on the disc. Only the enamel
inside the rim is replaced (it fades into the old texture just short of the rim); the post, the base and the rim keep
Meshy's paint. Both sides of the sign read the right way round. The near model and the far one (.lod1) share the
texture.

The painting is 1024 px for the 0.52 m square around the disc, about eight times what lands on the model, so every
letter stroke is 40 px or more.
"""
import io
import json
import math
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, '..', 'raw', 'models', 'final')
NAME = 'keepsake-tram-sign'

# the painting: 1024 px across SPAN metres, the disc's centre at (CX, CY) px
PX = 1024
SPAN = 0.52  # m
TOP = 1.04  # m: the model's height at the painting's top edge
CX, CY = 512.0, 435.0  # the disc's centre (x 0, height 0.819 m)
R_KEEP = 0.186  # m: inside this the face is all new paint
R_FADE = 0.204  # m: from here out the old texture stays (the enamel ends at about 0.214, then the rim)

INK = '#26221f'
CREAM = '#efe6d0'
RED = '#b0392b'
SIZE = 215
LEFT = 221  # where ROW's R starts, so the three letters sit centred under MAST
ROW_Y = 455
GHOST = '#ece3cc'  # the W's patch: within a shade of the enamel, so it never reads as a letter
RULE_W = 350  # the red rule runs under R and O only (x 236 to 586)


def ops(enamel, ghost, letters, wear):
    rnd = random.Random(1174)
    out = []

    def stroke(layer, brush, size, color, path, opacity=1.0, pressure=None, taper=None):
        o = {'op': 'stroke', 'layer': layer, 'brush': brush, 'size': size, 'color': color, 'path': path, 'opacity': opacity}
        if pressure:
            o['pressure'] = pressure
        if taper:
            o['taper'] = taper
        out.append(o)

    def node(layer, n):
        out.append({'op': 'add', 'node': n, 'in': layer, 'frame': 0})

    def arc(r, a0, a1, n=14):
        pts = [(CX + r * math.cos(a0 + (a1 - a0) * i / n), CY + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
        return 'M' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in pts)

    # the enamel: light from the top left, so broad pale strokes up there and warmer, duller ones low on the right,
    # then the grime that gathers just inside the rim
    for i in range(7):
        r = 120 + i * 45
        stroke(enamel, 'soft', 150, '#f7f1e1', arc(r, math.radians(185 + rnd.uniform(-8, 8)), math.radians(275 + rnd.uniform(-8, 8))), 0.22, [0.3, 1, 0.4])
        stroke(enamel, 'soft', 160, '#dccfb2', arc(r, math.radians(5 + rnd.uniform(-8, 8)), math.radians(95 + rnd.uniform(-8, 8))), 0.2, [0.3, 1, 0.4])
    for a0 in (20, 110, 200, 290):
        stroke(enamel, 'soft', 70, '#c3b08a', arc(418, math.radians(a0), math.radians(a0 + 80 + rnd.uniform(-10, 10))), 0.35, [0.5, 1, 0.6])
    for _ in range(10):  # a few broad, quiet brush marks so it reads as painted, not printed
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(40, 330)
        x, y = CX + r * math.cos(a), CY + r * math.sin(a)
        d = rnd.uniform(-0.5, 0.2)
        ln = rnd.uniform(90, 170)
        stroke(enamel, 'flat-bristle', rnd.uniform(34, 52), rnd.choice(['#f4ecd9', '#e6dbc1', '#eadfc6']),
               f'M{x:.0f} {y:.0f} L{x + ln * math.cos(d):.0f} {y + ln * math.sin(d):.0f}', 0.3, [0.4, 1, 0.3])

    # where the W was: only a faint clean patch, no outline, so the lower line reads RO and not a pale ROW. The bolt
    # holes and their rust (in the wear layer) are what tell that a letter was there.
    text = {'type': 'text', 'font': 'Montserrat', 'weight': 800, 'size': SIZE, 'align': 'left', 'tracking': 6}
    node(ghost, {**text, 'id': 'ghostRow', 'text': 'ROW', 'x': LEFT, 'y': ROW_Y, 'fill': GHOST,
                 'clip': 'M566 0 L1024 0 L1024 1024 L566 1024 Z'})
    # the letters still there, and the red rule tram stops had under the name. The rule's paint went with the W's
    # plate, so it ends under the O.
    node(letters, {**text, 'id': 'mast', 'text': 'MAST', 'align': 'center', 'x': CX, 'y': 195, 'fill': INK})
    node(letters, {**text, 'id': 'ro', 'text': 'RO', 'x': LEFT, 'y': ROW_Y, 'fill': INK})
    node(letters, {'type': 'rect', 'id': 'rule', 'x': 236, 'y': 682, 'w': RULE_W, 'h': 24, 'radius': 6, 'fill': RED})

    # wear, on top. The W's three bolt holes (two at its top, one at a foot), each with rust run down from it
    for hx, hy in ((618, 520), (806, 520), (676, 640)):
        stroke(wear, 'soft', 26, '#8a4a22', f'M{hx} {hy + 4} L{hx + rnd.uniform(-5, 5):.0f} {hy + rnd.uniform(80, 125):.0f}', 0.85, [1, 0.7, 0.15])
        stroke(wear, 'soft', 44, '#9c5f33', f'M{hx - 1} {hy} L{hx + 1} {hy + 2}', 0.5)
        stroke(wear, 'ink', 26, '#2e2019', f'M{hx - 1} {hy} L{hx + 1} {hy + 1}', 1.0, taper=[0, 0])
    # (the disc's four rivets sit out by the rim, in Meshy's paint, and stay as they are)
    # chips out of the paint of the old letters, a few and of different sizes, more of them low down
    for x, y, s in ((250, 300, 26), (432, 392, 18), (560, 262, 14), (742, 380, 24), (838, 268, 16), (270, 610, 22), (392, 505, 15), (500, 598, 26), (300, 690, 14), (640, 694, 18)):
        dx, dy = rnd.uniform(-14, 14), rnd.uniform(-8, 8)
        stroke(wear, 'chalk', s, CREAM, f'M{x} {y} L{x + dx:.0f} {y + dy:.0f}', 0.95, taper=[0, 0])
    # and the letters rubbed thin here and there
    for x, y in ((300, 340), (520, 330), (760, 320), (300, 560), (470, 540)):
        stroke(wear, 'dry-brush', 40, CREAM, f'M{x - 50} {y + rnd.uniform(-12, 12):.0f} L{x + 60} {y + rnd.uniform(-12, 12):.0f}', 0.28, [0.3, 0.8, 0.2])
    return out


# ───────────── the bake ─────────────

def read_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + jl])
    bl = struct.unpack_from('<I', b, 20 + jl)[0]
    return j, bytearray(b[28 + jl:28 + jl + bl])


def write_glb(path, j, bin_):
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    bin_ = bytes(bin_) + b'\0' * (-len(bin_) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(bin_), 0x004E4942) + bin_)


def accessor(j, bin_, i):
    import numpy as np
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]
    arr = np.frombuffer(bytes(bin_), dt, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0))
    return arr.reshape(-1, n) if n > 1 else arr


def mesh(j, bin_):
    p = j['meshes'][0]['primitives'][0]
    return (accessor(j, bin_, p['attributes']['POSITION']), accessor(j, bin_, p['attributes']['TEXCOORD_0']),
            accessor(j, bin_, p['indices']).reshape(-1, 3))


def image_of(j, bin_):
    from PIL import Image
    v = j['bufferViews'][j['images'][0]['bufferView']]
    return Image.open(io.BytesIO(bytes(bin_[v['byteOffset']:v['byteOffset'] + v['byteLength']]))).convert('RGB')


def set_image(j, bin_, img):
    """Replaces the embedded texture (the last view of the buffer) with `img` as a JPEG."""
    k = j['images'][0]['bufferView']
    v = j['bufferViews'][k]
    assert all(o.get('byteOffset', 0) <= v['byteOffset'] for o in j['bufferViews']), 'the image is not the last buffer view'
    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=90, subsampling=0)
    data = buf.getvalue()
    out = bin_[:v['byteOffset']] + data
    v['byteLength'] = len(data)
    j['images'][0]['mimeType'] = 'image/jpeg'
    j['buffers'][0]['byteLength'] = len(out) + (-len(out) % 4)
    return out


def face_tris(P, I):
    """The triangles of the disc's two flat faces: (index, side) with side +1 the front (+z), -1 the back."""
    import numpy as np
    tp = P[I]
    n = np.cross(tp[:, 1] - tp[:, 0], tp[:, 2] - tp[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    c = tp.mean(1)
    out = []
    for s in (1, -1):
        m = (n[:, 2] * s > 0.7) & (c[:, 1] > 0.5) & (c[:, 1] < 1.07)
        out += [(int(t), s) for t in np.where(m)[0]]
    return out


def bary(a, b, c, xs, ys):
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-12:
        return None
    w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
    w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
    return w0, w1, 1 - w0 - w1


def bake(face_png):
    import numpy as np
    from PIL import Image
    j, bin_ = read_glb(os.path.join(MODELS, NAME + '.glb'))
    P, UV, I = mesh(j, bin_)
    tex = np.asarray(image_of(j, bin_)).astype(np.float64)
    H, W = tex.shape[:2]
    # the painting, averaged down as each texel reads it: a texel covers about K px of it
    K = 8
    face = Image.open(face_png).convert('RGB')
    small = np.asarray(face.resize((PX // K, PX // K), Image.BOX).resize((PX // 2, PX // 2), Image.BILINEAR)).astype(np.float64)
    out = tex.copy()
    done = np.zeros((H, W), bool)
    cy_m = TOP - CY / PX * SPAN
    tris = face_tris(P, I)
    for grow in (0.0, 1.2):  # first the texels inside each triangle, then a texel's margin round it for the filter
        for t, s in tris:
            uv = UV[I[t]] * (W, H)
            p = P[I[t]]
            x0, x1 = int(max(0, math.floor(uv[:, 0].min() - 2))), int(min(W - 1, math.ceil(uv[:, 0].max() + 2)))
            y0, y1 = int(max(0, math.floor(uv[:, 1].min() - 2))), int(min(H - 1, math.ceil(uv[:, 1].max() + 2)))
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            w = bary(uv[0], uv[1], uv[2], xs, ys)
            if w is None:
                continue
            # a margin of `grow` texels: the smallest weight may go below zero by grow / the triangle's height there
            area2 = abs((uv[1, 0] - uv[0, 0]) * (uv[2, 1] - uv[0, 1]) - (uv[2, 0] - uv[0, 0]) * (uv[1, 1] - uv[0, 1]))
            edge = max(np.linalg.norm(uv[1] - uv[0]), np.linalg.norm(uv[2] - uv[1]), np.linalg.norm(uv[0] - uv[2]))
            eps = grow * edge / max(area2, 1e-9)
            ins = (w[0] >= -eps) & (w[1] >= -eps) & (w[2] >= -eps)
            yi, xi = ys.astype(int), xs.astype(int)
            ins &= ~done[yi, xi] if grow else ins
            if not ins.any():
                continue
            mx = w[0] * p[0, 0] + w[1] * p[1, 0] + w[2] * p[2, 0]
            my = w[0] * p[0, 1] + w[1] * p[1, 1] + w[2] * p[2, 1]
            r = np.hypot(mx, my - cy_m)
            k = np.clip((R_FADE - r) / (R_FADE - R_KEEP), 0, 1)[..., None]
            fx = np.clip(((mx * s + SPAN / 2) / SPAN * (PX // 2)).astype(int), 0, PX // 2 - 1)
            fy = np.clip(((TOP - my) / SPAN * (PX // 2)).astype(int), 0, PX // 2 - 1)
            col = small[fy, fx] * k + tex[yi, xi] * (1 - k)
            out[yi[ins], xi[ins]] = col[ins]
            if not grow:
                done[yi[ins], xi[ins]] = True
        if not grow:
            # texels that belong to any other triangle are never touched by the margin pass
            face_set = {t for t, _ in tris}
            for t in range(len(I)):
                if t in face_set:
                    continue
                uv = UV[I[t]] * (W, H)
                x0, x1 = int(max(0, math.floor(uv[:, 0].min()))), int(min(W - 1, math.ceil(uv[:, 0].max())))
                y0, y1 = int(max(0, math.floor(uv[:, 1].min()))), int(min(H - 1, math.ceil(uv[:, 1].max())))
                xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
                w = bary(uv[0], uv[1], uv[2], xs, ys)
                if w is None:
                    continue
                ins = (w[0] >= 0) & (w[1] >= 0) & (w[2] >= 0)
                done[ys.astype(int)[ins], xs.astype(int)[ins]] = True
    img = Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))
    for name in (NAME + '.glb', NAME + '.lod1.glb'):
        path = os.path.join(MODELS, name)
        j, bin_ = read_glb(path)
        write_glb(path, j, set_image(j, bin_, img))
        print('baked', name, os.path.getsize(path), 'bytes')


def view(out_png, glb=None, side=1, R=512):
    """The disc's face as the model's triangles and texture show it, looked at square on."""
    import numpy as np
    from PIL import Image
    j, bin_ = read_glb(glb or os.path.join(MODELS, NAME + '.glb'))
    P, UV, I = mesh(j, bin_)
    tex = np.asarray(image_of(j, bin_)).astype(np.float64)
    H, W = tex.shape[:2]
    img = np.full((R, R, 3), 40.0)
    for t, s in face_tris(P, I):
        if s != side:
            continue
        p = P[I[t]]
        q = np.stack([(p[:, 0] * s + SPAN / 2) / SPAN * R, (TOP - p[:, 1]) / SPAN * R], -1)
        x0, x1 = int(max(0, math.floor(q[:, 0].min()))), int(min(R - 1, math.ceil(q[:, 0].max())))
        y0, y1 = int(max(0, math.floor(q[:, 1].min()))), int(min(R - 1, math.ceil(q[:, 1].max())))
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        w = bary(q[0], q[1], q[2], xs, ys)
        if w is None:
            continue
        ins = (w[0] >= -0.01) & (w[1] >= -0.01) & (w[2] >= -0.01)
        uv = UV[I[t]]
        u = (w[0] * uv[0, 0] + w[1] * uv[1, 0] + w[2] * uv[2, 0]) * W - 0.5
        v = (w[0] * uv[0, 1] + w[1] * uv[1, 1] + w[2] * uv[2, 1]) * H - 0.5
        u0, v0 = np.clip(np.floor(u).astype(int), 0, W - 2), np.clip(np.floor(v).astype(int), 0, H - 2)
        fu, fv = np.clip(u - u0, 0, 1)[..., None], np.clip(v - v0, 0, 1)[..., None]
        col = (tex[v0, u0] * (1 - fu) + tex[v0, u0 + 1] * fu) * (1 - fv) + (tex[v0 + 1, u0] * (1 - fu) + tex[v0 + 1, u0 + 1] * fu) * fv
        img[ys.astype(int)[ins], xs.astype(int)[ins]] = col[ins]
    Image.fromarray(img.astype(np.uint8)).save(out_png)
    print('wrote', out_png)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'ops':
        for o in ops(*sys.argv[2:6]):
            print(json.dumps(o))
    elif cmd == 'bake':
        bake(sys.argv[2])
    elif cmd == 'view':
        view(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None, int(sys.argv[4]) if len(sys.argv) > 4 else 1)
    else:
        sys.exit(__doc__)
