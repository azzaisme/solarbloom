# Keeper model review

The two rows show Atlas, Fern, Gable, Moss and Pylon, then Sluice, Tally, Tide, Tock and Vega. Both captures use the same PlayCanvas camera, lights and idle timing.

## Original
![Original Keeper lineup](before.png)

## Revised
![Higher-detail Keeper lineup](after.png)

The near meshes have 23,304–25,340 triangles each. Subdivision rounds the contours and interpolates skin weights. The original paint, skeletons and animation clips are preserved. The distant meshes keep their previous triangle counts. The WebGL material uses the painted colours to vary gloss, brass highlights and light from the optics. WebGPU uses a uniform gloss setting.

[Seated](sit.png) · [Waving](wave.png) · [Asleep](sleep.png) · [Distant models](far.png)

## Drones and watering helper

![Original helpers](helpers-before.png)
![Revised helpers](helpers-after.png)

## Reproduce

From the game directory, run `python tools/crew/round.py` with NumPy to process fresh source models. The script skips processed assets. The original inputs are in commit c4716f4a.

With Chromium installed at /usr/bin/chromium and the game dependencies installed, run `node docs/review/ceramic-crew/capture.mjs after helpers-after clip=sit clip=wave clip=sleep far`. These are isolated model renders. They do not measure frame rates in the world.
