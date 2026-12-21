"""The maker's pencil drawing of the little hedgehog bridge, half done (#984, journal page p-glasshouse-2, V24): a low
wooden footbridge arching over the glasshouse stream, its planks and handrail laid from the near bank to the middle
and stopping there, bare beams on to the far bank where the last planks lie stacked; a hedgehog waits on the near bank.
Same hand as drawing-of-you.py (pencil, graphite, light from the top left, diagonal hatching). Prints klad ops.

Focus: the gap where the planks stop, halfway over the water ("Finish it before winter." Then: "Next winter, then.").

Rebuild (assets/raw/story/pages/bridge-half-done.png, transparent, cropped to the drawing with 24 px round it):
  klad new bridge.klad --width 1040 --height 760 --background '#f3ecdc'
  python bridge-half-done.py | klad apply bridge.klad
  klad transform bridge.klad --layer l1 --move 40,0
  klad export bridge.klad -o full.png   (then crop to its bounding box, alpha over 8, with 24 px round it)
"""
import json, math, random

random.seed(24)
L = "l1"
G = "#3b3631"   # graphite
G2 = "#6d665d"  # light graphite
out = []


def stroke(d, size=4.0, color=G, pressure=(0.35, 1, 0.3), taper=(14, 30), opacity=1.0):
    out.append({"op": "stroke", "layer": L, "brush": "pencil", "size": size * 2.0, "color": color, "path": d,
                "pressure": [min(1, p * 1.5 + 0.2) for p in pressure], "taper": list(taper), "opacity": opacity})


def wob(v, a=2.2):
    return v + random.uniform(-a, a)


def line(pts, a=1.2):
    return "M" + " L".join(f"{wob(x, a):.1f} {wob(y, a):.1f}" for x, y in pts)


def ellipse_arc(cx, cy, rx, ry, a0, a1, n=24, a=1.6):
    pts = []
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((wob(cx + rx * math.cos(t), a), wob(cy + ry * math.sin(t), a)))
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)


# ── the bridge's two beams: a low arch from the near (left) bank to the far one; the back beam set up and to the right
A, C, B = (190, 560), (480, 300), (780, 556)
BACK = (64, -58)


def front(t, drop=0.0):
    x = (1 - t) ** 2 * A[0] + 2 * t * (1 - t) * C[0] + t * t * B[0]
    y = (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * C[1] + t * t * B[1]
    return x, y + drop


def back(t, drop=0.0):
    x, y = front(t, drop)
    return x + BACK[0], y + BACK[1]


def along(f, t0, t1, n=26, drop=0.0):
    return [f(t0 + (t1 - t0) * i / n, drop) for i in range(n + 1)]


# the far beam first (it sits behind), then the near one: its top edge, its bottom edge (a beam with some depth)
stroke(line(along(back, 0, 0.52, 14)), size=4.2, color=G, pressure=(0.5, 0.9, 0.6))
stroke(line(along(back, 0.5, 1, 14)), size=3.5, color=G2, pressure=(0.5, 0.8, 0.3))
stroke(line(along(back, 0.5, 1, 14, 12)), size=2.5, color=G2, pressure=(0.3, 0.6, 0.3))
stroke(line(along(front, 0, 1)), size=5, pressure=(0.6, 1, 0.6))
stroke(line(along(front, 0, 1, 26, 16)), size=4.5, pressure=(0.5, 0.9, 0.6))
for t in (0.0, 1.0):  # the beams' cut ends
    x, y = front(t)
    stroke(line([(x, y), (x + (-3 if t == 0 else 3), y + 16)]), size=4)

# ── the planks, laid from the near bank to just past the middle, a gap between each; then nothing
PLANK, STEP = 0.05, 0.06
t = 0.012
last = 0.0
while t + PLANK < 0.5:
    f0, f1, b0, b1 = front(t), front(t + PLANK), back(t + PLANK), back(t)
    stroke(line([f0, f1, b0, b1, f0], 0.9), size=3.6, pressure=(0.5, 0.9, 0.5), taper=(4, 8))
    # the plank's front edge, a little thickness facing us
    stroke(line([front(t, 6), front(t + PLANK, 6)], 0.6), size=3.2, color=G, taper=(2, 4))
    # the grain along the plank, a couple of light strokes from the near end to the far one
    for k in (0.33, 0.66):
        m0 = front(t + PLANK * k)
        m1 = back(t + PLANK * k)
        stroke(line([(m0[0] + (m1[0] - m0[0]) * 0.15, m0[1] + (m1[1] - m0[1]) * 0.15), (m0[0] + (m1[0] - m0[0]) * 0.7, m0[1] + (m1[1] - m0[1]) * 0.7)], 0.8),
               size=1.6, color=G2, pressure=(0.2, 0.5, 0.1), taper=(6, 10), opacity=0.8)
    last = t + PLANK
    t += STEP
# a single loose plank laid crooked across the bare beams, not yet nailed
lt = last + 0.07
stroke(line([front(lt - 0.01, -6), front(lt + 0.03, -4), back(lt + 0.05, -2), back(lt + 0.01, -4), front(lt - 0.01, -6)], 0.9), size=3.4)

# ── the handrail on the finished half: three posts on the near beam and a rail over them
POSTS = (0.03, 0.24, 0.45)
H = 92
for pt in POSTS:
    x, y = front(pt)
    stroke(line([(x, y), (x + 1, y - H)]), size=4.2, pressure=(0.6, 1, 0.5))
    stroke(line([(x + 6, y - 2), (x + 7, y - H + 4)]), size=2.2, color=G2, taper=(4, 8))
stroke(line([(x0, y0 - H) for x0, y0 in along(front, POSTS[0] - 0.01, POSTS[-1] + 0.02, 18)]), size=4.5, pressure=(0.6, 1, 0.7))
# a post set ready for the far half, leaning on the far bank (not yet up)
stroke(line([(884, 606), (930, 520)]), size=4)
stroke(line([(894, 608), (938, 526)]), size=3, color=G2)

# ── the far bank's stack of planks still to lay, and a hammer left on top
for i, (x, y) in enumerate(((790, 604), (794, 592), (788, 580))):
    stroke(line([(x, y), (x + 96, y - 8), (x + 98, y + 2), (x + 2, y + 10), (x, y)], 0.9), size=3.4, pressure=(0.5, 0.9, 0.5))
stroke(line([(810, 566), (856, 560)]), size=3.2)            # the hammer's handle
stroke(line([(856, 554), (862, 568), (876, 566), (870, 552), (856, 554)], 0.6), size=3.6)  # its head

# ── the banks: the near one under the hedgehog, the far one under the stack; the stream runs off between them
stroke("M20 590 C 110 584 170 584 206 596 C 236 608 244 650 236 724", size=3.4, color=G, pressure=(0.3, 0.9, 0.4), taper=(40, 30))
stroke("M940 616 C 870 620 812 618 772 610 C 742 622 736 670 748 726", size=3.4, color=G, pressure=(0.3, 0.9, 0.4), taper=(40, 30))
# the stones the beams rest on
for cx, cy in ((196, 576), (776, 572)):
    stroke(ellipse_arc(cx, cy, 30, 13, 180, 360, 14), size=3.6)
    stroke(ellipse_arc(cx, cy, 30, 13, 0, 180, 14), size=2.6, color=G2)
# the water: a few loose ripples across the stream, and the arch's reflection broken up in it
for i in range(7):
    y = 640 + i * 13 + random.uniform(-2, 2)
    x0, x1 = 250 + i * 2, 728 - i * 2
    seg = x0 + random.uniform(0, 40)
    while seg < x1:
        e = min(x1, seg + random.uniform(36, 80))
        stroke(f"M{seg:.1f} {y:.1f} q {(e - seg) / 2:.1f} {random.uniform(-4, 4):.1f} {e - seg:.1f} 0", size=2.2,
               color=G2, pressure=(0.2, 0.6, 0.15), taper=(8, 12), opacity=0.85)
        seg = e + random.uniform(30, 60)
# a few grass tufts on the banks, leaning away from the bridge
for gx, gy, lean in ((30, 588, -1), (160, 586, -1), (900, 618, 1), (936, 614, 1)):
    for k in range(4):
        stroke(f"M{gx + k * 5} {gy} q {lean * 4} -14 {lean * (6 + k * 3)} {-(16 + k * 5)}", size=2.2, color=G2,
               pressure=(0.5, 0.6, 0.1), taper=(2, 10))

# ── the hedgehog on the near bank, nose to the bridge: a round back of spines, a pointed snout, a bright eye
HX, HY = 82, 552
stroke(ellipse_arc(HX, HY, 70, 46, 185, 345, 22), size=4.5, pressure=(0.5, 1, 0.5))   # its back
stroke(line([(HX - 60, HY + 4), (HX + 46, HY + 8)]), size=3.5)                        # its belly on the grass
stroke(f"M{HX + 50} {HY - 20} C {HX + 70} {HY - 16} {HX + 84} {HY - 6} {HX + 94} {HY + 2} C {HX + 82} {HY + 8} {HX + 64} {HY + 10} {HX + 46} {HY + 8}", size=4, taper=(4, 10))
stroke(ellipse_arc(HX + 94, HY + 1, 3.5, 3.5, 0, 360, 8, 0.3), size=5, taper=(0, 0))  # its nose
stroke(ellipse_arc(HX + 68, HY - 9, 4, 4, 0, 360, 8, 0.3), size=6, taper=(0, 0))      # its eye
for fx in (HX - 30, HX + 24):                                                         # little feet
    stroke(f"M{fx} {HY + 6} l -2 9 l 8 0", size=2.6, taper=(0, 4))
# the spines: short strokes out from the back, longer on top, laid back towards the tail
for i in range(36):
    a = math.radians(190 + 150 * i / 35 + random.uniform(-3, 3))
    r0x, r0y = HX + 60 * math.cos(a), HY + 38 * math.sin(a)
    ln = 16 + 11 * math.sin(math.radians(150 * i / 35)) + random.uniform(-3, 3)
    ang = a - math.radians(28)
    stroke(f"M{r0x:.1f} {r0y:.1f} l {ln * math.cos(ang):.1f} {ln * math.sin(ang):.1f}", size=2.6, color=G,
           pressure=(0.6, 0.8, 0.1), taper=(1, 8))


# ── shading: diagonal hatching on the beams' faces, under the arch on the water, and on the hedgehog's lower back
def hatch(x0, y0, x1, y1, inside, step=10, ang=-55, length=30, color=G2, size=2.3):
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


def beam_y(x):
    # the near beam's top at x (by search along the curve)
    best = min((abs(front(t / 200)[0] - x), front(t / 200)[1]) for t in range(201))
    return best[1]


beam_face = lambda x, y: 195 < x < 775 and beam_y(x) + 4 < y < beam_y(x) + 15
hatch(200, 400, 760, 580, beam_face, step=5, length=10, size=1.8)
spines = lambda x, y: ((x - HX) / 56) ** 2 + ((y - HY) / 34) ** 2 < 1 and y > HY - 14 and x > HX - 10
hatch(HX - 20, HY - 20, HX + 60, HY + 8, spines, step=6, length=12, size=2)

for o in out:
    print(json.dumps(o))
