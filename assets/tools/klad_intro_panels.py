"""The intro's painted story panels (#979), as klad ops.

    python assets/tools/klad_intro_panels.py <panel 1-4> <stage>

Stages, applied in this order by klad_intro_panels.sh:
  base     vector masses and painted detail, under the brushwork
  (klad paintover lays the brushwork over all of it)
  accents  crisp light, small shapes and glows that sit on top of the brushwork

What each panel shows comes from docs/story/script.md, "1. The painted panels". No people anywhere; the maker
is shown only through his things.
"""
from __future__ import annotations

import math
import random
import sys

from klad_intro_lib import (BOT, H, W, Ops, alpha, blob, bloombot_body, bloombot_head, limb, lin, line_d, mix, pylon_slumped,
                            poly_d, r1, rad, smooth_d, wobble)


# =================================================================================================
# Panel 1: The city that ran all night. The island from the sea at dusk, crowded with grey towers.
# Chimneys smoke, the Signal Mast blinks red at the top of Mast Row, pipes run down into the ground
# like roots, small lit windows, and tiny robot shapes hard at work on the quay.
# =================================================================================================

P1_HORIZON = 690
P1_WATER = 826      # where the island meets the sea
P1_X0, P1_X1 = 190, 1740


def p1_ground(x: float) -> float:
    """The streets' line on the island's hill: the city climbs towards the middle."""
    t = max(-1.0, min(1.0, (x - 1000) / 800))
    return 712 - 78 * (1 - t * t)


def p1_towers(rng: random.Random):
    """Three rows of towers, back to front: (x, w, top, row, kind)."""
    towers = []
    rows = [  # row, x range, count, height range (above the ground), width range
        (0, (330, 1620), 20, (300, 400), (46, 92)),
        (1, (280, 1680), 22, (180, 300), (40, 88)),
        (2, (250, 1700), 19, (90, 200), (46, 108)),
    ]
    for row, (x0, x1), count, (h0, h1), (w0, w1) in rows:
        xs = sorted(rng.uniform(x0, x1) for _ in range(count))
        for x in xs:
            w = rng.uniform(w0, w1)
            top = p1_ground(x) - rng.uniform(h0, h1)
            kind = rng.choice(["flat", "flat", "step", "step", "roof", "tank"])
            towers.append((x, w, top, row, kind))
    return towers


ROW_COL = ["#554c6a", "#443d55", "#332d3e"]
ROW_LIT = ["#7a6680", "#68566c", "#54424f"]  # the dusk side of each row (the glow is to the right)


def tower_shape(x, w, top, kind, base, rng):
    """A tower outline from `top` down to `base`, as polygon points."""
    l, r = x - w / 2, x + w / 2
    if kind == "step":
        s = w * rng.uniform(0.18, 0.3)
        h = rng.uniform(26, 60)
        return [(l, base), (l, top + h), (l + s, top + h), (l + s, top), (r - s, top), (r - s, top + h), (r, top + h), (r, base)]
    if kind == "roof":
        return [(l, base), (l, top + 22), (x, top - 18), (r, top + 22), (r, base)]
    if kind == "tank":
        return [(l, base), (l, top + 14), (l + w * 0.15, top), (r - w * 0.15, top), (r, top + 14), (r, base)]
    return [(l, base), (l, top), (r, top), (r, base)]


P1_CHIMNEYS = [(560, 300, 20), (660, 360, 16), (1080, 250, 22), (1310, 320, 18), (1570, 420, 18), (440, 440, 16)]
P1_MAST = (770, 108)  # x, top: the Signal Mast at the top of Mast Row
P1_CLOCK = (1190, 262)


def panel1(stage: str) -> Ops:
    o = Ops()
    rng = random.Random(1979)
    towers = p1_towers(rng)
    if stage == "base":
        o.layer("sketch", visible=False)
        o.path("sketch", poly_d([(520, 80), (1460, 80), (1520, 860), (460, 860)]), "#000000", id="focus")
        o.path("sketch", poly_d([(200, 640), (1760, 640), (1800, 900), (160, 900)]), "#000000", id="zone")
        # sky and sea
        o.layer("sky")
        o.rect("sky", 0, 0, W, P1_HORIZON + 4, lin(0, 0, 0, P1_HORIZON, [
            (0, "#1c2244"), (0.35, "#363660"), (0.62, "#7e5878"), (0.85, "#d4826c"), (1, "#f2b478")]))
        o.ellipse("sky", 1520, 680, 600, 240, rad(1520, 680, 600, [(0, "#ffd9a0c0"), (0.45, "#f7a27450"), (1, "#f0906000")]))
        for (cx, cy, rx, ry) in [(330, 430, 320, 22), (1360, 360, 420, 26), (860, 220, 280, 16), (1700, 520, 240, 16), (150, 570, 200, 14)]:
            o.path("sky", blob(cx, cy, rx, ry, rng, lumps=12, amp=0.25),
                   lin(0, cy - ry, 0, cy + ry, [(0, "#4e4268"), (0.6, "#a2667a"), (1, "#eea07a")]), blur=5)
        o.layer("sea")
        o.rect("sea", 0, P1_HORIZON, W, H - P1_HORIZON, lin(0, P1_HORIZON, 0, H, [
            (0, "#dc9c7a"), (0.12, "#9c6a7a"), (0.4, "#4a4668"), (1, "#1a1e34")]))
        o.ellipse("sea", 1520, 750, 540, 80, rad(1520, 750, 540, [(0, "#f6bb84a0"), (1, "#f6bb8400")]))
        o.path("sea", smooth_d([(0, 692), (520, 690), (1300, 691), (1920, 689), (1920, 697), (0, 697)]), "#6a5878", blur=2)
        # the city: back towers, haze, middle and front towers, landmarks
        o.layer("city")
        for row in range(3):
            col, lit = ROW_COL[row], ROW_LIT[row]
            for (x, w, top, rr, kind) in towers:
                if rr != row:
                    continue
                base = p1_ground(x) + 40
                pts = tower_shape(x, w, top, kind, base, rng)
                o.path("city", poly_d(wobble(pts, rng, 1.2, 30)), lin(x - w / 2, 0, x + w / 2, 0, [(0, col), (0.62, col), (1, lit)]))
                if row >= 1:
                    for fy in range(int(top + 30), int(base), int(rng.uniform(26, 40))):
                        o.rect("city", x - w / 2 + 2, fy, w - 4, 2, alpha("#241f2c", 0.35))
                if kind == "flat" and rng.random() < 0.5:  # roof clutter: an aerial, a water tank
                    if rng.random() < 0.5:
                        o.rect("city", x - w * 0.2, top - rng.uniform(20, 46), 2.5, 46, col)
                    else:
                        tx = x + rng.uniform(-w * 0.25, w * 0.1)
                        o.rect("city", tx, top - 18, 16, 12, col, radius=3)
                        o.rect("city", tx + 2, top - 8, 2, 8, col)
                        o.rect("city", tx + 12, top - 8, 2, 8, col)
            if row == 0:
                o.rect("city", 200, 120, 1560, 620, lin(0, 120, 0, 740, [(0, "#8a6f8a00"), (1, "#a0707a2a")]))
            if row == 1:
                # landmarks stand in the middle rows: Solar Spire, Clock Tower, Observatory, Glasshouse
                g = p1_ground(968) + 40
                o.poly("city", [(946, g), (946, 300), (960, 268), (968, 64), (976, 268), (990, 300), (990, g)],
                       lin(946, 0, 990, 0, [(0, "#4a4356"), (0.7, "#4a4356"), (1, "#7a6878")]))
                cx, ct = P1_CLOCK
                o.rect("city", cx - 40, ct - 6, 80, p1_ground(cx) + 40 - ct, lin(cx - 40, 0, cx + 40, 0, [(0, "#463f4f"), (0.7, "#463f4f"), (1, "#6c5c6c")]))
                o.poly("city", [(cx - 46, ct), (cx, ct - 66), (cx + 46, ct)], "#3c3646")
                o.path("city", f"M1392 412 A72 60 0 0 1 1536 412 Z", lin(1392, 0, 1536, 0, [(0, "#564e64"), (1, "#8a7488")]))
                o.rect("city", 1384, 410, 160, p1_ground(1464) + 40 - 410, "#4a4354")
                o.path("city", f"M370 520 A70 52 0 0 1 510 520 Z", lin(370, 0, 510, 0, [(0, "#585a6a"), (1, "#807a88")]))
                for k in range(1, 6):
                    xx = 370 + k * 140 / 6
                    o.path("city", f"M{r1(xx)} 520 Q{r1(440 + (xx - 440) * 0.6)} 470 440 468", "none", stroke={"paint": "#3e3e4c", "width": 1.6})
                o.rect("city", 362, 518, 156, p1_ground(440) + 40 - 518, "#4a4758")
        for (cx, top, w) in P1_CHIMNEYS:
            base = p1_ground(cx) + 40
            o.poly("city", [(cx - w / 2, base), (cx - w / 2 - 1, top), (cx + w / 2 + 1, top), (cx + w / 2, base)], "#363040")
            o.rect("city", cx - w / 2 - 3, top - 4, w + 6, 8, "#2a2532")
            o.rect("city", cx - w / 2 - 1, top + 20, w + 2, 4, "#8a4a40")
        # the island's rock: a lumpy cliff from under the streets down to the water, lit warm on its right
        o.layer("rock")
        top = [(x, p1_ground(x) + 22 + rng.uniform(-4, 4)) for x in range(P1_X0 + 60, P1_X1 - 40, 36)]
        cliff = [(110, P1_WATER + 4), (P1_X0, 772), (P1_X0 + 40, 728)] + top + [(P1_X1, 724), (P1_X1 + 50, 780), (1830, P1_WATER + 6)]
        o.path("rock", smooth_d(wobble(cliff, rng, 3, 40)), lin(0, 620, 0, P1_WATER, [(0, "#54434f"), (0.5, "#43363f"), (1, "#2c2432")]))
        o.path("rock", smooth_d([(x, y + 2) for (x, y) in top] + [(P1_X1 - 60, 742)] + [(x, y + 16) for (x, y) in reversed(top)]),
               lin(P1_X0, 0, P1_X1, 0, [(0, "#6a5560"), (0.7, "#7a5a62"), (1, "#a06c66")]))
        for i in range(26):  # ledges and cracks
            x = rng.uniform(P1_X0 + 30, P1_X1 - 30)
            y = rng.uniform(p1_ground(x) + 40, P1_WATER - 12)
            ln = rng.uniform(30, 110)
            o.path("rock", f"M{r1(x)} {r1(y)} Q{r1(x + ln / 2)} {r1(y + rng.uniform(-6, 6))} {r1(x + ln)} {r1(y + rng.uniform(-3, 8))}", "none",
                   stroke={"paint": alpha(rng.choice(["#211a24", "#7a5f66"]), 0.6), "width": r1(rng.uniform(1.5, 3.5)), "cap": "round"})
        # the terrace wall the city stands on: worn stone with arches, along the top of the cliff
        xs = list(range(P1_X0 + 50, P1_X1 - 40, 30))
        band = [(x, p1_ground(x) + 4) for x in xs] + [(x, p1_ground(x) + 44) for x in reversed(xs)]
        o.path("rock", poly_d(wobble(band, rng, 1.5, 30)), lin(P1_X0, 0, P1_X1, 0, [(0, "#5c4c5c"), (0.65, "#665262"), (1, "#94686a")]))
        o.path("rock", line_d([(x, p1_ground(x) + 5) for x in xs]), "none", stroke={"paint": "#a07a7c", "width": 2.5})
        for x in range(P1_X0 + 70, P1_X1 - 60, 58):
            g = p1_ground(x)
            o.path("rock", f"M{x - 13} {r1(g + 44)} L{x - 13} {r1(g + 26)} A13 13 0 0 1 {x + 13} {r1(g + 26)} L{x + 13} {r1(g + 44)} Z", "#241c28")
        # facets of rock, each lit warm on its right where the dusk glow catches it
        for i in range(34):
            x = rng.uniform(P1_X0 + 20, P1_X1 - 20)
            y0 = p1_ground(x) + 50 + rng.uniform(0, 30)
            fw, fh = rng.uniform(40, 120), rng.uniform(40, P1_WATER - y0)
            pts = [(x, y0), (x + fw * 0.6, y0 + rng.uniform(-8, 8)), (x + fw, y0 + fh * 0.5), (x + fw * 0.7, y0 + fh), (x - fw * 0.1, y0 + fh)]
            o.path("rock", poly_d(pts), lin(x, 0, x + fw, 0, [(0, alpha("#2a2230", 0.5)), (0.7, alpha("#4a3a46", 0.4)), (1, alpha("#8a6266", 0.55))]))
        # the quay on the left: a stone pier with a crane and crates, where the robots work
        o.poly("rock", wobble([(40, 800), (420, 800), (432, 832), (30, 832)], rng, 1.5, 40), lin(0, 800, 0, 832, [(0, "#7a6068"), (0.2, "#54424c"), (1, "#2c2432")]))
        for cx0 in range(70, 420, 44):
            o.rect("rock", cx0, 801, 1.5, 30, alpha("#241c26", 0.6))
        for (bx, by, bw, bh) in [(250, 778, 26, 22), (276, 784, 20, 16), (262, 762, 18, 16), (360, 782, 24, 18)]:
            o.rect("rock", bx, by, bw, bh, lin(bx, 0, bx + bw, 0, [(0, "#5e4436"), (1, "#a07052")]))
        # the sea's ripples
        o.layer("ripples")
        for i in range(110):
            y = P1_HORIZON + 8 + (i / 110) ** 1.6 * (H - P1_HORIZON - 8)
            if P1_HORIZON + 20 < y < P1_WATER and 100 < rng.uniform(0, W) < 1840:
                continue
            x = rng.uniform(-100, W)
            ln = rng.uniform(80, 360) * (0.4 + (y - P1_HORIZON) / 500)
            c = "#f4c294" if (1150 < x < 1900 and y < 930) else rng.choice(["#6a5d86", "#2a2c48", "#806488"])
            o.path("ripples", f"M{r1(x)} {r1(y)} L{r1(x + ln)} {r1(y + rng.uniform(-1, 1))}", "none",
                   stroke={"paint": alpha(c, rng.uniform(0.35, 0.7)), "width": r1(1 + (y - P1_HORIZON) / 120), "cap": "round"})
        # the city's reflection: a dark, broken band under the island
        o.rect("ripples", 120, P1_WATER, 1700, 120, lin(0, P1_WATER, 0, P1_WATER + 120, [(0, "#2a2238b0"), (1, "#2a223800")]))
    elif stage == "mid":
        o.layer("pipes")
        # pipes: trunks from under the streets, down the cliff, splitting into roots that dig into the rock
        for k, (x0, w0) in enumerate([(330, 18), (560, 22), (760, 16), (930, 24), (1130, 18), (1330, 22), (1530, 17), (1650, 13)]):
            p1_pipe_root(o, "pipes", x0, p1_ground(x0) + 40, w0, random.Random(70 + k))
    elif stage == "accents":
        o.layer("lights")
        lit = []
        for (x, w, top, row, kind) in towers:
            if row == 0:
                continue
            base = p1_ground(x) + 18
            cols = max(2, int(w / 15))
            for fy in range(int(top + 28), int(base), 22 if row == 2 else 18):
                for c in range(cols):
                    if rng.random() < (0.36 if row == 2 else 0.22):
                        wx = x - w / 2 + 6 + c * (w - 12) / cols
                        lit.append((wx, fy, 5 if row == 2 else 4, 7 if row == 2 else 5))
        for (wx, wy, ww, wh) in lit:
            o.rect("lights", wx, wy, ww, wh, rng.choice(["#ffd27a", "#ffc560", "#ffe0a0", "#f6b050"]))
        cx, ct = P1_CLOCK
        o.ellipse("lights", cx, ct + 34, 24, 24, "#f8dc9a")
        o.ellipse("lights", cx, ct + 34, 24, 24, "none", stroke={"paint": "#3c3240", "width": 3})
        o.path("lights", f"M{cx} {ct + 34} L{cx} {ct + 18} M{cx} {ct + 34} L{cx + 11} {ct + 40}", "none", stroke={"paint": "#4a3a30", "width": 2.5, "cap": "round"})
        for i in range(7):
            o.rect("lights", 1406 + i * 18, 446, 8, 11, "#ffd27a")
        # lamps along the quay and a lit door in the cliff
        for lx in (90, 200, 330):
            o.rect("lights", lx, 772, 2, 28, "#2a2430")
            o.ellipse("lights", lx + 1, 770, 3.5, 3.5, "#ffe0a0")
        o.rect("lights", 1300, 770, 14, 20, "#ffc66a", radius=6)
        mx, mt = P1_MAST
        p1_mast(o, "lights", mx, p1_ground(mx) + 10, mt)
        # the crane on the quay, swinging a crate
        o.path("lights", "M140 800 L140 700 L300 690 M140 712 L270 694 M140 700 L120 720", "none", stroke={"paint": "#2e2836", "width": 4, "cap": "round"})
        o.path("lights", "M270 694 L270 730", "none", stroke={"paint": "#2e2836", "width": 1.5})
        o.rect("lights", 258, 730, 24, 18, "#8a5c42")
        # smoke from the chimneys, drifting right
        o.layer("smoke")
        for (cx, top, w) in P1_CHIMNEYS:
            srng = random.Random(int(cx))
            x, y, r = cx, top - 10, 13
            for i in range(9):
                a = 0.6 - i * 0.055
                o.path("smoke", blob(x, y, r * 1.35, r, srng, lumps=9, amp=0.2),
                       lin(0, y - r, 0, y + r, [(0, alpha("#d0a4a8", a)), (1, alpha("#6a5c78", a))]), blur=3 + i)
                x += r * 0.95 + i * 6
                y -= r * 0.7
                r *= 1.18
        o.layer("robots")
        for (rx, carry) in [(70, False), (176, True), (226, False), (312, True), (388, False)]:
            p1_robot(o, "robots", rx, 800, carry)
        for (rx, carry) in [(600, True), (980, False), (1340, True)]:  # on the steps and ledges of the streets
            p1_robot(o, "robots", rx, p1_ground(rx) + 24, carry)
        # window reflections in the sea, broken by ripples
        o.layer("reflect")
        for (wx, wy, ww, wh) in lit[::3]:
            ry = P1_WATER + (P1_WATER - wy) * 0.42 + rng.uniform(-4, 4)
            if ry > 1060:
                continue
            a = max(0.0, 0.5 - (ry - P1_WATER) / 520)
            o.rect("reflect", wx - 3, ry, ww + rng.uniform(4, 16), 2, alpha("#ffc870", a))
        for k in range(6):
            o.rect("reflect", mx - 8 + rng.uniform(-3, 3), P1_WATER + 30 + k * 26, 16 - k * 1.5, 3, alpha("#ff5a48", 0.55 - k * 0.07))
        o.layer("glow", blend="add", effects=[{"glow": {"radius": 18, "strength": 0.9}}])
        for (wx, wy, ww, wh) in lit[::2]:
            o.ellipse("glow", wx + ww / 2, wy + wh / 2, 7, 7, "#ffb04a40", blur=4)
        o.ellipse("glow", mx, mt - 6, 50, 50, rad(mx, mt - 6, 50, [(0, "#ff7060ff"), (0.4, "#ff302080"), (1, "#ff302000")]))
        o.ellipse("glow", mx, mt - 6, 7, 7, "#ffe8d8")
        cx, ct = P1_CLOCK
        o.ellipse("glow", cx, ct + 34, 44, 44, rad(cx, ct + 34, 44, [(0, "#ffcc7050"), (1, "#ffcc7000")]))
    return o


def p1_pipe_root(o: Ops, layer: str, x: float, y: float, w: float, rng: random.Random, depth: int = 0) -> None:
    """A pipe going down the cliff, bending, and splitting into thinner roots that go into the rock."""
    pts = [(x, y)]
    cx, cy = x, y
    ang = rng.uniform(-0.25, 0.25)
    while cy < P1_WATER - 6 and len(pts) < 8:
        ang += rng.uniform(-0.35, 0.35)
        ang = max(-0.9, min(0.9, ang))
        step = rng.uniform(16, 28)
        cx += math.sin(ang) * step
        cy += math.cos(ang) * step
        pts.append((cx, cy))
    if len(pts) < 2:
        return
    o.path(layer, smooth_d(pts, False), "none", stroke={"paint": "#1f181e", "width": r1(w + 3), "cap": "round", "join": "round"})
    o.path(layer, smooth_d(pts, False), "none", stroke={"paint": "#3a2c32", "width": r1(w), "cap": "round", "join": "round"})
    o.path(layer, smooth_d([(p[0] + w * 0.25, p[1]) for p in pts], False), "none",
           stroke={"paint": "#7a5248", "width": r1(max(1.2, w * 0.16)), "cap": "round"})
    if depth == 0:
        for (px, py) in pts[1:-1:2]:
            o.rect(layer, px - w * 0.62, py - 2, w * 1.24, 4, "#2a2026")
    if depth < 2 and w > 6 and len(pts) > 3:
        for k in range(rng.randint(1, 2)):
            i = rng.randint(len(pts) // 2, len(pts) - 1)
            bx, by = pts[i]
            p1_pipe_root(o, layer, bx, by, w * rng.uniform(0.45, 0.65), rng, depth + 1)


def p1_mast(o: Ops, layer: str, mx, mb, mt) -> None:
    """A tall lattice mast, narrowing to the top, with a red lamp."""
    col = "#3a3240"
    for side in (-1, 1):
        o.path(layer, f"M{r1(mx + side * 26)} {mb} L{r1(mx + side * 4)} {mt}", "none", stroke={"paint": col, "width": 4, "cap": "round"})
    n = 18
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        y0, y1 = mb + (mt - mb) * t0, mb + (mt - mb) * t1
        w0, w1 = 26 + (4 - 26) * t0, 26 + (4 - 26) * t1
        o.path(layer, f"M{r1(mx - w0)} {r1(y0)} L{r1(mx + w1)} {r1(y1)} M{r1(mx + w0)} {r1(y0)} L{r1(mx - w1)} {r1(y1)} M{r1(mx - w1)} {r1(y1)} L{r1(mx + w1)} {r1(y1)}",
               "none", stroke={"paint": col, "width": 1.6})
    o.rect(layer, mx - 14, mb - 50, 28, 6, col)
    o.rect(layer, mx - 2, mt - 34, 4, 34, col)
    o.ellipse(layer, mx, mt - 6, 6, 6, "#ff4a3a")


def p1_robot(o: Ops, layer: str, x: float, y: float, carry: bool) -> None:
    """A tiny working robot on the sea wall: a dark shape with a cyan eye, sometimes carrying a crate."""
    o.ellipse(layer, x, y - 15, 5.5, 5, "#2c2734")
    o.rect(layer, x - 4.5, y - 11, 9, 9, "#2c2734", radius=2)
    o.rect(layer, x - 4, y - 2, 3, 5, "#2c2734")
    o.rect(layer, x + 1, y - 2, 3, 5, "#2c2734")
    o.ellipse(layer, x + 2, y - 15, 1.6, 1.2, "#7ff0ff")
    if carry:
        o.rect(layer, x + 3, y - 14, 9, 7, "#7a5a3e")


# =================================================================================================
# Panel 2: The fog. The same city, years on, seen from its streets: the Old Cistern, a dry, cracked
# bowl, with grey fog pouring over its rim into the streets. The Clock Tower's clock shows twenty
# past four. The windows are dark. One robot (Pylon, the Mast Row Keeper) sits slumped against a lamp
# post, asleep.
# =================================================================================================

P2_HZ = 500            # eye level (the horizon, lost in fog)
P2_VP = 880            # vanishing point x
P2_F = 1400            # focal length, px
P2_EYE = 1.1         # eye height above the street (world units)
P2_CIS = (-0.3, 5.2, 2.1)   # the cistern: centre X, depth z, rim radius
P2_DEPTH = 0.32         # how deep the dry bowl is
P2_RIM = 0.12          # how high its rim stands above the street
P2_CLOCK = (1378, 214, 44)  # the clock face on screen: x, y, radius
P2_LAMP = 1600
P2_FOG = "#d9d0c9"


def p2_proj(X: float, z: float, h: float = 0.0):
    """A point on (or above, h > 0) the street, on screen."""
    return (P2_VP + P2_F * X / z, P2_HZ + P2_F * (P2_EYE - h) / z)


def p2_circle(R: float, h: float, n: int = 72, t0: float = 0.0, t1: float = math.tau):
    cx, cz, _ = P2_CIS
    return [p2_proj(cx + R * math.cos(t0 + (t1 - t0) * i / n), cz + R * math.sin(t0 + (t1 - t0) * i / n), h) for i in range(n + 1)]


def p2_fogged(c: str, z: float) -> str:
    """A colour at depth z, drowned in fog with distance."""
    return mix(c, P2_FOG, min(0.92, max(0.0, (z - 2.4) / 8.0) ** 0.8))


def panel2(stage: str) -> Ops:
    o = Ops()
    rng = random.Random(2020)
    ccx, ccz, R = P2_CIS
    rim_top = p2_circle(R + 0.24, P2_RIM)
    rim_in = p2_circle(R, P2_RIM)
    opening = poly_d(rim_in[:-1])
    if stage == "base":
        o.layer("sketch", visible=False)
        o.path("sketch", poly_d([(240, 520), (1500, 520), (1540, 1000), (200, 1000)]), "#000000", id="focus")
        o.path("sketch", poly_d([(1300, 220), (1780, 220), (1780, 1040), (1280, 1040)]) + " " + poly_d([(1300, 150), (1460, 150), (1460, 290), (1300, 290)]),
               "#000000", id="zone")
        # fog-thick sky, a pale sun lost in it
        o.layer("sky")
        o.rect("sky", 0, 0, W, P2_HZ + 80, lin(0, 0, 0, P2_HZ + 80, [(0, "#a19aa8"), (0.55, "#c2b8b7"), (1, P2_FOG)]))
        o.ellipse("sky", 470, 170, 320, 320, rad(470, 170, 320, [(0, "#f2e6cf80"), (0.3, "#e4d6c440"), (1, "#e4d6c400")]))
        o.ellipse("sky", 470, 170, 36, 36, "#f2e8d690", blur=6)
        # towers far off, windows dark, fading into the fog
        o.layer("towers")
        for row, (n, z) in enumerate([(13, 18.0), (10, 12.0)]):
            xs = sorted(rng.uniform(-60, 1980) for _ in range(n))
            for x in xs:
                if 1290 < x < 1470:
                    continue
                w = rng.uniform(0.6, 1.3) * P2_F / z
                top = P2_HZ + P2_F * (P2_EYE - rng.uniform(2.4, 4.6)) / z
                col = p2_fogged("#5e5258", z * 0.5)
                lit = p2_fogged("#8a7a78", z * 0.5)
                pts = [(x - w / 2, 640), (x - w / 2, top), (x + w / 2, top), (x + w / 2, 640)]
                if rng.random() < 0.4:  # a broken top
                    pts = [(x - w / 2, 640), (x - w / 2, top + 30), (x - w * 0.1, top), (x + w * 0.15, top + 40), (x + w / 2, top + 18), (x + w / 2, 640)]
                o.path("towers", poly_d(wobble(pts, rng, 1.5, 30)), lin(x - w / 2, 0, x + w / 2, 0, [(0, lit), (0.4, col), (1, col)]))
                dark = p2_fogged("#3e3238", z * 0.5)
                for fy in range(int(top + 24), 600, 24):
                    for c in range(max(2, int(w / 24))):
                        if rng.random() < 0.6:
                            o.rect("towers", x - w / 2 + 7 + c * 24, fy, 8, 11, dark)
        # the Signal Mast, dark now, far off on the left
        mx = 300
        for side in (-1, 1):
            o.path("towers", f"M{mx + side * 18} 600 L{mx + side * 3} 110", "none", stroke={"paint": "#7a6e76", "width": 3.5})
        for i in range(15):
            y0, y1 = 600 - i * 32, 600 - (i + 1) * 32
            w0, w1 = 18 - i * 1.0, 18 - (i + 1) * 1.0
            o.path("towers", f"M{r1(mx - w0)} {y0} L{r1(mx + w1)} {y1} M{r1(mx + w0)} {y0} L{r1(mx - w1)} {y1}", "none", stroke={"paint": "#7a6e76", "width": 1.6})
        # a nearer building on the left edge: dusty cream stone, windows dark, a corner broken off
        bl = [(-20, 760), (-20, 190), (150, 150), (196, 176), (230, 168), (250, 240), (262, 760)]
        o.path("towers", poly_d(wobble(bl, rng, 2, 40)), lin(0, 0, 262, 0, [(0, "#a89888"), (0.75, "#bcac98"), (1, "#8e7e74")]))
        for wy in range(240, 700, 74):
            for wx in (30, 110, 186):
                if wy < 250 and wx > 150:
                    continue
                o.rect("towers", wx, wy, 44, 54, "#4e4044", radius=4)
                o.rect("towers", wx - 4, wy + 54, 52, 6, "#cbbca6")
        o.path("towers", "M118 314 L128 336 L118 356 L136 368", "none", stroke={"paint": "#c8b8a2", "width": 2})
        # the Clock Tower
        kx, ky, kr = P2_CLOCK
        o.rect("towers", kx - 64, 152, 128, 520, lin(kx - 64, 0, kx + 64, 0, [(0, "#ab9f98"), (0.35, "#958984"), (1, "#7c7076")]))
        o.poly("towers", [(kx - 74, 156), (kx - 74, 144), (kx, 56), (kx + 74, 144), (kx + 74, 156)], lin(kx - 74, 0, kx + 74, 0, [(0, "#8a7a78"), (1, "#5e5258")]))
        o.rect("towers", kx - 78, 148, 156, 14, "#76686a")
        for wy in range(320, 600, 62):
            o.rect("towers", kx - 16, wy, 32, 38, "#5e5258", radius=16)
        o.ellipse("towers", kx, ky, kr + 9, kr + 9, "#76686a")
        o.ellipse("towers", kx, ky, kr, kr, rad(kx - 10, ky - 10, kr * 1.3, [(0, "#e8decc"), (1, "#c2b4a0")]))
        o.rect("towers", 0, 420, W, 260, lin(0, 420, 0, 680, [(0, "#d9d0c900"), (1, "#d9d0c9f0")]))
        # the street: worn cream pavers in running bond, orange dust in the joints, drowned in fog far off
        o.layer("street")
        o.rect("street", 0, 600, W, H - 600, lin(0, 600, 0, H, [(0, P2_FOG), (0.3, "#b88866"), (1, "#8e5a3c")]))
        pw, pd = 0.2, 0.15
        z, row = 2.0, 0
        while z < 9.0:
            z2 = z + pd * (1 + (z - 1.3) * 0.12)
            off = pw / 2 if row % 2 else 0
            Xmax = (W - P2_VP + 60) * z / P2_F
            Xmin = (-60 - P2_VP) * z / P2_F
            X = Xmin - (Xmin % pw) + off - pw
            while X < Xmax:
                mxw, mzw = X + pw / 2, (z + z2) / 2
                if math.hypot(mxw - ccx, mzw - ccz) > R:
                    a0, a1 = p2_proj(X + 0.006, z), p2_proj(X + pw - 0.006, z)
                    b0, b1 = p2_proj(X + 0.006, z2), p2_proj(X + pw - 0.006, z2)
                    if rng.random() > 0.04:
                        base = mix(rng.choice(["#dccfb6", "#d2c3a8", "#e2d5bc", "#c9b99c"]), "#c48656", rng.uniform(0, 0.25))
                        near, far = p2_fogged(mix(base, "#ffffff", 0.04), z), p2_fogged(mix(base, "#6a4a36", 0.1), z2)
                        o.poly("street", [(a0[0], a0[1] - 1), (a1[0], a1[1] - 1), (b1[0], b1[1] + 1), (b0[0], b0[1] + 1)], lin(0, a0[1], 0, b0[1], [(0, near), (1, far)]))
                        if z < 4 and rng.random() < 0.14:
                            t0 = rng.random()
                            o.path("street", line_d([(a0[0] + (a1[0] - a0[0]) * t0, a0[1] - 2), ((a0[0] + b1[0]) / 2 + rng.uniform(-5, 5), (a0[1] + b0[1]) / 2), (b0[0] + (b1[0] - b0[0]) * rng.random(), b0[1] + 2)]),
                                   "none", stroke={"paint": alpha("#6a4a36", 0.55), "width": 1.3})
                X += pw
            z, row = z2, row + 1
        # drifts of orange dust over the near pavers
        for i in range(18):
            dx, dy = rng.uniform(0, W), rng.uniform(860, 1190)
            o.path("street", blob(dx, dy, rng.uniform(60, 240), rng.uniform(8, 26), rng, lumps=9, amp=0.3), alpha("#c47a4c", rng.uniform(0.35, 0.65)), blur=6)
        for i in range(16):  # rubble
            rx, ry = rng.uniform(30, 560), rng.uniform(1000, 1170)
            rs = rng.uniform(10, 32)
            o.path("street", blob(rx, ry, rs, rs * 0.7, rng, lumps=6, amp=0.25), lin(rx, ry - rs, rx, ry + rs, [(0, "#dccab0"), (1, "#7a6250")]))
        for i in range(12):  # dead weeds in the joints
            tx, ty = rng.uniform(20, 1900), rng.uniform(820, 1180)
            for k in range(6):
                a = rng.uniform(-1.2, 1.2)
                ln = rng.uniform(14, 36) * (ty - 600) / 400
                o.path("street", f"M{r1(tx)} {r1(ty)} q{r1(math.sin(a) * ln * 0.4)} {r1(-ln * 0.6)} {r1(math.sin(a) * ln)} {r1(-ln)}", "none",
                       stroke={"paint": rng.choice(["#8a6a3e", "#a07c4e", "#6e563a"]), "width": 1.6, "cap": "round"})
        # the Old Cistern: its outer wall and rim, the deep inner wall and the cracked dry floor
        o.layer("cistern")
        front_out_lo = p2_circle(R + 0.24, 0.0, 48, math.pi, math.tau)
        front_out_hi = p2_circle(R + 0.24, P2_RIM, 48, math.pi, math.tau)
        o.poly("cistern", front_out_lo + list(reversed(front_out_hi)), lin(0, 700, 0, 860, [(0, "#b4a690"), (1, "#8e7e6c")]))
        o.poly("cistern", rim_top[:-1], lin(0, 600, 0, 840, [(0, p2_fogged("#d8ccb4", 6.5)), (1, "#d6c9b0")]))
        # the bowl's inside, clipped to the opening
        inner = {"type": "group", "clip": opening, "children": []}
        ch = inner["children"]
        ch.append({"type": "path", "d": opening, "fill": lin(0, 620, 0, 820, [(0, p2_fogged("#8a6a56", 5.5)), (1, "#6a4a3a")])})
        floor = p2_circle(R - 0.35, -P2_DEPTH)
        ch.append({"type": "path", "d": poly_d(floor[:-1]), "fill": lin(0, 640, 0, 900, [(0, p2_fogged("#c0703e", 6)), (1, "#c87a44")])})
        for k in range(1, 8):  # courses of stone on the inner wall
            ring = p2_circle(R - 0.05 * k, P2_RIM - (P2_RIM + P2_DEPTH) * k / 8, 48, 0, math.pi)
            ch.append({"type": "path", "d": line_d(ring), "fill": "none", "stroke": {"paint": alpha("#4a3428", 0.35), "width": 1.4}})
        # the dry floor: mud plates curled apart, dark cracks between them
        ch[-1]["fill"] = "#5a2c1a"
        sp = 0.26
        for gi in range(-9, 10):
            for gj in range(-9, 10):
                X = ccx + gi * sp + (gj % 2) * sp / 2 + rng.uniform(-0.05, 0.05)
                Z = ccz + gj * sp * 0.87 + rng.uniform(-0.05, 0.05)
                if math.hypot(X - ccx, Z - ccz) > R - 0.3:
                    continue
                pts = []
                for k in range(6):
                    a6 = k / 6 * math.tau + rng.uniform(-0.2, 0.2) + 0.5
                    rr = sp * rng.uniform(0.44, 0.56)
                    pts.append(p2_proj(X + math.cos(a6) * rr, Z + math.sin(a6) * rr, -P2_DEPTH))
                c = mix(rng.choice(["#c8784a", "#d08654", "#bf6c40", "#d4905e"]), P2_FOG, max(0.0, (Z - 4.0) / 9))
                ys = [q[1] for q in pts]
                ch.append({"type": "path", "d": poly_d(pts), "fill": lin(0, min(ys), 0, max(ys), [(0, mix(c, "#f0c8a0", 0.25)), (1, mix(c, "#7a3a22", 0.2))])})
        for i in range(7):  # fog lying in the bowl and welling from the cracks
            a7 = rng.uniform(0.1, math.pi - 0.1)
            fx, fy = p2_proj(ccx + math.cos(a7) * R * 0.75, ccz + math.sin(a7) * R * 0.55, -P2_DEPTH + 0.05)
            ch.append({"type": "path", "d": blob(fx, fy, rng.uniform(80, 180), rng.uniform(14, 30), rng, lumps=8, amp=0.3), "fill": "#ece6e0b0", "blur": 12})
        o.node("cistern", inner)
        o.path("cistern", line_d(rim_in[36:]), "none", stroke={"paint": "#e8dfcc", "width": 3})
        for k in range(30):  # the rim's blocks
            t = math.pi * (1 + (k + 0.5) / 30)
            a = p2_proj(ccx + (R + 0.24) * math.cos(t), ccz + (R + 0.24) * math.sin(t), 0)
            b = p2_proj(ccx + (R + 0.24) * math.cos(t), ccz + (R + 0.24) * math.sin(t), P2_RIM)
            c = p2_proj(ccx + R * math.cos(t), ccz + R * math.sin(t), P2_RIM)
            o.path("cistern", line_d([a, b, c]), "none", stroke={"paint": alpha("#6e5e50", 0.45), "width": 1.4})
        # fog: a bank behind, and tongues pouring over the front rim and out along the street
        o.layer("fog", opacity=0.94)
        o.rect("fog", -50, 520, W + 100, 120, lin(0, 520, 0, 640, [(0, "#d9d0c900"), (0.5, "#d9d0c9c0"), (1, "#d9d0c940")]), blur=16)
        for t in [0.1, 0.24, 0.4, 0.56, 0.7]:
            ang = math.pi * (1 + t)
            X0, Z0 = ccx + (R + 0.2) * math.cos(ang), ccz + (R + 0.2) * math.sin(ang)
            pts_l, pts_r = [], []
            for k in range(7):
                d = k * 0.3
                spread = 0.16 + d * 0.3
                X, Z = X0 + math.cos(ang) * d * 0.35, Z0 - d * 0.5
                h = P2_RIM + 0.05 if k == 0 else 0.02
                pts_l.append(p2_proj(X - spread, max(1.4, Z), h))
                pts_r.append(p2_proj(X + spread, max(1.4, Z), h))
            o.path("fog", smooth_d(pts_l + list(reversed(pts_r))), lin(0, pts_l[0][1], 0, pts_l[-1][1], [(0, "#f6f1ebe0"), (0.6, "#f0ebe590"), (1, "#ece6e000")]), blur=22)
        for i in range(10):  # low banks drifting across the street
            o.path("fog", blob(rng.uniform(-100, 1500), rng.uniform(880, 1060), rng.uniform(140, 320), rng.uniform(18, 40), rng, lumps=10, amp=0.25), "#efe9e470", blur=22)
    elif stage == "mid":
        # the lamp post, and Pylon asleep against it: drawn about the post's foot, lifted clear of the subtitles
        o.layer("lamp")
        o.offset = (0, -150)
        lx = P2_LAMP
        o.ellipse("lamp", lx - 20, 1146, 150, 22, "#5a3e2c60", blur=10)
        o.rect("lamp", lx - 26, 1080, 52, 70, lin(lx - 26, 0, lx + 26, 0, [(0, "#6e7a74"), (1, "#2e3632")]), radius=6)
        o.rect("lamp", lx - 12, 440, 24, 650, lin(lx - 12, 0, lx + 12, 0, [(0, "#7e8a84"), (0.4, "#4e5852"), (1, "#2a302c")]))
        for ry in (1060, 900, 620):
            o.rect("lamp", lx - 16, ry, 32, 12, "#3a423e", radius=4)
        o.path("lamp", f"M{lx} 452 C{lx - 10} 420 {lx - 40} 400 {lx - 90} 404", "none", stroke={"paint": "#3a423e", "width": 9, "cap": "round"})
        o.poly("lamp", [(lx - 118, 410), (lx - 62, 410), (lx - 70, 470), (lx - 110, 470)], lin(lx - 118, 0, lx - 62, 0, [(0, "#8a8a7e"), (1, "#5e625a")]))
        o.poly("lamp", [(lx - 112, 418), (lx - 68, 418), (lx - 74, 464), (lx - 106, 464)], lin(0, 418, 0, 464, [(0, "#6e6c64"), (1, "#4c4a46")]))
        o.path("lamp", f"M{lx - 100} 426 L{lx - 84} 452 L{lx - 92} 460", "none", stroke={"paint": "#b8b4a8", "width": 1.5})
        o.poly("lamp", [(lx - 124, 412), (lx - 90, 388), (lx - 56, 412)], "#3a423e")
        # dry vine wound up the post
        vy = 1080
        pts = []
        for k in range(16):
            pts.append((lx + math.sin(k * 1.3) * 16, vy - k * 26))
        o.path("lamp", smooth_d(pts, False), "none", stroke={"paint": "#7a5a3a", "width": 3, "cap": "round"})
        for (px, py) in pts[1::2]:
            o.path("lamp", blob(px + 8, py, 8, 4, rng, lumps=5, amp=0.2), "#9a7044")
        o.layer("keeper")
        o.ellipse("keeper", lx - 110, 1146, 190, 24, "#4a302490", blur=10)
        # the post's shade and the sleeper's own shadow behind it, so it stands off the pale street
        o.path("keeper", blob(lx - 70, 1000, 150, 170, rng, lumps=9, amp=0.15), "#6a4a3a70", blur=40)
        pylon_slumped(o, "keeper", lx - 34, 1134, 1.4)
        # the copper pipe it was holding when it fell asleep, still loose in its hand
        o.path("keeper", "M1404 1112 L1526 1064", "none", stroke={"paint": "#5e3a22", "width": 15, "cap": "round"})
        o.path("keeper", "M1404 1112 L1526 1064", "none", stroke={"paint": "#b8703e", "width": 11, "cap": "round"})
        o.path("keeper", "M1408 1106 L1522 1061", "none", stroke={"paint": "#e8a874", "width": 3, "cap": "round"})
        o.ellipse("keeper", 1468, 1080, 14, 9, "#6a5a50")
        # orange dust settled on the sleeper
        for i in range(60):
            o.ellipse("keeper", lx - 40 + rng.uniform(-200, 70), 1130 + rng.uniform(-230, 20), 1.6, 1.2, alpha("#c47a4c", 0.7))
        o.offset = None
    elif stage == "accents":
        o.layer("clock")
        kx, ky, kr = P2_CLOCK
        for k in range(12):
            a = k / 12 * math.tau
            r0 = kr * (0.78 if k % 3 else 0.7)
            o.path("clock", f"M{r1(kx + math.sin(a) * r0)} {r1(ky - math.cos(a) * r0)} L{r1(kx + math.sin(a) * kr * 0.9)} {r1(ky - math.cos(a) * kr * 0.9)}",
                   "none", stroke={"paint": "#4a3c34", "width": 3 if k % 3 == 0 else 1.8, "cap": "round"})
        # twenty past four: the minute hand on the 4, the hour hand a third of the way from 4 to 5
        ha = (4 + 20 / 60) / 12 * math.tau
        ma = 20 / 60 * math.tau
        o.path("clock", f"M{kx} {ky} L{r1(kx + math.sin(ha) * kr * 0.5)} {r1(ky - math.cos(ha) * kr * 0.5)}", "none", stroke={"paint": "#2e2420", "width": 5, "cap": "round"})
        o.path("clock", f"M{kx} {ky} L{r1(kx + math.sin(ma) * kr * 0.78)} {r1(ky - math.cos(ma) * kr * 0.78)}", "none", stroke={"paint": "#2e2420", "width": 3, "cap": "round"})
        o.ellipse("clock", kx, ky, 4, 4, "#2e2420")
        o.path("clock", f"M{kx - 30} {ky - 20} L{kx - 8} {ky + 6} L{kx - 16} {ky + 30}", "none", stroke={"paint": "#8a7a6c90", "width": 1.2})
        # fog pouring over the cistern's front rim and rolling out across the street, soft, over the brushwork
        o.layer("spill", opacity=0.9)
        ccx, ccz, R = P2_CIS
        for t in [0.06, 0.18, 0.31, 0.44, 0.57]:
            ang = math.pi * (1 + t)
            ux, uz = math.cos(ang), math.sin(ang)       # out from the centre
            tx, tz = -uz, ux                            # along the rim
            w0 = 0.16 + rng.uniform(0, 0.12)
            spine = [(R - 0.25, 0.16), (R + 0.05, P2_RIM + 0.1), (R + 0.3, P2_RIM * 0.6), (R + 0.45, 0.04)]
            for k in range(1, 6):
                spine.append((R + 0.45 + k * 0.28, 0.02))
            left, right = [], []
            for i, (rr, h) in enumerate(spine):
                w = w0 + max(0, i - 3) * 0.14
                bx, bz = ccx + ux * rr, ccz + uz * rr
                if bz < 2.2:
                    break
                left.append(p2_proj(bx - tx * w, bz - tz * w, h))
                right.append(p2_proj(bx + tx * w, bz + tz * w, h))
            ys = [q[1] for q in left]
            o.path("spill", smooth_d(left + list(reversed(right))),
                   lin(0, min(ys), 0, max(ys), [(0, "#f7f3eef0"), (0.45, "#f1ece6c0"), (1, "#ede7e100")]), blur=18)
        for i in range(9):  # wisps creeping across the street towards the sleeper
            fx, fy = rng.uniform(100, 1000), rng.uniform(960, 1100)
            o.path("spill", blob(fx, fy, rng.uniform(140, 300), rng.uniform(14, 30), rng, lumps=10, amp=0.3), "#efe9e480", blur=20)
        # weight at the edges: the near street and the corners sink into a warm shade
        o.layer("shade", blend="multiply")
        o.rect("shade", 0, 0, W, H, rad(820, 560, 1250, [(0, "#ffffff"), (0.55, "#fbf6f2"), (0.85, "#d8bca8"), (1, "#b08a74")]))
        o.rect("shade", 0, 1000, W, 200, lin(0, 1000, 0, H, [(0, "#ffffff00"), (1, "#a8806690")]))
    return o


# =================================================================================================
# Panel 3: One lamp. The maker's workshop on the mainland, at night. A desk lamp, a pencil, a page of
# drawings of a small round robot. On the bench, under a folded cloth, Bloombot lies asleep, eyes dark.
# A sparrow on the windowsill looks in. Through the window, across the bay, the dark island and the old
# causeway sinking into the water between. The chair is pushed back, empty: he has just stepped away.
# =================================================================================================

P3_WIN = (110, 150, 760, 720)    # window opening: x0, y0, x1, y1
P3_SEA = 520                     # the sea's horizon, seen through the window
P3_LAMP = (1120, 808)            # where the lamp's base stands on the bench
P3_LIGHT = (1110, 828)           # the middle of the lamp's pool of light
P3_BOT = (1330, 770)             # Bloombot's head, lying on the bench
P3_PAGE = (900, 836)


def p3_bench_y(x: float) -> float:
    """The bench's front edge: the top runs from y 760 at the back to this line."""
    return 884 + (x - 960) * -0.008


def panel3(stage: str) -> Ops:
    o = Ops()
    rng = random.Random(3003)
    wx0, wy0, wx1, wy1 = P3_WIN
    lx, ly = P3_LIGHT
    if stage == "base":
        o.layer("sketch", visible=False)
        o.path("sketch", poly_d([(700, 560), (1720, 560), (1720, 1000), (700, 1000)]), "#000000", id="focus")
        o.path("sketch", poly_d([(380, 520), (1920, 520), (1920, 1060), (380, 1060)]) + " " + poly_d([(560, 640), (740, 640), (740, 760), (560, 760)]),
               "#000000", id="zone")
        # the wall: dark boards, warmer near the lamp
        o.layer("wall")
        o.rect("wall", 0, 0, W, H, lin(0, 0, 0, H, [(0, "#1a1720"), (1, "#14121a")]))
        for x in range(0, W, 92):
            c = mix("#2a2228", "#3a2c28", rng.random())
            o.rect("wall", x + rng.uniform(-2, 2), 0, 90, 900, lin(x, 0, x + 90, 0, [(0, c), (0.94, c), (1, mix(c, "#141016", 0.5))]))
            for k in range(2):
                o.ellipse("wall", x + rng.uniform(20, 70), rng.uniform(60, 860), rng.uniform(4, 7), rng.uniform(2, 4), "#1e181e")
        # the lamp's light on the wall: a warm glow behind the bench
        o.ellipse("wall", lx + 40, 640, 760, 520, rad(lx + 40, 640, 760, [(0, "#b0784ab0"), (0.35, "#6a4430a0"), (0.7, "#3a262840"), (1, "#3a262800")]))
        # the night through the window: sky, moon, the sea, the dark island, the causeway sinking away
        o.layer("night")
        o.rect("night", wx0, wy0, wx1 - wx0, wy1 - wy0, lin(0, wy0, 0, P3_SEA, [(0, "#0e1630"), (0.7, "#1e2c52"), (1, "#34466e")]))
        o.rect("night", wx0, P3_SEA, wx1 - wx0, wy1 - P3_SEA, lin(0, P3_SEA, 0, wy1, [(0, "#22325a"), (1, "#0c1428")]))
        o.ellipse("night", 250, 250, 120, 120, rad(250, 250, 120, [(0, "#9ab4e060"), (1, "#9ab4e000")]))
        o.ellipse("night", 250, 250, 22, 22, rad(244, 244, 24, [(0, "#f4f6ff"), (1, "#c8d4f0")]))
        # moon glitter on the water
        for k in range(26):
            yy = P3_SEA + 6 + k * 7.5
            o.rect("night", 250 - (10 + k * 3) / 2 + rng.uniform(-14, 14), yy, 10 + k * 3 * rng.uniform(0.3, 1), 2, alpha("#b8cef0", 0.55 - k * 0.018))
        # the island, dark, its towers unlit
        isl = [(330, P3_SEA + 2), (360, P3_SEA - 14), (380, P3_SEA - 20)]
        x = 384
        while x < 720:
            w = rng.uniform(10, 24)
            hgt = rng.uniform(26, 80) * (1 - abs(x - 540) / 260 * 0.6)
            isl += [(x, P3_SEA - 20 - hgt), (x + w, P3_SEA - 20 - hgt)]
            x += w + rng.uniform(0, 4)
        isl[-1] = (min(isl[-1][0], wx1 + 20), isl[-1][1])
        isl += [(wx1 + 20, P3_SEA - 20), (wx1 + 20, P3_SEA + 2)]
        o.poly("night", isl, "#0a0f1e")
        o.rect("night", 500, P3_SEA - 150, 3, 70, "#0a0f1e")      # the mast, dark
        # the causeway: arches from the near shore out towards the island, lower and broken further out, then gone under
        o.ellipse("night", 300, P3_SEA + 90, 260, 110, rad(300, P3_SEA + 90, 260, [(0, "#4a6290a0"), (1, "#4a629000")]))
        for k in range(10):
            t = k / 9
            sc = 1 - t * 0.72
            ax = 130 + t * 250
            ay = wy1 - 70 - t * 120
            sink = t * t * 40 * sc + (10 * sc if k >= 6 else 0)
            aw, ah = 56 * sc, 50 * sc
            if k in (4, 7, 8):
                continue    # fallen spans
            o.path("night", f"M{r1(ax)} {r1(ay)} L{r1(ax)} {r1(ay - ah + sink)} L{r1(ax + aw)} {r1(ay - ah + sink)} L{r1(ax + aw)} {r1(ay)} "
                            f"L{r1(ax + aw * 0.84)} {r1(ay)} L{r1(ax + aw * 0.84)} {r1(ay - ah * 0.45 + sink)} A{r1(aw * 0.34)} {r1(ah * 0.34)} 0 0 0 {r1(ax + aw * 0.16)} {r1(ay - ah * 0.45 + sink)} L{r1(ax + aw * 0.16)} {r1(ay)} Z", "#080c18")
            o.rect("night", ax, ay - ah + sink, aw, 2.5 * sc + 1, alpha("#9ab0d8", 0.7))
            o.rect("night", ax - 4, ay - 1, aw + 8, 2, alpha("#8aa4d0", 0.45))
        # the window frame and sill
        o.layer("frame")
        fc = "#2c2224"
        o.path("frame", poly_d([(wx0 - 30, wy0 - 30), (wx1 + 30, wy0 - 30), (wx1 + 30, wy1 + 10), (wx0 - 30, wy1 + 10)]) + " " +
               poly_d([(wx0, wy0), (wx0, wy1), (wx1, wy1), (wx1, wy0)]), fc)
        o.rect("frame", (wx0 + wx1) / 2 - 8, wy0, 16, wy1 - wy0, fc)
        o.rect("frame", wx0, 430, wx1 - wx0, 14, fc)
        o.rect("frame", wx0 - 50, wy1 + 4, wx1 - wx0 + 100, 22, lin(0, wy1 + 4, 0, wy1 + 26, [(0, "#5a4234"), (1, "#2a1e1e")]))
        o.rect("frame", wx0 - 50, wy1 + 26, wx1 - wx0 + 100, 14, "#1a1418")
        # moonlight on the inner edges of the frame
        o.rect("frame", wx0, wy0, 4, wy1 - wy0, "#4a5a7a")
        o.rect("frame", (wx0 + wx1) / 2 - 8, wy0, 3, wy1 - wy0, "#4a5a7a")
        # a pegboard of tools on the wall behind the bench
        o.layer("tools")
        o.rect("tools", 1180, 250, 640, 440, lin(1180, 0, 1820, 0, [(0, "#5e4232"), (0.5, "#42302a"), (1, "#261c20")]))
        for px in range(1200, 1810, 26):
            for py in range(270, 680, 26):
                o.ellipse("tools", px, py, 2.2, 2.2, "#22181a")
        # spanners, pliers, a hand drill, screwdrivers, a coil of wire, a small saw
        for k, (tx, top, ln) in enumerate([(1230, 300, 150), (1262, 300, 128), (1292, 300, 110)]):
            o.path("tools", f"M{tx} {top} L{tx} {top + ln}", "none", stroke={"paint": "#8a8884", "width": 8, "cap": "round"})
            o.path("tools", f"M{tx - 9} {top + 4} A10 10 0 1 1 {tx + 9} {top + 4}", "none", stroke={"paint": "#8a8884", "width": 7})
        for k, tx in enumerate([1350, 1376, 1402, 1428]):
            o.rect("tools", tx - 5, 312, 10, 44, ["#b04a32", "#d8a040", "#3a6a8a", "#5a8a4a"][k], radius=4)
            o.path("tools", f"M{tx} 356 L{tx} {430 + k * 6}", "none", stroke={"paint": "#b8b8b4", "width": 3})
        o.path("tools", "M1500 300 L1478 420 M1510 300 L1532 420", "none", stroke={"paint": "#8a8a88", "width": 7, "cap": "round"})
        o.ellipse("tools", 1505, 300, 10, 10, "#6a6a68")
        o.ellipse("tools", 1620, 360, 54, 54, "none", stroke={"paint": "#b06a3a", "width": 5})
        o.ellipse("tools", 1620, 360, 44, 44, "none", stroke={"paint": "#9a5630", "width": 4})
        o.ellipse("tools", 1620, 360, 34, 34, "none", stroke={"paint": "#b06a3a", "width": 4})
        o.poly("tools", [(1240, 520), (1440, 500), (1440, 540), (1240, 556)], lin(1240, 0, 1440, 0, [(0, "#8a8682"), (1, "#5a5654")]))
        o.rect("tools", 1200, 506, 50, 56, "#6a3e26", radius=10)
        o.path("tools", "M1700 470 L1700 600 M1700 470 L1760 470 M1716 470 L1716 520", "none", stroke={"paint": "#7a5a40", "width": 10, "cap": "round"})
        # a rafter across the top of the wall
        o.rect("tools", 0, 0, W, 70, lin(0, 0, 0, 70, [(0, "#0e0a0e"), (1, "#20181c")]))
        o.rect("tools", 0, 66, W, 6, "#3a2a26")
        # the bench: thick boards on the top, a darker front with drawers, legs, the floor
        o.layer("bench")
        o.rect("bench", 0, 1000, W, 200, lin(0, 1000, 0, H, [(0, "#1e1618"), (1, "#100c10")]))
        for k in range(6):
            o.rect("bench", 0, 1010 + k * 34, W, 2, "#0c080c")
        o.poly("bench", [(360, 758), (W, 748), (W, p3_bench_y(W)), (320, p3_bench_y(320))], lin(0, 748, 0, 890, [(0, "#4a3426"), (1, "#7a5638")]))
        for k in range(1, 5):
            y = 758 + k * 26
            o.path("bench", f"M{360 - k * 9} {y} L{W} {y - 10 + k * 2}", "none", stroke={"paint": alpha("#2e2018", 0.6), "width": 1.6})
        o.poly("bench", [(320, p3_bench_y(320)), (W, p3_bench_y(W)), (W, p3_bench_y(W) + 24), (320, p3_bench_y(320) + 24)], "#5a3e2c")
        o.poly("bench", [(330, p3_bench_y(320) + 24), (W, p3_bench_y(W) + 24), (W, 1060), (330, 1070)], lin(0, 900, 0, 1070, [(0, "#2e2020"), (1, "#1a1216")]))
        for dx in (520, 860, 1500):
            o.rect("bench", dx, 930, 240, 90, "#241a1c", radius=4)
            o.rect("bench", dx + 104, 962, 32, 8, "#8a6a40", radius=3)
        o.rect("bench", 330, 1060, 40, 140, "#1a1216")
        # light: the lamp's pool on the bench and the moon's cool square on the floor and wall
        o.layer("pool", blend="add")
        o.ellipse("pool", lx, ly, 560, 170, rad(lx, ly, 560, [(0, "#a8703ca0"), (0.4, "#6a401c60"), (1, "#3a200a00")]))
        o.ellipse("pool", lx + 60, 560, 520, 400, rad(lx + 60, 560, 520, [(0, "#5a3a2050"), (1, "#5a3a2000")]))
        o.poly("pool", [(wx0 + 60, wy1 + 40), (wx1 + 40, wy1 + 40), (wx1 + 380, 1200), (wx0 + 260, 1200)], lin(0, wy1, 0, 1200, [(0, "#2a3a6050"), (1, "#2a3a6010")]))
    elif stage == "mid":
        o.layer("props")
        # the chair, pushed back from the bench and turned a little, empty, in the near shadow
        cc, ce = "#24181a", "#8a5a38"
        o.poly("props", [(1010, 1200), (1030, 1040), (1052, 1040), (1040, 1200)], cc)            # back legs
        o.poly("props", [(1296, 1200), (1284, 1036), (1306, 1036), (1326, 1200)], cc)
        o.poly("props", [(980, 1050), (1330, 1030), (1360, 1080), (950, 1104)], lin(0, 1030, 0, 1104, [(0, "#4a3226"), (1, "#24181a")]))   # seat
        o.path("props", "M980 1050 L1330 1030", "none", stroke={"paint": ce, "width": 3})
        o.poly("props", [(960, 1104), (972, 1104), (962, 1200), (946, 1200)], cc)                # front legs
        o.poly("props", [(1340, 1084), (1354, 1084), (1366, 1200), (1350, 1200)], cc)
        o.poly("props", [(1000, 1048), (1006, 800), (1030, 800), (1026, 1046)], "#2e2020")          # back posts
        o.poly("props", [(1290, 1032), (1284, 790), (1308, 790), (1314, 1030)], "#2e2020")
        o.poly("props", [(996, 806), (1314, 792), (1316, 846), (998, 860)], lin(0, 792, 0, 860, [(0, "#5a3c2a"), (1, "#2e2020")]))   # top rail
        o.path("props", "M996 806 L1314 792", "none", stroke={"paint": ce, "width": 4, "cap": "round"})
        for sx in (1080, 1150, 1220):                                                            # slats
            o.poly("props", [(sx, 858), (sx + 18, 857), (sx + 18, 1040), (sx, 1042)], "#2a1c1c")
            o.path("props", f"M{sx} 858 L{sx + 18} 857", "none", stroke={"paint": ce, "width": 2})
        # the page of drawings, its pencil, a rubber, a mug
        px, py = P3_PAGE
        page = [(px - 170, py - 62), (px + 110, py - 70), (px + 140, py + 40), (px - 150, py + 52)]
        o.poly("props", [(a + 6, b + 6) for a, b in page], "#1a121070", blur=4)
        o.poly("props", page, lin(px - 170, 0, px + 140, 0, [(0, "#d8c8a8"), (0.6, "#f4e8cc"), (1, "#e8d8b8")]))
        o.path("props", f"M{px + 160} {py + 30} L{px + 300} {py - 10}", "none", stroke={"paint": "#d8a830", "width": 9, "cap": "round"})
        o.path("props", f"M{px + 160} {py + 30} L{px + 146} {py + 34}", "none", stroke={"paint": "#3a3030", "width": 4, "cap": "round"})
        o.rect("props", px - 250, py - 20, 34, 18, "#c87a8a", radius=4)
        o.rect("props", 700, 770, 54, 62, lin(700, 0, 754, 0, [(0, "#4a6a7a"), (1, "#2a3a46")]), radius=6)
        o.ellipse("props", 727, 770, 27, 7, "#1e2a32")
        o.path("props", "M754 784 C778 784 778 816 754 816", "none", stroke={"paint": "#2a3a46", "width": 6})
        # the lamp: a heavy base, two arms, a deep shade turned down over the bench
        bx, by = P3_LAMP
        o.ellipse("props", bx, by, 52, 15, lin(bx - 52, 0, bx + 52, 0, [(0, "#6a7a5a"), (1, "#2a3226")]))
        o.path("props", f"M{bx} {by - 6} L{bx + 40} {by - 230} L{bx - 60} {by - 330}", "none", stroke={"paint": "#3e4a36", "width": 9, "cap": "round", "join": "round"})
        o.ellipse("props", bx + 40, by - 230, 9, 9, "#b08a48")
        o.node("props", {"type": "group", "transform": {"x": bx - 70, "y": by - 330, "rotate": -28}, "children": [
            {"type": "path", "d": "M-40 0 L-70 70 L70 70 L40 0 Z", "fill": lin(-70, 0, 70, 0, [(0, "#5a6e4a"), (0.5, "#3e4e34"), (1, "#222a1e")])},
            {"type": "ellipse", "cx": 0, "cy": 70, "rx": 70, "ry": 14, "fill": "#ffe8b0"},
            {"type": "rect", "x": -16, "y": -14, "w": 32, "h": 16, "radius": 6, "fill": "#3e4a36"}]})
        # Bloombot, asleep on its side under a folded cloth tucked up to its chin: its head and leaves show
        hx, hy = P3_BOT
        o.ellipse("props", hx + 190, 852, 300, 20, "#140c0c80", blur=8)
        cloth = [(hx + 52, 712), (hx + 130, 682), (hx + 240, 694), (hx + 340, 704), (hx + 400, 736), (hx + 420, 800), (hx + 430, 850),
                 (hx + 40, 856), (hx + 30, 820), (hx + 36, 760)]
        o.path("props", smooth_d(cloth), lin(hx + 30, 0, hx + 430, 0, [(0, "#ecd8b4"), (0.45, "#cdb690"), (1, "#7e6a50")]))
        for (a, b, c) in [((hx + 100, 704), (hx + 170, 770), (hx + 160, 850)), ((hx + 210, 696), (hx + 262, 764), (hx + 272, 850)),
                          ((hx + 310, 708), (hx + 340, 772), (hx + 370, 850))]:
            o.path("props", f"M{a[0]} {a[1]} Q{b[0]} {b[1]} {c[0]} {c[1]}", "none", stroke={"paint": alpha("#7a6248", 0.7), "width": 5, "cap": "round"})
        hem = [(hx + 120, 850), (hx + 430, 850), (hx + 450, 930), (hx + 390, 962), (hx + 310, 932), (hx + 230, 970), (hx + 150, 922)]
        o.path("props", smooth_d(hem), lin(0, 850, 0, 970, [(0, "#b8a07c"), (1, "#5e4c3a")]))
        o.path("props", f"M{hx + 60} 730 Q{hx + 140} 708 {hx + 220} 716", "none", stroke={"paint": alpha("#fff0d0", 0.6), "width": 4, "cap": "round"})
        bloombot_head(o, "props", hx - 10, hy + 6, 1.45, tilt=-78, light=(-1, -0.4), key="#ffe2b8", eyes="off", shade_col="#8e807e")
        # the sparrow on the sill, looking in at the lamp: back lit cool by the moon, front warm
        sx, sy = 650, P3_WIN[3] + 4
        o.node("props", {"type": "group", "transform": {"x": sx, "y": sy, "sx": 1.3, "sy": 1.3}, "children": [
            {"type": "path", "d": "M-30 -18 L-54 -30 L-50 -22 L-28 -12 Z", "fill": "#3a2a24"},
            {"type": "ellipse", "cx": -4, "cy": -20, "rx": 26, "ry": 17, "fill": lin(-30, -36, 20, 0, [(0, "#5a4a46"), (0.5, "#8a5e3c"), (1, "#c89a6a")])},
            {"type": "ellipse", "cx": 18, "cy": -38, "rx": 13, "ry": 12, "fill": lin(6, -50, 30, -26, [(0, "#4a3830"), (1, "#a8784e")])},
            {"type": "path", "d": "M29 -40 L38 -37 L29 -34 Z", "fill": "#2a2020"},
            {"type": "ellipse", "cx": 22, "cy": -41, "rx": 2.4, "ry": 2.4, "fill": "#0c0808"},
            {"type": "ellipse", "cx": 8, "cy": -14, "rx": 14, "ry": 8, "fill": "#d8b890"},
            {"type": "path", "d": "M-22 -26 Q-6 -34 12 -26", "fill": "none", "stroke": {"paint": "#3a2a22", "width": 3}},
            {"type": "path", "d": "M-2 -4 L-4 2 M6 -4 L6 2", "fill": "none", "stroke": {"paint": "#5a3a2a", "width": 2}}]})
    elif stage == "accents":
        # pencil drawings on the page: the little round robot, front and side, with leaves, and notes
        o.layer("drawing", opacity=0.85)
        px, py = P3_PAGE
        g = {"type": "group", "transform": {"x": px - 20, "y": py - 6, "rotate": -2, "sy": 0.82}, "children": []}
        ch = g["children"]
        pen = {"paint": "#5a5048", "width": 1.8, "cap": "round"}
        ch.append({"type": "ellipse", "cx": -80, "cy": -6, "rx": 34, "ry": 32, "fill": "none", "stroke": pen})
        ch.append({"type": "rect", "x": -104, "y": -18, "w": 48, "h": 28, "radius": 12, "fill": "none", "stroke": pen})
        ch.append({"type": "path", "d": "M-90 -6 q4 -5 8 0 M-76 -6 q4 -5 8 0", "fill": "none", "stroke": pen})
        ch.append({"type": "path", "d": "M-82 -38 C-90 -62 -112 -66 -116 -58 C-108 -46 -92 -40 -82 -38 M-78 -38 C-70 -62 -48 -66 -44 -58 C-52 -46 -68 -40 -78 -38", "fill": "none", "stroke": pen})
        ch.append({"type": "rect", "x": -100, "y": 28, "w": 40, "h": 40, "radius": 14, "fill": "none", "stroke": pen})
        ch.append({"type": "ellipse", "cx": -80, "cy": 46, "rx": 7, "ry": 7, "fill": "none", "stroke": pen})
        ch.append({"type": "ellipse", "cx": 30, "cy": 4, "rx": 26, "ry": 25, "fill": "none", "stroke": pen})
        ch.append({"type": "path", "d": "M50 -2 q8 6 0 14 M30 -21 C26 -40 10 -44 6 -38 C12 -28 22 -24 30 -21", "fill": "none", "stroke": pen})
        ch.append({"type": "path", "d": "M-40 -10 L4 -2 M-40 -10 l6 -4 M-40 -10 l6 5", "fill": "none", "stroke": {"paint": "#7a6a5e", "width": 1.3}})
        for k in range(5):
            ch.append({"type": "path", "d": f"M70 {-30 + k * 12} l{rng.uniform(30, 52)} 0", "fill": "none", "stroke": {"paint": "#8a7a6a", "width": 1.2}})
        ch.append({"type": "path", "d": "M68 40 C90 30 110 50 130 36", "fill": "none", "stroke": {"paint": "#8a7a6a", "width": 1.2}})
        o.node("drawing", g)
        # stars, and the lamp's glow
        o.layer("stars")
        for k in range(40):
            xx, yy = rng.uniform(P3_WIN[0] + 6, P3_WIN[2] - 6), rng.uniform(P3_WIN[1] + 6, P3_SEA - 120)
            if math.hypot(xx - 250, yy - 250) < 70 or abs(xx - 435) < 10 or abs(yy - 437) < 10:
                continue
            o.ellipse("stars", xx, yy, rng.uniform(0.8, 1.8), rng.uniform(0.8, 1.8), alpha("#e8eeff", rng.uniform(0.4, 0.9)))
        o.layer("glow", blend="add", effects=[{"glow": {"radius": 30, "strength": 0.8}}])
        bx, by = P3_LAMP
        o.ellipse("glow", bx - 64, by - 260, 70, 16, "#ffd89070", blur=8)
        o.ellipse("glow", lx, ly - 8, 320, 70, rad(lx, ly - 8, 320, [(0, "#ffb05c40"), (1, "#ffb05c00")]))
        o.ellipse("glow", 250, 250, 26, 26, "#c8d8ff30", blur=6)
        # a cool rim of moonlight on the sparrow's back and the window side of the cloth
        o.path("glow", "M626 682 Q640 670 660 672", "none", stroke={"paint": "#4a5a8060", "width": 3})
        # the dark around the edges
        o.layer("shade", blend="multiply")
        o.rect("shade", 0, 0, W, H, rad(lx + 80, 760, 1250, [(0, "#ffffff"), (0.5, "#f4ece6"), (0.8, "#9a8a9a"), (1, "#5a5068")]))
    return o


# =================================================================================================
# Panel 4: The boat. Dawn, mist on flat water. A small wooden boat with a lantern on its bow drifts away
# from the workshop's slipway on the mainland shore, out toward the island. Bloombot sits asleep in the
# bottom of the boat with a folded page tucked under one arm.
# =================================================================================================

P4_HZ = 600
P4_SUN = (1460, 590)
P4_BOAT = (1150, 720)    # where the boat is drawn on the canvas
P4_K = 1.45              # and how much bigger than its own coordinates
P4_LANTERN = (round(1150 + (1280 - 1120) * 1.45), round(720 + (586 - 700) * 1.45))


def p4_boat_hull():
    """The boat seen from behind and a little above, heading away to the right: rim (the opening), near side, transom."""
    rim = [(934, 690), (990, 716), (1080, 724), (1180, 712), (1262, 684), (1312, 652), (1268, 640), (1170, 638), (1060, 648), (970, 666)]
    side = [(934, 690), (946, 736), (1010, 760), (1110, 762), (1210, 740), (1280, 700), (1312, 652), (1262, 684), (1180, 712), (1080, 724), (990, 716)]
    transom = [(912, 676), (970, 666), (934, 690), (946, 736), (918, 726)]
    return rim, side, transom


def panel4(stage: str) -> Ops:
    o = Ops()
    rng = random.Random(4004)
    sx, sy = P4_SUN
    rim, side, transom = p4_boat_hull()
    if stage == "base":
        o.layer("sketch", visible=False)
        o.path("sketch", poly_d([(860, 480), (1560, 480), (1560, 860), (860, 860)]), "#000000", id="focus")
        o.path("sketch", poly_d([(760, 440), (1460, 440), (1460, 880), (760, 880)]), "#000000", id="zone")
        # dawn sky
        o.layer("sky")
        o.rect("sky", 0, 0, W, P4_HZ + 4, lin(0, 0, 0, P4_HZ, [(0, "#a9b2d0"), (0.4, "#d6c4cc"), (0.75, "#f2d0b4"), (1, "#fae2bc")]))
        o.ellipse("sky", sx, sy, 640, 360, rad(sx, sy, 640, [(0, "#fff2d0e0"), (0.25, "#fbdcaa90"), (1, "#f8d0a000")]))
        for (cx, cy, rx, ry) in [(420, 180, 380, 30), (1180, 140, 460, 26), (1700, 300, 300, 22), (760, 340, 300, 18)]:
            o.path("sky", blob(cx, cy, rx, ry, rng, lumps=12, amp=0.25), lin(0, cy - ry, 0, cy + ry, [(0, "#c6b6c8"), (1, "#f6d6c0")]), blur=8)
        # the island far off in the mist, its towers dark
        isl = [(1080, P4_HZ + 2), (1120, P4_HZ - 10)]
        x = 1130
        while x < 1800:
            w = rng.uniform(14, 30)
            hgt = rng.uniform(20, 70) * (1 - abs(x - 1440) / 380 * 0.7)
            isl += [(x, P4_HZ - 12 - hgt), (x + w, P4_HZ - 12 - hgt)]
            x += w + rng.uniform(0, 6)
        isl += [(1820, P4_HZ - 8), (1860, P4_HZ + 2)]
        o.poly("sky", isl, "#b49aa8")
        o.rect("sky", 1316, P4_HZ - 150, 3, 70, "#b49aa8")
        o.ellipse("sky", sx, sy + 6, 46, 46, "#fff6dcd0", blur=10)
        # the water: the sky again, darker and bluer towards us, very still
        o.layer("water")
        o.rect("water", 0, P4_HZ, W, H - P4_HZ, lin(0, P4_HZ, 0, H, [(0, "#f6dcbc"), (0.25, "#d8c0c4"), (0.6, "#a2a6c4"), (1, "#6a7498")]))
        o.ellipse("water", sx, P4_HZ + 60, 300, 240, rad(sx, P4_HZ + 60, 300, [(0, "#fff0cca0"), (1, "#fff0cc00")]))
        o.path("water", poly_d([(1080, P4_HZ + 1), (1860, P4_HZ + 1), (1820, P4_HZ + 16), (1120, P4_HZ + 14)]), "#d8c2c060", blur=3)
        for i in range(140):
            y = P4_HZ + 6 + (i / 140) ** 1.5 * (H - P4_HZ - 6)
            x = rng.uniform(-100, W)
            ln = rng.uniform(60, 300) * (0.5 + (y - P4_HZ) / 400)
            c = "#fff0d0" if abs(x + ln / 2 - sx) < 260 and y < 900 else rng.choice(["#c4b4c8", "#8a90b4", "#e8d4c8"])
            o.path("water", f"M{r1(x)} {r1(y)} L{r1(x + ln)} {r1(y)}", "none", stroke={"paint": alpha(c, rng.uniform(0.25, 0.5)), "width": r1(1 + (y - P4_HZ) / 160), "cap": "round"})
        # the workshop on the shore: a corner of cream stone, a slate roof, the window still lit
        o.layer("shore")
        o.poly("shore", [(-20, 860), (-20, 300), (300, 330), (318, 880)], lin(-20, 0, 318, 0, [(0, "#b4a08c"), (0.7, "#d8c4a4"), (1, "#a08c78")]))
        for k in range(14):
            y = 330 + k * 40
            o.path("shore", f"M-20 {y} L{318} {y + 20 + k * 0.6}", "none", stroke={"paint": alpha("#8a7664", 0.4), "width": 2})
            for j in range(4):
                bx = (k % 2) * 40 + j * 82
                o.path("shore", f"M{bx} {y} L{bx} {y + 40}", "none", stroke={"paint": alpha("#8a7664", 0.3), "width": 1.5})
        o.poly("shore", [(-40, 300), (340, 324), (300, 270), (-40, 230)], lin(0, 230, 0, 324, [(0, "#4a4a5a"), (1, "#2e2e3a")]))
        o.rect("shore", 120, 460, 120, 150, "#5a4a44", radius=4)
        o.rect("shore", 128, 468, 104, 134, lin(0, 468, 0, 602, [(0, "#f8c878"), (1, "#d89850")]))
        o.rect("shore", 178, 468, 6, 134, "#5a4a44")
        o.rect("shore", 128, 530, 104, 6, "#5a4a44")
        o.rect("shore", 110, 604, 140, 14, "#8a7664")
        # stones and reeds along the shore at the foot of the wall
        o.path("shore", smooth_d([(-20, 840), (120, 850), (300, 870), (420, 900), (560, 940), (640, 1000), (560, 1200), (-20, 1200)]), lin(0, 840, 0, 1200, [(0, "#8a7a6a"), (1, "#4a4048")]))
        for i in range(30):
            rx, ry = rng.uniform(0, 600), rng.uniform(860, 1180)
            if rx > 520 + (ry - 860) * -0.4 + 120:
                continue
            rs = rng.uniform(10, 34)
            o.path("shore", blob(rx, ry, rs * 1.3, rs * 0.8, rng, lumps=7, amp=0.2), lin(rx, ry - rs, rx, ry + rs, [(0, "#b8a894"), (1, "#5a4e4e")]))
        # the slipway: two rails and planks running from the workshop's door down into the water
        o.layer("slip")
        sl = [(330, 900), (480, 900), (980, 1200), (640, 1200)]
        o.poly("slip", sl, lin(0, 900, 0, 1200, [(0, "#8a6a4e"), (1, "#5a4234")]))
        for k in range(14):
            t = k / 13
            ya = 900 + t * 300
            xa = 330 + (640 - 330) * t
            xb = 480 + (980 - 480) * t
            o.path("slip", f"M{r1(xa)} {r1(ya)} L{r1(xb)} {r1(ya)}", "none", stroke={"paint": alpha("#3a2a24", 0.6), "width": r1(1.5 + t * 3)})
        o.path("slip", "M340 900 L660 1200 M470 900 L960 1200", "none", stroke={"paint": "#3a2c28", "width": 8})
        # where the slipway goes under the water, the water lies over its planks
        o.poly("slip", [(560, 1040), (760, 1040), (980, 1200), (640, 1200)], lin(0, 1040, 0, 1200, [(0, "#8a94b440"), (1, "#7a86aa90")]))
        o.path("slip", "M560 1040 L760 1040", "none", stroke={"paint": "#e8dccc80", "width": 2})
        # a bollard at the slipway's head, its rope hanging loose into the water
        o.rect("slip", 490, 860, 34, 60, lin(490, 0, 524, 0, [(0, "#6a5a50"), (1, "#3a302c")]), radius=8)
        o.path("slip", "M508 880 C540 900 600 980 640 1010 C680 1040 720 1050 780 1056", "none", stroke={"paint": "#c8b490", "width": 4, "cap": "round"})
        # reeds
        for i in range(40):
            rx = rng.uniform(250, 470) if i < 26 else rng.uniform(0, 260)
            ry = rng.uniform(870, 930) if i < 26 else rng.uniform(1090, 1190)
            ln = rng.uniform(40, 110)
            lean = rng.uniform(-12, 18)
            o.path("slip", f"M{r1(rx)} {r1(ry)} Q{r1(rx + lean * 0.3)} {r1(ry - ln * 0.6)} {r1(rx + lean)} {r1(ry - ln)}", "none",
                   stroke={"paint": rng.choice(["#6a6a48", "#8a7a52", "#4e5a3e"]), "width": r1(rng.uniform(2, 3.5)), "cap": "round"})
        # mist lying on the water in bands, thicker far off
        o.layer("mist", opacity=0.9)
        for i in range(14):
            my = P4_HZ + rng.uniform(-10, 260) * (i / 14 + 0.2)
            o.path("mist", blob(rng.uniform(0, W), my, rng.uniform(260, 600), rng.uniform(14, 34), rng, lumps=12, amp=0.25), "#fbeedcb0", blur=24)
    elif stage == "mid":
        def T(x, y):
            """Boat coordinates, drawn about (1120, 700), placed bigger on the canvas."""
            return (r1(P4_BOAT[0] + (x - 1120) * P4_K), r1(P4_BOAT[1] + (y - 700) * P4_K))
        def TL(pts):
            return [T(x, y) for (x, y) in pts]
        K = P4_K
        # the boat's reflection, and a soft wake spreading back towards the slipway
        o.layer("wake")
        o.path("wake", smooth_d(TL([(934, 742), (1010, 770), (1110, 776), (1210, 758), (1290, 716), (1300, 760), (1200, 800), (1060, 812), (950, 790)])), "#5a463e60", blur=8)
        lx, ly = T(1280, 760)
        o.path("wake", f"M{lx} {ly} L{lx} {r1(ly + 90)}", "none", stroke={"paint": "#ffc87060", "width": 10, "cap": "round"})
        sx0, sy0 = T(930, 735)
        for k in range(7):
            d = 1 + k
            # two arms of a V opening back from the stern, each a short soft arc
            ax, ay = sx0 - d * 46, sy0 - d * 4
            o.path("wake", f"M{r1(ax + 20)} {r1(ay - 6)} Q{r1(ax)} {r1(ay - 10)} {r1(ax - 30)} {r1(ay - 4)}", "none",
                   stroke={"paint": alpha("#fff6e6", 0.6 - k * 0.07), "width": r1(3 - k * 0.2), "cap": "round"})
            bx2, by2 = sx0 - d * 40, sy0 + d * 20
            o.path("wake", f"M{r1(bx2 + 24)} {r1(by2)} Q{r1(bx2)} {r1(by2 + 6)} {r1(bx2 - 30)} {r1(by2 + 4)}", "none",
                   stroke={"paint": alpha("#fff6e6", 0.6 - k * 0.07), "width": r1(3 - k * 0.2), "cap": "round"})
        # the boat: the inside first, Bloombot in it, then the near side over its lap
        o.layer("boat")
        o.path("boat", smooth_d(TL(rim)), lin(*T(934, 0), *T(1312, 0), [(0, "#5a3a2a"), (0.6, "#6e4a32"), (1, "#3e2a22")]))
        for (x0, y0, x1, y1) in [(1010, 716, 1040, 652), (1120, 722, 1138, 642)]:
            o.path("boat", line_d([T(x0, y0), T(x1, y1)]), "none", stroke={"paint": "#8a5e3e", "width": r1(12 * K), "cap": "butt"})
        # Bloombot, sitting in the bottom of the boat against the bow, facing back to the shore, asleep;
        # a folded page tucked under its arm
        s = 0.78 * K
        bx, by = T(1222, 636)
        bloombot_body(o, "boat", bx - 4 * K, by + 62 * K, s, tilt=-6, light=(-0.4, -1), key="#fff0d8")
        o.node("boat", {"type": "group", "transform": {"x": r1(bx - 34 * K), "y": r1(by + 58 * K), "rotate": -20, "sx": K, "sy": K}, "children": [
            {"type": "rect", "x": -26, "y": -16, "w": 52, "h": 34, "radius": 2, "fill": lin(-26, 0, 26, 0, [(0, "#fffaea"), (1, "#e2d2b0")])},
            {"type": "path", "d": "M-26 1 L26 1", "fill": "none", "stroke": {"paint": "#b8a684", "width": 1.6}},
            {"type": "path", "d": "M-18 -9 L14 -9 M-18 -4 L8 -4 M-18 8 L18 8", "fill": "none", "stroke": {"paint": "#7a6a5a90", "width": 1.2}}]})
        limb(o, "boat", [(bx - 12 * K, by + 44 * K), (bx - 44 * K, by + 62 * K), (bx - 26 * K, by + 84 * K)], s, "#ece6da", joint=BOT["gold"], width=15)
        bloombot_head(o, "boat", bx - 2 * K, by + 2 * K, s, tilt=-16, light=(-0.4, -1), key="#fff0d8", eyes="off", shade_col="#a89ca8")
        o.path("boat", smooth_d(TL(side)), lin(0, T(0, 640)[1], 0, T(0, 762)[1], [(0, "#9a6a44"), (0.45, "#7a4e34"), (0.72, "#5a3c34"), (0.86, "#7a7088"), (1, "#a6a2bc")]))
        for k in range(1, 4):  # the planks along the hull
            pts = TL([(934 + 12 * k, 690 + 14 * k), (1010, 716 + 12 * k), (1110, 724 + 10 * k), (1210, 712 + 6 * k), (1290, 668 + 3 * k)])
            o.path("boat", smooth_d(pts, False), "none", stroke={"paint": alpha("#3a2620", 0.6), "width": 2})
        o.path("boat", smooth_d(TL([(934, 690), (990, 716), (1080, 724), (1180, 712), (1262, 684), (1312, 652)]), False), "none",
               stroke={"paint": "#c4905e", "width": r1(5 * K), "cap": "round"})
        o.poly("boat", TL(transom), lin(*T(912, 0), *T(970, 0), [(0, "#6a4632"), (1, "#3a2620")]))
        # the lantern on its post at the bow
        o.path("boat", line_d(TL([(1306, 654), (1300, 560), (1280, 560)])), "none", stroke={"paint": "#3a2a24", "width": r1(5 * K), "cap": "round", "join": "round"})
        lt = T(1266, 566)
        o.rect("boat", lt[0], lt[1], 28 * K, 40 * K, "#2e2420", radius=4)
        o.rect("boat", lt[0] + 4 * K, lt[1] + 6 * K, 20 * K, 28 * K, lin(0, lt[1], 0, lt[1] + 34 * K, [(0, "#fff0b0"), (1, "#f6a84a")]), radius=3)
        o.poly("boat", TL([(1262, 568), (1280, 552), (1298, 568)]), "#2e2420")
    elif stage == "accents":
        o.layer("glow", blend="add", effects=[{"glow": {"radius": 24, "strength": 0.9}}])
        gx, gy = P4_LANTERN
        o.ellipse("glow", gx, gy, 90, 90, rad(gx, gy, 90, [(0, "#ffcc7090"), (0.4, "#ff9a4040"), (1, "#ff9a4000")]))
        o.ellipse("glow", gx, gy, 12, 16, "#fff4d0")
        o.ellipse("glow", 180, 540, 120, 120, rad(180, 540, 120, [(0, "#ffc06030"), (1, "#ffc06000")]))
        # warm lantern light on Bloombot's head and the boat's rim
        o.ellipse("glow", gx - 50, gy + 70, 80, 60, "#ffb0601c", blur=14)
        # the water closes over the bottom of the hull: the boat floats in it, not on it
        o.layer("waterline")
        def T(x, y):
            return (r1(P4_BOAT[0] + (x - 1120) * P4_K), r1(P4_BOAT[1] + (y - 700) * P4_K))
        rr = random.Random(44)
        for k, (x0, y0, x1, y1) in enumerate([(940, 732, 1000, 746), (1030, 750, 1100, 752), (1130, 750, 1190, 740), (1220, 730, 1268, 708), (980, 744, 1020, 750), (1160, 746, 1200, 738)]):
            a0, a1 = T(x0, y0 + rr.uniform(-2, 2)), T(x1, y1 + rr.uniform(-2, 2))
            o.path("waterline", line_d([a0, a1]), "none", stroke={"paint": "#fff2e0b0" if k < 4 else "#d8d0e0a0", "width": 2.5, "cap": "round"})
        # a last low veil of mist in front of the far water, soft over the brushwork
        o.layer("veil", opacity=0.6)
        for i in range(6):
            o.path("veil", blob(rng.uniform(600, 1900), rng.uniform(620, 700), rng.uniform(220, 420), rng.uniform(12, 24), rng, lumps=10, amp=0.25), "#fff2e080", blur=24)
    return o


PANELS = {1: panel1, 2: panel2, 3: panel3, 4: panel4}

if __name__ == "__main__":
    n, stage = int(sys.argv[1]), sys.argv[2]
    PANELS[n](stage).print()
