"""#922: contact sheets of the ground review shots (tests/e2e/ground-review-shots.mjs).

One sheet per set and time of day: paving, sand, soil, grass, edging, market. Each shot is a labelled thumbnail,
four to a row. Paving's 42 styles go on two sheets.

    python tests/e2e/ground-review-sheets.py [folder]     (default docs/review/922)
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'docs/review/922')
W, H, COLS, PER_SHEET = 480, 270, 4, 24
try:
    font = ImageFont.truetype('arial.ttf', 18)
except OSError:
    font = ImageFont.load_default()

shots = sorted(p for p in folder.glob('[0-9][0-9][0-9]-*.jpg'))
sets: dict[tuple[str, str], list[Path]] = {}
for p in shots:
    m = re.match(r'\d{3}-([a-z]+)-(.+)-(day|night)\.jpg$', p.name)
    if not m:
        continue
    group, _, time = m.groups()
    sets.setdefault((group, time), []).append(p)

for (group, time), files in sorted(sets.items()):
    for part in range(0, len(files), PER_SHEET):
        chunk = files[part : part + PER_SHEET]
        rows = (len(chunk) + COLS - 1) // COLS
        sheet = Image.new('RGB', (COLS * W, rows * (H + 28)), (24, 24, 24))
        d = ImageDraw.Draw(sheet)
        for i, f in enumerate(chunk):
            x, y = (i % COLS) * W, (i // COLS) * (H + 28)
            sheet.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), (x, y + 28))
            label = re.sub(r'^\d{3}-[a-z]+-|-(day|night)\.jpg$', '', f.name)
            d.text((x + 6, y + 4), label, fill=(235, 235, 235), font=font)
        suffix = f'-{part // PER_SHEET + 1}' if len(files) > PER_SHEET else ''
        out = folder / f'sheet-{group}{suffix}-{time}.jpg'
        sheet.save(out, quality=84)
        print(out)
