"""Paints over an intro panel's 3D render with klad (#979, second direction).

    python assets/tools/klad_intro_paintover.py 3 [--layers]

The render (tools/intro-sets/shoot.mjs -> assets/raw/story/panels/renders/panel-N.png) goes into a fresh
assets/raw/story/panels/panel-N.klad as the underpainting. On it: painted accents the brushwork should take in (the
lamp's warm haze, moonlight shafts, the sinking causeway), then klad's paintover in passes from big brushes to small,
the smallest kept to the subject, then glows and dust in the light, and a grade. The bundle is the panel's source;
it exports panel-N.png (not shipped) and the shipped panel-N.webp.

With --layers, each depth layer render (panel-N-<depth>.png) is painted over the same way, into
panel-N-<depth>.klad, and exported as a transparent panel-N-<depth>.webp for #980's parallax.

Run it through the heavy-job lock: bash ~/.solarbloom/heavy.sh "story-panels: paint" python assets/tools/klad_intro_paintover.py 3
"""
import json
import os
import random
import re
import shutil
import subprocess
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "assets", "raw", "story", "panels")
RENDERS = os.path.join(OUT, "renders")
KLAD = os.environ.get("KLAD") or shutil.which("klad") or os.path.expanduser("~/tools/klad/target/windows/release/klad")
W, H = 1920, 1200
DEPTHS = ["sky", "far", "middle", "subject", "near"]
# Brush size by distance from the camera: the nearer, the finer. The chair and Bloombot get small tight strokes, the room
# medium ones, the bay and island broad loose ones, the sky the broadest, so the eye stays up close and the distance
# melts into paint. Each: sizes (biggest first), threshold.
BANDS = {
    "sky": ("64,32,16", "4"),
    "far": ("40,20,10", "3.5"),
    "middle": ("24,12,6", "3"),
    "subject": ("12,6,3,2", "2"),
    "near": ("10,5,3", "2.5"),
}


def depth_bands(n):
    """Which depth layer is nearest at each pixel, from the layer renders' alpha, traced as one closed path per band."""
    import cv2
    import numpy as np
    owner = np.zeros((H, W), np.uint8)
    for i, d in enumerate(DEPTHS):
        a = np.array(Image.open(os.path.join(RENDERS, f"panel-{n}-{d}.png")).convert("RGBA").getchannel("A"))
        owner[a > 128 if i else np.ones_like(a, bool)] = i
    paths = {}
    for i, d in enumerate(DEPTHS):
        m = (owner == i).astype(np.uint8) * 255
        # grown a few px so neighbouring bands overlap and no seam is left unpainted
        m = cv2.dilate(m, np.ones((7, 7), np.uint8))
        contours, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        subs = []
        for c in contours:
            if cv2.contourArea(c) < 150:
                continue
            c = cv2.approxPolyDP(c, 1.5, True).reshape(-1, 2)
            if len(c) < 3:
                continue
            subs.append("M" + " L".join(f"{x} {y}" for x, y in c) + " Z")
        if subs:
            paths[d] = " ".join(subs)
    return paths


def klad(*args, stdin=None):
    r = subprocess.run([KLAD, *args], input=stdin, capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise SystemExit(f"klad {' '.join(args)} failed:\n{r.stdout}\n{r.stderr}")
    return r.stdout + r.stderr


def new_id(out):
    """The id klad printed for what it just added (l12, n40, ...)."""
    m = re.findall(r"\b([lnc]\d+[a-z]{0,2})\b", out)
    if not m:
        raise SystemExit(f"no id in: {out}")
    return m[0]


def apply(bundle, ops):
    klad("apply", bundle, stdin="\n".join(json.dumps(o) for o in ops) + "\n")


def r1(v):
    return round(v, 1)


# ---- panel 3, the workshop: what the render shows where (canvas px, from renders/panel-3.png)
P3 = {
    "background": "#0d1322",
    "lamp": (540, 632),
    "head": (615, 860),
    "moon": (1315, 237),
    # the subject, where the finest brush works: Bloombot, the cloth, the lamp, the page
    "focus": "M380 600 C 520 560 760 640 1000 700 L 1700 1040 L 1660 1200 L 520 1200 L 360 1010 Z",
    # the whole interior lit by the lamp (the second, finer pass)
    "zone": "M300 560 L 1150 640 L 1900 1000 L 1900 1200 L 300 1200 Z",
    # the strip of sea visible between the tool rack and the jug: the causeway runs there
    "causeway": {"near": (1748, 772, 40), "far": (1455, 694, 9), "spans": 7, "gone": [3, 5]},
}


def under_ops(p, layer_haze, layer_sea):
    """Accents under the brushwork: the lamp's warm haze, moonlight shafts, the old causeway sinking into the bay."""
    ops = []
    lx, ly = p["lamp"]
    ops.append({"op": "add", "in": layer_haze, "node": {"type": "ellipse", "cx": lx + 120, "cy": ly + 220, "rx": 620, "ry": 460,
                "fill": {"radial": {"center": [lx + 60, ly + 120], "radius": 620, "stops": [[0, "#ffb05e30"], [0.45, "#ff8f4a12"], [1, "#ff8f4a00"]]}}}})
    # moonlight falling in through the window, down and to the left
    ops.append({"op": "add", "in": layer_haze, "node": {"type": "rays", "x": 1560, "y": -160, "angle": 118, "spread": 26, "count": 7, "length": 1500,
                "start": 260, "fill": "#a8c2ff16", "blur": 22, "seed": 5}})
    # the causeway: arched spans from the mainland shore out towards the island, each lower in the water
    c = p["causeway"]
    (x0, y0, h0), (x1, y1, h1) = c["near"], c["far"]
    n = c["spans"]
    for i in range(n):
        if i in c["gone"]:
            continue
        a, b = i / n, (i + 0.86) / n
        xa, xb = x0 + (x1 - x0) * a, x0 + (x1 - x0) * b
        wa, wb = y0 + (y1 - y0) * a, y0 + (y1 - y0) * b
        h = h0 + (h1 - h0) * a
        sink = h * (0.15 + 0.6 * a)
        top_a, top_b = wa - h + sink, wb - h * 0.95 + sink + (i % 2) * h * 0.12
        deck = h * 0.28
        mid = (xa + xb) / 2
        archtop = (top_a + top_b) / 2 + deck
        d = (f"M{r1(xa)} {r1(wa)} L{r1(xa)} {r1(top_a)} L{r1(xb)} {r1(top_b)} L{r1(xb)} {r1(wb)} "
             f"L{r1(xb - (xb - xa) * 0.14)} {r1(wb)} Q{r1(mid)} {r1(archtop - deck * 0.2)} {r1(xa + (xb - xa) * 0.14)} {r1(wa)} Z")
        ops.append({"op": "add", "in": layer_sea, "node": {"type": "path", "d": d, "fill": "#17223a"}})
        ops.append({"op": "add", "in": layer_sea, "node": {"type": "path", "d": f"M{r1(xa)} {r1(top_a)} L{r1(xb)} {r1(top_b)}",
                    "fill": "none", "stroke": {"paint": "#7590b8", "width": max(1.2, h * 0.08), "cap": "round"}}})
        # its broken reflection in the water
        for k in range(3):
            yy = (wa + wb) / 2 + 3 + k * 4
            ops.append({"op": "add", "in": layer_sea, "node": {"type": "path", "d": f"M{r1(xa + k * 3)} {r1(yy)} L{r1(xb - k * 5)} {r1(yy + 1)}",
                        "fill": "none", "opacity": 0.5 - k * 0.12, "stroke": {"paint": "#22314e", "width": 2, "cap": "round"}}})
    return ops


def accent_ops(p, layer):
    """Light on top of the brushwork: the bulb, the moon's halo, dust turning in the lamp's beam."""
    ops = []
    lx, ly = p["lamp"]
    ops.append({"op": "add", "in": layer, "node": {"type": "ellipse", "cx": lx, "cy": ly, "rx": 38, "ry": 38,
                "fill": {"radial": {"center": [lx, ly], "radius": 38, "stops": [[0, "#fff6e2cc"], [0.35, "#ffd79a55"], [1, "#ff9a4a00"]]}}}})
    mx, my = p["moon"]
    ops.append({"op": "add", "in": layer, "node": {"type": "ellipse", "cx": mx, "cy": my, "rx": 150, "ry": 150,
                "fill": {"radial": {"center": [mx, my], "radius": 150, "stops": [[0, "#e6efff66"], [0.25, "#b8ccff22"], [1, "#9ab4ff00"]]}}}})
    rnd = random.Random(9)
    for _ in range(46):
        # inside the lamp's cone, below and right of the bulb
        t = rnd.random()
        x = lx + 30 + t * 560 + rnd.uniform(-90, 90) * t
        y = ly + 60 + t * 420 + rnd.uniform(-60, 60)
        r = rnd.uniform(1.2, 3.2)
        ops.append({"op": "add", "in": layer, "node": {"type": "ellipse", "cx": r1(x), "cy": r1(y), "rx": r1(r), "ry": r1(r),
                    "fill": "#ffdcab", "opacity": r1(rnd.uniform(0.25, 0.8)), "blur": 1}})
    return ops


def build(n, name, src, panel, opaque, sizes, detail, bands=None):
    """One bundle: the render as the underpainting, accents, brushwork, glows, grade; exported."""
    bundle = os.path.join(OUT, f"{name}.klad")
    shutil.rmtree(bundle, ignore_errors=True)
    klad("new", bundle, "--width", str(W), "--height", str(H), "--background", panel["background"])
    img = new_id(klad("add", bundle, "layer", "image", f"src={src}", "name=render"))
    # the shapes the brushwork works inside (hidden)
    sketch = new_id(klad("add", bundle, "layer", "vector", "name=sketch", "visible=false"))
    apply(bundle, [
        {"op": "add", "in": sketch, "node": {"id": "focus", "type": "path", "d": panel["focus"]}},
        {"op": "add", "in": sketch, "node": {"id": "zone", "type": "path", "d": panel["zone"]}},
        {"op": "add", "in": sketch, "node": {"id": "all", "type": "rect", "x": 0, "y": 0, "w": W, "h": H}},
    ])
    if name == f"panel-{n}" or name.endswith(("-middle", "-far")):
        haze = new_id(klad("add", bundle, "layer", "vector", "name=haze", "blend=screen"))
        sea = new_id(klad("add", bundle, "layer", "vector", "name=causeway"))
        ops = under_ops(panel, haze, sea)
        if name.endswith("-middle"):
            ops = [o for o in ops if o["in"] == haze]
        if name.endswith("-far"):
            ops = [o for o in ops if o["in"] == sea]
        apply(bundle, ops)
    brush = new_id(klad("add", bundle, "layer", "paint", "name=brushwork"))
    if bands:
        # one pass per distance band, each held inside its own shape with its own brush sizes
        apply(bundle, [{"op": "add", "in": sketch, "node": {"id": f"band-{d}", "type": "path", "d": dd}} for d, dd in bands.items()])
        for k, (d, _) in enumerate(bands.items()):
            sz, th = BANDS[d]
            klad("paintover", bundle, brush, "--in", f"band-{d}", "--sizes", sz, "--threshold", th, "--vary", "0.016", "--length", "1,4",
                 "--brush", "oil-load", "--seed", str(n * 10 + k))
        sizes = None
        detail = None
    args = ["paintover", bundle, brush, "--sizes", sizes or "", "--threshold", BANDS.get(name.rsplit("-", 1)[-1], ("", "3"))[1], "--vary", "0.016", "--length", "1,4", "--brush", "oil-load", "--seed", str(n)]
    if opaque:
        args += ["--focus", "focus"]
    if sizes:
        klad(*args)
    if detail:
        fine = new_id(klad("add", bundle, "layer", "paint", "name=detailwork"))
        klad("paintover", bundle, fine, "--in", "focus" if opaque else "all", "--sizes", detail, "--threshold", "2", "--vary", "0.01", "--brush", "oil-load",
             "--length", "1,4", "--seed", str(n + 10))
    if not opaque:
        # a layer keeps the render's own edges: the brushwork is held inside its alpha
        for lid in (brush,):
            klad("set", bundle, lid, "clip=false")
    if name in (f"panel-{n}", f"panel-{n}-subject", f"panel-{n}-middle"):
        acc = new_id(klad("add", bundle, "layer", "vector", "name=light", "blend=add"))
        ops = accent_ops(panel, acc)
        if name.endswith("-middle"):
            ops = ops[:1]
        if name.endswith("-subject"):
            ops = ops[2:]
        apply(bundle, ops)
        klad("effect", bundle, acc, "glow", "radius=12", "strength=0.4")
    if opaque:
        klad("add", bundle, "layer", "adjust", "curves", "points=[[0,0],[0.22,0.16],[0.6,0.63],[1,1]]", "blue=[[0,0.04],[1,1]]", "name=grade")
    png = os.path.join(OUT, f"{name}.png")
    if opaque:
        klad("export", bundle, "--background", "-o", png)
    else:
        klad("export", bundle, "-o", png)
        # brushwork strays a little past the render's edges: hold it to the layer's own silhouette, softened
        mask = Image.open(src).convert("RGBA").getchannel("A")
        painted = Image.open(png).convert("RGBA")
        a = Image.fromarray(__import__("numpy").minimum(__import__("numpy").array(painted.getchannel("A")), __import__("numpy").array(mask)))
        painted.putalpha(a)
        painted.save(png)
    webp = os.path.join(OUT, f"{name}.webp")
    im = Image.open(png)
    assert im.size == (W, H), f"{png} is {im.size}"
    if opaque:
        im.convert("RGB").save(webp, "WEBP", quality=82, method=6)
    else:
        im.convert("RGBA").save(webp, "WEBP", quality=80, method=6)
    print(f"{name}: {os.path.getsize(webp) // 1024} KB")


def main():
    n = int(sys.argv[1])
    panel = {3: P3}[n]
    build(n, f"panel-{n}", os.path.join(RENDERS, f"panel-{n}.png"), panel, True, None, None, depth_bands(n))
    if "--layers" in sys.argv:
        for d in DEPTHS:
            src = os.path.join(RENDERS, f"panel-{n}-{d}.png")
            build(n, f"panel-{n}-{d}", src, panel, d == "sky", BANDS[d][0], None)


if __name__ == "__main__":
    main()
