"""
Story #979: ship the intro panels cut by intro_panel_layers.py: each picture goes into a klad bundle (the source the
owner and klad open), and the bundle's export is encoded as the shipped WebP.

    python assets/tools/intro_panel_ship.py 1 2 3 4

For panel N it writes, in assets/raw/story/panels/:
  panel-N.klad and panel-N.webp                 the whole painting (opaque), the panel's data entry
  panel-N-<depth>.klad and panel-N-<depth>.webp each depth layer it was cut into (transparent), for #980's drift
and removes the layer files of depths the panel no longer has. Run intro_panel_layers.py first.
"""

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


def bundle(name, png, background):
    """A klad bundle holding the picture on its own layer, and its export."""
    b = OUT / f"{name}.klad"
    if b.exists():
        shutil.rmtree(b)
    klad("new", str(b), "--width", "1920", "--height", "1200", "--background", background)
    klad("add", str(b), "layer", "image", f"src={png}", "name=painting", "x=0", "y=0", "w=1920", "h=1200")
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
