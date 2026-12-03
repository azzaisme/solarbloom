"""#923: paints the paving catalogue's 32 further styles with klad brush strokes and fills (JSON lines for `klad apply`).

    python klad_paving_textures.py <style> <sheet> > ops.jsonl
    python klad_paving_textures.py --list                 the styles
    python klad_paving_textures.py --sheets <style>       its sheets: "<name>:<tile|once>" ...
    python klad_paving_textures.py --background <style> <sheet>
    python klad_paving_textures.py --scale <style>        metres per tile repeat (1, 2 or 4)

Every style has four looks (sheets 0–3), 512 px square, colour only (#922's texture plan on #914). The renderer gives
each square one look and switches at the square's edge while the world-space pattern runs on, so the looks of a style
share everything such an edge could cut through: **the layout and every piece's colour are painted the same in all
four looks** (the base pass, from `L` and `C`, both seeded by the style alone). The looks differ only in wear laid on
top (moss, stains, chips, cracks, lichen, salt bloom, crazing; the `wear` pass, seeded by the look), and no wear mark
comes near a line where squares meet within the tile, so the switch never shows.

Some styles carry extra sheets:
- `stripe-<n>`: the band laid down the middle of a run (the striped path). Tiles along x; the run's direction is x.
- `edge-<n>`: the course laid along a path's edge (brick-edged gravel). Tiles along x; the outside edge is y = 0.
- `centre`: the medallion in the middle of a patch-wide pattern (rosette, brick circles). Drawn once, not tiled.
  The rings round it come from the style's ordinary looks, which are a run of rows: the renderer lays row k of the
  look along ring k (polar coordinates round the patch's centre), so the joints follow the circles.

The tile is drawn in S units (each K px) in the middle of a canvas three tiles wide (as assets/raw/textures/house/paint.py
and #917's sand do): klad 0.2.0's --wrap drops a dab's overhang across the edge, so every mark that reaches past an
edge is painted again a tile over, and `klad render --region 512,512,512,512` cuts out the middle. Light comes from the upper
left. Colours are warm and soft, with low contrast between stones, as #916 asks for paving.
"""
import json
import math
import random
import sys
import zlib

S = 256  # the tile in drawing units; the PNG is K times that (512 px, #922's size for paving)
K = 2
O = S
out = []
WRAP = {'x': True, 'y': True}
HEIGHT = [False]  # painting the style's height map instead of a look: only marks given a height (h=True) are drawn
PIECES = []  # every laid piece the base drew (outline, colour, joint), for the wear pass
REG = [True]


# ───────────── wrapped marks ─────────────

def _copies(xs, ys, m):
    """The copies of a mark that reach the tile or the half tile beyond it: the seam check renders the drawing half
    a tile over (canvas [1.5 S, 2.5 S]), so every copy reaching into [0, 1.5 S] must be painted, not only those on
    the tile itself."""
    for ox in ((-S, 0, S) if WRAP['x'] else (0,)):
        for oy in ((-S, 0, S) if WRAP['y'] else (0,)):
            if min(xs) + ox - m > 1.5 * S or max(xs) + ox + m < 0 or min(ys) + oy - m > 1.5 * S or max(ys) + oy + m < 0:
                continue
            yield ox, oy


def stroke(brush, size, color, pts, opacity=1.0, pressure=None, h=False):
    """A brush stroke, with a copy a tile over wherever it reaches past an edge."""
    if HEIGHT[0] and not h:
        return
    if len(pts) == 1:
        pts = [pts[0], (pts[0][0] + 0.3, pts[0][1] + 0.2)]
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, size / 2 + 2):
        d = 'M ' + ' L '.join(f'{(x + ox + O) * K:.1f} {(y + oy + O) * K:.1f}' for x, y in pts)
        op = {'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': round(size * K, 2), 'color': color, 'path': d, 'opacity': round(opacity, 3)}
        if pressure:
            op['pressure'] = pressure
        out.append(op)


def fill(color, pts, h=False):
    """A filled polygon, wrapped like a stroke. A fill covering no pixel aborts the whole apply, so tiny or
    sliver shapes are dropped here."""
    if HEIGHT[0] and not h:
        return
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    if max(xs) - min(xs) < 1.2 or max(ys) - min(ys) < 1.2:
        return
    for ox, oy in _copies(xs, ys, 0):
        # klad needs the fill to land on the canvas
        if min(xs) + ox + O >= 3 * S or max(xs) + ox + O <= 0 or min(ys) + oy + O >= 3 * S or max(ys) + oy + O <= 0:
            continue
        out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round((x + ox + O) * K, 1), round((y + oy + O) * K, 1)] for x, y in pts], 'color': color})


def hexa(c, a):
    return c + f'{max(0, min(255, int(a * 255))):02x}'


def shade(c, k):
    """Lighter (k > 0, towards white) or darker (k < 0, towards black)."""
    r, g, b = int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)
    if k >= 0:
        r, g, b = r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k
    else:
        r, g, b = r * (1 + k), g * (1 + k), b * (1 + k)
    return f'#{int(r):02x}{int(g):02x}{int(b):02x}'


def mix(a, b, t):
    ra, ga, ba = int(a[1:3], 16), int(a[3:5], 16), int(a[5:7], 16)
    rb, gb, bb = int(b[1:3], 16), int(b[3:5], 16), int(b[5:7], 16)
    return f'#{int(ra + (rb - ra) * t):02x}{int(ga + (gb - ga) * t):02x}{int(ba + (bb - ba) * t):02x}'


def tone(C, base, spread=0.08):
    """A stone's own colour: the style's colour, a little lighter or darker, a little warmer or cooler."""
    k = C.uniform(-spread, spread)
    c = shade(base, k)
    return mix(c, C.choice(['#d8b48c', '#b9b4aa', '#e0cfae']), C.uniform(0, spread * 0.8))


# ───────────── shapes ─────────────

def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def inset(pts, g):
    """A convex polygon pulled in towards its middle by about g px."""
    cx = sum(x for x, _ in pts) / len(pts)
    cy = sum(y for _, y in pts) / len(pts)
    r = max(1.0, sum(math.hypot(x - cx, y - cy) for x, y in pts) / len(pts))
    k = max(0.05, 1 - g / r)
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in pts]


def rounded(pts, r, n=3):
    """The polygon's corners rounded off: each corner becomes a short arc, so stones look worn, not cut."""
    res = []
    m = len(pts)
    for i in range(m):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % m]
        a = (p0[0] - p1[0], p0[1] - p1[1])
        b = (p2[0] - p1[0], p2[1] - p1[1])
        la, lb = math.hypot(*a), math.hypot(*b)
        rr = min(r, la * 0.45, lb * 0.45)
        s = (p1[0] + a[0] / la * rr, p1[1] + a[1] / la * rr)
        e = (p1[0] + b[0] / lb * rr, p1[1] + b[1] / lb * rr)
        for k in range(n + 1):  # a quadratic curve from s to e round the corner
            t = k / n
            res.append(((1 - t) ** 2 * s[0] + 2 * (1 - t) * t * p1[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * (1 - t) * t * p1[1] + t * t * e[1]))
    return res


def wobble(pts, R, w, n=3):
    """Edges broken into a few points each, nudged up to w px: hand-cut, not ruled."""
    res = []
    m = len(pts)
    for i in range(m):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % m]
        for k in range(n):
            t = k / n
            j = 0 if k == 0 else w
            res.append((x0 + (x1 - x0) * t + R.uniform(-j, j), y0 + (y1 - y0) * t + R.uniform(-j, j)))
    return res


def centre(pts):
    return sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts)


def size_of(pts):
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    return max(xs) - min(xs), max(ys) - min(ys)


def piece(pts, body, C, *, lit=0.22, dark=0.22, mottle=0.07, speck=None, gloss=0.0, chips=0.0, crack=0.0, joint='#6f6458', grain=0):
    """One laid piece (a slab, a brick, a tile): its body, a gentle mottle, a lit upper left edge and a shaded lower
    right one, a few specks, and if asked a glaze's shine, chipped corners or a hairline crack."""
    if HEIGHT[0]:
        return height_piece(pts, C)
    if REG[0]:
        PIECES.append((pts, body, joint))
    fill(body, pts)
    w, h = size_of(pts)
    cx, cy = centre(pts)
    m = min(w, h)
    for _ in range(max(1, int(w * h / 420))):  # mottle, kept inside the piece
        px, py = cx + C.uniform(-0.32, 0.32) * w, cy + C.uniform(-0.32, 0.32) * h
        stroke('soft', C.uniform(0.35, 0.6) * m, shade(body, C.choice([-1, 1]) * mottle), [(px, py), (px + C.uniform(-0.15, 0.15) * w, py + C.uniform(-0.1, 0.1) * h)], 0.45)
    for _ in range(grain):  # long streaks along the piece (wood, some stone)
        yy = cy + C.uniform(-0.4, 0.4) * h
        stroke('pencil', C.uniform(0.7, 1.3), shade(body, C.uniform(-0.25, -0.1)), [(cx - w * 0.46, yy), (cx, yy + C.uniform(-1, 1)), (cx + w * 0.46, yy + C.uniform(-1, 1))], C.uniform(0.35, 0.6))
    # lit and shaded edges: each side of the polygon, pulled in a little, by which way it faces
    ins = inset(pts, min(1.4, m * 0.12))
    n = len(ins)
    for i in range(n):
        (x0, y0), (x1, y1) = ins[i], ins[(i + 1) % n]
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        nx, ny = mx - cx, my - cy
        face = nx + ny
        if math.hypot(x1 - x0, y1 - y0) < 0.6:
            continue
        if face < -0.15 * m and lit:
            stroke('pencil', max(0.9, m * 0.07), shade(body, 0.45), [(x0, y0), (x1, y1)], lit)
        elif face > 0.15 * m and dark:
            stroke('pencil', max(0.9, m * 0.08), shade(body, -0.4), [(x0, y0), (x1, y1)], dark)
    if speck:
        for _ in range(int(w * h / 90)):
            stroke('pencil', C.uniform(0.7, 1.1), C.choice(speck), [(cx + C.uniform(-0.42, 0.42) * w, cy + C.uniform(-0.42, 0.42) * h)], C.uniform(0.3, 0.6))
    if gloss:
        stroke('soft', m * 0.35, '#ffffff', [(cx - w * 0.2, cy - h * 0.22), (cx - w * 0.05, cy - h * 0.26)], gloss)
        stroke('pencil', max(0.8, m * 0.06), '#ffffff', [(cx - w * 0.3, cy - h * 0.12), (cx - w * 0.18, cy - h * 0.3)], gloss * 0.9)
    if chips and C.random() < chips:  # a chipped corner, back to the joint's colour
        px, py = C.choice(pts)
        r = C.uniform(0.1, 0.18) * m
        qx, qy = px + (cx - px) * 0.12, py + (cy - py) * 0.12
        fill(hexa(shade(body, -0.2), 0.75), [(qx + r * math.cos(a), qy + r * 0.8 * math.sin(a)) for a in (0, 1.6, 2.9, 4.4, 5.6)])
    if crack and C.random() < crack:  # a hairline crack across the piece
        a = C.uniform(0, 3.14)
        pts2 = []
        for k in range(6):
            t = k / 5 - 0.5
            pts2.append((cx + math.cos(a) * t * w * 0.8 + C.uniform(-1.2, 1.2), cy + math.sin(a) * t * h * 0.8 + C.uniform(-1.2, 1.2)))
        stroke('pencil', 0.9, shade(body, -0.45), pts2, 0.55)


def drifts(C, tones, n, size, opacity):
    for _ in range(n):
        x, y = C.uniform(0, S), C.uniform(0, S)
        a, l = C.uniform(0, 6.283), C.uniform(size * 0.5, size * 1.4)
        stroke('soft', C.uniform(size * 0.7, size * 1.3), C.choice(tones), [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], opacity)


def grit(C, colours, n, size=(0.8, 1.6), opacity=(0.5, 0.95), area=None):
    for _ in range(n):
        x, y = (C.uniform(0, S), C.uniform(0, S)) if area is None else area(C)
        stroke('pencil', C.uniform(*size), C.choice(colours), [(x, y), (x + C.uniform(0.3, 1.2), y + C.uniform(-0.4, 0.4))], C.uniform(*opacity))


def outline(cx, cy, r, R, sq=1.0, rot=0.0, n=10, wob=0.15):
    pts = []
    for i in range(n):
        a = 6.283 * i / n
        k = 1 + R.uniform(-wob, wob)
        x, y = math.cos(a) * r * k, math.sin(a) * r * k * sq
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return pts


def grey(v):
    v = max(0, min(255, int(v)))
    return f'#{v:02x}{v:02x}{v:02x}'


def height_piece(pts, C):
    """A laid piece in the height map: its face high, a soft bevel down to the joint round its edge, and now and
    then a shallow dip worn into it."""
    w, h = size_of(pts)
    m = min(w, h)
    v = 172 + C.uniform(-12, 12)  # pieces sit a little proud or low of each other
    fill(grey(v - 34), pts, h=True)
    fill(grey(v - 12), inset(pts, min(2.2, m * 0.16)), h=True)
    fill(grey(v), inset(pts, min(4.0, m * 0.28)), h=True)
    if C.random() < 0.35:
        cx, cy = centre(pts)
        stroke('soft', m * 0.5, grey(v - 22), [(cx + C.uniform(-0.2, 0.2) * w, cy + C.uniform(-0.2, 0.2) * h)], 0.45, h=True)


def pebble(cx, cy, r, body, C, pts=None, sq=1.0, rot=0.0, shadow=0.45, gloss=0.5):
    """A rounded stone: its shadow below right, the body, a darker crescent lower right, a lit upper left."""
    pts = pts or outline(cx, cy, r, C, sq, rot, 10, 0.1)
    if HEIGHT[0]:  # a dome
        for k, v in ((1.0, 118), (0.72, 158), (0.42, 192)):
            fill(grey(v), [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in pts], h=True)
        return
    fill(hexa('#1e140c', shadow), [(x + r * 0.2 + 0.7, y + r * 0.25 + 0.7) for x, y in pts])
    fill(body, pts)
    if r >= 3:
        fill(hexa(shade(body, -0.3), 0.45), [(cx + (x - cx) * 0.8 + r * 0.14, cy + (y - cy) * 0.8 + r * 0.18) for x, y in pts])
        fill(hexa(body, 0.85), [(cx + (x - cx) * 0.74 - r * 0.08, cy + (y - cy) * 0.74 - r * 0.1) for x, y in pts])
    hx, hy = cx - r * 0.3, cy - r * 0.3 * sq
    stroke('soft', max(1.5, r * 0.8), shade(body, 0.45), [(hx, hy), (hx + r * 0.25, hy - r * 0.05)], 0.3 + gloss * 0.4)


def moss_line(C, pts, amount, colours=('#6f7d43', '#808c4b', '#5d6b38', '#93995a'), avoid=None):
    """Moss along a joint: soft green dabs and a few bright specks, here and there along the line (none where
    `avoid(x, y, r)` says no)."""
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        L = math.hypot(x1 - x0, y1 - y0)
        k = 0.0
        while k < L:
            if C.random() < amount:
                t = k / max(L, 1e-6)
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                l = C.uniform(3, 10)
                ux, uy = (x1 - x0) / max(L, 1e-6), (y1 - y0) / max(L, 1e-6)
                if avoid and (avoid(x, y, 4) or avoid(x + ux * l, y + uy * l, 4)):
                    k += C.uniform(4, 9)
                    continue
                stroke('soft', C.uniform(2.2, 4.2), C.choice(colours), [(x, y), (x + ux * l, y + uy * l)], C.uniform(0.45, 0.8))
                if C.random() < 0.5:
                    stroke('pencil', 1.0, '#b5bb6a', [(x + C.uniform(-1, 1), y + C.uniform(-1, 1))], 0.8)
            k += C.uniform(4, 9)


def joints_moss(C, pieces, amount):
    """Moss along every piece's outline, here and there."""
    if amount <= 0:
        return
    for pts in pieces:
        if C.random() < 0.6:
            moss_line(C, pts + [pts[0]], amount)


def bed(C, base, n=30):
    """The mortar or sand bed the pieces sit in: a mottled ground with grit."""
    drifts(C, [shade(base, -0.08), shade(base, 0.08)], n, 30, 0.4)
    grit(C, [shade(base, -0.3), shade(base, 0.25)], 500, (0.8, 1.4), (0.35, 0.7))


# ───────────── layouts (from L, the style's own generator) ─────────────

def coursed(L, rows, wmin, wmax, gap):
    """Random coursed flags: rows of the given heights, each cut into pieces wmin…wmax wide from a random start, so
    the joints never line up from row to row. Wraps both ways."""
    pieces = []
    y = 0.0
    for h in rows:
        x0 = L.uniform(0, S)
        widths = []
        while sum(widths) < S - wmax:
            widths.append(L.uniform(wmin, wmax))
        left = S - sum(widths)
        if left < wmin:  # share what's left between the last two
            widths[-1] += left
        else:
            widths.append(left)
        x = x0
        for w in widths:
            pieces.append(rect(x + gap / 2, y + gap / 2, x + w - gap / 2, y + h - gap / 2))
            x += w
        y += h
    return pieces


def bond(brick_w, brick_h, gap, offset=0.5, vertical=False):
    """Bricks in rows; each row shifted by `offset` of a brick from the one above (0.5 running, 0 stack)."""
    pieces = []
    nr = round(S / brick_h)
    for r in range(nr):
        sh = (r * offset % 1.0) * brick_w
        for c in range(round(S / brick_w) + 1):
            x = c * brick_w + sh
            if x >= S + 0.1:
                continue
            p = rect(x + gap / 2, r * brick_h + gap / 2, x + brick_w - gap / 2, (r + 1) * brick_h - gap / 2)
            pieces.append([(py, px) for px, py in p] if vertical else p)
    return pieces


# ───────────── the styles ─────────────
# Each takes (L, C): L the layout's generator (the style's own), C the colours' generator (style and sheet).

def flags(L, C, base, joint, rows, wmin, wmax, gap=3.0, moss=0.0, crack=0.15, chips=0.25, spread=0.08, speck=None, worn=3.0):
    lay = coursed(L, rows, wmin, wmax, gap)
    lay = [rounded(p, worn) for p in lay]
    bed(C, joint)
    for p in lay:
        piece(p, tone(C, base, spread), C, crack=crack, chips=chips, joint=joint, speck=speck or [shade(base, -0.25), shade(base, 0.3)])
    joints_moss(C, lay, moss)
    return lay


def grey_flagstones(L, C):
    """Grey flagstones in random courses: soft dove and pewter greys, warmed a little."""
    flags(L, C, '#aeaaa2', '#6b665f', [72, 56, 64, 64], 52, 110, moss=0.0)


def rose_flagstones(L, C):
    """Rose flagstones: dusty pink sandstone, some slabs paler, some nearer brick."""
    flags(L, C, '#c9a294', '#7d6258', [64, 80, 56, 56], 48, 104, spread=0.1, moss=0.0)


def blue_flagstones(L, C):
    """Bluestone flags: cool blue-grey slate-like stone with a faint fine stripe."""
    lay = flags(L, C, '#8f979c', '#565654', [60, 68, 60, 68], 60, 120, spread=0.06, moss=0.0, crack=0.1)
    for p in lay:  # the stone's faint bedding lines
        cx, cy = centre(p)
        w, h = size_of(p)
        for _ in range(2):
            yy = cy + C.uniform(-0.35, 0.35) * h
            stroke('pencil', 0.8, '#7d8589', [(cx - w * 0.4, yy), (cx + w * 0.4, yy + C.uniform(-1.5, 1.5))], 0.35)


def worn_limestone(L, C):
    """Worn limestone: big pale slabs, softly rounded with wear, pitted, the odd fossil shell."""
    lay = flags(L, C, '#d9d0bd', '#8f8573', [96, 80, 80], 80, 150, gap=2.5, spread=0.05, crack=0.2, chips=0.4, worn=6.0,
                moss=0.0, speck=['#b3a891', '#c7bca6', '#9b907b'])
    for p in lay:
        cx, cy = centre(p)
        w, h = size_of(p)
        for _ in range(int(w * h / 900)):  # pits
            x, y = cx + C.uniform(-0.4, 0.4) * w, cy + C.uniform(-0.4, 0.4) * h
            stroke('pencil', C.uniform(1.0, 1.8), '#9d927d', [(x, y)], 0.6)
            stroke('pencil', 0.8, '#efe8da', [(x - 0.8, y - 0.8)], 0.6)
        if C.random() < 0.35:  # a fossil: a little spiral shell
            x, y = cx + C.uniform(-0.25, 0.25) * w, cy + C.uniform(-0.25, 0.25) * h
            a0, r0 = C.uniform(0, 6.28), C.uniform(4, 7)
            stroke('pencil', 0.9, '#a3977f', [(x + math.cos(a0 + t / 3) * r0 * (1 - t / 26), y + math.sin(a0 + t / 3) * r0 * (1 - t / 26)) for t in range(22)], 0.7)


def mossy_flags(L, C):
    """Mossy flags: old greenish grey flags, moss thick in the joints and creeping onto the stone."""
    lay = flags(L, C, '#a3a393', '#5a5c45', [64, 64, 64, 64], 50, 100, gap=4.0, spread=0.08, crack=0.3, chips=0.4,
                moss=0.35, worn=4.0)
    for p in lay:  # moss patches on the stone itself, and lichen spots
        cx, cy = centre(p)
        w, h = size_of(p)
        if C.random() < 0.3:
            x, y = C.choice(p)
            x, y = x + (cx - x) * 0.2, y + (cy - y) * 0.2
            stroke('soft', C.uniform(7, 13), C.choice(['#76844a', '#68773f', '#879155']), [(x, y), (x + C.uniform(-6, 6), y + C.uniform(-6, 6))], 0.55)
        for _ in range(3):
            x, y = cx + C.uniform(-0.38, 0.38) * w, cy + C.uniform(-0.38, 0.38) * h
            stroke('soft', C.uniform(2.5, 4.5), C.choice(['#d6d3a8', '#c9c48c', '#e2dcc4']), [(x, y)], 0.5)


def market_slabs(L, C):
    """Market slabs: big squared slabs of pale ivory stone in straight courses, rubbed smooth by feet and barrows,
    with fine joints. What the Old Market's worn brick becomes when it is restored."""
    lay = coursed(L, [64, 64, 64, 64], 64, 128, 2.0)
    lay = [rounded(p, 2.0) for p in lay]
    bed(C, '#b3a993', 16)
    for p in lay:
        body = tone(C, '#eae3d3', 0.035)
        piece(p, body, C, lit=0.18, dark=0.2, mottle=0.04, joint='#b3a993', speck=['#d4cbb8', '#f6f1e6'])
        cx, cy = centre(p)
        w, h = size_of(p)
        stroke('soft', min(w, h) * 0.6, '#f7f3ea', [(cx - w * 0.15, cy), (cx + w * 0.15, cy + 1)], 0.35)  # the polish of feet


def river_mosaic(L, C):
    """River stone mosaic: slim pebbles set on edge in waving bands, dark slate and pale cream rows."""
    bed(C, '#5e574d', 20)
    rows = 26
    dy = S / rows
    stones = []
    for r in range(rows):
        n = 30
        ph = L.uniform(0, 0.4)
        for k in range(n):
            t = (k + ph + L.uniform(-0.12, 0.12)) / n
            x = t * S
            yc = (r + 0.5) * dy + 6 * math.sin(2 * math.pi * 2 * t) + L.uniform(-0.6, 0.6)
            slope = 6 * 2 * math.pi * 2 / S * math.cos(2 * math.pi * 2 * t)
            rot = math.atan(slope)
            stones.append((x, yc, rot, r, L.uniform(0.85, 1.1), L.random()))
    band = [0, 0, 1, 1, 1, 2, 2, 1, 1, 1, 0, 0, 3, 1, 1, 1, 0, 0, 2, 2, 1, 1, 1, 0, 0, 3]
    palettes = [['#4f5254', '#5d5f5e', '#45484a'], ['#d9d0bd', '#cfc4ad', '#e3dbca'], ['#9a8a74', '#a8977d'], ['#7e6b5c', '#8b7766']]
    for x, y, rot, r, k, j in stones:
        col = shade(palettes[band[r]][int(j * len(palettes[band[r]]))], C.uniform(-0.06, 0.06))
        pebble(x, y, 3.6 * k, col, C, outline(x, y, 3.7 * k, L, 0.48, rot + 0.0, 8, 0.08), shadow=0.5, gloss=0.6)


def pebble_rounds(L, C):
    """Pebble rounds: circles of small pebbles laid in rings, set in a pale gravel between."""
    bed(C, '#a69a87', 26)
    grit(C, ['#8d8270', '#c9bda8', '#b5a995'], 900, (0.9, 1.7), (0.5, 0.85))
    ring_cols = [['#6f6a63', '#7b766e'], ['#cdc3b0', '#d8cfbd'], ['#9a8670', '#a7937c']]
    for cx0 in (64, 192):
        for cy0 in (64, 192):
            cx, cy = cx0 + (32 if cy0 == 192 else 0), cy0
            pal = L.randrange(3)
            pebble(cx, cy, 7, shade(ring_cols[pal][0], C.uniform(-0.05, 0.05)), C, gloss=0.7)
            for i, r in enumerate((14, 23, 32, 41, 50)):
                n = int(2 * math.pi * r / 8.5)
                cols = ring_cols[(pal + i) % 3]
                a0 = L.uniform(0, 1)
                for k in range(n):
                    a = 2 * math.pi * (k + a0) / n
                    x, y = cx + r * math.cos(a), cy + r * math.sin(a)
                    pebble(x, y, 3.8, shade(C.choice(cols), C.uniform(-0.05, 0.05)), C, outline(x, y, 3.9, L, 0.62, a + math.pi / 2, 8, 0.08), shadow=0.45, gloss=0.6)
    # loose pebbles between the rounds
    for _ in range(60):
        x, y = C.uniform(0, S), C.uniform(0, S)
        ok = all(math.hypot(((x - cx) + S / 2) % S - S / 2, ((y - cy) + S / 2) % S - S / 2) > 56 for cx, cy in ((64, 64), (96, 192), (192, 64), (224, 192)))
        if ok:
            pebble(x, y, C.uniform(2.5, 3.5), C.choice(['#9d9283', '#c4b8a4', '#857b6f']), C, shadow=0.35)


def marble_chequer(L, C):
    """Marble chequer: cream and dove grey marble squares, each with its own soft veins."""
    bed(C, '#9e978b', 10)
    cell = 64
    for i in range(4):
        for j in range(4):
            base = '#ece6da' if (i + j) % 2 == 0 else '#a9a6a0'
            p = rect(i * cell + 1, j * cell + 1, (i + 1) * cell - 1, (j + 1) * cell - 1)
            body = tone(C, base, 0.03)
            piece(p, body, C, lit=0.15, dark=0.18, mottle=0.04, gloss=0.18, chips=0.0, crack=0.0, joint='#8e877b')
            for _ in range(2):  # veins wander across the square, kept inside it
                x, y = i * cell + L.uniform(6, 20), j * cell + L.uniform(6, 58)
                pts = []
                a = L.uniform(-0.6, 0.6)
                for k in range(9):
                    pts.append((min(i * cell + 60, x), min(j * cell + 60, max(j * cell + 4, y))))
                    x += 5.5
                    a += L.uniform(-0.5, 0.5)
                    y += math.sin(a) * 4
                stroke('pencil', C.uniform(0.8, 1.3), shade(body, -0.28 if (i + j) % 2 == 0 else -0.22), pts, 0.5)


def brick_set(L, C, lay, base, joint, *, spread=0.09, reclaimed=False, moss=0.0, tones=None):
    bed(C, joint, 20)
    for p in lay:
        if tones:
            body = shade(C.choice(tones), C.uniform(-0.06, 0.06))
        else:
            body = tone(C, base, spread)
        if reclaimed and C.random() < 0.18:  # soot, old paint, lime
            body = mix(body, C.choice(['#3d3530', '#e8e0d0', '#c9b9a0']), C.uniform(0.2, 0.45))
        piece(p, body, C, lit=0.25, dark=0.3, mottle=0.08, chips=0.35 if reclaimed else 0.05,
              crack=0.12 if reclaimed else 0.04, joint=joint, speck=[shade(body, -0.3), shade(body, 0.25)])
    joints_moss(C, lay, moss)


def red_running_bond(L, C):
    """Red brick in running bond: warm red-orange bricks, half a brick over each row, pale mortar."""
    brick_set(L, C, bond(32, 16, 2.4, 0.5), '#b4644a', '#b9ab95', moss=0.0)


def cream_running_bond(L, C):
    """Cream brick in running bond: soft buff and cream bricks with a warm grey mortar."""
    brick_set(L, C, bond(32, 16, 2.4, 0.5), '#dccaa6', '#9c917f', spread=0.07, moss=0.0)


def reclaimed_running_bond(L, C):
    """Old reclaimed brick: every brick its own red, brown, rose or sooty, chipped corners, lime on some."""
    brick_set(L, C, bond(32, 16, 2.6, 0.5), '#a85c45', '#a39784', reclaimed=True, moss=0.05,
              tones=['#a85c45', '#8f4c3a', '#c27a5a', '#7a4a3c', '#b8866a', '#94604c', '#c99577', '#6d5146'])


def charcoal_stack_bond(L, C):
    """Charcoal brick in stack bond: dark smoky bricks in straight rows and columns, joints in a grid."""
    brick_set(L, C, bond(32, 16, 2.4, 0.0), '#56504d', '#a59c8e', spread=0.08, moss=0.0)


def cream_soldier_stack(L, C):
    """Cream brick stood on end in stack bond (soldier courses), long side up the path."""
    brick_set(L, C, bond(32, 16, 2.4, 0.0, vertical=True), '#e1cfa8', '#a3957f', spread=0.06, moss=0.0)


def pinwheel(M=64):
    """A pinwheel: four bricks two units by one round a one-unit square, the module three units across."""
    u = M / 3
    lay = []
    g = 1.2
    for i in range(S // M):
        for j in range(S // M):
            x, y = i * M, j * M
            for a, b, c, d in ((0, 0, 2, 1), (2, 0, 3, 2), (1, 2, 3, 3), (0, 1, 1, 3), (1, 1, 2, 2)):
                lay.append(rect(x + a * u + g, y + b * u + g, x + c * u - g, y + d * u - g))
    return lay


def red_pinwheel(L, C):
    """Red brick in pinwheels, a buff half-brick in the middle of each."""
    lay = pinwheel()
    bed(C, '#b5a690', 20)
    for k, p in enumerate(lay):
        body = tone(C, '#dcc49c' if k % 5 == 4 else '#b0604a', 0.08)
        piece(p, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.04, joint='#b5a690', speck=[shade(body, -0.3)])
    joints_moss(C, lay, 0.0)


def charcoal_pinwheel(L, C):
    """Charcoal brick in pinwheels round a red middle."""
    lay = pinwheel()
    bed(C, '#9f978a', 20)
    for k, p in enumerate(lay):
        body = tone(C, '#a55a44' if k % 5 == 4 else '#575150', 0.08)
        piece(p, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.04, joint='#9f978a', speck=[shade(body, -0.3)])
    joints_moss(C, lay, 0.0)


def small_mosaic(L, C):
    """Small glass mosaic: little squares of sea green, blue and cream drifting in soft waves of colour."""
    bed(C, '#cfc6b5', 6)
    n = 32
    c = S / n
    pal = ['#e8e2d2', '#9cc3bd', '#6fa6a8', '#4f8794', '#b8d4c8', '#d8cfb7']
    for i in range(n):
        for j in range(n):
            # a wave of colour across the patch, so it reads as one mosaic, not dots
            v = 0.5 + 0.25 * math.sin(2 * math.pi * (i / n + 0.5 * math.sin(2 * math.pi * j / n))) + 0.25 * math.sin(2 * math.pi * 2 * j / n)
            k = min(len(pal) - 1, max(0, int(v * 5 + L.uniform(-0.8, 0.8))))
            g = 0.8
            p = wobble(rect(i * c + g, j * c + g, (i + 1) * c - g, (j + 1) * c - g), L, 0.25, 1)
            body = shade(pal[k], C.uniform(-0.07, 0.07))
            fill(body, p)
            stroke('pencil', 1.0, '#ffffff', [(i * c + 2, j * c + 2.2), (i * c + c - 3, j * c + 2.2)], C.uniform(0.25, 0.5))


def hex_grid(n=6, rows=8):
    """Flat hexagons, pointy top, in rows offset by half: wraps both ways."""
    dx = S / n
    dy = S / rows
    rx = dx / math.sqrt(3)
    ry = dy * 2 / 3
    lay = []
    for r in range(rows):
        for c in range(n):
            cx = c * dx + (dx / 2 if r % 2 else 0)
            cy = r * dy
            lay.append([(cx + rx * math.cos(math.pi / 6 + k * math.pi / 3) * 1.0, cy + ry * math.sin(math.pi / 6 + k * math.pi / 3) * 1.0) for k in range(6)])
    return lay


def hex_tiles(L, C):
    """Terracotta hexagons, unglazed: warm red-orange, each tile its own shade, worn soft."""
    lay = [inset(p, 1.4) for p in hex_grid()]
    bed(C, '#b4a48b', 14)
    for p in lay:
        body = tone(C, '#bf6f4f', 0.1)
        piece(p, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.05, joint='#b4a48b', speck=[shade(body, -0.25), shade(body, 0.2)])
    joints_moss(C, lay, 0.0)


def scales(lattice_w, rows, radius, draw):
    """Discs on a lattice (columns lattice_w apart, rows S/rows apart, odd rows shifted half a column), painted
    from the bottom row up so each row laps the one below and only each disc's lower part shows: a scale. Every
    disc is drawn at its own place (no wrapping), left to right, and each one's look comes from its place in the
    tile, so the overlaps at the tile's edges come out the same on both sides."""
    global WRAP
    WRAP = {'x': False, 'y': False}
    REG[0] = False  # most of each disc is hidden under the next row: no wear on it
    h = S / rows
    ncols = int(S // lattice_w)
    for r in range(rows * 3 // 2 + 3, -3, -1):  # to 1.5 tiles down and across, for the seam check's half-over render
        for c in range(-1, ncols * 3 // 2 + 2):
            x = c * lattice_w + (lattice_w / 2 if r % 2 else 0)
            y = r * h
            draw(x, y, radius, random.Random((r % rows) * 1009 + (c % ncols) * 7 + 1))
    WRAP = {'x': True, 'y': True}
    REG[0] = True


def fish_scale(L, C):
    """Fish-scale tiles: rows of glazed scallops, sea green to teal, each scale's round foot over the row below."""
    fill('#d6cdb9', rect(0, 0, S, S))
    pal = ['#5e9a96', '#6fa9a1', '#4f8c8d', '#86b9ab', '#3f7c82']

    def one(x, y, rad, R):
        body = shade(R.choice(pal), R.uniform(-0.05, 0.05) + 0)
        disc = [(x + rad * math.cos(k * math.pi / 14), y + rad * math.sin(k * math.pi / 14)) for k in range(28)]
        fill('#d6cdb9', disc)
        fill(body, inset(disc, 1.3))
        fill(hexa(shade(body, 0.16), 0.55), [(x + (px - x) * 0.62, y + (py - y) * 0.62 - 1.5) for px, py in disc])
        stroke('pencil', 1.0, shade(body, -0.3), [(x + (rad - 2) * math.cos(k * math.pi / 12), y + (rad - 2) * math.sin(k * math.pi / 12)) for k in range(2, 11)], 0.45)
        stroke('soft', 4, '#ffffff', [(x - 6, y + 5), (x - 2, y + 3)], 0.35)

    scales(32, 16, 17.2, one)


def star8(cx, cy, R, r):
    return [(cx + (R if k % 2 == 0 else r) * math.cos(k * math.pi / 8), cy + (R if k % 2 == 0 else r) * math.sin(k * math.pi / 8)) for k in range(16)]


def star_and_cross(L, C):
    """Star-and-cross: cream eight-point stars, a blue cross glaze in between, each star with a little blue flower."""
    fill('#4f74a0', rect(0, 0, S, S))
    c = 64
    pts_all = []
    for i in range(4):
        for j in range(4):
            for ox, oy in ((0, 0), (c / 2, c / 2)):
                pts_all.append((i * c + ox, j * c + oy))
    # the crosses: blue glaze with its mottle and shine
    drifts(C, ['#5a80ab', '#46699a', '#6187b0'], 30, 20, 0.45)
    for x, y in pts_all:
        st = star8(x, y, 22.6, 13.5)
        fill('#d6ccb8', inset(st, -1.4))
        body = tone(C, '#efe6d2', 0.04)
        fill(body, st)
        stroke('soft', 10, '#ffffff', [(x - 6, y - 6), (x - 2, y - 7)], 0.35)
        for k in range(4):  # a small blue flower on each star
            a = k * math.pi / 2 + math.pi / 4
            stroke('round-bristle', 3.2, C.choice(['#3d6a9e', '#4a77a8']), [(x, y), (x + 6 * math.cos(a), y + 6 * math.sin(a))], 0.85)
        stroke('round-bristle', 2.6, '#c79a3e', [(x, y)], 0.9)
    for k in range(int(S * S / 2200)):  # shine on the cross glaze
        x, y = C.uniform(0, S), C.uniform(0, S)
        stroke('pencil', 1.0, '#a9c0da', [(x, y), (x + 3, y - 1)], 0.35)


def blue_white_tiles(L, C):
    """Blue and white glazed tiles: a hand-painted blue flower on white, the corners making circles where four tiles meet."""
    bed(C, '#c9c1b1', 6)
    cell = 64
    for i in range(4):
        for j in range(4):
            x0, y0 = i * cell, j * cell
            p = rect(x0 + 1.2, y0 + 1.2, x0 + cell - 1.2, y0 + cell - 1.2)
            body = tone(C, '#f1ede3', 0.02)
            piece(p, body, C, lit=0.15, dark=0.12, mottle=0.03, gloss=0.25, joint='#c9c1b1')
            cx, cy = x0 + cell / 2, y0 + cell / 2
            blue = C.choice(['#2f5e9a', '#3a68a3', '#355f95'])
            for k in range(4):  # the flower: four petals and four leaves
                a = k * math.pi / 2
                stroke('round-bristle', 6.5, blue, [(cx + 4 * math.cos(a), cy + 4 * math.sin(a)), (cx + 13 * math.cos(a), cy + 13 * math.sin(a))], 0.85, [0.4, 1, 0.3])
                b = a + math.pi / 4
                stroke('round-bristle', 3.0, blue, [(cx + 9 * math.cos(b), cy + 9 * math.sin(b)), (cx + 17 * math.cos(b), cy + 17 * math.sin(b))], 0.7, [0.3, 1, 0.2])
            stroke('round-bristle', 4, '#e2b54a', [(cx, cy)], 0.9)
            for qx, qy, a0 in ((x0 + 2, y0 + 2, 0), (x0 + cell - 2, y0 + 2, math.pi / 2), (x0 + cell - 2, y0 + cell - 2, math.pi), (x0 + 2, y0 + cell - 2, 3 * math.pi / 2)):
                stroke('round-bristle', 2.4, blue, [(qx + 12 * math.cos(a0 + t * math.pi / 16), qy + 12 * math.sin(a0 + t * math.pi / 16)) for t in range(9)], 0.75)


def garden_terracotta(L, C):
    """Garden terracotta: big octagons of rough red clay with small cream and blue squares set where four meet."""
    bed(C, '#b9aa92', 14)
    cell = 64
    a = 18.0
    for i in range(4):
        for j in range(4):
            x0, y0 = i * cell, j * cell
            g = 1.3
            oct_ = [(x0 + a, y0 + g), (x0 + cell - a, y0 + g), (x0 + cell - g, y0 + a), (x0 + cell - g, y0 + cell - a),
                    (x0 + cell - a, y0 + cell - g), (x0 + a, y0 + cell - g), (x0 + g, y0 + cell - a), (x0 + g, y0 + a)]
            body = tone(C, '#c0704e', 0.09)
            piece(oct_, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.06, joint='#b9aa92', speck=[shade(body, -0.25), shade(body, 0.2)])
            # the insert at this cell's top left corner (where four octagons meet)
            d = a - 2.6
            ins = [(x0, y0 - d), (x0 + d, y0), (x0, y0 + d), (x0 - d, y0)]
            ib = C.choice(['#e9dfc8', '#e9dfc8', '#4e78a0'])
            piece(ins, ib, C, lit=0.2, dark=0.2, gloss=0.2 if ib == '#4e78a0' else 0.0, joint='#b9aa92')


def boardwalk(L, C):
    """Boardwalk: long weathered planks along the path, gaps between, nail heads over the joists."""
    fill('#3d3127', rect(0, 0, S, S))
    h = 32
    for r in range(S // h):
        x0 = L.uniform(0, S)
        cuts = [x0]
        while True:
            x = cuts[-1] + L.uniform(90, 200)
            if x >= x0 + S - 60:
                break
            cuts.append(x)
        cuts.append(x0 + S)
        for k in range(len(cuts) - 1):
            p = rect(cuts[k] + 1.2, r * h + 2, cuts[k + 1] - 1.2, (r + 1) * h - 2)
            body = tone(C, '#a88a68', 0.1)
            piece(p, body, C, lit=0.3, dark=0.35, mottle=0.05, grain=8, crack=0.15, joint='#3d3127')
            for e in (cuts[k] + 5, cuts[k + 1] - 5):  # nails at each plank's ends
                for yy in (r * h + 9, (r + 1) * h - 9):
                    stroke('pencil', 1.9, '#4b4540', [(e, yy)], 0.85)
                    stroke('pencil', 0.8, '#b0a89c', [(e - 0.5, yy - 0.5)], 0.7)
        for jx in range(32, S, 64):  # and where the planks cross the joists
            for yy in (r * h + 9, (r + 1) * h - 9):
                stroke('pencil', 1.7, '#4b4540', [(jx, yy)], 0.75)


def log_rounds(L, C):
    """Log rounds set in gravel: slices of trunk showing their rings and bark, gravel between."""
    bed(C, '#8c806e', 26)
    grit(C, ['#6f6556', '#b3a690', '#9d917e', '#c7bba5'], 1600, (1.0, 2.0), (0.6, 0.95))
    logs = []
    tries = 0
    while len(logs) < 22 and tries < 3000:
        tries += 1
        r = L.uniform(14, 28)
        x, y = L.uniform(0, S), L.uniform(0, S)
        if all(math.hypot(((x - a) + S / 2) % S - S / 2, ((y - b) + S / 2) % S - S / 2) > r + rr + 3 for a, b, rr in logs):
            logs.append((x, y, r))
    logs.sort(key=lambda t: t[1])
    for x, y, r in logs:
        rim = outline(x, y, r, L, 1.0, 0, 18, 0.04)
        if HEIGHT[0]:  # the bark rim a little lower than the cut face, cracks and rings as faint grooves
            fill(grey(150), rim, h=True)
            fill(grey(184), inset(rim, 3.2), h=True)
            for _ in range(L.randint(1, 3)):
                a = L.uniform(0, 6.28)
                stroke('pencil', 1.0, grey(150), [(x + 2 * math.cos(a), y + 2 * math.sin(a)), (x + (r - 5) * math.cos(a + 0.05), y + (r - 5) * math.sin(a + 0.05))], 0.7, h=True)
            continue
        fill(hexa('#1e140c', 0.5), [(px + 2, py + 2.5) for px, py in rim])
        bark = shade('#5c4635', C.uniform(-0.1, 0.1))
        fill(bark, rim)
        face = tone(C, '#c9a77d', 0.06)
        fill(face, inset(rim, 3.2))
        for k in range(1, int(r / 3)):  # the rings
            rr = r - 3.2 - k * 2.8
            if rr < 2:
                break
            stroke('pencil', 0.9, shade(face, -0.22), [(x + rr * math.cos(t / 12 * 2 * math.pi) * (1 + L.uniform(-0.03, 0.03)), y + rr * math.sin(t / 12 * 2 * math.pi)) for t in range(13)], 0.55)
        stroke('pencil', 2.0, shade(face, -0.4), [(x, y)], 0.8)
        for _ in range(L.randint(1, 3)):  # drying cracks from the middle
            a = L.uniform(0, 6.28)
            stroke('pencil', 1.0, shade(face, -0.45), [(x + 2 * math.cos(a), y + 2 * math.sin(a)), (x + (r - 5) * math.cos(a + 0.05), y + (r - 5) * math.sin(a + 0.05))], 0.65)
        stroke('soft', r * 0.6, '#ffffff', [(x - r * 0.3, y - r * 0.35)], 0.15)


def railway_sleepers(L, C):
    """Railway sleepers: thick dark timbers laid across the path with gravel between."""
    bed(C, '#7d7262', 26)
    grit(C, ['#5f5649', '#a1947f', '#8d816f', '#b8ab95'], 1300, (1.0, 2.0), (0.6, 0.95))
    h = 64
    for r in range(S // h):
        x0 = L.uniform(0, S)
        L1 = L.uniform(120, 150)
        for a, b in ((x0, x0 + L1), (x0 + L1 + 4, x0 + S)):
            p = rect(a + 2, r * h + 8, b - 2, (r + 1) * h - 8)
            fill(hexa('#1e140c', 0.5), [(x + 2, y + 3) for x, y in p])
            body = tone(C, '#6c5846', 0.08)
            piece(p, body, C, lit=0.25, dark=0.35, mottle=0.06, grain=10, crack=0.5, chips=0.4, joint='#7d7262')
            for bx in (a + 16, b - 16):  # bolt holes from the old rails
                for by in (r * h + 22, (r + 1) * h - 22):
                    stroke('pencil', 3.2, '#2d241c', [(bx, by)], 0.8)
                    stroke('pencil', 1.0, '#8b6f55', [(bx - 1, by - 1)], 0.6)


def grass_blades(C, n, area=None, cols=('#6f8f3e', '#7d9c45', '#5f7f35', '#8aa84f', '#94ad5a')):
    for _ in range(n):
        x, y = (C.uniform(0, S), C.uniform(0, S)) if area is None else area(C)
        l = C.uniform(3, 7)
        a = C.gauss(-math.pi / 2, 0.45)
        stroke('pencil', C.uniform(0.9, 1.5), C.choice(cols), [(x, y), (x + l * math.cos(a) * 0.5, y + l * math.sin(a) * 0.5), (x + l * math.cos(a), y + l * math.sin(a))], C.uniform(0.6, 0.95), [1, 0.8, 0.2])


def wrapd(ax, ay, bx, by):
    """Distance on the wrapping tile."""
    dx = ((ax - bx) + S / 2) % S - S / 2
    dy = ((ay - by) + S / 2) % S - S / 2
    return math.hypot(dx, dy)


def scatter(L, sizes, tries=4000, gap=(2, 12), clusters=0, spread=26):
    """Stones of mixed sizes dropped on the wrapping tile so none overlap, each with its own random gap (some nearly
    touching, some far apart). `sizes` is [(count, rmin, rmax), ...], biggest first. With `clusters`, the smaller
    ones gather round a few spots instead of spreading evenly."""
    placed = []
    spots = [(L.uniform(0, S), L.uniform(0, S)) for _ in range(clusters)]
    for count, rmin, rmax in sizes:
        n = 0
        t = 0
        while n < count and t < tries:
            t += 1
            r = L.uniform(rmin, rmax)
            if spots and L.random() < 0.7:
                sx, sy = L.choice(spots)
                x, y = (sx + L.gauss(0, spread)) % S, (sy + L.gauss(0, spread)) % S
            else:
                x, y = L.uniform(0, S), L.uniform(0, S)
            g = L.uniform(*gap)
            if all(wrapd(x, y, px, py) > r + pr + g for px, py, pr in placed):
                placed.append((x, y, r))
                n += 1
    placed.sort(key=lambda p: p[1])
    return placed


STONE_TONES = ['#b9b2a3', '#a8a397', '#c4b9a2', '#9fa3a3', '#b8a58b', '#cbc3b2', '#a2998b', '#b3aa96', '#97928a']


def field_stone(x, y, r, L, C, ground, sunk=0.5, lichen=0.5):
    """A flat field stone set into the ground: a soft contact shadow, an irregular flat-topped outline, its own
    colour, a lit upper left rim, mottle and speckle, the odd pit or crack and a lichen spot, and the ground growing
    back over part of its edge."""
    n = max(8, int(r * 0.9))
    pts = outline(x, y, r, L, L.uniform(0.62, 0.95), L.uniform(0, 3.14), n, 0.16)
    pts = [(px + L.uniform(-0.6, 0.6), py + L.uniform(-0.6, 0.6)) for px, py in pts]
    stroke('soft', r * 2.5, '#1d2410', [(x + r * 0.12, y + r * 0.22)], 0.32)  # the hollow it sits in
    fill(hexa('#1a1a0c', 0.5), [(px + r * 0.07 + 0.6, py + r * 0.12 + 0.8) for px, py in pts])
    body = shade(L.choice(STONE_TONES), L.uniform(-0.07, 0.06))
    piece(pts, body, C, lit=0.3, dark=0.32, mottle=0.08, speck=[shade(body, -0.3), shade(body, 0.3), '#8b8577'], joint=ground)
    for _ in range(L.randint(0, 2)):  # pits
        px, py = x + L.uniform(-0.4, 0.4) * r, y + L.uniform(-0.3, 0.3) * r
        stroke('pencil', L.uniform(1.0, 1.8), shade(body, -0.35), [(px, py)], 0.6)
    if r > 9 and L.random() < 0.3:  # an old crack
        a = L.uniform(0, 3.14)
        stroke('pencil', 0.9, shade(body, -0.45), [(x + math.cos(a) * r * k + L.uniform(-1, 1), y + math.sin(a) * r * k * 0.8 + L.uniform(-1, 1)) for k in (-0.6, -0.2, 0.15, 0.55)], 0.55)
    if L.random() < lichen:
        for _ in range(L.randint(1, 3)):
            px, py = x + L.uniform(-0.45, 0.45) * r, y + L.uniform(-0.35, 0.35) * r
            stroke('soft', L.uniform(2.5, 5), L.choice(['#d9d5a6', '#cfc98d', '#e6e0c8', '#c9b679']), [(px, py)], 0.6)
    # the ground grows back over the edge along part of the outline (lower side, where soil washes up)
    k0 = L.randrange(len(pts))
    span = int(len(pts) * sunk)
    return pts, [pts[(k0 + i) % len(pts)] for i in range(span)]


def moss_bed(C):
    """A moss lawn: broad tones, then cushions (a dab with a lit top), star moss specks, damp hollows, bare earth."""
    drifts(C, ['#55662f', '#617236', '#4d5c2a', '#6e7c3c', '#596b35', '#7a8442'], 46, 34, 0.6)
    drifts(C, ['#3f4d22', '#86904c'], 18, 50, 0.3)  # light and shade over the bed
    for _ in range(8):  # bare earth showing through
        x, y = C.uniform(0, S), C.uniform(0, S)
        stroke('soft', C.uniform(6, 12), C.choice(['#5d4b35', '#6a573d']), [(x, y), (x + C.uniform(-6, 6), y + C.uniform(-3, 3))], 0.45)
    for _ in range(900):  # cushions
        x, y = C.uniform(0, S), C.uniform(0, S)
        r = C.uniform(1.6, 3.8)
        g = C.choice(['#5b6c31', '#66783a', '#718243', '#4f5f2b', '#7d8a46'])
        stroke('soft', r * 2, shade(g, -0.25), [(x + 0.6, y + 0.8)], 0.5)
        stroke('soft', r * 1.8, g, [(x, y)], 0.75)
        stroke('pencil', r * 0.6, shade(g, 0.3), [(x - r * 0.3, y - r * 0.35)], 0.55)
    grit(C, ['#a7b264', '#b7bf72', '#93a157', '#3c4a1f'], 1400, (0.8, 1.5), (0.5, 0.9))


def grass_bed(C):
    """A short lawn: tones from blue-green to straw, light and shade across it, bare patches, clover, then blades."""
    drifts(C, ['#6c8a3b', '#779443', '#628137', '#83a04c', '#6f8f45', '#7d9a3f'], 46, 34, 0.6)
    drifts(C, ['#55722d', '#93ab58', '#8f9a52'], 20, 50, 0.3)
    for _ in range(6):  # thin, dry patches
        x, y = C.uniform(0, S), C.uniform(0, S)
        stroke('soft', C.uniform(8, 16), C.choice(['#a39a5c', '#9d8f58', '#7d6e48']), [(x, y), (x + C.uniform(-8, 8), y + C.uniform(-4, 4))], 0.35)
    for _ in range(26):  # clover: little clumps of three round leaves
        x, y = C.uniform(0, S), C.uniform(0, S)
        for _ in range(C.randint(3, 7)):
            cx, cy = x + C.gauss(0, 4), y + C.gauss(0, 3)
            for a in (0, 2.1, 4.2):
                stroke('soft', 2.4, C.choice(['#5f8a3a', '#6b9442']), [(cx + 1.3 * math.cos(a), cy + 1.3 * math.sin(a))], 0.85)
    grass_blades(C, 3200, cols=('#6f8f3e', '#7d9c45', '#5f7f35', '#8aa84f', '#94ad5a', '#4f6e2e', '#a2b065', '#b4ad6e'))


def grass_over(C, edge, n, cols):
    """Blades growing up over a stone's edge."""
    for _ in range(n):
        x, y = C.choice(edge)
        grass_blades(C, 1, lambda C, x=x, y=y: (x + C.uniform(-1.5, 1.5), y + C.uniform(-1, 2)), cols)


def stepping_in_moss(L, C):
    """Stepping stones in moss: broad flat stones of different sizes and colours, set unevenly in a deep moss lawn
    with small stones between, moss creeping back over their edges. Repeats every 4 m."""
    moss_bed(C)
    stones = scatter(L, [(9, 15, 22), (14, 6, 10), (40, 2.5, 4.5)], gap=(3, 16), clusters=5, spread=30)
    for x, y, r in stones:
        if r < 5:
            pebble(x, y, r, shade(L.choice(STONE_TONES), L.uniform(-0.1, 0.05)), C, shadow=0.4, gloss=0.3)
            continue
        pts, edge = field_stone(x, y, r, L, C, '#566634', sunk=L.uniform(0.2, 0.6), lichen=0.6)
        for px, py in edge:  # moss cushions rolling over the edge
            if L.random() < 0.6:
                g = L.choice(['#5b6c31', '#66783a', '#718243'])
                stroke('soft', L.uniform(3, 5.5), g, [(px, py)], 0.8)
                stroke('pencil', 1.2, shade(g, 0.3), [(px - 0.8, py - 0.8)], 0.5)


def stones_in_grass(L, C):
    """Stones in grass: field stones of every size, gathered in loose groups with open lawn between, half sunk,
    grass leaning over their edges. Repeats every 4 m."""
    grass_bed(C)
    stones = scatter(L, [(5, 11, 15), (22, 5.5, 9.5), (45, 2.5, 4.5)], gap=(2, 14), clusters=7, spread=22)
    cols = ('#6f8f3e', '#7d9c45', '#5f7f35', '#8aa84f', '#94ad5a', '#a2b065')
    for x, y, r in stones:
        if r < 5:
            pebble(x, y, r, shade(L.choice(STONE_TONES), L.uniform(-0.1, 0.05)), C, shadow=0.4, gloss=0.3)
            continue
        pts, edge = field_stone(x, y, r, L, C, '#64803a', sunk=L.uniform(0.3, 0.7), lichen=0.4)
        grass_over(C, edge, int(len(edge) * 2.2), cols)


def garden_wear(W, look, cuts, flowers):
    """What tells the looks of a garden path apart: small flowers in the moss or grass, fallen leaves, and moss or
    clover creeping onto a stone, all kept away from where squares meet."""
    near = near_cut(cuts)
    k = LOOK_WEAR[look]
    for _ in range(int(26 * k)):  # flowers, in little groups
        x, y = W.uniform(0, S), W.uniform(0, S)
        col = W.choice(flowers)
        for _ in range(W.randint(1, 4)):
            fx, fy = x + W.gauss(0, 3), y + W.gauss(0, 2.5)
            if near(fx, fy, 2):
                continue
            for a in range(5):
                t = a * 2 * math.pi / 5
                stroke('soft', 1.8, col, [(fx + 1.4 * math.cos(t), fy + 1.4 * math.sin(t))], 0.9)
            stroke('pencil', 1.2, '#e8c14a', [(fx, fy)], 1.0)
    for _ in range(int(7 * k)):  # fallen leaves
        x, y = W.uniform(0, S), W.uniform(0, S)
        if near(x, y, 4):
            continue
        a = W.uniform(0, 6.28)
        l = W.uniform(3, 5)
        col = W.choice(['#b9873e', '#a0612f', '#c9a04c', '#8a6a35'])
        leaf = [(x + math.cos(a) * l * t - math.sin(a) * w, y + math.sin(a) * l * t + math.cos(a) * w) for t, w in ((-1, 0), (-0.3, 1.4), (0.5, 1.1), (1, 0), (0.5, -1.1), (-0.3, -1.4))]
        fill(hexa('#1a140a', 0.35), [(px + 0.6, py + 0.8) for px, py in leaf])
        fill(col, leaf)
        stroke('pencil', 0.7, shade(col, -0.3), [(x - math.cos(a) * l, y - math.sin(a) * l), (x + math.cos(a) * l, y + math.sin(a) * l)], 0.6)
    for pts, body, joint in list(PIECES):  # moss creeping onto a stone
        if W.random() < 0.15 * k:
            px, py = W.choice(pts)
            cx, cy = centre(pts)
            x, y = px + (cx - px) * 0.25, py + (cy - py) * 0.25
            if not near(x, y, 6):
                for _ in range(W.randint(3, 7)):
                    g = W.choice(['#66783a', '#718243', '#7d8a46'])
                    stroke('soft', W.uniform(2.5, 4.5), g, [(x + W.gauss(0, 2.5), y + W.gauss(0, 2))], 0.75)


def gravel_field(C, base, tones):
    bed(C, base, 30)
    grit(C, tones, 2800, (1.0, 2.0), (0.6, 0.95))
    for _ in range(140):
        pebble(C.uniform(0, S), C.uniform(0, S), C.uniform(1.8, 3.0), C.choice(tones), C, shadow=0.35, gloss=0.3)


def brick_edged_gravel(L, C):
    """Brick-edged gravel (the field): warm buff gravel; the brick edge is its `edge` sheets."""
    gravel_field(C, '#a8957a', ['#c9b897', '#8f7e66', '#dccdb0', '#b19e80', '#7c6c58'])


def brick_edge(L, C):
    """The brick edge, painted onto the kerb band along the gravel's outline: the band is one sheet wide (about 0.22 m)
    and runs along x, so two red bricks fill a sheet, each half a sheet along the outline and nearly the band across,
    in a pale mortar. The outline is at y = 0."""
    fill('#b6a891', rect(0, 0, S, S))
    for k in range(2):
        body = tone(C, '#a95b43', 0.09)
        piece(rect(k * 128 + 3, 6, k * 128 + 125, S - 6), body, C, lit=0.25, dark=0.3, chips=0.1, crack=0.05, joint='#b6a891', speck=[shade(body, -0.3)])


def striped_path(L, C):
    """Setts with a stripe (the field): pale granite setts in rows; the stripe down the middle is its `stripe` sheets."""
    lay = bond(21.33, 21.33, 2.4, 0.5)
    bed(C, '#8d867a', 20)
    for p in lay:
        body = tone(C, '#c9c3b6', 0.07)
        piece(rounded(p, 3), body, C, lit=0.25, dark=0.3, chips=0.2, crack=0.05, joint='#8d867a', speck=['#7f7a72', '#e8e2d6', '#a39d92'])
    joints_moss(C, lay, 0.0)


def herringbone_stripe(L, C):
    """The stripe: red brick in herringbone, running along x (the run's direction)."""
    fill('#b9ab95', rect(0, 0, S, S))
    # herringbone: a horizontal brick (2u x u) and a vertical one (u x 2u) per cell, the cells stepping (u, u)
    # and (2u, -2u); turned 45 degrees the steps become (0, u*sqrt2) and (2u*sqrt2, 0), so u is chosen to fit
    # twelve of the first and six of the second in the tile
    u = S / 12 / math.sqrt(2)
    s2 = math.sqrt(0.5)
    lay = []
    for k in range(-40, 40):
        for m in range(-20, 20):
            ox, oy = k * u + m * 2 * u, k * u - m * 2 * u
            for pts in (rect(ox, oy, ox + 2 * u, oy + u), rect(ox, oy + u, ox + u, oy + 3 * u)):
                pts = [((x - y) * s2, (x + y) * s2) for x, y in pts]
                cx, cy = centre(pts)
                if 0 <= cx < S and 0 <= cy < S:
                    lay.append(inset(pts, 1.2))
    for p in lay:
        body = tone(C, '#b06048', 0.09)
        piece(p, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.04, joint='#b9ab95', speck=[shade(body, -0.3)])


def sett_rings(L, C, base, joint, spread=0.08, sett=32):
    """Rows of setts, joints straight between rows and staggered within them: laid round the rings of a rosette."""
    lay = [rounded(p, 3) for p in bond(sett, sett, 2.6, 0.5)]
    bed(C, joint, 20)
    for p in lay:
        body = tone(C, base, spread)
        piece(p, body, C, lit=0.28, dark=0.32, chips=0.25, crack=0.06, joint=joint, speck=[shade(body, -0.3), shade(body, 0.3)])
    joints_moss(C, lay, 0.0)


def stone_rosette(L, C):
    """A plaza rosette (the rings): honey and grey granite setts; the renderer lays each row round a circle."""
    sett_rings(L, C, '#c8b998', '#857d70')


def rosette_centre(L, C):
    """The rosette's middle: a compass flower of alternating honey and grey wedges in a ring of dark setts."""
    cx = cy = S / 2
    fill('#857d70', rect(0, 0, S, S))
    n = 16
    for r0, r1, m, col in ((100, 126, 40, '#7d756a'), (76, 98, 30, '#bfb39b')):
        for k in range(m):
            a0, a1 = 2 * math.pi * k / m + 0.012, 2 * math.pi * (k + 1) / m - 0.012
            pts = [(cx + r0 * math.cos(a0 + (a1 - a0) * t / 3), cy + r0 * math.sin(a0 + (a1 - a0) * t / 3)) for t in range(4)]
            pts += [(cx + r1 * math.cos(a1 - (a1 - a0) * t / 3), cy + r1 * math.sin(a1 - (a1 - a0) * t / 3)) for t in range(4)]
            body = tone(C, col, 0.07)
            piece(inset(pts, 1.0), body, C, lit=0.25, dark=0.3, chips=0.2, joint='#857d70', speck=[shade(body, -0.3)])
    for k in range(n):  # the compass flower
        a = 2 * math.pi * k / n
        long = k % 2 == 0
        R1 = 72 if long else 52
        w = 0.2
        pts = [(cx + 10 * math.cos(a - w * 1.6), cy + 10 * math.sin(a - w * 1.6)), (cx + R1 * math.cos(a), cy + R1 * math.sin(a)),
               (cx + 10 * math.cos(a + w * 1.6), cy + 10 * math.sin(a + w * 1.6))]
        fill('#857d70', inset(pts, -1.2))
    for k in range(n):
        a = 2 * math.pi * k / n
        long = k % 2 == 0
        R1 = 72 if long else 52
        for half, colk in ((-1, 0), (1, 1)):  # each point in two halves, light and dark, as if lit from one side
            pts = [(cx, cy), (cx + R1 * math.cos(a), cy + R1 * math.sin(a)), (cx + 16 * math.cos(a + half * 0.32), cy + 16 * math.sin(a + half * 0.32))]
            body = tone(C, ('#dccaa2', '#b8a886')[colk] if long else ('#9a958d', '#7e7a72')[colk], 0.04)
            fill(grey(176 + 10 * colk) if HEIGHT[0] else body, inset(pts, 0.7), h=True)
    pebble(cx, cy, 9, '#c9a46a', C, gloss=0.8)


def brick_circles(L, C):
    """Brick circles (the rings): red brick laid lengthwise round the circles, in running rows."""
    lay = bond(32, 16, 2.4, 0.5)
    bed(C, '#b8aa93', 20)
    for p in lay:
        body = tone(C, '#b0614a', 0.09)
        piece(p, body, C, lit=0.25, dark=0.3, chips=0.05, crack=0.04, joint='#b8aa93', speck=[shade(body, -0.3)])
    joints_moss(C, lay, 0.0)


def brick_circles_centre(L, C):
    """Brick circles' middle: a round of bricks stood on end round a cream stone, in rings."""
    cx = cy = S / 2
    fill('#b8aa93', rect(0, 0, S, S))
    for r0, r1, m, col in ((96, 126, 44, '#a85d47'), (62, 94, 32, '#b46a4e'), (30, 60, 18, '#9d5643')):
        for k in range(m):
            a0, a1 = 2 * math.pi * k / m + 0.015, 2 * math.pi * (k + 1) / m - 0.015
            pts = [(cx + r0 * math.cos(a0 + (a1 - a0) * t / 2), cy + r0 * math.sin(a0 + (a1 - a0) * t / 2)) for t in range(3)]
            pts += [(cx + r1 * math.cos(a1 - (a1 - a0) * t / 2), cy + r1 * math.sin(a1 - (a1 - a0) * t / 2)) for t in range(3)]
            body = tone(C, col, 0.09)
            piece(inset(pts, 1.0), body, C, lit=0.25, dark=0.3, chips=0.15, joint='#b8aa93', speck=[shade(body, -0.3)])
    pts = outline(cx, cy, 27, C, 1.0, 0, 20, 0.01)
    piece(pts, '#ddd0b4', C, lit=0.3, dark=0.3, joint='#b8aa93', speck=['#bfb196'])


def cobble_fans(L, C):
    """Cobble fans: small grey setts laid in arcs, fan over fan like a scaled tail, across the whole patch."""
    joint = '#7f786d'
    fill(joint, rect(0, 0, S, S))
    W, rows = 128, 4
    H = S / rows
    Rr = 66.0

    def one(x, y, rad, R):
        fill(grey(64) if HEIGHT[0] else joint, [(x + Rr * math.cos(k * math.pi / 24), y + Rr * math.sin(k * math.pi / 24)) for k in range(48)], h=True)
        ups = [(x - W / 2, y - H), (x + W / 2, y - H), (x, y - 2 * H)]  # the discs painted after this one, over it
        ring = Rr - 2
        while ring > 6:
            n = max(3, int(2 * math.pi * ring / 12))
            a_off = R.uniform(0, 1)
            for k in range(n):
                a0, a1 = 2 * math.pi * (k + a_off) / n + 0.02, 2 * math.pi * (k + 1 + a_off) / n - 0.02
                am, rm = (a0 + a1) / 2, ring - 5
                mx, my = x + rm * math.cos(am), y + rm * math.sin(am)
                if any(math.hypot(mx - ux, my - uy) < Rr - 3 for ux, uy in ups):
                    continue
                r0 = max(2, ring - 10.5)
                pts = [(x + r0 * math.cos(a0), y + r0 * math.sin(a0)), (x + ring * math.cos(a0), y + ring * math.sin(a0)),
                       (x + ring * math.cos(a1), y + ring * math.sin(a1)), (x + r0 * math.cos(a1), y + r0 * math.sin(a1))]
                body = shade(R.choice(['#a8a39a', '#9b968e', '#b3ada2', '#8f8a82']), R.uniform(-0.05, 0.05))
                piece(rounded(inset(pts, 0.8), 2.5), body, R, lit=0.28, dark=0.32, mottle=0.05, joint=joint, speck=['#77726b', '#cfc9bf'])
            ring -= 12

    scales(W, rows, Rr, one)


# ───────────── wear: what tells the looks of a style apart ─────────────
# The renderer gives each square one look and switches at the square's edge (#922's plan), with the world-space
# pattern running on. So the looks share everything a square's edge could cut through: the layout and every
# piece's colour (the base pass, from L and C, the same in every look). They differ only in wear laid on top, and no
# wear mark comes near a line where squares meet (`cut_lines`), so the switch never shows.

WEARS = {
    'stone': dict(moss=0.2, chips=0.3, cracks=0.2, stains=7, lichen=0.35, bloom=0.0, craze=0),
    'brick': dict(moss=0.15, chips=0.25, cracks=0.06, stains=6, lichen=0.1, bloom=0.12, craze=0),
    'glaze': dict(moss=0.06, chips=0.15, cracks=0.15, stains=5, lichen=0.0, bloom=0.0, craze=12),
    'wood': dict(moss=0.06, chips=0.0, cracks=0.35, stains=8, lichen=0.2, bloom=0.0, craze=0),
    'garden': dict(moss=0.25, chips=0.1, cracks=0.1, stains=5, lichen=0.4, bloom=0.0, craze=0),
    'field': dict(moss=0.0, chips=0.0, cracks=0.08, stains=3, lichen=0.3, bloom=0.0, craze=0),
    'loose': dict(moss=0.0, chips=0.0, cracks=0.0, stains=10, lichen=0.0, bloom=0.0, craze=0),
}
LOOK_WEAR = [0.3, 1.0, 1.8, 2.6]  # look 0 nearly clean, look 3 well weathered


def cut_lines(scale):
    """Where squares meet within the tile, in drawing units: a square is 1 m and the tile `scale` m."""
    return [S * k / scale for k in range(int(scale))]


def near_cut(cuts):
    def near(x, y, r):
        for c in cuts:
            if abs(((x - c) + S / 2) % S - S / 2) < r + 2.5 or abs(((y - c) + S / 2) % S - S / 2) < r + 2.5:
                return True
        return False
    return near


def wear(W, kind, look, cuts):
    p = WEARS[kind]
    k = LOOK_WEAR[look]
    near = near_cut(cuts)
    for pts, body, joint in list(PIECES):
        cx, cy = centre(pts)
        w, h = size_of(pts)
        m = min(w, h)
        if p['chips'] and W.random() < p['chips'] * k:  # a chipped corner, back to the joint's colour
            px, py = W.choice(pts)
            r = W.uniform(0.12, 0.2) * m
            qx, qy = px + (cx - px) * 0.12, py + (cy - py) * 0.12
            if not near(qx, qy, r):
                fill(hexa(shade(body, -0.2), 0.75), [(qx + r * math.cos(a), qy + r * 0.8 * math.sin(a)) for a in (0, 1.6, 2.9, 4.4, 5.6)])
        if p['cracks'] and W.random() < p['cracks'] * k:  # a hairline crack, or a split in timber
            a = W.uniform(0, 3.14)
            line = [(cx + math.cos(a) * (j / 5 - 0.5) * w * 0.75 + W.uniform(-1, 1), cy + math.sin(a) * (j / 5 - 0.5) * h * 0.75 + W.uniform(-1, 1)) for j in range(6)]
            if not any(near(x, y, 1) for x, y in line):
                stroke('pencil', 0.9, shade(body, -0.45), line, 0.55)
        if p['lichen'] and W.random() < p['lichen'] * k:  # pale lichen rosettes
            for _ in range(W.randint(1, 3)):
                x, y = cx + W.uniform(-0.35, 0.35) * w, cy + W.uniform(-0.35, 0.35) * h
                r = W.uniform(1.5, 3.2)
                if not near(x, y, r):
                    stroke('soft', r * 2, W.choice(['#d8d4ac', '#cbc690', '#e4dfca', '#c9b77c']), [(x, y)], 0.55)
        if p['bloom'] and W.random() < p['bloom'] * k:  # salt bloom on brick: a whitish haze
            x, y = cx + W.uniform(-0.2, 0.2) * w, cy + W.uniform(-0.2, 0.2) * h
            if not near(x, y, m * 0.4):
                stroke('soft', m * 0.7, '#f1ece2', [(x - w * 0.15, y), (x + w * 0.15, y)], 0.3)
        if p['moss'] and W.random() < 0.6:
            moss_line(W, pts + [pts[0]], p['moss'] * k, avoid=near)
    for _ in range(int(p['stains'] * k)):  # stains: damp, earth, leaf tannin, old spills
        x, y = W.uniform(0, S), W.uniform(0, S)
        r = W.uniform(6, 16)
        if near(x, y, r * 1.2):
            continue
        col = W.choice(['#3b2f22', '#4a3a26', '#2f3326', '#5a4630'])
        stroke('soft', r * 2, col, [(x, y), (x + W.uniform(-r, r) * 0.3, y + W.uniform(-r, r) * 0.25)], W.uniform(0.12, 0.24))
    for _ in range(int(p['craze'] * k)):  # crazing in a glaze: fine wandering lines
        x, y = W.uniform(0, S), W.uniform(0, S)
        line = [(x, y)]
        for _ in range(4):
            x, y = x + W.uniform(-5, 5), y + W.uniform(2, 6)
            line.append((x, y))
        if not any(near(px, py, 1) for px, py in line):
            stroke('pencil', 0.7, '#7d7768', line, 0.35)


# name → (background, painter, wear, scale in metres per tile, extra sheets {name: (kind, painter, background)})
STYLES = {
    'grey-flagstones': ('#6b665f', grey_flagstones, 'stone', 2, {}),
    'rose-flagstones': ('#7d6258', rose_flagstones, 'stone', 2, {}),
    'blue-flagstones': ('#565654', blue_flagstones, 'stone', 2, {}),
    'worn-limestone': ('#8f8573', worn_limestone, 'stone', 2, {}),
    'mossy-flags': ('#5a5c45', mossy_flags, 'garden', 2, {}),
    'market-slabs': ('#b3a993', market_slabs, 'stone', 2, {}),
    'river-mosaic': ('#5e574d', river_mosaic, 'loose', 2, {}),
    'pebble-rounds': ('#a69a87', pebble_rounds, 'loose', 2, {}),
    'marble-chequer': ('#9e978b', marble_chequer, 'stone', 2, {}),
    'red-running-bond': ('#b9ab95', red_running_bond, 'brick', 2, {}),
    'cream-running-bond': ('#9c917f', cream_running_bond, 'brick', 2, {}),
    'reclaimed-brick': ('#a39784', reclaimed_running_bond, 'brick', 2, {}),
    'charcoal-stack-bond': ('#a59c8e', charcoal_stack_bond, 'brick', 2, {}),
    'cream-soldier-bond': ('#a3957f', cream_soldier_stack, 'brick', 2, {}),
    'red-pinwheel': ('#b5a690', red_pinwheel, 'brick', 2, {}),
    'charcoal-pinwheel': ('#9f978a', charcoal_pinwheel, 'brick', 2, {}),
    'small-mosaic': ('#cfc6b5', small_mosaic, 'glaze', 2, {}),
    'hex-tiles': ('#b4a48b', hex_tiles, 'brick', 2, {}),
    'fish-scale': ('#d6cdb9', fish_scale, 'glaze', 2, {}),
    'star-and-cross': ('#4f74a0', star_and_cross, 'glaze', 2, {}),
    'blue-white-tiles': ('#c9c1b1', blue_white_tiles, 'glaze', 2, {}),
    'garden-terracotta': ('#b9aa92', garden_terracotta, 'brick', 2, {}),
    'boardwalk': ('#3d3127', boardwalk, 'wood', 2, {}),
    'log-rounds': ('#8c806e', log_rounds, 'wood', 2, {}),
    'railway-sleepers': ('#7d7262', railway_sleepers, 'wood', 2, {}),
    'stepping-moss': ('#5f7038', stepping_in_moss, 'field', 4, {}),
    'stones-in-grass': ('#6f8a3e', stones_in_grass, 'field', 4, {}),
    'brick-edged-gravel': ('#a8957a', brick_edged_gravel, 'loose', 2, {'edge': ('tile', brick_edge, '#b6a891')}),
    'striped-setts': ('#8d867a', striped_path, 'stone', 2, {'stripe': ('tile', herringbone_stripe, '#b9ab95')}),
    'stone-rosette': ('#857d70', stone_rosette, 'stone', 2, {'centre': ('once', rosette_centre, '#857d70')}),
    'brick-circles': ('#b8aa93', brick_circles, 'brick', 2, {'centre': ('once', brick_circles_centre, '#b8aa93')}),
    'cobble-fans': ('#7f786d', cobble_fans, 'loose', 4, {}),
}
FLOWERS = {  # the small flowers each field path grows, look by look
    'stepping-moss': ['#f4f1e8', '#e8e3f2', '#f7efc2'],
    'stones-in-grass': ['#ffffff', '#f6e27a', '#d9c8ef', '#f3c9d6'],
}
LOOKS = 4  # #922: four looks per paving style
SMOOTH = {'small-mosaic', 'fish-scale', 'star-and-cross', 'blue-white-tiles', 'marble-chequer'}  # glazed or polished: no height map
HEIGHT_GROUND = {'stepping-moss': '#606060', 'stones-in-grass': '#606060', 'brick-edged-gravel': '#505050', 'log-rounds': '#505050',
                 'railway-sleepers': '#505050', 'pebble-rounds': '#505050', 'river-mosaic': '#484848'}  # joints and beds sit low


def sheets(name):
    """Every sheet of a style: its looks, then each extra (four looks of a tiled extra, one of a drawn-once one)."""
    bumpy = name not in SMOOTH
    res = [(str(k), 'tile') for k in range(LOOKS)] + ([('height', 'tile')] if bumpy else [])
    for extra, (kind, _, _) in STYLES[name][4].items():
        if kind == 'once':
            res.append((extra, 'once'))
        else:
            res += [(f'{extra}-{k}', 'tile') for k in range(LOOKS)]
        if bumpy:
            res.append((f'{extra}-height', kind))
    return res


def size(sheet):
    """A sheet's size in px: colour at 512, height at half that (#922's plan)."""
    return 256 if sheet.endswith('height') else 512


def paint(name, sheet):
    global K
    bg, fn, kind, scale, extras = STYLES[name]
    if sheet.endswith('height'):  # one height map per style (its looks share the layout), from the base pass alone
        HEIGHT[0] = True
        K = 1
        sheet = sheet[:-len('height')].rstrip('-')
        if sheet:
            ekind, fn, _ = extras[sheet]
            C = random.Random(zlib.crc32((name + sheet).encode()) + 1)
        else:
            C = random.Random(zlib.crc32(name.encode()) + 1)
        fn(random.Random(zlib.crc32(name.encode())), C)
        return
    seed = zlib.crc32(name.encode())
    L = random.Random(seed)  # the layout: the style's own, the same in every look
    C = random.Random(seed + 1)  # each piece's colour: the same in every look too
    if not sheet.isdigit():
        extra, _, k = sheet.partition('-')
        ekind, fn, _ = extras[extra]
        C = random.Random(zlib.crc32((name + extra).encode()) + 1)
        if ekind == 'once':
            fn(L, C)
            return
        sheet = k
    look = int(sheet)
    fn(L, C)
    W = random.Random(seed + 7919 * (look + 1))
    wear(W, kind, look, cut_lines(scale))
    if kind == 'field':
        garden_wear(W, look, cut_lines(scale), FLOWERS[name])


def background(name, sheet):
    bg, _, _, _, extras = STYLES[name]
    if sheet.endswith('height'):
        return HEIGHT_GROUND.get(name, '#404040')
    if sheet.isdigit():
        return bg
    return extras[sheet.partition('-')[0]][2]


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--list':
        print(' '.join(STYLES))
    elif a[0] == '--sheets':
        print(' '.join(f'{n}:{k}' for n, k in sheets(a[1])))
    elif a[0] == '--background':
        print(background(a[1], a[2]))
    elif a[0] == '--size':
        print(size(a[1]))
    elif a[0] == '--scale':
        print(STYLES[a[1]][3])
    else:
        paint(a[0], a[1])
        for op in out:
            print(json.dumps(op))
