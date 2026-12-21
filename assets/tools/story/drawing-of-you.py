"""The maker's pencil drawing of Bloombot (#982, journal page p-park-2): a small round robot holding a watering can,
a sparrow sitting on its head. Prints klad ops (JSON lines) for `klad apply`.

Rebuild (assets/raw/story/pages/drawing-of-you.png, transparent, cropped to the drawing with 24 px round it):
  klad new drawing.klad --width 960 --height 860 --background '#f3ecdc'
  python drawing-of-you.py | klad apply drawing.klad
  klad transform drawing.klad --layer l1 --move -40,-90
  klad export drawing.klad -o full.png   (then crop to its bounding box)
"""
import json, math, random

random.seed(7)
L = "l1"
G = "#3b3631"   # graphite
G2 = "#6d665d"  # light graphite
out = []

def stroke(d, size=4.0, color=G, pressure=(0.35, 1, 0.3), taper=(14, 30), opacity=1.0):
    out.append({"op": "stroke", "layer": L, "brush": "pencil", "size": size * 2.0, "color": color, "path": d,
                "pressure": [min(1, p * 1.5 + 0.2) for p in pressure], "taper": list(taper), "opacity": opacity})

def wob(v, a=2.2):
    return v + random.uniform(-a, a)

def ellipse_arc(cx, cy, rx, ry, a0, a1, n=24, a=1.6):
    pts = []
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((wob(cx + rx * math.cos(t), a), wob(cy + ry * math.sin(t), a)))
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)

def poly(pts, a=1.2):
    return "M" + " L".join(f"{wob(x, a):.1f} {wob(y, a):.1f}" for x, y in pts)

# ── the body: round, drawn as two loose passes (a sketcher's line), heavier on the shadow side (lower right)
stroke(ellipse_arc(440, 505, 172, 160, 150, 330, 40), size=4.5, pressure=(0.4, 0.8, 0.5))
stroke(ellipse_arc(440, 505, 172, 160, -30, 150, 40), size=6, pressure=(0.6, 1, 0.7))
stroke(ellipse_arc(442, 508, 168, 157, 200, 300, 20), size=3, color=G2, pressure=(0.2, 0.5, 0.2))
# the face: a rounded screen on the front
stroke(poly([(360, 440), (372, 425), (508, 422), (522, 438), (526, 512), (512, 528), (372, 530), (358, 514), (360, 440)], 1.0), size=4)
# happy eyes, curved up
stroke("M392 488 Q 408 466 424 488", size=6, pressure=(0.5, 1, 0.5), taper=(6, 8))
stroke("M458 488 Q 474 466 490 488", size=6, pressure=(0.5, 1, 0.5), taper=(6, 8))
# a seam round its middle and two bolts
stroke(ellipse_arc(440, 560, 166, 40, 10, 170, 24), size=3, color=G2, pressure=(0.3, 0.7, 0.3))
for x, y in ((300, 520), (582, 520)):
    stroke(ellipse_arc(x, y, 7, 7, 0, 360, 12, 0.6), size=3)

# ── legs and feet, and the ground under them
for x in (390, 488):
    stroke(poly([(x - 14, 655), (x - 16, 712)]), size=4)
    stroke(poly([(x + 14, 655), (x + 16, 712)]), size=4.5)
    stroke(ellipse_arc(x, 722, 34, 14, 180, 360, 14) + " " + ellipse_arc(x, 722, 34, 14, 0, 180, 14)[1:].replace("M", "L", 1), size=4.5)
stroke("M300 744 C 380 750 520 752 640 742", size=3, color=G2, pressure=(0.2, 0.6, 0.1), taper=(40, 80))

# ── arms: the left one down by its side, the right one out holding the can's handle
stroke("M282 540 C 255 575 248 605 252 628", size=4.5)
stroke("M296 556 C 274 588 270 610 272 630", size=4)
stroke(ellipse_arc(262, 640, 18, 15, 0, 360, 14, 0.8), size=4)
stroke("M600 528 C 632 532 652 540 668 552", size=4.5)
stroke("M594 548 C 622 552 640 560 654 570", size=4)

# ── the watering can: a drum, its handle up top (in the hand), a long spout with a rose
stroke(poly([(640, 590), (642, 690), (770, 692), (772, 592)], 1.4), size=5, pressure=(0.6, 1, 0.6))
stroke(ellipse_arc(706, 590, 66, 14, 180, 360, 18), size=4)
stroke(ellipse_arc(706, 590, 66, 14, 0, 180, 18), size=3, color=G2)
stroke("M652 584 C 650 540 700 520 742 560", size=5, pressure=(0.5, 1, 0.6))
stroke(ellipse_arc(662, 562, 15, 13, 0, 360, 12, 0.8), size=4)  # the hand round the handle
stroke("M770 640 L 858 556", size=4.5)
stroke("M770 662 L 864 572", size=4.5)
stroke(poly([(852, 544), (884, 566), (872, 586), (846, 566), (852, 544)], 0.8), size=4.5)
for i in range(4):
    stroke(f"M{884 + i * 3} {568 + i * 6} l 18 {6 + i * 3}", size=2, color=G2, pressure=(0.2, 0.5, 0.1), taper=(2, 8))
# a few drops from the rose
for x, y in ((905, 600), (915, 630), (898, 655)):
    stroke(f"M{x} {y} q -4 10 0 14 q 4 -4 0 -14", size=2.5, color=G2, taper=(0, 0))

# ── the sparrow on top of its head: round body, little head looking right, tail cocked back
stroke(ellipse_arc(432, 328, 52, 30, 160, 380, 26), size=4.5)
stroke(ellipse_arc(482, 300, 22, 20, 120, 420, 18, 0.8), size=4.5)
stroke("M502 296 L 520 302 L 502 308", size=4, taper=(2, 4))
stroke(ellipse_arc(488, 296, 3.5, 3.5, 0, 360, 8, 0.3), size=5, taper=(0, 0))
stroke("M384 318 L 342 296 L 348 314 L 384 330", size=4)
stroke("M410 322 C 430 312 452 314 466 330", size=3, color=G2)  # the wing
stroke("M402 334 C 424 346 452 348 470 336", size=3, color=G2)
for x in (420, 446):
    stroke(f"M{x} 356 l -4 14 m 4 -14 l 6 13", size=2.5, taper=(0, 4))

# ── shading: diagonal hatching on the body's shadow side (lower right) and the can's right side
def hatch(x0, y0, x1, y1, inside, step=11, ang=-55, length=34, color=G2, size=2.4):
    a = math.radians(ang)
    dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
    y = y0
    while y < y1:
        x = x0
        while x < x1:
            cx, cy = x + random.uniform(-3, 3), y + random.uniform(-3, 3)
            if inside(cx, cy):
                stroke(f"M{cx - dx:.1f} {cy - dy:.1f} L{cx + dx:.1f} {cy + dy:.1f}", size=size, color=color,
                       pressure=(0.25, 0.7, 0.2), taper=(6, 12), opacity=0.85)
            x += step * 2.2
        y += step

body = lambda x, y: ((x - 440) / 160) ** 2 + ((y - 505) / 150) ** 2 < 1 and (x - 440) + (y - 505) * 0.9 > 70 and not (355 < x < 530 and 420 < y < 532)
hatch(300, 400, 620, 670, body)
can = lambda x, y: 712 < x < 764 and 600 < y < 686
hatch(700, 596, 770, 690, can, step=12, length=26)
bird = lambda x, y: ((x - 432) / 46) ** 2 + ((y - 338) / 18) ** 2 < 1 and y > 336
hatch(380, 330, 480, 360, bird, step=7, length=14, size=2)

for o in out:
    print(json.dumps(o))
