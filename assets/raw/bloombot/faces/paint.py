"""Bloombot's visor faces, painted with klad (JSON lines for `klad apply`): one row of 256 x 176 frames, in the order
of FACES in src/rendering/BloombotVisuals.ts. The eyes are painted white on the dark visor: the game tints them
with the battery mood colour (src/data/botMood.ts), leaf green when full through amber to red when empty.

    happy, surprised, wink, blink   the expressions it shows for a moment (reacting, emotes, blinking)
    content, tired, sad             the battery moods below happy (happy is the full-battery mood); eyes only, no
                                    eyebrows: tired is two low rounded rectangles, sad droops at the outer corners

Usage: python paint.py > ops.jsonl   (paint.sh builds the bundle and the PNG)."""
import json, math

W, H = 256, 176
FRAMES = ['happy', 'surprised', 'wink', 'blink', 'content', 'tired', 'sad']
EYE = '#ffffff'
S = 34  # eye size, as on the old sheet
out = []


def stroke(pts, size):
    # the inking pen pressed all the way, with round ends: a solid line as bright as the filled eyes (the marker
    # leaves it a fifth dimmer)
    d = 'M ' + ' L '.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    out.append({'op': 'stroke', 'layer': 'l1', 'brush': 'ink', 'size': size, 'color': EYE, 'path': d, 'taper': [0, 0], 'pressure': [1, 1]})


def fill(pts):
    out.append({'op': 'fill', 'layer': 'l1', 'polygon': [[round(x, 1), round(y, 1)] for x, y in pts], 'color': EYE})


def ellipse(cx, cy, rx, ry, n=48):
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def below(poly, y_at):
    """The part of a polygon below the line y = y_at(x) (Sutherland-Hodgman against one edge)."""
    res = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        pin, qin = p[1] >= y_at(p[0]), q[1] >= y_at(q[0])
        if pin:
            res.append(p)
        if pin != qin:
            # where p-q crosses the line (the line is straight, so solve for t)
            fp, fq = p[1] - y_at(p[0]), q[1] - y_at(q[0])
            t = fp / (fp - fq)
            res.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return res


def happy(cx, cy):
    # an arch, the eye squeezed up by a smile
    ccy, rx, ry = cy + 0.2 * S, S, 0.9 * S
    stroke([(cx + rx * math.cos(math.radians(a)), ccy + ry * math.sin(math.radians(a))) for a in range(202, 340, 6)], 0.42 * S)


def surprised(cx, cy):
    w = 0.56 * S
    stroke([(cx, cy - 0.75 * S + w / 2), (cx, cy + 0.75 * S - w / 2)], w)


def wink(cx, cy):
    stroke([(cx + 0.55 * S, cy - 0.55 * S), (cx - 0.45 * S, cy), (cx + 0.55 * S, cy + 0.55 * S)], 0.38 * S)


def blink(cx, cy):
    w = 0.24 * S
    stroke([(cx - 0.7 * S + w / 2, cy), (cx + 0.7 * S - w / 2, cy)], w)


def content(cx, cy):
    # calm round eyes: rounder and smaller than the tall surprised ones
    fill(ellipse(cx, cy, 0.5 * S, 0.6 * S))


def rounded_rect(cx, cy, w, h, r, n=8):
    """A rounded rectangle about (cx, cy), its corners quarter circles of radius r."""
    pts = []
    for qx, qy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oy = cx + qx * (w / 2 - r), cy + qy * (h / 2 - r)
        pts += [(ox + r * math.cos(math.radians(a0 + 90 * i / n)), oy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return pts


def tired(cx, cy, side):
    # owner, 1 Dec: no eyebrows, just two rounded rectangles: low, wide, sleepy eyes
    fill(rounded_rect(cx, cy + 0.15 * S, 1.3 * S, 0.62 * S, 0.22 * S))


def sad(cx, cy, side):
    """A round eye cut off by a lid line that tips down toward the outer corner (`side` -1 for the left eye):
    droopy, sad. No eyebrow (owner, 1 Dec)."""
    ecy, r = cy + 0.1 * S, 0.72 * S
    lid = lambda x: ecy - 0.4 * S + 0.42 * (x - cx) * side
    fill(below(ellipse(cx, ecy, r, r * 1.05), lid))


for i, kind in enumerate(FRAMES):
    ox = i * W
    left, right, cy = ox + W * 0.32, ox + W * 0.68, H * 0.5
    if kind == 'happy':
        happy(left, cy); happy(right, cy)
    elif kind == 'surprised':
        surprised(left, cy); surprised(right, cy)
    elif kind == 'wink':
        happy(left, cy); wink(right, cy)
    elif kind == 'blink':
        blink(left, cy); blink(right, cy)
    elif kind == 'content':
        content(left, cy); content(right, cy)
    elif kind == 'tired':
        tired(left, cy, -1); tired(right, cy, 1)
    else:
        sad(left, cy, -1); sad(right, cy, 1)

# the soft glow round the eyes, as an LED behind glass
out.append({'op': 'set', 'id': 'l1', 'effects': [{'glow': {'radius': 9, 'strength': 0.9}}]})
print('\n'.join(json.dumps(o) for o in out))
