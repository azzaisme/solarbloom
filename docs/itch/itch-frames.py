"""Pillow half of docs/itch/capture-itch.mjs: scale the full-size shots, and turn a clip's frames into a GIF, a WebM
and a still.

    python docs/itch/itch-frames.py resize <src.png> <out.jpg> <width> <height>
    python docs/itch/itch-frames.py clip <frames dir> <out dir> <name> <fps> <still frame> [crop cx cy]

`crop` (0-1) keeps that share of each frame round (cx, cy) (shares of the width and height), scaled back to size:
closer on bloombot where the follow camera's boom is held back by posts and fences.

A clip's frames are numbered PNGs. The GIF is <name>.gif (looping, one shared palette, kept under 3 MB by
narrowing it), the WebM <name>.webm (VP9) and the still <name>.jpg.
FFMPEG names the ffmpeg to use; otherwise `ffmpeg` on the PATH, otherwise the one imageio-ffmpeg carries.
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

GIF_LIMIT = 3 * 1024 * 1024 - 64 * 1024  # a little under 3 MB


def ffmpeg():
    if os.environ.get('FFMPEG'):
        return os.environ['FFMPEG']
    if shutil.which('ffmpeg'):
        return 'ffmpeg'
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def resize(src, out, width, height):
    im = Image.open(src).convert('RGB')
    if im.size != (width, height):
        # cover: crop to the aspect, then scale
        w, h = im.size
        k = max(width / w, height / h)
        cw, ch = round(width / k), round(height / k)
        left, top = (w - cw) // 2, (h - ch) // 2
        im = im.crop((left, top, left + cw, top + ch)).resize((width, height), Image.LANCZOS)
    im.save(out, quality=90, optimize=True, progressive=True, subsampling=0)
    print(f'  wrote {out} {width}x{height} {os.path.getsize(out) // 1024} KB')


def gif(frames, out, fps, width):
    small = [f.resize((width, round(width * f.height / f.width)), Image.LANCZOS) for f in frames]
    sample = Image.new('RGB', (small[0].width, small[0].height * 4))
    for k in range(4):
        sample.paste(small[min(len(small) - 1, k * len(small) // 4 + len(small) // 8)], (0, small[0].height * k))
    pal = sample.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    q = [f.quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG) for f in small]
    q[0].save(out, save_all=True, append_images=q[1:], duration=round(1000 / fps), loop=0, optimize=True, disposal=1)
    return os.path.getsize(out)


def clip(src, outdir, name, fps, still, crop=1.0, cx=0.5, cy=0.55):
    files = sorted(Path(src).glob('*.png'))
    if not files:
        sys.exit(f'no frames in {src}')
    frames = [Image.open(p).convert('RGB') for p in files]
    if crop < 1:
        # closer on bloombot: `crop` of the frame round (cx, cy), scaled back up to the frame's size
        w, h = frames[0].size
        cw, ch = round(w * crop), round(h * crop)
        left = min(max(0, round(w * cx - cw / 2)), w - cw)
        top = min(max(0, round(h * cy - ch / 2)), h - ch)
        frames = [f.crop((left, top, left + cw, top + ch)).resize((w, h), Image.LANCZOS) for f in frames]
        tmp = Path(src) / 'cropped'
        tmp.mkdir(exist_ok=True)
        for i, f in enumerate(frames):
            f.save(tmp / f'{i:04d}.png')
        src = tmp
    out = Path(outdir)
    # the still: one frame at full size
    frames[min(still, len(frames) - 1)].save(out / f'{name}.jpg', quality=90, optimize=True, progressive=True)
    # the GIF: every other frame (half the rate), as wide as fits under the limit
    for width, step in ((640, 2), (560, 2), (480, 2), (480, 3), (400, 3), (360, 4)):
        size = gif(frames[::step], out / f'{name}.gif', fps / step, width)
        if size <= GIF_LIMIT:
            break
    print(f'  wrote {out / (name + ".gif")} {width} px {size // 1024} KB, {len(frames[::step])} frames at {fps / step:g} fps')
    # the WebM
    webm = out / f'{name}.webm'
    subprocess.run(
        [ffmpeg(), '-loglevel', 'error', '-y', '-framerate', str(fps), '-i', str(Path(src) / '%04d.png'),
         '-vf', 'scale=1280:-2', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1',
         '-deadline', 'good', '-pix_fmt', 'yuv420p', '-an', str(webm)],
        check=True,
    )
    print(f'  wrote {webm} {os.path.getsize(webm) // 1024} KB')


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'resize':
        resize(sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]))
    elif cmd == 'clip':
        clip(sys.argv[2], sys.argv[3], sys.argv[4], float(sys.argv[5]), int(sys.argv[6]), *map(float, sys.argv[7:10]))
    else:
        sys.exit(__doc__)
