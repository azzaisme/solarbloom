# Solarbloom · Island

The boat has brought you to Saltwind. The fountain in the park has run dry, and a good part of the garden has gone with it. You have two little hands and enough charge for a few pulses. Start small.

## Play on desktop

Extract the **whole archive**. Keep the executable, Solarbloom.pck and the island library together. The build runs offline and includes Godot.

- **Windows x64** — Open `Solarbloom.exe`.
- **Linux x64** — Run `./Solarbloom.x86_64` from the extracted folder. If your archive manager dropped the execute permission, run `chmod +x Solarbloom.x86_64` first.
- **Steam Deck** — Extract the Linux archive in Desktop Mode, run `bash add-to-steam.sh` in its folder, then choose the gamepad layout in Steam.

Download the latest version from the [releases page](https://github.com/azzaisme/solarbloom/releases/latest).

## First steps

| What to do | Keyboard | Gamepad |
|---|---|---|
| Move and look | WASD and mouse | Left and right sticks |
| Examine, gather or talk | E | A |
| Send a pulse | Space | X |
| Start rolling snow, throw, build or say hello | B | D-pad down in snow |
| Build | Q | Y |
| Camera | P | Field book → Take a photograph |
| Field book | Tab | D-pad up |
| Map | M | View |
| Show the way | H | Right trigger |
| Sense buried finds | R | Press the right stick |
| Pause and change settings | Esc | Menu |

Press **F1** or open **Options → Controls** to change keyboard, mouse or controller bindings. Choose a device and an action, then press its new button. If another action uses that button, you’ll see both changes before you commit. Delete clears a binding. Esc or Menu cancels. Restore defaults affects only the device on that page.

Use **Q / E** or **LB / RB** to flip through Build categories and controls pages. Placing, turning and filling have their own bindings while building. You can keep the same button for a different job while exploring. Menu navigation stays on the arrows, Enter and Esc, or the D-pad, A and B.

Look at the ground in front of Bloombot. Hold the pulse when a wider charge is available. Its light marks every square it can reach. Release to watch the stems uncurl. Open the field book for supplies, the maker’s notes and the next repair. Look for the floating leaves if you lose the trail.

Turn on **Options → The garden → Show readings** to see how many pulses the current charge will buy. Follow a pipe or a circuit to see tank levels or an estimate of how long the battery has at the present rate. Inspect a drone hub and choose **Watch the flights** to see where each helper is heading. Esc or Menu closes the view.

Choose **A snow day** on the title screen for a visit to the park in winter. It leaves the three garden slots untouched. In a regular garden, snow collects with the weather and melts as the season turns. Your recent tracks and snowbots save with the garden.

Press **B** in fresh powder. Walk to gather snow, then press **B** again to throw a small ball or shape a big one into a snowbot. A snowbot will wave back when you say hello. A warm pulse clears a patch around the plant.

Repair a bench and sit a while. Press **Space** or **X** to let time pass faster. On a busy day a friend might take the other end of the seat. Small visitors leave their tracks in fresh snow. Your **Wildlife notebook** remembers who stopped by.

Open **Photographs and sketches** in the field book to see your pictures. Tide asks you to take one together on the beach. After that Tide sketches about half the pictures you take. If four shutters pass without a sketch, the next one gets a page.

Ask Tide to show you a sketch to see what he spotted on his walks. Turn the page for another animal or keep the one you like. It goes into the same sketchbook as the drawings he makes from your photos.

When you wake a Keeper, you can pin their requests and take them supplies a few at a time. After they settle in, you can chat or give them something they love. Visit Tally again once the Market Hall is open to trade materials. In the field book, choose **Island memories** to revisit a scene. A replay leaves your original choices in place.

With the camera open, pan with WASD, drag with the right mouse button to turn, scroll to zoom and press Space to take the photo. On a gamepad, use both sticks to frame the shot, the D-pad to adjust the camera and X for the shutter. For a print, choose **Save PNG** before you leave the review. A photo frame made at the workbench can hold either a photograph or a drawing.

Once a Keeper wakes up, try **Reach more ground** at the workbench. Study copper, put a solar panel beside the bench and follow the Bloombot research through to Ripples. Fit **Wider pulse** to tend several squares at once.

Watch for white dandelion heads. Gather them for Greens and seeds. Bloombot can water a patch with a pulse or run a pipe from a pump. The district map points to the driest beds. A dry patch turns pale after a quarter of an island day and wilts before it dies at the end of a full dry day. Once settled, each Keeper tends the patch you helped mend together.

**Cozy mode** keeps plants alive while you are away from a patch. **Follow my clock** lets sunlight follow your local time. Both start off. Find these and the keyboard bindings in Options.

Progress is local to this desktop game. It saves during play and on a normal exit. Use the pause menu to save before copying a garden to another machine. The Godot user data folder contains `gardens/`, `memories/` and `options.cfg`. The original browser game keeps separate saves.

## Build from source

The island is a native Godot 4.7.2 project using the Forward+ renderer. It needs a graphics card with Vulkan, and it has no browser build. The shared simulation in `src/` runs in an embedded QuickJS runtime. Godot owns the scene, controls, sound, presentation and files. The desktop build requires neither a web server nor Node at runtime.

From the repository root on Linux, install the standard Godot editor as `godot`, Node.js with npm, GCC, curl and unzip. To build both platforms also install the matching export templates, zip and the x86_64 MinGW-w64 cross compiler.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node godot/tools/prepare.mjs
bash godot/tools/native.sh
godot --headless --path godot --editor --import
godot --path godot
```

Rebuild the simulation after a rules change with `node godot/tools/prepare.mjs --sim`. Use the full prepare step after changing the island plan, art or recordings. The generated library, world index, JavaScript bundle and staged assets stay out of Git. The build script downloads and verifies the pinned QuickJS amalgamation.

### Release

Merge `testing` into `main`. If the merge touches the game, the [workflow](https://github.com/azzaisme/solarbloom/actions/workflows/godot.yml) builds and tests both archives, starts each on its own system, then publishes those same files as release `v0.2.<run>` on GitHub and on itch.io (channels `windows` and `linux-steamdeck`). Every pull request rehearses the release without publishing. For a build of any other branch, sign in to GitHub and open its run summary.

### Test and package

```sh
node_modules/.bin/tsc -p godot/tsconfig.json
bash godot/tools/native.sh --windows
export GARDEN_CASES="$(mktemp -d)"
node godot/tools/check.mjs "$GARDEN_CASES"
bash godot/tools/desktop.sh "$PWD/builds"
```

The checks exercise the public simulation commands and pass temporary garden saves to native tests. The workflow also launches the exported Linux binary and the downloaded Windows archive. The older park-only experiment is documented in [the park study](docs/PARK-STUDY.md). See [island coverage](docs/MECHANICS.md) for the gameplay checks and ongoing work.

### Measure the island in play

Run the scenarios above to prepare the gardens in `GARDEN_CASES`. The profiler loads a working workshop, a home garden, the glasshouse and a winter save from the last offering. It advances the game in 180 steps and measures the update time on the CPU. With a display it also reports the draw calls and primitives submitted for each view. These counts include shadow passes. Measure actual frame rates on the target hardware.

```sh
GARDEN_DETAIL=1 godot --path godot --script res://test/frame_cost.gd -- "$GARDEN_CASES/views"
GARDEN_LAYERS=earned-great-bloom godot --path godot --script res://test/frame_cost.gd
GARDEN_BOOT_PROFILE=1 godot --path godot -- --island-test
```

The first command saves the same cameras with full geometry, distance-based geometry and lightweight settings. The second hides each set of objects in turn. The last prints elapsed time as each part of the island loads.
