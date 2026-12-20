"""
Story #979: cut a restyled intro panel into its five depth layers (sky, far, middle, subject, near).

The owner restyles the 3D render in an image tool (assets/raw/intro-panels/restyle-kit/). This script splits that
painting by depth so the intro (#980, src/story/IntroArt.ts) can drift the layers against each other. Each layer is
the painting where that depth shows, plus a band of filled-in painting (INSET px) reaching under the layers in front,
so nothing behind shows a hole when the layers slide.

    python assets/tools/intro_panel_layers.py 3

writes assets/raw/story/panels/renders/panel-3-cut-<depth>.png (1920 x 1200 RGBA) and panel-3-cut-masks.png (a
contact sheet). The regions are traced for the painting they were made from (coordinates on its 1280 x 800 frame);
a new restyle needs them looked at again.
"""

import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
W, H = 1920, 1200
SRC_W, SRC_H = 1280, 800
K = W / SRC_W
# how far a back layer reaches under the one in front: the near layer drifts up to about 1.3% of 108% of the width
# against the sky (about 27 px at 1920), so 36 px leaves room
INSET = 36
DEPTHS = ["sky", "far", "middle", "subject", "near"]
# the pixels next to a nearer layer that a layer gives up (see layers())
RING = 5

PANELS = {
    3: {
        "src": "assets/raw/intro-panels/restyle-kit/restyled.webp",
        # the glass of the window (everything outside is seen through it)
        "window": (272, 0, 1062, 468),
        # where the sea meets the sky, and the box the island stands in
        "horizon": 331,
        "island": (292, 248, 842, 356),
        # a strip of pure sky beside the island, for the sky's brightness row by row
        "sky_ref": (900, 1050),
        # the subject above the bench: Bloombot, its pillow and cloth (outline drawn loose: GrabCut finds the edge)
        "subject": [
            (238, 600), (240, 568), (262, 548), (330, 540), (316, 505), (300, 492), (268, 488), (262, 476), (290, 456),
            (320, 448), (333, 440), (328, 425), (305, 410), (308, 398), (320, 398), (338, 412), (350, 405), (360, 380),
            (370, 350), (388, 341), (398, 360), (398, 395), (410, 398), (440, 396), (462, 398), (476, 412), (476, 430),
            (470, 442), (500, 444), (540, 446), (575, 456), (600, 478), (615, 515), (628, 555), (648, 600),
        ],
        # the lamp: drawn tight by hand (its brass is the wall's colour, so GrabCut can't find it)
        "lamp": [
            (38, 372), (56, 349), (150, 355), (156, 365), (152, 393), (186, 398), (198, 408), (196, 420), (186, 440),
            (172, 560), (170, 585), (205, 586), (212, 600), (205, 618), (118, 620), (108, 608), (110, 590), (155, 584),
            (160, 560), (178, 425), (155, 405), (136, 436), (110, 442), (92, 425), (80, 400), (44, 387),
        ],
        "mug": (838, 556, 894, 616),
        # the bench: its top from this line down, to the floor
        "bench_top": 576,
        "bench_x": (46, 1140),
        # the chair at the right edge
        "near": [(1140, 548), (1280, 505), (1280, 800), (1132, 800)],
    }
}


def poly_mask(pts, scale=K):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array([(int(x * scale), int(y * scale)) for x, y in pts], np.int32)], 255)
    return m


def rect_mask(r, scale=K):
    m = np.zeros((H, W), np.uint8)
    x0, y0, x1, y1 = [int(v * scale) for v in r]
    m[y0:y1, x0:x1] = 255
    return m


def grabcut(img, loose, iters=6, band=12):
    """The object inside a loose outline: GrabCut seeded with the outline as probably-object, a band round it as
    probably-not, and the rest as not."""
    mask = np.full((H, W), cv2.GC_BGD, np.uint8)
    near = cv2.dilate(loose, np.ones((2 * band + 1, 2 * band + 1), np.uint8))
    mask[near > 0] = cv2.GC_PR_BGD
    mask[loose > 0] = cv2.GC_PR_FGD
    core = cv2.erode(loose, np.ones((2 * band + 1, 2 * band + 1), np.uint8))
    mask[core > 0] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    out = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # keep the main pieces only, holes filled
    out = cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(out)
    keep = np.zeros_like(out)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] > 2500:
            keep[lab == i] = 255
    return keep


def regions(n, img):
    p = PANELS[n]
    b, g, r = [img[..., i].astype(np.int32) for i in range(3)]
    lum = (0.299 * r + 0.587 * g + 0.114 * b).astype(np.int32)

    near = poly_mask(p["near"])
    bench = np.zeros((H, W), np.uint8)
    bx0, bx1 = [int(v * K) for v in p["bench_x"]]
    bench[int(p["bench_top"] * K):, bx0:bx1] = 255
    subj = grabcut(img, poly_mask(p["subject"]))
    lamp = poly_mask(p["lamp"])
    subject = cv2.bitwise_or(cv2.bitwise_or(subj, lamp), cv2.bitwise_or(bench, rect_mask(p["mug"])))
    subject[near > 0] = 0

    # outside: the bluish glass inside the window, where nothing nearer is
    win = rect_mask(p["window"])
    blue = ((b > r + 12) & (b >= g)).astype(np.uint8) * 255
    outside = cv2.bitwise_and(win, blue)
    outside = cv2.morphologyEx(outside, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    outside[subject > 0] = 0
    outside[near > 0] = 0

    # far: the sea below the horizon, and the island: darker than the sky beside it on the same row
    far = np.zeros((H, W), np.uint8)
    far[int(p["horizon"] * K):, :] = 255
    ix0, iy0, ix1, iy1 = [int(v * K) for v in p["island"]]
    sx0, sx1 = [int(v * K) for v in p["sky_ref"]]
    for y in range(iy0, min(iy1, int(p["horizon"] * K) + 1)):
        ref = np.median(lum[y, sx0:sx1])
        row = lum[y, ix0:ix1] < ref - 8
        far[y, ix0:ix1] = np.maximum(far[y, ix0:ix1], row.astype(np.uint8) * 255)
    far = cv2.morphologyEx(far, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # a hair wider, so no fringe of the island's edge is left in the sky
    far = cv2.dilate(far, np.ones((5, 5), np.uint8))
    far = cv2.bitwise_and(far, outside)
    sky = cv2.bitwise_and(outside, cv2.bitwise_not(far))

    middle = np.full((H, W), 255, np.uint8)
    for m in (sky, far, subject, near):
        middle[m > 0] = 0
    return {"sky": sky, "far": far, "middle": middle, "subject": subject, "near": near}


def spread(img, own):
    """The layer's own colours carried outward over everything else: a blur that counts only the layer's pixels,
    tried small first and larger where the small one finds none (so a hole fills from its nearest edge)."""
    m = (own > 0).astype(np.float32)
    src = img.astype(np.float32) * m[..., None]
    out = img.astype(np.float32).copy()
    todo = m < 0.5
    for scale, sigma in ((1, 3), (2, 4), (4, 4), (8, 4), (16, 4), (32, 4)):
        w, h = W // scale, H // scale
        s_ = cv2.resize(src, (w, h), interpolation=cv2.INTER_AREA)
        m_ = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA)
        num = cv2.GaussianBlur(s_, (0, 0), sigma)
        den = cv2.GaussianBlur(m_, (0, 0), sigma)
        num = cv2.resize(num, (W, H), interpolation=cv2.INTER_LINEAR)
        den = cv2.resize(den, (W, H), interpolation=cv2.INTER_LINEAR)
        ok = todo & (den > 0.04)
        out[ok] = num[ok] / den[ok][:, None]
        todo &= ~ok
        if not todo.any():
            break
    return np.clip(out, 0, 255).astype(np.uint8)


def layers(img, reg):
    """Each layer's picture and alpha: its own region, plus INSET px reaching under every layer in front, painted in
    from its own pixels (so the reach looks like more of the same, not like what covers it)."""
    out = {}
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * INSET + 1, 2 * INSET + 1))
    ring = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * RING + 1, 2 * RING + 1))
    for i, d in enumerate(DEPTHS):
        front = np.zeros((H, W), np.uint8)
        for e in DEPTHS[i + 1:]:
            front = cv2.bitwise_or(front, reg[e])
        # a cut is never exact: the last few pixels by a nearer layer can hold its edge, which would show as a ghost
        # outline when the layers slide. Those pixels are painted in like the reach.
        own = cv2.bitwise_and(reg[d], cv2.bitwise_not(cv2.dilate(front, ring)))
        if d == "sky":
            reach = cv2.bitwise_not(reg[d])  # the back layer is whole: everything else is filled with sky
        else:
            reach = cv2.bitwise_and(cv2.dilate(reg[d], ker), front)
        # everywhere outside the layer's own pixels is painted from them, so a soft edge or a slide shows only more
        # of the same layer
        pic = spread(img, own)
        # its whole region shows (the given-up ring too, painted in), and the reach under the layers in front
        alpha = cv2.bitwise_or(reg[d], reach)
        if d != "sky":
            # a soft edge of a pixel or two, so a cut never shows as a hard stair
            alpha = cv2.GaussianBlur(alpha, (5, 5), 0)
        out[d] = np.dstack([pic, alpha])
    return out


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    p = PANELS[n]
    src = cv2.imread(str(ROOT / p["src"]), cv2.IMREAD_COLOR)
    assert src is not None, p["src"]
    img = cv2.resize(src, (W, H), interpolation=cv2.INTER_LANCZOS4)
    reg = regions(n, img)
    lay = layers(img, reg)
    out = ROOT / "assets/raw/story/panels/renders"
    out.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out / f"panel-{n}-cut.png"), img)
    for d, im in lay.items():
        cv2.imwrite(str(out / f"panel-{n}-cut-{d}.png"), im)
    # a contact sheet: each layer over magenta
    sheet = np.zeros((H // 4, (W // 4) * 5, 3), np.uint8)
    for i, d in enumerate(DEPTHS):
        im = lay[d]
        a = im[..., 3:4].astype(np.float32) / 255
        comp = (im[..., :3] * a + np.array([255, 0, 255]) * (1 - a)).astype(np.uint8)
        sheet[:, i * (W // 4):(i + 1) * (W // 4)] = cv2.resize(comp, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(out / f"panel-{n}-cut-masks.png"), sheet)
    print("cut", n, {d: int((reg[d] > 0).sum() * 100 / (W * H)) for d in DEPTHS})


if __name__ == "__main__":
    main()
