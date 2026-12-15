# Saltwind to the summit

Review branch for [#1007](https://github.com/azzaisme/solarbloom/issues/1007). The earlier [release audit](RELEASE.md) is a snapshot from before these changes. Try the island in a **new disposable browser profile** with `/?slot=2&island=1` on the development server. The standard layout and mainland policy are unchanged.

## Island 3 · Saltwind

| View | Earlier layout | Neglected | Restored |
| --- | --- | --- | --- |
| Eastern cave | [Before](districts/grotto-before-walk.jpg) | [Dry](districts/grotto-dead-walk.jpg) | [In bloom](districts/grotto-restored-walk.jpg) |
| Inland mouth | [Before](districts/grotto-before-reverse.jpg) | [Dry](districts/grotto-dead-reverse.jpg) | [In bloom](districts/grotto-restored-reverse.jpg) |
| From the bay | [Before](districts/grotto-before-water.jpg) | [Dry](districts/grotto-dead-water.jpg) | [In bloom](districts/grotto-restored-water.jpg) |
| From above | [Before](districts/grotto-before-above.jpg) | [Dry](districts/grotto-dead-above.jpg) | [In bloom](districts/grotto-restored-above.jpg) |
| Shelf | [Before](districts/shelf-before-walk.jpg) | [Dry](districts/shelf-dead-walk.jpg) | [In bloom](districts/shelf-restored-walk.jpg) |
| Shelf from above | [Before](districts/shelf-before-above.jpg) | [Dry](districts/shelf-dead-above.jpg) | [In bloom](districts/shelf-restored-above.jpg) |

From the jetty, take the eastern side of the beach through (11, 44) to reach the seven shelf cells. Both columns at x 11–12 lead back to sand. The shelf stays above the surf through the Cistern sequence. The game has no separate tidal clock. Offshore skerries remain scenery, with no rewards placed there. The original sandbar and climbing challenge retain their own rules.

The existing western arch has walking columns 4 and 5. The new eastern passage uses 11 and 12, across rows 38–40. Side piers block movement. Construction is excluded throughout both passages. The crowns are scenery. Use the boardwalk to reach the ridge. A second walkable floor over the same cells would require distinct support for targeting and movement. [Walker checks](../../../tests/island-routes.test.ts) cover returns, closed gates, the cave and shelf, and buddy recovery after travel and reload.

## Island 5 · Wayfinding

[Summit stairs before](districts/climb-before.jpg) · [After](districts/climb-0.jpg) · [Ascent and return](districts/summit-return.mp4)

The high stone flights have continuous supports, planted ledges on restored ground and brass edges. The clip follows Bloombot up the final six rises and back, with a turn at the top. It uses a scripted review camera, a restored route and two terrain chunks. The blue beyond their edges is outside the capture. Reproduce it with `node docs/review/island-plan/capture-climb.mjs`.

[Route tests](../../../tests/island-routes.test.ts) check both lanes from the summit to the last island tile and back to Saltwind with gate costs waived. Opening Clock Plaza reveals the remaining approach. Reloading a save with that gate already open repairs the missing strip. The mainland remains closed at x 104. On the summit's east flank, the guidance trail now takes the walkable detour to a goal just one tile across the drop.

The [camera check](check-camera.mjs) tests 96 picks, then pans uphill in photo mode and checks the original framing after exit. This covers camera behaviour in Chromium. Physical Deck input and a full unassisted campaign remain release checks.

[Fresh save from the summit](districts/summit-locked-vista.jpg) · [Open, unrestored summit study](districts/summit-dead-vista.jpg) · [Restored summit study](districts/summit-restored-vista.jpg) · [Route diagram](route.png)

All three panoramas use the same review camera with distant meshes and atmospheric haze. The first places the camera above the locked summit with fresh-save fog. The other two stage the districts with all gates open. To capture the first view, run `ONLY=summit PHASE=locked PANORAMA=1 LANDMARKS=1 node docs/review/island-plan/capture-districts.mjs`. In play, hidden cells suppress new wayfinding labels. The overview anchors labels at the actual terrain height. The minimap points north and shares uphill bearings with the overview. Check the westward climb from Elder Grove and the northward market stairs against their physical slopes. Closed crossings use barricades and open bridges use a plank symbol.

[Keeper movement](../../../src/gameplay/KeeperSystem.ts) rechecks the next tile and cancels unreachable tending jobs. Tests send a visiting Keeper through the timber crossing and eastern cave in both directions. The buddy drone is the travelling follower. Keepers retain their existing visiting and garden routines.

## Island 6 · Watershed

Read this table alongside the [terrain contours](terrain.png) and [original catchment plan](README.md). Each level is 1.2 tiles. Waking the Old Cistern releases the two springs through the existing aquifer rule. The upper canal, lower canal and eastern pond each track their own water volume. There is no surface stream running uphill from the deep pond to the ridge.

| Segment | Levels | Water destination |
| --- | --- | --- |
| Western spring at (−3, 13) to the pool at (−3, 16) | 3 → 1 | Side cells drain into the central channel. |
| Mill fall at (−3, 22) through the Sea Lock to z 48 | 1 → 0 | The canal drains into the sea. Saltwater cannot supply the wheel. |
| Repaired bank at (−4, 22) via (−4, 25) to (−9, 25) | 0 → 0 | The wheel diverts freshwater to beds at x −9 and −8, z 24 and 25. |
| Eastern spillway at (57, 47) through (64, 47) | 2 → 0 | The deep pond stores water. The spillway adds no duplicate supply. |
| Terrace pump at (8, −41) to planter at (10, −48) | 7 → 8 | **Powered lift** on the independent farm pond. Loss of electricity stops pumping. |

### The wheel and the two cascades

[Original wheel](districts/mill-before.jpg) · [Before the hillside and water pass](districts/wheel-before.jpg) · [New mill close-up](districts/wheel-detail.jpg) · [Running wheel video](districts/mill-flow.mp4) · [Intake from downstream](districts/wheel-end.jpg) · [Eastern spillway](districts/spillway-restored-walk.jpg)

| Broken and dry | Repaired and dry | 12% water | Full flow |
| --- | --- | --- | --- |
| ![Cracked channel](districts/mill-dead-walk.jpg) | ![Repaired race](districts/mill-repaired-walk.jpg) | ![Narrow streams](districts/mill-low-walk.jpg) | ![Both cascades](districts/mill-restored-walk.jpg) |

The four-second clip arcs around the mill at full supply. Both paths retain their walking grades. The paved shoulders taper into seeded grass and moss on restored tiles and weathered earth on dry tiles.

[Crest before](districts/crest-before.jpg) · [Crest after](districts/crest.jpg) · [Watch the spill](districts/crest.mp4)

Run `node docs/review/island-plan/capture-climb.mjs --crest` for the fixed-camera comparison view. Add `--still` for a single frame. The WebGL cascade extends into the upstream pool, fading in over the approach and accelerating down the curved face. Stream width controls the spacing of the whitewater. The landing breaks into spray, drifting mist and foam on the pool. The water surface refracts light across the shallow bed and catches light on wave crests.

The weir sits below the upper waterline. A curved mesh carries water over the lip with quadratic vertical displacement and an overlapping inlet. On WebGL the shader animates ripples, reflects the sky colours and breaks up the flow toward the pool. Spray follows ballistic arcs. The impact stirs foam and rings in the receiving pool. This is a visual approximation driven by the existing water supply. WebGPU retains the original scrolling sheet material. Fewer particles disables the spray and reduced motion holds the water clock.

The close-up recorded 22 draw calls on both revisions. Chromium with SwiftShader at 720 × 432 took a median 1,036 ms before and 1,087 ms after the pass across six frames after warm-up. Each sample includes a synchronous pixel readback. This short software-rendered comparison uses the same fixed camera and light, with the original rendering modules from `11cdf697` as baseline. Hardware performance remains unmeasured. Run `node docs/review/island-plan/capture-climb.mjs --wheel --measure` for the current sample.

The stills stage each condition separately. In play the Cistern sends water along the spring channel before it falls into the pool. The wheel turns downhill when the advancing front reaches a repaired bank. Reduced motion holds the wheel still. Both cascades fit within the water renderer's twelve-sheet limit.

### Island water simulation

[Watch the mill start up](districts/river.mp4) · [Dry race](districts/river-0.jpg) · [First spill](districts/river-24.jpg) · [Obstructed](districts/river-42.jpg) · [Cleared](districts/river-59.jpg)

The six-second clip compresses 20 simulation seconds in the Chromium district harness. It starts with the mill repaired, the other districts open and one polluted bank tile. The harness restores that tile at frame 45. Run `node docs/review/island-plan/capture-climb.mjs --flow` to reproduce it.

Generation 6 stores water per channel cell. The Cistern feeds the western spring and eastern flume. Each quarter-second step lets water pool above a sill, spill downhill and spread sideways. The clock controls the initial spring supply. The stored water determines which cells are wet. The western river holds above the Sea Lock until the boardwalk is open and Saltwind wakes. The eastern flume shares its storage budget with the existing pond.

Pulse the bank at (-4, 26) to clear the snag. Until then, current goes around the driftwood through the other half of the channel. The wheel turns according to the rate over the mill lip. Beds can still draw from standing water. The map, brook audio and pump intakes check local wetness. Save files retain the uneven water surface. Older island saves distribute each existing basin level evenly on first load.

Water stays within the authored channels. Excess leaves through the estuary or spills out of the simulation when storage is full. Pump withdrawals reduce the supplying basin proportionally. The cascades, surface ripples and spray are visual effects. Long catch-up updates use at most 240 substeps per interval.

### Mill garden

[Damaged](districts/mill-garden-dead-walk.jpg) · [Repaired but dry](districts/mill-garden-repaired-walk.jpg) · [Running](districts/mill-garden-restored-walk.jpg) · [Overhead](districts/mill-garden-restored-above.jpg)

Restore the mill bank separately. The garden is supplied once the water front reaches the mill and the canal exceeds the normal dry threshold. One withdrawal debits the canal once. Fields outside these four cells use their normal sources. A pipe remains a fallback. The wheel produces no items, electricity or additional water. Cozy Mode protects the flowers from neglect when supply fails.

[River tests](../../../tests/island-river.test.ts) trace every active channel cell to sea, verify the eastern lip meets its pond, and exercise the wheel through interruption, overflow, reload and decay. [Farm tests](../../../tests/island-farm.test.ts) compare the lift with a flat control.

## Reproduce the views

Run these commands from the repository root with Node, Playwright and Chromium installed. Before images were captured on the earlier terrain.

```sh
ONLY=mill PHASE=dead,repaired,low,restored node docs/review/island-plan/capture-districts.mjs
ONLY=spillway,mill-garden PHASE=restored node docs/review/island-plan/capture-districts.mjs
node docs/review/island-plan/capture-climb.mjs --wheel
ONLY=grotto,shelf PHASE=dead,restored node docs/review/island-plan/capture-districts.mjs
PANORAMA=1 LANDMARKS=1 ONLY=summit PHASE=dead,restored node docs/review/island-plan/capture-districts.mjs
ONLY=mill-garden PHASE=dead,repaired,restored node docs/review/island-plan/capture-districts.mjs
```

## Island 7 · Release verification

**Hold release.** Both layouts passed the assisted campaign checkpoints and compatibility fixtures in the [earlier audit](RELEASE.md). The expanded release selection passed 630 checks across 68 files. The previous plot failures are resolved. Medium detail now uses smaller plant meshes for repeated planting and fewer segments in small hoops. Close detail keeps the dense foliage. The restoration prompt explains that every tile must be restored. Neither test limit changed. Another 102 checks passed across the power, decay, Deck configuration, glyph, pulse and mesh budget suites.

### Matched streaming comparison

The normal game in Chromium with SwiftShader failed to leave the loading screen within the 240-second readiness timeout on the first island low-detail run. No hardware frame rate can be inferred from this environment. For a narrower comparison, [the streaming scene](streaming.html) runs the production chunk scheduler in a standalone PlayCanvas canvas at 720 × 432 with seed 7, sunny weather and assisted area unlocks. It visits the falls, market and summit in sequence at low and high terrain detail. Each stop requests the focus chunk and its neighbours, drains the queue, then renders four frames. Time values are milliseconds. The first visit includes cold initialization. The JavaScript heap sample includes retained objects from prior stops. Other checks ran concurrently.

[Raw samples](streaming.jsonl) give each scheduler update duration and four pairs of draw count and elapsed render time per location. The browser's graphics finish call does not guarantee presentation timing. Treat these short samples as diagnostics for spikes and differences between layouts. They exclude input, HUD, actors and full-scene post-processing.

| Layout | Detail | Stop | Updates | Slowest update | First render | Median next three | Draws | Heap MiB |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Island | low | falls | 108 | 912.2 | 357.4 | 1.4 | 45 | 229.0 |
| Island | low | market | 26 | 69.9 | 3764.3 | 1.2 | 78 | 171.3 |
| Island | low | summit | 27 | 35.3 | 3.0 | 1.3 | 48 | 244.7 |
| Legacy | low | falls | 142 | 1971.6 | 1104.8 | 5.9 | 43 | 155.3 |
| Legacy | low | market | 23 | 53.4 | 6056.9 | 1.6 | 80 | 199.7 |
| Legacy | low | summit | 17 | 37.0 | 3.0 | 0.6 | 52 | 226.1 |
| Island | high | falls | 102 | 944.5 | 404.1 | 1.3 | 45 | 244.3 |
| Island | high | market | 20 | 30.4 | 3856.0 | 1.5 | 78 | 204.4 |
| Island | high | summit | 20 | 40.0 | 3.2 | 0.7 | 48 | 267.5 |
| Legacy | high | falls | 67 | 862.7 | 435.4 | 3.2 | 43 | 211.2 |
| Legacy | high | market | 20 | 51.3 | 3819.0 | 1.5 | 80 | 241.9 |
| Legacy | high | summit | 18 | 42.7 | 8.1 | 2.3 | 52 | 231.9 |

The queue emptied at all twelve stops. First visits showed large stalls on both layouts. The island's longest cold update was 944 ms. After the first stop the longest island update was 70 ms. Recheck those spikes on hardware before setting a performance budget.

### Camera and input

The first camera run with the cave walls active put both passage targets below the screen looking west. The camera now respects the roof height and tilts toward the ground when a nearby obstruction shortens its reach. All [96 camera checks](camera-96.json) kept the target visible above the bottom tenth of the viewport and picked the same tile. Coverage includes both caves, the shelf, the mill bank, the market, a gate, the farm, the grove and the summit at 1280 × 800, four headings and two modes. These checks model terrain and static blockers. They omit character occlusion, foliage and physical inputs. All 88 island and camera tests passed again following the camera change.

### Remaining release work

- Run a continuous campaign with earned materials from the first landing to the summit, back down and up to the causeway. The mainland remains disabled by design. A mainland round trip in #1007 still conflicts with that policy.
- Repeat on desktop and a physical Steam Deck. Check a real legacy save and rollback, locked-area fog and clouds, photo mode, controls, placement previews and controller visibility. Measure live frame times, streaming and battery use with the complete scene.
- Keep generation 6 opt-in until those checks pass. Earlier experimental generation 6 slots can contain prior geometry. Use a disposable slot for review.

### Reproduce the checks

```bash
node_modules/.bin/vitest run --mode full --testTimeout 90000 tests/{island-*,save*,oldcity-*,automation,drone*,build-*,keepers-*,house,crafting*,living-world,prop-detail,mega-pulse,stability,bindings,padFocus,camera-*,look4-camera,region-works,cozy,water-*,pipe-visuals*}.test.ts
node_modules/.bin/vitest run --mode full tests/{deck,glyphs,pulse-*,decay,power-*,look3-budget}.test.ts
node docs/review/island-plan/check-camera.mjs
node docs/review/island-plan/streaming.mjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/vite build
```
