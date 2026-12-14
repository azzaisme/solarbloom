# Keeper model review

The two rows show Atlas, Fern, Gable, Moss and Pylon, then Sluice, Tally, Tide, Tock and Vega. Both captures use the same PlayCanvas camera, lights and idle timing.

## Original
![Original Keeper lineup](before.png)

## Before the waist fix
![Higher-detail Keeper lineup](after.png)

## Rigid torso
![Rigid torso at the same instant in idle](waist.png)

The shell and attached equipment turn together at the hips. Constant spine transforms across all six clips prevent twisting during transitions. Counter-rotation at both leg sockets preserves the original leg motion. Skin weights taper at the sleeve and hem seams.

The near meshes have 23,304–25,340 triangles each. Subdivision rounds the contours. The original paint, skeletons and animation clips are preserved. The distant meshes keep their previous triangle counts. The WebGL material uses the painted colours to vary gloss, brass highlights and light from the optics. WebGPU uses a uniform gloss setting.

[Sitting down](sit-down.png) · [Standing up](stand-up.png) · [Seated](sit.png) · [Waving](wave.png) · [Asleep](sleep.png) · [Distant models](far.png)

## Drones and watering helper

![Original helpers](helpers-before.png)
![Revised helpers](helpers-after.png)

## Reproduce

From the game directory, run `python tools/crew/round.py` with NumPy to process fresh source models. The script skips processed assets. The original inputs are in commit c4716f4a.

With Chromium installed at /usr/bin/chromium and the game dependencies installed, run `node docs/review/ceramic-crew/capture.mjs waist helpers-after clip=sit clip=wave clip=sleep far clip=sit-down clip=stand-up`. These are isolated model renders. They do not measure frame rates in the world.

## Fern’s glasshouse

[Previous model](fern-before.png) · [Updated lineup](lineup.png)

![Fern from three angles](fern.png)

The dome uses alpha blending with view-dependent highlights on WebGL. The plant, brass-mounted optics and moss are geometry inside the dome. The idle and wave clips use a planted stance. Reproduce both views with `node docs/review/ceramic-crew/capture.mjs fern lineup`.
