"""Bake small animal motion directly onto glTF rigs. Requires numpy and scipy.

Run from the repository root with an unmodified copy of the original animals:
    python assets/tools/wildlife/small.py --source 68eb7f65
The frog's hopping limbs come from radicalindigo's Frog Hopping (CC BY 4.0,
https://skfb.ly/6S6uZ), as prepared in frog_hop.py. Preserve body geometry,
add eye shells and articulation, then replace the animation data.
"""

import argparse, subprocess
from math import sin, cos, pi
import json, struct
import numpy as np
from enamel import BLACK, GLINT, GLOSS
from scipy.spatial.transform import Rotation as R
from pathlib import Path


class Rig:
    def __init__(self, b):
        self.g = g = json.loads(b[20 : 20 + int.from_bytes(b[12:16], "little")])
        self.bin = b[28 + int.from_bytes(b[12:16], "little") :]
        self.nodes = g["nodes"]
        self.names = {n["name"]: i for i, n in enumerate(self.nodes)}
        self.skin = g["skins"][0]
        self.parents = {i: k for k, n in enumerate(self.nodes) for i in n.get("children", [])}
        self.joints = self.skin["joints"]
        self.prims = [p["attributes"] for p in g["meshes"][0]["primitives"]]
        self.bind = dict(
            zip(
                self.joints,
                np.linalg.inv(
                    self.read(self.skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
                ),
            )
        )
        self.pos = np.vstack([self.read(p["POSITION"]) for p in self.prims])
        self.lo = self.pos.min(0)
        self.size = self.pos.max(0) - self.lo

    def read(self, i):
        a = self.g["accessors"][i]
        v = self.g["bufferViews"][a["bufferView"]]
        return np.frombuffer(
            self.bin,
            offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
            count=a["count"] * {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]],
            dtype={5126: "<f4", 5121: "u1", 5123: "<u2"}[a["componentType"]],
        ).reshape(a["count"], -1)

    def add_joint(self, name, parent, pivot, mask):
        par = self.names[parent]
        idx = len(self.nodes)
        world = np.eye(4)
        world[:3, 3] = self.lo + self.size * pivot
        rel = np.linalg.inv(self.bind[par]) @ world
        self.bind[idx] = world
        self.names[name] = idx
        self.nodes.append(
            dict(
                name=name,
                translation=rel[:3, 3].tolist(),
                rotation=R.from_matrix(rel[:3, :3]).as_quat().tolist(),
            )
        )
        self.parents[idx] = par
        self.nodes[par].setdefault("children", []).append(idx)
        joint = len(self.joints)
        self.joints.append(idx)
        start = 0
        for a in self.prims:
            j = self.read(a["JOINTS_0"])
            w = self.read(a["WEIGHTS_0"])
            v = mask[start : start + len(j), None]
            start += len(j)
            weights = np.column_stack((w * (1 - v), v))
            order = np.argsort(-weights, axis=1)[:, :4]
            jw = np.take_along_axis(weights, order, axis=1)
            self.replace(
                a["JOINTS_0"],
                np.take_along_axis(
                    np.column_stack((j, np.full(len(j), joint, dtype=j.dtype))), order, axis=1
                ),
            )
            self.replace(a["WEIGHTS_0"], (jw / jw.sum(1, keepdims=True)).astype("<f4"))

    def replace(self, idx, values):
        a = self.g["accessors"][idx]
        v = self.g["bufferViews"][a["bufferView"]]
        start = v.get("byteOffset", 0)
        assert v["byteLength"] == values.nbytes and "byteStride" not in v
        self.bin = self.bin[:start] + values.tobytes() + self.bin[start + values.nbytes :]

    def append(self, data, kind):
        vs = self.g["bufferViews"]
        ac = self.g["accessors"]
        a = np.array(data, dtype="<f4")
        assert np.isfinite(a).all()
        ac.append(dict(bufferView=len(vs), componentType=5126, type=kind, count=len(a)))
        if kind == "SCALAR":
            ac[-1].update(min=[0.0], max=[float(a[-1])])
        vs.append(dict(buffer=0, byteOffset=len(self.bin), byteLength=a.nbytes))
        self.bin += a.tobytes()
        return len(ac) - 1

    def reset(self):
        split = self.skin["inverseBindMatrices"]
        cut = self.g["accessors"][split]["bufferView"]
        self.bin = self.bin[: self.g["bufferViews"][cut]["byteOffset"]]
        self.g["bufferViews"] = self.g["bufferViews"][:cut]
        self.g["accessors"] = self.g["accessors"][:split]
        self.skin["inverseBindMatrices"] = self.append(
            [np.linalg.inv(self.bind[i]).T for i in self.joints], "MAT4"
        )
        self.g["animations"] = []
        self.rot = {i: R.from_quat(self.nodes[i].get("rotation", [0, 0, 0, 1])) for i in self.joints}
        self.space = {i: R.from_matrix(self.bind[i][:3, :3]) for i in self.joints}
        self.offset = {i: np.array(self.nodes[i].get("translation", [0, 0, 0])) for i in self.joints}
        self.w = np.zeros((len(self.pos), len(self.joints)))
        joint = np.vstack([self.read(p["JOINTS_0"]) for p in self.prims])
        weight = np.vstack([self.read(p["WEIGHTS_0"]) for p in self.prims])
        np.add.at(self.w, (np.arange(len(self.pos))[:, None], joint), weight)
        self.inverses = np.linalg.inv([self.bind[i] for i in self.joints])

    def pose(self, angles, offsets=None, scale=None, lift=0):
        frame = {}
        for i in self.joints:
            name = self.nodes[i]["name"]
            q = self.rot[i]
            if name in angles:
                delta = R.from_euler("xyz", angles[name], degrees=True)
                q = q * self.space[i].inv() * delta * self.space[i]
            pos = self.offset[i]
            par = self.parents[i]
            if offsets and name in offsets:
                pos = pos + self.space.get(par, R.identity()).inv().apply(offsets[name])
            stretch = np.array(self.nodes[i].get("scale", [1, 1, 1])) * (scale or {}).get(name, 1)
            frame[i, "rotation"] = q.as_quat()
            frame[i, "translation"] = pos
            frame[i, "scale"] = stretch
        return self.ground(frame, lift)

    def ground(self, frame, lift=None):
        # Evaluate the same linear-blend skin as the game to compensate the
        # lowest supporting foot. Leave existing clearance during the frog hop.
        transforms = {}
        for i in self.joints:
            local = np.eye(4)
            local[:3, :3] = R.from_quat(frame[i, "rotation"]).as_matrix() * frame[i, "scale"]
            local[:3, 3] = frame[i, "translation"]
            transforms[i] = transforms.get(self.parents[i], np.eye(4)) @ local
        mats = np.array(list(transforms.values())) @ self.inverses
        y = np.sum((self.w @ mats[:, 1, :]) * np.column_stack((self.pos, np.ones(len(self.pos)))), axis=1)
        dy = max(0, -y.min()) if lift is None else lift - y.min()
        frame[self.joints[0], "translation"] = frame[self.joints[0], "translation"] + [0, dy, 0]
        return frame

    def clip(self, name, secs, frames):
        if name != "climb":
            frames[-1] = frames[0]
        samplers = []
        channels = []
        short = None
        timeline = self.append(np.linspace(0, secs, len(frames)), "SCALAR")
        for key in frames[0]:
            node, path = key
            data = np.array([frame[key] for frame in frames])
            if path == "rotation":
                for i in range(1, len(data)):
                    if data[i - 1] @ data[i] < 0:
                        data[i] *= -1
            if np.ptp(data, axis=0).max() < 1e-7:
                # Include reset keys when transitioning from a clip that moves this bone.
                data = data[[0, -1]]
                if not samplers or short is None:
                    short = self.append([0, secs], "SCALAR")
                input_idx = short
            else:
                input_idx = timeline
            idx = self.append(data, "VEC4" if path == "rotation" else "VEC3")
            channels.append(dict(sampler=len(samplers), target=dict(node=node, path=path)))
            samplers.append(dict(input=input_idx, output=idx))
        self.g["animations"].append(dict(name=name, channels=channels, samplers=samplers))

    def save(self, path):
        self.g["buffers"][0]["byteLength"] = len(self.bin)
        body = json.dumps(self.g, separators=(",", ":")).encode()
        body += b" " * (-len(body) % 4)
        path.write_bytes(
            struct.pack("<4sII I4s", b"glTF", 2, len(body) + 28 + len(self.bin), len(body), b"JSON")
            + body
            + struct.pack("<I4s", len(self.bin), b"BIN\0")
            + self.bin
        )


def smooth(a, b, t):
    u = np.clip((t - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def tap(t, c, w):
    return smooth(1, 0, abs(t - c) / w)


def hold(t, a, b, w=0.04):
    return smooth(a - w, a, t) - smooth(b, b + w, t)


def wave(t):
    return sin(2 * pi * t)


def reweight(r, s):
    # Geodesic auto-weighting leaks the tip of the nose into the forefeet
    # on these compact bodies. Give each eye, muzzle, and cheek a rigid
    # centre. Blend legs into the shoulders and thighs, keeping toe pads firm.
    if s not in ("squirrel", "rabbit", "hedgehog"):
        return
    for a in r.prims:
        x, y, z = ((r.read(a["POSITION"]) - r.lo) / r.size).T
        weights = np.zeros((len(x), len(r.joints)))
        right = smooth(0.455, 0.545, x)
        if s == "squirrel":
            head = smooth(0.32, 0.467, y) * smooth(0.49, 0.7, z)
            tail = smooth(0.56, 0.379, z)
            feet = smooth(0.42, 0.12, y)
            front = smooth(0.15, 0.31, y) * smooth(0.63, 0.82, z) * smooth(0.51, 0.39, y)
        elif s == "rabbit":
            head = smooth(0.315, 0.46, y) * smooth(0.405, 0.61, z)
            tail = smooth(0.215, 0.12, z) * smooth(0.056, 0.16, y)
            feet = smooth(0.36, 0.05, y)
            front = smooth(0.5, 0.625, z)
        else:
            head = smooth(0.57, 0.768, z) * smooth(0.16, 0.35, y)
            tail = np.zeros_like(x)
            feet = smooth(0.23, 0.105, y)
            front = smooth(0.39, 0.55, z)
        weights[:, 1] = (1 - feet) * (1 - front) if s == "squirrel" else 1 - feet
        for d, side in [(right, "R"), (1 - right, "L")]:
            weights[:, r.joints.index(r.names["legF" + side])] = d * front * (1 if s == "squirrel" else feet)
            weights[:, r.joints.index(r.names["legH" + side])] = d * (1 - front) * feet
        weights *= ((1 - head) * (1 - tail))[:, None]
        weights[:, 2] = head * (1 - tail)
        if s != "hedgehog":
            weights[:, 3] = tail
        order = np.argsort(-weights, axis=1)[:, :4]
        jw = np.take_along_axis(weights, order, axis=1)
        r.replace(a["JOINTS_0"], order.astype(r.read(a["JOINTS_0"]).dtype))
        r.replace(a["WEIGHTS_0"], (jw / jw.sum(1, keepdims=True)).astype("<f4"))


def add_articulation(r, s):
    x, y, z = ((r.pos - r.lo) / r.size).T
    if s == "rabbit":
        for side, d in zip("LR", [-1, 1]):
            ear = smooth(0.64, 0.78, y) * smooth(0.02, 0.11, d * (x - 0.5)) * smooth(0.81, 0.64, z)
            r.add_joint("ear" + side, "head", [0.5 + d * 0.18, 0.68, 0.57], ear)
        r.add_joint("nose", "head", [0.5, 0.48, 0.89], smooth(0.92, 0.99, z))
    if s == "hedgehog":
        r.add_joint("nose", "head", [0.5, 0.38, 0.89], smooth(0.88, 0.96, z))
    if s == "squirrel":
        # The old heat weights pulled the upper edge of the plume with the face.
        plume = smooth(0.58, 0.43, z)
        r.add_joint("fan", "tail", [0.5, 0.37, 0.32], plume * smooth(0.29, 0.53, y))
        r.add_joint("tip", "fan", [0.5, 0.68, 0.2], plume * smooth(0.54, 0.83, y))
    if s == "sleeping-cat":
        r.add_joint("earL", "head", [0.57, 0.77, 0.58], smooth(0.70, 0.9, y) * smooth(0.45, 0.56, z))
        r.add_joint("earR", "head", [0.89, 0.63, 0.58], smooth(0.82, 0.94, x) * smooth(0.51, 0.72, y))
        r.add_joint("tip", "tail", [0.32, 0.16, 0.8], smooth(0.65, 0.92, z) * smooth(0.55, 0.36, y))
        r.add_joint("ribcage", "spine", [0.37, 0.19, 0.29], smooth(0.15, 0.64, y) * smooth(0.55, 0.35, z))


def rabbit(r, t, sit):
    # An ear orients first, then the face follows. Three short sniffs and a nibble.
    k = 0.48 if sit else 1
    alert = hold(t, 0.25, 0.45, 0.037)
    dip = hold(t, 0.62, 0.84, 0.065)
    breath = wave(3 * t) + 0.23 * wave(6 * t)
    nibble = dip * wave(21 * t)
    sniff = wave(18 * t) * (hold(t, 0.04, 0.17) + dip)
    a = {
        "spine": (-1.5 * breath + 3 * dip * k, 0, 0),
        "head": (
            k * (-10 * alert + 19 * dip) + 0.93 * breath + 1.45 * nibble,
            k * (24 * alert - 13 * hold(t, 0.71, 0.88)),
            -5 * alert + 2 * sniff,
        ),
        "tail": (11 * tap(t, 0.56, 0.036), 4 * wave(2 * t), 0),
        "earL": (-16 * tap(t, 0.14, 0.044) - 6 * dip, 0, 14 * alert - 9 * tap(t, 0.497, 0.03)),
        "earR": (
            -13 * tap(t, 0.102, 0.029) + 13 * alert,
            0,
            14 * hold(t, 0.21, 0.42) - 14 * tap(t, 0.9, 0.04),
        ),
    }
    return r.pose(a, {"nose": [0, 0.0017 * sniff, 0.001 * nibble], "spine": [0, -0.004 * sit, 0]})


def squirrel(r, t, sit):
    # Paws alternate around the nut. A separate wave travels the length of the tail.
    chew = hold(t, 0.035, 0.245, 0.029) + hold(t, 0.67, 0.865, 0.06)
    lookout = hold(t, 0.335, 0.52, 0.032)
    turn = hold(t, 0.54, 0.61, 0.03)
    nibble = chew * wave(22 * t)
    k = 0.65 if sit else 1

    def flick(x):
        return (
            wave(x * 2) * 3 + 16 * tap(x, 0.304, 0.055) - 10 * tap(x, 0.377, 0.062) + 12 * tap(x, 0.7, 0.055)
        )

    a = {
        "spine": (4 * chew - 6 * lookout + 1.3 * wave(t * 3), 0, k * (turn * 4 - lookout * 3)),
        "head": (7 * chew + 3 * nibble - 9 * lookout, k * (28 * lookout - 24 * turn), 6 * lookout - 4 * turn),
        "legFL": (-13 * chew - 4 * nibble, 5 * chew, -5 * chew),
        "legFR": (-16 * chew + 3 * nibble, -4 * chew, 4 * chew),
        "tail": (k * flick(t) * 0.6, k * wave(2 * t) * 7, 0),
        "fan": (k * flick(t - 0.032), 2 * wave(t), k * flick(t - 0.037) * 0.57),
        "tip": (k * flick(t - 0.061), 0, k * flick(t - 0.066)),
    }
    return r.pose(a)


def hedgehog(r, t, sit):
    breathe = wave(3 * t)
    bury = hold(t, 0.12, 0.48, 0.085) + hold(t, 0.78, 0.9, 0.07)
    sniff = wave(20 * t) * bury
    search = wave(2 * t) * bury
    up = hold(t, 0.57, 0.66, 0.047)
    a = {
        "head": (13 * bury - 11 * up + 3 * sniff + 5 * sit, 14 * search + 18 * up, 5 * search - 6 * up),
        "spine": (2 * bury + 1.5 * breathe - 3 * up, 3 * search, 2 * search),
    }
    if sit:
        a["head"] = tuple(v * 0.65 for v in a["head"])
    return r.pose(
        a,
        {
            "nose": [0.001 * search, 0.002 * sniff, 0.0024 * sniff],
            "spine": [0, -0.004 * sit + 0.0014 * breathe, 0],
        },
    )


def shuffle(r, t):
    # Alternating contacts, with a short overlap during weight transfer.
    a = {
        "head": (5 + 2 * wave(2 * t), -4 * wave(t), 0),
        "spine": (1.6 * wave(2 * t), 4 * wave(t), 3 * wave(t)),
    }
    off = {"nose": [0, 0.001 * wave(3 * t), 0]}
    for foot, phase in zip(["FL", "HR", "FR", "HL"], [0, 0.085, 0.5, 0.585]):
        p = (t + phase) % 1
        swing = max(0, (p - 0.56) / 0.44)
        stride = 1 - 2 * p / 0.56 if not swing else -cos(swing * pi)
        a["leg" + foot] = [-23 * stride, 0, 0]
        off["leg" + foot] = [0, 0.014 * sin(swing * pi), 0.010 * stride]
    return r.pose(a, off)


def bound(r, t, kind, climb):
    # Paired hind-foot drive, tucked flight and staggered front-foot landing.
    # Climbing plays once with the root already being lifted by Visitors.
    hare = kind == "rabbit"
    hog = kind == "hedgehog"
    u = np.clip((t - 0.08) / 0.68, 0, 1) if climb else t
    f = np.clip((u - 0.18) / 0.61, 0, 1)
    flight = 4 * f * (1 - f)
    compress = tap(u, 0.099, 0.095) + tap(u, 0.88, 0.118)
    push = tap(u, 0.265, 0.172)
    reach = tap(u, 0.706, 0.23)
    collect = tap(u, 0.55, 0.25)
    pitch = -9 * push + 9 * reach + 5 * compress
    a = {
        "spine": (pitch + (0 if hare or hog else 17 * flight), 0, 1.8 * reach),
        "head": (-0.72 * pitch + 2.8 * collect, 0, 0),
    }
    off = {"spine": [0, -0.03 * r.size[1] * compress, 0]}
    for d, side in [(-1, "L"), (1, "R")]:
        paw = "legF" + side
        a[paw] = [
            (
                (16 * push - 26 * tap(u, 0.675 + 0.018 * d, 0.219) + 12 * compress)
                if hare
                else (9 * push + 33 * reach)
            ),
            0,
            3 * d * push,
        ]
        a["legH" + side] = [24 * push - 20 * tap(u, 0.723, 0.253), 0, d * 2 * push]
        off[paw] = [0, 0.009 * push - 0.012 * reach, 0.006 * reach]
        off["legH" + side] = [0, 0.007 * collect, 0.009 * reach - 0.009 * push]
        if hare:
            lag = u + d * 0.012
            a["ear" + side] = [-23 * tap(lag, 0.36, 0.3) + 14 * tap(lag, 0.851, 0.132), 0, 4 * d * flight]
    if not hog:
        a["tail"] = (9 * push - 11 * reach, 0, 0)
    if not hare and not hog:
        a["fan"] = (8 * push - 19 * collect, 0, 6 * flight)
        a["tip"] = (14 * push - 21 * reach, 0, -9 * collect)
    amp = 0.028 if climb else (0.073 if hare else 0.031)
    # Roll the body back briefly while gathering, then forward into contact.
    off["root"] = [0, 0, 0.026 * wave(u - 0.5) * (1 if hare else 0.65)]
    return r.pose(a, off, lift=amp * flight)


def nap(r, t):
    # A slower exhale and natural pause. Keep the paws and cheek on the floor.
    b = (t * 3 + 0.092 * wave(t)) % 1
    breath = hold(b, 0.37, 0.37, 0.36) if b < 0.37 else 1 - smooth(0.37, 0.94, b)
    ear = 18 * tap(t, 0.283, 0.02) - 8 * tap(t, 0.304, 0.019) + 8 * tap(t, 0.35, 0.016)
    dream = hold(t, 0.58, 0.72, 0.045)
    a = {
        "earL": (-ear, 0, ear * 0.61),
        "earR": (9 * tap(t, 0.789, 0.022), 0, -5 * tap(t, 0.789, 0.025)),
        "head": (-2.5 * dream, 2 * dream, 1.8 * dream),
        "tip": (-9 * tap(t, 0.627, 0.052) - 5 * tap(t, 0.73, 0.032), 10 * dream, 0),
    }
    return r.pose(a, scale={"ribcage": [1 + 0.035 * breath, 1 + 0.049 * breath, 1 + 0.022 * breath]})


def frog_rest(r, t, sit):
    # Short buccal pumps, two stronger calls with a soft release, and a glance.
    throat = "GothGirlHeadRibbite001_017"
    puff = hold(t, 0.27, 0.296, 0.063) + 0.83 * hold(t, 0.425, 0.448, 0.065)
    breath = wave(4 * t)
    look = hold(t, 0.61, 0.8, 0.043)
    k = 0.62 if sit else 1
    a = {
        "GothGirlHead003_016": (-5 * puff - 7 * look, k * 15 * look, 3.5 * look),
        "GothGirlSpine_07": (-1.45 * breath - 2 * look, 0, 0),
    }
    stretch = 1 + k * (0.48 * puff + 0.075 * (0.5 + 0.5 * wave(13 * t)))
    return r.pose(a, scale={throat: [stretch] * 3})


def frog_jump(r, src, t, climb):
    # Keep every FK joint and the planted feet from the source hop. Re-phase
    # its anticipation and landing so the body reads as heavy on touch-down.
    u = np.clip((t - 0.10) / 0.67, 0, 1) if climb else t
    phase = np.interp(u, [0, 0.14, 0.27, 0.478, 0.69, 0.825, 1], [0, 0.061, 0.28, 0.455, 0.675, 0.79, 1])
    frame = {}
    for key, v in src.items():
        j = phase * (len(v) - 1)
        lo = int(j)
        hi = min(lo + 1, len(v) - 1)
        a, b = v[lo], v[hi]
        if key[1] == "rotation" and a @ b < 0:
            b = -b
        q = a + (b - a) * (j - lo)
        if key[1] == "rotation":
            q = q / np.linalg.norm(q)
        frame[key] = q
    return r.ground(frame)


# Authored socket centres (mm, +Z forward), oval radii and outward angle.
# The rabbit has a slight head turn baked into its rest mesh.
SOCKETS = {
    "rabbit": ((-25, 162, 76), (38, 168, 82), (18, 20, 15), 29),
    "squirrel": ((-13.5, 95, 82), (16.5, 95, 83), (10.1, 11.7, 9.4), 29),
    "hedgehog": ((-29, 70, 63), (29, 70, 63), (11.6, 12.6, 10.8), 32),
    "frog": ((-24.4, 48.1, 32.6), (25.6, 48.1, 32.6), (12.5, 13.2, 12.3), 19),
}


def eyes(r, s):
    left, right, radii, angle = SOCKETS[s]
    head = "GothGirlHead003_016" if s == "frog" else "head"
    # Remove the two old eye shells. Indices and material slots are reused.
    eye = r.prims.pop()
    r.pos = np.vstack([r.read(a["POSITION"]) for a in r.prims])
    pr = r.g["meshes"][0]["primitives"][-1]
    old_normal = eye["NORMAL"]
    old_color = eye.get("COLOR_0", eye.get("TEXCOORD_0"))
    data = []
    indices = []
    if s in ["squirrel", "hedgehog"]:
        # Dark painted eye patches under the old shells would show through
        # blinks. Give them the same colour as the surrounding cheek.
        p = r.prims[0]
        c = r.read(p["COLOR_0"]).copy()
        xyz = r.read(p["POSITION"]) * 1000
        for centre in [left, right]:
            distance = np.linalg.norm((xyz - centre) / radii, axis=1)
            nearby = (distance < 1.45) & (c[:, 0] > 0.05)
            c[(distance < 1.35) & (c[:, 0] < 0.05)] = np.median(c[nearby], axis=0)
        r.replace(p["COLOR_0"], c.astype("<f4"))

    def lens(centre, axes, basis, joint, colour, n=20, rings=14):
        # Use the same inset enamel on every species.
        start = len(data)
        for i in range(rings + 1):
            theta = pi * i / rings
            for j in range(n):
                phi = 2 * pi * j / n
                unit = np.array([sin(theta) * cos(phi), sin(theta) * sin(phi), cos(theta)])
                v = centre + basis @ (axes * unit)
                normal = basis @ (unit / axes)
                normal /= np.linalg.norm(normal)
                c = BLACK if colour is None else colour
                data.append((v * 0.001, normal, c, [joint, 0, 0, 0], [1, 0, 0, 0]))
                if i:
                    a = start + n * (i - 1) + j
                    b = start + n * (i - 1) + (j + 1) % n
                    if i > 1:
                        indices.extend([a, a + n, b])
                    if i < rings:
                        indices.extend([b, a + n, b + n])

    for side, d, centre in [("L", -1, left), ("R", 1, right)]:
        joint = len(r.joints)
        r.add_joint("eyelid" + side, head, (np.array(centre) * 0.001 - r.lo) / r.size, np.zeros(len(r.pos)))
        basis = R.from_euler("y", d * angle, degrees=True).as_matrix()
        if s == "frog":
            lens(
                centre - basis @ [0, 0, 6.4],
                [14.2, 14.8, 12.7],
                basis,
                r.joints.index(r.names[head]),
                [0.33, 0.61, 0.075],
                28,
                18,
            )
            centre = centre - basis @ [0, 0, 2.45]
            lens(centre, radii, basis, joint, None, 36, 26)
        else:
            centre = centre - basis @ [0, 0, radii[2] * (.08 if s == "rabbit" else .14)]
            lens(centre, radii, basis, joint, None)
        for x, y, size, c in [(-0.27, 0.43, 0.205, GLINT), (0.32, -0.24, 0.092, [0.85, 0.93, 1])]:
            direction = np.array([x, y, (1 - x * x - y * y) ** 0.5])
            spot = centre + basis @ (direction * radii)
            lens(spot, np.array(radii) * size, basis, joint, c, 10, 6)
    if s == "squirrel":
        # Its original second glossy "eye" was actually the nose.
        lens(
            [1.5, 83, 106],
            [6.5, 6.8, 5.6],
            np.eye(3),
            r.joints.index(r.names[head]),
            [0.036, 0.013, 0.01],
            12,
            8,
        )
    attrs = {
        "POSITION": eye["POSITION"],
        "NORMAL": old_normal,
        "COLOR_0": old_color,
        "JOINTS_0": eye["JOINTS_0"],
        "WEIGHTS_0": eye["WEIGHTS_0"],
    }
    pr["attributes"] = attrs
    columns = list(zip(*data))
    values = columns + [indices]
    for k, idx in enumerate([*attrs.values(), pr["indices"]]):
        a = r.g["accessors"][idx]
        view = r.g["bufferViews"][a["bufferView"]]
        v = np.asarray(values[k], dtype=["<f4", "<f4", "<f4", "u1", "<f4", "<u2"][k])
        a.update(
            type=["VEC3", "VEC3", "VEC3", "VEC4", "VEC4", "SCALAR"][k],
            count=len(v),
            componentType=[5126, 5126, 5126, 5121, 5126, 5123][k],
        )
        if k == 0:
            a.update(min=v.min(0).tolist(), max=v.max(0).tolist())
        # Blender's model buffers are packed in order, with eyes immediately before the bind data.
        if k == 0:
            r.bin = r.bin[: view["byteOffset"]]
        r.bin += bytes(-len(r.bin) % 4)
        view.update(byteLength=v.nbytes, byteOffset=len(r.bin))
        r.bin += v.tobytes()
    r.bin += bytes(-len(r.bin) % 4)
    r.g["bufferViews"][r.g["accessors"][r.skin["inverseBindMatrices"]]["bufferView"]]["byteOffset"] = len(
        r.bin
    )
    r.g["materials"][pr["material"]] = {
        "name": s + "-eyes",
        "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": GLOSS},
    }


def refine_frog(r):
    """Weld across both UV and material seams before applying Loop subdivision."""
    primitives = r.g["meshes"][0]["primitives"]
    points = r.pos
    _, weld, count = np.unique(points.round(7), axis=0, return_inverse=True, return_counts=True)
    count = count[:, None]
    faces = np.vstack(
        (
            r.read(primitives[0]["indices"]),
            r.read(primitives[1]["indices"]) + len(r.read(r.prims[0]["POSITION"])),
        )
    )
    faces = weld[faces].reshape(-1, 3)
    weights = np.zeros((len(points), len(r.joints)))
    ids = np.vstack([r.read(a["JOINTS_0"]) for a in r.prims])
    np.add.at(
        weights, (np.arange(len(points))[:, None], ids), np.vstack([r.read(a["WEIGHTS_0"]) for a in r.prims])
    )
    cream = np.arange(len(points)) >= len(r.read(r.prims[0]["POSITION"]))
    cage = np.zeros((len(count), 4 + len(r.joints)))
    np.add.at(cage, weld, np.column_stack((points * 1000, cream, weights)))
    cage /= count

    for _ in range(2):
        edges, inv, n = np.unique(
            np.sort(faces[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)),
            axis=0,
            return_inverse=True,
            return_counts=True,
        )
        assert np.all(n == 2), "The whole frog skin should be watertight"
        u, v = edges.T
        mid = 0.375 * (cage[u] + cage[v])
        np.add.at(mid, inv, 0.125 * cage[faces[:, [2, 0, 1]].flatten()])
        degree = np.bincount(edges.flatten())[:, None]
        beta = np.where(degree == 3, 0.1875, 0.375 / degree)
        adj = np.zeros_like(cage)
        np.add.at(adj, u, cage[v])
        np.add.at(adj, v, cage[u])
        a, b, c = faces.T
        d, e, f = (len(cage) + inv.reshape(-1, 3)).T
        faces = np.column_stack((a, d, f, d, b, e, f, e, c, d, e, f)).reshape(-1, 3)
        cage = np.vstack((cage * (1 - degree * beta) + adj * beta, mid))

    # Round out the jowls, belly and brows, shortening the pointed muzzle.
    pos = cage[:, :3]
    x, y, z = pos.T
    mask = smooth(-30, 12, z) * smooth(0, 18, y)
    x *= 1 + 0.18 * mask
    y += smooth(-40, 0, z) * smooth(1, 28, y) * 3.2
    z -= 0.36 * np.maximum(z - 35, 0)
    h = np.abs(x - 1)
    y += 4 * np.exp(-(((h - 24) / 13) ** 2) - ((z - 31) / 13) ** 2) * smooth(22, 42, y)
    a, b, c = pos[faces].transpose(1, 0, 2)
    norm = np.zeros_like(pos)
    cross = np.cross(b - a, c - a)
    for corner in faces.T:
        np.add.at(norm, corner, cross)
    norm /= np.maximum(np.linalg.norm(norm, axis=1, keepdims=True), 1e-10)
    # Slightly plump the limbs and webbing after smoothing.
    pos += norm * (0.75 + 0.95 * mask)[:, None]
    pos[:, 1] -= pos[:, 1].min()

    def blend(a, b, mask):
        return a + mask[:, None] * (np.array(b) - a)

    colour = blend(np.array([0.118, 0.375, 0.061]), [0.409, 0.699, 0.103], smooth(8, 61, y))
    colour = blend(colour, [0.904, 0.796, 0.419], smooth(0.3, 0.68, cage[:, 3]))
    cheek = np.exp(-(((h - 25) / 5.9) ** 2) - ((y - 32) / 4.8) ** 2) * smooth(36, 47, z)
    colour = blend(colour, [0.966, 0.39, 0.178], cheek * 0.78)
    smile = np.abs(y - (26 + 0.012 * h**2))
    colour = blend(
        colour, [0.063, 0.044, 0.011], smooth(3.1, 1.0, smile) * .66 * smooth(19, 14, h) * smooth(42, 48, z)
    )
    for cx, cy, cz, radius in [(16, 42, -21, 4), (22, 32, -10, 3), (10, 48, -10, 2.6), (6, 37, 54, 1.6)]:
        dist = np.hypot(h - cx, y - cy)
        pigment = [0.038, 0.071, 0.017] if cz > 0 else [0.07, 0.256, 0.045]
        colour = blend(
            colour, pigment, smooth(radius * 1.45, radius * 0.62, dist) * smooth(10, 4, np.abs(z - cz))
        )
    weights = cage[:, 4:]
    joints = np.argsort(-weights, axis=1)[:, :4]
    weights = np.take_along_axis(weights, joints, axis=1)
    weights /= weights.sum(1, keepdims=True)
    body = [pos * 0.001, norm, colour, np.where(weights > 0, joints, 0), weights, faces.flatten()]
    eye = primitives[2]
    eyes = [r.read(i) for i in [*eye["attributes"].values(), eye["indices"]]]
    r.g["materials"] = [
        dict(name="frog-satin", pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.59)),
        r.g["materials"][2],
    ]
    r.g["asset"].setdefault("extras", {})["softShell"] = True
    primitives.clear()
    r.g["accessors"] = []
    r.g["bufferViews"] = []
    r.bin = b""
    for j, arr in enumerate([body, eyes]):
        attrs = {}
        for k, (key, value) in enumerate(
            zip(["POSITION", "NORMAL", "COLOR_0", "JOINTS_0", "WEIGHTS_0", "indices"], arr)
        ):
            dtype = ["<f4", "<f4", "<f4", "u1", "<f4", "<u2"][k]
            val = value.astype(dtype)
            index = len(r.g["accessors"])
            r.g["bufferViews"].append(
                dict(
                    buffer=0, byteOffset=len(r.bin), byteLength=val.nbytes, target=34963 if k == 5 else 34962
                )
            )
            r.bin += val.tobytes()
            r.bin += bytes(-len(r.bin) % 4)
            desc = dict(
                bufferView=index,
                componentType=[5126, 5126, 5126, 5121, 5126, 5123][k],
                type=["VEC3", "VEC3", "VEC3", "VEC4", "VEC4", "SCALAR"][k],
                count=len(val),
            )
            if k == 0:
                desc.update(min=val.min(0).tolist(), max=val.max(0).tolist())
            r.g["accessors"].append(desc)
            attrs[key] = index
        primitives.append(dict(attributes=attrs, indices=attrs.pop("indices"), material=j))
    r.prims = [primitives[0]["attributes"]]
    r.pos = body[0]
    r.skin["inverseBindMatrices"] = r.append([np.eye(4)], "MAT4")


def blink(r, frame, t, clip):
    if clip in ["idle", "sit"]:
        close = tap(t, 0.317, 0.024) + tap(t, 0.863, 0.019)
    elif clip == "climb":
        close = tap(t, 0.689, 0.066)
    else:
        close = 0.0
    for side in "LR":
        idx = r.names["eyelid" + side]
        frame[idx, "scale"] = np.array([1, 1 - 0.92 * close, 1 - 0.48 * close])
    return frame


def bake(path, source):
    s = path.stem
    r = Rig(subprocess.check_output(["git", "show", source + ":" + str(path)]))
    if s == "frog":
        jump = next(a for a in r.g["animations"] if a["name"] == "follow")
        src = {
            (c["target"]["node"], c["target"]["path"]): r.read(jump["samplers"][c["sampler"]]["output"])
            for c in jump["channels"]
        }
    reweight(r, s)
    add_articulation(r, s)
    if s in SOCKETS:
        eyes(r, s)
    if s == "frog":
        refine_frog(r)
    r.reset()
    if s == "frog":
        for side in "LR":
            idx = r.names["eyelid" + side]
            src[idx, "rotation"] = np.array([r.rot[idx].as_quat()])
            src[idx, "translation"] = np.array([r.offset[idx]])
            src[idx, "scale"] = np.ones((1, 3))
    for clip in ["idle", "follow", "sit", "climb"]:
        climb = clip == "climb"
        sit = clip == "sit"
        if s == "sleeping-cat":
            if clip != "idle":
                r.g["animations"].append(dict(r.g["animations"][0], name=clip))
                continue
            dur = 8.25
            fn = lambda t: nap(r, t)
        elif clip in ["idle", "sit"]:
            dur = {"frog": 4.65, "hedgehog": 4.2, "squirrel": 3.84, "rabbit": 4.8}[s]
            fn = lambda t: {"frog": frog_rest, "hedgehog": hedgehog, "rabbit": rabbit, "squirrel": squirrel}[
                s
            ](r, t, sit)
        else:
            dur = 1.5 if climb else {"frog": 0.65, "hedgehog": 0.42, "squirrel": 0.3, "rabbit": 0.46}[s]
            if s == "frog":
                fn = lambda t: frog_jump(r, src, t, climb)
            elif s == "hedgehog" and not climb:
                fn = lambda t: shuffle(r, t)
            else:
                fn = lambda t: bound(r, t, s, climb)
        n = max(24, round(dur * 24))
        frames = [fn(i / n) for i in range(n + 1)]
        if s in SOCKETS:
            frames = [blink(r, frame, i / n, clip) for i, frame in enumerate(frames)]
        r.clip(clip, dur, frames)
    r.save(path)
    print(path, len(r.joints), path.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True)
    args = parser.parse_args()
    for species in ["frog", "hedgehog", "rabbit", "sleeping-cat", "squirrel"]:
        base = "fauna" if species in ["rabbit", "sleeping-cat"] else "visitors"
        bake(Path("assets/raw/models") / base / (species + ".glb"), args.source)
