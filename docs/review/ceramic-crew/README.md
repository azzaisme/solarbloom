# Keeper model review

## Matched idle captures

The same camera, lighting and animation time show how the silhouettes, stance and surfaces changed.

**Before**

![Previous Keeper lineup](lineup.png)

**After**

![Rebuilt Keepers](atelier.png)

## Studio views

Atlas, Fern, Gable, Moss and Pylon · [Rear view](north-back.png)

![Atlas through Pylon](north.png)

Sluice, Tally, Tide, Tock and Vega · [Rear view](south-back.png)

![Sluice through Vega](south.png)

[Distance meshes](far-atelier.png) · [Wave](wave-atelier.png) · [Sitting down](sit-down-atelier.png) · [Seated](sit-atelier.png) · [Standing up](stand-up-atelier.png) · [Sleep](sleep-atelier.png)

These are isolated PlayCanvas WebGL captures. The ceramic uses subtle grain and dust on upward-facing surfaces. Fern's dome and the optical parts keep sharper highlights. WebGPU uses the materials embedded in the models. The images sample one frame per clip and do not measure game performance.

## Rebuild and review

From the repository root with Python 3, NumPy, project dependencies and Chromium installed, run the following commands. The generator reads the rigs and animation clips from the checked-in Keeper files and rebuilds both detail levels.

```sh
OPENBLAS_NUM_THREADS=1 python tools/crew/keepers.py
node docs/review/ceramic-crew/capture.mjs atelier north south 'north&back' 'south&back' 'far&atelier' 'clip=wave&atelier' 'clip=sit&atelier' 'clip=sleep&atelier' 'clip=sit-down&atelier' 'clip=stand-up&atelier'
```

---

## Historical review

The remaining images and commands refer to the models at commit `eba069d9`.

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
