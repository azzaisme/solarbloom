"""#918: paints the farm soil ground styles with klad brush strokes and fills (JSON lines for `klad apply`).

    python klad_soil_textures.py <style> <look> > ops.jsonl

Each style has five looks (0 to 4): the same soil, the same colours and the same density, but every clod,
straw and seedling somewhere else, so the game gives each square its own look without the patch showing a grid.

Styles with rows (tilled rows, seedling rows, raked soil) run their rows along the tile's x axis (left to right),
a whole number of rows down the tile so they repeat without a seam. A style's looks share one row layout (the
#922 texture plan: variants share their joints), so rows run on unbroken from one square's look to the next. The game turns the texture a quarter turn on
squares whose rows run the other way (the drag direction, or else the patch's long side).

The tile is S px square and drawn in the middle of a canvas three tiles wide (as the house tiles are, see
assets/raw/textures/house/paint.py): klad 0.2.0's --wrap drops the overhang of a dab across the edge, so every mark
that reaches past an edge is painted again a tile over, and `klad render --region S,S,S,S` cuts out the middle.
Light falls from the upper left, as on the game's other painted ground.

    python klad_soil_textures.py --height <style> <look> > ops.jsonl

paints that look's height map instead (the styles with clear relief only: see HEIGHT_STYLES and H()).
"""
import json
import math
import random
import sys
import zlib

S = 256
O = S
TAU = 2 * math.pi
out = []
# The row layout (where each row runs and how it wobbles) is the style's, shared by all its looks: the game switches
# look at a square's edge while the texture runs on in world space, so rows must meet across the joint. Set in main.
LAYOUT = random.Random(0)


# ───────────── wrapped marks ─────────────

def _copies(xs, ys, m):
    """The tile offsets a mark is painted at: every copy that reaches into [0, 1.5 S], not just the tile itself, so
    the seam check's render half a tile over ([S/2, 3S/2]) holds the same marks as the tile."""
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if min(xs) + ox - m > 1.5 * S or max(xs) + ox + m < 0 or min(ys) + oy - m > 1.5 * S or max(ys) + oy + m < 0:
                continue
            yield ox, oy


# ───────────── height maps ─────────────
# `--height` paints the same marks as the colour, as a greyscale height map (white high, black low) for the normal
# map the game makes from it. A mark takes part only when its colour carries a height, H(colour, h); everything else
# (drifts, grit, painted shadows and highlights) is left out. No extra random draws: the marks land where they do in
# the colour, so the relief sits under them. shade() and hexa() pass a height on, nudged up or down a little.
HEIGHT = False


def H(color, h):
    """A colour that also stands at height h (0 low … 1 high) in the height map."""
    return f'h:{h:.3f}' if HEIGHT else color


def _paint(color):
    """The colour a mark is painted in: in the height map, its grey (None: the mark sits out)."""
    if not HEIGHT:
        return color
    if not color.startswith('h:'):
        return None
    v = int(max(0.0, min(1.0, float(color[2:]))) * 255)
    return f'#{v:02x}{v:02x}{v:02x}'


def stroke(brush, size, color, pts, opacity=1.0, pressure=None):
    """A brush stroke, with a copy a tile over wherever it reaches past an edge."""
    color = _paint(color)
    if color is None:
        return
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, size / 2 + 2):
        d = 'M ' + ' L '.join(f'{x + ox + O:.1f} {y + oy + O:.1f}' for x, y in pts)
        op = {'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': round(size, 2), 'color': color, 'path': d, 'opacity': round(opacity, 3)}
        if pressure:
            op['pressure'] = pressure
        out.append(op)


def fill(color, pts):
    """A filled polygon, wrapped like a stroke. Kept to shapes a few px across: a fill that covers no pixel aborts
    the whole apply."""
    color = _paint(color)
    if color is None:
        return
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    if max(xs) - min(xs) < 1.2 or max(ys) - min(ys) < 1.2:
        return
    for ox, oy in _copies(xs, ys, 0):
        out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round(x + ox + O, 1), round(y + oy + O, 1)] for x, y in pts], 'color': color})


def hexa(c, a):
    """A colour with an alpha, 0…1."""
    if c.startswith('h:'):
        return c
    return c + f'{max(0, min(255, int(a * 255))):02x}'


def shade(c, k):
    """A colour made lighter (k > 0, towards white) or darker (k < 0, towards black)."""
    if c.startswith('h:'):
        return f'h:{float(c[2:]) + k * 0.3:.3f}'
    r, g, b = int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)
    if k >= 0:
        r, g, b = r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k
    else:
        r, g, b = r * (1 + k), g * (1 + k), b * (1 + k)
    return f'#{int(r):02x}{int(g):02x}{int(b):02x}'


# ───────────── shapes ─────────────

def blob(cx, cy, r, R, sq=1.0, rot=0.0, n=9, wob=0.22):
    """An irregular closed outline round (cx, cy) (a clod, a pebble, a crumb)."""
    pts = []
    for i in range(n):
        a = TAU * i / n
        k = 1 + R.uniform(-wob, wob)
        x, y = math.cos(a) * r * k, math.sin(a) * r * k * sq
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return pts


def clod(cx, cy, r, body, R, sq=0.8, shadow=0.45, lit=0.3):
    """A crumb of earth: its shadow below right, the body, a lit upper left."""
    pts = blob(cx, cy, r, R, sq, R.uniform(0, 3.1))
    fill(hexa('#140c06', shadow), [(x + r * 0.3 + 0.6, y + r * 0.35 + 0.6) for x, y in pts])
    fill(body, pts)
    if r >= 2.2:
        stroke('soft', max(1.4, r * 0.8), shade(body, lit), [(cx - r * 0.3, cy - r * 0.3), (cx, cy - r * 0.35)], 0.5)


def drifts(R, tones, n, size, opacity):
    """Broad soft patches of lighter and darker ground."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        a, l = R.uniform(0, TAU), R.uniform(size * 0.5, size * 1.4)
        c = R.choice(tones)
        pts = [(x, y), (x + l * math.cos(a), y + l * math.sin(a))]
        # klad's soft brush reads far lighter than its opacity: a sponge pass gives the patch its body
        stroke('sponge', R.uniform(size * 0.5, size * 0.9), c, pts, min(0.9, opacity * 1.2))
        stroke('soft', R.uniform(size * 0.7, size * 1.3), c, pts, min(0.95, opacity * 2))


def grit(R, colours, n, size=(0.8, 1.6), opacity=(0.5, 0.95)):
    """Grains: tiny dabs scattered all over."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        # a marker dab (the pencil reads too faint at grain size)
        stroke('marker', R.uniform(*size) * 1.4, R.choice(colours), [(x, y), (x + R.uniform(0.3, 1.2), y + R.uniform(-0.4, 0.4))], R.uniform(*opacity))


def crumbs(R, tones, n, r=(1.2, 2.6), shadow=0.45):
    r = (r[0] * 1.5, r[1] * 1.6)
    """Crumbs and small clods of earth scattered over the tile."""
    for _ in range(n):
        clod(R.uniform(0, S), R.uniform(0, S), R.uniform(*r), R.choice(tones), R, R.uniform(0.6, 0.95), shadow)


def wave(R, amp, k=(1, 3)):
    """A gentle wobble along x that repeats with the tile (a sum of two sines whose periods divide S)."""
    a, b = R.randint(*k), R.randint(*k) + 1
    pa, pb = R.uniform(0, TAU), R.uniform(0, TAU)
    ra, rb = R.uniform(0.4, 1.0) * amp, R.uniform(0.2, 0.6) * amp
    return lambda x: ra * math.sin(TAU * a * x / S + pa) + rb * math.sin(TAU * b * x / S + pb)


def along(y, f, step=8):
    """Points across the whole tile (and a little past both edges) on the line y + f(x)."""
    return [(x, y + f(x)) for x in range(-16, S + 17, step)]


def pebbles(R, n, tones, r=(1.6, 3.2)):
    """Small stones half sunk in the soil: a soft shadow, the body, a glint up left."""
    for _ in range(n):
        x, y, rr = R.uniform(0, S), R.uniform(0, S), R.uniform(*r)
        body = R.choice(tones)
        pts = blob(x, y, rr, R, R.uniform(0.6, 0.9), R.uniform(0, 3), wob=0.12)
        fill(hexa('#140c06', 0.45), [(px + rr * 0.25 + 0.6, py + rr * 0.3 + 0.6) for px, py in pts])
        fill(body, pts)
        stroke('pencil', max(0.8, rr * 0.35), shade(body, 0.5), [(x - rr * 0.35, y - rr * 0.3), (x, y - rr * 0.4)], 0.7)


# ───────────── rows ─────────────

ROWS = 8  # rows down the tile: a whole number, so they repeat


def furrows(R, ridge, furrow, lit, rows=ROWS, wob=1.6):
    """Ridges of turned earth with a furrow between each pair, along x. Each ridge is lit along its upper side and
    shaded along its lower one (the light is from the upper left). Returns each ridge's crest line (y of x)."""
    step = S / rows
    crests = []
    for i in range(rows):
        y = (i + 0.5) * step
        f = wave(LAYOUT, wob)
        # the furrow below this ridge: a broad dark band, then its deepest line
        fy = y + step / 2
        stroke('flat-bristle', step * 0.5, furrow, along(fy, f), 0.85)
        stroke('soft', step * 0.28, shade(furrow, -0.35), along(fy + 1, f), 0.6)
        # the ridge: its body, its lit upper slope, the shade on its lower slope
        stroke('flat-bristle', step * 0.55, ridge, along(y, f), 0.9)
        stroke('dry-brush', step * 0.22, lit, along(y - step * 0.16, f), 0.55)
        stroke('soft', step * 0.25, shade(ridge, -0.3), along(y + step * 0.22, f), 0.45)
        crests.append((y - step * 0.05, f))
    return crests


def row_clods(R, crests, tones, n_per, r=(1.4, 3.0), spread=None):
    """Clods lying along each ridge (a few tumbled into the furrows)."""
    spread = spread or S / ROWS * 0.3
    for y, f in crests:
        for _ in range(n_per):
            x = R.uniform(0, S)
            clod(x, y + f(x) + R.gauss(0, spread), R.uniform(*r), R.choice(tones), R, R.uniform(0.6, 0.9))


def seedling(x, y, R, size, greens):
    """A small seedling: two or three leaves from one point, a dark shadow under them."""
    stroke('soft', size * 1.4, '#1e140c', [(x + 1, y + 1.2), (x + 1.6, y + 1.4)], 0.35)
    leaves = R.randint(2, 3)
    a0 = R.uniform(0, TAU)
    for k in range(leaves):
        a = a0 + TAU * k / leaves + R.uniform(-0.3, 0.3)
        l = size * R.uniform(0.8, 1.15)
        g = R.choice(greens)
        tip = (x + l * math.cos(a), y + l * math.sin(a) * 0.8)
        mid = (x + l * 0.5 * math.cos(a) - 0.6 * math.sin(a), y + l * 0.5 * math.sin(a) * 0.8 + 0.6 * math.cos(a))
        stroke('marker', max(1.2, size * 0.55), g, [(x, y), mid, tip], 1.0, [0.5, 1.0, 0.4])
        stroke('pencil', 0.8, shade(g, 0.45), [(x + (tip[0] - x) * 0.3, y + (tip[1] - y) * 0.3 - 0.4), (tip[0], tip[1] - 0.4)], 0.7)
    stroke('pencil', 1.0, shade(greens[0], -0.3), [(x, y), (x + 0.4, y + 0.6)], 0.8)


# ───────────── the styles ─────────────

def tilled_rows(R):
    """Freshly turned earth in straight rows: warm brown ridges, dark furrows, clods along the crests."""
    drifts(R, ['#6e4b33', '#5f4029', '#7a563b'], 20, 44, 0.35)
    crests = furrows(R, H('#7b5639', 0.72), H('#3f2a1b', 0.22), H('#a07a57', 0.82))
    row_clods(R, crests, [H('#8a6445', 0.9), H('#6e4b31', 0.86), H('#946e4d', 0.92), H('#5c3d27', 0.84)], 16)
    grit(R, ['#4a3020', '#3a2516', '#2f1f13'], 700, (0.8, 1.5), (0.45, 0.85))
    grit(R, ['#b08c68', '#a3805d'], 420, (0.8, 1.4), (0.4, 0.8))
    pebbles(R, 6, ['#9a8f82', '#857a6c', '#b0a596'])


def seedling_rows(R):
    """Fine raked rows with young seedlings coming up along each crest."""
    drifts(R, ['#5e412b', '#6a4a32'], 16, 44, 0.3)
    crests = furrows(R, H('#694a31', 0.7), H('#3a2618', 0.22), H('#8d6a4b', 0.8), wob=1.0)
    row_clods(R, crests, [H('#765437', 0.86), H('#5c3f29', 0.84)], 8, (1.0, 2.0))
    grit(R, ['#3d281a', '#2c1c11'], 650, (0.8, 1.4), (0.45, 0.85))
    grit(R, ['#a5825f'], 300, (0.8, 1.3), (0.35, 0.7))
    greens = [H('#6fa84a', 0.95), H('#7fb850', 0.97), H('#5e9a40', 0.94), H('#8cc45a', 0.98)]
    for y, f in crests:
        n = 9
        off = R.uniform(0, S / n)
        for k in range(n):
            x = (off + k * S / n + R.uniform(-4, 4)) % S
            if R.random() < 0.12:
                continue  # a gap where one didn't come up
            seedling(x, y + f(x) + R.uniform(-1.2, 1.2), R, R.uniform(6.5, 9.0), greens)


def raked_soil(R):
    """Soil raked smooth and fine: many shallow tine lines along x, a few crumbs left on top."""
    drifts(R, ['#80593b', '#6c4a30', '#8c6545', '#76523a'], 26, 46, 0.35)
    tines = 32
    for i in range(tines):
        y = (i + 0.5) * S / tines
        f = wave(LAYOUT, 1.2)
        stroke('marker', R.uniform(2.2, 3.2), '#4b3220', along(y, f, 6), R.uniform(0.55, 0.75))
        stroke('marker', R.uniform(1.4, 2.0), '#a8805c', along(y - 2.6, f, 6), R.uniform(0.4, 0.6))
    grit(R, ['#4c3322', '#3b2718'], 500, (0.8, 1.4), (0.4, 0.8))
    grit(R, ['#b48f6b', '#a8845f'], 380, (0.8, 1.3), (0.35, 0.75))
    crumbs(R, ['#8d6647', '#6f4d33', '#9c7454'], 60, (1.0, 2.0))


def dark_compost(R):
    """Rich dark compost: crumbly, almost black, with bits of woody stalk and leaf still in it."""
    drifts(R, ['#2c2018', '#3a2b20', '#251a13', '#433224'], 34, 36, 0.45)
    grit(R, ['#1a120c', '#140d08'], 900, (1.0, 2.0), (0.5, 0.9))
    crumbs(R, ['#4a3828', '#5a4430', '#3a2a1e', '#665038'], 320, (1.3, 3.2), 0.6)
    for _ in range(70):  # woody bits and stalks
        x, y, a, l = R.uniform(0, S), R.uniform(0, S), R.uniform(0, TAU), R.uniform(3, 9)
        c = R.choice(['#7a5a3a', '#8c6a44', '#6b4c30', '#a08058'])
        stroke('pencil', R.uniform(1.0, 1.8), c, [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], R.uniform(0.6, 0.9))
    for _ in range(26):  # a scrap of leaf not yet rotted
        x, y = R.uniform(0, S), R.uniform(0, S)
        fill(R.choice(['#5a4024', '#6a4a2a', '#4a3a22']), blob(x, y, R.uniform(1.8, 3.2), R, 0.6, R.uniform(0, 3), 6, 0.35))
    grit(R, ['#6e5a48', '#806a55'], 220, (0.7, 1.2), (0.3, 0.6))


def straw_mulch(R):
    """Straw mulch laid thick over the soil: golden stalks every way, darker ones beneath, earth showing between."""
    drifts(R, ['#5a3e29', '#4c3322'], 20, 40, 0.4)
    grit(R, ['#2e1f14'], 400, (0.8, 1.6), (0.5, 0.85))
    layers = [([H(c, 0.45) for c in ('#8c7038', '#7a612e', '#9a7c40')], 0.75, 260), ([H(c, 0.68) for c in ('#c9a656', '#b89548', '#d6b464')], 0.85, 320),
              ([H(c, 0.9) for c in ('#e6c978', '#dcbd68', '#f0d690', '#cfae5c')], 0.95, 300)]
    for tones, op, n in layers:
        for _ in range(n):
            x, y = R.uniform(0, S), R.uniform(0, S)
            a = R.uniform(0, math.pi)
            l = R.uniform(14, 34)
            bend = R.uniform(-2, 2)
            pts = [(x + l * t * math.cos(a) - bend * math.sin(a) * math.sin(math.pi * t), y + l * t * math.sin(a) + bend * math.cos(a) * math.sin(math.pi * t)) for t in (0, 0.25, 0.5, 0.75, 1)]
            c = R.choice(tones)
            w = R.uniform(1.4, 2.6)
            stroke('pencil', w + 0.8, '#2a1c10', [(px + 0.8, py + 1.1) for px, py in pts], 0.3)
            stroke('marker', w, c, pts, op)
            if R.random() < 0.5:
                stroke('pencil', 0.8, shade(c, 0.45), [(px - 0.3, py - 0.4) for px, py in pts[1:4]], 0.6)
            if R.random() < 0.15:  # a node on the stalk
                nx, ny = pts[2]
                stroke('pencil', w + 0.6, shade(c, -0.3), [(nx - 0.6 * math.sin(a), ny + 0.6 * math.cos(a)), (nx + 0.6 * math.sin(a), ny - 0.6 * math.cos(a))], 0.8)


def woodchip_mulch(R):
    """Fresh wood-chip mulch: pale, freshly cut chips in honey and tan, lying every way over dark soil."""
    drifts(R, ['#3e2b1d', '#4a3424'], 24, 40, 0.45)
    grit(R, ['#2a1c12', '#5c4330'], 500, (0.8, 1.8), (0.5, 0.85))
    tones = ['#c89a64', '#b8874f', '#d8ae78', '#a87a48', '#e2bf8c', '#9c6c3e', '#cfa46e']
    k = 26
    step = S / k
    spots = [((i + 0.5 + R.uniform(-0.5, 0.5)) * step, (j + 0.5 + R.uniform(-0.5, 0.5)) * step) for i in range(k) for j in range(k)]
    R.shuffle(spots)
    for x, y in spots[: int(len(spots) * 0.8)]:
        l, w = R.uniform(6, 11), R.uniform(3.2, 5.4)
        a = R.uniform(0, math.pi)
        ca, sa = math.cos(a), math.sin(a)
        pts = []
        for px, py in [(-0.5, -0.5), (0.5, -0.42), (0.55, 0.1), (0.45, 0.5), (-0.4, 0.45), (-0.55, 0)]:
            px *= l * R.uniform(0.9, 1.1)
            py *= w * R.uniform(0.85, 1.15)
            pts.append((x + px * ca - py * sa, y + px * sa + py * ca))
        # the chips pile up: each sits a little higher or lower than the next (from its place, not a new draw)
        body = H(R.choice(tones), 0.62 + 0.25 * (((int(x) * 7 + int(y) * 13) % 11) / 10))
        fill(hexa('#120a05', 0.55), [(px + 1.2, py + 1.5) for px, py in pts])
        fill(body, pts)
        # the grain along the chip, and its lit upper edge
        for t in (-0.2, 0.15):
            stroke('pencil', 0.8, shade(body, -0.28), [(x - ca * l * 0.38 - sa * w * t, y - sa * l * 0.38 + ca * w * t), (x + ca * l * 0.38 - sa * w * t, y + sa * l * 0.38 + ca * w * t)], 0.6)
        stroke('pencil', 1.0, shade(body, 0.35), [pts[0], pts[1]] if sa > 0 else [pts[3], pts[4]], 0.6)


def _clip(poly, px, py, nx, ny):
    """The part of a polygon on the near side of the half-plane through (px, py) facing (nx, ny)."""
    out_ = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        da = (a[0] - px) * nx + (a[1] - py) * ny
        db = (b[0] - px) * nx + (b[1] - py) * ny
        if da <= 0:
            out_.append(a)
        if (da <= 0) != (db <= 0):
            t = da / (da - db)
            out_.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out_


def plates(R, k, jitter):
    """Voronoi cells round a jittered k × k grid that wraps: each cell's outline, as a list of points."""
    step = S / k
    sites = [((i + 0.5 + R.uniform(-jitter, jitter)) * step, (j + 0.5 + R.uniform(-jitter, jitter)) * step) for i in range(k) for j in range(k)]
    others = [(x + ox, y + oy) for x, y in sites for ox in (-S, 0, S) for oy in (-S, 0, S)]
    cells = []
    for sx, sy in sites:
        poly = [(sx - step * 2, sy - step * 2), (sx + step * 2, sy - step * 2), (sx + step * 2, sy + step * 2), (sx - step * 2, sy + step * 2)]
        for ox, oy in others:
            d = math.hypot(ox - sx, oy - sy)
            if d < 1e-6 or d > step * 3:
                continue
            poly = _clip(poly, (sx + ox) / 2, (sy + oy) / 2, ox - sx, oy - sy)
        cells.append(((sx, sy), poly))
    return cells


def cracked_earth(R):
    """Dry earth baked hard and cracked into plates, the edges curling up pale, dark gaps between."""
    drifts(R, ['#5e4330'], 8, 40, 0.3)
    tones = ['#b08a62', '#a68058', '#ba956c', '#9c774f', '#c29f76']
    for (cx, cy), poly in plates(R, 9, 0.38):
        body = H(R.choice(tones), 0.72)
        gap = R.uniform(1.6, 2.6)
        inner = [(cx + (x - cx) * (1 - gap / 14), cy + (y - cy) * (1 - gap / 14)) for x, y in poly]
        fill(body, inner)
        # the lit rim along the plate's upper left, a soft shade on the lower right
        n = len(inner)
        for i in range(n):
            a, b = inner[i], inner[(i + 1) % n]
            mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
            if mx + my < 0:
                stroke('pencil', 1.2, shade(body, 0.32), [(a[0] + (cx - a[0]) * 0.06, a[1] + (cy - a[1]) * 0.06), (b[0] + (cx - b[0]) * 0.06, b[1] + (cy - b[1]) * 0.06)], 0.65)
            else:
                stroke('soft', 3.0, shade(body, -0.25), [(a[0] + (cx - a[0]) * 0.1, a[1] + (cy - a[1]) * 0.1), (b[0] + (cx - b[0]) * 0.1, b[1] + (cy - b[1]) * 0.1)], 0.35)
        # dust and the odd fine crack across the plate
        stroke('soft', 12, shade(body, 0.12), [(cx - 3, cy - 2), (cx + 2, cy + 1)], 0.3)
        if R.random() < 0.45:
            a0 = R.uniform(0, TAU)
            l = R.uniform(5, 10)
            stroke('pencil', 0.9, H('#5a4230', 0.4), [(cx, cy), (cx + l * 0.5 * math.cos(a0) + R.uniform(-1, 1), cy + l * 0.5 * math.sin(a0)), (cx + l * math.cos(a0), cy + l * math.sin(a0))], 0.7)
    grit(R, ['#d8bc96', '#e2c8a4'], 300, (0.7, 1.2), (0.3, 0.6))


def wet_loam(R):
    """Wet dark loam after rain: smooth and heavy, glistening where the light catches it."""
    drifts(R, ['#33231a', '#3f2c20', '#2a1d15', '#47332a'], 34, 42, 0.45)
    drifts(R, ['#241911', '#4a362a'], 30, 16, 0.35)
    grit(R, ['#1a110b'], 500, (1.0, 1.8), (0.4, 0.8))
    crumbs(R, ['#3f2d21', '#4c3829'], 60, (1.4, 2.8), 0.35)
    for _ in range(14):  # a wet sheen where the soil lies smoothest: broad, faint and pale
        x, y = R.uniform(0, S), R.uniform(0, S)
        l = R.uniform(10, 22)
        stroke('sponge', R.uniform(8, 14), '#6a625c', [(x, y), (x + l, y - R.uniform(0, 3))], 0.25)
    for _ in range(160):  # glints where the wet soil catches the light
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('marker', R.uniform(1.2, 2.0), R.choice(['#8a949a', '#a7afb4', '#6f7a80']), [(x, y), (x + R.uniform(0.8, 3.0), y - R.uniform(0, 0.6))], R.uniform(0.4, 0.7))
    for _ in range(10):  # a worm cast
        x, y = R.uniform(0, S), R.uniform(0, S)
        for k in range(4):
            clod(x + R.uniform(-2.5, 2.5), y + R.uniform(-2.5, 2.5) - k, 2.4, '#5a4434', R, 0.8, 0.45, 0.3)


def leaf_mould(R):
    """Leaf mould: soft, dark crumbly soil from rotted leaves, a few brown leaves not yet broken down."""
    drifts(R, ['#3a2a1e', '#2f2218', '#46342a'], 28, 40, 0.42)
    grit(R, ['#1e150e', '#58442f'], 900, (0.9, 1.8), (0.45, 0.85))
    crumbs(R, ['#4a3727', '#3a2a1d', '#5a4532'], 120, (1.2, 2.6), 0.45)
    tones = ['#7a5230', '#8a6038', '#6a4428', '#9a6c3c', '#5c3c24', '#a4783e']
    for _ in range(70):
        x, y = R.uniform(0, S), R.uniform(0, S)
        l, w, a = R.uniform(13, 22), R.uniform(6.5, 11), R.uniform(0, TAU)
        ca, sa = math.cos(a), math.sin(a)
        pts = []
        for i in range(10):
            t = i / 9
            hw = w * 0.5 * math.sin(math.pi * t) * R.uniform(0.6, 1.0)  # a ragged edge: bits of it gone
            pts.append((x + ca * l * (t - 0.5) - sa * hw, y + sa * l * (t - 0.5) + ca * hw))
        for i in range(9, -1, -1):
            t = i / 9
            hw = w * 0.5 * math.sin(math.pi * t) * R.uniform(0.6, 1.0)
            pts.append((x + ca * l * (t - 0.5) + sa * hw, y + sa * l * (t - 0.5) - ca * hw))
        body = R.choice(tones)
        fill(hexa('#100a05', 0.45), [(px + 0.9, py + 1.2) for px, py in pts])
        fill(body, pts)
        stroke('pencil', 0.8, shade(body, -0.35), [(x - ca * l * 0.48, y - sa * l * 0.48), (x + ca * l * 0.45, y + sa * l * 0.45)], 0.75)


def sandy_loam(R):
    """Light sandy loam: pale warm earth that crumbles easily, with sand grains and small pebbles through it."""
    drifts(R, ['#9a7655', '#8a6747', '#a7835f', '#93704f'], 28, 44, 0.38)
    grit(R, ['#5e4430', '#6c4f38'], 900, (0.8, 1.5), (0.45, 0.85))
    grit(R, ['#d8bf98', '#e4cea8', '#cdb088'], 1100, (0.7, 1.3), (0.4, 0.85))
    crumbs(R, ['#a87f5a', '#85623f', '#bc9670', '#7a5a3c'], 220, (1.2, 2.6), 0.45)
    pebbles(R, 26, ['#b7aa98', '#9c9182', '#c9bfb0', '#8a8072', '#d3c2a2'], (1.4, 3.2))


def red_earth(R):
    """Red garden earth like the old city's own ground, dug over and crumbly, orange-red with darker clods."""
    drifts(R, ['#9a4f30', '#8a4429', '#a85a38', '#7c3c24'], 28, 44, 0.4)
    grit(R, ['#5a2a18', '#4a2214'], 900, (0.9, 1.6), (0.45, 0.85))
    grit(R, ['#c98260', '#d49470'], 500, (0.8, 1.4), (0.4, 0.8))
    crumbs(R, ['#a85a38', '#7e4026', '#bf6c46', '#6a321d'], 300, (1.4, 3.4), 0.55)
    pebbles(R, 8, ['#c9b49a', '#a8977f'])


# the height map's ground level (the furrow floor, the soil under a mulch, the gap between plates)
HEIGHT_STYLES = {'farm-soil': '#383838', 'seedling-rows': '#383838', 'straw-mulch': '#2a2a2a', 'woodchip-mulch': '#2a2a2a', 'cracked-earth': '#0c0c0c'}

STYLES = {
    'farm-soil': ('#6b4a32', tilled_rows),  # the start style (#915's default soil id): tilled rows
    'seedling-rows': ('#5c4029', seedling_rows),
    'raked-soil': ('#7a553a', raked_soil),
    'dark-compost': ('#30231a', dark_compost),
    'straw-mulch': ('#4f3624', straw_mulch),
    'woodchip-mulch': ('#3e2b1d', woodchip_mulch),
    'cracked-earth': ('#4a3424', cracked_earth),
    'wet-loam': ('#35261c', wet_loam),
    'leaf-mould': ('#34261b', leaf_mould),
    'sandy-loam': ('#94714f', sandy_loam),
    'red-earth': ('#8e4a2d', red_earth),
}

if __name__ == '__main__':
    if sys.argv[1] == '--background':  # the bundle's background colour, for the shell script
        print(STYLES[sys.argv[2]][0])
        sys.exit(0)
    if sys.argv[1] == '--list':
        print(' '.join(STYLES))
        sys.exit(0)
    if sys.argv[1] == '--height-background':
        print(HEIGHT_STYLES[sys.argv[2]])
        sys.exit(0)
    if sys.argv[1] == '--height-list':
        print(' '.join(HEIGHT_STYLES))
        sys.exit(0)
    if sys.argv[1] == '--height':
        HEIGHT = True
        sys.argv.pop(1)
    name, look = sys.argv[1], int(sys.argv[2])
    LAYOUT.seed(zlib.crc32(name.encode()))
    STYLES[name][1](random.Random(zlib.crc32(name.encode()) + 7919 * look))
    for op in out:
        print(json.dumps(op))
