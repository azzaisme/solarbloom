"""Round Keeper and drone surfaces and bake rigid Keeper torsos. Run with Python and NumPy.
Restore the original GLBs from the base revision to change the pass.
"""

from pathlib import Path
import json, struct
import numpy as np


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-12)


def multiply(a, b):
    """Compose glTF unit quaternions in xyzw order."""
    a, b = np.broadcast_arrays(a, b)
    av, bv = a[..., :3], b[..., :3]
    xyz = a[..., 3:] * bv + b[..., 3:] * av + np.cross(av, bv)
    w = a[..., 3:] * b[..., 3:] - np.sum(av * bv, axis=-1, keepdims=True)
    return unit(np.concatenate((xyz, w), axis=-1))


def inverse(q):
    return q * [-1, -1, -1, 1]


def bind_shell(g, stream, keeper):
    """Stop automatic skinning pulling belts and chest props toward limbs.

    The bind pose has arms extended. Locate the shell from the hip sockets
    and shoulders, feathering only at the joints and along garment hems.
    """
    skin = g["skins"][0]
    names = [g["nodes"][i]["name"] for i in skin["joints"]]
    bind = np.linalg.inv(stream(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1))

    def joint(name):
        return bind[names.index(name), :3, 3]

    sockets = [joint(side + "UpLeg") for side in ("Left", "Right")]
    arms = [joint(side + "Arm") for side in ("Left", "Right")]
    # Shell seams measured on the extended-arm models, in metres. Several
    # costumes hang below the sockets or extend above the shoulder line.
    hems = {
        "atlas": 0.331,
        "fern": 0.294,
        "gable": 0.267,
        "moss": 0.268,
        "sluice": 0.299,
        "tally": 0.268,
        "tide": 0.279,
        "tock": 0.291,
        "vega": 0.265,
    }
    low = hems.get(keeper, np.mean(sockets, axis=0)[1])
    arm_y = np.mean(arms, axis=0)[1]
    high = arm_y
    if keeper == "sluice":
        # The valve sits above the arm pivots on a tall cylindrical tank.
        high = 0.79
    width = abs(arms[0][0] - arms[1][0]) / 2
    if keeper == "sluice":
        width = 0.213
    attrs = g["meshes"][0]["primitives"][0]["attributes"]
    x, y, z = stream(attrs["POSITION"]).T
    # A 25 mm transition keeps the adjoining sleeve and leg loops connected.
    # Allow room for belt pouches below the outstretched arms.
    allowance = np.clip(arm_y - y - 0.045, 0, 0.055)
    side = (width + allowance - abs(x) + 0.01) / 0.025
    bottom = (y - low + 0.025) / 0.025
    top = (high + 0.025 - y) / 0.025
    amount = np.clip(np.minimum(np.minimum(side, bottom), top), 0, 1)
    if keeper == "gable":
        # The lower ladder rails sit behind the belt and extend past the elbows.
        rail = np.minimum((-z - 0.124) / 0.025, (0.54 - y) / 0.065)
        amount = np.maximum(amount, np.clip(rail, 0, 1))
    ids = stream(attrs["JOINTS_0"]).copy()
    weights = stream(attrs["WEIGHTS_0"]).copy()
    rows = np.flatnonzero(amount > 0)
    hip = names.index("Hips")
    slot = np.argmin(np.where(ids[rows] == hip, -1.0, weights[rows]), axis=1)
    weights[rows] *= 1 - amount[rows, None]
    ids[rows, slot] = hip
    weights[rows, slot] += amount[rows]
    weights[rows] /= weights[rows].sum(axis=1, keepdims=True)
    ids[weights == 0] = 0
    stream(attrs["JOINTS_0"], ids)
    stream(attrs["WEIGHTS_0"], weights)


def rigid_torso(g, stream):
    """Bake one rigid chassis into every clip, preserving leg and chest orientation."""
    nodes = {n["name"]: i for i, n in enumerate(g["nodes"]) if "name" in n}
    spine = ["Spine02", "Spine01", "Spine"]
    legs = ["LeftUpLeg", "RightUpLeg"]
    for parent, children in [("Hips", [spine[0], *legs]), (spine[0], [spine[1]]), (spine[1], [spine[2]])]:
        assert all(nodes[c] in g["nodes"][nodes[parent]]["children"] for c in children)

    for clip in g["animations"]:
        tracks = {
            (g["nodes"][c["target"]["node"]]["name"], c["target"]["path"]): clip["samplers"][c["sampler"]]
            for c in clip["channels"]
        }
        time = tracks["Hips", "rotation"]["input"]
        keys = stream(time)

        def sample(name, path="rotation"):
            track = tracks[name, path]
            values = stream(track["output"]).astype(float)
            if len(values) == 2:
                assert np.allclose(values[0], values[1], atol=1e-5)
                return values[:1]
            assert np.array_equal(keys, stream(track["input"]))
            return values

        def write(name, path, values):
            track = tracks[name, path]
            track["input"] = time
            stream(track["output"], values)

        # Remove relative spine motion, accounting for each rig's bind axes.
        posed = rest = np.array([0.0, 0.0, 0.0, 1.0])
        for name in spine:
            posed = multiply(posed, sample(name))
            rest = multiply(rest, np.array(g["nodes"][nodes[name]].get("rotation", [0, 0, 0, 1])))
        turn = multiply(posed, inverse(rest))
        write("Hips", "rotation", multiply(sample("Hips"), turn))
        # Undo the chassis rotation in both hip sockets. This preserves foot
        # placement even when a seated Keeper leans a long way forward.
        undo = inverse(turn)
        for name in legs:
            write(name, "rotation", multiply(undo, sample(name)))
            pos = sample(name, "translation")
            axis = undo[:, :3]
            cross = 2 * np.cross(axis, pos)
            write(name, "translation", pos + undo[:, 3:] * cross + np.cross(axis, cross))
        # Keep all channels for clip blending, with constant bind transforms.
        defaults = {"rotation": [0, 0, 0, 1], "translation": [0, 0, 0], "scale": [1, 1, 1]}
        for name in spine:
            for path, default in defaults.items():
                track = tracks[name, path]
                value = g["nodes"][nodes[name]].get(path, default)
                stream(track["output"], [value] * len(stream(track["input"])))


def rounded(file):
    raw = file.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    g = json.loads(raw[20 : 20 + size])
    blob = raw[28 + size :]
    views = g["bufferViews"]
    chunks = [blob[v["byteOffset"] : v["byteOffset"] + v["byteLength"]] for v in views]
    flags = g["asset"].setdefault("extras", {})
    fern = file.name.startswith("keeper-fern.")
    if (
        (not fern or flags.get("glasshouse"))
        and flags.get("rounded")
        and ("skins" not in g or flags.get("rigidTorso"))
    ):
        return

    def stream(id, values=None):
        acc = g["accessors"][id]
        i = acc["bufferView"]
        dtype = {5126: "<f4", 5123: "<u2", 5121: "u1"}[acc["componentType"]]
        assert "byteStride" not in views[i] and not acc.get("byteOffset", 0)
        if values is None:
            return np.frombuffer(chunks[i], dtype).reshape(acc["count"], -1)
        values = np.array(values, dtype=dtype)
        assert np.isfinite(values).all()
        chunks[i] = values.tobytes()
        acc["count"] = len(values)
        if "min" in acc:
            acc.update(min=values.min(0).tolist(), max=values.max(0).tolist())

    source_indices = {}

    def refine(p):
        a = p["attributes"]
        v = stream(a["POSITION"]).astype(float)
        n = stream(a["NORMAL"])
        uv = stream(a["TEXCOORD_0"])
        # Both leaf fins reference the same index buffer.
        tri = source_indices.setdefault(p["indices"], stream(p["indices"])).astype(int).reshape(-1, 3)
        # A geometric edge may have multiple UVs. Compute the same tangent and
        # midpoint for all copies without welding the colour texture across seams.
        _, ids = np.unique(v.round(5), axis=0, return_inverse=True)
        ids = ids.reshape(-1)
        avg = np.zeros_like(v)
        np.add.at(avg, ids, n)
        smooth = unit(avg[ids])
        dot = np.sum(smooth * n, axis=1, keepdims=True)
        normals = unit(n + smooth * np.where(dot > 0.68, 2.0, 0.1))
        if ".lod1" not in file.name:
            edges, order = np.unique(
                np.sort(tri[:, [[0, 1], [1, 2], [2, 0]]], axis=2).reshape(-1, 2), axis=0, return_inverse=True
            )
            i, j = edges.T
            ab, bc, ca = (order.reshape(-1, 3) + len(v)).T
            x, y, z = tri.T
            new = np.concatenate(
                [np.stack(t, axis=1) for t in [(x, ab, ca), (ab, y, bc), (ca, bc, z), (ab, bc, ca)]]
            )
            assert new.max() < 65536
            # Project the chord onto both endpoint tangent planes. Restrict relief
            # across sharp folds, tiny fittings and long skinny triangles.
            delta = v[j] - v[i]

            def projection(k):
                return smooth[k] * np.sum(smooth[k] * delta, axis=1, keepdims=True)

            strength = np.clip(np.sum(smooth[i] * smooth[j], axis=1, keepdims=True) * 2, 0, 1)
            bend = np.clip(0.12 * (projection(j) - projection(i)) * strength, -0.003, 0.003)
            mid = (v[i] + v[j]) * 0.5 + bend
            midn = unit(normals[i] + normals[j])
            weak = np.linalg.norm(midn, axis=1) < 0.99
            midn[weak] = normals[i[weak]]
            if "JOINTS_0" in a:
                joints = stream(a["JOINTS_0"])
                weights = stream(a["WEIGHTS_0"])
                # Interpolate by joint id, since influence order varies from vertex to vertex.
                skin = np.zeros((len(v), len(g["skins"][0]["joints"])))
                np.add.at(skin, (np.arange(len(v))[:, None], joints), weights)
                mix = skin[i] + skin[j]
                bones = np.argsort(-mix, axis=1)[:, :4]
                w = np.take_along_axis(mix, bones, axis=1)
                bones[w == 0] = 0
                stream(a["JOINTS_0"], np.vstack((joints, bones)))
                stream(a["WEIGHTS_0"], np.vstack((weights, w / w.sum(axis=1, keepdims=True))))
            stream(a["POSITION"], np.vstack((v, mid)))
            stream(a["TEXCOORD_0"], np.vstack((uv, (uv[i] + uv[j]) * 0.5)))
            stream(p["indices"], new.ravel())
            normals = np.vstack((normals, midn))
        stream(a["NORMAL"], normals)

    if "skins" in g:
        if not flags.get("rounded"):
            refine(g["meshes"][0]["primitives"][0])
        if not flags.get("rigidTorso"):
            bind_shell(g, stream, file.name.split(".")[0].removeprefix("keeper-"))
            rigid_torso(g, stream)
            flags["rigidTorso"] = True
        if fern:
            from fern import terrarium

            terrarium(g, stream, chunks, ".lod1" in file.name)
            flags["glasshouse"] = True
    else:
        # Keep all role attachments and the visor UVs intact.
        for node in g["nodes"]:
            if "mesh" not in node:
                continue
            slots = {
                g["materials"][p["material"]]["name"]: p for p in g["meshes"][node["mesh"]]["primitives"]
            }
            if node["name"].startswith("leaf_"):
                refine(slots["pal_leafFin"])
            if node["name"] != "drone_body":
                continue
            for key in ["pal_shell", "pal_shellLow"]:
                refine(slots[key])
    g["asset"].setdefault("extras", {})["rounded"] = True
    out = bytearray()
    for view, chunk in zip(views, chunks):
        view.update(byteOffset=len(out), byteLength=len(chunk))
        out.extend(chunk)
        out.extend(bytes(-len(out) % 4))
    g["buffers"][0]["byteLength"] = len(out)
    header = json.dumps(g, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    file.write_bytes(
        struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(out), len(header), b"JSON")
        + header
        + struct.pack("<I4s", len(out), b"BIN\0")
        + out
    )


if __name__ == "__main__":
    for file in Path("assets/raw/models/final").glob("keeper-*.glb"):
        rounded(file)
    rounded(Path("assets/raw/drone/drone-base.glb"))
