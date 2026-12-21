# Solarbloom · Fountain Garden

Bloombot comes back to a park with an empty pond. The old pump still has its brass leaves, but there's a beam across the path and the spring has dried up. Find a patch of soil to wake up first.

This is a separate, playable Godot 4.7.2 prototype of the opening park. It does not read or write a Solarbloom save. Restarting clears the garden.

## Open the garden

- **Desktop** — Extract the archive and keep the three Solarbloom files together. Launch `Solarbloom.exe` on Windows x64 or `./Solarbloom.x86_64` on Linux x64. If your unzip tool dropped the executable bit on Linux, use `chmod +x Solarbloom.x86_64`. The included pack needs no Godot installation. On Steam Deck, add the Linux executable as a non-Steam game and use the gamepad layout.
- **Single HTML download** — Save `Solarbloom-Park.html` to your computer and open it in a recent desktop browser with WebGL 2, gzip decompression and hardware acceleration. The file contains the engine and art. If your browser restricts local files, serve the file with a local HTTP server and open it on localhost.
- **Web archive** — Unzip into its own directory. Run `python3 -m http.server 8040 --bind 127.0.0.1` there and visit [localhost](http://127.0.0.1:8040/). For hosting use HTTPS and serve the WebAssembly file as `application/wasm`. The archive has an index.html at its root and uses the single-threaded Godot export.
- **Source** — Open `project.godot` in Godot 4.7.2. Let the editor finish importing the models, then press F5. The renderer is Compatibility. There are no plugins to install.

## Three ways to see it grow

**One held pulse.** Stand where you start. Hold Space for about 1.6 seconds until the outer squares turn gold, then let go. The light reaches eight patches around the bench. When *Follow your vine* appears, press T. The camera joins the shoot as it winds up a column. Watch the runners grab the underside of the rafters and the buds open along the hanging stems. Walk, drag the camera or press T again to leave the close view. The garden keeps growing.

**Find the spring.** Pulse more dry ground and hold E beside salvage until the pieces bounce off the path and reach Bloombot. The motor by the fountain and the piles to the east are a good place to start. Restore 30 patches and bring 12 scrap and 4 seeds to the fountain. Press E there to repair it. The pump spends the parts once. The bowls have to fill in order. Press T while *Follow the water* is up to catch the first drops reaching the pond, the lily pads unrolling and a frog arriving. Later, use E by the water near the frog to see it hop. You can also read two old notes, take a seat on a bench or switch to dusk and watch the lights come on.

**A quick look at the whole park.** On a fresh start, T begins a guided restoration. F sends the same wave through the whole garden with the current camera. These preview actions bypass the supply goal. They leave the eight salvage piles in place. R starts over. When you've repaired the pergola yourself, T joins its current growth instead of granting a full restoration.

## Controls

| Action | Keyboard and mouse | Xbox-style pad |
| --- | --- | --- |
| Walk | WASD | Left stick |
| Orbit | Hold right mouse and drag | Right stick |
| Zoom | Scroll wheel | D-pad up or down |
| Pulse one patch or hold for a wider pulse | Space or left mouse | A |
| Collect, repair, sit, stand, read or stir water | E | LB |
| Sprint after the spring returns | Hold Shift while moving | Hold B while moving |
| Follow growth or leave the close camera | T | D-pad left |
| Preview full bloom | F | X |
| Change photo view | C | RB |
| Day or dusk | N | Y |
| Show or hide the HUD | H | Press right stick |
| Controls and pause | F1 | Start |
| Toggle light and full rendering | F2 | D-pad right |
| Start again | R | Back |
| Close a view, note or controls | Escape | B |

Move to leave a fixed photo view. Click the on-screen prompts to use them with the mouse. Escape from ordinary play exits the desktop app and opens the controls on the web. If a browser uses the F keys, click **Controls**. Web starts with lighter shadows, no multisampling, no bank reflections and no close-focus blur. F2 enables the desktop effects on a capable GPU.

## What this compares

The browser reference is the PlayCanvas testing build at `950a2a9541780c9fdb8758007d602607fef3aab6`. Its 16 × 16 tile plan, seed 4176460351, tree locations and types, salvage, paths, bench positions and opening goal informed this project. Bloombot, landmark meshes, salvage, animal rigs, textures and sound samples come from Solarbloom. The planted meshes, lighting, water, guided cameras and recovery animation are built for this study.

The comparison uses the same six camera transforms, Bloombot position and heading, sunny weather and vertical fields of view. The distant island is scenery. The original browser pergola was below the raised park. The optional corrected images move just that pergola up to the path. The small patch under `docs/` is provided separately for review. The comparison leaves the PlayCanvas checkout alone.

The dry and restored screenshots are staged endpoints. The restored view uses 216 free patches, eight uncleared salvage piles and the first working fountain tier. The prototype fits a full tree's growth into seconds. In PlayCanvas a fresh patch starts at its first bloom level and tree growth also depends on game days and care. The prototype makes a charged pulse available immediately. There is no island-wide simulation, off-park travel, long-term economy, calendar, decay, construction, story progression or save migration here. The results compare two art treatments and the experience of restoring this park. The fixed-step captures do not measure performance.

## Reproduce the checks and footage

Run from the source directory with Godot 4.7.2 on your path.

```sh
godot --headless --import
godot --headless --quit-after 120 -- --test
godot --headless -s res://test/access.gd
godot --resolution 1280x720 -s res://test/matched.gd -- /tmp/park-pictures
godot --resolution 832x468 -s res://test/tap.gd -- /tmp/park-tap
godot --fixed-fps 24 --write-movie /tmp/vine.avi -s res://test/local.gd
godot --fixed-fps 24 --write-movie /tmp/water.avi -s res://test/spring.gd
```

The checks walk the playable route, exercise tap and hold, visit the spring, and test stems, foliage, layers, controls, ramps, camera exits and collisions. The access check explores reachable positions using the same obstacle and slope tests as walking. The film scripts advance the game at 24 fixed steps per second. They need a working display and enough disk space for the large intermediate recordings. Leave out the movie flags to play normally.

For a fresh web export, install the matching Godot export templates. Run the following with Node.js 20 or newer. The optional last command packs the single-file browser version from the exported files.

```sh
mkdir -p ../garden-web
godot --headless --export-release Web ../garden-web/index.html
node tools/standalone.mjs ../garden-web ../Solarbloom-Park.html
```

Godot and its third-party credits are in `licenses/Godot.txt`. Sound credits are in `art/sound/Credits.txt`. Nunito and Fredoka include their OFL notices in `ui/fonts/`. Original game assets remain part of Solarbloom.
