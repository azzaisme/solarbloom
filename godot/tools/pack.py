"""List what is inside an exported .pck: python3 pack.py game.pck [--files]

With --shaders, check that every 3D shader in this project was prepared for
the first launch, and fail if any was not.
"""
import collections
import pathlib
import struct
import sys


def entries(path):
    with open(path, 'rb') as f:
        if f.read(4) != b'GDPC':
            raise SystemExit(f'{path} is not a Godot pack')
        version, = struct.unpack('<I', f.read(4))
        if version < 3:
            raise SystemExit(f'Pack version {version} is too old to read here')
        f.seek(32)
        directory, = struct.unpack('<Q', f.read(8))
        f.seek(directory)
        count, = struct.unpack('<I', f.read(4))
        for _ in range(count):
            length, = struct.unpack('<I', f.read(4))
            name = f.read(length).rstrip(b'\0').decode()
            _, size = struct.unpack('<QQ', f.read(16))
            f.read(20)
            yield name, size


if __name__ == '__main__':
    found = list(entries(sys.argv[1]))
    if '--shaders' in sys.argv:
        root = pathlib.Path(__file__).parents[1]
        wanted = sum('shader_type spatial' in p.read_text('utf8') for p in root.glob('*/*.gdshader'))
        # One folder per kind of pass, and in it one file per shader.
        ready = {name.rsplit('/', 1)[1] for name, _ in found if '/SceneForwardClusteredShaderRD/' in name}
        size = sum(size for name, size in found if '/shader_cache/' in name)
        print(f'{len(ready)} surfaces prepared, {wanted} needed, {size / 1048576:.1f} MiB of shaders')
        if len(ready) < wanted:
            raise SystemExit('Some shaders were not prepared. A first launch would have to make them.')
    elif '--files' in sys.argv:
        for name, size in sorted(found):
            print(size, name)
    else:
        total = collections.Counter()
        count = collections.Counter()
        for name, size in found:
            kind = name.rsplit('/', 1)[-1].rsplit('.', 1)[-1]
            total[kind] += size
            count[kind] += 1
        for kind, size in total.most_common():
            print(f'{kind} {count[kind]} {size}')
