"""Shared helpers for the intro's painted story panels (#979).

Every panel is built in klad: a script prints `klad apply` ops (vector shapes for the big masses, strokes for
detail), klad paints over them with brushwork, then crisp accents and light go on top. Nothing is drawn here
in Python pixels: these helpers only write ops, so the .klad bundle next to each image is the real source.

The canvas is 1920 x 1200 (16:10). On a 1920 x 1080 screen the panel is shown to cover, so 60 px go off the
top and bottom; on the Steam Deck (1280 x 800) the whole panel shows. Keep anything that matters between
y 80 and y 1120.
"""
from __future__ import annotations

import json
import math
import random

W, H = 1920, 1200


class Ops:
    """A list of klad ops with small builders. `print()` writes them as JSON lines."""

    def __init__(self) -> None:
        self.ops: list[dict] = []
        self._n = 0

    def emit(self, op: dict) -> None:
        self.ops.append(op)

    def print(self) -> None:
        for op in self.ops:
            print(json.dumps(op, separators=(",", ":")))

    # layers ---------------------------------------------------------------------------------------
    def layer(self, lid: str, kind: str = "vector", **extra) -> str:
        self.emit({"op": "add", "layer": {"id": lid, "kind": kind, "name": lid, **extra}})
        return lid

    def set(self, nid: str, **props) -> None:
        self.emit({"op": "set", "id": nid, **props})

    # nodes ----------------------------------------------------------------------------------------
    #: when set, every node added is moved by (dx, dy): a way to place a whole drawn group elsewhere
    offset: tuple[float, float] | None = None

    def node(self, layer: str, node: dict) -> None:
        if self.offset:
            node = {"type": "group", "transform": {"x": self.offset[0], "y": self.offset[1]}, "children": [node]}
        self.emit({"op": "add", "node": node, "in": layer})

    def path(self, layer: str, d: str, fill="#000000", **extra) -> None:
        self.node(layer, {"type": "path", "d": d, "fill": fill, **extra})

    def rect(self, layer: str, x, y, w, h, fill, **extra) -> None:
        self.node(layer, {"type": "rect", "x": r1(x), "y": r1(y), "w": r1(w), "h": r1(h), "fill": fill, **extra})

    def ellipse(self, layer: str, cx, cy, rx, ry, fill, **extra) -> None:
        self.node(layer, {"type": "ellipse", "cx": r1(cx), "cy": r1(cy), "rx": r1(rx), "ry": r1(ry), "fill": fill, **extra})

    def poly(self, layer: str, pts, fill, **extra) -> None:
        self.path(layer, poly_d(pts), fill, **extra)

    # strokes --------------------------------------------------------------------------------------
    def stroke(self, layer: str, d: str, color: str, size: float, brush: str = "oil", pressure=None,
               taper=None, opacity=None) -> None:
        op = {"op": "stroke", "layer": layer, "brush": brush, "size": r1(size), "color": color, "path": d}
        if pressure is not None:
            op["pressure"] = pressure
        if taper is not None:
            op["taper"] = taper
        if opacity is not None:
            op["opacity"] = opacity
        self.emit(op)


# geometry -----------------------------------------------------------------------------------------

def r1(v: float) -> float:
    return round(float(v), 1)


def poly_d(pts) -> str:
    return "M" + " L".join(f"{r1(x)} {r1(y)}" for x, y in pts) + " Z"


def line_d(pts) -> str:
    return "M" + " L".join(f"{r1(x)} {r1(y)}" for x, y in pts)


def smooth_d(pts, closed: bool = True) -> str:
    """A Catmull-Rom curve through the points, as cubic Beziers."""
    n = len(pts)
    if n < 3:
        return line_d(pts)
    out = [f"M{r1(pts[0][0])} {r1(pts[0][1])}"]
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if closed or i > 0 else pts[0]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if closed or i + 2 < n else pts[-1]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append(f"C{r1(c1[0])} {r1(c1[1])} {r1(c2[0])} {r1(c2[1])} {r1(p2[0])} {r1(p2[1])}")
    return " ".join(out) + (" Z" if closed else "")


def blob(cx, cy, rx, ry, rng: random.Random, lumps: int = 9, amp: float = 0.18, rot: float = 0.0) -> str:
    """A closed organic shape: an ellipse with lumps."""
    pts = []
    phase = rng.random() * math.tau
    for i in range(lumps):
        a = rot + i / lumps * math.tau + rng.uniform(-0.15, 0.15)
        k = 1 + amp * (rng.random() * 2 - 1) + 0.06 * math.sin(a * 3 + phase)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    return smooth_d(pts)


def wobble(pts, rng: random.Random, amp: float = 2.0, step: float = 40.0):
    """Subdivide a closed polygon's edges and nudge the new points a little, so edges are not ruled."""
    out = []
    n = len(pts)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        seg = math.hypot(x1 - x0, y1 - y0)
        k = max(1, int(seg / step))
        for j in range(k):
            t = j / k
            jx = rng.uniform(-amp, amp) if j else 0
            jy = rng.uniform(-amp, amp) if j else 0
            out.append((x0 + (x1 - x0) * t + jx, y0 + (y1 - y0) * t + jy))
    return out


def lin(x0, y0, x1, y1, stops):
    return {"linear": {"from": [r1(x0), r1(y0)], "to": [r1(x1), r1(y1)], "stops": [[s, c] for s, c in stops]}}


def rad(cx, cy, r, stops):
    return {"radial": {"center": [r1(cx), r1(cy)], "radius": r1(r), "stops": [[s, c] for s, c in stops]}}


def mix(a: str, b: str, t: float) -> str:
    """Mix two #rrggbb colours."""
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(pa[i] + (pb[i] - pa[i]) * t):02x}" for i in range(3))


def alpha(c: str, a: float) -> str:
    return c[:7] + f"{max(0, min(255, round(a * 255))):02x}"


# Bloombot ------------------------------------------------------------------------------------------
# As it is in the game (assets/raw/bloombot/bloombot.glb): a white egg-shaped head, a dark navy rounded face
# screen with cyan eyes, gold rings at the sides of the head, a thin antenna with a gold bead, two bright green
# leaves sprouting from the crown; a small white body with a round cyan-ringed gauge on the chest, white arms
# and legs with gold joints. Asleep, the screen is dark and the eyes are off (or two faint closed curves).

BOT = {
    "white": "#f4f0e6",
    "white_shade": "#b9b4b8",
    "white_core": "#8f8a95",
    "navy": "#1d2538",
    "navy_hi": "#3a4a66",
    "gold": "#d9a640",
    "gold_shade": "#8a6224",
    "leaf": "#7cc243",
    "leaf_shade": "#3f7a2c",
    "leaf_hi": "#c4ea7a",
    "cyan": "#63e3f0",
}


def bloombot_head(o: Ops, layer: str, cx: float, cy: float, s: float, *, tilt: float = 0.0, light=(-1, -1),
                  key: str = "#fff4dc", eyes: str = "off", shade_col: str | None = None) -> None:
    """The head, centred on (cx, cy), about 100*s px wide. `tilt` in degrees turns it (clockwise).

    eyes: "off" (dark screen), "closed" (faint curves), "open" (cyan arcs).
    """
    shade = shade_col or BOT["white_shade"]
    g = {"type": "group", "transform": {"x": r1(cx), "y": r1(cy), "rotate": tilt}, "children": []}
    ch = g["children"]
    lx, ly = light
    # leaves (behind the head's top edge)
    for side in (-1, 1):
        base = (side * 6 * s, -44 * s)
        tip = (side * 46 * s, -86 * s)
        mid1 = (side * 4 * s, -82 * s)
        mid2 = (side * 52 * s, -56 * s)
        d = (f"M{r1(base[0])} {r1(base[1])} C{r1(mid1[0])} {r1(mid1[1])} {r1(tip[0] - side * 18 * s)} {r1(tip[1] - 6 * s)} "
             f"{r1(tip[0])} {r1(tip[1])} C{r1(mid2[0])} {r1(mid2[1])} {r1(side * 26 * s)} {r1(-40 * s)} {r1(base[0])} {r1(base[1])} Z")
        ch.append({"type": "path", "d": d, "fill": lin(base[0], base[1], tip[0], tip[1],
                                                         [(0, BOT["leaf_shade"]), (0.55, BOT["leaf"]), (1, BOT["leaf_hi"])])})
        vein = f"M{r1(base[0])} {r1(base[1])} Q{r1(side * 22 * s)} {r1(-62 * s)} {r1(tip[0] - side * 4 * s)} {r1(tip[1] + 3 * s)}"
        ch.append({"type": "path", "d": vein, "fill": "none", "stroke": {"paint": alpha(BOT["leaf_shade"], 0.7), "width": r1(1.6 * s), "cap": "round"}})
    # antenna
    ch.append({"type": "path", "d": f"M{r1(2 * s)} {r1(-46 * s)} L{r1(4 * s)} {r1(-74 * s)}", "fill": "none",
               "stroke": {"paint": "#6b6670", "width": r1(2.2 * s), "cap": "round"}})
    ch.append({"type": "ellipse", "cx": r1(4 * s), "cy": r1(-76 * s), "rx": r1(5 * s), "ry": r1(5 * s),
               "fill": rad(2.5 * s, -78 * s, 6 * s, [(0, "#ffe9a8"), (1, BOT["gold"])])})
    # gold side rings
    for side in (-1, 1):
        ch.append({"type": "ellipse", "cx": r1(side * 50 * s), "cy": r1(4 * s), "rx": r1(9 * s), "ry": r1(15 * s),
                   "fill": lin(0, -12 * s, 0, 18 * s, [(0, "#f3cf72"), (1, BOT["gold_shade"])])})
        ch.append({"type": "ellipse", "cx": r1(side * 52 * s), "cy": r1(4 * s), "rx": r1(4 * s), "ry": r1(8 * s), "fill": "#6d4c1c"})
    # head: egg, lit from `light`
    ch.append({"type": "ellipse", "cx": 0, "cy": 0, "rx": r1(50 * s), "ry": r1(47 * s),
               "fill": rad(lx * 18 * s, ly * 20 * s, 72 * s, [(0, key), (0.5, BOT["white"]), (0.82, shade), (1, mix(shade, BOT["white_core"], 0.6))])})
    # face screen: a rounded slab with a gold bezel
    ch.append({"type": "rect", "x": r1(-37 * s), "y": r1(-20 * s), "w": r1(74 * s), "h": r1(46 * s), "radius": r1(20 * s),
               "fill": lin(0, -20 * s, 0, 26 * s, [(0, "#e8c065"), (1, BOT["gold_shade"])])})
    ch.append({"type": "rect", "x": r1(-33 * s), "y": r1(-16.5 * s), "w": r1(66 * s), "h": r1(39 * s), "radius": r1(17 * s),
               "fill": lin(0, -16 * s, 0, 22 * s, [(0, BOT["navy_hi"]), (0.35, BOT["navy"]), (1, "#10141f")])})
    # a soft reflection on the glass
    ch.append({"type": "path", "d": f"M{r1(-26 * s)} {r1(-8 * s)} Q{r1(-14 * s)} {r1(-15 * s)} {r1(6 * s)} {r1(-13 * s)}",
               "fill": "none", "stroke": {"paint": "#ffffff38", "width": r1(3 * s), "cap": "round"}})
    if eyes == "open":
        for ex in (-13, 13):
            ch.append({"type": "path", "d": f"M{r1((ex - 7) * s)} {r1(6 * s)} Q{r1(ex * s)} {r1(-4 * s)} {r1((ex + 7) * s)} {r1(6 * s)}",
                       "fill": "none", "stroke": {"paint": BOT["cyan"], "width": r1(4 * s), "cap": "round"}})
    elif eyes == "closed":
        for ex in (-13, 13):
            ch.append({"type": "path", "d": f"M{r1((ex - 7) * s)} {r1(3 * s)} Q{r1(ex * s)} {r1(8 * s)} {r1((ex + 7) * s)} {r1(3 * s)}",
                       "fill": "none", "stroke": {"paint": "#4b6f86", "width": r1(2.6 * s), "cap": "round"}})
    o.node(layer, g)


def bloombot_body(o: Ops, layer: str, cx: float, cy: float, s: float, *, tilt: float = 0.0, light=(-1, -1),
                  key: str = "#fff4dc", gauge_on: bool = False, shade_col: str | None = None) -> None:
    """The torso, centred on (cx, cy): a white rounded barrel with a gold belt and a round chest gauge."""
    shade = shade_col or BOT["white_shade"]
    lx, ly = light
    g = {"type": "group", "transform": {"x": r1(cx), "y": r1(cy), "rotate": tilt}, "children": []}
    ch = g["children"]
    ch.append({"type": "rect", "x": r1(-30 * s), "y": r1(-30 * s), "w": r1(60 * s), "h": r1(62 * s), "radius": r1(24 * s),
               "fill": rad(lx * 14 * s, ly * 16 * s, 56 * s, [(0, key), (0.45, BOT["white"]), (1, shade)])})
    ch.append({"type": "rect", "x": r1(-31 * s), "y": r1(20 * s), "w": r1(62 * s), "h": r1(8 * s), "radius": r1(4 * s),
               "fill": lin(0, 20 * s, 0, 28 * s, [(0, "#efc768"), (1, BOT["gold_shade"])])})
    ch.append({"type": "ellipse", "cx": 0, "cy": r1(-2 * s), "rx": r1(13 * s), "ry": r1(13 * s),
               "fill": lin(0, -15 * s, 0, 11 * s, [(0, "#efc768"), (1, BOT["gold_shade"])])})
    ch.append({"type": "ellipse", "cx": 0, "cy": r1(-2 * s), "rx": r1(9.5 * s), "ry": r1(9.5 * s),
               "fill": BOT["navy"] if not gauge_on else rad(0, -2 * s, 10 * s, [(0, "#bff8ff"), (0.5, BOT["cyan"]), (1, "#1f5d6e")])})
    o.node(layer, g)


def pylon_slumped(o: Ops, layer: str, x: float, y: float, s: float = 1.0) -> None:
    """Pylon, the Mast Row Keeper (assets/raw/models/final/keeper-pylon.glb), asleep: sitting on the ground facing
    left with its back to a lamp post, knees up, arms limp, its tall cone head drooped forward, visor and bulb dark.
    (x, y) is the seat, where the hips touch the ground. Light from the upper left."""
    cream, cream_lit, cream_sh, rust, rust_sh = "#d2c0a0", "#f2e6ca", "#7e6c5e", "#b05a2a", "#5e2e18"

    def P(dx, dy):
        return (x + dx * s, y + dy * s)

    def boot(fx, fy, rot, col):
        cx, cy = P(fx, fy)
        o.node(layer, {"type": "group", "transform": {"x": r1(cx), "y": r1(cy), "rotate": rot}, "children": [
            {"type": "rect", "x": r1(-30 * s), "y": r1(-14 * s), "w": r1(46 * s), "h": r1(24 * s), "radius": r1(10 * s),
             "fill": lin(0, -14 * s, 0, 10 * s, [(0, col), (1, "#6e5c50")])},
            {"type": "rect", "x": r1(-31 * s), "y": r1(6 * s), "w": r1(48 * s), "h": r1(6 * s), "radius": r1(3 * s), "fill": "#3a2c26"},
            {"type": "rect", "x": r1(-6 * s), "y": r1(-15 * s), "w": r1(9 * s), "h": r1(26 * s), "fill": rust}]})

    def pad(px, py, dark=False):
        cx, cy = P(px, py)
        top, bot = ("#b86a40", "#5a2e1a") if dark else ("#de8452", rust_sh)
        o.ellipse(layer, cx, cy, 24 * s, 17 * s, lin(cx, cy - 17 * s, cx, cy + 17 * s, [(0, top), (1, bot)]))
        for k in range(3):
            o.path(layer, f"M{r1(cx - 12 * s + k * 11 * s)} {r1(cy + 8 * s)} q{r1(-6 * s)} {r1(10 * s)} {r1(1 * s)} {r1(20 * s)}",
                   "none", stroke={"paint": "#8e3e1c" if dark else "#a84c24", "width": r1(2.8 * s), "cap": "round"})

    # far side first: arm hanging to the ground, leg, shoulder pad
    limb(o, layer, [P(26, -118), P(40, -62), P(38, -10)], s, cream_sh, joint=rust_sh, width=12)
    o.ellipse(layer, *P(38, -4), 10 * s, 7 * s, "#5a4a42")
    limb(o, layer, [P(10, -8), P(-52, -56), P(-98, -4)], s, cream_sh, joint=rust_sh, width=15)
    boot(-104, -4, -6, "#c8b89c")
    pad(28, -124, dark=True)
    # hips and torso, leaning back on the post
    o.node(layer, {"type": "group", "transform": {"x": r1(x), "y": r1(y), "rotate": 8}, "children": [
        {"type": "rect", "x": r1(-30 * s), "y": r1(-28 * s), "w": r1(58 * s), "h": r1(30 * s), "radius": r1(12 * s), "fill": lin(0, -28 * s, 0, 2 * s, [(0, rust), (1, rust_sh)])},
        {"type": "rect", "x": r1(-22 * s), "y": r1(-136 * s), "w": r1(44 * s), "h": r1(114 * s), "radius": r1(18 * s),
         "fill": lin(-22 * s, 0, 22 * s, 0, [(0, cream_lit), (0.5, cream), (1, cream_sh)])},
        {"type": "rect", "x": r1(-24 * s), "y": r1(-84 * s), "w": r1(48 * s), "h": r1(12 * s), "radius": r1(5 * s), "fill": rust},
        {"type": "ellipse", "cx": r1(-6 * s), "cy": r1(-108 * s), "rx": r1(7 * s), "ry": r1(7 * s), "fill": "#a8783c"},
    ]})
    # the head, drooped forward: the cone leans out to the left, the dark visor turned down to the ground
    hs = s * 0.82
    hx, hy = P(0, -146)
    o.node(layer, {"type": "group", "transform": {"x": r1(hx), "y": r1(hy), "rotate": -40}, "children": [
        {"type": "path", "d": f"M{r1(-32 * hs)} {r1(20 * hs)} C{r1(-36 * hs)} {r1(-24 * hs)} {r1(-12 * hs)} {r1(-96 * hs)} 0 {r1(-128 * hs)} "
                              f"C{r1(12 * hs)} {r1(-96 * hs)} {r1(36 * hs)} {r1(-24 * hs)} {r1(32 * hs)} {r1(20 * hs)} "
                              f"C{r1(22 * hs)} {r1(36 * hs)} {r1(-22 * hs)} {r1(36 * hs)} {r1(-32 * hs)} {r1(20 * hs)} Z",
         "fill": lin(-34 * hs, -40 * hs, 30 * hs, 10 * hs, [(0, cream_lit), (0.5, cream), (1, cream_sh)])},
        {"type": "rect", "x": r1(-36 * hs), "y": r1(2 * hs), "w": r1(42 * hs), "h": r1(26 * hs), "radius": r1(11 * hs), "fill": "#c08a3c"},
        {"type": "rect", "x": r1(-34 * hs), "y": r1(5 * hs), "w": r1(38 * hs), "h": r1(20 * hs), "radius": r1(9 * hs), "fill": "#1a1f2a"},
        {"type": "ellipse", "cx": r1(20 * hs), "cy": r1(10 * hs), "rx": r1(8 * hs), "ry": r1(10 * hs), "fill": "#c08a3c"},
        {"type": "ellipse", "cx": r1(20 * hs), "cy": r1(10 * hs), "rx": r1(5 * hs), "ry": r1(6.5 * hs), "fill": "#4e6a6c"},
        {"type": "ellipse", "cx": 0, "cy": r1(-134 * hs), "rx": r1(9 * hs), "ry": r1(11 * hs), "fill": "#6c8486"},
    ]})
    # near side: knee up, the arm fallen into the lap, the shoulder pad
    limb(o, layer, [P(-4, -6), P(-70, -72), P(-124, -2)], s, cream, joint=rust, width=16)
    boot(-130, -2, -4, cream_lit)
    limb(o, layer, [P(-6, -118), P(-22, -60), P(-64, -40)], s, cream_lit, joint=rust, width=12)
    o.ellipse(layer, *P(-70, -40), 10 * s, 7 * s, "#6a5a50")
    pad(-8, -120)


def limb(o: Ops, layer: str, pts, s: float, col: str = "#e9e4da", joint: str | None = None, width: float = 15.0) -> None:
    """An arm or leg as a thick round-capped line through pts, with gold joint beads."""
    o.path(layer, smooth_d(pts, closed=False), "none", stroke={"paint": col, "width": r1(width * s), "cap": "round", "join": "round"})
    if joint:
        for (x, y) in pts[1:-1]:
            o.ellipse(layer, x, y, 6 * s, 6 * s, joint)
