"""#982 (scene 38): the ivy that climbs the park's old lamp posts, painted in klad (paint.sh runs this).

`python paint.py leaf <a|b>`  prints the ops for one ivy leaf, black on clear, pointing right (the brush's pictures).
`python paint.py ivy`         prints the ops for the tile: vines climbing a 512 x 1024 canvas that wraps left to right
                              (it goes round the post), thick at the foot and thinning out toward the top, where only
                              the leading shoots reach. The bottom of the canvas is the foot of the post.
"""
import json
import math
import random
import sys

W, H = 512, 1024
# the tile's layers (klad numbers them l1, l3, l5): stems, the leaves behind, the leaves in front


def out(op):
    print(json.dumps(op))


def leaf(kind):
    # a five-lobed ivy leaf (a) and a rounder three-lobed one (b), stem at the left, tip at the right
    d = {
        'a': 'M22 64 C 16 80, 26 98, 42 98 C 46 110, 64 114, 72 100 C 88 98, 106 80, 118 64 '
             'C 106 48, 88 30, 72 28 C 64 14, 46 18, 42 30 C 26 30, 16 48, 22 64 Z',
        'b': 'M24 64 C 18 88, 46 106, 66 96 C 88 92, 104 76, 116 64 C 104 52, 88 36, 66 32 C 46 22, 18 40, 24 64 Z',
    }[kind]
    out({'op': 'add', 'node': {'id': 'leaf', 'type': 'path', 'd': d, 'fill': '#000000'}, 'in': 'l3', 'frame': 0})
    # the midrib and two side veins, cut back out of the leaf as clear lines
    out({'op': 'add', 'node': {'id': 'veins', 'type': 'path', 'd': 'M26 64 L 108 64 M 40 64 L 62 40 M 40 64 L 62 88',
                               'fill': 'none', 'stroke': {'paint': '#ffffff', 'width': 3, 'cap': 'round'}}, 'in': 'l3', 'frame': 0})


def vine_points(x0, top, amp, waves, phase, rnd):
    pts = []
    n = 40
    for i in range(n + 1):
        t = i / n
        y = H + 10 - (H + 10 - top) * t
        x = x0 + amp * math.sin(phase + t * waves * math.pi * 2) + rnd.uniform(-6, 6)
        pts.append((x, y))
    return pts


def path_of(pts):
    return 'M' + ' L '.join(f'{x:.1f} {y:.1f}' for x, y in pts)


def ivy():
    rnd = random.Random(982)
    vines = [
        vine_points(70, 30, 46, 1.6, 0.0, rnd),
        vine_points(250, 210, 58, 1.2, 1.9, rnd),
        vine_points(410, 110, 40, 1.9, 3.7, rnd),
        vine_points(160, 520, 30, 0.9, 2.4, rnd),
        vine_points(340, 640, 34, 0.8, 0.7, rnd),
    ]
    # the stems: woody and brown at the foot, greener up the shoots
    for pts in vines:
        foot = pts[: len(pts) // 2 + 1]
        shoot = pts[len(pts) // 2:]
        out({'op': 'stroke', 'layer': 'l1', 'brush': 'ink', 'size': 9, 'color': '#4b3b28', 'path': path_of(foot), 'pressure': [1, 0.9, 0.7], 'taper': [0, 20]})
        out({'op': 'stroke', 'layer': 'l1', 'brush': 'ink', 'size': 6, 'color': '#55602f', 'path': path_of(shoot), 'pressure': [0.8, 0.6, 0.2], 'taper': [0, 60]})
        # side tendrils
        for k in range(4, len(pts) - 4, 7):
            x, y = pts[k]
            s = rnd.choice([-1, 1])
            out({'op': 'stroke', 'layer': 'l1', 'brush': 'ink', 'size': 3.5, 'color': '#5a5a30',
                 'path': f'M{x:.1f} {y:.1f} Q {x + s * 22:.1f} {y - 10:.1f} {x + s * 34:.1f} {y - 30:.1f}', 'pressure': [0.8, 0.5, 0.1], 'taper': [0, 20]})

    # leaves: a dark, larger layer behind (the shade inside the ivy), then mid and lit leaves smaller on top; fewer and
    # smaller as the vine climbs
    for layer, colour, size, keep, jit in (
        ('l3', '#24421f', 64, 1.0, 26),
        ('l3', '#335f2a', 56, 0.9, 22),
        ('l5', '#4c8236', 46, 0.75, 18),
        ('l5', '#6d9f45', 36, 0.45, 14),
        ('l5', '#93bd5c', 26, 0.22, 10),
    ):
        for pts in vines:
            for k in range(0, len(pts) - 1):
                t = k / (len(pts) - 1)
                if rnd.random() > keep * (1.05 - 0.55 * t):
                    continue
                x, y = pts[k]
                x2, y2 = pts[k + 1]
                ox, oy = rnd.uniform(-jit, jit), rnd.uniform(-jit, jit)
                sz = size * (1.0 - 0.4 * t) * rnd.uniform(0.85, 1.15)
                out({'op': 'stroke', 'layer': layer, 'brush': 'ivy', 'size': round(sz, 1), 'color': colour,
                     'path': f'M{x + ox:.1f} {y + oy:.1f} L {x2 + ox:.1f} {y2 + oy:.1f}', 'pressure': [0.9, 1.0]})
    # a skirt of leaves round the foot, where the ivy is thickest
    for layer, colour, size in (('l3', '#24421f', 70), ('l5', '#4c8236', 50), ('l5', '#6d9f45', 38)):
        for _ in range(26):
            x = rnd.uniform(0, W)
            y = rnd.uniform(H - 150, H + 10)
            out({'op': 'stroke', 'layer': layer, 'brush': 'ivy', 'size': round(size * rnd.uniform(0.8, 1.2), 1), 'color': colour,
                 'path': f'M{x:.1f} {y:.1f} L {x + rnd.uniform(-20, 20):.1f} {y - rnd.uniform(10, 30):.1f}', 'pressure': [0.9, 1.0]})


if __name__ == '__main__':
    if sys.argv[1] == 'leaf':
        leaf(sys.argv[2])
    else:
        ivy()
