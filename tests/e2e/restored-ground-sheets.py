"""Side-by-side sheets of the restored ground review shots (tests/e2e/restored-ground-shots.mjs).

    python tests/e2e/restored-ground-sheets.py <dir> [left-phase] [right-phase] [left-dir] [name]

Each row is one place and spot: the left phase (default dead) beside the right phase (default restored), with a label.
With a left-dir, the left picture comes from that folder instead (e.g. the before set's restored shots beside the
after set's), each side labelled with its folder. Sheets go to <dir>/<name>-<n>.jpg (name: sheet), four rows each.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

d = Path(sys.argv[1])
left = sys.argv[2] if len(sys.argv) > 2 else 'dead'
right = sys.argv[3] if len(sys.argv) > 3 else 'restored'
left_dir = Path(sys.argv[4]) if len(sys.argv) > 4 else d
name = sys.argv[5] if len(sys.argv) > 5 else 'sheet'
W, H = 640, 360
rows = sorted(p.name[len(right) + 1:] for p in d.glob(f'{right}-*.jpg'))
for n in range(0, len(rows), 4):
    chunk = rows[n:n + 4]
    sheet = Image.new('RGB', (W * 2 + 12, (H + 26) * len(chunk)), (24, 24, 24))
    draw = ImageDraw.Draw(sheet)
    for i, tail in enumerate(chunk):
        y = i * (H + 26)
        for j, (folder, phase) in enumerate(((left_dir, left), (d, right))):
            p = folder / f'{phase}-{tail}'
            if p.exists():
                sheet.paste(Image.open(p).resize((W, H)), (j * (W + 12), y + 26))
            tag = f'{folder.name}  ' if left_dir != d else ''
            draw.text((j * (W + 12) + 6, y + 6), f'{tag}{phase}  {tail[:-4]}', fill=(240, 240, 240))
    sheet.save(d / f'{name}-{n // 4 + 1}.jpg', quality=84)
    print(d / f'{name}-{n // 4 + 1}.jpg')
