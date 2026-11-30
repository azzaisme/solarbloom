"""#920: paints the edging's faces with klad brush strokes (JSON lines for `klad apply`): the fired clay of a brick
and the tooled face of a dressed stone block. Each edging piece is its own box in the game (the joints are real
gaps), so these are the surface of one piece, with no joints in them: light warm greys the game tints with the
piece's own colour. Timber edging uses the house's wood tile.

The tile is 256 px, drawn in the middle of a 768 px canvas made without --wrap, with a copy of every mark a tile over
wherever it reaches past an edge (see stroke), so it repeats with no seam (klad 0.2.0's --wrap drops a dab's
overhang). Usage: python paint.py <clay|stone> > ops.jsonl"""
import json, random, sys

S = 256
O = S  # where the tile starts on the canvas
out = []


def stroke(brush, size, color, pts, opacity=1.0):
    m = size / 2 + 2
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if min(xs) + ox - m > S or max(xs) + ox + m < 0 or min(ys) + oy - m > S or max(ys) + oy + m < 0:
                continue
            d = 'M ' + ' L '.join(f'{x + ox + O:.1f} {y + oy + O:.1f}' for x, y in pts)
            out.append({'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': size, 'color': color, 'path': d, 'opacity': opacity})


def dab(R, brush, lo, hi, colours, opacity, n, stretch=6):
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke(brush, R.uniform(lo, hi), R.choice(colours), [(x, y), (x + R.uniform(-stretch, stretch), y + R.uniform(-stretch / 2, stretch / 2))], opacity)


def clay():
    """Fired clay: broad soft clouds a shade lighter and darker (where the kiln was hotter), a fine sand speckle,
    and a few dark flecks of grit burnt into the face."""
    R = random.Random(9200)
    dab(R, 'soft', 40, 90, ['#f6efe8', '#e2d4c8', '#d8c6b6', '#efe3d8'], 0.35, 26, 30)
    dab(R, 'soft', 12, 26, ['#fbf6f0', '#cdb8a6', '#e6d8cc'], 0.4, 60, 12)
    dab(R, 'pencil', 1.0, 2.2, ['#b59a86', '#fffaf4', '#a8907c'], 0.75, 520, 1.5)
    dab(R, 'pencil', 1.6, 3.0, ['#8a7262', '#7d6656'], 0.85, 40, 1)


def stone():
    """A dressed limestone face: soft lighter and darker patches, fine diagonal tooling lines from the mason's
    chisel, and small dark pits."""
    R = random.Random(9201)
    dab(R, 'soft', 50, 100, ['#f4f1ea', '#e0dbd2', '#d6d0c5', '#ebe7df'], 0.35, 22, 30)
    for _ in range(90):  # tooling: short parallel strokes across the face
        x, y = R.uniform(0, S), R.uniform(0, S)
        L = R.uniform(10, 26)
        stroke('pencil', R.uniform(0.9, 1.6), R.choice(['#c9c2b6', '#fbf9f4', '#d2cbc0']), [(x, y), (x + L * 0.5, y + L)], R.uniform(0.35, 0.6))
    dab(R, 'pencil', 1.2, 2.4, ['#a39b8f', '#978f83'], 0.8, 110, 0.8)
    dab(R, 'soft', 8, 16, ['#cfc8bb', '#f8f5ef'], 0.35, 40, 8)


{'clay': clay, 'stone': stone}[sys.argv[1]]()
for op in out:
    print(json.dumps(op))
