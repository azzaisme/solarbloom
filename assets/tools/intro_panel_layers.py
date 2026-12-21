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
INSET = 90
DEPTHS = ["sky", "far", "middle", "subject", "near"]
# the pixels next to a nearer layer that a layer gives up (see layers())
RING = 5

# the owner's restyles (assets/raw/intro-panels/restyle-kit/), and which depth layers each is cut into
PANELS = {
    1: {"src": "assets/raw/intro-panels/restyle-kit/panel-1-restyle.png", "depths": ["sky", "far", "middle"]},
    2: {"src": "assets/raw/intro-panels/restyle-kit/panel-2-restyle.png", "depths": ["sky", "far", "middle", "subject", "near"]},
    3: {"src": "assets/raw/intro-panels/restyle-kit/panel-3-restyled.png", "depths": ["sky", "far", "middle", "subject", "near"]},
    4: {"src": "assets/raw/intro-panels/restyle-kit/panel-4-restyle.png", "depths": ["sky", "far", "middle", "subject"]},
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


def below(y, x0=0, x1=SRC_W):
    m = np.zeros((H, W), np.uint8)
    m[int(y * K):, int(x0 * K):int(x1 * K)] = 255
    return m


def union(*ms):
    out = np.zeros((H, W), np.uint8)
    for m in ms:
        out = cv2.bitwise_or(out, m)
    return out


def minus(a, *bs):
    out = a.copy()
    for b in bs:
        out[b > 0] = 0
    return out


def lum_of(img):
    b, g, r = [img[..., i].astype(np.int32) for i in range(3)]
    return (0.299 * r + 0.587 * g + 0.114 * b).astype(np.int32)


def land_against_sky(img, box, sure_sky_y, guess_y, sure_land_y):
    """Land (or a city) standing against the sky inside `box`: GrabCut seeded with everything above `sure_sky_y` as
    sky and everything below `sure_land_y` as land; between them it decides, starting from sky above `guess_y` and
    land below it (seeding the whole band as land took in the sky between the towers)."""
    x0, y0, x1, y1 = [int(v * K) for v in box]
    mask = np.full((H, W), cv2.GC_BGD, np.uint8)
    mask[y0:y1, x0:x1] = cv2.GC_PR_FGD
    mask[y0:int(guess_y * K), x0:x1] = cv2.GC_PR_BGD
    mask[:int(sure_sky_y * K), :] = cv2.GC_BGD
    mask[int(sure_land_y * K):y1, x0:x1] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    out = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    return cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))


def dark_in(img, shape, delta=18):
    """The dark things (chimneys, pine tops) against bright sky inside `shape`: darker than the brightest of each row
    of it by `delta`."""
    lum = lum_of(img)
    out = np.zeros((H, W), np.uint8)
    ys, xs = np.nonzero(shape)
    for y in np.unique(ys):
        row = xs[ys == y]
        ref = np.percentile(lum[y, row], 85)
        sel = row[lum[y, row] < ref - delta]
        out[y, sel] = 255
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return cv2.dilate(out, np.ones((5, 5), np.uint8))


def regions_1(img):
    """The city from the sea: the sky (and the smoke in it), the city down to its waterline, the sea in front."""
    sea = below(556)
    city = minus(land_against_sky(img, (0, 80, 1280, 556), 80, 290, 420), sea)
    # the chimneys and the mast stand up thin out of it: kept with the city
    stacks = union(*[rect_mask(r) for r in [(158, 212, 192, 320), (295, 180, 327, 320), (500, 160, 532, 320), (648, 140, 680, 230),
                                             (880, 150, 912, 320), (996, 172, 1028, 320), (1148, 232, 1182, 320), (355, 100, 440, 320)]])
    city = union(city, dark_in(img, stacks, 14))
    sky = minus(np.full((H, W), 255, np.uint8), city, sea)
    return {"sky": sky, "far": city, "middle": sea}


def regions_2(img):
    """The fog: the sky over the roofs, the buildings standing in the fog, the square with its basin, the sleeper by
    the lamp post with the crates and the barrel, and the dark paving at our feet."""
    loose = union(
        poly_mask([(0, 0), (130, 0), (130, 470), (0, 470)]),
        poly_mask([(160, 0), (245, 0), (360, 0), (490, 135), (490, 470), (160, 470)]),
        poly_mask([(515, 60), (690, 55), (700, 60), (790, 55), (870, 90), (945, 115), (945, 470), (515, 470)]),
        poly_mask([(1070, 90), (1180, 20), (1280, 0), (1280, 470), (1060, 470)]),
    )
    buildings = grabcut(img, loose)
    buildings = cv2.bitwise_and(buildings, cv2.bitwise_not(below(470)))
    near = below(700)
    subject = union(
        poly_mask([(203, 405), (228, 398), (252, 410), (248, 470), (238, 480), (238, 600), (255, 625), (265, 650), (270, 690), (195, 690), (198, 640), (215, 600), (222, 480), (208, 465)]),
        rect_mask((30, 584, 124, 660)),
        rect_mask((0, 598, 30, 655)),
        rect_mask((1198, 593, 1272, 682)),
    )
    subject = minus(subject, near)
    sky = minus(np.full((H, W), 255, np.uint8), buildings, below(470))
    middle = minus(below(470), near, subject)
    return {"sky": sky, "far": buildings, "middle": middle, "subject": subject, "near": near}


def regions_3(img):
    """The workshop at night: the night sky through the window, the bay with the island, the room (walls, window,
    sill, sparrow, jug), the bench with Bloombot, the lamp, the mug and the page, and the chair at the right edge."""
    b, g, r = [img[..., i].astype(np.int32) for i in range(3)]
    lum = lum_of(img)
    near = poly_mask([(1140, 560), (1195, 528), (1280, 518), (1280, 800), (1135, 800)])
    bot = grabcut(img, poly_mask([
        (218, 630), (222, 560), (262, 535), (300, 528), (285, 500), (258, 488), (262, 470), (300, 452), (318, 440), (300, 410),
        (298, 395), (318, 392), (338, 412), (350, 372), (360, 345), (390, 342), (392, 392), (430, 395), (470, 402), (478, 440),
        (540, 445), (600, 470), (632, 520), (650, 565), (700, 572), (725, 678), (355, 682), (350, 640), (240, 640)]))
    lamp = poly_mask([(40, 375), (52, 350), (95, 345), (165, 372), (168, 400), (190, 430), (192, 450), (168, 470), (150, 525),
                      (135, 580), (190, 588), (205, 605), (195, 622), (95, 622), (88, 600), (120, 585), (138, 520), (160, 455),
                      (130, 440), (105, 445), (70, 420), (45, 400)])
    # the leaves and the antenna, drawn by hand: thin against the busy window, GrabCut lost them
    leaves = union(
        poly_mask([(355, 400), (352, 375), (365, 355), (388, 342), (397, 365), (395, 395), (375, 420), (362, 418)]),
        poly_mask([(262, 480), (285, 460), (330, 448), (342, 460), (335, 482), (300, 492), (266, 492)]),
        poly_mask([(300, 392), (320, 386), (332, 400), (356, 420), (350, 434), (324, 417), (303, 413)]),
    )
    subject = minus(union(bot, leaves, lamp, below(590, 25, 1138), rect_mask((842, 555, 902, 616))), near)
    win = rect_mask((276, 0, 1058, 462))
    blue = ((b > r + 10) & (b >= g - 4)).astype(np.uint8) * 255
    outside = minus(cv2.morphologyEx(cv2.bitwise_and(win, blue), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), subject, near)
    far = np.zeros((H, W), np.uint8)
    far[int(345 * K):, :] = 255
    ix0, iy0, ix1, iy1 = [int(v * K) for v in (278, 248, 880, 350)]
    sx0, sx1 = [int(v * K) for v in (940, 1050)]
    for y in range(iy0, min(iy1, int(345 * K) + 1)):
        ref = np.median(lum[y, sx0:sx1])
        far[y, ix0:ix1] = np.maximum(far[y, ix0:ix1], (lum[y, ix0:ix1] < ref - 8).astype(np.uint8) * 255)
    far = cv2.dilate(cv2.morphologyEx(far, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), np.ones((5, 5), np.uint8))
    far = cv2.bitwise_and(far, outside)
    sky = minus(outside, far)
    middle = minus(np.full((H, W), 255, np.uint8), sky, far, subject, near)
    return {"sky": sky, "far": far, "middle": middle, "subject": subject, "near": near}


def regions_4(img):
    """The boat at dawn: the sky, the mainland's hills and pines in the mist, the water with the workshop, its
    slipway and the mooring post, and the boat with Bloombot and its lantern."""
    workshop = union(
        poly_mask([(1030, 200), (1040, 185), (1180, 40), (1230, 0), (1280, 0), (1280, 480), (1035, 480)]),
        poly_mask([(935, 400), (1280, 385), (1280, 570), (1090, 562), (935, 535)]),
        rect_mask((848, 452, 906, 528)),
    )
    shore = np.zeros((H, W), np.uint8)
    # where the water starts below the far shore and the mist: a little lower towards the right
    pts = [(0, 352), (450, 360), (700, 385), (1040, 390), (1280, 392), (1280, 800), (0, 800)]
    shore = poly_mask(pts)
    land = minus(land_against_sky(img, (0, 30, 1280, 400), 30, 170, 300), shore, workshop)
    # the pine tops against the bright sky
    pines = poly_mask([(420, 230), (455, 110), (520, 150), (600, 150), (690, 140), (745, 110), (790, 50), (835, 110), (875, 110),
                       (905, 85), (950, 95), (990, 95), (1022, 55), (1060, 120), (1060, 330), (420, 330)])
    land = minus(union(land, dark_in(img, pines, 16)), shore, workshop)
    boat = grabcut(img, poly_mask([
        (148, 800), (150, 712), (205, 655), (288, 640), (290, 468), (240, 468), (238, 450), (278, 418), (530, 408), (562, 455),
        (530, 470), (530, 515), (560, 508), (622, 505), (625, 540), (600, 560), (592, 612), (614, 640), (616, 700), (600, 800)]))
    boat = union(boat, rect_mask((212, 485, 288, 602)))
    sky = minus(np.full((H, W), 255, np.uint8), land, shore, workshop, boat)
    middle = minus(union(shore, workshop), boat)
    return {"sky": sky, "far": land, "middle": middle, "subject": boat}


def regions(n, img):
    return {1: regions_1, 2: regions_2, 3: regions_3, 4: regions_4}[n](img)


def spread(img, own):
    """The layer's own colours carried outward over everything else: a blur that counts only the layer's pixels,
    tried small first and larger where the small one finds none (so a hole fills from its nearest edge)."""
    m = (own > 0).astype(np.float32)
    src = img.astype(np.float32) * m[..., None]
    out = img.astype(np.float32).copy()
    todo = m < 0.5
    for scale, sigma in ((1, 3), (2, 4), (4, 4), (8, 4), (16, 4), (32, 4), (64, 4), (120, 6)):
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
    if todo.any() and m.any():
        out[todo] = (src.sum(axis=(0, 1)) / m.sum())
    return np.clip(out, 0, 255).astype(np.uint8)


def layers(img, reg, depths):
    """Each layer's picture and alpha: its own region, plus INSET px reaching under every layer in front, painted in
    from its own pixels (so the reach looks like more of the same, not like what covers it)."""
    out = {}
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * INSET + 1, 2 * INSET + 1))
    ring = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * RING + 1, 2 * RING + 1))
    for i, d in enumerate(depths):
        front = np.zeros((H, W), np.uint8)
        for e in depths[i + 1:]:
            front = cv2.bitwise_or(front, reg[e])
        # a cut is never exact: the last few pixels by a nearer layer can hold its edge, which would show as a ghost
        # outline when the layers slide. Those pixels are painted in like the reach.
        own = cv2.bitwise_and(reg[d], cv2.bitwise_not(cv2.dilate(front, ring)))
        if i == 0:
            reach = cv2.bitwise_not(reg[d])  # the back layer is whole: everything else is filled with sky
        else:
            reach = cv2.bitwise_and(cv2.dilate(reg[d], ker), front)
        # everywhere outside the layer's own pixels is painted from them, so a soft edge or a slide shows only more
        # of the same layer
        pic = spread(img, own)
        # its whole region shows (the given-up ring too, painted in), and the reach under the layers in front
        alpha = cv2.bitwise_or(reg[d], reach)
        if i > 0:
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
    depths = p["depths"]
    lay = layers(img, reg, depths)
    out = ROOT / "assets/raw/story/panels/renders"
    out.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out / f"panel-{n}-cut.png"), img)
    for d, im in lay.items():
        cv2.imwrite(str(out / f"panel-{n}-cut-{d}.png"), im)
    # a contact sheet: each layer over magenta
    sheet = np.zeros((H // 4, (W // 4) * len(depths), 3), np.uint8)
    for i, d in enumerate(depths):
        im = lay[d]
        a = im[..., 3:4].astype(np.float32) / 255
        comp = (im[..., :3] * a + np.array([255, 0, 255]) * (1 - a)).astype(np.uint8)
        sheet[:, i * (W // 4):(i + 1) * (W // 4)] = cv2.resize(comp, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(out / f"panel-{n}-cut-masks.png"), sheet)
    print("cut", n, {d: int((reg[d] > 0).sum() * 100 / (W * H)) for d in depths})


if __name__ == "__main__":
    main()
