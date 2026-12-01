"""
Turns a klad-painted height map into a tangent-space normal map, for laid ground with relief (epic #914).

    python assets/tools/klad_height_to_normal.py height.png normal.png [size]

`height.png` is a seamless greyscale tile painted in klad with the same outlines as the style's colour looks (joints
dark and low, stones light and high); check its seams with klad_tile_check.py first. `size` is the normal map's size
in px (paving 256, sand, soil and grass 128: #922's texture plan); it defaults to half the height map.

One fixed filter, the same for every style, so anyone can re-run it and get the same file:
  1. average down to `size` (area filter);
  2. a 3×3 [1 2 1] blur, to soften klad's hard-edged fills;
  3. slopes by central differences, wrapping round the edges (so the normal map tiles exactly as the height does);
  4. n = normalize(-dh/dx · K, -dh/dy · K, 1), with h in 0…1 and K = STRENGTH (per px at `size`), stored as
     rgb = n · 0.5 + 0.5. x runs along the image's columns (the game's +X), y down its rows (the game's +Z); the
     game scales the slope by the style's `bump`.

The relief is in the height map; this script only measures it.
"""
import sys

import numpy as np
from PIL import Image

STRENGTH = 6.0

src, dst = sys.argv[1:3]
h = np.asarray(Image.open(src).convert('L')).astype(np.float64) / 255.0
s = int(sys.argv[3]) if len(sys.argv) > 3 else h.shape[0] // 2
assert h.shape[0] == h.shape[1] and h.shape[0] % s == 0, (h.shape, s)
k = h.shape[0] // s
h = h.reshape(s, k, s, k).mean(axis=(1, 3))


def wrap_blur(a):
    a = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4
    return (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4


h = wrap_blur(h)
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
n = np.stack([-dx * STRENGTH, -dy * STRENGTH, np.ones_like(h)], axis=2)
n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(np.round((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8), 'RGB').save(dst)
print(f'{dst.replace(chr(92), "/").split("/")[-2]}/normal  {s}x{s}  slope p95 {np.percentile(np.hypot(dx, dy) * STRENGTH, 95):.2f}')
