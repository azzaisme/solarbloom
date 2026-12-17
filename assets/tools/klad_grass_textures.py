"""#919: paints the grass styles with klad brush strokes and fills (JSON lines for `klad apply`).

    python klad_grass_textures.py <style> <look> > ops.jsonl

Each style has five looks (0 to 4): the same blades, clover, flowers and moss in the same places, in different
tones and wear: look 0 as painted, look 1 a little sun-dried and warmer, look 2 a little deeper and lusher, look 3 a
little cooler and bluer, look 4 a little fresher and brighter, each with its own soft patches. The ground renderer (#916, GroundSurface) blends the looks by position in the shader, so a lawn
drifts between them with no square showing; marks in the same places keep that blend from doubling them.

The tile is S px square and drawn in the middle of a canvas three tiles wide (as the house tiles and the other ground
styles are): klad 0.2.0's --wrap drops the overhang of a dab across the edge, so every mark that reaches past an edge
is painted again a tile over, and `klad render --region S,S,S,S` cuts out the middle. Light falls from the upper
left, as on the game's other painted ground.

Grass is painted in its living colours, a little lighter than the lawn's own green on average, because the game
lays the lawn's colour over it (its bloom stage, the gentle drift across the park, wilting): the painting gives the
blades, clover and flowers, the lawn gives the light and the season.
"""
import json
import math
import random
import sys
import zlib

S = 256
O = S
out = []
LOOK = 0
# per look: mix every colour towards a tone by an amount, then lighten (+) or darken (-) it
LOOK_TONE = {
    0: ('#000000', 0.0, 0.0),
    1: ('#c9bd6a', 0.14, 0.03),
    2: ('#2f6b3c', 0.10, -0.06),
    3: ('#4f7f6c', 0.12, -0.02),
    4: ('#a6c95c', 0.12, 0.04),
}
# per look: its own wear, a few broad soft patches lighter or darker
LOOK_DRIFTS = {
    1: ['#d8cf86', '#3f7a3a', '#9cc06a'],
    2: ['#2c5a2a', '#6fa457', '#4a8240'],
    3: ['#3d6b55', '#7aa77e', '#4f8060'],
    4: ['#b7d46e', '#5e9a42', '#cfe08a'],
}


# The height map (--height): the same marks in grey, a mark's lightness standing for its height (lit blade tips, clover
# leaves and moss cushions high, roots and the gaps between low), round a mid-grey ground. Only the styles in RELIEF
# get one; klad_height_to_normal.py turns it into the style's normal map.
HEIGHT = False
HEIGHT_GROUND = '#808080'
RELIEF = ['clover-lawn', 'mossy-lawn', 'striped-lawn']


def heighted(c):
    """A colour as a height: its lightness round the grass's own, stretched, in grey (an alpha suffix is kept)."""
    r, g, b = int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    v = max(0, min(255, int(128 + (lum - 130) * 1.4)))
    return f'#{v:02x}{v:02x}{v:02x}' + c[7:]


def toned(c):
    """A colour in this look's tone (an alpha suffix is kept); on the height map, its height."""
    if HEIGHT:
        return heighted(c)
    tone, k, l = LOOK_TONE[LOOK]
    if not k and not l:
        return c
    base = mix(c[:7], tone, k)
    return shade(base, l) + c[7:]


# ───────────── wrapped marks ─────────────

# The tile is cut out at [0, S] and the seam check cuts the half-over square at [S/2, 3S/2], so every copy of a mark
# that reaches into [0, 3S/2] is painted. (Drawing only the copies over [0, S] left the half-over cut with marks
# missing past S, and the check passed anything.)
REACH = 1.5 * S


def _copies(xs, ys, m):
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if min(xs) + ox - m > REACH or max(xs) + ox + m < 0 or min(ys) + oy - m > REACH or max(ys) + oy + m < 0:
                continue
            yield ox, oy


def stroke(brush, size, color, pts, opacity=1.0):
    """A brush stroke, with a copy a tile over wherever it reaches past an edge."""
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, size / 2 + 2):
        d = 'M ' + ' L '.join(f'{x + ox + O:.1f} {y + oy + O:.1f}' for x, y in pts)
        out.append({'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': round(size, 2), 'color': toned(color), 'path': d, 'opacity': round(opacity, 3)})


def _dot(x, y):
    """A dab's path: klad draws nothing for a stroke that doesn't move, so a dot is a stroke half a pixel long."""
    return [(x, y), (x + 0.6, y + 0.35)]


def fill(color, pts):
    """A filled polygon, wrapped like a stroke. Kept to shapes a few px across: a fill that covers no pixel aborts
    the whole apply."""
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox, oy in _copies(xs, ys, 0):
        out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round(x + ox + O, 1), round(y + oy + O, 1)] for x, y in pts], 'color': toned(color)})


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


def mix(a, b, k):
    ra, ga, ba = int(a[1:3], 16), int(a[3:5], 16), int(a[5:7], 16)
    rb, gb, bb = int(b[1:3], 16), int(b[3:5], 16), int(b[5:7], 16)
    return f'#{int(ra + (rb - ra) * k):02x}{int(ga + (gb - ga) * k):02x}{int(ba + (bb - ba) * k):02x}'


# ───────────── marks ─────────────

def drifts(R, tones, n, size, opacity):
    """Broad soft patches of lighter and darker grass (colour only: no relief)."""
    if HEIGHT:
        return
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        a, l = R.uniform(0, 6.283), R.uniform(size * 0.5, size * 1.4)
        stroke('soft', R.uniform(size * 0.7, size * 1.3), R.choice(tones), [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], opacity)


def blades(R, n, length, tones, tips, width=(0.8, 1.3), lean=None, curl=0.35, opacity=(0.65, 0.95)):
    """Grass blades seen from above and a little to the side: short curved strokes from a dark root to a lit tip.
    `lean` (radians) makes them lie one way (mown or windswept grass); None scatters them every way."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        l = R.uniform(*length)
        a = (lean + R.uniform(-0.5, 0.5)) if lean is not None else R.uniform(0, 6.283)
        # blades stand up: seen from the camera's side they read as leaning up the picture
        a = a * 0.6 + (-1.571) * 0.4 if lean is None else a
        c = R.uniform(-curl, curl)
        pts = [(x + math.cos(a + c * k) * l * k, y + math.sin(a + c * k) * l * k) for k in (0, 0.35, 0.7, 1.0)]
        col = R.choice(tones)
        # klad's pencil reads far lighter than its opacity: blades go on wide and at full strength, in two passes
        w = R.uniform(*width) * 1.7
        stroke('pencil', w, shade(col, -0.45), pts[:3], 1.0)
        stroke('pencil', w * 0.85, col, pts[1:3], R.uniform(*opacity))
        stroke('pencil', w * 0.7, R.choice(tips), pts[2:], 1.0)


def grit(R, colours, n, size=(0.8, 1.6), opacity=(0.5, 0.95)):
    """Tiny dabs scattered all over (soil showing through, dew, seeds)."""
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('pencil', R.uniform(*size), R.choice(colours), [(x, y), (x + R.uniform(0.3, 1.2), y + R.uniform(-0.4, 0.4))], R.uniform(*opacity))


def blob(cx, cy, r, R, sq=1.0, n=9, wob=0.2):
    pts = []
    for i in range(n):
        a = 6.283 * i / n
        k = 1 + R.uniform(-wob, wob)
        pts.append((cx + math.cos(a) * r * k, cy + math.sin(a) * r * k * sq))
    return pts


def clover_leaf(R, x, y, r, col):
    """A clover: three round leaflets round a centre, each with its pale chevron, a shadow under them."""
    a0 = R.uniform(0, 6.283)
    for k in range(3):
        a = a0 + k * 2.094
        lx, ly = x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62
        pts = blob(lx, ly, r * 0.55, R, 0.9, 8, 0.08)
        fill(hexa('#0e2208', 0.4), [(px + 0.7, py + 0.9) for px, py in pts])
        fill(col, pts)
        stroke('pencil', 0.8, shade(col, 0.45), [(lx - math.cos(a) * r * 0.1, ly - math.sin(a) * r * 0.1), (lx + math.cos(a + 0.6) * r * 0.25, ly + math.sin(a + 0.6) * r * 0.25)], 0.55)
        stroke('pencil', 0.8, shade(col, -0.3), [(x, y), (lx, ly)], 0.5)


def flower(R, x, y, r, petals, centre, n=5):
    """A small flower from above: petals round a centre, a soft shadow below right."""
    stroke('soft', r * 2.6, '#0e1c08', _dot(x + r * 0.35, y + r * 0.45), 0.3)
    a0 = R.uniform(0, 6.283)
    for k in range(n):
        a = a0 + k * 6.283 / n
        px, py = x + math.cos(a) * r * 0.55, y + math.sin(a) * r * 0.55
        fill(petals, blob(px, py, r * 0.48, R, 0.85, 7, 0.1))
    stroke('pencil', max(0.9, r * 0.55), centre, [(x, y), (x + 0.3, y + 0.2)], 1.0)


def moss_cushion(R, x, y, r, col):
    """A moss cushion: a soft dome of tiny dabs, lit on its upper left."""
    pts = blob(x, y, r, R, R.uniform(0.7, 0.95), 11, 0.18)
    fill(hexa('#0b1a06', 0.45), [(px + r * 0.15 + 0.6, py + r * 0.2 + 0.6) for px, py in pts])
    fill(col, pts)
    for _ in range(int(r * r * 0.9)):
        a, d = R.uniform(0, 6.283), R.uniform(0, r * 0.9)
        px, py = x + math.cos(a) * d, y + math.sin(a) * d * 0.85
        lit = (px - x) + (py - y) < 0
        # a dab is a short stroke: klad draws nothing for a stroke that doesn't move
        stroke('pencil', R.uniform(1.3, 1.9), shade(col, 0.35 if lit else -0.3), [(px, py), (px + 0.9, py + 0.5)], 1.0)


# ───────────── the styles ─────────────

LAWN = ['#6fa257', '#79ab5f', '#689b51', '#82b366', '#5f9449']
TIPS = ['#a8cf7f', '#b5d68a', '#9cc674', '#c2dc95']


def short_lawn(R):
    """Lawn (the park's own, the start style): fine, even, freshly cut grass, light and dark drifts and a dense fine blade."""
    drifts(R, ['#5f9449', '#84b566', '#578c43', '#8cba6c'], 30, 40, 0.5)
    blades(R, 2300, (3.0, 5.0), LAWN, TIPS, (0.8, 1.1))
    grit(R, ['#3f6b2f', '#4a7a36'], 500, (0.8, 1.2), (0.4, 0.7))


def long_lawn(R):
    """Long lawn: grass left to grow, longer blades lying every which way, deeper shade between them."""
    drifts(R, ['#5a8e45', '#6b9f52', '#4f853e', '#77aa5a'], 30, 44, 0.4)
    grit(R, ['#2f5422', '#3a6229'], 700, (1.0, 1.6), (0.5, 0.8))
    blades(R, 1500, (6.0, 10.0), ['#679b4f', '#73a757', '#5e9247', '#80b261'], ['#a6cc7a', '#b8d488', '#c7d98f'], (0.9, 1.4), curl=0.5)


def clover(R):
    """Clover lawn: short grass thick with three-leaved clover and a few white clover heads."""
    short_lawn(R)
    things = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(95)]
    things.sort(key=lambda p: p[1])
    for x, y in things:
        clover_leaf(R, x, y, R.uniform(3.2, 4.6), R.choice(['#4f8a3c', '#5a9645', '#467f35', '#609c4a']))
    for _ in range(9):
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('soft', 7, '#0e1c08', _dot(x + 1.5, y + 2), 0.25)
        for k in range(14):
            a, d = R.uniform(0, 6.283), R.uniform(0, 2.8)
            stroke('pencil', 1.7, R.choice(['#f6f3ea', '#ffffff', '#efe3e6']), _dot(x + math.cos(a) * d, y + math.sin(a) * d), 0.95)


def mossy(R):
    """Mossy lawn: thin grass in damp shade with cushions of bright moss pushing through."""
    drifts(R, ['#5c8a42', '#4f7d39', '#6b9a4a', '#7a9a45'], 30, 40, 0.4)
    blades(R, 1100, (3.0, 5.5), ['#5f9047', '#6a9a4f', '#577f40'], ['#93bd6c', '#a2c477'], (0.8, 1.1))
    cushions = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(34)]
    cushions.sort(key=lambda p: p[1])
    for x, y in cushions:
        moss_cushion(R, x, y, R.uniform(5, 11), R.choice(['#8aa846', '#7b9c3c', '#97b24f', '#6f8f37']))
    grit(R, ['#b5c96a', '#c8d47a'], 400, (0.8, 1.2), (0.5, 0.8))


def meadow(R):
    """Meadow: tall, loose grass going to seed, tawny seed heads among the green."""
    long_lawn(R)
    blades(R, 500, (9.0, 14.0), ['#7ea55a', '#8aab5c', '#93a95e'], ['#d5c78a', '#cdbb79', '#e0d39c'], (0.9, 1.3), curl=0.6)
    for _ in range(70):  # seed heads: a little run of pale dabs at a stem's end
        x, y = R.uniform(0, S), R.uniform(0, S)
        a = R.uniform(-2.4, -0.7)
        for k in range(4):
            stroke('pencil', 1.6, R.choice(['#e2d199', '#d4bf7c', '#ebdeaf']), _dot(x + math.cos(a) * k * 1.4, y + math.sin(a) * k * 1.4), 0.9)


FLOWERS = [('#f4f1e8', '#e8c24a'), ('#f2c9d6', '#c9667e'), ('#f3d35a', '#c38f2a'), ('#b9a1e0', '#6e4f9e'), ('#ef8f7c', '#b2453a'), ('#ffffff', '#f0c840')]


def wildflower(R):
    """Wildflower meadow: long grass bright with small flowers, white, pink, yellow, violet and coral."""
    long_lawn(R)
    spots = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(85)]
    spots.sort(key=lambda p: p[1])
    for x, y in spots:
        petals, centre = R.choice(FLOWERS)
        flower(R, x, y, R.uniform(2.2, 3.6), petals, centre, R.choice([5, 5, 6, 4]))


def striped(R):
    """Striped mown lawn: short grass mown in broad stripes, the blades of each stripe lying the other way, so one
    stripe catches the light and the next is in shade. Two stripes to a tile, so they run on across squares."""
    half = S / 2
    for k in range(2):
        y0 = k * half
        # the stripe's tone as one fill the width of the tile (long strokes doubled up where their ends met)
        fill(['#86b86a', '#5f944a'][k], [(0, y0), (S, y0), (S, y0 + half), (0, y0 + half)])
    for k in range(2):
        y0 = k * half
        lit = k == 0
        lean = -0.35 if lit else 3.14 + 0.35
        for _ in range(1100):
            x, y = R.uniform(0, S), y0 + R.uniform(2, half - 2)
            l = R.uniform(3, 5)
            a = lean + R.uniform(-0.4, 0.4)
            col = R.choice(['#8dbd70', '#9ac57a', '#82b366'] if lit else ['#5a8f45', '#63984c', '#52873f'])
            tip = R.choice(['#b9d991', '#c4df9c'] if lit else ['#76a65a', '#81ad62'])
            stroke('pencil', 1.8, shade(col, -0.3), [(x, y), (x + math.cos(a) * l * 0.6, y + math.sin(a) * l * 0.6)], 1.0)
            stroke('pencil', 1.4, tip, [(x + math.cos(a) * l * 0.5, y + math.sin(a) * l * 0.5), (x + math.cos(a) * l, y + math.sin(a) * l)], 1.0)


def woodland(R):
    """Shady woodland grass: soft, blue-green grass under trees, fallen leaves and the odd fern sprig."""
    drifts(R, ['#4b7a45', '#3f6c3c', '#55834b', '#5d7c4a'], 30, 44, 0.45)
    blades(R, 1500, (4.0, 7.5), ['#4f8048', '#5a8a50', '#477542', '#628e55'], ['#86ae7a', '#93b784', '#7ea371'], (0.8, 1.2), curl=0.5)
    for _ in range(40):  # fallen leaves: a little oval with its midrib
        x, y = R.uniform(0, S), R.uniform(0, S)
        a = R.uniform(0, 6.283)
        col = R.choice(['#a7743f', '#8f5f33', '#b88a4c', '#7d6a3a', '#c09a55'])
        pts = [(x + math.cos(a) * 4.5 * math.cos(t) - math.sin(a) * 2.2 * math.sin(t), y + math.sin(a) * 4.5 * math.cos(t) + math.cos(a) * 2.2 * math.sin(t)) for t in [k * 0.785 for k in range(8)]]
        fill(hexa('#0e1a0a', 0.4), [(px + 0.8, py + 1.0) for px, py in pts])
        fill(col, pts)
        stroke('pencil', 0.8, shade(col, -0.35), [(x - math.cos(a) * 4, y - math.sin(a) * 4), (x + math.cos(a) * 4, y + math.sin(a) * 4)], 0.7)
    for _ in range(7):  # fern sprigs: a stem with paired leaflets
        x, y = R.uniform(0, S), R.uniform(0, S)
        a = R.uniform(-2.6, -0.5)
        col = R.choice(['#5f9a4a', '#6aa453'])
        stroke('pencil', 1.1, shade(col, -0.3), [(x, y), (x + math.cos(a) * 16, y + math.sin(a) * 16)], 0.9)
        for k in range(1, 7):
            px, py = x + math.cos(a) * k * 2.4, y + math.sin(a) * k * 2.4
            l = 5 - k * 0.5
            for side in (-1, 1):
                b = a + side * 1.2
                stroke('pencil', 1.4, col, [(px, py), (px + math.cos(b) * l, py + math.sin(b) * l)], 0.9)


def daisy(R):
    """Daisy lawn: short grass spangled with daisies, white petals and yellow eyes, some closed pink-tipped."""
    short_lawn(R)
    spots = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(60)]
    spots.sort(key=lambda p: p[1])
    for x, y in spots:
        if R.random() < 0.2:
            stroke('soft', 4, '#0e1c08', _dot(x + 0.8, y + 1), 0.3)
            stroke('pencil', 2.0, '#f1d6dc', [(x, y), (x + 0.6, y - 0.4)], 0.95)
            stroke('pencil', 1.5, '#c9667e', _dot(x + 0.4, y - 0.6), 0.9)
            continue
        # petals as filled shapes: klad's thin pencil strokes read far too faint for a daisy
        flower(R, x, y, R.uniform(3.2, 4.4), R.choice(['#fbf8f0', '#f6f1e6', '#ffffff']), '#f0c23c', n=9)


def thyme(R):
    """Creeping thyme lawn: a low mat of tiny grey-green leaves between the grass, dotted with mauve flowers."""
    drifts(R, ['#68955a', '#5d8a52', '#73a061'], 26, 40, 0.35)
    blades(R, 900, (3.0, 5.0), LAWN, TIPS, (0.8, 1.1))
    mats = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(26)]
    mats.sort(key=lambda p: p[1])
    for x, y in mats:
        r = R.uniform(8, 15)
        fill(hexa('#1a2a0c', 0.2), [(px + 1, py + 1.3) for px, py in blob(x, y, r, R, 0.8, 12, 0.25)])
        fill('#76924f', blob(x, y, r, R, 0.8, 12, 0.25))
        for _ in range(int(r * r * 0.7)):
            a, d = R.uniform(0, 6.283), R.uniform(0, r * 0.95)
            px, py = x + math.cos(a) * d, y + math.sin(a) * d * 0.8
            stroke('pencil', 1.5, R.choice(['#86a062', '#94ad6c', '#64803f', '#a3b878']), [(px, py), (px + 1.0, py + 0.6)], 1.0)
        for _ in range(int(r * 1.8)):
            a, d = R.uniform(0, 6.283), R.uniform(0, r * 0.85)
            px, py = x + math.cos(a) * d, y + math.sin(a) * d * 0.8
            # tiny filled flowers: thin strokes read far too faint
            fill(R.choice(['#b77fc0', '#c896cf', '#a36bb0', '#d6a8dc']), blob(px, py, R.uniform(1.3, 1.9), R, 0.9, 6, 0.1))


def marram(R, x, y, r):
    """A tuft of marram grass from above and a little to the side: stiff grey-green blades fanning up and out from
    one root, darkest in the middle where they crowd, straw at the tips, a cool shadow on the sand below right."""
    fill(hexa('#6e5a3a', 0.22), [(px + r * 0.12 + 0.6, py + r * 0.15 + 0.8) for px, py in blob(x, y, r * 0.42, R, 0.7, 9, 0.2)])
    n = int(14 + r * 2.2)
    for k in range(n):
        # fanning upward (the camera looks north and down): most blades lean up the picture
        a = -1.571 + R.uniform(-1.25, 1.25)
        l = r * R.uniform(0.7, 1.25)
        c = R.uniform(-0.25, 0.25)
        pts = [(x + math.cos(a + c * t) * l * t, y + math.sin(a + c * t) * l * t * 0.9) for t in (0, 0.4, 0.75, 1.0)]
        col = R.choice(['#7f9a6a', '#8ca576', '#73905f', '#97ad7e', '#a0b283'])
        stroke('pencil', 3.0, shade(col, -0.4), pts[:2], 1.0)
        stroke('pencil', 2.5, col, pts[1:3], 0.95)
        stroke('pencil', 1.9, R.choice(['#d8cf9c', '#cfc28a', '#e4dcb0', '#b9c08c']), pts[2:], 1.0)


def thrift(R, x, y, r):
    """A sea pink (thrift) cushion: a low dome of fine dark leaves with pink pompoms on short stalks."""
    pts = blob(x, y, r, R, 0.8, 10, 0.18)
    fill(hexa('#4a3a24', 0.3), [(px + r * 0.2 + 0.6, py + r * 0.25 + 0.8) for px, py in pts])
    fill('#5f7d4a', pts)
    for _ in range(int(r * r * 0.8)):
        a, d = R.uniform(0, 6.283), R.uniform(0, r * 0.9)
        px, py = x + math.cos(a) * d, y + math.sin(a) * d * 0.8
        lit = (px - x) + (py - y) < 0
        stroke('pencil', 1.4, shade('#6f8f55', 0.3 if lit else -0.25), [(px, py), (px + 0.8, py - 0.5)], 1.0)
    for _ in range(max(2, int(r * 0.6))):
        a, d = R.uniform(0, 6.283), R.uniform(0, r * 0.6)
        px, py = x + math.cos(a) * d, y + math.sin(a) * d * 0.8 - 1.2
        fill(R.choice(['#e79bb4', '#f0b3c6', '#d9809f', '#f5c8d4']), blob(px, py, R.uniform(1.6, 2.4), R, 0.9, 7, 0.12))
        stroke('pencil', 0.9, '#fbe3ea', _dot(px - 0.5, py - 0.6), 0.9)


def dune(R):
    """Dune grass (Saltwind's ground along the boardwalk, restored): pale shell sand held by marram tufts, with sea
    pink cushions between them. Sand shows between the tufts, so it sits in the beach beside it, but most of the
    square is green, so the restored ground reads as grown over."""
    drifts(R, ['#d8c59a', '#e3d3ac', '#cdb98c', '#e8dcbc'], 26, 44, 0.45)
    grit(R, ['#b9a37a', '#f1e7cf', '#a8946c', '#e9dcc0'], 900, (0.8, 1.5), (0.5, 0.9))
    for _ in range(14):  # wind ripples in the sand
        x, y = R.uniform(0, S), R.uniform(0, S)
        l = R.uniform(14, 30)
        stroke('soft', 2.2, '#c3ae84', [(x, y), (x + l * 0.5, y - 1.5), (x + l, y)], 0.35)
    for _ in range(22):  # where the grass has taken, the sand greys and greens between the tufts
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke('soft', R.uniform(30, 52), R.choice(['#9aa36e', '#8b9a64', '#a7ab78']), _dot(x, y), 0.45)
    things = [(R.uniform(0, S), R.uniform(0, S), R.random() < 0.85) for _ in range(120)]
    things.sort(key=lambda p: p[1])
    for x, y, tuft in things:
        if tuft:
            marram(R, x, y, R.uniform(13, 22))
        else:
            thrift(R, x, y, R.uniform(6, 9))


STYLES = {
    'dune-grass': ('#d8c59a', dune),
    'park-lawn': ('#6a9e52', short_lawn),
    'long-lawn': ('#5a8e45', long_lawn),
    'clover-lawn': ('#6a9e52', clover),
    'mossy-lawn': ('#5c8a42', mossy),
    'meadow-grass': ('#5a8e45', meadow),
    'wildflower-meadow': ('#5a8e45', wildflower),
    'striped-lawn': ('#74a75b', striped),
    'woodland-grass': ('#4b7a45', woodland),
    'daisy-lawn': ('#6a9e52', daisy),
    'thyme-lawn': ('#68955a', thyme),
}

if __name__ == '__main__':
    if sys.argv[1] == '--background':  # the bundle's background colour in a look, for the shell script
        LOOK = int(sys.argv[3]) if len(sys.argv) > 3 else 0
        print(toned(STYLES[sys.argv[2]][0]))
        sys.exit(0)
    if sys.argv[1] == '--list':
        print(' '.join(STYLES))
        sys.exit(0)
    if sys.argv[1] == '--relief':  # the styles with a height map
        print(' '.join(RELIEF))
        sys.exit(0)
    if sys.argv[2] == '--height':  # the height map's ops (its background is HEIGHT_GROUND)
        name, LOOK, HEIGHT = sys.argv[1], 0, True
    else:
        name, LOOK = sys.argv[1], int(sys.argv[2])
    # one layout per style (the same seed for every look), so the renderer can blend looks without doubling marks
    STYLES[name][1](random.Random(zlib.crc32(name.encode())))
    if LOOK:
        # the look's own wear: a few broad soft patches, lighter or darker, seeded by the look
        W = random.Random(zlib.crc32(name.encode()) + 7919 * LOOK)
        drifts(W, LOOK_DRIFTS[LOOK], 14, 60, 0.16)
    for op in out:
        print(json.dumps(op))
