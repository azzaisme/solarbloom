# Browser trial

Extract the web archive into an empty folder. From there, run
`python3 -m http.server 8080 --bind 127.0.0.1` and visit
[the game](http://127.0.0.1:8080/). Windows users can substitute `py` for `python3`.
Use a WebGL 2 browser with WebAssembly and storage enabled. Keep the same address
and browser profile to continue a save. Clearing site data deletes local gardens.

**Test graphics** on the title screen (or [this link](http://127.0.0.1:8080/?benchmark))
loads a disposable Saltwind game, verifies an in-memory save round trip and
tests each preset. Keep the tab visible and the window size fixed. Back to title
reloads the game. Select **Options → Picture → Graphics** to change the saved
setting. Web starts at Balanced or Low on recognised software renderers.
Desktop starts at Ultra and honours a previous lightweight preference as Balanced.

|Graphics|3D scale|Sun shadows|MSAA|Water reflections|
|---|---:|---|---|---|
|Low|60%|Off|Off|Simplified|
|Balanced|81%|19 units|Off|Simplified|
|High|100%|28 units|2×|Full|
|Ultra|100%|38 units|4×|Full with longer range|

## Build

Use the desktop workflow's asset dependencies and Godot 4.7.2 with matching
Web templates on Linux. From the repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
node godot/tools/prepare.mjs
bash godot/tools/web.sh /tmp/solar-trial
python3 -m http.server 8080 --bind 127.0.0.1 --directory /tmp/solar-trial
```

The exporter needs an empty destination. Keep simulation.js beside index.html.
The browser calls the same bundled island simulation via JavaScriptBridge.
Desktop uses the existing native library. The export uses one thread and
needs no cross-origin isolation. Include licenses and font notices in distributions.
No store publishing is part of this build.

With Chromium and Playwright installed, run in a second terminal

```sh
CHROMIUM=/usr/bin/chromium node godot/tools/browser-check.mjs http://127.0.0.1:8080/ /tmp/saltwind
```

## Initial measurements

Chromium with Mesa llvmpipe at 864 × 486, localhost, uncompressed transfer.
Saltwind became ready in 38 seconds. Four warm-up and 16 measured frames per
preset, Low through Ultra. The camera stays at the landing and the world advances
1/30 s per frame. FPS uses wall time including rendering. The bridge column only
times simulation calls. Snapshot draw counts include additional render passes.

|Preset|FPS|Bridge ms/frame|Draw calls|Primitives|
|---|---:|---:|---:|---:|
|Low|5.35|0.66|268|689363|
|Balanced|2.16|1.83|553|1649405|
|High|0.45|3.11|1331|3619387|
|Ultra|0.39|2.05|2304|5868007|

These are short software-rendered samples from a shared machine. Before changing
the itch build, compare cold starts, sustained play, memory use, audio and save
recovery in the actual iframe on GPU-backed browsers. Include a flowering park
and a snowy market. The trial only covers the landing. There is no save migration
from the existing browser game.
