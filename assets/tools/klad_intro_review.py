"""Review shots for the intro's painted panels (#979): how each panel looks on a 1920 x 1080 screen (shown to cover,
60 px off the top and bottom) and on the Steam Deck (1280 x 800, the whole panel), with a subtitle line where the
intro puts it, plus one sheet of all four side by side. Only lays the shipped WebPs out; the pictures are klad's.

    python assets/tools/klad_intro_review.py            writes docs/review/979-intro-panels/
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "assets", "raw", "story", "panels")
OUT = os.path.join(ROOT, "docs", "review", "979-intro-panels")
TITLES = ["1 · The city that ran all night", "2 · The fog", "3 · One lamp", "4 · The boat"]
# the narration's first words over each panel (docs/story/script.md V01-V04), to check the subtitle sits clear
LINES = [
    "See that island? There used to be a city there, and it ran all night, every night,",
    "When the water ran out, a grey fog came up out of the dry basin in the middle of the city",
    "I left as well, after a while. The robots here always called me the maker,",
    "The morning tide will carry your boat over to the island.",
]


def font(size):
    for name in ("seguisb.ttf", "segoeui.ttf", "arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def cover(img, w, h):
    scale = max(w / img.width, h / img.height)
    r = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    x, y = (r.width - w) // 2, (r.height - h) // 2
    return r.crop((x, y, x + w, y + h))


def subtitle(img, text):
    d = ImageDraw.Draw(img, "RGBA")
    f = font(round(img.height * 0.03))
    tw = d.textlength(text, font=f)
    x, y = (img.width - tw) / 2, img.height * 0.88
    pad = img.height * 0.012
    d.rounded_rectangle((x - pad * 2, y - pad, x + tw + pad * 2, y + f.size + pad * 1.4), radius=pad * 1.5, fill=(20, 18, 24, 150))
    d.text((x, y), text, font=f, fill=(250, 246, 236, 255))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    panels = [Image.open(os.path.join(SRC, f"panel-{n}.webp")).convert("RGB") for n in range(1, 5)]
    for n, img in enumerate(panels, 1):
        subtitle(cover(img, 1920, 1080), LINES[n - 1]).save(os.path.join(OUT, f"panel-{n}-1920x1080.jpg"), quality=88)
        subtitle(cover(img, 1280, 800), LINES[n - 1]).save(os.path.join(OUT, f"panel-{n}-deck-1280x800.jpg"), quality=88)
    # the sheet: all four side by side, 2 x 2, with titles
    cw, ch, gap, top = 960, 600, 24, 56
    sheet = Image.new("RGB", (cw * 2 + gap * 3, (ch + top) * 2 + gap * 3), (24, 22, 28))
    d = ImageDraw.Draw(sheet)
    f = font(30)
    for i, img in enumerate(panels):
        x = gap + (i % 2) * (cw + gap)
        y = gap + (i // 2) * (ch + top + gap)
        d.text((x, y + 8), TITLES[i], font=f, fill=(240, 232, 216))
        sheet.paste(img.resize((cw, ch), Image.LANCZOS), (x, y + top))
    sheet.save(os.path.join(OUT, "sheet.jpg"), quality=88)
    total = sum(os.path.getsize(os.path.join(SRC, f"panel-{n}.webp")) for n in range(1, 5))
    print(f"wrote {OUT}; the four panels weigh {total / 1024:.0f} KB together")


if __name__ == "__main__":
    main()
