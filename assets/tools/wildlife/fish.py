"""Build the pond fish GLBs and their swimming cycles with Python 3 + numpy.
Run from any directory with python3 assets/tools/wildlife/fish.py.
"""

from math import cos, pi, sin
import json
from pathlib import Path
import struct

import numpy as np
from enamel import BLACK, GLINT, GLOSS

MODELS = Path(__file__).resolve().parents[2] / "raw/models/visitors"
# seconds per cruise, beats, peak bend at tail, fin span, ray colour in linear RGB
SPECIES = {
    "koi": (2.8, 5, 0.57, 0.184, (0.96, 0.72, 0.34)),
    "golden-carp": (2.5, 5, 0.62, 0.18, (0.97, 0.39, 0.036)),
    "rainbow-minnow": (2.0, 7, 0.49, 0.16, (0.57, 0.77, 0.93)),
}
LENGTH = {"koi": 0.17, "golden-carp": 0.16, "rainbow-minnow": 0.10}
FLOAT, UBYTE, USHORT = 5126, 5121, 5123
DTYPE = {FLOAT: "<f4", UBYTE: "u1", USHORT: "<u2"}
NAMES = ("spine", "midbody", "tail1", "tail2", "tail3", "caudal", "finL", "finR")
# Rest pivots in body lengths. +z points towards the mouth.
Z = np.array([0.19, 0.07, -0.06, -0.19, -0.315, -0.409])


def padded(data, fill=b"\0"):
    return data + fill * (-len(data) % 4)


def chunk(kind, payload):
    return struct.pack("<I4s", len(payload), kind) + payload


def quaternion(pitch, yaw, roll):
    """Intrinsic yaw, pitch, roll in radians, stored as glTF xyzw."""
    x, y, z = pitch / 2, yaw / 2, roll / 2
    a, b, c = cos(x), cos(y), cos(z)
    i, j, k = sin(x), sin(y), sin(z)
    return [i * b * c + a * j * k, a * j * c - i * b * k, a * b * k - i * j * c, a * b * c + i * j * k]


def pose(species, clip, u):
    _, cycles, flex, _, _ = SPECIES[species]
    cruising = clip == "follow"
    minnow = species == "rainbow-minnow"
    q = u * 2 * pi
    beats = cycles if cruising else (3 if minnow else 2)
    # Minnows dart then coast. Carp use a slower, more sustained stroke.
    pulse = sin(q * (2 if minnow else 1))
    drive = (0.68 if minnow else 0.84) + (0.32 if minnow else 0.16) * pulse
    if clip == "climb":
        drive *= 0.24 + 0.76 * (1 - u)
    elif not cruising:
        drive *= 0.31 if clip == "idle" else 0.18
    # Each joint tracks an absolute tangent to a travelling wave. Difference
    # neighbouring tangents for local rotations so the chain cannot curl up.
    beat = beats * q - 0.45 * cos(q)
    previous = 0.0
    angles = []
    for j, strength in enumerate((0.054, 0.14, 0.27, 0.56, 0.92, 1.06)):
        delay = (Z[0] - Z[j]) * 6.75
        bend = drive * flex * strength * sin(beat - delay)
        if j == 5:  # flexible caudal blade follows the peduncle with a lag
            bend += drive * 0.14 * sin(beat - delay - 0.88)
        yaw = bend - previous
        previous = bend
        pitch = 0.043 * sin(q) if j == 0 else 0.0
        roll = 0.06 * sin(q + 0.45) + 0.029 * sin(beat) if j == 0 else 0.0
        angles.append(quaternion(pitch, yaw, roll))
    # Slow sculling when hovering. The leading edge pitches first and the
    # blade feathers on recovery, folding closer to the flanks at speed.
    for side in (-1, 1):
        stroke = q * (3 if minnow else 2) + side * 0.28
        scull = 0.62 if cruising else 1.0
        angles.append(
            quaternion(
                0.21 * cos(stroke),
                side * ((0.19 if cruising else 0.025) + 0.28 * scull * sin(stroke)),
                side * (0.39 * scull * cos(stroke) - 0.13),
            )
        )
    return angles


def mix(a, b, t):
    return np.array(a) + (np.array(b) - a) * t


def paint(species):
    """A tiny painted wrap. The seam runs under the belly. White margin
    lets the fins share the same draw with their own vertex colours."""
    import zlib

    u, theta = np.meshgrid(np.linspace(0, 1, 256), np.linspace(-pi, pi, 124))
    z = 0.06 + 0.44 * np.cos(pi * u)
    h = np.cos(theta)

    def blend(a, b, t):
        return mix(a, b, np.clip(t, 0, 1)[:, :, None])

    cream = (255, 237, 194)
    if species == "koi":
        rgb = blend(cream, (255, 252, 235), h + 0.64)
        mask = np.zeros_like(h)
        for x, a, w, r in (
            (0.293, 0.06, 0.101, 0.82),
            (0.132, -0.90, 0.105, 0.9),
            (0.033, 0.71, 0.111, 1.02),
            (-0.06, 0.37, 0.083, 0.88),
            (-0.234, -0.42, 0.077, 1.09),
            (-0.092, -1.5, 0.031, 0.205),
        ):
            mask = np.maximum(mask, 1 - ((z - x) / w) ** 2 - ((theta - a) / r) ** 2)
        rgb = blend(rgb, blend((223, 62, 33), (255, 121, 47), h), mask * 18)
    elif species == "golden-carp":
        rgb = blend(cream, (255, 166, 55), (h + 0.9) * 1.6)
        rgb = blend(rgb, (241, 102, 36), h**3)
        for x in (0.098, -0.034, -0.166):
            mask = 1 - ((z - x + 0.038 * h) / 0.029) ** 2 - ((h - 0.62) / 0.29) ** 2
            rgb = blend(rgb, (255, 210, 96), mask * 6)
    else:
        rgb = blend(cream, (35, 142, 187), (h + 0.57) * 3)
        rgb = blend(rgb, (37, 78, 159), h)
        rgb = blend(rgb, (253, 119, 96), (1 - (h / 0.17) ** 2) * np.clip((0.268 - z) * 18, 0, 1))
        rgb = blend(rgb, (100, 240, 222), 1 - ((h - 0.32) / 0.19) ** 2)
    rgb = np.pad(rgb, ((0, 4), (0, 0), (0, 0)), constant_values=255)
    pixels = b"".join(b"\0" + row.tobytes() for row in rgb.astype("u1"))

    def section(label, payload):
        return (
            struct.pack(">I", len(payload))
            + label
            + payload
            + struct.pack(">I", zlib.crc32(label + payload))
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + section(b"IHDR", struct.pack(">2I5B", 256, 128, 8, 2, 0, 0, 0))
        + section(b"IDAT", zlib.compress(pixels, 9))
        + section(b"IEND", b"")
    )


def sculpt(species, eyes):
    _, _, _, span, colour = SPECIES[species]
    length = LENGTH[species]
    depth = {"koi": 1, "golden-carp": 1.08, "rainbow-minnow": 0.82}[species]
    pts, normals, colours, indices, uv, bone = [], [], [], [], [], []

    def shell(fn, shade, rows=10, cols=14, body=False, joint=-1):
        for i in range(rows + 1):
            for j in range(cols + 1):
                u, a = i / rows, (2 * j / cols - 1) * pi
                pts.append(fn(u, a))
                eps = 0.0001
                v = np.clip(u, eps, 1 - eps)
                du = fn(v + eps, a) - fn(v - eps, a)
                da = fn(v, a + eps) - fn(v, a - eps)
                n = np.cross(du, da)
                normals.append(n / np.linalg.norm(n))
                colours.append(shade(u, a))
                bone.append(joint)
                uv.append(((0.5 + 255 * u) / 256, (0.5 + 123 * j / cols) / 128) if body else (0.5, 0.982))
                if i and j:
                    idx = len(pts) - 1
                    if i > 1:
                        indices.extend([idx - cols - 2, idx - 1, idx - cols - 1])
                    if i < rows:
                        indices.extend([idx - cols - 1, idx - 1, idx])

    def oval(centre, radii, tint, tilt=0, slant=0, rows=10, cols=14, joint=-1):
        def fn(u, a):
            x, y, z = np.array(radii) * [sin(u * pi) * cos(a), sin(u * pi) * sin(a), cos(u * pi)]
            y, z = cos(tilt) * y - sin(tilt) * z, sin(tilt) * y + cos(tilt) * z
            x, z = cos(slant) * x + sin(slant) * z, cos(slant) * z - sin(slant) * x
            return np.array(centre) + [x, y, z]

        shell(fn, lambda u, a: tint, rows, cols, joint=joint)

    if not eyes:

        def body(u, a):
            # Full, rounded brow leading into a much finer tail wrist.
            x = cos(pi * u)
            radius = sin(pi * u) * (0.85 + 0.47 * x + 0.13 * x * x)
            return np.array(
                [0.211 * radius * cos(a), 0.255 + 0.227 * depth * radius * sin(a), 0.06 + 0.44 * x]
            )

        # Rotate longitude so the wrap's seam is underneath.
        shell(lambda u, a: body(u, a + pi / 2), lambda u, a: (1, 1, 1), 28, 28, True)
        # Two overlapping teardrop lobes form the forked caudal fin.
        for side in (-1, 1):
            oval(
                (0, 0.257 + side * 0.059, -0.390),
                (0.024, 0.058, 0.128),
                colour,
                side * 0.67,
                rows=10,
                cols=12,
            )
            # Sculling fans attach ahead of the centre of mass.
            oval(
                (side * 0.201, 0.180, 0.068),
                (0.055, 0.023, span * 0.85),
                colour,
                -0.19,
                -side * 0.76,
                rows=10,
                cols=12,
                joint=6 if side == -1 else 7,
            )
            oval(
                (side * 0.072, 0.116, -0.049),
                (0.025, 0.044, 0.090),
                colour,
                -0.27,
                -side * 0.13,
                rows=7,
                cols=10,
            )
        oval((0, 0.255 + 0.184 * depth, 0.041), (0.026, 0.082, 0.158), colour, 0.20, rows=10, cols=12)
        # A small, dark, curved mouth follows the rounded snout.
        for i in range(7):
            s = (i - 3) / 3
            oval(
                (s * 0.027, 0.219 + 0.008 * s * s, 0.494 - 0.003 * s * s),
                (0.009, 0.004, 0.004),
                (0.20, 0.048, 0.022),
                rows=4,
                cols=6,
            )
    else:
        for side in (-1, 1):
            centre = np.array([side * 0.160, 0.298, 0.317])
            oval(centre, (0.053, 0.057, 0.052), BLACK, rows=12, cols=16)
            for v, r in [((side * 0.032, 0.031, 0.029), 0.012), ((side * 0.049, 0.004, 0.015), 0.005)]:
                oval(centre + v, (r, r, r), GLINT, rows=6, cols=8)
    pts = np.array(pts)
    u = np.interp(-pts[:, 2], -Z, np.arange(6))
    j = np.minimum(u.astype(int), 4)
    f = u - j
    joints = np.column_stack([np.where(f == 1, 0, j), np.where(f == 0, 0, j + 1), np.zeros((len(j), 2))])
    weights = np.column_stack([1 - f, f, np.zeros((len(f), 2))])
    for i, k in enumerate(bone):
        if k >= 0:
            joints[i] = [k, 0, 0, 0]
            weights[i] = [1, 0, 0, 0]
    return pts * length, normals, colours, indices, uv, joints, weights


def build(species):
    path = MODELS / (species + ".glb")
    mesh = dict(name=species, primitives=[dict(material=i) for i in (0, 1)])
    shell = dict(metallicFactor=0, roughnessFactor=0.67, baseColorTexture=dict(index=0))
    eye = dict(metallicFactor=0, roughnessFactor=GLOSS)
    materials = [
        dict(name=species, pbrMetallicRoughness=shell),
        dict(name=species + "-eyes", pbrMetallicRoughness=eye),
    ]
    gltf = dict(
        asset=dict(version="2.0"),
        scene=0,
        scenes=[dict(nodes=[8, 0])],
        meshes=[mesh],
        materials=materials,
        nodes=[],
        animations=[],
        accessors=[],
        bufferViews=[],
        textures=[dict(source=0)],
    )
    image = paint(species)
    data = bytearray(padded(image))
    gltf["images"] = [dict(bufferView=0, mimeType="image/png")]
    gltf["bufferViews"].append(dict(buffer=0, byteOffset=0, byteLength=len(image)))

    def write(values, shape, component=FLOAT, limits=False, target=None):
        array = np.asarray(values, dtype=DTYPE[component])
        assert np.isfinite(array).all()
        view = dict(buffer=0, byteOffset=len(data), byteLength=array.nbytes)
        if target:
            view["target"] = target
        data.extend(padded(array.tobytes()))
        accessor = dict(
            bufferView=len(gltf["bufferViews"]), componentType=component, count=len(array), type=shape
        )
        if limits:
            accessor.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
        gltf["bufferViews"].append(view)
        gltf["accessors"].append(accessor)
        return len(gltf["accessors"]) - 1

    duration = SPECIES[species][0]
    length = LENGTH[species]
    pivots = np.array([[0, 0.254, z] for z in Z] + [[s * 0.127, 0.208, 0.144] for s in (-1, 1)]) * length
    inverse = []
    for i, (name, centre) in enumerate(zip(NAMES, pivots)):
        parent = 0 if i >= 6 else i - 1
        t = centre if i == 0 else centre - pivots[parent]
        gltf["nodes"].append(dict(name=name, translation=t.tolist()))
        if i:
            gltf["nodes"][parent].setdefault("children", []).append(i)
        matrix = np.eye(4)
        matrix[:3, 3] = -centre
        inverse.append(matrix.T)
    gltf["nodes"] += [dict(mesh=0, skin=0, name=species)]
    gltf["skins"] = [dict(joints=list(range(8)), name="rig", inverseBindMatrices=write(inverse, "MAT4"))]

    for k, primitive in enumerate(mesh["primitives"]):
        pts, normals, colours, indices, uv, joints, weights = sculpt(species, k)
        primitive["attributes"] = dict(
            POSITION=write(pts, "VEC3", limits=True, target=34962),
            NORMAL=write(normals, "VEC3", target=34962),
            COLOR_0=write(colours, "VEC3", target=34962),
            JOINTS_0=write(joints, "VEC4", UBYTE, target=34962),
            WEIGHTS_0=write(weights, "VEC4", target=34962),
        )
        if k == 0:
            primitive["attributes"]["TEXCOORD_0"] = write(uv, "VEC2", target=34962)
        primitive["indices"] = write(indices, "SCALAR", USHORT, target=34963)

    for clip, seconds in [("idle", 2.5), ("follow", duration), ("sit", 3.0), ("climb", 1.5)]:
        n = round(seconds * (32 if clip == "follow" else 16))
        times = write(np.linspace(0, seconds, n + 1)[:, None], "SCALAR", limits=True)
        keys = np.array([pose(species, clip, i / n) for i in range(n + 1)])
        if clip != "climb":
            assert np.allclose(keys[0], keys[-1])
            keys[-1] = keys[0]
        tracks = [
            dict(input=times, output=write(keys[:, j], "VEC4"), interpolation="LINEAR") for j in range(8)
        ]
        channels = [dict(sampler=j, target=dict(node=j, path="rotation")) for j in range(8)]
        gltf["animations"].append(dict(name=clip, channels=channels, samplers=tracks))
    gltf["buffers"] = [dict(byteLength=len(data))]
    chunks = chunk(b"JSON", padded(json.dumps(gltf, separators=(",", ":")).encode(), b" ")) + chunk(
        b"BIN\0", data
    )
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, len(chunks) + 12) + chunks)


if __name__ == "__main__":
    for name in SPECIES:
        build(name)
