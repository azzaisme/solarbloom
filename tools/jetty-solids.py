"""#980 follow-up: what of the jetty model stands above its deck (posts, ropes, the coil), as solid cells, for the
line of sight and the scene camera.

Reads assets/raw/models/final/jetty.glb, samples its triangles above the deck densely, marks the 0.2 m cells (the
model's own metres) they touch, joins each column's touching cells into runs, and writes src/data/jettySolids.ts.
Run it again whenever jetty.glb changes:

    python tools/jetty-solids.py
"""
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GLB = ROOT / 'assets/raw/models/final/jetty.glb'
OUT = ROOT / 'src/data/jettySolids.ts'
# the deck is 1.7 m up the model; planks and their edges stay under DECK + 0.08
DECK = 1.7
ABOVE = DECK + 0.08
CELL = 0.2


def read_glb(path):
    d = path.read_bytes()
    jl = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + jl])
    bo = 20 + jl
    bl = struct.unpack_from('<I', d, bo)[0]
    b = d[bo + 8:bo + 8 + bl]
    return js, b


def accessor(js, b, i):
    a = js['accessors'][i]
    bv = js['bufferViews'][a['bufferView']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    fmt = {5126: 'f', 5125: 'I', 5123: 'H', 5121: 'B'}[a['componentType']]
    size = struct.calcsize('<' + fmt)
    stride = bv.get('byteStride', size * n)
    return [struct.unpack_from('<' + fmt * n, b, off + k * stride) for k in range(a['count'])]


def main():
    js, b = read_glb(GLB)
    cells = set()
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            pos = accessor(js, b, prim['attributes']['POSITION'])
            idx = [i[0] for i in accessor(js, b, prim['indices'])] if 'indices' in prim else list(range(len(pos)))
            for t in range(0, len(idx), 3):
                p = [pos[idx[t]], pos[idx[t + 1]], pos[idx[t + 2]]]
                if max(q[1] for q in p) < ABOVE:
                    continue
                # enough samples that no two are further apart than half a cell
                span = max(max(abs(p[i][k] - p[j][k]) for k in range(3)) for i in range(3) for j in range(3))
                n = max(1, int(span / (CELL / 2)) + 1)
                for u in range(n + 1):
                    for v in range(n + 1 - u):
                        w = n - u - v
                        x, y, z = ((p[0][k] * u + p[1][k] * v + p[2][k] * w) / n for k in range(3))
                        if y < ABOVE:
                            continue
                        cells.add((int(x // CELL), int(z // CELL), int(y // CELL)))
    cols = {}
    for x, z, y in cells:
        cols.setdefault((x, z), []).append(y)
    runs = []
    for (x, z), ys in sorted(cols.items()):
        ys.sort()
        lo = prev = ys[0]
        for y in ys[1:] + [None]:
            if y is not None and y == prev + 1:
                prev = y
                continue
            runs.append((x, z, lo, prev))
            if y is not None:
                lo = prev = y
    rows = ',\n'.join('  [' + ', '.join(str(n) for n in r) + ']' for r in runs)
    OUT.write_text(
        '// Made by tools/jetty-solids.py from assets/raw/models/final/jetty.glb: do not edit by hand, run it again.\n'
        '/**\n'
        ' * #980 follow-up: what of the jetty model stands above its deck (its rope posts, its ropes, the coil), as\n'
        f' * {CELL} m cells of the model\'s own metres: each row is a column (x and z cell) and the run of cells up it\n'
        ' * (from, to, inclusive) that something touches.\n'
        ' */\n'
        f'export const JETTY_SOLID_CELL = {CELL};\n'
        'export const JETTY_SOLID_RUNS: readonly (readonly [number, number, number, number])[] = [\n'
        f'{rows},\n'
        '];\n',
        encoding='utf-8',
        newline='\n',
    )
    print(f'{len(cells)} cells, {len(runs)} runs -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
