"""#917: paints the sand and gravel ground styles with klad brush strokes and fills (JSON lines for `klad apply`).

    python klad_sand_textures.py <style> <look> > ops.jsonl

Each style has five looks (0 to 4; five so that `variantAt` can always give a square a look none of its four
neighbours shows): the same ground, the same colours and the same density, but every stone,
shell and chip somewhere else, so the game can give each square its own look without the patch showing a grid.

The tile is S px square and drawn in the middle of a canvas three tiles wide (as the house tiles are, see
assets/raw/textures/house/paint.py): klad 0.2.0's --wrap drops the overhang of a dab across the edge, so every mark
that reaches past an edge is painted again a tile over, and `klad render --region S,S,S,S` cuts out the middle.
Light falls from the upper left, as on the game's other painted ground.
"""
import json
import math
import random
import sys
import zlib

S = 256
O = S
out = []
# Height mode (`--height`): the same look painted as a greyscale height map for the normal map (owner, 30 Nov: a
# subtle bump on the styles with clear relief). The style draws exactly as in colour, with the same random numbers,
# so every stone lands in the same place; only marks given a height `h` (0 low … 1 high) are painted, in grey, and
# the rest (the colour's light and speckle) are left out.
HEIGHT = False
HEIGHT_BG = '#1f1f1f'  # the bed between the stones: low
HEIGHT_STYLES = ('pea-gravel', 'crushed-granite', 'river-pebbles', 'bark-chips', 'shingle', 'red-scoria', 'white-quartz')


def _height_colour(color, h):
    """In height mode, a mark's colour becomes the grey of its height, keeping the colour's alpha."""
    if not HEIGHT:
        return color
    if h is None:
        return None
    g = f'{max(0, min(255, int(h * 255))):02x}'
    return '#' + g * 3 + (color[7:9] if len(color) == 9 else '')


# ───────────── wrapped marks ─────────────

def _copies(xs, ys, m):
    """The offsets (a tile over, or none) at which a mark lands inside the painted area: the tile, and half a tile
    past its right and bottom edges, which the seam check renders (klad_tile_check.py compares the tile with the
    drawing rendered half a tile over, so that has to hold every mark too)."""
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if min(xs) + ox - m > S * 1.5 or max(xs) + ox + m < 0 or min(ys) + oy - m > S * 1.5 or max(ys) + oy + m < 0:
                continue
            yield ox, oy


def stroke(brush, size, color, pts, opacity=1.0, pressure=None, h=None):
    """A brush stroke, with a copy a tile over wherever it reaches past an edge."""
    color = _height_colour(color, h)
    if color is None:
        return
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, size / 2 + 2):
        d = 'M ' + ' L '.join(f'{x + ox + O:.1f} {y + oy + O:.1f}' for x, y in pts)
        op = {'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': round(size, 2), 'color': color, 'path': d, 'opacity': round(opacity, 3)}
        if pressure:
            op['pressure'] = pressure
        out.append(op)


def fill(color, pts, h=None):
    """A filled polygon, wrapped like a stroke. Kept to shapes a few px across: a fill that covers no pixel aborts
    the whole apply."""
    color = _height_colour(color, h)
    if color is None:
        return
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, 0):
        out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round(x + ox + O, 1), round(y + oy + O, 1)] for x, y in pts], 'color': color})


def hexa(c, a):
    """A colour with an alpha, 0…1."""
    return c + f'{max(0, min(255, int(a * 255))):02x}'


def shade(c, k):
    """A colour made lighter (k > 0, towards white) or darker (k < 0, towards black)."""
    r, g, b = int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)
    if k >= 0:
        r, g, b = r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k
    else:
        r, g, b = r * (1 + k), g * (1 + k), b * (1 + k)
    return f'#{int(r):02x}{int(g):02x}{int(b):02x}'


# ───────────── shapes ─────────────

def outline(cx, cy, r, R, sq=1.0, rot=0.0, n=10, wob=0.15, sharp=0.0):
    """An irregular closed outline round (cx, cy): `sq` flattens it, `wob` roughens it, `sharp` pulls it towards a
    few hard corners (crushed stone)."""
    pts = []
    if sharp:  # a broken chip: fewer corners, set unevenly round it
        n = max(4, int(n - sharp * 3))
    for i in range(n):
        a = 6.283 * (i + (R.uniform(-0.3, 0.3) * sharp)) / n
        k = 1 + R.uniform(-wob, wob)
        x, y = math.cos(a) * r * k, math.sin(a) * r * k * sq
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return pts


def stone(cx, cy, r, body, R, sq=1.0, rot=0.0, wob=0.15, sharp=0.0, gloss=0.5, shadow=0.45, n=10):
    """One stone: its shadow on the ground below right, the body, a darker lower right side, a lit upper left."""
    pts = outline(cx, cy, r, R, sq, rot, n, wob, sharp)
    fill(hexa('#1e140c', shadow), [(x + r * 0.22 + 0.8, y + r * 0.28 + 0.8) for x, y in pts])
    fill(body, pts, h=0.5)
    if r >= 3:
        lo = [(cx + (x - cx) * 0.78 + r * 0.16, cy + (y - cy) * 0.78 + r * 0.2) for x, y in pts]
        fill(hexa(shade(body, -0.42), 0.8), lo)
        # the body again, smaller and nudged up left, so the shade stays a crescent on the lower right
        hi = [(cx + (x - cx) * 0.74 - r * 0.08, cy + (y - cy) * 0.74 - r * 0.1) for x, y in pts]
        fill(body, hi)
        if HEIGHT:  # a dome: higher towards the middle, flatter for a flat stone
            fill(body, [(cx + (x - cx) * 0.62, cy + (y - cy) * 0.62) for x, y in pts], h=0.5 + 0.22 * sq)
    if HEIGHT:
        stroke('soft', r * 1.1, '#ffffff', [(cx - 0.3, cy), (cx + 0.3, cy)], 0.7, h=0.6 + 0.35 * sq)
    # the lit face
    hx, hy = cx - r * 0.3, cy - r * 0.32 * sq
    stroke('soft', max(1.8, r * 1.0), shade(body, 0.5), [(hx, hy), (hx + r * 0.3, hy - r * 0.05)], 0.6 + gloss * 0.4)
    stroke('marker', max(1.2, r * 0.55), shade(body, 0.22), [(hx - r * 0.05, hy + r * 0.05), (hx + r * 0.3, hy)], 0.55)
    if gloss > 0.4 and r >= 3:
        stroke('pencil', max(0.8, r * 0.18), shade(body, 0.7), [(hx - r * 0.1, hy + r * 0.05), (hx + r * 0.2, hy - r * 0.08)], 0.7)


def drifts(R, tones, n, size, opacity):
    """Broad soft patches of lighter and darker ground."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        a, l = R.uniform(0, 6.283), R.uniform(size * 0.5, size * 1.4)
        stroke('soft', R.uniform(size * 0.7, size * 1.3), R.choice(tones), [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], min(1.0, opacity * 2.2))


def grain(R, tones, n, size=(6, 12), opacity=(0.35, 0.6)):
    """A painted grain over the whole tile: short dry-brush dabs in near tones, every way, as sand is painted."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        a, l = R.uniform(0, 6.283), R.uniform(3, 9)
        stroke(R.choice(['dry-brush', 'flat-bristle', 'sponge']), R.uniform(*size), R.choice(tones), [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], R.uniform(*opacity))


def grit(R, colours, n, size=(0.8, 1.6), opacity=(0.5, 0.95)):
    """Grains: tiny dabs scattered all over."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('marker', R.uniform(*size) * 1.25, R.choice(colours), [(x, y), (x + R.uniform(0.3, 1.0), y + R.uniform(-0.4, 0.4))], min(1.0, R.uniform(*opacity) * 1.2))


def packed(R, spacing, jitter):
    """Positions for stones packed over the whole tile: a jittered grid that wraps, sorted top to bottom so lower
    stones lie over the ones above them."""
    k = int(S // spacing)
    step = S / k
    # each stone anywhere in its own cell, and a few cells holding two or none, so no rows or columns show
    pts = []
    for i in range(k):
        for j in range(k):
            for _ in range(R.choice((0, 1, 1, 1, 1, 1, 1, 2))):
                pts.append(((i + 0.5 + R.uniform(-jitter, jitter)) * step, (j + 0.5 + R.uniform(-jitter, jitter)) * step))
    pts = [(x % S, y % S) for x, y in pts]
    pts.sort(key=lambda p: p[1])
    return pts


# ───────────── the styles ─────────────

def golden_sand(R):
    """Fine golden sand, raked smooth: warm soft drifts, a fine grain of light and dark specks, a few tiny pebbles
    and the odd dimple."""
    drifts(R, ['#e6c98d', '#cfab6b', '#ddbd7e', '#e9d29e'], 26, 46, 0.32)
    drifts(R, ['#d4b073', '#e2c58a'], 40, 16, 0.25)
    grain(R, ['#d0ab6c', '#e8cf98', '#c79f5f', '#f0dcaa'], 700)
    grit(R, ['#b38c52', '#a07a45', '#c49e62'], 1500, (0.7, 1.3), (0.35, 0.75))
    grit(R, ['#f4e3b8', '#fbefcf'], 1100, (0.7, 1.3), (0.4, 0.85))
    for _ in range(9):  # dimples: a footstep's dent, softened by the wind
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('soft', R.uniform(9, 14), '#b8945a', [(x, y + 1.5), (x + 4, y + 2)], 0.22)
        stroke('soft', R.uniform(7, 11), '#f2dfae', [(x - 1, y - 2), (x + 3, y - 2)], 0.3)
    for _ in range(14):
        stone(R.uniform(0, S), R.uniform(0, S), R.uniform(2.4, 3.8), R.choice(['#c9b49a', '#a99580', '#e3d6c0', '#b98f66']), R, R.uniform(0.6, 0.9), R.uniform(0, 3), shadow=0.3)


def shell_sand(R):
    """Pale beach sand with broken shells: scallop fans, curls of whelk, pink and white bits, a pebble or two."""
    drifts(R, ['#ecdcb4', '#dcc79a', '#e6d3a8', '#f2e6c6'], 26, 46, 0.32)
    grain(R, ['#dcc597', '#f3e7c8', '#d2ba8a', '#fbf2dc'], 700)
    grit(R, ['#b9a275', '#a89068', '#c8b386'], 1300, (0.7, 1.3), (0.35, 0.7))
    grit(R, ['#fbf3dd', '#fff9ea'], 1100, (0.7, 1.4), (0.45, 0.9))
    things = []
    for _ in range(12):
        things.append(('fan', R.uniform(0, S), R.uniform(0, S)))
    for _ in range(9):
        things.append(('curl', R.uniform(0, S), R.uniform(0, S)))
    for _ in range(40):
        things.append(('bit', R.uniform(0, S), R.uniform(0, S)))
    for _ in range(6):
        things.append(('pebble', R.uniform(0, S), R.uniform(0, S)))
    things.sort(key=lambda t: t[2])
    for kind, x, y in things:
        if kind == 'fan':  # a scallop: a fan with ridges running out from the hinge
            r, a = R.uniform(8, 12), R.uniform(0, 6.283)
            col = R.choice(['#fbf4ea', '#f6e4d8', '#f1d7c7', '#fdf8f0', '#e9cdb6'])
            hx, hy = x - math.cos(a) * r * 0.5, y - math.sin(a) * r * 0.5
            rim = [(hx + math.cos(a + t) * r * (1 + 0.06 * math.cos(9 * t)), hy + math.sin(a + t) * r * (1 + 0.06 * math.cos(9 * t))) for t in [k / 10 - 0.8 for k in range(17)]]
            fill(hexa('#4a3218', 0.32), [(hx + 1.2, hy + 1.5)] + [(px + 1.2, py + 1.5) for px, py in rim])
            fill(col, [(hx, hy)] + rim)
            for k in range(1, 10):
                t = k / 10 * 1.6 - 0.8
                stroke('marker', 1.0, shade(col, -0.22), [(hx, hy), (hx + math.cos(a + t) * r * 0.95, hy + math.sin(a + t) * r * 0.95)], 0.6)
            stroke('soft', r * 0.7, '#ffffff', [(hx + math.cos(a - 0.3) * r * 0.5, hy + math.sin(a - 0.3) * r * 0.5)] * 2, 0.4)
        elif kind == 'curl':  # a worn whelk: a cream blob with its spiral drawn in
            r = R.uniform(6, 8.5)
            col = R.choice(['#f3e6d2', '#e8d6bc', '#f8efe2'])
            stone(x, y, r, col, R, R.uniform(0.6, 0.8), R.uniform(0, 3), wob=0.1, gloss=0.7, shadow=0.35)
            a0 = R.uniform(0, 6.283)
            stroke('marker', 1.2, '#a88b6a', [(x + math.cos(a0 + t / 3) * r * (0.75 - t / 30), y + math.sin(a0 + t / 3) * r * 0.65 * (0.75 - t / 30)) for t in range(0, 20)], 0.75)
        elif kind == 'bit':  # a broken bit of shell
            r = R.uniform(2.4, 4.2)
            col = R.choice(['#ffffff', '#fbefe6', '#f2d3c4', '#e9c8b8', '#f7f0e2', '#cfd8e0'])
            pts = outline(x, y, r, R, R.uniform(0.5, 0.9), R.uniform(0, 3), 5, 0.3, 0.6)
            fill(hexa('#4a3218', 0.25), [(px + 0.8, py + 1.0) for px, py in pts])
            fill(col, pts)
        else:
            stone(x, y, R.uniform(2.5, 4), R.choice(['#b7a896', '#9d8f80', '#cdbfae']), R, R.uniform(0.6, 0.85), R.uniform(0, 3), shadow=0.35)


def gravel_bed(R, bed, gaps):
    """The ground between gravel: a darker bed with grit, so the gaps read as depth."""
    drifts(R, gaps, 30, 40, 0.4)
    grit(R, [shade(bed, -0.35), shade(bed, 0.25)], 700, (0.8, 1.6), (0.4, 0.8))


def park_gravel(R):
    """Park gravel, the plain path you start with: small buff and grey stones, part round and part broken, settled
    into pale sandy fines that show between them."""
    drifts(R, ['#b9ab90', '#c9bca2', '#ad9f84', '#d2c6ae'], 28, 40, 0.38)
    grit(R, ['#8f8270', '#9c8f7b', '#7f7362'], 900, (0.8, 1.5), (0.4, 0.8))
    grit(R, ['#e4dac6', '#efe7d6'], 700, (0.8, 1.5), (0.45, 0.85))
    tones = ['#d6ccb8', '#c4b8a2', '#b0a590', '#e2d9c8', '#a69c8c', '#c9b79a', '#9e978c']
    for x, y in packed(R, 9, 0.55):
        if R.random() < 0.18:  # fines show through here and there
            continue
        stone(x, y, R.uniform(4.0, 5.6), R.choice(tones), R, R.uniform(0.65, 0.95), R.uniform(0, 3.14), wob=0.16,
              sharp=0.5 if R.random() < 0.5 else 0.0, gloss=0.35, shadow=0.38, n=8)


def pea_gravel(R):
    """Pea gravel: small round pebbles packed close, buff, cream, grey and a little rust."""
    gravel_bed(R, '#7c705f', ['#6d6252', '#8a7d6a'])
    tones = ['#d8c8a8', '#c4b190', '#e6dac2', '#a8987e', '#b8a68a', '#c99f78', '#9d958a', '#efe5d0']
    for x, y in packed(R, 9, 0.55):
        stone(x, y, R.uniform(4.6, 6.0), R.choice(tones), R, R.uniform(0.72, 0.95), R.uniform(0, 3.14), wob=0.1, gloss=0.6, shadow=0.5)


def crushed_granite(R):
    """Crushed granite: sharp grey chips speckled pink and black, packed close."""
    gravel_bed(R, '#5f5a57', ['#55504d', '#6b6561'])
    tones = ['#a9a39f', '#bdb4ae', '#9a928f', '#c7bfb8', '#b3a39c', '#8e8885', '#c9b2a8']
    for x, y in packed(R, 8.5, 0.55):
        body = R.choice(tones)
        r = R.uniform(4.4, 6.2)
        stone(x, y, r, body, R, R.uniform(0.6, 0.95), R.uniform(0, 3.14), wob=0.18, sharp=1.0, gloss=0.25, shadow=0.55, n=8)
        for _ in range(2):  # the granite's speckle
            stroke('pencil', 0.8, R.choice(['#3a3433', '#e9c2b6', '#f4eee8', '#5b4a46']), [(x + R.uniform(-r, r) * 0.5, y + R.uniform(-r, r) * 0.5)] * 2, 0.8)


def river_pebbles(R):
    """River pebbles: big smooth stones, grey-blue, brown and cream, worn round, sitting in each other's gaps."""
    gravel_bed(R, '#4f4c45', ['#46433d', '#5a5750'])
    grit(R, ['#8e877b', '#a39b8d'], 500, (1.0, 2.2), (0.6, 0.9))
    tones = ['#9aa3a6', '#8b8f8c', '#b8b0a2', '#a28d78', '#cfc6b6', '#7f8790', '#bba791', '#6f7470']
    for x, y in packed(R, 19, 0.45):
        stone(x, y, R.uniform(9.0, 12.0), R.choice(tones), R, R.uniform(0.62, 0.9), R.uniform(0, 3.14), wob=0.06, gloss=0.75, shadow=0.55, n=14)


def bark_chips(R):
    """Bark chips: long flat chips of red-brown bark lying every way, their grain and broken ends showing."""
    drifts(R, ['#3b2a1f', '#4b3627'], 30, 40, 0.45)
    grit(R, ['#2c1f17', '#6e5039'], 600, (0.8, 1.8), (0.5, 0.85))
    tones = ['#8a5a3c', '#7a4c31', '#9c6a48', '#6b4029', '#a8754f', '#5e3a26', '#b48461']
    for x, y in packed(R, 8, 0.6):
        l, w = R.uniform(13, 22), R.uniform(4.5, 7.5)
        a = R.uniform(0, 3.14)
        ca, sa = math.cos(a), math.sin(a)
        n = 6
        side1 = [(x + ca * l * (k / n - 0.5) - sa * w * (0.5 + R.uniform(-0.15, 0.15)), y + sa * l * (k / n - 0.5) + ca * w * (0.5 + R.uniform(-0.15, 0.15))) for k in range(n + 1)]
        side2 = [(x + ca * l * (k / n - 0.5) + sa * w * (0.5 + R.uniform(-0.15, 0.15)), y + sa * l * (k / n - 0.5) - ca * w * (0.5 + R.uniform(-0.15, 0.15))) for k in range(n, -1, -1)]
        pts = side1 + side2
        body = R.choice(tones)
        fill(hexa('#120a05', 0.55), [(px + 1.2, py + 1.6) for px, py in pts])
        fill(body, pts, h=0.62)
        # the grain along the chip, and a lit edge on its upper side
        for k in (-0.25, 0.1, 0.3):
            stroke('pencil', 0.8, shade(body, -0.35), [(x - ca * l * 0.42 - sa * w * k, y - sa * l * 0.42 + ca * w * k), (x + ca * l * 0.42 - sa * w * k, y + sa * l * 0.42 + ca * w * k)], 0.7, h=0.45)
        lit = side2 if (sa * -1 + ca * -1) < 0 else side1
        stroke('pencil', 1.0, shade(body, 0.4), lit[1:-1], 0.6)


def shingle(R):
    """Shingle: flat, oval beach stones in blue-greys and dove greys, lying flat and overlapping."""
    gravel_bed(R, '#6b6965', ['#5f5d59', '#77746f'])
    tones = ['#a7aaab', '#8f9496', '#b9b6b0', '#9c9a94', '#c8c4bc', '#7d8487', '#aeb4b6', '#d2cec6']
    for x, y in packed(R, 13, 0.55):
        stone(x, y, R.uniform(7.5, 10), R.choice(tones), R, R.uniform(0.5, 0.66), R.uniform(-1.3, 1.3), wob=0.07, gloss=0.55, shadow=0.45, n=12)
    for _ in range(25):  # a pale band round the odd stone
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('pencil', 0.9, '#efece6', [(x - 3, y), (x + 3, y + R.uniform(-1, 1))], 0.55)


def decomposed_granite(R):
    """Decomposed granite: fine, packed, tawny orange grit, firm underfoot, with a scatter of small chips."""
    drifts(R, ['#c99c66', '#b8884f', '#d6aa75', '#c3925a'], 26, 44, 0.35)
    drifts(R, ['#b07f49', '#d9b281'], 40, 15, 0.3)
    grain(R, ['#b8874f', '#d8ad78', '#a8763f', '#e3c08f'], 800, (5, 10), (0.4, 0.7))
    grit(R, ['#8e6236', '#7a5230', '#a1703f'], 1700, (0.8, 1.5), (0.45, 0.85))
    grit(R, ['#e9caa0', '#f1d9b5', '#d9b78c'], 1300, (0.8, 1.5), (0.45, 0.85))
    grit(R, ['#4d3a2c', '#f8efe2'], 260, (1.0, 1.6), (0.6, 0.9))
    for _ in range(40):
        stone(R.uniform(0, S), R.uniform(0, S), R.uniform(2.6, 3.8), R.choice(['#c59a74', '#a98466', '#dcc0a0', '#8f7360']), R, R.uniform(0.6, 0.9), R.uniform(0, 3), sharp=0.8, n=7, shadow=0.35, gloss=0.2)


def red_scoria(R):
    """Red scoria: light, porous lumps of red-brown lava rock, pocked all over with little holes."""
    gravel_bed(R, '#4a221a', ['#3f1d16', '#562a20'])
    tones = ['#a0412e', '#b5543b', '#8a3627', '#c1634a', '#7a2f22', '#9b4a36']
    for x, y in packed(R, 10.5, 0.55):
        r = R.uniform(5.5, 7.5)
        body = R.choice(tones)
        stone(x, y, r, body, R, R.uniform(0.7, 0.95), R.uniform(0, 3.14), wob=0.24, sharp=0.4, gloss=0.15, shadow=0.55, n=9)
        for _ in range(6):  # the pores
            px, py = x + R.uniform(-r, r) * 0.6, y + R.uniform(-r, r) * 0.55
            stroke('pencil', R.uniform(0.9, 1.4), shade(body, -0.55), [(px, py), (px + 0.4, py + 0.3)], 0.85, h=0.25)


def white_quartz(R):
    """White quartz gravel: milky white and cream chips with soft grey shade and a glint on their faces."""
    # a pale bed of white grit, so the patch reads white from afar rather than grey
    gravel_bed(R, '#c9c4ba', ['#bfbab0', '#d3cec5'])
    tones = ['#f7f5f0', '#eeebe4', '#fcfbf8', '#e5e1d8', '#f3eee5', '#ebe8e1', '#f6f1ea']
    for x, y in packed(R, 8.5, 0.55):
        r = R.uniform(5.0, 6.8)
        body = R.choice(tones)
        stone(x, y, r, body, R, R.uniform(0.62, 0.95), R.uniform(0, 3.14), wob=0.16, sharp=0.9, gloss=0.9, shadow=0.28, n=8)
        if R.random() < 0.3:
            stroke('pencil', 0.9, '#ffffff', [(x - r * 0.3, y - r * 0.4)] * 2, 1.0)


STYLES = {
    'park-gravel': ('#b5a78c', park_gravel),
    'golden-sand': ('#dcbd80', golden_sand),
    'shell-sand': ('#e9d8b0', shell_sand),
    'pea-gravel': ('#7c705f', pea_gravel),
    'crushed-granite': ('#5f5a57', crushed_granite),
    'river-pebbles': ('#4f4c45', river_pebbles),
    'bark-chips': ('#43301f', bark_chips),
    'shingle': ('#6b6965', shingle),
    'decomposed-granite': ('#c4955e', decomposed_granite),
    'red-scoria': ('#4a221a', red_scoria),
    'white-quartz': ('#c9c4ba', white_quartz),
}

if __name__ == '__main__':
    if sys.argv[1] == '--background':  # the bundle's background colour, for the shell script
        print(STYLES[sys.argv[2]][0])
        sys.exit(0)
    if sys.argv[1] == '--list':
        print(' '.join(STYLES))
        sys.exit(0)
    if sys.argv[1] == '--height-styles':
        print(' '.join(HEIGHT_STYLES))
        sys.exit(0)
    if sys.argv[1] == '--height-background':
        print(HEIGHT_BG)
        sys.exit(0)
    if sys.argv[1] == '--height':
        HEIGHT = True
        sys.argv.pop(1)
    name, look = sys.argv[1], int(sys.argv[2])
    STYLES[name][1](random.Random(zlib.crc32(name.encode()) + 7919 * look))
    for op in out:
        print(json.dumps(op))
