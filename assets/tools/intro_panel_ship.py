"""
Story #979: ship the intro panels cut by intro_panel_layers.py: each picture goes into a klad bundle (the source the
owner and klad open), and the bundle's export is encoded as the shipped WebP.

    python assets/tools/intro_panel_ship.py 1 2 3 4

For panel N it writes, in assets/raw/story/panels/:
  panel-N.klad and panel-N.webp                 the whole painting (opaque), the panel's data entry
  panel-N-<depth>.klad and panel-N-<depth>.webp each depth layer it was cut into (transparent), for #980's drift
and removes the layer files of depths the panel no longer has. Run intro_panel_layers.py first.
"""

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
KLAD = os.environ.get("KLAD") or shutil.which("klad") or os.path.expanduser("~/tools/klad/target/windows/release/klad")
CUTS = ROOT / "assets/raw/story/panels/renders"
OUT = ROOT / "assets/raw/story/panels"
DEPTHS = ["sky", "far", "middle", "subject", "near"]
# WebP quality: the flat panel (shown when a browser can't take the layers) and the layers (what the intro fetches)
FLAT_Q = 74
LAYER_Q = 76


def klad(*args):
    r = subprocess.run([KLAD, *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise SystemExit(f"klad {' '.join(args)} failed:\n{r.stdout}\n{r.stderr}")
    return r.stdout


# Touch-ups painted in klad over a restyle, on a layer of their own above the painting, by bundle name.
# Panel 4: the script has a folded page tucked under Bloombot's arm (the maker's note); the restyle left it out.
# It lies against Bloombot's side, its far end under the arm, left of the canopy post (x 780) that stands in front.
def _page():
    """The folded page as klad ops: a sheet 50 x 30 px turned up toward the arm, its far end tucked under it."""
    import math

    cx, cy, turn = 737, 960, math.radians(-24)

    def at(u, v):  # u along the page (-25 .. 25), v across it (-15 top .. 15 bottom)
        return [round(cx + u * math.cos(turn) - v * math.sin(turn), 1), round(cy + u * math.sin(turn) + v * math.cos(turn), 1)]

    def line(*uv):
        return "M" + " L".join(f"{x} {y}" for x, y in (at(u, v) for u, v in uv))

    top = [at(-25, -15), at(25, -15), at(25, 0), at(-25, 0)]
    low = [at(-25, 0), at(25, 0), at(24, 15), at(-24, 15)]
    t = "touchups"
    return [
        # its shadow on the body
        {"op": "stroke", "layer": t, "brush": "soft", "size": 24, "color": "#4a3448", "opacity": 0.45, "path": line((-22, 12), (22, 12))},
        # lamp-warm paper above the fold, the lower half turned away into shade
        {"op": "fill", "layer": t, "polygon": top, "color": "#f1d3a0"},
        {"op": "fill", "layer": t, "polygon": low, "color": "#c39b74"},
        # brushwork along the paper, as the rest of the painting is laid
        {"op": "stroke", "layer": t, "brush": "flat-bristle", "size": 7, "color": "#fbe4bb", "opacity": 0.8, "path": line((-21, -10), (21, -10)) + " " + line((-21, -4), (21, -4)), "pressure": [0.4, 1, 0.5]},
        {"op": "stroke", "layer": t, "brush": "flat-bristle", "size": 7, "color": "#a9805f", "opacity": 0.7, "path": line((-21, 8), (21, 8)), "pressure": [0.4, 1, 0.5]},
        # the maker's pencil lines showing through
        {"op": "stroke", "layer": t, "brush": "pencil", "size": 1.8, "color": "#6e5560", "opacity": 0.7, "path": line((-19, -9), (8, -9)) + " " + line((-19, -4), (2, -4)), "taper": [3, 5]},
        # the fold catching the lamp, and the edges, soft as the painting's are
        {"op": "stroke", "layer": t, "brush": "chalk", "size": 2.6, "color": "#fff0d2", "opacity": 0.9, "path": line((-25, 0), (25, 0))},
        {"op": "stroke", "layer": t, "brush": "chalk", "size": 2.4, "color": "#7a5a4a", "opacity": 0.75, "path": line((25, -15), (-25, -15), (-24, 15), (24, 15))},
        # the arm's shadow where the page goes under it
        {"op": "stroke", "layer": t, "brush": "soft", "size": 12, "color": "#3a2a3a", "opacity": 0.6, "path": line((23, -15), (23, 15))},
    ]


PAGE = _page()
TOUCHUPS = {"panel-4": PAGE, "panel-4-subject": PAGE}


def bundle(name, png, background):
    """A klad bundle holding the picture on its own layer (and any touch-ups above it), and its export."""
    b = OUT / f"{name}.klad"
    if b.exists():
        shutil.rmtree(b)
    klad("new", str(b), "--width", "1920", "--height", "1200", "--background", background)
    klad("add", str(b), "layer", "image", f"src={png}", "name=painting", "x=0", "y=0", "w=1920", "h=1200")
    if name in TOUCHUPS:
        klad("add", str(b), "layer", "paint", "name=touchups", "id=touchups")
        ops = "\n".join(json.dumps(o) for o in TOUCHUPS[name])
        r = subprocess.run([KLAD, "apply", str(b)], input=ops, capture_output=True, text=True, encoding="utf-8")
        if r.returncode != 0:
            raise SystemExit(f"klad apply on {name} failed:\n{r.stdout}\n{r.stderr}")
    exported = CUTS / f"{name}-export.png"
    if background == "none":
        klad("export", str(b), "-o", str(exported))
    else:
        klad("export", str(b), "--background", "-o", str(exported))
    return exported


def ship(n):
    flat = CUTS / f"panel-{n}-cut.png"
    assert flat.exists(), f"run intro_panel_layers.py {n} first"
    stamp = flat.stat().st_mtime
    made = []
    ex = bundle(f"panel-{n}", flat, "#000000")
    Image.open(ex).convert("RGB").save(OUT / f"panel-{n}.webp", "WEBP", quality=FLAT_Q, method=6)
    made.append(f"panel-{n}.webp")
    for d in DEPTHS:
        cut = CUTS / f"panel-{n}-cut-{d}.png"
        name = f"panel-{n}-{d}"
        # a layer this cut didn't make (an older cut's file) is gone from the panel
        if not cut.exists() or cut.stat().st_mtime < stamp - 5:
            for old in (OUT / f"{name}.webp", OUT / f"{name}.klad"):
                if old.is_dir():
                    shutil.rmtree(old)
                elif old.exists():
                    old.unlink()
            continue
        ex = bundle(name, cut, "none")
        im = Image.open(ex)
        if d == "sky":
            im.convert("RGB").save(OUT / f"{name}.webp", "WEBP", quality=LAYER_Q, method=6)
        else:
            im.convert("RGBA").save(OUT / f"{name}.webp", "WEBP", quality=LAYER_Q, alpha_quality=80, method=6)
        made.append(f"{name}.webp")
    for f in made:
        print(f"{f:28s} {(OUT / f).stat().st_size // 1024:4d} KB")


if __name__ == "__main__":
    for a in sys.argv[1:] or ["1", "2", "3", "4"]:
        ship(int(a))
