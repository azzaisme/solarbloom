"""Rebuild Bloombot's rigid panels on the shipped 24-joint animation rig.
Run python assets/raw/bloombot/ceramic.py with NumPy. All dimensions in mm.
Only geometry and materials change. Retain the original skin and clip bytes.
"""

import json
import struct
from pathlib import Path
from math import sin, cos, pi, copysign
import numpy as np

path = Path(__file__).with_name("bloombot.glb")
raw = path.read_bytes()
length = struct.unpack_from("<I", raw, 12)[0]
g = json.loads(raw[20 : 20 + length])
blob = raw[28 + length :]
skin = g["skins"][0]
assert [g["nodes"][n]["name"] for n in skin["joints"]] == [
    "Hips",
    "Spine02",
    "Spine01",
    "Spine",
    "neck",
    "Head",
    "head_end",
    "headfront",
    *[side + part for side in ("Left", "Right") for part in ("Shoulder", "Arm", "ForeArm", "Hand")],
    *[side + part for side in ("Left", "Right") for part in ("UpLeg", "Leg", "Foot", "ToeBase")],
]
# Material slots follow the source GLB, including the separate visor and glass.
shell, champagne, gold, joint, dark, glow, bulb, leaf, fabric, canvas, glass, visor = range(12)
parts = [([], [], [], []) for _ in g["materials"]]
for i, (hexcode, metal, rough) in enumerate(
    [
        ("fff3e5", 0.035, 0.32),
        ("edc483", 0.18, 0.34),
        ("ffc755", 0.28, 0.26),
        ("62534e", 0.23, 0.39),
        ("29222a", 0.12, 0.38),
        ("24f5ff", 0, 0.24),
        ("ffbf31", 0, 0.25),
        ("82bd29", 0, 0.39),
        ("669827", 0, 0.68),
        ("c58a46", 0.03, 0.59),
    ]
):
    m = g["materials"][i]
    rgb = [(c / 255) ** 2.2 for c in bytes.fromhex(hexcode)]
    m["pbrMetallicRoughness"].update(baseColorFactor=rgb + [1], metallicFactor=metal, roughnessFactor=rough)
    if i in (glow, bulb):
        m["emissiveFactor"] = rgb
g["materials"][glass]["pbrMetallicRoughness"]["baseColorFactor"] = [0.02, 0.028, 0.038, 0.18]


def power(x, p):
    return copysign(abs(x) ** p, x)


def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def grid(mat, bone, n, rows, point, normal=None):
    """Periodic sections with averaged tangents, one rigid joint per panel."""
    pos, nrm, bones, idx = parts[mat]
    base = len(pos)
    pts = np.array([[point(2 * pi * i / n, j / rows) for i in range(n)] for j in range(rows + 1)], float)
    du = np.roll(pts, -1, axis=1) - np.roll(pts, 1, axis=1)
    dv = np.gradient(pts, axis=0)
    normals = unit(np.cross(du, dv))
    if normal:
        normals = unit(
            np.array([[normal(2 * pi * i / n, j / rows) for i in range(n)] for j in range(rows + 1)])
        )
    else:
        for j, k in [(0, 1), (-1, -2)]:
            if np.ptp(pts[j], axis=0).max() < 1e-5:
                normals[j] = unit(normals[k].mean(axis=0))
    pos.extend(pts.reshape(-1, 3) * 0.001)
    nrm.extend(normals.reshape(-1, 3))
    bones.extend([[bone, 0, 0, 0]] * (n * (rows + 1)))
    for j in range(rows):
        for i in range(n):
            a = base + j * n + i
            b = base + j * n + (i + 1) % n
            if np.linalg.norm(pts[j, i] - pts[j, (i + 1) % n]) > 1e-6:
                idx.extend([a, b, b + n])
            if np.linalg.norm(pts[j + 1, i] - pts[j + 1, (i + 1) % n]) > 1e-6:
                idx.extend([a, b + n, a + n])


def oval(m, b, c, r, p=1, n=10, h=6, rot=0):
    def vector(a, t, e):
        l = (t - 0.5) * pi
        x = power(cos(a) * cos(l), e)
        y = power(sin(a) * cos(l), e)
        z = power(sin(l), e)
        return np.array([x, y, z])

    def turn(v):
        x, y, z = v
        return [x * cos(rot) - y * sin(rot), y * cos(rot) + x * sin(rot), z]

    grid(
        m,
        b,
        n,
        h,
        lambda a, t: np.add(c, turn(vector(a, t, p) * r)),
        lambda a, t: turn(vector(a, t, 2 - p) / r),
    )


def ring(m, b, c, r, w, axis=2, n=20, p=1):
    def pt(a, t):
        v = t * 2 * pi
        x = (r[0] + w * cos(v)) * power(cos(a), p)
        y = (r[1] + w * cos(v)) * power(sin(a), p)
        z = w * sin(v)
        return np.add(c, [(z, x, y), (y, z, x), (x, y, z)][axis])

    grid(m, b, n, 6, pt, lambda a, t: np.subtract(pt(a, t), pt(a, t + 0.5)))


def rod(m, b, start, end, r, n=8):
    d = np.subtract(end, start)
    u = unit(np.cross(d, [0, 0, 1] if abs(unit(d)[2]) < 0.9 else [0, 1, 0]))
    v = np.cross(unit(d), u)
    grid(m, b, n, 1, lambda a, t: start + t * d + r * (cos(a) * u + sin(a) * v))


# Helmet, equatorial seal, headset drivers and striped aerial.
oval(shell, 5, (0, 598, 15), (207, 158, 169), 0.84, 36, 20)
ring(gold, 5, (0, 586, 15), (169, 207), 4, 1, 40, 0.84)
for s in (-1, 1):
    for m, x, r, d in [
        (joint, 189, 64, 18),
        (gold, 201, 61, 16),
        (champagne, 211, 52, 10),
        (dark, 217, 44, 8),
    ]:
        oval(m, 5, (s * (x + 13), 585, 20), (d, r, r), 0.81, 16, 8)
    ring(glow, 5, (s * 238, 585, 20), (28, 28), 4, 0)
oval(dark, 5, (0, 753, 7), (34, 16, 32))
oval(gold, 5, (0, 753, 7), (48, 9, 42))
for j in range(6):
    rod(joint if j % 2 == 0 else champagne, 5, (0, 753 + j * 18, 7), (0, 771 + j * 18, 7), 11 - j * 0.6, 12)
oval(bulb, 5, (0, 871, 7), (21, 21, 21), 1, 18, 12)
oval(joint, 5, (0, 714, 143), (14, 11, 9))
for x in (-24, 0, 24):
    oval(joint, 5, (x, 541, -141), (6, 17, 9), 0.68, 10, 6)


# Curved superellipse display and rolled bezel. Both display layers share topology.
def screen(a, t, z):
    x = t * power(cos(a), 0.73)
    y = t * power(sin(a), 0.73)
    return (151 * x, 596 + 99 * y, z - 33 * x * x - 23 * y * y)


# Recessed ceramic surround bridges the display and helmet at every tilt.
grid(shell, 5, 36, 3, lambda a, t: screen(a, 1.16 - 0.085 * t, 143 + 62 * t))
for m, z in [(glass, 210), (visor, 208)]:
    grid(m, 5, 36, 6, lambda a, t: screen(a, 1 - t, z))


def bezel(a, t):
    u = t * 2 * pi
    x, y, z = screen(a, 1.052 + 0.074 * cos(u), 206)
    return x, y, z + 12 * sin(u)


grid(gold, 5, 36, 8, bezel, lambda a, t: np.subtract(bezel(a, t), bezel(a, t + 0.5)))

# Curled, tapered leaves with a raised centre rib.
for s in (-1, 1):

    def blade(a, t):
        w = sin(pi * t) ** 0.8
        return (
            s * (59 + 182 * t - 27 * w * cos(a)),
            732 + 113 * t + 42 * w * cos(a),
            25 + 29 * w + s * 5 * t + s * 18 * w * sin(a),
        )

    grid(leaf, 5, 12, 12, blade)
    for j in range(8):

        def rib(t):
            return np.add(blade(s * pi / 2, t), (0, 0, 1.1))

        rod(fabric, 5, rib(j * 0.11), rib((j + 1) * 0.11), 2.6 - j * 0.22, 6)
        if j in (2, 4):
            for sign in (-1, 1):

                def vein(f):
                    return np.add(blade(s * pi / 2 + sign * 0.9 * f, (j + 1.7 * f) * 0.11), (0, 0, 1.1))

                for k in range(3):
                    rod(fabric, 5, vein(k / 3), vein((k + 1) / 3), 1.65 - 0.24 * k, 5)
    rod(fabric, 5, (s * 48, 716, 25), (s * 76, 747, 34), 8)

# Ceramic breastplate, brass belly and five illuminated speaker bars.
oval(joint, 4, (0, 443, 19), (61, 42, 61))
oval(gold, 1, (0, 308, 20), (119, 70, 101), 0.86, 24, 14)
oval(shell, 1, (0, 361, 19), (124, 88, 108), 0.93, 20, 12)
oval(gold, 1, (0, 354, 117), (57, 57, 20), 0.85, 20, 10)
oval(dark, 1, (0, 354, 132), (46, 46, 11), 0.83, 24, 10)
ring(champagne, 1, (0, 354, 132), (46, 46), 2.8, 2, 24)
for i in range(-2, 3):
    oval(glow, 1, (i * 14, 354, 143 - abs(i) * 1.8), (3.8, 33 - 11 * abs(i), 3.5), 0.65, 8, 6)
oval(joint, 0, (0, 264, 29), (92, 33, 69))
# Canvas satchel, flap, sprout applique, bedroll with stitched leather ties.
oval(canvas, 1, (0, 324, -120), (119, 95, 65), 0.38, 20, 12)
oval(champagne, 1, (0, 341, -178), (106, 62, 14), 0.4, 20, 10)
oval(shell, 1, (0, 346, -186), (100, 54, 10), 0.42, 20, 12)
for s in (-1, 1):
    oval(leaf, 1, (s * 20, 344, -197), (12, 24, 5), 0.95, 12, 8, -s * 0.83)
    oval(canvas, 1, (s * 113, 311, -122), (18, 54, 42), 0.51)
    oval(canvas, 1, (s * 95, 393, -30), (12, 42, 74), 0.65)
oval(fabric, 1, (0, 431, -125), (129, 39, 39), 0.54, 20, 10)
for s in (-1, 1):
    oval(canvas, 1, (s * 73, 431, -125), (8, 41, 41), 0.55, 16, 8)
    for k in range(22):

        def spiral(j):
            angle = j * 0.47
            radius = 3 + j * 1.2
            return (s * (130 - 0.18 * j), 431 + radius * cos(angle), -125 + radius * sin(angle))

        rod(leaf, 1, spiral(k), spiral(k + 1), 2.4, 5)
oval(fabric, 1, (0, 363, -197), (12, 23, 5))
rod(fabric, 1, (0, 317, -197), (0, 351, -197), 3)

for s, arm, leg in [(1, 9, 16), (-1, 13, 20)]:
    fore, hand = arm + 1, arm + 2
    oval(joint, arm, (s * 139, 401, 23), (61, 39, 40), 0.84)
    oval(champagne, arm, (s * 119, 405, 22), (19, 46, 46))
    oval(joint, fore, (s * 186, 393, 27), (37, 39, 39))
    oval(shell, fore, (s * 230, 395, 28), (55, 51, 51), 0.64, 16, 8)
    oval(gold, fore, (s * 264, 396, 29), (14, 54, 54), 0.55, 16, 8)
    oval(joint, hand, (s * 306, 396, 30), (44, 36, 48), 0.82, 16, 8)
    for j in (-1, 0, 1):
        oval(joint, hand, (s * (350 - 6 * abs(j)), 384, 30 + 34 * j), (31, 22, 16), 0.84, 10, 6)
        oval(champagne, hand, (s * (369 - 6 * abs(j)), 375, 30 + 34 * j), (14, 14, 15))
    oval(joint, hand, (s * 310, 374, 81), (25, 26, 22))
    oval(dark, hand, (s * 310, 363, 30), (32, 9, 32))
    ring(glow, hand, (s * 310, 354, 30), (21, 21), 4, 1, 16)
    # Swivelling thighs, ceramic gaiters and rounded shoes.
    oval(joint, leg, (s * 56, 211, 43), (43, 76, 42), 0.83, 16, 8)
    oval(shell, leg + 1, (s * 69, 101, 46), (61, 62, 66), 0.46, 20, 12)
    oval(shell, leg + 2, (s * 72, 54, 51), (63, 37, 85), 0.58, 20, 10)
    oval(gold, leg + 2, (s * 72, 38, 108), (58, 36, 45), 0.83, 16, 8)
    oval(gold, leg + 2, (s * 72, 22, 54), (68, 14, 94), 0.55, 16, 8)
    oval(joint, leg + 2, (s * 72, 11, 54), (67, 11, 94), 0.58, 16, 8)
    ring(glow, leg + 2, (s * 72, 1, 71), (33, 33), 3, 1, 16)

views = g["bufferViews"]
chunks = [blob[v["byteOffset"] : v["byteOffset"] + v["byteLength"]] for v in views]


def write(i, values):
    a = g["accessors"][i]
    arr = np.array(values, dtype={5126: "<f4", 5121: "u1", 5123: "<u2", 5125: "<u4"}[a["componentType"]])
    assert np.isfinite(arr).all()
    a["count"] = len(arr)
    if "min" in a:
        a["min"] = arr.min(0).tolist()
        a["max"] = arr.max(0).tolist()
    chunks[a["bufferView"]] = arr.tobytes()


for mesh in g["meshes"]:
    for prim in mesh["primitives"]:
        pos, nrm, bones, idx = parts[prim["material"]]
        a = prim["attributes"]
        assert max(idx) < len(pos) < 65536
        write(a["POSITION"], pos)
        write(a["NORMAL"], nrm)
        write(a["JOINTS_0"], bones)
        write(a["WEIGHTS_0"], [[1, 0, 0, 0]] * len(pos))
        if "TEXCOORD_0" in a:
            write(a["TEXCOORD_0"], [[0.5 + x / 0.307, 0.5 - (y - 0.596) / 0.202] for x, y, z in pos])
        write(prim["indices"], idx)
output = bytearray()
for v, chunk in zip(views, chunks):
    v.update(byteOffset=len(output), byteLength=len(chunk))
    output.extend(chunk)
    output.extend(bytes(-len(output) % 4))
g["buffers"][0]["byteLength"] = len(output)
header = json.dumps(g, separators=(",", ":")).encode()
header += b" " * (-len(header) % 4)
path.write_bytes(
    struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(output), len(header), b"JSON")
    + header
    + struct.pack("<I4s", len(output), b"BIN\0")
    + output
)
print(sum(len(part[3]) for part in parts) // 3, "triangles")
