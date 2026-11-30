"""Paints the house's tiles with klad brush strokes (JSON lines for `klad apply`), into a 1024 x 1024 bundle made
without --wrap, the tile its middle (see stroke), rendered at half size. Light warm greys: the game tints
them with the palette colour of the piece they lie on. Usage: python paint.py <wood|weave|coir|cloth|tiles|linen> > ops.jsonl
(The Home's brick and hearth stone, the floors, the plaster and the grime are painted by assets/tools/klad_house_inside.py.)"""
import json, math, random, sys

S = 256  # the tile, in the drawing's own px (the PNG's)
O = S // 2  # where the tile starts on the canvas, in the same px
K = 2  # the canvas is painted at twice the size and rendered at half (see stroke)
out = []
# brushes whose dabs scatter by the stroke's own seed and the paper's grain: a copy a tile over never matches the
# original, so such a mark is first moved wholly inside the tile (its copies then all lie outside the tile the game uses)
SCATTER = {'sponge', 'chalk', 'dry-brush', 'flat-bristle', 'round-bristle'}
# a long scattering mark across an edge (a band or a grain line) is painted with the nearest brush whose copies match
EVEN = {'sponge': 'soft', 'chalk': 'pencil', 'dry-brush': 'pencil', 'flat-bristle': 'soft', 'round-bristle': 'soft'}


def _nudge(lo, hi):
    """How far to move a span [lo, hi] so it lies inside the tile."""
    if lo < 0:
        return min(-lo, max(0.0, S - hi))
    if hi > S:
        return -min(hi - S, max(0.0, lo))
    return 0.0


def _px(v, o):
    return round((v + o + O) * K, 1)


def stroke(brush, size, color, pts, opacity=1.0, pressure=None, wrap='xy'):
    """A stroke, and a copy of it a tile over wherever that copy lands on the canvas. The bundle doesn't wrap
    (klad 0.2.0's --wrap brings a path back across the edge but drops the part of a dab hanging over it), so the
    tile is made seamless here: each copy paints the overhang on the far side. Everything is drawn half a tile right
    and down (O) on a canvas two tiles wide, as klad 0.2.0 also mis-draws dabs centred at negative coordinates; the
    tile is the middle (klad render --region 256,256,512,512 --scale 0.5). The copies cover the whole canvas, not
    only the tile, so the render half a tile over (the seam check, klad_tile_check.py) has every mark.

    The canvas is painted at twice the size (K), so a copy lies 512 px from its original: klad's brushes take their
    grain from a paper fixed to the canvas, and at 256 px over a copy's grain didn't match its original's (the wood
    and the weave showed seams); at 512 it does, as the floors' tiles show.

    A scattering brush's mark that reaches past an edge is moved inside first if it is small (its grain would differ
    from its copy's), or, if long, painted with an even brush (EVEN) where it lies. `wrap`: the axes it is copied
    along; a band drawn right across the canvas, its wobble repeating every tile, is copied only across it ('y' for
    one across, 'x' for one down), as copies along it would overlap it and paint a stripe at the tile's edge."""
    m = size / 2 + 2
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    if brush in SCATTER and (min(xs) - m < 0 or max(xs) + m > S or min(ys) - m < 0 or max(ys) + m > S):
        if max(max(xs) - min(xs), max(ys) - min(ys)) + 2 * m < S / 8:
            # a small mark: moved inside the tile (a few moved to the edge don't show)
            sx, sy = _nudge(min(xs) - m, max(xs) + m), _nudge(min(ys) - m, max(ys) + m)
            pts = [(x + sx, y + sy) for x, y in pts]
            xs, ys = [x for x, _ in pts], [y for _, y in pts]
        else:
            # a long one (a grain line, a band): moved, many would end in a line along the edge, so it keeps its
            # place and is painted with an even brush whose copies match
            brush = EVEN[brush]
    for ox in ((-S, 0, S) if 'x' in wrap else (0,)):
        for oy in ((-S, 0, S) if 'y' in wrap else (0,)):
            if min(xs) + ox - m > S + O or max(xs) + ox + m < -O or min(ys) + oy - m > S + O or max(ys) + oy + m < -O:
                continue
            d = 'M ' + ' L '.join(f'{_px(x, ox)} {_px(y, oy)}' for x, y in pts)
            op = {'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': round(size * K, 2), 'color': color, 'path': d, 'opacity': opacity}
            if pressure:
                op['pressure'] = [float(v) for v in pressure.split(',')]
            out.append(op)


def wood():
    R = random.Random(861)
    tones = ['#e2d2b8', '#d6c3a4', '#c4aa84', '#b3966f', '#f3ead9', '#a3845e']
    # broad soft bands first, then the grain lines
    y = 0.0
    while y < S:
        h = R.uniform(10, 26)
        stroke('soft', h, R.choice(tones[:2] + ['#f3ead9', '#cdb895']), [(x, y + h / 2 + 2 * math.sin(x * 6 * math.pi / S + y)) for x in range(-O, S + O + 1, 8)], 0.45, wrap='y')
        y += h * 0.8
    knots = [(R.uniform(0, S), R.uniform(0, S)) for _ in range(2)]
    y = 1.0
    while y < S:
        x0 = R.uniform(0, S)
        L = R.uniform(90, 260)
        amp, ph = R.uniform(0.5, 2.0), R.uniform(0, 6.28)
        pts = []
        for i in range(int(L / 6) + 1):
            x = x0 + i * 6
            dy = amp * math.sin(x / 31 + ph)
            for kx, ky in knots:  # the grain swerves round a knot
                dx = ((x - kx + S / 2) % S) - S / 2
                d = y - ky
                if abs(d) < 18 and abs(dx) < 40:
                    dy += math.copysign(max(0, 18 - abs(d)) * 0.7, d if d else 1) * math.exp(-(dx / 22) ** 2)
            pts.append((x, y + dy))
        stroke(R.choice(['pencil', 'dry-brush']), R.uniform(1.4, 3.6), R.choice(tones[2:4] + tones[5:]), pts, R.uniform(0.7, 1.0), '0.3,1,0.8,0.2')
        y += R.uniform(3, 8)
    for kx, ky in knots:
        for r, c in [(7, '#b39874'), (5, '#a88c68'), (3, '#957a58')]:
            stroke('pencil', 2.2, c, [(kx + r * 1.6 * math.cos(a / 10), ky + r * 0.8 * math.sin(a / 10)) for a in range(0, 64)], 0.9)
        stroke('round-bristle', 4, '#8a6f50', [(kx - 1.5, ky), (kx + 1.5, ky)], 0.8)


def weave():
    R = random.Random(8610)
    C = 32  # a basket weave: each cell three strands one way, the next cell the other way
    for gy in range(S // C):
        for gx in range(S // C):
            horiz = (gx + gy) % 2 == 0
            x0, y0 = gx * C, gy * C
            for k in range(3):
                t = (k + 0.5) * C / 3
                tone = R.choice(['#f4ede2', '#ece3d4', '#f8f3ea'])
                if horiz:
                    pts = [(x0 + 0.5, y0 + t), (x0 + C - 0.5, y0 + t + R.uniform(-0.4, 0.4))]
                else:
                    pts = [(x0 + t, y0 + 0.5), (x0 + t + R.uniform(-0.4, 0.4), y0 + C - 0.5)]
                stroke('marker', 9.0, tone, pts, 1.0)
                # the strand's shade along one side, where it dips under the next cell
                sh = [(p[0], p[1] + 3.6) for p in pts] if horiz else [(p[0] + 3.6, p[1]) for p in pts]
                stroke('pencil', 1.8, '#b9a88e', sh, 0.8)
            # the gap where the cell meets its neighbours
            stroke('pencil', 2.2, '#a8967b', [(x0, y0), (x0 + C, y0)], 0.8)
            stroke('pencil', 2.2, '#a8967b', [(x0, y0), (x0, y0 + C)], 0.8)
    # fuzz: loose fibres over the weave
    for _ in range(260):
        x, y, a = R.uniform(0, S), R.uniform(0, S), R.uniform(0, 6.28)
        l = R.uniform(3, 8)
        stroke('pencil', 0.8, R.choice(['#ffffff', '#ddd1bd']), [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], 0.5)


def coir():
    R = random.Random(8611)
    # ribs across the mat, then the bristle tufts in them
    for i in range(16):
        y = i * 16 + 8
        jit = [R.uniform(-0.6, 0.6) for _ in range(S // 16)]  # the rib's wobble, the same every tile
        stroke('soft', 12, R.choice(['#efe3cc', '#e0cfb2']), [(x, y + jit[(x // 16) % len(jit)]) for x in range(-O, S + O + 1, 16)], 0.8, wrap='y')
        stroke('pencil', 2.6, '#8a7252', [(x, y + 7.5) for x in range(-O, S + O + 1, 16)], 0.7, wrap='y')
    for _ in range(1800):
        x, y = R.uniform(0, S), R.uniform(0, S)
        a = R.gauss(math.pi / 2, 0.7)
        l = R.uniform(4, 9)
        # pencil (the choice is still drawn, so the tufts stay where they were): with 1800 of them, dry-brush grain that
        # differs copy to copy hid the tile's seams from klad_tile_check.py
        R.choice(['pencil', 'dry-brush'])
        stroke('pencil', R.uniform(1.4, 2.6), R.choice(['#fbf4e6', '#d8c39e', '#c0a47a', '#a8895f', '#f0e2c8', '#927552']),
               [(x, y), (x + l * math.cos(a), y + l * math.sin(a))], R.uniform(0.6, 1.0))


def fill(color, pts, wrap='xy'):
    """A filled polygon (crisp edges, for checks and tiles), wrapped like a stroke: a copy a tile over wherever it
    lands on the canvas (klad's fills never wrap), drawn as a stroke is (see stroke; `wrap` as there)."""
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox in ((-S, 0, S) if 'x' in wrap else (0,)):
        for oy in ((-S, 0, S) if 'y' in wrap else (0,)):
            if min(xs) + ox >= S + O or max(xs) + ox <= -O or min(ys) + oy >= S + O or max(ys) + oy <= -O:
                continue
            out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[_px(x, ox), _px(y, oy)] for x, y in pts], 'color': color})


def band(a0, a1, across, R, wob=0.8):
    """A band of the cloth from a0 to a1 (across it), right across the canvas, its long edges wobbling a little as
    cloth is woven, not ruled; the wobble repeats every tile (eight points a tile), so the band meets itself."""
    n = 8
    w0 = [R.uniform(-wob, wob) for _ in range(n)]
    w1 = [R.uniform(-wob, wob) for _ in range(n)]
    ks = range(-n // 2, n + n // 2 + 1)  # the canvas: half a tile either side
    one = [(S * k / n, a0 + w0[k % n]) for k in ks] + [(S * k / n, a1 + w1[k % n]) for k in reversed(ks)]
    return one if across else [(y, x) for x, y in one]


def cloth():
    """#858: gingham for the kitchen table's cloth: see-through bands across and down, darker where they cross."""
    R = random.Random(858)
    B = 32  # a check is 32 px: 8 across the tile
    for i in range(S // B):
        a = i * B
        fill('#a8987e70', band(a, a + B / 2, True, R), wrap='y')
        fill('#a8987e70', band(a, a + B / 2, False, R), wrap='x')
    # the cotton's threads, fine, both ways
    for _ in range(360):
        x, y = R.uniform(0, S), R.uniform(0, S)
        l = R.uniform(6, 16)
        d = (l, R.uniform(-0.3, 0.3)) if R.random() < 0.5 else (R.uniform(-0.3, 0.3), l)
        stroke('pencil', 0.8, R.choice(['#ffffff', '#cfc4b2']), [(x, y), (x + d[0], y + d[1])], 0.7)


def tiles():
    """#858: the kitchen's splashback: square glazed tiles, each its own shade, with grout between (the background)."""
    R = random.Random(8580)
    T = 64  # four tiles across the tile
    g = 2.2  # half the grout's width
    for gy in range(S // T):
        for gx in range(S // T):
            x0, y0 = gx * T + g, gy * T + g
            x1, y1 = (gx + 1) * T - g, (gy + 1) * T - g
            fill(R.choice(['#f7f3ec', '#efe9df', '#f3eee6', '#e9e2d6']), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
            # the glaze: a soft shade along the bottom and right, a glint at the top left
            fill('#d6ccbc90', [(x0, y1 - 5), (x1, y1 - 5), (x1, y1), (x0, y1)])
            fill('#d6ccbc90', [(x1 - 5, y0), (x1, y0), (x1, y1 - 5), (x1 - 5, y1 - 5)])
            stroke('soft', 9, '#ffffff', [(x0 + 9, y0 + 11), (x0 + 22, y0 + 8)], 0.8)
            for _ in range(2):  # a faint brushed streak in the glaze
                y = R.uniform(y0 + 14, y1 - 12)
                stroke('pencil', 1.0, '#ffffff', [(x0 + 8, y), (x1 - 10, y + R.uniform(-1, 1))], 0.5)



def linen():
    """#856 (epic #843): the curtains' linen: an even plain weave of slightly uneven threads, both ways, with the odd
    thicker slub, and a soft light and shade where the cloth hangs in folds (the game tints it the curtains' colour)."""
    R = random.Random(856)
    for i in range(16):  # the folds: soft bands down the cloth
        x = i * S / 16 + R.uniform(-3, 3)
        w, c = R.uniform(12, 18), R.choice(['#ffffff', '#d9d0c2'])
        R.uniform(-2, 2)  # (was a lean; a fold now hangs straight, so it meets itself a tile down)
        stroke('soft', w, c, [(x, -O), (x, S + O)], 0.25, wrap='x')
    for k in range(S // 3):  # the threads down (warp) and across (weft), every 3 px
        a = k * 3 + 1
        # each thread straight, right across the canvas, so it meets itself a tile on
        c = R.choice(['#d4cabb', '#ddd4c6', '#cfc4b3'])
        u = R.uniform(-0.3, 0.3)
        R.uniform(-0.3, 0.3)
        stroke('pencil', 1.0, c, [(a + u, -O), (a + u, S + O)], 0.75, wrap='x')
        c = R.choice(['#d8cfc0', '#e2dacd', '#cdc2b1'])
        u = R.uniform(-0.3, 0.3)
        R.uniform(-0.3, 0.3)
        stroke('pencil', 1.0, c, [(-O, a + u), (S + O, a + u)], 0.75, wrap='y')
    for _ in range(70):  # slubs: short thick bits of thread
        x, y = R.uniform(0, S), R.uniform(0, S)
        l = R.uniform(6, 18)
        d = (l, 0) if R.random() < 0.5 else (0, l)
        stroke('pencil', R.uniform(1.4, 2.0), R.choice(['#c7bba8', '#fbf8f2']), [(x, y), (x + d[0], y + d[1])], 0.6)


{'wood': wood, 'weave': weave, 'coir': coir, 'cloth': cloth, 'tiles': tiles, 'linen': linen}[sys.argv[1]]()
for op in out:
    print(json.dumps(op))
