"""Subdivide the original Keeper and drone surfaces. Run with Python and NumPy.
Restore the original GLBs from the base revision to change the pass.
"""

from pathlib import Path
import json, struct
import numpy as np


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-12)


def rounded(file):
    raw = file.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    g = json.loads(raw[20 : 20 + size])
    blob = raw[28 + size :]
    views = g["bufferViews"]
    chunks = [blob[v["byteOffset"] : v["byteOffset"] + v["byteLength"]] for v in views]
    if g["asset"].get("extras", {}).get("rounded"):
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
        refine(g["meshes"][0]["primitives"][0])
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
