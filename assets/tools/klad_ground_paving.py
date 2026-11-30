"""
Paving styles for the ground you lay (#916, epic #914), painted with klad (https://github.com/klad-app/klad).

Each style is a seamless 512 px tile covering `scale` metres of ground (see SCALE), in three looks. Every look of a
style has the same stones in the same places (the layout is seeded by the style, not the look); only their tones,
wear, lichen and moss differ. The game blends the looks by position (rendering/GroundSurface), so with the joints
the same in every look the blend never shows doubled joints.

    python assets/tools/klad_ground_paving.py --list               the style ids
    python assets/tools/klad_ground_paving.py garden-slabs 1    the klad ops (JSON lines) for look 1
    python assets/tools/klad_ground_paving.py garden-slabs --joints   joint points (JSON), for the flowers
    python assets/tools/klad_ground_paving.py --relief             the styles with relief (a height map each)
    python assets/tools/klad_ground_paving.py cobbles --height     the klad ops for the height map

`assets/tools/klad_ground_paving.sh` pipes the ops into `klad apply`, renders the middle 512 px to
`assets/raw/textures/ground/<id>/<look>.png`, and checks the seams with `klad_tile_check.py`.

The tile is painted in the middle of a 1024 px canvas (out()): klad's --wrap wraps a stroke's path but not the
overhang of its dabs, so every mark that reaches past an edge is painted again a tile over instead.
"""
import json
import math
import random
import re
import sys

S = 512  # the tile, px
O = 256  # where the tile sits on the canvas
L = 'l1'
BOOST = {'pencil': 2.6, 'soft': 2.0, 'chalk': 1.4}
_NUM = re.compile(r'-?\d+(?:\.\d+)?')
LOOKS = 3

# metres of ground one tile covers (the game's GroundStyle.scale)
SCALE = {
    'garden-slabs': 3, 'crazy-paving': 3, 'herringbone-brick': 2, 'basketweave-brick': 2, 'cobbles': 2,
    'granite-setts': 2, 'terracotta-tiles': 2, 'slate': 3, 'stepping-stones': 3, 'timber-decking': 2,
}

ops = []


# ───────────── output, wrapped ─────────────

# brushes whose dabs scatter by the stroke's own seed and the paper's grain (they can't be wrapped by copying)
SCATTER = {'sponge', 'chalk', 'dry-brush', 'splatter'}


def _nudge(lo, hi):
    """How far to move a span [lo, hi] so it lies inside the tile (as far in from an edge as it reached past it)."""
    if lo < 0:
        return min(-lo, max(0.0, S - hi))
    if hi > S:
        return -min(hi - S, max(0.0, lo))
    return 0.0


def out(op):
    """One op in tile coordinates, painted again a tile over wherever it reaches past an edge (and so across the
    whole canvas, which then repeats the tile and can be rendered half a tile over for the seam check)."""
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
    pad = op['size'] / 2 + 6
    if op.get('brush') in SCATTER:
        # a scattering brush's grain comes from the stroke and the paper, so a copy a tile over never matches the
        # original: such a mark is first nudged wholly inside the tile, so its copies (still painted below, for the
        # half-over seam check) all lie outside the tile the game uses
        sx = _nudge(min(xs) - pad, max(xs) + pad)
        sy = _nudge(min(ys) - pad, max(ys) + pad)
        if sx or sy:
            k = iter(range(len(nums)))
            op = {**op, 'path': _NUM.sub(lambda m: f'{float(m.group()) + (sx if next(k) % 2 == 0 else sy):.1f}', op['path'])}
            xs = [x + sx for x in xs]
            ys = [y + sy for y in ys]
    for dx in (0, -S, S):
        for dy in (0, -S, S):
            if max(xs) + dx < -O - pad or min(xs) + dx > S + O + pad or max(ys) + dy < -O - pad or min(ys) + dy > S + O + pad:
                continue
            k = iter(range(len(nums)))
            path = _NUM.sub(lambda m: f'{float(m.group()) + (dx if next(k) % 2 == 0 else dy) + O:.1f}', op['path'])
            ops.append({**op, 'path': path})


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


def stroke(pts, color, size, brush='pencil', opacity=None, taper=(0, 0)):
    path = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    op = {'op': 'stroke', 'layer': L, 'brush': brush, 'size': round(size, 2), 'color': color, 'path': path}
    if opacity is not None:
        op['opacity'] = round(min(1.0, opacity * BOOST.get(brush, 1.0)), 3)
    if taper is not None:
        op['taper'] = list(taper)
    out(op)


def dab(x, y, color, size, brush='soft', opacity=0.3):
    stroke([(x - 0.4, y), (x + 0.4, y)], color, size, brush, opacity, None)


# ───────────── colour ─────────────

def hexrgb(c):
    return [int(c[i:i + 2], 16) for i in (1, 3, 5)]


def mix(a, b, t):
    pa, pb = hexrgb(a), hexrgb(b)
    return '#' + ''.join(f'{max(0, min(255, round(x + (y - x) * t))):02x}' for x, y in zip(pa, pb))


def shade(c, t):
    """Lighter (t > 0, toward warm white) or darker (t < 0, toward warm brown-black)."""
    return mix(c, '#fff6e6' if t > 0 else '#2e2016', abs(t))


# ───────────── geometry ─────────────

def centroid(ps):
    return sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)


def inset(ps, d):
    """A convex polygon moved in by d (each edge's half-plane shifted inward), for the joint between stones."""
    cx, cy = centroid(ps)
    res = list(ps)
    n = len(ps)
    for i in range(n):
        a, b = ps[i], ps[(i + 1) % n]
        ex, ey = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ex, ey) or 1
        nx, ny = -ey / ln, ex / ln
        if nx * (cx - a[0]) + ny * (cy - a[1]) < 0:
            nx, ny = -nx, -ny
        # keep the side toward the centre, shifted in by d
        k = nx * a[0] + ny * a[1] + d

        def inside(p, nx=nx, ny=ny, k=k):
            return nx * p[0] + ny * p[1] >= k

        def cross(p, q, nx=nx, ny=ny, k=k):
            dp = nx * p[0] + ny * p[1] - k
            dq = nx * q[0] + ny * q[1] - k
            t = dp / (dp - dq)
            return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

        res = _clip(res, inside, cross)
        if not res:
            return []
    return res


def rounded(ps, r, steps=3):
    """A polygon with its corners rounded off (worn stone)."""
    outp = []
    n = len(ps)
    for i in range(n):
        p0, p1, p2 = ps[i - 1], ps[i], ps[(i + 1) % n]
        a = (p0[0] - p1[0], p0[1] - p1[1])
        b = (p2[0] - p1[0], p2[1] - p1[1])
        la, lb = math.hypot(*a) or 1, math.hypot(*b) or 1
        rr = min(r, la * 0.45, lb * 0.45)
        s = (p1[0] + a[0] / la * rr, p1[1] + a[1] / la * rr)
        e = (p1[0] + b[0] / lb * rr, p1[1] + b[1] / lb * rr)
        for k in range(steps + 1):
            t = k / steps
            # quadratic through the corner
            x = (1 - t) ** 2 * s[0] + 2 * (1 - t) * t * p1[0] + t * t * e[0]
            y = (1 - t) ** 2 * s[1] + 2 * (1 - t) * t * p1[1] + t * t * e[1]
            outp.append((x, y))
    return outp


def wobble(ps, R, amt, step=10):
    """Edges broken up a little: extra points along each edge, nudged in or out."""
    outp = []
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
            outp.append((x, y))
    return outp


def rect_poly(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


# ───────────── stones ─────────────

LIGHT = (-0.6, -0.8)  # from the upper left, as the game's ground textures are lit


class Look:
    """What one look paints over the shared layout: tone shift, wear, lichen, moss in the joints, stains."""

    def __init__(self, n, tone=0.0, warm=0.0, lichen=0.0, moss=0.0, stain=0.0, wear=0.3):
        self.n, self.tone, self.warm, self.lichen, self.moss, self.stain, self.wear = n, tone, warm, lichen, moss, stain, wear


def look_tint(c, look):
    c = shade(c, look.tone)
    if look.warm > 0:
        c = mix(c, '#e8b678', look.warm)
    elif look.warm < 0:
        c = mix(c, '#a8a69c', -look.warm)
    return c


def paint_stones(polys, R, pal, look, edge_light=0.35, edge_dark=0.35, mottle=3, speck=None, round_r=3.0, wob=0.0, grain=1.0, bedding=0):
    """
    Each stone: a fill in its own tone (gentle, low contrast), a lit edge to the upper left and a shaded one to the
    lower right, soft mottling, worn patches; then the look's lichen and stains. `polys` are the stones' outlines,
    already inset from the joint.
    """
    for i, ps in enumerate(polys):
        if len(ps) < 3:
            continue
        base = look_tint(pal[R.randrange(len(pal))], look)
        base = shade(base, R.uniform(-0.05, 0.05))
        # worn edges: the outline nudged a little, seeded by the stone (the same in every look, so the joints match)
        if wob:
            ps = wobble(ps, random.Random(i * 7919 + 17), wob, 9)
        shape = rounded(ps, round_r) if round_r else ps
        poly(shape, base)
        cx, cy = centroid(ps)
        n = len(shape)
        span = max(math.hypot(p[0] - cx, p[1] - cy) for p in ps)
        # lit and shaded rims, a hair inside the outline
        for k in range(n):
            a, b = shape[k], shape[(k + 1) % n]
            ex, ey = b[0] - a[0], b[1] - a[1]
            ln = math.hypot(ex, ey)
            if ln < 0.5:
                continue
            nx, ny = ey / ln, -ex / ln
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            if nx * (mx - cx) + ny * (my - cy) < 0:
                nx, ny = -nx, -ny
            f = nx * LIGHT[0] + ny * LIGHT[1]
            ia = (a[0] - nx * 1.6, a[1] - ny * 1.6)
            ib = (b[0] - nx * 1.6, b[1] - ny * 1.6)
            if f > 0.25:
                stroke([ia, ib], shade(base, 0.35), 2.2, 'pencil', edge_light * f)
            elif f < -0.25:
                stroke([ia, ib], shade(base, -0.35), 2.4, 'pencil', edge_dark * -f)
        # mottling: soft lighter and darker clouds inside the stone
        for _ in range(mottle):
            px = cx + R.uniform(-0.45, 0.45) * span
            py = cy + R.uniform(-0.45, 0.45) * span
            dab(px, py, shade(base, R.choice([-0.09, 0.08, 0.12])), span * R.uniform(0.35, 0.7), 'sponge', 0.22)
        # grain: fine light and dark specks over the face of the stone
        for _ in range(int(span * span / 26 * grain)):
            px = cx + R.uniform(-0.75, 0.75) * span
            py = cy + R.uniform(-0.75, 0.75) * span
            if inside_poly(ps, px, py, 1.5):
                dab(px, py, shade(base, R.choice([-0.16, -0.1, 0.1, 0.16])), R.uniform(1.0, 1.8), 'pencil', R.uniform(0.25, 0.5))
        # bedding: a faint line or two along the stone, where it split from the quarry
        for _ in range(bedding):
            yy = cy + R.uniform(-0.4, 0.4) * span
            x0 = min(p[0] for p in ps) + 3
            x1 = max(p[0] for p in ps) - 3
            if x1 - x0 > 8:
                pts = [(x, yy + R.uniform(-0.8, 0.8)) for x in frange(x0, x1, 10)]
                stroke(pts, shade(base, R.choice([-0.12, 0.1])), R.uniform(1.2, 2.2), 'dry-brush', 0.35)
        # worn: a paler patch where feet go
        if R.random() < look.wear:
            dab(cx + R.uniform(-0.2, 0.2) * span, cy + R.uniform(-0.2, 0.2) * span, shade(base, 0.12), span * 0.7, 'soft', 0.22)
        if speck:
            for _ in range(int(span * span / 60)):
                px = cx + R.uniform(-0.7, 0.7) * span
                py = cy + R.uniform(-0.7, 0.7) * span
                if inside_poly(ps, px, py, 2.5):
                    dab(px, py, R.choice(speck), R.uniform(1.2, 2.2), 'marker', R.uniform(0.35, 0.7))
        # the look: lichen rosettes, a stain
        if R.random() < look.lichen:
            for _ in range(R.randint(1, 3)):
                px = cx + R.uniform(-0.5, 0.5) * span
                py = cy + R.uniform(-0.5, 0.5) * span
                if inside_poly(ps, px, py, 4):
                    r = R.uniform(3, 7)
                    dab(px, py, R.choice(['#d8d3a0', '#c9c58e', '#e2dcae']), r * 2, 'sponge', 0.5)
                    dab(px, py, '#bdb47c', r, 'marker', 0.35)
        if R.random() < look.stain:
            dab(cx + R.uniform(-0.3, 0.3) * span, cy + R.uniform(-0.3, 0.3) * span, shade(base, -0.18), span * R.uniform(0.6, 1.0), 'soft', 0.2)


def inside_poly(ps, x, y, margin=0.0):
    """Inside a convex-ish polygon, at least `margin` from its edges (by the centroid test, good enough here)."""
    cx, cy = centroid(ps)
    n = len(ps)
    for i in range(n):
        a, b = ps[i], ps[(i + 1) % n]
        ex, ey = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ex, ey) or 1
        nx, ny = -ey / ln, ex / ln
        if nx * (cx - a[0]) + ny * (cy - a[1]) < 0:
            nx, ny = -nx, -ny
        if nx * (x - a[0]) + ny * (y - a[1]) < margin:
            return False
    return True


def paint_joints(lines, R, joint, look, width):
    """The joints: grit in the mortar, and in mossy looks green moss along some of them."""
    for a, b in lines:
        if R.random() < 0.35:
            stroke([a, b], shade(joint, R.choice([-0.12, 0.1])), width * 0.8, 'chalk', 0.35)
        if R.random() < look.moss:
            t0 = R.uniform(0, 0.5)
            t1 = min(1, t0 + R.uniform(0.25, 0.6))
            p = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0)
            q = (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            stroke([p, q], R.choice(['#7f8f4e', '#8d9a58', '#73834a']), width * 1.4, 'chalk', 0.55)
            stroke([p, q], '#a7b26a', width * 0.6, 'pencil', 0.35)


def edges_of(polys):
    """Each polygon's edges as joint lines (centre lines of the joints, before inset)."""
    res = []
    for ps in polys:
        for i in range(len(ps)):
            res.append((ps[i], ps[(i + 1) % len(ps)]))
    return res


def joint_points(lines, every):
    """Points along the joints (tile 0..1, wrapped), `every` px apart, for the game's moss and tiny flowers."""
    pts = set()
    for a, b in lines:
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(ln / every))
        for j in range(k):
            t = (j + 0.5) / k
            x = (a[0] + (b[0] - a[0]) * t) % S
            y = (a[1] + (b[1] - a[1]) * t) % S
            pts.add((round(x / S, 4), round(y / S, 4)))
    return sorted(pts)


# ───────────── layouts (seeded by the style, the same in every look) ─────────────

def courses(R, heights, wmin, wmax, shift=True):
    """Rectangular flags in courses: each row its own height, flags of random width, rows offset (random bond)."""
    polys = []
    y = 0.0
    hs = []
    total = 0
    while total < S:
        h = R.choice(heights)
        hs.append(h)
        total += h
    # the rows must add up to the tile exactly: stretch them to fit
    k = S / total
    for h in hs:
        h *= k
        x = R.uniform(0, wmax) if shift else 0
        start = x
        while x < start + S - 1:
            w = R.uniform(wmin, wmax)
            if start + S - (x + w) < wmin * 0.7:
                w = start + S - x
            polys.append(rect_poly(x, y, min(w, start + S - x), h))
            x += w
        y += h
    return polys


def voronoi(R, g, jitter=0.8):
    """Periodic Voronoi cells (crazy paving): seeds on a jittered g × g grid, each cell clipped by its neighbours."""
    cell = S / g
    seeds = [((i + 0.5 + R.uniform(-jitter, jitter) * 0.5) * cell, (j + 0.5 + R.uniform(-jitter, jitter) * 0.5) * cell) for j in range(g) for i in range(g)]
    polys = []
    for si, (sx, sy) in enumerate(seeds):
        ps = rect_poly(sx - cell * 2, sy - cell * 2, cell * 4, cell * 4)
        for tj, (tx, ty) in enumerate(seeds):
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    if tj == si and ox == 0 and oy == 0:
                        continue
                    qx, qy = tx + ox, ty + oy
                    if abs(qx - sx) > cell * 3 or abs(qy - sy) > cell * 3:
                        continue
                    mx, my = (sx + qx) / 2, (sy + qy) / 2
                    nx, ny = sx - qx, sy - qy

                    def inside(p, mx=mx, my=my, nx=nx, ny=ny):
                        return (p[0] - mx) * nx + (p[1] - my) * ny >= 0

                    def cross(p, q, mx=mx, my=my, nx=nx, ny=ny):
                        dp = (p[0] - mx) * nx + (p[1] - my) * ny
                        dq = (q[0] - mx) * nx + (q[1] - my) * ny
                        t = dp / (dp - dq)
                        return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

                    ps = _clip(ps, inside, cross)
        polys.append(ps)
    return polys


def herringbone(u):
    """90° herringbone of 2u × u bricks: a horizontal brick and a vertical one per step along the diagonal, the
    staircases repeating every 4u (checked by rasterising in check_cover)."""
    n = round(S / u)
    assert n % 4 == 0, n
    polys = []
    for m in range(-n // 4 - 3, n // 4 + 3):
        for k in range(-4, n + 4):
            x = (k + 4 * m) * u
            y = k * u
            for p in (rect_poly(x, y, 2 * u, u), rect_poly(x, y + u, u, 2 * u)):
                xs = [q[0] for q in p]
                ys = [q[1] for q in p]
                if max(xs) <= 0 or min(xs) >= S or max(ys) <= 0 or min(ys) >= S:
                    continue
                polys.append(p)
    return _unique_mod(polys)


def basketweave(u):
    """Pairs of 2u × u bricks in 2u squares, each square turned to its neighbours."""
    n = round(S / (2 * u))
    polys = []
    for j in range(n):
        for i in range(n):
            x, y = i * 2 * u, j * 2 * u
            if (i + j) % 2 == 0:
                polys += [rect_poly(x, y, 2 * u, u), rect_poly(x, y + u, 2 * u, u)]
            else:
                polys += [rect_poly(x, y, u, 2 * u), rect_poly(x + u, y, u, 2 * u)]
    return polys


def _unique_mod(polys):
    """Drops copies of a brick a whole tile over (the wrap paints them anyway)."""
    seen = set()
    res = []
    for p in polys:
        key = (round(min(q[0] for q in p)) % S, round(min(q[1] for q in p)) % S, round(max(q[0] for q in p) - min(q[0] for q in p)))
        if key in seen:
            continue
        seen.add(key)
        res.append(p)
    return res


def check_cover(polys):
    """Every pixel of the tile is covered once (bricks); fails loudly on a gap or an overlap."""
    import numpy as np
    m = np.zeros((S, S), dtype=int)
    for p in polys:
        x0, y0 = round(min(q[0] for q in p)), round(min(q[1] for q in p))
        x1, y1 = round(max(q[0] for q in p)), round(max(q[1] for q in p))
        for y in range(y0, y1):
            for x in range(x0, x1):
                m[y % S, x % S] += 1
    assert m.min() == 1 and m.max() == 1, (m.min(), m.max())


# ───────────── the styles ─────────────

def px_per_m(style):
    return S / SCALE[style]


def garden_slabs(look):
    # the start paving (DEFAULT_STYLE.paving): warm sandstone flags in random courses
    R = random.Random(9161)  # the layout
    m = px_per_m('garden-slabs')
    polys = courses(R, [0.45 * m, 0.6 * m, 0.75 * m], 0.45 * m, 0.95 * m)
    return polys, 3.0, '#c9b593', ['#ecdfc6', '#e6d6b8', '#f0e5cf', '#e0cdab', '#e9dabe', '#e3d1b0'], dict(round_r=2.5, wob=1.1, bedding=2)


def crazy_paving(look):
    R = random.Random(9162)
    polys = voronoi(R, 7, 0.9)
    return polys, 4.0, '#bba987', ['#e6d8bd', '#ddcaa9', '#ebdec7', '#d6c29f', '#e2d0b2', '#d9c7a7'], dict(round_r=4, wob=1.4)


def herringbone_brick(look):
    polys = herringbone(S / 20)  # 20 cm × 10 cm bricks on 2 m
    check_cover(polys)
    return polys, 2.6, '#d9c8a8', ['#b8664b', '#c27258', '#ab5c44', '#c87d60', '#b56c51', '#bd7055'], dict(round_r=1.5, mottle=2)


def basketweave_brick(look):
    polys = basketweave(S / 20)
    check_cover(polys)
    return polys, 2.6, '#d6c4a3', ['#c47c5d', '#b96e52', '#cd8768', '#b0674b', '#c27759'], dict(round_r=1.5, mottle=2)


def cobbles(look):
    R = random.Random(9165)
    m = px_per_m('cobbles')
    polys = []
    rows = 14  # about 14 cm rows on 2 m
    h = S / rows
    for j in range(rows):
        x = R.uniform(0, h)
        start = x
        while x < start + S - 1:
            w = R.uniform(0.8, 1.25) * h
            if start + S - (x + w) < h * 0.6:
                w = start + S - x
            cx, cy = x + w / 2, j * h + h / 2
            pts = []
            for k in range(10):
                a = k / 10 * math.tau
                rx = w / 2 * R.uniform(0.86, 1.0)
                ry = h / 2 * R.uniform(0.84, 1.0)
                pts.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
            polys.append(pts)
            x += w
    del m
    return polys, 0.0, '#8f7f67', ['#c2b39c', '#cdbfa8', '#b3a48d', '#d4c7b1', '#a99a84', '#c6b597', '#bba98c'], dict(round_r=4, mottle=2, cell_inset=1.6)


def granite_setts(look):
    R = random.Random(9166)
    m = px_per_m('granite-setts')
    polys = courses(R, [0.1 * m], 0.17 * m, 0.24 * m)
    return polys, 2.4, '#978c7c', ['#bdb5aa', '#b0a89c', '#c6beb2', '#a59d91', '#b9ae9f', '#c2b6a5'], dict(round_r=2, mottle=1, wob=0.7, speck=['#8a8278', '#e6e0d6', '#6f675e', '#d2c6b4'])


def terracotta_tiles(look):
    m = px_per_m('terracotta-tiles')
    u = 0.25 * m
    n = round(S / u)
    polys = [rect_poly(i * u, j * u, u, u) for j in range(n) for i in range(n)]
    return polys, 2.6, '#e0d0b3', ['#c9744d', '#c06a46', '#d28058', '#bb6742', '#cb7a52', '#c47049'], dict(round_r=2, mottle=3)


def slate(look):
    R = random.Random(9168)
    m = px_per_m('slate')
    polys = courses(R, [0.3 * m, 0.4 * m, 0.5 * m], 0.35 * m, 0.8 * m)
    return polys, 2.0, '#5d5853', ['#77767a', '#807876', '#6e7470', '#857f84', '#7a766f', '#73737a'], dict(round_r=1.2, mottle=3, wob=0.8, bedding=3)


def stepping_stones(look):
    R = random.Random(9169)
    m = px_per_m('stepping-stones')
    polys = []
    # a loose hexagonal scatter of flat round stones, about 45 cm across, set in gravel
    cols, rows = 5, 6
    for j in range(rows):
        for i in range(cols):
            cx = (i + 0.5 + (j % 2) * 0.5) * S / cols + R.uniform(-8, 8)
            cy = (j + 0.5) * S / rows + R.uniform(-8, 8)
            r = R.uniform(0.2, 0.26) * m
            pts = [(cx + r * R.uniform(0.86, 1.0) * math.cos(k / 14 * math.tau), cy + r * R.uniform(0.8, 0.95) * math.sin(k / 14 * math.tau)) for k in range(14)]
            polys.append(pts)
    return polys, 0.0, '#c8b799', ['#e2d5bc', '#d7c8ac', '#e8dcc6', '#d0bf9f', '#dccdb1'], dict(round_r=6, mottle=3, gravel=True)


def timber_decking(look):
    R = random.Random(9170)
    m = px_per_m('timber-decking')
    polys = []
    rows = round(2 / 0.142)  # boards about 14 cm wide on 2 m
    h = S / rows
    for j in range(rows):
        x = R.uniform(0, S)
        start = x
        while x < start + S - 1:
            w = R.choice([1.0, 1.5, 2.0]) * m
            w = min(w, start + S - x)
            polys.append(rect_poly(x, j * h, w, h))
            x += w
    return polys, 2.4, '#4e3a2a', ['#b78a5d', '#c09569', '#ab7f53', '#c79f73', '#b3875a', '#bb8f62'], dict(round_r=1, mottle=0, wood=True)


STYLES = {
    'garden-slabs': garden_slabs, 'crazy-paving': crazy_paving, 'herringbone-brick': herringbone_brick,
    'basketweave-brick': basketweave_brick, 'cobbles': cobbles, 'granite-setts': granite_setts,
    'terracotta-tiles': terracotta_tiles, 'slate': slate, 'stepping-stones': stepping_stones, 'timber-decking': timber_decking,
}

# the three looks: clean and fresh; weathered (a shade darker, lichen, stains); warm and mossy
LOOK_OF = {
    0: Look(0, tone=0.02, warm=0.0, lichen=0.05, moss=0.04, stain=0.05, wear=0.35),
    1: Look(1, tone=-0.03, warm=-0.12, lichen=0.35, moss=0.1, stain=0.3, wear=0.2),
    2: Look(2, tone=0.0, warm=0.1, lichen=0.12, moss=0.4, stain=0.12, wear=0.3),
}


def paint(style, n):
    look = LOOK_OF[n]
    polys, joint_w, joint, pal, opt = STYLES[style](look)
    R = random.Random(sum(map(ord, style)) * 31 + n * 7919)  # the look's own marks
    joint = look_tint(joint, Look(0, tone=look.tone * 0.5, warm=look.warm * 0.5))
    # the ground under everything: mortar, sand, gravel or the gap under the boards
    poly(rect_poly(0, 0, S, S), joint)
    if opt.get('gravel'):
        for _ in range(2600):
            x, y = R.uniform(0, S), R.uniform(0, S)
            dab(x, y, R.choice(['#e4d7bf', '#a8977b', '#8c7d66', '#d6c6a8', '#bba98a', '#f0e6d2']), R.uniform(2.2, 4.2), 'marker', R.uniform(0.5, 0.9))
    else:
        for _ in range(40):
            dab(R.uniform(0, S), R.uniform(0, S), shade(joint, R.choice([-0.1, 0.08])), R.uniform(20, 50), 'soft', 0.25)
    inner = [inset(p, max(joint_w / 2, opt.get('cell_inset', 0))) if joint_w or opt.get('cell_inset') else p for p in polys]
    if opt.get('wood'):
        paint_boards(inner, R, pal, look)
    else:
        paint_stones(inner, R, pal, look, mottle=opt.get('mottle', 3), speck=opt.get('speck'), round_r=opt.get('round_r', 3), wob=opt.get('wob', 0), grain=opt.get('grain', 1.0), bedding=opt.get('bedding', 0))
    if not opt.get('gravel') and not opt.get('wood'):
        paint_joints(edges_of(polys), R, joint, look, max(joint_w, 2.4))
    if opt.get('gravel') and look.moss > 0.2:
        # mossy look: low green clumps in the gravel between the stones
        for _ in range(60):
            x, y = R.uniform(0, S), R.uniform(0, S)
            if not any(inside_poly(p, x, y, -3) for p in polys):
                dab(x, y, R.choice(['#7f8f4e', '#8d9a58', '#73834a']), R.uniform(6, 12), 'sponge', 0.6)


def paint_boards(boards, R, pal, look):
    """Decking: each board its own tone, grain running along it, a nail pair at each end, a darker end grain."""
    for ps in boards:
        if len(ps) < 3:
            continue
        x0 = min(p[0] for p in ps)
        x1 = max(p[0] for p in ps)
        y0 = min(p[1] for p in ps)
        y1 = max(p[1] for p in ps)
        base = shade(look_tint(pal[R.randrange(len(pal))], look), R.uniform(-0.05, 0.05))
        poly(rounded(ps, 1.0), base)
        h = y1 - y0
        # grain: long wavy pencil lines along the board
        for k in range(5):
            yy = y0 + h * (0.15 + 0.7 * k / 4) + R.uniform(-1.5, 1.5)
            amp, ph = R.uniform(0.3, 1.2), R.uniform(0, 6.28)
            pts = [(x, yy + amp * math.sin(x / R.uniform(18, 40) + ph)) for x in frange(x0 + 2, x1 - 2, 12)]
            if len(pts) > 1:
                stroke(pts, shade(base, -0.22), R.uniform(0.9, 1.6), 'pencil', R.uniform(0.15, 0.3))
        stroke([(x0 + 1, y0 + 1.6), (x1 - 1, y0 + 1.6)], shade(base, 0.25), 1.8, 'pencil', 0.35)
        stroke([(x0 + 1, y1 - 1.4), (x1 - 1, y1 - 1.4)], shade(base, -0.3), 1.8, 'pencil', 0.4)
        for xe in (x0 + 5, x1 - 5):
            for ye in (y0 + h * 0.3, y0 + h * 0.7):
                dab(xe, ye, '#5b4636', 1.8, 'marker', 0.7)
        if R.random() < look.stain:
            dab(R.uniform(x0, x1), (y0 + y1) / 2, shade(base, -0.2), h * 1.6, 'soft', 0.2)
        if R.random() < look.lichen * 0.6:
            dab(R.uniform(x0, x1), (y0 + y1) / 2, '#b8b48a', h * 0.6, 'sponge', 0.35)
        if R.random() < look.moss * 0.6:
            stroke([(x0 + 2, y1 - 1), (x0 + R.uniform(10, 40), y1 - 1)], '#7f8f4e', 2.4, 'chalk', 0.5)


def frange(a, b, step):
    res = []
    x = a
    while x < b:
        res.append(x)
        x += step
    res.append(b)
    return res


def joints(style):
    polys, *_ = STYLES[style](LOOK_OF[0])
    every = px_per_m(style) * 0.12
    if style in ('stepping-stones',):
        # the gravel between the stones: points round each stone's rim, a little outside it
        pts = []
        for ps in polys:
            cx, cy = centroid(ps)
            for k in range(0, len(ps), 2):
                x, y = ps[k]
                pts.append((round(((x + (x - cx) * 0.18) % S) / S, 4), round(((y + (y - cy) * 0.18) % S) / S, 4)))
        return sorted(set(pts))
    if style == 'timber-decking':
        return []
    return joint_points(edges_of(polys), every)


# ───────────── height (for the normal map) ─────────────

# The styles with real relief, and how their stones stand: `dome` rings of rise from the edge in, over `bevel` px
# (cobbles: most of the stone), from `low` to `high` grey; `var` how much one stone stands above or below the next.
RELIEF = {
    'crazy-paving': dict(dome=3, bevel=4, low=150, high=178, var=22),
    'herringbone-brick': dict(dome=3, bevel=2.5, low=160, high=190, var=10),
    'basketweave-brick': dict(dome=3, bevel=2.5, low=160, high=190, var=10),
    'cobbles': dict(dome=7, bevel=0.42, low=120, high=225, var=14),
    'granite-setts': dict(dome=4, bevel=3.5, low=150, high=196, var=16),
    'slate': dict(dome=2, bevel=2.5, low=160, high=182, var=26),
    'stepping-stones': dict(dome=4, bevel=6, low=168, high=205, var=12),
    'timber-decking': dict(dome=2, bevel=1.5, low=165, high=190, var=8),
}


def grey(v):
    v = max(0, min(255, round(v)))
    return f'#{v:02x}{v:02x}{v:02x}'


def paint_height(style):
    """
    A greyscale height map of the style's stones, painted with the same outlines as its colour looks: joints low,
    stones high, domed or bevelled at the edges, one stone a little above or below the next. Every look of a style
    shares it. klad_height_to_normal.py turns it into the normal map.
    """
    rl = RELIEF[style]
    polys, joint_w, _joint, _pal, opt = STYLES[style](LOOK_OF[0])
    R = random.Random(sum(map(ord, style)) * 131 + 5)
    # the bed: mortar or sand, low; gravel a rough middle
    poly(rect_poly(0, 0, S, S), grey(38))
    if opt.get('gravel'):
        for _ in range(2600):
            dab(R.uniform(0, S), R.uniform(0, S), grey(R.uniform(70, 135)), R.uniform(2.2, 4.2), 'marker', R.uniform(0.5, 0.9))
    inner = [inset(p, max(joint_w / 2, opt.get('cell_inset', 0))) if joint_w or opt.get('cell_inset') else p for p in polys]
    for i, ps in enumerate(inner):
        if len(ps) < 3:
            continue
        if opt.get('wob'):
            ps = wobble(ps, random.Random(i * 7919 + 17), opt['wob'], 9)
        round_r = 1.0 if opt.get('wood') else opt.get('round_r', 3)
        shape = rounded(ps, round_r) if round_r else ps
        lift = R.uniform(-rl['var'], rl['var'])
        cx, cy = centroid(shape)
        span = min(math.hypot(p[0] - cx, p[1] - cy) for p in shape)
        # a bevel in px, or (cobbles, below 1) a share of the stone's size: domed
        reach = rl['bevel'] * span if rl['bevel'] < 1 else min(rl['bevel'], span * 0.6)
        for k in range(rl['dome'] + 1):
            t = k / rl['dome']
            ring = inset(shape, reach * t) if k else shape
            if len(ring) < 3:
                break
            # a rounded rise: steep at the edge, flat on top
            v = rl['low'] + (rl['high'] - rl['low']) * math.sin(t * math.pi / 2) + lift
            poly(ring, grey(v))
        if opt.get('wood'):
            # grain: shallow grooves along the board
            x0, x1 = min(p[0] for p in ps), max(p[0] for p in ps)
            y0, y1 = min(p[1] for p in ps), max(p[1] for p in ps)
            for k in range(4):
                yy = y0 + (y1 - y0) * (0.2 + 0.6 * k / 3) + R.uniform(-1, 1)
                stroke([(x0 + 3, yy), (x1 - 3, yy)], grey(rl['high'] - 22 + lift), R.uniform(0.8, 1.3), 'pencil', 0.3)
        else:
            # pits and chips: a few soft dents in each stone
            for _ in range(R.randrange(1, 4)):
                a = R.uniform(0, 6.283)
                d = R.uniform(0, span * 0.6)
                dab(cx + math.cos(a) * d, cy + math.sin(a) * d, grey(rl['low'] - 10 + lift), R.uniform(3, 7), 'soft', 0.25)


if __name__ == '__main__':
    args = sys.argv[1:]
    if args == ['--list']:
        print('\n'.join(STYLES))
    elif args == ['--relief']:
        print(chr(10).join(RELIEF))
    elif len(args) == 2 and args[1] == '--height':
        paint_height(args[0])
        sys.stdout.write(chr(10).join(json.dumps(o) for o in ops) + chr(10))
    elif len(args) == 2 and args[1] == '--joints':
        json.dump(joints(args[0]), sys.stdout)
    elif len(args) == 2:
        paint(args[0], int(args[1]))
        sys.stdout.write('\n'.join(json.dumps(o) for o in ops) + '\n')
    else:
        sys.exit(__doc__)
