"""Turns screencast frames (tests/e2e/build-menu-gif.mjs) into a GIF at a steady frame rate, kept under a size cap.

    python tests/e2e/frames-to-gif.py <frames dir with 00000.jpg... and times.json> <out.gif> [max MB]

Each output frame shows the last screencast frame drawn by its time, so the GIF plays at the speed the game ran.
If the GIF comes out over the cap, it is made again smaller (narrower, then fewer frames a second).
"""
import json
import os
import sys

from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
cap = float(sys.argv[3]) if len(sys.argv) > 3 else 4.8
times = json.load(open(os.path.join(src, 'times.json')))
files = sorted(f for f in os.listdir(src) if f.endswith('.jpg'))
t0 = times[0]


def make(width: int, fps: int) -> int:
    step = 1 / fps
    frames, i, t = [], 0, 0.0
    end = times[-1] - t0
    while t <= end + 1e-6:
        while i + 1 < len(times) and times[i + 1] - t0 <= t:
            i += 1
        frames.append(i)
        t += step
    cache: dict[int, Image.Image] = {}
    imgs = []
    for k in frames:
        if k not in cache:
            im = Image.open(os.path.join(src, files[k])).convert('RGB')
            h = round(im.height * width / im.width)
            cache[k] = im.resize((width, h), Image.LANCZOS).quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        imgs.append(cache[k])
    imgs[0].save(dst, save_all=True, append_images=imgs[1:], duration=round(1000 / fps), loop=0, optimize=True, disposal=1)
    return os.path.getsize(dst)


for width, fps in ((880, 15), (800, 12), (720, 12), (640, 10), (560, 10)):
    size = make(width, fps)
    print(f'{dst}: {width} px, {fps} fps, {size / 1e6:.2f} MB')
    if size <= cap * 1e6:
        break
