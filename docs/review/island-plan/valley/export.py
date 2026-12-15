"""Export a cropped, read-only high tile study for the PlayCanvas walk."""
import sys
import json
from pathlib import Path

folder = Path(__file__).parent
sys.path.insert(0,str(folder.parent))
from tiles import terraces, STEP

h, land, wet, road, slopes = terraces()
rows = []
for z in range(-90,56):
    row = ''
    for x in range(-32,88):
        j,i = z+96,x+96
        # Discard the old study road north of the park. This route turns east.
        level = round(h[j,i]/STEP)
        row += '~' if not land[j,i] else chr((97 if wet[j,i] else 65)+level)
    rows.append(row)
assert all(land[104,x+96] and not wet[104,x+96] for x in range(10,47))
(folder/'terrain.json').write_text(json.dumps(rows,indent=2)+'\n')
