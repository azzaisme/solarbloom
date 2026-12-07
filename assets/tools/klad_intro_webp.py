"""Encodes a klad export of an intro panel as the shipped WebP (#979). Only re-encodes: the picture is klad's.

    python assets/tools/klad_intro_webp.py panel-1.png panel-1.webp
"""
import os
import sys

from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
img = Image.open(src).convert("RGB")
assert img.size == (1920, 1200), f"{src} is {img.size}, expected 1920x1200"
img.save(dst, "WEBP", quality=82, method=6)
print(f"{os.path.basename(dst)}  {os.path.getsize(dst) // 1024} KB")
