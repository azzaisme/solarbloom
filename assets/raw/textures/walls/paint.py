"""#856 (epic #843): paints the pictures hung on the house's walls with klad brush strokes (JSON lines for
`klad apply`): the three little paintings a framed picture shows, the picture an empty photo frame shows, and the
pennant's felt. Each is drawn on a canvas a margin bigger all round than the picture (klad 0.2.0 mis-draws dabs
centred at negative coordinates), the picture its middle (paint.sh renders that region).
Usage: python paint.py <painting-hills|painting-flowers|painting-sea|painting-house|pennant> > ops.jsonl"""
import json, math, random, sys

W, H = 256, 192  # a picture, 4 by 3 (the frames' openings are about that)
M = 32  # the margin round it
out = []


def P(x, y):
    return f'{x + M:.1f} {y + M:.1f}'


def stroke(brush, size, color, pts, opacity=1.0, pressure=None):
    op = {'op': 'stroke', 'layer': 'l1', 'brush': brush, 'size': size, 'color': color, 'path': 'M ' + ' L '.join(P(x, y) for x, y in pts), 'opacity': opacity}
    if pressure:
        op['pressure'] = [float(v) for v in pressure.split(',')]
    out.append(op)


def fill(color, pts):
    out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round(x + M, 1), round(y + M, 1)] for x, y in pts], 'color': color})


def wash(R, color, y0, y1, size=18, opacity=0.5, wob=3.0):
    """Broad loose horizontal strokes across the picture between y0 and y1: a sky, a field, water."""
    y = y0
    while y < y1:
        pts = [(x, y + wob * math.sin(x / 37 + y)) for x in range(-12, W + 13, 10)]
        stroke('flat-bristle', size, color, pts, opacity)
        y += size * 0.55 + R.uniform(-1, 2)


def hill(R, base, top, col, shade, phase):
    """A rolling hill: a filled shape along a wave, dabbed over in its own greens."""
    pts = [(x, top + 14 * math.sin(x / 48 + phase) + 6 * math.sin(x / 19 + phase * 2)) for x in range(-4, W + 5, 8)]
    fill(col, [(-4, base)] + pts + [(W + 4, base)])
    for _ in range(28):
        x = R.uniform(0, W)
        y = top + 14 * math.sin(x / 48 + phase) + R.uniform(6, base - top)
        stroke('round-bristle', R.uniform(5, 10), R.choice([shade, col]), [(x, y), (x + R.uniform(8, 18), y + R.uniform(-1.5, 1.5))], 0.55)


def tree(R, x, y, s):
    stroke('round-bristle', 2.6 * s, '#6b4a2e', [(x, y), (x + 0.5, y - 10 * s)], 0.95)
    for _ in range(7):
        dx, dy = R.uniform(-6, 6) * s, R.uniform(-20, -10) * s
        stroke('oil', R.uniform(7, 10) * s, R.choice(['#4f7d3a', '#5f9343', '#3f6a2f']), [(x + dx, y + dy), (x + dx + 2, y + dy - 1)], 0.95)


def painting_hills():
    """The park's hills on a fair day: a pale sky with a cloud, three hills going back, a path and two trees."""
    R = random.Random(8561)
    wash(R, '#bcd8ea', 0, 90, 16, 0.7)
    wash(R, '#e6f0f2', 50, 95, 12, 0.5)
    for cx, cy in [(64, 30), (180, 22)]:  # clouds
        for i in range(6):
            stroke('round-bristle', R.uniform(12, 18), '#ffffff', [(cx + i * 7 - 18, cy + R.uniform(-4, 4)), (cx + i * 7 - 12, cy + R.uniform(-3, 3))], 0.95)
    stroke('soft', 26, '#fff3c4', [(214, 40), (216, 40)], 0.9)  # the sun's haze
    stroke('oil', 12, '#fbe59a', [(214, 40), (215, 40)], 1.0)
    hill(R, H, 86, '#9cc27a', '#b5d08e', 0.4)
    hill(R, H, 112, '#7fae5e', '#94bf6d', 2.1)
    hill(R, H, 146, '#5f9446', '#71a653', 4.0)
    # a path winding down the near hill
    pts = [(150 + 30 * math.sin(t / 9), 120 + t * 3.4) for t in range(0, 22)]
    stroke('round-bristle', 7, '#e8d2a8', pts, 0.9, '0.3,1,1')
    tree(R, 52, 156, 2.2)
    tree(R, 92, 124, 1.4)
    for _ in range(40):  # flowers in the grass
        x, y = R.uniform(0, W), R.uniform(152, H - 4)
        stroke('oil', 2.4, R.choice(['#f6e27a', '#ffffff', '#f2a6b4']), [(x, y), (x + 0.6, y)], 0.95)


def painting_flowers():
    """A jug of flowers on a table, against a warm wall."""
    R = random.Random(8562)
    wash(R, '#e9cfa4', 0, 140, 20, 0.8, 1.5)
    wash(R, '#f1dcb8', 10, 120, 12, 0.35, 2.5)
    fill('#a8754a', [(-4, 140), (W + 4, 140), (W + 4, H + 4), (-4, H + 4)])  # the table
    wash(R, '#b9875a', 146, H, 10, 0.6, 0.8)
    stroke('pencil', 1.6, '#7c5434', [(-4, 141), (W + 4, 141)], 0.8)
    # the jug
    jug = [(104, 150), (100, 124), (104, 104), (114, 96), (142, 96), (152, 104), (156, 124), (152, 150)]
    fill('#5b86b0', jug)
    stroke('round-bristle', 6, '#7aa3c9', [(110, 104), (108, 126), (112, 144)], 0.7)
    stroke('round-bristle', 5, '#3f6890', [(150, 108), (152, 130), (148, 146)], 0.7)
    stroke('round-bristle', 4, '#5b86b0', [(155, 108), (168, 112), (166, 128), (154, 134)], 0.95)  # its handle
    stroke('soft', 10, '#7d5a3d', [(98, 152), (158, 152)], 0.35)  # its shadow on the table
    # stems, then the heads
    heads = []
    for i in range(11):
        a = -1.2 + i * 0.24 + R.uniform(-0.08, 0.08)
        L = R.uniform(46, 76)
        x1, y1 = 128 + math.sin(a) * L, 100 - math.cos(a) * L
        stroke('round-bristle', 2.2, '#4f7d3a', [(128 + R.uniform(-8, 8), 102), ((128 + x1) / 2 + R.uniform(-4, 4), (100 + y1) / 2), (x1, y1)], 0.9)
        heads.append((x1, y1))
    for x, y in heads:
        c = R.choice(['#e2575f', '#f3c84c', '#f7f2ec', '#e889a8', '#e67a3c'])
        for k in range(6):
            a = k / 6 * 6.283 + R.uniform(0, 0.4)
            stroke('oil', R.uniform(6, 8), c, [(x, y), (x + math.cos(a) * 6, y + math.sin(a) * 6)], 0.95)
        stroke('oil', 4, '#7a5520' if c != '#f3c84c' else '#b5651e', [(x, y), (x + 0.5, y)], 1.0)
    for _ in range(9):  # leaves
        x, y = R.uniform(96, 160), R.uniform(70, 104)
        stroke('oil', 6, R.choice(['#5f9343', '#4f7d3a']), [(x, y), (x + R.uniform(-9, 9), y + R.uniform(-4, 4))], 0.9)
    for x, y in [(60, 146), (196, 150)]:  # fallen petals
        stroke('oil', 4, '#e2575f', [(x, y), (x + 3, y + 1)], 0.9)


def painting_sea():
    """The sea from the beach: sky, a far headland, the water, a little boat, the sand."""
    R = random.Random(8563)
    wash(R, '#cfe3ef', 0, 84, 16, 0.75)
    wash(R, '#f3e6d6', 56, 86, 10, 0.5)
    fill('#8fa9a0', [(-4, 86), (30, 72), (70, 66), (104, 78), (120, 86)])  # the headland
    fill('#4f8fb3', [(-4, 86), (W + 4, 86), (W + 4, 150), (-4, 150)])
    y = 88
    while y < 150:  # the water's light and dark bands
        for _ in range(4):
            x = R.uniform(-10, W)
            stroke('flat-bristle', R.uniform(3, 6), R.choice(['#6fa8c8', '#3f7ca0', '#9cc6da']), [(x, y), (x + R.uniform(30, 70), y + R.uniform(-0.6, 0.6))], 0.7)
        y += R.uniform(4, 7)
    # the boat: a hull and a sail
    fill('#8a5a36', [(162, 112), (198, 112), (192, 120), (168, 120)])
    fill('#fbf6ec', [(180, 74), (180, 110), (198, 110)])
    fill('#e3d9c6', [(178, 82), (178, 110), (166, 110)])
    stroke('pencil', 1.4, '#5a3a22', [(179.5, 72), (179.5, 113)], 0.9)
    # the sand and the edge of the waves
    fill('#ead7b0', [(-4, 150), (W + 4, 146), (W + 4, H + 4), (-4, H + 4)])
    wash(R, '#e0c898', 156, H, 9, 0.55, 1.2)
    stroke('round-bristle', 5, '#ffffff', [(x, 149 - 2 * math.sin(x / 14)) for x in range(-4, W + 5, 8)], 0.85)
    for _ in range(4):  # gulls
        x, y = R.uniform(30, 230), R.uniform(16, 50)
        stroke('pencil', 1.6, '#55606a', [(x - 5, y), (x - 2, y - 2.5), (x, y), (x + 2, y - 2.5), (x + 5, y)], 0.9)


def painting_house():
    """What an empty photo frame shows: a little picture of the house in its garden, sunny, as a child might paint."""
    R = random.Random(8564)
    wash(R, '#bfdcef', 0, 120, 18, 0.75)
    stroke('soft', 30, '#fff1b8', [(40, 34), (42, 34)], 0.9)
    stroke('oil', 16, '#f8d65a', [(40, 34), (41, 34)], 1.0)
    for k in range(10):  # the sun's rays
        a = k / 10 * 6.283
        stroke('round-bristle', 2.4, '#f8d65a', [(40 + math.cos(a) * 13, 34 + math.sin(a) * 13), (40 + math.cos(a) * 21, 34 + math.sin(a) * 21)], 0.9)
    fill('#86b86a', [(-4, 132), (W + 4, 124), (W + 4, H + 4), (-4, H + 4)])
    wash(R, '#97c678', 140, H, 9, 0.5, 1.4)
    # the house: cream walls, a red roof, a door and two windows
    fill('#f3e3c4', [(92, 136), (92, 94), (176, 94), (176, 136)])
    fill('#c9573f', [(84, 96), (134, 58), (184, 96)])
    stroke('round-bristle', 4, '#a8412e', [(86, 96), (134, 60), (182, 96)], 0.8)
    fill('#8a5a36', [(126, 136), (126, 110), (142, 110), (142, 136)])
    for x0 in (100, 152):
        fill('#9fd0e8', [(x0, 104), (x0 + 16, 104), (x0 + 16, 120), (x0, 120)])
        stroke('pencil', 1.4, '#ffffff', [(x0 + 8, 104), (x0 + 8, 120)], 0.9)
        stroke('pencil', 1.4, '#ffffff', [(x0, 112), (x0 + 16, 112)], 0.9)
    stroke('round-bristle', 5, '#e8d2a8', [(134, 137), (130, 160), (120, H + 2)], 0.9)  # the path to the door
    for _ in range(30):  # flowers
        x, y = R.uniform(0, W), R.uniform(140, H - 4)
        stroke('oil', 3, R.choice(['#f6e27a', '#ffffff', '#f2a6b4', '#e2575f']), [(x, y), (x + 0.6, y)], 0.95)
    tree(R, 214, 132, 1.5)


def pennant():
    """The pennant's felt: a deep red with a soft nap, a cream stitched border along the triangle's two long edges,
    and a cream flower near its wide end. The game cuts a triangle from it: wide at the left, its point at the
    middle of the right edge."""
    R = random.Random(8565)
    for _ in range(260):  # the felt's nap
        x, y = R.uniform(0, W), R.uniform(0, H)
        stroke('soft', R.uniform(6, 14), R.choice(['#b8403a', '#c44b42', '#a9372f']), [(x, y), (x + R.uniform(-3, 3), y + R.uniform(-3, 3))], 0.35)
    for _ in range(300):
        x, y = R.uniform(0, W), R.uniform(0, H)
        stroke('pencil', 0.8, R.choice(['#d8645a', '#8f2d27']), [(x, y), (x + R.uniform(-2, 2), y + R.uniform(-2, 2))], 0.5)
    # the stitching, just inside the edges the triangle keeps: top-left to the point, bottom-left to the point
    inset = 10
    for (x0, y0) in [(0, inset), (0, H - inset)]:
        x1, y1 = W - 2 * inset, H / 2
        n = 26
        for i in range(n):
            t0, t1 = i / n, (i + 0.55) / n
            stroke('marker', 3.2, '#f6ecd8', [(x0 + 6 + (x1 - x0) * t0, y0 + (y1 - y0) * t0), (x0 + 6 + (x1 - x0) * t1, y0 + (y1 - y0) * t1)], 0.95)
    stroke('marker', 3.2, '#f6ecd8', [(6, inset), (6, H - inset)], 0.95)
    # a flower near the wide end
    cx, cy = 64, H / 2
    for k in range(5):
        a = k / 5 * 6.283 - 1.57
        stroke('oil', 16, '#f6ecd8', [(cx, cy), (cx + math.cos(a) * 15, cy + math.sin(a) * 15)], 0.95)
    stroke('oil', 10, '#f3c84c', [(cx, cy), (cx + 0.5, cy)], 1.0)


{
    'painting-hills': painting_hills,
    'painting-flowers': painting_flowers,
    'painting-sea': painting_sea,
    'painting-house': painting_house,
    'pennant': pennant,
}[sys.argv[1]]()
for op in out:
    print(json.dumps(op))
