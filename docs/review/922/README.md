# #922 review: the ground epic's performance and its review shots

## Shots

Every style of every ground type is laid on a 6 × 6 patch on the same open ground, one at a time. Each is shot from
the follow camera at its near step, by day and by night. The edging goes round a soil bed in brick, timber and stone,
one and two courses high. The Old Market is shown dead and then restored, from the default step (the near step puts the
camera inside the market hall). Each set is a contact sheet:

- paving: `sheet-paving-1-*.jpg`, `sheet-paving-2-*.jpg`
- sand, soil, grass: `sheet-sand-*.jpg`, `sheet-soil-*.jpg`, `sheet-grass-*.jpg`
- edging: `sheet-edging-*.jpg`
- the market: `sheet-market-*.jpg`

To take them again (the single pictures land next to the sheets; they aren't committed):

```
npm run build
bash ~/.solarbloom/heavy.sh "922: review shots" node tests/e2e/ground-review-shots.mjs
python tests/e2e/ground-review-sheets.py docs/review/922
```

One thing for review: stone edging on pale sand. Its limestone tops are nearly the sand's own cream, so from above
only the front faces stand out. The pieces are all there (24 of 24, the mesh the full square).

## Paving at 384²

`size-512-vs-384/`: the same paving shot with the textures held at 512² (left) and 384² (right), at the near and the
default zoom steps. `sharpness.txt` has the numbers: the 384² pictures lose 1.2% of their sharpness at most, and a few
come out a hair sharper (noise). The `-zoom.png` pictures are 3× crops.

## Measuring

```
npm run build
bash ~/.solarbloom/heavy.sh "922: ground perf" node tests/e2e/ground-perf.mjs --out perf/after.json
ROOT=<a checkout of 2cbf3b4e, built> bash ~/.solarbloom/heavy.sh "922: ground perf before" node tests/e2e/ground-perf.mjs --out perf/before.json
node tests/e2e/ground-perf.mjs --compare perf/before.json perf/after.json
```

Several runs per side can be averaged: `--compare a1.json,a2.json b1.json,b2.json`. The numbers in the pull request
come from two runs per build on one laptop (Intel Arc 140T, 1600 × 900, the High tier held).
