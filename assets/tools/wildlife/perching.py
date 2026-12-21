"""Rebind the four Tripo perching birds and add articulated flight feathers.

Run from the repository root with NumPy and SciPy. By default the original
rig_animals.py exports are loaded by Git blob ID. Pass a source directory and
a destination directory to use loose original exports instead. Coordinates in this file are millimetres, +Z forward.
"""

import argparse
import json
import math
import struct
import subprocess
from pathlib import Path

import numpy as np
from enamel import BLACK, GLINT, GLOSS
from scipy.spatial.transform import Rotation

SOURCES = {
    "kingfisher": "06d54bfbf12a684c3dc503d9acfd4bb6210e069f",
    "magpie": "0fab98204f4cc41d83f3e08e513f1ded70a9ee41",
    "owl": "d208f985666d9e20737eb12757ad29cd3a015bf6",
    "songbird": "a69bb6aaf8290847eb0e629ed99d6501f0242c94",
}

# Neck, tail, hip, shoulder, wing length, chord, flight pitch, Hz, primaries and coverts.
BIRDS = {
    "songbird": (
        (78, 30),
        (45, -20),
        (29, 6),
        (43, 75, 24),
        150,
        55,
        27,
        8.5,
        [0.115, 0.055, 0.018],
        [0.29, 0.123, 0.037],
    ),
    "magpie": (
        (134, 38),
        (88, -17),
        (59, 18),
        (53, 124, 45),
        225,
        79,
        31,
        5.6,
        [0.027, 0.05, 0.11],
        [0.042, 0.292, 0.687],
    ),
    "kingfisher": (
        (79, 0),
        (46, -37),
        (30, -16),
        (30, 73, 0),
        138,
        47,
        35,
        10.5,
        [0.014, 0.113, 0.285],
        [0.042, 0.292, 0.687],
    ),
    "owl": (
        (114, 0),
        (60, -34),
        (24, 0),
        (66, 100, 22),
        257,
        124,
        28,
        3.85,
        [0.101, 0.038, 0.019],
        [0.30, 0.128, 0.059],
    ),
}


def smooth(x):
    t = np.clip(x, 0.0, 1.0)
    return t * t * (3.0 - 2 * t)


def rotation(x=0.0, y=0.0, z=0.0):
    return Rotation.from_euler("xyz", [x, y, z], degrees=True).as_matrix()


def transform(xyz, r=None, scale=(1.0, 1.0, 1.0)):
    m = np.eye(4)
    m[:3, :3] = (r if r is not None else np.eye(3)) @ np.diag(scale)
    m[:3, 3] = np.array(xyz) * 0.001
    return m


class Bird:
    def __init__(self, name, path):
        self.name = name
        (
            self.neck,
            self.tail,
            self.hip,
            self.shoulder,
            self.length,
            self.chord,
            self.pitch,
            self.hz,
            self.dark,
            self.light,
        ) = BIRDS[name]
        raw = path.read_bytes() if path else subprocess.check_output(["git", "cat-file", "blob", SOURCES[name]])
        n = struct.unpack_from("<I", raw, 12)[0]
        self.g = json.loads(raw[20 : 20 + n])
        assert "wristL" not in {i["name"] for i in self.g["nodes"]}, "Use original rig_animals.py exports"
        self.data = raw[
            28 + n : 28 + n + self.g["bufferViews"][11]["byteOffset"] + self.g["bufferViews"][11]["byteLength"]
        ]
        self.g["bufferViews"] = self.g["bufferViews"][:12]
        self.g["accessors"] = self.g["accessors"][:12]
        self.g["animations"] = []

    def get(self, i):
        a = self.g["accessors"][i]
        v = self.g["bufferViews"][a["bufferView"]]
        return (
            np.frombuffer(
                self.data,
                {5121: "u1", 5123: "<u2", 5126: "<f4"}[a["componentType"]],
                count=v["byteLength"] // {5121: 1, 5123: 2, 5126: 4}[a["componentType"]],
                offset=v["byteOffset"],
            )
            .reshape(a["count"], -1)
            .copy()
        )

    def replace(self, i, v):
        start = self.g["bufferViews"][i]["byteOffset"]
        self.data = self.data[:start] + v.tobytes() + self.data[start + v.nbytes :]

    def put(self, v, kind, dtype="<f4", bounds=False, target=None):
        v = np.asarray(v, dtype=dtype)
        self.data += bytes(-len(self.data) % 4)
        view = dict(buffer=0, byteOffset=len(self.data), byteLength=v.nbytes)
        if target:
            view["target"] = target
        a = dict(
            bufferView=len(self.g["bufferViews"]),
            type=kind,
            count=len(v),
            componentType={"u1": 5121, "<u2": 5123, "<f4": 5126}[dtype],
        )
        if bounds:
            a.update(min=v.reshape(len(v), -1).min(0).tolist(), max=v.reshape(len(v), -1).max(0).tolist())
        self.data += v.tobytes()
        self.g["bufferViews"].append(view)
        self.g["accessors"].append(a)
        return len(self.g["accessors"]) - 1

    def rebind(self):
        # The old nearest-bone weights pulled the cheeks, legs and tail out
        # along with the flapping wings. Keep the folded scapulars on the body.
        base = 0
        v = self.get(base) * 1000
        x, y, z = v.T
        if self.name == "kingfisher":
            # The tail, rather than the feet, touched the ground.
            y += smooth((-z - 32) / 26) * smooth((49 - y) / 40) * 18
            y -= smooth((35 - y) / 20) * smooth((z + 44) / 13) * 13
        if self.name == "magpie":
            # Lift the long tail in the resting clips and put the toes
            # on the plane previously occupied by the end of the tail.
            y -= smooth((24 - y) / 16) * smooth((z + 22) / 15) * 3.3
        if self.name in ("magpie", "kingfisher"):
            self.replace(base, v / 1000)
            self.g["accessors"][base].update(min=(v / 1000).min(0).tolist(), max=(v / 1000).max(0).tolist())
        h, k = self.neck
        head = smooth((y - h * 0.81 + (z - k) * 0.16) / (0.26 * h))
        tail = smooth((-z + self.tail[1]) / (0.32 * h)) * smooth((h - y) / (0.4 * h))
        leg = smooth((self.hip[0] - y) / (0.55 * self.hip[0])) * smooth((z - self.tail[1]) / (0.21 * h))
        if self.name == "owl":
            leg = (self.get(base + 2)[:, 1] < 0.5) * (y < 24)
        j = self.get(base + 3)
        w = self.get(base + 4)
        j[:] = np.stack([np.full(len(x), i) for i in (1, 2, 3)] + [np.where(x < 0, 6, 7)], axis=1)
        w[:, 1:] = np.stack([head, tail * (1 - head), leg * (1 - tail) * (1 - head)], axis=1)
        w[:, 0] = np.maximum(0, 1 - w[:, 1:].sum(1))
        j[w == 0] = 0
        self.replace(base + 3, j)
        self.replace(base + 4, w)

    def eyes(self):
        # Use the artist's eye centres and principal radii. The old shells
        # had only five rings and the specular highlight was a tiny diamond.
        v = self.get(6)
        self.eye = (v[:, 1].min() + v[:, 1].max()) * 500
        positions, normals, colours, index = [], [], [], []

        def lens(c, axes, colour, n, rows):
            start = len(positions)
            normal_matrix = np.linalg.inv(axes).T
            for row in range(rows + 1):
                a = math.pi * row / rows
                for j in range(n):
                    b = math.tau * j / n
                    point = [math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)]
                    positions.append(c + axes @ point)
                    normal = normal_matrix @ point
                    normals.append(normal / np.linalg.norm(normal))
                    colours.append(colour)
                    if row:
                        k = start + n * row + j
                        nxt = start + n * row + (j + 1) % n
                        if row != 1:
                            index.extend([k - n, nxt - n, k])
                        if row != rows:
                            index.extend([k, nxt - n, nxt])

        for start in (0, 72):
            original = v[start : start + 52]
            centre = original.mean(0)
            _, _, basis = np.linalg.svd((original - centre).astype(float), full_matrices=False)
            extent = np.max(np.abs((original - centre) @ basis.T), axis=0)
            axes = basis.T @ np.diag(extent * 1.065) @ basis
            # Set the cornea just inside the cheek, retaining the eyelid pivot.
            outward = np.array([np.sign(centre[0]) * (.32 if self.name == 'owl' else .68), 0, .74])
            centre -= outward * extent.max() * (.1 if self.name == 'owl' else .19)
            lens(centre, axes, BLACK, 26, 16)
            shine = v[start + 52 : start + 72].mean(0) - centre
            direction = np.linalg.solve(axes, shine)
            direction /= np.linalg.norm(direction)
            radius = extent.max()
            for offset, width, colour in [
                ([0, 0, 0], 0.21, GLINT),
                ([-0.14, -0.47, 0.06], 0.085, [0.7, 0.8, 0.96]),
            ]:
                d = direction + offset
                lens(centre + axes @ (d / np.linalg.norm(d)) * 0.99, np.eye(3) * radius * width, colour, 12, 7)
        self.g["materials"][1]["pbrMetallicRoughness"]["roughnessFactor"] = GLOSS
        # Replace the second primitive in-place, removing the old bytes.
        self.data = self.data[: self.g["bufferViews"][6]["byteOffset"]]
        self.g["accessors"] = self.g["accessors"][:6]
        self.g["bufferViews"] = self.g["bufferViews"][:6]
        for q, kind, dtype, bounds in [
            (positions, "VEC3", "<f4", True),
            (normals, "VEC3", "<f4", False),
            (colours, "VEC3", "<f4", False),
            ([[10, 0, 0, 0]] * len(positions), "VEC4", "u1", False),
            ([[1, 0, 0, 0]] * len(positions), "VEC4", "<f4", False),
        ]:
            self.put(q, kind, dtype, bounds, 34962)
        self.put(index, "SCALAR", "<u2", target=34963)

    def wing(self, side, hand, open_, sweep, beat, twist):
        # Both sets of bones are parented to the torso. Solve the hand
        # position from the upper arm before adding wrist lag and pronation.
        x, y, z = self.shoulder
        shoulder = np.array(
            [side * x * (1 - 0.24 * open_), y - self.hip[0] - 0.11 * y * open_, z - self.hip[1] - 0.09 * y * open_]
        )
        frac = (0.37 if self.name == "owl" else 0.5 if self.name == "magpie" else 0.43) * (1 - open_) + open_
        tuck = (1 - open_) * 68
        roll = beat * open_ - (1 - open_) * (
            27 if self.name == "songbird" else 40 if self.name == "kingfisher" else 34
        )
        upper = rotation(y=side * (tuck + sweep * open_)) @ rotation(z=side * roll)
        pivot = shoulder
        r = upper
        if hand:
            pivot = shoulder + upper[:, 0] * side * self.length * 0.43 * frac
            r = rotation(y=side * (tuck + 18 * (1 - open_) + (sweep + twist * 0.65) * open_)) @ rotation(
                z=side * (roll + twist * open_)
            )
        r = r @ rotation(x=(twist * 0.41 - self.pitch * 0.78) * open_)
        return transform(pivot, r, (frac, 0.78 + 0.22 * open_, 0.27 + 0.73 * open_))

    def pose(self, clip, t):
        tau = math.tau
        u = t * tau
        landing = clip == "climb"
        flying = clip == "fly" or (clip == "follow" and self.name != "songbird")
        hop = clip == "follow" and not flying
        owl = self.name == "owl"

        # Gaze holds between short saccades, with a slight roll a beat behind.
        def look(p):
            return smooth((t - p) / (0.072 if owl else 0.034))

        stare = look(0.08) - look(0.32) - 0.75 * look(0.45) + 0.75 * look(0.77)
        nod = look(0.52) - look(0.62)
        yaw = stare * (43 if owl else 23 if self.name == "magpie" else 17)
        tilt = (10 if owl else 5) * (look(0.13) - look(0.24))
        pitch = (19 if self.name == "kingfisher" else 9) * nod
        if clip == "idle" and self.name == "songbird":
            pitch += 26 * math.exp(-(((t - 0.69) / 0.026) ** 2))
        crouch = -0.035 if clip == "sit" else 0.0
        bank = leg = pull = 0.0
        body = 1.2 * math.sin(2 * u)
        tail = (
            4 * math.sin(2 * u - 0.35) + 10 * (look(0.79) - look(0.86)) + (9 if self.name == "magpie" or owl else 0)
        )
        lift = 0.0
        spread = 0.02 * (1 - math.cos(2 * u))
        sweep = beat = twist = 0.0
        if flying or landing:
            air = 1 - smooth((t - 0.38) / 0.58) if landing else 1.0
            spread = 1 - smooth((t - 0.55) / 0.42) if landing else 1.0
            beat_phase = u * (round(0.48 * self.hz) if landing else 4)
            # Fast power stroke and a slower flexed recovery. The owl
            # glides across most of the second half of its cycle.
            p = beat_phase + 0.21 * (1 - math.cos(beat_phase))
            pulse = (
                1.0
                if landing
                else 1
                - smooth((t - 0.45) / 0.15)
                * (1 - smooth((t - 0.84) / 0.16))
                * (0.97 if owl else 0.88 if self.name == "magpie" else 0.14 if self.name == "kingfisher" else 0.64)
            )
            beat = 8 + (40 if owl else 52) * math.cos(p) * pulse
            twist = pulse * (22 * math.sin(p) - 16 * max(0, -math.sin(p)))
            sweep = (7 if owl else 12) + 14 * pulse * max(0, -math.sin(p))
            brake = math.sin(t * math.pi) ** 2 if landing else 0.0
            sweep -= 22 * brake
            bank = 0 if landing else 4 * math.sin(u)
            body = air * (self.pitch + 2 * math.sin(p) * pulse) - 28 * brake
            pitch = -body * 0.88
            tilt = -bank * 0.85
            yaw = 0.0 if landing else 5 * math.sin(u)
            tail = air * 5 - 24 * brake
            leg = air * 35 - 25 * brake
            pull = air
            lift = -air * math.cos(p - 0.35) * 0.028 * pulse
            crouch = -0.075 * math.exp(-(((t - 0.86) / 0.08) ** 2)) if landing else 0
        if hop:
            k = np.clip((t - 0.14) / 0.59, 0, 1)
            lift = 0.24 * 4 * k * (1 - k)
            crouch = -0.10 * (math.exp(-(((t - 0.10) / 0.065) ** 2)) + math.exp(-(((t - 0.78) / 0.064) ** 2)))
            leg = 36 * math.sin(tau * k)
            body = 9 * math.sin(tau * k)
            tail = -body
            pitch, yaw, tilt = -body * 0.72, 0.0, 0.0
        if clip == "bind":
            lift = crouch = body = pitch = yaw = tilt = bank = tail = spread = 0.0
        h, k = self.hip
        size = self.neck[0]
        blink = 0.0
        if clip in ("idle", "sit"):
            # Blink as the gaze changes. Owls give a longer sleepy blink.
            blink = math.exp(-(((t - 0.324) / (0.027 if owl else 0.014)) ** 2))
            if clip == "idle" and not owl:
                blink += math.exp(-(((t - 0.817) / 0.013) ** 2))
        mats = {
            12: transform([0, self.eye - self.neck[0], 0], scale=(1, 1 - 0.96 * blink, 1)),
            7: transform([0, size * lift, 0]),
            4: transform([0, h * (1 + crouch), k], rotation(x=body, z=bank)),
            0: transform([0, self.neck[0] - h, self.neck[1] - k], rotation(pitch, yaw, tilt)),
            1: transform(
                [0, self.tail[0] - h, self.tail[1] - k],
                rotation(x=tail),
                scale=(1 + 0.16 * pull + 0.32 * (math.sin(u / 2) ** 2 if landing else 0), 1, 1),
            ),
        }
        for side in (-1, 1):
            i = int(side > 0)
            mats[5 + i] = transform(
                [side * 0.21 * size, h * 0.84 + h * 0.33 * pull, k - h * 0.42 * pull],
                rotation(x=leg),
                (1 - 0.27 * pull, 1 - 0.50 * pull, 1 - 0.4 * pull),
            )
            for hand, j in enumerate((2, 10)):
                mats[j + i] = self.wing(side, hand, spread, sweep, beat, twist)
        return mats

    def feathers(self, bind):
        pos, normal, color, joints, weights, index = [], [], [], [], [], []
        for side in (-1, 1):
            for hand, node in enumerate((2 + (side > 0), 10 + (side > 0))):
                m = bind[7] @ bind[4] @ bind[node]

                def feather(start, end, width, layer, shade, roundness=0.58):
                    # Closer stations near the rounded tip defining a tapered, cambered vane.
                    i0 = len(pos)
                    for row, f in enumerate((0.0, .24, .5, .72, .86, .935, .975, .994, 1.0)):
                        wave = math.sin(f * math.pi)
                        w = width * (0.028 + math.sin((0.07 + f * 0.93) * math.pi) ** roundness)
                        centre = np.array(start) * (1 - f) + np.array(end) * f
                        for col in range(3):
                            dx, dz = (np.array(end) - start) * [self.length, self.chord]
                            span = np.array([-dz * self.chord / self.length, dx]) / math.hypot(dx, dz)
                            x, z = centre + span * ((col - 1) * w)
                            y = layer + 0.034 * wave + 0.016 * (col == 1) * wave - 0.015 * f
                            xyz = m @ [
                                side * x * self.length * 0.001,
                                y * self.chord * 0.001,
                                z * self.chord * 0.001,
                                1,
                            ]
                            pos.append(xyz[:3])
                            vec = m[:3, :3] @ [-side * 0.12 * math.cos(math.pi * f), 1, (col - 1) * 0.26]
                            normal.append(vec / np.linalg.norm(vec))
                            color.append(np.minimum(1, np.array(shade) * (0.66 + 0.25 * wave + 0.13 * col)))
                            # Blend the upper secondaries into the wrist through
                            # the overlap, so no tips stick out during recovery.
                            wrist = smooth((x - 0.345) / 0.235) if not hand else 1.0
                            joints.append([4 + int(side > 0), 8 + int(side > 0), 0, 0])
                            weights.append([1 - wrist, wrist, 0, 0])
                            if row and col:
                                j = i0 + row * 3 + col
                                face = [j - 4, j - 3, j, j - 4, j, j - 1]
                                index.extend(face if side == 1 else face[::-1])

                if hand:
                    for i in reversed(range(9)):
                        u = i / 8
                        span = 0.56 - 0.32 * u**1.9
                        if self.name == "owl":
                            span += 0.04 * math.sin(u * math.pi)
                        feather(
                            (-0.055, 0.2 - 0.45 * u),
                            (span, 0.06 - (0.86 if self.name == "owl" else 0.79) * u),
                            0.105,
                            0.008 * i,
                            self.dark,
                            0.35 if self.name == "owl" else 0.6,
                        )
                    for i in range(6):
                        u = i / 5
                        feather(
                            (-0.085, 0.2 - 0.45 * u),
                            (0.29 - 0.21 * u, 0.17 - 0.71 * u),
                            0.092,
                            0.09 + i * 0.008,
                            self.light,
                        )
                else:
                    for i in range(8):
                        u = i / 7
                        feather(
                            (-0.05 + 0.43 * u, 0.12),
                            (0.024 + 0.605 * u, -0.68 - 0.12 * math.sin(u * math.pi)),
                            0.182,
                            i * 0.006,
                            self.dark if i % 3 else np.array(self.dark) * 1.1,
                            0.32,
                        )
                    for i in range(8):
                        u = i / 7
                        shade = [0.888, 0.799, 0.578] if self.name == "magpie" else self.light
                        feather(
                            (-0.084 + 0.42 * u, 0.17), (0.04 + 0.443 * u, -0.36), 0.162, 0.072 + i * 0.007, shade
                        )
                    feather((-0.10, 0.04), (0.49, 0.14), 0.146, 0.16, self.light)
        # Individual rectrices. The magpie's central pair trails behind the
        # rest while the owl's rounded fan brakes as its talons reach out.
        width, length, drop, thickness, pin = {
            "songbird": (16, 59, 25, 4.7, 0.12),
            "magpie": (37, 112, 82, 9.0, 0.28),
            "kingfisher": (14, 40, 24, 4.4, 0.04),
            "owl": (37, 54, 47, 9.6, 0.085),
        }[self.name]
        for feather_id in range(-4, 5):
            side = feather_id / 4.0
            start_idx = len(pos)
            for row, k in enumerate([0.0, 0.25, 0.56, 0.78, 0.93, 0.98, 1.0]):
                f = k * (1 - abs(side) ** 2 * pin)
                w = thickness * (0.15 + math.sin(k * math.pi) ** 0.32)
                for col in range(3):
                    x = width * side * (0.37 + 0.63 * f) + (col - 1) * w
                    y = self.tail[0] + 3 - drop * f + 1.8 * math.sin(k * math.pi) - 2 * abs(side) + (col == 1)
                    z = self.tail[1] - length * f
                    pos.append(np.array([x, y, z]) * 0.001)
                    n = np.array([0.18 * (col - 1), 1.0, -drop / length])
                    normal.append(n / np.linalg.norm(n))
                    color.append(np.array(self.dark) * (0.86 + 0.16 * math.cos(side * 3) + 0.06 * col))
                    joints.append([3, 0, 0, 0])
                    weights.append([1.0, 0.0, 0.0, 0.0])
                    if row and col:
                        j = start_idx + row * 3 + col
                        index.extend([j - 4, j - 3, j, j - 4, j, j - 1])
        # Curved upper mandible with a rounded culmen, inset dark gape and hooked tip.
        bills = {
            'owl': (130, 66, 28, 12, 18, [.195, .062, .022]),
            'songbird': (96, 64, 24, 8, 3, [.067, .026, .012]),
            'magpie': (176, 89, 43, 12, 4, [.024, .022, .029]),
            'kingfisher': (88, 22, 57, 9, 6, [.032, .023, .036]),
        }
        height, base, length, width, drop, shade = bills[self.name]
        first = len(pos)
        for i in range(15):
            t = i / 14
            radius = width * (.035 + (1 - t**1.45)**.73)
            for j in range(24):
                a = j * math.tau / 24
                c, s = math.cos(a), math.sin(a)
                pos.append(np.array([radius*c, height + radius*s*(1 if s>0 else .64)
                                     - drop*t**2, base + length*t])*.001)
                vec = np.array([c, s, (width*t + 2*s*drop*t)/length])
                normal.append(vec / np.linalg.norm(vec))
                color.append(np.array(shade)*(.32 if j in (0, 12) else 1.12+.27*s))
                joints.append([2,0,0,0])
                weights.append([1.,0.,0.,0.])
                k = first + 24*i + j
                q = first + 24*i + ((j+1)%24)
                if i:
                    index.extend([k-24,q-24,k, k,q-24,q])
        joints = np.where(np.asarray(weights) > 0.0, joints, 0)
        attrs = {"POSITION": pos, "NORMAL": normal, "COLOR_0": color, "JOINTS_0": joints, "WEIGHTS_0": weights}
        attributes = {
            k: self.put(
                v,
                "VEC4" if k.endswith("S_0") else "VEC3",
                "u1" if k == "JOINTS_0" else "<f4",
                k == "POSITION",
                34962,
            )
            for k, v in attrs.items()
        }
        self.g["meshes"][0]["primitives"].append(
            dict(attributes=attributes, material=0, indices=self.put(index, "SCALAR", "<u2", target=34963))
        )

    def rig(self):
        self.rebind()
        self.eyes()
        skin = self.g["skins"][0]
        nodes = self.g["nodes"]
        nodes.extend([dict(name="wristL"), dict(name="wristR"), dict(name="eyelids")])
        nodes[0]["children"] = [12]
        nodes[4]["children"].extend([10, 11])
        skin["joints"].extend([10, 11, 12])
        bind = self.pose("bind", 0.0)
        inv = []
        for i in skin["joints"]:
            p = bind[i]
            if i == 12:
                p = bind[0] @ p
            if i not in (4, 5, 6, 7):
                p = bind[4] @ p
            inv.append(np.linalg.inv(p).T)
            n = nodes[i]
            n.update({k: v.tolist() for k, v in components(bind[i]).items()})
        skin["inverseBindMatrices"] = self.put(inv, "MAT4")
        self.feathers(bind)
        for clip, duration, frames in [
            ("idle", 3.3, 80),
            ("sit", 4.4, 86),
            ("follow", 0.40, 20),
            ("fly", 4 / self.hz, 48),
            ("climb", 0.48, 32),
        ]:
            if clip == "follow" and self.name != "songbird":
                duration, frames = 4 / self.hz, 48
            anim = dict(name=clip, channels=[], samplers=[])
            time = self.put(np.linspace(0.0, duration, frames + 1), "SCALAR", bounds=True)
            poses = [self.pose(clip, i / frames) for i in range(frames + 1)]
            if clip != "climb":
                poses[-1] = poses[0]
            constant_time = self.put([0.0, duration], "SCALAR", bounds=True)
            for i in skin["joints"]:
                samples = [components(p[i]) for p in poses]
                for k, default in components(bind[i]).items():
                    track = np.stack([sample[k] for sample in samples])
                    if k == "rotation":
                        for j in range(1, len(track)):
                            if np.dot(track[j - 1], track[j]) < 0:
                                track[j] *= -1.0
                    # Keep the same channels across clips to restore pose during transitions.
                    constant = np.max(np.abs(track - track[0])) < 1e-7
                    output = self.put(track[:2] if constant else track, "VEC4" if k == "rotation" else "VEC3")
                    anim["channels"].append(dict(sampler=len(anim["samplers"]), target=dict(node=i, path=k)))
                    anim["samplers"].append(dict(input=constant_time if constant else time, output=output))
            self.g["animations"].append(anim)

    def write(self, path):
        self.g["buffers"][0]["byteLength"] = len(self.data)
        j = json.dumps(self.g, separators=(",", ":"), allow_nan=False).encode()
        j += b" " * (-len(j) % 4)
        self.data += bytes(-len(self.data) % 4)
        path.write_bytes(
            struct.pack("<4sIII4s", b"glTF", 2, 28 + len(j) + len(self.data), len(j), b"JSON")
            + j
            + struct.pack("<I4s", len(self.data), b"BIN\0")
            + self.data
        )


def components(transform):
    a = transform[:3, :3]
    scale = np.linalg.norm(a, axis=0)
    return dict(translation=transform[:3, 3], rotation=Rotation.from_matrix(a / scale).as_quat(), scale=scale)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, nargs="?")
    parser.add_argument("destination", type=Path, nargs="?", default=Path("assets/raw/models/visitors"))
    args = parser.parse_args()
    args.destination.mkdir(parents=True, exist_ok=True)
    for name in BIRDS:
        bird = Bird(name, args.source / (name + ".glb") if args.source else None)
        bird.rig()
        bird.write(args.destination / (name + ".glb"))
