"""#919: measures a grass style's painted looks: their average colour (linear rgb, over every look), for the game.

    python assets/tools/klad_grass_mean.py assets/raw/textures/ground/<style>   (writes mean.json there)

The game lays a grass style's painting over the lawn's own colour and divides this average out, so a patch of laid
grass sits in the lawn round it at the same tone, with the painting's blades, clover and flowers on top. Only a
measurement of the klad paintings; nothing is painted here.
"""
import json
import os
import sys

from PIL import Image

d = sys.argv[1]
sums, n = [0.0, 0.0, 0.0], 0
for f in sorted(os.listdir(d)):
    if not (f.endswith('.png') and f[:-4].isdigit()):
        continue
    px = Image.open(os.path.join(d, f)).convert('RGB').tobytes()
    for i in range(0, len(px), 3):
        for c in range(3):
            sums[c] += (px[i + c] / 255) ** 2.2
        n += 1
assert n, f'no looks in {d}'
with open(os.path.join(d, 'mean.json'), 'w', newline='\n') as fh:
    json.dump([round(v / n, 5) for v in sums], fh)
    fh.write('\n')
