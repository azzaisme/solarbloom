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
            # every copy reaching into [0, 1.5 S]: the tile, and the half-tile-over render the seam check compares
            if min(xs) + ox - m > 1.5 * S or max(xs) + ox + m < 0 or min(ys) + oy - m > 1.5 * S or max(ys) + oy + m < 0:
                continue
            d = 'M ' + ' L '.join(f'{x + ox + O:.1f} {y + oy + O:.1f}' for x, y in pts)
            out.append({'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': size, 'color': color, 'path': d, 'opacity': opacity})


def dab(R, brush, lo, hi, colours, opacity, n, stretch=6):
    for _ in range(n):
        x, y = R.uniform(0, S), R.uniform(0, S)
        stroke(brush, R.uniform(lo, hi), R.choice(colours), [(x, y), (x + R.uniform(-stretch, stretch), y + R.uniform(-stretch / 2, stretch / 2))], opacity)


def clay():
    """Fired clay: broad soft clouds lighter and darker (where the kiln was hotter), a sand speckle, and dark flecks
    of grit burnt into the face. (klad's soft and pencil brushes read far lighter than their opacity, so the marks
    are strong here.)"""
    R = random.Random(9200)
    dab(R, 'soft', 40, 90, ['#fbf4ec', '#c9ad98', '#bf9f88', '#f3e6da'], 0.9, 30, 30)
    dab(R, 'soft', 12, 26, ['#fffaf4', '#b8957c', '#d8c0ac'], 0.9, 70, 12)
    dab(R, 'pencil', 1.2, 2.4, ['#9a7a64', '#fffaf4', '#8c6c56'], 1.0, 700, 1.5)
    dab(R, 'pencil', 1.8, 3.2, ['#5e4636', '#6a5040'], 1.0, 70, 1)


def stone():
    """A dressed limestone face: soft lighter and darker patches, diagonal tooling lines from the mason's chisel,
    and small dark pits."""
    R = random.Random(9201)
    dab(R, 'soft', 50, 100, ['#fbf9f4', '#cfc8bc', '#c4bcae', '#efebe4'], 0.9, 26, 30)
    for _ in range(140):  # tooling: short parallel strokes across the face
        x, y = R.uniform(0, S), R.uniform(0, S)
        L = R.uniform(10, 26)
        stroke('pencil', R.uniform(1.0, 1.8), R.choice(['#a9a194', '#ffffff', '#b8b0a3']), [(x, y), (x + L * 0.5, y + L)], R.uniform(0.8, 1.0))
    dab(R, 'pencil', 1.4, 2.6, ['#7e766b', '#8a8276'], 1.0, 160, 0.8)
    dab(R, 'soft', 8, 16, ['#bdb5a8', '#ffffff'], 0.8, 50, 8)


{'clay': clay, 'stone': stone}[sys.argv[1]]()
for op in out:
    print(json.dumps(op))
