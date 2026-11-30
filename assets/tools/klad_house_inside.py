"""
The house's inside, painted with klad (https://github.com/klad-app/klad): the floors of the Shed, the Cottage and the
Home, the walls' plaster and the grime low along them, and the Home's chimney brick and hearth stone (epic #843).

    python assets/tools/klad_house_inside.py --list            the textures, one per line: name size looks relief
    python assets/tools/klad_house_inside.py floor-boards 2    the klad ops (JSON lines) for look 2
    python assets/tools/klad_house_inside.py floor-boards --height   the klad ops for its height map

`assets/tools/klad_house_inside.sh` pipes the ops into `klad apply`, renders the tile, checks its seams with
klad_tile_check.py and turns each height map into a normal map with klad_height_to_normal.py.

A floor is a seamless 512 px tile covering 2 m, in four looks. The boards, their joints, tones and grain are the same
in every look (seeded by the floor alone); a look adds only its own knots, wear, stains, scuffs and dust, and every
one of those stays inside one square metre of the tile, clear of the squares' lines. The game picks a look for each
square (data/houseInside floorLookAt), so neighbouring squares show different looks and the boards still run on
across them without a seam. Plaster, grime, brick and hearth are 256 px tiles.

The tile is painted in the middle of a canvas twice its size: klad's --wrap wraps a stroke's path but not the overhang
of its dabs, so every mark is painted again a tile over wherever its copy lands on the canvas (out()); the canvas then
repeats the tile, and rendering it half a tile over (for the seam check) finds every mark.
"""
import json
import math
import random
import re
import sys

L = 'l1'
BOOST = {'pencil': 2.6, 'soft': 2.0, 'chalk': 1.4}
_NUM = re.compile(r'-?\d+(?:\.\d+)?')
# brushes whose dabs scatter by the stroke's own seed and the paper's grain: a copy a tile over never matches the
# original, so such a mark is first moved wholly inside the tile (or, for a floor's look, inside one square)
SCATTER = {'sponge', 'chalk', 'dry-brush'}

S = 512  # the tile being painted, px (set by paint())
O = 256  # where the tile sits on the canvas: S / 2
CELL = 0  # a floor look's marks keep inside squares this many px across (0: anywhere in the tile)
ops = []


# ───────────── output, wrapped ─────────────

def _nudge(lo, hi, a, b):
    """How far to move a span [lo, hi] so it lies inside [a, b]."""
    if lo < a:
        return min(a - lo, max(0.0, b - hi))
    if hi > b:
        return -min(hi - b, max(0.0, lo - a))
    return 0.0


def _shift_path(op, sx, sy):
    k = iter(range(10 ** 6))
    return {**op, 'path': _NUM.sub(lambda m: f'{float(m.group()) + (sx if next(k) % 2 == 0 else sy):.1f}', op['path'])}


def out(op, keep=False):
    """
    One op in tile coordinates, painted again a tile over wherever a copy lands on the canvas. `keep`: a look's own
    mark, moved first into the square of the tile it mostly lies in (clear of the squares' lines by its own size).
    """
    if op['op'] == 'fill':
        pts = op['polygon']
        for dx in (0, -S, S):
            for dy in (0, -S, S):
                if _area_in([(x + dx, y + dy) for x, y in pts], -O, S + O) < 1:
                    continue
                ops.append({**op, 'polygon': [[round(x + dx + O, 1), round(y + dy + O, 1)] for x, y in pts]})
        return
    nums = [float(n) for n in _NUM.findall(op['path'])]
    xs, ys = nums[0::2], nums[1::2]
    pad = op['size'] / 2 + 3
    if keep and CELL:
        cx = min(S - CELL, max(0, math.floor(((min(xs) + max(xs)) / 2 % S) / CELL) * CELL))
        cy = min(S - CELL, max(0, math.floor(((min(ys) + max(ys)) / 2 % S) / CELL) * CELL))
        # the mark's middle, wrapped into the tile, then the whole mark nudged into that square
        mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        wx, wy = mx % S - mx, my % S - my
        sx = wx + _nudge(min(xs) + wx - pad, max(xs) + wx + pad, cx, cx + CELL)
        sy = wy + _nudge(min(ys) + wy - pad, max(ys) + wy + pad, cy, cy + CELL)
        op = _shift_path(op, sx, sy)
        xs = [x + sx for x in xs]
        ys = [y + sy for y in ys]
    elif op.get('brush') in SCATTER:
        sx = _nudge(min(xs) - pad, max(xs) + pad, 0, S)
        sy = _nudge(min(ys) - pad, max(ys) + pad, 0, S)
        if sx or sy:
            op = _shift_path(op, sx, sy)
            xs = [x + sx for x in xs]
            ys = [y + sy for y in ys]
    for dx in (0, -S, S):
        for dy in (0, -S, S):
            if max(xs) + dx < -O - pad or min(xs) + dx > S + O + pad or max(ys) + dy < -O - pad or min(ys) + dy > S + O + pad:
                continue
            ops.append(_shift_path(op, dx + O, dy + O))


def _clip(ps, inside, cross):
    res = []
    for i, cur in enumerate(ps):
        prev = ps[i - 1]
        if inside(cur):
            if not inside(prev):
                res.append(cross(prev, cur))
            res.append(cur)
        elif inside(prev):
            res.append(cross(prev, cur))
    return res


def _area_in(pts, lo, hi):
    """The area of a polygon inside the square lo..hi, so copies that miss the canvas are skipped."""
    def at_x(v):
        return lambda a, b: (v, a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]))

    def at_y(v):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]), v)

    ps = list(pts)
    for inside, cross in ((lambda p: p[0] >= lo, at_x(lo)), (lambda p: p[0] <= hi, at_x(hi)),
                          (lambda p: p[1] >= lo, at_y(lo)), (lambda p: p[1] <= hi, at_y(hi))):
        ps = _clip(ps, inside, cross)
        if not ps:
            return 0
    return area(ps)


def area(ps):
    return abs(sum(ps[i - 1][0] * p[1] - p[0] * ps[i - 1][1] for i, p in enumerate(ps))) / 2


def poly(points, color, opacity=None):
    if len(points) < 3 or area(points) < 1:
        return
    op = {'op': 'fill', 'layer': L, 'polygon': [[x, y] for x, y in points], 'color': color}
    if opacity is not None:
        op['opacity'] = opacity
    out(op)


def stroke(pts, color, size, brush='pencil', opacity=None, taper=(0, 0), keep=False):
    path = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    op = {'op': 'stroke', 'layer': L, 'brush': brush, 'size': round(size, 2), 'color': color, 'path': path}
    if opacity is not None:
        op['opacity'] = round(min(1.0, opacity * BOOST.get(brush, 1.0)), 3)
    if taper is not None:
        op['taper'] = list(taper)
    out(op, keep)


def dab(x, y, color, size, brush='soft', opacity=0.3, keep=False):
    stroke([(x - 0.4, y), (x + 0.4, y)], color, size, brush, opacity, None, keep)


# ───────────── colour ─────────────

def hexrgb(c):
    return [int(c[i:i + 2], 16) for i in (1, 3, 5)]


def mix(a, b, t):
    pa, pb = hexrgb(a), hexrgb(b)
    return '#' + ''.join(f'{max(0, min(255, round(x + (y - x) * t))):02x}' for x, y in zip(pa, pb))


def shade(c, t):
    """Lighter (t > 0, toward warm white) or darker (t < 0, toward warm brown-black)."""
    return mix(c, '#fff6e6' if t > 0 else '#2e2016', abs(t))


def grey(v):
    v = max(0, min(255, round(v)))
    return f'#{v:02x}{v:02x}{v:02x}'


# ───────────── geometry ─────────────

def rect_poly(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def wobble(ps, R, amt, step=12):
    """Edges broken up a little: extra points along each edge, nudged in or out (uneven joints)."""
    res = []
    n = len(ps)
    for i in range(n):
        a, b = ps[i], ps[(i + 1) % n]
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(ln / step))
        for j in range(k):
            t = j / k
            x = a[0] + (b[0] - a[0]) * t
            y = a[1] + (b[1] - a[1]) * t
            if j:
                x += R.uniform(-amt, amt)
                y += R.uniform(-amt, amt)
            res.append((x, y))
    return res


def frange(a, b, step):
    res = []
    x = a
    while x < b:
        res.append(x)
        x += step
    res.append(b)
    return res


# ───────────── floors ─────────────

# Each floor: px per board's width and the board lengths (m), the joint's width (px), the gap's colour, the boards'
# tones, how strong the grain shows, and how its looks differ. 512 px cover 2 m (256 px a metre, a square 256 px).
FLOORS = {
    # the Shed: wide old pine planks, grey-brown and worn, long lengths, nail heads at the ends
    'floor-planks': dict(seed=8431, rows=10, lengths=(1.0, 1.25, 1.5, 2.0), joint=3.0, gap='#3f3125',
                         pal=['#b49a7b', '#a78d6e', '#bea383', '#9e8466', '#b39b7c', '#a99173'], grain=0.32, nails=True),
    # the Cottage: honey pine floorboards, staggered
    'floor-boards': dict(seed=8432, rows=16, lengths=(0.6, 0.8, 1.0, 1.2, 1.4), joint=2.4, gap='#4d3828',
                         pal=['#cfa173', '#c49461', '#d6aa7b', '#bd8d5b', '#ca9b69', '#c79a6b'], grain=0.26, nails=True),
    # the Home: narrower oak boards, short and staggered, darker and warmer
    'floor-oak': dict(seed=8433, rows=20, lengths=(0.4, 0.55, 0.7, 0.85, 1.0), joint=2.0, gap='#3f2a1c',
                      pal=['#b88456', '#ad784c', '#c08c5d', '#a46f45', '#b27c4f', '#ba895b'], grain=0.22, nails=False),
}
FLOOR_LOOKS = 5  # five, so a square can always differ from its four neighbours (see floorLookAt)
# what each look adds: knots, pale worn patches, dark stains, light scuffs, dust in the joints, and boards a shade
# darker or paler along part of their length (weathered or replaced; counts per square metre)
LOOK_MARKS = {
    0: dict(knots=1, wear=1, stain=0, scuff=2, dust=1, tone=1),
    1: dict(knots=1, wear=3, stain=1, scuff=4, dust=0, tone=2),
    2: dict(knots=2, wear=0, stain=2, scuff=1, dust=2, tone=1),
    3: dict(knots=1, wear=1, stain=1, scuff=3, dust=3, tone=2),
    4: dict(knots=2, wear=2, stain=0, scuff=2, dust=1, tone=2),
}


def floor_layout(f):
    """The boards: (x, y, w, h) in px, rows across the tile, each row's lengths random and its start staggered."""
    R = random.Random(f['seed'])
    h = S / f['rows']
    m = S / 2  # px per metre
    boards = []
    for j in range(f['rows']):
        start = R.uniform(0, S)
        x = start
        while x < start + S - 0.5:
            w = R.choice(f['lengths']) * m
            rest = start + S - x - w
            if 0 < rest < min(f['lengths']) * m * 0.7:
                w += rest  # no sliver at the row's end: the last board takes it
            w = min(w, start + S - x)
            boards.append((x, j * h, w, h))
            x += w
    return boards


def board_shape(i, b, f):
    """A board's outline: its rectangle less half the joint each side, its edges a touch uneven."""
    x, y, w, h = b
    g = f['joint'] / 2
    return wobble(rect_poly(x + g, y + g, w - 2 * g, h - 2 * g), random.Random(f['seed'] * 1000 + i), 0.45, 14)


def paint_floor(name, look):
    f = FLOORS[name]
    boards = floor_layout(f)
    R = random.Random(f['seed'] + 1)  # the floor's own marks: the same in every look
    # the gap between the boards: dark, but warm and a little lifted, so a joint reads as a soft shadow, not a ruled line
    gap = mix(f['gap'], f['pal'][0], 0.25)
    poly(rect_poly(0, 0, S, S), gap)
    tones = []
    for i, b in enumerate(boards):
        x, y, w, h = b
        base = shade(f['pal'][R.randrange(len(f['pal']))], R.uniform(-0.05, 0.05))
        tones.append(base)
        shape = board_shape(i, b, f)
        poly(shape, base)
        # figure: long soft darker and lighter bands along the board, and a cloud or two (lighter at one end)
        for _ in range(R.randint(1, 2)):
            yy = y + h * R.uniform(0.3, 0.7)
            x0 = x + R.uniform(0.05, 0.4) * w
            x1 = x0 + R.uniform(0.3, 0.6) * w
            stroke([(xx, yy + R.uniform(-0.6, 0.6)) for xx in frange(x0, min(x1, x + w - 4), 14)], shade(base, R.choice([-0.12, 0.08])), h * R.uniform(0.25, 0.45), 'soft', 0.3, (0.4, 0.4))
        for _ in range(R.randint(1, 3)):
            dab(x + R.uniform(0.1, 0.9) * w, y + h / 2, shade(base, R.choice([-0.08, 0.07, 0.1])), h * R.uniform(1.4, 2.6), 'soft', 0.26)
        # grain: wavy lines along the board, close together, some darker, a few light
        n = max(4, int(h / 3.2))
        for k in range(n):
            yy = y + h * (0.1 + 0.8 * k / (n - 1)) + R.uniform(-0.9, 0.9)
            amp, ph, per = R.uniform(0.2, 1.2), R.uniform(0, 6.28), R.uniform(22, 50)
            x0 = x + R.uniform(2, 0.35 * w)
            x1 = x + w - R.uniform(2, 0.35 * w)
            pts = [(xx, yy + amp * math.sin(xx / per + ph)) for xx in frange(x0, x1, 8)]
            if len(pts) > 1:
                stroke(pts, shade(base, R.choice([-0.32, -0.26, -0.2, 0.14])), R.uniform(1.1, 1.9), 'pencil', f['grain'] * R.uniform(0.8, 1.3), (0.25, 0.25))
        # cathedral grain on some boards: a long pointed loop of darker lines
        if R.random() < 0.4 and w > 4 * h:
            cx = x + R.uniform(0.3, 0.7) * w
            ln = R.uniform(1.4, 2.6) * h
            for r in (0.32, 0.22, 0.12):
                half = [(cx - ln * t, y + h / 2 + r * h * math.sin(math.pi * (1 - t)) ** 0.7) for t in [k / 8 for k in range(9)]]
                back = [(cx - ln * t, y + h / 2 - r * h * math.sin(math.pi * (1 - t)) ** 0.7) for t in [k / 8 for k in range(8, -1, -1)]]
                stroke(half + back, shade(base, -0.28), 1.2, 'pencil', f['grain'] * 1.1, None)
        # streaks of brush grain inside a board that lies wholly in the tile (a scattering brush can't be wrapped)
        if x > 4 and x + w < S - 4:
            for _ in range(2):
                yy = y + h * R.uniform(0.25, 0.75)
                stroke([(x + 6, yy), (x + w - 6, yy + R.uniform(-1, 1))], shade(base, R.choice([-0.14, 0.1])), h * 0.35, 'dry-brush', 0.35, (0.3, 0.3))
        # soft joints: a shadow along the board's lower and right edges, a lit line along its upper edge
        g = f['joint'] / 2
        stroke([(x + g + 1, y + h - g - 1.6), (x + w - g - 1, y + h - g - 1.6)], shade(base, -0.34), 3.6, 'soft', 0.3, None)
        stroke([(x + w - g - 1.6, y + g + 1), (x + w - g - 1.6, y + h - g - 1)], shade(base, -0.34), 3.6, 'soft', 0.28, None)
        stroke([(x + g + 1, y + g + 1.2), (x + w - g - 1, y + g + 1.2)], shade(base, 0.24), 1.6, 'pencil', 0.2, None)
        # the end grain a shade darker
        stroke([(x + g + 2, y + g + 1), (x + g + 2, y + h - g - 1)], shade(base, -0.2), 3.0, 'soft', 0.26, None)
        if f['nails']:
            for xe in (x + 7, x + w - 7):
                for ye in (y + h * 0.3, y + h * 0.7):
                    dab(xe, ye, '#4f4034', 2.0, 'marker', 0.8)
                    dab(xe - 0.5, ye - 0.5, '#9a8670', 0.8, 'marker', 0.6)
    paint_floor_look(f, boards, tones, look)


def paint_floor_look(f, boards, tones, look):
    """A look's own marks, each inside one square of the tile (out(keep=True) moves it there)."""
    R = random.Random(f['seed'] * 31 + look * 7919 + 3)
    marks = LOOK_MARKS[look]
    h = S / f['rows']
    for cy in range(0, S, CELL):
        for cx in range(0, S, CELL):
            def spot(margin):
                return cx + R.uniform(margin, CELL - margin), cy + R.uniform(margin, CELL - margin)

            def board_at(px, py):
                for i, (x, y, w, bh) in enumerate(boards):
                    if y <= py < y + bh and (x <= px < x + w or x <= px + S < x + w):
                        return i
                return 0
            for _ in range(marks['tone']):
                # part of one board a shade darker or paler, kept inside the square and off the board's edges
                px, py = spot(30)
                i = board_at(px, py)
                bx, by, bw, bh = boards[i]
                yc = by + bh / 2
                if not cy + bh / 2 + 2 < yc < cy + CELL - bh / 2 - 2:
                    continue
                m = 10 + bh * 0.31  # clear of the square's lines by the brush's own reach too
                x0 = max(cx + m, px - R.uniform(30, 60))
                x1 = min(cx + CELL - m, px + R.uniform(30, 60))
                if x1 - x0 < 16:
                    continue
                c = shade(tones[i], R.choice((-0.14, -0.1, 0.1, 0.13)))
                stroke([(x, yc + R.uniform(-0.5, 0.5)) for x in frange(x0, x1, 8)], c, bh * 0.62, 'soft', 0.55, None, keep=True)
            for _ in range(marks['knots']):
                px, py = spot(26)
                i = board_at(px, py)
                yc = boards[i][1] + h / 2 + R.uniform(-h * 0.15, h * 0.15)
                base = tones[i]
                r = min(h * 0.3, R.uniform(4, 7))
                dab(px, yc, shade(base, -0.16), r * 4.2, 'soft', 0.3, keep=True)
                for k, t in enumerate((2.2, 1.6, 1.05)):
                    ring = [(px + r * t * 1.8 * math.cos(a / 14 * math.tau), yc + r * t * 0.7 * math.sin(a / 14 * math.tau)) for a in range(15)]
                    stroke(ring, shade(base, -0.2 - 0.1 * k), 1.4, 'pencil', 0.5, None, keep=True)
                dab(px, yc, shade(base, -0.5), r * 1.1, 'marker', 0.85, keep=True)
                dab(px - r * 0.2, yc - r * 0.15, shade(base, -0.25), r * 0.5, 'marker', 0.6, keep=True)
            for _ in range(marks['wear']):
                px, py = spot(60)
                dab(px, py, '#f4e6cf', R.uniform(70, 110), 'soft', 0.3, keep=True)
                dab(px + R.uniform(-10, 10), py + R.uniform(-10, 10), '#f8eedc', R.uniform(35, 55), 'soft', 0.26, keep=True)
            for _ in range(marks['stain']):
                px, py = spot(40)
                i = board_at(px, py)
                dab(px, py, shade(tones[i], -0.3), R.uniform(30, 52), 'soft', 0.3, keep=True)
                dab(px + R.uniform(-6, 6), py + R.uniform(-4, 4), shade(tones[i], -0.38), R.uniform(10, 18), 'soft', 0.28, keep=True)
            for _ in range(marks['scuff']):
                px, py = spot(22)
                a = R.uniform(-0.5, 0.5)
                ln = R.uniform(8, 22)
                c = R.choice(['#f3e4cc', '#5a4534'])
                stroke([(px - math.cos(a) * ln / 2, py - math.sin(a) * ln / 2), (px + math.cos(a) * ln / 2, py + math.sin(a) * ln / 2)], c, R.uniform(1.2, 2.0), 'pencil', R.uniform(0.25, 0.4), (0.5, 0.5), keep=True)
            for _ in range(marks['dust']):
                # pale dust caught along a long joint, part of the way
                row = R.randrange(1, f['rows'])
                yy = row * h
                if not cy + 12 < yy < cy + CELL - 12:
                    continue
                x0 = cx + R.uniform(16, CELL / 2)
                x1 = min(cx + CELL - 16, x0 + R.uniform(30, 90))
                stroke([(x, yy + R.uniform(-0.4, 0.4)) for x in frange(x0, x1, 12)], '#cdb89a', f['joint'] * 1.3, 'chalk', 0.4, (0.4, 0.4), keep=True)


def paint_floor_height(name):
    """The floor's height: joints low, each board high with a soft bevel, one board a touch above or below the next,
    shallow grooves of grain. The same for every look."""
    f = FLOORS[name]
    boards = floor_layout(f)
    R = random.Random(f['seed'] + 2)
    poly(rect_poly(0, 0, S, S), grey(40))
    for i, b in enumerate(boards):
        x, y, w, h = b
        lift = R.uniform(-9, 9)
        shape = board_shape(i, b, f)
        poly(shape, grey(150 + lift))
        g = f['joint'] / 2 + 1.4
        poly(rect_poly(x + g, y + g, w - 2 * g, h - 2 * g), grey(176 + lift))
        g += 1.4
        poly(rect_poly(x + g, y + g, w - 2 * g, h - 2 * g), grey(188 + lift))
        for k in range(max(2, int(h / 8))):
            yy = y + h * (0.2 + 0.6 * k / max(1, int(h / 8) - 1)) + R.uniform(-1, 1)
            stroke([(x + 6, yy), (x + w - 6, yy)], grey(172 + lift), R.uniform(0.8, 1.2), 'pencil', 0.3, None)


# ───────────── plaster ─────────────

def paint_plaster(_look):
    """Painted lime plaster, light warm grey (the game tints it the wall's colour): broad soft clouds of tone, faint
    trowel sweeps, a fine speckle."""
    R = random.Random(8440)
    poly(rect_poly(0, 0, S, S), '#eee7dc')
    # broad clouds of tone, then smaller ones: limewash never dries quite even
    for _ in range(40):
        dab(R.uniform(0, S), R.uniform(0, S), R.choice(['#ddd2c0', '#f8f4ec', '#e2d8c8', '#f5efe5', '#d6cab6']), R.uniform(60, 130), 'soft', R.uniform(0.3, 0.45))
    for _ in range(60):
        dab(R.uniform(0, S), R.uniform(0, S), R.choice(['#e0d6c6', '#faf7f1', '#d9cebb']), R.uniform(14, 40), 'soft', R.uniform(0.25, 0.4))
    for x, y, r, a0, span, w, light, op in trowels():
        pts = arc(x, y, r, a0, span)
        stroke(pts, '#fbf8f2' if light else '#d8cdbb', w, 'soft', op * 2.2, (0.6, 0.6))
        stroke([(px + 2, py + 2) for px, py in pts], '#cfc3af', 1.4, 'pencil', op * 1.4, (0.6, 0.6))
    for _ in range(420):
        dab(R.uniform(0, S), R.uniform(0, S), R.choice(['#d8cebe', '#faf6ef', '#cfc4b2']), R.uniform(0.8, 1.6), 'pencil', R.uniform(0.12, 0.28))
    # a hairline crack or two, faint
    for _ in range(2):
        x, y = R.uniform(0, S), R.uniform(0, S)
        pts = [(x, y)]
        a = R.uniform(0, math.tau)
        for _ in range(R.randint(4, 8)):
            a += R.uniform(-0.7, 0.7)
            x += math.cos(a) * R.uniform(5, 10)
            y += math.sin(a) * R.uniform(5, 10)
            pts.append((x, y))
        stroke(pts, '#c9bda9', 0.8, 'pencil', 0.18, (0.3, 0.6))


def trowels():
    """The trowel's sweeps (shallow arcs, their edges a little lighter or darker), the same in colour and height."""
    R = random.Random(8442)
    return [(R.uniform(0, S), R.uniform(0, S), R.uniform(30, 70), R.uniform(0, math.tau), R.uniform(0.6, 1.1), R.uniform(7, 14), R.random() < 0.5, R.uniform(0.07, 0.13)) for _ in range(34)]


def arc(x, y, r, a0, span):
    return [(x + r * math.cos(a0 + span * t / 8), y + r * math.sin(a0 + span * t / 8)) for t in range(9)]


def paint_plaster_height(_look):
    poly(rect_poly(0, 0, S, S), grey(128))
    for x, y, r, a0, span, w, light, _op in trowels():
        pts = arc(x, y, r, a0, span)
        stroke(pts, grey(168 if light else 92), w, 'soft', 0.6, (0.6, 0.6))
        stroke([(px + 2, py + 2) for px, py in pts], grey(84), 2.4, 'soft', 0.6, (0.6, 0.6))


# ───────────── grime ─────────────

def paint_grime(_look):
    """
    The grime low on a wall, laid over the plaster with a multiply blend (white leaves it as it is): the tile spans
    the wall from 0.5 m up to 0.1 m below the floor, so the floor's line is at row 213 and the skirting's top (0.12 m)
    at row 162. Darkest just above the skirting, fading upward; nothing at the top or bottom of the tile.
    """
    R = random.Random(8441)
    poly(rect_poly(0, 0, S, S), '#ffffff')
    # a broad haze from the skirting up, thinning out by about 0.3 m
    for _ in range(140):
        y = 168 - abs(R.gauss(0, 1)) * 30
        dab(R.uniform(0, S), y, R.choice(['#d9cdbb', '#d0c2ac', '#e2d8ca']), R.uniform(22, 46), 'soft', R.uniform(0.3, 0.45))
    # darker along the skirting's top, where the mop and the dust reach
    for _ in range(40):
        x = R.uniform(0, S)
        y = R.uniform(156, 172)
        stroke([(x, y), (x + R.uniform(20, 60), y + R.uniform(-3, 3))], R.choice(['#c6b59c', '#cdbda6']), R.uniform(8, 16), 'soft', R.uniform(0.35, 0.5), (0.5, 0.5))
    # the odd scuff and splash higher up
    for _ in range(18):
        x, y = R.uniform(0, S), R.uniform(100, 150)
        dab(x, y, R.choice(['#cfc1ab', '#d8ccb9']), R.uniform(4, 10), 'soft', R.uniform(0.3, 0.5))


# ───────────── brick and hearth stone (full colour) ─────────────

def paint_brick(_look):
    """The chimney breast's brick: stretcher bond, five bricks a course and thirteen courses a metre, soft uneven
    lime joints, each brick its own red with a darker face here and a paler one there, a little soot in places."""
    R = random.Random(8450)
    poly(rect_poly(0, 0, S, S), '#bfb19c')
    for _ in range(60):
        dab(R.uniform(0, S), R.uniform(0, S), R.choice(['#b3a48e', '#cbbfac']), R.uniform(8, 20), 'soft', 0.3)
    for ps, base in bricks():
        poly(ps, base)
        xs, ys = [p[0] for p in ps], [p[1] for p in ps]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        for _ in range(3):
            dab(R.uniform(x0 + 6, x1 - 6), R.uniform(y0 + 3, y1 - 3), shade(base, R.choice([-0.12, 0.1, 0.14])), R.uniform(8, 18), 'soft', 0.28)
        for _ in range(int((x1 - x0) * (y1 - y0) / 30)):
            dab(R.uniform(x0 + 2, x1 - 2), R.uniform(y0 + 2, y1 - 2), shade(base, R.choice([-0.2, -0.1, 0.12])), R.uniform(0.8, 1.6), 'pencil', R.uniform(0.25, 0.5))
        stroke([(x0 + 1.5, y0 + 1.4), (x1 - 1.5, y0 + 1.4)], shade(base, 0.25), 1.6, 'pencil', 0.25, None)
        stroke([(x0 + 1.5, y1 - 1.4), (x1 - 1.5, y1 - 1.4)], shade(base, -0.3), 2.2, 'soft', 0.28, None)
        if R.random() < 0.18:
            dab((x0 + x1) / 2, (y0 + y1) / 2, '#5d4a40', R.uniform(16, 30), 'soft', 0.16)


def bricks():
    """The bricks' outlines (inset for the joint, edges a touch uneven) and their colours, the same in the height."""
    R = random.Random(8451)
    rows, per = 13, 5
    h = S / rows
    w = S / per
    pal = ['#b4633f', '#a8573c', '#bd6d48', '#9a4f36', '#b05e40', '#c27652', '#a35a40']
    res = []
    for j in range(rows):
        off = (w / 2) * (j % 2) + R.uniform(-3, 3)
        for k in range(per):
            x = off + k * w
            g = 1.7
            ps = wobble(rect_poly(x + g, j * h + g, w - 2 * g, h - 2 * g), R, 0.55, 8)
            res.append((ps, shade(R.choice(pal), R.uniform(-0.06, 0.06))))
    return res


def paint_brick_height(_look):
    poly(rect_poly(0, 0, S, S), grey(50))
    for ps, _base in bricks():
        xs, ys = [p[0] for p in ps], [p[1] for p in ps]
        lift = random.Random(int(xs[0] * 13 + ys[0] * 7)).uniform(-10, 10)
        poly(ps, grey(150 + lift))
        poly(rect_poly(min(xs) + 1.6, min(ys) + 1.6, max(xs) - min(xs) - 3.2, max(ys) - min(ys) - 3.2), grey(180 + lift))


def hearth_layout():
    """The hearth's flags: three courses of stones of random widths, the same in colour and height."""
    R = random.Random(8461)
    rows = 3
    h = S / rows
    stones = []
    for j in range(rows):
        start = R.uniform(0, S)
        x = start
        while x < start + S - 0.5:
            w = R.uniform(0.55, 0.95) * h * 1.4
            rest = start + S - x - w
            if 0 < rest < h * 0.6:
                w += rest
            w = min(w, start + S - x)
            stones.append((x, j * h, w, h))
            x += w
    return stones


def paint_hearth(_look):
    """The Home's hearth: big worn stone flags in warm greys, soft mortar joints, a little soot toward the fire."""
    R = random.Random(8460)
    poly(rect_poly(0, 0, S, S), '#7d746a')
    pal = ['#b4aa9a', '#a99f90', '#bdb3a3', '#a0988b', '#b8ad9b']
    for i, (x, y, w, h) in enumerate(hearth_layout()):
        base = shade(R.choice(pal), R.uniform(-0.05, 0.05))
        ps = wobble(rect_poly(x + 2.2, y + 2.2, w - 4.4, h - 4.4), random.Random(8460 + i), 0.9, 10)
        poly(ps, base)
        for _ in range(5):
            dab(x + R.uniform(0.15, 0.85) * w, y + R.uniform(0.2, 0.8) * h, shade(base, R.choice([-0.1, 0.08, 0.12])), R.uniform(20, 45), 'soft', 0.24)
        for _ in range(int(w * h / 22)):
            dab(x + R.uniform(0.05, 0.95) * w, y + R.uniform(0.08, 0.92) * h, shade(base, R.choice([-0.18, -0.1, 0.1, 0.16])), R.uniform(0.8, 1.7), 'pencil', R.uniform(0.25, 0.5))
        stroke([(x + 3.5, y + 3.4), (x + w - 3.5, y + 3.4)], shade(base, 0.22), 1.8, 'pencil', 0.25, None)
        stroke([(x + 3.5, y + h - 3.4), (x + w - 3.5, y + h - 3.4)], shade(base, -0.28), 2.6, 'soft', 0.26, None)
        stroke([(x + w - 3.4, y + 3.5), (x + w - 3.4, y + h - 3.5)], shade(base, -0.24), 2.4, 'soft', 0.22, None)
        if R.random() < 0.4:
            dab(x + R.uniform(0.3, 0.7) * w, y + R.uniform(0.3, 0.7) * h, '#5f5650', R.uniform(30, 50), 'soft', 0.14)


def paint_hearth_height(_look):
    R = random.Random(8460)
    poly(rect_poly(0, 0, S, S), grey(46))
    for i, (x, y, w, h) in enumerate(hearth_layout()):
        lift = random.Random(8460 * 3 + i).uniform(-14, 14)
        ps = wobble(rect_poly(x + 2.2, y + 2.2, w - 4.4, h - 4.4), random.Random(8460 + i), 0.9, 10)
        poly(ps, grey(150 + lift))
        poly(rect_poly(x + 5, y + 5, w - 10, h - 10), grey(176 + lift))
        poly(rect_poly(x + 10, y + 10, w - 20, h - 20), grey(186 + lift))


# ───────────── the list ─────────────

# name: (tile px, looks, colour painter, height painter or None)
TEXTURES = {
    **{n: (512, FLOOR_LOOKS, lambda look, n=n: paint_floor(n, look), lambda n=n: paint_floor_height(n)) for n in FLOORS},
    'plaster': (256, 1, paint_plaster, lambda: paint_plaster_height(0)),
    'grime': (256, 1, paint_grime, None),
    'brick': (256, 1, paint_brick, lambda: paint_brick_height(0)),
    'hearth': (256, 1, paint_hearth, lambda: paint_hearth_height(0)),
}


def size_for(name):
    global S, O, CELL
    S = TEXTURES[name][0]
    O = S // 2
    CELL = S // 2 if name in FLOORS else 0


if __name__ == '__main__':
    args = sys.argv[1:]
    if args == ['--list']:
        for n, (px, looks, _c, hgt) in TEXTURES.items():
            print(n, px, looks, 'relief' if hgt else 'flat')
    elif len(args) == 2 and args[1] == '--height':
        size_for(args[0])
        TEXTURES[args[0]][3]()
        sys.stdout.write('\n'.join(json.dumps(o) for o in ops) + '\n')
    elif len(args) == 2:
        size_for(args[0])
        TEXTURES[args[0]][2](int(args[1]))
        sys.stdout.write('\n'.join(json.dumps(o) for o in ops) + '\n')
    else:
        sys.exit(__doc__)
