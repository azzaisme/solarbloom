"""Build the ten Keeper models on their existing animation rigs.
Run from the game directory with Python 3 and NumPy. Both detail levels
are deterministic and can be rebuilt from the checked-in models.
"""

from math import sin, cos, pi
from pathlib import Path
import sys
import numpy as np
from workshop import Model, unit

gold = "gold:d59643"
light = "gold:efc583"
bronze = "gold:99572d"
joint = "rubber:473632"
ink = "lens:092131"
milk = "glaze:f3dfbf"
sand = "glaze:e3bf91"
led = "led:6cfcff"
leaf = "leaf:78b52b"
lime = "leaf:c7e845"
green = "leaf:316d35"
leather = "cloth:99502c"
navy = "cloth:18436a"
rose = "cloth:8f2347"
red = "glaze:c7432a"
honey = "glaze:ffb118"
sky = "glaze:27a3a4"
spruce = "cloth:379e81"
indigo = "cloth:303571"
wood = "cloth:8d4626"
Z = (0, 0, 1)
X = (1, 0, 0)
sides = (-1, 1)


def angles(count):
    return np.arange(count) * 2 * pi / count


def curve(a, b, c, n=18):
    t = np.linspace(0, 1, n)[:, None]
    return np.array(a) * (1 - t) ** 2 + 2 * t * (1 - t) * b + t * t * c


def disc(m, c, r, h, col, axis=Z, n=36):
    a = np.asarray(axis) * h * 0.5
    m.barrel(c - a, c + a, r, col, bevel=h * 0.32, n=n)


def studs(m, c, r, count, size=3, col=light):
    if not m.far:
        for t in angles(count):
            m.egg(c + np.array([sin(t), cos(t), 0]) * r, (size, size, size * 0.66), col, n=10)


def flower(m, c, r, color):
    for t in angles(5):
        m.egg(c + np.array([cos(t), sin(t), 0]) * r * 0.59, (r * 0.42, r * 0.42, r * 0.32), color, n=10)
    m.egg(c + np.array([0, 0, r * 0.24]), (r * 0.36,) * 3, honey, n=10)


def band(m, y, z, r, depth, h, col, p=1):
    m.barrel((0, y - h / 2, z), (0, y + h / 2, z), r, col, n=44, depth=depth, power=p)


def visor(m, y, z, w, h, expression, p=0.74, trim=gold):
    # A convex glass face with a raised double lip.
    for offset, extra, col in [(0, 11, joint), (5, 9, trim), (10, 1, bronze), (13, 0, ink)]:
        if col == ink:
            m.lathe(
                (0, y, z),
                [(3, w), (10, w), (14, w * 0.90), (17, w * 0.67), (19, w * 0.35), (20, 0.01)],
                col,
                Z,
                h / w,
                p,
                n=64,
            )
        else:
            m.barrel(
                (0, y, z - 34),
                (0, y, z + offset),
                w + extra,
                col,
                depth=(h + extra) / (w + extra),
                power=p,
                n=64,
                bevel=6,
            )
    for s in sides:
        x = s * w * 0.46
        if expression == "rest":
            path = curve((x - w * 0.195, y + 6, z + 21), (x, y - 27, z + 21), (x + w * 0.195, y + 6, z + 21))
        elif expression == "moss":
            m.egg((x, y, z + 18), (11, 24, 6), led, 0.64, n=20)
            continue
        elif expression == "tide":
            path = curve((x - w * 0.21, y - 2, z + 21), (x, y + 9, z + 21), (x + w * 0.21, y + 3, z + 21))
        else:
            path = curve(
                (x - w * 0.184, y - 5, z + 21),
                (x, y + min(43, h * 0.52), z + 21),
                (x + w * 0.184, y - 5, z + 21),
            )
        radius = min(6.6, w * 0.065)
        m.tube(path, radius, led)
        for q in path[[0, -1]]:
            m.egg(q, (radius,) * 3, led, n=10)


def ports(m, y, z, x, r, trim=gold):
    for s in sides:
        for d, f, col in [(0, 1, joint), (8, 0.96, trim), (14, 0.8, bronze), (18, 0.7, ink)]:
            disc(m, (s * (x + d), y, z), r * f, 14, col, X)
        m.ring((s * (x + 26), y, z), r * 0.43, 3, led, X, n=28)


def boots(m, width, color, sole, style):
    for s, idx in [(1, 16), (-1, 20)]:
        thigh, knee, ankle = m.joints[idx : idx + 3]
        m.bone = idx
        m.egg(thigh, (width * 0.74,) * 3, joint, n=18)
        m.barrel(thigh, knee, width * 0.76, sole, width * 0.66, bevel=12)
        m.bone = idx + 1
        m.egg(knee, (width * 0.69,) * 3, sole, n=22)
        if style in ("wader", "moss"):
            m.egg(knee + [0, 0, width * 0.36], (width * 0.59, width * 0.51, width * 0.38), color, 0.74, n=22)
        else:
            disc(m, knee + [s * width * 0.64, 0, 0], width * 0.36, 9, bronze, X)
            disc(m, knee + [s * width * 0.71, 0, 0], width * 0.2, 9, light, X)

        axis = ankle - knee
        m.barrel(knee, ankle, width * 0.49, bronze)
        top = knee + axis * (0.09 if style == "wader" else 0.21)
        m.barrel(top, ankle, width * 0.86, color, width * 0.94, bevel=11)
        m.barrel(top, top + 0.071 * axis, width * 0.9, gold if style != "wader" else honey)
        m.bone = idx + 2
        x, y, z = ankle
        sh = width * 1.46
        m.egg((x, y * 0.75, z + 21), (width, y * 0.72, sh), color, 0.72, n=36)
        m.barrel((x, 1, z + 17), (x, 19, z + 17), width * 1.04, joint, depth=1.47, power=0.75, bevel=6)
        m.barrel((x, 15, z + 17), (x, 23, z + 17), width * 1.035, gold, depth=1.46, power=0.75)
        if style == "spat":
            m.egg((x, 35, z + sh * 0.89), (width * 0.77, 24, sh * 0.38), gold, 0.77, n=22)
        elif style == "laced":
            for i in range(3):
                # Loops sit on the toe rather than running through the boot.
                h = y * (0.81 + i * 0.18)
                d = z + 19 + sh * (0.91 - i * 0.06)
                for side in sides:
                    m.egg((x + side * width * 0.5, h, d - 4), (5, 5, 4), bronze, n=10)
                m.tube(
                    curve(
                        (x - width * 0.5, h, d - 1), (x, h + 6, d + sh * 0.28), (x + width * 0.5, h, d - 1)
                    ),
                    2.6,
                    light,
                )
        elif style == "wader":
            m.ring((x, 27, z + 19), width, 3, bronze, depth=1.46, power=0.76)
        elif style == "moss":
            for side in sides:
                m.leaf((x, 38, z + sh + 16), (x + side * 24, 72, z + sh + 18), 9, green, 4, lime)


def arms(m, width, sleeve, cuff, hand=joint):
    for s, idx in [(1, 9), (-1, 13)]:
        shoulder, elbow, wrist = m.joints[idx : idx + 3]
        m.bone = idx
        m.egg(shoulder, (width * 0.94,) * 3, sleeve, n=26)
        if sleeve != rose:
            # Rolled sleeve cap. Its piping follows the upper arm when raised.
            d = elbow - shoulder
            m.barrel(shoulder + d * 0.1, shoulder + d * 0.37, width * 1.025, sleeve, bevel=9)
            m.barrel(shoulder + d * 0.32, shoulder + d * 0.37, width * 1.035, cuff, bevel=2)
        m.barrel(shoulder, elbow, width * 0.91, sleeve, width * 0.73, bevel=15)
        m.bone = idx + 1
        m.egg(elbow, (width * 0.74,) * 3, joint, n=18)
        d = wrist - elbow
        m.barrel(elbow, wrist, width * 0.78, sleeve, width, bevel=12)
        for t, h, c in [(0.68, 0.22, cuff), (0.64, 0.045, gold), (0.9, 0.044, light)]:
            m.barrel(elbow + d * t, elbow + d * (t + h), width * 1.04, c)
        m.bone = idx + 2
        # Articulated, curled fingers in the extended-arm bind pose.
        m.egg(wrist, (width * 0.63,) * 3, joint, n=18)
        center = wrist + [s * width * 0.52, 0, 0]
        m.egg(center, (width * 0.78, width * 0.5, width * 0.77), hand, 0.84, n=24)
        for i in [-1, 0, 1]:
            q = center + width * np.array([s * 0.57, -0.04, i * 0.43])
            tip = q + width * np.array([s * (0.58 - 0.07 * abs(i)), -0.2, 0])
            m.barrel(q, tip, width * 0.203, hand, bevel=6, n=16)
            m.egg(tip, (width * 0.2,) * 3, hand, n=12)
        m.egg(
            center + [0, -0.14 * width, 0.76 * width], (width * 0.48, width * 0.28, width * 0.29), hand, n=16
        )
    m.bone = 0


def collar(m, y, z, r):
    m.barrel((0, y - 42, z), (0, y + 60, z), r, joint)
    for i in [-1, 0, 1]:
        m.ring((0, y + i * 12, z), r, 4, gold, n=36)


def atlas(m):
    boots(m, 60, milk, rose, "spat")
    arms(m, 51, rose, rose, "glaze:73504a")
    # Bellhop coat with twin rows of buttons, bullion fringes and compass.
    m.lathe(
        (0, 0, 16),
        [
            (312, 1),
            (318, 117),
            (328, 124),
            (440, 103),
            (552, 126),
            (592, 127),
            (616, 110),
            (650, 56),
            (650, 1),
        ],
        rose,
        depth=0.82,
        n=60,
    )
    for y, r in [(324, 123), (606, 121)]:
        m.ring((0, y, 16), r, 4, gold, depth=0.82)
    collar(m, 644, 0, 53)
    for s in sides:
        m.egg((s * 116, 649, 6), (60, 28, 65), gold, n=30)
        for t in np.linspace(-1.1, 1.1, 10):
            a = (s * (116 + 54 * cos(t)), 639, 6 + 56 * sin(t))
            m.barrel(a, np.add(a, [s * 5, -34, 0]), 4, light, n=10)
        for y, z in [(382, 100), (444, 94), (507, 105), (565, 111)]:
            m.egg((s * 64, y, z), (10, 10, 8), gold, n=18)
        m.tube(curve((0, 345, 121), (s * 55, 315, 117), (s * 102, 322, 77)), 3, light)
    m.tube(curve((-45, 617, 105), (47, 531, 155), (26, 328, 117)), 3.2, gold)
    for r, z, c in [(59, 125, bronze), (55, 132, gold), (48, 138, navy)]:
        disc(m, (0, 475, z), r, 12, c)
    studs(m, (0, 475, 146), 43, 16, 2)
    for t in angles(8):
        m.tube([(0, 475, 149), (sin(t) * 34, 475 + cos(t) * 34, 149)], [7, 0.5], light)
    disc(m, (0, 475, 151), 7, 5, red)
    m.bone = 5
    # A tall glazed shell, recessed eyes, single brass monocle and watch chain.
    m.lathe(
        (0, 0, -8),
        [(638, 2), (645, 79), (674, 125), (724, 143), (863, 143), (896, 128), (925, 84), (925, 2)],
        sand,
        depth=0.95,
        power=0.72,
        n=60,
    )
    visor(m, 779, 133, 121, 74, "smile", 0.64, bronze)
    m.ring((-55, 781, 158), 43, 5, light, Z, n=52)
    m.tube(curve((-96, 775, 159), (-117, 650, 172), (-145, 749, 25)), 2.5, gold)
    for s in sides:
        disc(m, (s * 142, 777, -16), 49, 23, rose, X)
        disc(m, (s * 155, 777, -16), 34, 12, gold, X)
        m.barrel((s * 55, 814, 153), (s * 85, 828, 153), 5, light)
    band(m, 889, -8, 148, 0.95, 17, bronze, 0.72)
    # Peaked porter cap, braid and enamel badge.
    band(m, 917, -9, 135, 0.96, 37, ink)
    m.barrel((0, 930, -9), (0, 988, -9), 132, rose, 144, bevel=13, n=56)
    m.ring((0, 977, -9), 143, 3, light)
    m.egg((0, 910, 119), (124, 10, 64), bronze, 0.79)
    m.tube(curve((-105, 955, 91), (0, 894, 191), (105, 955, 91)), 4, gold)
    disc(m, (0, 955, 133), 19, 9, gold)
    disc(m, (0, 955, 139), 10, 5, rose)


def gable(m):
    boots(m, 59, "glaze:a9472e", leather, "laced")
    arms(m, 47, milk, leather)
    m.egg((0, 370, 0), (113, 113, 99), milk, 0.74, n=40)
    collar(m, 475, -9, 65)
    band(m, 473, -8, 81, 1, 22, bronze)
    band(m, 313, 2, 120, 0.91, 42, leather, 0.76)
    for s in sides:
        m.egg((s * 93, 305, 72), (39, 41, 31), wood, 0.42)
        disc(m, (s * 93, 314, 104), 7, 7, gold)
        m.tube([(s * 55, 389, 101), (0, 430, 105)], 10, red)
    m.egg((0, 312, 111), (28, 21, 7), gold, 0.35)
    m.egg((0, 312, 118), (18, 12, 5), joint, 0.35)
    # Rungs follow the two rails, all mounted to the chassis.
    v = np.array([0.6, 0.8, 0])
    cross = np.array([0.8, -0.6, 0])
    for s in sides:
        a = np.array([0, 515, -203]) + cross * s * 88
        m.barrel(a - v * 413, a + v * 439, 13, wood, n=20)
        for t in [-402, 425]:
            m.barrel(a + v * t, a + v * (t + 11), 14, gold, n=16)
    for t in np.arange(-355, 425, 105):
        c = np.array([0, 515, -203]) + v * t
        m.barrel(c - cross * 88, c + cross * 88, 10, leather, n=16)
    m.tube(curve((-93, 431, 59), (-5, 378, 131), (63, 317, 103)), 9, leather)
    disc(m, (0, 384, 123), 16, 8, gold)
    m.bone = 5
    # Kiln-fired tower with a pair of arched windows and carved eaves.
    m.lathe(
        (0, 0, -8),
        [(484, 1), (499, 112), (523, 152), (733, 163), (751, 148), (756, 1)],
        milk,
        depth=0.88,
        power=0.57,
        n=64,
    )
    for y, r in [(536, 156), (712, 168)]:
        band(m, y, -8, r, 0.88, 15, wood, 0.57)
    for s in sides:
        for w, z, c in [(64, 138, wood), (59, 147, gold), (52, 152, ink)]:
            m.barrel((s * 65, 617, 93), (s * 65, 617, z), w, c, depth=1.23, power=0.72, bevel=8, n=44)
        m.tube(curve((s * 65 - 26, 612, 157), (s * 65, 654, 157), (s * 65 + 26, 612, 157)), 7, led)
        disc(m, (s * 158, 625, -16), 53, 23, wood, X)
        disc(m, (s * 173, 625, -16), 36, 12, bronze, X)
        disc(m, (s * 182, 625, -16), 22, 10, light, X, n=8)
        m.barrel((s * 138, 546, 84), (s * 138, 715, 84), 10, red)
    m.tube([(-92, 695, 125), (0, 736, 139), (92, 695, 125)], 9, red)
    m.egg((0, 701, 143), (14, 14, 7), gold)
    band(m, 727, -5, 205, 1, 20, wood)

    # Three courses of scalloped fired-clay tiles.
    for i in range(3):
        y = 731 + i * 71
        r = 228 - i * 66
        m.lathe(
            (0, y, -5),
            [(-9, 1), (-9, r - 5), (-4, r), (4, r), (24, r - 26), (78, r - 76), (79, 1)],
            ["glaze:bd4126", "glaze:d9512e", "glaze:e15d35"][i],
            n=144 if not m.far else 108,
            flutes=(18, 0.02),
        )
        for a in angles(18):
            path = np.array(
                [[sin(a) * d, h + y, cos(a) * d - 5] for d, h in [(r, 0), (r - 28, 26), (r - 68, 71)]]
            )
            m.tube(path, [8, 7, 5], "glaze:fa8746", n=8)
    band(m, 953, -5, 38, 1, 23, bronze)
    m.egg((0, 971, -5), (19, 18, 19), gold)


def moss(m):
    # A rounded forest spirit with hanging roots, seed pods and two broad rosettes.
    boots(m, 69, "glaze:dce3bf", "cloth:536437", "moss")
    arms(m, 56, "cloth:83974a", "cloth:536437", "rubber:6c5542")
    m.egg((0, 388, 40), (151, 147, 123), "glaze:ece9ca", 0.93, n=48)
    collar(m, 500, 28, 61)
    for s in sides:
        m.tube(curve((s * 138, 480, 46), (s * 109, 438, 182), (0, 412, 166)), 11, green)
        for i in range(5):
            a = i * 0.28
            x = s * (22 + i * 23)
            m.leaf(
                (x, 438 + i * 8, 165 - i * 12),
                (x + s * 27, 345 + i * 15, 169 - i * 13),
                25,
                [leaf, green, lime][i % 3],
                9,
                lime,
            )
    # Seedling inlay below the living garland.
    for s in sides:
        m.leaf((0, 315, 148), (s * 31, 352, 160), 10, bronze, 6, light)
    flower(m, (0, 421, 180), 22, "leaf:ffe8b9")
    # Long cape behind the shell. Each strand carries its own paired leaves.
    for s in sides:
        for i in range(3):
            path = curve(
                (s * (90 + 32 * i), 518, -59), (s * 205, 330, -178), (s * (47 + 42 * i), 164 + i * 34, -148)
            )
            m.tube(path, 4, green)
            for j in range(2, 16, 3):
                a = path[j]
                m.leaf(a, a + [s * (29 if j % 2 else -27), -65, 12], 21, [green, leaf][j % 2])
    m.bone = 5
    m.egg((0, 687, 38), (194, 175, 174), "glaze:e5e6b6", 0.7, n=56)
    # Soft rectangular face, hollow rounded pixel eyes.
    for d, w, h, c in [
        (0, 148, 106, "gold:b1a54d"),
        (6, 140, 99, "rubber:46583b"),
        (12, 134, 92, "lens:102e29"),
    ]:
        m.barrel((0, 661, 152), (0, 661, 210 + d), w, c, power=0.65, depth=h / w, bevel=17, n=64)
    for s in sides:
        m.ring((s * 65, 665, 226), 15, 5.3, led, Z, 1.75, 0.62, n=36)
        for k in range(3):
            disc(m, (s * (81 + 9 * k), 627 + k * 5, 224), 3.2, 3, light, n=10)
        # Pointed leaves fan outward in three tiers. Curved midribs catch light.
        root = np.array([s * 145, 752, 94])
        for l in range(3):
            for i, t in enumerate(angles(8 - l)):
                t += l * 0.46
                length = 165 - l * 39
                a = root + [s * l * 8, l * 9, l * 32]
                tip = a + [s * (35 + length * cos(t)), 24 + length * sin(t), 45 + 19 * cos(t * 3)]
                m.leaf(
                    a,
                    tip,
                    49 - 7 * l,
                    ["leaf:417926", leaf, "leaf:97c633", "leaf:699c22"][(i + l) % 4],
                    31,
                    lime,
                )
        for a in [root + [s * 39, -21, 114], root + [s * 15, 11, 119]]:
            flower(m, a, 16, "leaf:fff5ce")
        for i in range(4):
            a = (s * (164 + i * 9), 672 - i * 23, 18 - i * 7)
            m.leaf(a, (s * (182 - i * 9), 474 - i * 11, 14), 40, green, 29, leaf)
    band(m, 855, 38, 49, 1, 22, gold)
    m.leaf((0, 863, 38), (53, 934, 44), 27, lime, 17, leaf)


def tide(m):
    # Fisherman's oilskins, rolled navy collar, rope, toggle and a storm lantern.
    yellow = "glaze:ffb71f"
    boots(m, 65, yellow, navy, "wader")
    arms(m, 52, "cloth:e9a52c", navy, "rubber:213954")
    m.lathe(
        (0, 0, 7),
        [(269, 1), (271, 132), (283, 138), (398, 120), (457, 132), (481, 88), (487, 1)],
        "cloth:f9b436",
        depth=0.89,
        n=56,
    )
    m.ring((0, 284, 7), 137, 4, light, depth=0.89)
    for i in range(3):
        m.barrel((-22, 323 + i * 44, 126), (22, 323 + i * 44, 126), 6, wood)
    collar(m, 487, -6, 60)
    for i in range(3):
        m.ring((0, 453 + 13 * i, 6), 121 - i * 3, 16, navy, depth=0.94)
    for s in sides:
        path = curve((s * 115, 472, 65), (s * 88, 282, 180), (-s * 75, 398, 133))
        for t in angles(3):
            u = np.linspace(0, pi * 7, len(path)) + t
            m.tube(path + np.stack([np.cos(u), np.sin(u), np.cos(u)], axis=1) * 4, 4, "cloth:fde0a4", 8)
    m.tube(curve((47, 315, 151), (15, 369, 165), (3, 308, 158)), 4, bronze)
    m.egg((26, 275, 158), (28, 43, 27), "glaze:ffdc71", n=22)
    for h in [238, 308]:
        disc(m, (26, h, 158), 32, 11, bronze, (0, 1, 0))
    for a in angles(5):
        p = (26 + 27 * sin(a), 242, 158 + 27 * cos(a))
        m.barrel(p, np.add(p, [0, 66, 0]), 3, gold, n=10)
    m.bone = 5
    # A deep sea helmet with a round port, inset studs, a wide sou'wester.
    m.egg((0, 660, -5), (179, 167, 177), sand, n=52)
    for r, d, c in [(135, 102, bronze), (127, 123, gold), (108, 142, navy), (101, 157, "lens:092f42")]:
        disc(m, (0, 651, d), r, 36, c, n=64)
    studs(m, (0, 651, 144), 118, 16, 5, light)
    m.ring((0, 651, 175), 99, 4, light, Z)
    for s in sides:
        m.tube(curve((s * 48 - 22, 652, 180), (s * 48, 673, 184), (s * 48 + 22, 658, 180)), 6, led)
        for k in range(3):
            disc(m, (s * 171, 660 - 23 * k, 0), 26 - 4 * k, 16, bronze, X)
        m.tube(curve((s * 208, 751, 0), (s * 226, 590, 60), (s * 192, 546, 117)), 5, leather)
        m.egg((s * 192, 546, 117), (9, 14, 9), gold)
    m.lathe(
        (0, 0, -18),
        [
            (731, 1),
            (738, 254),
            (745, 263),
            (756, 261),
            (786, 207),
            (806, 177),
            (847, 172),
            (887, 156),
            (924, 125),
            (944, 83),
            (951, 1),
        ],
        yellow,
        n=76,
    )
    m.ring((0, 747, -18), 261, 5, "glaze:ec8315", n=72)
    # Match the crown tessellation so the rim stays outside it at distance.
    m.barrel((0, 809, -18), (0, 839, -18), 179, leather, n=76 if m.far else 44)
    for y in [811, 837]:
        m.ring((0, y, -18), 178, 3, light, n=76 if m.far else 48)
    # Contrasting stitching around the sou'wester.
    if not m.far:
        for a in angles(64):
            m.tube([(245 * sin(t), 765, -18 + 245 * cos(t)) for t in [a, a + 0.048]], 2, light, n=6)
    # Whale pin on the hat band.
    m.egg((0, 824, 164), (28, 14, 7), sky, n=18)
    for s in sides:
        m.leaf((-16, 825, 164), (-43, 824 + s * 14, 166), 6, sky)
    disc(m, (13, 827, 171), 3, 4, ink, n=10)


def tock(m):
    # Mantel clock with open escapement, engraved dial and winding key.
    walnut = "glaze:824225"
    boots(m, 58, walnut, wood, "laced")
    arms(m, 48, wood, gold, bronze)
    m.egg((0, 431, -12), (122, 132, 114), walnut, 0.57, n=44)
    collar(m, 560, -26, 59)
    for y in [323, 527]:
        band(m, y, -12, 117, 0.89, 19, gold, 0.6)
    for r, z, c in [(101, 79, bronze), (96, 94, gold), (86, 101, joint)]:
        disc(m, (0, 425, z), r, 17, c)
    for x, y, r in [(-32, 450, 36), (35, 429, 31), (-13, 388, 23)]:
        m.ring((x, y, 117), r - 6, 4, gold, Z, n=32)
        for i, t in enumerate(angles(12)):
            v = np.array([sin(t), cos(t), 0])
            a = np.array([x, y, 117])
            m.barrel(a + v * (3 if i % 3 == 0 else r - 5), a + v * (r + 3), 4, light, n=10)
        disc(m, (x, y, 119), 9, 9, bronze)
    m.barrel((0, 460, -87), (0, 460, -203), 12, gold)
    for s in sides:
        m.ring((s * 39, 460, -199), 38, 10, gold, Z)
    m.bone = 5
    # Deep brass case with concentric bezels and a midnight blue star dial.
    for z, r, h, c in [
        (-68, 180, 210, walnut),
        (-150, 186, 21, bronze),
        (34, 190, 26, gold),
        (54, 181, 23, bronze),
        (73, 168, 24, light),
        (88, 158, 14, "lens:163247"),
    ]:
        disc(m, (0, 758, z), r, h, c, n=80)
    for r in [153, 119, 113]:
        m.ring((0, 758, 97), r, 2, gold, Z, n=64)
    for i, t in enumerate(angles(60)):
        if m.far and i % 5:
            continue
        v = np.array([sin(t), cos(t), 0])
        a = np.array([0, 758, 100])
        m.barrel(a + v * (125 if i % 5 == 0 else 141), a + v * 148, 4 if i % 5 == 0 else 1.6, light, n=8)
    for s in sides:
        m.egg((s * 62, 729, 101), (17, 23, 8), led, n=24)
        m.tube([(0, 758, 108), (s * 69, 824 if s > 0 else 796, 108)], [6, 3], light)
        m.egg((s * 69, 824 if s > 0 else 796, 108), (6, 6, 5), light, n=10)
        disc(m, (s * 179, 758, -37), 61, 30, gold, X)
        disc(m, (s * 196, 758, -37), 47, 14, walnut, X)
    disc(m, (0, 758, 115), 15, 13, gold)
    disc(m, (0, 758, 124), 8, 7, red)
    m.ring((0, 950, -37), 42, 9, gold, Z)
    band(m, 939, -37, 38, 1, 31, bronze)


def pylon(m):
    # Long-legged relay tower. Porcelain standoffs, braided cables and a
    # ceramic horn with a luminous radio beacon on a gimballed tip.
    rust = "glaze:bc4a2a"
    for s, idx in [(1, 16), (-1, 20)]:
        thigh, knee, heel = m.joints[idx : idx + 3]
        for i, (u, v) in enumerate([(thigh, knee), (knee, heel)]):
            m.bone = idx + i
            m.barrel(u, v, 20 if i == 0 else 16, bronze)
            d = v - u
            m.barrel(u + 0.17 * d, u + 0.73 * d, 28, milk if i == 0 else rust, 21, bevel=8)
            for j in [0, 0.06, 0.12]:
                m.barrel(u + d * (0.69 + j), u + d * (0.72 + j), 24, gold, n=20)
            disc(m, u, 29, 47, joint, X)
            disc(m, u + [s * 25, 0, 0], 20, 10, gold, X)
            disc(m, u + [s * 30, 0, 0], 10, 6, rust, X)
        m.bone = idx + 2
        x, y, z = heel
        m.egg((x, 39, z + 24), (38, 42, 74), milk, 0.79)
        m.egg((x, 20, z + 36), (42, 19, 79), bronze, 0.57)
        disc(m, heel, 26, 67, gold, X)
    for s, idx in [(1, 9), (-1, 13)]:
        u, v, w = m.joints[idx : idx + 3]
        for j, (a, b) in enumerate([(u, v), (v, w)]):
            m.bone = idx + j
            d = b - a
            m.egg(a, (29,) * 3, bronze)
            m.barrel(a, b, 14, gold)
            m.barrel(a + 0.17 * d, a + 0.78 * d, 25 if j else 21, milk, 22 if j else 15)
            for t in [0.22, 0.36, 0.50, 0.64]:
                m.barrel(a + d * t, a + d * (t + 0.045), 26 if j else 23, gold, n=20)
        m.bone = idx + 2
        m.egg(w, (22, 22, 28), joint)
        for i in [-1, 0, 1]:
            path = curve(w + [0, 0, 15 * i], w + [s * 74, 0, i * 33], w + [s * 89, -17, i * 19])
            m.tube(path, np.linspace(9, 5, len(path)), bronze)
            m.egg(path[-1], (6,) * 3, light, n=10)
    m.bone = 0
    m.egg((0, 452, 0), (62, 47, 52), milk)
    for y, r, c in [(483, 41, joint), (502, 48, gold), (522, 47, bronze)]:
        band(m, y, 0, r, 1, 21, c)
    m.lathe((0, 0, 0), [(520, 1), (524, 66), (545, 79), (629, 90), (652, 76), (659, 1)], rust, depth=0.84)
    for y, r in [(532, 73), (646, 85)]:
        m.ring((0, y, 0), r, 5, gold, depth=0.84)
    for s in sides:
        m.egg((s * 87, 634, -7), (43, 39, 51), rust)
        for j in range(2):
            m.tube(
                curve((s * (71 + j * 4), 640, 43), (s * (152 + j * 18), 486, 85), (s * 32, 523, 49)),
                5,
                leather if j else bronze,
            )
    disc(m, (0, 587, 76), 45, 19, gold)
    disc(m, (0, 587, 86), 38, 10, ink)
    for i in range(-3, 4):
        h = 31 - abs(i) * 7
        m.barrel((i * 9, 587 - h, 93), (i * 9, 587 + h, 93), 2.4, led, n=8)
    m.bone = 5
    m.lathe(
        (0, 0, 0),
        [(653, 5), (666, 65), (687, 81), (761, 89), (787, 84), (931, 33), (935, 1)],
        "glaze:f1bd71",
        n=56,
    )
    band(m, 736, 0, 91, 1, 74, ink)
    for y, r in [(698, 92), (773, 91), (915, 42)]:
        m.ring((0, y, 0), r, 4, gold)
    for s in sides:
        for i in range(3):
            x = s * (17 + 11 * i)
            m.egg((x, 737, 95 - x * x / 190), (4.5, 21 - i * 5, 5), led, n=14)
        disc(m, (s * 89, 738, 0), 40, 22, bronze, X)
        m.ring((s * 102, 738, 0), 25, 4, led, X)
    for s in sides:
        m.tube([(s * 113, 741, 0), (s * 146, 819, 0)], 3, bronze)
        m.egg((s * 146, 819, 0), (8,) * 3, led, n=12)
    for a in angles(6):
        m.tube([(88 * sin(a), 780, 88 * cos(a)), (36 * sin(a), 927, 36 * cos(a))], 2.7, light)
    band(m, 935, 0, 38, 1, 21, rust)
    m.ring((0, 969, 0), 38, 5, gold, Z, n=40)
    m.egg((0, 969, 0), (24,) * 3, led)


def sluice(m):
    # Wide pressure vessel, sight glass, riveted hoops and cast valve wheel.
    boots(m, 62, sky, "glaze:edaf44", "wader")
    arms(m, 52, milk, sky, "rubber:576464")
    m.lathe(
        (0, 0, -33),
        [
            (268, 1),
            (284, 144),
            (320, 176),
            (391, 201),
            (445, 211),
            (497, 216),
            (545, 215),
            (584, 211),
            (625, 203),
            (665, 191),
            (709, 174),
            (755, 151),
            (782, 125),
            (782, 1),
        ],
        "glaze:ede1bf",
        n=68,
    )
    for y, r, h in [(322, 179, 28), (622, 210, 41), (757, 155, 15)]:
        band(m, y, -33, r, 1, h, "glaze:df9d33")
        for k in sides:
            m.ring((0, y + k * h * 0.47, -33), r, 4, bronze)
        for a in angles(20):
            m.egg((sin(a) * r, y, -33 + cos(a) * r), (6,) * 3, light, n=12)
    for s in sides:
        disc(m, (s * 203, 572, -31), 64, 56, bronze, X)
        disc(m, (s * 222, 572, -31), 53, 27, sky, X)
        m.barrel((s * 147, 398, 117), (s * 147, 586, 117), 13, bronze)
        m.barrel((s * 147, 415, 118), (s * 147, 561, 118), 14, sky)
        for y in range(425, 555, 21):
            m.barrel((s * 140, y, 131), (s * 154, y, 131), 2, milk, n=8)
    disc(m, (0, 482, 185), 60, 55, bronze)
    m.ring((0, 482, 215), 78, 11, red, Z, n=64)
    for a in angles(6):
        m.barrel((0, 482, 215), (78 * sin(a), 482 + 78 * cos(a), 215), 7, red, n=15)
    disc(m, (0, 482, 217), 26, 32, red)
    disc(m, (0, 482, 235), 17, 11, light)
    # The single round inspection lamp sits on an articulated turret.
    band(m, 789, -33, 80, 1, 38, sky)
    m.barrel((0, 766, -33), (0, 846, -33), 41, joint)
    m.ring((0, 809, -33), 52, 10, bronze)
    for y in range(801, 847, 12):
        m.ring((0, y, -33), 52, 5, gold)
    m.bone = 5
    m.lathe(
        (0, 0, -28),
        [(817, 1), (830, 118), (844, 132), (872, 128), (901, 114), (925, 86), (939, 41), (940, 1)],
        milk,
        n=52,
    )
    band(m, 838, -28, 135, 1, 17, gold)
    m.barrel((0, 886, 13), (0, 936, 92), 41, bronze)
    a = np.array([0, 0.16, 1.0])
    for z, r, c in [(88, 62, bronze), (108, 57, gold), (124, 49, ink), (134, 34, sky), (142, 22, led)]:
        disc(m, (0, 916 + z * 0.16, z), r, 19, c, a)
    m.ring((0, 938, 147), 39, 3, light, a)
    for s in sides:
        m.tube(curve((s * 43, 902, 46), (s * 74, 1003, 50), (0, 983, 72)), 5, bronze)


def tally(m):
    # Market cash register with enamel number keys, a paper roll and a striped apron.
    mint = "glaze:4bbaa9"
    boots(m, 68, milk, "cloth:238d84", "spat")
    arms(m, 49, milk, mint, "rubber:705443")
    m.egg((0, 419, 56), (137, 137, 112), milk, 0.67, n=44)
    collar(m, 544, 31, 80)
    band(m, 536, 31, 101, 1, 34, mint)
    for i in range(-5, 6):
        x = 20 * i
        z = 155 - 0.002 * x * x
        m.egg((x, 287, z + 7), (12.5, 69, 17), mint if i % 2 else milk, 0.34, n=20)
    band(m, 359, 53, 141, 0.86, 32, leather, 0.65)
    m.egg((0, 287, 105), (114, 68, 42), milk, 0.47)
    # Tilted abacus with individual sliding counters.
    axis = np.array([0, 0.35, 0.937])
    up = np.array([0, 0.937, -0.35])
    center = np.array([0, 426, 181])
    for c, r, d, offset in [(gold, 122, 0.66, 0), (wood, 112, 0.63, 13), (joint, 105, 0.61, 19)]:
        m.barrel(center - axis * 29, center + axis * offset, r, c, depth=d, power=0.48)
    for i, c in enumerate([red, sky, honey, "glaze:83b949"]):
        mid = center + up * (i - 1.5) * 32 + axis * 37
        m.barrel(mid - [107, 0, 0], mid + [107, 0, 0], 3, gold, n=12)
        for j in range(6):
            x = -88 + j * 25 + (52 if j > i else 0)
            m.egg(mid + [x, 0, 0], (10, 14, 14), c, n=18)
    for s in sides:
        m.tube(curve((s * 95, 528, 98), (s * 128, 484, 166), (s * 108, 420, 196)), 10, leather)
    m.bone = 5
    m.egg((0, 720, 33), (184, 175, 152), milk, 0.69, n=56)
    # Recessed downward crescent eyes and squared shop-window hood.
    visor(m, 703, 187, 144, 96, "rest", 0.39, gold)
    for s in sides:
        m.barrel((s * 149, 605, 162), (s * 149, 807, 162), 11, gold, n=16)
        disc(m, (s * 181, 717, 26), 77, 34, bronze, X)
        disc(m, (s * 201, 717, 26), 65, 16, mint, X)
        disc(m, (s * 211, 717, 26), 38, 11, light, X)
    m.egg((0, 803, 183), (165, 13, 55), gold, 0.54, n=36)
    band(m, 887, 35, 67, 0.85, 23, bronze)
    m.barrel((-73, 913, 39), (73, 913, 39), 34, milk, n=28)
    for s in sides:
        disc(m, (s * 75, 913, 39), 22, 9, gold, X)
    m.ring((0, 951, 40), 32, 6, bronze, Z)


def vega(m):
    # Observatory keeper. Star atlas mantle with embroidered constellations,
    # one telescoping eye, an eccentric astrolabe halo and an armillary brooch.
    cobalt = "cloth:364888"
    boots(m, 58, milk, indigo, "spat")
    arms(m, 46, milk, indigo, "glaze:de784d")
    m.egg((0, 366, -4), (133, 125, 119), sand, 0.78, n=48)
    collar(m, 494, -23, 55)
    # Different lengths at the front and back leave the legs free.
    t = angles(42 if m.far else 112)
    rows = []
    for f in np.linspace(0, 1, 9 if m.far else 24):
        length = 95 + 119 * (1 - np.cos(t))
        r = 102 + f * 79 + 8 * np.sin(t * 8) * f + 27 * sin(pi * f) * np.maximum(0, -np.cos(t))
        rows.append(np.stack([r * np.sin(t), 518 - length * f, -12 + r * np.cos(t)], axis=1))
    m.surface(rows, indigo)
    for i in [-1, -2]:
        m.tube(np.vstack([rows[i], rows[i][0]]), 3.6, gold)
    for i in range(17):
        a = t[(5 + i * 7) % len(t)]
        f = 0.58 + 0.24 * sin(i * 8)
        r = 105 + f * 79 + 8 * sin(a * 8) * f + 27 * sin(pi * f) * max(0, -cos(a))
        m.egg((r * sin(a), 518 - (95 + 119 * (1 - cos(a))) * f, -12 + r * cos(a)), (5,) * 3, light, n=10)
    for y, r in [(477, 124), (489, 115), (504, 98)]:
        m.ring((0, y, -12), r, 15, cobalt)
    disc(m, (0, 388, 135), 52, 18, gold)
    disc(m, (0, 388, 148), 46, 10, indigo)
    for a in angles(8):
        m.tube([(0, 388, 159), (44 * sin(a), 388 + 44 * cos(a), 159)], [10, 1], light)
    m.egg((0, 388, 161), (12, 12, 7), sky)
    m.bone = 5
    m.egg((0, 663, -14), (184, 165, 164), milk, 0.8, n=56)
    # Dark eye surround separates the eyepiece from the ceramic.
    m.tube(curve((-161, 670, 53), (-11, 696, 159), (162, 662, 64)), 11, bronze)
    # A single, tall, oval eye behind a revolving field of stars.
    for d, r, c in [(0, 80, bronze), (10, 75, gold), (18, 66, ink)]:
        disc(m, (67, 649, 125 + d), r, 28, c, n=56)
    m.ring((65, 650, 163), 22, 6, led, Z, 1.25, 0.88, n=36)
    for t in [0, 0.8, 1.8, 2.6, 4.2]:
        disc(m, (67 + 49 * sin(t), 649 + 49 * cos(t), 161), 4, 4, light, n=12)
    for z, r, c in [
        (83, 83, bronze),
        (131, 77, gold),
        (157, 68, indigo),
        (187, 63, bronze),
        (207, 59, light),
        (224, 49, ink),
        (231, 41, "lens:214878"),
    ]:
        disc(m, (-71, 664, z), r, 37, c, n=56)
    m.ring((-71, 664, 250), 24, 3, led, Z)
    m.egg((-85, 676, 253), (7, 9, 4), milk, n=16)
    for s in sides:
        disc(m, (s * 174, 669, -40), 72, 38, bronze, X)
        disc(m, (s * 195, 669, -40), 60, 17, indigo, X)
        m.ring((s * 205, 669, -40), 43, 4, light, X)
    m.tube([(0, 823, -14), (0, 935, -14)], 6, gold)
    m.ring((0, 903, -14), 46, 4, gold, Z)
    m.ring((0, 903, -14), 53, 3, bronze, (0.4, 0.9, 0.25))
    m.egg((0, 903, -14), (19,) * 3, led)
    for t in angles(4):
        m.tube([(0, 956, -14), (28 * sin(t), 956 + 28 * cos(t), -14)], [10, 1], light)


def fern(m):
    # Botanical coat with split tails, overlapping lapels and a potted cutting.
    jade = "cloth:408e73"
    sea = "cloth:69bf9f"
    boots(m, 56, milk, spruce, "spat")
    arms(m, 54, jade, sea, "glaze:c49576")
    m.egg((0, 412, -62), (127, 154, 106), milk, 0.8, n=42)
    collar(m, 544, -57, 57)
    for s in sides:
        t = np.linspace(0.32, pi + 0.026, 18 if m.far else 46)
        rows = []
        for y, r in [
            (115, 185),
            (133, 181),
            (240, 152),
            (333, 146),
            (421, 153),
            (499, 163),
            (541, 161),
            (562, 92),
        ]:
            angle = t + np.maximum(0, 320 - y) * 0.001
            rows.append(
                np.stack(
                    [
                        s * r * np.sin(angle),
                        np.full(len(t), y) + np.cos(angle) * 7,
                        -62 + 0.81 * r * np.cos(angle),
                    ],
                    axis=1,
                )
            )
        m.surface(rows, jade, False)
        # Cloth under-panel continues below the belt, over the hip sockets.
        m.egg((s * 87, 381, -57), (57, 124, 78), jade, 0.71, n=26)
        m.tube(rows[0], 3.6, sea)
        m.tube(np.array(rows)[:, 0], 3, sea)
        m.leaf((s * 52, 388, 54), (s * 94, 546, 40), 32, sea, 14, "cloth:8ac7a1")
        m.egg((s * 130, 539, -73), (56, 65, 63), jade, n=30)
    band(m, 352, -62, 155, 0.836, 31, "cloth:66392a")
    m.egg((0, 352, 72), (29, 20, 7), gold, 0.32)
    m.egg((0, 352, 79), (19, 11, 4), wood, 0.35)
    m.barrel((85, 291, 61), (85, 348, 61), 21, "glaze:b75232", 32)
    m.ring((85, 345, 61), 31, 5, "glaze:e88a58")
    for s in sides:
        m.leaf((85, 345, 61), (85 + s * 33, 398, 67), 14, green, 10, lime)
    flower(m, (85, 394, 78), 12, "leaf:ffc66d")
    m.bone = 5
    z = -83
    m.lathe(
        (0, 0, z),
        [(523, 1), (542, 66), (566, 116), (581, 202), (589, 216), (612, 216), (624, 202), (624, 1)],
        gold,
        n=72,
    )
    for y in [587, 612]:
        m.ring((0, y, z), 215, 3, light, n=72)
    band(m, 599, z, 217, 1, 13, bronze)
    for i, t in enumerate(angles(17)):
        m.egg((217 * sin(t), 598, z + 217 * cos(t)), (4,) * 3, light, n=10)
    m.egg((0, 629, z), (195, 22, 195), green, n=42)
    for i, t in enumerate(angles(17)):
        m.egg(
            (149 * sin(t), 639, z + 149 * cos(t)),
            (39, 14 + i % 4 * 4, 41),
            [leaf, green, "leaf:599637"][i % 3],
            n=16,
        )
    for i, t in enumerate(angles(19) * 7):
        h = 301 - i * 11
        r = 44 + i * 6
        m.leaf(
            (0, 642, z - 14),
            (r * sin(t), 642 + h, z - 12 + r * cos(t)),
            38 + i * 0.54,
            [leaf, green, "leaf:21784c", "leaf:a4c436"][i % 4],
            27,
            lime,
        )
    for s in sides:
        m.barrel((s * 66, 640, 46), (s * 66, 729, 46), 9, bronze)
        for d, r, c in [(41, 52, gold), (60, 45, joint), (72, 41, ink)]:
            disc(m, (s * 66, 727, d), r, 23, c, n=44)
        m.egg((s * 66, 727, 86), (19, 28, 7), led, n=30)
        for k in range(3):
            a = (s * (119 + 14 * k), 682 + k * 22, 0)
            m.tube([(s * 99, 640, 0), a], 2, leaf, n=8)
            flower(m, a, 13, ["leaf:f0aa52", "leaf:fff5dd", "leaf:ffd3a2"][k])
    m.lathe(
        (0, 0, z),
        [(612, 205), (810, 199)]
        + [(810 + 190 * sin(t), 199 * cos(t)) for t in np.linspace(0.06, 1.5706, 10 if m.far else 30)],
        "glass:99ecfe",
        n=84,
    )


# Upper arm and forearm directions in the character's frame. From the
# character's left to right. Only idle changes. Hands keep their own keys.
POSES = {
    "atlas": ((0.24, -1, -0.32), (-0.48, -0.61, -0.8), (-0.24, -1, -0.32), (0.48, -0.61, -0.8)),
    "fern": ((0.39, -1, 0.03), (-0.58, -0.18, 1), (-0.24, -1, -0.02), (0.12, -1, 0.31)),
    "gable": ((0.53, -1, 0.2), (-0.64, -0.46, 0.81), (-0.31, -1, -0.31), (-0.04, -1, 0.07)),
    "pylon": ((0.55, -1, 0.04), (0.31, 0.48, 1), (-0.5, -1, 0.03), (-0.36, 0.42, 1)),
    "moss": ((0.32, -1, 0.16), (0.05, -1, 0.42), (-0.32, -1, 0.16), (-0.05, -1, 0.42)),
    "sluice": ((0.54, -1, 0.13), (0.25, -1, 0.36), (-0.54, -1, 0.13), (-0.25, -1, 0.36)),
    "tally": ((0.42, -1, 0.57), (-0.6, 0.08, 1), (-0.43, -1, 0.56), (0.55, 0.05, 1)),
    "tide": ((0.3, -1, -0.08), (0.05, -1, 0.06), (-0.5, -1, 0.34), (0.46, -0.14, 1)),
    "tock": ((0.61, -1, 0.22), (-0.64, 0.43, 1), (-0.4, -1, -0.05), (-0.14, -1, 0.23)),
    "vega": ((0.31, -1, -0.1), (0.05, -1, 0.11), (-0.58, -1, 0.74), (0.18, 0.33, 1)),
}


def gestures(m, name):
    # Solve each chain in its original axes rather than assuming a T-pose.
    from round import multiply, inverse

    clip = next(c for c in m.g["animations"] if c["name"] == "idle")
    nodes = m.g["nodes"]
    parents = {child: i for i, node in enumerate(nodes) for child in node.get("children", [])}
    indices = {n["name"]: i for i, n in enumerate(nodes) if "name" in n}
    outputs = {
        c["target"]["node"]: clip["samplers"][c["sampler"]]["output"]
        for c in clip["channels"]
        if c["target"]["path"] == "rotation"
    }
    m.blob = bytearray(m.blob)

    def local(i):
        if i not in outputs:
            return np.asarray(nodes[i].get("rotation", [0, 0, 0, 1]))
        acc = m.g["accessors"][outputs[i]]
        view = m.g["bufferViews"][acc["bufferView"]]
        return np.frombuffer(
            m.blob, dtype="<f4", offset=view.get("byteOffset", 0), count=4 * acc["count"]
        ).reshape(-1, 4)

    def world(i):
        q = local(i)
        if q.ndim == 2 and len(q) == 2:
            q = q[:1]
        return q if i not in parents else multiply(world(parents[i]), q)

    def rotate(q, v):
        a = q[..., :3]
        t = 2 * np.cross(a, v)
        return v + q[..., 3:] * t + np.cross(a, t)

    for side, goals in zip(("Left", "Right"), (POSES[name][:2], POSES[name][2:])):
        for bone, child, goal in zip(("Arm", "ForeArm"), ("ForeArm", "Hand"), goals):
            i = indices[side + bone]
            q = local(i)
            if len(q) == 2:
                continue
            parent = world(parents[i])
            offset = nodes[indices[side + child]]["translation"]
            # Offset the keyed arc, preserving its motion through the loop.
            direction = rotate(multiply(parent, q), unit(np.asarray(offset)))
            start = unit(direction.mean(0))
            end = unit(np.array(goal))
            delta = unit(np.r_[np.cross(start, end), 1 + start @ end])
            q[:] = multiply(inverse(parent), multiply(delta, multiply(parent, q)))


def standing(m, name):
    # Keep the existing head, hand and gesture tracks. The human idle
    # crouch pushes knees through rigid coats and twists the soles.
    flags = m.g["asset"].setdefault("extras", {})
    if name == "fern" or flags.get("planted"):
        return
    flags["planted"] = True
    # The old neck motion counterbalanced the original lean. Retain
    # just the glance on these upright shells. Heavy turrets turn less.
    glance = {
        "sluice": 0.085,
        "atlas": 0.22,
        "gable": 0.34,
        "tide": 0.26,
        "tock": 0.23,
        "pylon": 0.34,
        "moss": 0.32,
        "tally": 0.24,
        "vega": 0.38,
    }[name]
    for clip in m.g["animations"]:
        if clip["name"] not in ("idle", "wave"):
            continue
        for channel in clip["channels"]:
            node = m.g["nodes"][channel["target"]["node"]]
            path = channel["target"]["path"]
            key = node["name"]
            if path not in ("rotation", "translation"):
                continue
            head = key in ("Head", "neck") and path == "rotation"
            if not head and key != "Hips" and not key.endswith(("Leg", "Foot", "ToeBase")):
                continue
            sampler = clip["samplers"][channel["sampler"]]
            acc = m.g["accessors"][sampler["output"]]
            view = m.g["bufferViews"][acc["bufferView"]]
            start = view.get("byteOffset", 0)
            rest = node.get(path, [0, 0, 0, 1] if path == "rotation" else [0, 0, 0])
            if not isinstance(m.blob, bytearray):
                m.blob = bytearray(m.blob)
            data = np.tile(np.asarray(rest, dtype="<f4"), (acc["count"], 1))
            if head:
                original = np.frombuffer(m.blob, dtype="<f4", offset=start, count=data.size).reshape(
                    data.shape
                )
                data *= np.where((data * original).sum(1, keepdims=True) < 0, -1.0, 1.0)
                data *= 1 - glance
                data += original * glance
                data /= np.linalg.norm(data, axis=1, keepdims=True)
            assert data.nbytes == view["byteLength"]
            m.blob[start : start + data.nbytes] = data.tobytes()
            if "min" in acc:
                acc.update(min=data[0].tolist(), max=data[0].tolist())


def backwork(m, name):
    # The player can walk all the way around each Keeper.
    m.bone = 0
    if name == "atlas":
        # Split tails, gilt frog closure and a serial plate below the cap.
        for s in sides:
            m.tube(curve((s * 102, 571, -54), (s * 63, 501, -122), (0, 517, -88)), 4, gold)
            m.egg((s * 55, 543, -79), (9,) * 3, light, n=12)
            m.tube([(s * 5, 431, -74), (s * 16, 327, -90)], 3, leather)
        m.bone = 5
        m.egg((0, 764, -141), (55, 28, 7), bronze, 0.39)
        for x in range(-28, 29, 14):
            m.egg((x, 764, -148), (4, 14, 4), joint, n=12)
    elif name == "fern":
        # A herbarium folio with a pressed leaf and a stitched flap.
        m.egg((0, 414, -187), (107, 90, 33), leather, 0.4, n=36)
        m.egg((0, 456, -215), (109, 50, 15), "cloth:b46a38", 0.54)
        for s in sides:
            m.tube(curve((s * 68, 483, -213), (s * 96, 526, -179), (s * 109, 536, -103)), 10, leather)
            m.egg((s * 76, 400, -226), (13, 39, 6), wood, 0.5)
            disc(m, (s * 76, 391, -234), 8, 6, gold)
            m.leaf((0, 411, -235), (s * 32, 451, -239), 12, lime, 1)
        m.leaf((0, 413, -237), (0, 466, -238), 12, leaf, 2)
        for s in sides:
            m.egg((s * 96, 298, -176), (11,) * 3, gold, n=12)
    elif name == "gable":
        # Two leather ties secure the ladder and a copper hammer rests on the belt.
        for t in [-131, 54]:
            p = np.array([0, 515, -203]) + np.array([0.6, 0.8, 0]) * t
            m.barrel(p + [0, 0, -17], p + [0, 0, 154], 14, leather)
            m.egg(p + [0, 0, -17], (20, 20, 6), bronze)
        m.barrel((107, 227, -61), (134, 393, -69), 9, wood)
        m.barrel((89, 397, -69), (174, 384, -69), 19, bronze, power=0.54)
        m.ring((119, 316, -65), 17, 6, leather)
    elif name == "moss":
        for i, a in enumerate(np.linspace(-1.27, 1.27, 11)):
            x = 116 * sin(a)
            m.leaf(
                (x, 498, -71),
                (x * 1.29, 302 + i % 3 * 27, -136),
                41,
                [green, leaf, "leaf:5e912c"][i % 3],
                -28,
                lime,
            )
        m.bone = 5
        for j in range(14):
            a = j * 2.4
            m.leaf(
                (0, 709, -140), (135 * sin(a), 703 + 102 * cos(a), -139), 29, [leaf, green][j % 2], -16, lime
            )
        flower(m, (0, 709, -173), 29, "leaf:ffe188")
    elif name == "pylon":
        # Counterwound coils and a cable running down from the broadcast horn.
        for s in sides:
            m.barrel((s * 35, 521, -68), (s * 35, 647, -68), 22, ink)
            for i in range(7):
                m.ring((s * 35, 536 + i * 16, -68), 24, 5, bronze, n=20)
            m.tube(curve((s * 35, 646, -68), (s * 54, 690, -117), (0, 689, -58)), 6, joint)
    elif name == "sluice":
        # Twin return lines terminate in a mechanical pressure gauge.
        for s in sides:
            m.tube(curve((s * 150, 390, -182), (s * 165, 434, -329), (s * 58, 506, -271)), 17, bronze)
            m.barrel((s * 150, 395, -152), (s * 150, 395, -225), 27, sky)
        for r, z, c in [(98, -260, bronze), (87, -274, gold), (78, -283, milk)]:
            disc(m, (0, 510, z), r, 35, c, n=52)
        for t in np.linspace(-2, 2, 15):
            v = np.array([sin(t), cos(t), 0])
            p = np.array([0, 510, -301])
            m.barrel(p + v * 51, p + v * 66, 3, red if t > 1 else joint, n=8)
        m.tube([(0, 510, -309), (37, 555, -309)], [7, 2], red)
        disc(m, (0, 510, -310), 10, 7, joint)
    elif name == "tally":
        # Spring latch and book-keeper's satchel.
        m.egg((0, 413, -67), (114, 82, 48), wood, 0.52)
        m.egg((0, 443, -111), (111, 49, 15), leather, 0.37)
        m.barrel((-69, 423, -129), (69, 423, -129), 6, light)
        m.egg((0, 415, -133), (16, 24, 7), gold, 0.5)
        m.bone = 5
        m.egg((0, 744, -114), (104, 42, 14), "glaze:4bbaa9", 0.44)
        for i in range(3):
            m.egg((0, 723 + 18 * i, -128), (73, 5, 4), joint, 0.6)
    elif name == "tide":
        # A miniature cork life ring and four linen lashings.
        m.ring((0, 376, -115), 78, 19, "glaze:d95222", Z, n=64)
        m.ring((0, 376, -115), 104, 4, "cloth:dfb976", Z)
        for a in angles(4):
            p = np.array([0, 376, -115]) + np.array([sin(a), cos(a), 0]) * 78
            d = np.array([cos(a), -sin(a), 0]) * 17
            m.barrel(p - d, p + d, 21, milk)
    elif name == "tock":
        m.bone = 5
        disc(m, (0, 758, -162), 126, 21, bronze)
        disc(m, (0, 758, -175), 108, 15, joint)
        for x, y, r in [(-41, 777, 50), (39, 743, 36), (-18, 696, 28)]:
            a = np.array([x, y, -189])
            m.ring(a, r, 6, gold, Z)
            for i, t in enumerate(angles(16)):
                d = np.array([sin(t), cos(t), 0])
                m.barrel(a + d * (2 if i % 4 == 0 else r), a + d * (r + 10), 5, light, n=8)
            disc(m, a, 10, 23, bronze)
        m.ring((0, 758, -182), 117, 5, light, Z)
    elif name == "vega":
        # A stitched constellation arcs across the mantle.
        path = [(-83, 323, -194), (-49, 289, -210), (4, 338, -202), (60, 316, -201), (74, 361, -192)]
        m.tube(path, 2, light)
        for p in path:
            m.egg(p, (7,) * 3, light, n=12)
        m.bone = 5
        m.ring((0, 670, -178), 60, 4, gold, Z)
        for t in angles(8):
            m.tube([(0, 670, -183), (sin(t) * 49, 670 + cos(t) * 49, -183)], [7, 1], gold)


def build(file):
    m = Model(file)
    name = file.name.split(".")[0].split("-")[1]
    if not m.g["asset"].setdefault("extras", {}).get("gesture"):
        standing(m, name)
        gestures(m, name)
        m.g["asset"]["extras"]["gesture"] = True
    designs[name](m)
    backwork(m, name)
    m.save()


designs = {
    "vega": vega,
    "fern": fern,
    "pylon": pylon,
    "sluice": sluice,
    "tally": tally,
    "moss": moss,
    "tide": tide,
    "tock": tock,
    "atlas": atlas,
    "gable": gable,
}
if __name__ == "__main__":
    for name in sys.argv[1:] or designs:
        for file in sorted(Path("assets/raw/models/final").glob("keeper-" + name + ".*glb")):
            build(file)
