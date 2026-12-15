"""Surface tools for the Keepers. Right handed, Y up, +Z front, dimensions in mm."""

from collections import defaultdict
import json, struct
import numpy as np
from math import pi


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-10)


def spow(x, p):
    return np.sign(x) * abs(x) ** p


def frame(axis):
    y = unit(np.asarray(axis, float))
    x = unit(np.cross(y, [0, 0, 1] if abs(y[2]) < 0.95 else [0, -1, 0]))
    return np.array([x, y, np.cross(x, y)])


def rgb(hex):
    return (np.frombuffer(bytes.fromhex(hex), dtype="u1") / 255.0) ** 2.2


class Model:
    def __init__(self, file):
        self.file = file
        self.far = ".lod1" in file.name
        raw = file.read_bytes()
        size = struct.unpack_from("<I", raw, 12)[0]
        g = self.g = json.loads(raw[20 : 20 + size])
        self.blob = raw[28 + size :]
        skin = g["skins"][0]
        self.names = [g["nodes"][i]["name"] for i in skin["joints"]]
        view = g["bufferViews"][g["accessors"][skin["inverseBindMatrices"]]["bufferView"]]
        inv = (
            np.frombuffer(
                self.blob, offset=view.get("byteOffset", 0), count=16 * len(self.names), dtype="<f4"
            )
            .reshape(-1, 4, 4)
            .transpose(0, 2, 1)
        )
        self.joints = np.linalg.inv(inv)[:, :3, 3] * 1000
        self.bone = 0
        self.parts = defaultdict(list)

    def surface(self, grid, col, closed=True):
        grid = np.asarray(grid, float)
        rows, n, _ = grid.shape
        i, j = np.indices((rows - 1, n if closed else n - 1)).reshape(2, -1)
        a = i * n + j
        b = i * n + (j + 1) % n
        tri = np.vstack([np.stack(t, axis=1) for t in [(a, b, a + n), (b, b + n, a + n)]])
        v = grid.reshape(-1, 3)
        p, q, r = v[tri].transpose(1, 0, 2)
        normal = np.cross(q - p, r - p)
        normals = np.zeros_like(v)
        for k in tri.T:
            np.add.at(normals, k, unit(normal))
        normals = unit(normals)
        kind, hex = col.split(":")
        self.parts[kind].append((v, normals, tri, rgb(hex), self.bone))

    def lathe(self, c, profile, col, axis=(0, 1, 0), depth=1, power=1, n=40, flutes=None):
        n = max(8, n // 3) if self.far else n
        t = np.arange(n) * 2 * pi / n
        y, r = np.array(profile).T[:, :, None]
        radius = r * (1 if flutes is None else 1 + flutes[1] * np.cos(flutes[0] * t))
        points = np.stack(
            [
                radius * spow(np.sin(t), power),
                np.broadcast_to(y, (len(r), n)),
                radius * depth * spow(np.cos(t), power),
            ],
            axis=2,
        )
        self.surface(points @ frame(axis) + c, col)

    def egg(self, c, d, col, p=1, axis=(0, 1, 0), n=28):
        x, y, z = d
        a = np.linspace(-pi / 2 + 0.0002, pi / 2 - 0.0002, max(5, n // (5 if self.far else 2)) + 1)
        self.lathe(c, list(zip(y * spow(np.sin(a), p), x * spow(np.cos(a), p))), col, axis, z / x, p, n)

    def barrel(self, a, b, r, col, tip=None, bevel=3, n=28, depth=1, power=1):
        a = np.array(a, float)
        axis = np.asarray(b) - a
        h = np.linalg.norm(axis)
        t = r if tip is None else tip
        m = min(bevel, h * 0.45, r * 0.7, t * 0.7)
        profile = [
            (0, 0.01),
            (0, r - m),
            (0.28 * m, r - 0.28 * m),
            (m, r),
            (h - m, t),
            (h - 0.28 * m, t - 0.28 * m),
            (h, t - m),
            (h, 0.01),
        ]
        if self.far:
            profile = [profile[i] for i in [0, 2, 5, 7]]
        self.lathe(a, profile, col, axis, depth, power, n)

    def ring(self, c, r, w, col, axis=(0, 1, 0), depth=1, power=1, n=48):
        a = np.linspace(0, 2 * pi, 6 if self.far else 11)
        self.lathe(c, list(zip(w * np.sin(a), r + w * np.cos(a))), col, axis, depth, power, n)

    def tube(self, path, r, col, n=10):
        path = np.asarray(path, float)
        tangents = unit(np.gradient(path, axis=0))
        u = frame(tangents[0])[0]
        bases = []
        for y in tangents:
            u = unit(u - y * (u @ y))
            bases.append((u, np.cross(u, y)))
        a = np.arange(5 if self.far else n) * 2 * pi / (5 if self.far else n)
        self.surface(
            path[:, None, :]
            + np.asarray(r).reshape(-1, 1, 1) * (np.stack([np.sin(a), np.cos(a)], axis=1) @ np.array(bases)),
            col,
        )

    def leaf(self, a, b, width, col, bow=10, vein=None):
        u = np.linspace(0, 1, 6 if self.far else 14)[:, None]
        delta = np.subtract(b, a)
        x, _, z = frame(delta)
        w = width * (0.005 + np.sin(pi * u) ** 0.78)
        center = a + delta * u + z * bow * np.sin(pi * u)
        self.surface(
            np.stack(
                [center + w * (x * k - z * (0.36 * abs(k) + 0.16 * k * k)) for k in [-1, -0.5, 0, 0.5, 1]],
                axis=1,
            ),
            col,
            False,
        )
        if vein and not self.far:
            self.tube(center, np.linspace(1.6, 0.18, len(u)), vein, 6)

    def bake(self):
        # Sample directional visibility in the bind pose. Only geometry in the
        # same rigid assembly occludes it, so moving arms don't leave shadows.
        batches = []
        for kind, parts in self.parts.items():
            v = []
            norm = []
            idx = []
            colors = []
            bones = []
            offset = 0
            for pos, normal, faces, color, bone in parts:
                v.append(pos)
                norm.append(normal)
                idx.append(faces + offset)
                colors.append(np.tile(color, (len(pos), 1)))
                bones.extend([bone] * len(pos))
                offset += len(pos)
            batches.append(
                (kind, np.vstack(v), np.vstack(norm), np.vstack(idx), np.vstack(colors), np.array(bones))
            )
        return batches

    def save(self):
        g = self.g
        out = bytearray()
        views = []
        acc = []

        def append(raw):
            views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(raw)))
            out.extend(raw)
            out.extend(bytes(-len(out) % 4))
            return len(views) - 1

        lookup = {}

        def preserve(i):
            if i not in lookup:
                a = g["accessors"][i].copy()
                view = g["bufferViews"][a["bufferView"]]
                start = view.get("byteOffset", 0)
                a["bufferView"] = append(self.blob[start : start + view["byteLength"]])
                lookup[i] = len(acc)
                acc.append(a)
            return lookup[i]

        for skin in g["skins"]:
            skin["inverseBindMatrices"] = preserve(skin["inverseBindMatrices"])
        for clip in g["animations"]:
            for s in clip["samplers"]:
                for key in ["input", "output"]:
                    s[key] = preserve(s[key])
        for field in ["textures", "images", "samplers"]:
            g.pop(field, None)

        def add(data, typ, dtype="<f4", normalized=False, bounds=False):
            values = np.asarray(data, dtype=dtype)
            a = dict(
                type=typ,
                count=len(values),
                componentType={"<f4": 5126, "<u2": 5123, "u1": 5121, "<u4": 5125}[dtype],
                bufferView=append(values.tobytes()),
            )
            if bounds:
                a.update(min=values.min(0).tolist(), max=values.max(0).tolist())
            if normalized:
                a["normalized"] = True
            acc.append(a)
            return len(acc) - 1

        g["materials"] = []
        prim = g["meshes"][0]["primitives"] = []
        total = 0
        batches = self.bake()
        shade(batches, self.far)
        for kind, v, n, tri, col, bones in batches:
            total += len(tri)
            assert np.isfinite(v).all() and np.isfinite(n).all()
            weak = np.linalg.norm(n, axis=1) < 0.9
            n[weak] = [0, 1, 0]
            joints = np.zeros((len(v), 4), "u1")
            joints[:, 0] = bones
            weights = np.zeros_like(joints)
            weights[:, 0] = 255
            attrs = dict(
                POSITION=add(v * 0.001, "VEC3", bounds=True),
                NORMAL=add(n, "VEC3"),
                COLOR_0=add(np.clip(col, 0, 1), "VEC3"),
                JOINTS_0=add(joints, "VEC4", "u1"),
                WEIGHTS_0=add(weights, "VEC4", "u1", True),
            )
            prim.append(
                dict(
                    attributes=attrs,
                    indices=add(tri.ravel(), "SCALAR", "<u2" if len(v) < 65536 else "<u4"),
                    material=len(g["materials"]),
                )
            )
            metal, rough = {
                "gold": (0.32, 0.54),
                "glaze": (0.0, 0.77),
                "cloth": (0, 0.78),
                "leaf": (0, 0.72),
                "glass": (0, 0.13),
                "led": (0, 0.27),
                "lens": (0.12, 0.21),
                "rubber": (0.015, 0.75),
            }[kind]
            mat = dict(
                name="Fern glass" if kind == "glass" else "Keeper " + kind,
                doubleSided=kind in ["cloth", "leaf"],
                pbrMetallicRoughness=dict(metallicFactor=metal, roughnessFactor=rough),
            )
            if kind == "glass":
                mat.update(alphaMode="BLEND")
                mat["pbrMetallicRoughness"]["baseColorFactor"] = [1, 1, 1, 0.25]
            if kind == "led":
                mat["emissiveFactor"] = [0.055, 0.85, 1.0]
            g["materials"].append(mat)
        g.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(out))])
        header = json.dumps(g, separators=(",", ":")).encode()
        header += b" " * (-len(header) % 4)
        self.file.write_bytes(
            struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(out), len(header), b"JSON")
            + header
            + struct.pack("<I4s", len(out), b"BIN\0")
            + out
        )
        print(self.file.name, total, flush=True)


def shade(batches, far):
    if far:
        return
    solid = [b for b in batches if b[0] not in ["led", "glass"]]
    v, n, col, bones = [np.concatenate([b[k] for b in solid]) for k in (1, 2, 4, 5)]
    for bone in np.unique(bones):
        ids = np.flatnonzero(bones == bone)
        p = v[ids]
        a = n[ids]
        blocked = np.zeros(len(p))
        for k in range(28):
            y = (k + 0.5) / 14 - 1
            r = (1 - y * y) ** 0.5
            x, z = r * np.cos(k * 2.4), r * np.sin(k * 2.4)
            basis = frame([x, y, z])
            u, h, w = (p @ basis.T).T
            u = np.floor((u - u.min()) / 6).astype(int)
            w = np.floor((w - w.min()) / 6).astype(int)
            cell = u * (w.max() + 1) + w
            depth = np.full(cell.max() + 1, -np.inf)
            np.maximum.at(depth, cell, h)
            blocked += np.maximum(a @ basis[1], 0) * (depth[cell] - h > 5)
        col[ids] *= np.clip(1 - blocked[:, None] * 0.098, 0.32, 1)
    start = 0
    for b in solid:
        b[4][:] = col[start : start + len(b[1])]
        start += len(b[1])
