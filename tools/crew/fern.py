"""Fern's glasshouse. Dimensions in metres in the original mesh bind space."""

import numpy as np
from math import sin, cos, pi


def terrarium(g, stream, chunks, far):
    skin = g["skins"][0]
    nodes = [g["nodes"][i] for i in skin["joints"]]
    names = [n["name"] for n in nodes]
    # The old idle retarget lifts one boot and crosses the ankles. Use the
    # planted stance of the bind pose while retaining the upper body tracks.
    for clip in g["animations"]:
        if clip["name"] not in ("idle", "wave"):
            continue
        for c in clip["channels"]:
            node = g["nodes"][c["target"]["node"]]
            path = c["target"]["path"]
            # Reduce the exaggerated idle turn and leave clearance between
            # the waving forearm and the wider bell.
            blend = 0
            if clip["name"] == "wave" and node["name"] in ("RightArm", "RightForeArm"):
                blend = 0.43 if node["name"] == "RightForeArm" else 0.1
            if clip["name"] == "idle" and node["name"] in ("neck", "Head"):
                blend = 0.56
            if blend and path == "rotation":
                idx = clip["samplers"][c["sampler"]]["output"]
                key = stream(idx)
                rest = np.array(node.get("rotation", [0, 0, 0, 1]))
                q = (1 - blend) * key + blend * np.where((key @ rest)[:, None] < 0, -rest, rest)
                stream(idx, q / np.linalg.norm(q, axis=1, keepdims=True))
            if (node["name"] == "Hips" or node["name"].endswith(("Leg", "Foot", "ToeBase"))) and path in (
                "rotation",
                "translation",
            ):
                idx = clip["samplers"][c["sampler"]]["output"]
                stream(
                    idx,
                    [node.get(path, [0, 0, 0, 1] if path == "rotation" else [0, 0, 0])] * len(stream(idx)),
                )

    primitives = g["meshes"][0]["primitives"]
    body = primitives[0]
    a = body["attributes"]
    v = stream(a["POSITION"])
    faces = stream(body["indices"]).reshape(-1, 3)
    # Remove the opaque painted bell, including the plant outside the front.
    cut = v[:, 1] > 0.578
    # Tuck the old flared mounting plate into the new collar.
    v = v.copy()
    ring = (v[:, 1] > 0.563) & (np.abs(v[:, 0]) < 0.17)
    amount = np.clip((v[ring, 1] - 0.563) / 0.011, 0, 1)
    v[ring, 0] *= 1 - 0.82 * amount
    v[ring, 2] = -0.083 + (v[ring, 2] + 0.083) * (1 - 0.82 * amount)
    stream(a["POSITION"], v)
    for key, value in [("JOINTS_0", [names.index("Hips"), 0, 0, 0]), ("WEIGHTS_0", [1, 0, 0, 0])]:
        data = stream(a[key]).copy()
        data[ring] = value
        stream(a[key], data)
    faces = faces[~cut[faces].any(axis=1)]
    used, remap = np.unique(faces, return_inverse=True)
    for attr in a.values():
        stream(attr, stream(attr)[used])
    stream(body["indices"], remap.ravel())

    def accessor(data, kind, component=5126):
        data = np.array(data, dtype="<f4" if component == 5126 else "<u2")
        view = len(chunks)
        chunks.append(data.tobytes())
        g["bufferViews"].append({"buffer": 0})
        acc = dict(bufferView=view, componentType=component, type=kind, count=len(data))
        if kind == "VEC3":
            acc.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        g["accessors"].append(acc)
        return len(g["accessors"]) - 1

    verts = []
    colors = []
    tris = []

    def surface(rows, color, closed=True):
        start = len(verts)
        n = len(rows[0])
        for r, row in enumerate(rows):
            for i, point in enumerate(row):
                verts.append(point)
                colors.append(color)
                if r and (closed or i < n - 1):
                    k = start + (r - 1) * n + i
                    j = start + (r - 1) * n + (i + 1) % n
                    tris.extend([(k, j, k + n), (j, j + n, k + n)])

    def emit(name, alpha=1, emission=None):
        pos = np.array(verts)
        idx = np.array(tris)
        p, q, r = pos[idx].transpose(1, 0, 2)
        normals = np.zeros_like(pos)
        face = np.cross(q - p, r - p)
        for side in idx.T:
            np.add.at(normals, side, face)
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-10)
        joint = names.index("Head")
        attrs = dict(
            POSITION=accessor(pos, "VEC3"),
            NORMAL=accessor(normals, "VEC3"),
            COLOR_0=accessor(colors, "VEC3"),
            JOINTS_0=accessor([[joint, 0, 0, 0]] * len(pos), "VEC4", 5123),
            WEIGHTS_0=accessor([[1, 0, 0, 0]] * len(pos), "VEC4"),
        )
        mat = dict(
            name=name,
            doubleSided=alpha == 1,
            pbrMetallicRoughness=dict(
                baseColorFactor=[1, 1, 1, alpha],
                metallicFactor=0,
                roughnessFactor=0.12 if alpha < 1 else 0.55,
            ),
        )
        if alpha < 1:
            mat["alphaMode"] = "BLEND"
        if emission:
            mat["emissiveFactor"] = emission
        primitives.append(
            dict(
                attributes=attrs, indices=accessor(idx.ravel(), "SCALAR", 5123), material=len(g["materials"])
            )
        )
        g["materials"].append(mat)
        verts.clear()
        colors.clear()
        tris.clear()

    z = -0.083
    count = 20 if far else 44

    def lathe(profile, color):
        surface(
            [
                [(radius * sin(t), height, z + radius * cos(t)) for t in np.arange(count) * 2 * pi / count]
                for height, radius in profile
            ],
            color,
        )

    brass = (0.82, 0.44, 0.076)
    lathe(
        [
            (0.533, 0.002),
            (0.538, 0.052),
            (0.56, 0.062),
            (0.564, 0.115),
            (0.579, 0.201),
            (0.589, 0.216),
            (0.614, 0.216),
            (0.623, 0.207),
            (0.624, 0.002),
        ],
        brass,
    )
    lathe([(0.621, 0.2), (0.631, 0.193), (0.635, 0.002)], (0.055, 0.087, 0.036))
    lathe([(0.592, 0.217), (0.6, 0.217)], (0.31, 0.123, 0.025))
    # Lance-shaped leaves with a central fold and arching tips.
    for i in range(15):
        t = i * 2.4
        base = np.array([0, 0.628, z])
        out = np.array([sin(t), 0, cos(t)])
        across = np.array([cos(t), 0, -sin(t)])
        h = [0.301, 0.235, 0.193, 0.122, 0.09][i // 3]
        length = 0.076 + 0.021 * (i // 3)
        color = [(0.068, 0.33, 0.055), (0.25, 0.61, 0.061), (0.046, 0.23, 0.073), (0.46, 0.71, 0.078)][i % 4]
        rows = []
        for u in np.linspace(0, 1, 6 if far else 11):
            center = base + out * (0.012 + length * u) + [0, h * (u + 0.23 * sin(u * pi)), 0]
            width = 0.001 + 0.045 * sin(pi * u) ** 0.8
            rows.append([center + across * k * width + out * (1 - abs(k)) * width * 0.32 for k in [-1, 0, 1]])
        surface(rows, color, False)

    def oval(x, y, depth, rx, ry, rz, color):
        surface(
            [
                [
                    (x + rx * cos(a) * sin(t), y + ry * sin(a), depth + rz * cos(a) * cos(t))
                    for t in np.arange(12) * pi / 6
                ]
                for a in np.linspace(-1.56, 1.56, 7)
            ],
            color,
        )

    # Brass posts support the twin optics in the moss bed.
    for i in range(11):
        t = i * 2 * pi / 11
        oval(
            0.139 * sin(t),
            0.636,
            z + 0.139 * cos(t),
            0.049,
            0.022,
            0.044,
            (0.12, 0.29 + 0.07 * (i % 3), 0.043),
        )
    for s in [-1, 1]:
        oval(s * 0.066, 0.664, 0.046, 0.012, 0.062, 0.012, brass)
        oval(s * 0.066, 0.724, 0.05, 0.051, 0.057, 0.031, brass)
        oval(s * 0.066, 0.724, 0.059, 0.046, 0.052, 0.031, (0.007, 0.028, 0.038))
    emit("Fern garden")
    for s in [-1, 1]:
        oval(s * 0.066, 0.724, 0.088, 0.022, 0.031, 0.011, (0.035, 0.76, 0.86))
    emit("Fern eyes", emission=[0.04, 0.84, 0.96])
    profile = [(0.612, 0.205), (0.809, 0.199)] + [
        (0.809 + 0.19 * sin(t), 0.199 * cos(t)) for t in np.linspace(0.08, 1.57, 9 if far else 18)
    ]
    lathe(profile, (0.38, 0.86, 0.97))
    emit("Fern glass", 0.21)
