# Island height study · [#1016](https://github.com/azzaisme/solarbloom/issues/1016)

[See the high island with flat tiles, stair flights and a two-tile path](TILES.md)

**Try 0.60 tile per band in the valley prototype.** The new summit rises 9.6 tiles above sea level, twice today's maximum. The hill is visible from the Landing, yet a walk from the fountain to the summit can follow the saddle without exceeding the usual ramp grade in this sample. Reserve level building shelves before adding scenery. The raw slopes alone would leave very little usable ground.

![Four oblique views of the island](island.jpg)

The upper left uses the current island's sampled heights and coastline. The other three share [the proposed landforms](README.md) and change only the vertical multiplier. Numbers on the frames are nominal peak heights in tile units. Low preserves the current total relief across 16 bands. High keeps the current 1.2-tile rise per level across all 16. Middle splits that rise in half.

## Walk from the sea to the summit

Bloombot uses the game's idle rig at 0.95 scale. Each set holds the player cell, heading, camera offset and lens fixed. Ground height follows the variant. Trees and landmark masses are scale references. Water colours mark channel footprints. This disposable Blender scene omits the game renderer, collision, actual town buildings and water simulation.

### Landing · (8, 45)

![Landing looking north](landing.jpg)

### Fountain · (8, 11)

![Fountain facing the saddle](fountain.jpg)

### River valley · (43, 21)

![West bank looking upstream](valley.jpg)

### Summit · (56, −63)

![Observatory looking southwest](summit.jpg)

## Climb and ramp budget

Each entry gives **surface length / cumulative uphill rise / minimum uphill ramp run**, in tiles. The last number rounds rise divided by 0.40 up to whole cells. This uses the [current three-tile ramp for a 1.2 rise](../../../src/core/Height.ts) as a grade reference. A one-cell-wide run consumes that many cells before landings, turns, full ramp modules or descents.

| Sample line | Current | Low | Middle | High |
|---|---:|---:|---:|---:|
| Landing → fountain | 34.24 / 1.13 / 3 | 34.01 / 0.64 / 2 | 34.06 / 1.42 / 4 | 34.31 / 2.98 / 8 |
| Fountain → summit via the saddle | 102.08 / 3.60 / 9 | 100.78 / 4.18 / 11 | 101.28 / 8.36 / 21 | 103.20 / 16.71 / 42 |
| West bank → summit via Clock | 90.94 / 4.80 / 12 | 88.34 / 4.23 / 11 | 88.90 / 8.46 / 22 | 91.03 / 16.92 / 43 |

The three horizontal runs are 34.00, 100.61 and 88.16 tiles. High exceeds 40% grade over 1.00, 15.73 and 16.73 tiles respectively. Low and middle have zero over-grade samples. The same lines cross existing steps or cliffs for 1.00, 3.25 and 5.49 tiles above grade today. These are geometric comparisons along fixed lines with bilinear sampling at quarter-tile intervals. They do not establish walkable paths through water, buildings or gates.

## Building space

| Surface | Dry 4 × 4 windows | Within 0.20 tile | Exactly level | Named plots within 0.20 |
|---|---:|---:|---:|---:|
| Current | 31,215 | 27,818 | 27,800 | 9 of 10 |
| Low | 21,664 | 12,143 | 31 | 4 of 10 |
| Middle | 21,664 | 5,036 | 31 | 0 of 10 |
| High | 21,664 | 1,491 | 31 | 0 of 10 |

Windows overlap and exclude decks, sea and mapped water. They ignore occupancy and unlocks. The 0.20 spread is a study tolerance for modest grading. The existing game expects flat tiles. Middle retains over three times as many near-level windows as high, but **all ten named plots require authored shelves**. Spire Square spans 0.82 tile and the tram stop 0.73. Preserve these footprints, flatten the park's starting build space and blend the edges into retaining walls. Recheck exact-level counts after that pass.

## Camera clearance

At each viewpoint the camera sits 4.2 tiles behind and 1.93 above the player origin. A ray from 0.45 above that origin to the camera cleared the sampled ground at all four headings in every variant. Rotating the boom in 5° steps produced zero terrain strikes in 1,152 checks. The initial summit camera at (60, −64) clipped through the Observatory proxy and hid part of Bloombot. Moving the **player viewpoint** west to (56, −63) cleared the shot without moving the tower. Include building collision in the next camera test. The numerical sweep covers terrain only.

## Rebuild the study

Run from the project root with the dependencies from [the plan](README.md), Blender 4.3 with Cycles, the Bloombot GLB, and ImageMagick with DejaVu Sans.

```sh
d=docs/review/island-plan
node_modules/.bin/esbuild "$d/snapshot.ts" --bundle --platform=node --outfile=/tmp/relief.cjs
node /tmp/relief.cjs > /tmp/relief.json
python3 "$d/plan.py" /tmp/relief.json --blockout
python3 "$d/measure.py" /tmp/relief.json
blender -b -t 2 --python-exit-code 1 -P "$d/render.py"
bash "$d/sheets.sh"
```

Append `-- middle valley` to the Blender command to inspect one frame. Intermediate frames and the height array stay local.
